// Арена: неделя по Москве, удары по боссу недели, жизни и награды дуэли, награда за прошлую неделю (один раз).
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MeRaid, MeResponse, Profile } from "@repetitor/shared";
import {
  DUEL_DAY_MAX,
  DUEL_HITS_MAX,
  DUEL_HITS_MIN,
  RAID_COINS,
  addHit,
  duelHp,
  duelWin,
  duelsToday,
  ghostAcc,
  ghostAt,
  hitsIn,
  liveHits,
  raidOfClass,
  weekOf,
} from "../src/progress/raidrules.ts";
import { migrateProfile } from "../src/state/migrations.ts";
import { genitive } from "../src/lib/text.js";
import { raidBoss } from "../src/content/raid.js";

const NOW = Date.parse("2026-12-05T10:00:00Z"); // суббота, 2026-W49

describe("босс недели: правила", () => {
  it("неделя — ISO по Москве, как на сервере", () => {
    expect(weekOf(NOW).wk).toBe("2026-W49");
    expect(weekOf(Date.parse("2026-12-06T20:59:59Z")).wk).toBe("2026-W49");
    expect(weekOf(Date.parse("2026-12-06T21:00:00Z")).wk).toBe("2026-W50");
    expect(weekOf(Date.parse("2027-01-01T12:00:00Z")).wk).toBe("2026-W53");
  });

  it("удар копится за неделю, новая неделя — с нуля, прошлая остаётся в last", () => {
    const p: Pick<Profile, "raid"> = {};
    addHit(p, NOW);
    addHit(p, NOW);
    expect(p.raid).toEqual({ wk: "2026-W49", hits: 2 });
    addHit(p, Date.parse("2026-12-07T09:00:00Z"));
    expect(p.raid).toEqual({ wk: "2026-W50", hits: 1, last: { wk: "2026-W49", hits: 2 } });
    expect(hitsIn(p, "2026-W49")).toBe(2);
    expect(hitsIn(p, "2026-W50")).toBe(1);
    expect(hitsIn(p, "2026-W48")).toBe(0);
  });

  it("живая полоска: остальные с сервера + свои с устройства", () => {
    expect(liveHits(100, 10, 25)).toBe(115);
    expect(liveHits(100, 10, 5)).toBe(100); // сервер знает больше, чем устройство (другое устройство)
  });

  it("кабинет: жизни по играющим участникам, удары и кто больше всех", () => {
    const kid = (name: string, social: boolean, hits: number) => ({
      name,
      settings: social ? { social: true } : {},
      profile: { raid: { wk: "2026-W49", hits }, dlog: {} } as unknown as Profile,
    });
    const r = raidOfClass([kid("Аня", true, 40), kid("Боря", true, 75), kid("Дима", false, 500)], NOW);
    expect(r).toMatchObject({ wk: "2026-W49", kids: 2, hp: 300, hits: 115 });
    expect(r.top.map((t) => t.name)).toEqual(["Боря", "Аня"]);
  });

  it("босс недели один на всех и меняется каждую неделю", () => {
    const a = raidBoss(weekOf(NOW).seq),
      b = raidBoss(weekOf(NOW).seq + 1);
    expect(a.name).toBeTruthy();
    expect(a.name).not.toBe(b.name);
    expect(a.spr).not.toBe("ralina");
  });
});

describe("дуэль: правила", () => {
  it("жизни призрака — по уровню, но от 6 до 14 верных ответов героя", () => {
    expect(duelHp(1, 3)).toBe(DUEL_HITS_MAX * 3); // 110 жизней > 14 ударов по 3 → не больше 14 ударов
    expect(duelHp(10, 20)).toBe(190); // ступень 5: 90 + 100, это 9–10 ударов
    expect(duelHp(1, 60)).toBe(DUEL_HITS_MIN * 60); // сильный герой против новичка — не в два удара
    expect(duelHp(50, 10)).toBe(DUEL_HITS_MAX * 10);
  });
  it("меткость призрака не идеальна и не нулевая; ответ — на 35–90% полоски", () => {
    expect(ghostAcc(1)).toBe(0.95);
    expect(ghostAcc(0.1)).toBe(0.4);
    expect(ghostAcc(NaN)).toBe(0.75);
    expect(ghostAt(0)).toBeCloseTo(0.35);
    expect(ghostAt(1)).toBeCloseTo(0.9);
  });
  it("награда — не больше трёх побед в день, новый день — снова", () => {
    let d: Profile["duels"] = null;
    const paid: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      const r = duelWin(d, "2026-12-05", "abc");
      d = r.duels;
      paid.push(r.paid);
    }
    expect(paid).toEqual([true, true, true, false, false]);
    expect(duelsToday(d, "2026-12-05")).toBe(DUEL_DAY_MAX);
    expect(d!.w).toEqual({ abc: 5 });
    expect(duelsToday(d, "2026-12-06")).toBe(0);
    expect(duelWin(d, "2026-12-06", "abc").paid).toBe(true);
  });
  it("имя в родительном падеже для «Призрак Саши»", () => {
    expect(["Саша", "Лиза", "Аня", "Тимур", "Андрей", "Игорь", "Лёва", "Даша К."].map(genitive)).toEqual([
      "Саши",
      "Лизы",
      "Ани",
      "Тимура",
      "Андрея",
      "Игоря",
      "Лёвы",
      "Даши К.",
    ]);
  });
});

