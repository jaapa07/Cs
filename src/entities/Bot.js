import * as THREE from 'three';
import { Actor } from './Actor.js';
import { MOVE } from '../physics/CharacterMotor.js';
import { DIFFICULTY } from '../ai/Difficulty.js';
import { sel, seq, cond, act, R, S, F } from '../ai/BehaviorTree.js';
import { Noise1D, angleDiff, clamp, rand, pick } from '../core/util.js';
import { WEAPONS } from '../data/weapons.js';

const _wish = new THREE.Vector3(), _to = new THREE.Vector3(), _eye = new THREE.Vector3();
let BOT_SEQ = 0;

/**
 * Bot com percepção honesta (visão em cone + linha de visada + fumaça + flash, audição de ruídos),
 * Behavior Tree, navegação por navmesh, mira humanizada e as mesmas regras de armas do jogador.
 */
export class Bot extends Actor {
  constructor(game, opts) {
    super(game, { ...opts, isBot: true });
    this.setDifficulty(opts.difficulty ?? 'veterano');
    this.memory = new Map(); this.target = null; this.seenTime = 0; this.aimPoint = 'chest';
    this.path = null; this.pathIdx = 0; this.pathGoal = null; this.repathT = 0; this.stuckT = 0; this.lastPos = new THREE.Vector3(); this.progressT = 0;
    this.percT = (BOT_SEQ++ % 5) * 0.04; this.brainT = Math.random() * 0.1;
    this.noiseX = new Noise1D(Math.random() * 99); this.noiseY = new Noise1D(Math.random() * 99);
    this.strafeDir = 1; this.strafeT = 0; this.burst = 0; this.burstPause = 0; this.task = null; this.state = 'idle'; this.trace = [];
    this.moveGoal = null; this.lookGoal = null; this.walk = false; this.crouch = false; this.firing = false; this.grenadeCd = rand(3, 8); this.boughtRound = -1; this.bombIntent = null;
    this.role = 'rifler'; this.voiceCd = 0; this.plan = {}; this.cover = null; this.coverT = 0;
    this.brain = this.buildBrain();
  }
  setDifficulty(d) { this.diffName = d; this.d = DIFFICULTY[d] ?? DIFFICULTY.veterano; }
  get weapon() { return this.current === 'grenade' ? null : this.slots[this.current] ?? null; }

