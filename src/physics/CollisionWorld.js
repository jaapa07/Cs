import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { SURFACES } from '../render/Materials.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const _box = new THREE.Box3(), _seg = new THREE.Line3(), _tri = new THREE.Vector3(), _cap = new THREE.Vector3(), _vec = new THREE.Vector3(), _delta = new THREE.Vector3();
const _ray = new THREE.Ray(), _inv = new THREE.Matrix4();

/**
 * Mundo de colisão estático: toda a geometria sólida do mapa unificada em um único BVH.
 * Cada vértice carrega o id da superfície (concreto, metal...) para passos, impactos e penetração.
 */
export class CollisionWorld {
  constructor(geometry) {
    this.geometry = geometry;
    this.bvh = new MeshBVH(geometry, { maxLeafSize: 8 });
    geometry.boundsTree = this.bvh;
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ wireframe: true, visible: false }));
    this.mesh.name = 'collision';
    this.surf = geometry.getAttribute('surf');
    this.index = geometry.index;
    this.dynamic = []; // caixas dinâmicas (portas) { box: Box3, surf, enabled }
    this.bounds = new THREE.Box3(); geometry.computeBoundingBox(); this.bounds.copy(geometry.boundingBox);
  }
  dispose() { this.geometry.disposeBoundsTree?.(); this.geometry.dispose(); }

  surfaceAt(faceIndex) {
    if (faceIndex == null || !this.surf) return 'concrete';
    const vi = this.index ? this.index.getX(faceIndex * 3) : faceIndex * 3;
    return SURFACES[Math.round(this.surf.getX(vi))] ?? 'concrete';
  }

  /** Raio contra o mundo. Retorna { point, normal, distance, surf } ou null. */
  raycast(origin, dir, far = 1000) {
    _ray.origin.copy(origin); _ray.direction.copy(dir);
    const hit = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, far);
    let best = hit && hit.distance <= far ? { point: hit.point.clone(), normal: hit.face.normal.clone(), distance: hit.distance, surf: this.surfaceAt(hit.faceIndex), faceIndex: hit.faceIndex } : null;
    for (const d of this.dynamic) {
      if (!d.enabled) continue;
      const p = _ray.intersectBox(d.box, _vec);
      if (p) { const dist = p.distanceTo(origin); if (dist <= far && (!best || dist < best.distance)) best = { point: p.clone(), normal: boxNormal(d.box, p), distance: dist, surf: d.surf || 'wood', dynamic: d }; }
    }
    return best;
  }
  /** Todos os cruzamentos (para penetração de paredes). */
  raycastAll(origin, dir, far = 1000) {
    _ray.origin.copy(origin); _ray.direction.copy(dir);
    const hits = this.bvh.raycast(_ray, THREE.DoubleSide, 0, far).map(h => ({ point: h.point, normal: h.face.normal, distance: h.distance, surf: this.surfaceAt(h.faceIndex) }));
    hits.sort((a, b) => a.distance - b.distance);
    return hits;
  }
  /** Linha de visão livre entre dois pontos. */
  visible(a, b) {
    _delta.subVectors(b, a); const len = _delta.length(); if (len < 1e-4) return true;
    _delta.divideScalar(len);
    return !this.raycast(a, _delta, len - 0.05);
  }
  groundHeight(x, z, fromY = 200) {
    const h = this.raycast(new THREE.Vector3(x, fromY, z), new THREE.Vector3(0, -1, 0), fromY + 50);
    return h ? h.point.y : null;
  }

  /**
   * Move uma cápsula (segmento vertical de raio r) resolvendo penetrações contra o BVH.
   * pos é a base (pés). Retorna { onGround, normal }.
   */
  collideCapsule(pos, radius, height, velocity) {
    const start = _seg.start.set(pos.x, pos.y + radius, pos.z);
    const end = _seg.end.set(pos.x, pos.y + height - radius, pos.z);
    _box.makeEmpty(); _box.expandByPoint(start); _box.expandByPoint(end); _box.min.addScalar(-radius); _box.max.addScalar(radius);
    let onGround = false; const groundNormal = new THREE.Vector3(0, 1, 0);
    const pushes = [];
    this.bvh.shapecast({
      intersectsBounds: b => b.intersectsBox(_box),
      intersectsTriangle: tri => {
        const d = tri.closestPointToSegment(_seg, _tri, _cap);
        if (d < radius) {
          const depth = radius - d; const dir = _cap.clone().sub(_tri).normalize();
          if (!Number.isFinite(dir.x) || dir.lengthSq() < 0.5) { tri.getNormal(dir); }
          _seg.start.addScaledVector(dir, depth); _seg.end.addScaledVector(dir, depth);
          pushes.push(dir);
        }
      },
    });
    for (const d of this.dynamic) {
      if (!d.enabled) continue;
      const cl = d.box.clampPoint(_vec.set(pos.x, THREE.MathUtils.clamp(d.box.getCenter(_cap).y, _seg.start.y, _seg.end.y), pos.z), new THREE.Vector3());
      const axis = new THREE.Vector3(_seg.start.x, cl.y, _seg.start.z); const dist = axis.distanceTo(cl);
      if (dist < radius && cl.y > pos.y + 0.3) { const dir = axis.sub(cl).setY(0).normalize(); if (dir.lengthSq() > 0) { _seg.start.addScaledVector(dir, radius - dist); _seg.end.addScaledVector(dir, radius - dist); pushes.push(dir); } }
    }
    const newPos = _vec.set(_seg.start.x, _seg.start.y - radius, _seg.start.z);
    const corr = newPos.clone().sub(pos);
    for (const n of pushes) {
      if (n.y > 0.55) { onGround = true; groundNormal.copy(n); }
      const vn = velocity.dot(n); if (vn < 0) velocity.addScaledVector(n, -vn);
    }
    if (corr.y > 0 && velocity.y < 0 && onGround) velocity.y = 0;
    pos.copy(newPos);
    return { onGround, normal: groundNormal };
  }
}

function boxNormal(box, p) {
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); const d = p.clone().sub(c);
  const ax = Math.abs(d.x / s.x), ay = Math.abs(d.y / s.y), az = Math.abs(d.z / s.z);
  if (ax > ay && ax > az) return new THREE.Vector3(Math.sign(d.x), 0, 0);
  if (ay > az) return new THREE.Vector3(0, Math.sign(d.y), 0);
  return new THREE.Vector3(0, 0, Math.sign(d.z));
}
