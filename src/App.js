import * as THREE from 'three';
import { GameRenderer } from './render/Renderer.js';
import { Input } from './core/Input.js';
import { Settings } from './core/Settings.js';
import { Progress } from './core/Progression.js';
import { Assets } from './core/Assets.js';
import { Audio } from './audio/AudioSystem.js';
import { HUD } from './ui/HUD.js';
import { Menus, MODES } from './ui/Menus.js';
import { Viewmodel } from './render/Viewmodel.js';
import { World } from './world/World.js';
import { Game } from './game/Game.js';
import { Player } from './entities/Player.js';
import { APPEARANCES, CharacterModel } from './entities/CharacterModel.js';
import { BombMode } from './game/modes/BombMode.js';
import { DeathmatchMode } from './game/modes/DeathmatchMode.js';
import { TrainingMode } from './game/modes/TrainingMode.js';
import { CampaignMode } from './campaign/CampaignMode.js';
import { MAPS } from './maps/index.js';
import { MISSIONS } from './campaign/missions.js';
import { WEAPONS } from './data/weapons.js';
import { weaponInstance, weaponPrototype } from './weapons/WeaponModels.js';
import { initRecast } from './ai/Navigation.js';
import { pick } from './core/util.js';
import { TouchControls, isTouchDevice } from './ui/TouchControls.js';

const TIPS = [
  'Pare de se mover antes de atirar: a precisão parada é muito maior.',
  'Andar com Shift não faz barulho de passos.',
  'Granadas de fumaça bloqueiam a visão dos bots também.',
  'O recuo de cada fuzil segue um padrão fixo: puxe o mouse para baixo durante a rajada.',
  'Abates com faca rendem $1500 no modo Bomba.',
  'Com o kit, o desarme leva 5 segundos em vez de 10.',
  'Paredes finas de madeira e chapa podem ser atravessadas por tiros.',
  'Passos inimigos soam mais alto que os seus: use fones.',
  'Na Pesadelo, os bots pré-miram cantos onde você foi visto.',
];

/** Orquestrador: menus ↔ sessões de jogo, laço principal, pausa, progresso e ferramentas de teste. */
export class App {
  constructor() {
    this.canvas = document.getElementById('game');
    this.gr = new GameRenderer(this.canvas);
    this.input = new Input(this.canvas);
    this.audio = Audio;
    this.hud = new HUD(this); this.hud.show(false);
    this.menus = new Menus(this);
    this.viewmodel = new Viewmodel(this.gr);
    this.threeRev = THREE.REVISION;
    this.state = 'boot'; this.game = null; this.mode = null; this.player = null; this.paused = false; this.icons = {};
    this.clock = new THREE.Clock(); this.lastCfg = null;
    this.touch = new TouchControls(this); this.isTouch = isTouchDevice(); if (this.isTouch) this.touch.enable(true);
    this.setupKeys();
    this.input.on('unlock', () => { if (this.state === 'playing' && !this.buyOpen && !this.ending) this.pause(); });
    Progress.on('achievement', a => this.hud.toast('Conquista desbloqueada', `${a.name} — ${a.desc}`));
    Progress.on('levelup', l => this.hud.toast('Novo nível', `Você alcançou o nível ${l}`));
    Progress.on('unlock', u => this.hud.toast('Skin desbloqueada', u.item.name));
    this.gr.renderer.setAnimationLoop(t => this.frame(t));
    window.__ZQ = this; // ganchos para testes automatizados
  }
  async boot() {
    await Assets.loadManifest().catch(() => null);
    initRecast();
    this.renderIcons();
    await this.buildMenuScene();
    this.state = 'menu';
  }
  setupKeys() {
    this.input.on('keydown', (code) => {
      if (code === 'F9') { this.hud.debug = !this.hud.debug; this.toggleDebugNav(this.hud.debug); }
      if (code === 'F3') Settings.set('video.showFps', !Settings.data.video.showFps);
      if (this.state !== 'playing' || this.paused) return;
      const b = Settings.data.controls.bindings;
      if (code === b.buy) { if (this.buyOpen) this.closeBuy(); else if (this.mode?.canBuy?.(this.player)) this.openBuy(); else if (this.mode?.kind === 'bomba') this.hud.hint('Fora da zona/tempo de compra'); }
      if (code === b.scoreboard) this.menus.scoreboard(this.game, this.mode, true);
      if (code === b.squad) this.mode?.squadOrder?.();
      if (code === 'Escape' && this.buyOpen) this.closeBuy();
      if (/^Digit[1-9]$/.test(code) && this.buyOpen) this.buyHotkey(Number(code.slice(5)));
    });
    this.input.on('keyup', code => { if (code === Settings.data.controls.bindings.scoreboard) this.menus.scoreboard(this.game, this.mode, false); });
    addEventListener('mousedown', e => { if (this.state === 'playing' && this.player && !this.player.alive && this.input.locked) this.mode?.pickSpectate?.(e.button === 2 ? -1 : 1); });
  }

