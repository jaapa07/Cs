import { Storage } from './Storage.js';
import { Emitter, clamp } from './util.js';

export const SETTINGS_VERSION = 2;

export const DEFAULT_BINDINGS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'ControlLeft', walk: 'ShiftLeft',
  reload: 'KeyR', use: 'KeyE', buy: 'KeyB', scoreboard: 'Tab', inspect: 'KeyF', drop: 'KeyG', squad: 'KeyQ',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', slot5: 'Digit5', lastWeapon: 'KeyZ',
  radar: 'KeyM',
};

export const QUALITY_PRESETS = {
  baixo: { pixelRatio: 0.75, shadows: false, shadowSize: 0, aa: false, bloom: false, ao: false, drawDistance: 140, lod: 0, decals: 60, particles: 0.5, lowEnd: true },
  medio: { pixelRatio: 1.0, shadows: true, shadowSize: 1024, aa: true, bloom: false, ao: false, drawDistance: 220, lod: 1, decals: 120, particles: 0.8 },
  alto: { pixelRatio: 1.0, shadows: true, shadowSize: 2048, aa: true, bloom: true, ao: false, drawDistance: 320, lod: 2, decals: 200, particles: 1 },
  ultra: { pixelRatio: 2.0, shadows: true, shadowSize: 4096, aa: true, bloom: true, ao: true, drawDistance: 420, lod: 2, decals: 300, particles: 1 },
};

export const DEFAULT_SETTINGS = {
  video: { quality: 'medio', fov: 85, fpsLimit: 0, resolutionScale: 1, showFps: false, motionBlur: false, brightness: 1 },
  audio: { master: 0.8, music: 0.5, sfx: 0.9, voice: 0.9, radioTTS: true },
  controls: { sensitivity: 2.0, invertY: false, adsMultiplier: 0.8, toggleCrouch: false, touchSensitivity: 1.6, touchButtonScale: 1, touchOpacity: 0.85, bindings: { ...DEFAULT_BINDINGS } },
  crosshair: { style: 'classico', color: '#4dff7a', size: 6, thickness: 2, gap: 4, dot: false, dynamic: true, outline: true },
  gameplay: { botDifficulty: 'veterano', botCount: 5, roundTime: 115, buyTime: 15, bombTimer: 40, viewBob: 1, showHints: true, autoReload: true, language: 'pt-BR' },
  accessibility: { subtitles: true, colorblind: 'nenhum', reduceFlashes: false, hudScale: 1 },
};

const coarse = () => { try { return matchMedia('(pointer: coarse)').matches && (navigator.maxTouchPoints > 0); } catch { return false; } };

class SettingsStore extends Emitter {
  constructor() { super(); this.firstRun = !Storage.has?.('settings'); this.data = Storage.load('settings', SETTINGS_VERSION, DEFAULT_SETTINGS, (d, v) => { if (v < 2 && d.controls) d.controls.bindings = { ...DEFAULT_BINDINGS, ...(d.controls.bindings || {}) }; return d; }); this.validate();
    // primeiro uso em celular/tablet: preset leve automaticamente
    if (this.firstRun && coarse()) { this.data.video.quality = 'baixo'; this.data.video.fov = 80; this.data.video.resolutionScale = 0.8; this.save(); }
  }
  validate() {
    const d = this.data;
    if (!QUALITY_PRESETS[d.video.quality]) d.video.quality = 'medio';
    d.video.fov = clamp(Number(d.video.fov) || 85, 60, 110);
    d.controls.sensitivity = clamp(Number(d.controls.sensitivity) || 2, 0.1, 10);
    for (const k of ['master', 'music', 'sfx', 'voice']) d.audio[k] = clamp(Number(d.audio[k]), 0, 1);
    d.controls.bindings = { ...DEFAULT_BINDINGS, ...d.controls.bindings };
  }
  get(path) { return path.split('.').reduce((o, k) => o?.[k], this.data); }
  set(path, value) {
    const ks = path.split('.'); let o = this.data;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks.at(-1)] = value; this.validate(); this.save(); this.emit('change', path, value);
  }
  save() { Storage.save('settings', SETTINGS_VERSION, this.data); }
  reset(section) { this.data[section] = structuredClone(DEFAULT_SETTINGS[section]); this.save(); this.emit('change', section); }
  get quality() { return QUALITY_PRESETS[this.data.video.quality]; }
}

export const Settings = new SettingsStore();
