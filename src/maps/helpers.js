import * as THREE from 'three';
// Peças arquitetônicas reutilizáveis pelos mapas.
const P = 'models/props/';

/**
 * Casa de alvenaria com laje plana (estilo autoconstrução), portas/janelas, parapeito e caixa d'água.
 * doors/windows: { s|n|e|w: [at, ...] } distâncias ao longo da parede a partir do canto inicial.
 */
export function house(b, x0, z0, x1, z1, y, h, mat, { doors = {}, windows = {}, roof = true, parapet = true, tank = false, roofMat = 'concrete_dark', floorMat = 'tiles_small', floors = 1, rebar = false, antenna = false, ac = null, interior = true } = {}) {
  const sides = { s: [x0, z0, x1, z0], e: [x1, z0, x1, z1], n: [x1, z1, x0, z1], w: [x0, z1, x0, z0] };
  if (interior) b.floor(x0, z0, x1, z1, y + 0.02, floorMat, 0.06);
  for (let f = 0; f < floors; f++) {
    const fy = y + f * h;
    for (const [k, [a, c, d, e]] of Object.entries(sides)) {
      const ops = [];
      for (const at of (f === 0 ? doors[k] : []) ?? []) ops.push({ at, w: 1.0, h: 2.15, frame: 'wood_dark' });
      for (const at of (windows[k] ?? [])) ops.push({ at, w: 1.1, h: 1.0, sill: 1.1, frame: 'painted_white', glass: Math.random() < 0.4 });
      b.wall(a, c, d, e, h, mat, { t: 0.2, y0: fy, openings: ops.filter(o => o.at > 0.6 && o.at < Math.hypot(d - a, e - c) - 0.6) });
    }
    if (f < floors - 1 || roof) b.floor(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, fy + h + 0.2, roofMat, 0.2);
  }
  const top = y + floors * h + 0.2;
  if (roof && parapet) { for (const [, [a, c, d, e]] of Object.entries(sides)) b.wall(a, c, d, e, 0.8, mat, { t: 0.15, y0: top }); }
  if (tank) b.prop(P + 'cp_tank.glb', x0 + 1, top, z0 + 1, { fit: { h: 1.6 }, tint: { '*': '#2f6fa8' }, collide: true });
  if (rebar) for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.box([x, top + 0.9, z], [0.05, 1.8, 0.05], 'metal_rust', { solid: false });
  if (antenna) b.prop(P + 'cp_antenna_2.glb', x1 - 1, top, z1 - 1, { fit: { h: 0.9 } });
  if (ac) b.prop(P + 'cp_ac.glb', ac[0], ac[1], ac[2], { fit: { h: 0.6 }, rotY: ac[3] ?? 0 });
  return top;
}

/** Fachada decorativa: pilastras e faixa de base em parede longa. */
export function pilasters(b, x0, z0, x1, z1, h, every = 4, mat = 'concrete_dark') {
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0); const n = Math.floor(len / every);
  for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n); b.box([x0 + (x1 - x0) * t, h / 2, z0 + (z1 - z0) * t], [0.35, h, 0.45], mat, { rotY: -ang, solid: false }); }
  b.box([(x0 + x1) / 2, 0.4, (z0 + z1) / 2], [len, 0.8, 0.4], mat, { rotY: -ang, solid: false });
}

/** Cerca de alambrado (poste + tela). */
export function fence(b, x0, z0, x1, z1, h = 2.4) {
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0); const n = Math.max(1, Math.round(len / 2.5));
  b.box([(x0 + x1) / 2, h / 2, (z0 + z1) / 2], [len, h, 0.04], 'grating', { rotY: -ang, surf: 'metal', castShadow: false, tile: 0.6 });
  for (let i = 0; i <= n; i++) { const t = i / n; b.box([x0 + (x1 - x0) * t, h / 2, z0 + (z1 - z0) * t], [0.07, h, 0.07], 'metal_dark', { solid: false }); }
  b.box([(x0 + x1) / 2, h, (z0 + z1) / 2], [len, 0.05, 0.05], 'metal_dark', { rotY: -ang, solid: false });
}

/** Fileira de assentos de aeroporto/estação. */
export function seatRow(b, x, y, z, n, rotY = 0, color = 'painted_dark') {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  b.box([x, y + 0.22, z], [n * 0.6 * Math.abs(c) + 0.6 * Math.abs(s), 0.06, n * 0.6 * Math.abs(s) + 0.6 * Math.abs(c)], 'metal_dark', { solid: false });
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.6; const px = x + off * c, pz = z - off * s;
    b.box([px, y + 0.45, pz], [0.52, 0.08, 0.5], color, { rotY, solid: false });
    b.box([px + 0.24 * s, y + 0.75, pz + 0.24 * c], [0.52, 0.55, 0.06], color, { rotY, solid: false });
  }
  colliderBox(b, [x, y + 0.45, z], [n * 0.6 * Math.abs(c) + 0.6 * Math.abs(s), 0.9, n * 0.6 * Math.abs(s) + 0.6 * Math.abs(c)], 'metal');
}

/** Volume de colisão invisível. */
export function colliderBox(b, c, size, surf = 'concrete') { const g = new THREE.BoxGeometry(...size); g.translate(...c); b.addCollider(g, surf); }
