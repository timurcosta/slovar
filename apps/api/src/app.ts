// HTTP API на Hono. Не знает, где запущен (компьютер, Yandex Cloud Functions) и какая база под ним.
import { randomInt, randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import type {
  ArenaResponse,
  ChangePasswordRequest,
  CreateStudentRequest,
  HomeworkError,
  HomeworkModeRequest,
  HomeworkRequest,
  HomeworkResponse,
  HomeworkSpan,
  JoinRequest,
  JoinResponse,
  LoginRequest,
  MeResponse,
  Profile,
  ProgressRequest,
  Student,
  Task,
  TaskInput,
  TokenResponse,
  TutorMeResponse,
  TutorSettings,
  UpdateStudentRequest,
} from "@repetitor/shared";
import {
  checkPassword,
  hashPassword,
  newCode,
  normalizeCode,
  signToken,
  verifyToken,
  type TokenPayload,
} from "./auth.ts";
import type { HomeworkRecord, Store, StudentRecord } from "./store/types.ts";
import { arenaFor, isSocial, raidFor } from "./raid.ts";

export interface AppConfig {
  store: Store;
  /** Секрет для подписи токенов. */
  secret: string;
  /**
   * Хэш пароля администратора (владелец: отладка, первый вход учителя). Учитель задаёт себе свой пароль
   * в кабинете — его хэш лежит в базе (Store.getTutor), а этот продолжает работать.
   */
  tutorPasswordHash: string;
  now?: () => Date;
}

type Env = { Variables: { auth: TokenPayload } };

const TUTOR_TTL = 30 * 24 * 3600 * 1000;
const WORD_MODES = ["auto", "a", "ab", "b", "custom"];
const LIM_KEYS = ["min", "fresh", "correct", "battles", "mistakes"];
const ANSWER_MODES = ["pick", "type", "grow"];
/** Темы боёв (TutorSettings.topics, topics/index.ts в игре). Незнакомые id отбрасываются. */
const TOPIC_IDS = ["dict", "vowel", "pair", "tsya"];

const bad = (c: Context, error: string, status: 400 | 401 | 403 | 404 | 409 | 429 = 400) => c.json({ error }, status);

const toStudent = ({ codeVersion: _cv, homework, ...s }: StudentRecord): Student => ({
  ...s,
  tasks: s.tasks ?? [],
  homework: homework
    ? {
        on: homework.on,
        ...(homework.span ? { span: homework.span } : {}),
        code: homework.code,
        createdAt: homework.createdAt,
        enteredAt: homework.enteredAt,
      }
    : null,
});

// «Код домашки»: 4 цифры (ребёнку легко переписать из тетради), перебор — не больше 10 неверных в час
const HW_FAILS = 10;
const HW_WINDOW = 3600_000;
const HW_SPAN_MAX = { days: 30, battles: 100, minutes: 600 } as const;
/** Срок кода из запроса кабинета: null — до нового кода, undefined — ошибка. */
function readSpan(v: unknown): HomeworkSpan | null | undefined {
  if (v === null) return null;
  const o = v as HomeworkSpan;
  if (!o || typeof o !== "object" || !(o.by in HW_SPAN_MAX)) return undefined;
  if (!Number.isInteger(o.n) || o.n < 1 || o.n > HW_SPAN_MAX[o.by]) return undefined;
  return { by: o.by, n: o.n };
}
/**
 * Код потрачен: прошло span.n суток с ввода или игра насчитала столько боёв или минут боя (Profile.hwUse —
 * та же проверка в игре, apps/web/src/progress/homework.ts hwSpent). Счётчик от другого ввода не считается.
 */
export function hwSpent(
  span: HomeworkSpan | null | undefined,
  enteredAt: string | null,
  use: Profile["hwUse"],
  nowMs: number,
): boolean {
  if (!span || !enteredAt) return false;
  if (span.by === "days") return nowMs >= Date.parse(enteredAt) + span.n * 86_400_000;
  if (!use || use.at !== enteredAt) return false;
  return span.by === "battles" ? use.battles >= span.n : use.sec >= span.n * 60;
}
/** Бои закрыты: режим включён, код есть, а ученик его ещё не ввёл или уже потратил. */
const hwLocked = (h: HomeworkRecord | undefined, p: Profile | null, nowMs: number) =>
  !!h?.on && !!h.code && (!h.enteredAt || hwSpent(h.span, h.enteredAt, p?.hwUse, nowMs));
/** Новый код, не совпадающий с прежним: иначе ребёнок «угадает» его по старой домашке. */
function newHomeworkCode(prev: string | null): string {
  for (;;) {
    const code = String(randomInt(0, 10000)).padStart(4, "0");
    if (code !== prev) return code;
  }
}

const MAX_TASKS = 60;
const MAX_TASK_WORDS = 40;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v: unknown): v is string => typeof v === "string" && DATE_RE.test(v) && !isNaN(Date.parse(v));
const text = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Задание из кабинета: обрезает лишнее, null — если что-то не так. Слова — в формате м(о)локо (| подсказка). */
function cleanTask(v: unknown): TaskInput | null {
  if (!v || typeof v !== "object") return null;
  const t = v as Record<string, unknown>;
  const title = text(t.title, 60);
  if (!title || !Array.isArray(t.words) || t.words.length > MAX_TASK_WORDS) return null;
  const words: string[] = [];
  for (const w of t.words) {
    // слово до «|», после — подсказка репетитора (м(о)локо | корова мычит: мо-о)
    const s = text(w, 160);
    if (!/\([^()]+\)/.test(s.split("|")[0])) return null;
    if (!words.includes(s)) words.push(s);
  }
  const coins = Math.floor(Number(t.coins));
  if (!(coins >= 0 && coins <= 1000)) return null;
  const out: TaskInput = { title, words, coins };
  for (const k of ["from", "until"] as const) {
    if (t[k] === undefined || t[k] === null || t[k] === "") continue;
    if (!isDate(t[k])) return null;
    out[k] = t[k];
  }
  if (out.from && out.until && out.until < out.from) return null;
  if (t.chest) out.chest = true;
  if (t.medal) out.medal = true;
  const note = text(t.note, 300),
    congrats = text(t.congrats, 200);
  if (note) out.note = note;
  if (congrats) out.congrats = congrats;
  // без слов задание — только подарок, в нём должно быть что дарить
  if (!words.length && !coins && !out.chest && !out.medal) return null;
  return out;
}

