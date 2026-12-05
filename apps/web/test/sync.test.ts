// Синхронизация: настройки репетитора накладываются на настройки игры и стираются при выходе.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MeResponse, TutorSettings } from "../src/state/types.ts";
import type { MeHomework } from "@repetitor/shared";

const me = (settings: TutorSettings): MeResponse => ({
  name: "Маша",
  settings,
  tasks: [],
  profile: null,
  stats: null,
  rev: 0,
});

/** Свежие модули с учеником, вошедшим по коду, и сервером, который отдаёт эти настройки. */
async function load(settings: TutorSettings) {
  localStorage.clear();
  localStorage.setItem("sb_token", JSON.stringify("k"));
  localStorage.setItem("sb_tutor_name", JSON.stringify("Маша"));
  let answer = me(settings);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      const path = String(url);
      if (path.endsWith("/api/me")) return new Response(JSON.stringify(answer));
      if (path.endsWith("/api/me/progress") && init.method === "PUT") return new Response(JSON.stringify({ rev: 1 }));
      return new Response("{}", { status: 404 });
    }),
  );
  vi.resetModules();
  const sync = await import("../src/net/sync.ts");
  const { settings: game } = await import("../src/state/settings.ts");
  return { sync, game, serve: (s: TutorSettings) => (answer = me(s)) };
}

