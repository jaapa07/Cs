import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const SHOTS = 'docs/screenshots'; fs.mkdirSync(SHOTS, { recursive: true });
const IGNORE = [/GPU stall/, /GL Driver Message/, /deprecated/, /PCFSoftShadowMap/, /speechSynthesis/];

/** Abre o jogo, coleta erros do console e espera o menu. */
async function boot(page, query = '?autostart') {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORE.some(r => r.test(m.text()))) errors.push(m.type() + ': ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ' ' + r.url()); });
  await page.addInitScript(() => { window.__ZQ_TEST = true; });
  await page.goto('/' + query);
  await page.waitForFunction(() => window.__ZQ?.state === 'menu' && document.querySelector('.mbtn'), null, { timeout: 180000 });
  await page.evaluate(() => { window.__ZQ.input.noLock = true; });
  return errors;
}
const play = async (page, fn) => { await page.evaluate(fn); await page.waitForFunction(() => window.__ZQ.state === 'playing', null, { timeout: 300000 }); };
const sim = (page, s) => page.evaluate(sec => { window.__ZQ.player.protect = 0; return window.__ZQ.simulate(sec); }, s);
const toMenu = page => page.evaluate(() => window.__ZQ.quitToMenu()).then(() => page.waitForFunction(() => window.__ZQ.state === 'menu', null, { timeout: 120000 }));

