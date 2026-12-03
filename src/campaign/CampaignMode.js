import * as THREE from 'three';
import { BaseMode } from '../game/modes/BaseMode.js';
import { Bot } from '../entities/Bot.js';
import { Actor } from '../entities/Actor.js';
import { APPEARANCES } from '../entities/CharacterModel.js';
import { bombModel } from '../weapons/WeaponModels.js';
import { Assets } from '../core/Assets.js';
import { Progress } from '../core/Progression.js';
import { fmtTime, pick, rand } from '../core/util.js';

/** Civil (não combatente) a ser protegido. */
class Civilian extends Actor {
  update(dt) { super.update(dt); if (!this.alive) return; this.motor.vel.set(0, 0, 0); this.motor.update(dt, new THREE.Vector3(), 0, false); this.model?.update(dt, { vel: this.motor.vel, yaw: this.yaw, aiming: false, crouched: this.cower, pos: this.pos }); }
}

/**
 * Interpretador de missões orientadas a dados (src/campaign/missions/*.json):
 * objetivos (reach, kill, interact, defuse, protect, hold, survive, escort, boss, extract), gatilhos
 * (start, enter:zona, complete:obj, dead:grupo, timer:s, alarm, health:boss<x) e ações (spawn, say, objective,
 * checkpoint, alarm, music, squad, hint, complete, fail, delay).
 */