describe("режим ответа от репетитора", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("приходит в settings.answer и сохраняется в sb_settings", async () => {
    const { sync, game } = await load({ answer: "grow" });
    await sync.pull();
    expect(game.answer).toBe("grow");
    expect(JSON.parse(localStorage.getItem("sb_settings")!).answer).toBe("grow");
  });

  it("репетитор снял режим — снова решает ученик, его выбор play не трогаем", async () => {
    const { sync, game, serve } = await load({ answer: "type" });
    game.play = "type";
    await sync.pull();
    expect(game.answer).toBe("type");
    serve({});
    await sync.pull();
    expect(game.answer).toBeUndefined();
    expect(game.play).toBe("type");
  });

  it("при выходе стирается", async () => {
    const { sync, game } = await load({ answer: "pick" });
    await sync.pull();
    expect(game.answer).toBe("pick");
    expect(await sync.logout()).toBe(true);
    expect(game.answer).toBeUndefined();
    expect(JSON.parse(localStorage.getItem("sb_settings")!).answer).toBeUndefined();
  });

  it("гостю не приходит: без входа по коду запросов нет", async () => {
    const { sync, game } = await load({ answer: "type" });
    localStorage.removeItem("sb_token");
    await sync.pull();
    expect(game.answer).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("темы от репетитора", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("приходят в settings.topics: слова тем в бою вперемешку; сняли — снова только словарные; выход стирает", async () => {
    const { sync, game, serve } = await load({ topics: ["dict", "vowel"] });
    const pools = await import("../src/topics/words/pools.js");
    const { TOPIC } = await import("../src/topics/index.ts");
    await sync.pull();
    expect(game.topics).toEqual(["dict", "vowel"]);
    const boss = { pool: "a" };
    expect(pools.poolFor(boss)).toHaveLength(pools.PA.length + TOPIC.vowel.list.length);
    serve({ topics: ["pair"] });
    await sync.pull();
    expect(pools.poolFor(boss)).toEqual(TOPIC.pair.list);
    expect(pools.newWords()).toHaveLength(TOPIC.pair.list.length);
    serve({});
    await sync.pull();
    expect(game.topics).toBeUndefined();
    expect(pools.poolFor(boss)).toBe(pools.PA);
    serve({ topics: ["tsya"] });
    await sync.pull();
    await sync.logout();
    expect(game.topics).toBeUndefined();
  });
});

describe("код домашки", () => {
  beforeEach(() => vi.unstubAllGlobals());

  /** Сервер: /me говорит, закрыты ли бои; /me/homework принимает только 4821. */
  async function loadHw(locked: boolean) {
    localStorage.clear();
    localStorage.setItem("sb_token", JSON.stringify("k"));
    localStorage.setItem("sb_tutor_name", JSON.stringify("Маша"));
    const state: MeHomework = { locked, since: locked ? "2026-12-04T10:00:00.000Z" : null };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: URL, init: RequestInit) => {
        const path = String(url);
        if (path.endsWith("/api/me")) return new Response(JSON.stringify({ ...me({}), homework: state }));
        if (path.endsWith("/api/me/homework")) {
          if (JSON.parse(String(init.body)).code !== "4821")
            return new Response(JSON.stringify({ error: "wrong code", left: 3 }), { status: 403 });
          state.locked = false;
          state.since = null;
          if (state.span) state.enteredAt ??= "2026-12-05T09:00:00.000Z"; // повторный ввод — время то же
          return new Response(JSON.stringify(state));
        }
        return new Response("{}", { status: 404 });
      }),
    );
    vi.resetModules();
    const sync = await import("../src/net/sync.ts");
    const hw = await import("../src/progress/homework.ts");
    return { sync, hw, state };
  }

  it("игра висела открытой, репетитор закрыл бои: при возврате в игру замок приходит, но не чаще раза в 5 минут", async () => {
    let t = Date.parse("2026-12-05T10:00:00Z");
    vi.spyOn(Date, "now").mockImplementation(() => t);
    const { sync, hw, state } = await loadHw(false);
    await sync.pull();
    expect(hw.hwLocked()).toBe(false);
    state.locked = true; // Ралина включила код, пока игра открыта
    const back = async () => {
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 0));
    };
    const calls = () => (fetch as ReturnType<typeof vi.fn>).mock.calls.length;
    t += 2 * 60_000;
    const n = calls();
    await back();
    expect(calls()).toBe(n); // через 2 минуты сервер не спрашиваем
    expect(hw.hwLocked()).toBe(false);
    t += 4 * 60_000;
    await back();
    expect(hw.hwLocked()).toBe(true);
    vi.restoreAllMocks();
  });

  it("код на 2 боя: игра считает бои сама (и без сети), потраченный код снова не открывает", async () => {
    const { sync, hw, state } = await loadHw(true);
    state.span = { by: "battles", n: 2 };
    await sync.pull();
    expect(await sync.enterHomework("4821")).toEqual({ ok: true });
    const { P } = await import("../src/state/profile.ts");
    expect(P.hwUse).toEqual({ at: "2026-12-05T09:00:00.000Z", battles: 0, sec: 0 });
    hw.hwBattle();
    expect(hw.hwLeft()).toEqual({ by: "battles", left: 1 });
    expect(hw.hwLocked()).toBe(false);
    hw.hwBattle();
    expect(hw.hwLocked()).toBe(true);
    expect(hw.hwUsedUp()).toBe(true);
    // сервер про бои ещё не знает и принимает тот же код — счётчик не сбрасывается
    expect(await sync.enterHomework("4821")).toEqual({ ok: false, why: "spent" });
    expect(P.hwUse?.battles).toBe(2);
  });

  it("срок кода: сутки с ввода, бои и минуты — только по счётчику этого ввода", async () => {
    const { hwSpent } = await import("../src/progress/homeworkrules.ts");
    const at = "2026-12-05T09:00:00.000Z",
      t0 = Date.parse(at);
    expect(hwSpent(null, at, null, t0 + 1e12)).toBe(false);
    expect(hwSpent({ by: "days", n: 1 }, at, null, t0 + 86_400_000 - 1)).toBe(false);
    expect(hwSpent({ by: "days", n: 1 }, at, null, t0 + 86_400_000)).toBe(true);
    expect(hwSpent({ by: "battles", n: 3 }, at, { at, battles: 3, sec: 0 }, t0)).toBe(true);
    expect(hwSpent({ by: "battles", n: 3 }, at, { at: "2026-12-01T09:00:00.000Z", battles: 9, sec: 0 }, t0)).toBe(
      false,
    );
    expect(hwSpent({ by: "minutes", n: 10 }, at, { at, battles: 0, sec: 599 }, t0)).toBe(false);
    expect(hwSpent({ by: "minutes", n: 10 }, at, { at, battles: 0, sec: 600 }, t0)).toBe(true);
  });

  it("закрыто с сервера: неверный код — «не тот», верный — бои открыты", async () => {
    const { sync, hw } = await loadHw(true);
    expect(hw.hwLocked()).toBe(false); // пока сервер не сказал — играем как раньше
    await sync.pull();
    expect(hw.hwLocked()).toBe(true);
    expect(hw.hwSince()).toBe("2026-12-04T10:00:00.000Z");
    expect(await sync.enterHomework("1111")).toEqual({ ok: false, why: "wrong", left: 3 });
    expect(hw.hwLocked()).toBe(true);
    expect(await sync.enterHomework("4821")).toEqual({ ok: true });
    expect(hw.hwLocked()).toBe(false);
  });

  it("без сети проверить нельзя, ворота остаются закрытыми", async () => {
    const { sync, hw } = await loadHw(true);
    await sync.pull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await sync.enterHomework("4821")).toEqual({ ok: false, why: "offline" });
    expect(hw.hwLocked()).toBe(true);
  });

  it("гостю и после выхода не применяется", async () => {
    const { sync, hw } = await loadHw(true);
    await sync.pull();
    localStorage.removeItem("sb_token");
    expect(hw.hwLocked()).toBe(false);
    localStorage.setItem("sb_token", JSON.stringify("k"));
    expect(await sync.logout()).toBe(true);
    expect(hw.hwLocked()).toBe(false);
    expect(localStorage.getItem("sb_homework")).toBe("null");
  });
});
