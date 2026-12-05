// Снимки баланса: если тест упал, значит изменились цифры экономики. Это нормально, только если так и задумано
// (тогда обнови снимок: npx vitest -u) — см. правило «не меняй баланс без спроса» в CLAUDE.md.
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOSSES, towerBoss } from "../src/content/bosses.js";
import { ITEMS, UPGRADES, rarityOf, upCost } from "../src/content/items.js";
import { WORDBLADE } from "../src/content/worlditems.js";
import { RAGE_MUL, SUPER_MUL, SUPER_NEED } from "../src/progress/superrules.js";
import { MAXL, levelOf } from "../src/progress/levels.ts";
import { PET_EGGS, PET_STAGES } from "../src/content/pets.js";
import { SETS, SET_HEARTS_MAX } from "../src/content/sets.js";
import { PATH_STEPS, PATH_STEP_PTS, pathTotals, stepReward } from "../src/progress/pathrules.ts";
import { PATH_ITEMS } from "../src/content/pathitems.js";
import { AWAKEN_AT, AWAKEN_DMG, AWAKEN_SUPER } from "../src/progress/awaken.js";

afterEach(() => vi.restoreAllMocks());

describe("уровни", () => {
  const firstXP = (l) => {
    let x = 0;
    while (levelOf(x) < l) x++;
    return x;
  };

  it("опыт до уровня: 50·n·(n−1) + n³", () => {
    for (const n of [2, 3, 10, 25, 50]) expect(firstXP(n)).toBe(50 * n * (n - 1) + n ** 3);
  });

  it("уровень не выше максимума", () => {
    expect(levelOf(10 ** 9)).toBe(MAXL);
  });
});

describe("боссы", () => {
  it("кампания: жизни и время", () => {
    expect(BOSSES.map((b) => [b.name, b.hp, b.time])).toMatchSnapshot();
  });

  it("башня: жизни, время и число способностей по этажам", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(
      [1, 3, 6, 10, 15, 30].map((f) => [f, towerBoss(f).hp, towerBoss(f).time, towerBoss(f).ab.length]),
    ).toMatchSnapshot();
  });
});

describe("магазин", () => {
  it("цены прокачки", () => {
    expect(Object.fromEntries(UPGRADES.map((u) => [u.id, [0, 1, 2, 5, 9].map((n) => upCost(u, n))]))).toMatchSnapshot();
  });

  it("питомцы: урон и умения", () => {
    const keys = ["dmgPlus", "critMult", "heal8", "heal6", "heal5", "drone", "guard5", "coinMul", "prick", "ball7"];
    expect(
      ITEMS.filter((i) => i.slot === "pet").map((i) => [
        i.id,
        ...keys.filter((k) => i[k]).map((k) => `${k}=${i[k]}`),
        ...(i.volley ? [`volley=каждый ${i.volley.n}-й x${i.volley.mul} от ${i.volley.of}`] : []),
      ]),
    ).toMatchSnapshot();
  });

  it("цены и уровни предметов", () => {
    expect(
      ITEMS.map(
        (i) =>
          `${i.slot}/${i.id}: ${i.price} lvl${i.lvl ?? "-"} ${rarityOf(i)[0]}${i.opens ? ` · открывает ${i.opens}` : ""}`,
      ),
    ).toMatchSnapshot();
  });
});

describe("Акт 2: вещи миров", () => {
  it("статы вещей Акта 2, супер-удар, рост Клинка", () => {
    const keys = ["dmg", "hp", "spikes", "coinMul", "shield", "xpMul", "firstCrit", "time", "dodge", "revive"];
    keys.push("heal10", "rage", "wisdom", "counter", "breakAll", "lamp", "super");
    expect({
      super: `шкала ${SUPER_NEED}, урон x${SUPER_MUL}`,
      rage: RAGE_MUL,
      wordblade: WORDBLADE,
      items: ITEMS.filter((i) => i.opens && i.slot !== "pet").map((i) =>
        [i.id, ...keys.filter((k) => i[k]).map((k) => `${k}=${i[k]}`)].join(" "),
      ),
    }).toMatchSnapshot();
  });
});

describe("развитие", () => {
  it("наборы: вещи и бонусы, потолок сердец", () => {
    expect({
      max: SET_HEARTS_MAX,
      sets: SETS.map((s) => [s.id, s.items.join(","), s.tiers.map((t) => `${t.n}: ${t.text}`)]),
    }).toMatchSnapshot();
  });

  it("рост питомцев и яйца", () => {
    expect({
      stages: PET_STAGES.map((s) => `${s.name}: ${s.at} ответов, +${s.dmg}`),
      eggs: PET_EGGS.map((e) => `${e.pet} за «${e.boss}»: ${e.need} ответов`),
    }).toMatchSnapshot();
  });
});

describe("Путь героя", () => {
  it("награды ступеней, итог месяца и вещи месяца", () => {
    const keys = ["shield", "xpMul", "time", "dodge"];
    expect({
      step: `${PATH_STEPS} ступеней по ${PATH_STEP_PTS} очков (верный 1, «Пишу сам» 2)`,
      steps: Array.from({ length: PATH_STEPS }, (_, i) => {
        const r = stepReward(i + 1, "2026-12");
        return `${i + 1}: ${r.kind === "coins" ? `${r.coins} монет` : r.kind === "chest" ? `сундук ${r.tier}` : r.id}`;
      }),
      total: pathTotals("2026-12"),
      items: PATH_ITEMS.map((i) => [i.id, i.slot, ...keys.filter((k) => i[k]).map((k) => `${k}=${i[k]}`)].join(" ")),
    }).toMatchSnapshot();
  });
});

describe("пробуждение оружия", () => {
  it("пороги звёзд, урон за звезду, супер-удар на ★5", () => {
    expect({
      stars: AWAKEN_AT.map((n, i) => `★${i + 1}: ${n} верных, урон +${(i + 1) * AWAKEN_DMG}`),
      super: AWAKEN_SUPER,
    }).toMatchSnapshot();
  });
});
