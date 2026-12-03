import * as THREE from 'three';
import { CharacterMotor, MOVE } from '../physics/CharacterMotor.js';
import { WEAPONS, EQUIPMENT, DEFAULT_PISTOL, GRENADE_IDS, MAX_GRENADES } from '../data/weapons.js';
import { computeDamage, effectiveSpread } from '../game/rules/Combat.js';
import { addMoney } from '../game/rules/Economy.js';
import { PENETRATION } from '../render/Materials.js';

/** Estado de uma arma no inventário (munição, cadência, recarga, recuo). */
export class WeaponState {
  constructor(id) {
    this.def = WEAPONS[id]; this.id = id;
    this.ammo = this.def.magazine; this.reserve = this.def.reserve;
    this.cooldown = 0; this.reloading = 0; this.shotIndex = 0; this.sinceShot = 9; this.equip = 0; this.scope = 0; this.bolt = 0;
  }
  get canFire() { return this.cooldown <= 0 && this.reloading <= 0 && this.equip <= 0 && this.ammo > 0 && this.bolt <= 0; }
  update(dt, owner) {
    this.cooldown = Math.max(0, this.cooldown - dt); this.equip = Math.max(0, this.equip - dt); this.bolt = Math.max(0, this.bolt - dt);
    this.sinceShot += dt;
    if (this.sinceShot > 60 / this.def.rpm * 1.4) this.shotIndex = Math.max(0, this.shotIndex - this.def.recoil.recovery * dt);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        if (this.def.shellReload) { // escopeta: uma munição por vez
          if (this.reserve > 0 && this.ammo < this.def.magazine) { this.ammo++; this.reserve--; }
          if (this.reserve > 0 && this.ammo < this.def.magazine && !owner?.wantsFire) this.reloading = this.def.reloadTime;
        } else { const take = Math.min(this.def.magazine - this.ammo, this.reserve); this.ammo += take; this.reserve -= take; }
      }
    }
  }
  startReload() {
    if (this.reloading > 0 || this.def.magazine === Infinity || this.ammo >= this.def.magazine || this.reserve <= 0) return false;
    this.reloading = this.def.shellReload ? this.def.reloadTime * 1.2 : this.def.reloadTime; this.reloadTotal = this.reloading; this.scope = 0; return true;
  }
  cancelReload() { if (this.def.shellReload) this.reloading = 0; }
  /** Progresso da recarga (0 a 1), ou 0 quando não está recarregando. Usado pela animação em 3ª pessoa. */
  get reloadProgress() { return this.reloading > 0 ? 1 - this.reloading / (this.reloadTotal || this.def.reloadTime) : 0; }
}

let ACTOR_ID = 1;

/**
 * Combatente (jogador ou bot). Toda a lógica de inventário, tiro, dano e economia vive aqui,
 * garantindo que jogador e bots obedeçam às mesmas regras.
 */
export class Actor {
  constructor(game, { team, name, isBot = false, appearance = null, isPlayer = false }) {
    this.id = ACTOR_ID++; this.game = game; this.team = team; this.name = name; this.isBot = isBot; this.isPlayer = isPlayer; this.appearance = appearance;
    this.motor = new CharacterMotor(game.world.collision);
    this.yaw = 0; this.pitch = 0;
    this.hp = 100; this.armor = 0; this.helmet = false; this.alive = false; this.money = 800;
    this.slots = { primary: null, secondary: null, melee: new WeaponState('knife') };
    this.grenades = []; this.hasBomb = false; this.hasKit = false;
    this.current = 'secondary'; this.lastSlot = 'melee';
    this.stats = { kills: 0, deaths: 0, assists: 0, damage: 0, headshots: 0, shots: 0, hits: 0, roundKills: 0, mvps: 0, score: 0, plants: 0, defuses: 0, aces: 0, weaponKills: {} };
    this.damageBy = new Map();
    this.flash = 0; this.flashMax = 0; this.protect = 0; this.stepDist = 0; this.wantsFire = false; this.interacting = null; this.recoilKick = 0;
    this.model = null; this.noise = 0; this.lastHurt = 0; this.lastAttacker = null; this.spectating = null;
  }
  get weapon() { return this.slots[this.current] ?? null; }
  get pos() { return this.motor.pos; }
  get eye() { return new THREE.Vector3(this.motor.pos.x, this.motor.pos.y + this.motor.eyeHeight, this.motor.pos.z); }
  get forward() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  get moveSpeedMax() { const w = this.weapon?.def; let s = (w ? w.moveSpeed : 250) / 250 * MOVE.maxSpeed; if (w?.scope && this.weapon.scope > 0) s *= 0.45; if (this.interacting) s = 0; return s; }

