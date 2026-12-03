import * as THREE from 'three';
import { BaseMode } from './BaseMode.js';
import { Actor } from '../../entities/Actor.js';
import { APPEARANCES } from '../../entities/CharacterModel.js';
import { rand, fmtTime } from '../../core/util.js';

export const TRAINING_LEVELS = {
  facil: { label: 'Fácil', duration: 60, maxTargets: 2, moving: 0.2, speed: 1.6, stay: 4.0, minDist: 8, maxDist: 22 },
  medio: { label: 'Médio', duration: 60, maxTargets: 3, moving: 0.45, speed: 3.0, stay: 2.6, minDist: 10, maxDist: 32 },
  dificil: { label: 'Difícil', duration: 60, maxTargets: 4, moving: 0.7, speed: 4.5, stay: 1.6, minDist: 12, maxDist: 45 },
};

/** Alvo de treino: manequim com rig (mesmas hitboxes dos inimigos). */
class Dummy extends Actor {
  takeDamage(info) {
    if (!this.alive) return 0;
    this.mode.hit(this, info.zone ?? 'chest');
    this.alive = false; this.model.die(this.yaw); this.downT = 0;
    return 100;
  }
}

/** Treino de mira: alvos estáticos e móveis, dificuldade, precisão, reinício rápido. */
export class TrainingMode extends BaseMode {
  constructor(game, cfg) {
    super(game, cfg); this.kind = 'treino'; this.level = TRAINING_LEVELS[cfg.level ?? 'medio']; this.phase = 'ready';
    this.stats = { hits: 0, heads: 0, shots: 0, spawned: 0, missedTimeout: 0, reaction: [] }; this.score = { FT: 0, INS: 0 };
    this.targets = [];
  }
  async setup() {
    const g = this.game;
    for (let i = 0; i < this.level.maxTargets + 2; i++) {
      const d = await g.addActor({ team: 'INS', name: 'Alvo ' + (i + 1), appearance: { ...APPEARANCES.WORKER, tint: { Worker_Yellow: '#d2691e', Worker_Vest: '#f0e6d2', LightBrown: '#8a8a8a' } } }, Dummy);
      d.mode = this; d.alive = false; d.model.root.visible = false; d.slots.secondary = null; this.targets.push(d);
    }
    this.restart();
  }
  restart() {
    const p = this.player; const s = this.game.world.spawns.player[0] ?? this.game.world.spawns.FT[0];
    p.spawn(s.pos.clone(), s.yaw); p.slots.primary = null; p.give(this.cfg.weapon ?? 'r_eagle'); p.armor = 100;
    for (const w of Object.values(p.slots)) if (w) w.reserve = 9999;
    this.stats = { hits: 0, heads: 0, shots: 0, spawned: 0, missedTimeout: 0, reaction: [] }; this.score = { FT: 0, INS: 0 };
    p.stats.shots = 0; p.stats.hits = 0;
    for (const t of this.targets) { t.alive = false; t.model.root.visible = false; }
    this.phase = 'countdown'; this.time = 3; this.ended = false;
    this.objective = `Treino ${this.level.label}: acerte o máximo de alvos em ${this.level.duration} s`;
    this.game.events.emit('trainingRestart');
  }
  spawnTarget() {
    const t = this.targets.find(x => !x.alive && (x.downT ?? 9) > 0.6); if (!t) return;
    const lane = this.game.world.points; const L = this.level;
    const ang = rand(-0.55, 0.55); const d = rand(L.minDist, L.maxDist);
    const p = this.player.pos; const yaw0 = this.game.world.spawns.player[0]?.yaw ?? 0;
    const fwd = new THREE.Vector3(-Math.sin(yaw0 + ang), 0, -Math.cos(yaw0 + ang));
    let pos = p.clone().addScaledVector(fwd, d); pos = this.game.world.nav.closest(pos) ?? pos;
    t.spawn(pos, yaw0 + Math.PI + rand(-0.4, 0.4)); t.model.root.visible = true; t.slots.secondary = null; t.current = 'melee'; t.model.attachWeapon(null); t.model.armed = false;
    t.moving = Math.random() < L.moving; t.dir = Math.random() < 0.5 ? -1 : 1; t.life = L.stay * (t.moving ? 1.4 : 1); t.born = this.game.time;
    this.stats.spawned++;
    void lane;
  }
  hit(t, zone) {
    this.stats.hits++; if (zone === 'head') this.stats.heads++; this.stats.reaction.push(this.game.time - t.born);
    const pts = (zone === 'head' ? 150 : 100) + Math.round(Math.max(0, t.life) * 20);
    this.score.FT += pts; this.game.events.emit('hitmarker', { zone, kill: true }); this.game.events.emit('trainingHit', { zone, pts });
  }
  firingBlocked() { return this.phase !== 'live'; }
  update(dt) {
    const g = this.game;
    if (this.phase === 'countdown') { this.time -= dt; if (this.time <= 0) { this.phase = 'live'; this.time = this.level.duration; g.audio.play('wave_start', null, { bus: 'ui' }); } return; }
    if (this.phase !== 'live') return;
    this.time -= dt;
    const alive = this.targets.filter(t => t.alive);
    if (alive.length < this.level.maxTargets) this.spawnTarget();
    for (const t of this.targets) {
      if (!t.alive) { t.downT = (t.downT ?? 0) + dt; if (t.downT > 0.8) t.model.root.visible = false; t.model.update(dt, { vel: new THREE.Vector3(), yaw: t.yaw, aiming: false }); continue; }
      t.life -= dt;
      const right = new THREE.Vector3(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
      const v = t.moving ? right.multiplyScalar(this.level.speed * t.dir) : new THREE.Vector3();
      if (t.moving) { const next = t.pos.clone().addScaledVector(v, dt); if (!g.world.collision.visible(t.pos.clone().setY(t.pos.y + 1), next.clone().setY(next.y + 1).addScaledVector(v.clone().normalize(), 0.5))) t.dir *= -1; else t.pos.copy(next); }
      t.model.root.position.copy(t.pos); t.model.update(dt, { vel: v, yaw: t.yaw, pitch: 0, aiming: false });
      if (t.life <= 0) { t.alive = false; t.downT = 1; t.model.root.visible = false; this.stats.missedTimeout++; }
    }
    if (this.time <= 0) this.end();
  }
  end() {
    this.phase = 'end'; this.ended = true; for (const t of this.targets) { t.alive = false; t.model.root.visible = false; }
    const p = this.player; const acc = p.stats.shots ? this.stats.hits / p.stats.shots : 0;
    const avgReact = this.stats.reaction.length ? this.stats.reaction.reduce((a, b) => a + b, 0) / this.stats.reaction.length : 0;
    this.result = { training: true, score: this.score.FT, hits: this.stats.hits, heads: this.stats.heads, shots: p.stats.shots, accuracy: acc, reaction: avgReact, missed: this.stats.missedTimeout, level: this.level.label, won: true };
    this.game.events.emit('matchEnd', this.result);
  }
  hudInfo() {
    const p = this.player; const acc = p.stats.shots ? Math.round((this.stats.hits / p.stats.shots) * 100) : 0;
    return { phase: this.phase, time: this.time, timeText: this.phase === 'countdown' ? String(Math.ceil(this.time)) : fmtTime(this.time), score: { FT: this.score.FT, INS: 0 }, objective: this.objective, training: { hits: this.stats.hits, heads: this.stats.heads, acc, shots: p.stats.shots } };
  }
}
