import { Storage } from './Storage.js';
import { Emitter } from './util.js';

export const PROGRESS_VERSION = 1;

/** XP necessário para ir do nível n para n+1. */
export const xpForLevel = n => Math.round(800 + n * 220 + Math.pow(n, 1.6) * 40);
export function levelFromXp(xp) { let lvl = 1, need = xpForLevel(1), rest = xp; while (rest >= need && lvl < 100) { rest -= need; lvl++; need = xpForLevel(lvl); } return { level: lvl, into: rest, need }; }

/** Skins originais (padrões de pintura). Desbloqueadas por nível. */
export const SKINS = [
  { id: 'padrao', name: 'Padrão de fábrica', level: 1, colors: null },
  { id: 'areia', name: 'Areia do Sertão', level: 3, colors: ['#b59a6a', '#6d5a3c'] },
  { id: 'mata', name: 'Mata Atlântica', level: 5, colors: ['#3f5a36', '#22301e'] },
  { id: 'cinza_urbano', name: 'Cinza Urbano', level: 7, colors: ['#5b6168', '#2a2d31'] },
  { id: 'mare', name: 'Maré Alta', level: 10, colors: ['#25546e', '#0f2533'] },
  { id: 'brasa', name: 'Brasa', level: 14, colors: ['#8a2f1d', '#2a1410'] },
  { id: 'ipe', name: 'Ipê Amarelo', level: 18, colors: ['#c9a227', '#3b3017'] },
  { id: 'aurora', name: 'Aurora Austral', level: 24, colors: ['#5c3d8f', '#1d2a52'] },
  { id: 'ouro', name: 'Ouro Velho', level: 30, colors: ['#b8913a', '#5a4317'] },
];

export const ACHIEVEMENTS = [
  { id: 'primeiro_abate', name: 'Batismo de fogo', desc: 'Faça seu primeiro abate.', test: s => s.kills >= 1 },
  { id: 'cem_abates', name: 'Centena', desc: 'Some 100 abates.', test: s => s.kills >= 100 },
  { id: 'headshots_50', name: 'Cirúrgico', desc: 'Some 50 abates na cabeça.', test: s => s.headshots >= 50 },
  { id: 'primeira_vitoria', name: 'Primeira vitória', desc: 'Vença uma partida contra bots.', test: s => s.matchWins >= 1 },
  { id: 'dez_vitorias', name: 'Veterano de guerra', desc: 'Vença 10 partidas.', test: s => s.matchWins >= 10 },
  { id: 'plantador', name: 'Engenheiro do caos', desc: 'Plante a carga 10 vezes.', test: s => s.plants >= 10 },
  { id: 'desarmador', name: 'Mãos firmes', desc: 'Desarme a carga 5 vezes.', test: s => s.defuses >= 5 },
  { id: 'faca', name: 'Silêncio total', desc: 'Faça um abate com a faca.', test: s => (s.weaponKills?.knife || 0) >= 1 },
  { id: 'ace', name: 'Esquadrão de um', desc: 'Elimine 5 inimigos em um único round.', test: s => s.aces >= 1 },
  { id: 'pesadelo', name: 'Pesadelo acordado', desc: 'Vença uma partida contra bots Pesadelo.', test: s => s.nightmareWins >= 1 },
  { id: 'campanha_1', name: 'Primeiro contato', desc: 'Conclua a primeira missão.', test: (s, p) => (p.campaign.stars.m01 || 0) > 0 },
  { id: 'campanha_fim', name: 'Operação Meridiano', desc: 'Conclua a campanha.', test: (s, p) => (p.campaign.stars.m08 || 0) > 0 },
  { id: 'estrelas_24', name: 'Perfeição', desc: 'Consiga 24 estrelas na campanha.', test: (s, p) => Object.values(p.campaign.stars).reduce((a, b) => a + b, 0) >= 24 },
  { id: 'mira_90', name: 'Olho de águia', desc: 'Termine um treino de mira com 90% de precisão.', test: s => s.bestTrainingAccuracy >= 0.9 },
  { id: 'nivel_10', name: 'Patente', desc: 'Alcance o nível 10.', test: (s, p) => levelFromXp(p.xp).level >= 10 },
];

