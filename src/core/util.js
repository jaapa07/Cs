import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
export const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Gerador determinístico (mulberry32) para mapas e testes. */
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Ruído 1D suave (value noise) usado na mira humanizada e no tremor de câmera. */
export class Noise1D {
  constructor(seed = Math.random() * 1000) { const r = seeded(Math.floor(seed * 1000)); this.v = Array.from({ length: 256 }, r); }
  at(x) { const i = Math.floor(x), f = x - i, a = this.v[i & 255], b = this.v[(i + 1) & 255], t = f * f * (3 - 2 * f); return (a + (b - a) * t) * 2 - 1; }
}

export class Emitter {
  constructor() { this.h = new Map(); }
  on(ev, fn) { if (!this.h.has(ev)) this.h.set(ev, new Set()); this.h.get(ev).add(fn); return () => this.off(ev, fn); }
  off(ev, fn) { this.h.get(ev)?.delete(fn); }
  emit(ev, ...a) { const s = this.h.get(ev); if (s) for (const fn of [...s]) fn(...a); }
  clear() { this.h.clear(); }
}

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = Object.freeze(new THREE.Vector3(0, 1, 0));

/** Pool genérico para evitar alocação no loop quente. */
export class Pool {
  constructor(make, size = 0) { this.make = make; this.free = []; for (let i = 0; i < size; i++) this.free.push(make()); }
  get() { return this.free.pop() ?? this.make(); }
  put(o) { this.free.push(o); }
}

export function disposeObject(root) {
  root.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.userData?.shared) continue;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) if (m[k] && !m[k].userData?.shared) m[k].dispose();
      m.dispose();
    }
  });
}