function cleanName(v: unknown): string | null {
  const s = String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 30);
  return s || null;
}

function cleanSettings(v: unknown): TutorSettings | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>,
    out: TutorSettings = {};
  if (s.words !== undefined && s.words !== null && s.words !== "") {
    if (!WORD_MODES.includes(String(s.words))) return null;
    out.words = String(s.words);
  }
  if (typeof s.customWords === "string") out.customWords = s.customWords.slice(0, 20000);
  if (s.answer !== undefined && s.answer !== null && s.answer !== "") {
    if (!ANSWER_MODES.includes(String(s.answer))) return null;
    out.answer = String(s.answer) as TutorSettings["answer"];
  }
  if (s.topics !== undefined && s.topics !== null) {
    if (!Array.isArray(s.topics)) return null;
    const topics = TOPIC_IDS.filter((id) => (s.topics as unknown[]).includes(id));
    if (topics.length) out.topics = topics;
  }
  if (s.social === true) out.social = true;
  if (s.lim && typeof s.lim === "object") {
    out.lim = {};
    for (const k of LIM_KEYS) {
      const n = Math.floor(Number((s.lim as Record<string, unknown>)[k]) || 0);
      out.lim[k] = Math.max(0, Math.min(2000, n));
    }
  }
  return out;
}

// тот же минимум, что проверяет игра при загрузке кода сохранения
const looksLikeProgress = (b: Partial<ProgressRequest>) =>
  !!b.profile &&
  typeof b.profile === "object" &&
  typeof b.profile.xp === "number" &&
  Array.isArray(b.profile.beaten) &&
  !!b.stats &&
  typeof b.stats === "object" &&
  typeof b.baseRev === "number";

