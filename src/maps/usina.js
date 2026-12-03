// USINA — complexo termelétrico desativado "Usina São Jorge". Bomba / TDM / FFA.
// Eixos: X leste(+)/oeste(−), Z sul(+, Força Tarefa)/norte(−, Insurgentes). 1 unidade = 1 m.
const P = 'models/props/', V = 'models/vehicles/';

export default {
  id: 'usina', name: 'Usina', subtitle: 'Termelétrica São Jorge — Cubatão (fictícia)',
  modes: ['bomba', 'casual', 'tdm', 'ffa', 'arena'],
  seed: 11, size: [116, 96],
  outer: [{ mat: 'dirt', y: -0.06 }],
  sky: { hdri: 'sunset_industrial', elevation: 22, azimuth: 235, turbidity: 8, rayleigh: 2.2, fog: '#c8b9a4', fogDensity: 0.0075, sunColor: '#ffd9a8', sunIntensity: 2.8, hemi: 0.75, hemiSky: '#d8d4ff', hemiGround: '#6b5745', exposure: 0.95 },
  ambience: 'industrial',
  preview: { pos: [-20, 28, 50], look: [0, 0, -5] },

  build(b) {
    const R = b.rng;
    b.boundary(-58, -48, 58, 48, 40);
    // ---------- terreno ----------
    b.floor(-58, -48, 58, 48, 0, 'concrete', 0.5);
    b.floor(-6, -48, 6, 48, 0.01, 'asphalt', 0.02, { solid: false });
    b.floor(-58, 26, 58, 30, 0.01, 'asphalt', 0.02, { solid: false });
    // muros externos
    b.wall(-58, -48, 58, -48, 7, 'concrete_wall', { t: 0.6, trim: 'concrete_dark' });
    b.wall(58, 48, -58, 48, 7, 'concrete_wall', { t: 0.6, trim: 'concrete_dark' });
    b.wall(-58, 48, -58, -48, 7, 'brick', { t: 0.6, trim: 'concrete_dark' });
    b.wall(58, -48, 58, 48, 7, 'brick', { t: 0.6, trim: 'concrete_dark' });

    // ---------- base insurgente (norte) ----------
    b.wall(-26, -30, 26, -30, 6, 'brick', { t: 0.5, openings: [{ at: 26, w: 7, h: 4.2 }], trim: 'concrete_dark' }); // portão do pátio (meio)
    b.container(0, 0, -36.5, 0, 'container_white', { long: true }); b.container(0.3, 2.6, -36.5, 0.03, 'container_red'); // bloqueia a linha de visão entre bases
    b.container(-18, 0, -40, 0, 'container_red');
    b.container(-18, 2.6, -40, 0, 'container_blue');
    b.container(14, 0, -42, Math.PI / 2, 'container_green');
    b.container(20, 0, -37, 0.2, 'container_orange', { long: true });
    b.crate(-8, 0, -36, 1.2); b.crate(-6.7, 0, -36.3, 1.0, 0.4); b.crate(-7.4, 1.2, -36.1, 0.9, 0.2);
    b.prop(V + 'car_suv.glb', 6, 0, -43, { rotY: 1.2, fit: { l: 4.6 }, collide: true, tint: { '*': null } });
    b.prop(V + 'tank2.glb', 34, 0, -41, { rotY: -0.3, fit: { l: 7 }, collide: true });
    for (let i = 0; i < 6; i++) b.barrel(-30 + i * 0.7, 0, -46 + (i % 2) * 0.6, i % 3 ? '#2f5d86' : '#8a2f1d');
    b.sign('ÁREA RESTRITA\nUSINA SÃO JORGE', [0, 4.6, -30.3], Math.PI, 5, 1.4, { bg: '#7a1f1a' });

    // ---------- galpão longo (oeste) ----------
    const gx0 = -50, gx1 = -26, gz0 = -30, gz1 = -8;
    b.floor(gx0, gz0, gx1, gz1, 0.02, 'concrete_dark', 0.05);
    b.wall(gx0, gz0, gx1, gz0, 8, 'corrugated_grey', { t: 0.3, openings: [{ at: 6, w: 5, h: 4.5 }] });
    b.wall(gx1, gz1, gx0, gz1, 8, 'corrugated_grey', { t: 0.3, openings: [{ at: 17, w: 6, h: 4.8 }] });
    b.wall(gx0, gz1, gx0, gz0, 8, 'corrugated_grey', { t: 0.3 });
    b.wall(gx1, gz0, gx1, gz1, 8, 'corrugated_grey', { t: 0.3, openings: [{ at: 15, w: 1.6, h: 1.3, sill: 1.4, glass: true, frame: 'metal_dark' }] });
    b.floor(gx0, gz0, gx1, gz1, 8.3, 'corrugated_grey', 0.3); // telhado
    for (let x = gx0 + 3; x < gx1; x += 4) b.box([x, 7.6, (gz0 + gz1) / 2], [0.3, 0.5, gz1 - gz0], 'metal_dark', { solid: false });
    for (let x = gx0 + 3; x < gx1; x += 6) b.lamp([x, 7.2, (gz0 + gz1) / 2], { intensity: 5, distance: 16 });
    b.catwalk(gx0 + 0.5, gz0 + 1, gx0 + 3.5, gz1 - 1, 3.6, { rails: 'b' });
    b.stairs(gx0 + 2, 0, gz1 - 6, 2.4, 5, 3.6, '-z', 'metal_plate', { rail: 'metal_dark' });
    b.crate(-40, 0, -24, 1.4); b.crate(-38.5, 0, -24.4, 1.2, 0.3); b.crate(-39.3, 1.4, -24.1, 1.1, 0.1);
    b.crate(-33, 0, -14, 1.2, 0.2); b.crate(-31.7, 0, -13.5, 1.2, -0.2);
    b.container(-35, 0, -19, Math.PI / 2, 'container_white');
    b.prop(P + 'kn_cardboardboxclosed.glb', -45, 0, -12, { fit: { h: 0.7 }, collide: true, surf: 'wood' });
    b.prop(P + 'kn_cardboardboxopen.glb', -44, 0, -11, { fit: { h: 0.7 }, rotY: 0.6 });
    b.prop(P + 'sv_gascan.glb', -28, 0, -27, { fit: { h: 0.45 } });
    b.sign('GALPÃO 2', [-38, 6, -8.1], 0, 3.5, 1, { bg: '#2b3a4a' });
    b.ambient('hum', -38, 5, -19, { volume: 0.25, radius: 18 });

    // ---------- bombsite A (pátio dos transformadores) ----------
    b.site('A', [-50, 0, -6], [-24, 6, 16], [-38, 0, 5]);
    b.floor(-50, -6, -24, 16, 0.02, 'concrete_dark', 0.04, { solid: false });
    b.floor(-41, 2, -35, 8, 0.03, 'hazard', 0.02, { solid: false });
    b.container(-46, 0, -1, 0, 'container_blue'); b.container(-46, 2.6, -1, 0, 'container_orange');
    b.container(-29, 0, 10, Math.PI / 2, 'container_red');
    // transformadores (blocos com aletas)
    for (const [x, z] of [[-40, 12], [-33, 12]]) {
      b.box([x, 1.3, z], [3.2, 2.6, 2.4], 'metal_plate', { surf: 'metal' });
      for (let i = -1.4; i <= 1.4; i += 0.35) b.box([x + i, 1.2, z - 1.3], [0.06, 2.0, 0.25], 'metal_dark', { solid: false });
      b.box([x, 2.9, z], [0.5, 0.6, 0.5], 'painted_white', { solid: false });
      b.prop(P + 'cp_ac_stacked.glb', x + 1.2, 2.6, z + 0.4, { fit: { h: 0.9 } });
    }
    b.crate(-30, 0, 0, 1.2, 0.3); b.crate(-30, 1.2, 0, 1.0, 0.1);
    b.box([-42, 0.5, 4], [0.8, 1.0, 3.5], 'concrete', {}); // mureta
    b.prop(P + 'cp_tank.glb', -26, 0, -4, { fit: { h: 2.2 }, collide: true });
    b.sign('A', [-24.2, 4, 4], -Math.PI / 2, 2, 2, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });
    b.pipe([-50, 5, 15], [-24, 5, 15], 0.3, 'metal_rust', { supports: 3 });

    // ---------- meio (pátio central) ----------
    b.wall(-24, -8, -14, -8, 5, 'brick', { t: 0.4 });
    b.wall(-14, -8, -14, 16, 5, 'brick', { t: 0.4, openings: [{ at: 7, w: 3.2, h: 3 }, { at: 18, w: 2.2, h: 1.4, sill: 1.2 }], trim: 'concrete_dark' }); // janela/porta do meio p/ A
    b.wall(14, -8, 14, 18, 5, 'brick', { t: 0.4, openings: [{ at: 9, w: 3, h: 3 }] });
    b.wall(14, -8, 24, -8, 5, 'brick', { t: 0.4 });
    // torre de resfriamento central (cobertura e informação)
    b.box([0, 2.5, -10], [8, 5, 6], 'concrete_wall', {});
    b.box([0, 5.3, -10], [8.6, 0.6, 6.6], 'concrete_dark', {});
    b.pipe([-4, 4.2, -6.6], [-4, 4.2, 6], 0.35, 'metal_rust', { supports: 2 });
    b.pipe([4, 4.2, -6.6], [4, 4.2, 6], 0.35, 'metal_rust', { supports: 2 });
    b.crate(-6, 0, 2, 1.3, 0.2); b.crate(6.5, 0, 6, 1.3, -0.3); b.crate(5.3, 0, 6.4, 1.0, 0.1);
    b.box([0, 0.6, 10], [6, 1.2, 0.5], 'concrete', {}); // mureta do meio
    b.prop(P + 'cp_light_street_2.glb', -8, 0, -2, { fit: { h: 6 } });
    b.prop(P + 'cp_light_street_2.glb', 8, 0, 12, { fit: { h: 6 }, rotY: Math.PI });
    b.prop(V + 'car_normalcar2.glb', -9, 0, 14, { rotY: 0.4, fit: { l: 4.2 }, collide: true });
    b.ambient('steam', 0, 4, -10, { volume: 0.35, radius: 20 });

    // ---------- túnel (leste) ----------
    const tx0 = 26, tx1 = 33;
    b.floor(tx0, -30, tx1, -6, 0.02, 'concrete_dark', 0.05);
    b.wall(tx0, -30, tx0, -6, 3.6, 'concrete_wall', { t: 0.4 });
    b.wall(tx1, -6, tx1, -30, 3.6, 'concrete_wall', { t: 0.4 });
    b.floor(tx0 - 0.2, -30, tx1 + 0.2, -6, 3.9, 'concrete_dark', 0.3);
    b.box([(tx0 + tx1) / 2, 6, -18], [tx1 - tx0 + 0.6, 4.2, 24], 'brick', {}); // massa sobre o túnel
    for (let z = -27; z < -6; z += 5) b.lamp([(tx0 + tx1) / 2, 3.6, z], { color: '#ffd29a', intensity: 4, distance: 9, panel: [0.25, 0.08, 1.0] });
    b.pipe([tx0 + 0.4, 3.0, -30], [tx0 + 0.4, 3.0, -6], 0.14, 'metal_dark');
    b.pipe([tx1 - 0.4, 2.7, -30], [tx1 - 0.4, 2.7, -6], 0.1, 'metal_rust');
    b.crate(31.6, 0, -15, 1.0, 0.2);
    b.sign('TÚNEL DE SERVIÇO', [29.5, 3.0, -30.25], Math.PI, 3, 0.6, { bg: '#2b3a4a' });
    b.ambient('drip', 30, 2, -18, { volume: 0.3, radius: 12 });

    // ---------- bombsite B (casa de máquinas) ----------
    const bx0 = 24, bx1 = 50, bz0 = -6, bz1 = 18;
    b.site('B', [27, 0, -4], [48, 6, 16], [38, 0, 6]);
    b.floor(bx0, bz0, bx1, bz1, 0.02, 'tiles_floor', 0.05);
    b.wall(bx0, bz0, bx1, bz0, 7, 'brick', { t: 0.4, openings: [{ at: 5.5, w: 5, h: 3.4 }] }); // do túnel
    b.wall(bx1, bz1, bx0, bz1, 7, 'brick', { t: 0.4, openings: [{ at: 14, w: 3.4, h: 3 }, { at: 5, w: 2.4, h: 1.4, sill: 1.6, glass: true, frame: 'metal_dark' }] }); // FT
    b.wall(bx0, bz1, bx0, bz0, 7, 'brick', { t: 0.4, openings: [{ at: 15, w: 2.8, h: 3 }, { at: 6, w: 3, h: 1.4, sill: 1.6, glass: true, frame: 'metal_dark' }] }); // do meio
    b.wall(bx1, bz0, bx1, bz1, 7, 'brick', { t: 0.4 });
    b.floor(bx0 - 0.2, bz0 - 0.2, bx1 + 0.2, bz1 + 0.2, 7.3, 'concrete_dark', 0.3);
    for (let z = bz0 + 3; z < bz1; z += 6) b.box([(bx0 + bx1) / 2, 6.7, z], [bx1 - bx0, 0.5, 0.3], 'metal_dark', { solid: false });
    for (const [x, z] of [[31, 0], [43, 0], [31, 12], [43, 12]]) b.lamp([x, 6.4, z], { intensity: 6, distance: 15 });
    // turbinas
    for (const [x, z] of [[36, 1], [36, 11]]) {
      b.box([x, 1.1, z], [7, 2.2, 3], 'metal_plate', { surf: 'metal' });
      b.box([x - 2, 2.6, z], [2.6, 1.0, 2.4], 'painted_dark', {});
      b.pipe([x + 3.5, 1.5, z], [x + 7, 1.5, z], 0.4, 'metal_rust');
      b.box([x + 0.8, 2.3, z], [3, 0.3, 3.2], 'hazard', { solid: false });
    }
    b.prop(P + 'cp_computer_large.glb', 48.5, 0, 6, { rotY: -Math.PI / 2, fit: { h: 2.6 }, collide: true });
    b.prop(P + 'cp_computer.glb', 48.6, 0, 9, { rotY: -Math.PI / 2, fit: { h: 1.6 }, collide: true });
    b.catwalk(44, bz0 + 0.5, 49.5, bz1 - 0.5, 3.2, { rails: 'a' });
    b.stairs(46.8, 0, bz1 - 6.5, 2.4, 4.5, 3.2, '-z', 'metal_plate', { rail: 'metal_dark' });
    b.crate(27, 0, 14, 1.2, 0.2); b.crate(28.3, 0, 14.4, 1.1, -0.1);
    b.sign('B', [37, 5, 17.75], Math.PI, 2, 2, { bg: '#c23b22', font: 'bold 150px Arial Black, sans-serif', w: 256, h: 256 });
    b.sign('CASA DE MÁQUINAS', [37, 5.4, -5.75], 0, 4, 0.7, { bg: '#2b3a4a' });
    b.ambient('machine', 36, 2, 6, { volume: 0.35, radius: 22 });

    // ---------- conector e base da Força Tarefa (sul) ----------
    b.wall(-24, 18, -14, 18, 4, 'concrete_wall', { t: 0.4 });
    b.wall(-50, 18, -32, 18, 4, 'concrete_wall', { t: 0.4 });
    b.box([-28, 0.6, 22], [3, 1.2, 0.6], 'concrete', {}); // barreira
    b.container(-44, 0, 23, 0, 'container_green');
    b.container(40, 0, 24, 0, 'container_orange'); b.container(40, 2.6, 24, 0, 'container_white');
    b.prop(V + 'car_cop_suv.glb', -10, 0, 38, { rotY: 0.3, fit: { l: 4.8 }, collide: true });
    b.prop(V + 'car_cop.glb', 12, 0, 40, { rotY: -0.5, fit: { l: 4.6 }, collide: true });
    b.prop(V + 'tank.glb', 32, 0, 40, { rotY: Math.PI + 0.2, fit: { l: 7.5 }, collide: true });
    b.prop(P + 'sv_tent.glb', -34, 0, 41, { fit: { l: 5 }, collide: true, surf: 'carpet' });
    b.crate(-22, 0, 36, 1.2); b.crate(-20.7, 0, 36.2, 1.0, 0.3);
    b.room(-3, 28.5, 3, 32.5, { h: 3, wallMat: 'plaster_branco', floorMat: 'concrete', ceilMat: 'concrete_dark', doors: { e: [{ at: 2, w: 1, h: 2.1 }], s: [{ at: 3, w: 2.4, h: 1, sill: 1, glass: true, frame: 'metal_dark' }] } }); // guarita
    b.sign('GUARITA', [0, 2.6, 32.65], 0, 1.6, 0.4, { bg: '#1f3b57' });
    b.prop(P + 'cp_light_street_1.glb', -50, 0, 30, { fit: { h: 6 } });
    b.prop(P + 'cp_light_street_1.glb', 50, 0, 30, { fit: { h: 6 }, rotY: Math.PI });
    b.sign('PORTARIA SUL', [0, 4.5, 47.7], Math.PI, 3.5, 0.8, { bg: '#1f3b57' });
    for (let i = 0; i < 8; i++) b.prop(P + 'st_streetlight_single.glb', -45 + i * 13, 0, 47, { fit: { h: 5 } });

    // chaminés de fundo (silhueta da usina)
    for (const [x, z, h] of [[-30, -60, 45], [-10, -64, 55], [20, -62, 40]]) {
      b.box([x, h / 2, z], [5, h, 5], 'brick', { solid: false });
      b.box([x, h + 0.4, z], [5.6, 0.8, 5.6], 'concrete_dark', { solid: false });
      for (let y = 8; y < h; y += 9) b.box([x, y, z], [5.2, 0.6, 5.2], 'hazard', { solid: false });
    }

    // ---------- jogabilidade ----------
    for (let i = 0; i < 8; i++) b.spawn('INS', -10 + (i % 4) * 4.5, 0, -44 + Math.floor(i / 4) * 3, Math.PI);
    for (let i = 0; i < 8; i++) b.spawn('FT', -10 + (i % 4) * 4.5, 0, 42 - Math.floor(i / 4) * 3, 0);
    b.buyzone('INS', [-30, -1, -48], [30, 6, -31]);
    b.buyzone('FT', [-30, -1, 32], [30, 6, 48]);
    [[-40, -20], [-20, 0], [0, 0], [8, -20], [30, -18], [40, 4], [-36, 26], [20, 36], [-45, 40], [45, -40], [-5, 20], [0, -40]].forEach(([x, z]) => b.spawn('FFA', x, 0, z, R() * 6.28));
    b.callout('Base Insurgente', [-58, -48], [58, -30]); b.callout('Galpão Longo', [-50, -30], [-26, -8]); b.callout('Bomb A', [-50, -8], [-24, 18]);
    b.callout('Meio', [-14, -30], [14, 18]); b.callout('Túnel', [24, -30], [36, -6]); b.callout('Bomb B', [24, -6], [50, 18]);
    b.callout('Conector', [-58, 18], [58, 30]); b.callout('Base Força Tarefa', [-58, 30], [58, 48]); b.callout('Corredor A', [-26, -8], [-14, 18]);
    b.callout('Pátio Norte', [24, -48], [58, -30]);
    // pontos táticos (IA)
    b.tactic('defend', -32, 0, 3, { site: 'A', look: [-38, -10] }); b.tactic('defend', -45, 0, 9, { site: 'A', look: [-30, -10] }); b.tactic('defend', -27, 0, 14, { site: 'A', look: [-14, 7] });
    b.tactic('defend', 30, 0, 6, { site: 'B', look: [26, -6] }); b.tactic('defend', 44, 0, 14, { site: 'B', look: [30, -6] }); b.tactic('snipe', 46, 3.2, 10, { site: 'B', look: [29, -6] });
    b.tactic('defend', -6, 0, 12, { site: 'mid', look: [0, -28] }); b.tactic('defend', 6, 0, 14, { site: 'mid', look: [0, -28] });
    b.tactic('postplant', -45, 0, 12, { site: 'A' }); b.tactic('postplant', -30, 0, -3, { site: 'A' }); b.tactic('postplant', -40, 0, -4, { site: 'A' });
    b.tactic('postplant', 46, 0, -3, { site: 'B' }); b.tactic('postplant', 29, 0, 15, { site: 'B' }); b.tactic('postplant', 44, 3.2, 2, { site: 'B' });
    b.tactic('choke', -38, 0, -10, { site: 'A', route: 'galpao' }); b.tactic('choke', 29.5, 0, -6, { site: 'B', route: 'tunel' }); b.tactic('choke', 0, 0, -26, { site: 'mid', route: 'meio' });
    b.point('rotA', -20, 0, 24); b.point('rotB', 20, 0, 24);
  },
};
