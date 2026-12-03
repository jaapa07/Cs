import * as THREE from 'three';
import { Bot } from '../../entities/Bot.js';
import { APPEARANCES } from '../../entities/CharacterModel.js';
import { shuffle, pick } from '../../core/util.js';

export const BOT_NAMES = {
  FT: ['Cabo Ramos', 'Sgt. Duarte', 'Ten. Okada', 'Cabo Bezerra', 'Sd. Vieira', 'Sgt. Tavares', 'Cabo Lima', 'Sd. Andrade', 'Ten. Freitas'],
  INS: ['Corvo', 'Tubarão', 'Piranha', 'Mangue', 'Arraia', 'Ressaca', 'Coral', 'Âncora', 'Maresia', 'Naufrágio'],
  FFA: ['Pardal', 'Gralha', 'Carcará', 'Socó', 'Urubu', 'Bem-te-vi', 'Sabiá', 'Tiziu', 'Cardeal', 'Quero-quero'],
};

/** Base para todos os modos: spawn de bots, placar, espectador, comunicação de rádio entre bots. */
export class BaseMode {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.round = 0; this.phase = 'warmup'; this.time = 0; this.score = { FT: 0, INS: 0 };
    this.feed = []; this.ended = false; this.result = null; this.objective = ''; this.spectate = null; this.startedAt = performance.now();
    this.allowedWeapons = cfg.allowedWeapons ?? null;
  }
  get player() { return this.game.player; }
  async addBots(team, n, difficulty, { names } = {}) {
    const pool = shuffle([...(names ?? BOT_NAMES[team] ?? BOT_NAMES.FFA)]);
    const out = [];
    for (let i = 0; i < n; i++) {
      const aps = team === 'FFA' ? [...APPEARANCES.FT, ...APPEARANCES.INS] : APPEARANCES[team];
      const b = await this.game.addActor({ team, name: pool[i % pool.length] + (i >= pool.length ? ' ' + (i + 1) : ''), appearance: aps[i % aps.length], difficulty }, Bot);
      out.push(b);
    }
    return out;
  }
  spawnPoints(team) { const s = this.game.world.spawns[team]; return s?.length ? s : this.game.world.spawns.FFA; }
  /** Escolhe o ponto de nascimento mais seguro (longe de inimigos vivos). */
  safeSpawn(actor) {
    const pts = this.spawnPoints(actor.team === 'FFA' ? 'FFA' : actor.team);
    const enemies = this.game.enemiesOf(actor);
    let best = pts[0], bestScore = -Infinity;
    for (const p of shuffle([...pts])) { const d = enemies.length ? Math.min(...enemies.map(e => e.pos.distanceTo(p.pos))) : 50; const visible = enemies.some(e => this.game.world.collision.visible(e.eye, p.pos.clone().setY(p.pos.y + 1.5))); const s = d - (visible ? 40 : 0); if (s > bestScore) { bestScore = s; best = p; } }
    return best;
  }
  shareIntel(spotter, enemy) {
    for (const b of this.game.actors) if (b.isBot && b !== spotter && b.alive && b.team === spotter.team && spotter.team !== 'FFA') { if (b.pos.distanceTo(enemy.pos) < 60) b.intel(enemy, enemy.pos); }
  }
  botCallout(bot, enemy) {
    if (!this.player || bot.team !== this.player.team || bot.team === 'FFA' || Math.random() > 0.35) return;
    const where = this.game.world.calloutAt(enemy.pos) || 'perto';
    this.radio(bot, `Contato: ${where}!`);
  }
  botGrenadeCall(bot, type) { if (this.player && bot.team === this.player.team && Math.random() < 0.6) this.radio(bot, { he: 'Granada!', flash: 'Flash saindo!', smoke: 'Fumaça!', molotov: 'Fogo!', incend: 'Fogo!', decoy: 'Decoy!' }[type] ?? 'Granada!', false); }
  radio(actor, text, tts = false) { this.game.events.emit('radio', { from: actor?.name ?? 'Rádio', text, team: actor?.team }); if (tts) this.game.audio.radio(text); else this.game.audio.play('radio', null, { bus: 'voice', volume: 0.25 }); }
  botBuyList() { return []; }
  canBuy() { return false; }
  isFrozen() { return false; }
  onDamage() {}
  onKill(victim, info) {
    if (victim === this.player || (this.spectate === victim)) this.game.after(1.5, () => this.pickSpectate());
    void info;
  }
  pickSpectate(dir = 1) {
    if (this.player?.alive) { this.spectate = null; return; }
    const mates = this.game.actors.filter(a => a.alive && a !== this.player && (this.player.team === 'FFA' || a.team === this.player.team));
    const list = mates.length ? mates : this.game.actors.filter(a => a.alive && a !== this.player);
    if (!list.length) { this.spectate = null; return; }
    const i = list.indexOf(this.spectate); this.spectate = list[(i + dir + list.length) % list.length];
  }
  /** Câmera de espectador (terceira pessoa por trás do aliado observado). */
  updateSpectator(dt) {
    const s = this.spectate; const cam = this.game.gr.camera; if (!s) return false;
    if (!s.alive) { this.pickSpectate(); return false; }
    const back = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(2.6);
    const target = s.eye.add(back).add(new THREE.Vector3(0.4 * Math.cos(s.yaw), 0.35, -0.4 * Math.sin(s.yaw)));
    const hit = this.game.world.collision.raycast(s.eye, target.clone().sub(s.eye).normalize(), s.eye.distanceTo(target));
    if (hit) target.copy(hit.point).addScaledVector(hit.normal, 0.2);
    cam.position.lerp(target, Math.min(1, dt * 10)); cam.lookAt(s.eye.add(s.forward.multiplyScalar(6)));
    return true;
  }
  /** Estatísticas para a tela final. */
  summary() {
    return this.game.actors.map(a => ({ name: a.name, team: a.team, isPlayer: a.isPlayer, ...a.stats })).sort((a, b) => (b.kills * 2 + b.assists) - (a.kills * 2 + a.assists));
  }
  update(dt) { this.time += dt; }
  hudInfo() { return { phase: this.phase, time: this.time, score: this.score, objective: this.objective }; }
  dispose() {}
}
export { pick };
