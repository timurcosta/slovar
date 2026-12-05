import { describe, expect, it } from "vitest";
import {
  PATH_STEPS,
  claimable,
  daysLeft,
  freshPath,
  itemMonth,
  monthKey,
  pathItemId,
  pathLine,
  pathPoints,
  pathStep,
  pathTotals,
  rollPath,
  stepReward,
  toNext,
} from "../src/progress/pathrules.ts";
import { ITEM } from "../src/content/items.js";
import { freshProfile, migrateProfile } from "../src/state/migrations.ts";
import type { Profile } from "../src/state/types.ts";

describe("Путь героя: правила", () => {
  it("ступень — 30 очков, «Пишу сам» — два очка, после 30-й не растёт", () => {
    expect(pathPoints(false)).toBe(1);
    expect(pathPoints(true)).toBe(2);
    expect(pathStep(0)).toBe(0);
    expect(pathStep(29)).toBe(0);
    expect(pathStep(30)).toBe(1);
    expect(pathStep(419)).toBe(13);
    expect(pathStep(5000)).toBe(PATH_STEPS);
    expect(toNext(412)).toBe(8);
    expect(toNext(0)).toBe(30);
    expect(toNext(900)).toBe(0);
  });

  it("награды: монеты 30 + 2·ступень, сундуки 1/2/2/3/3 на 5…25, вещь месяца на 30-й", () => {
    expect(stepReward(1, "2026-12")).toEqual({ kind: "coins", coins: 32 });
    expect(stepReward(29, "2026-12")).toEqual({ kind: "coins", coins: 88 });
    expect([5, 10, 15, 20, 25].map((n) => stepReward(n, "2026-12"))).toEqual(
      [1, 2, 2, 3, 3].map((tier) => ({ kind: "chest", tier })),
    );
    expect(stepReward(30, "2026-12")).toEqual({ kind: "item", id: "path12" });
    expect(stepReward(30, "2027-01")).toEqual({ kind: "item", id: "path01" });
    expect(pathTotals()).toEqual({ coins: 1440, chests: [1, 2, 2, 3, 3], item: "path12", answers: 900 });
  });

  it("вещь месяца есть на каждый месяц и не продаётся", () => {
    for (let mo = 1; mo <= 12; mo++) {
      const id = pathItemId(`2026-${String(mo).padStart(2, "0")}`),
        it = (ITEM as Record<string, { gift?: boolean; path?: number; price: number }>)[id];
      expect(it, id).toBeTruthy();
      expect(it.path).toBe(mo);
      expect(it.gift).toBe(true);
      expect(it.price).toBe(0);
      expect(itemMonth(id)).toBe(mo);
    }
    // у нового игрока вещей пути нет
    expect(Object.keys(freshProfile().owned).some((id) => id.startsWith("path"))).toBe(false);
  });

  it("можно забрать пройденные и не забранные", () => {
    expect(claimable({ m: "2026-10", pts: 419, got: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] })).toEqual([12, 13]);
    expect(claimable({ m: "2026-10", pts: 29, got: [] })).toEqual([]);
  });

  it("смена месяца: путь заново, незабранное прошлого месяца — к автовыдаче", () => {
    const old = { m: "2026-11", pts: 905, got: [1, 2, 3] };
    const r = rollPath(old, "2026-12");
    expect(r.path).toEqual(freshPath("2026-12"));
    expect(r.old).toBe("2026-11");
    expect(r.left).toEqual(Array.from({ length: 27 }, (_, i) => i + 4));
    // тот же месяц — без изменений; первый запуск (месяца ещё нет) — без выдачи
    expect(rollPath(old, "2026-11")).toEqual({ path: old, left: [], old: "" });
    expect(rollPath(freshPath(), "2026-12").left).toEqual([]);
  });

  it("месяц и дни по местному времени", () => {
    expect(monthKey(new Date(2026, 11, 5))).toBe("2026-12");
    expect(daysLeft(new Date(2026, 11, 5))).toBe(27);
    expect(daysLeft(new Date(2026, 11, 31))).toBe(1);
    expect(daysLeft(new Date(2027, 1, 1))).toBe(28);
  });

  it("строка кабинета: путь прошлого месяца — с нуля", () => {
    expect(pathLine({ m: "2026-12", pts: 365, got: [] }, "2026-12")).toBe("Путь героя: ступень 12 из 30");
    expect(pathLine({ m: "2026-11", pts: 365, got: [] }, "2026-12")).toBe("Путь героя: ступень 0 из 30");
    expect(pathLine(undefined, "2026-12")).toBe("Путь героя: ступень 0 из 30");
  });
});

describe("Путь героя: миграция", () => {
  it("у старого сохранения пути нет — пустой; свой сохраняется; битый чинится; повтор ничего не меняет", () => {
    expect(migrateProfile({ rv: 4, xpv: 2, xp: 100 } as Partial<Profile>).path).toEqual(freshPath());
    const path = { m: "2026-12", pts: 412, got: [1, 2, 3] };
    const once = migrateProfile({ rv: 4, xpv: 2, path } as Partial<Profile>);
    expect(once.path).toEqual(path);
    expect(migrateProfile(once)).toEqual(once);
    const broken = { m: "2026-12", pts: -5, got: [3, 3, 0, 31, 1.5, 2] };
    expect(migrateProfile({ rv: 4, xpv: 2, path: broken } as unknown as Partial<Profile>).path).toEqual({
      m: "2026-12",
      pts: 0,
      got: [2, 3],
    });
    expect(migrateProfile({ rv: 4, xpv: 2, path: [] } as unknown as Partial<Profile>).path).toEqual(freshPath());
  });
});
