import { afterAll, afterEach, describe, expect, it } from "vitest";
import type { MeResponse, Profile, Student } from "@repetitor/shared";
import { createApp } from "../src/app.ts";
import { hashPassword } from "../src/auth.ts";
import { MemoryStore } from "../src/store/memory.ts";
import { SqliteStore } from "../src/store/sqlite.ts";
import type { Store } from "../src/store/types.ts";
import { YdbStore } from "../src/store/ydb.ts";
import { AccessTokenCredentialsProvider } from "@ydbjs/auth/access-token";

const HASH = hashPassword("secret");
const profile = (xp: number) => ({ xp, beaten: [0], coins: 1 }) as unknown as Profile;

// Против настоящей YDB — только если заданы YDB_CONNECTION_STRING и YDB_ACCESS_TOKEN
// (scripts/cloud/test-ydb.sh). Пишет во временную таблицу и удаляет её в конце.
const factories: [string, () => Promise<Store>][] = [
  ["memory", async () => new MemoryStore()],
  ["sqlite", async () => new SqliteStore(":memory:")],
];
if (process.env.YDB_CONNECTION_STRING && process.env.YDB_ACCESS_TOKEN) {
  const ydb = new YdbStore(
    process.env.YDB_CONNECTION_STRING,
    new AccessTokenCredentialsProvider({ token: process.env.YDB_ACCESS_TOKEN }),
    `students_test_${Date.now()}`,
  );
  let ready: Promise<void> | null = null;
  factories.push([
    "ydb",
    async () => {
      await (ready ??= ydb.ensureSchema());
      await ydb._clear();
      return ydb;
    },
  ]);
  afterAll(async () => {
    if (ready) await ydb._drop();
    ydb.driver.close();
  });
}

