// Economia do modo Bomba (valores do GDD, seção 5.3). Funções puras, testadas em tests/unit.
export const ECON = {
  startMoney: 800, maxMoney: 16000, winElim: 3250, winBomb: 3500, winDefuse: 3500, winTime: 3250,
  lossBase: 1400, lossStep: 500, lossMax: 3400, plantBonus: 300, plantTeamLossBonus: 800,
};

/** Bônus de derrota consecutiva: 1400, 1900, 2400, 2900, 3400 (teto). */
export function lossBonus(streak) { return Math.min(ECON.lossMax, ECON.lossBase + ECON.lossStep * Math.max(0, streak - 1)); }

export function winReward(reason) { return reason === 'bomb' ? ECON.winBomb : reason === 'defuse' ? ECON.winDefuse : reason === 'time' ? ECON.winTime : ECON.winElim; }

export function addMoney(cur, n) { return Math.max(0, Math.min(ECON.maxMoney, cur + n)); }

/** Pagamento de fim de round para um time: retorna valor por jogador. */
export function roundPayout({ won, reason, lossStreak, side, planted }) {
  if (won) return winReward(reason);
  let v = lossBonus(lossStreak);
  if (side === 'INS' && planted) v += ECON.plantTeamLossBonus;
  return v;
}

/** Tenta comprar: retorna { ok, money, reason }. */
export function tryBuy(money, price) { if (price > money) return { ok: false, money, reason: 'Dinheiro insuficiente' }; return { ok: true, money: money - price }; }
