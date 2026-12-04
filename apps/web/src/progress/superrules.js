// Правила супер-удара и ежеходовых умений вещей Акта 2 — без DOM, покрыты тестами (test/act2items.test.js).
// Бой зовёт их из battle/gearfx.js.

/** Сколько очков на шкале супер-удара (набор «Неон» из 5 — 6, это в gear().superNeed). */
export const SUPER_NEED = 8;
/** Супер бьёт сильнее обычного удара героя: урон × крит × SUPER_MUL. */
export const SUPER_MUL = 1.5;

/**
 * Шаг шкалы на верном ответе. Полная шкала срабатывает сама — на этом верном ответе, и обнуляется;
 * иначе +1 очко («Пишу сам» +2), не выше need. Ошибка шкалу не трогает.
 * @returns {{fire: boolean, pts: number}}
 */
export function superStep(pts = 0, need = SUPER_NEED, typed = false) {
  if (pts >= need) return { fire: true, pts: 0 };
  return { fire: false, pts: Math.min(need, pts + (typed ? 2 : 1)) };
}
/** Добавка супер-удара к доле героя (она уже с критом): всего выйдет × SUPER_MUL. */
export const superExtra = (heroPart) => Math.round(heroPart * (SUPER_MUL - 1));

/** Ярость брони: на 1–2 сердцах урон × 1.5. */
export const RAGE_MUL = 1.5;
export const raging = (g, hearts) => !!g.rage && hearts > 0 && hearts <= 2;

/**
 * Залп питомца (Змейка, Робо-сова): урон залпа. of: "pet" — от доли питомца, "hero" — от удара героя, как у дрона.
 * typedK — ×1.5 за вписанное слово.
 */
export function volleyDmg(v, g, heroBase, typedK = 1) {
  return Math.round((v.of === "pet" ? g.petDmg * typedK : heroBase) * v.mul);
}
/** Каждый n-й: счётчик после этого ответа кратен n. */
export const every = (count, n) => count > 0 && count % n === 0;