describe("миграция", () => {
  it("битые raid и duels убираются, целые остаются, повторный прогон ничего не меняет", () => {
    const good = migrateProfile({
      xp: 10,
      raid: { wk: "2026-W49", hits: 3, last: { wk: "2026-W48", hits: 9 } },
      duels: { day: "2026-12-05", n: 1, w: { a: 1 } },
    } as Partial<Profile>);
    expect(good.raid).toEqual({ wk: "2026-W49", hits: 3, last: { wk: "2026-W48", hits: 9 } });
    expect(good.duels).toEqual({ day: "2026-12-05", n: 1, w: { a: 1 } });
    expect(migrateProfile(good)).toEqual(good);
    const bad = migrateProfile({ xp: 10, raid: "x", duels: [1] } as unknown as Partial<Profile>);
    expect("raid" in bad).toBe(false);
    expect("duels" in bad).toBe(false);
  });
});

describe("награда за босса недели приходит с /me один раз", () => {
  beforeEach(() => vi.unstubAllGlobals());

  async function load(raid: MeRaid | undefined) {
    localStorage.clear();
    localStorage.setItem("sb_token", JSON.stringify("k"));
    localStorage.setItem("sb_tutor_name", JSON.stringify("Маша"));
    const me: MeResponse = { name: "Маша", settings: {}, tasks: [], profile: null, stats: null, rev: 0, raid };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: URL, init: RequestInit) => {
        const path = String(url);
        if (path.endsWith("/api/me")) return new Response(JSON.stringify(me));
        if (path.endsWith("/api/me/progress") && init.method === "PUT") return new Response(JSON.stringify({ rev: 1 }));
        return new Response("{}", { status: 404 });
      }),
    );
    vi.resetModules();
    const sync = await import("../src/net/sync.ts");
    const { P } = await import("../src/state/profile.ts");
    const raidMod = await import("../src/progress/raid.ts");
    return { sync, P, raidMod };
  }
  const raid = (lastWeek?: MeRaid["lastWeek"]): MeRaid => ({
    wk: weekOf(Date.now()).wk,
    boss: weekOf(Date.now()).seq,
    hp: 300,
    hits: 120,
    mine: 20,
    top: [{ name: "Маша", hits: 20, me: true }],
    ...(lastWeek ? { lastWeek } : {}),
  });

  it("победили — +200 монет и сундук 3, повторно не платится", async () => {
    const { sync, P, raidMod } = await load(raid({ wk: "2000-W01", won: true, mine: 5 }));
    const paid = vi.fn();
    document.addEventListener("raidpaid", paid);
    const before = P.coins;
    await sync.pull();
    expect(P.raidPaid).toBe("2000-W01");
    expect(P.coins - before).toBeGreaterThanOrEqual(RAID_COINS + 25 + 3 * 18);
    expect(paid).toHaveBeenCalledTimes(1);
    const after = P.coins;
    await sync.pull();
    expect(P.coins).toBe(after);
    expect(paid).toHaveBeenCalledTimes(1);
    expect(raidMod.arenaOn()).toBe(true);
    document.removeEventListener("raidpaid", paid);
  });

  it("не победили — без награды, но итог показан; Арену выключили — босса недели нет", async () => {
    const { sync, P, raidMod } = await load(raid({ wk: "2000-W01", won: false, mine: 5 }));
    const before = P.coins;
    await sync.pull();
    expect(P.coins).toBe(before);
    expect(P.raidPaid).toBe("2000-W01");
    raidMod.raidFromServer(undefined);
    expect(raidMod.arenaOn()).toBe(false);
    expect(localStorage.getItem("sb_raid")).toBeNull();
  });

  it("удар копится только у участника Арены", async () => {
    const { P, raidMod } = await load(undefined);
    raidMod.raidHit();
    expect(P.raid).toBeUndefined();
    raidMod.raidFromServer(raid());
    raidMod.raidHit();
    raidMod.raidHit();
    expect(P.raid!.hits).toBe(2);
    expect(raidMod.raidNow()!.mine).toBe(20); // сервер знает 20, на устройстве пока 2
  });
});
