// Правила подлянок Акта 2 без DOM (тесты в test/act2.test.js).

// ---------- Караван слогов ----------
/** Один верблюжонок едет столько мс; следующий выезжает через CARAVAN_GAP. */
export const CARAVAN_RIDE = 650;
export const CARAVAN_GAP = 420;
/**
 * Где сейчас слог k из n через t мс после выезда каравана: 1 — ещё за правым краем, 0 — на месте.
 * Слоги едут по очереди слева направо: первым приезжает первый слог.
 */
export function caravanPos(k, t) {
  const p = (t - k * CARAVAN_GAP) / CARAVAN_RIDE;
  if (p <= 0) return 1;
  if (p >= 1) return 0;
  return 1 - (1 - (1 - p) * (1 - p)); // замедляется к концу: верблюжонок «тормозит»
}
/** Весь караван доехал (без свистка) через столько мс. */
export const caravanTime = (n) => (n - 1) * CARAVAN_GAP + CARAVAN_RIDE;

// ---------- Самум ----------
/** Держать палец или клавишу столько мс — или нажать GUST_TAPS раз, и ветер сдует песок. */
export const GUST_HOLD = 700;
export const GUST_TAPS = 3;
/** Песок сам осыпается через столько мс, если ребёнок не понял, что делать. */
export const SAND_AUTO = 3500;
export const gust = () => ({ taps: 0, down: null, held: 0 });
/** Нажали (палец, мышь, клавиша) в момент t. Повторное нажатие без отпускания не считается. */
export function gustDown(g, t) {
  if (g.down === null) {
    g.down = t;
    g.taps++;
  }
  return g;
}
export function gustUp(g, t) {
  if (g.down !== null) {
    g.held += t - g.down;
    g.down = null;
  }
  return g;
}
/** 0…1: сколько уже сдуто (удержание копится, нажатия считаются). */
export function gustProgress(g, t) {
  const held = g.held + (g.down !== null ? t - g.down : 0);
  return Math.min(1, Math.max(held / GUST_HOLD, g.taps / GUST_TAPS));
}
