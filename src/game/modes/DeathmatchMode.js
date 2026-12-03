import * as THREE from 'three';
import { BaseMode } from './BaseMode.js';
import { fmtTime, pick, rand } from '../../core/util.js';
import { decideBuy } from '../../ai/EconomyPolicy.js';

export const ARENAS = {
  pistola: { label: 'Arena: só pistolas', weapons: ['p_guard', 'p_viper', 'p_tiger'], start: ['p_tiger'] },
  faca: { label: 'Arena: só facas', weapons: [], start: [] },
  sniper: { label: 'Arena: só snipers', weapons: ['sn_hawk', 'sn_condor'], start: ['sn_hawk'] },
};

/**
 * Mata-mata em equipe (8v8), mata-mata livre (você + 9 bots) e arenas especiais.
 * Respawn com proteção de 2 s, limite de pontos e de tempo.
 */
export class DeathmatchMode extends BaseMode {
  constructor(game, cfg) {
    super(game, cfg);
    this.ffa = cfg.kind === 'ffa'; this.kind = cfg.kind; this.arena = cfg.arena ? ARENAS[cfg.arena] : null;
    this.scoreLimit = cfg.scoreLimit ?? (this.ffa ? 30 : 100); this.timeLimit = cfg.timeLimit ?? 600; this.respawnTime = 3; this.protect = 2;
    this.dead = new Map(); this.phase = 'live'; this.time = this.timeLimit;
    this.allowedWeapons = this.arena?.weapons ?? null;
    game.friendlyFire = false;
  }
  async setup() {
    const g = this.game, c = this.cfg;
    if (this.ffa) await this.addBots('FFA', c.enemies ?? 9, c.difficulty);
    else { const mine = c.team ?? 'FT', other = mine === 'FT' ? 'INS' : 'FT'; await this.addBots(mine, c.allies ?? 7, c.difficulty); await this.addBots(other, c.enemies ?? 8, c.difficulty); }
    for (const a of g.actors) this.respawn(a, true);
    this.objective = this.ffa ? `Primeiro a ${this.scoreLimit} abates vence` : `Primeiro time a ${this.scoreLimit} abates vence`;
    if (this.arena) this.objective = this.arena.label + ' — ' + this.objective;
  }
  loadout(a) {
    a.slots.primary = null; a.grenades = [];
    if (this.arena) {
      if (this.cfg.arena === 'faca') { a.slots.secondary = null; a.current = 'melee'; }
      else { const id = a.isBot ? pick(this.arena.weapons) : (this.chosen ?? this.arena.start[0]); a.give(id); if (id.startsWith('p_')) a.slots.primary = null; }
    } else {
      const id = a.isBot ? pick(['r_eagle', 'r_falcon', 'r_lynx', 's_wasp', 'sg_bull', 'sn_hawk', 'r_eagle', 'r_falcon']) : (this.chosen ?? (a.team === 'INS' ? 'r_falcon' : 'r_eagle'));
      a.give(id); if (Math.random() < 0.5 || !a.isBot) a.give('flash'); a.give('he');
    }
    a.armor = 100; a.helmet = true; a.money = 0;
    a.current = a.slots.primary ? 'primary' : a.slots.secondary ? 'secondary' : 'melee';
    this.game.refreshHeldModel(a); a.onWeaponChange?.();
  }
  respawn(a, initial = false) {
    const s = this.safeSpawn(a);
    a.spawn(s.pos.clone().add(new THREE.Vector3(rand(-0.5, 0.5), 0.05, rand(-0.5, 0.5))), s.yaw, { protect: initial ? 0 : this.protect });
    this.loadout(a);
    if (a.isBot) { a.memory.clear(); a.target = null; a.task = null; }
  }
  onKill(victim, info) {
    super.onKill(victim, info);
    const k = info.attacker;
    if (k && k !== victim) { if (this.ffa) k.stats.score = k.stats.kills; else if (k.team !== victim.team) this.score[k.team]++; }
    this.dead.set(victim, this.respawnTime);
    this.checkEnd();
  }
  checkEnd() {
    if (this.ended) return;
    if (this.ffa) { const top = [...this.game.actors].sort((a, b) => b.stats.kills - a.stats.kills)[0]; if (top.stats.kills >= this.scoreLimit) this.finish(top); }
    else if (this.score.FT >= this.scoreLimit || this.score.INS >= this.scoreLimit) this.finish(this.score.FT >= this.scoreLimit ? 'FT' : 'INS');
  }
  finish(w) {
    if (this.ended) return; this.ended = true; this.phase = 'end';
    const p = this.player;
    if (this.ffa) { const ranking = [...this.game.actors].sort((a, b) => b.stats.kills - a.stats.kills); const pos = ranking.indexOf(p) + 1; this.result = { winner: ranking[0].name, won: ranking[0] === p, place: pos, ranking: ranking.map(a => a.name), score: p.stats.kills }; }
    else { const winner = w === 'time' ? (this.score.FT === this.score.INS ? 'draw' : this.score.FT > this.score.INS ? 'FT' : 'INS') : w; this.result = { winner, won: winner === p.team, draw: winner === 'draw', score: { ...this.score }, mine: p.team }; }
    this.game.after(3, () => this.game.events.emit('matchEnd', this.result));
  }
  botBuyList() { return []; }
  update(dt) {
    if (this.ended) return;
    this.time -= dt; if (this.time <= 0) { this.finish('time'); return; }
    for (const [a, t] of [...this.dead]) { const n = t - dt; if (n <= 0) { this.dead.delete(a); this.respawn(a); if (a.isPlayer) this.spectate = null; } else this.dead.set(a, n); }
    // tarefas dos bots: caçar
    for (const b of this.game.actors) if (b.isBot && b.alive && (!b.task || b.task.done || this.game.time - (b.taskT ?? 0) > 12)) { b.taskT = this.game.time; b.task = { type: 'goto', pos: this.game.world.nav.random(null), label: 'caçando' }; }
  }
  hudInfo() {
    const p = this.player; const ranking = this.ffa ? [...this.game.actors].sort((a, b) => b.stats.kills - a.stats.kills) : null;
    return { phase: this.phase, time: this.time, timeText: fmtTime(this.time), score: this.ffa ? { FT: p.stats.kills, INS: ranking[0] === p ? (ranking[1]?.stats.kills ?? 0) : ranking[0].stats.kills } : this.score, objective: this.objective, ffa: this.ffa, place: ranking ? ranking.indexOf(p) + 1 : 0, respawnIn: this.dead.get(p) ?? 0, scoreLimit: this.scoreLimit };
  }
}
export { decideBuy };
