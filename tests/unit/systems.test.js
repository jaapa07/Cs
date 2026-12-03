import { describe, it, expect, beforeEach } from 'vitest';
import { Storage, deepMerge } from '../../src/core/Storage.js';
import { levelFromXp, xpForLevel, ACHIEVEMENTS, SKINS } from '../../src/core/Progression.js';
import { sel, seq, cond, act, S, F, R } from '../../src/ai/BehaviorTree.js';

describe('armazenamento local', () => {
  beforeEach(() => Storage._memory.clear());
  it('salva e carrega com versão', () => { Storage.save('x', 1, { a: 2 }); expect(Storage.load('x', 1, { a: 0, b: 1 })).toEqual({ a: 2, b: 1 }); });
  it('dados corrompidos voltam ao padrão', () => { Storage._memory.set('y', '{quebrado'); expect(Storage.load('y', 1, { a: 1 })).toEqual({ a: 1 }); });
  it('versão antiga é migrada', () => { Storage.save('z', 1, { old: 5 }); expect(Storage.load('z', 2, { neu: 0 }, d => ({ neu: d.old * 2 }))).toEqual({ neu: 10 }); });
  it('versão futura desconhecida é descartada', () => { Storage.save('w', 9, { a: 5 }); expect(Storage.load('w', 1, { a: 0 })).toEqual({ a: 0 }); });
  it('deepMerge ignora tipos errados', () => { expect(deepMerge({ a: 1, o: { b: 2 } }, { a: 'x', o: { b: 3 } })).toEqual({ a: 1, o: { b: 3 } }); });
});

describe('progressão', () => {
  it('XP → nível é monotônico', () => { expect(levelFromXp(0).level).toBe(1); expect(levelFromXp(xpForLevel(1)).level).toBe(2); expect(levelFromXp(100000).level).toBeGreaterThan(10); });
  it('skins desbloqueiam por nível crescente', () => { for (let i = 1; i < SKINS.length; i++) expect(SKINS[i].level).toBeGreaterThan(SKINS[i - 1].level); });
  it('conquistas avaliam estatísticas reais', () => { const a = ACHIEVEMENTS.find(x => x.id === 'primeiro_abate'); expect(a.test({ kills: 0 }, {})).toBe(false); expect(a.test({ kills: 1 }, {})).toBe(true); });
});

describe('behavior tree', () => {
  it('seletor executa o primeiro ramo que não falha', () => {
    const log = []; const t = sel('r', seq('a', cond('c1', () => false), act('x', () => log.push('x'))), seq('b', cond('c2', () => true), act('y', () => { log.push('y'); return R; })));
    expect(t.tick({})).toBe(R); expect(log).toEqual(['y']);
  });
  it('sequência para no primeiro fracasso', () => { const t = seq('s', act('a', () => S), act('b', () => F), act('c', () => { throw new Error('não deveria'); })); expect(t.tick({})).toBe(F); });
});
