// Regras puras de combate (testadas em tests/unit). Unidades: metros.
export const ZONE_MULT = { head: 4.0, chest: 1.0, arm: 1.0, stomach: 1.25, legs: 0.75 };
export const ARMOR_RATIO = 0.5; // fração do dano absorvido "convertida" em perda de armadura

/**
 * Dano de um projétil.
 * @param def   arma (damage, armorPen, rangeFalloff)
 * @param zone  head|chest|arm|stomach|legs
 * @param dist  distância em metros
 * @param target { armor, helmet }
 * @param penetrationFactor 0..1 (perda ao atravessar paredes)
 * @returns { health, armor } dano à vida e perda de armadura (inteiros)
 */
export function computeDamage(def, zone, dist, target, penetrationFactor = 1, base = def.damage) {
  let dmg = base * (ZONE_MULT[zone] ?? 1) * Math.pow(def.rangeFalloff ?? 0.97, dist / 12.5) * penetrationFactor;
  let armorLoss = 0;
  const protectedZone = zone === 'head' ? target.helmet : zone !== 'legs';
  if (target.armor > 0 && protectedZone) {
    const pen = def.armorPen ?? 0.5;
    const absorbed = dmg * (1 - pen);
    armorLoss = absorbed * ARMOR_RATIO;
    if (armorLoss > target.armor) { // armadura insuficiente: o excedente volta para a vida
      const ratio = target.armor / armorLoss; dmg = dmg - absorbed * ratio; armorLoss = target.armor;
    } else dmg -= absorbed;
  }
  return { health: Math.max(1, Math.round(dmg)), armor: Math.round(armorLoss) };
}

/** Imprecisão efetiva em graus. */
export function effectiveSpread(def, { speed01 = 0, airborne = false, crouched = false, scoped = false, shotIndex = 0 }) {
  if (scoped && def.scopedSpread != null) return def.scopedSpread + speed01 * def.spread.move * 2 + (airborne ? def.spread.jump : 0);
  const s = def.spread;
  return Math.max(0.02, s.base + speed01 * s.move + (airborne ? s.jump : 0) - (crouched ? s.crouch : 0) + Math.min(shotIndex, 12) * (def.recoil.randomness ?? 0.05));
}

/** Recompensa por abate (por arma). */
export const killReward = def => def?.killReward ?? 300;

/** Dano de explosão com queda linear e proteção de colete. */
export function explosionDamage(maxDmg, radius, dist, armor) {
  if (dist >= radius) return { health: 0, armor: 0 };
  let dmg = maxDmg * (1 - dist / radius);
  let armorLoss = 0;
  if (armor > 0) { const absorbed = dmg * 0.43; armorLoss = Math.min(armor, absorbed * 0.5); dmg -= absorbed * (armorLoss / Math.max(0.001, absorbed * 0.5)); }
  return { health: Math.round(dmg), armor: Math.round(armorLoss) };
}

/** Duração da cegueira do flash (s) conforme ângulo e distância. */
export function flashDuration(dot, dist, losClear) {
  if (!losClear || dist > 22) return 0;
  const facing = dot > 0.5 ? 1 : dot > 0 ? 0.55 : 0.22;
  return Math.max(0, 4.5 * facing * (1 - dist / 24));
}
