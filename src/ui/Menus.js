import { Settings, QUALITY_PRESETS, DEFAULT_BINDINGS } from '../core/Settings.js';
import { Progress, SKINS, ACHIEVEMENTS, levelFromXp } from '../core/Progression.js';
import { WEAPONS, EQUIPMENT, BUY_MENU, availableFor } from '../data/weapons.js';
import { DIFFICULTY, DIFF_ORDER } from '../ai/Difficulty.js';
import { MAPS, COMPETITIVE_MAPS } from '../maps/index.js';
import { MISSIONS } from '../campaign/missions.js';
import { TRAINING_LEVELS } from '../game/modes/TrainingMode.js';
import { CREDITS } from '../data/credits.js';
import { fmtTime } from '../core/util.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/';
const keyName = c => (c || '').replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('Space', 'Espaço').replace('Tab', 'Tab');

export const MODES = [
  { id: 'competitivo', name: 'Bomba Competitivo', desc: '5v5 · 13 rounds · economia completa · troca de lados', kind: 'bomba' },
  { id: 'casual', name: 'Bomba Casual', desc: '5v5 · 8 rounds · colete e kit grátis', kind: 'bomba' },
  { id: 'tdm', name: 'Mata-Mata em Equipe', desc: '8v8 · renascimento · 100 abates ou 10 min', kind: 'tdm' },
  { id: 'ffa', name: 'Mata-Mata Livre', desc: 'Você contra 9 bots · 30 abates', kind: 'ffa' },
  { id: 'arena_pistola', name: 'Arena: só pistolas', desc: 'TDM 5v5 só com pistolas', kind: 'tdm', arena: 'pistola' },
  { id: 'arena_faca', name: 'Arena: só facas', desc: 'TDM 5v5 corpo a corpo', kind: 'tdm', arena: 'faca' },
  { id: 'arena_sniper', name: 'Arena: só snipers', desc: 'TDM 5v5 com Gavião e Condor', kind: 'tdm', arena: 'sniper' },
];

/** Telas de menu (DOM). Todos os botões chamam ações reais do App. */
export class Menus {
  constructor(app) {
    this.app = app; this.root = $('#ui');
    this.lobbyCfg = { mode: 'competitivo', map: 'usina', team: 'FT', difficulty: Settings.data.gameplay.botDifficulty, rounds: 13, roundTime: Settings.data.gameplay.roundTime, allies: 4, enemies: 5 };
    this.trainCfg = { level: 'medio', weapon: 'r_eagle' };
    this.root.addEventListener('mouseover', e => { if (e.target.closest('.mbtn,.btn,.card,.seg button')) app.audio.ui('ui_hover'); });
    this.root.addEventListener('click', e => { if (e.target.closest('.mbtn,.btn,.card,.seg button,.toggle')) app.audio.ui('ui_click'); });
  }
  set(html) { this.root.innerHTML = html; this.root.classList.remove('hidden'); }
  hide() { this.root.innerHTML = ''; this.root.classList.add('hidden'); }
  on(sel, ev, fn) { this.root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }

  // ---------- principal ----------
  main() {
    const lv = levelFromXp(Progress.data.xp);
    this.set(`<div class="screen"><div class="menu-left">
      <div class="brand"><span class="z">ZONA</span><br>QUENTE<small>tático · primeira pessoa</small></div>
      <div class="profile-chip"><span class="lvl">${lv.level}</span><div><div>Nível ${lv.level} · ${Progress.data.stats.kills} abates</div><div class="xpbar"><i style="width:${(lv.into / lv.need) * 100}%"></i></div></div></div>
      <button class="mbtn" data-a="quick">Jogar <small>bomba competitivo rápido</small></button>
      <button class="mbtn" data-a="lobby">Partida contra bots <small>modos, mapas, dificuldade</small></button>
      <button class="mbtn" data-a="campaign">Campanha <small>Operação Meridiano</small></button>
      <button class="mbtn" data-a="training">Treinamento <small>estande de tiro</small></button>
      <button class="mbtn" data-a="arsenal">Arsenal <small>armas e skins</small></button>
      <button class="mbtn" data-a="stats">Estatísticas <small>histórico e conquistas</small></button>
      <button class="mbtn" data-a="settings">Configurações</button>
      <button class="mbtn" data-a="credits">Créditos</button>
      <div class="menu-foot"><span>v1.0</span><span>three.js r${this.app.threeRev}</span><span>Assets CC0 — ver créditos</span></div>
    </div></div>`);
    this.on('[data-a]', 'click', e => {
      const a = e.currentTarget.dataset.a;
      if (a === 'quick') this.app.startMatch({ mode: 'competitivo', map: 'usina', team: Math.random() < 0.5 ? 'FT' : 'INS', difficulty: Settings.data.gameplay.botDifficulty });
      else this[a]();
    });
    this.app.audio.playMusic('menu');
  }
  back(btn = 'main') { this.on('[data-back]', 'click', () => this[btn]()); }
  head(title, sub = '') { return `<div class="page-head"><h2>${title}</h2>${sub}<button class="btn back" data-back>Voltar</button></div>`; }

