// Наборы вещей: надел 3 вещи одного набора — +1 сердце, у больших наборов ещё сила за 4 или 5.
// Только данные и чистые функции от экипировки (рисовалка героя тоже смотрит сюда: золотой блеск).
import { ITEM } from "./items.js";

/** Сколько сердец дают все наборы вместе, не больше. */
export const SET_HEARTS_MAX = 2;

/**
 * Набор: вещи по id (из любых слотов; два питомца одного набора вместе не наденешь), бонусы по числу надетых.
 * power — сила набора, её смотрят gear() и рисовалка: bark (супер-лай), shine (золотой блеск), breath2 (огонь дважды).
 */
export const SETS = [
  { id: "knight", name: "Рыцарь", items: ["knight", "steel", "cape"], tiers: [{ n: 3, text: "+1 сердце" }] },
  { id: "fire", name: "Огонь", items: ["firestaff", "fireaura", "firec"], tiers: [{ n: 3, text: "+1 сердце" }] },
  {
    id: "cyber",
    name: "Кибер",
    items: ["cyber", "visor", "cyberninja", "robodog", "drone"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 4, text: "Супер-лай: первые 3 слова боя без подлянок", power: "bark" },
    ],
  },
  {
    id: "gold",
    name: "Золотой",
    items: ["goldsword", "goldarmor", "crown", "goldc"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 4, text: "Золотой блеск", power: "shine" },
    ],
  },
  {
    id: "dragon",
    name: "Драконий",
    items: [
      "dragonblade",
      "dragonarmor",
      "dragonhelm",
      "dragonwings",
      "minidragon",
      "darkdragon",
      "dragonfire",
      "dragonknight",
    ],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Дракон-питомец дышит огнём дважды", power: "breath2" },
    ],
  },
  {
    id: "nova",
    name: "Сверхновая",
    items: ["novasword", "supernova", "supernovaaura"],
    tiers: [{ n: 3, text: "+1 сердце" }],
  },
  {
    id: "galaxy",
    name: "Галактика",
    items: ["galaxy", "galaxycrown", "galaxyc"],
    tiers: [{ n: 3, text: "+1 сердце" }],
  },
  // Акт 2: по набору на мир (4 вещи лавки + трофей босса мира), за 5 — сила мира
  {
    id: "desert",
    name: "Пустыня",
    items: ["sandsaber", "sandaura", "scarabarmor", "carpet", "sphinxhelm"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Мираж: первая ошибка в бою — босс промахивается", power: "mirage" },
    ],
  },
  {
    id: "jungle",
    name: "Джунгли",
    items: ["vinewhip", "fireflies", "jaguarhelm", "dinokigu", "snakepet"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Лиана: первая ошибка в бою не сбрасывает серию", power: "liana" },
    ],
  },
  {
    id: "cave",
    name: "Пещеры",
    items: ["gemaura", "armadillopet", "crystalarmor", "minerhelm", "crystalpick"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Самоцвет: крит сильнее на 0.5", power: "gem" },
    ],
  },
  {
    id: "neon",
    name: "Неон",
    items: ["neondisc", "dronewings", "nanoarmor", "owlpet", "neonrider"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Перегрузка: супер-удар заряжается за 6 очков", power: "overload" },
    ],
  },
  {
    id: "abyss",
    name: "Бездна",
    items: ["lightspear", "radiance", "constarmor", "planetcrown", "abysswings"],
    tiers: [
      { n: 3, text: "+1 сердце" },
      { n: 5, text: "Созвездие: крит уже со 2-го верного подряд", power: "constel" },
    ],
  },
  {
    id: "wordlord",
    name: "Владыка Слова",
    items: ["wordblade", "wordlord"],
    tiers: [{ n: 2, text: "+1 сердце" }],
  },
  {
    id: "universe",
    name: "Вселенная",
    items: ["starstaff", "universecrown", "cosmoarmor", "cosmowings", "whalepet"],
    tiers: [{ n: 3, text: "+1 сердце" }],
  },
];
export const SET_OF = Object.fromEntries(SETS.flatMap((s) => s.items.map((id) => [id, s])));
/** Сколько вещей набора можно надеть сразу: по одной на слот. */
export const setMax = (s) => new Set(s.items.map((id) => ITEM[id].slot)).size;

/** Наборы, из которых что-то надето: [{set, n, max, tiers: достигнутые ступени}], сначала самые полные. */
export function setsWorn(equip) {
  const worn = Object.values(equip || {});
  return SETS.map((set) => {
    const n = set.items.filter((id) => worn.includes(id)).length;
    return { set, n, max: setMax(set), tiers: set.tiers.filter((t) => n >= t.n) };
  })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n / b.max - a.n / a.max || b.n - a.n);
}

/** Итог наборов для gear() и рисовалки: сердца (не больше SET_HEARTS_MAX) и силы. */
export function setBonus(equip) {
  const on = setsWorn(equip);
  const powers = new Set(on.flatMap((x) => x.tiers.map((t) => t.power).filter(Boolean)));
  return {
    hearts: Math.min(SET_HEARTS_MAX, on.filter((x) => x.tiers.length).length),
    bark: powers.has("bark"),
    shine: powers.has("shine"),
    breath2: powers.has("breath2"),
    mirage: powers.has("mirage"),
    liana: powers.has("liana"),
    gem: powers.has("gem"),
    overload: powers.has("overload"),
    constel: powers.has("constel"),
  };
}
