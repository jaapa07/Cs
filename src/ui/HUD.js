import * as THREE from 'three';
import { Settings } from '../core/Settings.js';
import { WEAPONS } from '../data/weapons.js';
import { fmtTime } from '../core/util.js';

const WNAME = id => WEAPONS[id]?.name ?? { he: 'Granada', molotov: 'Molotov', incend: 'Incendiária', bomba: 'Carga', world: 'Queda', queda: 'Queda' }[id] ?? id ?? '';
const GNAME = { he: 'HE', flash: 'Flash', smoke: 'Fumaça', molotov: 'Molotov', incend: 'Incend.', decoy: 'Decoy' };
const $ = id => document.getElementById(id);

/** HUD em DOM sobre o canvas: vitais, munição, radar real, placar, kill feed, mira, avisos e depuração. */
export class HUD {
  constructor(app) {
    this.app = app; this.el = $('hud');
    this.el.innerHTML = `
      <div id="h-radar"><canvas width="256" height="256"></canvas></div><div id="h-loc"></div>
      <div id="h-obj"><b>Objetivo</b><span></span></div>
      <div id="h-top"><div class="alive ft" style="color:var(--ft)"></div><div class="sc ft">0</div><div class="clock">0:00</div><div class="sc ins">0</div><div class="alive ins" style="color:var(--ins)"></div></div>
      <div id="h-round"></div>
      <div id="h-feed"></div><div id="h-radio"></div><div id="h-squad"></div>
      <div id="h-scope"><div class="ring"></div><div class="hl"></div><div class="vl"></div></div>
      <div id="crosshair"></div><div id="hitmarker"><i></i><i></i><i></i><i></i></div>
      <div id="h-dmg"></div><div id="h-vignette"></div>
      <div id="h-center"><div class="t"></div><div class="s"></div></div>
      <div id="h-prompt"></div><div id="h-progress"><i></i></div><div id="h-hint"></div><div id="h-sub"></div>
      <div id="h-money"></div><div id="h-bombicon" class="hidden">CARGA</div>
      <div class="hbox" id="h-left"><div class="vital" id="h-hp"><b>100</b><span>VIDA</span></div><div class="vital" id="h-ar"><b>0</b><span>COLETE</span></div></div>
      <div class="hbox" id="h-right"><div id="h-slots"></div><div id="h-wname"></div><div class="vital" id="h-ammo"><b>30</b><span class="res">/ 90</span></div></div>
      <div id="h-spec" class="hidden"></div>
      <div id="h-flash"></div><div id="h-fps" class="hidden"></div>`;
    this.radarCtx = this.el.querySelector('#h-radar canvas').getContext('2d');
    this.feed = $('h-feed'); this.centerT = 0; this.hintT = 0; this.subT = 0; this.hitT = 0; this.dmgArcs = []; this.frames = 0; this.fpsT = 0; this.fps = 0;
    this.buildCrosshair(); Settings.on('change', p => { if (p.startsWith('crosshair')) this.buildCrosshair(); if (p.startsWith('accessibility')) this.applyScale(); });
    this.applyScale();
    this.debug = false; this.debugLayer = document.createElement('div'); this.debugLayer.id = 'debugLayer'; document.body.append(this.debugLayer);
  }
  applyScale() { document.documentElement.style.setProperty('--hud-scale', Settings.data.accessibility.hudScale); this.el.style.zoom = Settings.data.accessibility.hudScale; }
  buildCrosshair() {
    const c = Settings.data.crosshair; const el = $('crosshair'); el.innerHTML = '';
    el.style.setProperty('--ch-color', c.color); el.style.setProperty('--ch-outline', c.outline ? 0.7 : 0);
    if (c.style !== 'ponto') for (let i = 0; i < 4; i++) { const b = document.createElement('i'); el.append(b); }
    if (c.dot || c.style === 'ponto') { const d = document.createElement('i'); d.className = 'dot'; el.append(d); }
    this.layoutCrosshair(0);
  }
  layoutCrosshair(spreadPx) {
    const c = Settings.data.crosshair; const el = $('crosshair'); const gap = c.gap + (c.dynamic ? spreadPx : 0); const L = c.size, T = c.thickness;
    const bars = [...el.querySelectorAll('i:not(.dot)')];
    const pos = [[-T / 2, -gap - L, T, L], [-T / 2, gap, T, L], [-gap - L, -T / 2, L, T], [gap, -T / 2, L, T]];
    bars.forEach((b, i) => { const [x, y, w, h] = pos[i]; Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); if (c.style === 't' && i === 0) b.style.display = 'none'; });
    const d = el.querySelector('.dot'); if (d) Object.assign(d.style, { left: -T / 2 + 'px', top: -T / 2 + 'px', width: T + 'px', height: T + 'px' });
  }
  bind(game) {
    this.game = game; const ev = game.events;
    ev.on('kill', k => this.killfeed(k));
    ev.on('hitmarker', h => { const m = $('hitmarker'); m.className = ''; void m.offsetWidth; m.className = (h.kill ? 'kill ' : '') + (h.zone === 'head' ? 'head ' : '') + 'pop'; m.style.opacity = 1; this.hitT = 0.25; game.audio.play(h.zone === 'head' ? 'headshot' : 'hitmarker', null, { bus: 'ui', volume: h.zone === 'head' ? 0.35 : 0.25 }); if (h.kill) game.audio.play('killconfirm', null, { bus: 'ui', volume: 0.3, delay: 0.05 }); });
    ev.on('playerHurt', (info) => this.damageIndicator(info));
    ev.on('flashed', d => { this.flashT = d; this.flashMax = d; if (!Settings.data.accessibility.reduceFlashes) game.audio.play('ring', null, { volume: 0.4 * Math.min(1, d / 3), bus: 'sfx' }); });
    ev.on('announce', a => this.center(a.title, a.sub, a.kind, 3));
    ev.on('roundEnd', r => { this.center(r.text, r.mvp ? `MVP: ${r.mvp.name}` : '', r.won ? 'win' : 'lose', 4.5); game.audio.play(r.won ? 'wave_clear' : 'ui_error', null, { bus: 'ui', volume: 0.5 }); });
    ev.on('live', () => this.center('Valendo!', '', 'win', 1.2));
    ev.on('hint', t => this.hint(t));
    ev.on('radio', r => this.radioMsg(r));
    ev.on('subtitle', s => this.subtitle(s.who, s.text, s.dur));
    ev.on('trainingHit', h => this.hint(`+${h.pts}${h.zone === 'head' ? ' (cabeça)' : ''}`, 0.8));
    ev.on('buy', (a, id) => { if (a.isPlayer) { const m = $('h-money'); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); game.audio.play('ui_confirm', null, { bus: 'ui', volume: 0.35 }); } void id; });
  }
  killfeed({ victim, killer, weapon, headshot, penetrated }) {
    const d = document.createElement('div');
    const cls = a => (a?.team === 'FT' ? 'ft' : a?.team === 'INS' ? 'ins' : '');
    const me = this.app.player; if (killer === me || victim === me) d.className = 'me';
    d.innerHTML = `${killer && killer !== victim ? `<span class="${cls(killer)}">${killer.name}</span>` : ''}<span class="w">${WNAME(weapon)}${headshot ? ' ⌖' : ''}${penetrated ? ' ⫽' : ''}</span><span class="${cls(victim)}">${victim.name}</span>`;
    this.feed.prepend(d); while (this.feed.children.length > 6) this.feed.lastChild.remove();
    setTimeout(() => d.remove(), 7000);
  }
  radioMsg({ from, text }) { const r = $('h-radio'); const d = document.createElement('div'); d.innerHTML = `<b>[${from}]</b> ${text}`; r.append(d); while (r.children.length > 5) r.firstChild.remove(); setTimeout(() => d.remove(), 6000); }
  center(t, s = '', kind = '', dur = 2.5) { const c = $('h-center'); c.className = kind; c.querySelector('.t').textContent = t; c.querySelector('.s').textContent = s; c.style.opacity = 1; this.centerT = dur; }
  hint(t, dur = 2.5) { const h = $('h-hint'); h.textContent = t; h.style.opacity = 1; this.hintT = dur; }
  subtitle(who, text, dur = 4) { if (!Settings.data.accessibility.subtitles) return; $('h-sub').innerHTML = `<b>${who}:</b>${text}`; this.subT = dur; }
  toast(title, text) { const box = document.getElementById('h-toast'); const t = document.createElement('div'); t.className = 't'; t.innerHTML = `<b>${title}</b>${text}`; box.append(t); setTimeout(() => t.remove(), 5000); }
  damageIndicator(info) {
    const p = this.app.player; const att = info.attacker; this.vig = 0.7;
    if (!att || att === p) return;
    const to = att.pos.clone().sub(p.pos); const ang = Math.atan2(to.x, -to.z) + p.yaw;
    const arc = document.createElement('div'); arc.className = 'arc'; arc.style.transform = `rotate(${ang}rad)`; arc.style.opacity = 1; $('h-dmg').append(arc);
    setTimeout(() => (arc.style.opacity = 0), 400); setTimeout(() => arc.remove(), 1100);
  }
  drawRadar() {
    const g = this.game, w = g.world; const R = w.radar; if (!R) return;
    const ctx = this.radarCtx, p = this.app.player, view = this.app.mode?.spectate ?? p;
    const S = 256, zoom = 2.6; const [cx, cy] = R.toPx(view.pos.x, view.pos.z);
    ctx.save(); ctx.fillStyle = '#11161b'; ctx.fillRect(0, 0, S, S);
    ctx.translate(S / 2, S / 2); ctx.rotate(view.yaw); ctx.scale(zoom * S / 512, zoom * S / 512); ctx.translate(-cx, -cy);
    ctx.drawImage(R.canvas, 0, 0);
    const dot = (a, color, r = 5, dead = false) => { const [x, y] = R.toPx(a.pos.x, a.pos.z); ctx.fillStyle = color; ctx.globalAlpha = dead ? 0.35 : 1; if (dead) { ctx.font = 'bold 12px sans-serif'; ctx.fillText('×', x - 3, y + 4); } else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; };
    for (const a of g.actors) {
      if (a === p) continue;
      const friendly = a.team === p.team && p.team !== 'FFA';
      if (friendly) dot(a, a.team === 'FT' ? '#5aa0ff' : '#ff7a5a', 5, !a.alive);
      else if (a.alive && (a.stats.shots && a.weapon?.sinceShot < 1.2 || a.spottedT > g.time)) dot(a, '#ff3b3b', 5);
    }
    if (this.app.mode?.bomb && (p.team === 'INS' || this.app.mode.bomb.state === 'planted') && this.app.mode.bomb.pos && this.app.mode.bomb.state !== 'carried') { const [x, y] = R.toPx(this.app.mode.bomb.pos.x, this.app.mode.bomb.pos.z); ctx.fillStyle = '#ffb02e'; ctx.fillRect(x - 5, y - 5, 10, 10); }
    for (const m of this.app.mode?.markers?.() ?? []) { const [x, y] = R.toPx(m.pos.x, m.pos.z); ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(S / 2, S / 2 - 8); ctx.lineTo(S / 2 - 6, S / 2 + 6); ctx.lineTo(S / 2 + 6, S / 2 + 6); ctx.fill();
  }
  update(dt) {
    const g = this.game, p = this.app.player, mode = this.app.mode; if (!g || !p) return;
    const info = mode.hudInfo();
    // vitais
    const hp = Math.max(0, Math.ceil(p.hp)); $('h-hp').querySelector('b').textContent = hp; $('h-hp').classList.toggle('low', hp > 0 && hp <= 25);
    $('h-ar').querySelector('b').textContent = Math.ceil(p.armor); $('h-ar').querySelector('span').textContent = p.helmet ? 'COLETE+CAP.' : 'COLETE';
    const w = p.weapon;
    if (p.current === 'grenade') { $('h-wname').textContent = GNAME[p.grenades[p.grenadeIndex % p.grenades.length]] ?? 'Granada'; $('h-ammo').querySelector('b').textContent = p.grenades.length; $('h-ammo').querySelector('.res').textContent = ''; }
    else if (p.current === 'bomb') { $('h-wname').textContent = 'Carga explosiva'; $('h-ammo').querySelector('b').textContent = '1'; $('h-ammo').querySelector('.res').textContent = ''; }
    else if (w) { $('h-wname').textContent = w.def.name; $('h-ammo').querySelector('b').textContent = w.def.magazine === Infinity ? '∞' : w.ammo; $('h-ammo').querySelector('.res').textContent = w.def.magazine === Infinity ? '' : '/ ' + (w.reserve > 999 ? '∞' : w.reserve); $('h-ammo').classList.toggle('low', w.def.magazine !== Infinity && w.ammo <= Math.ceil(w.def.magazine * 0.2)); }
    const slots = [['1', 'primary'], ['2', 'secondary'], ['3', 'melee'], ['4', 'grenade'], ['5', 'bomb']].filter(([, s]) => s === 'grenade' ? p.grenades.length : s === 'bomb' ? p.hasBomb : p.slots[s]);
    $('h-slots').innerHTML = slots.map(([k, s]) => `<span class="s ${p.current === s ? 'on' : ''}">${k} ${s === 'grenade' ? p.grenades.map(x => GNAME[x]).join(' ') : s === 'bomb' ? 'Carga' : p.slots[s].def.name}</span>`).join('') + (p.hasKit ? '<span class="s">KIT</span>' : '');
    $('h-money').textContent = mode.kind === 'bomba' ? `$ ${p.money}` : ''; $('h-bombicon').classList.toggle('hidden', !p.hasBomb);
    // topo
    const top = $('h-top'); const sc = info.score ?? { FT: 0, INS: 0 };
    const mine = p.team === 'INS' ? 'INS' : 'FT';
    top.querySelector('.sc.ft').textContent = info.training ? info.training.hits : sc.FT; top.querySelector('.sc.ins').textContent = info.training ? info.training.acc + '%' : sc.INS;
    top.querySelector('.sc.ft').style.display = top.querySelector('.sc.ins').style.display = info.campaign ? 'none' : '';
    const clock = top.querySelector('.clock'); clock.textContent = info.phase === 'planted' ? '💣 ' + Math.max(0, info.time).toFixed(1) : info.timeText ?? fmtTime(info.time); clock.classList.toggle('bomb', info.phase === 'planted');
    if (info.alive) { const draw = (el, n, tot) => (el.innerHTML = Array.from({ length: tot }, (_, i) => `<i class="${i < n ? '' : 'd'}"></i>`).join('')); draw(top.querySelector('.alive.ft'), info.alive.FT, g.actors.filter(a => a.team === 'FT').length); draw(top.querySelector('.alive.ins'), info.alive.INS, g.actors.filter(a => a.team === 'INS').length); }
    else top.querySelectorAll('.alive').forEach(e => (e.innerHTML = ''));
    $('h-round').textContent = info.round ? `Round ${info.round} / ${info.maxRounds} · você: ${mine === 'FT' ? 'Força Tarefa' : 'Insurgentes'}` : info.ffa ? `${info.place}º lugar · limite ${info.scoreLimit}` : info.training ? `Abates ${info.training.hits} · Cabeça ${info.training.heads} · Disparos ${info.training.shots}` : info.campaign ? info.missionName : info.scoreLimit ? `Limite ${info.scoreLimit} abates` : '';
    $('h-obj').querySelector('span').textContent = info.objective ?? ''; $('h-obj').style.display = info.objective ? '' : 'none';
    $('h-loc').textContent = g.world.calloutAt(p.pos);
    // prompts e progresso
    let prompt = '', prog = 0;
    if (info.phase === 'buy' || info.canBuy) prompt = info.canBuy ? `<kbd>B</kbd> comprar · ${Math.ceil(info.buyTimeLeft)} s` : '';
    if (mode.bomb && p.alive) {
      const B = mode.bomb;
      if (p.hasBomb && g.world.siteAt(p.pos) && info.phase === 'live') prompt = '<kbd>E</kbd> segure para plantar';
      if (p.team === 'FT' && B.state === 'planted' && p.pos.distanceTo(B.pos) < 1.8) prompt = `<kbd>E</kbd> segure para desarmar${p.hasKit ? ' (kit)' : ''}`;
      if (p.interacting === 'plant') prog = info.plantProgress; if (p.interacting === 'defuse') prog = info.defuseProgress;
    }
    const ip = mode.interactPrompt?.(p); if (ip) { prompt = ip.text; prog = ip.progress ?? prog; }
    if (!prompt) { const near = g.pickups.find(k => k.kind === 'weapon' && k.pos.distanceTo(p.pos.clone().setY(p.pos.y + 0.6)) < 2.2); if (near) prompt = `<kbd>E</kbd> pegar ${near.state.def.name}`; }
    $('h-prompt').innerHTML = p.alive ? prompt : ''; $('h-progress').style.display = prog > 0 ? 'block' : 'none'; $('h-progress').querySelector('i').style.width = Math.min(100, prog * 100) + '%';
    // mira / luneta
    const scoped = w?.scope > 0; $('h-scope').style.display = scoped ? 'block' : 'none'; $('crosshair').style.display = scoped || !p.alive || w?.def.scope ? 'none' : '';
    if (w && !scoped) { const sp = Math.min(40, (p.motor.speed2D / 6.25) * w.def.spread.move * 4 + (p.motor.onGround ? 0 : 14) + Math.min(w.shotIndex, 8) * 1.5); this.layoutCrosshair(sp); }
    // efeitos de tela
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) $('hitmarker').style.opacity = 0; }
    this.vig = Math.max(0, (this.vig ?? 0) - dt * 1.5); $('h-vignette').style.opacity = Math.max(this.vig, hp > 0 && hp < 30 ? 0.35 : 0);
    if (this.flashT > 0) { this.flashT -= dt; const k = Math.min(1, this.flashT / Math.max(0.5, this.flashMax * 0.4)); $('h-flash').style.opacity = Settings.data.accessibility.reduceFlashes ? k * 0.6 : k; } else $('h-flash').style.opacity = 0;
    if (this.centerT > 0) { this.centerT -= dt; if (this.centerT <= 0) $('h-center').style.opacity = 0; }
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) $('h-hint').style.opacity = 0; }
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) $('h-sub').innerHTML = ''; }
    // espectador
    const spec = mode.spectate; $('h-spec').classList.toggle('hidden', !(spec && !p.alive)); if (spec && !p.alive) $('h-spec').textContent = `Observando: ${spec.name} · clique para trocar`;
    else if (!p.alive && info.respawnIn) { $('h-spec').classList.remove('hidden'); $('h-spec').textContent = `Renascendo em ${Math.ceil(info.respawnIn)} s`; }
    // esquadrão (campanha)
    const sq = mode.squad?.(); $('h-squad').innerHTML = sq ? sq.map(m => `<div class="m ${m.alive ? '' : 'dead'}">${m.name} · ${m.alive ? Math.ceil(m.hp) : 'abatido'}${m.order ? ' · ' + m.order : ''}</div>`).join('') : '';
    this.drawRadar();
    // FPS
    this.frames++; this.fpsT += dt; if (this.fpsT >= 0.5) { this.fps = Math.round(this.frames / this.fpsT); this.frames = 0; this.fpsT = 0; const info2 = this.app.gr.renderer.info.render; $('h-fps').textContent = `${this.fps} FPS · ${info2.calls} draws · ${(info2.triangles / 1000).toFixed(0)}k tris`; }
    $('h-fps').classList.toggle('hidden', !(Settings.data.video.showFps || this.debug));
    if (this.debug) this.drawDebug(); else if (this.debugLayer.childElementCount) this.debugLayer.innerHTML = '';
  }
  /** Ferramenta de depuração (F9): estado da IA, alvo, tarefa e caminho de cada bot. */
  drawDebug() {
    const cam = this.app.gr.camera; const W = innerWidth, H = innerHeight; let html = '';
    for (const a of this.game.actors) {
      if (!a.isBot || !a.alive) continue;
      const v = a.eye.add(new THREE.Vector3(0, 0.5, 0)).project(cam); if (v.z > 1) continue;
      html += `<div class="${a.team}" style="left:${(v.x * 0.5 + 0.5) * W}px;top:${(-v.y * 0.5 + 0.5) * H}px">${a.debugLabel()}<br>${a.trace.join(' › ')}</div>`;
    }
    this.debugLayer.innerHTML = html;
    this.app.updateDebugPaths?.();
  }
  lockHint(on) { let el = document.getElementById('h-lock'); if (!el) { el = document.createElement('div'); el.id = 'h-lock'; el.innerHTML = '<b>Clique na tela para jogar</b><span>o mouse é capturado para mirar · Esc libera</span>'; this.el.append(el); } el.style.display = on ? '' : 'none'; }
  show(v) { this.el.classList.toggle('hidden', !v); if (!v) this.debugLayer.innerHTML = ''; }
}