export const DEFAULT_PROGRESS = {
  xp: 0,
  skin: 'padrao',
  stats: { kills: 0, deaths: 0, assists: 0, headshots: 0, shots: 0, hits: 0, damage: 0, matches: 0, matchWins: 0, roundsWon: 0, plants: 0, defuses: 0, aces: 0, mvps: 0, playSeconds: 0, nightmareWins: 0, bestTrainingAccuracy: 0, bestTrainingScore: 0, weaponKills: {} },
  campaign: { unlocked: 1, stars: {}, bestTimes: {}, checkpoint: null },
  achievements: {},
  history: [],
};

class ProgressStore extends Emitter {
  constructor() { super(); this.data = Storage.load('progress', PROGRESS_VERSION, DEFAULT_PROGRESS); }
  save() { Storage.save('progress', PROGRESS_VERSION, this.data); }
  get level() { return levelFromXp(this.data.xp); }
  addXp(n, reason = '') {
    const before = this.level.level; this.data.xp += Math.max(0, Math.round(n)); const after = this.level.level;
    if (after > before) { this.emit('levelup', after); for (const s of SKINS) if (s.level > before && s.level <= after) this.emit('unlock', { type: 'skin', item: s }); }
    this.emit('xp', n, reason);
  }
  /** Soma estatísticas de uma partida e verifica conquistas. */
  recordMatch(m) {
    const s = this.data.stats;
    for (const k of ['kills', 'deaths', 'assists', 'headshots', 'shots', 'hits', 'damage', 'plants', 'defuses', 'aces', 'mvps', 'playSeconds', 'roundsWon']) s[k] += m[k] || 0;
    for (const [w, n] of Object.entries(m.weaponKills || {})) s.weaponKills[w] = (s.weaponKills[w] || 0) + n;
    if (m.mode !== 'treino') s.matches++;
    if (m.won) { s.matchWins++; if (m.difficulty === 'pesadelo') s.nightmareWins++; }
    if (m.trainingAccuracy != null) { s.bestTrainingAccuracy = Math.max(s.bestTrainingAccuracy, m.trainingAccuracy); s.bestTrainingScore = Math.max(s.bestTrainingScore, m.trainingScore || 0); }
    const xp = (m.kills || 0) * 50 + (m.headshots || 0) * 15 + (m.roundsWon || 0) * 60 + (m.won ? 400 : 120) + (m.plants || 0) * 40 + (m.defuses || 0) * 60;
    this.addXp(m.xpOverride ?? xp, 'partida');
    this.data.history.unshift({ t: Date.now(), mode: m.mode, map: m.map, won: !!m.won, kills: m.kills || 0, deaths: m.deaths || 0, score: m.score || '', xp: m.xpOverride ?? xp });
    this.data.history = this.data.history.slice(0, 30);
    this.checkAchievements(); this.save();
    return m.xpOverride ?? xp;
  }
  completeMission(id, stars, time, nextId) {
    const c = this.data.campaign;
    c.stars[id] = Math.max(c.stars[id] || 0, stars);
    if (time != null) c.bestTimes[id] = Math.min(c.bestTimes[id] ?? Infinity, time);
    const n = Number(nextId?.slice(1) ?? 0); if (n) c.unlocked = Math.max(c.unlocked, n);
    c.checkpoint = null;
    this.addXp(300 + stars * 150, 'missão'); this.checkAchievements(); this.save();
  }
  setCheckpoint(cp) { this.data.campaign.checkpoint = cp; this.save(); }
  checkAchievements() {
    for (const a of ACHIEVEMENTS) if (!this.data.achievements[a.id] && a.test(this.data.stats, this.data)) { this.data.achievements[a.id] = Date.now(); this.emit('achievement', a); }
  }
  resetAll() { this.data = structuredClone(DEFAULT_PROGRESS); this.save(); this.emit('reset'); }
}

export const Progress = new ProgressStore();
