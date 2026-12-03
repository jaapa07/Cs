// TERMINAL 4 — aeroporto internacional fictício "Aeroporto Guará". Saguão de check-in, controle de segurança,
// corredor do lado ar, restituição de bagagem (A) e portão 4 (B), pista ao norte.
import { pilasters, fence, seatRow, colliderBox } from './helpers.js';
const P = 'models/props/', V = 'models/vehicles/';

export default {
  id: 'terminal', name: 'Terminal 4', subtitle: 'Aeroporto Internacional Guará (fictício)',
  modes: ['bomba', 'casual', 'tdm', 'ffa', 'arena'], seed: 31, size: [104, 84],
  outer: [{ mat: 'asphalt', y: -0.06 }],
  sky: { hdri: 'day_clear', elevation: 30, azimuth: 300, turbidity: 3.5, rayleigh: 1.2, fog: '#c3cfd9', fogDensity: 0.004, sunColor: '#fff7ea', sunIntensity: 2.7, hemi: 0.85, hemiSky: '#d9e8ff', hemiGround: '#5c5650', exposure: 1.0 },
  ambience: 'airport', radarCut: 4.2,
  preview: { pos: [0, 7.5, 24], look: [-10, 3, 6] },

  build(b) {
    const R = b.rng;
    b.boundary(-52, -42, 52, 42, 30);
    b.floor(-52, -42, 52, 42, 0, 'concrete', 0.5);
    // ---------- lado terra (FT): pista de embarque/desembarque ----------
    b.floor(-52, 28, 52, 42, 0.01, 'asphalt', 0.02, { solid: false });
    b.floor(-52, 26, 52, 29, 0.15, 'concrete', 0.15);
    for (let x = -48; x < 52; x += 8) b.box([x, 0.02, 35], [4, 0.01, 0.2], 'painted_white', { solid: false });
    b.prop(V + 'car_taxi.glb', -30, 0, 32, { rotY: Math.PI / 2, fit: { l: 4.4 }, collide: true });
    b.prop(V + 'car_taxi.glb', -22, 0, 32.3, { rotY: Math.PI / 2, fit: { l: 4.4 }, collide: true });
    b.prop(V + 'pt_bus.glb', 18, 0, 38, { rotY: -Math.PI / 2, fit: { l: 11 }, collide: true, tint: { '*': '#3d6e9c' } });
    b.prop(V + 'car_cop_suv.glb', -4, 0, 39, { rotY: 1.3, fit: { l: 4.8 }, collide: true });
    for (let x = -44; x <= 44; x += 11) { b.box([x, 2.2, 29.5], [0.2, 4.4, 0.2], 'metal_dark', { solid: false }); }
    b.box([0, 4.5, 29.5], [100, 0.25, 4], 'metal_dark', {}); // marquise
    // ---------- saguão de check-in ----------
    const hx0 = -34, hx1 = 34, hz0 = 6, hz1 = 26, H = 9;
    b.floor(hx0, hz0, hx1, hz1, 0.05, 'terrazzo', 0.08);
    // fachada de vidro (sul) com portas
    const facade = []; for (let x = hx0 + 2; x < hx1 - 1; x += 3.4) facade.push({ at: x - hx0, w: 3.0, h: 7.5, sill: 0.3, glass: true, frame: 'metal_dark', breakable: true });
    for (const at of [20, 34, 48]) { const i = facade.findIndex(f => Math.abs(f.at - at) < 1.8); if (i >= 0) facade[i] = { at: facade[i].at, w: 3.0, h: 3.0, frame: 'metal_dark' }; }
    b.wall(hx1, hz1, hx0, hz1, H, 'metal_plate', { t: 0.3, openings: facade.map(f => ({ ...f, at: (hx1 - hx0) - f.at })) });
    b.wall(hx0, hz1, hx0, hz0, H, 'concrete_wall', { t: 0.4, openings: [{ at: 14, w: 4, h: 3.5 }] });
    b.wall(hx1, hz0, hx1, hz1, H, 'concrete_wall', { t: 0.4, openings: [{ at: 6, w: 4, h: 3.5 }] });
    b.wall(hx0, hz0, hx1, hz0, H, 'concrete_wall', { t: 0.4, openings: [{ at: 5, w: 4, h: 3.6 }, { at: 34, w: 10, h: 4.0 }, { at: 63, w: 4, h: 3.6 }] });
    b.floor(hx0 - 0.3, hz0 - 0.3, hx1 + 0.3, hz1 + 0.3, H + 0.4, 'painted_white', 0.4);
    for (let x = hx0 + 6; x < hx1; x += 10) for (let z = hz0 + 5; z < hz1; z += 7) { b.box([x, H / 2, z], [0.7, H, 0.7], 'painted_white', {}); }
    for (let x = hx0 + 4; x < hx1; x += 8) b.lamp([x, H - 0.2, (hz0 + hz1) / 2], { intensity: 7, distance: 20, panel: [3, 0.08, 0.6] });
    // balcões de check-in (ilhas)
    for (const cx of [-22, 22]) {
      b.box([cx, 0.55, 14], [10, 1.1, 1.2], 'painted_white', {}); b.box([cx, 1.12, 14], [10.2, 0.05, 1.3], 'metal_plate', { solid: false });
      b.box([cx, 2.2, 15.2], [10, 2.4, 0.2], 'painted_dark', {});
      b.sign(cx < 0 ? 'CHECK-IN 01–08' : 'CHECK-IN 09–16', [cx, 3.0, 15.32], 0, 6, 0.8, { bg: '#123a5c' });
      for (let i = -2; i <= 2; i++) b.prop(P + 'kn_computerscreen.glb', cx + i * 2, 1.12, 13.8, { fit: { h: 0.4 }, rotY: Math.PI });
      for (let i = 0; i < 6; i++) b.prop(P + 'sv_backpack.glb', cx - 4 + i * 1.6 + R(), 0.05, 11.5 - R(), { fit: { h: 0.55 }, rotY: R() * 6 });
    }
    // painéis de voos
    b.sign('PARTIDAS\nGRU 14:05  EMBARQUE\nSSA 14:20  PORTÃO 4\nPOA 14:45  ATRASADO', [0, 5.5, 6.45], 0, 7, 3, { bg: '#0b0f14', fg: '#ffd23a', font: 'bold 38px monospace', w: 768, h: 330, border: '#333' });
    b.sign('TERMINAL 4 · AEROPORTO GUARÁ', [0, 7.6, 25.6], Math.PI, 12, 1.2, { bg: '#ffffff', fg: '#123a5c', border: null });
    // mezanino (praça de alimentação) ao longo da fachada
    b.floor(hx0, 19, hx1, 26, 4.6, 'terrazzo', 0.35);
    b.wall(hx0 + 4, 19, hx1 - 4, 19, 1.1, 'glass', { t: 0.06, y0: 4.6 });
    b.box([0, 5.75, 19], [hx1 - hx0 - 8, 0.06, 0.12], 'metal_plate', { solid: false });
    b.stairs(-30, 0, 11, 3, 8, 4.6, '+z', 'terrazzo', { rail: 'metal_plate' });
    b.stairs(30, 0, 11, 3, 8, 4.6, '+z', 'terrazzo', { rail: 'metal_plate' });
    for (const x of [-18, -6, 6, 18]) { b.prop(P + 'kn_tableround.glb', x, 4.6, 22.5, { fit: { h: 0.75 }, collide: true }); b.prop(P + 'kn_stoolbar.glb', x + 1, 4.6, 22.5, { fit: { h: 0.7 } }); b.prop(P + 'kn_stoolbar.glb', x - 1, 4.6, 22.5, { fit: { h: 0.7 } }); }
    b.box([0, 5.4, 25.5], [16, 1.6, 0.8], 'wood_dark', {}); b.sign('CAFÉ GUARÁ', [0, 7, 25.3], Math.PI, 3, 0.6, { bg: '#5a2e14', fg: '#ffe2b0' });
    // ---------- controle de segurança ----------
    b.floor(-12, 0, 12, 6, 0.05, 'terrazzo', 0.08);
    b.wall(-12, 0, -12, 6, 4.5, 'concrete_wall', { t: 0.3 }); b.wall(12, 6, 12, 0, 4.5, 'concrete_wall', { t: 0.3 });
    b.floor(-12, 0, 12, 6, 4.8, 'painted_white', 0.3);
    for (const x of [-6, 0, 6]) {
      b.box([x - 1.1, 1.2, 3], [0.25, 2.4, 1.0], 'painted_dark', {}); b.box([x + 1.1, 1.2, 3], [0.25, 2.4, 1.0], 'painted_dark', {}); b.box([x, 2.5, 3], [2.5, 0.25, 1.0], 'painted_dark', { solid: false });
      b.box([x + 2.6, 0.45, 3], [0.9, 0.9, 3], 'metal_plate', {}); b.box([x + 2.6, 1.0, 2.2], [0.8, 0.6, 1.2], 'painted_dark', {});
    }
    b.sign('CONTROLE DE SEGURANÇA', [0, 3.6, 5.85], Math.PI, 6, 0.7, { bg: '#123a5c' });
    // ---------- corredor do lado ar (meio) ----------
    const cz0 = -8, cz1 = 0;
    b.floor(-48, cz0, 48, cz1, 0.05, 'tiles_floor', 0.08);
    b.wall(-48, cz1, -12, cz1, 4.5, 'concrete_wall', { t: 0.3, openings: [{ at: 19, w: 3.2, h: 3 }] }); b.wall(12, cz1, 48, cz1, 4.5, 'concrete_wall', { t: 0.3, openings: [{ at: 17, w: 3.2, h: 3 }] });
    b.wall(-22, cz0, 22, cz0, 4.5, 'concrete_wall', { t: 0.3, openings: [{ at: 22, w: 3, h: 3 }] });
    b.floor(-48, cz0, 48, cz1, 4.8, 'painted_white', 0.3);
    for (let x = -44; x <= 44; x += 8) b.lamp([x, 4.45, -4], { intensity: 4, distance: 11, panel: [2, 0.06, 0.4] });
    b.box([-6, 0.12, -4], [10, 0.12, 1.4], 'rubber', {}); b.box([6, 0.12, -4], [10, 0.12, 1.4], 'rubber', {}); // esteiras rolantes
    for (const x of [-11.2, -0.8, 0.8, 11.2]) b.box([x, 0.55, -4], [0.2, 0.9, 1.6], 'metal_plate', { solid: false });
    b.sign('◄ RESTITUIÇÃO DE BAGAGEM', [-30, 3.4, -0.2], Math.PI, 5, 0.6, { bg: '#ffd23a', fg: '#111', border: null });
    b.sign('PORTÕES 1–6 ►', [30, 3.4, -0.2], Math.PI, 4, 0.6, { bg: '#ffd23a', fg: '#111', border: null });
    seatRow(b, -18, 0.05, -1.2, 5, 0); seatRow(b, 18, 0.05, -1.2, 5, 0);
    // corredores laterais saguão → A / B
    b.floor(-34, 0, -24, 6, 0.05, 'tiles_floor', 0.08); b.floor(24, 0, 34, 6, 0.05, 'tiles_floor', 0.08);
    b.wall(-24, 0, -24, 6, 4.5, 'concrete_wall', { t: 0.3 }); b.wall(24, 6, 24, 0, 4.5, 'concrete_wall', { t: 0.3 });
    b.wall(-34, 6, -34, 0, 4.5, 'concrete_wall', { t: 0.3 }); b.wall(34, 0, 34, 6, 4.5, 'concrete_wall', { t: 0.3 });
    b.floor(-34, 0, -24, 6, 4.8, 'painted_white', 0.3); b.floor(24, 0, 34, 6, 4.8, 'painted_white', 0.3);

    // ---------- bombsite A: restituição de bagagem ----------
    const ax0 = -50, ax1 = -22, az0 = -32, az1 = -8;
    b.site('A', [-46, 0, -28], [-26, 5, -10], [-36, 0, -19]);
    b.floor(ax0, az0, ax1, az1, 0.05, 'tiles_floor', 0.08);
    b.wall(ax0, az0, ax1, az0, 6, 'concrete_wall', { t: 0.3, openings: [{ at: 14, w: 4, h: 3.4 }] });
    b.wall(ax0, az1, ax0, az0, 6, 'concrete_wall', { t: 0.3 });
    b.wall(ax1, az0, ax1, az1, 6, 'concrete_wall', { t: 0.3, openings: [{ at: 8, w: 3, h: 3 }] });
    b.wall(ax1, az1, ax0, az1, 6, 'concrete_wall', { t: 0.3, openings: [{ at: 4, w: 4, h: 3.2 }, { at: 22, w: 5, h: 3.4 }] });
    b.floor(ax0, az0, ax1, az1, 6.3, 'painted_white', 0.3);
    for (const [x, z] of [[-42, -14], [-30, -14], [-36, -25]]) b.lamp([x, 5.9, z], { intensity: 6, distance: 14, panel: [2, 0.06, 0.5] });
    // esteiras de bagagem (carrosséis)
    for (const [cx, cz] of [[-40, -19], [-29, -21]]) {
      b.box([cx, 0.35, cz], [7, 0.7, 2.2], 'metal_plate', {}); b.box([cx, 0.72, cz], [8.2, 0.06, 3.4], 'rubber', {});
      b.box([cx, 1.3, cz], [0.6, 2.6, 0.6], 'painted_dark', {});
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.prop(P + (i % 2 ? 'sv_backpack.glb' : 'kn_cardboardboxclosed.glb'), cx + Math.cos(a) * 3.6, 0.75, cz + Math.sin(a) * 1.4, { fit: { h: 0.45 }, rotY: a }); }
    }
    b.sign('ESTEIRA 1', [-40, 3.2, -19.32], 0, 2, 0.5, { bg: '#ffd23a', fg: '#111', border: null }); b.sign('ESTEIRA 2', [-29, 3.2, -21.32], 0, 2, 0.5, { bg: '#ffd23a', fg: '#111', border: null });
    b.crate(-46, 0.05, -29, 1.2, 0.2); b.crate(-44.7, 0.05, -29.4, 1.0, -0.2); b.crate(-26, 0.05, -11, 1.2, 0.3);
    b.prop(P + 'kn_bench.glb', -36, 0.05, -11, { fit: { l: 2 }, collide: true });
    b.sign('A', [-22.2, 4.5, -14], -Math.PI / 2, 1.8, 1.8, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });

    // ---------- bombsite B: portão 4 ----------
    const gx0 = 22, gx1 = 50, gz0 = -32, gz1 = -8;
    b.site('B', [26, 0, -28], [46, 5, -10], [36, 0, -19]);
    b.floor(gx0, gz0, gx1, gz1, 0.05, 'carpet', 0.08);
    const win = []; for (let at = 2.5; at < 27; at += 3.2) win.push({ at, w: 2.8, h: 3.6, sill: 0.6, glass: true, frame: 'metal_dark' });
    win[5] = { at: win[5].at, w: 3, h: 3.2, frame: 'metal_dark' }; // porta da ponte de embarque
    b.wall(gx0, gz0, gx1, gz0, 6, 'metal_plate', { t: 0.3, openings: win });
    b.wall(gx1, gz0, gx1, gz1, 6, 'concrete_wall', { t: 0.3 });
    b.wall(gx0, gz1, gx0, gz0, 6, 'concrete_wall', { t: 0.3, openings: [{ at: 8, w: 3, h: 3 }] });
    b.wall(gx1, gz1, gx0, gz1, 6, 'concrete_wall', { t: 0.3, openings: [{ at: 24, w: 4, h: 3.2 }, { at: 6, w: 5, h: 3.4 }] });
    b.floor(gx0, gz0, gx1, gz1, 6.3, 'painted_white', 0.3);
    for (const [x, z] of [[30, -14], [42, -14], [36, -26]]) b.lamp([x, 5.9, z], { intensity: 6, distance: 14, panel: [2, 0.06, 0.5] });
    for (const z of [-24, -20, -16]) { seatRow(b, 31, 0.05, z, 7, 0, 'painted_dark'); seatRow(b, 42, 0.05, z, 5, 0, 'painted_dark'); }
    b.box([46, 0.6, -12], [3, 1.2, 1], 'wood_dark', {}); b.sign('PORTÃO 4', [46, 2.6, -8.35], Math.PI, 2.6, 0.7, { bg: '#123a5c' });
    b.prop(P + 'kn_computerscreen.glb', 46, 1.2, -12, { fit: { h: 0.4 }, rotY: Math.PI });
    b.prop(P + 'kn_pottedplant.glb', 24, 0.05, -10, { fit: { h: 1.6 } }); b.prop(P + 'kn_pottedplant.glb', 48, 0.05, -30, { fit: { h: 1.6 } });
    b.sign('B', [22.2, 4.5, -14], Math.PI / 2, 1.8, 1.8, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });

    // ---------- serviço (corredor estreito pista → meio) ----------
    b.floor(-3, -32, 3, -8, 0.05, 'concrete_dark', 0.08);
    b.wall(-3, -32, -3, -8, 3.6, 'concrete_wall', { t: 0.3 }); b.wall(3, -8, 3, -32, 3.6, 'concrete_wall', { t: 0.3 });
    b.floor(-3, -32, 3, -8, 3.9, 'concrete_dark', 0.3);
    for (let z = -28; z < -8; z += 6) b.lamp([0, 3.6, z], { color: '#ffe0a8', intensity: 3, distance: 8, panel: [0.6, 0.06, 0.6] });
    b.crate(1.8, 0.05, -20, 1.0, 0.1); b.sign('SOMENTE PESSOAL AUTORIZADO', [0, 2.6, -31.8], 0, 3.2, 0.6, { bg: '#7a1f1a' });
    b.wall(-22, -32, -3, -32, 6, 'concrete_wall', { t: 0.3 }); b.wall(3, -32, 22, -32, 6, 'concrete_wall', { t: 0.3 });
    b.floor(-22, -32, -3, -8, 6.3, 'concrete_dark', 0.3); b.floor(3, -32, 22, -8, 6.3, 'concrete_dark', 0.3);
    b.aabb([-22, 0, -32], [-3, 6, -8.3], 'concrete_wall', {}); b.aabb([3, 0, -32], [22, 6, -8.3], 'concrete_wall', {});

    // ---------- pista (INS) ----------
    b.floor(-52, -42, 52, -32, 0.01, 'asphalt', 0.02, { solid: false });
    for (let x = -48; x < 52; x += 6) b.box([x, 0.02, -37], [3, 0.01, 0.25], 'hazard', { solid: false });
    b.prop(V + 'air_commercial.glb', 38, 0, -52, { rotY: Math.PI / 2, fit: { l: 36 }, tint: { '*': '#e9edf0' }, shadow: true });
    colliderBox(b, [38, 3, -52], [6, 6, 30], 'metal');
    b.prop(V + 'pt_trafficcone.glb', -10, 0, -36, { fit: { h: 0.7 }, tint: { '*': '#ff6a1f' } }); b.prop(V + 'pt_trafficcone.glb', -8, 0, -36.5, { fit: { h: 0.7 }, tint: { '*': '#ff6a1f' } });
    for (let i = 0; i < 3; i++) { b.box([-30 + i * 3.2, 0.7, -38], [2.6, 0.12, 1.6], 'metal_dark', {}); b.crate(-30.4 + i * 3.2, 0.76, -38, 0.9, R()); b.crate(-29.4 + i * 3.2, 0.76, -38.2, 0.8, R()); }
    b.prop(V + 'car_suv.glb', -44, 0, -36, { rotY: 0.3, fit: { l: 4.6 }, collide: true, tint: { '*': '#d9d4c8' } });
    b.container(14, 0, -38, 0, 'container_white'); b.container(-16, 0, -40, 0.1, 'container_blue');
    fence(b, -52, -41.5, 52, -41.5, 3);
    b.prop(V + 'air_private.glb', -30, 0, -55, { rotY: -0.5, fit: { l: 16 }, tint: { '*': '#f2f2f2' } });

    // ---------- jogabilidade ----------
    for (let i = 0; i < 8; i++) b.spawn('INS', -12 + (i % 4) * 5, 0.05, -38 + Math.floor(i / 4) * 2.5, Math.PI);
    for (let i = 0; i < 8; i++) b.spawn('FT', -12 + (i % 4) * 5, 0.05, 34 + Math.floor(i / 4) * 3, 0);
    b.buyzone('INS', [-30, -1, -42], [30, 6, -32]);
    b.buyzone('FT', [-30, -1, 27], [30, 6, 42]);
    [[-40, -18], [-30, -12], [0, -4], [30, -20], [40, -12], [0, 12], [-20, 20], [20, 20], [-40, -38], [40, -36], [0, -20], [-28, 3]].forEach(([x, z]) => b.spawn('FFA', x, 0.05, z, R() * 6.28));
    b.callout('Embarque (rua)', [-52, 27], [52, 42]); b.callout('Saguão de Check-in', [-34, 6], [34, 27]); b.callout('Mezanino', [-34, 19], [34, 26]);
    b.callout('Segurança', [-12, 0], [12, 6]); b.callout('Corredor', [-48, -8], [48, 0]); b.callout('Bagagem (A)', [-50, -32], [-22, -8]); b.callout('Portão 4 (B)', [22, -32], [50, -8]);
    b.callout('Serviço', [-3, -32], [3, -8]); b.callout('Pista', [-52, -42], [52, -32]); b.callout('Acesso A', [-34, 0], [-24, 6]); b.callout('Acesso B', [24, 0], [34, 6]);
    b.tactic('defend', -30, 0.05, -11, { site: 'A', look: [-36, -31] }); b.tactic('defend', -46, 0.05, -12, { site: 'A', look: [-36, -31] }); b.tactic('defend', -25, 0.05, -26, { site: 'A', look: [-36, -31] });
    b.tactic('defend', 26, 0.05, -12, { site: 'B', look: [40, -31] }); b.tactic('defend', 47, 0.05, -11, { site: 'B', look: [40, -31] }); b.tactic('snipe', 24, 0.05, -28, { site: 'B', look: [40, -31] });
    b.tactic('defend', 0, 0.05, -2, { site: 'mid', look: [0, -30] });
    b.tactic('postplant', -46, 0.05, -11, { site: 'A' }); b.tactic('postplant', -25, 0.05, -12, { site: 'A' }); b.tactic('postplant', -45, 0.05, -28, { site: 'A' });
    b.tactic('postplant', 47, 0.05, -28, { site: 'B' }); b.tactic('postplant', 25, 0.05, -11, { site: 'B' }); b.tactic('postplant', 47, 0.05, -12, { site: 'B' });
    b.tactic('choke', -36, 0.05, -33, { site: 'A', route: 'pista' }); b.tactic('choke', 40, 0.05, -33, { site: 'B', route: 'ponte' }); b.tactic('choke', 0, 0.05, -30, { site: 'mid', route: 'servico' });
    void pilasters;
  },
};