export function createApp(cfg: AppConfig) {
  const { store, secret } = cfg;
  const now = cfg.now ?? (() => new Date());
  const app = new Hono<Env>().basePath("/api");

  app.use("*", bodyLimit({ maxSize: 512 * 1024, onError: (c) => bad(c, "too large", 400) }));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "server error" }, 500);
  });

  const readJson = async <T>(c: Context): Promise<Partial<T> | null> => {
    try {
      const v = await c.req.json();
      return v && typeof v === "object" ? v : null;
    } catch {
      return null;
    }
  };

  const auth =
    (role: TokenPayload["role"]) =>
    async (c: Context<Env>, next: () => Promise<void>): Promise<Response | void> => {
      const token = (c.req.header("authorization") || "").replace(/^Bearer\s+/i, "");
      const p = token ? verifyToken(token, secret, now().getTime()) : null;
      if (!p || p.role !== role) return bad(c, "unauthorized", 401);
      c.set("auth", p);
      await next();
    };

  app.get("/health", (c) => c.json({ ok: true }));

  // ---------- репетитор ----------

  // простая защита от перебора пароля (в пределах одного экземпляра сервера)
  let fails = 0,
    lockedUntil = 0;
  const failed = () => {
    if (++fails >= 5) {
      fails = 0;
      lockedUntil = now().getTime() + 60_000;
    }
  };
  /** Чей это пароль: учителя (из базы) или администратора (из настроек сервера). */
  async function whoseIs(password: unknown): Promise<"admin" | "tutor" | null> {
    if (typeof password !== "string" || !password) return null;
    // база недоступна — администратор всё равно должен войти
    const tutor = await store.getTutor().catch((e) => (console.error(e), null));
    if (tutor && checkPassword(password, tutor.passwordHash)) return "tutor";
    return checkPassword(password, cfg.tutorPasswordHash) ? "admin" : null;
  }

  app.post("/tutor/login", async (c) => {
    if (now().getTime() < lockedUntil) return bad(c, "too many attempts", 429);
    const b = await readJson<LoginRequest>(c);
    const who = await whoseIs(b?.password);
    if (!who) {
      failed();
      return bad(c, "wrong password", 401);
    }
    fails = 0;
    const res: TokenResponse = {
      token: signToken({ role: "tutor", who, exp: now().getTime() + TUTOR_TTL }, secret),
    };
    return c.json(res);
  });

  app.use("/tutor/students/*", auth("tutor"));
  app.use("/tutor/students", auth("tutor"));
  app.use("/tutor/me", auth("tutor"));
  app.use("/tutor/password", auth("tutor"));

  app.get("/tutor/me", async (c) => {
    const p = c.get("auth");
    const tutor = await store.getTutor().catch(() => null);
    const res: TutorMeResponse = {
      who: p.role === "tutor" && p.who === "tutor" ? "tutor" : "admin",
      tutorPasswordAt: tutor?.updatedAt ?? null,
    };
    return c.json(res);
  });

  // свой пароль учителя: первый раз учитель входит паролем администратора и задаёт себе свой
  app.post("/tutor/password", async (c) => {
    if (now().getTime() < lockedUntil) return bad(c, "too many attempts", 429);
    const b = await readJson<ChangePasswordRequest>(c);
    if (!(await whoseIs(b?.current))) {
      failed();
      return bad(c, "wrong password", 403);
    }
    const next = typeof b?.next === "string" ? b.next : "";
    if (next.length < 8 || next.length > 200) return bad(c, "password must be 8..200 chars");
    await store.putTutor({ passwordHash: hashPassword(next), updatedAt: now().toISOString() });
    return c.body(null, 204);
  });

  app.get("/tutor/students", async (c) => {
    const list = (await store.listStudents()).map(toStudent);
    list.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    return c.json(list);
  });

  async function uniqueCode(): Promise<string> {
    for (;;) {
      const code = newCode();
      if (!(await store.findByCode(code))) return code;
    }
  }

  app.post("/tutor/students", async (c) => {
    const b = await readJson<CreateStudentRequest>(c);
    const name = cleanName(b?.name);
    if (!name) return bad(c, "name required");
    const t = now().toISOString();
    const rec: StudentRecord = {
      id: randomUUID(),
      name,
      code: await uniqueCode(),
      codeVersion: 1,
      settings: {},
      profile: null,
      stats: null,
      rev: 0,
      createdAt: t,
      updatedAt: t,
      lastSeenAt: null,
    };
    await store.createStudent(rec);
    return c.json(toStudent(rec), 201);
  });

  app.get("/tutor/students/:id", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    return rec ? c.json(toStudent(rec)) : bad(c, "not found", 404);
  });

  app.patch("/tutor/students/:id", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    if (!rec) return bad(c, "not found", 404);
    const b = await readJson<UpdateStudentRequest>(c);
    if (!b) return bad(c, "bad request");
    if (b.name !== undefined) {
      const name = cleanName(b.name);
      if (!name) return bad(c, "name required");
      rec.name = name;
    }
    if (b.settings !== undefined) {
      const s = cleanSettings(b.settings);
      if (!s) return bad(c, "bad settings");
      // Арена включается своим переключателем: форма настроек без этого поля его не сбрасывает
      if ((b.settings as TutorSettings).social === undefined && rec.settings?.social) s.social = true;
      rec.settings = s;
    }
    rec.updatedAt = now().toISOString();
    await store.putStudent(rec);
    return c.json(toStudent(rec));
  });

  app.post("/tutor/students/:id/tasks", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    if (!rec) return bad(c, "not found", 404);
    const input = cleanTask(await readJson<TaskInput>(c));
    if (!input) return bad(c, "bad task");
    const tasks = rec.tasks ?? [];
    if (tasks.length >= MAX_TASKS) return bad(c, "too many tasks");
    const task: Task = { id: randomUUID().slice(0, 8), ...input, createdAt: now().toISOString() };
    rec.tasks = [...tasks, task];
    rec.updatedAt = task.createdAt;
    await store.putStudent(rec);
    return c.json(task, 201);
  });

  app.put("/tutor/students/:id/tasks/:taskId", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    const old = rec?.tasks?.find((t) => t.id === c.req.param("taskId"));
    if (!rec || !old) return bad(c, "not found", 404);
    const input = cleanTask(await readJson<TaskInput>(c));
    if (!input) return bad(c, "bad task");
    const task: Task = { id: old.id, ...input, createdAt: old.createdAt };
    rec.tasks = rec.tasks!.map((t) => (t.id === old.id ? task : t));
    rec.updatedAt = now().toISOString();
    await store.putStudent(rec);
    return c.json(task);
  });

  app.delete("/tutor/students/:id/tasks/:taskId", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    const id = c.req.param("taskId");
    if (!rec || !rec.tasks?.some((t) => t.id === id)) return bad(c, "not found", 404);
    rec.tasks = rec.tasks.filter((t) => t.id !== id);
    rec.updatedAt = now().toISOString();
    await store.putStudent(rec);
    return c.body(null, 204);
  });

  app.post("/tutor/students/:id/code", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    if (!rec) return bad(c, "not found", 404);
    rec.code = await uniqueCode();
    rec.codeVersion++;
    rec.updatedAt = now().toISOString();
    await store.putStudent(rec);
    return c.json(toStudent(rec));
  });

  // «Код домашки»: включить или выключить режим; при первом включении сразу создаётся код
  app.put("/tutor/students/:id/homework", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    if (!rec) return bad(c, "not found", 404);
    const b = await readJson<HomeworkModeRequest>(c);
    if (!b || typeof b.on !== "boolean") return bad(c, "bad request");
    const span = b.span === undefined ? undefined : readSpan(b.span);
    if (b.span !== undefined && span === undefined) return bad(c, "bad span");
    const t = now().toISOString();
    const h: HomeworkRecord = rec.homework ?? { on: false, code: null, createdAt: null, enteredAt: null };
    h.on = b.on;
    if (span !== undefined) h.span = span;
    if (h.on && !h.code) {
      h.code = newHomeworkCode(null);
      h.createdAt = t;
      h.enteredAt = null;
      h.fails = [];
    }
    rec.homework = h;
    rec.updatedAt = t;
    await store.putStudent(rec);
    return c.json(toStudent(rec));
  });

  // новый код домашки: прежний больше не подходит, бои снова закрыты до ввода нового
  app.post("/tutor/students/:id/homework/code", async (c) => {
    const rec = await store.getStudent(c.req.param("id"));
    if (!rec) return bad(c, "not found", 404);
    const t = now().toISOString();
    rec.homework = {
      on: rec.homework?.on ?? true,
      span: rec.homework?.span ?? null,
      lastEnteredAt: rec.homework?.enteredAt ?? rec.homework?.lastEnteredAt ?? null,
      code: newHomeworkCode(rec.homework?.code ?? null),
      createdAt: t,
      enteredAt: null,
      fails: [],
    };
    rec.updatedAt = t;
    await store.putStudent(rec);
    return c.json(toStudent(rec));
  });

  app.delete("/tutor/students/:id", async (c) =>
    (await store.deleteStudent(c.req.param("id"))) ? c.body(null, 204) : bad(c, "not found", 404),
  );

  // ---------- ученик ----------

  app.post("/join", async (c) => {
    const b = await readJson<JoinRequest>(c);
    const code = normalizeCode(String(b?.code ?? ""));
    const rec = code ? await store.findByCode(code) : null;
    if (!rec) return bad(c, "wrong code", 404);
    const res: JoinResponse = {
      token: signToken({ role: "student", sid: rec.id, cv: rec.codeVersion }, secret),
      name: rec.name,
    };
    return c.json(res);
  });

  app.use("/me", auth("student"));
  app.use("/me/*", auth("student"));

  /** Ученик по токену; токен старого кода не подходит. */
  async function me(c: Context<Env>): Promise<StudentRecord | null> {
    const p = c.get("auth");
    if (p.role !== "student") return null;
    const rec = await store.getStudent(p.sid);
    return rec && rec.codeVersion === p.cv ? rec : null;
  }
  const meResponse = (r: StudentRecord): MeResponse => ({
    name: r.name,
    settings: r.settings,
    tasks: r.tasks ?? [],
    homework: meHomework(r),
    profile: r.profile,
    stats: r.stats,
    rev: r.rev,
  });
  const meHomework = (r: StudentRecord): HomeworkResponse => {
    const h = r.homework,
      locked = hwLocked(h, r.profile, now().getTime());
    // срок и время ввода — только когда есть: ответ без срока такой же, как до этой настройки
    return {
      locked,
      since: locked ? h!.createdAt : null,
      ...(h?.on && h.span ? { span: h.span } : {}),
      ...(h?.on && h.enteredAt ? { enteredAt: h.enteredAt } : {}),
    };
  };

  app.get("/me", async (c) => {
    const rec = await me(c);
    if (!rec) return bad(c, "unauthorized", 401);
    // босс недели — только участнику Арены; список учеников читается лишь тогда (их ~10–30)
    const raid = isSocial(rec) ? raidFor(await store.listStudents(), rec, now().getTime()) : undefined;
    return c.json({ ...meResponse(rec), ...(raid ? { raid } : {}) });
  });

  // Арена: одноклассники-участники для дуэлей с призраками. Игра спрашивает только при открытии экрана
  // «Арена» и помнит ответ 10 минут. Не участнику — 403: чужих имён и героев он не видит.
  app.get("/me/arena", async (c) => {
    const rec = await me(c);
    if (!rec) return bad(c, "unauthorized", 401);
    if (!isSocial(rec)) return bad(c, "arena is off", 403);
    const res: ArenaResponse = { kids: arenaFor(await store.listStudents(), rec, now().getTime(), secret) };
    return c.json(res);
  });

  // ученик вводит код из домашки; сам код ученику не отдаётся, только «закрыто/открыто»
  app.post("/me/homework", async (c) => {
    const b = await readJson<HomeworkRequest>(c);
    const code = String(b?.code ?? "").replace(/\D/g, "");
    // запись — только если прогресс в базе не сменился между чтением и записью (иначе вернули бы старый):
    // тогда перечитываем
    for (let attempt = 0; attempt < 3; attempt++) {
      const rec = await me(c);
      if (!rec) return bad(c, "unauthorized", 401);
      if (!code) return bad(c, "code required");
      const h = rec.homework;
      // вводить нечего (режим выключен или код уже введён): бои и так открыты; код потрачен — тот же код
      // снова не откроет (ответ locked: true, игра скажет «нужен новый код»), попытки не считаем
      if (!h || !hwLocked(h, rec.profile, now().getTime()) || h.enteredAt) return c.json(meHomework(rec));
      const t = now().getTime();
      const fails = (h.fails ?? []).filter((x) => x > t - HW_WINDOW);
      if (fails.length >= HW_FAILS) {
        const err: HomeworkError = {
          error: "too many attempts",
          retryAt: new Date(fails[0] + HW_WINDOW).toISOString(),
        };
        return c.json(err, 429);
      }
      const right = code === h.code;
      if (right) {
        // строго позже прежнего ввода: счётчик игры по прежнему коду не засчитается новому
        const prev = h.lastEnteredAt ? Date.parse(h.lastEnteredAt) : 0;
        h.enteredAt = new Date(Math.max(t, prev + 1)).toISOString();
        h.fails = [];
      } else h.fails = [...fails, t];
      if (!(await store.putStudent(rec, rec.rev))) continue;
      if (right) return c.json(meHomework(rec));
      const err: HomeworkError = { error: "wrong code", left: HW_FAILS - h.fails.length };
      return c.json(err, 403);
    }
    return bad(c, "busy, try again", 409);
  });

  app.put("/me/progress", async (c) => {
    const rec = await me(c);
    if (!rec) return bad(c, "unauthorized", 401);
    const b = await readJson<ProgressRequest>(c);
    if (!b || !looksLikeProgress(b)) return bad(c, "bad progress");
    if (b.baseRev !== rec.rev) return c.json(meResponse(rec), 409);
    const t = now().toISOString();
    const next: StudentRecord = {
      ...rec,
      profile: b.profile!,
      stats: b.stats!,
      rev: rec.rev + 1,
      updatedAt: t,
      lastSeenAt: t,
    };
    // кто-то успел записать между чтением и записью — пусть клиент перечитает
    if (!(await store.putStudent(next, rec.rev))) {
      const fresh = await store.getStudent(rec.id);
      return fresh ? c.json(meResponse(fresh), 409) : bad(c, "unauthorized", 401);
    }
    return c.json({ rev: next.rev });
  });

  return app;
}
