import { describe, it, expect } from 'vitest';
import { computeDamage, effectiveSpread, explosionDamage, flashDuration, ZONE_MULT } from '../../src/game/rules/Combat.js';
import { WEAPONS } from '../../src/data/weapons.js';

describe('dano', () => {
  const eagle = WEAPONS.r_eagle;
  it('tiro na cabeça sem capacete multiplica por 4', () => {
    const d = computeDamage(eagle, 'head', 0, { armor: 0, helmet: false });
    expect(d.health).toBe(Math.round(33 * 4));
    expect(d.armor).toBe(0);
  });
  it('colete reduz dano no peito conforme a penetração da arma', () => {
    const sem = computeDamage(eagle, 'chest', 0, { armor: 0, helmet: false }).health;
    const com = computeDamage(eagle, 'chest', 0, { armor: 100, helmet: false });
    expect(com.health).toBeLessThan(sem);
    expect(com.health).toBe(Math.round(33 * 0.7));
    expect(com.armor).toBeGreaterThan(0);
  });
  it('capacete protege a cabeça; pernas nunca são protegidas', () => {
    const sem = computeDamage(eagle, 'head', 0, { armor: 100, helmet: false }).health;
    const com = computeDamage(eagle, 'head', 0, { armor: 100, helmet: true }).health;
    expect(com).toBeLessThan(sem);
    expect(computeDamage(eagle, 'legs', 0, { armor: 100, helmet: true }).health).toBe(computeDamage(eagle, 'legs', 0, { armor: 0, helmet: false }).health);
  });
  it('Falcão mata com um tiro na cabeça mesmo com capacete (GDD)', () => {
    expect(computeDamage(WEAPONS.r_falcon, 'head', 10, { armor: 100, helmet: true }).health).toBeGreaterThanOrEqual(100);
  });
  it('Condor mata com um tiro no peito com colete', () => {
    expect(computeDamage(WEAPONS.sn_condor, 'chest', 30, { armor: 100, helmet: true }).health).toBeGreaterThanOrEqual(100);
  });
  it('dano cai com a distância e com penetração', () => {
    const perto = computeDamage(WEAPONS.s_wasp, 'chest', 2, { armor: 0 }).health;
    const longe = computeDamage(WEAPONS.s_wasp, 'chest', 60, { armor: 0 }).health;
    expect(longe).toBeLessThan(perto);
    expect(computeDamage(eagle, 'chest', 0, { armor: 0 }, 0.5).health).toBe(Math.round(33 * 0.5));
  });
  it('armadura insuficiente devolve o excedente para a vida', () => {
    const d = computeDamage(WEAPONS.p_tiger, 'chest', 0, { armor: 3, helmet: false });
    expect(d.armor).toBe(3);
    expect(d.health).toBeGreaterThan(Math.round(63 * 0.75));
  });
  it('multiplicadores de zona conforme GDD', () => { expect(ZONE_MULT).toMatchObject({ head: 4, chest: 1, stomach: 1.25, legs: 0.75 }); });
});

describe('precisão', () => {
  it('parado é mais preciso que correndo, agachado mais que em pé, no ar é o pior', () => {
    const d = WEAPONS.r_eagle;
    const parado = effectiveSpread(d, {}); const correndo = effectiveSpread(d, { speed01: 1 }); const agachado = effectiveSpread(d, { crouched: true }); const ar = effectiveSpread(d, { airborne: true });
    expect(correndo).toBeGreaterThan(parado); expect(agachado).toBeLessThan(parado); expect(ar).toBeGreaterThan(correndo);
  });
  it('luneta reduz drasticamente a dispersão da sniper', () => { const d = WEAPONS.sn_condor; expect(effectiveSpread(d, { scoped: true })).toBeLessThan(effectiveSpread(d, {}) / 10); });
});

describe('granadas', () => {
  it('HE: dano máximo no centro e zero fora do raio', () => { expect(explosionDamage(98, 5, 0, 0).health).toBe(98); expect(explosionDamage(98, 5, 6, 0).health).toBe(0); });
  it('HE: colete absorve parte do dano', () => { expect(explosionDamage(98, 5, 1, 100).health).toBeLessThan(explosionDamage(98, 5, 1, 0).health); });
  it('flash: olhar para a granada cega mais e paredes bloqueiam', () => {
    expect(flashDuration(1, 5, true)).toBeGreaterThan(flashDuration(-1, 5, true));
    expect(flashDuration(1, 5, false)).toBe(0); expect(flashDuration(1, 30, true)).toBe(0);
  });
});
