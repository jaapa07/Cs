// PORTO DE ITAQUARA (fictício) — cais com pilhas de contêineres, guindastes, Armazém 7 e o cargueiro "Estrela do Sul".
// Usado nas missões 1 (dia) e 2 (noite).
import { fence, colliderBox } from './helpers.js';
const P = 'models/props/', V = 'models/vehicles/';
const CC = ['container_red', 'container_blue', 'container_green', 'container_orange', 'container_white'];

export function buildPorto(b, night = false) {
  const R = b.rng; const cc = () => CC[Math.floor(R() * CC.length)];
  b.boundary(-62, -40, 62, 40, 30);
  b.floor(-62, -40, 62, 28, 0, 'concrete', 0.5);
  b.floor(-62, 28, 62, 40, -3, 'concrete_dark', 0.3); // fundo do canal (fora do alcance)
  b.killVolume([-62, -6, 28.5], [62, -1.2, 40]);
  b.aabb([-62, -6, 30], [62, -1.4, 40], 'water', { solid: false });
  b.box([0, -0.4, 28.2], [124, 0.8, 0.5], 'concrete_dark', {}); // borda do cais
  for (let x = -60; x <= 60; x += 6) { b.box([x, 0.25, 28], [0.5, 0.5, 0.5], 'metal_rust', { solid: false }); } // cabeços de amarração
  b.floor(-62, 16, 62, 26, 0.01, 'asphalt', 0.02, { solid: false });
  for (let x = -58; x < 62; x += 7) b.box([x, 0.02, 21], [3.5, 0.01, 0.2], 'hazard', { solid: false });
  b.wall(-62, -40, 62, -40, 5, 'concrete_wall', { t: 0.5 }); b.wall(-62, 28, -62, -40, 5, 'concrete_wall', { t: 0.5, openings: [{ at: 8, w: 8, h: 4.5 }] }); b.wall(62, -40, 62, 28, 5, 'concrete_wall', { t: 0.5 });
  // pilhas de contêineres formando corredores
  const stacks = [[-44, -26, 0], [-44, -10, 0], [-30, -26, 0], [-30, -6, Math.PI / 2], [-18, 6, 0], [-6, 6, 0], [6, 10, 0], [-46, 8, Math.PI / 2], [32, -30, 0], [44, -30, 0], [44, -14, 0], [50, 4, Math.PI / 2], [30, 6, 0]];
  stacks.forEach(([x, z, r], i) => { const h = 1 + Math.floor(R() * 3); for (let k = 0; k < h; k++) b.container(x + (R() - 0.5) * 0.3, k * 2.6, z, r + (R() - 0.5) * 0.04, cc(), { long: i % 3 === 0 }); });
  // guindastes de pórtico
  for (const x of [-20, 20]) {
    for (const z of [16, 27]) for (const dx of [-5, 5]) b.box([x + dx, 9, z], [0.8, 18, 0.8], 'hazard', {});
    b.box([x, 18.5, 21.5], [11, 1.2, 12], 'container_orange', { solid: false }); b.box([x, 19.5, 30], [2, 1, 28], 'metal_dark', { solid: false });
    b.box([x, 17, 21.5], [3, 2.5, 3], 'painted_white', { solid: false });
  }
  // Armazém 7
  const ax0 = 4, ax1 = 34, az0 = -28, az1 = -8;
  b.floor(ax0, az0, ax1, az1, 0.03, 'concrete_dark', 0.05);
  b.wall(ax0, az1, ax1, az1, 8, 'corrugated_blue', { t: 0.3, openings: [{ at: 6, w: 5, h: 4.5 }, { at: 22, w: 2, h: 2.2 }] });
  b.wall(ax1, az0, ax0, az0, 8, 'corrugated_blue', { t: 0.3, openings: [{ at: 15, w: 2, h: 2.2 }] });
  b.wall(ax0, az0, ax0, az1, 8, 'corrugated_blue', { t: 0.3, openings: [{ at: 10, w: 1.8, h: 2.2 }] });
  b.wall(ax1, az1, ax1, az0, 8, 'corrugated_blue', { t: 0.3 });
  b.floor(ax0, az0, ax1, az1, 8.3, 'corrugated_grey', 0.3);
  for (let x = ax0 + 4; x < ax1; x += 7) b.lamp([x, 7.6, -18], { intensity: night ? 7 : 4, distance: 16, color: night ? '#ffd6a0' : '#fff2d8' });
  b.sign('ARMAZÉM 7', [19, 6.4, -7.8], 0, 4, 1, { bg: '#1f3b57' });
  // escritório (mezanino) dentro do armazém
  b.floor(ax1 - 9, az0 + 0.2, ax1 - 0.2, az0 + 8, 3.2, 'concrete', 0.2);
  b.wall(ax1 - 9, az0 + 8, ax1 - 0.2, az0 + 8, 2.8, 'painted_white', { t: 0.15, y0: 3.2, openings: [{ at: 2, w: 1, h: 2.1 }, { at: 6, w: 2.4, h: 1, sill: 1, glass: true, frame: 'metal_dark' }] });
  b.wall(ax1 - 9, az0 + 0.2, ax1 - 9, az0 + 8, 2.8, 'painted_white', { t: 0.15, y0: 3.2 });
  b.stairs(ax1 - 11.5, 0, az0 + 12, 2.2, 5.5, 3.2, '-z', 'metal_plate', { rail: 'metal_dark' });
  b.floor(ax1 - 12.6, az0 + 6.4, ax1 - 9, az0 + 8, 3.2, 'grating', 0.06);
  b.prop(P + 'kn_desk.glb', ax1 - 4, 3.2, az0 + 3, { fit: { h: 0.8 }, collide: true, surf: 'wood' });
  b.prop(P + 'kn_computerscreen.glb', ax1 - 4.4, 4.0, az0 + 3, { fit: { h: 0.45 } });
  b.prop(P + 'kn_chairdesk.glb', ax1 - 4, 3.2, az0 + 4.4, { fit: { h: 1 }, rotY: Math.PI });
  b.prop(P + 'kn_bookcaseopen.glb', ax1 - 1, 3.2, az0 + 5, { fit: { h: 2 }, rotY: -Math.PI / 2, collide: true, surf: 'wood' });
  for (let i = 0; i < 10; i++) b.crate(ax0 + 3 + (i % 5) * 4 + R(), 0.03, az0 + 4 + Math.floor(i / 5) * 9 + R() * 2, 1.2, R());
  b.container(ax0 + 8, 0.03, az0 + 14, 0, 'container_white');
  b.prop(V + 'car_suv.glb', -8, 0, -20, { rotY: 1.2, fit: { l: 4.6 }, collide: true, tint: { '*': '#2b2d30' } });
  b.prop(V + 'tr_cargotrain_wagon.glb', -38, 0, -36, { rotY: 0, fit: { l: 14 }, collide: true });
  // cargueiro Estrela do Sul (casco + convés + passarela)
  const sx = 34, sz = 46;
  b.box([sx, 2, sz], [60, 10, 14], 'container_blue', { solid: false });
  b.box([sx, 7.2, sz], [60, 0.4, 14], 'metal_plate', {});
  b.box([sx + 24, 13, sz], [10, 11, 12], 'painted_white', {});
  for (let i = 0; i < 5; i++) b.container(sx - 22 + i * 7, 7.4, sz - 2, Math.PI / 2, cc());
  b.ramp(40, 0.2, 28.3, 2.2, 11, 7.2, '+z', 'metal_plate');
  b.box([40, 0.6, 30.5], [3, 1.2, 4.6], 'metal_dark', { solid: false });
  b.sign('ESTRELA DO SUL · PANAMÁ', [sx - 12, 4, sz - 7.05], Math.PI, 10, 1.6, { bg: '#2f5d86', fg: '#ffffff', border: null });
  // iluminação/ambiente
  for (const [x, z] of [[-50, 22], [-25, 12], [0, 22], [25, 12], [50, 22], [-50, -18], [0, -34], [44, -22]]) { b.prop(P + 'cp_light_street_2.glb', x, 0, z, { fit: { h: 7 } }); if (night) b.lights.push({ pos: [x, 6.6, z], color: '#ffc27a', intensity: 10, distance: 22 }); }
  b.prop(P + 'sv_tent.glb', -54, 0, -32, { fit: { l: 4 }, collide: true });
  fence(b, -62, -2, -50, -2, 2.5);
  b.ambient('sea', 0, 0, 34, { volume: 0.5, radius: 40 }); b.ambient('hum', 19, 4, -18, { volume: 0.2, radius: 14 });
  // pontos para a campanha
  b.spawn('player', -58, 0.05, 20, -Math.PI / 2); b.spawn('squad', -59, 0.05, 23, -Math.PI / 2); b.spawn('squad', -60, 0.05, 18, -Math.PI / 2); b.spawn('squad', -61, 0.05, 21, -Math.PI / 2);
  b.spawn('FT', -58, 0.05, 20, -Math.PI / 2); b.spawn('FFA', 0, 0, 0);
  b.point('portao', -56, 0, 20); b.point('patio', -30, 0, 16); b.point('armazem_porta', 10, 0, -6); b.point('escritorio', ax1 - 4, 3.2, az0 + 2.2); b.point('manifesto', ax1 - 4, 4.0, az0 + 3);
  b.point('cais', 30, 0, 22); b.point('rampa_navio', 40, 0, 26); b.point('conves', 30, 7.6, 44); b.point('rastreador', 27, 7.6, 46); b.point('extracao', 58, 0, -36);
  ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'].forEach((n, i) => b.point(n, [-36, -24, -12, 0, 12, 24][i], 0, [14, -18, 0, -2, 20, -2][i]));
  ['w1', 'w2', 'w3', 'w4', 'w5'].forEach((n, i) => b.point(n, [10, 16, 26, 30, 14][i], 0, [-24, -12, -24, -14, -18][i]));
  ['s1', 's2', 's3', 's4', 's5', 's6'].forEach((n, i) => b.point(n, [22, 34, 44, 46, 18, 38][i], i > 3 ? 7.6 : 0, [18, 12, 20, 8, 44, 45][i]));
  b.zone('armazem', [ax0, -1, az0], [ax1, 8, az1]); b.zone('escritorio', [ax1 - 9, 2.5, az0], [ax1, 7, az0 + 8]); b.zone('cais', [10, -1, 12], [62, 6, 28]); b.zone('navio', [4, 6, 38], [64, 14, 54]); b.zone('extracao', [52, -1, -40], [62, 6, -30]);
  b.zone('patio', [-50, -1, 0], [-10, 6, 28]);
  b.callout('Portão Oeste', [-62, 10], [-50, 28]); b.callout('Pátio de Contêineres', [-50, -40], [0, 28]); b.callout('Armazém 7', [4, -28], [34, -8]); b.callout('Cais', [0, 10], [62, 28]); b.callout('Cargueiro', [0, 28], [64, 60]); b.callout('Saída Leste', [34, -40], [62, -8]);
  colliderBox(b, [sx, 2, sz], [60, 10, 14], 'metal');
}

export default {
  id: 'porto', name: 'Porto de Itaquara', subtitle: 'Terminal de contêineres — litoral sul (fictício)', modes: ['campanha'], seed: 41,
  outer: [{ mat: 'concrete_dark', y: -0.06, z1: 28 }, { mat: 'water', y: -1.42, z0: 40 }, { mat: 'water', y: -1.42, x1: -62, z0: 28, z1: 40 }, { mat: 'water', y: -1.42, x0: 62, z0: 28, z1: 40 }],
  sky: { hdri: 'day_partly_cloudy', elevation: 32, azimuth: 140, turbidity: 6, rayleigh: 1.8, fog: '#c9d3d8', fogDensity: 0.006, sunColor: '#fff1dc', sunIntensity: 2.8, hemi: 0.8 },
  ambience: 'port', radarCut: 7.5, preview: { pos: [-56, 12, 30], look: [10, 0, -10] },
  build(b) { buildPorto(b, false); },
};
