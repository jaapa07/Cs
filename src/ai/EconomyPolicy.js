// Decisão de compra dos bots (GDD §8.4). Retorna lista ordenada de itens a tentar comprar.
export function decideBuy({ money, side, teamAvg, pistolRound, lossStreak, role, smart = 1, rng = Math.random, allowed = null }) {
  const list = [];
  const rifle = side === 'FT' ? 'r_eagle' : 'r_falcon';
  const ok = id => !allowed || allowed.includes(id);
  if (pistolRound) {
    if (rng() < 0.5 * smart) list.push('vest'); else list.push(rng() < 0.5 ? 'p_tiger' : 'flash');
    if (side === 'FT' && rng() < 0.4) list.push('kit');
    return list.filter(ok);
  }
  const fullBuy = money >= 4000 || (money >= 3700 && rng() < 0.5);
  const forceBuy = !fullBuy && (lossStreak >= 2 || teamAvg >= 2500 || rng() > smart);
  const eco = !fullBuy && !forceBuy && teamAvg < 2200 * smart;
  if (eco) { if (money >= 700 && rng() < 0.4) list.push('p_tiger'); else if (money >= 650 && rng() < 0.5) list.push('vest'); return list.filter(ok); }
  if (fullBuy) {
    if (role === 'awper' && money >= 6200) list.push('sn_condor');
    else if (role === 'support' && money >= 6500 && rng() < 0.25) list.push('m_rhino');
    else list.push(rng() < 0.12 ? 'sn_hawk' : rifle);
    list.push('vesthelm');
    if (side === 'FT') list.push('kit');
    list.push('smoke', 'flash', rng() < 0.6 ? 'he' : side === 'FT' ? 'incend' : 'molotov', 'flash');
  } else {
    list.push(money >= 2900 ? 'r_lynx' : money >= 1700 ? (rng() < 0.5 ? 's_wasp' : 'sg_bull') : money >= 1100 ? 's_mole' : 'p_tiger');
    list.push('vest', 'flash', 'smoke');
  }
  return list.filter(ok);
}
