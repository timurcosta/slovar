// Реестр подлянок Акта 2. Каждая подлянка — свой модуль в battle/tricks/ (caravan.js, sandstorm.js, …), который
// вызывает registerTrick(ключ, def); battle/tricks/index.js импортирует их все. round.js сам ничего о них не знает:
// nextQ запускает подлянку из реестра, trickKey/trickKeyUp/answer/typed/clearTricks спрашивают живые подлянки.
//
// def = {
//   p: шанс на слово у боссов без бюджета (Акт 1, песочница), по умолчанию 0.6;
//   at: [от, до] — через сколько мс после начала слова срабатывает (честность: не позже 1 с);
//   ok(G): можно ли сейчас (например, только в «Выборе буквы»: !G.type), по умолчанию да;
//   start(c): включить подлянку, вернуть «живую» подлянку или null, если не получилось:
//     { onKey(e) → true, если клавиша ушла подлянке; onKeyUp(e) → то же для отпускания;
//       blocks(i) → true, если нажатие кнопки i (0, 1, "t" — поле ввода) ушло подлянке, а не в ответ;
//       clear() — убрать всё (новое слово, ответ, конец боя) }
// }
// c (контекст от round.js): { G, e, type, word, opts, typer, still(), later(fn, ms), tip(text), dropTip(), say(text),
//   hold() → release, end() — подлянка снята, больше её не спрашивать }. hold() останавливает часы (G.hold), пока подлянка закрывает слово или кнопки;
//   release() можно звать сколько угодно раз. Подлянка, которую не сняли руками, снимается сама через 3–4 с.

export const TRICKS = {};
export function registerTrick(key, def) {
  TRICKS[key] = { p: 0.6, at: [300, 700], ...def };
}

let live = [];
/** Запустить подлянку key; c.end() — подлянка снята (руками или сама), её больше не спрашивать. */
export function startTrick(key, c) {
  const self = { key };
  const h = TRICKS[key].start({ ...c, end: () => (live = live.filter((x) => x !== self)) });
  if (!h) return null;
  Object.assign(self, h, { key });
  live.push(self);
  return self;
}
export const liveKey = (e) => live.some((h) => h.onKey && h.onKey(e));
export const liveKeyUp = (e) => live.some((h) => h.onKeyUp && h.onKeyUp(e));
export const liveBlocks = (i) => live.some((h) => h.blocks && h.blocks(i));
export function clearLive() {
  const was = live;
  live = [];
  was.forEach((h) => h.clear && h.clear());
}