  // ---------- lobby ----------
  lobbyView() {
    const L = this.lobbyCfg; const mode = MODES.find(m => m.id === L.mode);
    const maps = COMPETITIVE_MAPS.map(id => MAPS[id]).filter(m => m.modes.includes(mode.kind === 'bomba' ? 'bomba' : mode.kind === 'ffa' ? 'ffa' : 'tdm'));
    if (!maps.find(m => m.id === L.map)) L.map = maps[0].id;
    this.set(`<div class="screen dim"><div class="page panel">${this.head('Partida contra <em>bots</em>')}
      <div class="page-body grid cols-2" style="grid-template-columns: 1.1fr 1fr">
        <div>
          <div class="label">Modo</div><div class="grid cols-2">${MODES.map(m => `<div class="card ${m.id === L.mode ? 'sel' : ''}" data-mode="${m.id}"><h4>${m.name}</h4><p>${m.desc}</p></div>`).join('')}</div>
          <div class="label">Mapa</div><div class="grid cols-3">${maps.map(m => `<div class="card ${m.id === L.map ? 'sel' : ''}" data-map="${m.id}"><div class="thumb" style="background-image:url(${BASE}ui/preview_${m.id}.jpg)"></div><h4>${m.name}</h4><p>${m.subtitle}</p></div>`).join('')}</div>
        </div>
        <div>
          <div class="arsenal-view" style="height:200px;background:url(${BASE}ui/preview_${L.map}.jpg) center/cover"></div>
          ${mode.kind === 'ffa' ? '' : `<div class="label">Equipe</div><div class="seg" data-g="team">${[['FT', 'Força Tarefa'], ['INS', 'Insurgentes'], ['R', 'Aleatória']].map(([v, n]) => `<button data-v="${v}" class="${L.team === v ? 'on' : ''}">${n}</button>`).join('')}</div>`}
          <div class="label">Dificuldade dos bots</div><div class="seg" data-g="difficulty">${DIFF_ORDER.map(d => `<button data-v="${d}" class="${L.difficulty === d ? 'on' : ''}">${DIFFICULTY[d].label}</button>`).join('')}</div>
          <div class="label">Configurações da partida</div>
          ${mode.kind === 'bomba' ? `
          <div class="row"><span>Aliados (bots)</span><input type="range" min="0" max="4" value="${L.allies}" data-k="allies"><output>${L.allies}</output></div>
          <div class="row"><span>Inimigos (bots)</span><input type="range" min="1" max="5" value="${L.enemies}" data-k="enemies"><output>${L.enemies}</output></div>
          <div class="row"><span>Duração do round (s)</span><input type="range" min="60" max="180" step="5" value="${L.roundTime}" data-k="roundTime"><output>${L.roundTime}</output></div>
          ${L.mode === 'competitivo' ? `<div class="row"><span>Rounds para vencer</span><input type="range" min="5" max="16" value="${L.rounds}" data-k="rounds"><output>${L.rounds}</output></div>` : ''}` : `
          <div class="row"><span>Bots por equipe</span><input type="range" min="2" max="${mode.kind === 'ffa' ? 11 : 8}" value="${L.dmBots ?? (mode.kind === 'ffa' ? 9 : mode.arena ? 5 : 8)}" data-k="dmBots"><output>${L.dmBots ?? (mode.kind === 'ffa' ? 9 : mode.arena ? 5 : 8)}</output></div>
          <div class="row"><span>Limite de abates</span><input type="range" min="10" max="150" step="5" value="${L.scoreLimit ?? (mode.kind === 'ffa' ? 30 : 100)}" data-k="scoreLimit"><output>${L.scoreLimit ?? (mode.kind === 'ffa' ? 30 : 100)}</output></div>
          <div class="row"><span>Limite de tempo (min)</span><input type="range" min="3" max="20" value="${L.timeMin ?? 10}" data-k="timeMin"><output>${L.timeMin ?? 10}</output></div>`}
          <p class="notice">${esc(MAPS[L.map].subtitle)} · ${DIFFICULTY[L.difficulty].label}: reação ${Math.round(DIFFICULTY[L.difficulty].reaction * 1000)} ms, erro de mira ${DIFFICULTY[L.difficulty].aimError}°.</p>
          <div style="display:flex;gap:10px;margin-top:16px"><button class="btn primary" data-start style="flex:1">Iniciar partida</button></div>
        </div></div></div></div>`);
    this.back();
    this.on('[data-mode]', 'click', e => { this.lobbyCfg.mode = e.currentTarget.dataset.mode; this.lobbyView(); });
    this.on('[data-map]', 'click', e => { this.lobbyCfg.map = e.currentTarget.dataset.map; this.lobbyView(); });
    this.on('.seg button', 'click', e => { const g = e.currentTarget.parentElement.dataset.g; this.lobbyCfg[g] = e.currentTarget.dataset.v; if (g === 'difficulty') Settings.set('gameplay.botDifficulty', this.lobbyCfg.difficulty); this.lobbyView(); });
    this.on('input[type=range]', 'input', e => { const k = e.target.dataset.k; this.lobbyCfg[k] = Number(e.target.value); e.target.nextElementSibling.textContent = e.target.value; });
    this.on('[data-start]', 'click', () => { const L = this.lobbyCfg; this.app.startMatch({ ...L, team: L.team === 'R' ? (Math.random() < 0.5 ? 'FT' : 'INS') : L.team, arena: mode.arena }); });
  }
  lobby() { this.lobbyView(); }

