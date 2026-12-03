import * as THREE from 'three';
import { Settings } from '../core/Settings.js';
import { rand, pick } from '../core/util.js';

const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/';
// Gravações CC0 (ver CREDITS.md). Variações por arma são feitas com pitch, filtro e camadas sintetizadas.
const FILES = {
  pistol: 'sfx/pistol_shot.ogg', rifle: 'sfx/rifle_shot.ogg', sniper: 'sfx/sniper_shot.ogg', dry: 'sfx/dry_fire.ogg',
  reload_pistol: 'sfx/reload_pistol.ogg', reload_rifle: 'sfx/reload_rifle.ogg', reload_sniper: 'sfx/reload_sniper.ogg',
  step_grass_0: 'sfx/step_grass_0.ogg', step_grass_1: 'sfx/step_grass_1.ogg', step_grass_2: 'sfx/step_grass_2.ogg',
  step_path_0: 'sfx/step_path_0.ogg', step_path_1: 'sfx/step_path_1.ogg', step_path_2: 'sfx/step_path_2.ogg',
  ui_click: 'sfx/ui_click.ogg', ui_close: 'sfx/ui_close.ogg', ui_confirm: 'sfx/ui_confirm.ogg', ui_error: 'sfx/ui_error.ogg', ui_hover: 'sfx/ui_hover.ogg', ui_open: 'sfx/ui_open.ogg',
  wave_clear: 'sfx/wave_clear.ogg', wave_start: 'sfx/wave_start.ogg', equip: 'sfx/weapon_equip.ogg', hurt: 'sfx/player_hit.ogg',
  swing0: 'sfx/melee_swing_0.ogg', swing1: 'sfx/melee_swing_1.ogg', whoosh: 'sfx/roll_whoosh.ogg',
  ks_impact: 'sfx/ks_impact.ogg', ks_hurt: 'sfx/ks_hurt.ogg', ks_death: 'sfx/ks_death.ogg', ks_door: 'sfx/ks_door.ogg', ks_detect: 'sfx/ks_detect.ogg', ks_key: 'sfx/ks_key.ogg', ks_level: 'sfx/ks_level.ogg',
  music_menu: 'music/empty_city.ogg',
};

const _p = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3();

