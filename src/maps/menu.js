// Diorama do menu principal: pátio de contêineres ao entardecer.
const P = 'models/props/', V = 'models/vehicles/';
export default {
  id: 'menu', name: 'Menu', subtitle: '', modes: [], seed: 3,
  outer: [{ mat: 'asphalt', y: -0.06 }],
  sky: { hdri: 'dusk', elevation: 7, azimuth: 250, turbidity: 9, rayleigh: 2.8, fog: '#b48a6a', fogDensity: 0.018, sunColor: '#ffb070', sunIntensity: 3.2, hemi: 0.55, hemiSky: '#ffd2b0', hemiGround: '#3a2c24', exposure: 0.9 },
  build(b) {
    b.floor(-40, -40, 40, 40, 0, 'asphalt', 0.4);
    b.container(-4, 0, -3.5, 0.08, 'container_blue'); b.container(-4, 2.6, -3.7, 0.04, 'container_orange'); b.container(3.5, 0, -4.2, -0.1, 'container_red');
    b.container(9, 0, -1, Math.PI / 2 - 0.2, 'container_green', { long: true });
    b.crate(-5.5, 0, 0.8, 1.2, 0.3); b.crate(-4.3, 0, 1.0, 1.0, -0.2); b.crate(-5.0, 1.2, 0.9, 0.9, 0.5);
    for (let i = 0; i < 4; i++) b.barrel(5.6 + (i % 2) * 0.65, 0, 0.5 + Math.floor(i / 2) * 0.65, i % 2 ? '#8a2f1d' : '#2f5d86');
    b.prop(V + 'car_cop_suv.glb', -9, 0, 3, { rotY: 0.9, fit: { l: 4.8 } });
    b.prop(P + 'cp_light_street_2.glb', 6.5, 0, -1.8, { fit: { h: 6 } });
    b.prop(V + 'tank3.glb', -13, 0, -9, { rotY: 0.6, fit: { l: 7 } });
    b.lamp([0.5, 3.2, 1.5], { color: '#ffd9a0', intensity: 3, distance: 8, panel: [0.01, 0.01, 0.01] });
    b.sign('ZONA QUENTE', [-4, 3.9, -2.2], 0.08, 3.2, 0.8, { bg: '#1b1b1b', fg: '#ff6a1f', border: '#ff6a1f' });
    b.spawn('FT', 0, 0, 3);
  },
};
