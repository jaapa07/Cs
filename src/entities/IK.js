import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _ab = new THREE.Vector3(), _cb = new THREE.Vector3(), _ax = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion();

/** Aplica uma rotação em espaço de mundo a um osso (preserva a hierarquia). */
export function rotateBoneWorld(bone, q) {
  bone.parent.getWorldQuaternion(_pq);
  _wq.copy(_pq).multiply(bone.quaternion);
  _wq.premultiply(q);
  bone.quaternion.copy(_pq.invert().multiply(_wq));
  bone.updateMatrixWorld(true);
}

/** IK analítico de dois ossos (braço/perna) com vetor de polo. */
export function solveTwoBone(upper, lower, end, target, pole, weight = 1) {
  if (weight <= 0) return;
  upper.getWorldPosition(_a); lower.getWorldPosition(_b); end.getWorldPosition(_c);
  const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
  const tgt = _ax.copy(target); if (weight < 1) { tgt.lerpVectors(_c, target, weight); }
  const T = tgt.clone();
  const d = THREE.MathUtils.clamp(_a.distanceTo(T), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  // 1) ângulo do cotovelo
  _ab.subVectors(_a, _b).normalize(); _cb.subVectors(_c, _b).normalize();
  const cur = Math.acos(THREE.MathUtils.clamp(_ab.dot(_cb), -1, 1));
  const want = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  const axis = new THREE.Vector3().crossVectors(_ab, _cb);
  if (axis.lengthSq() < 1e-8) axis.subVectors(pole, _b).cross(_ab);
  axis.normalize();
  if (axis.lengthSq() > 0.5) { _q.setFromAxisAngle(axis, want - cur); rotateBoneWorld(lower, _q); }
  // 2) aponta a cadeia para o alvo
  end.getWorldPosition(_c); upper.getWorldPosition(_a);
  const from = _c.clone().sub(_a).normalize(), to = T.clone().sub(_a).normalize();
  _q.setFromUnitVectors(from, to); rotateBoneWorld(upper, _q);
  // 3) gira em torno do eixo ombro→alvo para levar o cotovelo ao polo
  if (pole) {
    lower.getWorldPosition(_b); upper.getWorldPosition(_a);
    const n = to; const pb = _b.clone().sub(_a); pb.addScaledVector(n, -pb.dot(n));
    const pp = pole.clone().sub(_a); pp.addScaledVector(n, -pp.dot(n));
    if (pb.lengthSq() > 1e-6 && pp.lengthSq() > 1e-6) {
      pb.normalize(); pp.normalize();
      let ang = Math.acos(THREE.MathUtils.clamp(pb.dot(pp), -1, 1)); if (new THREE.Vector3().crossVectors(pb, pp).dot(n) < 0) ang = -ang;
      _q.setFromAxisAngle(n, ang); rotateBoneWorld(upper, _q);
    }
  }
}

/** Interseção raio × cápsula (segmento a-b, raio r). Retorna distância ou -1. */
export function rayCapsule(ro, rd, a, b, r) {
  const ba = _ab.subVectors(b, a), oa = _cb.subVectors(ro, a);
  const baba = ba.dot(ba), bard = ba.dot(rd), baoa = ba.dot(oa), rdoa = rd.dot(oa), oaoa = oa.dot(oa);
  const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba;
  const h = B * B - A * C;
  if (h >= 0) {
    const t = (-B - Math.sqrt(h)) / A; const y = baoa + t * bard;
    if (y > 0 && y < baba && t > 0) return t;
    const oc = y <= 0 ? oa : _ax.subVectors(ro, b);
    const b2 = rd.dot(oc), c2 = oc.dot(oc) - r * r, h2 = b2 * b2 - c2;
    if (h2 > 0) { const t2 = -b2 - Math.sqrt(h2); if (t2 > 0) return t2; }
  }
  return -1;
}
