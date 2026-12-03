import { Settings } from '../core/Settings.js';

export const isTouchDevice = () => new URLSearchParams(location.search).has('touch') || (matchMedia?.('(pointer: coarse)').matches && ('ontouchstart' in window || navigator.maxTouchPoints > 0));

/**
 * Controles de toque para celular/tablet: analógico virtual (mover), arrasto para mirar,
 * botões de atirar, mirar/luneta, pular, agachar, recarregar, usar, granada, trocar arma, compra, placar e pausa.
 * Tudo é traduzido para o mesmo Input usado pelo teclado/mouse (mesma lógica de jogo).
 */
export class TouchControls {
  constructor(app) {
    this.app = app; this.input = app.input; this.enabled = false;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; this.look = { id: null, x: 0, y: 0 }; this.fireId = null;
    this.el = document.createElement('div'); this.el.id = 'touch'; this.el.className = 'hidden';
    this.el.innerHTML = `
      <div class="t-stick-zone"></div><div class="t-stick"><i></i></div><div class="t-look-zone"></div>
      <button class="t-btn t-fire" data-a="fire">●</button><button class="t-btn t-fire2" data-a="fire">●</button>
      <button class="t-btn t-aim" data-a="aim">⌖</button><button class="t-btn t-jump" data-a="jump">⤒</button>
      <button class="t-btn t-crouch" data-a="crouch" data-toggle="1">⤓</button><button class="t-btn t-reload" data-a="reload">R</button>
      <button class="t-btn t-use" data-a="use">E</button><button class="t-btn t-nade" data-a="slot4">G</button>
      <button class="t-btn t-swap" data-a="swap">⇄</button><button class="t-btn t-knife" data-a="slot3">🗡</button>
      <button class="t-btn t-buy" data-a="buy">$</button><button class="t-btn t-score" data-a="score">☰</button><button class="t-btn t-pause" data-a="pause">❚❚</button>
      <button class="t-btn t-walk" data-a="walk" data-toggle="1">🚶</button><button class="t-btn t-squad" data-a="squad">Q</button>`;
    document.body.append(this.el);
    this.stickEl = this.el.querySelector('.t-stick'); this.knob = this.stickEl.querySelector('i');
    const opts = { passive: false };
    this.el.addEventListener('touchstart', e => this.onStart(e), opts);
    this.el.addEventListener('touchmove', e => this.onMove(e), opts);
    this.el.addEventListener('touchend', e => this.onEnd(e), opts);
    this.el.addEventListener('touchcancel', e => this.onEnd(e), opts);
    this.toggles = {};
    this.applyScale(); Settings.on('change', p => { if (p.startsWith('controls')) this.applyScale(); });
  }
  applyScale() { this.el.style.setProperty('--tb', (Settings.data.controls.touchButtonScale ?? 1)); this.el.style.opacity = Settings.data.controls.touchOpacity ?? 0.85; }
  enable(on) {
    this.enabled = on; this.el.classList.toggle('hidden', !on || this.app.state !== 'playing'); this.input.noLock = on; document.body.classList.toggle('touch-mode', on);
    if (!on) { this.input.axis.set(0, 0); this.input.simulated.clear(); }
  }
  btn(t) { return t?.closest?.('.t-btn'); }
  onStart(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const b = this.btn(document.elementFromPoint(t.clientX, t.clientY));
      if (b) { this.press(b, t.identifier, t); continue; }
      if (t.clientX < innerWidth * 0.42 && this.stick.id === null) { this.stick = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 }; Object.assign(this.stickEl.style, { left: t.clientX + 'px', top: t.clientY + 'px', display: 'block' }); }
      else if (this.look.id === null) this.look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
  onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this.stick.id) {
        const R = 55; let dx = t.clientX - this.stick.ox, dy = t.clientY - this.stick.oy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
        this.knob.style.transform = `translate(${dx}px, ${dy}px)`; this.input.axis.set(dx / R, -dy / R);
        // empurrar até a borda = correr; pouco = andar silencioso
        if (d > R * 0.98 && !this.toggles.walk) this.input.simulated.delete('walk');
      } else if (t.identifier === this.look.id || t.identifier === this.fireId) {
        const k = Settings.data.controls.touchSensitivity ?? 1.6;
        const last = t.identifier === this.fireId ? this.fireLast : this.look;
        this.input.mouse.dx += (t.clientX - last.x) * k; this.input.mouse.dy += (t.clientY - last.y) * k;
        last.x = t.clientX; last.y = t.clientY;
      }
    }
  }
  onEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === this.stick.id) { this.stick.id = null; this.input.axis.set(0, 0); this.knob.style.transform = ''; this.stickEl.style.display = 'none'; }
      if (t.identifier === this.look.id) this.look.id = null;
      if (t.identifier === this.fireId) { this.fireId = null; this.input.simulated.delete('fire'); }
      for (const b of this.el.querySelectorAll('.t-btn.on')) if (b._touch === t.identifier && !b.dataset.toggle) this.release(b);
    }
  }
  press(b, id, touch) {
    const a = b.dataset.a; const inp = this.input; const app = this.app; b._touch = id;
    if (b.dataset.toggle) { const on = !this.toggles[a]; this.toggles[a] = on; b.classList.toggle('on', on); if (on) inp.simulated.add(a); else inp.simulated.delete(a); if (a === 'crouch') inp.keys[on ? 'add' : 'delete'](inp.code('crouch')); return; }
    b.classList.add('on');
    if (a === 'fire') { inp.simulated.add('fire'); inp.simulated.add('firePressed'); this.fireId = id; this.fireLast = { x: touch?.clientX ?? 0, y: touch?.clientY ?? 0 }; return; }
    if (a === 'aim') { inp.mouse.pressed |= 4; inp.mouse.buttons |= 4; return; }
    if (a === 'use') { inp.keys.add(inp.code('use')); inp.pressed.add(inp.code('use')); return; }
    if (a === 'swap') { const p = app.player; if (p) { const order = ['primary', 'secondary'].filter(s => p.slots[s]); const i = order.indexOf(p.current); p.switchTo(order[(i + 1) % order.length] ?? 'melee'); } return; }
    if (a === 'buy') { inp.emit('keydown', inp.code('buy')); return; }
    if (a === 'score') { this.scoreOpen = !this.scoreOpen; app.menus.scoreboard(app.game, app.mode, this.scoreOpen); return; }
    if (a === 'pause') { app.pause(); return; }
    if (a === 'squad') { app.mode?.squadOrder?.(); return; }
    const code = inp.code(a); inp.pressed.add(code); inp.keys.add(code);
  }
  release(b) {
    const a = b.dataset.a; const inp = this.input; b.classList.remove('on');
    if (a === 'fire') { inp.simulated.delete('fire'); this.fireId = null; return; }
    if (a === 'aim') { inp.mouse.buttons &= ~4; inp.mouse.released |= 4; return; }
    inp.keys.delete(inp.code(a));
  }
  update() {
    if (!this.enabled) { this.el.classList.add('hidden'); return; }
    const p = this.app.player; const st = this.app.state === 'playing' && !this.app.paused;
    this.el.classList.toggle('hidden', !st);
    if (!p) return;
    this.el.querySelector('.t-use').classList.toggle('hint', !!document.querySelector('#h-prompt kbd'));
    this.el.querySelector('.t-buy').style.display = this.app.mode?.canBuy?.(p) ? '' : 'none';
    this.el.querySelector('.t-squad').style.display = this.app.mode?.squadBots?.length ? '' : 'none';
    this.el.querySelector('.t-nade').style.display = p.grenades?.length ? '' : 'none';
  }
}
