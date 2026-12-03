// BASE COSTEIRA MERIDIANO (fictícia) — base tomada pela Maré Negra: portão, quartéis, hangar, bunker de comando e plataforma de lançamento.
import { fence, colliderBox } from './helpers.js';
import * as THREE from 'three';
const P = 'models/props/', V = 'models/vehicles/';

export default {
  id: 'base', name: 'Base Costeira', subtitle: 'Ponta do Meridiano (fictícia)', modes: ['campanha'], seed: 83,
  outer: [{ mat: 'dirt', y: -0.06 }],
  sky: { hdri: 'night', elevation: 30, azimuth: 300, turbidity: 2, rayleigh: 0.6, fog: '#1c2533', fogDensity: 0.01, sunColor: '#a6bcff', sunIntensity: 1.2, hemi: 1.05, hemiSky: '#5b6f9c', hemiGround: '#1d1a17', exposure: 1.5, night: true },
  ambience: 'base', radarCut: 8, preview: { pos: [-50, 14, 40], look: [0, 2, 0] },
  build(b) {
    const R = b.rng;
    b.boundary(-60, -50, 60, 50, 40);
    b.floor(-60, -50, 60, 50, 0, 'dirt', 0.5);
    b.floor(-6, -50, 6, 50, 0.02, 'asphalt', 0.03, { solid: false }); b.floor(-60, -6, 60, 6, 0.02, 'asphalt', 0.03, { solid: false });
    fence(b, -60, 46, -8, 46, 3.2); fence(b, 8, 46, 60, 46, 3.2);
    b.box([-7, 2, 46], [1, 4, 1], 'concrete', {}); b.box([7, 2, 46], [1, 4, 1], 'concrete', {}); b.box([0, 1, 46], [12, 0.15, 0.15], 'hazard', { solid: false, rotZ: 0.6 });
    b.box([10, 1.6, 42], [3, 3.2, 3], 'concrete_wall', {}); b.sign('BASE MERIDIANO — ÁREA MILITAR', [0, 4.4, 46.3], Math.PI, 7, 0.9, { bg: '#2d3a2a', fg: '#e6e0c8' });
    // torres de vigia
    for (const [x, z] of [[-50, 40], [50, 40], [-50, -40], [50, -40]]) { for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) b.box([x + dx, 3, z + dz], [0.25, 6, 0.25], 'wood_dark', {}); b.floor(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 6, 'wood', 0.2); b.box([x, 7.6, z], [3.4, 0.2, 3.4], 'corrugated_grey', { solid: false }); b.lights.push({ pos: [x, 7, z], color: '#d8e4ff', intensity: 14, distance: 26 }); b.stairs(x + 2.4, 0, z, 1.2, 4, 6, z > 0 ? '-z' : '+z', 'wood'); }
    // quartéis (casernas)
    for (const [x, z] of [[-34, 26], [-34, 12], [34, 26]]) {
      b.room(x - 9, z - 4, x + 9, z + 4, { h: 3.4, wallMat: 'concrete_wall', floorMat: 'concrete_dark', ceilMat: 'corrugated_grey', doors: { s: [{ at: 9, w: 1.3, h: 2.3 }], n: [{ at: 4, w: 1.6, h: 1.1, sill: 1.1, glass: true }, { at: 14, w: 1.6, h: 1.1, sill: 1.1, glass: true }] } });
      for (let i = 0; i < 4; i++) b.prop(P + 'kn_bedsingle.glb', x - 7 + i * 4.4, 0.05, z + 2, { fit: { l: 2 }, rotY: Math.PI / 2, collide: true });
      b.lamp([x, 3.1, z], { intensity: 4, distance: 10 });
    }
    // hangar (arena do chefe)
    const hx0 = 18, hx1 = 50, hz0 = -34, hz1 = -10;
    b.floor(hx0, hz0, hx1, hz1, 0.03, 'concrete_dark', 0.05);
    b.wall(hx0, hz1, hx1, hz1, 10, 'corrugated_grey', { t: 0.4, openings: [{ at: 16, w: 12, h: 7 }] });
    b.wall(hx1, hz0, hx0, hz0, 10, 'corrugated_grey', { t: 0.4 }); b.wall(hx0, hz0, hx0, hz1, 10, 'corrugated_grey', { t: 0.4, openings: [{ at: 12, w: 2, h: 2.3 }] }); b.wall(hx1, hz1, hx1, hz0, 10, 'corrugated_grey', { t: 0.4 });
    b.floor(hx0, hz0, hx1, hz1, 10.4, 'corrugated_grey', 0.4);
    for (let x = hx0 + 4; x < hx1; x += 8) b.lamp([x, 9.6, -22], { intensity: 8, distance: 20 });
    b.prop(V + 'tank.glb', 28, 0, -24, { fit: { l: 7.5 }, collide: true, rotY: 0.4 }); b.prop(V + 'tank3.glb', 42, 0, -28, { fit: { l: 7 }, collide: true, rotY: -0.3 });
    for (let i = 0; i < 6; i++) b.crate(22 + (i % 3) * 1.4, 0.03, -32 + Math.floor(i / 3) * 1.4, 1.2, R());
    b.catwalk(hx0 + 1, hz0 + 1, hx1 - 1, hz0 + 4, 4.5, { rails: 'b' }); b.stairs(hx1 - 2.5, 0, hz0 + 10, 2.2, 6, 4.5, '-z', 'metal_plate', { rail: 'metal_dark' });
    // bunker de comando (concreto armado, paredes grossas)
    b.room(-28, -34, -8, -16, { y: 0, h: 3.8, t: 0.8, wallMat: 'concrete_wall', floorMat: 'tiles_floor', ceilMat: 'concrete_dark', ceilingThick: 0.8, doors: { n: [{ at: 10, w: 2.4, h: 2.6 }], e: [{ at: 4, w: 1.2, h: 2.2 }] } });
    b.box([-18, 4.8, -25], [21, 1.2, 19], 'dirt', { solid: false }); // cobertura de terra
    for (const x of [-26, -10]) b.prop(P + 'cp_computer_large.glb', x, 0.05, -32, { fit: { h: 2.6 }, collide: true });
    b.box([-18, 0.6, -31], [6, 1.2, 1.4], 'painted_dark', {}); b.box([-18, 1.25, -31.3], [5.6, 0.1, 0.9], 'light_blue', { solid: false });
    b.prop(P + 'cp_tv_1.glb', -18, 1.3, -33, { fit: { h: 1.4 } });
    for (const [x, z] of [[-24, -25], [-12, -25]]) b.lamp([x, 3.5, z], { color: '#bfe6ff', intensity: 4, distance: 10 });
    b.sign('COMANDO DE LANÇAMENTO', [-18, 3.2, -15.5], 0, 4, 0.6, { bg: '#7a1f1a' });
    // plataforma de lançamento com a ogiva PEM
    b.floor(-40, -46, -16, -40, 0.3, 'concrete', 0.3);
    b.box([-28, 2.5, -43], [4, 5, 4], 'metal_dark', {});
    const lathe = new THREE.LatheGeometry([[0, 0], [1.1, 0], [1.1, 9], [0.9, 10.5], [0.4, 11.6], [0, 12]].map(([x, y]) => new THREE.Vector2(x, y)), 20); lathe.translate(-28, 5, -43);
    b.addGeo(lathe, 'painted_white', { solid: true, surf: 'metal' });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; b.box([-28 + Math.cos(a) * 1.4, 6.2, -43 + Math.sin(a) * 1.4], [0.15, 2.4, 1.4], 'hazard', { rotY: -a, solid: false }); }
    b.lights.push({ pos: [-28, 9, -38], color: '#ff3b2a', intensity: 12, distance: 20 });
    b.box([-34, 4, -43], [0.4, 8, 0.4], 'hazard', {}); b.box([-31, 8, -43], [6, 0.4, 0.4], 'hazard', { solid: false });
    // radar e antenas
    b.prop(P + 'cp_antenna_2.glb', 44, 0, 30, { fit: { h: 6 } }); b.prop(P + 'cp_antenna_1.glb', 40, 0, 36, { fit: { h: 12 } });
    // veículos e cobertura
    b.prop(V + 'car_cop_suv.glb', -12, 0, 30, { rotY: 0.6, fit: { l: 4.8 }, collide: true, tint: { '*': '#2d3a2a' } });
    b.prop(V + 'tank2.glb', 12, 0, 14, { rotY: -1.2, fit: { l: 7 }, collide: true });
    for (const [x, z] of [[-10, 10], [10, -12], [-14, -4], [16, 0], [0, 22], [-22, 38]]) { b.box([x, 0.55, z], [3, 1.1, 0.8], 'concrete', {}); }
    for (let i = 0; i < 8; i++) b.barrel(-44 + (i % 4) * 0.7, 0, -6 + Math.floor(i / 4) * 0.7, '#3f6b43');
    b.container(30, 0, 6, 0.1, 'container_green'); b.container(30, 2.6, 6, 0.05, 'container_white'); b.container(-40, 0, -24, Math.PI / 2, 'container_red');
    for (const [x, z] of [[-6, 34], [6, 20], [-6, 0], [6, -20], [-20, 6], [24, -6]]) b.lights.push({ pos: [x, 6, z], color: '#ffd29a', intensity: 9, distance: 20 }), b.prop(P + 'cp_light_street_1.glb', x, 0, z, { fit: { h: 6 } });
    // mar ao sul (penhasco)
    b.floor(-60, -50, 60, -47, 0.5, 'concrete_dark', 0.5);
    b.ambient('sea', 0, 0, -50, { volume: 0.4, radius: 50 }); b.ambient('hum', -18, -2, -26, { volume: 0.3, radius: 12 }); b.ambient('amb_wind', 0, 4, 0, { volume: 0.2, radius: 60 });
    // pontos
    b.spawn('player', 0, 0.05, 48.5, 0); b.spawn('FT', 0, 0.05, 48.5, 0); b.spawn('FFA', 0, 0, 0);
    b.spawn('squad', -2, 0.05, 49, 0); b.spawn('squad', 2, 0.05, 49, 0); b.spawn('squad', 0, 0.05, 49.5, 0);
    b.point('portao', 0, 0, 44); b.point('patio', 0, 0, 10); b.point('hangar', 34, 0, -20); b.point('bunker', -18, 0, -10); b.point('console', -18, 0.05, -29.8); b.point('boss', 34, 0, -26);
    ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b12'].forEach((n, i) => b.point(n, [-34, -30, 34, 30, -8, 12, -30, 22, 28, 44, -20, -12][i], [0, 0, 0, 0, 0, 0, 0, 0, 0, 4.5, 0, 0][i], [22, 10, 22, 8, 12, -6, -6, -14, -30, -32, -22, -28][i]));
    b.zone('patio', [-30, -1, -6], [30, 6, 30]); b.zone('hangar', [hx0, -1, hz0], [hx1, 8, hz1]); b.zone('bunker', [-28, -1, -34], [-8, 4, -16]); b.zone('portao', [-10, -1, 36], [10, 6, 50]);
    b.callout('Portão', [-10, 36], [10, 50]); b.callout('Casernas', [-44, 6], [-24, 32]); b.callout('Pátio', [-24, -6], [24, 36]); b.callout('Hangar', [hx0, hz0], [hx1, hz1]); b.callout('Bunker de Comando', [-30, -36], [-6, -9]); b.callout('Plataforma de Lançamento', [-40, -50], [-16, -36]);
    void colliderBox;
  },
};
