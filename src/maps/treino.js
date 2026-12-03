// Estande de treinamento da Força Tarefa (Base Meridiano): raias de tiro com marcações de distância.
const P = 'models/props/';
export default {
  id: 'treino', name: 'Estande de Treinamento', subtitle: 'Centro de treinamento da Força Tarefa Meridiano', modes: ['treino'], seed: 5,
  outer: [{ mat: 'grass', y: -0.06 }],
  sky: { hdri: 'day_clear', elevation: 40, azimuth: 160, turbidity: 4, fog: '#bcc8d2', fogDensity: 0.004, sunIntensity: 2.6 },
  ambience: 'outdoor',
  preview: { pos: [0, 4, 6], look: [0, 1, -30] },
  build(b) {
    b.boundary(-30, -70, 30, 12, 20);
    b.floor(-30, -70, 30, 12, 0, 'dirt', 0.4);
    b.floor(-8, -2, 8, 10, 0.05, 'concrete', 0.08);
    // cabines de tiro
    for (let i = -3; i <= 3; i++) { b.box([i * 2.2, 0.55, -2.2], [0.08, 1.1, 1.4], 'wood', {}); b.box([i * 2.2 + 1.1, 1.0, -2.6], [2.2, 0.06, 0.5], 'wood_dark', {}); }
    b.box([0, 2.6, -1.4], [16, 0.12, 3], 'corrugated_grey', {});
    for (const x of [-8, 8]) b.box([x, 1.3, -1.4], [0.15, 2.6, 0.15], 'metal_dark', {});
    // marcações de distância e taludes
    for (const d of [10, 20, 30, 40, 50]) { b.box([0, 0.03, -2 - d], [56, 0.02, 0.25], 'painted_white', { solid: false }); b.sign(`${d} m`, [-24, 1.2, -2 - d], 0, 1.4, 0.6, { bg: '#1f3b57' }); b.box([-24, 0.5, -2 - d - 0.05], [0.1, 1, 0.1], 'metal_dark', { solid: false }); }
    b.box([0, 3, -64], [60, 6, 6], 'dirt', {}); b.box([-27, 2, -30], [4, 4, 64], 'dirt', {}); b.box([27, 2, -30], [4, 4, 64], 'dirt', {});
    // obstáculos (para alvos móveis atrás de coberturas)
    for (const [x, z] of [[-10, -18], [6, -24], [-4, -34], [12, -40], [-14, -46]]) b.box([x, 0.6, z], [3, 1.2, 0.5], 'concrete', {});
    for (const [x, z] of [[14, -14], [-16, -28], [2, -44]]) b.crate(x, 0, z, 1.2, 0.3);
    b.prop(P + 'kn_desk.glb', 4, 0.05, 6, { fit: { h: 0.8 }, rotY: Math.PI });
    b.prop(P + 'sv_radio.glb', 4, 0.86, 6, { fit: { h: 0.25 } });
    b.sign('ESTANDE DE TIRO — FT MERIDIANO', [0, 3.1, -2.9], 0, 6, 0.7, { bg: '#1b1b1b', fg: '#ff6a1f', border: '#ff6a1f' });
    b.lamp([0, 2.5, -1.2], { intensity: 4, distance: 10, panel: [6, 0.05, 0.3] });
    b.spawn('player', 0, 0.05, 0.5, 0); b.spawn('FT', 0, 0.05, 0.5, 0);
    b.callout('Cabine', [-8, -3], [8, 10]); b.callout('Raia', [-30, -70], [30, -3]);
  },
};