for (const [kind, makeStore] of factories) {
  describe(`API (${kind})`, () => {
    let clock = Date.parse("2026-10-15T10:00:00Z");
    afterEach(() => (clock = Date.parse("2026-10-15T10:00:00Z")));

    async function setup() {
      const app = createApp({
        store: await makeStore(),
        secret: "s",
        tutorPasswordHash: HASH,
        now: () => new Date(clock),
      });
      const call = async (method: string, path: string, body?: unknown, token?: string) => {
        const res = await app.request(`/api${path}`, {
          method,
          headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await res.text();
        return { status: res.status, body: text ? JSON.parse(text) : null };
      };
      const tutor = async () => (await call("POST", "/tutor/login", { password: "secret" })).body.token as string;
      return { call, tutor };
    }

    it("пускает репетитора только с верным паролем", async () => {
      const { call } = await setup();
      expect((await call("POST", "/tutor/login", { password: "nope" })).status).toBe(401);
      expect((await call("GET", "/tutor/students")).status).toBe(401);
      expect((await call("POST", "/tutor/login", { password: "secret" })).status).toBe(200);
    });

    it("учитель входит паролем администратора и задаёт себе свой, администратор входит по-прежнему", async () => {
      const { call, tutor } = await setup();
      const admin = await tutor();
      expect((await call("GET", "/tutor/me", undefined, admin)).body).toEqual({ who: "admin", tutorPasswordAt: null });

      expect((await call("POST", "/tutor/password", { current: "secret", next: "коротко" }, admin)).status).toBe(400);
      expect((await call("POST", "/tutor/password", { current: "мимо", next: "ралина-2026" }, admin)).status).toBe(403);
      expect((await call("POST", "/tutor/password", { current: "secret", next: "ралина-2026" })).status).toBe(401);
      expect((await call("POST", "/tutor/password", { current: "secret", next: "ралина-2026" }, admin)).status).toBe(
        204,
      );

      const own = await call("POST", "/tutor/login", { password: "ралина-2026" });
      expect(own.status).toBe(200);
      expect((await call("GET", "/tutor/me", undefined, own.body.token)).body).toEqual({
        who: "tutor",
        tutorPasswordAt: new Date(clock).toISOString(),
      });
      expect((await call("GET", "/tutor/students", undefined, own.body.token)).status).toBe(200);
      // пароль администратора не меняется и открывает тот же кабинет
      expect((await call("POST", "/tutor/login", { password: "secret" })).status).toBe(200);

      // учитель меняет свой пароль, зная текущий; старый перестаёт работать
      const t2 = await call(
        "POST",
        "/tutor/password",
        { current: "ралина-2026", next: "новый-пароль" },
        own.body.token,
      );
      expect(t2.status).toBe(204);
      expect((await call("POST", "/tutor/login", { password: "ралина-2026" })).status).toBe(401);
      expect((await call("POST", "/tutor/login", { password: "новый-пароль" })).status).toBe(200);
    });

    it("токен ученика не меняет пароль учителя", async () => {
      const { call, tutor } = await setup();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, await tutor())).body as Student;
      const kid = (await call("POST", "/join", { code: st.code })).body.token;
      expect((await call("POST", "/tutor/password", { current: "secret", next: "взлом-взлом" }, kid)).status).toBe(401);
      expect((await call("GET", "/tutor/me", undefined, kid)).status).toBe(401);
    });

    it("блокирует перебор пароля на минуту", async () => {
      const { call } = await setup();
      for (let i = 0; i < 5; i++) await call("POST", "/tutor/login", { password: "x" });
      expect((await call("POST", "/tutor/login", { password: "secret" })).status).toBe(429);
      clock += 61_000;
      expect((await call("POST", "/tutor/login", { password: "secret" })).status).toBe(200);
    });

    it("токен репетитора истекает через 30 дней", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      clock += 31 * 24 * 3600 * 1000;
      expect((await call("GET", "/tutor/students", undefined, t)).status).toBe(401);
    });

    it("ученик входит по коду, сохраняет и читает прогресс", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "  Маша  " }, t)).body as Student;
      expect(st.name).toBe("Маша");
      expect(st.code).toMatch(/^[A-Z2-9]{6}$/);

      expect((await call("POST", "/join", { code: "WRONG1" })).status).toBe(404);
      const join = await call("POST", "/join", { code: st.code.toLowerCase().split("").join(" ") });
      expect(join.body.name).toBe("Маша");
      const k = join.body.token;

      expect((await call("GET", "/me", undefined, k)).body).toMatchObject({ name: "Маша", profile: null, rev: 0 });
      expect((await call("PUT", "/me/progress", { profile: profile(10), stats: {}, baseRev: 0 }, k)).body).toEqual({
        rev: 1,
      });
      const me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.profile?.xp).toBe(10);
      expect(me.rev).toBe(1);

      const seen = (await call("GET", `/tutor/students/${st.id}`, undefined, t)).body as Student;
      expect(seen.profile?.xp).toBe(10);
      expect(seen.lastSeenAt).toBe("2026-10-15T10:00:00.000Z");
    });

    it("статистика слов хранится целиком, с новыми и старыми полями", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Оля" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const stats = {
        берёза: { right: 4, wrong: 1, last: 1760522400000, streak: 3, typed: 2, lastWrong: 1760436000000 },
        молоко: { right: 3, wrong: 0 },
      };
      expect((await call("PUT", "/me/progress", { profile: profile(10), stats, baseRev: 0 }, k)).status).toBe(200);
      expect(((await call("GET", "/me", undefined, k)).body as MeResponse).stats).toEqual(stats);
      expect(((await call("GET", `/tutor/students/${st.id}`, undefined, t)).body as Student).stats).toEqual(stats);
    });

    it("при устаревшем rev отвечает 409 с данными сервера", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      await call("PUT", "/me/progress", { profile: profile(50), stats: {}, baseRev: 0 }, k);
      const r = await call("PUT", "/me/progress", { profile: profile(20), stats: {}, baseRev: 0 }, k);
      expect(r.status).toBe(409);
      expect(r.body).toMatchObject({ rev: 1, profile: { xp: 50 } });
    });

    it("не принимает мусор вместо прогресса", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      expect((await call("PUT", "/me/progress", { profile: { xp: "1" }, stats: {}, baseRev: 0 }, k)).status).toBe(400);
      expect((await call("PUT", "/me/progress", { hello: 1 }, k)).status).toBe(400);
    });

    it("новый код отключает старый вход", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const st2 = (await call("POST", `/tutor/students/${st.id}/code`, undefined, t)).body as Student;
      expect(st2.code).not.toBe(st.code);
      expect((await call("GET", "/me", undefined, k)).status).toBe(401);
      expect((await call("POST", "/join", { code: st.code })).status).toBe(404);
      expect((await call("POST", "/join", { code: st2.code })).status).toBe(200);
    });

    it("репетитор задаёт настройки, ученик их получает", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      expect((await call("PATCH", `/tutor/students/${st.id}`, { settings: { words: "zzz" } }, t)).status).toBe(400);
      await call(
        "PATCH",
        `/tutor/students/${st.id}`,
        {
          name: "Пётр",
          settings: {
            words: "custom",
            customWords: "м(о)локо",
            lim: { min: 20, junk: 5, correct: -3 },
            answer: "grow",
          },
        },
        t,
      );
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.name).toBe("Пётр");
      expect(me.settings).toEqual({
        words: "custom",
        customWords: "м(о)локо",
        lim: { min: 20, fresh: 0, correct: 0, battles: 0, mistakes: 0 },
        answer: "grow",
      });
    });

    it("режим ответа: только pick | type | grow, пустой — решает ученик", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const url = `/tutor/students/${st.id}`;
      expect((await call("PATCH", url, { settings: { answer: "write" } }, t)).status).toBe(400);
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      for (const answer of ["pick", "type", "grow"]) {
        expect((await call("PATCH", url, { settings: { answer } }, t)).status).toBe(200);
        expect(((await call("GET", "/me", undefined, k)).body as MeResponse).settings.answer).toBe(answer);
      }
      await call("PATCH", url, { settings: { answer: "" } }, t);
      expect(((await call("GET", "/me", undefined, k)).body as MeResponse).settings).toEqual({});
    });

    it("темы боёв: знакомые id по порядку, незнакомые отбрасываются, пусто — поля нет", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const url = `/tutor/students/${st.id}`;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const me = async () => ((await call("GET", "/me", undefined, k)).body as MeResponse).settings;
      expect((await call("PATCH", url, { settings: { topics: "vowel" } }, t)).status).toBe(400);
      await call("PATCH", url, { settings: { topics: ["tsya", "zzz", "dict", "vowel", "vowel"] } }, t);
      expect((await me()).topics).toEqual(["dict", "vowel", "tsya"]);
      await call("PATCH", url, { settings: { topics: ["zzz"] } }, t);
      expect(await me()).toEqual({});
    });

    it("репетитор задаёт задания, ученик их получает", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      expect(st.tasks).toEqual([]);
      const url = `/tutor/students/${st.id}/tasks`;
      const ok = { title: "  Удвоенные   согласные ", words: ["кла(сс)", "а(лл)ея", "кла(сс)"], coins: 150 };

      for (const junk of [
        { ...ok, title: "" },
        { ...ok, words: ["класс"] },
        { ...ok, words: ["класс | (подсказка) в скобках"] },
        { ...ok, words: Array.from({ length: 41 }, (_, i) => `с(о)${i}`) },
        { ...ok, coins: 1001 },
        { ...ok, coins: -1 },
        { ...ok, from: "завтра" },
        { ...ok, from: "2026-10-20", until: "2026-10-19" },
        { title: "Пусто", words: [], coins: 0 },
      ])
        expect((await call("POST", url, junk, t)).status).toBe(400);

      const a = await call(
        "POST",
        url,
        { ...ok, from: "2026-10-16", chest: 1, medal: true, note: " Удачи! ", congrats: "", junk: 5 },
        t,
      );
      expect(a.status).toBe(201);
      expect(a.body).toEqual({
        id: expect.any(String),
        title: "Удвоенные согласные",
        words: ["кла(сс)", "а(лл)ея"],
        coins: 150,
        from: "2026-10-16",
        chest: true,
        medal: true,
        note: "Удачи!",
        createdAt: "2026-10-15T10:00:00.000Z",
      });
      // слово с подсказкой репетитора: подсказка длиннее старых 60 символов не обрезается
      const hint = "м(о)локо | корова мычит: мо-о, а молоко у неё белое-белое и очень вкусное, пей на здоровье";
      const hinted = await call("POST", url, { ...ok, words: [hint] }, t);
      expect(hinted.body.words).toEqual([hint]);
      await call("DELETE", `${url}/${hinted.body.id}`, undefined, t);
      // подарок без слов
      const gift = (await call("POST", url, { title: "Подарок от Ралины", words: [], coins: 100 }, t)).body;

      const fixed = await call("PUT", `${url}/${a.body.id}`, { ...ok, title: "Удвоенные" }, t);
      expect(fixed.body).toMatchObject({ id: a.body.id, title: "Удвоенные", createdAt: a.body.createdAt });
      expect(fixed.body.from).toBeUndefined();
      expect((await call("PUT", `${url}/nope`, ok, t)).status).toBe(404);

      const k = (await call("POST", "/join", { code: st.code })).body.token;
      expect((await call("POST", url, ok, k)).status).toBe(401);
      let me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.tasks.map((x) => x.title)).toEqual(["Удвоенные", "Подарок от Ралины"]);

      // прогресс ученика не стирает задания
      await call("PUT", "/me/progress", { profile: profile(10), stats: {}, baseRev: 0 }, k);
      expect((await call("DELETE", `${url}/${gift.id}`, undefined, t)).status).toBe(204);
      expect((await call("DELETE", `${url}/${gift.id}`, undefined, t)).status).toBe(404);
      me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.tasks.map((x) => x.title)).toEqual(["Удвоенные"]);
      expect(me.profile?.xp).toBe(10);
    });

    it("код домашки: репетитор включает и меняет, ученик вводит, код ученику не отдаётся", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      expect(st.homework).toBeNull();
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const url = `/tutor/students/${st.id}/homework`;
      // режим выключен: бои открыты, ввод кода ничего не ломает
      let me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.homework).toEqual({ locked: false, since: null });
      expect((await call("POST", "/me/homework", { code: "1234" }, k)).body).toEqual({ locked: false, since: null });

      expect((await call("PUT", url, { on: "да" }, t)).status).toBe(400);
      expect((await call("PUT", url, { on: true }, k)).status).toBe(401);
      expect((await call("PUT", `/tutor/students/nope/homework`, { on: true }, t)).status).toBe(404);
      // первое включение сразу создаёт код из 4 цифр
      const on = (await call("PUT", url, { on: true }, t)).body as Student;
      const first = on.homework!.code!;
      expect(on.homework).toEqual({ on: true, code: first, createdAt: new Date(clock).toISOString(), enteredAt: null });
      expect(first).toMatch(/^\d{4}$/);

      const raw = await call("GET", "/me", undefined, k);
      expect(raw.body.homework).toEqual({ locked: true, since: new Date(clock).toISOString() });
      // ни код, ни его следы ученику не приходят
      expect(JSON.stringify(raw.body)).not.toContain(first);
      expect(JSON.stringify(raw.body)).not.toContain("fails");

      const wrong = first === "0000" ? "1111" : "0000";
      const miss = await call("POST", "/me/homework", { code: wrong }, k);
      expect(miss).toEqual({ status: 403, body: { error: "wrong code", left: 9 } });
      expect(JSON.stringify(miss.body)).not.toContain(first);
      expect((await call("POST", "/me/homework", { code: "" }, k)).status).toBe(400);
      expect((await call("POST", "/me/homework", { code: first }, t)).status).toBe(401);

      clock += 60_000;
      // пробелы и прочее между цифрами не мешают
      const ok = await call("POST", "/me/homework", { code: first.split("").join(" ") }, k);
      expect(ok).toEqual({
        status: 200,
        body: { locked: false, since: null, enteredAt: new Date(clock).toISOString() },
      });
      me = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(me.homework?.locked).toBe(false);
      const seen = (await call("GET", `/tutor/students/${st.id}`, undefined, t)).body as Student;
      expect(seen.homework).toMatchObject({ on: true, code: first, enteredAt: new Date(clock).toISOString() });
      expect(JSON.stringify(seen)).not.toContain("fails");

      // прогресс ученика не стирает код домашки
      await call("PUT", "/me/progress", { profile: profile(10), stats: {}, baseRev: 0 }, k);
      // новый код: другой, бои снова закрыты, старый больше не подходит
      clock += 86400_000;
      const next = ((await call("POST", `${url}/code`, undefined, t)).body as Student).homework!;
      expect(next.code).toMatch(/^\d{4}$/);
      expect(next.code).not.toBe(first);
      expect(next).toMatchObject({ on: true, createdAt: new Date(clock).toISOString(), enteredAt: null });
      expect(((await call("GET", "/me", undefined, k)).body as MeResponse).homework?.locked).toBe(true);
      expect((await call("POST", "/me/homework", { code: first }, k)).status).toBe(403);

      // выключил — бои открыты сразу, код остаётся; включил снова — тот же код и снова закрыто
      expect(((await call("PUT", url, { on: false }, t)).body as Student).homework).toMatchObject({
        on: false,
        code: next.code,
      });
      expect(((await call("GET", "/me", undefined, k)).body as MeResponse).homework?.locked).toBe(false);
      expect(((await call("PUT", url, { on: true }, t)).body as Student).homework?.code).toBe(next.code);
      expect(((await call("GET", "/me", undefined, k)).body as MeResponse).homework?.locked).toBe(true);
      const after = (await call("GET", "/me", undefined, k)).body as MeResponse;
      expect(after.profile?.xp).toBe(10);
    });

    it("код домашки на срок: сутки с ввода, бои и минуты по счётчику игры; потраченный код снова не открывает", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const url = `/tutor/students/${st.id}/homework`;
      expect((await call("PUT", url, { on: true, span: { by: "weeks", n: 1 } }, t)).status).toBe(400);
      expect((await call("PUT", url, { on: true, span: { by: "battles", n: 0 } }, t)).status).toBe(400);
      expect((await call("PUT", url, { on: true, span: { by: "battles", n: 101 } }, t)).status).toBe(400);
      let s = (await call("PUT", url, { on: true, span: { by: "battles", n: 3 } }, t)).body as Student;
      expect(s.homework?.span).toEqual({ by: "battles", n: 3 });
      const code = s.homework!.code!;
      const meHw = async () => ((await call("GET", "/me", undefined, k)).body as MeResponse).homework!;
      expect(await meHw()).toMatchObject({ locked: true, span: { by: "battles", n: 3 } });
      const ok = await call("POST", "/me/homework", { code }, k);
      const at = new Date(clock).toISOString();
      expect(ok.body).toEqual({ locked: false, since: null, span: { by: "battles", n: 3 }, enteredAt: at });
      // игра насчитала 2 боя — открыто; 3 — потрачен
      const send = async (battles: number, sec = 0, rev = 0) =>
        call(
          "PUT",
          "/me/progress",
          { profile: { ...profile(10), hwUse: { at, battles, sec } }, stats: {}, baseRev: rev },
          k,
        );
      await send(2);
      expect((await meHw()).locked).toBe(false);
      await send(3, 0, 1);
      expect(await meHw()).toMatchObject({ locked: true, enteredAt: at });
      // тот же код снова не открывает и попыткой не считается
      const again = await call("POST", "/me/homework", { code }, k);
      expect(again).toMatchObject({ status: 200, body: { locked: true, enteredAt: at } });
      // счётчик от прежнего ввода не считается: новый код — снова закрыто до ввода, потом открыто
      clock += 60_000;
      const next = ((await call("POST", `${url}/code`, undefined, t)).body as Student).homework!;
      expect(next.span).toEqual({ by: "battles", n: 3 });
      expect((await call("POST", "/me/homework", { code: next.code }, k)).body).toMatchObject({ locked: false });
      // минуты: 30 минут боя = 1800 секунд
      s = (await call("PUT", url, { on: true, span: { by: "minutes", n: 30 } }, t)).body as Student;
      const at2 = s.homework!.enteredAt!;
      await call(
        "PUT",
        "/me/progress",
        { profile: { ...profile(10), hwUse: { at: at2, battles: 0, sec: 1799 } }, stats: {}, baseRev: 2 },
        k,
      );
      expect((await meHw()).locked).toBe(false);
      await call(
        "PUT",
        "/me/progress",
        { profile: { ...profile(10), hwUse: { at: at2, battles: 0, sec: 1800 } }, stats: {}, baseRev: 3 },
        k,
      );
      expect((await meHw()).locked).toBe(true);
      // сутки: считаются с ввода кода, счётчик игры не нужен
      expect((await call("PUT", url, { on: true, span: { by: "days", n: 2 } }, t)).status).toBe(200);
      expect((await meHw()).locked).toBe(false);
      clock = Date.parse(at2) + 2 * 86_400_000 - 1;
      expect((await meHw()).locked).toBe(false);
      clock += 1;
      expect((await meHw()).locked).toBe(true);
      // снова до нового кода: открыто
      s = (await call("PUT", url, { on: true, span: null }, t)).body as Student;
      expect(s.homework?.span).toBeUndefined();
      expect(await meHw()).toEqual({ locked: false, since: null, enteredAt: at2 });
    });

    it("код домашки: не больше 10 неверных попыток в час", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      const code = ((await call("PUT", `/tutor/students/${st.id}/homework`, { on: true }, t)).body as Student).homework!
        .code!;
      const wrong = code === "0000" ? "1111" : "0000";
      const start = clock;
      for (let i = 1; i <= 10; i++) {
        const r = await call("POST", "/me/homework", { code: wrong }, k);
        expect(r).toEqual({ status: 403, body: { error: "wrong code", left: 10 - i } });
        clock += 60_000;
      }
      // попытки кончились: даже верный код не проходит, пока не пройдёт час с первой неверной
      const stop = await call("POST", "/me/homework", { code }, k);
      expect(stop.status).toBe(429);
      expect(stop.body.retryAt).toBe(new Date(start + 3600_000).toISOString());
      clock = start + 3600_000 + 1;
      // самая старая попытка ушла из окна — одна попытка снова есть
      expect((await call("POST", "/me/homework", { code }, k)).body).toMatchObject({ locked: false, since: null });
      // новый код — счётчик с нуля
      await call("POST", `/tutor/students/${st.id}/homework/code`, undefined, t);
      expect((await call("POST", "/me/homework", { code: "abc" }, k)).status).toBe(400);
      const again = await call("POST", "/me/homework", { code: "99999" }, k);
      expect(again).toEqual({ status: 403, body: { error: "wrong code", left: 9 } });
    });

    it("удаление ученика", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      expect((await call("DELETE", `/tutor/students/${st.id}`, undefined, t)).status).toBe(204);
      expect((await call("GET", "/tutor/students", undefined, t)).body).toEqual([]);
      expect((await call("GET", "/me", undefined, k)).status).toBe(401);
    });

    it("токен ученика не открывает кабинет репетитора", async () => {
      const { call, tutor } = await setup();
      const t = await tutor();
      const st = (await call("POST", "/tutor/students", { name: "Петя" }, t)).body as Student;
      const k = (await call("POST", "/join", { code: st.code })).body.token;
      expect((await call("GET", "/tutor/students", undefined, k)).status).toBe(401);
      expect((await call("GET", "/me", undefined, t)).status).toBe(401);
    });
  });
}