  // ---------- campanha ----------
  campaign(selected) {
    const C = Progress.data.campaign; const sel = selected ?? MISSIONS.find(m => Number(m.id.slice(1)) === Math.min(C.unlocked, 8))?.id ?? 'm01';
    const m = MISSIONS.find(x => x.id === sel); const unlocked = n => n <= C.unlocked;
    const star = n => `<span class="stars">${[1, 2, 3].map(i => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('')}</span>`;
    const total = Object.values(C.stars).reduce((a, b) => a + b, 0);
    this.set(`<div class="screen dim"><div class="page panel">${this.head('Operação <em>Meridiano</em>', `<span class="tag hot">${total} / 24 ★</span>`)}
      <div class="page-body grid" style="grid-template-columns: 340px 1fr">
        <div style="display:flex;flex-direction:column;gap:6px">${MISSIONS.map((x, i) => `<div class="card ${x.id === sel ? 'sel' : ''} ${unlocked(i + 1) ? '' : 'locked'}" data-m="${x.id}"><h4>${i + 1}. ${x.name}</h4><p>${unlocked(i + 1) ? x.location : 'Bloqueada'} ${star(C.stars[x.id] ?? 0)}</p></div>`).join('')}</div>
        <div><div class="arsenal-view" style="height:220px;background:url(${BASE}ui/preview_${m.map}.jpg) center/cover"></div>
          <h3 class="brand" style="font-size:44px;margin:14px 0 6px">${m.name}</h3><div class="tag">${m.location}</div>
          <div class="brief" style="margin-top:12px">${m.briefing.map(p => `<p>${esc(p)}</p>`).join('')}</div>
          <div class="label">Objetivos</div><ul class="obj-list">${m.objectives.filter(o => !o.hidden).map(o => `<li>${esc(o.text)}</li>`).join('')}</ul>
          <div class="label">Estrelas</div><p class="notice">★ concluir · ★★ ${m.stars.timeLabel} · ★★★ precisão ≥ ${Math.round(m.stars.accuracy * 100)}% e sem baixas no esquadrão</p>
          <div style="display:flex;gap:10px;margin-top:14px"><button class="btn primary" data-play ${unlocked(Number(m.id.slice(1))) ? '' : 'disabled'}>Iniciar missão</button>
          ${C.checkpoint?.mission === m.id ? '<button class="btn" data-cont>Continuar do checkpoint</button>' : ''}
          <span class="notice" style="margin-left:auto">Melhor tempo: ${C.bestTimes[m.id] ? fmtTime(C.bestTimes[m.id]) : '—'}</span></div>
        </div></div></div></div>`);
    this.back();
    this.on('[data-m]', 'click', e => { if (!e.currentTarget.classList.contains('locked')) this.campaign(e.currentTarget.dataset.m); });
    this.on('[data-play]', 'click', () => this.app.startMission(m.id));
    this.on('[data-cont]', 'click', () => this.app.startMission(m.id, C.checkpoint));
  }

  // ---------- treino ----------
  training() {
    const T = this.trainCfg; const guns = Object.values(WEAPONS).filter(w => w.slot !== 'melee');
    this.set(`<div class="screen dim"><div class="page panel" style="width:min(900px,94vw)">${this.head('Estande de <em>treinamento</em>')}
      <div class="page-body">
        <div class="label">Dificuldade</div><div class="seg" data-g="level">${Object.entries(TRAINING_LEVELS).map(([k, v]) => `<button data-v="${k}" class="${T.level === k ? 'on' : ''}">${v.label}</button>`).join('')}</div>
        <p class="notice">${TRAINING_LEVELS[T.level].maxTargets} alvos simultâneos, ${Math.round(TRAINING_LEVELS[T.level].moving * 100)}% móveis, distância ${TRAINING_LEVELS[T.level].minDist}–${TRAINING_LEVELS[T.level].maxDist} m, ${TRAINING_LEVELS[T.level].stay}s de exposição.</p>
        <div class="label">Arma</div><div class="seg" data-g="weapon">${guns.map(w => `<button data-v="${w.id}" class="${T.weapon === w.id ? 'on' : ''}">${w.name}</button>`).join('')}</div>
        <div class="label">Recordes</div><p class="notice">Melhor pontuação: ${Progress.data.stats.bestTrainingScore} · Melhor precisão: ${Math.round(Progress.data.stats.bestTrainingAccuracy * 100)}%</p>
        <button class="btn primary" data-start style="margin-top:14px">Começar treino</button>
      </div></div></div>`);
    this.back();
    this.on('.seg button', 'click', e => { this.trainCfg[e.currentTarget.parentElement.dataset.g] = e.currentTarget.dataset.v; this.training(); });
    this.on('[data-start]', 'click', () => this.app.startTraining(this.trainCfg));
  }

