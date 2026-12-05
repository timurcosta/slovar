// Арена: босс недели в /me и одноклассники для дуэлей — только участникам (TutorSettings.social).
import { describe, expect, it } from "vitest";
import type { ArenaResponse, MeResponse, Profile, Student, TutorSettings } from "@repetitor/shared";
import { createApp } from "../src/app.ts";
import { hashPassword, signToken } from "../src/auth.ts";
import { accuracyOf, levelOf, weekOf } from "../src/raid.ts";
import { MemoryStore } from "../src/store/memory.ts";
import type { StudentRecord } from "../src/store/types.ts";

const NOW = Date.parse("2026-12-05T10:00:00Z"); // суббота, неделя 2026-W49
const SECRET = "s";

function kid(
  id: string,
  name: string,
  o: { social?: boolean; raid?: Profile["raid"]; dlog?: Profile["dlog"]; xp?: number; profile?: boolean } = {},
): StudentRecord {
  const settings: TutorSettings = o.social ? { social: true } : {};
  const profile =
    o.profile === false
      ? null
      : ({
          xp: o.xp ?? 1000,
          coins: 77,
          beaten: [0],
          equip: {
            weapon: "pen",
            armor: "noarmor",
            helmet: "nohelmet",
            back: "noback",
            pet: "cat",
            aura: "noaura",
            costume: "school",
          },
          look: { hair: "h2", skin: "auto", eye: "auto", style: "classic" },
          petXp: { cat: 600 },
          dlog: o.dlog ?? { "2026-11-25": { s: 600, r: 9, x: 1, n: 2, t: 0, l: 0 } },
          ...(o.raid ? { raid: o.raid } : {}),
        } as unknown as Profile);
  return {
    id,
    name,
    code: "C" + id.toUpperCase().padEnd(5, "0").slice(0, 5),
    codeVersion: 1,
    settings,
    tasks: [{ id: "t1", title: "Секрет", words: ["м(о)локо"], coins: 5, createdAt: "2026-12-01T00:00:00Z" }],
    profile,
    stats: { молоко: { right: 3, wrong: 1 } },
    rev: 1,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    lastSeenAt: "2026-12-04T00:00:00Z",
  };
}

async function setup(recs: StudentRecord[], at = NOW) {
  const store = new MemoryStore();
  for (const r of recs) await store.createStudent(r);
  const app = createApp({ store, secret: SECRET, tutorPasswordHash: hashPassword("secret"), now: () => new Date(at) });
  const call = async (method: string, path: string, token: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  const as = (id: string) => signToken({ role: "student", sid: id, cv: 1 }, SECRET);
  const tutor = async () => {
    const r = await app.request("/api/tutor/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "secret" }),
    });
    return ((await r.json()) as { token: string }).token;
  };
  return { store, call, as, tutor };
}

describe("неделя по Москве", () => {
  it("ISO-неделя с понедельника 00:00 по Москве", () => {
    expect(weekOf(NOW).wk).toBe("2026-W49");
    // воскресенье 23:59:59 по Москве — ещё прошлая неделя, 00:00 понедельника — уже новая
    expect(weekOf(Date.parse("2026-12-06T20:59:59Z")).wk).toBe("2026-W49");
    expect(weekOf(Date.parse("2026-12-06T21:00:00Z")).wk).toBe("2026-W50");
    expect(weekOf(Date.parse("2026-12-06T21:00:00Z")).start).toBe(Date.parse("2026-12-06T21:00:00Z"));
    // границы года: 29 декабря 2025 — первая неделя 2026, 1 января 2027 — 53-я неделя 2026
    expect(weekOf(Date.parse("2025-12-29T12:00:00Z")).wk).toBe("2026-W01");
    expect(weekOf(Date.parse("2027-01-01T12:00:00Z")).wk).toBe("2026-W53");
    expect(weekOf(Date.parse("2027-01-04T12:00:00Z")).wk).toBe("2027-W01");
    // номер недели по счёту растёт на 1
    expect(weekOf(Date.parse("2026-12-07T12:00:00Z")).seq - weekOf(NOW).seq).toBe(1);
  });
  it("уровень и меткость считаются как в игре", () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(108)).toBe(2); // lvlXP(2) = 100 + 8
    expect(levelOf(10_000_000)).toBe(50);
    const r = kid("a", "Аня", { dlog: { "2026-12-01": { s: 60, r: 18, x: 2, n: 1, t: 0, l: 0 } } });
    expect(accuracyOf(r, NOW)).toBe(0.9);
    // дни старше 14 не считаются: мало ответов — по статистике слов (3 из 4), а без неё — 0.75
    const old = kid("b", "Боря", { dlog: { "2026-10-01": { s: 60, r: 18, x: 2, n: 1, t: 0, l: 0 } } });
    old.stats = { кот: { right: 9, wrong: 3 } };
    expect(accuracyOf(old, NOW)).toBe(0.75);
    old.stats = null;
    expect(accuracyOf(old, NOW)).toBe(0.75);
  });
});

