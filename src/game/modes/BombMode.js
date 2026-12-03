import * as THREE from 'three';
import { BaseMode } from './BaseMode.js';
import { roundPayout, ECON } from '../rules/Economy.js';
import { decideBuy } from '../../ai/EconomyPolicy.js';
import { pick, shuffle, rand, fmtTime } from '../../core/util.js';
import { CharacterModel, APPEARANCES } from '../../entities/CharacterModel.js';

export const BOMB_DEFAULTS = {
  competitivo: { roundsToWin: 13, maxRounds: 24, buyTime: 15, freezeTime: 10, roundTime: 115, bombTimer: 40, plantTime: 3.2, defuseTime: 10, kitTime: 5, postRound: 5, freeArmor: false, buyWindow: 20 },
  casual: { roundsToWin: 8, maxRounds: 15, buyTime: 15, freezeTime: 6, roundTime: 115, bombTimer: 40, plantTime: 3.2, defuseTime: 10, kitTime: 5, postRound: 4, freeArmor: true, buyWindow: 45 },
};

/** Modo Bomba (competitivo e casual): rounds, economia, plantar/desarmar, troca de lados, IA tática. */
export class BombMode extends BaseMode {
  constructor(game, cfg) {
    super(game, cfg);
    this.rules = { ...BOMB_DEFAULTS[cfg.variant ?? 'competitivo'], ...(cfg.overrides ?? {}) };
    this.kind = 'bomba'; this.lossStreak = { FT: 0, INS: 0 }; this.history = [];
    this.bomb = { state: 'none', carrier: null, pos: null, site: null, timer: 0, plantProgress: 0, defuseProgress: 0, defuser: null, planter: null };
    this.mvpRound = null;
  }
  async setup() {
    const g = this.game, c = this.cfg;
    const mine = c.team ?? 'FT', other = mine === 'FT' ? 'INS' : 'FT';
    this.allies = await this.addBots(mine, c.allies ?? 4, c.difficulty);
    this.enemies = await this.addBots(other, c.enemies ?? 5, c.difficulty);
    const roles = (list) => { shuffle(list); list.forEach((b, i) => (b.role = i === 0 ? 'awper' : i === 1 ? 'support' : i === 2 ? 'entry' : 'rifler')); };
    roles(this.allies); roles(this.enemies);
    this.bombModel = g.createBombModel(); this.bombModel.visible = false;
    for (const a of g.actors) a.money = ECON.startMoney;
    this.startRound();
  }
  get sides() { return ['FT', 'INS']; }
  canBuy(a) {
    if (!a.alive || this.ended) return false;
    const inZone = this.game.world.inBuyzone(a.team, a.pos);
    return inZone && (this.phase === 'buy' || (this.phase === 'live' && this.rules.roundTime - this.time < this.rules.buyWindow));
  }
  isFrozen() { return this.phase === 'buy' && this.time > this.rules.buyTime - this.rules.freezeTime || this.phase === 'halftime' || this.ended; }
  firingBlocked() { return this.phase === 'buy' && this.time > this.rules.buyTime - this.rules.freezeTime; }

