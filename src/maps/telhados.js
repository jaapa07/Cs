// TELHADOS DO CENTRO — prédios antigos ligados por pranchas sobre a Rua do Comércio (fictícia). Missão de cobertura com sniper.
import { house } from './helpers.js';
const P = 'models/props/', V = 'models/vehicles/', B = 'models/buildings/';

export default {
  id: 'telhados', name: 'Telhados do Centro', subtitle: 'Centro histórico de Itaquara (fictício)', modes: ['campanha'], seed: 61,
  outer: [{ mat: 'concrete', y: -0.06 }],
  sky: { hdri: 'dusk', elevation: 10, azimuth: 80, turbidity: 8, rayleigh: 2.6, fog: '#d4b49a', fogDensity: 0.007, sunColor: '#ffc68a', sunIntensity: 3.0, hemi: 0.65, hemiSky: '#ffd8b8', exposure: 0.95 },
  ambience: 'urban', radarCut: 22, preview: { pos: [-30, 24, 34], look: [6, 4, -16] },
  build(b) {
    const R = b.rng;
    b.boundary(-40, -60, 40, 40, 40);
    b.floor(-40, -60, 40, 40, 0, 'concrete', 0.5);
    b.floor(-6, -60, 6, 40, 0.02, 'asphalt', 0.03, { solid: false }); // Rua do Comércio
    for (let z = -56; z < 40; z += 7) b.box([0, 0.03, z], [0.2, 0.01, 3.5], 'painted_white', { solid: false });
    // prédios do jogador (oeste, altos e conectados)
    const tops = [];
    tops.push(house(b, -24, 2, -8, 16, 0, 3.4, 'plaster_amarelo', { floors: 4, windows: { e: [3, 7, 11], s: [4, 8, 12] }, doors: { e: [12] }, interior: false }));
    tops.push(house(b, -24, -14, -8, 0, 0, 3.4, 'plaster_rosa', { floors: 4, windows: { e: [3, 7, 11] }, interior: false }));
    tops.push(house(b, -24, -32, -8, -16, 0, 3.0, 'brick_raw', { floors: 4, windows: { e: [4, 8, 12] }, interior: false, tank: true }));
    // pranchas entre lajes
    b.floor(-17, 0, -15, 2, tops[0] + 0.05, 'wood', 0.08); b.floor(-17, -16, -15, -14, Math.max(tops[1], tops[2]) + 0.05, 'wood', 0.08);
    if (Math.abs(tops[1] - tops[2]) > 0.2) b.ramp(-16, tops[2], -16.5, 2, 2.5, tops[1] - tops[2], '+z', 'wood');
    b.prop(P + 'cp_antenna_1.glb', -20, tops[0], 12, { fit: { h: 3 } }); b.prop(P + 'cp_ac_stacked.glb', -12, tops[1], -10, { fit: { h: 1.2 }, collide: true });
    b.prop(P + 'sv_backpack.glb', -18, tops[0], 8, { fit: { h: 0.5 } }); b.crate(-21, tops[1], -4, 1.0, 0.3);
    // prédios do outro lado (leste) com janelas onde inimigos aparecem
    const east = [[8, 22, 18, 36, 'plaster_azul', 3], [8, 22, 0, 16, 'plaster_terracota', 3], [8, 22, -18, -2, 'plaster_branco', 4], [8, 22, -40, -20, 'plaster_verde', 3], [8, 22, -58, -42, 'brick_raw', 4]];
    for (const [x0, x1, z0, z1, m, f] of east) house(b, x0, z0, x1, z1, 0, 3.4, m, { floors: f, windows: { w: [3, 7, 11, 14].filter(v => v < z1 - z0 - 1) }, doors: { w: [(z1 - z0) / 2] }, interior: true, tank: R() < 0.5, antenna: R() < 0.5 });
    // fileira oeste baixa (rua)
    house(b, -24, -58, -8, -42, 0, 3.4, 'plaster_lilas', { floors: 2, windows: { e: [4, 10] }, doors: { e: [8] } });
    house(b, -24, 20, -8, 38, 0, 3.4, 'plaster_verde', { floors: 3, windows: { e: [4, 10, 14] }, doors: { e: [8] } });
    // rua: veículos, barricadas, postes
    b.prop(V + 'car_normalcar1.glb', 3.5, 0, 10, { rotY: 0.1, fit: { l: 4.4 }, collide: true });
    b.prop(V + 'pt_bus.glb', -3, 0, -24, { rotY: 0.05, fit: { l: 11 }, collide: true, tint: { '*': '#a8452c' } });
    b.prop(V + 'car_taxi.glb', 3, 0, -46, { rotY: 3.0, fit: { l: 4.4 }, collide: true });
    for (const z of [-6, -36, 26]) { b.box([2, 0.5, z], [3, 1, 0.5], 'concrete', {}); b.prop(V + 'pt_trafficcone.glb', -2, 0, z + 1, { fit: { h: 0.7 }, tint: { '*': '#ff6a1f' } }); }
    for (let z = -52; z < 40; z += 14) { b.prop(P + 'st_streetlight_single.glb', -6.5, 0, z, { fit: { h: 5 } }); b.prop(P + 'st_streetlight_single.glb', 6.5, 0, z + 7, { fit: { h: 5 } }); }
    b.sign('RUA DO COMÉRCIO', [-7.9, 3.4, -2], Math.PI / 2, 3, 0.5, { bg: '#1f3b57' });
    b.mural(9, ['ITAQUARA', 'CENTRO', 'VIVA'], [7.9, 3, 8], -Math.PI / 2, 6, 2.5);
    // horizonte
    const files = ['b_4story_mat', 'b_6story_stack_mat', 'b_4story_wide_2doors_roof_mat', 'b_3story_balcony_mat'];
    for (let i = 0; i < 14; i++) b.prop(B + files[i % 4] + '.glb', 34 + R() * 10, 0, -60 + i * 7.5, { fit: { h: 14 + R() * 8 }, rotY: -Math.PI / 2, tint: { '*': ['#d07a55', '#e8c25a', '#6aa0c8', '#f0ece2'][i % 4] }, shadow: false });
    // pontos
    b.spawn('player', -16, tops[0] + 0.1, 8, -Math.PI / 2); b.spawn('FT', -16, tops[0] + 0.1, 8, -Math.PI / 2); b.spawn('FFA', 0, 0, 0);
    b.spawn('squad', -3, 0.05, 36, Math.PI); b.spawn('squad', -1, 0.05, 37, Math.PI); b.spawn('squad', 1, 0.05, 36, Math.PI);
    ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].forEach((n, i) => b.point(n, [-2, 2, -2, 2, -1, 0][i], 0, [28, 14, 0, -16, -34, -54][i]));
    ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10'].forEach((n, i) => b.point(n, [15, 12, 15, 12, 15, 4, -3, 4, 15, 12][i], [10.4, 0, 13.8, 0, 10.4, 0, 0, 0, 13.8, 0][i], [28, 20, 8, -2, -10, -14, -30, -44, -30, -50][i]));
    b.zone('topo', [-24, tops[2] - 1, -32], [-8, tops[0] + 4, 16]);
    b.callout('Lajes', [-24, -32], [-8, 16]); b.callout('Rua do Comércio', [-6, -60], [6, 40]); b.callout('Prédios Leste', [8, -60], [22, 40]);
    b.ambient('crowd', 0, 2, 0, { volume: 0.15, radius: 40 });
  },
};
