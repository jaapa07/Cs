import * as THREE from 'three';
import { Actor } from './Actor.js';
import { MOVE } from '../physics/CharacterMotor.js';
import { Settings } from '../core/Settings.js';
import { clamp, damp, Noise1D } from '../core/util.js';

const _wish = new THREE.Vector3();

/** Jogador local: entrada → movimento, câmera, viewmodel e ações (mesmas regras dos bots via Actor). */
export class Player extends Actor {
  constructor(game, opts) {
    super(game, { ...opts, isPlayer: true });
    this.input = opts.input; this.viewmodel = opts.viewmodel; this.camera = game.gr.camera;
    this.punch = new THREE.Vector2(); this.shake = 0; this.shakeNoise = new Noise1D(9); this.bobT = 0; this.headBob = 0;
    this.grenadeHold = 0; this.grenadeIndex = 0; this.useHeld = false; this.freeze = false; this.camOffset = 0;
    game.events.on('shake', k => { this.shake = Math.min(1.5, this.shake + k); });
    this.fovKick = 0; this.sinceFire = 9;
    // levar tiro: a mira "tranca" (aim punch) e a tela treme um pouco
    game.events.on('playerHurt', (info, real) => { if (!(real > 0)) return; const k = Math.min(1, real / 40); this.punch.y += 1.2 + 2.2 * k; this.punch.x += (Math.random() - 0.5) * 2.4 * k; this.shake = Math.min(1.5, this.shake + 0.25 + 0.35 * k); this.hurtFlash = Math.min(1, (this.hurtFlash ?? 0) + 0.35 + 0.4 * k); });
    game.viewmodelMuzzle = () => this.viewmodel.muzzleWorld() ?? this.eye;
    this.onWeaponChange = () => { this.syncViewmodel(); game.refreshHeldModel(this); this.game.audio.play('equip', null, { volume: 0.35 }); };
    this.onFired = (rx, ry, def) => {
      const k = def.recoil.kick ?? 1;
      this.punch.x += rx * 0.5 * 0.5; this.punch.y += ry * 0.5 * 0.55 + 0.25 * k;
      this.viewmodel.onFire(k);
      this.fovKick = Math.min(3, this.fovKick + 0.55 * Math.min(2.5, k)); this.sinceFire = 0;
    };
    this.onReload = () => this.viewmodel.onReload(this.weapon.def.shellReload ? this.weapon.def.reloadTime : this.weapon.def.reloadTime);
    this.onSpawn = () => { this.syncViewmodel(); this.punch.set(0, 0); };
  }
  die(info) { super.die(info); this.hurtFlash = 0; this.game.gr.hurt = 0; if (this.model) this.model.root.visible = true; this.game.app?.input?.simulated?.clear?.(); }
  get autoReload() { return Settings.data.gameplay.autoReload; }
  syncViewmodel() {
    if (this.current === 'grenade') this.viewmodel.setItem('grenade', this.grenades[this.grenadeIndex % Math.max(1, this.grenades.length)] ?? 'he');
    else if (this.current === 'bomb') this.viewmodel.setItem('bomb', 'c4');
    else if (this.weapon) this.viewmodel.setItem('weapon', this.weapon.id);
  }
  switchTo(slot) {
    if (slot === 'bomb') { if (!this.hasBomb || this.current === 'bomb') return false; this.lastSlot = this.current; this.current = 'bomb'; this.syncViewmodel(); return true; }
    const r = super.switchTo(slot); return r;
  }
  get weapon() { return this.current === 'grenade' || this.current === 'bomb' ? null : this.slots[this.current] ?? null; }

