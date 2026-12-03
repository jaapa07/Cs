// tactics: chance de usar cobertura para recarregar/curar, parar para atirar e virar quando leva tiro.
// Cinco níveis de dificuldade (GDD §8.3). Todos os parâmetros afetam comportamento observável.
export const DIFFICULTY = {
  recruta:  { label: 'Recruta',  reaction: 0.62, aimError: 6.0, recoilControl: 0.2, headChance: 0.1,  turnSpeed: 5,  grenades: [],                              hearing: 0.35, fov: 110, sightRange: 55,  prefire: 0,   burstDiscipline: 0.2, strafe: 0.3, focus: 0.5, buySmart: 0.3, tactics: 0 },
  soldado:  { label: 'Soldado',  reaction: 0.4,  aimError: 3.5, recoilControl: 0.5, headChance: 0.3,  turnSpeed: 7,  grenades: ['smoke'],                       hearing: 0.6,  fov: 125, sightRange: 75,  prefire: 0,   burstDiscipline: 0.45, strafe: 0.5, focus: 0.7, buySmart: 0.6, tactics: 0.3 },
  veterano: { label: 'Veterano', reaction: 0.26, aimError: 1.8, recoilControl: 0.75, headChance: 0.55, turnSpeed: 10, grenades: ['smoke', 'flash', 'he', 'molotov', 'incend'], hearing: 0.85, fov: 140, sightRange: 100, prefire: 0.2, burstDiscipline: 0.7, strafe: 0.75, focus: 0.85, buySmart: 0.85, tactics: 0.6 },
  elite:    { label: 'Elite',    reaction: 0.18, aimError: 0.9, recoilControl: 0.9, headChance: 0.75, turnSpeed: 14, grenades: ['smoke', 'flash', 'he', 'molotov', 'incend'], hearing: 1.0,  fov: 150, sightRange: 130, prefire: 0.5, burstDiscipline: 0.85, strafe: 0.9, focus: 0.95, buySmart: 1, tactics: 0.85 },
  pesadelo: { label: 'Pesadelo', reaction: 0.12, aimError: 0.5, recoilControl: 0.97, headChance: 0.9, turnSpeed: 20, grenades: ['smoke', 'flash', 'he', 'molotov', 'incend'], hearing: 1.15, fov: 160, sightRange: 160, prefire: 0.8, burstDiscipline: 0.95, strafe: 1, focus: 1, buySmart: 1, tactics: 1 },
};
export const DIFF_ORDER = ['recruta', 'soldado', 'veterano', 'elite', 'pesadelo'];