  // ---------- menu 3D (diorama real) ----------
  async buildMenuScene() {
    const def = MAPS.menu;
    this.menuWorld = await World.load(def, this.gr, () => {});
    this.menuChars = [];
    const lineup = [[APPEARANCES.FT[0], 'r_eagle', -2.2, 0.35, 0.1], [APPEARANCES.FT[1], 'sn_condor', -1.0, 0.2, -0.05], [APPEARANCES.INS[0], 'r_falcon', 1.1, -0.25, 0.05], [APPEARANCES.INS[3], 's_wasp', 2.3, -0.4, -0.1]];
    for (const [ap, w, x, yaw, pitch] of lineup) {
      const c = await CharacterModel.create(ap); c.root.position.set(x, 0, 0); this.gr.scene.add(c.root); c.attachWeapon(await weaponInstance(w));
      c._menu = { yaw: yaw + Math.PI, pitch }; this.menuChars.push(c);
    }
    this.menuT = 0;
  }
  disposeMenuScene() { for (const c of this.menuChars ?? []) c.dispose(); this.menuChars = []; this.menuWorld?.dispose(); this.menuWorld = null; }
  updateMenuScene(dt) {
    if (!this.menuWorld) return;
    this.menuT += dt; const cam = this.gr.camera;
    cam.position.set(Math.sin(this.menuT * 0.05) * 1.2 + 1.5, 1.55 + Math.sin(this.menuT * 0.3) * 0.05, 5.2); cam.lookAt(-0.6, 1.15, 0);
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    for (const c of this.menuChars) c.update(dt, { vel: new THREE.Vector3(), yaw: c._menu.yaw, pitch: c._menu.pitch });
    this.viewmodel.root.visible = false;
  }

