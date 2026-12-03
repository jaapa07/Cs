import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getMaterial, signMaterial, muralMaterial, SURF_ID } from '../render/Materials.js';
import { Assets, SkeletonUtils } from '../core/Assets.js';
import { CollisionWorld } from '../physics/CollisionWorld.js';
import { seeded } from '../core/util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

/** Ajusta UVs em espaço de mundo (projeção pelo eixo dominante da normal). */
function worldUV(geo, tile) {
  const pos = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv;
  const k = 1 / tile;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ny >= nx && ny >= nz) uv.setXY(i, x * k, z * k);
    else if (nx >= nz) uv.setXY(i, z * k, y * k);
    else uv.setXY(i, x * k, y * k);
  }
  uv.needsUpdate = true;
}

/**
 * Construtor de mapas orientado a dados. As funções de mapa (src/maps/*.js) descrevem a
 * arquitetura com primitivas de alto nível (paredes com vãos, lajes, escadas, contêineres...)
 * e props GLB; o builder agrupa por material, gera o BVH de colisão, zonas, spawns e o navmesh.
 */
export class MapBuilder {
  constructor(def, quality) {
    this.def = def; this.quality = quality;
    this.root = new THREE.Group(); this.root.name = 'map:' + def.id;
    this.byMat = new Map(); this.colliders = []; this.navExtra = [];
    this.props = []; this.lights = []; this.zones = {}; this.spawns = { FT: [], INS: [], FFA: [], player: [], squad: [], enemy: [] };
    this.buyzones = {}; this.sites = {}; this.callouts = []; this.tactics = []; this.killVolumes = []; this.breakables = []; this.ambientSounds = [];
    this.points = {}; this.signs = []; this.dynamicMeshes = [];
    this.rng = seeded(def.seed ?? 7);
  }

