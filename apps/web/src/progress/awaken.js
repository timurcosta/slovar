// Пробуждение оружия ★1–★5: правила без DOM и без профиля (тест — test/awaken.test.js). Счётчик верных ответов с
// оружием в руке — P.wpXp (battle/awaken.js), урон — gear(), звёзды на герое — render/hero.js (setAwakenSource).
// Модуль чистый: его может брать и кабинет.

/** Сколько верных ответов с оружием в руке нужно для ★1…★5. */
export const AWAKEN_AT = [100, 300, 700, 1500, 3000];
export const AWAKEN_MAX = AWAKEN_AT.length;
/** +1 к урону оружия за звезду (на экране +10, DMG_SHOW). */
export const AWAKEN_DMG = 1;

/** Звёзд у оружия после n верных ответов с ним: 0…5. */
export const awakenStar = (n = 0) => AWAKEN_AT.filter((a) => (n || 0) >= a).length;
/** Прибавка к урону оружия (в мелких числах). */
export const awakenDmg = (n = 0) => awakenStar(n) * AWAKEN_DMG;

/** Что дальше: {star, next — порог следующей звезды или null, left — сколько ответов до неё, frac — доля пути}. */
export function awakenNext(n = 0) {
  const star = awakenStar(n),
    next = AWAKEN_AT[star] ?? null,
    from = star ? AWAKEN_AT[star - 1] : 0;
  return {
    star,
    next,
    left: next === null ? 0 : next - (n || 0),
    frac: next === null ? 1 : ((n || 0) - from) / (next - from),
  };
}

/** Звёзды строкой: «★★☆☆☆». */
export const starsText = (s) => "★".repeat(s) + "☆".repeat(Math.max(0, AWAKEN_MAX - s));

/** Род имени по первому слову («Синяя ручка» — она, «Копьё Кометы» — оно, «Двойные бластеры» — они). */
function genderOf(name) {
  const w = name.split(/[\s-]/)[0].toLowerCase();
  if (/(ая|яя)$/.test(w)) return "f";
  if (/(ое|ее)$/.test(w)) return "n";
  if (/(ые|ие)$/.test(w)) return "p";
  if (/[ая]$/.test(w)) return "f";
  if (/[оеё]$/.test(w)) return "n";
  if (/[ыи]$/.test(w)) return "p";
  return "m";
}
const AWOKEN = { m: "Пробуждённый", f: "Пробуждённая", n: "Пробуждённое", p: "Пробуждённые" };
/** Имя оружия: на ★5 — «Пробуждённый Меч Сверхновой». */
export const awakenedName = (item, star) =>
  star >= AWAKEN_MAX ? `${AWOKEN[genderOf(item.name)]} ${item.name}` : item.name;

/**
 * Супер-удар пробуждённого оружия, у которого своего нет: по виду удара (fx) — подходящий из battle/superfx.js.
 * Школьное пишет «Слово Силы», пушки и молот — молния, огонь, ракеты и плазма — звездопад, свет — столп.
 */
export const AWAKEN_SUPER = {
  slash: "word",
  smash: "crystal",
  bullets: "chain",
  bullets2: "chain",
  rail: "chain",
  bolt: "chain",
  fire: "starfall",
  rocket: "starfall",
  scythe: "starfall",
  fireslash: "starfall",
  blackhole: "starfall",
  saber: "smite",
  goldslash: "smite",
  annihilate: "smite",
  nova: "smite",
  comet: "crystal",
};
/** Супер-удар оружия: свой, а у пробуждённого (★5) без своего — по виду удара. */
export const awakenSuper = (item, star) =>
  item?.super || (star >= AWAKEN_MAX && item?.slot === "weapon" ? AWAKEN_SUPER[item.fx] || "smite" : null);