  startRound() {
    const g = this.game, R = this.rules;
    this.round++;
    // troca de lados no intervalo
    if (this.round === Math.floor(R.maxRounds / 2) + 1) {
      for (const a of g.actors) { a.team = a.team === 'FT' ? 'INS' : 'FT'; a.money = ECON.startMoney; a.slots.primary = null; a.slots.secondary = null; a.grenades = []; a.armor = 0; a.helmet = false; a.hasKit = false; a._dead = true; }
      this.score = { FT: this.score.INS, INS: this.score.FT };
      this.lossStreak = { FT: 0, INS: 0 };
      g.events.emit('announce', { title: 'Troca de lados', sub: `Agora você é ${this.player.team === 'FT' ? 'Força Tarefa' : 'Insurgente'}`, kind: 'info' });
      this.reskin();
    }
    g.clearPickups(); g.effects.clearTransient();
    this.phase = 'buy'; this.time = R.buyTime;
    const sp = { FT: shuffle([...this.spawnPoints('FT')]), INS: shuffle([...this.spawnPoints('INS')]) };
    for (const a of g.actors) {
      const keep = a.alive && !a._dead && this.round > 1;
      const s = sp[a.team].shift() ?? this.spawnPoints(a.team)[0];
      a.spawn(s.pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 0.05, rand(-0.3, 0.3))), s.yaw, { keepWeapons: keep });
      a._dead = false;
      if (R.freeArmor) { a.armor = 100; a.helmet = true; if (a.team === 'FT') a.hasKit = true; }
      if (a.isBot) { a.task = null; a.memory.clear(); a.target = null; }
      g.refreshHeldModel(a);
    }
    this.bomb = { state: 'carried', carrier: null, pos: null, site: null, timer: 0, plantProgress: 0, defuseProgress: 0, defuser: null, planter: null };
    const ins = g.alive('INS'); const carrier = ins.find(a => a.isBot && a.role !== 'awper') ?? ins[0];
    if (carrier) { carrier.hasBomb = true; this.bomb.carrier = carrier; }
    this.bombModel.visible = false; this.bombModel.userData.setText('----');
    this.planStrategy();
    this.mvpRound = null; this.roundKills = new Map();
    g.events.emit('roundStart', this.round);
    this.objective = this.player.team === 'INS' ? 'Plante a carga em A ou B' : 'Defenda os pontos A e B';
    g.audio.play('wave_start', null, { bus: 'ui', volume: 0.4 });
  }
  /** Após a troca de lados, cada bot veste o uniforme da nova facção. */
  async reskin() {
    const g = this.game; let i = 0;
    for (const a of g.actors) {
      const ap = APPEARANCES[a.team][i++ % APPEARANCES[a.team].length];
      const m = await CharacterModel.create(ap); const old = a.model; a.model = m; g.scene.add(m.root); m.root.visible = !a.isPlayer; if (!a.alive) m.die(a.yaw); old?.dispose(); a.model._held = null; g.refreshHeldModel(a);
    }
    g.onSideSwap?.(this.player.team);
  }
  /** Estratégia do round para cada time de bots. */
  planStrategy() {
    const sites = Object.keys(this.game.world.sites);
    const ins = this.game.alive('INS').filter(a => a.isBot);
    const insPlan = pick(['rush', 'default', 'split', 'slow']);
    const target = pick(sites);
    this.insPlan = { type: insPlan, site: target, other: sites.find(s => s !== target), executeAt: insPlan === 'rush' ? 0 : insPlan === 'slow' ? 55 : 30 };
    const tact = this.game.world.tactics;
    const choke = s => tact.filter(t => t.type === 'choke' && t.site === s);
    ins.forEach((b, i) => {
      const lurk = insPlan === 'split' && i % 2 === 1;
      const site = lurk ? this.insPlan.other : target;
      const ch = pick(choke(site)) ?? null;
      b.plan = { site: insPlan === 'split' ? (i % 2 ? this.insPlan.other : target) : site, stage: ch ? ch.pos : null, lurk };
      if (insPlan === 'split') b.plan.site = target; // todos convergem para o mesmo site depois
    });
    const ft = this.game.alive('FT').filter(a => a.isBot);
    const defend = tact.filter(t => t.type === 'defend' || t.type === 'snipe');
    shuffle(ft).forEach((b, i) => {
      const site = i % 3 === 2 && defend.some(t => t.site === 'mid') ? 'mid' : sites[i % sites.length];
      const spot = pick(defend.filter(t => t.site === site)) ?? pick(defend);
      b.plan = { site, spot };
    });
  }
  botBuyList(b) {
    const team = this.game.actors.filter(a => a.team === b.team);
    const avg = team.reduce((s, a) => s + a.money, 0) / Math.max(1, team.length);
    const pistolRound = this.round === 1 || this.round === Math.floor(this.rules.maxRounds / 2) + 1;
    return decideBuy({ money: b.money, side: b.team, teamAvg: avg, pistolRound, lossStreak: this.lossStreak[b.team], role: b.role, smart: b.d.buySmart, allowed: this.allowedWeapons });
  }

  /** Tarefas táticas por bot (chamado a cada quadro de decisão). */
  assignTasks() {
    const g = this.game; const B = this.bomb; const sites = g.world.sites; const tact = g.world.tactics;
    const elapsed = this.rules.roundTime - this.time;
    for (const b of g.actors) {
      if (!b.isBot || !b.alive) continue;
      if (this.phase === 'buy') { b.task = null; continue; }
      if (b.team === 'INS') {
        if (B.state === 'planted') {
          const pp = tact.filter(t => t.type === 'postplant' && t.site === B.site);
          if (!b.plan.post) b.plan.post = pick(pp)?.pos ?? B.pos.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)));
          b.task = { type: 'hold', pos: b.plan.post, look: B.pos.clone().setY(B.pos.y + 1), radius: 1.5, label: 'pós-plant' };
        } else if (B.state === 'dropped') {
          const closest = g.alive('INS').filter(a => a.isBot).sort((x, y) => x.pos.distanceTo(B.pos) - y.pos.distanceTo(B.pos))[0];
          b.task = closest === b ? { type: 'goto', pos: B.pos.clone(), urgent: true, label: 'pegar carga' } : { type: 'goto', pos: sites[this.insPlan.site].center, label: 'avançar' };
        } else {
          const site = sites[b.plan.site]; const execute = elapsed >= this.insPlan.executeAt || this.time < 40;
          if (b.hasBomb) {
            if (execute && (site.box.containsPoint(b.pos) || b.pos.distanceTo(site.center) < 3)) b.task = { type: 'plant', pos: this.plantSpot(site, b), urgent: g.enemiesOf(b).every(e => !b.memory.get(e)?.seen), label: 'plantar' };
            else b.task = { type: 'goto', pos: execute ? this.plantSpot(site, b) : (b.plan.stage ?? site.center), sneak: !execute && this.insPlan.type === 'slow', label: 'carregando carga' };
          } else if (!execute && b.plan.stage) b.task = { type: 'hold', pos: b.plan.stage, look: site.center.clone().setY(1.5), radius: 2, sneak: true, label: 'aguardando execução', nade: this.nadeFor(b, site) };
          else b.task = { type: 'goto', pos: site.center.clone().add(new THREE.Vector3(rand(-4, 4), 0, rand(-4, 4))), label: 'executando ' + b.plan.site, nade: this.nadeFor(b, site) };
        }
      } else { // FT
        if (B.state === 'planted') {
          const defuser = this.chooseDefuser();
          if (b === defuser) b.task = { type: 'defuse', pos: B.pos.clone(), radius: 1.2, urgent: this.time < (b.hasKit ? 9 : 14) || g.alive('INS').length === 0, label: 'desarmar' };
          else b.task = { type: 'goto', pos: B.pos.clone().add(new THREE.Vector3(rand(-5, 5), 0, rand(-5, 5))), label: 'retomada' };
        } else {
          const spotted = this.spottedSite();
          if (spotted && b.plan.site !== spotted && (b.role !== 'awper' || Math.random() < 0.5)) { b.plan.site = spotted; b.plan.spot = pick(tact.filter(t => t.site === spotted && (t.type === 'defend' || t.type === 'snipe'))) ?? { pos: sites[spotted].center }; }
          const spot = b.plan.spot; b.task = { type: 'hold', pos: spot.pos, look: spot.look ? new THREE.Vector3(spot.look[0], spot.pos.y + 1.5, spot.look[1]) : null, radius: 1.2, sneak: true, label: 'defendendo ' + b.plan.site };
        }
      }
    }
  }
  plantSpot(site, b) { if (!b.plan.plantAt) { b.plan.plantAt = this.game.world.nav.closest(site.center.clone().add(new THREE.Vector3(rand(-2, 2), 0, rand(-2, 2)))) ?? site.center.clone(); } return b.plan.plantAt; }
  nadeFor(b, site) { if (!b.grenades.length || Math.random() < 0.5) return null; const t = b.grenades.includes('smoke') ? 'smoke' : b.grenades.includes('flash') ? 'flash' : b.grenades[0]; return { type: t, at: site.center.clone().add(new THREE.Vector3(rand(-3, 3), 0.5, rand(-3, 3))), from: b.plan.stage }; }
  chooseDefuser() {
    const ft = this.game.alive('FT').filter(a => a.isBot); if (!ft.length) return null;
    if (this.bomb.defuser?.alive && this.bomb.defuser.isBot) return this.bomb.defuser;
    return ft.sort((a, b) => (a.pos.distanceTo(this.bomb.pos) - (a.hasKit ? 15 : 0)) - (b.pos.distanceTo(this.bomb.pos) - (b.hasKit ? 15 : 0)))[0];
  }
  spottedSite() {
    // um site é "chamado" quando 2+ insurgentes foram vistos lá recentemente por qualquer FT
    const g = this.game; const count = {};
    for (const b of g.alive('FT')) if (b.isBot) for (const [e, m] of b.memory) if (g.time - m.t < 5 && e.team === 'INS') { const s = g.world.siteAt(m.pos) ?? this.nearSite(m.pos); if (s) count[s] = (count[s] ?? 0) + 1; }
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 3 ? best[0] : null;
  }
  nearSite(p) { for (const s of Object.values(this.game.world.sites)) if (s.center.distanceTo(p) < 16) return s.id; return null; }

  // ---------- interação (plantar/desarmar) ----------
  use(a, dt) {
    if (this.phase !== 'live' && this.phase !== 'planted') return;
    const B = this.bomb;
    if (a.team === 'INS' && B.state === 'carried' && B.carrier === a) {
      const site = this.game.world.siteAt(a.pos); if (!site || !a.motor.onGround) { if (a.isPlayer && !site) this.game.events.emit('hint', 'Vá até um ponto de bomba (A ou B) para plantar'); return; }
      if (!a.interacting) { a.interacting = 'plant'; if (a.isPlayer) a.switchTo('bomb'); this.game.audio.play('beep', a.pos, { volume: 0.4, rate: 0.8 }); }
      B.plantProgress += dt; this.game.noise(a.pos, 12, a, 'plant');
      if (B.plantProgress >= this.rules.plantTime) this.plant(a, site);
    } else if (a.team === 'FT' && B.state === 'planted' && a.pos.distanceTo(B.pos) < 1.8) {
      if (B.defuser && B.defuser !== a && B.defuser.interacting) return;
      if (!a.interacting) { a.interacting = 'defuse'; B.defuser = a; B.defuseProgress = 0; this.game.audio.play('ks_key', B.pos, { volume: 0.6 }); this.game.noise(a.pos, 18, a, 'defuse'); if (a.isPlayer) this.game.events.emit('hint', a.hasKit ? 'Desarmando com kit (5 s)' : 'Desarmando (10 s)'); }
      B.defuseProgress += dt;
      if (B.defuseProgress >= (a.hasKit ? this.rules.kitTime : this.rules.defuseTime)) this.defused(a);
    }
  }
  cancelUse(a) {
    const B = this.bomb;
    if (a.interacting === 'plant') { B.plantProgress = 0; if (a.isPlayer) a.switchTo(a.slots.primary ? 'primary' : 'secondary'); }
    if (a.interacting === 'defuse' && B.defuser === a) { B.defuseProgress = 0; B.defuser = null; }
    a.interacting = null;
  }
  plant(a, site) {
    const B = this.bomb; a.interacting = null; a.hasBomb = false; a.stats.plants++; a.addMoney(ECON.plantBonus);
    B.state = 'planted'; B.pos = a.pos.clone(); B.site = site; B.timer = this.rules.bombTimer; B.planter = a; B.carrier = null; B.plantProgress = 0; this.phase = 'planted';
    const m = this.bombModel; m.position.copy(B.pos).add(new THREE.Vector3(0, 0.02, 0)); m.rotation.y = a.yaw; m.visible = true;
    if (a.isPlayer) a.switchTo(a.slots.primary ? 'primary' : 'secondary');
    this.game.events.emit('announce', { title: 'Carga plantada', sub: `Ponto ${site}`, kind: 'bomb' });
    this.game.audio.radio?.('Carga plantada.');
    this.game.noise(B.pos, 200, a, 'planted');
    for (const b of this.game.actors) if (b.isBot) b.plan.post = null;
    this.objective = this.player.team === 'INS' ? `Defenda a carga no ponto ${site}` : `Desarme a carga no ponto ${site}`;
  }
  defused(a) {
    const B = this.bomb; a.interacting = null; a.stats.defuses++; B.state = 'defused'; this.bombModel.userData.setText('0000', '#3bff6a');
    this.game.audio.play('ks_level', null, { bus: 'ui', volume: 0.6 });
    this.endRound('FT', 'defuse', a);
  }
  dropBomb(a) {
    const B = this.bomb; if (B.state !== 'carried' || B.carrier !== a) return;
    a.hasBomb = false; B.state = 'dropped'; B.carrier = null;
    const g = this.game.world.collision.raycast(a.pos.clone().setY(a.pos.y + 0.5), new THREE.Vector3(0, -1, 0), 5);
    B.pos = (g ? g.point : a.pos).clone().addScaledVector(a.forward.setY(0).normalize(), a.alive ? 1 : 0);
    const gg = this.game.world.collision.raycast(B.pos.clone().setY(B.pos.y + 1), new THREE.Vector3(0, -1, 0), 4); if (gg) B.pos.copy(gg.point);
    this.bombModel.position.copy(B.pos); this.bombModel.visible = true; this.bombModel.userData.setText('----');
    if (a.isPlayer && a.current === 'bomb') a.switchTo(a.slots.primary ? 'primary' : 'secondary');
    if (a.team === this.player.team) this.radio(null, 'A carga caiu!');
  }
  onKill(victim, info) {
    super.onKill(victim, info);
    if (victim.hasBomb) this.dropBomb(victim);
    if (victim.interacting) this.cancelUse(victim);
    const k = info.attacker; if (k && k !== victim) this.roundKills.set(k, (this.roundKills.get(k) ?? 0) + 1);
    if (k && k.team !== victim.team) k.addMoney(info.def?.killReward ?? 300);
    if (k && k.team === victim.team && k !== victim) k.addMoney(-300);
    if (k?.stats.roundKills === 5) { k.stats.aces++; this.game.events.emit('announce', { title: 'ACE', sub: k.name, kind: 'ace' }); }
    this.checkElimination();
  }
  checkElimination() {
    if (this.phase !== 'live' && this.phase !== 'planted') return;
    const ft = this.game.alive('FT').length, ins = this.game.alive('INS').length;
    if (ft === 0) this.endRound('INS', 'elim');
    else if (ins === 0 && this.bomb.state !== 'planted') this.endRound('FT', 'elim');
  }
  endRound(winner, reason, hero = null) {
    if (this.phase === 'post' || this.ended) return;
    const g = this.game; const loser = winner === 'FT' ? 'INS' : 'FT';
    this.phase = 'post'; this.time = this.rules.postRound;
    this.score[winner]++; this.lossStreak[winner] = 0; this.lossStreak[loser]++;
    const planted = this.bomb.state === 'planted' || this.bomb.state === 'exploded' || this.bomb.state === 'defused';
    for (const a of g.actors) {
      const won = a.team === winner;
      a.addMoney(roundPayout({ won, reason, lossStreak: this.lossStreak[a.team], side: a.team, planted }));
      if (!a.alive) a._dead = true;
      if (a.interacting) this.cancelUse(a);
    }
    // MVP: mais abates no round do time vencedor (ou herói do objetivo)
    let mvp = hero; if (!mvp) { let best = 0; for (const [a, n] of this.roundKills) if (a.team === winner && n > best) { best = n; mvp = a; } }
    if (mvp) mvp.stats.mvps++;
    this.mvpRound = mvp;
    const msgs = { elim: winner === 'FT' ? 'Insurgentes eliminados' : 'Força Tarefa eliminada', bomb: 'A carga explodiu', defuse: 'Carga desarmada', time: 'Tempo esgotado' };
    this.history.push({ round: this.round, winner, reason });
    if (this.player.team === winner) this.player.stats.roundsWon = (this.player.stats.roundsWon ?? 0) + 1;
    g.events.emit('roundEnd', { winner, reason, text: msgs[reason], mvp, won: this.player.team === winner });
    // fim da partida (vitória, ou empate em 12×12)
    const R = this.rules;
    if (this.score[winner] >= R.roundsToWin) this.finish(winner);
    else if (this.round >= R.maxRounds) this.finish(this.score.FT === this.score.INS ? 'draw' : this.score.FT > this.score.INS ? 'FT' : 'INS');
  }
  finish(winner) {
    this.ended = true; this.phase = 'end';
    const p = this.player; const won = winner === p.team;
    this.result = { winner, won, draw: winner === 'draw', score: { ...this.score }, rounds: this.round, mine: p.team };
    this.game.after(this.rules.postRound, () => this.game.events.emit('matchEnd', this.result));
  }
  update(dt) {
    if (this.ended && this.phase === 'end') { this.time -= dt; return; }
    const g = this.game; const R = this.rules; const B = this.bomb;
    this.time -= dt;
    this.assignTasksT = (this.assignTasksT ?? 0) - dt; if (this.assignTasksT <= 0) { this.assignTasksT = 0.25; this.assignTasks(); }
    if (this.phase === 'buy' && this.time <= 0) { this.phase = 'live'; this.time = R.roundTime; g.events.emit('live'); this.game.audio.play('ui_confirm', null, { bus: 'ui', volume: 0.4 }); }
    else if (this.phase === 'live' && this.time <= 0) this.endRound('FT', 'time');
    else if (this.phase === 'planted') {
      B.timer -= dt;
      const beepEvery = B.timer > 20 ? 1 : B.timer > 10 ? 0.5 : B.timer > 5 ? 0.25 : 0.12;
      B.beep = (B.beep ?? 0) - dt; if (B.beep <= 0) { B.beep = beepEvery; g.audio.play('beep', B.pos, { volume: 0.7, ref: 6 }); this.bombModel.userData.led.material.emissiveIntensity = 4; } else this.bombModel.userData.led.material.emissiveIntensity = 0.3;
      this.bombModel.userData.setText(B.timer.toFixed(1).padStart(4, '0'));
      if (B.timer <= 0) this.explode();
    } else if (this.phase === 'post' && this.time <= 0 && !this.ended) this.startRound();
    // pega a carga do chão
    if (B.state === 'dropped') for (const a of g.alive('INS')) if (a.pos.distanceTo(B.pos) < 1.1) { a.hasBomb = true; B.carrier = a; B.state = 'carried'; this.bombModel.visible = false; if (a.isPlayer) g.events.emit('hint', 'Você pegou a carga (5 para equipar)'); break; }
    if (B.state === 'carried' && B.carrier && !B.carrier.alive) this.dropBomb(B.carrier);
    // interrupções: quem se move ou leva tiro cancela a interação
    for (const a of g.actors) if (a.interacting && a.isBot && a.task?.type !== a.interacting) this.cancelUse(a);
  }
  explode() {
    const g = this.game; const B = this.bomb; B.state = 'exploded';
    g.effects.explosion(B.pos); g.effects.explosion(B.pos.clone().add(new THREE.Vector3(0, 2, 0)));
    g.audio.play('explosion', B.pos, { volume: 1.4, ref: 30, max: 400, occlude: false }); this.bombModel.visible = false;
    // o round termina antes do dano da explosão (quem morre na explosão não muda o vencedor)
    this.endRound('INS', 'bomb', B.planter?.alive ? B.planter : null);
    for (const a of g.actors) { if (!a.alive) continue; const d = a.pos.distanceTo(B.pos); if (d < 22) a.takeDamage({ attacker: B.planter, weapon: 'bomba', raw: { health: Math.round(500 * Math.pow(1 - d / 22, 1.5)), armor: 0 } }); }
    g.shake(B.pos, 2);
  }
  hudInfo() {
    const B = this.bomb;
    return { phase: this.phase, time: this.phase === 'planted' ? B.timer : Math.max(0, this.time), timeText: this.phase === 'planted' ? '' : fmtTime(this.time), score: this.score, round: this.round, maxRounds: this.rules.maxRounds, objective: this.objective,
      alive: { FT: this.game.alive('FT').length, INS: this.game.alive('INS').length }, bomb: B.state, bombSite: B.site, plantProgress: B.plantProgress / this.rules.plantTime,
      defuseProgress: B.defuser ? B.defuseProgress / (B.defuser.hasKit ? this.rules.kitTime : this.rules.defuseTime) : 0, canBuy: this.canBuy(this.player), buyTimeLeft: this.phase === 'buy' ? this.time : Math.max(0, this.rules.buyWindow - (this.rules.roundTime - this.time)) };
  }
}