  // ---------- geometria base ----------
  addGeo(geo, mat, { solid = true, surf, castShadow = true } = {}) {
    const m = getMaterial(mat);
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!this.byMat.has(mat)) this.byMat.set(mat, { mat: m, geos: [], shadow: castShadow });
    this.byMat.get(mat).geos.push(g);
    if (solid) this.addCollider(g, surf ?? m.userData.surf);
    return g;
  }
  addCollider(geo, surf = 'concrete') {
    const g = new THREE.BufferGeometry();
    const src = geo.index ? geo.toNonIndexed() : geo;
    g.setAttribute('position', src.attributes.position.clone());
    const n = src.attributes.position.count; const s = new Float32Array(n).fill(SURF_ID[surf] ?? 0);
    g.setAttribute('surf', new THREE.BufferAttribute(s, 1));
    this.colliders.push(g);
  }
  /** Caixa por centro/tamanho, com rotação Y opcional. */
  box(c, size, mat, opts = {}) {
    const [sx, sy, sz] = size; const geo = new THREE.BoxGeometry(sx, sy, sz);
    if (opts.rotY) geo.rotateY(opts.rotY);
    if (opts.rotX) geo.rotateX(opts.rotX);
    if (opts.rotZ) geo.rotateZ(opts.rotZ);
    geo.translate(c[0], c[1], c[2]);
    worldUV(geo, opts.tile ?? getMaterial(mat).userData.tile);
    return this.addGeo(geo, mat, opts);
  }
  /** Caixa por mínimo/máximo (alinhada aos eixos). */
  aabb(min, max, mat, opts = {}) { return this.box([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], [max[0] - min[0], max[1] - min[1], max[2] - min[2]], mat, opts); }
  floor(x0, z0, x1, z1, y, mat, thick = 0.3, opts = {}) { return this.aabb([Math.min(x0, x1), y - thick, Math.min(z0, z1)], [Math.max(x0, x1), y, Math.max(z0, z1)], mat, opts); }
  /**
   * Parede de (x0,z0) a (x1,z1) com altura h, espessura t, base y0 e vãos:
   * openings: [{ at: distância do início ao centro, w, h, sill }]
   */
  wall(x0, z0, x1, z1, h, mat, { t = 0.25, y0 = 0, openings = [], glass = false, frame = null, solid = true, trim = null } = {}) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
    const ux = dx / len, uz = dz / len;
    const seg = (a, b, ya, yb) => {
      if (b - a < 0.01 || yb - ya < 0.01) return;
      const mid = (a + b) / 2; const cx = x0 + ux * mid, cz = z0 + uz * mid;
      this.box([cx, y0 + (ya + yb) / 2, cz], [b - a, yb - ya, t], mat, { rotY: -ang, solid });
    };
    const ops = [...openings].sort((p, q) => p.at - q.at);
    let cur = 0;
    for (const o of ops) {
      const a = o.at - o.w / 2, b = o.at + o.w / 2, sill = o.sill ?? 0, top = sill + o.h;
      seg(cur, a, 0, h);
      if (sill > 0) seg(a, b, 0, sill);
      if (top < h) seg(a, b, top, h);
      const cx = x0 + ux * o.at, cz = z0 + uz * o.at;
      if (o.glass ?? glass) this.glassPane([cx, y0 + sill + o.h / 2, cz], [o.w, o.h, 0.03], -ang, o.breakable ?? true);
      if (frame ?? o.frame) {
        const fm = frame ?? o.frame;
        this.box([cx, y0 + top - 0.04, cz], [o.w + 0.1, 0.08, t + 0.06], fm, { rotY: -ang, solid: false });
        if (sill > 0) this.box([cx, y0 + sill - 0.03, cz], [o.w + 0.16, 0.06, t + 0.12], fm, { rotY: -ang, solid: false });
      }
      cur = b;
    }
    seg(cur, len, 0, h);
    if (trim) this.box([x0 + ux * len / 2, y0 + h - 0.08, z0 + uz * len / 2], [len + 0.02, 0.16, t + 0.08], trim, { rotY: -ang, solid: false });
  }
  /** Sala retangular: piso, paredes (com vãos por lado), teto opcional. */
  room(x0, z0, x1, z1, { y = 0, h = 3, wallMat = 'plaster', floorMat = 'concrete', ceilMat = null, t = 0.25, doors = {}, ceilingThick = 0.25, trim = null } = {}) {
    if (floorMat) this.floor(x0, z0, x1, z1, y, floorMat);
    const sides = { s: [x0, z0, x1, z0], e: [x1, z0, x1, z1], n: [x1, z1, x0, z1], w: [x0, z1, x0, z0] };
    for (const [k, [a, b, c, d]] of Object.entries(sides)) {
      if (doors[k] === 'open') continue;
      this.wall(a, b, c, d, h, wallMat, { t, y0: y, openings: doors[k] || [], trim });
    }
    if (ceilMat) this.floor(x0, z0, x1, z1, y + h + ceilingThick, ceilMat, ceilingThick);
  }
  /** Escada: degraus visuais + rampa de colisão invisível (movimento suave). dir: '+x','-x','+z','-z' */
  stairs(x, y, z, w, len, h, dir, mat = 'concrete', { rail = null } = {}) {
    const n = Math.max(2, Math.round(h / 0.2)); const sh = h / n, sl = len / n;
    const ax = dir.endsWith('x'), sg = dir[0] === '+' ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const along = (i + 0.5) * sl * sg; const top = y + sh * (i + 1);
      const c = ax ? [x + along, y + (sh * (i + 1)) / 2, z] : [x, y + (sh * (i + 1)) / 2, z + along];
      const s = ax ? [sl, sh * (i + 1), w] : [w, sh * (i + 1), sl];
      this.box(c, s, mat, { solid: false });
      void top;
    }
    // rampa de colisão
    const ramp = new THREE.BoxGeometry(ax ? Math.hypot(len, h) : w, 0.1, ax ? w : Math.hypot(len, h));
    const ang = Math.atan2(h, len);
    if (ax) ramp.rotateZ(sg * ang); else ramp.rotateX(-sg * ang);
    ramp.translate(ax ? x + (len / 2) * sg : x, y + h / 2 - 0.02, ax ? z : z + (len / 2) * sg);
    this.addCollider(ramp, mat === 'metal_plate' || mat === 'grating' ? 'metal' : 'concrete');
    if (rail) {
      const off = w / 2;
      for (const side of [-1, 1]) {
        const p0 = ax ? [x, y + 1, z + side * off] : [x + side * off, y + 1, z];
        const geo = new THREE.BoxGeometry(ax ? Math.hypot(len, h) : 0.05, 0.05, ax ? 0.05 : Math.hypot(len, h));
        if (ax) geo.rotateZ(sg * ang); else geo.rotateX(-sg * ang);
        geo.translate(ax ? p0[0] + (len / 2) * sg : p0[0], p0[1] + h / 2, ax ? p0[2] : p0[2] + (len / 2) * sg);
        this.addGeo(geo, rail, { solid: false });
      }
    }
  }
  ramp(x, y, z, w, len, h, dir, mat) {
    const ax = dir.endsWith('x'), sg = dir[0] === '+' ? 1 : -1; const L = Math.hypot(len, h), ang = Math.atan2(h, len);
    const geo = new THREE.BoxGeometry(ax ? L : w, 0.2, ax ? w : L);
    if (ax) geo.rotateZ(sg * ang); else geo.rotateX(-sg * ang);
    geo.translate(ax ? x + (len / 2) * sg : x, y + h / 2 - 0.1, ax ? z : z + (len / 2) * sg);
    worldUV(geo, getMaterial(mat).userData.tile);
    this.addGeo(geo, mat);
  }
  /** Limite invisível do mapa. */
  boundary(x0, z0, x1, z1, h = 30, y = -5) {
    const t = 1;
    for (const [a, b] of [[[x0 - t, y, z0 - t], [x1 + t, y + h, z0]], [[x0 - t, y, z1], [x1 + t, y + h, z1 + t]], [[x0 - t, y, z0], [x0, y + h, z1]], [[x1, y, z0], [x1 + t, y + h, z1]]]) {
      const g = new THREE.BoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2]); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); this.addCollider(g, 'concrete');
    }
    this.playBounds = new THREE.Box3(new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y + h, z1));
  }
  glassPane(c, size, rotY = 0, breakable = true) {
    const geo = new THREE.BoxGeometry(...size); geo.rotateY(rotY); geo.translate(...c);
    if (!breakable) { this.addGeo(geo, 'glass', { castShadow: false }); return; }
    geo.computeBoundingBox();
    const box = geo.boundingBox.clone(); box.expandByScalar(0.02);
    // vidros quebráveis são instanciados (um draw call); ao quebrar, a instância é escalada a zero
    this.breakables.push({ geo, box, surf: 'glass', enabled: true, breakable: true, hp: 1, mesh: null, index: -1 });
  }

  // ---------- peças detalhadas originais ----------
  /** Contêiner marítimo de 6 m (20 pés) ou 12 m: chapa ondulada, quadro estrutural, portas com travas. */
  container(x, y, z, rotY, color = 'container_red', { long = false, open = false } = {}) {
    const L = long ? 12.0 : 6.0, W = 2.44, H = 2.6, t = 0.06;
    const g = new THREE.Group(); const parts = [];
    const add = (cx, cy, cz, sx, sy, sz, mat, solid = true) => parts.push({ c: [cx, cy, cz], s: [sx, sy, sz], mat, solid });
    add(0, H / 2, -W / 2 + t / 2, L - 0.2, H - 0.2, t, color); add(0, H / 2, W / 2 - t / 2, L - 0.2, H - 0.2, t, color);
    add(0, H - t / 2, 0, L - 0.2, t, W - 0.2, color); add(0, 0.08, 0, L - 0.1, 0.16, W - 0.1, 'metal_dark');
    add(-L / 2 + 0.05, H / 2, 0, t, H - 0.2, W - 0.2, color);
    if (!open) add(L / 2 - 0.05, H / 2, 0, t, H - 0.2, W - 0.2, color);
    // quadro
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(sx * (L / 2 - 0.08), H / 2, sz * (W / 2 - 0.08), 0.16, H, 0.16, 'metal_dark');
    for (const sz of [-1, 1]) { add(0, H - 0.08, sz * (W / 2 - 0.08), L, 0.16, 0.16, 'metal_dark'); add(0, 0.08, sz * (W / 2 - 0.08), L, 0.16, 0.16, 'metal_dark'); }
    for (const sx of [-1, 1]) { add(sx * (L / 2 - 0.08), H - 0.08, 0, 0.16, 0.16, W, 'metal_dark'); add(sx * (L / 2 - 0.08), 0.08, 0, 0.16, 0.16, W, 'metal_dark'); }
    // travas da porta
    if (!open) for (const k of [-0.75, -0.3, 0.3, 0.75]) add(L / 2 + 0.01, H / 2, k, 0.04, H - 0.4, 0.04, 'metal_dark', false);
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    for (const p of parts) {
      const wx = x + p.c[0] * cos + p.c[2] * sin, wz = z - p.c[0] * sin + p.c[2] * cos;
      this.box([wx, y + p.c[1], wz], p.s, p.mat, { rotY, solid: p.solid, tile: 2.4 });
    }
    void g;
    return { L, W, H };
  }
  /** Caixote de madeira com quadro reforçado. */
  crate(x, y, z, s = 1.1, rotY = 0, mat = 'wood') {
    this.box([x, y + s / 2, z], [s, s, s], mat, { rotY, surf: 'wood' });
    const e = 0.07, cos = Math.cos(rotY), sin = Math.sin(rotY);
    const edges = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) { edges.push([[a * (s / 2), 0, b * (s / 2)], [e, s + 0.02, e]]); edges.push([[a * (s / 2), b * (s / 2), 0], [e, e, s + 0.02]]); edges.push([[0, a * (s / 2), b * (s / 2)], [s + 0.02, e, e]]); }
    for (const [c, sz] of edges) this.box([x + c[0] * cos + c[2] * sin, y + s / 2 + c[1], z - c[0] * sin + c[2] * cos], sz, 'wood_dark', { rotY, solid: false });
  }
  /** Tambor metálico de 200 L com anéis. */
  barrel(x, y, z, color = '#2f5d86') {
    const key = 'barrel:' + color;
    if (!this._barrelGeo) {
      const pts = []; const R = 0.29, H = 0.88;
      pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.01, 0), new THREE.Vector2(R, 0.02));
      for (const r of [0.28, 0.6]) { pts.push(new THREE.Vector2(R, H * r - 0.02), new THREE.Vector2(R + 0.012, H * r), new THREE.Vector2(R, H * r + 0.02)); }
      pts.push(new THREE.Vector2(R, H - 0.02), new THREE.Vector2(R - 0.01, H), new THREE.Vector2(0, H - 0.01));
      this._barrelGeo = new THREE.LatheGeometry(pts, 18);
    }
    if (!this._barrelMats) this._barrelMats = new Map();
    if (!this._barrelMats.has(key)) { const m = getMaterial('metal_plate').clone(); m.color.set(color); m.userData = { ...m.userData, shared: true }; this._barrelMats.set(key, m); }
    this.instances('barrel:' + color, this._barrelGeo, this._barrelMats.get(key), new THREE.Matrix4().makeTranslation(x, y, z));
    const g = new THREE.CylinderGeometry(0.3, 0.3, 0.88, 8); g.translate(x, y + 0.44, z); this.addCollider(g, 'metal');
  }
  /** Tubulação com suportes. */
  pipe(a, b, r = 0.18, mat = 'metal_plate', { supports = 0 } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const len = A.distanceTo(B);
    const geo = new THREE.CylinderGeometry(r, r, len, 12, 1, false); geo.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    geo.applyMatrix4(new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)));
    this.addGeo(geo, mat, { solid: r > 0.2 });
    for (let i = 1; i <= supports; i++) {
      const p = A.clone().lerp(B, i / (supports + 1));
      if (p.y > 0.5) this.box([p.x, p.y / 2, p.z], [0.12, p.y, 0.12], 'metal_dark', { solid: true });
      for (const d of [-1, 1]) { const ring = new THREE.TorusGeometry(r + 0.02, 0.025, 6, 14); ring.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(B.clone().sub(A).normalize(), d * 0.15), q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))), new THREE.Vector3(1, 1, 1))); this.addGeo(ring, 'metal_dark', { solid: false }); }
    }
  }
  /** Passarela metálica (grade + guarda-corpo). */
  catwalk(x0, z0, x1, z1, y, { rails = 'both', width } = {}) {
    this.floor(x0, z0, x1, z1, y, 'grating', 0.06, { surf: 'metal' });
    this.floor(x0, z0, x1, z1, y - 0.06, 'metal_dark', 0.05, { solid: false });
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const railPts = alongX ? [[x0, Math.min(z0, z1), x1, Math.min(z0, z1)], [x0, Math.max(z0, z1), x1, Math.max(z0, z1)]] : [[Math.min(x0, x1), z0, Math.min(x0, x1), z1], [Math.max(x0, x1), z0, Math.max(x0, x1), z1]];
    railPts.forEach(([a, b, c, d], i) => {
      if (rails !== 'both' && !(rails === 'a' && i === 0) && !(rails === 'b' && i === 1)) return;
      const len = Math.hypot(c - a, d - b), ang = Math.atan2(d - b, c - a);
      this.box([(a + c) / 2, y + 1.05, (b + d) / 2], [len, 0.05, 0.05], 'hazard', { rotY: -ang, solid: false });
      this.box([(a + c) / 2, y + 0.55, (b + d) / 2], [len, 0.04, 0.04], 'metal_dark', { rotY: -ang, solid: false });
      { const cg = new THREE.BoxGeometry(len, 1.1, 0.05); cg.rotateY(-ang); cg.translate((a + c) / 2, y + 0.55, (b + d) / 2); this.addCollider(cg, 'metal'); }
      const n = Math.max(2, Math.round(len / 1.5));
      for (let k = 0; k <= n; k++) { const t = k / n; this.box([a + (c - a) * t, y + 0.53, b + (d - b) * t], [0.05, 1.06, 0.05], 'metal_dark', { solid: false }); }
    });
    void width;
  }
  /** Placa com texto (fixada numa parede). */
  sign(text, c, rotY, w = 2, h = 0.6, style = {}) {
    const geo = new THREE.PlaneGeometry(w, h); const m = signMaterial(text, style);
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(...c); mesh.rotation.y = rotY; this.root.add(mesh); this.signs.push(mesh);
    return mesh;
  }
  mural(seed, words, c, rotY, w = 4, h = 2) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), muralMaterial(seed, words)); mesh.position.set(...c); mesh.rotation.y = rotY; this.root.add(mesh); return mesh;
  }
  /** Luminária: corpo emissivo + luz pontual (limitada pelo preset). */
  lamp(c, { color = '#ffe7c4', intensity = 6, distance = 14, panel = [0.9, 0.06, 0.25], castShadow = false } = {}) {
    this.box([c[0], c[1], c[2]], panel, 'light_panel', { solid: false, castShadow: false });
    this.lights.push({ pos: c, color, intensity, distance, castShadow });
  }

  // ---------- props GLB ----------
  /**
   * Coloca um modelo do acervo. opts: { rotY, scale, fit: {h|w|l}: ajusta para dimensão alvo,
   * collide: true|'box', tint: { material: cor }, y }
   */
  prop(path, x, y, z, opts = {}) { this.props.push({ path, x, y, z, ...opts }); }
  instances(key, geo, mat, matrix) {
    if (!this._inst) this._inst = new Map();
    if (!this._inst.has(key)) this._inst.set(key, { geo, mat, mats: [] });
    this._inst.get(key).mats.push(matrix);
  }

  // ---------- jogabilidade ----------
  spawn(team, x, y, z, yaw = 0) { (this.spawns[team] ??= []).push({ pos: new THREE.Vector3(x, y, z), yaw }); }
  zone(name, min, max, extra = {}) { const z = { name, box: new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), ...extra }; this.zones[name] = z; return z; }
  site(id, min, max, center) { this.sites[id] = { id, box: new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), center: new THREE.Vector3(...(center ?? [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2])) }; }
  buyzone(team, min, max) { this.buyzones[team] = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)); }
  callout(name, min, max) { this.callouts.push({ name, box: new THREE.Box3(new THREE.Vector3(min[0], -50, min[1]), new THREE.Vector3(max[0], 100, max[1])) }); }
  /** Ponto tático para a IA: tipo defend|postplant|choke|hide|snipe, site, look. */
  tactic(type, x, y, z, extra = {}) { this.tactics.push({ type, pos: new THREE.Vector3(x, y, z), ...extra }); }
  point(name, x, y, z, extra = {}) { this.points[name] = { name, pos: new THREE.Vector3(x, y, z), ...extra }; }
  killVolume(min, max) { this.killVolumes.push(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))); }
  ambient(sound, x, y, z, { volume = 0.5, radius = 25 } = {}) { this.ambientSounds.push({ sound, pos: new THREE.Vector3(x, y, z), volume, radius }); }

  // ---------- finalização ----------
  async finish(onProgress) {
    // props
    const uniq = [...new Set(this.props.map(p => p.path))];
    await Promise.allSettled(uniq.map(p => Assets.model(p)));
    onProgress?.(0.5);
    const groups = new Map();
    for (const p of this.props) {
      const g = await Assets.model(p.path).catch(() => null); if (!g) continue;
      const src = g.scene; src.updateMatrixWorld(true);
      if (!src.userData.bbox) src.userData.bbox = new THREE.Box3().setFromObject(src);
      const bb = src.userData.bbox; const size = bb.getSize(new THREE.Vector3());
      let sc = p.scale ?? 1;
      if (p.fit) { if (p.fit.h) sc = p.fit.h / size.y; else if (p.fit.l) sc = p.fit.l / Math.max(size.x, size.z); else if (p.fit.w) sc = p.fit.w / size.x; }
      const scale = typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : new THREE.Vector3(...sc);
      const yOff = p.ground === false ? 0 : -bb.min.y * scale.y;
      const placement = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + yOff, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rotX ?? 0, p.rotY ?? 0, p.rotZ ?? 0)), scale);
      let skinned = false; src.traverse(o => { if (o.isSkinnedMesh) skinned = true; });
      if (skinned) { // modelos com rig não podem ser instanciados: clone completo
        const obj = SkeletonUtils.clone(src); obj.matrixAutoUpdate = false; obj.matrix.copy(placement); this.root.add(obj);
        obj.traverse(o => { if (o.isMesh) { o.castShadow = p.shadow !== false; o.receiveShadow = true; o.frustumCulled = false; } });
      }
      // instancia cada malha
      if (!skinned) src.traverse(o => {
        if (!o.isMesh) return;
        let mat = o.material;
        if (p.tint) {
          const tintMat = m => { const c = p.tint[m.name] ?? p.tint['*']; if (!c) return m; const k = p.path + m.name + c; if (!this._tints) this._tints = new Map(); if (!this._tints.has(k)) { const n = m.clone(); n.color = new THREE.Color(c); n.userData.shared = true; this._tints.set(k, n); } return this._tints.get(k); };
          mat = Array.isArray(mat) ? mat.map(tintMat) : tintMat(mat);
        }
        const key = o.uuid + ':' + (Array.isArray(mat) ? mat.map(m => m.uuid).join() : mat.uuid);
        if (!groups.has(key)) groups.set(key, { geo: o.geometry, mat, mats: [], shadow: p.shadow ?? !!p.collide });
        groups.get(key).mats.push(placement.clone().multiply(o.matrixWorld));
      });
      if (p.collide) {
        const box = bb.clone(); const geo = new THREE.BoxGeometry(...box.getSize(new THREE.Vector3()).toArray()); geo.translate(...box.getCenter(new THREE.Vector3()).toArray());
        if (p.collideShrink) geo.scale(p.collideShrink, 1, p.collideShrink);
        geo.applyMatrix4(placement); this.addCollider(geo, p.surf ?? 'metal');
      }
    }
    for (const [, g] of groups) {
      const im = new THREE.InstancedMesh(g.geo, g.mat, g.mats.length);
      g.mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = g.shadow; im.receiveShadow = true; im.computeBoundingSphere();
      this.root.add(im);
    }
    if (this._inst) for (const [, g] of this._inst) { const im = new THREE.InstancedMesh(g.geo, g.mat, g.mats.length); g.mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.root.add(im); }
    onProgress?.(0.7);
    // geometria estática agrupada por material
    for (const [name, { mat, geos, shadow }] of this.byMat) {
      for (const g of geos) { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); }
      const merged = mergeGeometries(geos, false); if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat); mesh.name = 'static:' + name; mesh.castShadow = shadow && !mat.transparent; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }
    // vidros quebráveis: uma única malha (um draw call); ao quebrar, os vértices do painel colapsam
    if (this.breakables.length) {
      const panes = this.breakables; let start = 0;
      const geos = panes.map(bk => { const g = bk.geo.index ? bk.geo.toNonIndexed() : bk.geo; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); bk.range = [start, g.attributes.position.count]; start += g.attributes.position.count; return g; });
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, getMaterial('glass')); mesh.renderOrder = 2; mesh.name = 'glass'; this.root.add(mesh);
      const pos = merged.attributes.position;
      for (const bk of panes) bk.mesh = { set visible(v) { if (v) return; const [s0, n] = bk.range; for (let i = s0; i < s0 + n; i++) pos.setXYZ(i, pos.getX(s0), pos.getY(s0), pos.getZ(s0)); pos.needsUpdate = true; } };
    }
    // colisão
    const colGeo = mergeGeometries(this.colliders, false);
    this.world = new CollisionWorld(colGeo);
    this.world.dynamic = this.breakables;
    onProgress?.(0.85);
    return this;
  }
  /** Geometria para o navmesh (somente sólidos). */
  navMeshSource() { return this.world.mesh; }
}