  // ---------- percepção ----------
  canSee(e) {
    if (this.flash > 0.6) return false;
    const eye = this.eye; const d = eye.distanceTo(e.pos); if (d > this.d.sightRange) return false;
    _to.copy(e.pos).sub(eye).setY(0).normalize();
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    if (d > 2.5 && fwd.dot(_to) < Math.cos(THREE.MathUtils.degToRad(this.d.fov / 2))) return false;
    const col = this.game.world.collision; const fx = this.game.effects;
    // testa cabeça e peito (alvo parcialmente encoberto ainda é visível)
    for (const h of [e.motor.eyeHeight + 0.05, e.motor.height * 0.6]) {
      const p = new THREE.Vector3(e.pos.x, e.pos.y + h, e.pos.z);
      if (col.visible(eye, p) && !fx.smokeBlocks(eye, p)) { if (e.flash > 0 && d > 40) continue; return true; }
    }
    return false;
  }
  perceive() {
    const g = this.game; const now = g.time;
    for (const e of g.enemiesOf(this)) {
      if (this.canSee(e)) {
        const m = this.memory.get(e) ?? {}; m.pos = e.pos.clone(); m.t = now; m.seen = true; m.vel = e.motor.vel.clone(); this.memory.set(e, m);
        if (g.player && this.team === g.player.team && this.team !== 'FFA') e.spottedT = now + 1.2; // aparece no radar do jogador
        this.game.mode?.shareIntel?.(this, e); // comunicação por rádio com o time
      }
    }
    for (const n of g.noises) {
      if (!n.source || n.source === this || (n.source.team === this.team && this.team !== 'FFA') || !n.source.alive) continue;
      const d = n.pos.distanceTo(this.pos); if (d > n.radius * this.d.hearing) continue;
      const m = this.memory.get(n.source);
      if (!m || now - m.t > 0.8) this.memory.set(n.source, { pos: n.pos.clone().add(new THREE.Vector3(rand(-2, 2) * d / 20, 0, rand(-2, 2) * d / 20)), t: now, seen: false, heard: n.kind });
    }
    for (const [e, m] of this.memory) if (!e.alive || now - m.t > 12) this.memory.delete(e);
  }
  /** Levou tiro de quem não estava vendo: lembra de onde veio e reage (mais rápido nos níveis altos). */
  takeDamage(info) {
    const r = super.takeDamage(info);
    const a = info?.attacker;
    if (this.alive && a && a !== this && a.alive && (a.team !== this.team || this.team === 'FFA')) {
      const m = this.memory.get(a);
      if (!m || this.game.time - m.t > 0.5) this.memory.set(a, { pos: a.pos.clone(), t: this.game.time - (1 - (this.d.tactics ?? 0)) * 0.6, seen: false, heard: 'hit' });
      if (Math.random() < (this.d.tactics ?? 0)) { this.lookGoal = a.eye.clone(); this.brainT = Math.min(this.brainT, 0.05); }
    }
    return r;
  }
  /** Procura um ponto próximo da navmesh onde o inimigo não enxerga nem a cabeça nem o peito. */
  findCover(threat) {
    const nav = this.game.world.nav, col = this.game.world.collision; if (!nav?.ok) return null;
    const te = threat.eye ?? threat.pos.clone().setY(threat.pos.y + 1.6);
    const dSelf = this.pos.distanceTo(threat.pos);
    let best = null, bs = Infinity;
    for (const r of [2.5, 4.5, 7]) for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + r;
      const p = nav.closest(this.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r))); if (!p) continue;
      if (Math.abs(p.y - this.pos.y) > 1.5) continue;
      if (col.visible(te, p.clone().setY(p.y + 1.5)) || col.visible(te, p.clone().setY(p.y + 1.0))) continue;
      const sc = p.distanceTo(this.pos) + (p.distanceTo(threat.pos) < dSelf - 1 ? 5 : 0);
      if (sc < bs) { bs = sc; best = p; }
    }
    return best;
  }
  intel(e, pos) { const m = this.memory.get(e); if (!m || !m.seen || this.game.time - m.t > 1) this.memory.set(e, { pos: pos.clone(), t: this.game.time - 0.5, seen: false, radio: true }); }
  visibleEnemies() { const now = this.game.time; return [...this.memory].filter(([e, m]) => m.seen && now - m.t < 0.35 && e.alive).map(([e]) => e); }
  lastKnown() { let best = null; for (const [e, m] of this.memory) if (e.alive && (!best || m.t > best.m.t)) best = { e, m }; return best; }

  // ---------- comportamento ----------
  buildBrain() {
    return sel('raiz',
      seq('cego', cond('flash', () => this.flash > 1.0), act('recuar', () => { this.state = 'cego'; const lk = this.lastKnown(); if (lk) { this.lookGoal = lk.m.pos.clone().setY(lk.m.pos.y + 1.4); if (Math.random() < 0.3) this.firing = true; } this.moveGoal = this.retreatPoint(); this.walk = false; return R; })),
      seq('combate', cond('inimigo visível', () => this.pickTarget()), act('lutar', () => this.combat())),
      seq('compra', cond('fase de compra', () => this.game.mode?.canBuy?.(this) && this.boughtRound !== this.game.mode.round), act('comprar', () => this.doBuy())),
      seq('tarefa urgente', cond('tarefa', () => this.task?.urgent), act('executar', () => this.doTask())),
      seq('investigar', cond('ouviu/viu recentemente', () => { const lk = this.lastKnown(); return lk && this.game.time - lk.m.t < 4 && this.task?.type !== 'plant' && this.task?.type !== 'defuse'; }), act('investigar', () => this.investigate())),
      seq('tarefa', cond('tem tarefa', () => !!this.task), act('executar', () => this.doTask())),
      act('patrulhar', () => this.patrol()),
    );
  }
  pickTarget() {
    if (this.passive) return false;
    const vis = this.visibleEnemies(); if (!vis.length) { if (this.target && !vis.includes(this.target)) { this.target = null; this.seenTime = 0; } return false; }
    if (this.target && vis.includes(this.target) && Math.random() < this.d.focus) return true;
    vis.sort((a, b) => a.pos.distanceTo(this.pos) - b.pos.distanceTo(this.pos));
    if (this.target !== vis[0]) { this.target = vis[0]; this.seenTime = 0; this.aimPoint = Math.random() < this.d.headChance ? 'head' : 'chest'; this.aimErr = this.d.aimError * (1.2 + Math.random()); if (this.voiceCd <= 0) { this.game.mode?.botCallout?.(this, this.target); this.voiceCd = 4; } }
    return true;
  }
  combat() {
    const t = this.target; this.state = 'combate';
    const w = this.weapon;
    // troca de arma
    if (!w || (w.ammo === 0 && w.reserve === 0)) { this.switchTo(this.slots.primary?.ammo ? 'primary' : this.slots.secondary?.ammo ? 'secondary' : 'melee'); }
    else if (w.ammo === 0 && this.current === 'primary' && this.slots.secondary?.ammo > 0 && t.pos.distanceTo(this.pos) < 15) this.switchTo('secondary');
    else if (w.ammo === 0) this.reload();
    const h = this.aimPoint === 'head' ? t.motor.eyeHeight + 0.02 : t.motor.height * 0.62;
    // antecipação do movimento do alvo
    const lead = t.motor.vel.clone().multiplyScalar(0.06 * (1 - this.d.focus * 0.5));
    this.lookGoal = t.pos.clone().add(lead).setY(t.pos.y + h);
    const d = t.pos.distanceTo(this.pos);
    // movimento de combate: strafe / parar para atirar / agachar
    this.strafeT -= 0.1; if (this.strafeT <= 0) { this.strafeT = rand(0.4, 1.2); this.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    const lowHp = this.hp < 30 && this.d.strafe > 0.5 && d < 25;
    const tac = this.d.tactics ?? 0;
    // cobertura: recarregar ou se recompor fora da linha de tiro, depois voltar a espiar
    const needReload = w && w.def.slot !== 'melee' && w.ammo <= Math.ceil(w.def.magazine * 0.15) && w.reserve > 0;
    const hurt = this.lastHurt < 1.2 && this.hp < 55;
    if (this.coverT <= 0 && (needReload || hurt) && d > 5 && Math.random() < tac) { this.cover = this.findCover(t); this.coverT = this.cover ? 2.2 + Math.random() : 0; }
    if (this.coverT > 0 && this.cover) {
      this.moveGoal = this.cover.clone(); this.walk = false; this.state = 'cobertura';
      if (needReload && this.pos.distanceTo(this.cover) < 1.2) this.reload();
    }
    else if (lowHp) { this.moveGoal = this.retreatPoint(); this.walk = false; }
    else if (w?.def.slot === 'melee' || (w?.def.id === 'sg_bull' && d > 6)) { this.moveGoal = t.pos.clone(); this.walk = false; }
    else if (Math.random() < this.d.strafe) { const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.moveGoal = this.pos.clone().addScaledVector(right, this.strafeDir * 3); this.walk = d > 20 && this.d.burstDiscipline > 0.6; }
    else this.moveGoal = null;
    this.crouch = !!(w && (w.def.heavy || (w.def.auto && d > 22 && this.d.burstDiscipline > 0.6)) && Math.random() < 0.7);
    if (this.task?.type === 'defuse' && this.interacting) this.moveGoal = null;
    // decisão de disparo
    const err = Math.abs(angleDiff(this.yaw, this.desiredYaw ?? this.yaw)) + Math.abs((this.desiredPitch ?? this.pitch) - this.pitch);
    const tol = Math.max(0.012, Math.atan2(0.35, d));
    this.firing = this.seenTime >= this.d.reaction && err < tol * 2.2 && w && w.ammo > 0;
    if (this.firing && w?.def.auto && d > 14) { // rajadas controladas
      if (this.burstPause > 0) { this.firing = false; } else if (++this.burst > Math.round(3 + (1 - this.d.burstDiscipline) * 10)) { this.burst = 0; this.burstPause = 0.25 + this.d.burstDiscipline * 0.25; this.firing = false; }
    }
    // parar para atirar (contra-strafe): o primeiro tiro sai preciso
    if (this.firing && this.coverT <= 0 && d > 8 && w && w.def.slot !== 'melee' && w.def.id !== 'sg_bull' && Math.random() < tac * 0.8) this.moveGoal = null;
    if (w?.def.scope && w.scope === 0 && d > 10) this.toggleScope();
    return R;
  }
  retreatPoint() {
    const lk = this.lastKnown(); if (!lk) return null;
    const away = this.pos.clone().sub(lk.m.pos).setY(0).normalize().multiplyScalar(6);
    return this.game.world.nav.closest(this.pos.clone().add(away)) ?? null;
  }
  investigate() {
    const lk = this.lastKnown(); this.state = 'investigar';
    this.moveGoal = lk.m.pos.clone(); this.lookGoal = lk.m.pos.clone().setY(lk.m.pos.y + 1.5); this.walk = this.d.burstDiscipline > 0.6 && Math.random() < 0.5;
    // pré-mira e pré-disparo (elite/pesadelo)
    if (lk.m.seen && this.game.time - lk.m.t < 1.5 && Math.random() < this.d.prefire * 0.1 && this.weapon?.ammo > 0) this.firing = true;
    // granada no último ponto conhecido
    if (this.grenadeCd <= 0 && this.grenades.length && this.pos.distanceTo(lk.m.pos) > 8 && this.pos.distanceTo(lk.m.pos) < 30) this.useGrenade(lk.m.pos);
    if (this.pos.distanceTo(lk.m.pos) < 2) this.memory.delete(lk.e);
    return R;
  }
  useGrenade(at, prefer) {
    const allowed = this.grenades.filter(g => this.d.grenades.includes(g)); if (!allowed.length) return false;
    const type = prefer && allowed.includes(prefer) ? prefer : pick(allowed.filter(g => g !== 'smoke' && g !== 'decoy')) ?? null; if (!type) return false;
    const d = at.distanceTo(this.pos); const dir = at.clone().sub(this.eye);
    this.yaw = Math.atan2(-dir.x, -dir.z); this.pitch = clamp(Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) + 0.35 * clamp(d / 25, 0.2, 1), -0.5, 1.0);
    this.game.throwGrenade(this, type, clamp(d / 22, 0.3, 1)); this.grenadeCd = rand(8, 16);
    this.game.mode?.botGrenadeCall?.(this, type);
    return true;
  }
  doBuy() {
    this.state = 'comprando'; this.boughtRound = this.game.mode.round;
    const list = this.game.mode.botBuyList(this);
    for (const id of list) this.buy(id);
    if (this.slots.primary) this.current = 'primary';
    this.onWeaponChange?.();
    return S;
  }
  doTask() {
    const t = this.task; this.state = t.label ?? t.type;
    switch (t.type) {
      case 'plant': case 'defuse':
        if (this.pos.distanceTo(t.pos) > (t.radius ?? 1.0)) { this.moveGoal = t.pos.clone(); this.walk = false; this.lookGoal = null; this.game.mode?.cancelUse?.(this); }
        else { this.moveGoal = null; this.lookGoal = t.pos.clone(); this.game.mode?.use?.(this, 0.1); }
        return R;
      case 'hold': case 'guard': {
        const far = this.pos.distanceTo(t.pos) > (t.radius ?? 1.5);
        this.moveGoal = far ? t.pos.clone() : null; this.walk = !!t.sneak || (!far && false);
        this.lookGoal = !far && t.look ? t.look.clone() : null;
        if (!far && this.grenadeCd <= 0 && t.nade && this.grenades.includes(t.nade.type)) this.useGrenade(t.nade.at, t.nade.type);
        return R;
      }
      case 'patrol-route': { const tgt = t.route[t.idx % t.route.length]; this.moveGoal = tgt.clone(); this.walk = !t.once; this.lookGoal = null; return R; }
      case 'follow': { const lead = t.actor; if (!lead?.alive) return F; const d = this.pos.distanceTo(lead.pos); this.moveGoal = d > (t.radius ?? 3) ? lead.pos.clone() : null; this.walk = d < 6 && lead.motor.speed2D < 3.5; this.lookGoal = d < 6 ? this.pos.clone().add(lead.forward.multiplyScalar(5)).setY(this.pos.y + 1.5) : null; return R; }
      case 'goto': default: {
        if (t.pos && this.pos.distanceTo(t.pos) > (t.radius ?? 1.5)) { this.moveGoal = t.pos.clone(); this.walk = !!t.sneak; this.lookGoal = null; }
        else { this.moveGoal = null; this.lookGoal = t.look?.clone() ?? null; t.done = true; }
        if (t.nade && this.grenadeCd <= 0 && this.grenades.includes(t.nade.type) && t.pos && this.pos.distanceTo(t.nade.from ?? t.pos) < 6) this.useGrenade(t.nade.at, t.nade.type);
        return R;
      }
    }
  }
  patrol() {
    this.state = 'patrulha';
    if (!this.patrolPoint || this.pos.distanceTo(this.patrolPoint) < 2 || this.game.time - (this.patrolT ?? 0) > 20) { this.patrolPoint = this.game.world.nav.random(this.pos, 25); this.patrolT = this.game.time; }
    this.moveGoal = this.patrolPoint; this.walk = false; this.lookGoal = null;
    return R;
  }

  // ---------- navegação ----------
  followPath(dt) {
    const goal = this.moveGoal; _wish.set(0, 0, 0);
    if (!goal) { this.path = null; return; }
    const nav = this.game.world.nav;
    this.repathT -= dt;
    if (!this.path || !this.pathGoal || this.pathGoal.distanceTo(goal) > 1.5 || this.repathT <= 0) {
      this.path = nav.path(this.pos, goal) ?? [goal.clone()]; this.pathIdx = 0; this.pathGoal = goal.clone(); this.repathT = 2.5 + Math.random();
    }
    let wp = this.path[this.pathIdx];
    while (wp && Math.hypot(wp.x - this.pos.x, wp.z - this.pos.z) < 0.55 && this.pathIdx < this.path.length - 1) { this.pathIdx++; wp = this.path[this.pathIdx]; }
    if (!wp) return;
    const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25 && this.pathIdx >= this.path.length - 1) return;
    _wish.set(dx / d, 0, dz / d);
    // obstáculos dinâmicos (vidro) e degraus: pula se travado
    this.progressT += dt;
    if (this.progressT > 0.8) { const moved = this.lastPos.distanceTo(this.pos); if (moved < 0.35) { this.stuckT++; this.repathT = 0; if (this.stuckT > 1) this.jumpWanted = true; if (this.stuckT > 3) { this.moveGoal = nav.random(this.pos, 4); this.stuckT = 0; } } else this.stuckT = 0; this.lastPos.copy(this.pos); this.progressT = 0; }
  }

  // ---------- mira ----------
  aim(dt) {
    let lookAt = this.lookGoal;
    if (!lookAt && this.path && _wish.lengthSq() > 0) { const wp = this.path[Math.min(this.pathIdx + 1, this.path.length - 1)] ?? this.path[this.pathIdx]; lookAt = new THREE.Vector3(wp.x, this.pos.y + 1.55, wp.z); if (lookAt.distanceTo(this.eye) < 1) lookAt = this.eye.add(_wish.clone().multiplyScalar(5)); }
    if (!lookAt) return;
    _eye.copy(this.eye); const dir = lookAt.clone().sub(_eye);
    let yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    if (this.target && (this.state === 'combate' || this.state === 'cobertura')) {
      this.seenTime += dt;
      // erro humano que diminui enquanto acompanha o alvo
      const settle = Math.max(0.15, 1 - this.seenTime * 1.2); const e = THREE.MathUtils.degToRad(this.aimErr * settle);
      yaw += this.noiseX.at(this.game.time * 1.7) * e; pitch += this.noiseY.at(this.game.time * 1.7) * e * 0.6;
      // compensação de recuo
      const w = this.weapon; if (w) { const idx = Math.min(Math.floor(w.shotIndex), w.def.recoil.pattern.length - 1); const [rx, ry] = w.def.recoil.pattern[Math.max(0, idx)]; yaw += THREE.MathUtils.degToRad(rx * 0.5) * this.d.recoilControl; pitch -= THREE.MathUtils.degToRad(ry * 0.5) * this.d.recoilControl; }
    }
    this.desiredYaw = yaw; this.desiredPitch = pitch;
    const k = 1 - Math.exp(-this.d.turnSpeed * dt * (this.state === 'combate' || this.state === 'cobertura' ? 1 : 0.6));
    this.yaw += angleDiff(this.yaw, yaw) * k; this.pitch += (pitch - this.pitch) * k;
    this.pitch = clamp(this.pitch, -1.3, 1.3);
  }

  update(dt) {
    super.update(dt);
    if (!this.alive) return;
    const g = this.game;
    this.percT -= dt; if (this.percT <= 0) { this.percT = 0.2; this.perceive(); }
    this.grenadeCd -= dt; this.burstPause -= dt; this.voiceCd -= dt; if (this.coverT > 0) { this.coverT -= dt; if (this.coverT <= 0 || (this.weapon && this.weapon.reloading <= 0 && this.weapon.ammo > this.weapon.def.magazine * 0.5 && this.hp > 40 && this.pos.distanceTo(this.cover ?? this.pos) < 1.2 && this.coverT < 1.2)) { this.coverT = 0; this.cover = null; } }
    this.brainT -= dt;
    if (this.brainT <= 0) { this.brainT = 0.1; this.firing = false; this.jumpWanted = false; this.trace.length = 0; const frozen = g.mode?.isFrozen?.(this); if (!frozen || g.mode?.canBuy?.(this)) this.brain.tick({ trace: this.trace }); if (frozen) { this.moveGoal = null; } }
    this.followPath(dt);
    this.aim(dt);
    if (this.firing && this.weapon) { if (this.weapon.def.auto || this.weapon.cooldown <= 0) { const heavy = this.weapon.def.slot === 'melee' && Math.random() < 0.3; if (this.weapon.def.slot !== 'melee' || (this.target && this.target.pos.distanceTo(this.pos) < 2)) this.tryFire(heavy); } }
    else if (this.weapon && !this.target && this.weapon.ammo < this.weapon.def.magazine * 0.4 && this.weapon.reserve > 0 && this.weapon.reloading <= 0) this.reload();
    // movimento
    const frozen = g.mode?.isFrozen?.(this);
    this.motor.setCrouch(this.crouch && this.firing);
    let speed = this.moveSpeedMax * (this.motor.crouching ? MOVE.crouchFactor : this.walk ? MOVE.walkFactor : 1);
    if (frozen) _wish.set(0, 0, 0);
    this.motor.update(dt, _wish, speed, !!this.jumpWanted && this.motor.onGround);
    this.jumpWanted = false;
    const sp = this.motor.speed2D;
    if (this.motor.onGround && sp > 0.5) { this.stepDist += sp * dt; if (this.stepDist > 2.1) { this.stepDist = 0; if (!this.walk && !this.motor.crouching && sp > MOVE.maxSpeed * 0.55) { const surf = g.world.collision.raycast(this.pos.clone().setY(this.pos.y + 0.3), new THREE.Vector3(0, -1, 0), 1)?.surf; g.audio.footstep(surf, this.pos, false); g.noise(this.pos, 22, this, 'step'); } } }
    this.model?.update(dt, { vel: this.motor.vel, yaw: this.yaw, pitch: this.pitch, crouched: this.motor.crouching, interacting: !!this.interacting, recoil: this.weapon?.sinceShot < 0.1 ? 1 : 0, pos: this.pos });
  }
  /** Rótulo para a ferramenta de depuração (F9). */
  debugLabel() { return `${this.name} [${this.d.label}] ${this.state}${this.target ? ' → ' + this.target.name : ''} hp${Math.max(0, Math.round(this.hp))} ${this.weapon?.def.name ?? ''}`; }
}
void WEAPONS; void S;
