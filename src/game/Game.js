import * as THREE from 'three';
import { Emitter, rand } from '../core/util.js';
import { Effects } from '../render/Effects.js';
import { Actor, WeaponState } from '../entities/Actor.js';
import { CharacterModel } from '../entities/CharacterModel.js';
import { weaponInstance, grenadeModel, bombModel } from '../weapons/WeaponModels.js';
import { WEAPONS } from '../data/weapons.js';
import { computeDamage, explosionDamage, flashDuration } from './rules/Combat.js';
import { MOVE } from '../physics/CharacterMotor.js';

const _dir = new THREE.Vector3(), _tmp = new THREE.Vector3(), _ray = new THREE.Ray();

/**
 * Sessão de jogo: mundo carregado + combatentes + projéteis + efeitos. Os modos (Bomba, TDM, Campanha...)
 * controlam regras e fluxo através dos ganchos onDamage/onKill/update.
 */
export class Game {
  constructor({ world, gr, audio, settings }) {
    this.world = world; this.gr = gr; this.scene = gr.scene; this.audio = audio; this.settings = settings;
    this.events = new Emitter();
    this.effects = new Effects(this.scene, gr.q);
    this.actors = []; this.projectiles = []; this.pickups = []; this.noises = []; this.timers = [];
    this.mode = null; this.player = null; this.time = 0; this.paused = false; this.friendlyFire = false;
    this.bomb = null;
    audio.world = world.collision;
  }
  // ---------- combatentes ----------
  async addActor(opts, ActorClass = Actor) {
    const a = new ActorClass(this, opts);
    if (opts.appearance) {
      a.model = await CharacterModel.create(opts.appearance);
      this.scene.add(a.model.root);
      if (opts.isPlayer) a.model.root.visible = false;
    }
    this.actors.push(a);
    const prev = a.onWeaponChange; a.onWeaponChange = prev ? () => prev() : () => this.refreshHeldModel(a);
    return a;
  }
  removeActor(a) { const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); a.model?.dispose(); }
  async refreshHeldModel(a) {
    if (!a.model) return;
    const id = a.current === 'grenade' ? null : a.weapon?.id;
    const key = id ?? (a.grenades[0] ? 'g:' + a.grenades[0] : null);
    if (a.model._held === key) return; a.model._held = key;
    if (!key) return a.model.attachWeapon(null);
    if (id) { const m = await weaponInstance(id); if (a.model._held === key) a.model.attachWeapon(m); }
    else { const g = grenadeModel(a.grenades[0]); g.userData = { fore: null, muzzle: new THREE.Vector3() }; a.model.attachWeapon(g); }
  }
  alive(team) { return this.actors.filter(a => a.alive && (!team || a.team === team)); }
  enemiesOf(a) { return this.actors.filter(o => o !== a && o.alive && (a.team === 'FFA' || o.team !== a.team)); }

  // ---------- tiro ----------
  /** Dispara 1..N projéteis hitscan com dispersão, penetração em paredes e corpos. */
  fireBullets(shooter, origin, aimDir, def, { spread, recYaw = 0, recPitch = 0 }) {
    const pellets = def.pellets ?? 1;
    const muzzle = shooter.isPlayer && this.viewmodelMuzzle ? this.viewmodelMuzzle() : (shooter.model?.weapon ? shooter.model.weapon.localToWorld(shooter.model.weapon.userData.muzzle?.clone() ?? new THREE.Vector3()) : origin);
    this.effects.muzzle(muzzle, aimDir, def.heavy || def.sound === 'shotgun');
    const silent = shooter.suppressed && def.slot === 'secondary';
    if (silent) this.audio.play('pin', shooter.isPlayer ? null : shooter.eye, { volume: 0.5, rate: 0.35 }); else this.audio.shot(def, shooter.eye, shooter.isPlayer);
    this.noise(shooter.eye, silent ? 6 : def.scope ? 70 : 55, shooter, 'shot');
    let anyHit = false;
    for (let p = 0; p < pellets; p++) {
      const s = THREE.MathUtils.degToRad(spread) * (pellets > 1 ? 1 : 1);
      const r = Math.sqrt(Math.random()) * s, th = Math.random() * Math.PI * 2;
      const d = aimDir.clone();
      const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(); if (right.lengthSq() < 0.5) right.set(1, 0, 0);
      const up = new THREE.Vector3().crossVectors(right, d).normalize();
      d.addScaledVector(right, Math.cos(th) * Math.tan(r) + Math.tan(recYaw)).addScaledVector(up, Math.sin(th) * Math.tan(r) + Math.tan(recPitch)).normalize();
      const res = this.traceBullet(shooter, origin, d, def, pellets > 1 ? 1 : 3);
      if (res.end && (p === 0) && (shooter.stats.shots % 3 === 0 || shooter.isBot)) this.effects.tracer(muzzle, res.end);
      if (res.hitActor) anyHit = true;
    }
    if (anyHit) shooter.stats.hits++;
  }
  /** Traça um projétil: atinge corpos e atravessa até `maxPen` paredes finas. */
  traceBullet(shooter, origin, dir, def, maxPen = 3) {
    const far = def.range ?? 300; let power = 1; let pens = 0; let start = origin.clone(); let travelled = 0; let hitActor = false; let end = null;
    const hitSet = new Set();
    while (travelled < far && power > 0.05) {
      const wall = this.world.collision.raycast(start, dir, far - travelled);
      const wallDist = wall ? wall.distance : far - travelled;
      // corpos antes da parede
      const bodies = [];
      for (const a of this.actors) {
        if (a === shooter || !a.alive || !a.model || hitSet.has(a)) continue;
        _tmp.copy(a.pos).setY(a.pos.y + 1); const toC = _tmp.clone().sub(start); const t = toC.dot(dir);
        if (t < 0 || t > wallDist + 0.5) continue;
        if (toC.addScaledVector(dir, -t).length() > 1.4) continue;
        const h = a.model.raycast(start, dir, wallDist); if (h) bodies.push({ a, ...h });
      }
      bodies.sort((x, y) => x.distance - y.distance);
      for (const b of bodies) {
        hitSet.add(b.a); hitActor = true;
        const point = start.clone().addScaledVector(dir, b.distance);
        const real = b.a.takeDamage({ attacker: shooter, def, weapon: def.id, zone: b.zone, dist: travelled + b.distance, penetration: power, dir: dir.clone(), point });
        if (real > 0 || b.a.alive === false) this.effects.impact({ point, normal: dir.clone().negate() }, { blood: true });
        this.audio.play(b.zone === 'head' ? 'headshot' : 'flesh', point, { volume: 0.7 });
        if (shooter.isPlayer) this.events.emit('hitmarker', { zone: b.zone, kill: !b.a.alive });
        power *= 0.55;
        if (power < 0.1) return { end: point, hitActor };
      }
      if (!wall) { end = start.clone().addScaledVector(dir, far - travelled); break; }
      end = wall.point.clone();
      if (wall.dynamic?.breakable) { this.breakGlass(wall.dynamic); start = wall.point.clone().addScaledVector(dir, 0.05); travelled += wall.distance + 0.05; continue; }
      this.effects.impact(wall);
      if (Math.random() < 0.15 && wall.surf === 'metal') this.audio.play('ricochet', wall.point, { volume: 0.4 });
      this.noise(wall.point, 6, shooter, 'impact');
      if (pens >= maxPen || def.slot === 'melee') break;
      // espessura: procura a face de saída
      const inside = wall.point.clone().addScaledVector(dir, 0.01);
      const back = this.world.collision.raycast(inside, dir, 1.2);
      const thick = back ? back.distance + 0.01 : 1.2;
      const loss = Actor.penetrationLoss(wall.surf, thick, def.armorPen ?? 0.5);
      if (loss < 0.12 || !back) break;
      power *= loss; pens++;
      const exitP = back.point.clone();
      this.effects.decal(exitP, dir.clone(), wall.surf === 'metal' ? 'metal' : wall.surf === 'wood' ? 'wood' : 'concrete', 0.08);
      start = exitP.addScaledVector(dir, 0.02); travelled += wall.distance + thick + 0.02;
    }
    return { end, hitActor };
  }
  melee(attacker, heavy) {
    const eye = attacker.eye, dir = attacker.forward; const range = WEAPONS.knife.range;
    this.audio.play(heavy ? 'swing1' : 'swing0', attacker.isPlayer ? null : eye, { volume: 0.6 });
    let best = null;
    for (const a of this.enemiesOf(attacker)) { if (!a.model) continue; const h = a.model.raycast(eye, dir, range); if (h && (!best || h.distance < best.distance)) best = { a, ...h }; }
    if (best) {
      // facada pelas costas: golpe forte mata
      const behind = new THREE.Vector3(-Math.sin(best.a.yaw), 0, -Math.cos(best.a.yaw)).dot(new THREE.Vector3(dir.x, 0, dir.z).normalize()) > 0.5;
      const base = heavy ? (behind ? 180 : WEAPONS.knife.heavyDamage) : (behind ? 90 : WEAPONS.knife.damage);
      best.a.takeDamage({ attacker, def: WEAPONS.knife, weapon: 'knife', zone: best.zone === 'head' ? 'chest' : best.zone, dist: 0, base, dir });
      this.audio.play('knife_hit', best.a.eye, { volume: 0.8 });
      if (attacker.isPlayer) this.events.emit('hitmarker', { zone: best.zone, kill: !best.a.alive });
      return;
    }
    const w = this.world.collision.raycast(eye, dir, range);
    if (w) { this.effects.impact(w); this.audio.play('ks_impact', w.point, { volume: 0.5 }); }
  }
  breakGlass(d) {
    if (!d.enabled) return; d.enabled = false; d.mesh.visible = false;
    const c = d.box.getCenter(new THREE.Vector3()); this.audio.play('glass', c, { volume: 0.9 });
    for (let i = 0; i < 24; i++) this.effects.emit(this.effects.tex.dust, c.clone().add(new THREE.Vector3(rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.6, 0.6))), { vel: new THREE.Vector3(rand(-2, 2), rand(-1, 2), rand(-2, 2)), size: rand(0.03, 0.07), life: 0.9, grav: 12, color: '#dff3fa', additive: false, opacity: 0.9 });
    this.noise(c, 25, null, 'glass');
  }

  // ---------- granadas ----------
  throwGrenade(thrower, type, power = 1) {
    const i = thrower.grenades.indexOf(type); if (i < 0) return false; thrower.grenades.splice(i, 1);
    const mesh = grenadeModel(type); this.scene.add(mesh);
    const dir = thrower.forward; const pos = thrower.eye.add(dir.clone().multiplyScalar(0.4));
    const speed = 7 + 11 * power;
    const vel = dir.multiplyScalar(speed).add(new THREE.Vector3(0, 2.2 * power, 0)).add(thrower.motor.vel.clone().multiplyScalar(0.6));
    const fuse = { he: 1.6, flash: 1.5, smoke: 1.8, decoy: 2.0, molotov: 3.0, incend: 3.0 }[type];
    this.projectiles.push({ type, mesh, pos, vel, t: 0, fuse, owner: thrower, rest: 0, bounces: 0 });
    this.audio.play('pin', thrower.isPlayer ? null : pos, { volume: 0.4 });
    thrower.model?.playThrow?.(); // animação de arremesso em 3ª pessoa
    this.noise(pos, 10, thrower, 'throw');
    thrower.stats.grenades = (thrower.stats.grenades ?? 0) + 1;
    if (!thrower.grenades.length && thrower.current === 'grenade') thrower.switchTo(thrower.slots.primary ? 'primary' : 'secondary');
    this.events.emit('grenade', thrower, type);
    return true;
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += dt;
      if (p.rest < 1) {
        p.vel.y -= 18 * dt; const step = p.vel.clone().multiplyScalar(dt); const len = step.length();
        if (len > 0) {
          const hit = this.world.collision.raycast(p.pos, step.clone().normalize(), len + 0.05);
          if (hit) {
            if ((p.type === 'molotov' || p.type === 'incend') && hit.normal.y > 0.6) { p.pos.copy(hit.point); this.detonate(p); this.projectiles.splice(i, 1); continue; }
            p.pos.copy(hit.point).addScaledVector(hit.normal, 0.04);
            const vn = p.vel.dot(hit.normal); p.vel.addScaledVector(hit.normal, -1.6 * vn).multiplyScalar(0.45);
            if (p.bounces++ < 6 && Math.abs(vn) > 1.5) this.audio.play('bounce', p.pos, { volume: 0.5 });
            if (hit.normal.y > 0.6 && p.vel.length() < 0.8) { p.rest = 1; p.vel.set(0, 0, 0); }
            if (hit.dynamic?.breakable) this.breakGlass(hit.dynamic);
          } else p.pos.add(step);
        }
        p.mesh.rotation.x += dt * 8; p.mesh.rotation.z += dt * 5;
      }
      p.mesh.position.copy(p.pos);
      if (p.t >= p.fuse && !(p.type === 'smoke' && p.rest < 1 && p.t < p.fuse + 2)) { this.detonate(p); this.projectiles.splice(i, 1); }
    }
  }
  detonate(p) {
    const pos = p.pos.clone();
    this.scene.remove(p.mesh);
    if (p.type === 'he') {
      this.effects.explosion(pos); this.audio.play('explosion', pos, { volume: 1, ref: 10, max: 200 });
      this.noise(pos, 70, p.owner, 'explosion');
      for (const a of this.actors) {
        if (!a.alive) continue; const c = a.pos.clone().setY(a.pos.y + 1); const d = c.distanceTo(pos);
        if (d > 3.5 * 1.6) continue; if (!this.world.collision.visible(pos.clone().setY(pos.y + 0.3), c)) continue;
        const dmg = explosionDamage(98, 3.5 * 1.6, d, a.armor); if (dmg.health > 0) a.takeDamage({ attacker: p.owner, weapon: 'he', raw: dmg, dir: c.clone().sub(pos).normalize() });
      }
      this.shake(pos, 1);
    } else if (p.type === 'flash') {
      this.audio.play('flashbang', pos, { volume: 1, ref: 8 });
      this.effects.flashLight(pos, 80, '#ffffff', 0.25);
      for (const a of this.actors) {
        if (!a.alive) continue; const eye = a.eye; const d = eye.distanceTo(pos);
        const dot = a.forward.dot(pos.clone().sub(eye).normalize());
        const dur = flashDuration(dot, d, this.world.collision.visible(pos.clone().setY(pos.y + 0.2), eye) && !this.effects.smokeBlocks(pos, eye));
        if (dur > 0) { a.flash = Math.max(a.flash, dur); a.flashMax = a.flash; if (a.isPlayer) this.events.emit('flashed', dur); if (p.owner && p.owner.team !== a.team && a !== p.owner) p.owner.stats.flashAssists = (p.owner.stats.flashAssists ?? 0) + 1; }
      }
    } else if (p.type === 'smoke') {
      this.effects.smokeCloud(pos, 18); this.audio.play('smoke_hiss', pos, { volume: 0.7 });
    } else if (p.type === 'molotov' || p.type === 'incend') {
      // extingue em fumaça
      if (this.effects.smokes.some(s => s.pos.distanceTo(pos) < s.radius)) return;
      const g = this.world.collision.raycast(pos.clone().setY(pos.y + 0.5), new THREE.Vector3(0, -1, 0), 4);
      const fpos = g ? g.point : pos;
      const f = this.effects.fireArea(fpos, 2.6, 7); f.owner = p.owner; this.audio.play('glass', fpos, { volume: 0.6, rate: 1.3 });
      const loop = this.audio.play('fire_loop', fpos, { volume: 0.6, loop: true }); setTimeout(() => { try { loop?.src.stop(); } catch { /* */ } }, 7000);
      this.noise(fpos, 25, p.owner, 'fire');
    } else if (p.type === 'decoy') {
      const def = WEAPONS[p.owner?.slots.primary?.id ?? 'r_eagle'];
      let n = 0; const iv = setInterval(() => { if (n++ > 12 || this.disposed) return clearInterval(iv); this.audio.shot(def, pos, false); this.noise(pos, 55, p.owner, 'decoy'); }, 700 + Math.random() * 400);
    }
  }
  updateFires(dt) {
    for (const f of this.effects.fires) {
      f.tick = (f.tick ?? 0) + dt; if (f.tick < 0.25) continue; f.tick = 0;
      for (const a of this.actors) if (a.alive && a.pos.distanceTo(f.pos) < f.radius && Math.abs(a.pos.y - f.pos.y) < 1.5) a.takeDamage({ attacker: f.owner, weapon: 'molotov', raw: { health: 8, armor: 0 } });
    }
  }
  shake(pos, k) { if (this.player) { const d = this.player.eye.distanceTo(pos); if (d < 25) this.events.emit('shake', k * (1 - d / 25)); } }

  // ---------- itens no chão ----------
  async dropWeapon(a, slot, { toss = true } = {}) {
    const w = a.slots[slot]; if (!w || slot === 'melee') return null;
    a.slots[slot] = null; if (a.current === slot) a.current = a.slots.primary ? 'primary' : a.slots.secondary ? 'secondary' : 'melee';
    a.onWeaponChange?.();
    const pos = a.eye.addScaledVector(a.forward, 0.6); const vel = toss ? a.forward.multiplyScalar(4).add(new THREE.Vector3(0, 1.5, 0)) : new THREE.Vector3();
    const p = { kind: 'weapon', state: w, pos, vel, mesh: null, t: 0, rest: false };
    this.pickups.push(p);
    weaponInstance(w.id).then(m => { if (!this.pickups.includes(p)) return; p.mesh = m; m.rotation.set(0, Math.random() * 6, Math.PI / 2); this.scene.add(m); m.position.copy(p.pos); });
    return p;
  }
  updatePickups(dt) {
    for (const p of this.pickups) {
      p.t += dt;
      if (!p.rest) {
        p.vel.y -= 18 * dt; const step = p.vel.clone().multiplyScalar(dt); const len = step.length();
        const hit = len > 0 ? this.world.collision.raycast(p.pos, step.clone().normalize(), len + 0.08) : null;
        if (hit) { p.pos.copy(hit.point).addScaledVector(hit.normal, 0.06); if (hit.normal.y > 0.6) { p.rest = true; p.vel.set(0, 0, 0); } else p.vel.reflect(hit.normal).multiplyScalar(0.3); } else p.pos.add(step);
        if (p.mesh) { p.mesh.position.copy(p.pos); p.mesh.rotation.x += dt * 3; }
        if (p.rest && p.mesh) p.mesh.rotation.set(Math.PI / 2, p.mesh.rotation.y, 0);
      }
    }
  }
  /** Pega arma do chão (troca pela atual do mesmo slot). */
  tryPickup(a, auto = false) {
    let best = null, bd = auto ? 1.0 : 2.2;
    for (const p of this.pickups) { if (p.kind !== 'weapon' || p.t < 0.6) continue; const d = p.pos.distanceTo(a.pos.clone().setY(a.pos.y + (auto ? 0.2 : 0.6))); if (d < bd) { bd = d; best = p; } }
    if (!best) return false;
    const slot = best.state.def.slot;
    if (auto && a.slots[slot]) return false;
    if (a.slots[slot]) this.dropWeapon(a, slot, { toss: true });
    a.slots[slot] = best.state; a.current = slot; best.state.equip = 0.4; a.onWeaponChange?.();
    this.removePickup(best); this.audio.play('equip', a.isPlayer ? null : a.eye, { volume: 0.5 });
    return true;
  }
  removePickup(p) { const i = this.pickups.indexOf(p); if (i >= 0) this.pickups.splice(i, 1); if (p.mesh) this.scene.remove(p.mesh); }
  clearPickups() { for (const p of [...this.pickups]) this.removePickup(p); for (const p of this.projectiles) this.scene.remove(p.mesh); this.projectiles = []; }

  // ---------- bomba ----------
  createBombModel() { if (!this.bombMesh) { this.bombMesh = bombModel(); this.bombMesh.scale.setScalar(1.6); this.scene.add(this.bombMesh); } return this.bombMesh; }

  // ---------- percepção auditiva para a IA ----------
  noise(pos, radius, source, kind) { this.noises.push({ pos: pos.clone(), radius, source, kind, t: this.time }); }

  // ---------- ganchos ----------
  onDamage(victim, info, real) { this.mode?.onDamage?.(victim, info, real); if (victim.isPlayer) this.events.emit('playerHurt', info, real); this.events.emit('damage', victim, info, real); }
  onKill(victim, info) {
    const k = info.attacker;
    if (k && k !== victim) {
      if (k.team !== victim.team || victim.team === 'FFA') { k.stats.kills++; k.stats.roundKills++; if (info.zone === 'head') k.stats.headshots++; k.stats.weaponKills[info.weapon] = (k.stats.weaponKills[info.weapon] ?? 0) + 1; }
      else k.stats.kills--; // abate em aliado
      for (const [att, dmg] of victim.damageBy) if (att !== k && dmg >= 40 && att.team !== victim.team) att.stats.assists++;
    }
    if (victim.slots.primary) this.dropWeapon(victim, 'primary', { toss: false });
    else if (victim.slots.secondary && victim.slots.secondary.id !== 'p_guard' && victim.slots.secondary.id !== 'p_viper') this.dropWeapon(victim, 'secondary', { toss: false });
    this.events.emit('kill', { victim, killer: k, weapon: info.weapon, headshot: info.zone === 'head', penetrated: (info.penetration ?? 1) < 1 });
    this.mode?.onKill?.(victim, info);
    this.audio.play('ks_death', victim.eye, { volume: 0.35, rate: 0.8 });
  }

  // ---------- loop ----------
  update(dt) {
    if (this.paused) return;
    this.time += dt;
    for (const a of this.actors) {
      a.update(dt);
      if (!a.alive) { a.model && a.model.update(dt, { vel: new THREE.Vector3(), yaw: a.model.root.rotation.y, aiming: false, pos: a.pos }); continue; }
      if (this.world.inKillVolume(a.pos) || a.motor.fellOut) a.takeDamage({ raw: { health: 999, armor: 0 }, weapon: 'world' });
    }
    // separação entre personagens (sem atravessar uns aos outros)
    const al = this.actors.filter(a => a.alive);
    for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
      const A = al[i].pos, B = al[j].pos; if (Math.abs(A.y - B.y) > 1.6) continue;
      const dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz, min = MOVE.radius * 2;
      if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), push = (min - d) / 2; const nx = dx / d, nz = dz / d; A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push; }
    }
    this.updateProjectiles(dt); this.updatePickups(dt); this.updateFires(dt);
    this.effects.update(dt, this.gr.camera);
    this.noises = this.noises.filter(n => this.time - n.t < 1.5);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }
    this.mode?.update?.(dt);
  }
  after(sec, fn) { this.timers.push({ t: sec, fn }); }
  dispose() {
    this.disposed = true;
    this.clearPickups(); this.effects.dispose();
    for (const a of this.actors) a.model?.dispose(); this.actors = [];
    if (this.bombMesh) this.scene.remove(this.bombMesh);
    this.events.clear(); this.audio.stopAllLoops();
  }
}
export { WeaponState, computeDamage };