  update(dt) {
    super.update(dt);
    const inp = this.input, g = this.game;
    if (!this.alive) return;
    const locked = inp.locked || inp.noLock;
    const sens = Settings.data.controls.sensitivity * 0.0011 * (this.weapon?.scope ? Settings.data.controls.adsMultiplier / (this.weapon.def.scope[this.weapon.scope - 1] ?? 1) : 1);
    if (locked && !this.freeze) {
      this.yaw -= inp.mouse.dx * sens;
      this.pitch -= inp.mouse.dy * sens * (Settings.data.controls.invertY ? -1 : 1);
      this.pitch = clamp(this.pitch, -1.5, 1.5);
    }
    // movimento
    const frozen = g.mode?.isFrozen?.(this) || this.freeze;
    const toggle = Settings.data.controls.toggleCrouch;
    if (toggle) { if (inp.hit('crouch')) this.crouchToggle = !this.crouchToggle; } else this.crouchToggle = inp.down('crouch');
    this.motor.setCrouch(!!this.crouchToggle);
    const f = (inp.down('forward') ? 1 : 0) - (inp.down('back') ? 1 : 0), s = (inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0);
    _wish.set(0, 0, 0);
    let fa = f, sa = s, analog = 1;
    if (Math.hypot(inp.axis.x, inp.axis.y) > 0.12) { fa = inp.axis.y; sa = inp.axis.x; analog = Math.min(1, Math.hypot(fa, sa)); }
    if (!frozen && (fa || sa)) { _wish.set(sa * Math.cos(this.yaw) - fa * Math.sin(this.yaw), 0, -sa * Math.sin(this.yaw) - fa * Math.cos(this.yaw)).normalize(); }
    const walking = inp.down('walk') || (analog < 0.6 && analog > 0);
    let speed = this.moveSpeedMax * (this.motor.crouching ? MOVE.crouchFactor : walking ? MOVE.walkFactor : 1);
    if (analog < 1 && analog > 0.6) speed *= analog;
    if (this.interacting) speed = 0;
    this.motor.update(dt, _wish, speed, !frozen && inp.hit('jump') && !this.interacting);
    if (this.motor.landImpact > 0.15) { this.viewmodel.onLand(this.motor.landImpact); if (this.motor.landImpact > 0.6) { const dmg = Math.round((this.motor.landImpact - 0.6) * 60); if (dmg > 0) this.takeDamage({ raw: { health: dmg, armor: 0 }, weapon: 'queda' }); } g.audio.footstep(this.surfaceBelow(), null, true, 1.5); this.motor.landImpact = 0; }
    // passos
    const sp = this.motor.speed2D;
    if (this.motor.onGround && sp > 0.5) {
      this.stepDist += sp * dt;
      if (this.stepDist > 2.1) { this.stepDist = 0; const loud = !walking && !this.motor.crouching && sp > MOVE.maxSpeed * 0.55; if (loud) { g.audio.footstep(this.surfaceBelow(), null, true); g.noise(this.pos, 22, this, 'step'); } }
    }
    // armas
    if (!frozen || g.mode?.allowShootWhileFrozen) this.handleWeapons(dt, inp);
    this.handleUse(dt, inp);
    // câmera
    this.punch.x = damp(this.punch.x, 0, 7, dt); this.punch.y = damp(this.punch.y, 0, 7, dt);
    this.shake = damp(this.shake, 0, 4, dt);
    const bobOn = Settings.data.gameplay.viewBob;
    if (this.motor.onGround && sp > 0.5) this.bobT += dt * sp * 1.45;
    const bob = Math.sin(this.bobT * 2) * 0.025 * Math.min(1, sp / 6) * bobOn;
    const sx = this.shakeNoise.at(g.time * 25) * this.shake * 0.04, sy = this.shakeNoise.at(g.time * 25 + 77) * this.shake * 0.04;
    this.camera.position.set(this.pos.x, this.pos.y + this.motor.eyeHeight + bob, this.pos.z);
    this.camera.rotation.set(this.pitch + THREE.MathUtils.degToRad(this.punch.y) + sy, this.yaw + THREE.MathUtils.degToRad(this.punch.x) + sx, Math.sin(this.bobT) * 0.004 * bobOn, 'YXZ');
    const scoped = this.weapon?.scope > 0;
    const fovBase = Settings.data.video.fov; const zoom = scoped ? this.weapon.def.scope[this.weapon.scope - 1] : 1;
    this.fovKick = damp(this.fovKick, 0, 12, dt); this.sinceFire += dt;
    this.hurtFlash = damp(this.hurtFlash ?? 0, 0, 3, dt);
    g.gr.hurt = Math.min(1, this.hurtFlash + (this.hp < 35 ? (35 - this.hp) / 35 * 0.35 * (0.8 + 0.2 * Math.sin(g.time * 5)) : 0));
    const targetFov = (scoped ? 0 : -this.fovKick) + (scoped ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fovBase) / 2) / zoom)) : fovBase);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) { this.camera.fov = scoped ? targetFov : damp(this.camera.fov, targetFov, this.fovKick > 0.05 ? 40 : 20, dt); this.camera.updateProjectionMatrix(); }
    this.viewmodel.update(dt, { lookDX: inp.mouse.dx, lookDY: inp.mouse.dy, speed01: Math.min(1, sp / MOVE.maxSpeed), onGround: this.motor.onGround, crouched: this.motor.crouching, scoped, reloading: this.weapon?.reloading > 0, bobScale: bobOn, planting: !!this.interacting, strafe: (this.motor.vel.x * Math.cos(this.yaw) - this.motor.vel.z * Math.sin(this.yaw)) / MOVE.maxSpeed, sprinting: sp > MOVE.maxSpeed * 0.85 && this.sinceFire > 0.4 });
    if (this.model) this.model.update(dt, { vel: this.motor.vel, yaw: this.yaw, pitch: this.pitch, crouched: this.motor.crouching, pos: this.pos });
  }
  surfaceBelow() { const h = this.game.world.collision.raycast(this.pos.clone().setY(this.pos.y + 0.3), new THREE.Vector3(0, -1, 0), 1); return h?.surf ?? 'concrete'; }

  handleWeapons(dt, inp) {
    const g = this.game;
    if (inp.hit('slot1') && this.slots.primary) this.switchTo('primary');
    if (inp.hit('slot2') && this.slots.secondary) this.switchTo('secondary');
    if (inp.hit('slot3')) this.switchTo('melee');
    if (inp.hit('slot4') && this.grenades.length) { if (this.current === 'grenade') { this.grenadeIndex = (this.grenadeIndex + 1) % this.grenades.length; this.syncViewmodel(); } else { this.lastSlot = this.current; this.current = 'grenade'; this.grenadeIndex = 0; this.syncViewmodel(); g.refreshHeldModel(this); } }
    if (inp.hit('slot5') && this.hasBomb) this.switchTo('bomb');
    if (inp.hit('lastWeapon')) this.switchTo(this.lastSlot === 'grenade' && !this.grenades.length ? 'melee' : this.lastSlot);
    if (inp.mouse.wheel) { const order = ['primary', 'secondary', 'melee'].filter(s => this.slots[s]); const i = order.indexOf(this.current); this.switchTo(order[(i + (inp.mouse.wheel > 0 ? 1 : order.length - 1)) % order.length] ?? 'melee'); }
    if (inp.hit('drop') && (this.current === 'primary' || this.current === 'secondary')) g.dropWeapon(this, this.current);
    else if (inp.hit('drop') && this.current === 'bomb') g.mode?.dropBomb?.(this);
    if (inp.hit('inspect')) this.viewmodel.onInspect();
    if (this.current === 'grenade') {
      const type = this.grenades[this.grenadeIndex % this.grenades.length];
      if (inp.fire || inp.aim) this.grenadeHold = Math.min(1, this.grenadeHold + dt * 1.5) + 0.0001;
      else if (this.grenadeHold > 0) { const power = inp.mouse.released & 4 ? 0.35 : 0.6 + this.grenadeHold * 0.4; this.viewmodel.onThrow(); g.throwGrenade(this, type, power); this.grenadeHold = 0; this.grenadeIndex = 0; this.syncViewmodel(); g.refreshHeldModel(this); }
      return;
    }
    if (this.current === 'bomb') return;
    const w = this.weapon; if (!w) return;
    this.wantsFire = inp.fire;
    if (inp.hit('reload')) this.reload();
    if (w.def.slot === 'melee') {
      if (inp.firePressed || (inp.fire && w.cooldown <= 0)) { if (this.tryFire(false)) this.viewmodel.onSwing(false); }
      else if (inp.aimPressed) { if (this.tryFire(true)) this.viewmodel.onSwing(true); }
      return;
    }
    if (inp.aimPressed && w.def.scope) this.toggleScope();
    const want = w.def.auto ? inp.fire : inp.firePressed;
    if (want) this.tryFire();
  }
  handleUse(dt, inp) {
    const g = this.game;
    if (inp.down('use')) { g.mode?.use?.(this, dt); this.useHeld = true; }
    else if (this.useHeld) { this.useHeld = false; g.mode?.cancelUse?.(this); }
    if (inp.hit('use')) { if (!g.mode?.interactHit?.(this)) g.tryPickup(this); }
    g.tryPickup(this, true);
  }
}
