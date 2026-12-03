import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { solveTwoBone, rayCapsule } from './IK.js';

/** Aparências por facção/papel. Modelos: Quaternius Ultimate Modular Men/Women (CC0, com 24 animações). */
export const APPEARANCES = {
  FT: [
    { model: 'models/characters/m_swat.glb', tint: { Swat: '#3b4a5c', Swat_Black: '#1d2229' } },
    { model: 'models/characters/w_soldier.glb', tint: { Swat: '#3b4a5c', Black: '#1d2229' } },
    { model: 'models/characters/m_swat.glb', tint: { Swat: '#4b5560', Swat_Black: '#22262a' } },
  ],
  INS: [
    { model: 'models/characters/m_adventurer.glb', tint: { Green: '#3a3d2c', LightGreen: '#4a4636', Brown: '#2b231b', Brown2: '#3b3024' } },
    { model: 'models/characters/w_adventurer.glb', tint: { Green: '#3a3d2c', LightGreen: '#4a4636', Brown: '#2b231b' } },
    { model: 'models/characters/m_casual_hoodie.glb', tint: { Purple: '#2a2b2e', Hoodie: '#2a2b2e', Blue: '#2f3138', Shorts: '#3a352c' }, tintAll: { exclude: ['Skin', 'Eye', 'Eyebrows', 'Hair'], color: '#2e2f33' } },
    { model: 'models/characters/m_worker.glb', tint: { Worker_Yellow: '#3d3a30', Worker_Vest: '#7a2219', LightBrown: '#3b352c' } },
    { model: 'models/characters/m_punk.glb', tint: { White: '#3a3a3a', LightBlue: '#2c2f36', Red: '#7a1f1a' } },
  ],
  LIA: { model: 'models/characters/w_soldier.glb', tint: { Swat: '#384a3a', Black: '#1b1f1b', Hair_Brown: '#2b1d12' } },
  BOSS: { model: 'models/characters/m_suit.glb', tint: { Suit: '#1a1c20', Tie: '#7a1515' }, scale: 1.08 },
  HEAVY: { model: 'models/characters/m_swat.glb', tint: { Swat: '#2a1d1d', Swat_Black: '#120d0d', Visor: '#5a0d0d' }, scale: 1.1 },
  CIVIL: [
    { model: 'models/characters/m_casual_2.glb' }, { model: 'models/characters/w_casual.glb' }, { model: 'models/characters/m_farmer.glb' },
    { model: 'models/characters/w_formal.glb' }, { model: 'models/characters/m_beach.glb' }, { model: 'models/characters/w_worker.glb' },
  ],
  WORKER: { model: 'models/characters/m_worker.glb' },
};

