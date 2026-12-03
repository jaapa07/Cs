import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Emitter } from './util.js';

const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/';
// Build web (npm run build:web): modelos convertidos para glTF JSON com buffers embutidos, servidos como .glb.json.
const MODEL_SUFFIX = import.meta.env?.VITE_MODEL_SUFFIX ?? '';

/** Carregador central com cache, progresso e descarte. Todos os caminhos são relativos a /assets. */
class AssetStore extends Emitter {
  constructor() {
    super();
    this.manager = new THREE.LoadingManager();
    this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder);
    this.tex = new THREE.TextureLoader(this.manager);
    this.cache = new Map(); this.textures = new Map();
    this.pending = 0; this.done = 0; this.errors = [];
    this.manifest = null;
  }
  url(p) { return BASE + p + (MODEL_SUFFIX && p.endsWith('.glb') ? MODEL_SUFFIX : ''); }
  async loadManifest() {
    if (this.manifest) return this.manifest;
    const r = await fetch(this.url('manifest.json'));
    this.manifest = await r.json();
    return this.manifest;
  }
  track(promise, label) {
    this.pending++; this.emit('progress', this.done, this.pending, label);
    return promise.then(v => { this.done++; this.emit('progress', this.done, this.pending, label); return v; }, e => { this.done++; this.errors.push(`${label}: ${e.message || e}`); this.emit('error', label, e); throw e; });
  }
  model(path) {
    if (!this.cache.has(path)) {
      const p = this.track(this.gltf.loadAsync(this.url(path)), path).then(g => {
        g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.geometry.userData.shared = true; for (const m of [o.material].flat()) m.userData.shared = true; } });
        return g;
      });
      this.cache.set(path, p);
    }
    return this.cache.get(path);
  }
  /** Retorna um clone pronto para uso (SkeletonUtils para modelos com rig). */
  async instance(path) {
    const g = await this.model(path);
    let skinned = false; g.scene.traverse(o => { if (o.isSkinnedMesh) skinned = true; });
    const obj = skinned ? SkeletonUtils.clone(g.scene) : g.scene.clone(true);
    obj.userData.animations = g.animations; obj.userData.src = path;
    return obj;
  }
  peek(path) { return this.cache.get(path); }
  texture(path, { srgb = false, repeat = true } = {}) {
    const key = path + (srgb ? ':s' : '');
    if (!this.textures.has(key)) {
      const t = this.tex.load(this.url(path), undefined, undefined, () => this.errors.push('textura ' + path));
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8; t.userData.shared = true;
      this.textures.set(key, t);
    }
    return this.textures.get(key);
  }
  /** Conjunto PBR do ambientCG (color/normalgl/roughness[/metalness]). */
  pbr(name) {
    const m = this.manifest?.textures?.[name];
    const has = k => !m || m.includes(k);
    return {
      map: this.texture(`textures/${name}/color.jpg`, { srgb: true }),
      normalMap: has('normalgl') ? this.texture(`textures/${name}/normalgl.jpg`) : null,
      roughnessMap: has('roughness') ? this.texture(`textures/${name}/roughness.jpg`) : null,
      metalnessMap: m?.includes('metalness') ? this.texture(`textures/${name}/metalness.jpg`) : null,
    };
  }
  async preload(paths) { await Promise.allSettled(paths.map(p => this.model(p))); }
}

export const Assets = new AssetStore();
export { SkeletonUtils };