describe("Арена в API", () => {
  it("не участнику: в /me нет босса недели, одноклассников — 403", async () => {
    const { call, as } = await setup([kid("a", "Аня"), kid("b", "Боря", { social: true })]);
    const me = (await call("GET", "/me", as("a"))).body as MeResponse;
    expect(me.raid).toBeUndefined();
    expect((await call("GET", "/me/arena", as("a"))).status).toBe(403);
  });

  it("босс недели: жизни по играющим участникам, удары всех участников, свой вклад", async () => {
    const W = "2026-W49";
    const { call, as } = await setup([
      kid("a", "Аня", { social: true, raid: { wk: W, hits: 40 } }),
      kid("b", "Боря", { social: true, raid: { wk: W, hits: 75 } }),
      // играл давно и на этой неделе не бил — в жизнях не считается
      kid("c", "Вика", { social: true, dlog: { "2026-10-01": { s: 1, r: 1, x: 0, n: 1, t: 0, l: 0 } } }),
      kid("d", "Гоша", { social: true }),
      // не участник: его удары в босса недели не идут, имени в таблице нет
      kid("e", "Дима", { raid: { wk: W, hits: 500 } }),
    ]);
    const raid = ((await call("GET", "/me", as("a"))).body as MeResponse).raid!;
    expect(raid.wk).toBe(W);
    expect(raid.boss).toBe(weekOf(NOW).seq);
    expect(raid.hp).toBe(450); // 3 играющих × 150
    expect(raid.hits).toBe(115);
    expect(raid.mine).toBe(40);
    expect(raid.top).toEqual([
      { name: "Боря", hits: 75 },
      { name: "Аня", hits: 40, me: true },
    ]);
    expect(raid.lastWeek).toBeUndefined();
  });

  it("жизни не меньше 300; удары прошлой недели — в lastWeek (победили или нет, мой вклад)", async () => {
    const { call, as } = await setup([
      kid("a", "Аня", { social: true, raid: { wk: "2026-W49", hits: 5, last: { wk: "2026-W48", hits: 200 } } }),
      // не играл на этой неделе: его raid всё ещё прошлой недели
      kid("b", "Боря", { social: true, raid: { wk: "2026-W48", hits: 120 } }),
    ]);
    const raid = ((await call("GET", "/me", as("a"))).body as MeResponse).raid!;
    expect(raid.hp).toBe(300);
    expect(raid.hits).toBe(5);
    expect(raid.lastWeek).toEqual({ wk: "2026-W48", won: true, mine: 200 });
    const rb = ((await call("GET", "/me", as("b"))).body as MeResponse).raid!;
    expect(rb.lastWeek).toEqual({ wk: "2026-W48", won: true, mine: 120 });
    expect(rb.mine).toBe(0);
  });

  it("не добили на прошлой неделе — won: false", async () => {
    const { call, as } = await setup([
      kid("a", "Аня", { social: true, raid: { wk: "2026-W48", hits: 100 } }),
      kid("b", "Боря", { social: true, raid: { wk: "2026-W48", hits: 50 } }),
      kid("c", "Вика", { social: true }),
    ]);
    const raid = ((await call("GET", "/me", as("a"))).body as MeResponse).raid!;
    expect(raid.lastWeek).toEqual({ wk: "2026-W48", won: false, mine: 100 });
  });

  it("одноклассники для дуэлей: только участники, без себя, без статистики, заданий и кода", async () => {
    const { call, as } = await setup([
      kid("a", "Аня", { social: true }),
      kid("b", "Боря", { social: true, xp: 60000, dlog: { "2026-12-02": { s: 60, r: 17, x: 3, n: 1, t: 0, l: 0 } } }),
      kid("c", "Вика", { social: true, profile: false }), // ещё не входила — героя нет
      kid("d", "Дима"),
    ]);
    const r = await call("GET", "/me/arena", as("a"));
    expect(r.status).toBe(200);
    const { kids } = r.body as ArenaResponse;
    expect(kids.map((k) => k.name)).toEqual(["Боря"]);
    const b = kids[0];
    expect(Object.keys(b).sort()).toEqual(["acc", "equip", "id", "look", "lvl", "name", "pet"]);
    expect(b.id).not.toBe("b");
    expect(b.id).toMatch(/^[0-9a-f]{12}$/);
    expect(b.lvl).toBe(levelOf(60000));
    expect(b.acc).toBe(0.85);
    expect(b.pet).toBe(600);
    const raw = JSON.stringify(r.body);
    for (const secret of ["CB0000", "Секрет", "молоко", "coins", "dlog", "petXp"]) expect(raw).not.toContain(secret);
    // отпечаток постоянный: по нему игра помнит победы над призраком
    expect(((await call("GET", "/me/arena", as("a"))).body as ArenaResponse).kids[0].id).toBe(b.id);
  });

  it("кабинет: переключатель Арены сохраняется, форма настроек без поля его не сбрасывает", async () => {
    const { call, tutor } = await setup([kid("a", "Аня")]);
    const t = await tutor();
    const on = (await call("PATCH", "/tutor/students/a", t, { settings: { social: true } })).body as Student;
    expect(on.settings.social).toBe(true);
    const words = (await call("PATCH", "/tutor/students/a", t, { settings: { words: "b" } })).body as Student;
    expect(words.settings).toEqual({ words: "b", social: true });
    const off = (await call("PATCH", "/tutor/students/a", t, { settings: { words: "b", social: false } }))
      .body as Student;
    expect(off.settings).toEqual({ words: "b" });
  });
});