const CLIPS = { idle: 'Idle_Gun', idleCiv: 'Idle', walk: 'Walk', run: 'Run', back: 'Run_Back', left: 'Run_Left', right: 'Run_Right', death: 'Death', hit: 'HitRecieve', hit2: 'HitRecieve_2', interact: 'Interact', wave: 'Wave', shoot: 'Idle_Gun_Shoot', neutral: 'Idle_Neutral' };
const ALIAS = { 'Hand.L': 'WristL', 'Hand.R': 'WristR' };
const bn = (root, name) => root.getObjectByName(name) || root.getObjectByName(name.replace('.', '')) || (ALIAS[name] && root.getObjectByName(ALIAS[name]));

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** Personagem em terceira pessoa: modelo com rig, máquina de animação, mira procedural, IK das mãos e hitboxes por osso. */
export class CharacterModel {
  static async create(appearance) {
    const obj = await Assets.instance(appearance.model);
    return new CharacterModel(obj, appearance);
  }
  constructor(obj, ap) {
    this.root = new THREE.Group(); this.model = obj; this.root.add(obj);
    obj.rotation.y = Math.PI; // os modelos olham para +Z; o jogo usa −Z como frente
    if (ap.scale) obj.scale.setScalar(ap.scale);
    obj.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (/^Pistol/i.test(o.name) || /^Pistol/i.test(o.parent?.name ?? '')) o.visible = false;
        o.material = [o.material].flat().map(m => { const c = ap.tint?.[m.name] ?? (ap.tintAll && !ap.tintAll.exclude.some(e => m.name.includes(e)) ? ap.tintAll.color : null); if (!c) return m; const n = m.clone(); n.color.set(c); return n; });
        if (o.material.length === 1) o.material = o.material[0];
      }
    });
    this.bones = {};
    for (const n of ['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'Shoulder.R', 'UpperArm.L', 'LowerArm.L', 'Hand.L', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R', 'Head_end']) this.bones[n] = bn(obj, n);
    this.rest = Object.entries(this.bones).filter(([, b]) => b).map(([, b]) => [b, b.quaternion.clone(), b.position.clone()]);
    this.mixer = new THREE.AnimationMixer(obj);
    this.actions = {};
    const anims = obj.userData.animations || [];
    for (const [k, name] of Object.entries(CLIPS)) {
      const clip = anims.find(a => a.name === name); if (!clip) continue;
      const a = this.mixer.clipAction(clip); this.actions[k] = a;
      if (k === 'death' || k === 'hit' || k === 'hit2' || k === 'interact') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = k === 'death'; }
    }
    this.state = null; this.current = null; this.aimPitch = 0; this.weapon = null; this.dead = false; this.crouch = 0; this.armed = true; this.oneShot = null; this.throwT = -1;
    this.play('idle', 0);
  }
  play(state, fade = 0.2, timeScale = 1) {
    const key = !this.armed && state === 'idle' ? 'idleCiv' : state;
    const a = this.actions[key] ?? this.actions.idle; if (!a) return;
    a.timeScale = timeScale;
    if (this.current === a) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (this.current) this.current.fadeOut(fade);
    this.current = a; this.state = state;
  }
  oneShotPlay(name, w = 0.8) {
    const a = this.actions[name]; if (!a || this.dead) return;
    a.reset(); a.setEffectiveWeight(w); a.fadeIn(0.05).play(); this.oneShot = a;
    setTimeout(() => a.fadeOut(0.2), (a.getClip().duration * 0.6) * 1000);
  }
  /** Começa a animação procedural de arremesso (granada): o braço direito vai para trás da cabeça e lança. */
  playThrow() { if (!this.dead) this.throwT = 0; }
  attachWeapon(obj) {
    if (this.weapon) this.root.remove(this.weapon);
    this.weapon = obj; if (obj) { this.root.add(obj); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
  }
  die(dirYaw = 0) {
    if (this.dead) return; this.dead = true;
    for (const a of Object.values(this.actions)) if (a !== this.actions.death) a.fadeOut(0.15);
    const d = this.actions.death; if (d) { d.reset().setEffectiveWeight(1).fadeIn(0.1).play(); this.current = d; }
    if (this.weapon) { this.dropWeapon = this.weapon; }
    this.deathYaw = dirYaw;
  }
  revive() { this.dead = false; this.actions.death?.stop(); this.current = null; this.play('idle', 0); }

  /**
   * Atualiza animação. vel: velocidade no mundo; yaw: direção do corpo; pitch: mira vertical.
   */
  update(dt, { vel, yaw, pitch = 0, crouched = false, aiming = true, interacting = false, recoil = 0, pos = null, reload = 0 }) {
    this.root.rotation.y = yaw; if (pos) this.root.position.copy(pos); this.root.updateMatrixWorld();
    if (!this.dead) {
      _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const sp = Math.hypot(vel.x, vel.z); const f = vel.x * _fwd.x + vel.z * _fwd.z, r = vel.x * _right.x + vel.z * _right.z;
      let st = 'idle', ts = 1;
      if (interacting) st = 'interact';
      else if (sp > 0.4) {
        if (Math.abs(f) >= Math.abs(r)) { st = f > 0 ? (sp < 3.6 ? 'walk' : 'run') : 'back'; } else st = r > 0 ? 'right' : 'left';
        ts = st === 'walk' ? sp / 1.6 : sp / 6;
        ts = THREE.MathUtils.clamp(ts, 0.5, 1.4);
      }
      this.play(st, 0.18, ts);
      if (st === 'interact' && this.current && !this.current.isRunning()) this.current.reset().play();
    }
    for (const [b, q, p] of this.rest) { b.quaternion.copy(q); b.position.copy(p); } // evita acúmulo em ossos sem trilha
    this.mixer.update(dt);
    this.model.updateMatrixWorld(true);
    this.crouch += ((crouched ? 1 : 0) - this.crouch) * Math.min(1, dt * 10);
    if (this.dead) return;
    if (this.crouch <= 0.01) this.model.position.y = 0;
    // agachamento procedural: abaixa o quadril e dobra joelhos
    const B = this.bones;
    if (this.crouch > 0.01 && B.Hips) {
      const c = this.crouch; this.model.position.y = -0.42 * c;
      for (const s of ['L', 'R']) {
        _q.setFromAxisAngle(_right, -0.9 * c); this.rotW(B['UpperLeg.' + s], _q);
        _q.setFromAxisAngle(_right, 1.6 * c); this.rotW(B['LowerLeg.' + s], _q);
        _q.setFromAxisAngle(_right, -0.6 * c); this.rotW(B['Foot.' + s], _q);
      }
      this.model.updateMatrixWorld(true);
    }
    // inclinação da mira (coluna)
    if (aiming && B.Chest) {
      const p = THREE.MathUtils.clamp(pitch, -1.1, 1.1);
      _q.setFromAxisAngle(_right, p * 0.35); this.rotW(B.Abdomen, _q);
      _q.setFromAxisAngle(_right, p * 0.35); this.rotW(B.Chest, _q);
      _q.setFromAxisAngle(_right, p * 0.3 - (this.state === 'run' ? 0.1 : 0)); this.rotW(B.Neck, _q);
    }
    // arma e IK das mãos
    if (this.weapon && B.Chest && aiming) {
      const chest = B.Chest.getWorldPosition(_v);
      const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const isPistol = !this.weapon.userData.fore;
      const right = _right; const up = new THREE.Vector3().crossVectors(right, dir).normalize();
      // recarga: a arma baixa, inclina para o lado e aponta para baixo; e = 0..1 (entra e sai suave)
      const e = reload > 0 ? THREE.MathUtils.smoothstep(reload, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(reload, 0.85, 1)) : 0;
      const wdir = e > 0 ? dir.clone().applyAxisAngle(right, -0.55 * e).normalize() : dir;
      const wup = e > 0 ? new THREE.Vector3().crossVectors(right, wdir).normalize().applyAxisAngle(wdir, 0.5 * e) : up;
      const gp = chest.clone().addScaledVector(dir, isPistol ? 0.42 : 0.22).addScaledVector(right, isPistol ? 0.06 : 0.13).addScaledVector(up, (isPistol ? 0.08 : -0.02) - 0.1 * e).addScaledVector(dir, -recoil * 0.04 - 0.08 * e);
      this.weapon.position.copy(gp); this.root.worldToLocal(this.weapon.position);
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), wdir.clone().negate(), wup);
      const wq = new THREE.Quaternion().setFromRotationMatrix(m);
      this.root.getWorldQuaternion(_q); this.weapon.quaternion.copy(_q.invert().multiply(wq));
      this.weapon.updateMatrixWorld(true);
      const grip = this.weapon.localToWorld(new THREE.Vector3(0, -0.02, 0.02));
      const foreL = this.weapon.userData.fore ? this.weapon.userData.fore.clone().add(new THREE.Vector3(0, -0.03, 0)) : new THREE.Vector3(-0.02, -0.03, 0.05);
      let fore = this.weapon.localToWorld(foreL.clone());
      if (e > 0) {
        // mão de apoio: carregador -> cinto (pega outro) -> carregador -> guarda-mão
        const mag = this.weapon.localToWorld(new THREE.Vector3().lerpVectors(new THREE.Vector3(0, -0.02, 0.02), foreL, 0.35).add(new THREE.Vector3(0, -0.1, 0)));
        const belt = chest.clone().addScaledVector(up, -0.5).addScaledVector(right, -0.12).addScaledVector(dir, 0.12);
        const k = (a, b) => THREE.MathUtils.smoothstep(reload, a, b);
        const t1 = k(0.1, 0.3), t2 = k(0.32, 0.5), t3 = k(0.55, 0.72), t4 = k(0.78, 0.92);
        const p = fore.clone().lerp(mag, t1).lerp(belt, t2).lerp(mag, t3).lerp(fore, t4);
        fore = p;
      }
      const elbowR = chest.clone().addScaledVector(right, 0.5).addScaledVector(up, -0.6);
      const elbowL = chest.clone().addScaledVector(right, -0.5).addScaledVector(up, -0.6);
      solveTwoBone(B['UpperArm.R'], B['LowerArm.R'], B['Hand.R'], grip, elbowR);
      solveTwoBone(B['UpperArm.L'], B['LowerArm.L'], B['Hand.L'], fore, elbowL);
      this.weapon.visible = true;
    } else if (this.weapon) this.weapon.visible = !!aiming;
    if (this.throwT >= 0) this.throwPose(dt, yaw, pitch);
  }
  /** Arremesso procedural: preparo (mão atrás da cabeça), lançamento à frente e volta à pose normal. */
  throwPose(dt, yaw, pitch) {
    const T = 0.8; this.throwT += dt;
    const t = this.throwT, B = this.bones;
    if (t >= T || !B.Chest || !B['UpperArm.R']) { this.throwT = -1; if (this.weapon) this.weapon.visible = true; return; }
    const chest = B.Chest.getWorldPosition(new THREE.Vector3());
    const p = THREE.MathUtils.clamp(pitch, -0.6, 0.8);
    const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(p), Math.sin(p), -Math.cos(yaw) * Math.cos(p));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3(0, 1, 0);
    const k = (a, b) => THREE.MathUtils.smoothstep(t, a, b);
    const w = k(0, 0.1) * (1 - k(0.6, T));                       // peso do IK (entra e sai)
    const back = chest.clone().addScaledVector(up, 0.42).addScaledVector(right, 0.22).addScaledVector(dir, -0.28);
    const out = chest.clone().addScaledVector(up, 0.12).addScaledVector(right, 0.08).addScaledVector(dir, 0.62);
    const hand = back.clone().lerp(out, k(0.32, 0.48));
    const lead = chest.clone().addScaledVector(up, 0.2).addScaledVector(right, -0.25).addScaledVector(dir, 0.45 * (1 - k(0.35, 0.55)) + 0.1);
    if (this.weapon) this.weapon.visible = t > 0.6;                // a arma "sai da mão" durante o arremesso
    solveTwoBone(B['UpperArm.R'], B['LowerArm.R'], B['Hand.R'], hand, chest.clone().addScaledVector(right, 0.6).addScaledVector(up, -0.2), w);
    if (B['UpperArm.L']) solveTwoBone(B['UpperArm.L'], B['LowerArm.L'], B['Hand.L'], lead, chest.clone().addScaledVector(right, -0.6).addScaledVector(up, -0.4), w);
    // tronco gira um pouco para trás no preparo e para frente no lançamento
    const twist = (0.35 * k(0.05, 0.3) - 0.6 * k(0.32, 0.5)) * (1 - k(0.6, T));
    _q.setFromAxisAngle(up, twist); this.rotW(B.Chest, _q);
  }
  rotW(bone, q) { if (!bone) return; bone.parent.getWorldQuaternion(_q2); _w2.copy(_q2).multiply(bone.quaternion).premultiply(q); bone.quaternion.copy(_q2.invert().multiply(_w2)); bone.updateMatrixWorld(true); }

  /** Hitboxes em espaço de mundo (cápsulas ligadas aos ossos). */
  hitboxes() {
    const B = this.bones; const P = n => B[n] ? B[n].getWorldPosition(new THREE.Vector3()) : null;
    const head = P('Head'), headEnd = P('Head_end') ?? (head0 => head0 && head0.clone().add(new THREE.Vector3(0, 0.22, 0)))(P('Head')), neck = P('Neck'), chest = P('Chest'), abd = P('Abdomen'), hips = P('Hips');
    const out = [];
    if (head) out.push({ zone: 'head', a: head.clone().lerp(headEnd ?? head, 0.25), b: head.clone().lerp(headEnd ?? head, 0.75), r: 0.13 });
    if (neck && abd) out.push({ zone: 'chest', a: abd.clone().lerp(neck, 0.15), b: neck.clone().lerp(abd, 0.1), r: 0.19 });
    if (abd && hips) out.push({ zone: 'stomach', a: hips, b: abd, r: 0.17 });
    for (const s of ['L', 'R']) {
      const ua = P('UpperArm.' + s), la = P('LowerArm.' + s), h = P('Hand.' + s);
      if (ua && la) out.push({ zone: 'arm', a: ua, b: la, r: 0.065 }); if (la && h) out.push({ zone: 'arm', a: la, b: h, r: 0.055 });
      const ul = P('UpperLeg.' + s), ll = P('LowerLeg.' + s), f = P('Foot.' + s);
      if (ul && ll) out.push({ zone: 'legs', a: ul, b: ll, r: 0.095 }); if (ll && f) out.push({ zone: 'legs', a: ll, b: f, r: 0.075 });
    }
    return out;
  }
  /** Testa um raio contra as hitboxes: { zone, distance } ou null. Cabeça tem prioridade em empates próximos. */
  raycast(ro, rd, far) {
    let best = null;
    for (const h of this.hitboxes()) { const t = rayCapsule(ro, rd, h.a, h.b, h.r); if (t > 0 && t < far && (!best || t < best.distance - (h.zone === 'head' ? 0.02 : 0))) best = { zone: h.zone, distance: t }; }
    return best;
  }
  dispose() {
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); this.root.removeFromParent();
    // materiais clonados (tingimento) e armas instanciadas são deste personagem; geometrias são compartilhadas pelo cache
    this.root.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (!m.userData?.shared) m.dispose(); });
  }
}
const _q2 = new THREE.Quaternion(), _w2 = new THREE.Quaternion();
void _v2; void _up;
