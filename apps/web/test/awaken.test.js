// Пробуждение оружия ★1–★5: пороги, урон и супер-удар через gear(), имя «Пробуждённый …», миграция счётчика,
// сброс шкалы супер-удара на ошибке.
import { describe, expect, it } from "vitest";
import { ITEM, ITEMS } from "../src/content/items.js";
import { freshProfile, migrateProfile } from "../src/state/migrations.ts";
import { P } from "../src/state/profile.ts";
import { gear } from "../src/progress/gear.js";
import {
  AWAKEN_AT,
  AWAKEN_SUPER,
  awakenDmg,
  awakenNext,
  awakenStar,
  awakenSuper,
  awakenedName,
  starsText,
} from "../src/progress/awaken.js";
import { SUPER_NAME, superKeeps } from "../src/progress/superrules.js";

const weapons = ITEMS.filter((i) => i.slot === "weapon");

describe("звёзды пробуждения", () => {
  it("пороги 100, 300, 700, 1500, 3000 верных", () => {
    expect(AWAKEN_AT).toEqual([100, 300, 700, 1500, 3000]);
    expect([0, 99, 100, 299, 300, 700, 1499, 1500, 2999, 3000, 99999].map(awakenStar)).toEqual([
      0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5,
    ]);
    expect(awakenStar(undefined)).toBe(0);
  });

  it("урон +1 за звезду, всего +5", () => {
    expect([0, 100, 300, 3000, 9999].map(awakenDmg)).toEqual([0, 1, 2, 5, 5]);
  });

  it("что дальше: до следующей звезды и доля пути", () => {
    expect(awakenNext(180)).toEqual({ star: 1, next: 300, left: 120, frac: 0.4 });
    expect(awakenNext(0)).toMatchObject({ star: 0, next: 100, left: 100 });
    expect(awakenNext(3000)).toEqual({ star: 5, next: null, left: 0, frac: 1 });
    expect(starsText(2)).toBe("★★☆☆☆");
  });

  it("имя на ★5 — «Пробуждённый …» в роде оружия", () => {
    expect(awakenedName(ITEM.novasword, 4)).toBe("Меч Сверхновой");
    expect(awakenedName(ITEM.novasword, 5)).toBe("Пробуждённый Меч Сверхновой");
    expect(awakenedName(ITEM.scythe, 5)).toBe("Пробуждённая Плазменная коса");
    expect(awakenedName(ITEM.pen, 5)).toBe("Пробуждённая Синяя ручка");
    expect(awakenedName(ITEM.ruler, 5)).toBe("Пробуждённая Линейка-меч");
    expect(awakenedName(ITEM.comet, 5)).toBe("Пробуждённое Копьё Кометы");
    expect(awakenedName(ITEM.lightspear, 5)).toBe("Пробуждённое Копьё Сверхсвета");
    expect(awakenedName(ITEM.dualblaster, 5)).toBe("Пробуждённые Двойные бластеры");
    expect(awakenedName(ITEM.neondisc, 5)).toBe("Пробуждённый Кибер-Чакрам");
  });

  it("супер-удар: свой остаётся, у остального оружия — только на ★5, у каждого вида удара есть свой", () => {
    expect(awakenSuper(ITEM.sandsaber, 0)).toBe("samum");
    expect(awakenSuper(ITEM.novasword, 4)).toBe(null);
    expect(awakenSuper(ITEM.novasword, 5)).toBe("smite");
    expect(awakenSuper(ITEM.pencil, 5)).toBe("word");
    for (const w of weapons.filter((w) => !w.super)) {
      expect(AWAKEN_SUPER[w.fx], `${w.id}: нет супер-удара для ${w.fx}`).toBeTruthy();
      expect(SUPER_NAME[awakenSuper(w, 5)]).toBeTruthy();
    }
    expect(awakenSuper(ITEM.cat, 5)).toBe(null); // не оружие
  });
});

describe("gear(): урон и супер-удар от звёзд", () => {
  it("урон оружия растёт на 1 за звезду, супер появляется на ★5", () => {
    const was = { equip: P.equip, wpXp: P.wpXp };
    P.equip = { ...freshProfile().equip, weapon: "novasword", pet: "nopet" };
    P.wpXp = {};
    const d0 = gear().dmg;
    expect(gear().super).toBe(null);
    P.wpXp = { novasword: 300 };
    expect(gear().dmg - d0).toBe(2);
    P.wpXp = { novasword: 3000 };
    expect(gear().dmg - d0).toBe(5);
    expect(gear().super).toBe("smite");
    // звёзды у каждого оружия свои
    expect(gear({ ...P.equip, weapon: "lasersword" }).super).toBe(null);
    Object.assign(P, was);
  });

  it("Клинок Владыки Слова: свой рост и звёзды сверху", () => {
    const was = { wordblade: P.wordblade, wpXp: P.wpXp };
    const eq = { ...P.equip, weapon: "wordblade", pet: "nopet" };
    P.wordblade = 0;
    P.wpXp = {};
    const d0 = gear(eq).dmg;
    P.wordblade = 3000;
    P.wpXp = { wordblade: 3000 };
    expect(gear(eq).dmg - d0).toBe(25 + 5);
    expect(gear(eq).super).toBe("word");
    Object.assign(P, was);
  });
});

describe("миграция счётчика", () => {
  it("у старых сохранений — пусто, мусор выкидывается, повторный прогон ничего не меняет", () => {
    expect(freshProfile().wpXp).toEqual({});
    expect(migrateProfile({ rv: 4, xpv: 2 }).wpXp).toEqual({});
    expect(migrateProfile({ rv: 4, xpv: 2, wpXp: [1, 2] }).wpXp).toEqual({});
    const p = migrateProfile({ rv: 4, xpv: 2, wpXp: { novasword: 420.7, pen: "x", ruler: -3, cat: 5 } });
    expect(p.wpXp).toEqual({ novasword: 420, cat: 5 });
    expect(migrateProfile(p).wpXp).toEqual(p.wpXp);
  });
});

describe("шкала супер-удара на ошибке", () => {
  it("удар дошёл — обнуляется; щит, уклон, Мираж и Лиана — шкала цела", () => {
    expect(superKeeps("hit")).toBe(false);
    expect(["block", "dodge", "mirage"].map((o) => superKeeps(o))).toEqual([true, true, true]);
    expect(superKeeps("hit", true)).toBe(true);
  });
});
