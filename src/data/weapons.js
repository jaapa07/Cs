// Arsenal do ZONA QUENTE (nomes e números fictícios, conforme o GDD). Fonte única de balanceamento.
// model: GLB do acervo CC0 · len: comprimento real (m) · rot: rotação para alinhar o cano a −Z
// grip/fore: pontos de empunhadura em fração do comprimento (0 = coronha, 1 = cano), altura relativa.
const W = (o) => ({
  reloadTime: 2.4, equipTime: 0.9, armorPen: 0.5, rangeFalloff: 0.97, moveSpeed: 240, pellets: 1, auto: false,
  spread: { base: 1, move: 4, jump: 12, crouch: 0.3 }, recoil: { pattern: [[0, 0]], recovery: 10, randomness: 0.05, kick: 1 },
  killReward: 300, range: 300, ...o,
});

export const WEAPONS = {
  p_guard: W({ id: 'p_guard', name: 'Guardiã 9', cat: 'Pistola', slot: 'secondary', team: 'FT', price: 200, damage: 34, rpm: 400, magazine: 13, reserve: 52, armorPen: 0.35, reloadTime: 2.2, rangeFalloff: 0.91,
    spread: { base: 0.9, move: 2.5, jump: 8, crouch: 0.25 }, recoil: { pattern: [[0, 0], [0, 1.8], [0.2, 3.2], [-0.3, 4.2], [0.3, 4.8]], recovery: 6, randomness: 0.1, kick: 1.2 },
    model: 'models/weapons/sv_pistol_2.glb', len: 0.21, rot: [0, Math.PI / 2, 0], tint: { Metal: '#3b3e42', LightMetal: '#56595e', Black: '#1d1e20' }, sound: 'pistol', pitch: 1.05, grip: [0.25, -0.35], fore: null, desc: 'Pistola padrão da Força Tarefa. Precisa no primeiro disparo.' }),
  p_viper: W({ id: 'p_viper', name: 'Víbora 9', cat: 'Pistola', slot: 'secondary', team: 'INS', price: 200, damage: 30, rpm: 400, magazine: 20, reserve: 120, armorPen: 0.35, reloadTime: 2.3, rangeFalloff: 0.9,
    spread: { base: 1.1, move: 2.6, jump: 8, crouch: 0.3 }, recoil: { pattern: [[0, 0], [0, 1.6], [-0.2, 2.9], [0.3, 3.8], [-0.2, 4.4]], recovery: 6, randomness: 0.12, kick: 1.1 },
    model: 'models/weapons/sv_pistol_1.glb', len: 0.21, rot: [0, Math.PI / 2, 0], sound: 'pistol', pitch: 1.12, grip: [0.25, -0.35], fore: null, desc: 'Pente de 20. A preferida da Maré Negra.' }),
  p_tiger: W({ id: 'p_tiger', name: 'Tigre .50', cat: 'Pistola pesada', slot: 'secondary', team: 'ALL', price: 700, damage: 63, rpm: 267, magazine: 7, reserve: 35, armorPen: 0.75, reloadTime: 2.2, moveSpeed: 230, rangeFalloff: 0.93,
    spread: { base: 1.4, move: 4, jump: 10, crouch: 0.4 }, recoil: { pattern: [[0, 0], [0, 4.5], [0.4, 7.5]], recovery: 3.5, randomness: 0.15, kick: 2.6 },
    model: 'models/weapons/sv_revolver_2.glb', len: 0.3, rot: [0, Math.PI / 2, 0], sound: 'pistol', pitch: 0.72, heavy: true, grip: [0.2, -0.35], fore: null, desc: 'Um tiro na cabeça derruba qualquer capacete.' }),
  s_wasp: W({ id: 's_wasp', name: 'Vespa', cat: 'Submetralhadora', slot: 'primary', team: 'ALL', price: 1250, damage: 27, rpm: 800, magazine: 30, reserve: 120, armorPen: 0.5, auto: true, reloadTime: 2.4, killReward: 600, rangeFalloff: 0.86,
    spread: { base: 1.6, move: 2.2, jump: 9, crouch: 0.4 }, recoil: { pattern: [[0, 0], [0, 0.8], [0.1, 1.6], [-0.2, 2.3], [-0.4, 2.9], [0.2, 3.4], [0.7, 3.8], [0.9, 4.0], [0.4, 4.1], [-0.3, 4.2], [-0.8, 4.2], [-0.5, 4.3]], recovery: 9, randomness: 0.12, kick: 0.6 },
    model: 'models/weapons/sf_smg_1.glb', len: 0.62, rot: [0, Math.PI / 2, 0], tint: { White: '#2d3033', Main: '#5b5f45' }, sound: 'rifle', pitch: 1.35, grip: [0.42, -0.25], fore: [0.72, -0.12], desc: 'Cadência alta, ótima em corredores.' }),
  s_mole: W({ id: 's_mole', name: 'Toupeira', cat: 'Submetralhadora', slot: 'primary', team: 'ALL', price: 1050, damage: 26, rpm: 857, magazine: 25, reserve: 100, armorPen: 0.5, auto: true, reloadTime: 2.2, killReward: 600, rangeFalloff: 0.85,
    spread: { base: 1.8, move: 2.3, jump: 9, crouch: 0.4 }, recoil: { pattern: [[0, 0], [0, 0.9], [-0.1, 1.8], [0.2, 2.5], [0.5, 3.1], [0.1, 3.5], [-0.6, 3.9], [-0.9, 4.1], [-0.4, 4.2], [0.3, 4.3]], recovery: 9, randomness: 0.14, kick: 0.55 },
    model: 'models/weapons/sf_ar_2.glb', len: 0.58, rot: [0, Math.PI / 2, 0], tint: { White: '#34373a', Main: '#7a6a4a' }, sound: 'rifle', pitch: 1.45, grip: [0.45, -0.3], fore: [0.75, -0.15], desc: 'Compacta e barata. Recompensa abates curtos.' }),
  sg_bull: W({ id: 'sg_bull', name: 'Touro 12', cat: 'Escopeta', slot: 'primary', team: 'ALL', price: 1200, damage: 26, pellets: 9, rpm: 70, magazine: 8, reserve: 32, armorPen: 0.3, reloadTime: 0.5, shellReload: true, moveSpeed: 220, killReward: 900, rangeFalloff: 0.7,
    spread: { base: 6.5, move: 1.5, jump: 4, crouch: 0 }, recoil: { pattern: [[0, 0], [0, 5]], recovery: 4, randomness: 0.1, kick: 3.2 },
    model: 'models/weapons/sv_shotgun_shortstock.glb', len: 0.9, rot: [0, Math.PI / 2, 0], sound: 'shotgun', pitch: 0.8, grip: [0.3, -0.3], fore: [0.62, -0.05], desc: 'Nove projéteis. Devastadora até 8 metros.' }),
  r_falcon: W({ id: 'r_falcon', name: 'Falcão', cat: 'Fuzil', slot: 'primary', team: 'INS', price: 2700, damage: 36, rpm: 600, magazine: 30, reserve: 90, armorPen: 0.78, auto: true, moveSpeed: 215, reloadTime: 2.5, rangeFalloff: 0.98,
    spread: { base: 0.55, move: 4.5, jump: 12, crouch: 0.35 }, recoil: { pattern: [[0, 0], [0, 1.3], [0, 2.7], [-0.3, 4.0], [-0.6, 5.0], [0.4, 5.8], [1.4, 6.3], [2.0, 6.6], [1.0, 6.8], [-0.8, 6.9], [-2.0, 6.9], [-2.4, 6.9], [-1.2, 7.0], [0.3, 7.0], [1.4, 7.1]], recovery: 7, randomness: 0.1, kick: 1 },
    model: 'models/weapons/sf_ar_3.glb', len: 0.88, rot: [0, Math.PI / 2, 0], tint: { White: '#3a3328', Main: '#6b4a2c', Grey: '#2a2a2a' }, sound: 'rifle', pitch: 0.92, grip: [0.36, -0.3], fore: [0.68, -0.12], desc: 'Dano alto: um tiro na cabeça mata mesmo com capacete.' }),
  r_eagle: W({ id: 'r_eagle', name: 'Águia', cat: 'Fuzil', slot: 'primary', team: 'FT', price: 2900, damage: 33, rpm: 666, magazine: 30, reserve: 90, armorPen: 0.7, auto: true, moveSpeed: 225, reloadTime: 3.1, rangeFalloff: 0.97,
    spread: { base: 0.5, move: 4, jump: 12, crouch: 0.35 }, recoil: { pattern: [[0, 0], [0, 1.1], [0.1, 2.3], [-0.2, 3.5], [-0.5, 4.4], [0.3, 5.1], [1.2, 5.6], [1.8, 5.9], [1.1, 6.0], [-0.4, 6.1], [-1.6, 6.1], [-2.2, 6.0], [-1.5, 6.0], [-0.2, 6.1], [1.0, 6.2]], recovery: 8, randomness: 0.08, kick: 0.9 },
    model: 'models/weapons/sf_ar_4.glb', len: 0.9, rot: [0, Math.PI / 2, 0], tint: { White: '#2f3236', Main: '#4b5a3c' }, sound: 'rifle', pitch: 1.0, grip: [0.38, -0.3], fore: [0.7, -0.12], desc: 'Fuzil padrão da Força Tarefa. Recuo controlável.' }),
  r_lynx: W({ id: 'r_lynx', name: 'Lince', cat: 'Fuzil', slot: 'primary', team: 'ALL', price: 1800, damage: 30, rpm: 666, magazine: 35, reserve: 90, armorPen: 0.7, auto: true, moveSpeed: 215, reloadTime: 2.6, rangeFalloff: 0.96,
    spread: { base: 0.9, move: 4.5, jump: 12, crouch: 0.4 }, recoil: { pattern: [[0, 0], [0, 1.2], [0.2, 2.5], [-0.1, 3.7], [-0.6, 4.6], [-0.2, 5.4], [0.8, 5.9], [1.4, 6.2], [0.6, 6.4], [-0.7, 6.5]], recovery: 7.5, randomness: 0.12, kick: 1 },
    model: 'models/weapons/sf_ar_1.glb', len: 0.92, rot: [0, Math.PI / 2, 0], tint: { White: '#45403a', Main: '#5d5d52' }, sound: 'rifle', pitch: 1.08, grip: [0.38, -0.25], fore: [0.68, -0.1], desc: 'Fuzil de rodada forçada: bom custo-benefício.' }),
  sn_hawk: W({ id: 'sn_hawk', name: 'Gavião', cat: 'Sniper leve', slot: 'primary', team: 'ALL', price: 1700, damage: 88, rpm: 48, magazine: 10, reserve: 90, armorPen: 0.85, moveSpeed: 230, reloadTime: 3.7, rangeFalloff: 0.99, scope: [2.5], bolt: true,
    spread: { base: 4, move: 12, jump: 20, crouch: 0 }, scopedSpread: 0.05, recoil: { pattern: [[0, 0], [0, 3]], recovery: 2, randomness: 0.1, kick: 2.2 },
    model: 'models/weapons/sf_sniper_3.glb', len: 1.05, rot: [0, Math.PI / 2, 0], tint: { White: '#3a3d33', Main: '#5f6a50' }, sound: 'sniper', pitch: 1.15, grip: [0.32, -0.28], fore: [0.6, -0.1], desc: 'Leve e rápida. Mata com um tiro na cabeça ou dois no corpo.' }),
  sn_condor: W({ id: 'sn_condor', name: 'Condor', cat: 'Sniper pesada', slot: 'primary', team: 'ALL', price: 4750, damage: 115, rpm: 41, magazine: 5, reserve: 30, armorPen: 0.97, moveSpeed: 200, reloadTime: 3.7, killReward: 100, rangeFalloff: 0.995, scope: [4, 10], bolt: true,
    spread: { base: 6, move: 20, jump: 30, crouch: 0 }, scopedSpread: 0.02, recoil: { pattern: [[0, 0], [0, 6]], recovery: 1.5, randomness: 0.05, kick: 3.4 },
    model: 'models/weapons/sf_sniper_2.glb', len: 1.2, rot: [0, Math.PI / 2, 0], tint: { White: '#2b2d2f', Main: '#3b4f5f' }, sound: 'sniper', pitch: 0.82, grip: [0.3, -0.25], fore: [0.58, -0.1], desc: 'Um tiro no tronco elimina. Lenta e cara.' }),
  m_rhino: W({ id: 'm_rhino', name: 'Rinoceronte', cat: 'Metralhadora', slot: 'primary', team: 'ALL', price: 5200, damage: 32, rpm: 750, magazine: 100, reserve: 200, armorPen: 0.75, auto: true, moveSpeed: 195, reloadTime: 5.5, rangeFalloff: 0.97,
    spread: { base: 2.4, move: 6, jump: 14, crouch: 0.8 }, recoil: { pattern: [[0, 0], [0, 1], [0.3, 2], [-0.3, 2.8], [0.5, 3.4], [-0.6, 3.9], [0.7, 4.2], [-0.7, 4.4], [0.6, 4.6], [-0.5, 4.7]], recovery: 6, randomness: 0.18, kick: 0.8 },
    model: 'models/weapons/sf_ar_5.glb', len: 1.05, rot: [0, Math.PI / 2, 0], tint: { White: '#2b2c2a', Main: '#4a4a3a' }, sound: 'rifle', pitch: 0.78, heavy: true, grip: [0.4, -0.3], fore: [0.7, -0.1], desc: 'Cem tiros de supressão. Pesada demais para correr.' }),
  knife: W({ id: 'knife', name: 'Faca tática', cat: 'Branca', slot: 'melee', team: 'ALL', price: 0, damage: 40, heavyDamage: 65, rpm: 120, magazine: Infinity, reserve: 0, range: 1.7, moveSpeed: 250, killReward: 1500, armorPen: 0.85,
    model: 'models/weapons/sv_knife.glb', len: 0.28, rot: [Math.PI / 2, 0, 0], sound: 'knife', desc: 'Silenciosa. Golpe forte com o botão direito.' }),
};

