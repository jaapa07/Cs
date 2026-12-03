import { describe, it, expect } from 'vitest';
import { lossBonus, roundPayout, addMoney, tryBuy, ECON, winReward } from '../../src/game/rules/Economy.js';
import { decideBuy } from '../../src/ai/EconomyPolicy.js';

describe('economia (GDD 5.3)', () => {
  it('bônus de derrota escalona e respeita o teto', () => { expect([1, 2, 3, 4, 5, 6].map(lossBonus)).toEqual([1400, 1900, 2400, 2900, 3400, 3400]); });
  it('vitórias por objetivo pagam mais', () => { expect(winReward('bomb')).toBe(3500); expect(winReward('defuse')).toBe(3500); expect(winReward('elim')).toBe(3250); expect(winReward('time')).toBe(3250); });
  it('insurgentes que plantaram e perderam ganham +800', () => {
    expect(roundPayout({ won: false, reason: 'defuse', lossStreak: 1, side: 'INS', planted: true })).toBe(2200);
    expect(roundPayout({ won: false, reason: 'defuse', lossStreak: 1, side: 'FT', planted: true })).toBe(1400);
  });
  it('dinheiro nunca passa de $16.000 nem fica negativo', () => { expect(addMoney(15900, 3500)).toBe(ECON.maxMoney); expect(addMoney(100, -300)).toBe(0); });
  it('compra sem dinheiro falha', () => { expect(tryBuy(500, 2700).ok).toBe(false); expect(tryBuy(3000, 2700)).toEqual({ ok: true, money: 300 }); });
});

describe('compra dos bots', () => {
  const rng = () => 0.3;
  it('round de pistola não compra fuzil', () => { const l = decideBuy({ money: 800, side: 'FT', teamAvg: 800, pistolRound: true, lossStreak: 0, role: 'rifler', rng }); expect(l.some(i => i.startsWith('r_'))).toBe(false); });
  it('com dinheiro sobrando compra fuzil do lado certo e colete', () => {
    expect(decideBuy({ money: 6000, side: 'FT', teamAvg: 6000, pistolRound: false, lossStreak: 0, role: 'rifler', rng })).toEqual(expect.arrayContaining(['r_eagle', 'vesthelm', 'kit']));
    expect(decideBuy({ money: 6000, side: 'INS', teamAvg: 6000, pistolRound: false, lossStreak: 0, role: 'rifler', rng })).toContain('r_falcon');
  });
  it('awper rico compra a Condor', () => { expect(decideBuy({ money: 7000, side: 'INS', teamAvg: 6000, pistolRound: false, lossStreak: 0, role: 'awper', rng })[0]).toBe('sn_condor'); });
  it('respeita lista de armas permitidas (arenas)', () => { const l = decideBuy({ money: 7000, side: 'INS', teamAvg: 6000, pistolRound: false, lossStreak: 0, role: 'awper', rng, allowed: ['sn_hawk'] }); expect(l.every(i => i === 'sn_hawk')).toBe(true); });
});
