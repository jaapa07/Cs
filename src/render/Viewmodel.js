import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { weaponInstance, grenadeModel, bombModel } from '../weapons/WeaponModels.js';
import { solveTwoBone } from '../entities/IK.js';
import { damp, Noise1D } from '../core/util.js';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

/**
 * Primeira pessoa: braços reais do modelo do personagem (malha com rig, cabeça e pernas ocultas)
 * posicionados atrás da câmera, mãos guiadas por IK até a empunhadura da arma. Animações procedurais:
 * equipar, recuo, recarga, inspeção, balanço (sway), passo (bob), arremesso e facada.
 */
export class Viewmodel {
  constructor(gr) {
    this.gr = gr; this.root = new THREE.Group(); gr.vmCamera.add(this.root);
    this.anchor = new THREE.Group(); this.root.add(this.anchor);
    this.item = null; this.itemKey = null; this.arms = null; this.bones = null;
    this.sway = new THREE.Vector2(); this.bob = 0; this.kick = 0; this.kickRot = 0; this.equipT = 1; this.reloadT = 0; this.reloadDur = 1; this.inspectT = 0; this.throwT = 0; this.swingT = 0; this.swingHeavy = false; this.plantT = 0;
    this.noise = new Noise1D(3); this.time = 0; this.visible = true; this.landDip = 0;
  }
  async setArms(appearance) {
    if (this.armsKey === appearance.model) return; this.armsKey = appearance.model;
    if (this.arms) this.root.remove(this.arms);
    // recorta tudo que estiver a menos de 6 cm da câmera (tronco/pescoço do próprio corpo)
    this.clip ??= new THREE.Plane(new THREE.Vector3(0, 0, -1), -0.06);
    this.gr.renderer.localClippingEnabled = true;
    const obj = await Assets.instance(appearance.model);
    obj.rotation.y = Math.PI;
    obj.traverse(o => {
      if (o.isMesh) {
        if (/Head|Legs|Feet|Pistol|Backpack/i.test(o.name + ' ' + (o.parent?.name ?? ''))) o.visible = false;
        o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
        o.material = [o.material].flat().map(m => { const c = appearance.tint?.[m.name]; const n = m.clone(); if (c) n.color.set(c); n.depthWrite = true; n.clippingPlanes = [this.clip]; return n; });
        if (o.material.length === 1) o.material = o.material[0];
      }
    });
    const g = n => obj.getObjectByName(n) || obj.getObjectByName(n.replace('.', '')) || obj.getObjectByName({ 'Hand.L': 'WristL', 'Hand.R': 'WristR' }[n]);
    this.bones = { ua: [g('UpperArm.L'), g('UpperArm.R')], la: [g('LowerArm.L'), g('LowerArm.R')], h: [g('Hand.L'), g('Hand.R')], neck: g('Neck'), chest: g('Chest') };
    obj.updateMatrixWorld(true);
    // alinha os ombros logo abaixo/atrás da câmera
    const sl = this.bones.ua[0].getWorldPosition(new THREE.Vector3()), sr = this.bones.ua[1].getWorldPosition(new THREE.Vector3());
    const mid = sl.add(sr).multiplyScalar(0.5);
    obj.position.set(-mid.x, -mid.y - 0.2, -mid.z + 0.14);
    this.rest = []; obj.traverse(o => { if (o.isBone) this.rest.push([o, o.quaternion.clone()]); });
    this.arms = obj; this.root.add(obj);
  }
  async setItem(kind, id) {
    const key = kind + ':' + id; if (this.itemKey === key) return; this.itemKey = key;
    let obj;
    if (kind === 'weapon') obj = await weaponInstance(id);
    else if (kind === 'grenade') { obj = grenadeModel(id); obj.userData = { fore: null, muzzle: new THREE.Vector3(), grenade: true }; }
    else if (kind === 'bomb') { obj = bombModel(); obj.rotation.x = -0.6; obj.userData = { fore: null, muzzle: new THREE.Vector3(), bomb: true }; }
    if (this.itemKey !== key) return;
    if (this.item) this.anchor.remove(this.item);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    this.item = obj; this.anchor.add(obj); this.equipT = 0;
    const def = obj.userData.def;
    // armas longas: escala de viewmodel (como em FPS comerciais) e empunhadura mais à frente
    const vmScale = def?.slot === 'primary' ? 0.55 : def?.slot === 'secondary' ? 0.85 : 1;
    obj.scale.setScalar(vmScale);
    this.base = def?.slot === 'melee' ? new THREE.Vector3(0.17, -0.2, -0.32) : def?.slot === 'secondary' ? new THREE.Vector3(0.11, -0.14, -0.36) : def ? new THREE.Vector3(0.13, -0.165, -0.44 - Math.max(0, (def.len - 0.9) * 0.15)) : new THREE.Vector3(0.16, -0.18, -0.32);
    if (def?.slot === 'melee') { obj.rotation.set(-1.2, 0.3, 0.2); }
  }
  muzzleWorld() {
    if (!this.item?.userData.muzzle) return null;
    // converte do espaço do viewmodel para o mundo (aproximação: mesma orientação da câmera)
    const p = this.item.localToWorld(this.item.userData.muzzle.clone()); // espaço da vmCamera
    const cam = this.gr.camera; const local = p; // vmCamera fica na origem
    const scale = 1; const world = local.multiplyScalar(scale).applyQuaternion(cam.quaternion).add(cam.getWorldPosition(new THREE.Vector3()));
    return world;
  }
  onFire(kick = 1) { this.kick = Math.min(1.5, this.kick + 0.6 * kick); this.kickRot = Math.min(1.5, this.kickRot + 0.5 * kick); }
  onReload(dur) { this.reloadT = 0.0001; this.reloadDur = dur; }
  onInspect() { if (this.inspectT <= 0) this.inspectT = 0.0001; }
  onThrow() { this.throwT = 0.0001; }
  onSwing(heavy) { this.swingT = 0.0001; this.swingHeavy = heavy; }
  onLand(k) { this.landDip = Math.max(this.landDip, k); }

