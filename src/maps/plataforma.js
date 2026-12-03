// PLATAFORMA P-77 "ALBATROZ" (fictícia) — plataforma de petróleo em alto-mar, quatro níveis de convés, heliponto e guindaste.
const P = 'models/props/', V = 'models/vehicles/';

export default {
  id: 'plataforma', name: 'Plataforma Albatroz', subtitle: 'Bacia de Itaquara, 120 km da costa (fictícia)', modes: ['campanha'], seed: 71,
  sky: { elevation: 4, azimuth: 95, turbidity: 10, rayleigh: 3, mie: 0.01, fog: '#8a7f86', fogDensity: 0.011, sunColor: '#ff9a5c', sunIntensity: 2.4, hemi: 0.55, hemiSky: '#c4a6b8', hemiGround: '#24303a', exposure: 1.05 },
  ambience: 'sea', radarCut: 30, preview: { pos: [-30, 22, 30], look: [0, 10, 0] },
  build(b) {
    const R = b.rng;
    b.boundary(-36, -30, 36, 30, 60, -10);
    b.floor(-200, -200, 200, 200, -8, 'water', 0.5, { solid: false });
    b.killVolume([-60, -20, -60], [60, -2, 60]);
    // pernas da plataforma
    for (const [x, z] of [[-20, -16], [20, -16], [-20, 16], [20, 16]]) { b.box([x, 0, z], [3, 18, 3], 'container_orange', {}); for (let y = -6; y < 8; y += 4) { b.box([x, y, z], [3.4, 0.3, 3.4], 'metal_dark', { solid: false }); } }
    for (const [a, c] of [[[-20, -16], [20, -16]], [[-20, 16], [20, 16]], [[-20, -16], [-20, 16]], [[20, -16], [20, 16]]]) b.pipe([a[0], 2, a[1]], [c[0], 2, c[1]], 0.5, 'container_orange');
    // nível 1 (y=9): convés de produção
    b.floor(-26, -20, 26, 20, 9, 'metal_plate', 0.4);
    b.box([0, 8.4, 0], [52, 0.8, 40], 'metal_dark', { solid: false });
    for (const [x, z] of [[-14, -8], [-6, -8], [2, -8]]) { b.box([x, 11, z], [5, 4, 5], 'painted_white', {}); b.box([x, 13.3, z], [3, 0.6, 3], 'metal_dark', { solid: false }); } // separadores
    for (let i = 0; i < 6; i++) b.pipe([-24, 10 + (i % 3) * 0.6, 4 + i], [24, 10 + (i % 3) * 0.6, 4 + i], 0.18, i % 2 ? 'metal_rust' : 'hazard', { supports: 2 });
    b.container(14, 9, -12, 0, 'container_white'); b.container(14, 11.6, -12, 0, 'container_red'); b.container(-20, 9, 14, Math.PI / 2, 'container_blue');
    for (let i = 0; i < 6; i++) b.barrel(18 + (i % 3) * 0.7, 9, 6 + Math.floor(i / 3) * 0.7, i % 2 ? '#8a2f1d' : '#2f2f2f');
    b.prop(P + 'cp_tank.glb', 22, 9, -4, { fit: { h: 3 }, collide: true }); b.prop(P + 'cp_tank.glb', 22, 9, 0, { fit: { h: 3 }, collide: true });
    // nível 2 (y=15): alojamentos e controle
    b.floor(-26, -20, 0, 0, 15, 'metal_plate', 0.3);
    b.room(-24, -18, -6, -4, { y: 15, h: 3.2, wallMat: 'painted_white', floorMat: 'carpet', ceilMat: 'painted_white', doors: { e: [{ at: 7, w: 1.2, h: 2.2 }], n: [{ at: 4, w: 2.4, h: 1.2, sill: 1, glass: true }, { at: 12, w: 2.4, h: 1.2, sill: 1, glass: true }] } });
    b.prop(P + 'kn_desk.glb', -18, 15.1, -15, { fit: { h: 0.8 }, collide: true }); b.prop(P + 'kn_computerscreen.glb', -18, 15.9, -15, { fit: { h: 0.45 } });
    b.prop(P + 'cp_computer_large.glb', -23, 15.1, -10, { fit: { h: 2.4 }, rotY: Math.PI / 2, collide: true });
    b.prop(P + 'kn_bedsingle.glb', -9, 15.1, -16, { fit: { l: 2 }, collide: true });
    b.catwalk(0, -20, 26, -16, 15, { rails: 'a' });
    // nível 3 (y=21): heliponto
    b.floor(4, 4, 24, 20, 21, 'metal_dark', 0.4);
    b.box([14, 21.02, 12], [16, 0.02, 12], 'hazard', { solid: false }); b.sign('H', [14, 21.05, 12], 0, 6, 6, { bg: '#2d2f33', fg: '#ffd23a', font: 'bold 200px Arial Black, sans-serif', w: 256, h: 256, border: '#ffd23a' }).rotation.x = -Math.PI / 2;
    b.prop(V + 'air_military.glb', 14, 21, 12, { fit: { l: 11 }, rotY: 0.5, tint: { '*': '#3d3f3a' }, collide: true });
    // escadas entre níveis
    b.stairs(-24, 9, 4, 2.4, 8, 6, '-z', 'metal_plate', { rail: 'hazard' });
    b.stairs(-2, 9, 8, 2.4, 8, 6, '-z', 'metal_plate', { rail: 'hazard' }); b.floor(-3.2, -2, -0.8, 0, 15, 'grating', 0.06);
    b.stairs(2, 15, -14, 2.4, 9, 6, '+z', 'metal_plate', { rail: 'hazard' }); b.floor(0.8, -5, 3.2, 4, 21, 'grating', 0.06); b.floor(0.8, 4, 4, 6, 21, 'grating', 0.06);
    // guindaste
    b.box([-14, 18, 14], [2, 18, 2], 'hazard', {}); b.box([-6, 26, 14], [18, 1.2, 1.2], 'hazard', { solid: false }, { rotY: 0.3 });
    b.box([-14, 22, 14], [3, 3, 3], 'painted_white', { solid: false });
    // flare (chama de queima)
    b.box([28, 20, -18], [1, 22, 1], 'metal_dark', { solid: false }); b.lights.push({ pos: [28, 31, -18], color: '#ff7a2a', intensity: 30, distance: 60 });
    b.prop(P + 'sv_bonfire.glb', 28, 30.6, -18, { fit: { h: 1.5 }, ground: false });
    // bote salva-vidas (extração)
    b.floor(26, 10, 32, 16, 9, 'grating', 0.1); b.box([29, 9.6, 13], [3, 1.2, 5], 'container_orange', {}); b.sign('BALSA DE FUGA', [26.1, 11, 13], -Math.PI / 2, 2.4, 0.5, { bg: '#c0692a', fg: '#fff' });
    // iluminação
    for (const [x, y, z] of [[-10, 14.4, 0], [10, 14.4, 6], [-16, 20, -10], [14, 24, 4], [20, 12, -14]]) b.lights.push({ pos: [x, y, z], color: '#ffd29a', intensity: 8, distance: 18 });
    // pontos
    b.spawn('player', -22, 9.4, 18, 0); b.spawn('FT', -22, 9.4, 18, 0); b.spawn('FFA', 0, 9.4, 0);
    b.spawn('squad', -24, 9.4, 18, 0); b.spawn('squad', -20, 9.4, 18.5, 0);
    b.point('valvula1', 2, 9.4, -5); b.point('valvula2', 22, 9.4, -6.5); b.point('valvula3', 10, 21.4, 6); b.point('balsa', 29, 9.4, 11);
    ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'].forEach((n, i) => b.point(n, [-8, 8, 18, 10, -14, -4, 12, 20, 6, 16][i], [9.4, 9.4, 9.4, 15.4, 15.4, 15.4, 21.4, 21.4, 9.4, 15.4][i], [6, 10, -14, -18, -2, -12, 18, 8, -18, -18][i]));
    b.zone('nivel3', [4, 20, 4], [24, 26, 20]); b.zone('balsa', [25, 8, 9], [33, 13, 17]); b.zone('nivel2', [-26, 14, -20], [26, 19, 0]);
    b.callout('Convés de Produção', [-26, -20], [26, 20]); b.callout('Alojamentos', [-24, -18], [-6, -4]); b.callout('Heliponto', [4, 4], [24, 20]);
    b.ambient('sea', 0, 0, 0, { volume: 0.5, radius: 60 }); b.ambient('machine', 0, 10, 0, { volume: 0.3, radius: 25 });
    void R;
  },
};