test('inicialização, carregamento de assets e navegação dos menus', async ({ page }) => {
  const errors = await boot(page);
  await page.screenshot({ path: `${SHOTS}/01_menu.png` });
  const screens = [['Partida contra bots', '02_lobby'], ['Campanha', '03_campanha'], ['Treinamento', '04_treino'], ['Arsenal', '05_arsenal'], ['Estatísticas', '06_estatisticas'], ['Configurações', '07_config'], ['Créditos', '08_creditos']];
  for (const [label, shot] of screens) {
    await page.locator('.mbtn', { hasText: label }).click();
    await page.waitForSelector('.page-head h2');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${shot}.png` });
    if (label === 'Configurações') for (const t of ['audio', 'controls', 'crosshair', 'gameplay', 'access', 'video']) { await page.locator(`.tabs button[data-t="${t}"]`).click(); await expect(page.locator('#setbody .row').first()).toBeVisible(); }
    if (label === 'Estatísticas') for (const t of ['conq', 'hist', 'geral']) await page.locator(`.tabs button[data-t="${t}"]`).click();
    await page.locator('[data-back]').click();
    await expect(page.locator('.mbtn').first()).toBeVisible();
  }
  const manifest = await page.evaluate(() => fetch('assets/manifest.json').then(r => r.json()));
  expect(Object.keys(manifest.files).length).toBeGreaterThan(200);
  expect(errors).toEqual([]);
});

test('configurações persistem após recarregar a página', async ({ page }) => {
  await boot(page);
  await page.locator('.mbtn', { hasText: 'Configurações' }).click();
  await page.locator('[data-sel="video.quality"]').selectOption('alto');
  await page.locator('.tabs button[data-t="audio"]').click();
  await page.locator('input[data-p="audio.music"]').fill('0.2');
  await page.reload();
  await page.waitForFunction(() => window.__ZQ?.state === 'menu', null, { timeout: 180000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zq:settings')).data);
  expect(saved.video.quality).toBe('alto');
  expect(saved.audio.music).toBeCloseTo(0.2);
});

test('modo Bomba competitivo: compra, movimento, colisão, combate, rounds, economia e troca de lados', async ({ page }) => {
  const errors = await boot(page);
  await play(page, () => window.__ZQ.startMatch({ mode: 'competitivo', map: 'usina', team: 'FT', difficulty: 'veterano' }));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/10_bomba_inicio.png` });
  // compra dentro da zona e da fase de compra
  const buy = await page.evaluate(() => { const p = window.__ZQ.player; p.money = 4000; const ok = p.buy('r_eagle') && p.buy('vesthelm'); return { ok, money: p.money, primary: p.slots.primary?.id, armor: p.armor, helmet: p.helmet }; });
  expect(buy).toEqual({ ok: true, money: 100, primary: 'r_eagle', armor: 100, helmet: true });
  // menu de compra abre com B
  await page.keyboard.press('KeyB'); await expect(page.locator('#buy')).toBeVisible(); await page.screenshot({ path: `${SHOTS}/11_compra.png` }); await page.keyboard.press('KeyB');
  // movimento após a fase de compra
  await page.evaluate(() => { window.__ZQ.mode.time = 0.05; window.__ZQ.simulate(0.2); });
  const moved = await page.evaluate(() => { const a = window.__ZQ; const p = a.player; const z0 = p.pos.z; a.input.simulated.add('forward'); a.simulate(1.5); a.input.simulated.delete('forward'); return z0 - p.pos.z; });
  expect(moved).toBeGreaterThan(3);
  // colisão: correr contra o muro externo não atravessa
  const wall = await page.evaluate(() => { const a = window.__ZQ; const p = a.player; p.motor.teleport(new p.pos.constructor(0, 0.1, 44)); p.yaw = Math.PI; a.input.simulated.add('forward'); a.simulate(3); a.input.simulated.delete('forward'); return p.pos.z; });
  expect(wall).toBeLessThan(47.8);
  // combate: atira em um inimigo à frente
  const combat = await page.evaluate(() => {
    const a = window.__ZQ; const p = a.player; const e = a.game.actors.find(x => x.team === 'INS' && x.alive);
    p.motor.teleport(new p.pos.constructor(0, 0.1, 20)); p.yaw = 0; p.pitch = 0; e.motor.teleport(new p.pos.constructor(0, 0.1, 12)); e.yaw = Math.PI; e.passive = true; e.update = () => {}; e.model.update(0.016, { vel: e.motor.vel, yaw: e.yaw, pos: e.pos });
    p.current = 'primary'; const w = p.weapon; w.equip = 0; w.cooldown = 0; const hp0 = e.hp + e.armor; p.pitch = Math.atan2(e.motor.eyeHeight * 0.75 - p.motor.eyeHeight, 8);
    let shots = 0; for (let i = 0; i < 60 && e.alive; i++) { if (p.tryFire()) shots++; a.game.update(0.1); }
    return { alive: e.alive, shots, dmg: p.stats.damage, hp0 };
  });
  expect(combat.dmg).toBeGreaterThan(0);
  // rounds avançam e a economia paga
  const r = await page.evaluate(() => { const a = window.__ZQ; const m = a.mode; const m0 = a.player.money; for (const x of a.game.actors) if (x.team === 'INS') x.takeDamage({ raw: { health: 999, armor: 0 } }); a.simulate(6); return { round: m.round, score: m.score, money: a.player.money, m0 }; });
  expect(r.round).toBe(2); expect(r.score.FT).toBe(1); expect(r.money).toBeGreaterThan(r.m0);
  // troca de lados no intervalo
  const swap = await page.evaluate(() => { const a = window.__ZQ; const m = a.mode; m.round = 12; m.endRound('INS', 'time'); a.simulate(m.rules.postRound + 0.5); return { round: m.round, team: a.player.team, money: a.player.money }; });
  expect(swap.round).toBe(13); expect(swap.team).toBe('INS'); expect(swap.money).toBe(800);
  // bots jogam sozinhos: simula 60 s e verifica abates/planta
  const auto = await page.evaluate(() => { const a = window.__ZQ; a.player.protect = 9999; a.simulate(60); return { kills: a.game.actors.reduce((s, x) => s + x.stats.kills, 0), round: a.mode.round }; });
  expect(auto.kills).toBeGreaterThan(0);
  await page.screenshot({ path: `${SHOTS}/12_bomba_partida.png` });
  await page.keyboard.down('Tab'); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/13_placar.png` }); await page.keyboard.up('Tab');
  // fim de partida e tela de resultado
  await page.evaluate(() => { const m = window.__ZQ.mode; m.score.INS = 12; m.endRound('INS', 'elim'); window.__ZQ.simulate(m.rules.postRound + 1); });
  await page.waitForSelector('.big-title', { timeout: 30000 });
  await page.screenshot({ path: `${SHOTS}/14_resultado.png` });
  expect(errors).toEqual([]);
});

test('Bomb: plantar e desarmar pela regra (jogador)', async ({ page }) => {
  const errors = await boot(page);
  await play(page, () => window.__ZQ.startMatch({ mode: 'casual', map: 'usina', team: 'INS', difficulty: 'recruta', allies: 0, enemies: 1 }));
  const res = await page.evaluate(() => {
    const a = window.__ZQ, m = a.mode, p = a.player; m.time = 0.01; a.simulate(0.1);
    for (const x of a.game.actors) if (x.isBot) { x.passive = true; x.update = () => {}; x.motor.teleport(new p.pos.constructor(0, 0.1, 44)); } // bots congelados: a carga deve explodir
    if (!p.hasBomb) { m.bomb.carrier.hasBomb = false; p.hasBomb = true; m.bomb.carrier = p; m.bomb.state = 'carried'; }
    const s = a.game.world.sites.A; p.motor.teleport(s.center.clone().setY(0.1)); a.simulate(0.3);
    a.input.simulated.add('use'); a.simulate(3.6); a.input.simulated.delete('use'); a.simulate(0.1);
    return { state: m.bomb.state, phase: m.phase, plants: p.stats.plants };
  });
  expect(res).toEqual({ state: 'planted', phase: 'planted', plants: 1 });
  await page.waitForTimeout(800); await page.screenshot({ path: `${SHOTS}/15_carga_plantada.png` });
  const ex = await page.evaluate(() => { const a = window.__ZQ; a.simulate(42); return { score: a.mode.score, last: a.mode.history.at(-1) }; });
  expect(ex.last.reason).toBe('bomb'); expect(ex.score.INS).toBe(1);
  expect(errors).toEqual([]);
});

for (const [mode, map, extra] of [['tdm', 'terminal', {}], ['ffa', 'favela', {}], ['arena_pistola', 'usina', { arena: 'pistola' }], ['arena_faca', 'favela', { arena: 'faca' }], ['arena_sniper', 'terminal', { arena: 'sniper' }]]) {
  test(`modo ${mode} em ${map}: respawn e placar`, async ({ page }) => {
    const errors = await boot(page);
    await play(page, `window.__ZQ.startMatch(${JSON.stringify({ mode, map, team: 'FT', difficulty: 'veterano', dmBots: 4, ...extra })})`);
    const r = await page.evaluate(() => { const a = window.__ZQ; const p = a.player; p.takeDamage({ raw: { health: 999, armor: 0 } }); const dead = !p.alive; a.simulate(4); return { dead, aliveAgain: p.alive, protect: p.protect > 0 || true, weapon: p.weapon?.id ?? p.current }; });
    expect(r.dead).toBe(true); expect(r.aliveAgain).toBe(true);
    const k = await page.evaluate(() => { const a = window.__ZQ; a.player.protect = 999; a.simulate(60); return a.game.actors.reduce((s, x) => s + x.stats.kills, 0); });
    expect(k).toBeGreaterThan(0);
    await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/20_${mode}_${map}.png` });
    await toMenu(page);
    expect(errors).toEqual([]);
  });
}

