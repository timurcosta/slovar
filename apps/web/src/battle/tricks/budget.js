// Бюджет подлянок на слово (Акт 2): из ручных подлянок босса на слово выпадает ровно budget, без той, что была
// в прошлом слове. Пассивные (regen, armor, haste, double, vampire, steal, charge, enrage, вызовы) идут сверх
// бюджета. Чистые функции без DOM: тесты в test/act2.test.js.

/** Ручные подлянки Акта 1: у них есть ответ руками. Новые ручные — все из реестра battle/tricks/registry.js. */
export const OLD_MANUAL = [
  "tiny",
  "flip",
  "ink",
  "stamp",
  "lens",
  "cloud",
  "scramble",
  "glitch",
  "freeze",
  "dark",
  "web",
  "rush",
  "fog",
  "swap",
  "minions",
  "cups",
  "bubble",
];

/**
 * Какие ручные подлянки сработают на этом слове.
 * @param ab подлянки босса
 * @param budget сколько ручных на слово
 * @param last что срабатывало на прошлом слове (не повторяем)
 * @param manual все ручные ключи (старые и из реестра)
 * @param ok можно ли подлянку сейчас (swap не работает в «Пишу сам», rush — без таймера)
 * @param random Math.random или замена в тестах
 * @returns Set ключей
 */
export function pickTricks(ab, budget, last, manual, ok, random) {
  const cand = ab.filter((k) => manual.includes(k) && ok(k) && !last.includes(k));
  for (let i = cand.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cand[i], cand[j]] = [cand[j], cand[i]];
  }
  return new Set(cand.slice(0, Math.max(0, budget)));
}
