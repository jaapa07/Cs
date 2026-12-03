// FAVELA DO MIRANTE — comunidade fictícia em morro, três patamares (0 m, 3 m, 6 m), becos, lajes e escadarias.
import { house, fence } from './helpers.js';
const P = 'models/props/', V = 'models/vehicles/', B = 'models/buildings/';
const COLORS = ['plaster_terracota', 'plaster_amarelo', 'plaster_rosa', 'plaster_azul', 'plaster_verde', 'plaster_lilas', 'plaster_branco', 'brick_raw'];
const WORDS = ['MIRANTE', 'PAZ', 'RESISTE', 'QUEBRADA', 'LUZ', 'AXÉ', 'MORRO', 'SONHO'];

export default {
  id: 'favela', name: 'Favela do Mirante', subtitle: 'Morro do Mirante — zona norte (fictícia)',
  modes: ['bomba', 'casual', 'tdm', 'ffa', 'arena'], seed: 23, size: [100, 90],
  outer: [{ mat: 'dirt', y: -0.06 }],
  sky: { hdri: 'day_partly_cloudy', elevation: 48, azimuth: 120, turbidity: 5, rayleigh: 1.4, fog: '#cdd6dc', fogDensity: 0.005, sunColor: '#fff0d8', sunIntensity: 2.9, hemi: 0.8, hemiSky: '#cfe3ff', hemiGround: '#7a5a44', exposure: 0.95 },
  ambience: 'urban', radarCut: 9.5,
  preview: { pos: [-38, 16, 40], look: [5, 3, -5] },

  build(b) {
    const R = b.rng; const col = () => COLORS[Math.floor(R() * COLORS.length)];
    b.boundary(-50, -46, 50, 46, 40);
    // ---------- patamares ----------
    b.floor(-50, 10, 50, 46, 0, 'asphalt', 0.5);                       // nível 0 (rua, FT)
    b.aabb([-50, -0.5, -12], [50, 3, 10], 'concrete_dark', {});         // nível 1 (y=3)
    b.aabb([-50, -0.5, -46], [50, 6, -12], 'concrete_dark', {});        // nível 2 (y=6, INS)
    b.floor(-50, -12, 50, 10, 3.02, 'concrete', 0.03, { solid: false });
    b.floor(-50, -46, 50, -12, 6.02, 'concrete', 0.03, { solid: false });
    // muros de arrimo com textura de tijolo
    b.box([0, 1.5, 10.1], [100, 3, 0.25], 'brick_raw', { solid: false });
    b.box([0, 4.5, -11.9], [100, 3, 0.25], 'brick_raw', { solid: false });
    // ---------- rua (nível 0) e base FT ----------
    b.floor(-50, 30, 50, 34, 0.01, 'concrete', 0.02, { solid: false });
    for (let x = -46; x < 50; x += 8) b.box([x, 0.02, 38], [4, 0.01, 0.2], 'painted_white', { solid: false });
    b.prop(V + 'pt_bus.glb', -22, 0, 40, { rotY: Math.PI / 2, fit: { l: 11 }, collide: true, tint: { '*': '#d7c94a' } });
    b.prop(V + 'car_taxi.glb', 8, 0, 42, { rotY: -1.5, fit: { l: 4.4 }, collide: true });
    b.prop(V + 'car_normalcar1.glb', 30, 0, 37, { rotY: 1.7, fit: { l: 4.4 }, collide: true });
    b.prop(V + 'car_cop.glb', -4, 0, 41, { rotY: 1.2, fit: { l: 4.6 }, collide: true });
    for (let x = -44; x <= 44; x += 22) b.prop(P + 'st_streetlight_single.glb', x, 0, 31, { fit: { h: 5.5 } });
    b.prop(P + 'st_trafficlight.glb', 16, 0, 31, { fit: { h: 4 } });
    b.prop(P + 'st_sign_stop.glb', -12, 0, 31, { fit: { h: 2.4 } });
    // casas e comércio ao longo da rua
    house(b, -50, 12, -40, 22, 0, 3, 'plaster_amarelo', { doors: { n: [5] }, windows: { n: [2, 8], e: [5] }, tank: true });
    house(b, -38, 12, -30, 20, 0, 3, col(), { doors: { n: [4] }, windows: { e: [4] }, rebar: true });
    house(b, 30, 12, 40, 22, 0, 3, col(), { doors: { n: [5], w: [5] }, windows: { n: [2.5, 8] }, antenna: true });
    b.sign('BAR DO ZÉ', [-45, 2.6, 22.12], 0, 3, 0.7, { bg: '#b02b1f', fg: '#ffe9b0', border: '#ffe9b0' });
    b.sign('MERCADINHO MIRANTE', [35, 2.7, 22.12], 0, 4, 0.7, { bg: '#1e6b3a', fg: '#fff', border: '#fff' });
    b.mural(1, WORDS, [-12, 1.6, 10.24], 0, 7, 2.6); b.mural(2, WORDS, [14, 1.6, 10.24], 0, 6, 2.4);
    // ---------- acessos do nível 0 ao 1 ----------
    b.stairs(0, 0, 17, 6, 7, 3, '-z', 'concrete', { rail: 'metal_dark' });              // escadaria do meio
    b.box([-3.3, 0.8, 13.5], [0.4, 1.6, 7], 'concrete_dark', {}); b.box([3.3, 0.8, 13.5], [0.4, 1.6, 7], 'concrete_dark', {});
    b.ramp(-45, 0, 24, 8, 14, 3, '-z', 'asphalt');                                     // ladeira oeste (viela A)
    b.ramp(46, 0, 26, 6, 16, 3, '-z', 'concrete');                                    // ladeira leste (beco B)

    // ---------- bombsite A: quadra poliesportiva (nível 1) ----------
    b.site('A', [-42, 3, -10], [-14, 9, 8], [-28, 3, -1]);
    b.floor(-41, -9, -15, 7, 3.05, 'tiles_blue', 0.03, { solid: false });
    for (const z of [-9, 7]) fence(b, -41, z, -15, z, 3.0);
    fence(b, -41, -9, -41, 7, 3.0);
    for (const x of [-38.5, -17.5]) { b.box([x, 4.1, -1], [0.1, 2.2, 3], 'painted_white', { solid: false }); b.box([x, 5.2, -1], [0.1, 0.1, 3], 'painted_white', { solid: false }); } // traves
    for (let i = 0; i < 3; i++) b.box([-28, 3 + 0.25 + i * 0.5, 9 - i * 0.6], [20, 0.5, 0.6], 'concrete', {}); // arquibancada
    b.box([-28, 3.03, -1], [0.1, 0.02, 16], 'painted_white', { solid: false }); b.box([-28, 3.03, -1], [3, 0.02, 0.1], 'painted_white', { solid: false });
    b.crate(-33, 3, -6, 1.2, 0.2); b.crate(-22, 3, 3, 1.1, -0.3); b.crate(-22, 4.1, 3, 0.9, 0.1);
    b.box([-27, 3.6, -6.5], [4, 1.2, 0.5], 'concrete', {});
    b.prop(P + 'sv_trashcan.glb', -16, 3, 6, { fit: { h: 1.1 }, collide: true });
    b.mural(3, WORDS, [-28, 6.2, -11.75], 0, 10, 3);
    b.sign('A', [-14.2, 5, -1], Math.PI / 2, 1.6, 1.6, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });
    house(b, -50, -10, -43, -2, 3, 3, col(), { doors: { e: [4] }, windows: { e: [1.5] }, tank: true });
    house(b, -50, 0, -43, 8, 3, 3, col(), { doors: { e: [4] }, rebar: true });

    // ---------- meio: becos do nível 1 ----------
    house(b, -11, -10, -4, -3, 3, 3, col(), { doors: { e: [3.5], s: [3] }, windows: { w: [3] }, ac: [-11.4, 4.5, -6, Math.PI / 2] });
    house(b, -11, -1, -5, 7, 3, 3, col(), { doors: { e: [4] }, windows: { s: [3] }, tank: true });
    house(b, 5, -10, 12, -2, 3, 3, col(), { doors: { w: [4] }, windows: { e: [4] }, antenna: true });
    house(b, 6, 0, 13, 7, 3, 3, col(), { doors: { w: [3.5], n: [3] }, rebar: true });
    b.prop(P + 'cp_cable_long.glb', -4, 6.2, -4, { fit: { h: 2.5 }, rotZ: Math.PI / 2, shadow: false });
    b.prop(P + 'cp_light_street_1.glb', -3.5, 3, 2, { fit: { h: 5 } });
    b.stairs(0, 3, -6, 4, 6, 3, '-z', 'concrete', { rail: 'metal_dark' });              // escadaria superior (meio → INS)
    b.box([-2.3, 4.5, -9], [0.4, 3, 6], 'concrete_dark', {}); b.box([2.3, 4.5, -9], [0.4, 3, 6], 'concrete_dark', {});
    b.mural(4, WORDS, [-7.5, 4.6, 7.12], 0, 5, 2);

    // ---------- bombsite B: laje do mirante (y=6, sobre o sobrado) ----------
    const bx0 = 18, bx1 = 42, bz0 = -11, bz1 = 6;
    house(b, bx0, bz0, bx1, bz1, 3, 2.8, 'plaster_terracota', { doors: { s: [3, 20], w: [8] }, windows: { s: [7, 12, 16], e: [5, 12] }, roof: false, parapet: false, floorMat: 'tiles_small' });
    b.floor(bx0 - 0.1, bz0 - 0.1, bx1 + 0.1, bz1 + 0.1, 6.0, 'concrete', 0.2);
    b.wall(bx0, bz1, bx1, bz1, 0.9, 'plaster_terracota', { t: 0.18, y0: 6 }); b.wall(bx0, bz0, bx0, bz1 - 4, 0.9, 'plaster_terracota', { t: 0.18, y0: 6 });
    b.wall(bx1, bz0, bx1, bz1, 0.9, 'plaster_terracota', { t: 0.18, y0: 6, openings: [{ at: 6.75, w: 3.4, h: 1 }] });
    b.site('B', [bx0, 6, bz0 - 1], [bx1, 12, bz1], [30, 6, -2]);
    b.prop(P + 'cp_tank.glb', 39, 6, 3, { fit: { h: 2 }, tint: { '*': '#2f6fa8' }, collide: true });
    b.prop(P + 'cp_tank.glb', 21, 6, 3.5, { fit: { h: 1.8 }, tint: { '*': '#2f6fa8' }, collide: true });
    b.prop(P + 'cp_antenna_2.glb', 26, 6, 4.6, { fit: { h: 1.1 } });
    b.prop(P + 'cp_ac_side.glb', 34, 6, -9.5, { fit: { h: 0.9 }, collide: true });
    b.box([30, 6.6, -4], [5, 1.2, 0.4], 'brick_raw', {}); b.box([24, 6.6, 0], [0.4, 1.2, 4], 'brick_raw', {});
    b.crate(36, 6, -3, 1.1, 0.2); b.crate(36, 7.1, -3, 0.9, -0.1);
    for (let x = bx0; x <= bx1; x += 4) b.box([x, 7.1, bz0 - 0.05], [0.06, 2.2, 0.06], 'metal_rust', { solid: false }); // vergalhões
    b.sign('B', [bx1 - 0.2, 7.6, -2], -Math.PI / 2, 1.6, 1.6, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });
    // escada externa do pátio (nível 1) para a laje
    b.stairs(44, 3, 2, 2.4, 5, 3, '-z', 'concrete', { rail: 'metal_dark' });
    b.floor(42, -6, 47, -2.5, 6, 'concrete', 0.2); b.wall(47, -6, 47, -2.5, 0.9, 'plaster_branco', { t: 0.15, y0: 6 });
    // pátio dos fundos (nível 1)
    house(b, 44, -10, 50, -7, 3, 3, col(), { doors: { w: [1.5] } });
    b.prop(P + 'sv_propanetank.glb', 46, 3, 8, { fit: { h: 1.0 }, collide: true });
    b.prop(P + 'kn_cardboardboxclosed.glb', 15, 3, 8.5, { fit: { h: 0.6 }, collide: true, surf: 'wood' });

    // ---------- nível 2 (INS) ----------
    house(b, -50, -46, -34, -32, 6, 3, col(), { doors: { e: [7] }, windows: { e: [3, 11] }, tank: true });
    house(b, -26, -40, -14, -30, 6, 3, col(), { doors: { s: [6] }, windows: { e: [5] }, rebar: true, antenna: true });
    house(b, 14, -42, 26, -32, 6, 3, col(), { doors: { s: [6] }, windows: { w: [5] }, tank: true });
    house(b, 34, -46, 50, -34, 6, 3, col(), { doors: { w: [6] }, windows: { s: [4, 12] } });
    house(b, -46, -26, -38, -16, 6, 3, col(), { doors: { e: [5] }, rebar: true });
    house(b, 30, -26, 40, -16, 6, 3, col(), { doors: { w: [5] }, windows: { s: [5] }, ac: [30.4, 7.5, -20, -Math.PI / 2] });
    b.prop(V + 'car_suv.glb', 12, 6, -44, { rotY: 0.4, fit: { l: 4.6 }, collide: true });
    b.prop(P + 'sv_bonfire.glb', -6, 6, -24, { fit: { h: 0.4 } });
    for (let i = 0; i < 4; i++) b.barrel(8 + i * 0.7, 6, -27, i % 2 ? '#3f6b43' : '#8a2f1d');
    b.prop(P + 'cp_light_street_2.glb', -10, 6, -30, { fit: { h: 5.5 } });
    b.sign('MIRANTE', [0, 9.5, -45.6], 0, 6, 1.4, { bg: '#1b1b1b', fg: '#ffcf3a', border: '#ffcf3a' });
    // passarela INS → laje B (ponte de tábuas)
    b.floor(18, -14, 21, -11.2, 6.08, 'wood', 0.08);
    // panorama de fundo: morro com casas do acervo (recoloridas)
    for (let i = 0; i < 26; i++) {
      const x = -60 + i * 4.9 + R() * 2, z = -54 - R() * 10, y = 6 + R() * 6;
      const files = ['b_2story_mat', 'b_3story_slim_mat', 'b_2story_wide_mat', 'b_3story_small_mat', 'b_2story_2_mat', 'b_1story_mat'];
      b.prop(B + files[i % files.length] + '.glb', x, y, z, { fit: { h: 6 + R() * 5 }, rotY: R() * 0.4 - 0.2, tint: { '*': ['#d07a55', '#e8c25a', '#df8f9c', '#6aa0c8', '#7fbf8e', '#f0ece2'][i % 6] }, shadow: false });
    }
    b.box([0, 6, -62], [140, 12, 10], 'dirt', { solid: false });

    // pontos da campanha (missão 3 — Bairro Alto)
    b.spawn('player', 0, 0.05, 40, 0); b.spawn('squad', -2, 0.05, 41, 0); b.spawn('squad', 2, 0.05, 41, 0); b.spawn('squad', 0, 0.05, 42.5, 0);
    b.point('c_a1', -33, 3.05, 2); b.point('c_a2', -24, 3.05, -4); b.point('c_m1', -8, 3.05, 3); b.point('c_m2', 9, 3.05, -5); b.point('c_b1', 30, 6.05, 1); b.point('c_b2', 25, 6.05, -8);
    b.point('e_a1', -38, 3.05, -6); b.point('e_a2', -18, 3.05, -7); b.point('e_a3', -30, 3.05, 6); b.point('e_m1', -2, 3.05, -2); b.point('e_m2', 3, 3.05, 6); b.point('e_m3', -7, 3.05, -9);
    b.point('e_b1', 40, 6.05, -9); b.point('e_b2', 35, 6.05, 4); b.point('e_b3', 22, 6.05, 2); b.point('e_b4', 32, 6.05, -9);
    // ---------- jogabilidade ----------
    for (let i = 0; i < 8; i++) b.spawn('INS', -12 + (i % 4) * 4, 6.05, -42 + Math.floor(i / 4) * 3, Math.PI);
    for (let i = 0; i < 8; i++) b.spawn('FT', -14 + (i % 4) * 5, 0.05, 36 + Math.floor(i / 4) * 3, 0);
    b.buyzone('INS', [-30, 4, -46], [30, 12, -28]);
    b.buyzone('FT', [-30, -1, 30], [30, 6, 46]);
    [[-30, 6, -22], [-10, 3, 0], [10, 3, -6], [30, 6, -4], [24, 6, -30], [-40, 3, -6], [-20, 0, 26], [20, 0, 20], [44, 0, 40], [-44, 0, 34], [0, 6, -36], [36, 3, 8]].forEach(([x, y, z]) => b.spawn('FFA', x, y + 0.05, z, R() * 6.28));
    b.callout('Rua', [-50, 24], [50, 46]); b.callout('Escadaria', [-4, 8], [4, 24]); b.callout('Viela A', [-50, 8], [-40, 24]); b.callout('Beco B', [40, 8], [50, 28]);
    b.callout('Quadra (A)', [-42, -12], [-14, 10]); b.callout('Becos do Meio', [-14, -12], [16, 10]); b.callout('Laje do Mirante (B)', [16, -12], [50, 10]); b.callout('Alto do Morro', [-50, -46], [50, -12]); b.callout('Calçada', [-50, 10], [50, 24]);
    b.tactic('defend', -20, 3, 5, { site: 'A', look: [-28, -12] }); b.tactic('defend', -38, 3, 4, { site: 'A', look: [-20, -12] }); b.tactic('defend', -16, 3, -8, { site: 'A', look: [-30, -12] });
    b.tactic('defend', 38, 6, 2, { site: 'B', look: [20, -14] }); b.tactic('defend', 28, 6, 3, { site: 'B', look: [19, -13] }); b.tactic('snipe', 40, 6, -8, { site: 'B', look: [0, -20] });
    b.tactic('defend', 0, 3, 4, { site: 'mid', look: [0, -18] });
    b.tactic('postplant', -40, 3, 5, { site: 'A' }); b.tactic('postplant', -16, 3, 5, { site: 'A' }); b.tactic('postplant', -30, 3.75, 8.5, { site: 'A' });
    b.tactic('postplant', 38, 6, 3, { site: 'B' }); b.tactic('postplant', 22, 6, -9, { site: 'B' }); b.tactic('postplant', 33, 6, -6, { site: 'B' });
    b.tactic('choke', -30, 6, -16, { site: 'A', route: 'quadra' }); b.tactic('choke', 19.5, 6, -16, { site: 'B', route: 'ponte' }); b.tactic('choke', 0, 6, -20, { site: 'mid', route: 'escadaria' });
  },
};