  // ---------- arsenal ----------
  arsenal(sel = 'r_eagle') {
    const w = WEAPONS[sel]; const all = Object.values(WEAPONS); const lv = levelFromXp(Progress.data.xp).level;
    const bar = (label, v, max, txt) => `<span>${label}</span><div class="bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></div><span>${txt ?? v}</span>`;
    this.set(`<div class="screen dim"><div class="page panel">${this.head('<em>Arsenal</em>')}
      <div class="page-body grid" style="grid-template-columns:260px 1fr">
        <div style="display:flex;flex-direction:column;gap:4px;max-height:66vh;overflow:auto">${all.map(x => `<div class="card ${x.id === sel ? 'sel' : ''}" data-w="${x.id}" style="padding:8px 12px"><h4 style="font-size:18px">${x.name}</h4><p>${x.cat} · ${x.price ? '$' + x.price : '—'}</p></div>`).join('')}
          ${Object.values(EQUIPMENT).map(e => `<div class="card" style="padding:8px 12px;cursor:default"><h4 style="font-size:18px">${e.name}</h4><p>${e.cat} · $${e.price}</p></div>`).join('')}</div>
        <div><div class="arsenal-view" id="arsenal3d"></div>
          <h3 class="brand" style="font-size:44px;margin:12px 0 4px">${w.name}</h3><p class="notice">${w.cat} · ${w.team === 'ALL' ? 'ambos os lados' : w.team === 'FT' ? 'Força Tarefa' : 'Insurgentes'} · ${esc(w.desc)}</p>
          <div class="statgrid" style="margin:12px 0">${bar('Dano', w.damage * (w.pellets ?? 1), 234, w.pellets > 1 ? `${w.damage}×${w.pellets}` : w.damage)}${bar('Cadência (RPM)', w.rpm, 900)}${bar('Precisão', 8 - w.spread.base, 8, (8 - w.spread.base).toFixed(1))}${bar('Penetração', w.armorPen * 100, 100, Math.round(w.armorPen * 100) + '%')}${bar('Mobilidade', w.moveSpeed, 250)}${bar('Pente', w.magazine === Infinity ? 0 : w.magazine, 100, w.magazine === Infinity ? '—' : w.magazine + ' / ' + w.reserve)}${bar('Recarga (s)', 6 - w.reloadTime, 6, w.reloadTime)}${bar('Recompensa', w.killReward, 1500, '$' + w.killReward)}</div>
          <div class="label">Skins (padrões originais)</div><div class="seg">${SKINS.map(s => `<button data-skin="${s.id}" class="${Progress.data.skin === s.id ? 'on' : ''}" ${s.level > lv ? 'disabled title="Nível ' + s.level + '"' : ''}>${s.name}${s.level > lv ? ' 🔒' + s.level : ''}</button>`).join('')}</div>
        </div></div></div></div>`);
    this.back();
    this.on('[data-w]', 'click', e => this.arsenal(e.currentTarget.dataset.w));
    this.on('[data-skin]', 'click', e => { Progress.data.skin = e.currentTarget.dataset.skin; Progress.save(); this.arsenal(sel); });
    this.app.showcase(document.getElementById('arsenal3d'), sel, Progress.data.skin);
  }

