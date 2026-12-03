import { Settings } from './Settings.js';
import { Emitter } from './util.js';

/** Entrada de teclado/mouse com bindings configuráveis e controle de Pointer Lock. */
export class Input extends Emitter {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.keys = new Set(); this.pressed = new Set(); this.released = new Set();
    this.mouse = { dx: 0, dy: 0, buttons: 0, pressed: 0, released: 0, wheel: 0 };
    this.locked = false; this.enabled = true; this.textFocus = false;
    this.simulated = new Set(); // usado pelos testes automatizados e pelos controles de toque
    this.axis = { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } }; // analógico virtual (celular)
    const isText = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    addEventListener('keydown', e => {
      if (isText(e)) return;
      if (this.locked && ['Tab', 'Space', 'ControlLeft', 'KeyF', 'KeyB', 'KeyG'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code); this.emit('keydown', e.code, e);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); this.released.add(e.code); this.emit('keyup', e.code, e); });
    addEventListener('blur', () => { this.keys.clear(); this.mouse.buttons = 0; });
    addEventListener('mousemove', e => { if (this.locked || (this.dragLook && (e.buttons & 2) && e.target === canvas)) { this.mouse.dx += clampDelta(e.movementX); this.mouse.dy += clampDelta(e.movementY); } });
    addEventListener('mousedown', e => { if (!this.locked && !(this.dragLook && e.target === canvas)) return; const b = 1 << e.button; this.mouse.buttons |= b; this.mouse.pressed |= b; });
    addEventListener('mouseup', e => { const b = 1 << e.button; this.mouse.buttons &= ~b; this.mouse.released |= b; });
    addEventListener('wheel', e => { if (this.locked) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', e => { if (this.locked || e.target === canvas) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) { this.keys.clear(); this.mouse.buttons = 0; this.emit('unlock'); }
      if (!was && this.locked) this.emit('lock');
    });
    // sem Pointer Lock (ex.: moldura que o bloqueia): mira arrastando com o botão direito
    document.addEventListener('pointerlockerror', () => { this.dragLook = true; this.emit('lockerror'); });
    // o Pointer Lock só pode ser pedido dentro de um gesto do usuário (clique)
    canvas.addEventListener('click', () => { if (this.wantLock && !this.locked && !this.noLock) this.requestLock(); });
  }
  requestLock() {
    if (this.locked || this.noLock) return Promise.resolve();
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: false }); return p?.catch?.(() => this.canvas.requestPointerLock()) ?? Promise.resolve(); } catch { return Promise.resolve(); }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  code(action) { return Settings.data.controls.bindings[action] ?? action; }
  down(action) { const c = this.code(action); return this.enabled && (this.keys.has(c) || this.simulated.has(action)); }
  hit(action) { return this.enabled && this.pressed.has(this.code(action)); }
  get fire() { return this.enabled && (!!(this.mouse.buttons & 1) || this.simulated.has('fire')); }
  get firePressed() { return this.enabled && (!!(this.mouse.pressed & 1) || this.simulated.has('firePressed')); }
  get aim() { return this.enabled && (!!(this.mouse.buttons & 4) || this.simulated.has('aim')); }
  get aimPressed() { return this.enabled && !!(this.mouse.pressed & 4); }
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.mouse.dx = this.mouse.dy = 0; this.mouse.pressed = this.mouse.released = 0; this.mouse.wheel = 0;
    this.simulated.delete('firePressed');
  }
}
const clampDelta = v => Math.max(-400, Math.min(400, v)); // descarta saltos espúrios de alguns navegadores