export const EQUIPMENT = {
  vest: { id: 'vest', name: 'Colete', price: 650, cat: 'Equipamento', desc: '100 de armadura no corpo.' },
  vesthelm: { id: 'vesthelm', name: 'Colete + capacete', price: 1000, cat: 'Equipamento', desc: 'Protege também a cabeça.' },
  kit: { id: 'kit', name: 'Kit de desarme', price: 400, cat: 'Equipamento', team: 'FT', desc: 'Desarma a carga em 5 s.' },
  he: { id: 'he', name: 'Granada HE', price: 300, cat: 'Granada', max: 1, desc: 'Até 98 de dano em 3,5 m.' },
  flash: { id: 'flash', name: 'Flash', price: 200, cat: 'Granada', max: 2, desc: 'Cega quem olha para ela.' },
  smoke: { id: 'smoke', name: 'Fumaça', price: 300, cat: 'Granada', max: 1, desc: 'Cortina por 18 s. Bloqueia a visão (inclusive dos bots).' },
  molotov: { id: 'molotov', name: 'Molotov', price: 400, cat: 'Granada', max: 1, team: 'INS', desc: 'Fogo por 7 s, 8 de dano por tique.' },
  incend: { id: 'incend', name: 'Incendiária', price: 500, cat: 'Granada', max: 1, team: 'FT', desc: 'Fogo por 7 s, 8 de dano por tique.' },
  decoy: { id: 'decoy', name: 'Decoy', price: 50, cat: 'Granada', max: 1, desc: 'Simula tiros e atrai bots.' },
};
export const GRENADE_IDS = ['he', 'flash', 'smoke', 'molotov', 'incend', 'decoy'];
export const MAX_GRENADES = 4;

export const BUY_MENU = [
  { cat: 'Pistolas', items: ['p_guard', 'p_viper', 'p_tiger'] },
  { cat: 'SMGs', items: ['s_wasp', 's_mole'] },
  { cat: 'Pesadas', items: ['sg_bull', 'm_rhino'] },
  { cat: 'Fuzis', items: ['r_lynx', 'r_falcon', 'r_eagle', 'sn_hawk', 'sn_condor'] },
  { cat: 'Equipamento', items: ['vest', 'vesthelm', 'kit'] },
  { cat: 'Granadas', items: ['flash', 'smoke', 'he', 'molotov', 'incend', 'decoy'] },
];

export const DEFAULT_PISTOL = { FT: 'p_guard', INS: 'p_viper' };
export function itemDef(id) { return WEAPONS[id] ?? EQUIPMENT[id]; }
export function availableFor(id, team) { const d = itemDef(id); return !!d && (!d.team || d.team === 'ALL' || d.team === team); }