  // ---------- estatísticas ----------
  stats() {
    const s = Progress.data.stats; const lv = levelFromXp(Progress.data.xp);
    const kd = s.deaths ? (s.kills / s.deaths).toFixed(2) : s.kills; const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0; const hs = s.kills ? Math.round((s.headshots / s.kills) * 100) : 0;
    const fav = Object.entries(s.weaponKills).sort((a, b) => b[1] - a[1])[0];
    this.set(`<div class="screen dim"><div class="page panel">${this.head('<em>Estatísticas</em>')}
      <div class="tabs"><button class="on" data-t="geral">Geral</button><button data-t="conq">Conquistas</button><button data-t="hist">Histórico</button></div>
      <div class="page-body" id="stbody"></div></div></div>`);
    this.back();
    const tabs = {
      geral: `<div class="kpi"><div><b>${lv.level}</b><span>Nível</span></div><div><b>${Progress.data.xp}</b><span>XP total</span></div><div><b>${s.kills}</b><span>Abates</span></div><div><b>${kd}</b><span>K/D</span></div><div><b>${hs}%</b><span>Na cabeça</span></div><div><b>${acc}%</b><span>Precisão</span></div></div>
        <div class="kpi"><div><b>${s.matches}</b><span>Partidas</span></div><div><b>${s.matchWins}</b><span>Vitórias</span></div><div><b>${s.roundsWon}</b><span>Rounds vencidos</span></div><div><b>${s.plants}</b><span>Cargas plantadas</span></div><div><b>${s.defuses}</b><span>Desarmes</span></div><div><b>${s.mvps}</b><span>MVPs</span></div><div><b>${s.aces}</b><span>Aces</span></div></div>
        <p class="notice">Arma favorita: ${fav ? WEAPONS[fav[0]]?.name ?? fav[0] : '—'} · Tempo de jogo: ${Math.round(s.playSeconds / 60)} min · Treino: ${s.bestTrainingScore} pts / ${Math.round(s.bestTrainingAccuracy * 100)}%</p>
        <button class="btn" data-reset style="margin-top:16px">Apagar progresso</button>`,
      conq: `<div class="grid cols-2">${ACHIEVEMENTS.map(a => `<div class="ach ${Progress.data.achievements[a.id] ? 'got' : ''}"><div class="ic">${Progress.data.achievements[a.id] ? '★' : '☆'}</div><div><b>${a.name}</b><span>${a.desc}</span></div></div>`).join('')}</div>`,
      hist: Progress.data.history.length ? `<table class="tbl"><tr><th>Data</th><th>Modo</th><th>Mapa</th><th>Resultado</th><th>Placar</th><th>K/D</th><th>XP</th></tr>${Progress.data.history.map(h => `<tr><td>${new Date(h.t).toLocaleString('pt-BR')}</td><td>${h.mode}</td><td>${MAPS[h.map]?.name ?? h.map}</td><td style="color:${h.won ? 'var(--ok)' : 'var(--bad)'}">${h.won ? 'Vitória' : 'Derrota'}</td><td>${h.score}</td><td>${h.kills}/${h.deaths}</td><td>+${h.xp}</td></tr>`).join('')}</table>` : '<p class="notice">Nenhuma partida registrada ainda.</p>',
    };
    const show = t => { document.getElementById('stbody').innerHTML = tabs[t]; this.root.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); this.on('[data-reset]', 'click', () => { if (confirm('Apagar todo o progresso (XP, estatísticas, campanha)?')) { Progress.resetAll(); this.stats(); } }); };
    this.on('.tabs button', 'click', e => show(e.currentTarget.dataset.t)); show('geral');
  }

  // ---------- configurações ----------
  settings(returnTo = 'main', tab = 'video') {
    this.set(`<div class="screen dim pause-overlay"><div class="page panel" style="width:min(880px,94vw)">${this.head('<em>Configurações</em>')}
      <div class="tabs">${[['video', 'Vídeo'], ['audio', 'Áudio'], ['controls', 'Controles'], ['crosshair', 'Mira'], ['gameplay', 'Jogo'], ['access', 'Acessibilidade']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="page-body" id="setbody"></div></div></div>`);
    this.on('[data-back]', 'click', () => (typeof returnTo === 'function' ? returnTo() : this[returnTo]()));
    this.on('.tabs button', 'click', e => this.settings(returnTo, e.currentTarget.dataset.t));
    const D = Settings.data; const body = document.getElementById('setbody');
    const range = (label, path, min, max, step = 1, fmt = v => v) => `<div class="row"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${Settings.get(path)}" data-p="${path}"><output>${fmt(Settings.get(path))}</output></div>`;
    const toggle = (label, path) => `<div class="row"><span>${label}</span><button class="toggle ${Settings.get(path) ? 'on' : ''}" data-tg="${path}"></button></div>`;
    const select = (label, path, opts) => `<div class="row"><span>${label}</span><select data-sel="${path}">${opts.map(([v, n]) => `<option value="${v}" ${String(Settings.get(path)) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    const tabs = {
      video: select('Qualidade gráfica', 'video.quality', Object.keys(QUALITY_PRESETS).map(k => [k, { baixo: 'Baixo', medio: 'Médio', alto: 'Alto', ultra: 'Ultra' }[k]])) + range('Campo de visão (FOV)', 'video.fov', 60, 110) + range('Escala de resolução', 'video.resolutionScale', 0.5, 1, 0.05, v => Math.round(v * 100) + '%') + select('Limite de FPS', 'video.fpsLimit', [[0, 'Sem limite (VSync)'], [30, '30'], [60, '60'], [90, '90'], [120, '120'], [144, '144']]) + range('Brilho', 'video.brightness', 0.6, 1.6, 0.05, v => Math.round(v * 100) + '%') + toggle('Mostrar FPS', 'video.showFps') + `<p class="notice">Baixo: sem sombras, 75% de resolução. Médio: sombra 1024 + SMAA. Alto: sombra 2048 + bloom. Ultra: sombra 4096 + oclusão de ambiente (GTAO).</p>`,
      audio: range('Volume geral', 'audio.master', 0, 1, 0.05, v => Math.round(v * 100)) + range('Música', 'audio.music', 0, 1, 0.05, v => Math.round(v * 100)) + range('Efeitos', 'audio.sfx', 0, 1, 0.05, v => Math.round(v * 100)) + range('Vozes / rádio', 'audio.voice', 0, 1, 0.05, v => Math.round(v * 100)) + toggle('Voz sintetizada no rádio (pt-BR)', 'audio.radioTTS'),
      controls: range('Sensibilidade do mouse', 'controls.sensitivity', 0.2, 8, 0.05, v => Number(v).toFixed(2)) + range('Multiplicador na luneta', 'controls.adsMultiplier', 0.3, 1.5, 0.05) + toggle('Inverter eixo Y', 'controls.invertY') + toggle('Agachar alterna (toggle)', 'controls.toggleCrouch') + `<div class="label">Toque (celular/tablet)</div>` + range('Sensibilidade do toque', 'controls.touchSensitivity', 0.4, 4, 0.05, v => Number(v).toFixed(2)) + range('Tamanho dos botões', 'controls.touchButtonScale', 0.7, 1.4, 0.05, v => Math.round(v * 100) + '%') + range('Opacidade dos botões', 'controls.touchOpacity', 0.3, 1, 0.05, v => Math.round(v * 100) + '%') + `<button class="btn" data-touchmode style="margin:8px 0">${this.app.isTouch ? 'Desativar' : 'Ativar'} controles de toque</button>` +
        `<div class="label">Teclas</div>${Object.keys(DEFAULT_BINDINGS).map(k => `<div class="row"><span>${{ forward: 'Frente', back: 'Trás', left: 'Esquerda', right: 'Direita', jump: 'Pular', crouch: 'Agachar', walk: 'Andar (silencioso)', reload: 'Recarregar', use: 'Usar / plantar / desarmar', buy: 'Menu de compra', scoreboard: 'Placar', inspect: 'Inspecionar arma', drop: 'Soltar arma', squad: 'Ordens ao esquadrão', slot1: 'Arma primária', slot2: 'Pistola', slot3: 'Faca', slot4: 'Granadas', slot5: 'Carga', lastWeapon: 'Última arma', radar: 'Mapa' }[k] ?? k}</span><button class="keybtn" data-key="${k}">${keyName(D.controls.bindings[k])}</button></div>`).join('')}<button class="btn" data-resetkeys style="margin-top:10px">Restaurar padrão</button>`,
      crosshair: select('Estilo', 'crosshair.style', [['classico', 'Clássico'], ['t', 'T'], ['ponto', 'Ponto']]) + `<div class="row"><span>Cor</span><input type="color" value="${D.crosshair.color}" data-color="crosshair.color"></div>` + range('Tamanho', 'crosshair.size', 2, 20) + range('Espessura', 'crosshair.thickness', 1, 6) + range('Espaçamento', 'crosshair.gap', 0, 16) + toggle('Ponto central', 'crosshair.dot') + toggle('Mira dinâmica', 'crosshair.dynamic') + toggle('Contorno', 'crosshair.outline'),
      gameplay: toggle('Recarregar automaticamente', 'gameplay.autoReload') + range('Balanço de câmera (head bob)', 'gameplay.viewBob', 0, 1, 0.1) + toggle('Dicas na tela', 'gameplay.showHints'),
      access: toggle('Legendas', 'accessibility.subtitles') + toggle('Reduzir clarões (flash)', 'accessibility.reduceFlashes') + range('Escala do HUD', 'accessibility.hudScale', 0.75, 1.3, 0.05, v => Math.round(v * 100) + '%'),
    };
    body.innerHTML = tabs[tab];
    body.querySelectorAll('input[type=range]').forEach(el => el.addEventListener('input', () => { Settings.set(el.dataset.p, Number(el.value)); el.nextElementSibling.textContent = el.step < 1 ? Number(el.value).toFixed(2) : el.value; }));
    body.querySelectorAll('[data-tg]').forEach(el => el.addEventListener('click', () => { const v = !Settings.get(el.dataset.tg); Settings.set(el.dataset.tg, v); el.classList.toggle('on', v); }));
    body.querySelectorAll('[data-sel]').forEach(el => el.addEventListener('change', () => Settings.set(el.dataset.sel, isNaN(Number(el.value)) ? el.value : Number(el.value))));
    body.querySelectorAll('[data-color]').forEach(el => el.addEventListener('input', () => Settings.set(el.dataset.color, el.value)));
    body.querySelectorAll('[data-key]').forEach(el => el.addEventListener('click', () => {
      el.classList.add('wait'); el.textContent = 'pressione…';
      const h = ev => { ev.preventDefault(); removeEventListener('keydown', h, true); if (ev.code !== 'Escape') { const b = { ...Settings.data.controls.bindings, [el.dataset.key]: ev.code }; Settings.set('controls.bindings', b); } this.settings(returnTo, 'controls'); };
      addEventListener('keydown', h, true);
    }));
    body.querySelectorAll('[data-touchmode]').forEach(el => el.addEventListener('click', () => { this.app.isTouch = !this.app.isTouch; this.app.touch.enable(this.app.isTouch); this.settings(returnTo, 'controls'); }));
    body.querySelectorAll('[data-resetkeys]').forEach(el => el.addEventListener('click', () => { Settings.set('controls.bindings', { ...DEFAULT_BINDINGS }); this.settings(returnTo, 'controls'); }));
  }

  credits() {
    this.set(`<div class="screen dim"><div class="page panel" style="width:min(900px,94vw)">${this.head('<em>Créditos</em>')}
      <div class="page-body brief" style="max-width:none">
        <p><b>ZONA QUENTE</b> — jogo original. Nomes, facções, mapas, armas e história são fictícios.</p>
        ${CREDITS.map(c => `<div class="label">${esc(c.group)}</div>${c.items.map(i => `<p>${esc(i.what)} — <b>${esc(i.author)}</b> · ${esc(i.license)}${i.url ? ` · <span class="notice">${esc(i.url)}</span>` : ''}</p>`).join('')}`).join('')}
      </div></div></div>`);
    this.back();
  }

  // ---------- em jogo ----------
  pause(ctx) {
    this.set(`<div class="screen dim pause-overlay"><div class="center-col">
      <div class="brand" style="font-size:64px;margin-bottom:16px"><span class="z">PAUSA</span></div>
      <button class="mbtn" data-p="resume">Continuar</button>
      ${ctx.restart ? `<button class="mbtn" data-p="restart">${ctx.restartLabel ?? 'Reiniciar'}</button>` : ''}
      <button class="mbtn" data-p="settings">Configurações</button>
      <button class="mbtn" data-p="quit">Sair para o menu</button>
      <p class="notice">Esc também retoma. A partida fica congelada enquanto este menu está aberto.</p></div></div>`);
    this.on('[data-p]', 'click', e => { const a = e.currentTarget.dataset.p; if (a === 'settings') this.settings(() => this.pause(ctx)); else this.app[a === 'resume' ? 'resume' : a === 'restart' ? 'restart' : 'quitToMenu'](); });
  }
  buyMenu(player, mode) {
    const lines = BUY_MENU.map((c, ci) => `<div class="cat"><div class="label">${ci + 1}. ${c.cat}</div><div class="items">${c.items.filter(id => availableFor(id, player.team) && (!mode.allowedWeapons || !WEAPONS[id] || mode.allowedWeapons.includes(id))).map((id, ii) => {
      const d = WEAPONS[id] ?? EQUIPMENT[id]; const can = player.canBuy(id); const icon = this.app.icons[id];
      return `<button class="item" data-buy="${id}" ${can ? '' : 'disabled'}>${icon ? `<img src="${icon}" alt="">` : ''}<span class="n">${ci + 1}${ii + 1} · ${d.name}</span><span class="p">$ ${player.priceOf(id)}</span><span class="notice">${esc(d.desc ?? d.cat)}</span></button>`;
    }).join('')}</div></div>`).join('');
    this.set(`<div class="screen" id="buy" style="background:rgba(6,8,12,.72)"><div class="page panel">${'<div class="page-head"><h2>Menu de <em>compra</em></h2><span class="money">$ ' + player.money + '</span><button class="btn back" data-close>Fechar (B)</button></div>'}<div class="page-body">${lines}</div></div></div>`);
    this.on('[data-buy]', 'click', e => { if (player.buy(e.currentTarget.dataset.buy)) this.buyMenu(player, mode); else this.app.audio.ui('ui_error'); });
    this.on('[data-close]', 'click', () => this.app.closeBuy());
  }
  scoreboard(game, mode, show) {
    let el = document.getElementById('score');
    if (!show) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'score'; el.className = 'screen'; document.body.append(el); }
    const rows = list => list.map(a => `<tr class="${a.isPlayer ? 'me' : ''} ${a.alive ? '' : 'dead'}"><td>${esc(a.name)}${a.hasBomb ? ' 💣' : ''}${a.isBot ? ' <span class="notice">(' + a.d.label + ')</span>' : ''}</td><td>${a.stats.kills}</td><td>${a.stats.assists}</td><td>${a.stats.deaths}</td><td>${a.stats.headshots}</td><td>${a.stats.mvps}</td><td>${mode.kind === 'bomba' && (a.team === game.player.team) ? '$' + a.money : ''}</td><td>${a.alive ? Math.ceil(a.hp) : '✝'}</td></tr>`).join('');
    const head = '<tr><th>Nome</th><th>A</th><th>As</th><th>M</th><th>HS</th><th>MVP</th><th>$</th><th>Vida</th></tr>';
    const sort = l => l.sort((a, b) => b.stats.kills - a.stats.kills);
    const body = mode.ffa ? `<table class="tbl">${head}${rows(sort([...game.actors]))}</table>` : ['FT', 'INS'].map(t => `<div class="team-${t.toLowerCase()}"><h3>${t === 'FT' ? 'Força Tarefa' : 'Insurgentes'} · ${mode.score?.[t] ?? ''}</h3><table class="tbl">${head}${rows(sort(game.actors.filter(a => a.team === t && !a.isDummy)))}</table></div>`).join('');
    el.innerHTML = `<div class="page panel"><div class="page-head"><h2>Placar</h2><span class="notice">${esc(game.world.def.name)} · ${esc(mode.objective ?? '')}</span></div><div class="page-body">${body}</div></div>`;
  }
  results(r, xp, summary, ctx) {
    const title = r.training ? 'Treino concluído' : r.draw ? 'Empate' : r.won ? 'Vitória' : 'Derrota'; const cls = r.training ? 'win' : r.draw ? 'draw' : r.won ? 'win' : 'lose';
    const p = summary.find(s => s.isPlayer) ?? {};
    const kpis = r.training ? `<div><b>${r.score}</b><span>Pontos</span></div><div><b>${Math.round(r.accuracy * 100)}%</b><span>Precisão</span></div><div><b>${r.hits}</b><span>Alvos</span></div><div><b>${r.heads}</b><span>Na cabeça</span></div><div><b>${r.reaction.toFixed(2)} s</b><span>Reação média</span></div><div><b>${r.missed}</b><span>Perdidos</span></div>`
      : `<div><b>${r.score?.FT ?? r.score} ${r.score?.INS != null ? '× ' + r.score.INS : ''}</b><span>${r.place ? r.place + 'º lugar' : 'Placar (FT × INS)'}</span></div><div><b>${p.kills ?? 0}</b><span>Abates</span></div><div><b>${p.deaths ?? 0}</b><span>Mortes</span></div><div><b>${p.assists ?? 0}</b><span>Assist.</span></div><div><b>${p.headshots ?? 0}</b><span>Na cabeça</span></div><div><b>${p.shots ? Math.round((p.hits / p.shots) * 100) : 0}%</b><span>Precisão</span></div><div><b>+${xp}</b><span>XP</span></div>`;
    this.set(`<div class="screen dim"><div class="page panel">${'<div class="page-head"><h2>Resultado</h2></div>'}<div class="page-body">
      <h1 class="big-title ${cls}">${title}</h1><div class="kpi">${kpis}</div>
      ${r.training ? '' : `<table class="tbl"><tr><th>Jogador</th><th>Equipe</th><th>A</th><th>As</th><th>M</th><th>HS</th><th>MVP</th><th>Dano</th></tr>${summary.map(s => `<tr class="${s.isPlayer ? 'me' : ''}"><td>${esc(s.name)}</td><td>${s.team === 'FT' ? 'Força Tarefa' : s.team === 'INS' ? 'Insurgentes' : '—'}</td><td>${s.kills}</td><td>${s.assists}</td><td>${s.deaths}</td><td>${s.headshots}</td><td>${s.mvps}</td><td>${s.damage}</td></tr>`).join('')}</table>`}
      <div style="display:flex;gap:10px;margin-top:18px"><button class="btn primary" data-r="again">Jogar novamente</button><button class="btn" data-r="menu">Menu principal</button></div>
    </div></div></div>`);
    this.on('[data-r]', 'click', e => (e.currentTarget.dataset.r === 'again' ? ctx.again() : this.app.quitToMenu()));
  }
  missionEnd(m, res, next) {
    const ok = res.success;
    this.set(`<div class="screen dim"><div class="page panel" style="width:min(860px,94vw)"><div class="page-head"><h2>${esc(m.name)}</h2></div><div class="page-body">
      <h1 class="big-title ${ok ? 'win' : 'lose'}">${ok ? 'Missão cumprida' : 'Missão fracassada'}</h1>
      ${ok ? `<div class="kpi"><div><b class="stars">${[1, 2, 3].map(i => `<span class="${i <= res.stars ? '' : 'off'}">★</span>`).join('')}</b><span>Avaliação</span></div><div><b>${fmtTime(res.time)}</b><span>Tempo</span></div><div><b>${Math.round(res.accuracy * 100)}%</b><span>Precisão</span></div><div><b>${res.kills}</b><span>Abates</span></div><div><b>${res.squadLost}</b><span>Baixas no esquadrão</span></div></div>
      <div class="brief">${(m.debrief ?? []).map(p => `<p>${esc(p)}</p>`).join('')}</div>` : `<p class="brief">${esc(res.reason ?? '')}</p>`}
      <div style="display:flex;gap:10px;margin-top:18px">${ok && next ? '<button class="btn primary" data-a="next">Próxima missão</button>' : ''}${!ok ? '<button class="btn primary" data-a="retry">Tentar do checkpoint</button>' : ''}<button class="btn" data-a="restart">Reiniciar missão</button><button class="btn" data-a="list">Seleção de missões</button></div>
    </div></div></div>`);
    this.on('[data-a]', 'click', e => { const a = e.currentTarget.dataset.a; if (a === 'next') this.app.startMission(next); else if (a === 'retry') this.app.startMission(m.id, Progress.data.campaign.checkpoint); else if (a === 'restart') this.app.startMission(m.id); else { this.app.quitToMenu(false); this.campaign(m.id); } });
  }
  briefing(m, onGo) {
    this.set(`<div class="screen dim"><div class="page panel" style="width:min(860px,94vw)"><div class="page-head"><h2>${esc(m.name)}</h2><span class="tag">${esc(m.location)}</span></div><div class="page-body">
      <div class="brief">${m.briefing.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      <div class="label">Objetivos</div><ul class="obj-list">${m.objectives.filter(o => !o.hidden).map(o => `<li>${esc(o.text)}</li>`).join('')}</ul>
      ${m.tips ? `<p class="notice">${esc(m.tips)}</p>` : ''}
      <button class="btn primary" data-go style="margin-top:12px">Iniciar</button></div></div></div>`);
    this.on('[data-go]', 'click', onGo);
  }
}
export { keyName };