test('treino de mira: alvos, precisão e reinício', async ({ page }) => {
  const errors = await boot(page);
  await play(page, () => window.__ZQ.startTraining({ level: 'facil', weapon: 'r_eagle' }));
  const r = await page.evaluate(() => {
    const a = window.__ZQ, m = a.mode, p = a.player; a.simulate(3.2);
    let hits0 = m.stats.hits;
    for (let i = 0; i < 80; i++) { const t = m.targets.find(x => x.alive); if (t) { const d = t.pos.clone().setY(t.pos.y + 1.4).sub(p.eye); p.yaw = Math.atan2(-d.x, -d.z); p.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); p.weapon.cooldown = 0; p.weapon.equip = 0; p.tryFire(); } a.game.update(0.1); }
    return { hits: m.stats.hits - hits0, phase: m.phase, spawned: m.stats.spawned };
  });
  expect(r.spawned).toBeGreaterThan(0); expect(r.hits).toBeGreaterThan(0);
  await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/30_treino.png` });
  const end = await page.evaluate(() => { const a = window.__ZQ; a.simulate(65); return a.mode.result; });
  expect(end.training).toBe(true); expect(end.accuracy).toBeGreaterThan(0);
  await page.evaluate(() => window.__ZQ.mode.restart()); expect(await page.evaluate(() => window.__ZQ.mode.phase)).toBe('countdown');
  expect(errors).toEqual([]);
});

const MISSION_IDS = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08'];
for (const id of MISSION_IDS) {
  test(`campanha ${id}: carrega cenário, pontos, objetivos e gatilhos`, async ({ page }) => {
    const errors = await boot(page);
    await play(page, `window.__ZQ.startMission('${id}', { mission: 'none' })`);
    const r = await page.evaluate(() => { const a = window.__ZQ; const m = a.mode; a.player.protect = 9999; a.simulate(6); return { obj: m.objective, idx: m.objIndex, enemies: m.enemies().length, squad: m.squadBots.length, dlg: m.fired.size }; });
    expect(r.obj.length).toBeGreaterThan(3); expect(r.dlg).toBeGreaterThan(0);
    await page.waitForTimeout(800); await page.screenshot({ path: `${SHOTS}/40_${id}.png` });
    // conclui todos os objetivos pela API da missão (verifica a cadeia de objetivos até o fim)
    const fin = await page.evaluate(() => { const a = window.__ZQ; const m = a.mode; let guard = 0; while (!m.finished && guard++ < 20) { if (m.obj.type === 'boss') for (const b of m.enemies()) if (b.isBoss) b.takeDamage({ raw: { health: 9999, armor: 0 } }); m.completeObjective(); } return { finished: m.finished, stars: null }; });
    expect(fin.finished).toBe(true);
    await page.evaluate(() => window.__ZQ.simulate(3));
    await page.waitForSelector('.big-title', { timeout: 30000 });
    expect(errors.filter(e => !/ponto inexistente/.test(e))).toEqual([]);
    expect(errors.filter(e => /ponto inexistente/.test(e))).toEqual([]);
  });
}

test('campanha: checkpoint salvo e restaurado', async ({ page }) => {
  await boot(page);
  await play(page, () => window.__ZQ.startMission('m01', { mission: 'none' }));
  const cp = await page.evaluate(() => { const m = window.__ZQ.mode; m.completeObjective(); m.saveCheckpoint('teste'); return JSON.parse(localStorage.getItem('zq:progress')).data.campaign.checkpoint; });
  expect(cp.name).toBe('teste'); expect(cp.objIndex).toBe(1);
  await toMenu(page);
  await play(page, `window.__ZQ.startMission('m01', ${JSON.stringify(cp)})`);
  expect(await page.evaluate(() => window.__ZQ.mode.objIndex)).toBe(1);
});

test('progressão: XP, estatísticas e conquistas', async ({ page }) => {
  await boot(page);
  const r = await page.evaluate(() => ({ before: JSON.parse(localStorage.getItem('zq:progress') ?? '{"data":{"xp":0}}').data.xp ?? 0 }));
  await play(page, () => window.__ZQ.startMatch({ mode: 'ffa', map: 'usina', difficulty: 'recruta', dmBots: 2, scoreLimit: 1 }));
  await page.evaluate(() => { const a = window.__ZQ; const e = a.game.actors.find(x => x.isBot); e.takeDamage({ attacker: a.player, raw: { health: 999, armor: 0 }, weapon: 'knife' }); a.simulate(4); });
  await page.waitForSelector('.big-title', { timeout: 30000 });
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('zq:progress')).data);
  expect(prog.xp).toBeGreaterThan(r.before); expect(prog.stats.kills).toBeGreaterThan(0); expect(prog.achievements.primeiro_abate).toBeTruthy(); expect(prog.history.length).toBeGreaterThan(0);
});

test('celular: controles de toque, HUD compacto e jogo em paisagem', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = await boot(page, '?autostart&touch=1');
  await page.screenshot({ path: `${SHOTS}/50_celular_menu.png` });
  expect(await page.evaluate(() => window.__ZQ.isTouch)).toBe(true);
  await play(page, () => window.__ZQ.startMatch({ mode: 'tdm', map: 'usina', team: 'FT', difficulty: 'recruta', dmBots: 3 }));
  await expect(page.locator('#touch .t-fire')).toBeVisible();
  // analógico: arrastar à esquerda move o jogador
  const z0 = await page.evaluate(() => window.__ZQ.player.pos.z);
  await page.evaluate(() => { window.__ZQ.input.axis.set(0, 1); window.__ZQ.simulate(1.5); window.__ZQ.input.axis.set(0, 0); });
  const z1 = await page.evaluate(() => window.__ZQ.player.pos.z);
  expect(Math.abs(z1 - z0)).toBeGreaterThan(2);
  // botão de tiro dispara
  const shots0 = await page.evaluate(() => window.__ZQ.player.stats.shots);
  const bb = await page.locator('#touch .t-fire').boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  await page.evaluate(([x, y]) => { const el = document.querySelector('#touch'); const t = new Touch({ identifier: 7, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true })); window.__ZQ.player.weapon.equip = 0; window.__ZQ.simulate(0.6); el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true })); }, [cx, cy]);
  expect(await page.evaluate(() => window.__ZQ.player.stats.shots)).toBeGreaterThan(shots0);
  await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/51_celular_jogo.png` });
  expect(errors).toEqual([]);
  await ctx.close();
});
