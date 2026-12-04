// Правила подлянок мира 4 «Неон-город» без DOM (тесты в test/act2-w45.test.js).

// ---------- Взлом ----------
/** Замок сам взламывается через столько мс, если ребёнок не понял, что делать. */
export const HACK_AUTO = 4000;
/** Ячеек под точки: сетка 3 × 2 поверх кнопок (или поля ввода). */
export const HACK_CELLS = 6;
export const lock = () => ({ next: 1, open: false, fails: 0 });
/**
 * Нажали точку n (1, 2, 3). Верная — замок ждёт следующую; после 3 открывается. Неверная — «бип», замок
 * сбрасывается без штрафа; если это была «1», она и засчитывается: начать сначала можно сразу.
 * @returns "ok" | "open" | "reset"
 */
export function lockPress(l, n) {
  if (l.open) return "open";
  if (n === l.next) {
    l.next++;
    if (l.next > 3) l.open = true;
    return l.open ? "open" : "ok";
  }
  l.fails++;
  l.next = n === 1 ? 2 : 1;
  return "reset";
}
/** Три разные ячейки для точек 1, 2, 3 (по порядку). */
export function lockSpots(random) {
  const cells = Array.from({ length: HACK_CELLS }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells.slice(0, 3);
}

// ---------- Лагалка ----------
/** Слово само «догружается» через столько мс. */
export const LAG_AUTO = 3000;
/** «Загрузка N%…» через t мс: быстро в начале, потом ползёт, до конца не доходит. */
export const lagPercent = (t) => Math.max(1, Math.min(99, Math.round(99 * (1 - Math.exp(-Math.max(0, t) / 1300)))));
