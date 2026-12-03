import * as THREE from 'three';
import { canvasTex } from './Materials.js';
import { rand } from '../core/util.js';

/** Sprites gerados em canvas (fumaça, faísca, clarão, poeira, fogo, marcas de bala). */
function radial(stops, size = 128) {
  return canvasTex(size, size, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, { repeat: false });
}
function smokeTex() {
  return canvasTex(128, 128, (g, w) => {
    for (let i = 0; i < 26; i++) { const x = w / 2 + (Math.random() - 0.5) * 50, y = w / 2 + (Math.random() - 0.5) * 50, r = 18 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }
  }, { repeat: false });
}
function bulletHole(kind) {
  return canvasTex(64, 64, (g, w) => {
    const c = w / 2; const gr = g.createRadialGradient(c, c, 0, c, c, c);
    if (kind === 'metal') { gr.addColorStop(0, 'rgba(20,20,20,1)'); gr.addColorStop(0.25, 'rgba(60,60,60,0.9)'); gr.addColorStop(0.5, 'rgba(160,160,165,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else if (kind === 'wood') { gr.addColorStop(0, 'rgba(15,8,3,1)'); gr.addColorStop(0.3, 'rgba(70,45,20,0.9)'); gr.addColorStop(0.6, 'rgba(150,110,70,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else if (kind === 'glass') { g.strokeStyle = 'rgba(230,240,245,0.85)'; g.lineWidth = 1.2; for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); g.stroke(); } gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.15, 'rgba(200,210,215,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else if (kind === 'blood') { gr.addColorStop(0, 'rgba(90,10,8,0.95)'); gr.addColorStop(0.6, 'rgba(110,15,10,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else if (kind === 'scorch') { gr.addColorStop(0, 'rgba(10,8,6,0.95)'); gr.addColorStop(0.5, 'rgba(25,20,15,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { gr.addColorStop(0, 'rgba(10,10,10,1)'); gr.addColorStop(0.22, 'rgba(40,38,35,0.95)'); gr.addColorStop(0.45, 'rgba(90,86,80,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }, { repeat: false });
}

const SURF_PARTICLE = { concrete: '#a9a49b', brick: '#a0644a', plaster: '#d6cfc0', metal: '#ffd18a', wood: '#8a6a45', glass: '#d8eef5', dirt: '#7a6248', grass: '#5d7a3a', asphalt: '#4e4e4e', tile: '#d9d6cf', carpet: '#4a5270', water: '#9fc4d6', flesh: '#7a0f0a' };

/** Efeitos com pool fixo: nada é alocado durante o combate. */
export class Effects {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality;
    this.tex = {
      spark: radial([[0, 'rgba(255,250,220,1)'], [0.2, 'rgba(255,200,90,0.9)'], [1, 'rgba(255,120,0,0)']], 64),
      flash: radial([[0, 'rgba(255,255,240,1)'], [0.25, 'rgba(255,214,120,0.85)'], [0.6, 'rgba(255,140,40,0.25)'], [1, 'rgba(255,90,0,0)']], 128),
      smoke: smokeTex(), fire: radial([[0, 'rgba(255,240,180,1)'], [0.35, 'rgba(255,150,40,0.85)'], [0.7, 'rgba(200,60,10,0.35)'], [1, 'rgba(60,10,0,0)']], 64),
      dust: radial([[0, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']], 32),
    };
    this.holes = { concrete: bulletHole('concrete'), metal: bulletHole('metal'), wood: bulletHole('wood'), glass: bulletHole('glass'), blood: bulletHole('blood'), scorch: bulletHole('scorch') };
    // partículas (sprites)
    this.particles = [];
    const N = Math.round(260 * (quality.particles ?? 1));
    for (let i = 0; i < N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.spark, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); this.particles.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), grav: 0, grow: 0, size: 0, fade: 1, rot: 0 }); }
    this.pi = 0;
    // marcas de impacto (decals planos)
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decals = []; this.di = 0;
    const D = quality.decals ?? 120;
    for (let i = 0; i < D; i++) { const m = new THREE.Mesh(this.decalGeo, new THREE.MeshStandardMaterial({ map: this.holes.concrete, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.9 })); m.visible = false; m.renderOrder = 1; scene.add(m); this.decals.push(m); }
    // traçantes
    this.tracers = []; this.ti = 0;
    for (let i = 0; i < 24; i++) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ffe2a6', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); l.visible = false; l.frustumCulled = false; scene.add(l); this.tracers.push({ l, life: 0 }); }
    // luzes de clarão reutilizáveis
    this.flashLights = []; for (let i = 0; i < 4; i++) { const p = new THREE.PointLight('#ffb35c', 0, 8, 2); scene.add(p); this.flashLights.push({ p, life: 0 }); }
    this.fli = 0;
    // fumaças volumétricas (para granadas) e fogo
    this.smokes = []; this.fires = [];
  }
  emit(tex, pos, { vel, size = 0.1, grow = 0, life = 0.4, grav = 0, color = '#ffffff', additive = true, opacity = 1, rot = 0 }) {
    const p = this.particles[this.pi]; this.pi = (this.pi + 1) % this.particles.length;
    p.s.material.map = tex; p.s.material.color.set(color); p.s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending; p.s.material.opacity = opacity; p.s.material.rotation = rot;
    p.s.position.copy(pos); p.s.scale.setScalar(size); p.s.visible = true; p.vel.copy(vel ?? new THREE.Vector3()); p.life = p.max = life; p.grav = grav; p.grow = grow; p.size = size; p.fade = opacity;
  }
  flashLight(pos, intensity = 6, color = '#ffb35c', dur = 0.05) { const f = this.flashLights[this.fli]; this.fli = (this.fli + 1) % this.flashLights.length; f.p.position.copy(pos); f.p.color.set(color); f.p.intensity = intensity; f.life = dur; f.max = dur; f.base = intensity; }
  /** firstPerson: o clarão em si é desenhado pelo viewmodel; aqui ficam só a luz no cenário e a fumaça. */
  muzzle(pos, dir, big = false, firstPerson = false) {
    if (!firstPerson) {
      this.emit(this.tex.flash, pos.clone().addScaledVector(dir, 0.08), { size: big ? 0.6 : 0.4, life: 0.045, rot: Math.random() * 6 });
      this.emit(this.tex.flash, pos.clone().addScaledVector(dir, 0.25), { size: big ? 0.35 : 0.22, life: 0.035, rot: Math.random() * 6, color: '#ffc070' });
    }
    this.emit(this.tex.smoke, pos.clone().addScaledVector(dir, 0.1), { vel: dir.clone().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.35, 0)), size: big ? 0.2 : 0.12, grow: 2.2, life: 0.9, additive: false, opacity: firstPerson ? 0.12 : 0.22, color: '#d4d2cc' });
    this.flashLight(pos.clone().addScaledVector(dir, 0.3), big ? 10 : 6, '#ffb35c', 0.06);
  }
  impact(hit, { blood = false } = {}) {
    const n = hit.normal ?? new THREE.Vector3(0, 1, 0);
    if (blood) {
      this.emit(this.tex.smoke, hit.point, { vel: n.clone().multiplyScalar(0.6), size: 0.18, grow: 1.8, life: 0.4, additive: false, opacity: 0.5, color: '#7a1410' });
      for (let i = 0; i < 6; i++) this.emit(this.tex.dust, hit.point, { vel: n.clone().multiplyScalar(rand(0.5, 2)).add(new THREE.Vector3(rand(-1, 1), rand(0, 1.5), rand(-1, 1))), size: rand(0.04, 0.09), life: 0.35, grav: 9, color: '#6a0c08', additive: false, opacity: 0.9 });
      return;
    }
    const col = SURF_PARTICLE[hit.surf] ?? '#999';
    const metal = hit.surf === 'metal';
    // lascas: pedaços escuros que voam e caem (dão peso ao impacto)
    if (hit.surf !== 'glass' && hit.surf !== 'water') for (let i = 0; i < (metal ? 2 : 5); i++) this.emit(this.tex.dust, hit.point.clone().addScaledVector(n, 0.02), { vel: n.clone().multiplyScalar(rand(2, 5)).add(new THREE.Vector3(rand(-2, 2), rand(0.5, 3), rand(-2, 2))), size: rand(0.02, 0.04), life: rand(0.5, 0.8), grav: 14, color: new THREE.Color(col).multiplyScalar(0.55).getStyle(), additive: false, opacity: 1 });
    if (metal) for (let i = 0; i < 6; i++) this.emit(this.tex.spark, hit.point, { vel: n.clone().multiplyScalar(rand(4, 9)).add(new THREE.Vector3(rand(-4, 4), rand(1, 5), rand(-4, 4))), size: rand(0.015, 0.03), life: rand(0.2, 0.45), grav: 18, color: '#ffe0a0' });
    if (metal) this.flashLight(hit.point.clone().addScaledVector(n, 0.15), 2.5, '#ffcc80', 0.05);
    for (let i = 0; i < (metal ? 7 : 4); i++) this.emit(metal ? this.tex.spark : this.tex.dust, hit.point, { vel: n.clone().multiplyScalar(rand(1, 4)).add(new THREE.Vector3(rand(-1.5, 1.5), rand(0, 2), rand(-1.5, 1.5))), size: metal ? rand(0.03, 0.06) : rand(0.05, 0.12), life: metal ? 0.25 : 0.5, grav: metal ? 12 : 4, color: col, additive: metal, opacity: metal ? 1 : 0.7 });
    this.emit(this.tex.smoke, hit.point.clone().addScaledVector(n, 0.05), { vel: n.clone().multiplyScalar(0.5), size: 0.16, grow: 2.2, life: 1.0, additive: false, opacity: 0.4, color: col });
    this.emit(this.tex.smoke, hit.point.clone().addScaledVector(n, 0.1), { vel: n.clone().multiplyScalar(1.4).add(new THREE.Vector3(0, 0.3, 0)), size: 0.1, grow: 3, life: 0.6, additive: false, opacity: 0.3, color: col });
    this.decal(hit.point, n, hit.surf === 'metal' ? 'metal' : hit.surf === 'wood' ? 'wood' : hit.surf === 'glass' ? 'glass' : 'concrete', hit.surf === 'glass' ? 0.12 : 0.07);
  }
  decal(point, normal, kind = 'concrete', size = 0.07) {
    const m = this.decals[this.di]; this.di = (this.di + 1) % this.decals.length;
    m.material.map = this.holes[kind]; m.material.needsUpdate = true;
    m.position.copy(point).addScaledVector(normal, 0.003); m.lookAt(point.clone().add(normal)); m.rotateZ(Math.random() * 6.28);
    m.scale.setScalar(size * rand(0.85, 1.2)); m.visible = true;
  }
  tracer(from, to) {
    const t = this.tracers[this.ti]; this.ti = (this.ti + 1) % this.tracers.length;
    const a = t.l.geometry.attributes.position; const dir = to.clone().sub(from); const len = dir.length();
    const start = from.clone().addScaledVector(dir, 0.15 / Math.max(len, 0.01)); const end = from.clone().addScaledVector(dir, Math.min(1, 3 / Math.max(len, 0.01)));
    a.setXYZ(0, start.x, start.y, start.z); a.setXYZ(1, end.x, end.y, end.z); a.needsUpdate = true;
    t.l.visible = true; t.life = Math.min(0.12, len / 300); t.from = start; t.to = to.clone(); t.dir = dir.normalize(); t.speed = 380;
  }
  explosion(pos) {
    for (let i = 0; i < 18; i++) this.emit(this.tex.fire, pos.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(0, 0.6), rand(-0.5, 0.5))), { vel: new THREE.Vector3(rand(-6, 6), rand(2, 8), rand(-6, 6)), size: rand(0.6, 1.4), grow: 2, life: rand(0.3, 0.6), grav: 2 });
    for (let i = 0; i < 16; i++) this.emit(this.tex.smoke, pos.clone().add(new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1))), { vel: new THREE.Vector3(rand(-2, 2), rand(1, 3), rand(-2, 2)), size: rand(1, 2), grow: 2.5, life: rand(1.5, 3), additive: false, opacity: 0.55, color: '#3e3a36' });
    for (let i = 0; i < 20; i++) this.emit(this.tex.spark, pos, { vel: new THREE.Vector3(rand(-12, 12), rand(3, 14), rand(-12, 12)), size: 0.06, life: rand(0.4, 0.9), grav: 15 });
    this.flashLight(pos.clone().add(new THREE.Vector3(0, 1, 0)), 60, '#ffae5c', 0.35);
    this.decal(pos.clone().add(new THREE.Vector3(0, 0.02, 0)), new THREE.Vector3(0, 1, 0), 'scorch', 3);
  }
  /** Cortina de fumaça persistente (granada). Retorna objeto com esfera para bloqueio de visão. */
  smokeCloud(pos, duration = 18) {
    const group = []; const R = 3.8;
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.smoke, color: '#bdbdb8', transparent: true, depthWrite: false, opacity: 0 }));
      const off = new THREE.Vector3(rand(-1, 1), rand(0, 0.8), rand(-1, 1)).normalize().multiplyScalar(rand(0, R * 0.8));
      s.position.copy(pos).add(off).add(new THREE.Vector3(0, 0.8, 0)); s.scale.setScalar(rand(3.5, 5)); s.material.rotation = rand(0, 6.28);
      this.scene.add(s); group.push({ s, drift: new THREE.Vector3(rand(-0.1, 0.1), rand(0, 0.05), rand(-0.1, 0.1)) });
    }
    const sm = { pos: pos.clone().add(new THREE.Vector3(0, 1.2, 0)), radius: 0, maxR: R, t: 0, duration, group };
    this.smokes.push(sm); return sm;
  }
  fireArea(pos, radius = 2.4, duration = 7) {
    const f = { pos: pos.clone(), radius, t: 0, duration, light: new THREE.PointLight('#ff8a3a', 8, 10, 2) };
    f.light.position.copy(pos).add(new THREE.Vector3(0, 0.8, 0)); this.scene.add(f.light);
    this.fires.push(f); this.decal(pos.clone().add(new THREE.Vector3(0, 0.02, 0)), new THREE.Vector3(0, 1, 0), 'scorch', radius * 2); return f;
  }
  /** Bloqueio de visão por fumaça: segmento a-b passa por alguma nuvem densa? */
  smokeBlocks(a, b) {
    for (const s of this.smokes) {
      if (s.radius < 1.2) continue;
      const ab = b.clone().sub(a); const t = THREE.MathUtils.clamp(s.pos.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
      if (a.clone().addScaledVector(ab, t).distanceTo(s.pos) < s.radius * 0.92) return true;
    }
    return false;
  }
  update(dt, camera) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; }
      p.vel.y -= p.grav * dt; p.s.position.addScaledVector(p.vel, dt); p.vel.multiplyScalar(1 - dt * 1.5);
      const k = p.life / p.max; p.s.material.opacity = p.fade * Math.min(1, k * 2.5); if (p.grow) p.s.scale.setScalar(p.size * (1 + (1 - k) * p.grow));
    }
    for (const t of this.tracers) { if (t.life <= 0) continue; t.life -= dt; if (t.life <= 0) { t.l.visible = false; continue; } const a = t.l.geometry.attributes.position; for (let i = 0; i < 2; i++) { a.setXYZ(i, a.getX(i) + t.dir.x * t.speed * dt, a.getY(i) + t.dir.y * t.speed * dt, a.getZ(i) + t.dir.z * t.speed * dt); } a.needsUpdate = true; t.l.material.opacity = 0.8; }
    for (const f of this.flashLights) { if (f.life > 0) { f.life -= dt; f.p.intensity = Math.max(0, f.base * (f.life / f.max)); } else f.p.intensity = 0; }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i]; s.t += dt;
      const grow = Math.min(1, s.t / 2.2), fade = s.t > s.duration - 3 ? Math.max(0, (s.duration - s.t) / 3) : 1;
      s.radius = s.maxR * grow * (fade > 0.3 ? 1 : fade / 0.3);
      for (const g of s.group) { g.s.material.opacity = 0.75 * grow * fade; g.s.position.addScaledVector(g.drift, dt); g.s.material.rotation += dt * 0.05; }
      if (s.t >= s.duration) { for (const g of s.group) { this.scene.remove(g.s); g.s.material.dispose(); } this.smokes.splice(i, 1); }
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt; f.light.intensity = 6 + Math.sin(f.t * 30) * 2 + Math.random() * 2;
      if (Math.random() < 0.9) for (let k = 0; k < 2; k++) { const a = rand(0, 6.28), r = rand(0, f.radius); this.emit(this.tex.fire, f.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r)), { vel: new THREE.Vector3(0, rand(1, 2.5), 0), size: rand(0.5, 1.1), grow: 0.5, life: rand(0.4, 0.8) }); }
      if (f.t >= f.duration) { this.scene.remove(f.light); this.fires.splice(i, 1); }
    }
    void camera;
  }
  clearTransient() { for (const d of this.decals) d.visible = false; for (const p of this.particles) { p.life = 0; p.s.visible = false; } for (const s of this.smokes) for (const g of s.group) this.scene.remove(g.s); this.smokes = []; for (const f of this.fires) this.scene.remove(f.light); this.fires = []; }
  dispose() {
    this.clearTransient();
    for (const p of this.particles) { this.scene.remove(p.s); p.s.material.dispose(); }
    for (const d of this.decals) { this.scene.remove(d); d.material.dispose(); }
    for (const t of this.tracers) { this.scene.remove(t.l); t.l.geometry.dispose(); t.l.material.dispose(); }
    for (const f of this.flashLights) { this.scene.remove(f.p); f.p.dispose?.(); }
    this.decalGeo.dispose();
    for (const t of [...Object.values(this.tex), ...Object.values(this.holes)]) t.dispose();
  }
}
