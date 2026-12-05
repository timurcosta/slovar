// Вещи Пути героя: по одной на каждый месяц года, награда 30-й ступени (progress/pathrules.ts).
// В лавке не продаются: вне своего месяца их не достать (до того же месяца через год). Дописываются в конец ITEMS.
// Рисунок — render/pathgear.js; редкость — свой ярлык «ПУТЬ» с рамкой мифа (rarityOf). id не переименовывать.

const HELM = { shield: 2, xpMul: 1.15 },
  HELM_PERK = "Щит 2, опыт +15%",
  BACK = { time: 3, dodge: 0.1 },
  BACK_PERK = "+3 секунды, 10% уклон";

const item = (n, slot, name, stats, perk) => ({
  id: "path" + String(n).padStart(2, "0"),
  slot,
  name,
  price: 0,
  gift: true,
  path: n,
  lvl: 1,
  ...stats,
  perk,
});

export const PATH_ITEMS = [
  item(1, "helmet", "Корона Северного сияния", HELM, `${HELM_PERK}. Над головой переливается сияние`),
  item(2, "helmet", "Шлем Богатыря", HELM, `${HELM_PERK}. Острый шишак и алый еловец`),
  item(3, "helmet", "Венок Весны", HELM, `${HELM_PERK}. В венке распускаются цветы`),
  item(4, "aura", "Аура Орбиты", {}, "Ракета облетает героя по орбите, мимо проносятся планеты"),
  item(5, "back", "Плащ Первой грозы", BACK, `${BACK_PERK}. По плащу бегут молнии`),
  item(6, "helmet", "Солнечный нимб", HELM, `${HELM_PERK}. За головой крутится солнце`),
  item(7, "back", "Плащ Морской волны", BACK, `${BACK_PERK}. По краю плаща бежит пена`),
  item(8, "aura", "Аура Звездопада", {}, "Вокруг героя падают звёзды"),
  item(9, "back", "Плащ Листопада", BACK, `${BACK_PERK}. С плаща слетают листья`),
  item(10, "helmet", "Тыквенный шлем", HELM, `${HELM_PERK}. Глаза тыквы светятся`),
  item(11, "back", "Крылья Ночного Филина", BACK, `${BACK_PERK}. Совиные крылья с глазами-пятнами`),
  item(12, "back", "Ледяной плащ Мороза", BACK, `${BACK_PERK}. Сосульки, иней и снежинки`),
];
/** Свечение вокруг героя у аур пути (как AURA_GLOWC). */
export const PATH_GLOWC = { path04: "#ff9a4a", path08: "#ffe27a" };
