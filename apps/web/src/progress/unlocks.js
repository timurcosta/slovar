// Что открыто игроку: башня, следующий босс, вещи за этажи.
import { P } from "../state/profile.ts";
import { bossIdx } from "../content/bosses.js";
import { EMPEROR, SHOP_WORLDS } from "../content/worlditems.js";

// башня открывается за Кактусом: за ним школа кончается и начинается большой мир
export const towerOpen = () => P.beaten.includes(bossIdx("Кактус Колючка"));

/**
 * Вещи с этажом башни открывает и кампания: [до какого этажа, босс по имени, как сказать в магазине].
 * Боссов миров Акта 2 может ещё не быть в игре — тогда открывает только башня.
 */
export const FLOOR_KEYS = [
  [15, "Тень Короля", "победа над Тенью Короля"],
  [25, "Сфинкс Загадкин", "Пустыня пройдена"],
  [35, "Змей Многоточие", "Джунгли пройдены"],
  [50, "Вирус Автозамена", "Неон-город пройден"],
  [Infinity, "Император Помарок", "победа над Императором Помарком"],
];
/** Босс, победа над которым открывает вещь с этажом, или null (такого босса в игре ещё нет). */
export function floorKey(i) {
  if (!i.floor) return null;
  const [, boss, label] = FLOOR_KEYS.find(([max]) => i.floor <= max);
  const idx = bossIdx(boss);
  return idx >= 0 ? { boss, label, idx } : null;
}
/** Вещь с этажом открыта победой над боссом кампании (неважно, как высоко в башне). */
export const openedByBoss = (i, p = P) => {
  const k = floorKey(i);
  return !!k && (p.beaten || []).includes(k.idx);
};
/**
 * Вещь Акта 2 (content/worlditems.js) открывает победа над боссом по имени (opens): вещи мира — по ходу мира,
 * ГИПЕР — Император. Босса ещё нет в игре — вещь закрыта.
 */
export const openedByWorld = (i, p = P) => {
  const idx = bossIdx(i.opens);
  return idx >= 0 && (p.beaten || []).includes(idx);
};
/** Закрыта ли вещь: этажом (и башня ниже, и ключевой босс не побеждён) или боссом Акта 2. Уровень — отдельно. */
export const itemLocked = (i, p = P) =>
  i.opens ? !openedByWorld(i, p) : !!i.floor && (p.towerBest || 0) < i.floor && !openedByBoss(i, p);
/** Есть ли уже в игре босс, который открывает вещь Акта 2 (миры выходят по одному). */
export const worldReady = (i) => !i.opens || bossIdx(i.opens) >= 0;
/** Чем открывается закрытая вещь: «Этаж 10 башни или победа над Тенью Короля», «Пустыня: победи 5 боссов». */
export function lockText(i) {
  if (i.opens) {
    if (i.opens === EMPEROR && !i.world)
      return worldReady(i) ? "Победи Императора Помарка" : "После Императора Помарка";
    const w = SHOP_WORLDS[i.world - 1];
    if (!worldReady(i)) return `${w.short}: мир ещё в пути`;
    return `${w.short}: ${i.wkey === "first" ? "победи первого босса" : i.wkey === "fifth" ? "победи 5 боссов" : "трофей босса мира"}`;
  }
  const k = floorKey(i);
  return k ? `Этаж ${i.floor} башни или ${k.label}` : `Башня: ${i.floor} этаж`;
}
export function frontier() {
  for (let i = 0; i <= P.unlocked; i++) if (!P.beaten.includes(i)) return i;
  return P.unlocked;
}
