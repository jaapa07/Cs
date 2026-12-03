import usina from './usina.js';
import favela from './favela.js';
import terminal from './terminal.js';
import treino from './treino.js';
import menu from './menu.js';
import porto, { buildPorto } from './porto.js';
import estacao from './estacao.js';
import telhados from './telhados.js';
import plataforma from './plataforma.js';
import base from './base.js';

/** Variantes de iluminação para a campanha (mesma geometria, outro horário e outras rotas de patrulha). */
const porto_noite = {
  ...porto, id: 'porto_noite', name: 'Porto de Itaquara (noite)', seed: 42,
  sky: { hdri: 'night', elevation: 25, azimuth: 40, turbidity: 2, rayleigh: 0.5, fog: '#1b2433', fogDensity: 0.012, sunColor: '#9db4ff', sunIntensity: 1.1, hemi: 1.0, hemiSky: '#5a6f9c', hemiGround: '#1d1a18', exposure: 1.5, night: true },
  build(b) { buildPorto(b, true); },
};
const usina_noite = {
  ...usina, id: 'usina_noite', name: 'Usina (noite)', modes: ['campanha'],
  sky: { hdri: 'night', elevation: 28, azimuth: 200, turbidity: 2, rayleigh: 0.5, fog: '#1b2230', fogDensity: 0.011, sunColor: '#9db4ff', sunIntensity: 1.1, hemi: 1.0, hemiSky: '#5a6f9c', hemiGround: '#1d1a18', exposure: 1.5, night: true },
  build(b) {
    usina.build(b);
    // holofotes adicionais e pontos da missão "Fumaça e Espelhos"
    for (const [x, z] of [[-30, 20], [0, 0], [30, 20], [-38, -18], [36, 6], [0, -38]]) b.lights.push({ pos: [x, 6, z], color: '#ffcf8a', intensity: 12, distance: 24 });
    b.spawn('player', 0, 0.05, 44, 0); b.spawn('squad', -2, 0.05, 44, 0); b.spawn('squad', 2, 0.05, 44, 0); b.spawn('squad', 0, 0.05, 46, 0);
    b.point('entrada', 0, 0, 30); b.point('meio', 0, 0, 4); b.point('controle', 38, 0, 6); b.point('fumaca1', -14, 0, 8); b.point('fumaca2', 24, 0, 7);
    ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10', 'u11', 'u12'].forEach((n, i) => b.point(n, [-30, -8, 8, -6, 6, 30, 44, 46, 31, 40, 29, 28][i], [0, 0, 0, 0, 0, 0, 0, 3.2, 0, 0, 0, 0][i], [10, 12, 14, -2, -16, 14, 14, 10, 0, -2, -16, -24][i]));
    b.zone('controle', [24, -1, -6], [50, 6, 18]); b.zone('meio', [-14, -1, -30], [14, 6, 18]);
  },
};

export const MAPS = { usina, favela, terminal, treino, menu, porto, porto_noite, estacao, telhados, plataforma, base, usina_noite };
export const COMPETITIVE_MAPS = ['usina', 'favela', 'terminal'];
export const PREVIEW_MAPS = ['usina', 'favela', 'terminal', 'treino', 'porto', 'porto_noite', 'estacao', 'telhados', 'plataforma', 'base', 'usina_noite'];