  resetLoadout(keepWeapons) {
    if (!keepWeapons) { this.slots.primary = null; this.slots.secondary = new WeaponState(DEFAULT_PISTOL[this.team] ?? 'p_guard'); this.grenades = []; this.armor = 0; this.helmet = false; this.hasKit = false; }
    else { for (const s of ['primary', 'secondary']) { const w = this.slots[s]; if (w) { w.ammo = w.def.magazine; w.reserve = w.def.reserve; w.reloading = 0; w.cooldown = 0; } } if (!this.slots.secondary) this.slots.secondary = new WeaponState(DEFAULT_PISTOL[this.team]); }
    this.current = this.slots.primary ? 'primary' : 'secondary';
    this.hasBomb = false;
  }
  spawn(pos, yaw, { keepWeapons = false, protect = 0 } = {}) {
    this.motor.teleport(pos); this.yaw = yaw; this.pitch = 0;
    this.hp = 100; this.alive = true; this.flash = 0; this.protect = protect; this.interacting = null; this.damageBy.clear(); this.stats.roundKills = 0;
    this.resetLoadout(keepWeapons);
    this.weapon.equip = 0.3;
    if (this.model) { this.model.revive(); this.model.root.visible = !this.isPlayer; }
    this.onSpawn?.();
  }
  switchTo(slot) {
    if (slot === this.current || !this.alive) return false;
    if (slot === 'grenade') { if (!this.grenades.length) return false; }
    else if (!this.slots[slot]) return false;
    this.weapon?.cancelReload?.(); if (this.weapon) this.weapon.scope = 0;
    this.lastSlot = this.current; this.current = slot;
    if (this.slots[slot]) { this.slots[slot].equip = this.slots[slot].def.equipTime * 0.6; this.slots[slot].reloading = 0; }
    this.onWeaponChange?.(); return true;
  }
  give(id) {
    const d = WEAPONS[id];
    if (d) { const ws = new WeaponState(id); if (this.slots[d.slot]) this.game.dropWeapon(this, d.slot); this.slots[d.slot] = ws; this.current = d.slot; ws.equip = d.equipTime * 0.6; this.onWeaponChange?.(); return true; }
    const e = EQUIPMENT[id]; if (!e) return false;
    if (id === 'vest') { this.armor = 100; return true; }
    if (id === 'vesthelm') { this.armor = 100; this.helmet = true; return true; }
    if (id === 'kit') { this.hasKit = true; return true; }
    if (GRENADE_IDS.includes(id)) { const count = this.grenades.filter(g => g === id).length; if (count >= (e.max ?? 1) || this.grenades.length >= MAX_GRENADES) return false; this.grenades.push(id); return true; }
    return false;
  }
  canBuy(id) {
    const d = WEAPONS[id] ?? EQUIPMENT[id]; if (!d) return false;
    if (d.team && d.team !== 'ALL' && d.team !== this.team) return false;
    if (id === 'vest' && this.armor >= 100) return false;
    if (id === 'vesthelm' && this.armor >= 100 && this.helmet) return false;
    if (id === 'kit' && this.hasKit) return false;
    if (WEAPONS[id] && this.slots[d.slot]?.id === id) return false;
    if (GRENADE_IDS.includes(id)) { const c = this.grenades.filter(g => g === id).length; if (c >= (d.max ?? 1) || this.grenades.length >= MAX_GRENADES) return false; }
    return this.money >= this.priceOf(id);
  }
  priceOf(id) { if (id === 'vesthelm' && this.armor >= 100) return 350; return (WEAPONS[id] ?? EQUIPMENT[id]).price; }
  buy(id) { if (!this.canBuy(id)) return false; const p = this.priceOf(id); this.money -= p; this.give(id); this.game.events.emit('buy', this, id); return true; }
  addMoney(n) { this.money = addMoney(this.money, n); }

