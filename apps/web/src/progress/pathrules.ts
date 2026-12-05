// Путь героя: месячная дорожка из 30 ступеней. Правила без DOM и профиля — их берут игра (progress/path.js),
// кабинет (строка в обзоре ученика) и тесты. Месяц — календарный, по времени устройства.
import type { PathProgress } from "@repetitor/shared";

/** Ступеней в месяце. */
export const PATH_STEPS = 30;
/** Очков на ступень: верный ответ — 1, вписанное целиком слово («Пишу сам») — 2. */
export const PATH_STEP_PTS = 30;
/** Сундуки на ступенях: 5, 10, 15, 20 — 1/2/2/3, 25 — 3. На 30-й — вещь месяца. */
export const PATH_CHESTS: Record<number, 1 | 2 | 3> = { 5: 1, 10: 2, 15: 2, 20: 3, 25: 3 };

export const MONTHS = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];
/** «в декабре» — для «Путь героя: только в декабре». */
export const MONTHS_IN = [
  "январе",
  "феврале",
  "марте",
  "апреле",
  "мае",
  "июне",
  "июле",
  "августе",
  "сентябре",
  "октябре",
  "ноябре",
  "декабре",
];

export type PathReward =
  { kind: "coins"; coins: number } | { kind: "chest"; tier: 1 | 2 | 3 } | { kind: "item"; id: string };

const pad = (n: number) => String(n).padStart(2, "0");
/** Ключ месяца «ГГГГ-ММ» по местному времени. */
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
/** Номер месяца 1…12 из ключа. */
export const monthNum = (m: string) => +m.slice(5, 7) || 1;
/** Вещь месяца: path01 (январь) … path12 (декабрь). Каждый год та же. */
export const pathItemId = (m: string) => "path" + pad(monthNum(m));
/** Месяц вещи пути по её id (path12 → 12) или 0. */
export const itemMonth = (id: string) => (/^path\d\d$/.test(id) ? +id.slice(4) : 0);

export const freshPath = (m = ""): PathProgress => ({ m, pts: 0, got: [] });
/** Очки за верный ответ. */
export const pathPoints = (typed: boolean) => (typed ? 2 : 1);
/** Пройдено ступеней при этих очках (0…30). */
export const pathStep = (pts: number) => Math.min(PATH_STEPS, Math.floor(Math.max(0, pts) / PATH_STEP_PTS));
/** Сколько очков до следующей ступени (0 — путь пройден). */
export const toNext = (pts: number) =>
  pathStep(pts) >= PATH_STEPS ? 0 : (pathStep(pts) + 1) * PATH_STEP_PTS - Math.max(0, pts);
/** Монеты обычной ступени. */
export const pathCoins = (n: number) => 30 + 2 * n;

/** Награда ступени n в месяце m. */
export function stepReward(n: number, m: string): PathReward {
  if (n >= PATH_STEPS) return { kind: "item", id: pathItemId(m) };
  const tier = PATH_CHESTS[n];
  return tier ? { kind: "chest", tier } : { kind: "coins", coins: pathCoins(n) };
}

/** Пройденные ступени, награда за которые ещё не забрана, по порядку. */
export function claimable(p: PathProgress): number[] {
  const out: number[] = [];
  for (let n = 1; n <= pathStep(p.pts); n++) if (!p.got.includes(n)) out.push(n);
  return out;
}

/** Сколько дней месяца осталось, считая сегодняшний. */
export function daysLeft(d: Date) {
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return last - d.getDate() + 1;
}

/**
 * Смена месяца: путь начинается заново. Пройденные, но не забранные ступени прошлого месяца выдаются сами
 * (left — их номера, old — тот месяц), чтобы не обижать. Тот же месяц — путь без изменений.
 */
export function rollPath(p: PathProgress, m: string): { path: PathProgress; left: number[]; old: string } {
  if (p.m === m) return { path: p, left: [], old: "" };
  return { path: freshPath(m), left: p.m ? claimable(p) : [], old: p.m };
}

/** Строка для кабинета: ступень в этом месяце (путь прошлого месяца — с нуля). */
export function pathLine(p: PathProgress | null | undefined, m: string) {
  const n = p && p.m === m ? pathStep(p.pts) : 0;
  return `Путь героя: ступень ${n} из ${PATH_STEPS}`;
}

/** Все награды полного пути (снимок баланса и отчёт «было → станет»). */
export function pathTotals(m = "2026-12") {
  let coins = 0;
  const chests: number[] = [];
  let item = "";
  for (let n = 1; n <= PATH_STEPS; n++) {
    const r = stepReward(n, m);
    if (r.kind === "coins") coins += r.coins;
    else if (r.kind === "chest") chests.push(r.tier);
    else item = r.id;
  }
  return { coins, chests, item, answers: PATH_STEPS * PATH_STEP_PTS };
}