  update(dt, { lookDX = 0, lookDY = 0, speed01 = 0, onGround = true, crouched = false, scoped = false, reloading = false, bobScale = 1, planting = false }) {
    this.time += dt;
    this.root.visible = this.visible && !scoped;
    if (!this.item || !this.base) return;
    // sway (atraso de rotação) e bob (passo)
    this.sway.x = damp(this.sway.x, THREE.MathUtils.clamp(-lookDX * 0.0025, -0.06, 0.06), 10, dt);
    this.sway.y = damp(this.sway.y, THREE.MathUtils.clamp(lookDY * 0.0025, -0.06, 0.06), 10, dt);
    if (onGround) this.bob += dt * (4 + speed01 * 7) * (speed01 > 0.05 ? 1 : 0.25);
    const bobAmp = (0.004 + speed01 * 0.018) * bobScale;
    const bx = Math.sin(this.bob) * bobAmp, by = -Math.abs(Math.cos(this.bob)) * bobAmp * 0.8;
    const idleX = this.noise.at(this.time * 0.4) * 0.002, idleY = this.noise.at(this.time * 0.5 + 50) * 0.002;
    this.kick = damp(this.kick, 0, 14, dt); this.kickRot = damp(this.kickRot, 0, 10, dt); this.landDip = damp(this.landDip, 0, 6, dt);
    this.equipT = Math.min(1, this.equipT + dt / 0.35);
    const eq = 1 - this.equipT;
    const pos = this.base.clone();
    pos.x += bx + idleX + this.sway.x * 0.6; pos.y += by + idleY - this.sway.y * 0.6 - eq * 0.25 - this.landDip * 0.05 + (crouched ? 0.01 : 0); pos.z += this.kick * 0.045;
    const rot = new THREE.Euler(this.kickRot * 0.06 - eq * 0.6 + this.sway.y * 1.5, this.sway.x * 1.5, this.sway.x * 1.2 + bx * 2, 'XYZ');
    // recarga: abaixa e gira
    if (this.reloadT > 0) {
      this.reloadT += dt; const k = this.reloadT / this.reloadDur;
      if (k >= 1 || !reloading) this.reloadT = 0;
      else { const s = Math.sin(Math.min(1, k) * Math.PI); pos.y -= 0.07 * s; pos.x -= 0.03 * s; rot.x -= 0.3 * s; rot.z += 0.55 * s; }
    }
    if (this.inspectT > 0) {
      this.inspectT += dt; const k = this.inspectT / 2.4; if (k >= 1) this.inspectT = 0;
      else { const s = Math.sin(k * Math.PI); rot.y += 1.0 * s; rot.z += 0.5 * Math.sin(k * Math.PI * 2); pos.x -= 0.06 * s; pos.z += 0.04 * s; }
    }
    if (this.throwT > 0) { this.throwT += dt; const k = this.throwT / 0.45; if (k >= 1) this.throwT = 0; else { pos.z -= 0.25 * Math.sin(k * Math.PI); pos.y += 0.12 * Math.sin(k * Math.PI); rot.x -= 1.2 * Math.sin(k * Math.PI); } }
    if (this.swingT > 0) { this.swingT += dt; const dur = this.swingHeavy ? 0.6 : 0.35; const k = this.swingT / dur; if (k >= 1) this.swingT = 0; else { const s = Math.sin(k * Math.PI); pos.x -= 0.18 * s; pos.z -= 0.15 * s; rot.y += (this.swingHeavy ? 1.4 : 1.0) * s; rot.z -= 0.6 * s; } }
    if (planting) { this.plantT += dt; pos.y -= 0.12; pos.z -= 0.05; rot.x -= 0.5; pos.y += Math.sin(this.plantT * 18) * 0.004; } else this.plantT = 0;
    this.anchor.position.copy(pos); this.anchor.rotation.copy(rot);
    this.anchor.updateMatrixWorld(true);
    // IK dos braços até a empunhadura
    if (this.arms && this.bones?.ua[0]) {
      for (const [b, q] of this.rest) b.quaternion.copy(q);
      this.arms.updateMatrixWorld(true);
      const it = this.item;
      const grip = it.localToWorld(new THREE.Vector3(0, -0.015, 0.025));
      const foreL = it.userData.fore ? it.localToWorld(it.userData.fore.clone().add(new THREE.Vector3(0, -0.02, 0))) : it.userData.def?.slot === 'secondary' ? it.localToWorld(new THREE.Vector3(-0.03, -0.035, 0.03)) : null;
      solveTwoBone(this.bones.ua[1], this.bones.la[1], this.bones.h[1], grip, new THREE.Vector3(0.6, -0.6, 0.2));
      if (foreL && !this.reloadT) solveTwoBone(this.bones.ua[0], this.bones.la[0], this.bones.h[0], foreL, new THREE.Vector3(-0.6, -0.7, 0.1));
      else if (this.reloadT > 0 && it.userData.fore) { const k = Math.sin(Math.min(1, this.reloadT / this.reloadDur) * Math.PI); const mag = it.localToWorld(new THREE.Vector3(0, -0.12 - 0.12 * k, -0.15)); solveTwoBone(this.bones.ua[0], this.bones.la[0], this.bones.h[0], mag, new THREE.Vector3(-0.6, -0.7, 0.1)); }
      else solveTwoBone(this.bones.ua[0], this.bones.la[0], this.bones.h[0], new THREE.Vector3(-0.25, -0.55, -0.05), new THREE.Vector3(-0.6, -0.7, 0.3));
    }
  }
  clear() { if (this.item) this.anchor.remove(this.item); this.item = null; this.itemKey = null; }
}
void _v; void _q; void _e;