  /** Ícones das armas renderizados dos próprios modelos 3D (para o menu de compra). */
  async renderIcons() {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(192, 80); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.2)); const dl = new THREE.DirectionalLight('#fff', 2); dl.position.set(1, 2, 3); sc.add(dl);
    const cam = new THREE.OrthographicCamera(-1, 1, 0.42, -0.42, 0.01, 10); cam.position.set(3, 0, 0); cam.lookAt(0, 0, 0);
    for (const id of Object.keys(WEAPONS)) {
      try {
        const m = (await weaponPrototype(id)).clone(); sc.add(m); const box = new THREE.Box3().setFromObject(m); const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
        m.position.sub(c); const k = 1.8 / Math.max(s.z, s.y * 2.2); m.scale.setScalar(k); m.position.multiplyScalar(k);
        r.render(sc, cam); this.icons[id] = r.domElement.toDataURL(); sc.remove(m);
      } catch (e) { console.warn('ícone', id, e); }
    }
    r.dispose();
  }
  /** Visualizador 3D do Arsenal. */
  async showcase(el, id, skin) {
    this.showcaseR?.dispose(); cancelAnimationFrame(this.showcaseRaf);
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.showcaseR = r; r.setSize(el.clientWidth, el.clientHeight); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; el.append(r.domElement);
    const sc = new THREE.Scene(); sc.environment = this.gr.scene.environment; sc.add(new THREE.HemisphereLight('#dfe8ff', '#3a3028', 1.4)); const dl = new THREE.DirectionalLight('#fff3e0', 2.5); dl.position.set(2, 3, 2); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(35, el.clientWidth / el.clientHeight, 0.01, 20);
    const m = await weaponInstance(id, skin); const box = new THREE.Box3().setFromObject(m); m.position.sub(box.getCenter(new THREE.Vector3())); const g = new THREE.Group(); g.add(m); sc.add(g);
    const L = WEAPONS[id].len; cam.position.set(L * 1.3, L * 0.25, 0); cam.lookAt(0, 0, 0);
    const loop = () => { if (!el.isConnected) { r.dispose(); return; } g.rotation.y += 0.008; r.render(sc, cam); this.showcaseRaf = requestAnimationFrame(loop); };
    loop();
  }

  // ---------- sessões ----------
  loadingScreen(title, sub, preview) {
    let el = document.getElementById('loading');
    if (!el) { el = document.createElement('div'); el.id = 'loading'; el.className = 'screen'; document.body.append(el); }
    el.classList.remove('hidden');
    el.innerHTML = `<div class="bg" style="background-image:url(${(import.meta.env?.BASE_URL ?? './')}assets/ui/preview_${preview}.jpg)"></div><div class="box"><h1>${title}</h1><p>${sub}</p><div class="bar"><i></i></div><p class="step"></p><div class="tip">Dica: ${pick(TIPS)}</div></div>`;
    return { set: (p, s) => { el.querySelector('.bar i').style.width = Math.round(p * 100) + '%'; el.querySelector('.step').textContent = s ?? ''; }, hide: () => el.classList.add('hidden') };
  }
  async createSession(mapId, playerTeam, title, sub, { appearance } = {}) {
    this.menus.hide(); this.audio.stopMusic(); this.closeSession();
    this.disposeMenuScene();
    const def = MAPS[mapId];
    const L = this.loadingScreen(title, sub, mapId); L.set(0.02, 'Preparando');
    const world = await World.load(def, this.gr, (p, s) => L.set(p * 0.8, s));
    L.set(0.82, 'Carregando personagens');
    const game = new Game({ world, gr: this.gr, audio: this.audio, settings: Settings });
    this.game = game;
    const ap = appearance ?? APPEARANCES[playerTeam === 'INS' ? 'INS' : 'FT'][0];
    const player = await game.addActor({ team: playerTeam, name: 'Você', appearance: ap, input: this.input, viewmodel: this.viewmodel }, Player);
    game.player = player; this.player = player;
    await this.viewmodel.setArms(ap);
    game.onSideSwap = async team => { await this.viewmodel.setArms(APPEARANCES[team][0]); this.viewmodel.clear(); player.syncViewmodel(); };
    this.hud.bind(game);
    return { game, world, L };
  }
  async startMatch(cfg) {
    this.lastCfg = { type: 'match', cfg };
    const M = MODES.find(m => m.id === cfg.mode) ?? MODES[0];
    const team = M.kind === 'ffa' ? 'FFA' : cfg.team ?? 'FT';
    const { game, L } = await this.createSession(cfg.map, team, MAPS[cfg.map].name, `${M.name} · ${cfg.difficulty ?? 'veterano'}`);
    let mode;
    if (M.kind === 'bomba') mode = new BombMode(game, { variant: M.id, team, difficulty: cfg.difficulty, allies: cfg.allies ?? 4, enemies: cfg.enemies ?? 5, overrides: { roundTime: cfg.roundTime ?? 115, ...(M.id === 'competitivo' && cfg.rounds ? { roundsToWin: cfg.rounds, maxRounds: cfg.rounds * 2 - 2 } : {}) } });
    else mode = new DeathmatchMode(game, { kind: M.kind, arena: cfg.arena, team, difficulty: cfg.difficulty, allies: cfg.arena ? (cfg.dmBots ?? 5) - 1 : (cfg.dmBots ?? 8) - 1, enemies: cfg.arena ? (cfg.dmBots ?? 5) : M.kind === 'ffa' ? (cfg.dmBots ?? 9) : (cfg.dmBots ?? 8), scoreLimit: cfg.scoreLimit, timeLimit: (cfg.timeMin ?? 10) * 60 });
    game.mode = mode; this.mode = mode;
    L.set(0.9, 'Posicionando bots');
    await mode.setup();
    game.events.on('matchEnd', r => this.onMatchEnd(r));
    L.set(1, 'Pronto'); L.hide();
    this.begin();
  }
  async startTraining(t) {
    this.lastCfg = { type: 'training', cfg: t };
    const { game, L } = await this.createSession('treino', 'FT', 'Estande de treinamento', 'Treino de mira');
    const mode = new TrainingMode(game, t); game.mode = mode; this.mode = mode;
    await mode.setup();
    game.events.on('matchEnd', r => this.onMatchEnd(r));
    L.hide(); this.begin();
  }
  async startMission(id, checkpoint = null) {
    const m = MISSIONS.find(x => x.id === id);
    this.lastCfg = { type: 'mission', cfg: { id } };
    const go = async () => {
      const { game, L } = await this.createSession(m.map, 'FT', m.name, m.location, { appearance: APPEARANCES.LIA });
      const mode = new CampaignMode(game, { mission: m, checkpoint, difficulty: Settings.data.gameplay.botDifficulty }); game.mode = mode; this.mode = mode;
      await mode.setup((p, s) => L.set(0.85 + p * 0.15, s));
      game.events.on('missionEnd', r => this.onMissionEnd(m, r));
      L.hide(); this.begin(); this.audio.playMusic(m.music ?? 'tense');
    };
    if (checkpoint) go(); else { this.disposeMenuScene(); this.menus.briefing(m, go); }
  }
  begin() {
    this.state = 'playing'; this.paused = false; this.ending = false; this.hud.show(true); this.viewmodel.visible = true;
    this.audio.unlock(); this.input.wantLock = !this.isTouch; if (!this.isTouch) this.input.requestLock(); else this.enterFullscreen();
    for (const s of this.game.world.ambientSounds) this.audio.loop('amb:' + s.sound + s.pos.x, s.sound, s.pos, s.volume);
    if (this.game.world.def.ambience) this.audio.loop('amb:wind', 'amb_wind', null, 0.12);
    this.sessionStart = performance.now();
  }
  closeSession() {
    if (!this.game) return;
    this.menus.scoreboard(null, null, false);
    this.mode?.dispose?.(); this.game.dispose(); this.game.world.dispose();
    this.viewmodel.clear(); this.game = null; this.mode = null; this.player = null; this.buyOpen = false;
    this.audio.stopAllLoops(); this.hud.show(false); this.debugNav = null;
  }
  async quitToMenu(showMain = true) {
    this.closeSession(); this.paused = false; this.state = 'menu'; this.input.wantLock = false; this.input.exitLock(); this.touch.update();
    await this.buildMenuScene(); if (showMain) this.menus.main();
  }
  restart() { const c = this.lastCfg; this.paused = false; if (!c) return; if (c.type === 'training') { this.mode.restart(); this.resume(); } else if (c.type === 'match') this.startMatch(c.cfg); else if (c.type === 'mission') this.startMission(c.cfg.id, this.mode?.lastCheckpoint ?? null); }
  pause() { if (this.state !== 'playing' || this.paused) return; this.paused = true; this.game.paused = true; this.menus.pause({ restart: true, restartLabel: this.lastCfg?.type === 'mission' ? 'Voltar ao checkpoint' : this.lastCfg?.type === 'training' ? 'Reiniciar treino' : 'Reiniciar partida' }); speechSynthesis?.cancel?.(); }
  resume() { if (!this.paused) return; this.paused = false; this.game.paused = false; this.menus.hide(); if (!this.isTouch) this.input.requestLock(); this.clock.getDelta(); }
  // só com gesto do usuário ativo: sem ele o navegador recusa e ainda escreve um aviso no console
  enterFullscreen() { try { if (!document.fullscreenElement && navigator.userActivation?.isActive !== false) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* sem suporte */ } }
  openBuy() { this.buyOpen = true; this.input.exitLock(); this.menus.buyMenu(this.player, this.mode); this.audio.ui('ui_open'); }
  closeBuy() { if (!this.buyOpen) return; this.buyOpen = false; this.menus.hide(); if (!this.isTouch) this.input.requestLock(); this.audio.ui('ui_close'); }
  buyHotkey(n) { const btns = [...document.querySelectorAll('#buy .cat')][n - 1]?.querySelectorAll('[data-buy]:not(:disabled)'); if (btns?.length) { this._buyCat = n; } void btns; }

  onMatchEnd(r) {
    this.ending = true;
    const p = this.player; const s = p.stats; const sum = this.mode.summary();
    const m = this.mode;
    const rec = { mode: m.kind, map: this.game.world.def.id, won: r.won, kills: s.kills, deaths: s.deaths, assists: s.assists, headshots: s.headshots, shots: s.shots, hits: s.hits, damage: s.damage, plants: s.plants, defuses: s.defuses, aces: s.aces, mvps: s.mvps, roundsWon: s.roundsWon ?? 0, playSeconds: (performance.now() - this.sessionStart) / 1000, weaponKills: s.weaponKills, difficulty: this.lastCfg?.cfg?.difficulty, score: r.score?.FT != null ? `${r.score.FT}×${r.score.INS}` : String(r.score ?? '') };
    if (r.training) { rec.trainingAccuracy = r.accuracy; rec.trainingScore = r.score; rec.xpOverride = Math.round(r.score / 20); }
    const xp = Progress.recordMatch(rec);
    this.input.exitLock(); this.state = 'results'; this.hud.show(false);
    this.menus.results(r, xp, sum, { again: () => this.restart() });
  }
  onMissionEnd(m, r) {
    this.ending = true; this.input.exitLock(); this.state = 'results'; this.hud.show(false); this.audio.stopMusic();
    const idx = MISSIONS.indexOf(m); const next = MISSIONS[idx + 1]?.id;
    if (r.success) Progress.completeMission(m.id, r.stars, r.time, next ?? null);
    const s = this.player.stats; Progress.recordMatch({ mode: 'campanha', map: m.map, won: r.success, kills: s.kills, deaths: s.deaths, headshots: s.headshots, shots: s.shots, hits: s.hits, damage: s.damage, playSeconds: r.time, weaponKills: s.weaponKills, xpOverride: r.success ? 0 : 50 });
    this.menus.missionEnd(m, r, next);
  }

  // ---------- depuração ----------
  toggleDebugNav(on) {
    if (!this.game) return;
    if (on && !this.debugNav) { this.debugNav = this.game.world.nav.debugMesh(); if (this.debugNav) { this.debugNav.position.y = 0.05; this.gr.scene.add(this.debugNav); } this.debugLines = new THREE.Group(); this.gr.scene.add(this.debugLines); }
    if (this.debugNav) this.debugNav.visible = on; if (this.debugLines) this.debugLines.visible = on;
  }
  updateDebugPaths() {
    if (!this.debugLines) return; this.debugLines.clear();
    for (const a of this.game.actors) if (a.isBot && a.alive && a.path?.length) { const pts = [a.pos.clone().setY(a.pos.y + 0.2), ...a.path.slice(a.pathIdx).map(p => p.clone().setY(p.y + 0.2))]; this.debugLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: a.team === 'FT' ? '#5aa0ff' : '#ff5a4a', depthTest: false }))); }
  }

  // ---------- laço ----------
  frame(now) {
    let dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.gr.shouldRender(now)) return;
    if (window.__ZQ_FIXED_DT) dt = window.__ZQ_FIXED_DT;
    if (this.state === 'playing' && this.game) {
      if (!this.paused) {
        this.game.update(dt);
        if (this.player && !this.player.alive) { if (!this.mode.updateSpectator?.(dt)) this.deathCam(dt); }
        this.viewmodel.root.visible = this.player?.alive && this.viewmodel.visible;
        this.hud.update(dt);
        this.audio.setListener(this.gr.camera);
        if (this.buyOpen && !this.mode.canBuy?.(this.player)) this.closeBuy();
        this.touch.update();
        this.hud.lockHint(!this.isTouch && !this.input.locked && !this.input.noLock && !this.input.dragLook && !this.buyOpen);
      }
    } else if (this.state === 'menu' || this.state === 'boot' || this.state === 'results') this.updateMenuScene(dt);
    if (this.state !== 'playing') this.touch.update();
    this.gr.render();
    this.input.endFrame();
  }
  /** Gancho de teste: avança a simulação sem renderizar (bots, regras, física). */
  simulate(seconds, dt = 1 / 30) { const n = Math.round(seconds / dt); for (let i = 0; i < n && this.game && !this.paused; i++) { this.game.update(dt); this.input.endFrame(); } return this.game?.mode?.hudInfo?.(); }
  deathCam(dt) { const p = this.player; const cam = this.gr.camera; const target = p.pos.clone().add(new THREE.Vector3(0, 2.5, 0)); cam.position.lerp(target.add(new THREE.Vector3(Math.sin(p.yaw) * 2, 0, Math.cos(p.yaw) * 2)), Math.min(1, dt * 2)); cam.lookAt(p.pos); }
}