  /** Tenta disparar a arma atual. aimDir opcional (bots). */
  tryFire(heavy = false) {
    const w = this.weapon; if (!w || !this.alive) return false;
    if (this.game.firingBlocked?.(this)) return false;
    if (w.def.slot === 'melee') { if (w.cooldown > 0) return false; w.cooldown = heavy ? 1.0 : 0.45; this.game.melee(this, heavy); return true; }
    if (w.ammo <= 0) { if (w.cooldown <= 0) { this.game.audio.play('dry', this.isPlayer ? null : this.eye, { volume: 0.5 }); w.cooldown = 0.25; if (this.autoReload !== false) w.startReload(); } return false; }
    if (!w.canFire) { if (w.def.shellReload && w.reloading > 0 && w.ammo > 0) { w.reloading = 0; } else return false; }
    w.cooldown = 60 / w.def.rpm; w.ammo--; w.sinceShot = 0;
    const idx = Math.min(Math.floor(w.shotIndex), w.def.recoil.pattern.length - 1); const [rx, ry] = w.def.recoil.pattern[idx];
    w.shotIndex++;
    if (w.def.bolt) { w.bolt = 60 / w.def.rpm * 0.9; }
    const speed01 = Math.min(1, this.motor.speed2D / MOVE.maxSpeed);
    const spread = effectiveSpread(w.def, { speed01, airborne: !this.motor.onGround, crouched: this.motor.crouching, scoped: w.scope > 0, shotIndex: idx });
    const origin = this.eye; const dir = this.forward;
    // metade do recuo desvia a bala; a outra metade empurra a câmera (view punch)
    const recYaw = THREE.MathUtils.degToRad(rx * 0.5), recPitch = THREE.MathUtils.degToRad(ry * 0.5);
    this.stats.shots++;
    this.game.fireBullets(this, origin, dir, w.def, { spread, recYaw, recPitch });
    this.onFired?.(rx, ry, w.def);
    this.noise = Math.max(this.noise, w.def.slot === 'melee' ? 0 : 1);
    if (w.def.scope && w.def.bolt) w.scope = 0; // ferrolho tira da luneta
    if (w.ammo === 0 && w.reserve > 0 && this.autoReload !== false) setTimeout(() => this.alive && this.weapon === w && w.startReload(), 250);
    return true;
  }
  reload() { const w = this.weapon; if (w && w.startReload()) { const s = w.def.slot === 'secondary' ? 'reload_pistol' : w.def.scope ? 'reload_sniper' : 'reload_rifle'; this.game.audio.play(s, this.isPlayer ? null : this.eye, { volume: 0.6, rate: (w.def.reloadTime > 3 ? 0.85 : 1) }); this.onReload?.(); return true; } return false; }
  toggleScope() { const w = this.weapon; if (!w?.def.scope || w.reloading > 0) return; w.scope = (w.scope + 1) % (w.def.scope.length + 1); this.game.audio.play('pin', null, { volume: 0.2, rate: 0.6 }); }

  /** Dano recebido. info: { attacker, weapon, zone, armorPen, penetration, dir, kind } */
  takeDamage(info) {
    if (!this.alive || this.protect > 0) return 0;
    if (this.game.friendlyFire === false && info.attacker && info.attacker !== this && info.attacker.team === this.team && this.team !== 'FFA') return 0;
    let dmg;
    if (info.raw) dmg = { health: info.raw.health, armor: info.raw.armor ?? 0 };
    else dmg = computeDamage(info.def, info.zone, info.dist, { armor: this.armor, helmet: this.helmet }, info.penetration ?? 1, info.base);
    this.armor = Math.max(0, this.armor - dmg.armor);
    const real = Math.min(this.hp, dmg.health);
    this.hp -= dmg.health; this.lastHurt = 0; this.lastAttacker = info.attacker ?? null;
    if (info.attacker && info.attacker !== this) { this.damageBy.set(info.attacker, (this.damageBy.get(info.attacker) ?? 0) + real); info.attacker.stats.damage += real; }
    this.game.onDamage(this, info, real);
    if (this.hp <= 0) this.die(info);
    else this.model?.oneShotPlay(Math.random() < 0.5 ? 'hit' : 'hit2', 0.5);
    this.weapon?.cancelReload?.();
    return real;
  }
  die(info) {
    if (!this.alive) return;
    this.alive = false; this.hp = 0; this.interacting = null; this.stats.deaths++;
    const yaw = info.dir ? Math.atan2(-info.dir.x, -info.dir.z) : this.yaw;
    this.model?.die(yaw);
    this.game.onKill(this, info);
  }
  update(dt) {
    for (const s of ['primary', 'secondary', 'melee']) this.slots[s]?.update(dt, this);
    this.flash = Math.max(0, this.flash - dt); this.protect = Math.max(0, this.protect - dt); this.lastHurt += dt; this.noise = Math.max(0, this.noise - dt * 2);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 8);
  }
  /** Penetração: fração do poder restante após atravessar 'thick' metros de 'surf'. */
  static penetrationLoss(surf, thick, armorPen) {
    const per10cm = PENETRATION[surf] ?? 0.2;
    return Math.pow(per10cm, thick / 0.1) * (0.4 + armorPen * 0.6);
  }
}