export class AudioSystem {
  constructor() {
    this.ctx = null; this.buffers = new Map(); this.ready = false; this.listenerPos = new THREE.Vector3(); this.world = null;
    this.loops = new Map(); this.music = null; this.musicName = null; this.voices = 0;
    Settings.on('change', p => { if (p.startsWith('audio')) this.applyVolumes(); });
  }
  /** Precisa de um gesto do usuário (política de autoplay). */
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const c = this.ctx;
      this.master = c.createGain(); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -12; this.comp.ratio.value = 4;
      this.master.connect(this.comp).connect(c.destination);
      this.bus = { sfx: c.createGain(), music: c.createGain(), voice: c.createGain(), ui: c.createGain() };
      for (const b of Object.values(this.bus)) b.connect(this.master);
      // reverberação do ambiente (resposta ao impulso sintetizada): dá corpo e espaço aos disparos
      this.verb = c.createConvolver(); this.verb.buffer = this.makeImpulse(1.8, 2.6);
      this.verbIn = c.createGain(); this.verbIn.gain.value = 1; this.verbOut = c.createGain(); this.verbOut.gain.value = 0.55;
      this.verbIn.connect(this.verb).connect(this.verbOut).connect(this.bus.sfx);
      this.applyVolumes();
      this.noiseBuf = this.makeNoise(2);
      this.loadAll();
    }
    if (this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch { /* */ } }
  }
  applyVolumes() {
    if (!this.ctx) return; const a = Settings.data.audio;
    this.master.gain.value = a.master; this.bus.sfx.gain.value = a.sfx; this.bus.music.gain.value = a.music * 0.7; this.bus.voice.gain.value = a.voice; this.bus.ui.gain.value = a.sfx * 0.8;
  }
  async loadAll() {
    await Promise.allSettled(Object.entries(FILES).map(async ([k, f]) => {
      if (k === 'music_menu') return;
      const r = await fetch(BASE + f); const ab = await r.arrayBuffer(); this.buffers.set(k, await this.ctx.decodeAudioData(ab));
    }));
    this.synthBank(); this.ready = true;
  }
  makeImpulse(sec, decay) {
    const c = this.ctx, n = Math.ceil(c.sampleRate * sec); const b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (0.35 - 0.25 * t / sec); d[i] = lp * Math.pow(1 - i / n, decay) * (t < 0.012 ? t / 0.012 : 1); } }
    return b;
  }
  /** Quanto de reverberação: espaços fechados soam maiores e mais longos. */
  setReverb(amount = 0.55) { if (this.verbOut) this.verbOut.gain.value = amount; }
  makeNoise(sec) { const c = this.ctx; const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  /** Sons sintetizados offline para categorias sem gravação no acervo. */
  synthBank() {
    const c = this.ctx, sr = c.sampleRate;
    const make = (sec, fn) => { const b = c.createBuffer(1, Math.ceil(sr * sec), sr); const d = b.getChannelData(0); fn(d, sr); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] /= m * 1.05; return b; };
    // explosão: ruído grave com decaimento + estrondo
    this.buffers.set('explosion', make(2.4, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; const n = Math.random() * 2 - 1; lp += (n - lp) * (0.02 + 0.2 * Math.exp(-t * 8)); d[i] = lp * Math.exp(-t * 1.6) * 3 + Math.sin(t * 2 * Math.PI * (45 - t * 10)) * Math.exp(-t * 3) * 0.6; } }));
    // bipe da bomba
    this.buffers.set('beep', make(0.12, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 1850) * Math.min(1, t * 400) * Math.exp(-t * 18); } }));
    // passo em metal
    this.buffers.set('step_metal', make(0.25, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = ((Math.random() * 2 - 1) * Math.exp(-t * 60) + Math.sin(t * 2 * Math.PI * 410) * Math.exp(-t * 18) * 0.6 + Math.sin(t * 2 * Math.PI * 1170) * Math.exp(-t * 25) * 0.3); } }));
    this.buffers.set('step_wood', make(0.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 45) * 0.6 + Math.sin(t * 2 * Math.PI * 180) * Math.exp(-t * 30); } }));
    // estalo/zumbido do flash
    this.buffers.set('flashbang', make(3.0, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (t < 0.05 ? (Math.random() * 2 - 1) : 0) + Math.sin(t * 2 * Math.PI * 3200) * 0.25 * Math.exp(-t * 0.7); } }));
    this.buffers.set('ring', make(3.0, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 3900) * Math.exp(-t * 0.9); } }));
    // chiado de rádio
    this.buffers.set('radio', make(0.25, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * 0.5 * (t < 0.08 || t > 0.17 ? 1 : 0.2) + Math.sin(t * 2 * Math.PI * 1200) * (t > 0.2 ? 0.6 : 0); } }));
    // impacto em corpo, ricochete
    this.buffers.set('flesh', make(0.18, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.15; d[i] = lp * Math.exp(-t * 30) * 2; } }));
    this.buffers.set('ricochet', make(0.5, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * (2600 - t * 2400)) * Math.exp(-t * 7) * 0.6 + (Math.random() * 2 - 1) * Math.exp(-t * 80); } }));
    this.buffers.set('headshot', make(0.25, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 1500) * Math.exp(-t * 22) + (Math.random() * 2 - 1) * Math.exp(-t * 70) * 0.5; } }));
    this.buffers.set('hitmarker', make(0.06, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 2400) * Math.exp(-t * 60); } }));
    // pin da granada, quique
    this.buffers.set('pin', make(0.15, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 3400) * Math.exp(-t * 40) + Math.sin(t * 2 * Math.PI * 5200) * Math.exp(-t * 60) * 0.5; } }));
    this.buffers.set('bounce', make(0.15, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 900) * Math.exp(-t * 50) + (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.4; } }));
    this.buffers.set('smoke_hiss', make(3, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.6; d[i] = lp * Math.min(1, t * 8) * Math.exp(-t * 0.5); } }));
    this.buffers.set('fire_loop', make(2, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.08; d[i] = lp + (Math.random() < 0.0015 ? (Math.random() * 2 - 1) * 3 : 0); } }));
    this.buffers.set('shell', make(0.25, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 4100) * Math.exp(-t * 25) * 0.5 + Math.sin(t * 2 * Math.PI * 6300) * Math.exp(-t * 35) * 0.3; } }));
    this.buffers.set('knife_hit', make(0.25, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.3; d[i] = lp * Math.exp(-t * 25) + Math.sin(t * 2 * Math.PI * 300) * Math.exp(-t * 20) * 0.4; } }));
    this.buffers.set('glass', make(0.9, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; for (let k = 0; k < 5; k++) s += Math.sin(t * 2 * Math.PI * (2500 + k * 1370)) * Math.exp(-t * (6 + k * 3)) * (Math.random() < 0.5 ? 1 : 0.3); d[i] = s * 0.3 + (Math.random() * 2 - 1) * Math.exp(-t * 12) * 0.6; } }));
    // camadas de disparo: soco grave, estalo supersônico, mecanismo
    this.buffers.set('gun_thump', make(0.35, (d, sr) => { let ph = 0, lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; const f = 40 + 110 * Math.exp(-t * 28); ph += 2 * Math.PI * f / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.05; d[i] = (Math.sin(ph) * 1.0 + lp * 1.6) * Math.exp(-t * 11) * Math.min(1, t * 900); } }));
    this.buffers.set('gun_crack', make(0.09, (d, sr) => { let prev = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; const n = Math.random() * 2 - 1; d[i] = (n - prev * 0.9) * Math.exp(-t * 85); prev = n; } }));
    this.buffers.set('gun_mech', make(0.12, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; const a = Math.exp(-t * 120), b = t > 0.045 ? Math.exp(-(t - 0.045) * 140) : 0; d[i] = (Math.random() * 2 - 1) * (a * 0.7 + b) * 0.6 + Math.sin(t * 2 * Math.PI * 2100) * (a + b) * 0.35; } }));
    this.buffers.set('gun_tail', make(1.4, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.025; d[i] = lp * Math.exp(-t * 3.2) * Math.min(1, t * 60); } }));
    this.buffers.set('killconfirm', make(0.35, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; const f = t < 0.08 ? 880 : 1320; d[i] = (Math.sin(t * 2 * Math.PI * f) + 0.4 * Math.sin(t * 2 * Math.PI * f * 2)) * Math.exp(-(t < 0.08 ? t : t - 0.08) * 16) * 0.6; } }));
    // ambientes (laços)
    const loop = (sec, fn) => make(sec, fn);
    this.buffers.set('amb_wind', loop(6, (d, sr) => { let lp = 0, lp2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.01; lp2 += (lp - lp2) * 0.05; d[i] = lp2 * (0.7 + 0.3 * Math.sin(t * 0.9)); } }));
    this.buffers.set('hum', loop(4, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 60) * 0.6 + Math.sin(t * 2 * Math.PI * 120) * 0.3 + Math.sin(t * 2 * Math.PI * 180) * 0.1 + (Math.random() * 2 - 1) * 0.05; } }));
    this.buffers.set('machine', loop(4, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(t * 2 * Math.PI * 47) * (0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 5)) + Math.sin(t * 2 * Math.PI * 94) * 0.25 + (Math.random() * 2 - 1) * 0.08; } }));
    this.buffers.set('steam', loop(4, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.5; d[i] = lp * 0.5; } }));
    this.buffers.set('drip', loop(5, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = 0; for (let k = 0; k < 6; k++) { const s = Math.floor(Math.random() * (d.length - sr * 0.1)); const f = 900 + Math.random() * 700; for (let j = 0; j < sr * 0.08; j++) { const t = j / sr; d[s + j] += Math.sin(t * 2 * Math.PI * (f + t * 4000)) * Math.exp(-t * 60); } } }));
    this.buffers.set('crowd', loop(6, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.04; d[i] = lp * (0.6 + 0.4 * Math.sin(t * 3.1) * Math.sin(t * 1.7)); } }));
    this.buffers.set('sea', loop(8, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * 0.03; d[i] = lp * (0.4 + 0.6 * Math.pow(Math.sin(t * Math.PI / 4), 2)); } }));
    this.buffers.set('jet', loop(6, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.15; d[i] = lp * 0.6 + Math.sin(i / sr * 2 * Math.PI * 220) * 0.05; } }));
  }

  setListener(camera) {
    if (!this.ctx) return; const L = this.ctx.listener; camera.getWorldPosition(_p); camera.getWorldDirection(_f); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.listenerPos.copy(_p);
    if (L.positionX) { const t = this.ctx.currentTime; L.positionX.setTargetAtTime(_p.x, t, 0.01); L.positionY.setTargetAtTime(_p.y, t, 0.01); L.positionZ.setTargetAtTime(_p.z, t, 0.01); L.forwardX.setTargetAtTime(_f.x, t, 0.01); L.forwardY.setTargetAtTime(_f.y, t, 0.01); L.forwardZ.setTargetAtTime(_f.z, t, 0.01); L.upX.setTargetAtTime(_u.x, t, 0.01); L.upY.setTargetAtTime(_u.y, t, 0.01); L.upZ.setTargetAtTime(_u.z, t, 0.01); }
    else { L.setPosition(_p.x, _p.y, _p.z); L.setOrientation(_f.x, _f.y, _f.z, _u.x, _u.y, _u.z); }
  }

  /**
   * Toca um som. pos: Vector3 (3D) ou null (2D). opts: volume, rate, bus, lowpass, refDistance, maxDistance.
   */
  play(name, pos = null, { volume = 1, rate = 1, bus = 'sfx', lowpass = 0, highpass = 0, ref = 4, max = 120, loop = false, delay = 0, occlude = true, verb = 0 } = {}) {
    if (!this.ctx || !this.ready || this.ctx.state !== 'running') return null;
    const buf = this.buffers.get(name); if (!buf) return null;
    if (this.voices > 48 && !loop) return null;
    const c = this.ctx; const src = c.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.loop = loop;
    let node = src;
    let lp = lowpass;
    if (pos && occlude && this.world && pos.distanceTo(this.listenerPos) > 1.5 && !this.world.visible(this.listenerPos, pos)) { lp = lp ? Math.min(lp, 900) : 900; volume *= 0.55; }
    if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
    if (highpass) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = highpass; node.connect(f); node = f; }
    const g = c.createGain(); g.gain.value = volume; node.connect(g); node = g;
    if (verb && this.verbIn) { const sg = c.createGain(); sg.gain.value = verb; g.connect(sg).connect(this.verbIn); }
    if (pos) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = max; p.rolloffFactor = 1.1; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; node.connect(p); node = p; }
    node.connect(this.bus[bus] ?? this.bus.sfx);
    this.voices++; src.onended = () => { this.voices--; };
    src.start(c.currentTime + delay);
    return { src, gain: g };
  }
  ui(name) { return this.play(name, null, { bus: 'ui', volume: 0.6 }); }

  /** Disparo em camadas: gravação + soco grave + estalo + mecanismo + cauda, com reverberação e eco à distância. */
  shot(def, pos, isLocal) {
    const kind = def.sound === 'shotgun' ? 'rifle' : def.sound === 'knife' ? null : def.sound;
    if (!kind) return;
    const dist = pos ? pos.distanceTo(this.listenerPos) : 0; const far = dist > 35;
    const rate = (def.pitch ?? 1) * rand(0.96, 1.04) * (def.sound === 'shotgun' ? 0.7 : 1);
    const vol = isLocal ? 0.8 : Math.min(1, 1.25 - dist / 110);
    const P = isLocal ? null : pos;
    const weight = def.sound === 'sniper' ? 1.2 : def.sound === 'shotgun' ? 1.15 : def.heavy ? 1.0 : def.slot === 'secondary' ? 0.55 : 0.75;
    this.play(kind, P, { volume: vol, rate, lowpass: far ? 1800 : 0, ref: 8, max: 260, verb: isLocal ? 0.35 : 0.5 });
    if (!far) {
      this.play('gun_thump', P, { volume: vol * 0.9 * weight, rate: rand(0.9, 1.1) * (def.slot === 'secondary' ? 1.3 : 1), ref: 6, max: 120, verb: 0.25 });
      this.play('gun_crack', P, { volume: vol * (isLocal ? 0.35 : 0.5) * Math.min(1, weight + 0.2), rate: rand(0.85, 1.15), highpass: 1500, ref: 10, max: 160, verb: 0.4 });
    }
    if (isLocal) this.play('gun_mech', null, { volume: 0.22, rate: rand(0.9, 1.1) * (def.slot === 'secondary' ? 1.25 : 1) });
    this.play('gun_tail', P, { volume: vol * 0.35 * weight, rate: rand(0.9, 1.1), lowpass: far ? 600 : 1400, ref: 10, max: 300, delay: 0.03, occlude: false });
    // eco distante: tiros longe chegam abafados e com repetição
    if (far) this.play(kind, pos, { volume: vol * 0.3, rate: rate * 0.97, lowpass: 700, ref: 8, max: 300, delay: 0.18 + dist / 900, occlude: false });
    if (def.sound === 'shotgun') this.play('explosion', P, { volume: vol * 0.25, rate: 3.2, ref: 6 });
    if (def.heavy || def.sound === 'sniper') this.play('explosion', P, { volume: vol * 0.15, rate: 2.4, ref: 6 });
    if (isLocal && def.slot !== 'melee' && def.sound !== 'shotgun') this.play('shell', null, { volume: 0.13, rate: rand(0.85, 1.15), delay: rand(0.3, 0.5) });
  }
  footstep(surf, pos, isLocal, loud = 1) {
    let n = surf === 'metal' ? 'step_metal' : surf === 'wood' ? 'step_wood' : surf === 'grass' || surf === 'dirt' ? 'step_grass_' + Math.floor(Math.random() * 3) : 'step_path_' + Math.floor(Math.random() * 3);
    // passos inimigos soam mais alto que os próprios (vantagem de informação, GDD §12)
    this.play(n, isLocal ? null : pos, { volume: (isLocal ? 0.22 : 0.65) * loud, rate: rand(0.92, 1.08), ref: 3, max: 40 });
  }
  /** Laço ambiente posicional. */
  loop(id, name, pos, volume = 0.4) {
    if (this.loops.has(id)) return;
    const h = this.play(name, pos, { volume, loop: true, ref: 3, max: 40, occlude: false });
    if (h) this.loops.set(id, h);
  }
  stopLoop(id) { const h = this.loops.get(id); if (h) { try { h.src.stop(); } catch { /* */ } this.loops.delete(id); } }
  stopAllLoops() { for (const id of [...this.loops.keys()]) this.stopLoop(id); }

  async playMusic(name) {
    if (!this.ctx) return; if (this.musicName === name) return; this.stopMusic();
    this.musicName = name;
    if (name === 'menu') {
      if (!this.buffers.has('music_menu')) { try { const r = await fetch(BASE + FILES.music_menu); this.buffers.set('music_menu', await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch { return; } }
      if (this.musicName !== 'menu') return;
      this.music = this.play('music_menu', null, { bus: 'music', loop: true, volume: 0.7 });
    } else if (name) this.music = this.proceduralMusic(name);
  }
  /** Trilha contextual procedural (campanha/partida): drone + pulso + arpejo menor. */
  proceduralMusic(mood) {
    const c = this.ctx; const out = c.createGain(); out.gain.value = 0; out.connect(this.bus.music); out.gain.linearRampToValueAtTime(0.35, c.currentTime + 3);
    const nodes = [];
    const root = mood === 'tense' ? 55 : mood === 'action' ? 65.4 : 49;
    for (const [mul, type, vol] of [[1, 'sawtooth', 0.12], [1.5, 'triangle', 0.08], [2, 'sine', 0.06]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = root * mul; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; const g = c.createGain(); g.gain.value = vol;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05; const lg = c.createGain(); lg.gain.value = 180; lfo.connect(lg).connect(f.frequency); lfo.start();
      o.connect(f).connect(g).connect(out); o.start(); nodes.push(o, lfo);
    }
    const scale = [0, 3, 5, 7, 10, 12];
    let step = 0; const bpm = mood === 'action' ? 118 : 84;
    const timer = setInterval(() => {
      if (c.state !== 'running') return;
      const t = c.currentTime; const note = root * 4 * Math.pow(2, pick(scale) / 12);
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = note; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; const g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(step % 4 === 0 ? 0.05 : 0.025, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.4);
      if (step % 4 === 0 && mood !== 'calm') { const k = c.createBufferSource(); k.buffer = this.buffers.get('flesh'); const kg = c.createGain(); kg.gain.value = 0.25; const kf = c.createBiquadFilter(); kf.type = 'lowpass'; kf.frequency.value = 160; k.connect(kf).connect(kg).connect(out); k.start(t); }
      step++;
    }, (60 / bpm / 2) * 1000);
    return { stop: () => { clearInterval(timer); const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch { /* */ } }), 2500); } };
  }
  stopMusic() { if (this.music) { if (this.music.stop) this.music.stop(); else try { this.music.src.stop(); } catch { /* */ } } this.music = null; this.musicName = null; }

  /** Voz de rádio: chiado + síntese de fala pt-BR (Web Speech API), se habilitada. */
  radio(text, { voice = 'neutro' } = {}) {
    this.play('radio', null, { bus: 'voice', volume: 0.5 });
    if (!Settings.data.audio.radioTTS || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; u.rate = 1.08; u.pitch = voice === 'lia' ? 1.15 : voice === 'vilao' ? 0.7 : 0.9;
      u.volume = Settings.data.audio.voice * Settings.data.audio.master;
      const vs = speechSynthesis.getVoices().filter(v => v.lang?.startsWith('pt'));
      if (vs.length) u.voice = vs.find(v => (voice === 'lia') === /female|mulher|luciana|francisca/i.test(v.name)) ?? vs[0];
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch { /* */ }
  }
}

export const Audio = new AudioSystem();
