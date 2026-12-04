// Правила вызова «Комбо-щит» без DOM (тесты в test/act2-w23.test.js). Пока щит стоит, удар героя режется вдвое;
// на серии из COMBO_N верных щит лопается, и урон полный до первой ошибки, потом щит отрастает.

export const COMBO_N = 3;
export const comboShield = () => ({ up: true });
/** Верный ответ на серии streak с уроном dmg: сколько урона дойдёт и лопнул ли щит сейчас. */
export function comboHit(s, streak, dmg) {
  if (!s.up) return { dmg, broke: false };
  if (streak >= COMBO_N) {
    s.up = false;
    return { dmg, broke: true };
  }
  return { dmg: dmg > 0 ? Math.max(1, Math.round(dmg / 2)) : 0, broke: false };
}
/** Ошибка: щит снова встаёт. true — он отрос (до этого был сломан). */
export function comboMiss(s) {
  const regrow = !s.up;
  s.up = true;
  return regrow;
}
