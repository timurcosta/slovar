// Что открыто игроку: башня, следующий босс, вещи за этажи.
import { P } from "../state/profile.ts";
import { bossIdx } from "../content/bosses.js";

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
/** Закрыта ли вещь этажом: и башня ниже, и ключевой босс не побеждён. Уровень вещи проверяется отдельно. */
export const itemLocked = (i, p = P) => !!i.floor && (p.towerBest || 0) < i.floor && !openedByBoss(i, p);
/** Чем открывается закрытая вещь: «Этаж 10 башни или победа над Тенью Короля». */
export function lockText(i) {
  const k = floorKey(i);
  return k ? `Этаж ${i.floor} башни или ${k.label}` : `Башня: ${i.floor} этаж`;
}
export function frontier() {
  for (let i = 0; i <= P.unlocked; i++) if (!P.beaten.includes(i)) return i;
  return P.unlocked;
}
