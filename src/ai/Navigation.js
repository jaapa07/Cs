import * as THREE from 'three';
import { init as recastInit, NavMeshQuery } from 'recast-navigation';
import { threeToSoloNavMesh, NavMeshHelper } from '@recast-navigation/three';

let ready = null;
export const initRecast = () => (ready ??= recastInit());

/** Navmesh Recast/Detour gerado a partir da geometria de colisão do mapa. */
export class NavSystem {
  constructor(world) { this.world = world; this.navMesh = null; this.query = null; this.ok = false; this.half = { x: 1.5, y: 3, z: 1.5 }; }
  async build(mesh, cfg = {}) {
    try {
      await initRecast();
      const m = mesh.clone(); m.updateMatrixWorld(true);
      const geo = m.geometry.clone();
      if (!geo.index) { const n = geo.attributes.position.count; const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; geo.setIndex(new THREE.BufferAttribute(idx, 1)); }
      m.geometry = geo;
      const cs = cfg.cs ?? 0.22, ch = cfg.ch ?? 0.1;
      const { success, navMesh, error } = threeToSoloNavMesh([m], {
        cs, ch, walkableSlopeAngle: 46, walkableHeight: Math.ceil(1.75 / ch), walkableClimb: Math.floor(0.5 / ch), walkableRadius: Math.ceil(0.36 / cs),
        maxEdgeLen: 12 / cs, maxSimplificationError: 1.2, minRegionArea: 6, mergeRegionArea: 20, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1,
      });
      if (!success) throw new Error(error || 'falha no navmesh');
      this.navMesh = navMesh; this.query = new NavMeshQuery(navMesh); this.ok = true;
      geo.dispose();
    } catch (e) {
      console.warn('[Nav] navmesh indisponível, usando navegação direta:', e.message);
      this.ok = false;
    }
  }
  /** Caminho como lista de Vector3 (inclui destino). */
  path(from, to) {
    if (!this.ok) return [to.clone()];
    const r = this.query.computePath(from, to, { halfExtents: this.half, maxPathPolys: 512 });
    if (!r.success || !r.path?.length) {
      const c = this.closest(to); if (!c) return null;
      const r2 = this.query.computePath(from, c, { halfExtents: this.half });
      return r2.success && r2.path?.length ? r2.path.map(p => new THREE.Vector3(p.x, p.y, p.z)) : null;
    }
    return r.path.map(p => new THREE.Vector3(p.x, p.y, p.z));
  }
  closest(p) {
    if (!this.ok) return p.clone();
    const r = this.query.findClosestPoint(p, { halfExtents: { x: 4, y: 6, z: 4 } });
    return r.success ? new THREE.Vector3(r.point.x, r.point.y, r.point.z) : null;
  }
  random(near, radius) {
    if (!this.ok) return near ? near.clone().add(new THREE.Vector3((Math.random() - 0.5) * radius, 0, (Math.random() - 0.5) * radius)) : new THREE.Vector3();
    if (near) {
      const s = this.query.findClosestPoint(near, { halfExtents: { x: 4, y: 6, z: 4 } });
      if (s.success) { const r = this.query.findRandomPointAroundCircle(s.point, radius, {}); if (r.success) return new THREE.Vector3(r.randomPoint.x, r.randomPoint.y, r.randomPoint.z); }
    }
    const r = this.query.findRandomPoint(); return r.success ? new THREE.Vector3(r.randomPoint.x, r.randomPoint.y, r.randomPoint.z) : new THREE.Vector3();
  }
  debugMesh() { if (!this.ok) return null; const h = new NavMeshHelper(this.navMesh); h.material = new THREE.MeshBasicMaterial({ color: '#2ee6a6', transparent: true, opacity: 0.35, depthWrite: false }); h.mesh && (h.mesh.material = h.material); return h; }
  dispose() { try { this.query?.destroy?.(); this.navMesh?.destroy?.(); } catch { /* */ } }
}