export class CampaignMode extends BaseMode {
  constructor(game, cfg) {
    super(game, cfg);
    this.m = cfg.mission; this.kind = 'campanha'; this.phase = 'live'; this.difficulty = cfg.difficulty ?? 'veterano';
    this.groups = new Map(); this.groupState = {}; this.fired = new Set(); this.objIndex = 0; this.done = new Set(); this.objState = {};
    this.timers = []; this.dialogue = []; this.dlgT = 0; this.squadBots = []; this.civilians = []; this.interactables = new Map(); this.alarm = false; this.suspicion = 0;
    this.elapsed = 0; this.squadLost = 0; this.checkpointData = cfg.checkpoint ?? null; this.lastCheckpoint = this.checkpointData; this.squadMode = 'seguir';
    game.friendlyFire = false;
  }
  get world() { return this.game.world; }
  pt(name) { const p = this.world.points[name]; if (!p) { console.warn('[Missão] ponto inexistente', name); return new THREE.Vector3(); } return p.pos.clone(); }
  async setup(onProgress = () => {}) {
    const g = this.game, m = this.m, P = this.player;
    // jogador
    const sp = this.world.spawns.player?.[0] ?? this.world.spawns.FT[0];
    P.spawn(sp.pos.clone(), sp.yaw); P.name = 'Sgt. Lia Moraes';
    P.slots.secondary = null; P.slots.primary = null;
    for (const id of m.player.loadout) P.give(id);
    P.armor = m.player.armor ?? 100; P.helmet = m.player.helmet ?? true; P.money = 0;
    P.current = P.slots.primary ? 'primary' : 'secondary'; P.syncViewmodel(); g.refreshHeldModel(P);
    P.suppressed = !!m.player.suppressed;
    for (const w of Object.values(P.slots)) if (w && w.def.magazine !== Infinity) w.reserve = w.def.reserve * (m.player.ammoMult ?? 2);
    onProgress(0.2, 'Esquadrão');
    // esquadrão
    const sq = this.world.spawns.squad ?? [];
    for (const [i, s] of (m.squad ?? []).entries()) {
      const b = await g.addActor({ team: 'FT', name: s.name, appearance: APPEARANCES.FT[i % APPEARANCES.FT.length], difficulty: s.difficulty ?? 'elite' }, Bot);
      const at = sq[i % Math.max(1, sq.length)] ?? sp; b.spawn(at.pos.clone(), at.yaw); b.slots.primary = null; b.give(s.weapon ?? 'r_eagle'); b.armor = 100; b.helmet = true; b.hp = s.hp ?? 150;
      for (const w of Object.values(b.slots)) if (w && w.def.magazine !== Infinity) w.reserve = 999;
      b.task = { type: 'follow', actor: P, radius: 3.5 }; b.squad = true; this.squadBots.push(b); g.refreshHeldModel(b);
    }
    onProgress(0.5, 'Civis');
    for (const c of m.civilians ?? []) {
      const a = await g.addActor({ team: 'CIV', name: c.name ?? 'Morador', appearance: APPEARANCES.CIVIL[this.civilians.length % APPEARANCES.CIVIL.length] }, Civilian);
      const p = this.pt(c.point); a.spawn(p, rand(0, 6.28)); a.slots.secondary = null; a.current = 'melee'; a.model.attachWeapon(null); a.model.armed = false; a.cower = true; a.civId = c.id; a.hp = 100;
      this.civilians.push(a);
    }
    // interativos (documentos, válvulas, cargas)
    for (const it of m.interactables ?? []) await this.addInteractable(it);
    onProgress(0.8, 'Briefing');
    // checkpoint
    if (this.checkpointData?.mission === m.id) this.restoreCheckpoint(this.checkpointData);
    else this.fire('start');
    this.setObjective(this.objIndex);
  }
  async addInteractable(it) {
    let mesh;
    if (it.model === 'bomb') { mesh = bombModel(); mesh.scale.setScalar(1.6); }
    else { mesh = await Assets.instance(it.model ?? 'models/props/sv_radio.glb'); const bb = new THREE.Box3().setFromObject(mesh); const s = (it.size ?? 0.35) / Math.max(...bb.getSize(new THREE.Vector3()).toArray()); mesh.scale.setScalar(s); }
    mesh.position.copy(this.pt(it.point)); mesh.rotation.y = it.rotY ?? 0; this.game.scene.add(mesh);
    const glow = new THREE.PointLight('#ffb02e', 2, 3); glow.position.copy(mesh.position).add(new THREE.Vector3(0, 0.6, 0)); this.game.scene.add(glow);
    this.interactables.set(it.id, { ...it, mesh, glow, progress: 0, done: false, timer: it.timer ?? null });
  }
  // ---------- gatilhos e ações ----------
  fire(event) {
    for (const [i, t] of (this.m.triggers ?? []).entries()) {
      const key = 't' + i; if (t.on !== event) continue; if (t.once !== false && this.fired.has(key)) continue;
      this.fired.add(key); this.run(t.actions);
    }
  }
  run(actions = []) {
    for (const a of actions) {
      if (a.delay) { this.timers.push({ t: a.delay, actions: a.actions ?? [] }); continue; }
      if (a.spawn) this.spawnGroup(a.spawn);
      if (a.say) for (const [who, text, voice] of a.say) this.dialogue.push({ who, text, voice });
      if (a.objective) this.setObjective(this.m.objectives.findIndex(o => o.id === a.objective));
      if (a.checkpoint) this.saveCheckpoint(a.checkpoint);
      if (a.alarm) this.raiseAlarm();
      if (a.music) this.game.audio.playMusic(a.music);
      if (a.squad) this.setSquad(a.squad, a.at);
      if (a.hint) this.game.events.emit('hint', a.hint);
      if (a.give) for (const id of a.give) this.player.give(id);
      if (a.heal) { this.player.hp = Math.min(100, this.player.hp + a.heal); this.player.armor = Math.max(this.player.armor, a.armor ?? 0); }
      if (a.smoke) this.game.effects.smokeCloud(this.pt(a.smoke), 18);
      if (a.explode) { const p = this.pt(a.explode); this.game.effects.explosion(p); this.game.audio.play('explosion', p, { volume: 1.2, ref: 20 }); this.game.shake(p, 1.5); }
      if (a.complete) this.finish(true);
      if (a.fail) this.finish(false, a.fail);
      if (a.passive != null) for (const b of this.enemies()) b.passive = a.passive;
    }
  }
  async spawnGroup(name) {
    const def = this.m.groups?.[name]; if (!def) return; if (this.groupState[name] === 'spawned' && !def.wave) return;
    this.groupState[name] = 'spawned'; const list = this.groups.get(name) ?? []; this.groups.set(name, list);
    for (const e of def) {
      const ap = e.boss ? APPEARANCES.BOSS : e.heavy ? APPEARANCES.HEAVY : APPEARANCES.INS[Math.floor(Math.random() * APPEARANCES.INS.length)];
      const b = await this.game.addActor({ team: 'INS', name: e.name ?? pick(['Corvo', 'Mangue', 'Arraia', 'Ressaca', 'Coral', 'Âncora', 'Maresia', 'Tubarão', 'Piranha']), appearance: ap, difficulty: e.difficulty ?? this.difficulty }, Bot);
      const p = this.pt(e.point); b.spawn(p.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 0.05, rand(-0.3, 0.3))), e.yaw ?? rand(0, 6.28)); b.slots.primary = null; b.give(e.weapon ?? pick(['r_falcon', 'r_lynx', 's_wasp', 'r_falcon']));
      for (const w of Object.values(b.slots)) if (w && w.def.magazine !== Infinity) w.reserve = 999;
      if (e.grenades) for (const gname of e.grenades) b.give(gname);
      b.armor = e.armor ?? 100; b.helmet = e.helmet ?? !!e.heavy; b.hp = e.hp ?? (e.heavy ? 220 : 100); b.maxHp = b.hp; b.group = name; b.isBoss = !!e.boss;
      b.passive = !!(this.m.stealth && !this.alarm);
      if (e.patrol) b.task = { type: 'patrol-route', route: e.patrol.map(x => this.pt(x)), idx: 0 };
      else if (e.hunt) b.task = { type: 'goto', pos: this.player.pos.clone(), hunt: true };
      else b.task = { type: 'guard', pos: p.clone(), look: e.look ? this.pt(e.look).setY(p.y + 1.5) : null, radius: 1.5, sneak: true };
      b.missionTask = b.task; list.push(b); this.game.refreshHeldModel(b);
    }
  }
  enemies() { const out = []; for (const l of this.groups.values()) for (const b of l) out.push(b); return out; }
  groupAlive(name) { return (this.groups.get(name) ?? []).filter(b => b.alive).length; }
  raiseAlarm() {
    if (this.alarm) return; this.alarm = true; this.alarmT = this.elapsed;
    for (const b of this.enemies()) { b.passive = false; b.intel(this.player, this.player.pos); }
    this.game.events.emit('announce', { title: 'Alarme!', sub: 'Você foi detectada', kind: 'lose' });
    this.game.audio.play('ks_detect', null, { bus: 'ui', volume: 0.8 });
    this.fire('alarm');
    if (this.m.stealth?.failOnAlarm) this.game.after(2, () => this.finish(false, 'O alarme foi disparado. A carga foi transferida antes da sua chegada.'));
  }
  setSquad(mode, at) {
    this.squadMode = mode;
    for (const b of this.squadBots) {
      if (!b.alive) continue;
      if (mode === 'seguir') b.task = { type: 'follow', actor: this.player, radius: 3.5 };
      else if (mode === 'segurar') b.task = { type: 'hold', pos: b.pos.clone(), radius: 1.5 };
      else if (mode === 'avancar') { const tgt = at ? this.pt(at) : this.objectivePos() ?? this.player.pos; b.task = { type: 'goto', pos: tgt.clone().add(new THREE.Vector3(rand(-2, 2), 0, rand(-2, 2))), radius: 2 }; }
      else if (mode === 'rota') { b.task = { type: 'patrol-route', route: (this.m.escortRoute ?? []).map(x => this.pt(x)), idx: 0, once: true }; }
    }
  }
  squadOrder() {
    if (!this.squadBots.length || this.m.escortRoute) return;
    const order = ['seguir', 'segurar', 'avancar']; const next = order[(order.indexOf(this.squadMode) + 1) % order.length];
    this.setSquad(next); this.radio({ name: 'Lia', team: 'FT' }, { seguir: 'Esquadrão, comigo!', segurar: 'Segurem esta posição.', avancar: 'Avancem para o objetivo!' }[next], false);
    this.game.events.emit('hint', `Ordem ao esquadrão: ${next.toUpperCase()} (Q)`);
  }
  squad() { return this.squadBots.map(b => ({ name: b.name, alive: b.alive, hp: b.hp, order: this.squadMode })); }
  // ---------- objetivos ----------
  get obj() { return this.m.objectives[this.objIndex]; }
  setObjective(i) {
    if (i < 0 || i >= this.m.objectives.length) return;
    this.objIndex = i; const o = this.obj; this.objState = { t: 0, progress: 0 };
    this.objective = o.text + (o.time ? ` (${o.time}s)` : '');
    if (o.type === 'kill' && o.group) this.spawnGroup(o.group);
    if (o.type === 'defuse') { const it = this.interactables.get(o.target); if (it) it.timer = o.time; }
    if (o.type === 'escort') this.setSquad('rota');
    this.game.events.emit('hint', 'Novo objetivo: ' + o.text);
    this.game.audio.play('ui_open', null, { bus: 'ui', volume: 0.4 });
    this.fire('begin:' + o.id);
  }
  objectivePos() {
    const o = this.obj; if (!o) return null;
    if (o.target && this.interactables.get(o.target)) return this.interactables.get(o.target).mesh.position.clone();
    if (o.zone && this.world.zones[o.zone]) return this.world.zones[o.zone].box.getCenter(new THREE.Vector3());
    if (o.point) return this.pt(o.point);
    if (o.group) { const a = (this.groups.get(o.group) ?? []).find(b => b.alive); return a?.pos.clone() ?? null; }
    return null;
  }
  markers() { const p = this.objectivePos(); return p ? [{ pos: p }] : []; }
  completeObjective() {
    const o = this.obj; this.done.add(o.id);
    this.game.audio.play('wave_clear', null, { bus: 'ui', volume: 0.5 });
    this.game.events.emit('announce', { title: 'Objetivo concluído', sub: o.text, kind: 'win' });
    this.fire('complete:' + o.id);
    // próximo objetivo não-concluído
    const next = this.m.objectives.findIndex((x, i) => i > this.objIndex && !this.done.has(x.id));
    if (next >= 0 && !this.finished) this.setObjective(next); else if (!this.finished && next < 0) this.finish(true);
  }
  interactPrompt(p) {
    const o = this.obj; if (!o || !p.alive) return null;
    if (o.type === 'interact' || o.type === 'defuse') {
      const it = this.interactables.get(o.target); if (!it || it.done) return null;
      if (p.pos.distanceTo(it.mesh.position) < 2.4) return { text: `<kbd>E</kbd> segure: ${it.label ?? (o.type === 'defuse' ? 'desarmar' : 'interagir')}`, progress: it.progress / (it.duration ?? 3) };
    }
    return null;
  }
  use(p, dt) {
    const o = this.obj; if (!o || (o.type !== 'interact' && o.type !== 'defuse')) return;
    const it = this.interactables.get(o.target); if (!it || it.done || p.pos.distanceTo(it.mesh.position) > 2.4) return;
    p.interacting = 'mission'; it.progress += dt; this.game.noise(p.pos, 8, p, 'interact');
    if (it.progress >= (it.duration ?? 3)) { it.done = true; p.interacting = null; it.glow.intensity = 0; if (it.model === 'bomb') it.mesh.userData.setText('0000', '#3bff6a'); this.fire('interact:' + it.id); this.completeObjective(); }
  }
  cancelUse(p) { if (p.interacting === 'mission') { p.interacting = null; const it = this.interactables.get(this.obj?.target); if (it && !it.done) it.progress = 0; } }
  interactHit() { return false; }
  // ---------- checkpoints ----------
  saveCheckpoint(name) {
    const p = this.player;
    const cp = { mission: this.m.id, name, objIndex: this.objIndex, done: [...this.done], fired: [...this.fired], groupState: { ...this.groupState }, cleared: [...this.groups].filter(([, l]) => l.length && l.every(b => !b.alive)).map(([n]) => n), pos: p.pos.toArray(), yaw: p.yaw, hp: Math.max(60, p.hp), armor: p.armor, loadout: [p.slots.primary?.id, p.slots.secondary?.id, ...p.grenades].filter(Boolean), elapsed: this.elapsed, alarm: this.alarm, squadLost: this.squadLost, interacted: [...this.interactables].filter(([, i]) => i.done).map(([k]) => k) };
    Progress.setCheckpoint(cp); this.lastCheckpoint = cp;
    this.game.events.emit('hint', 'Checkpoint salvo');
  }
  restoreCheckpoint(cp) {
    const p = this.player; p.motor.teleport(new THREE.Vector3(...cp.pos)); p.yaw = cp.yaw; p.hp = cp.hp; p.armor = cp.armor;
    p.slots.primary = null; p.slots.secondary = null; p.grenades = []; for (const id of cp.loadout) p.give(id); p.current = p.slots.primary ? 'primary' : 'secondary'; p.syncViewmodel();
    for (const w of Object.values(p.slots)) if (w && w.def.magazine !== Infinity) w.reserve = w.def.reserve * 2;
    this.done = new Set(cp.done); this.fired = new Set(cp.fired); this.elapsed = cp.elapsed; this.alarm = cp.alarm; this.squadLost = cp.squadLost;
    for (const k of cp.interacted ?? []) { const it = this.interactables.get(k); if (it) { it.done = true; it.glow.intensity = 0; } }
    for (const [n, st] of Object.entries(cp.groupState)) if (st === 'spawned' && !cp.cleared.includes(n)) { this.groupState[n] = null; this.spawnGroup(n); } else if (cp.cleared.includes(n)) this.groupState[n] = 'spawned';
    for (const b of this.squadBots) b.motor.teleport(p.pos.clone().add(new THREE.Vector3(rand(-2, 2), 0.1, rand(-2, 2))));
    this.objIndex = cp.objIndex; this.checkpointData = cp; this.lastCheckpoint = cp;
    this.game.events.emit('hint', 'Retomando do checkpoint: ' + cp.name);
  }
  // ---------- dano/morte ----------
  onKill(victim, info) {
    super.onKill(victim, info);
    if (victim === this.player) { this.game.after(2.5, () => this.finish(false, 'Sargento Lia Moraes foi abatida.')); return; }
    if (victim.squad) { this.squadLost++; this.radio(null, `${victim.name} abatido!`); if (this.squadBots.every(b => !b.alive) && this.obj?.type === 'escort') this.finish(false, 'O esquadrão foi eliminado.'); }
    if (victim.team === 'CIV') { this.civLost = (this.civLost ?? 0) + 1; this.game.events.emit('hint', 'Um civil foi atingido!'); const o = this.obj; if (o?.type === 'protect' && this.civilians.filter(c => c.alive).length < (o.min ?? 1)) this.finish(false, 'Os civis não sobreviveram.'); }
    if (victim.group && this.groupAlive(victim.group) === 0) this.fire('dead:' + victim.group);
    if (victim.isBoss) this.fire('dead:boss');
  }
  onDamage(victim, info) {
    if (victim.isBoss && victim.alive) { const pct = victim.hp / victim.maxHp; for (const th of [0.66, 0.33]) if (pct < th && !this.fired.has('boss' + th)) { this.fired.add('boss' + th); this.fire('health:boss<' + th); } }
    if (this.m.stealth && !this.alarm && victim.team === 'INS' && victim.alive && info.attacker === this.player) { victim.passive = false; victim.intel(this.player, this.player.pos); this.suspicion += 0.5; }
  }
  finish(success, reason) {
    if (this.finished) return; this.finished = true; this.ended = true;
    const p = this.player; const acc = p.stats.shots ? p.stats.hits / p.stats.shots : 0; const st = this.m.stars;
    let stars = 0; if (success) { stars = 1; if (this.elapsed <= st.time) stars++; if (acc >= st.accuracy && this.squadLost === 0 && !(this.m.stealth && this.alarm && st.noAlarm)) stars++; }
    const r = { success, reason, stars, time: this.elapsed, accuracy: acc, kills: p.stats.kills, squadLost: this.squadLost };
    if (success) this.run(this.m.onSuccess ?? []);
    this.game.after(success ? 2.5 : 1.5, () => this.game.events.emit('missionEnd', r));
  }
  // ---------- laço ----------
  update(dt) {
    if (this.finished) { this.tickDialogue(dt); return; }
    const g = this.game, p = this.player; this.elapsed += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); this.run(t.actions); } }
    this.tickDialogue(dt);
    // zonas
    for (const [name, z] of Object.entries(this.world.zones)) { if (z.box.containsPoint(p.pos)) this.fire('enter:' + name); }
    for (const [i, t] of (this.m.triggers ?? []).entries()) if (t.on.startsWith('timer:') && !this.fired.has('t' + i) && this.elapsed >= Number(t.on.slice(6))) { this.fired.add('t' + i); this.run(t.actions); }
    // tarefas especiais dos inimigos e esquadrão
    for (const b of [...this.enemies(), ...this.squadBots]) {
      if (!b.alive) continue;
      const t = b.task;
      if (t?.type === 'patrol-route' && t.route.length) { const tgt = t.route[t.idx % t.route.length]; if (b.pos.distanceTo(tgt) < 1.6) { t.idx++; if (t.once && t.idx >= t.route.length) b.task = { type: 'hold', pos: tgt, radius: 2 }; } }
      if (b.team === 'INS' && this.alarm && b.missionTask?.type !== 'hunt' && Math.random() < dt * 0.05) b.task = { type: 'goto', pos: p.pos.clone(), radius: 4 };
    }
    // furtividade
    if (this.m.stealth && !this.alarm) {
      let seen = false;
      for (const b of this.enemies()) { if (!b.alive) continue; const mm = b.memory.get(p); if (mm?.seen && g.time - mm.t < 0.3) { seen = true; const d = b.pos.distanceTo(p.pos); this.suspicion += dt * (p.motor.crouching ? 0.6 : 1.1) * (d < 8 ? 2.2 : d < 18 ? 1.0 : 0.45) / (this.m.stealth.detectTime ?? 1.4); } }
      if (!seen) this.suspicion = Math.max(0, this.suspicion - dt * 0.25);
      if (this.suspicion >= 1) this.raiseAlarm();
    }
    // objetivos
    const o = this.obj; if (!o) return; this.objState.t += dt;
    switch (o.type) {
      case 'reach': if (this.world.zones[o.zone]?.box.containsPoint(p.pos)) this.completeObjective(); break;
      case 'kill': if (this.groupState[o.group] === 'spawned' && this.groupAlive(o.group) === 0 && this.groups.get(o.group)?.length) this.completeObjective(); break;
      case 'killall': { const alive = this.enemies().filter(b => b.alive).length; if (this.enemies().length && alive === 0 && this.objState.t > 1) this.completeObjective(); break; }
      case 'hold': { const z = this.world.zones[o.zone]; if (z?.box.containsPoint(p.pos)) this.objState.progress += dt; this.objective = `${o.text} (${Math.max(0, Math.ceil(o.time - this.objState.progress))}s)`; if (this.objState.progress >= o.time) this.completeObjective(); break; }
      case 'survive': this.objective = `${o.text} (${Math.max(0, Math.ceil(o.time - this.objState.t))}s)`; if (this.objState.t >= o.time) this.completeObjective(); break;
      case 'protect': { const alive = this.civilians.filter(c => c.alive && (!o.civs || o.civs.includes(c.civId))).length; this.objective = `${o.text} — civis vivos: ${alive}`; if (o.group && this.groupState[o.group] === 'spawned' && this.groupAlive(o.group) === 0) this.completeObjective(); else if (o.time && this.objState.t >= o.time) this.completeObjective(); break; }
      case 'defuse': { const it = this.interactables.get(o.target); if (it && !it.done) { it.timer -= dt; it.mesh.userData.setText?.(Math.max(0, it.timer).toFixed(1).padStart(4, '0')); this.objective = `${o.text} — ${fmtTime(it.timer)}`; it.beep = (it.beep ?? 0) - dt; if (it.beep <= 0) { it.beep = it.timer > 20 ? 1 : 0.4; g.audio.play('beep', it.mesh.position, { volume: 0.6 }); } if (it.timer <= 0) { this.run([{ explode: this.m.interactables.find(x => x.id === o.target).point }]); this.finish(false, 'A carga explodiu.'); } } break; }
      case 'escort': { const end = this.pt(o.point); const ok = this.squadBots.some(b => b.alive && b.pos.distanceTo(end) < 4); if (ok) this.completeObjective(); break; }
      case 'boss': { const boss = this.enemies().find(b => b.isBoss); if (boss && !boss.alive) this.completeObjective(); break; }
      case 'extract': if (this.world.zones[o.zone]?.box.containsPoint(p.pos)) this.completeObjective(); break;
      default: break;
    }
  }
  tickDialogue(dt) {
    this.dlgT -= dt;
    if (this.dlgT <= 0 && this.dialogue.length) {
      const d = this.dialogue.shift(); const dur = Math.max(2.5, d.text.length * 0.065);
      this.game.events.emit('subtitle', { who: d.who, text: d.text, dur }); this.game.audio.radio(d.text, { voice: d.voice ?? (d.who.includes('Lia') ? 'lia' : d.who.includes('Arraia') ? 'vilao' : 'neutro') }); this.dlgT = dur + 0.3;
    }
  }
  hudInfo() { return { phase: 'live', time: this.elapsed, timeText: fmtTime(this.elapsed), score: { FT: 0, INS: 0 }, objective: this.objective, campaign: true, missionName: `${this.m.name} · ${this.alarm ? 'ALARME' : this.m.stealth ? `furtividade ${Math.round(this.suspicion * 100)}%` : this.m.location}` }; }
  isFrozen() { return false; }
  dispose() { for (const it of this.interactables.values()) { this.game.scene.remove(it.mesh); this.game.scene.remove(it.glow); } }
}
