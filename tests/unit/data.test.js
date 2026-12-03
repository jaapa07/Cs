import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { WEAPONS, EQUIPMENT, BUY_MENU } from '../../src/data/weapons.js';
import { MISSIONS } from '../../src/campaign/missions.js';
import { DIFFICULTY, DIFF_ORDER } from '../../src/ai/Difficulty.js';

describe('arsenal', () => {
  it('possui as 13 armas do GDD', () => {
    expect(Object.values(WEAPONS).map(w => w.name).sort()).toEqual(['Condor', 'Faca tática', 'Falcão', 'Gavião', 'Guardiã 9', 'Lince', 'Rinoceronte', 'Tigre .50', 'Toupeira', 'Touro 12', 'Vespa', 'Víbora 9', 'Águia'].sort());
  });
  it('preços e atributos do GDD', () => {
    const exp = { p_guard: [200, 34, 400, 13], p_viper: [200, 30, 400, 20], p_tiger: [700, 63, 267, 7], s_wasp: [1250, 27, 800, 30], s_mole: [1050, 26, 857, 25], sg_bull: [1200, 26, 70, 8], r_falcon: [2700, 36, 600, 30], r_eagle: [2900, 33, 666, 30], r_lynx: [1800, 30, 666, 35], sn_hawk: [1700, 88, 48, 10], sn_condor: [4750, 115, 41, 5], m_rhino: [5200, 32, 750, 100] };
    for (const [id, [price, dmg, rpm, mag]] of Object.entries(exp)) expect([WEAPONS[id].price, WEAPONS[id].damage, WEAPONS[id].rpm, WEAPONS[id].magazine]).toEqual([price, dmg, rpm, mag]);
  });
  it('todo modelo de arma existe no disco', () => { for (const w of Object.values(WEAPONS)) expect(fs.existsSync('public/assets/' + w.model), w.model).toBe(true); });
  it('todos os equipamentos do GDD', () => { expect(Object.keys(EQUIPMENT).sort()).toEqual(['decoy', 'flash', 'he', 'incend', 'kit', 'molotov', 'smoke', 'vest', 'vesthelm'].sort()); });
  it('menu de compra só referencia itens existentes', () => { for (const c of BUY_MENU) for (const id of c.items) expect(WEAPONS[id] ?? EQUIPMENT[id], id).toBeTruthy(); });
});

describe('dificuldades', () => {
  it('cinco níveis com progressão monotônica', () => {
    expect(DIFF_ORDER).toEqual(['recruta', 'soldado', 'veterano', 'elite', 'pesadelo']);
    for (let i = 1; i < DIFF_ORDER.length; i++) { const a = DIFFICULTY[DIFF_ORDER[i - 1]], b = DIFFICULTY[DIFF_ORDER[i]]; expect(b.reaction).toBeLessThan(a.reaction); expect(b.aimError).toBeLessThan(a.aimError); expect(b.headChance).toBeGreaterThan(a.headChance); }
  });
});

describe('missões', () => {
  it('oito missões oficiais na ordem do GDD', () => { expect(MISSIONS.map(m => m.name)).toEqual(['Primeiro Contato', 'Silêncio na Doca', 'Bairro Alto', 'Linha Quebrada', 'Olho do Gavião', 'Fumaça e Espelhos', 'Queda Livre', 'Meridiano']); });
  it('não reutiliza o mesmo cenário em todas', () => { expect(new Set(MISSIONS.map(m => m.map)).size).toBeGreaterThanOrEqual(7); });
  for (const m of MISSIONS) it(`${m.id}: objetivos referenciam grupos/alvos existentes e cada uma tem briefing, estrelas e diálogos`, () => {
    expect(m.briefing.length).toBeGreaterThan(0); expect(m.stars.time).toBeGreaterThan(0);
    expect(m.triggers.some(t => t.actions.some(a => a.say))).toBe(true);
    expect(m.triggers.some(t => t.actions.some(a => a.checkpoint)) || m.objectives.length <= 2).toBe(true);
    for (const o of m.objectives) {
      if (o.group) expect(m.groups[o.group], o.id).toBeTruthy();
      if (o.target) expect(m.interactables.find(i => i.id === o.target), o.id).toBeTruthy();
    }
    for (const t of m.triggers) for (const a of t.actions) { if (a.spawn) expect(m.groups[a.spawn], a.spawn).toBeTruthy(); if (a.objective) expect(m.objectives.find(o => o.id === a.objective)).toBeTruthy(); }
  });
});
