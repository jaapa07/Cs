// ESTAÇÃO LUZ DO NORTE (fictícia) — estação ferroviária com saguão, três plataformas, trens parados e túnel de manobra.
import { seatRow, colliderBox } from './helpers.js';
const P = 'models/props/', V = 'models/vehicles/';

export default {
  id: 'estacao', name: 'Estação Luz do Norte', subtitle: 'Estação ferroviária central (fictícia)', modes: ['campanha'], seed: 53,
  outer: [{ mat: 'dirt', y: -1.26 }],
  sky: { hdri: 'sunset_industrial', elevation: 18, azimuth: 260, turbidity: 7, rayleigh: 2.4, fog: '#b9b2a8', fogDensity: 0.008, sunColor: '#ffcf9a', sunIntensity: 2.4, hemi: 0.7 },
  ambience: 'station', radarCut: 6, preview: { pos: [-24, 12, 28], look: [24, 0, -6] },
  build(b) {
    const R = b.rng;
    b.boundary(-56, -34, 70, 34, 30);
    b.floor(-56, -34, 70, 34, -1.2, 'dirt', 0.5);
    // saguão (oeste)
    b.floor(-56, -30, -30, 30, 0, 'terrazzo', 1.2);
    b.wall(-56, -30, -56, 30, 10, 'brick', { t: 0.5, openings: [{ at: 30, w: 5, h: 4 }] });
    b.wall(-56, 30, -30, 30, 10, 'brick', { t: 0.5, openings: [{ at: 13, w: 3, h: 3 }] }); b.wall(-30, -30, -56, -30, 10, 'brick', { t: 0.5 });
    b.wall(-30, 30, -30, -30, 10, 'brick', { t: 0.5, openings: [{ at: 6, w: 6, h: 4.5 }, { at: 20, w: 6, h: 4.5 }, { at: 34, w: 6, h: 4.5 }, { at: 50, w: 6, h: 4.5 }] });
    b.floor(-56, -30, -30, 30, 10.4, 'painted_white', 0.4);
    for (let z = -24; z <= 24; z += 8) for (const x of [-48, -38]) b.box([x, 5, z], [0.8, 10, 0.8], 'painted_white', {});
    for (let z = -24; z <= 24; z += 12) b.lamp([-43, 9.8, z], { intensity: 7, distance: 18, color: '#ffe6c0' });
    for (const z of [-20, -8, 8, 20]) { b.box([-54, 1.2, z], [2, 2.4, 6], 'wood_dark', {}); b.sign('BILHETERIA', [-52.9, 2.8, z], Math.PI / 2, 3, 0.5, { bg: '#5a2e14', fg: '#ffe2b0' }); }
    for (const z of [-14, 0, 14]) seatRow(b, -42, 0, z, 6, Math.PI / 2);
    b.sign('ESTAÇÃO LUZ DO NORTE', [-43, 8, 29.7], Math.PI, 10, 1.4, { bg: '#123a2c', fg: '#f5e6b8', border: '#f5e6b8' });
    b.sign('PARTIDAS\nLINHA 2  PLAT. 2  14:32\nLINHA 7  PLAT. 3  SUSPENSO', [-30.4, 6, 0], -Math.PI / 2, 6, 2.4, { bg: '#0b0f14', fg: '#ffd23a', font: 'bold 34px monospace', w: 768, h: 300 });
    // plataformas e vias
    const plats = [[-30, 58, -24, -18], [-30, 58, -4, 4], [-30, 58, 18, 24]];
    plats.forEach(([x0, x1, z0, z1], i) => {
      b.aabb([x0, -1.2, z0], [x1, 0, z1], 'concrete', {});
      b.box([(x0 + x1) / 2, 0.01, z0 + 0.4], [x1 - x0, 0.02, 0.4], 'hazard', { solid: false }); b.box([(x0 + x1) / 2, 0.01, z1 - 0.4], [x1 - x0, 0.02, 0.4], 'hazard', { solid: false });
      for (let x = x0 + 6; x < x1; x += 12) { b.box([x, 3, (z0 + z1) / 2], [0.4, 6, 0.4], 'metal_dark', {}); seatRow(b, x + 3, 0, (z0 + z1) / 2, 4, 0); }
      b.box([(x0 + x1) / 2, 6.2, (z0 + z1) / 2], [x1 - x0, 0.25, z1 - z0 + 2], 'corrugated_grey', {});
      for (let x = x0 + 4; x < x1; x += 10) b.lamp([x, 5.9, (z0 + z1) / 2], { intensity: 4, distance: 12 });
      b.sign(`PLATAFORMA ${i + 1}`, [x0 + 8, 4.5, (z0 + z1) / 2 + 0.25], 0, 3, 0.6, { bg: '#123a2c', fg: '#f5e6b8' });
    });
    for (const z of [-11, 11, 29, -29]) { if (Math.abs(z) > 28) continue; b.box([14, -1.05, z], [88, 0.1, 2.2], 'wood_dark', { solid: false }); for (const dz of [-0.75, 0.75]) b.box([14, -0.95, z + dz], [88, 0.12, 0.08], 'metal_plate', { solid: false }); }
    for (const z of [-11, 11]) for (let x = -28; x < 58; x += 3.5) b.box([x, -1.1, z], [0.25, 0.1, 2.6], 'wood_dark', { solid: false });
    // trens parados
    b.prop(V + 'tr_highspeed_front.glb', 40, -1.1, 11, { rotY: 0, fit: { l: 20 }, collide: true });
    b.prop(V + 'tr_highspeed_wagon.glb', 18, -1.1, 11, { rotY: 0, fit: { l: 20 }, collide: true });
    b.prop(V + 'tr_cargotrain_front.glb', 0, -1.1, -11, { rotY: Math.PI, fit: { l: 17 }, collide: true });
    b.prop(V + 'tr_cargotrain_container.glb', 20, -1.1, -11, { rotY: Math.PI, fit: { l: 16 }, collide: true });
    // passarela sobre as vias
    b.catwalk(20, -24, 24, 24, 5, { rails: 'both' });
    b.stairs(22, 0, -18, 3.4, 5, 5, '-z', 'metal_plate', { rail: 'metal_dark' }); b.stairs(22, 0, 18, 3.4, 5, 5, '+z', 'metal_plate', { rail: 'metal_dark' });
    b.stairs(26, 0, 4, 2.6, 4.8, 5, '+x', 'metal_plate', { rail: 'metal_dark' });
    // túnel de manobra (leste)
    b.floor(58, -30, 70, 30, -1.2, 'concrete_dark', 0.2);
    b.wall(58, -30, 58, 30, 8, 'brick', { t: 0.6, openings: [{ at: 19, w: 4.5, h: 5 }, { at: 41, w: 4.5, h: 5 }] });
    b.floor(58, -30, 70, 30, 7, 'brick', 1);
    for (let z = -24; z <= 24; z += 8) b.lamp([64, 5.6, z], { color: '#ffb36a', intensity: 4, distance: 10, panel: [0.4, 0.1, 0.4] });
    b.box([64, -0.6, 0], [10, 1.2, 0.6], 'concrete', {});
    for (let i = 0; i < 4; i++) b.barrel(66 + (i % 2) * 0.7, -1.2, -20 + i * 0.7, '#3f6b43');
    b.crate(61, -1.2, 18, 1.2, 0.3); b.crate(61, -1.2, 19.3, 1.0, 0.1);
    b.sign('TÚNEL DE MANOBRA — ACESSO PROIBIDO', [58.4, 5.6, -11], Math.PI / 2, 4.5, 0.6, { bg: '#7a1f1a' });
    // cargas explosivas (posições do objetivo) e pontos
    b.spawn('player', -50, 0.05, 0, -Math.PI / 2); b.spawn('squad', -51, 0.05, 2, -Math.PI / 2); b.spawn('squad', -51, 0.05, -2, -Math.PI / 2); b.spawn('squad', -52, 0.05, 0, -Math.PI / 2);
    b.spawn('FT', -50, 0.05, 0, -Math.PI / 2); b.spawn('FFA', 0, 0, 0);
    b.point('saguao', -43, 0, 0); b.point('bomba1', 44, 0, 0.6); b.point('bomba2', 66, -1.2, 6);
    ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'].forEach((n, i) => b.point(n, [-10, 6, 30, 50, 22, 40, 64, 66][i], [0, 0, 0, 0, 5, 0, -1.2, -1.2][i], [-21, 0, 21, -2, 0, -21, -12, 14][i]));
    b.zone('plataformas', [-30, -2, -26], [58, 6, 26]); b.zone('tunel', [58, -2, -30], [70, 6, 30]); b.zone('saguao', [-56, -1, -30], [-30, 8, 30]);
    b.callout('Saguão', [-56, -30], [-30, 30]); b.callout('Plataforma 1', [-30, -26], [58, -16]); b.callout('Plataforma 2', [-30, -6], [58, 6]); b.callout('Plataforma 3', [-30, 16], [58, 26]); b.callout('Túnel', [58, -30], [70, 30]); b.callout('Vias', [-30, -16], [58, 16]);
    b.ambient('hum', -43, 5, 0, { volume: 0.2, radius: 20 }); b.ambient('drip', 64, 2, 0, { volume: 0.3, radius: 12 });
    void R; void colliderBox;
  },
};
