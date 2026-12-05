// Прогон игры в Chromium: несколько сценариев, скриншоты и итоговое состояние в папку shots/.
// Падает, если в консоли есть ошибки. Всё детерминировано (фиксированные время и Math.random),
// поэтому два прогона можно сравнить побайтно:
//   npm run check                                  → собрать и проверить apps/web/dist, результат в shots/
//   node scripts/check.mjs other/index.html out/   → прогнать другую сборку в другую папку
// Страницы отдаёт маленький локальный сервер (ES-модули не грузятся по file://) вместе с настоящим API
// из apps/api с базой в памяти, как шлюз в облаке. У каждого сценария свой сервер и своя база.
import { chromium } from "playwright";
import { createHash } from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { createApp } from "../apps/api/src/app.ts";
import { hashPassword, signToken } from "../apps/api/src/auth.ts";
import { MemoryStore } from "../apps/api/src/store/memory.ts";
import { BOSSES, bossIdx } from "../apps/web/src/content/bosses.js";
import { WORLDS } from "../apps/web/src/content/worlds/index.js";
import { W12, W34 } from "../apps/web/src/topics/words/lists.js";
import { parseList } from "../apps/web/src/topics/words/parse.ts";
import { TOPIC_WORDS, questionOf, softQuestion, topicEntry, topicOfWord } from "../apps/web/src/topics/index.ts";

const page_ = path.resolve(process.argv[2] || "apps/web/dist/index.html");
const outDir = path.resolve(process.argv[3] || "shots");
fs.mkdirSync(outDir, { recursive: true });
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

/** Статика из docRoot и, если передан api, запросы /api/* в него (как API Gateway в облаке). */
async function serve(docRoot, api) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (api && url.pathname.startsWith("/api/")) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const r = await api.fetch(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    const f = path.join(docRoot, decodeURIComponent(url.pathname).replace(/\/$/, "/index.html"));
    if (!f.startsWith(docRoot) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${server.address().port}/` };
}

/**
 * Шрифты Google грузятся по сети, каждый начертание и набор букв — отдельным файлом и только когда
 * нужен. Если файл пришёл позже скриншота, текст рисуется другим начертанием, а заставка меряет землю
 * по логотипу: прогоны расходились. Поэтому все объявленные шрифты грузятся сразу, до сценария.
 */
const loadFonts = (p) =>
  p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  });
/**
 * Шрифты Google — из кэша на диске (node_modules/.cache/check-fonts, первый прогон качает): сеть то отдаёт файл
 * позже скриншота, то обрывает его, и текст рисуется другим шрифтом. Nunito у Google — один вариативный файл на все
 * начертания (600, 800, 900 ссылаются на один адрес), и Chromium брал толщину того начертания, которым текст
 * нарисован первым: текст был то тоньше, то толще. Поэтому у каждого начертания свой адрес (?w=800), файл тот же.
 */
const FONT_CACHE = path.resolve("node_modules/.cache/check-fonts");
async function cachedFonts(route) {
  const url = route.request().url(),
    css = url.startsWith("https://fonts.googleapis.com/"),
    file = path.join(FONT_CACHE, createHash("sha1").update(url).digest("hex") + (css ? ".css" : ".woff2"));
  try {
    if (!fs.existsSync(file)) {
      const r = await route.fetch({ url: url.replace(/\?w=\d+$/, "") });
      if (!r.ok()) throw new Error(`${r.status()} ${url}`);
      let body = await r.body();
      if (css)
        body = body.toString().replace(/@font-face\s*{[^}]*}/g, (face) => {
          const w = /font-weight:\s*(\d+)/.exec(face)?.[1];
          return w ? face.replace(/url\(([^)]+)\)/, `url($1?w=${w})`) : face;
        });
      fs.mkdirSync(FONT_CACHE, { recursive: true });
      fs.writeFileSync(file, body);
    }
    await route.fulfill({
      body: fs.readFileSync(file),
      contentType: css ? "text/css; charset=utf-8" : "font/woff2",
      headers: { "access-control-allow-origin": "*" },
    });
  } catch {
    await route.continue().catch(() => {}); // нет сети и нет кэша: как без подмены
  }
}
/**
 * Время ответов (WordStat.last, lastWrong) и начала боёв (BattleLog.t): ответ по таймеру приходит через
 * кадры, а между таймерами часов Playwright успевают сеть и шрифты, поэтому миллисекунды плавают от
 * прогона к прогону. В дампах — минуты от NOW: «NOW+3m». Токен ученика несёт случайный id — без него.
 */
const stableTimes = (key, v) =>
  key === "sb_token" && typeof v === "string"
    ? "<токен>"
    : typeof v === "number" && v > 1e12 && (key === "last" || key === "lastWrong" || key === "t")
      ? `NOW${v >= NOW.getTime() ? "+" : "-"}${Math.round(Math.abs(v - NOW.getTime()) / 60000)}m`
      : v;
/** Код ученика случайный: на скриншотах — постоянный (маска по краю цепляла первую букву). */
const fixCode = (p) =>
  p.evaluate(() => {
    const c = document.querySelector("#code");
    if (c) c.textContent = "ABC234";
  });

const DIST = path.dirname(page_);
const NOW = new Date("2026-10-15T10:00:00");
// адрес игры в облаке, куда ведёт страница переезда со старого адреса (как GAME_URL в apps/web/src/moved.ts)
const GAME_URL = "https://d5dc1pebpoct5vvkti5h.l5v6loqa.apigw.yandexcloud.net/";
const SECRET = "check";

/** Раскрыть раздел настроек кабинета (кабинет помнит раскрытые: клик по раскрытому свернул бы его). */
async function openSect(t, id) {
  if (!(await t.evaluate((i) => document.querySelector(`.sect[data-sect="${i}"]`).open, id)))
    await t.click(`.sect[data-sect="${id}"] > summary`);
}

/** Игра и API с пустой базой. */
async function site() {
  const store = new MemoryStore();
  const api = createApp({ store, secret: SECRET, tutorPasswordHash: hashPassword("secret"), now: () => NOW });
  return { store, ...(await serve(DIST, api)) };
}

/**
 * Ученик, которого учитель уже завёл. С profile — он уже входил по коду и играл на этом устройстве:
 * возвращает его localStorage (прогресс, токен входа). Без profile — ещё не входил, localStorage пуст.
 */
async function addKid(store, { name, code = "ABC234", profile = null, stats = null, tasks = [], settings = {} }) {
  const t = NOW.toISOString(),
    id = "kid-" + code;
  await store.createStudent({
    id,
    name,
    code,
    codeVersion: 1,
    settings,
    tasks,
    profile,
    stats,
    rev: profile ? 1 : 0,
    createdAt: t,
    updatedAt: t,
    lastSeenAt: profile ? t : null,
  });
  if (!profile) return {};
  return {
    sb2_profile: profile,
    ...(stats ? { sb_stats: stats } : {}),
    sb_token: signToken({ role: "student", sid: id, cv: 1 }, SECRET),
    sb_tutor_name: name,
    sb_rev: 1,
    sb_tasks: tasks,
    // настройки репетитора уже приходили (как после pull при прошлом запуске)
    ...(settings.answer ? { sb_settings: { words: settings.words || "auto", answer: settings.answer } } : {}),
    ...(settings.customWords ? { sb_custom: settings.customWords } : {}),
  };
}

// задания Ралины: сегодня 2026-10-15
/** Свои слова, которые репетитор задаёт в online: с подсказками после «|». */
const KID_CUSTOM = "м(о)локо | корова мычит: мо-о\nс(о)бака | у собаки нос, а нос — с «о»";
const TASK_WORDS = ["кла(сс)", "а(лл)ея", "гру(пп)а", "ми(лл)ион", "ко(лл)екция"];
const TASKS = [
  {
    id: "t-double",
    title: "Удвоенные согласные",
    words: TASK_WORDS,
    from: "2026-10-15",
    until: "2026-10-20",
    coins: 150,
    chest: true,
    medal: true,
    note: "Не торопись, читай слово целиком!",
    congrats: "{имя}, ты справился! Удвоенные теперь твои.",
    createdAt: "2026-10-14T10:00:00.000Z",
  },
  { id: "t-gift", title: "Подарок от Ралины", words: [], coins: 100, createdAt: "2026-10-14T10:00:00.000Z" },
  // откроется завтра: сегодня его не видно
  {
    id: "t-later",
    title: "Словарные на завтра",
    words: ["м(о)локо"],
    from: "2026-10-16",
    coins: 150,
    createdAt: "2026-10-14T10:00:00.000Z",
  },
];
/** Ответить верно: во всех словах задания верная буква — удвоенная. */
async function answerTask(p, right = true) {
  // «по росту» знакомое слово вписывается целиком: подсказка «с/сс» → удвоенная (или одинарная для ошибки)
  if (await p.locator("#typer").isVisible()) {
    const w = await p.evaluate((right) => {
      const el = document.getElementById("word").cloneNode(true);
      el.querySelectorAll(".trick").forEach((t) => t.remove());
      el.querySelectorAll(".gap.hint").forEach((g) => {
        const v = g.textContent.split("/");
        g.textContent = v.find((x) => (x.length === 2) === right) || v[0];
      });
      return el.textContent;
    }, right);
    await p.fill("#type-in", w);
    await p.click("#type-go");
    return;
  }
  const opts = await p.locator("#opts .opt span").allTextContents();
  const i = opts.findIndex((o) => (o.length === 2) === right);
  await p.click(`#opt${i < 0 ? 0 : i}`);
}

// режим «по росту»: 3 новых слова (выбор буквы) и 5 знакомых с серией 2 (вписать целиком)
const GROW_WORDS = ["кла(сс)", "гру(пп)а", "а(лл)ея", "ми(лл)ион", "ко(лл)екция", "ра(сс)каз", "су(бб)ота", "ва(нн)а"];
const GROW_KID = {
  name: "Тест",
  profile: { name: "Тест", storySeen: 1, xp: 300, coins: 50, rv: 2, xpv: 2, unlocked: 0, beaten: [] },
  stats: Object.fromEntries(
    ["миллион", "коллекция", "рассказ", "суббота", "ванна"].map((w) => [
      w,
      { right: 2, wrong: 0, streak: 2, last: new Date("2026-10-15T09:00:00").getTime() },
    ]),
  ),
  settings: { answer: "grow", words: "custom", customWords: GROW_WORDS.join("\n") },
};

// «прокачанный» игрок: много вещей, кампания почти пройдена, башня открыта
const VETERAN = {
  name: "Тест",
  xp: 60000,
  coins: 12345,
  rv: 2,
  xpv: 2,
  storySeen: 1,
  lep: 1,
  towerBest: 12,
  best: 900,
  bestStreak: 25,
  unlocked: 8,
  beaten: [0, 1, 2, 3, 4, 5, 6, 7],
  owned: Object.fromEntries(
    [
      "ruler",
      "pen",
      "blaster",
      "lasersword",
      "steel",
      "cyber",
      "knight",
      "crown",
      "tubeteika",
      "tatarc",
      "wings",
      "phoenix",
      "cat",
      "minidragon",
      "drone",
      "sparks",
      "galaxy",
      "space",
      "ninja",
      "cyberninja",
    ].map((id) => [id, 1]),
  ),
  equip: {
    weapon: "lasersword",
    armor: "cyber",
    helmet: "tubeteika",
    back: "phoenix",
    pet: "minidragon",
    aura: "galaxy",
    costume: "tatarc",
  },
  up: { str: 5, hp: 2, time: 1, gold: 1 },
  tot: { correct: 800, typed: 120, bosses: 40, flawless: 9, bought: 20, crits: 300 },
  // Мини-дракон уже «Взрослый» (500+ верных с ним): голубое сияние в бою, на главной и в кабинете
  petXp: { minidragon: 640, cat: 120 },
};
// середина (как Саша): кампания пройдена до Тени Короля, башня 5 — вещи с этажом 10–15 открыла Тень.
// Надеты наборы «Золотой» 3/4 и «Драконий» 3/7 (+2 сердца), Мини-дракон — легенда в короне.
const SASHA = {
  name: "Саша",
  xp: 28000,
  coins: 12000,
  rv: 3,
  xpv: 2,
  storySeen: 1,
  lep: 1,
  towerBest: 5,
  best: 700,
  bestStreak: 18,
  unlocked: 36,
  beaten: Array.from({ length: 37 }, (_, i) => i),
  owned: Object.fromEntries(
    [
      "ruler",
      "pen",
      "blaster",
      "lasersword",
      "hammer",
      "goldsword",
      "rocket",
      "steel",
      "cyber",
      "goldarmor",
      "knight",
      "visor",
      "crown",
      "tubeteika",
      "tatarc",
      "cape",
      "wings",
      "jetpack",
      "dragonwings",
      "cat",
      "robodog",
      "minidragon",
      "drone",
      "sparks",
      "storm",
      "galaxy",
      "ninja",
      "cyberninja",
      "dragonknight",
      "goldc",
      "cactuspet",
    ].map((id) => [id, 1]),
  ),
  equip: {
    weapon: "goldsword",
    armor: "goldarmor",
    helmet: "crown",
    back: "dragonwings",
    pet: "minidragon",
    aura: "storm",
    costume: "dragonknight",
  },
  up: { str: 6, hp: 2, time: 2, gold: 3 },
  tot: { correct: 4200, typed: 300, bosses: 120, flawless: 20, bought: 30, crits: 900 },
  petXp: { minidragon: 2100, cat: 520 },
};
/** Экраны Саши: главная с наборами и легендой, лавка с вещами, открытыми Тенью Короля. */
async function sashaScreens(p, shot, { expect }, full = true) {
  await enter(p, shot);
  await tick(p, 1100);
  await shot("01-home");
  expect(
    (await p.textContent("#home-perks")).includes("Набор «Золотой» 3/4") &&
      (await p.textContent("#home-perks")).includes("Набор «Драконий» 3/7"),
    "на главной не видно наборов",
  );
  expect((await p.textContent("#home-grow")).includes("Легенда"), "Мини-дракон не легенда");
  await p.click("#btn-shop");
  await tick(p);
  await p.click('#tabs .tab[data-s="costume"]');
  await tick(p);
  await p.evaluate(() => document.querySelector('#items [data-try="alienc"]').scrollIntoView({ block: "center" }));
  await tick(p);
  await shot("02-shop-costume");
  expect(
    (await p.textContent('#items [data-try="alienc"]')).includes("Купить"),
    "Пришелец не открылся победой над Тенью",
  );
  if (!full) return;
  await p.locator('#items [data-try="alienc"]').click({ position: { x: 20, y: 20 } });
  await tick(p);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("02b-shop-try-alien");
  await p.click('#tabs .tab[data-s="helmet"]');
  await tick(p);
  await p.locator('#items [data-try="dragonhelm"]').click({ position: { x: 20, y: 20 } });
  await tick(p);
  await shot("03-shop-helmet-dragon", [], { fullPage: true });
  expect((await p.textContent("#keeper-say")).includes("Драконий"), "Котофей молчит про набор");
  // закрытая вещь 20–25 этажа: открывает башня или Сфинкс Загадкин (мир 1 Акта 2)
  expect(
    (await p.textContent('#items [data-try="spacehelm"]')).includes("Этаж 25 башни или Пустыня пройдена"),
    "надпись замка",
  );
  // надел Золотой костюм: «Золотой» 4/4 — золотой блеск
  await p.click('#tabs .tab[data-s="costume"]');
  await tick(p);
  await p.click('#items [data-eq="goldc"]');
  await tick(p);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot("04-shop-gold-set");
  expect((await p.textContent("#shop-perks")).includes("Золотой блеск"), "набор «Золотой» 4/4 не собрался");
  await p.click("#btn-shop-back");
  await tick(p, 600);
  await shot("05-home-gold");
  // Тень пройдена — карта открыта на Пустыне; Тень — на вкладке «Акт 1»
  await p.click('#map-worlds [data-g="act1"]');
  await tick(p, 200);
  await p.click("#map .bcard[data-i='36']");
  await tick(p);
  await p.click("#btn-fight");
  await tick(p, 800);
  await p.click("#opt0");
  await tick(p, 2500);
  await shot("06-fight-legend");
}
/** Новичок, у которого 49 из 50 в яйце и Оскар в шаге от «Взрослого»: один верный ответ — трещина и рост. */
const HATCH_KID = {
  name: "Тест",
  profile: {
    name: "Тест",
    xp: 3000,
    coins: 300,
    rv: 3,
    xpv: 2,
    storySeen: 1,
    lep: 1,
    unlocked: 7,
    beaten: [0, 1, 2, 3, 4, 5, 6],
    owned: { cat: 1, tubeteika: 1, tatarc: 1 },
    equip: { pet: "cat", helmet: "tubeteika", costume: "tatarc" },
    petXp: { cat: 499 },
    eggs: { cactuspet: 49 },
  },
  settings: { answer: "pick", words: "custom", customWords: TASK_WORDS.join("\n") },
};
// журнал боёв прокачанного ученика (Profile.hist, dlog): несколько дней до NOW, разные бои, ошибки и выученные слова
const DAY_MS = 86400000;
const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => dayKey(new Date(NOW.getTime() - n * DAY_MS));
/** Бой: n дней назад в hh:mm, ответы — строка слов через пробел, «!» после слова — ошибка, «+» — вписал. */
function vlog(n, hm, k, m, b, w, s, words, l, f) {
  const [h, mi] = hm.split(":").map(Number),
    t = new Date(NOW.getTime() - n * DAY_MS);
  t.setHours(h, mi, 0, 0);
  const a = words.split(" ").map((x) => [x.replace(/[!+]$/, ""), x.endsWith("!") ? 0 : x.endsWith("+") ? 2 : 1]);
  return { t: t.getTime(), s, k, m, b, ...(f ? { f } : {}), w, a, ...(l ? { l } : {}) };
}
const VETERAN_HIST = [
  vlog(6, "17:05", "campaign", "pick", "Кактус Колючка", 1, 260, "берёза молоко ворона! собака ворона корова пенал", [
    "молоко",
  ]),
  vlog(
    4,
    "16:40",
    "tower",
    "grow",
    "Злой Кракозябр",
    0,
    410,
    "карандаш+ тетрадь! ученик ворона! ворона класс аллея!",
    null,
    12,
  ),
  vlog(4, "16:52", "err", "grow", "Тень Ошибок", 1, 300, "ворона аллея тетрадь ворона+ аллея", ["ворона"]),
  vlog(
    2,
    "18:10",
    "task",
    "grow",
    "Удвоенные согласные",
    1,
    520,
    "класс+ аллея+ группа! группа миллион коллекция класс+",
  ),
  vlog(1, "15:30", "new", "pick", "Книга Знаний", 1, 180, "огород пальто! пальто сапоги"),
  vlog(1, "15:36", "campaign", "type", "Тыква Тыквус", 1, 340, "берёза+ молоко+ собака+ корова+ пенал+", [
    "собака",
    "корова",
  ]),
];
/** Итоги по дням за 12 недель: ровный узор, чтобы календарь был заполнен и прогоны совпадали. */
const VETERAN_DLOG = {};
for (let n = 83; n >= 7; n--)
  if ((n * 5) % 7 < 4) {
    const s = 90 + ((n * 137) % 1300);
    VETERAN_DLOG[daysAgo(n)] = { s, r: Math.round(s / 20), x: n % 5, n: 1 + (n % 3), t: n % 4, l: n % 3 ? 0 : 1 };
  }
for (const e of VETERAN_HIST) {
  const k = dayKey(new Date(e.t)),
    d = (VETERAN_DLOG[k] ||= { s: 0, r: 0, x: 0, n: 0, t: 0, l: 0 });
  d.s += e.s;
  d.n++;
  for (const [, v] of e.a) v ? d.r++ : d.x++;
  d.t += e.a.filter(([, v]) => v === 2).length;
  d.l += e.l?.length || 0;
}
const VETERAN_LOG = { hist: VETERAN_HIST, dlog: VETERAN_DLOG };
/**
 * Статистика слов прокачанного ученика для кабинета: трудные, «Забывает» (до последней ошибки точно была
 * серия из 3 верных: пальто, тетрадь, сапоги) и выученные. Остальные слова 1–2 класса — «Не видел».
 */
const wordAt = (n, hm) => {
  const [h, mi] = hm.split(":").map(Number),
    t = new Date(NOW.getTime() - n * DAY_MS);
  t.setHours(h, mi, 0, 0);
  return t.getTime();
};
const VETERAN_STATS = {
  ворона: { right: 5, wrong: 4, streak: 2, last: wordAt(4, "16:52"), lastWrong: wordAt(4, "16:45") },
  тетрадь: { right: 5, wrong: 1, streak: 1, last: wordAt(4, "16:55"), lastWrong: wordAt(4, "16:41") },
  пальто: { right: 4, wrong: 1, streak: 1, last: wordAt(1, "15:34"), lastWrong: wordAt(1, "15:32") },
  сапоги: { right: 7, wrong: 2, streak: 0, last: wordAt(9, "17:00"), lastWrong: wordAt(9, "17:00") },
  ученик: { right: 2, wrong: 2, streak: 0, last: wordAt(4, "16:42"), lastWrong: wordAt(4, "16:42") },
  карандаш: { right: 3, wrong: 1, streak: 1, last: wordAt(4, "16:40"), lastWrong: wordAt(12, "16:00") },
  дорога: { right: 1, wrong: 2, streak: 0, last: wordAt(15, "17:00"), lastWrong: wordAt(15, "17:00") },
  деревня: { right: 2, wrong: 1, streak: 2, last: wordAt(15, "17:05"), lastWrong: wordAt(20, "17:00") },
  лягушка: { right: 0, wrong: 1, streak: 0, last: wordAt(20, "17:10"), lastWrong: wordAt(20, "17:10") },
  молоко: { right: 6, wrong: 0, streak: 6, typed: 2, last: wordAt(1, "15:36") },
  собака: { right: 4, wrong: 0, streak: 4, typed: 1, last: wordAt(1, "15:36") },
  корова: { right: 4, wrong: 0, streak: 4, typed: 1, last: wordAt(1, "15:36") },
  берёза: { right: 5, wrong: 0, streak: 5, typed: 1, last: wordAt(1, "15:36") },
  пенал: { right: 4, wrong: 0, streak: 4, typed: 1, last: wordAt(1, "15:36") },
  класс: { right: 3, wrong: 0, streak: 3, typed: 2, last: wordAt(2, "18:10") },
};
/** Свои слова с подсказками: «Слова на занятие» берут запись слова (и подсказку) отсюда. */
const VETERAN_CUSTOM = "в(о)рона | ворона каркает: кар-кар, а не вар\nп(а)льто | пальто не склоняется";

// всё оружие и питомцы: у каждого свой удар (сценарий weapons)
const WEAPONS = [
  ["pencil", "spikebat", "lasersword", "hammer", "goldsword", "scythe", "dragonblade", "novasword"],
  ["firestaff", "blaster", "dualblaster", "rocket", "railgun", "annihilator", "comet", "blackhole"],
].flat();
const PETS = ["cat", "robodog", "minidragon", "darkdragon", "stardragon", "drone", "cyberwolf", "phoenixpet"];
// оружие и питомцы Акта 2 живут на вкладках «Миры» и «ГИПЕР»: [вкладка, id]
const ACT2_WEAPONS = [
  ["worlds", "sandsaber"],
  ["worlds", "vinewhip"],
  ["worlds", "crystalpick"],
  ["worlds", "neondisc"],
  ["worlds", "lightspear"],
  ["worlds", "wordblade"],
  ["hyper", "starstaff"],
];
const ACT2_PETS = [
  ["worlds", "snakepet"],
  ["worlds", "armadillopet"],
  ["worlds", "owlpet"],
  ["hyper", "whalepet"],
];
/** Титульный экран: «Нажми, чтобы начать», меню, «Играть». */
async function enter(p, shot) {
  await tick(p, 1500);
  if (shot) await shot("00-title");
  await p.click("#title-press");
  await tick(p, 400);
  if (shot) await shot("00-title-menu");
  // не вошёл и не гость: открылось окно «Кто играет?», дальше решает сценарий
  if (await p.locator("#login:not([hidden])").count()) return;
  await p.click("#btn-title-play");
  await tick(p);
}

/** История комиксом: «Дальше» до последнего кадра и «В поход!». */
async function storyThrough(p, shot) {
  for (let i = 0; i < 3; i++) {
    await p.click("#btn-story-go");
    await tick(p);
  }
  if (shot) await shot("02b-story-last");
  await p.click("#btn-story-go");
}

/** Экраны «прокачанного» игрока на большом экране: титул, главная, гардероб, бой. */
async function bigScreens(p, shot) {
  await enter(p, shot);
  await tick(p, 1100);
  await shot("01-home");
  await p.click("#btn-shop");
  await tick(p);
  await shot("02-shop");
  // короткий список: полоска «Готово» всё равно внизу окна, а не сразу под вещами
  await p.click('#tabs .tab[data-s="aura"]');
  await tick(p);
  await shot("02b-shop-aura");
  await p.click("#btn-shop-back");
  await p.click("#btn-awards");
  await tick(p);
  await shot("03-awards");
  await p.click("#btn-aw-back");
  await p.click("#btn-tower");
  await tick(p);
  await shot("04-tower-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await p.click("#opt0");
  await tick(p, 2500);
  await shot("05-tower-fight");
}

// старое сохранение: до вставки новых боссов (rv:1) и до новой формулы опыта (xpv нет)
const LEGACY = {
  name: "Старичок",
  xp: 9000,
  coins: 500,
  rv: 1,
  unlocked: 5,
  beaten: [0, 1, 2, 3, 4],
  owned: { oscar: 1 },
  equip: { pet: "oscar" },
  storySeen: 1,
};

// ---------- Акт 2 ----------
/** Свои слова «о, не а»: верная кнопка известна. С ошибками в прошлом — для Экзамена Сфинкса. */
const ACT2_WORDS = [
  "к(о/а)рова",
  "м(о/а)локо",
  "с(о/а)бака",
  "в(о/а)рона",
  "п(о/а)года",
  "г(о/а)рох",
  "к(о/а)рзина",
  "м(о/а)роз",
  "п(о/а)суда",
  "с(о/а)рока",
  "т(о/а)пор",
  "г(о/а)род",
  "ог(о/а)род",
  "к(о/а)ньки",
  "п(о/а)мидор",
  "б(о/а)ран",
];
const ACT2_STATS = {
  корова: { right: 1, wrong: 4, streak: 0, last: wordAt(3, "16:00"), lastWrong: wordAt(3, "16:00") },
  ворона: { right: 2, wrong: 5, streak: 0, last: wordAt(3, "16:01"), lastWrong: wordAt(3, "16:01") },
  погода: { right: 0, wrong: 3, streak: 0, last: wordAt(2, "16:02"), lastWrong: wordAt(2, "16:02") },
  сорока: { right: 1, wrong: 2, streak: 0, last: wordAt(2, "16:03"), lastWrong: wordAt(2, "16:03") },
  посуда: { right: 3, wrong: 1, streak: 1, last: wordAt(1, "16:04"), lastWrong: wordAt(5, "16:04") },
  помидор: { right: 4, wrong: 2, streak: 2, last: wordAt(1, "16:05"), lastWrong: wordAt(6, "16:05") },
};
const ACT2_STORAGE = { sb_settings: { words: "custom" }, sb_custom: ACT2_WORDS.join("\n") };
// кампания пройдена до Тени (сохранение до Акта 2, rv 3); Сила 120 — Тень падает за несколько ударов
const ACT2_KID = {
  name: "Тест",
  profile: {
    ...VETERAN,
    rv: 3,
    unlocked: 36,
    beaten: Array.from({ length: 36 }, (_, i) => i),
    up: { ...VETERAN.up, str: 120 },
  },
  stats: ACT2_STATS,
};
// уже в мире 1: Тень пройдена и комикс видел, открыты все боссы пустыни
const ACT2_KID_W1 = {
  ...ACT2_KID,
  profile: { ...ACT2_KID.profile, rv: 4, act2Seen: 1, unlocked: 46, beaten: Array.from({ length: 37 }, (_, i) => i) },
};
const has = async (p, sel) => (await p.locator(sel).count()) > 0;
/** Тикать мелкими шагами, пока не появится sel (не дольше ms). */
async function until(p, sel, ms = 20000) {
  for (let t = 0; t < ms && !(await has(p, sel)); t += 100) await tick(p, 100);
  if (!(await has(p, sel))) throw new Error(`не дождался ${sel}`);
}
/** Верный (или неверный) ответ на слово из ACT2_WORDS: и кнопкой, и вписав слово. */
async function act2Answer(p, right = true) {
  // кнопки и поле закрыты, пока летит удар или босс превращается: часы стоят, поэтому ждём тиками
  for (let t = 0; t < 60 && !(await has(p, "#opt0:not([disabled]):visible, #type-go:not([disabled]):visible")); t++)
    await tick(p, 100);
  if (await p.locator("#typer").isVisible()) {
    const w = await p.evaluate((right) => {
      const el = document.getElementById("word").cloneNode(true);
      el.querySelectorAll(".trick").forEach((t) => t.remove());
      return el.textContent.replace("?", right ? "о" : "а");
    }, right);
    await p.fill("#type-in", w);
    await p.click("#type-go");
    return;
  }
  const opts = await p.locator("#opts .opt span").allTextContents();
  const i = opts.indexOf(right ? "о" : "а");
  await p.click(`#opt${i < 0 ? 0 : i}`);
}
/** С главной в бой с боссом i кампании (окно знакомства). */
async function act2Boss(p, i) {
  if (await has(p, "#s-game:not([hidden])")) await p.click("#btn-quit");
  await tick(p, 600);
  await p.click(`#map .bcard[data-i='${i}']`);
  await tick(p);
}
/** Режим ответа на главной: «Выбор буквы» или «Пишу сам». */
async function setPlay(p, mode) {
  if (await has(p, "#s-game:not([hidden])")) await p.click("#btn-quit");
  await tick(p, 600);
  await p.click(`label:has(input[name="play"][value="${mode}"])`);
  await tick(p, 200);
}
/** Каждый босс мира 1 в окне знакомства — крупно (только окно). */
async function act2Gallery(p) {
  for (let i = 37; i <= 46; i++) {
    await act2Boss(p, i);
    await p.locator("#boss-over").screenshot({ path: path.join(outDir, `act2-boss-${i}.png`), animations: "disabled" });
  }
  await p.click("#btn-quit");
  await tick(p, 600);
}
/** Тень → «Акт 1 пройден» → комикс → Верблюд; Караван пальцем и клавишей, в обоих режимах. */
async function act2(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-act1");
  // Тень Короля: победа → «Акт 1 пройден» → комикс → Верблюд
  await act2Boss(p, 36);
  await p.click("#btn-fight");
  await tick(p, 800);
  for (let n = 0; n < 30 && !(await has(p, "#boss-cv.shattered")); n++) {
    await act2Answer(p);
    for (let t = 0; t < 26 && !(await has(p, "#boss-cv.shattered")); t++) await tick(p, 100);
  }
  await tick(p, 1300);
  await p.locator("#btn-next").scrollIntoViewIfNeeded();
  await shot("02-act1-done");
  await p.click("#btn-next");
  await tick(p, 500);
  await shot("03-act2-story");
  for (let i = 0; i < 3; i++) {
    await p.click("#btn-story-go");
    await tick(p, 300);
  }
  await shot("03b-act2-story-last");
  await p.click("#btn-story-go");
  await tick(p, 500);
  expect(await has(p, "#boss-over:not([hidden]) #btn-fight"), "после комикса не открылся первый босс Акта 2");
  await shot("04-camel-intro");
  // Караван: на первом слове едет (часы стоят), нажатие на слово — свисток
  await p.click("#btn-fight");
  await until(p, "#word.caravan");
  await tick(p, 300);
  expect(await has(p, "#rage-wrap.held"), "пока едет караван, часы не стоят");
  await shot("05-caravan");
  await p.click("#word");
  await tick(p, 150);
  expect(!(await has(p, "#word.caravan")), "свисток пальцем не остановил караван");
  await shot("06-caravan-whistle");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p); // второе слово без каравана (та же подлянка не два слова подряд)
  await until(p, "#word.caravan");
  await tick(p, 200);
  await p.keyboard.press("x");
  await tick(p, 100);
  expect(!(await has(p, "#word.caravan")), "свисток клавишей не остановил караван");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "клавиша свистка ушла в ответ");
  // «Пишу сам»: караван и песок над полем ввода
  await setPlay(p, "type");
  await act2Boss(p, 37);
  await p.click("#btn-fight");
  await until(p, "#word.caravan");
  await tick(p, 300);
  await shot("11-caravan-type");
  await p.keyboard.press("k"); // свисток, и буква печатается в поле
  await tick(p, 100);
  expect(!(await has(p, "#word.caravan")), "в «Пишу сам» клавиша не свистнула");
  await setPlay(p, "pick");
}
/** Мир 1 открыт: Самум (мышь, клавиша, три нажатия, «Пишу сам»), Сфинкс (Экзамен, прощение, форма, победа), все боссы мира крупно. */
async function act2Sphinx(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await shot("01-home");
  // Самум: держать мышь на песке 0.7 с, держать клавишу, три нажатия
  await act2Boss(p, 38);
  await shot("02-scorpion-intro");
  await p.click("#btn-fight");
  await until(p, ".sandcover");
  await tick(p, 400);
  expect(await has(p, "#rage-wrap.held"), "под песком часы не стоят");
  await shot("03-sand");
  const box = await p.locator(".sandcover").boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await tick(p, 350);
  await shot("04-sand-hold");
  await tick(p, 450);
  await p.mouse.up();
  await tick(p, 100);
  expect(!(await has(p, ".sandcover:not(.blown)")), "удержание не сдуло песок");
  await shot("05-sand-blown");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p);
  await until(p, ".sandcover");
  await p.keyboard.down("1");
  await tick(p, 800);
  await p.keyboard.up("1");
  await tick(p, 100);
  expect(!(await has(p, ".sandcover:not(.blown)")), "удержание клавиши не сдуло песок");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "клавиша 1 под песком ушла в ответ");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p);
  await until(p, ".sandcover");
  for (let i = 0; i < 3; i++) {
    await p.click(".sandcover");
    await tick(p, 80);
  }
  expect(!(await has(p, ".sandcover:not(.blown)")), "три нажатия не сдули песок");
  // «Пишу сам»: песок над полем ввода
  await setPlay(p, "type");
  await act2Boss(p, 38);
  await p.click("#btn-fight");
  await until(p, ".sandcover");
  await tick(p, 300);
  await shot("06-sand-type");
  await act2Boss(p, 46);
  await shot("10-sphinx-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("11-sphinx-seals");
  // третий вопрос — Экзамен: ошибка в «Пишу сам» прощается, дальше выбор из двух букв
  for (let n = 0; n < 2; n++) {
    await act2Answer(p);
    await tick(p, 2500);
  }
  await act2Answer(p, false);
  await tick(p, 300);
  expect((await p.textContent("#feedback")).includes("Подумай ещё"), "ошибку на слове Экзамена не простили");
  await shot("12-exam-forgive");
  await tick(p, 1300);
  expect(await p.locator("#opts").isVisible(), "после прощения нет выбора из двух букв");
  await shot("13-exam-pick");
  await act2Answer(p);
  await tick(p, 1500); // после огня питомца: кадр посреди эффекта не повторяется побайтно
  await shot("14-exam-seal");
  await tick(p, 1000);
  // дальше бой до второй формы и до победы
  for (let n = 0; n < 40 && !(await has(p, "#boss-wrap.form2")); n++) {
    await act2Answer(p);
    await tick(p, 2600);
  }
  expect(await has(p, "#boss-wrap.form2"), "Сфинкс не превратился");
  await tick(p, 1200);
  await shot("15-sphinx-golden");
  for (let n = 0; n < 40 && !(await has(p, "#boss-cv.shattered")); n++) {
    await act2Answer(p);
    for (let t = 0; t < 26 && !(await has(p, "#boss-cv.shattered")); t++) await tick(p, 100);
  }
  expect(await has(p, "#boss-cv.shattered"), "Сфинкс не побеждён");
  await tick(p, 1300);
  await shot("16-sphinx-victory");
  await tick(p, 1000);
  await shot("17-sphinx-chest");
  // мир 2 открылся: «Открыт новый босс», «Дальше» ведёт к Мартышке
  expect((await p.textContent("#boss-over")).includes("Мартышка Списушка"), "после Сфинкса не открылся мир 2");
  expect((await p.textContent("#chest-loot")).includes("Шлем Сфинкса"), "в сундуке Сфинкса нет его трофея");
  await p.click("#btn-next");
  await tick(p, 600);
  expect((await p.textContent("#boss-name")) === "Мартышка Списушка", "«Дальше» после Сфинкса не ведёт в джунгли");
  await setPlay(p, "pick");
  await act2Gallery(p);
}
/** Мир 1 на другом экране: карта, Караван, Самум, Сфинкс со свитком. */
async function act2Glance(p, shot) {
  await enter(p);
  await tick(p, 1100);
  await shot("01-home");
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("02-map-desert");
  await act2Boss(p, 37);
  await shot("03-camel-intro");
  await p.click("#btn-fight");
  await until(p, "#word.caravan");
  await tick(p, 300);
  await shot("04-caravan");
  await act2Boss(p, 38);
  await p.click("#btn-fight");
  await until(p, ".sandcover");
  await tick(p, 400);
  await shot("05-sand");
  await act2Boss(p, 46);
  await shot("06-sphinx-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("07-sphinx-fight");
}

// миры 2–3: пустыня пройдена (Сфинкс побеждён) — открыты джунгли; второй — уже в пещерах
const ACT2_KID_W2 = {
  ...ACT2_KID,
  profile: { ...ACT2_KID.profile, rv: 4, act2Seen: 1, unlocked: 56, beaten: Array.from({ length: 47 }, (_, i) => i) },
};
const ACT2_KID_W3 = {
  ...ACT2_KID,
  profile: { ...ACT2_KID.profile, rv: 4, act2Seen: 1, unlocked: 66, beaten: Array.from({ length: 57 }, (_, i) => i) },
};
/** С главной в бой с боссом i, сначала вкладка его мира на карте (group — ключ мира: jungle, cave). */
async function w23Boss(p, i, group) {
  if (await has(p, "#s-game:not([hidden])")) await p.click("#btn-quit");
  await tick(p, 600);
  if (!(await has(p, `#map .bcard[data-i='${i}']`))) {
    await p.click(`#map-worlds .wtab[data-g='${group}']`);
    await tick(p, 200);
  }
  await p.click(`#map .bcard[data-i='${i}']`);
  await tick(p);
}
/** Верные ответы, пока не появится sel (форма, победа). */
async function answerUntil(p, sel, n = 50) {
  for (let k = 0; k < n && !(await has(p, sel)); k++) {
    await act2Answer(p);
    for (let t = 0; t < 26 && !(await has(p, sel)); t++) await tick(p, 100);
  }
  return has(p, sel);
}
/** Каждый босс мира в окне знакомства — крупно (только окно). */
async function w23Gallery(p, from, to, group) {
  for (let i = from; i <= to; i++) {
    await w23Boss(p, i, group);
    await p.locator("#boss-over").screenshot({ path: path.join(outDir, `act2-boss-${i}.png`), animations: "disabled" });
  }
  await p.click("#btn-quit");
  await tick(p, 600);
}
const answered = (p) => has(p, "#opts .okb, #opts .badb");
const heartsLeft = async (p) => +((await p.getAttribute("#hearts", "aria-label")) || "").replace(/\D+(\d+).*/, "$1");
/** Мир 2: Мартышка (палец, клавиша, «Пишу сам»), Сонная песенка (палец, клавиша, «Пишу сам»), Бой без часов, Змей и Дуэт. */
async function act2W2(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-jungle");
  // Мартышка: утащила кнопку, часы стоят; нажатие на мартышку — кнопка вернулась, ответа не было
  await w23Boss(p, 47, "jungle");
  await shot("02-monkey-intro");
  await p.click("#btn-fight");
  await until(p, ".monkeythief");
  await tick(p, 300);
  expect(await has(p, "#rage-wrap.held"), "пока мартышка с кнопкой, часы не стоят");
  expect(await has(p, "#opts .opt.stolen"), "мартышка не утащила кнопку");
  await shot("03-monkey");
  await tick(p, 700);
  await shot("03b-monkey-branch");
  await p.click(".monkeythief", { force: true });
  await tick(p, 150);
  expect(!(await has(p, "#opts .opt.stolen")), "нажатие на мартышку не вернуло кнопку");
  expect(!(await answered(p)), "нажатие на мартышку ушло в ответ");
  await shot("04-monkey-caught");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p); // второе слово без мартышки (та же подлянка не два слова подряд)
  await tick(p, 2500);
  await until(p, ".monkeythief");
  const k = (await has(p, "#opt0.stolen")) ? "1" : "2";
  await p.keyboard.press(k);
  await tick(p, 100);
  expect(!(await has(p, "#opts .opt.stolen")), "клавиша кнопки не вернула её у мартышки");
  expect(!(await answered(p)), "клавиша кнопки под мартышкой ушла в ответ");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p);
  await tick(p, 2500);
  await until(p, ".monkeythief");
  await tick(p, 3700); // мартышке надоело — бросила сама
  expect(!(await has(p, "#opts .opt.stolen")), "мартышка не бросила кнопку сама");
  // «Пишу сам»: мартышка утащила поле, любая клавиша — вернула, буква не напечаталась
  await setPlay(p, "type");
  await w23Boss(p, 47, "jungle");
  await p.click("#btn-fight");
  await until(p, ".monkeythief");
  await tick(p, 300);
  await shot("05-monkey-type");
  await p.keyboard.press("k");
  await tick(p, 150);
  expect(!(await has(p, "#typer.stolen")), "в «Пишу сам» клавиша не вернула поле");
  expect((await p.inputValue("#type-in")) === "", "клавиша возврата поля напечаталась в нём");
  await setPlay(p, "pick");
  // Ленивец: часов нет (в окне знакомства «без часов»), герой засыпает, будим пальцем и клавишей
  await w23Boss(p, 49, "jungle");
  expect((await p.textContent("#boss-over")).includes("без часов"), "в окне знакомства Ленивца нет «без часов»");
  await shot("06-sloth-intro");
  await p.click("#btn-fight");
  await until(p, ".wakezone");
  await tick(p, 400);
  expect(await p.locator("#rage-wrap").isHidden(), "у Ленивца видна полоска атаки");
  expect(await has(p, ".fighter.asleep"), "герой не уснул");
  await shot("07-sleep");
  await p.click("#opt0", { force: true });
  await tick(p, 100);
  expect(!(await answered(p)), "спящий герой ответил кнопкой");
  await p.click(".wakezone");
  await tick(p, 100);
  await shot("08-sleep-tap");
  await p.click(".wakezone");
  await tick(p, 150);
  expect(!(await has(p, ".fighter.asleep")), "два нажатия на героя не разбудили его");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p);
  await tick(p, 2500);
  await until(p, ".wakezone");
  await p.keyboard.press("x");
  await tick(p, 80);
  await p.keyboard.press("1");
  await tick(p, 150);
  expect(!(await has(p, ".fighter.asleep")), "две клавиши не разбудили героя");
  expect(!(await answered(p)), "клавиша будильника ушла в ответ");
  // ошибка у Ленивца снимает 2 сердца (Двойной удар)
  const h0 = await heartsLeft(p);
  await act2Answer(p, false);
  await tick(p, 1500);
  await shot("09-sloth-double");
  expect(h0 - (await heartsLeft(p)) === 2, "ошибка у Ленивца сняла не 2 сердца");
  // «Пишу сам»: сонная песенка закрывает поле
  await setPlay(p, "type");
  await w23Boss(p, 49, "jungle");
  await p.click("#btn-fight");
  await until(p, ".wakezone");
  await tick(p, 400);
  await shot("10-sleep-type");
  await p.keyboard.press("a");
  await p.keyboard.press("b");
  await tick(p, 150);
  expect(!(await has(p, ".fighter.asleep")), "в «Пишу сам» клавиши не разбудили героя");
  expect((await p.inputValue("#type-in")) === "", "клавиши будильника напечатались в поле");
  await setPlay(p, "pick");
  // Змей Многоточие → Змей Двоеточие: две головы, две полоски, спрашивают по очереди
  await w23Boss(p, 56, "jungle");
  await shot("11-serpent-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("12-serpent-fight");
  expect(await answerUntil(p, ".duohp"), "Змей не стал Двоеточием (нет Дуэта)");
  await tick(p, 1200);
  await shot("13-serpent-duo");
  const on0 = await p.locator(".duohp .h.on b").textContent();
  // в CI удар может не долететь за 3 с (эффекты на медленной машине): до трёх верных ответов
  for (let k = 0; k < 3 && (await p.locator(".duohp .h.on b").textContent()) === on0; k++) {
    await act2Answer(p);
    for (let t = 0; t < 40 && (await p.locator(".duohp .h.on b").textContent()) === on0; t++) await tick(p, 100);
  }
  expect(on0 !== (await p.locator(".duohp .h.on b").textContent()), "головы Змея не спрашивают по очереди");
  await tick(p, 600);
  await shot("14-serpent-duo-2");
  expect(await answerUntil(p, ".duohp .h.gone"), "у Змея не пала ни одна голова");
  await tick(p, 900);
  await shot("15-serpent-one-head");
  expect(await answerUntil(p, "#boss-cv.shattered"), "Змей не побеждён");
  await tick(p, 1300);
  await shot("16-serpent-victory");
  await tick(p, 1000);
  await shot("17-serpent-chest");
  expect((await p.textContent("#boss-over")).includes("Нетопырь Потёмкин"), "после Змея не открылся мир 3");
  await p.click("#btn-next");
  await tick(p, 600);
  await w23Gallery(p, 47, 56, "jungle");
}
/** Мир 3: Фонарик (мышь, клавиша, сам), Самоцветы (палец, клавиша, «Пишу сам»), Комбо-щит, Истуканы, Бур с формами. */
async function act2W3(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-cave");
  // Фонарик: темно, часы стоят; мышь двигает пятно, клавиша — вспышка
  await w23Boss(p, 57, "cave");
  await shot("02-bat-intro");
  await p.click("#btn-fight");
  await until(p, ".torchcover");
  await tick(p, 400);
  expect(await has(p, "#rage-wrap.held"), "в темноте часы не стоят");
  await shot("03-torch");
  const box = await p.locator(".torchcover").boundingBox();
  await p.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
  await tick(p, 100);
  await shot("04-torch-spot");
  await p.keyboard.press("x");
  await tick(p, 200);
  expect(await has(p, ".torchcover.flash"), "клавиша не дала вспышку");
  expect(!(await answered(p)), "клавиша вспышки ушла в ответ");
  await shot("05-torch-flash");
  await tick(p, 3500);
  expect(!(await has(p, ".torchcover:not(.lit)")), "свет не вернулся сам");
  await act2Answer(p);
  await tick(p, 2500);
  // Самоцветы: первый на пропуске; нажатия откалывают, кристаллы летят в мешочек
  await w23Boss(p, 58, "cave");
  await p.click("#btn-fight");
  await until(p, ".gemrock");
  await tick(p, 400);
  expect(await has(p, "#rage-wrap.held"), "под самоцветами часы не стоят");
  await shot("06-gems");
  const n = await p.locator(".gemrock:not(.chipped)").count();
  for (let i = 0; i < n; i++) {
    await p.locator(".gemrock:not(.chipped)").first().click({ force: true });
    await tick(p, 120);
  }
  await tick(p, 250);
  await shot("07-gems-bag");
  expect(!(await has(p, ".gemrock:not(.chipped)")), "нажатия не откололи все самоцветы");
  expect(!(await answered(p)), "нажатие на самоцвет ушло в ответ");
  expect(+(await p.locator(".gembag b").textContent()) === n, "мешочек не посчитал самоцветы");
  await act2Answer(p);
  await tick(p, 2500);
  await act2Answer(p);
  await tick(p, 2500);
  await until(p, ".gemrock");
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press("x");
    await tick(p, 80);
  }
  expect(!(await has(p, ".gemrock:not(.chipped)")), "клавиши не откололи самоцветы");
  expect(!(await answered(p)), "клавиша самоцвета ушла в ответ");
  // «Пишу сам»: самоцветы и фонарик над словом, клавиши печатают
  await setPlay(p, "type");
  await w23Boss(p, 58, "cave");
  await p.click("#btn-fight");
  await until(p, ".gemrock");
  await tick(p, 400);
  await shot("08-gems-type");
  await p.keyboard.type("к");
  await tick(p, 100);
  expect((await p.inputValue("#type-in")) === "к", "в «Пишу сам» буква не напечаталась под самоцветами");
  await w23Boss(p, 57, "cave");
  await p.click("#btn-fight");
  await until(p, ".torchcover");
  await tick(p, 400);
  await shot("09-torch-type");
  await setPlay(p, "pick");
  // Тролль: Комбо-щит режет удар; три верных подряд — щит лопнул; ошибка — отрос
  await w23Boss(p, 59, "cave");
  await shot("10-troll-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  expect(await has(p, ".comboshield:not(.down)"), "у Тролля нет Комбо-щита");
  await shot("11-combo");
  for (let i = 0; i < 3; i++) {
    await act2Answer(p);
    await tick(p, 2600);
  }
  expect(await has(p, ".comboshield.down"), "три верных подряд не сломали Комбо-щит");
  await shot("12-combo-broke");
  await act2Answer(p, false);
  await tick(p, 1500);
  expect(await has(p, ".comboshield:not(.down)"), "после ошибки Комбо-щит не отрос");
  await shot("13-combo-regrow");
  // Истуканы: Дуэт с первого слова
  await w23Boss(p, 65, "cave");
  await shot("14-idols-intro");
  await p.click("#btn-fight");
  await tick(p, 900);
  expect((await p.locator(".duohp .h").count()) === 2, "у Истуканов нет двух полосок");
  await shot("15-idols-duo");
  await act2Answer(p);
  await tick(p, 2700);
  await shot("16-idols-duo-2");
  // Бур-Буквоед: Мега-Бур, потом Бур-Землетряс с Комбо-щитом, победа
  await w23Boss(p, 66, "cave");
  await shot("17-drill-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("18-drill-fight");
  expect(await answerUntil(p, "#boss-wrap.form2"), "Бур не превратился");
  await tick(p, 1200);
  await shot("19-drill-mega");
  expect(await answerUntil(p, "#boss-wrap[data-fx='quake']"), "Бур не стал Землетрясом");
  await tick(p, 1200);
  expect(await has(p, ".comboshield"), "у Бура-Землетряса нет Комбо-щита");
  await shot("20-drill-quake");
  expect(await answerUntil(p, "#boss-cv.shattered", 70), "Бур не побеждён");
  await tick(p, 1300);
  await shot("21-drill-victory");
  await tick(p, 1000);
  await shot("22-drill-chest");
  expect((await p.textContent("#chest-loot")).includes("Сокрушитель Самоцветов"), "в сундуке Бура нет его трофея");
  await p.click("#btn-next");
  await tick(p, 600);
  await w23Gallery(p, 57, 66, "cave");
}
/** Миры 2–3 на другом экране: карта, Мартышка, сон, фонарик, самоцветы, Комбо-щит, Дуэт Истуканов. */
async function act2W23Glance(p, shot) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-cave");
  await w23Boss(p, 47, "jungle");
  await shot("02-monkey-intro");
  await p.click("#btn-fight");
  await until(p, ".monkeythief");
  await tick(p, 900);
  await shot("03-monkey");
  await w23Boss(p, 49, "jungle");
  await p.click("#btn-fight");
  await until(p, ".wakezone");
  await tick(p, 400);
  await shot("04-sleep");
  await w23Boss(p, 57, "cave");
  await p.click("#btn-fight");
  await until(p, ".torchcover");
  await tick(p, 400);
  await shot("05-torch");
  await w23Boss(p, 58, "cave");
  await p.click("#btn-fight");
  await until(p, ".gemrock");
  await tick(p, 400);
  await shot("06-gems");
  await w23Boss(p, 59, "cave");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("07-combo");
  await w23Boss(p, 65, "cave");
  await shot("08-idols-intro");
  await p.click("#btn-fight");
  await tick(p, 900);
  await shot("09-idols-duo");
  await w23Boss(p, 66, "cave");
  await shot("10-drill-intro");
}

// мир 1: Верблюд побеждён — в лавке открылись Песчаная сабля и Песчаный вихрь; Сила 5 и котик — бой длинный,
// супер-удар сабли успевает сработать
const SHOP2_KID = {
  ...ACT2_KID_W1,
  profile: {
    ...ACT2_KID_W1.profile,
    xp: 40000,
    coins: 9000,
    unlocked: 38,
    beaten: Array.from({ length: 38 }, (_, i) => i),
    up: { ...VETERAN.up, str: 5 },
    equip: { ...VETERAN.equip, pet: "cat" },
    owned: { ...VETERAN.owned },
  },
};
/** Витрина: все карточки текущей вкладки лавки (вещь на герое) крупной сеткой поверх экрана — снимок и убрать. */
async function shopGallery(p, file, cols = 4) {
  await p.evaluate((cols) => {
    const g = document.createElement("div");
    g.id = "check-gallery";
    g.style.cssText = `position:fixed;inset:0;z-index:9999;background:#fff;display:grid;grid-template-columns:repeat(${cols},1fr);align-content:start;gap:2px;padding:4px;font:10px/1.1 sans-serif;color:#1d2f5c`;
    for (const card of document.querySelectorAll("#items .icard")) {
      const c = card.querySelector("canvas"),
        n = document.createElement("canvas"),
        d = document.createElement("div");
      n.width = c.width;
      n.height = c.height;
      n.getContext("2d").drawImage(c, 0, 0);
      n.style.cssText = "width:100%;image-rendering:pixelated;background:#eef3fb";
      d.append(n, card.querySelector("b").textContent);
      g.append(d);
    }
    document.body.append(g);
  }, cols);
  await p.screenshot({ path: path.join(outDir, file), animations: "disabled" });
  await p.evaluate(() => document.getElementById("check-gallery").remove());
}
/** Лавка Акта 2: вкладка «Миры» после первого босса пустыни, витрина, примерка, покупка, ГИПЕР, супер-удар в бою. */
async function shopAct2(p, shot, { expect, name }, full = true) {
  await enter(p);
  await tick(p, 1100);
  await p.click("#btn-shop");
  await tick(p);
  await p.click('#tabs .tab[data-s="worlds"]');
  await tick(p);
  expect(await has(p, '[data-buy="sandsaber"]'), "Верблюд не открыл Песчаную саблю");
  expect(!(await has(p, '[data-buy="carpet"]')), "Ковёр-самолёт открылся до пятого босса");
  await shot("01-worlds");
  // витрина: каждая вещь Акта 2 на герое (карточки вкладки целиком)
  await shopGallery(p, `${name}-02-worlds-all.png`, full ? 4 : 5);
  if (full)
    for (const id of ["carpet", "planetcrown", "dinokigu", "neonrider", "sphinxhelm", "wordblade"]) {
      await p.click(`[data-try="${id}"] canvas`);
      await tick(p, 200);
      await p
        .locator(".preview")
        .screenshot({ path: path.join(outDir, `${name}-03-try-${id}.png`), animations: "disabled" });
    }
  await p.click('[data-buy="sandsaber"]');
  await tick(p);
  await shot("04-bought");
  await p.click('#tabs .tab[data-s="hyper"]');
  await tick(p);
  await shot("05-hyper");
  if (full) await shopGallery(p, `${name}-05b-hyper-all.png`, 3);
  await p.click("#btn-shop-back");
  await tick(p);
  // супер-удар сабли: шкала копится от верных ответов, полная срабатывает сама
  await act2Boss(p, 37);
  await p.click("#btn-fight");
  await tick(p, 800);
  for (let n = 1; n <= 8; n++) {
    await act2Answer(p);
    await tick(p, 2600);
    if (n === 4 && full) await shot("06-super-half");
  }
  expect(await has(p, "#hero-super.full"), "шкала супер-удара не заполнилась за 8 верных");
  await shot("07-super-full");
  await act2Answer(p);
  await tick(p, 500);
  await shot("08-super-fire");
  await tick(p, 300);
  await shot("09-super-hit");
  await tick(p, 2000);
  expect(!(await has(p, "#hero-super.full")), "после супер-удара шкала не обнулилась");
}

/** Супер-удар каждого оружия Акта 2: «Пишу сам» (+2 очка), на пятом верном ответе шкала срабатывает. */
async function supers(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await setPlay(p, "type");
  for (const [tab, id] of ACT2_WEAPONS.filter(([, w]) => w !== "sandsaber")) {
    await p.click("#btn-shop");
    await tick(p);
    await p.click(`#tabs .tab[data-s="${tab}"]`);
    await tick(p);
    await p.click(`[data-eq="${id}"]`);
    await tick(p);
    await p.click("#btn-shop-back");
    await tick(p);
    await act2Boss(p, 37);
    await p.click("#btn-fight");
    await tick(p, 800);
    for (let n = 1; n <= 4; n++) {
      await act2Answer(p);
      await tick(p, 2600);
    }
    expect(await has(p, "#hero-super.full"), `${id}: шкала супер-удара не заполнилась за 4 вписанных слова`);
    await act2Answer(p);
    await tick(p, 550);
    await shot(`${id}-1`);
    await tick(p, 400);
    await shot(`${id}-2`);
    await tick(p, 2500);
    await p.click("#btn-quit");
    await tick(p, 600);
  }
}

// ---------- Акт 2, миры 4–5 (Неон-город, Чернильная Бездна) ----------
// Боссов ищем по имени (bossIdx): индексы зависят от того, какие миры уже в игре.
const upTo = (name) => Array.from({ length: bossIdx(name) }, (_, i) => i);
const w45Kid = (lastBeaten) => ({
  ...ACT2_KID,
  profile: { ...ACT2_KID.profile, rv: 4, act2Seen: 1, unlocked: BOSSES.length - 1, beaten: upTo(lastBeaten) },
});
// мир 4 открыт: всё до Спам-Бота пройдено; мир 5: всё до Императора пройдено
const ACT2_KID_W4 = w45Kid("Спам-Бот Рассыльщик");
const ACT2_KID_W5 = w45Kid("Император Помарок");
/** С главной (или из боя) в окно знакомства с боссом по имени: вкладка его мира на карте, потом карточка. */
async function bossByName(p, name) {
  const i = bossIdx(name);
  if (i < 0) throw new Error("нет босса " + name);
  if (await has(p, "#s-game:not([hidden])")) await p.click("#btn-quit");
  await tick(p, 600);
  const w = WORLDS.find((x) => x.n === BOSSES[i].world);
  const tab = `#map-worlds .wtab[data-g='${w ? w.id : "act1"}']`;
  if (await has(p, tab)) await p.click(tab);
  await tick(p, 100);
  await p.click(`#map .bcard[data-i='${i}']`);
  await tick(p);
}
/** Подождать, пока замок или печать снимутся сами (они закрывают кнопки; часы стоят). */
async function waitUnblocked(p) {
  for (let t = 0; t < 60 && (await has(p, ".lockpad:not(.open), .seal:not(.broken)")); t++) await tick(p, 100);
}
/** Ответ на слово из ACT2_WORDS, как act2Answer, но знает откушенные буквы и три кнопки. */
async function w45Answer(p, right = true) {
  await waitUnblocked(p);
  for (let t = 0; t < 60 && !(await has(p, "#opt0:not([disabled]):visible, #type-go:not([disabled]):visible")); t++)
    await tick(p, 100);
  if (await p.locator("#typer").isVisible()) {
    const w = await p.evaluate((right) => {
      const el = document.getElementById("word").cloneNode(true);
      el.querySelectorAll(".trick").forEach((t) => t.remove());
      el.querySelectorAll(".bitten").forEach((b) => b.replaceWith(b.dataset.ch));
      return el.textContent.replace("?", right ? "о" : "а");
    }, right);
    await p.fill("#type-in", w);
    await p.click("#type-go");
    return;
  }
  const opts = await p.locator("#opts .opt:visible > span:first-child").allTextContents();
  const i = opts.indexOf(right ? "о" : "а");
  await p.click(`#opt${i < 0 ? 0 : i}`);
}
/** Отвечать верно, пока не появится sel (форма, победа). */
async function w45FightUntil(p, sel, n = 60) {
  for (let k = 0; k < n && !(await has(p, sel)); k++) {
    await w45Answer(p);
    for (let t = 0; t < 26 && !(await has(p, sel)); t++) await tick(p, 100);
  }
  return has(p, sel);
}
/** Отвечать верно, пока имя босса не станет name (форма, кукла матрёшки). */
async function w45FightToName(p, name, n = 60) {
  for (let k = 0; k < n && (await p.textContent("#boss-name")) !== name; k++) {
    await w45Answer(p);
    for (let t = 0; t < 26 && (await p.textContent("#boss-name")) !== name; t++) await tick(p, 100);
  }
  return (await p.textContent("#boss-name")) === name;
}
/** Следующее слово с подлянкой sel: ответить на текущее и ждать (подлянка не два слова подряд). */
async function nextWith(p, sel) {
  for (let k = 0; k < 4; k++) {
    await w45Answer(p);
    await tick(p, 2600);
    for (let t = 0; t < 12 && !(await has(p, sel)); t++) await tick(p, 100);
    if (await has(p, sel)) return;
  }
  throw new Error("не дождался " + sel);
}
/** Все боссы мира n в окне знакомства — крупно (только окно). */
async function w45Gallery(p, n) {
  for (const b of BOSSES.filter((x) => x.world === n)) {
    await bossByName(p, b.name);
    await p
      .locator("#boss-over")
      .screenshot({ path: path.join(outDir, `act2-w${n}-boss-${b.wk}.png`), animations: "disabled" });
  }
  await p.click("#btn-quit");
  await tick(p, 600);
}
/** Мир 4: Взлом (мышь, клавиши, неверный порядок, «Пишу сам»), Лагалка, Третья буква, Вирус с двумя формами. */
async function act2W4(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-neon");
  // Взлом: точки мышкой 1 → 2 → 3
  await bossByName(p, "Хакер Капслок");
  await shot("02-hacker-intro");
  await p.click("#btn-fight");
  await until(p, ".lockpad");
  await tick(p, 300);
  expect(await has(p, "#rage-wrap.held"), "под замком часы не стоят");
  await shot("03-hack");
  await p.click("#opt0", { force: true }); // нажатие на кнопку под замком не отвечает
  await tick(p, 100);
  expect(!(await has(p, "#opts .okb, #opts .badb")), "кнопка под замком ответила");
  await p.click(".lockpad .dot[data-n='2']");
  await tick(p, 100);
  expect(await has(p, ".lockpad:not(.open)"), "неверный порядок открыл замок");
  for (const n of [1, 2]) {
    await p.click(`.lockpad .dot[data-n='${n}']`);
    await tick(p, 80);
  }
  await shot("04-hack-two");
  await p.click(".lockpad .dot[data-n='3']");
  await tick(p, 100);
  expect(!(await has(p, ".lockpad:not(.open)")), "1-2-3 мышкой не открыли замок");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "нажатия на замок ушли в ответ");
  // клавишами 1, 2, 3: цифры не отвечают, пока замок висит
  await nextWith(p, ".lockpad:not(.open)");
  for (const k of ["1", "2", "3"]) {
    await p.keyboard.press(k);
    await tick(p, 60);
  }
  expect(!(await has(p, ".lockpad:not(.open)")), "клавиши 1-2-3 не открыли замок");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "клавиши замка ушли в ответ");
  // «Пишу сам»: замок на поле ввода, цифры в поле не попадают
  await setPlay(p, "type");
  await bossByName(p, "Хакер Капслок");
  await p.click("#btn-fight");
  await until(p, ".lockpad");
  await tick(p, 300);
  await shot("05-hack-type");
  for (const k of ["1", "2", "3"]) {
    await p.keyboard.press(k);
    await tick(p, 60);
  }
  expect(!(await has(p, ".lockpad:not(.open)")), "в «Пишу сам» клавиши не открыли замок");
  expect((await p.inputValue("#type-in")) === "", "цифры замка попали в поле ввода");
  await setPlay(p, "pick");
  // Лагалка: нажатие на колёсико, потом любая клавиша
  await bossByName(p, "Спам-Бот Рассыльщик");
  await p.click("#btn-fight");
  await until(p, ".lagcover");
  await tick(p, 500);
  expect(await has(p, "#rage-wrap.held"), "пока грузится, часы не стоят");
  await shot("06-lag");
  await p.click(".lagcover");
  await tick(p, 100);
  expect(!(await has(p, ".lagcover:not(.done)")), "нажатие не перезагрузило слово");
  await nextWith(p, ".lagcover:not(.done)");
  await p.keyboard.press("x");
  await tick(p, 100);
  expect(!(await has(p, ".lagcover:not(.done)")), "клавиша не перезагрузила слово");
  // Третья буква: три кнопки
  await bossByName(p, "Голограмма Мерцалка");
  await shot("07-holo-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  expect(await p.locator("#opt2").isVisible(), "у Голограммы нет третьей кнопки");
  await shot("08-three");
  const three = await p.locator("#opts .opt:visible > span:first-child").allTextContents();
  expect(three.length === 3 && three.includes("е"), `третья буква не та: ${three.join(",")}`);
  // Вирус: две формы и победа
  await bossByName(p, "Вирус Автозамена");
  await shot("10-virus-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("11-virus-fight");
  expect(await w45FightToName(p, "Автозамена 2.0"), "Вирус не превратился");
  await tick(p, 1200);
  await shot("12-virus-form2");
  expect(await w45FightToName(p, "Вирус Перезагрузка"), "у Вируса нет третьей формы");
  await tick(p, 1200);
  await shot("13-virus-form3");
  expect(await w45FightUntil(p, "#boss-cv.shattered"), "Вирус не побеждён");
  await tick(p, 1300);
  await shot("14-virus-victory");
  await tick(p, 1000);
  await shot("15-virus-chest");
  expect((await p.textContent("#chest-loot")).includes("Неон-райдер"), "в сундуке Вируса нет Неон-райдера");
  await p.click("#btn-next");
  await tick(p, 600);
  await w45Gallery(p, 4);
}
/** Мир 5: Обжора (стукнуть босса, клавиша), Печать (мазок, стрелка, 3 нажатия, «Пишу сам»), Матрёшка, Канат, финал. */
async function act2W5(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-abyss");
  // Обжора: откусил буквы — стукнуть босса
  await bossByName(p, "Буквоед Ням-Ням");
  await shot("02-eater-intro");
  await p.click("#btn-fight");
  await until(p, "#word .bitten");
  await tick(p, 400);
  expect(await has(p, "#rage-wrap.held"), "пока буквы во рту, часы не стоят");
  await shot("03-chomp");
  const bb = await p.locator("#boss-cv").boundingBox();
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height * 0.6);
  await tick(p, 150);
  expect(!(await has(p, "#word .bitten")), "стук по боссу не вернул буквы");
  expect(await has(p, "#word .spat"), "буквы не вылетели обратно");
  await shot("04-chomp-spit");
  await nextWith(p, "#word .bitten");
  await p.keyboard.press("x");
  await tick(p, 100);
  expect(!(await has(p, "#word .bitten")), "клавиша не вернула буквы");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "клавиша «тьфу» ушла в ответ");
  // Печать: мазок мышью в сторону стрелки
  await bossByName(p, "Перо Кривописец");
  await p.click("#btn-fight");
  await until(p, ".seal");
  await tick(p, 400);
  expect(await has(p, "#rage-wrap.held"), "под печатью часы не стоят");
  await shot("05-rune");
  const swipe = async () => {
    const dir = await p.getAttribute(".seal", "data-dir");
    const b = await p.locator(".seal").boundingBox();
    const [dx, dy] = { left: [-70, 8], right: [70, -8], up: [6, -36], down: [-6, 36] }[dir];
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    for (let k = 1; k <= 5; k++) await p.mouse.move(x + (dx * k) / 5, y + (dy * k) / 5);
    await p.mouse.up();
  };
  await swipe();
  await tick(p, 100);
  expect(!(await has(p, ".seal:not(.broken)")), "мазок не сорвал печать");
  // стрелкой: неверная стрелка не отвечает и не срывает, верная срывает
  await nextWith(p, ".seal:not(.broken)");
  const dir = await p.getAttribute(".seal", "data-dir");
  const KEY = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };
  await p.keyboard.press(dir === "left" ? "ArrowRight" : "ArrowLeft");
  await tick(p, 100);
  expect(await has(p, ".seal:not(.broken)"), "неверная стрелка сорвала печать");
  expect(!(await has(p, "#opts .okb, #opts .badb")), "стрелка под печатью ответила");
  await p.keyboard.press(KEY[dir]);
  await tick(p, 100);
  expect(!(await has(p, ".seal:not(.broken)")), "стрелка не сорвала печать");
  // запасной путь: три нажатия
  await nextWith(p, ".seal:not(.broken)");
  for (let k = 0; k < 3; k++) {
    await p.click(".seal");
    await tick(p, 80);
  }
  expect(!(await has(p, ".seal:not(.broken)")), "три нажатия не сорвали печать");
  // «Пишу сам»: печать на поле ввода, Обжора над словом
  await setPlay(p, "type");
  await bossByName(p, "Перо Кривописец");
  await p.click("#btn-fight");
  await until(p, ".seal");
  await tick(p, 400);
  await shot("06-rune-type");
  await swipe();
  await tick(p, 100);
  expect(!(await has(p, ".seal:not(.broken)")), "в «Пишу сам» мазок не сорвал печать");
  await bossByName(p, "Буквоед Ням-Ням");
  await p.click("#btn-fight");
  await until(p, "#word .bitten");
  await tick(p, 400);
  await shot("07-chomp-type");
  await setPlay(p, "pick");
  // Матрёшка: Прабабушка → Бабушка → Внучка → победа
  await bossByName(p, "Клякса Прабабушка");
  await shot("08-granny-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  expect(await w45FightToName(p, "Клякса Бабушка"), "в матрёшке нет Бабушки");
  expect(!(await has(p, "#boss-cv.shattered")), "матрёшка рассыпалась раньше времени");
  await tick(p, 900);
  await shot("09-matryoshka-2");
  expect(await w45FightToName(p, "Клякса Внучка"), "в матрёшке нет Внучки");
  await tick(p, 900);
  await shot("10-matryoshka-3");
  expect(await w45FightUntil(p, "#boss-cv.shattered"), "Внучка не побеждена");
  await tick(p, 1300);
  await shot("11-matryoshka-win");
  // Канат: три верных подряд — рывок ×3
  await bossByName(p, "Рыцарь Помарк");
  await shot("12-knight-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  expect(await has(p, "#stage .tug"), "нет каната");
  await w45Answer(p);
  await tick(p, 2600);
  await w45Answer(p);
  await tick(p, 400);
  await shot("13-tug");
  await tick(p, 2200);
  await w45Answer(p);
  await tick(p, 300);
  expect(await has(p, ".pop:text('РЫВОК')"), "три верных подряд — нет рывка");
  await shot("14-tug-jerk");
  await tick(p, 2400);
  // Император: Колосс, Император Хаоса (три кнопки), победа, комикс и «Акт 2 пройден!»
  await bossByName(p, "Император Помарок");
  await shot("20-emperor-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("21-emperor-fight");
  expect(await w45FightToName(p, "Чернильный Колосс"), "Император не стал Колоссом");
  await tick(p, 1200);
  await shot("22-colossus");
  expect(await w45FightToName(p, "Император Хаоса"), "нет формы «Император Хаоса»");
  await tick(p, 1500);
  await waitUnblocked(p);
  await tick(p, 300);
  expect(await p.locator("#opt2").isVisible(), "у Императора Хаоса нет третьей кнопки");
  await shot("23-chaos");
  expect(await w45FightUntil(p, "#boss-cv.shattered"), "Император не побеждён");
  await tick(p, 1300);
  await shot("24-emperor-victory");
  await tick(p, 1000);
  await p.locator("#chest-loot").scrollIntoViewIfNeeded();
  await shot("25-emperor-chest");
  // трофеи Императора: Крылья Бездны в сундуке, Клинок Владыки Слова — своим показом после сундука
  expect((await p.textContent("#chest-loot")).includes("Крылья Бездны"), "в сундуке Императора нет Крыльев Бездны");
  await tick(p, 2000);
  expect(await has(p, "#blade-box:not(.pending)"), "нет показа Клинка Владыки Слова");
  await p.locator("#btn-next").scrollIntoViewIfNeeded();
  await shot("25b-emperor-blade");
  await p.click("#btn-blade");
  await tick(p, 200);
  expect((await p.textContent("#btn-blade")) === "Клинок в руке!", "Клинок не взят в руку");
  await p.click("#btn-next");
  await tick(p, 500);
  expect(await has(p, "#s-story:not([hidden])"), "нет комикса конца Акта 2");
  await shot("26-act2-end-1");
  for (let k = 0; k < 2; k++) {
    await p.click("#btn-story-go");
    await tick(p, 300);
  }
  await shot("27-act2-end-3");
  await p.click("#btn-story-go");
  await tick(p, 800);
  expect(await has(p, "#s-end:not([hidden])"), "после комикса нет итогов");
  expect((await p.textContent("#end-title")) === "Акт 2 пройден!", "итоги не «Акт 2 пройден!»");
  expect((await p.textContent("#end-loot")).includes("Клинок Владыки Слова"), "в итогах нет Клинка Владыки Слова");
  await shot("28-act2-done");
  await p.click("#btn-home");
  await tick(p, 800);
  await w45Gallery(p, 5);
}
/** Миры 4–5 на другом экране: карта, замок, три кнопки, печать, Обжора, Император и Колосс. */
async function act2W45Glance(p, shot) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#map-worlds").scrollIntoViewIfNeeded();
  await shot("01-map-abyss");
  await bossByName(p, "Хакер Капслок");
  await p.click("#btn-fight");
  await until(p, ".lockpad");
  await tick(p, 300);
  await shot("02-hack");
  await bossByName(p, "Голограмма Мерцалка");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("03-three");
  await bossByName(p, "Перо Кривописец");
  await p.click("#btn-fight");
  await until(p, ".seal");
  await tick(p, 400);
  await shot("04-rune");
  await bossByName(p, "Буквоед Ням-Ням");
  await p.click("#btn-fight");
  await until(p, "#word .bitten");
  await tick(p, 400);
  await shot("05-chomp");
  await bossByName(p, "Император Помарок");
  await shot("06-emperor-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  await shot("07-emperor-fight");
  await w45FightToName(p, "Чернильный Колосс");
  await tick(p, 1200);
  await shot("08-colossus");
}

// ---------- темы (безударные, парные, -тся/-ться): ответ по слову на экране ----------
const KNOWN = new Set([...parseList(W12), ...parseList(W34), ...TOPIC_WORDS].map((e) => e.word.toLowerCase()));
const ABC = [..."абвгдеёжзийклмнопрстуфхцчшщъыьэюя"];
/**
 * Вопрос на экране: слово с пропуском, варианты, строка над словом. Ответ — тот вариант, с которым
 * получается известное слово (у -тся/-ться — по вопросу в контексте). topic — тема слова или "dict".
 */
async function readQ(p) {
  const q = await p.evaluate(() => {
    const w = document.getElementById("word").cloneNode(true);
    w.querySelectorAll(".trick").forEach((t) => t.remove());
    const gap = w.querySelector(".gap");
    const mark = "\u0001";
    const hint = gap && gap.classList.contains("hint") ? gap.textContent.split("/") : null;
    if (gap) gap.textContent = mark;
    const [pre, post] = w.textContent.split(mark);
    const opts = document.getElementById("opts").hidden
      ? null
      : [...document.querySelectorAll("#opts .opt:not([hidden]) span")].map((s) => s.textContent);
    const qa = document.getElementById("qask");
    return {
      pre,
      post: post ?? "",
      hint,
      opts,
      ctx: qa.hidden ? "" : qa.querySelector(".qa-ctx")?.textContent || "",
      chk: qa.hidden ? "" : qa.querySelector(".qa-chk")?.textContent || "",
    };
  });
  const cands = (q.opts || q.hint || ABC).filter((c) => KNOWN.has((q.pre + c + q.post).toLowerCase()));
  const soft = q.ctx ? softQuestion(questionOf(q.ctx)) : null;
  const c = soft === null ? cands[0] : cands.find((x) => x.endsWith("ться") === soft);
  const word = q.pre + c + q.post;
  return { ...q, letter: c, word, topic: topicOfWord(word.toLowerCase())?.id || "dict" };
}
/** Ответить на вопрос темы верно или с ошибкой (выбором или вписав слово). */
async function topicAnswer(p, q, right = true) {
  if (q.opts) {
    const i = q.opts.findIndex((o) => (o === q.letter) === right);
    await p.click(`#opt${i}`);
    return;
  }
  // ошибка — ловушка слова темы (во(з/с) → «вос»), у словарного — соседняя гласная
  const e = topicEntry(q.word.toLowerCase()),
    trap = e ? e.segs[e.slots[0]].w : q.letter === "о" ? "а" : "о";
  const wrong = q.hint ? q.hint.find((h) => h !== q.letter) : trap;
  await p.fill("#type-in", right ? q.word : q.pre + wrong + q.post);
  await p.click("#type-go");
}
/** Дождаться вопроса; false — бой кончился (окно победы или конца). */
async function topicWait(p) {
  for (let t = 0; t < 80; t++) {
    if (await has(p, "#opt0:not([disabled]):visible, #type-go:not([disabled]):visible")) return true;
    if (await has(p, "#boss-over:not([hidden]) .victory, #s-end:not([hidden])")) return false;
    await tick(p, 100);
  }
  return false;
}
const TOPICS_KID = {
  name: "Тест",
  code: "TOP234",
  profile: { name: "Тест", storySeen: 1, xp: 300, coins: 50, rv: 2, xpv: 2, unlocked: 0, beaten: [] },
  // старые ошибки (без времени — повторить пора): такие слова бой ставит первыми, сначала с бо́льшим числом ошибок.
  // Иначе встретятся ли все темы, решал бы случай: новые слова берутся 3–5 на бой из сотен. Безударные с 9 ошибками
  // берёт тренировка (5 ответов), остаток открывает бой выбором; за ними парные и -тся/-ться с 3 ошибками
  stats: {
    ...Object.fromEntries(
      ["вода", "трава", "гора", "зима", "леса", "слоны", "дома"].map((w) => [w, { right: 0, wrong: 9 }]),
    ),
    река: { right: 0, wrong: 1 },
    дуб: { right: 0, wrong: 3 },
    учиться: { right: 0, wrong: 3 },
    ложка: { right: 0, wrong: 1 }, // эти — для боя «Пишу сам»: в бою выбором до них очередь не дойдёт
    учится: { right: 0, wrong: 1 },
  },
};
/** Бой: отвечать, пока не встретятся все три темы; первая встреча — скриншот, на тему wrongOn — ошибка. */
/** Слова, на которые ученик уже отвечал в сценарии: у них проверочного до ответа может не быть. */
const topicsAnswered = new Set();
async function topicsBattle(p, shot, expect, mode, wrongOn) {
  const seen = new Set();
  let wrongDone = false;
  // слова идут в случайном порядке (порядок вызовов Math.random зависит от того, когда пришла сеть), поэтому бой мог
  // кончиться раньше, чем встретились все три темы: тогда следующий бой, не больше трёх
  for (let n = 0, battles = 1; n < 120 && (seen.size < 3 || !wrongDone); n++) {
    if (!(await topicWait(p))) {
      if (++battles > 3) break;
      if (await has(p, "#btn-next:visible")) await p.click("#btn-next");
      else if (await has(p, "#btn-again:visible")) await p.click("#btn-again");
      await tick(p, 800);
      // «Дальше» после победы ведёт к знакомству со следующим боссом, «На главную» — домой
      if (await has(p, "#btn-campaign:visible")) {
        await p.click("#btn-campaign");
        await tick(p, 600);
      }
      if (await has(p, "#btn-fight:visible")) {
        await p.click("#btn-fight");
        await tick(p, 800);
      }
      continue;
    }
    await tick(p, 300);
    const q = await readQ(p);
    expect(q.letter, `${mode}: не понял вопрос «${q.pre}?${q.post}»`);
    if (q.topic === "tsya") expect(q.ctx.includes("?"), `${mode}: у -тся/-ться не видно вопроса: ${q.word}`);
    if (q.topic !== "dict" && !seen.has(q.topic)) {
      seen.add(q.topic);
      await shot(`${mode}-${q.topic}`);
      if (q.topic !== "tsya" && !topicsAnswered.has(q.word))
        expect(q.chk.startsWith("Проверь"), `${mode}: у нового слова нет проверочного: ${q.word}`);
    }
    const wrong = !wrongDone && q.topic === wrongOn;
    topicsAnswered.add(q.word);
    await topicAnswer(p, q, !wrong);
    if (wrong) {
      wrongDone = true;
      await tick(p, 900);
      await shot(`${mode}-${q.topic}-wrong`);
      expect(
        (await p.textContent("#feedback")).includes("Проверь:"),
        `${mode}: после ошибки нет проверочного (${q.word})`,
      );
    }
    await tick(p, 400);
  }
  expect(seen.size === 3, `${mode}: в бою встретились не все темы: ${[...seen].join(", ")}`);
  expect(wrongDone, `${mode}: не дошло до ошибки на теме ${wrongOn}`);
}
async function topicsRun(p, shot, opts) {
  // кабинет открыт на том же адресе: его ключи в localStorage убираем, чтобы дамп был только игры
  const t = await opts.ctx.newPage();
  try {
    await topicsSteps(p, t, shot, opts);
  } finally {
    await p.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith("tutor_"))
        .forEach((k) => localStorage.removeItem(k)),
    );
    await t.close();
  }
}
async function topicsSteps(p, t, shot, { expect, store }) {
  // кабинет: в настройках ученика раздел «Темы» — включить все три
  const tshot = (name, opts = {}) => t.screenshot({ ...opts, path: path.join(outDir, `topics-tutor-${name}.png`) });
  await t.setViewportSize({ width: 1024, height: 900 });
  await t.goto(new URL("tutor.html", p.url()).href);
  await loadFonts(t);
  await t.fill("#pass", "secret");
  await t.click("#login button[type=submit]");
  await t.waitForSelector(".scard");
  await t.goto(new URL("tutor.html#/s/kid-TOP234/settings", p.url()).href);
  await t.waitForSelector('.sect[data-sect="topics"]');
  await openSect(t, "topics");
  for (const id of ["vowel", "pair", "tsya"]) await t.click(`label.mode:has(input[name="topics"][value="${id}"])`);
  await t.locator('.sect[data-sect="topics"]').scrollIntoViewIfNeeded();
  await tshot("01-settings");
  await t.click("#savebar button[type=submit]");
  await t.waitForSelector("#set-msg.okm");
  const rec = await store.getStudent("kid-TOP234");
  expect(
    JSON.stringify(rec.settings.topics) === '["dict","vowel","pair","tsya"]',
    `темы не сохранились: ${JSON.stringify(rec.settings)}`,
  );

  // ученик: запуск — настройки приходят, на главной «Правила» в тренировке
  await p.reload();
  await loadFonts(p);
  await enter(p);
  await tick(p, 1100);
  expect(
    (await p.evaluate(() => JSON.parse(localStorage.getItem("sb_settings")).topics || [])).join() ===
      "dict,vowel,pair,tsya",
    "темы от репетитора не дошли до игры",
  );
  await p.locator("#btn-train-topic").scrollIntoViewIfNeeded();
  await shot("01-home");
  await p.click("#btn-train-topic");
  await tick(p, 300);
  await shot("02-rules");
  await p.click('.topic-pick[data-topic="vowel"]');
  await tick(p, 600);
  await shot("03-train-intro");
  await p.click("#btn-fight");
  await tick(p, 800);
  // тренировка по безударным: проверочное над словом, ошибка — проверочное под ответом
  await topicWait(p);
  let q = await readQ(p);
  expect(q.topic === "vowel", `в тренировке по безударным слово другой темы: ${q.word}`);
  topicsAnswered.add(q.word);
  await shot("04-train-q");
  await topicAnswer(p, q, false);
  await tick(p, 900);
  await shot("05-train-wrong");
  for (let n = 0; n < 4 && (await topicWait(p)); n++) {
    q = await readQ(p);
    topicsAnswered.add(q.word);
    await topicAnswer(p, q, true);
    await tick(p, 300);
  }
  await p.click("#btn-quit");
  await tick(p, 600);

  // кампания: слова тем вперемешку со словарными — выбором буквы, потом «Пишу сам»
  await p.click("#btn-campaign");
  await tick(p, 600);
  await p.click("#btn-fight");
  await tick(p, 800);
  await topicsBattle(p, shot, expect, "pick", "tsya");
  await setPlay(p, "type");
  await p.click("#btn-campaign");
  await tick(p, 600);
  await p.click("#btn-fight");
  await tick(p, 800);
  await topicsBattle(p, shot, expect, "type", "pair");
  await p.click("#btn-quit");
  await tick(p, 31000); // прогресс уходит на сервер не чаще раза в 30 с
  for (let i = 0; i < 50; i++) {
    const r = await store.getStudent("kid-TOP234");
    if (Object.keys(r.stats || {}).some((w) => topicOfWord(w))) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  // кабинет: трудные слова с подписью темы, «Слова на занятие» с проверочными
  await t.goto(new URL("tutor.html#/s/kid-TOP234", p.url()).href);
  await t.reload();
  await t.waitForSelector("#lesson-open");
  const hard = await t.textContent('.wlist[data-list="hard"]');
  expect(/безударная гласная/.test(hard), "в «Трудных» нет слова с подписью темы");
  await t.locator("#words").scrollIntoViewIfNeeded();
  await tshot("02-hard");
  await t.click("#lesson-open");
  await t.waitForSelector("#lesson-text", { state: "attached" });
  const lesson = await t.inputValue("#lesson-text");
  expect(/что делать\?|во́|\?\)/.test(lesson) || /—/.test(lesson), `в «Словах на занятие» нет проверки: ${lesson}`);
  await t.locator("#lesson").scrollIntoViewIfNeeded();
  await tshot("03-lesson");
}

// ---------- arena: Арена — босс недели и дуэль с призраком героя одноклассника ----------
// Сегодня NOW (2026-10-15, четверг) — неделя 2026-W42, прошлая — W41. Учитель включил Арену Маше, Саше и Пете,
// Диме — нет: его не видно и его удары не считаются. На прошлой неделе Маша и Саша добили босса — Маше награда.
const ARENA_DRAGON = {
  weapon: "dragonblade",
  armor: "dragonarmor",
  helmet: "dragonhelm",
  back: "dragonwings",
  pet: "minidragon",
  aura: "dragonfire",
  costume: "school",
};
const ARENA_KIDS = [
  {
    name: "Маша",
    code: "ARN234",
    settings: { social: true, words: "custom", customWords: ACT2_WORDS.join("\n") },
    profile: { ...VETERAN, name: "Маша", raid: { wk: "2026-W42", hits: 30, last: { wk: "2026-W41", hits: 50 } } },
  },
  {
    name: "Саша",
    code: "ARN235",
    settings: { social: true },
    profile: {
      ...VETERAN,
      ...VETERAN_LOG,
      name: "Саша",
      xp: 120000,
      equip: ARENA_DRAGON,
      look: { hair: "h3", skin: "s2", eye: "auto", style: "classic" },
      petXp: { minidragon: 2400 },
      raid: { wk: "2026-W42", hits: 140, last: { wk: "2026-W41", hits: 280 } },
    },
  },
  {
    name: "Петя",
    code: "ARN236",
    settings: { social: true },
    profile: {
      ...VETERAN,
      name: "Петя",
      xp: 3000,
      equip: { ...VETERAN.equip, weapon: "blaster", pet: "cat", costume: "ninja" },
      raid: { wk: "2026-W42", hits: 60 },
    },
  },
  {
    name: "Дима",
    code: "ARN237",
    profile: { ...VETERAN, name: "Дима", raid: { wk: "2026-W42", hits: 500 } },
  },
];
const ARENA_GUEST = { sb2_profile: { name: "Гость", storySeen: 1, xp: 120, coins: 30, rv: 4, xpv: 2 } };

/** Дуэль: дождаться слова (или конца дуэли) и ответить; true — дуэль кончилась (окно итога). */
async function duelStep(p, right) {
  const end = "#boss-over:not([hidden]) :is(.victory, .duel-lost)",
    ready = "#opt0:not([disabled]):visible, #type-go:not([disabled]):visible";
  for (let t = 0; t < 80 && !(await has(p, end)) && !(await has(p, ready)); t++) await tick(p, 100);
  if (await has(p, end)) return true;
  await act2Answer(p, right);
  await tick(p, 300);
  return false;
}

async function arena(p, shot, { store, expect }) {
  const base = new URL(p.url()).origin + "/";
  for (const k of ARENA_KIDS) await addKid(store, k);
  const ls = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
  const tiles = () => p.locator(".tiles").scrollIntoViewIfNeeded();

  // гость: плитка «войди по коду», на Арене — только приглашение войти
  await enter(p);
  await p.click("#btn-guest");
  await tick(p, 1200);
  await tiles();
  await shot("01-guest-tiles");
  expect((await p.textContent("#arena-sub")) === "войди по коду", "у гостя на плитке Арены нет «войди по коду»");
  await p.click("#btn-arena");
  await tick(p);
  expect(
    (await p.textContent("#arena-body")).includes("Войди по коду от учителя"),
    "гость видит Арену, а не «войди по коду»",
  );
  await shot("02-guest-arena");

  // Маша входит по коду: с /me приходит босс недели и награда за прошлую неделю (сундук 3 + 200 монет)
  await p.click("#btn-arena-join");
  await tick(p);
  await p.fill("#join-in", "arn234");
  const me = p.waitForResponse((r) => r.url().endsWith("/api/me") && r.request().method() === "GET");
  await p.click("#join-form button[type=submit]");
  await me;
  await tick(p, 1500);
  await shot("03-joined-reward");
  const prof = await ls("sb2_profile");
  expect(prof.raidPaid === "2026-W41", `награда за прошлую неделю не выдана: raidPaid ${prof.raidPaid}`);
  expect(prof.coins >= VETERAN.coins + 200 + 25 + 54, `монеты за босса недели не пришли: ${prof.coins}`);
  const raid = await ls("sb_raid");
  expect(
    raid && raid.hp === 450 && raid.hits === 230 && raid.mine === 30,
    `босс недели с сервера не тот: ${JSON.stringify(raid && { hp: raid.hp, hits: raid.hits, mine: raid.mine })}`,
  );
  expect(!JSON.stringify(raid).includes("Дима"), "в боссе недели виден ученик без Арены");
  await tiles();
  await shot("04-home-tiles");

  // Арена: босс недели с вкладами и одноклассники (без Димы)
  const kids = p.waitForResponse((r) => r.url().endsWith("/api/me/arena"));
  await p.click("#btn-arena");
  await kids;
  await tick(p, 600);
  await shot("05-arena");
  await shot("05b-arena-full", [], { fullPage: true });
  const cards = await p.locator(".gcard b").allTextContents();
  expect(cards.join() === "Саша,Петя", `на Арене не те одноклассники: ${cards.join()}`);
  expect((await p.textContent(".raid-left")).includes("220"), "нет «до победы ещё 220 верных ответов»");
  const arenaLs = JSON.stringify(await ls("sb_arena"));
  for (const bad of ["ARN23", "dlog", "stats", "coins", "kid-"])
    expect(!arenaLs.includes(bad), `одноклассники пришли с лишним: ${bad}`);

  // дуэль с призраком Саши: значок призрака на полоске, удар призрака, победа и «реванш»
  await p.click('[data-duel="0"]');
  await tick(p);
  await shot("06-duel-intro");
  expect((await p.textContent("#boss-over h2")) === "Призрак Саши", "в окне знакомства не «Призрак Саши»");
  await p.click("#btn-fight");
  await tick(p, 300);
  await shot("07-duel-word");
  expect(await has(p, ".ghost-mark"), "на полоске атаки нет значка призрака");
  // ждём, пока призрак ответит верно раньше героя (на каком-то из первых слов), и ловим удар
  let struck = false;
  for (let w = 0; w < 6 && !struck; w++) {
    for (let t = 0; t < 80 && !struck; t++) {
      await tick(p, 100);
      struck = await has(p, ".ghost-mark.hit");
    }
    if (struck) {
      await tick(p, 250);
      await shot("08-ghost-strikes");
    }
    if (!struck) await duelStep(p, true);
  }
  expect(struck, "призрак ни разу не ударил");
  for (let i = 0; i < 40 && !(await duelStep(p, true)); i++);
  await tick(p, 1500);
  await shot("09-duel-win");
  expect(
    (await p.textContent("#boss-over")).includes("Призрак Саши говорит: реванш!"),
    "после победы нет «Призрак Саши говорит: реванш!»",
  );
  const after = await ls("sb2_profile");
  expect(
    after.duels?.n === 1 && Object.values(after.duels.w || {})[0] === 1,
    `победа в дуэли не записана: ${JSON.stringify(after.duels)}`,
  );
  expect(after.hist.at(-1).k === "duel", "дуэль не попала в журнал боёв");

  // реванш и поражение: «Призрак Саши в этот раз сильнее. Реванш?»
  await p.click("#btn-duel-again");
  await tick(p);
  await p.click("#btn-fight");
  for (let i = 0; i < 60 && !(await duelStep(p, false)); i++);
  await tick(p, 1200);
  await shot("10-duel-lost");
  expect(
    (await p.textContent("#boss-over")).includes("Призрак Саши в этот раз сильнее. Реванш?"),
    "после поражения нет «в этот раз сильнее. Реванш?»",
  );

  // маленький телефон: Арена целиком
  await p.setViewportSize({ width: 360, height: 640 });
  await p.click("#btn-duel-arena");
  await tick(p, 600);
  await shot("11-arena-360");
  await shot("11b-arena-360-full", [], { fullPage: true });
  await p.click("#btn-arena-back");
  await tick(p, 600);
  await tiles();
  await shot("12-home-tiles-360");

  // кабинет: строка босса недели над списком и переключатель Арены в настройках ученика
  const tutor = await openPage("arena-tutor", base + "tutor.html", {}, { width: 1024, height: 900 });
  try {
    const t = tutor.p;
    await t.fill("#pass", "secret");
    await t.click("#login button[type=submit]");
    await t.waitForSelector(".scard");
    await tutor.shot("01-list");
    const line = await t.textContent(".raidline");
    expect(line.includes("из 450") && line.includes("больше всех — Саша"), `строка босса недели в кабинете: ${line}`);
    await t.goto(base + "tutor.html#/s/kid-ARN237/settings");
    await t.waitForSelector("#arena-on", { state: "attached" });
    await openSect(t, "arena");
    await tutor.shot("02-arena-off");
    const patch = t.waitForResponse((r) => r.url().endsWith("/kid-ARN237") && r.request().method() === "PATCH");
    await t.click(".sect[data-sect=arena] .hw-switch");
    await patch;
    await t.waitForSelector("#arena-msg.okm");
    await tutor.shot("03-arena-on");
    expect((await store.getStudent("kid-ARN237")).settings.social === true, "переключатель Арены не сохранился");
    await t.goto(base + "tutor.html#/s/kid-ARN234");
    await t.waitForSelector(".raidline");
    expect(
      (await t.textContent(".raidline")).includes("по боссу недели"),
      "в обзоре ученика нет вклада в босса недели",
    );
    await tutor.shot("04-overview", [], { fullPage: true });
  } catch (e) {
    await tutor.shot("FAILED");
    throw e;
  } finally {
    await tutor.ctx.close();
  }
}

// ---------- Пробуждение оружия ★1–★5 ----------
// Лазерный меч на ★2, до ★3 ещё 3 верных; Линейка-меч и Меч Сверхновой уже пробуждены (★5), у остального — звёзды
// поменьше. Без щита и крыльев: ошибка точно бьёт героя, и шкала супер-удара должна погаснуть.
const AWAKEN_KID = {
  ...SHOP2_KID,
  profile: {
    ...SHOP2_KID.profile,
    owned: {
      ...SHOP2_KID.profile.owned,
      ...Object.fromEntries(
        ["novasword", "dragonblade", "sandsaber", "vinewhip", "crystalpick", "neondisc", "lightspear"].map((w) => [
          w,
          1,
        ]),
      ),
    },
    equip: { ...SHOP2_KID.profile.equip, weapon: "lasersword", helmet: "nohelmet", back: "noback" },
    wpXp: {
      lasersword: 697,
      ruler: 3000,
      pen: 120,
      blaster: 750,
      dragonblade: 1600,
      novasword: 3000,
      sandsaber: 320,
      neondisc: 3000,
      lightspear: 1500,
    },
  },
};
/** Пробуждение: звезда загорается в бою, звёзды в лавке и на главной, ★5 с супер-ударом, шкала гаснет на ошибке. */
async function awaken(p, shot, { expect }) {
  await enter(p);
  await tick(p, 1100);
  await p.locator("#home-grow").scrollIntoViewIfNeeded();
  await shot("01-home");
  expect(
    (await p.textContent("#home-grow")).includes("Лазерный меч ★★☆☆☆ · до ★3 ещё 3"),
    "на главной нет строки «Лазерный меч ★★☆☆☆ · до ★3 ещё 3»",
  );
  // бой: три верных ответа — загорается ★3
  await act2Boss(p, 37);
  await p.click("#btn-fight");
  await tick(p, 800);
  for (let n = 1; n <= 3; n++) {
    await act2Answer(p);
    if (n < 3) await tick(p, 2600);
  }
  await tick(p, 1000);
  await shot("02-star-up");
  expect(await has(p, ".pop.awaken"), "звезда загорелась, а надписи над героем нет");
  await tick(p, 2000);
  await p.click("#btn-quit");
  await tick(p, 600);
  await p.locator("#home-grow").scrollIntoViewIfNeeded();
  await shot("03-home-star3");
  expect((await p.textContent("#home-grow")).includes("★★★☆☆"), "после боя на главной не ★3");
  // лавка: звёзды на карточках оружия, Котофей про звёзды
  await p.click("#btn-shop");
  await tick(p);
  await p.click('#tabs .tab[data-s="weapon"]');
  await tick(p);
  await p.click('[data-try="lasersword"] canvas');
  await tick(p, 200);
  await shot("04-shop-weapons");
  expect((await p.textContent("#keeper-say")).includes("★★★☆☆"), "Котофей молчит про звёзды Лазерного меча");
  await p.locator(".keeper").scrollIntoViewIfNeeded();
  await shot("04b-shop-keeper");
  expect(
    (await p.textContent('[data-try="ruler"] b')).includes("Пробуждённая Линейка-меч"),
    "у Линейки-меча на ★5 нет имени «Пробуждённая …»",
  );
  await shopGallery(p, "awaken-05-weapons-all.png", 4);
  // новые рисунки оружия Акта 2 со звёздами (вкладка «Миры»)
  await p.click('#tabs .tab[data-s="worlds"]');
  await tick(p);
  await shopGallery(p, "awaken-06-worlds-all.png", 4);
  // Меч Сверхновой ★5: «Пробуждённый», супер-удар «Небесный Столп»
  await p.click('#tabs .tab[data-s="weapon"]');
  await tick(p);
  await p.click('[data-eq="novasword"]');
  await tick(p);
  await shot("07-shop-awoken");
  await p.click("#btn-shop-back");
  await tick(p);
  await p.locator("#home-grow").scrollIntoViewIfNeeded();
  await shot("08-home-awoken");
  expect(
    (await p.textContent("#home-grow")).includes("Пробуждённый Меч Сверхновой ★★★★★ · СУПЕР «Небесный Столп»"),
    "на главной нет «Пробуждённый Меч Сверхновой» с супер-ударом",
  );
  // шкала копится, ошибка её обнуляет: трещина и пустая полоска. В бой — с Линейкой-мечом ★5 («Слово Силы»):
  // Меч Сверхновой свалил бы Верблюда раньше, чем шкала заполнится второй раз
  await p.click("#btn-shop");
  await tick(p);
  await p.click('#tabs .tab[data-s="weapon"]');
  await tick(p);
  await p.click('[data-eq="ruler"]');
  await tick(p);
  await p.click("#btn-shop-back");
  await tick(p);
  await act2Boss(p, 37);
  await p.click("#btn-fight");
  await tick(p, 800);
  expect(!(await p.locator("#hero-super").isHidden()), "у пробуждённого оружия нет шкалы супер-удара");
  for (let n = 1; n <= 4; n++) {
    await act2Answer(p);
    await tick(p, 2600);
  }
  await shot("09-super-half");
  await act2Answer(p, false);
  await tick(p, 700);
  await shot("10-super-crack");
  await tick(p, 1600);
  const k = await p.evaluate(() => getComputedStyle(document.querySelector("#hero-super i")).transform);
  expect(/matrix\(0, /.test(k) || k === "none" || k.includes("scaleX(0)"), `после ошибки шкала не обнулилась: ${k}`);
  await shot("11-super-empty");
  // 8 верных — шкала полна, девятый — «Слово Силы»
  for (let n = 1; n <= 8; n++) {
    await act2Answer(p);
    await tick(p, 2600);
  }
  expect(await has(p, "#hero-super.full"), "шкала пробуждённой линейки не заполнилась за 8 верных");
  await act2Answer(p);
  await tick(p, 500);
  await shot("12-super-fire");
  await tick(p, 500);
  await shot("13-super-hit");
  await tick(p, 2000);
  await p.click("#btn-quit");
  await tick(p, 600);
}

/** Котик в шаге от «Боевого кота», Мини-дракон уже взрослый (превращение ещё не видел) и в шаге от легенды. */
const PETS_KID = {
  name: "Тест",
  settings: HATCH_KID.settings,
  profile: {
    ...HATCH_KID.profile,
    owned: { cat: 1, minidragon: 1, tubeteika: 1, tatarc: 1 },
    eggs: {},
    petXp: { cat: 499, minidragon: 1999 },
    petSeen: {},
  },
};
/** Сцена превращения: кадры через times мс после верного ответа. */
async function petsAnswer(p, shot, name, times) {
  await answerTask(p);
  for (let i = 0; i < times.length; i++) {
    await tick(p, times[i]);
    if (shot) await shot(`${name}-${i + 1}`);
  }
}
async function petsScenario(p, shot, { ctx, expect }) {
  // Клякса: без подлянок; ошибки через раз — без критов, чтобы босс дожил до ульты
  const toBoss0 = async () => {
    await p.click("#map .bcard[data-i='1']");
    await tick(p);
    await p.click("#btn-fight");
    await tick(p, 800);
  };
  // ещё 4 верных — ульта заряжена (5 верных за бой, считая тот, на котором питомец вырос)
  const charge = async () => {
    for (let i = 0; i < 4; i++) {
      await answerTask(p, false);
      await tick(p, 2400);
      await answerTask(p);
      await tick(p, 2400);
    }
    await tick(p, 600);
  };
  await enter(p);
  await tick(p, 1100);
  await shot("01-home");
  expect((await p.textContent("#home-grow")).includes("Котик → Боевой кот · 499 из 500"), "в карточке нет пути Котика");
  // Котик → Боевой кот прямо в бою: пауза, свечение, вспышка, новый облик, крик
  await toBoss0();
  await shot("02-before");
  await petsAnswer(p, shot, "03-evolve", [900, 500, 450, 500, 900]);
  await tick(p, 1200);
  const prof = await p.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")));
  expect(prof.petXp.cat === 500 && prof.petSeen.cat === 1, "Котик не вырос или превращение не отмечено");
  await charge();
  await shot("04-ult-ready");
  expect(await has(p, "#pet-cv.ult-ready"), "ульта не зарядилась после 5 верных");
  expect((await p.textContent(".ult-tag")).includes("Жми"), "над питомцем нет «Жми!»");
  await p.click("#pet-cv");
  for (const [i, ms] of [200, 400, 300, 500].entries()) {
    await tick(p, ms);
    await shot(`05-ult-${i + 1}`);
  }
  expect(!(await has(p, "#pet-cv.ult-ready")), "ульта не потратилась");
  expect(!(await has(p, "#boss-over:not([hidden])")), "ульта добила или открыла окно");
  await tick(p, 2000);
  await p.click("#btn-quit");
  await tick(p, 1200);
  expect(!(await has(p, "#hatch:not([hidden])")), "превращение, показанное в бою, всплыло снова на главной");
  await shot("06-home-adult");
  // имя питомца из карточки героя
  await p.click("#btn-pet-name");
  await tick(p);
  await p.fill("#pet-name-in", "Барсик 2!");
  await tick(p);
  await shot("07-name");
  await p.click("#btn-name-ok");
  await tick(p, 600);
  await shot("08-home-named");
  expect((await p.textContent("#home-grow")).includes("Барсик (Боевой кот)"), "имени питомца нет в карточке");
  // Мини-дракон вырос без сцены (1999 ответов): надели — превращение окном на главной
  await p.click("#btn-shop");
  await tick(p);
  await p.click('#tabs .tab[data-s="pet"]');
  await tick(p);
  await p.click('[data-eq="minidragon"]');
  await tick(p);
  await p.click("#btn-shop-back");
  await tick(p, 1200);
  expect(await has(p, "#hatch:not([hidden])"), "нет окна превращения на главной");
  await shot("09-home-evolve");
  await tick(p, 1300);
  await shot("10-home-evolved");
  await p.click("#btn-evo-ok");
  await tick(p, 600);
  await shot("11-home-dragon");
  // в бою — легенда, ульта клавишей U
  await toBoss0();
  await petsAnswer(p, shot, "12-legend", [900, 500, 450, 1400]);
  await tick(p, 1600);
  await charge();
  await shot("13-legend-ready");
  await p.keyboard.press("u");
  for (const [i, ms] of [300, 400, 400].entries()) {
    await tick(p, ms);
    await shot(`14-legend-ult-${i + 1}`);
  }
  expect(!(await has(p, "#pet-cv.ult-ready")), "клавиша U не запустила ульту");
  await tick(p, 2000);
  await p.click("#btn-quit");
  await tick(p, 1200);
  await shot("15-home-legend");
  // все питомцы на всех ступенях крупно: рисовалка из исходников (render/hero.js) на этой же странице
  const src = path.resolve("apps/web/src");
  await ctx.route("**/petsrc/**", (route) =>
    route.fulfill({ path: path.join(src, new URL(route.request().url()).pathname.replace(/^\/petsrc\//, "")) }),
  );
  const ids = await p.evaluate(async () => {
    const { ITEMS } = await import("/petsrc/content/items.js");
    const { PET_SPR } = await import("/petsrc/content/pets.js");
    return ITEMS.filter((i) => i.slot === "pet" && PET_SPR[i.id]).map((i) => i.id);
  });
  const parts = Array.from({ length: Math.ceil(ids.length / 4) }, (_, i) => ids.slice(i * 4, i * 4 + 4));
  for (const [n, part] of parts.entries()) {
    await p.evaluate(async (part) => {
      const { drawPet } = await import("/petsrc/render/hero.js");
      const { stageName } = await import("/petsrc/content/petforms.js");
      const g = document.createElement("div");
      g.id = "check-gallery";
      g.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:#fff;display:grid;grid-template-columns:repeat(3,1fr);align-content:start;gap:4px;padding:4px;font:10px/1.1 sans-serif;color:#1d2f5c";
      for (const pet of part)
        for (let lv = 0; lv < 3; lv++) {
          const d = document.createElement("div"),
            c = document.createElement("canvas");
          drawPet(c, { pet, petLv: lv }, 0);
          c.style.cssText = `display:block;width:${c.width * 5}px;image-rendering:pixelated;background:${lv === 1 ? "#1d2f5c" : "#eef3fb"}`;
          d.append(c, stageName(pet, lv));
          g.append(d);
        }
      document.body.append(g);
    }, part);
    await p.screenshot({ path: path.join(outDir, `pets-all-${n + 1}.png`), animations: "disabled" });
    await p.evaluate(() => document.getElementById("check-gallery").remove());
  }
}
const SCENARIOS = [
  {
    // учитель завёл ученика «Тест» с кодом ABC234, ученик открывает игру впервые
    name: "new",
    kid: { name: "Тест" },
    run: async (p, shot) => {
      await enter(p, shot);
      await shot("01-login");
      await p.fill("#join-in", "abc234");
      await p.click("#join-form button[type=submit]");
      await p.waitForSelector("#s-story:not([hidden])");
      await tick(p, 500);
      await shot("02-story");
      await storyThrough(p, shot);
      await tick(p, 1500);
      await shot("03-home");
      await p.click("#btn-shop");
      await tick(p);
      await shot("04-shop");
      await p.click("#btn-shop-back");
      await p.click("#btn-campaign");
      await tick(p);
      await shot("05-intro");
      await p.click("#btn-fight");
      await tick(p, 800);
      await shot("06-question");
      await p.click("#opt0");
      await tick(p, 2500);
      await shot("07-after-answer");
      await p.click("#opt1");
      await tick(p, 2500);
      await shot("08-after-answer");
      // не отвечаем: босс бьёт по таймеру, пока не кончатся сердца — экран итогов
      for (let i = 0; i < 12 && (await p.locator("#s-end[hidden]").count()); i++) await tick(p, 5000);
      await tick(p, 1500);
      await shot("09-end");
    },
  },
  {
    name: "veteran",
    kid: {
      name: "Тест",
      profile: { ...VETERAN, ...VETERAN_LOG },
      stats: { берёза: { right: 3, wrong: 2 }, ворона: { right: 1, wrong: 4 } },
    },
    run: async (p, shot) => {
      await enter(p, shot);
      await tick(p, 1100);
      await shot("01-home");
      await p.locator("#map").scrollIntoViewIfNeeded();
      await shot("01b-home-bottom");
      await p.click("#btn-prefs");
      await tick(p);
      await shot("01e-opts");
      await p.click("#btn-prefs-close");
      await p.click("#btn-share");
      await p.waitForFunction(
        () => document.getElementById("share-img").complete && !document.getElementById("share").hidden,
      );
      await tick(p);
      await shot("01c-share");
      // сама картинка с каждым фоном — чтобы посмотреть её целиком
      const saveCard = async (file) => {
        const card = await p.evaluate(async () => {
          const b = await (await fetch(document.getElementById("share-img").src)).blob();
          return await new Promise((r) => {
            const f = new FileReader();
            f.onload = () => r(String(f.result).split(",")[1]);
            f.readAsDataURL(b);
          });
        });
        fs.writeFileSync(path.join(outDir, file), Buffer.from(card, "base64"));
      };
      await saveCard("veteran-01d-share-castle.png");
      for (const bg of ["volcano", "space", "neon"]) {
        const before = await p.getAttribute("#share-img", "src");
        await p.click(`#share-bgs [data-bg="${bg}"]`);
        await p.waitForFunction((b) => document.getElementById("share-img").src !== b, before);
        await saveCard(`veteran-01d-share-${bg}.png`);
      }
      await p.click('#share-bgs [data-bg="castle"]');
      await tick(p);
      await p.click("#btn-share-close");
      await p.click("#btn-shop");
      await tick(p);
      await shot("02-shop");
      // Котофей отвечает на примерку, а погладишь — щурится от удовольствия
      await p
        .locator("#items .icard:has([data-buy])")
        .first()
        .click({ position: { x: 20, y: 20 } });
      await tick(p);
      await shot("02c-shop-keeper-try");
      await p.click("#keeper-cat");
      await tick(p, 200);
      await shot("02d-shop-keeper-pet");
      for (const tab of ["armor", "pet", "aura", "costume", "look"]) {
        const t = p.locator(`#tabs .tab[data-s="${tab}"]`);
        if (await t.count()) {
          await t.click();
          await tick(p);
          await shot(`03-shop-${tab}`);
        }
        if (tab === "costume") {
          // карточка татарского костюма: герой только в нём (на примерке камзол закрыт бронёй)
          await p.evaluate(() =>
            document.querySelector('#items [data-try="tatarc"]').scrollIntoView({ block: "center" }),
          );
          await tick(p);
          await shot("03-shop-costume-tatar");
        }
      }
      await p.click("#btn-shop-back");
      await p.click("#btn-awards");
      await tick(p);
      await shot("04-awards");
      await p.click("#btn-aw-back");
      await p.click("#btn-trophy");
      await tick(p);
      await shot("05-trophies");
      await p.click("#btn-tr-back");
      await p.click("#btn-tower");
      await tick(p);
      await shot("07-tower-intro");
      await p.click("#btn-fight");
      await tick(p, 800);
      await p.click("#opt0");
      await tick(p, 2500);
      await shot("08-tower-fight");
    },
  },
  {
    // старое сохранение на прежнем адресе (GitHub Pages): страница переезда передаёт его игре в облаке
    name: "legacy",
    moved: true,
    storage: { sb2_profile: LEGACY },
    run: async (p, shot, { expect }) => {
      await tick(p, 500);
      await shot("00-moved");
      const arrived = p.waitForURL((u) => u.href.startsWith(GAME_URL) && !u.hash);
      await tick(p, 4000);
      await arrived;
      // адрес без кода — ещё не конец: игра убирает код (replaceState), берёт прогресс и перезагружается.
      // Заставку она показывает только после перезагрузки (на медленной машине CI evaluate попадал в неё)
      await p.waitForSelector("#s-title:not([hidden])");
      await loadFonts(p);
      await enter(p);
      await shot("01-login"); // герой со старого адреса уже здесь, кода пока нет — играем гостем
      await p.click("#btn-guest-new"); // «Начать новым героем» спрашивает ещё раз, герой цел
      await shot("01b-login-new-confirm");
      await p.click("#btn-guest");
      await tick(p, 2100);
      await shot("02-home");
      await p.click("#btn-prefs");
      await tick(p);
      await shot("03-opts-guest");
      await p.click("#btn-prefs-close");
      // новый запуск игры (выбор гостя живёт до закрытия): снова «Кто играет?», герой на месте
      await p.evaluate(() => sessionStorage.removeItem("sb_guest"));
      await p.reload();
      await loadFonts(p);
      await enter(p);
      expect(await p.locator("#login:not([hidden])").count(), "гость при новом запуске не спросили, кто играет");
      await shot("04-relaunch-login");
      await p.click("#btn-guest");
      await tick(p, 2100);
      expect((await p.textContent("#home-name")) === "Старичок", "гость при новом запуске потерял героя");
    },
  },
  {
    // нет сети: игра идёт как обычно, прогресс копится и уходит на сервер, когда сеть появляется
    name: "offline",
    offline: true,
    kid: { name: "Тест", profile: { ...VETERAN, coins: 100 } },
    run: async (p, shot, { ctx, store, expect }) => {
      await enter(p);
      await tick(p, 1100);
      await shot("01-home");
      await p.click("#btn-campaign");
      await tick(p);
      await p.click("#btn-fight");
      await tick(p, 800);
      // отвечаем, пока не попадём (нажатие может уйти на подлянку: миньона, пузырь)
      for (let n = 0; n < 10 && (await p.textContent("#score")) === "0"; n++) {
        await p.click(n % 2 ? "#opt1" : "#opt0");
        await tick(p, 2500);
      }
      await shot("02-fight");
      await tick(p, 31_000); // попытка отправки без сети
      const before = (await store.getStudent("kid-ABC234")).profile.coins;
      expect(before === 100, "без сети прогресс как-то дошёл до сервера");
      expect(
        await p.evaluate(() => localStorage.getItem("sb_dirty") === "true"),
        "без сети прогресс не помечен к отправке",
      );
      await ctx.unroute("**/api/**");
      const sent = p.waitForResponse((r) => r.url().endsWith("/api/me/progress") && r.request().method() === "PUT");
      await p.evaluate(() => window.dispatchEvent(new Event("online")));
      await sent;
      const after = (await store.getStudent("kid-ABC234")).profile;
      expect(after.coins > 100 && after.tot.correct > VETERAN.tot.correct, "после появления сети прогресс не дошёл");
    },
  },
  {
    // победа над боссом: сундук трясётся, открывается, монеты и вещь (Сила 99 убивает Кляксу с одного удара)
    name: "victory",
    kid: { name: "Тест", profile: { ...VETERAN, unlocked: 1, beaten: [0], up: { str: 99, hp: 0, time: 0, gold: 3 } } },
    run: async (p, shot) => {
      await enter(p);
      await tick(p, 1100);
      await p.click("#map .bcard[data-i='1']");
      await tick(p);
      await p.click("#btn-fight");
      await tick(p, 800);
      const dead = async () => (await p.locator("#boss-cv.shattered").count()) > 0;
      for (let i = 0; i < 8 && !(await dead()); i++) {
        await p.click("#opt0");
        for (let t = 0; t < 30 && !(await dead()); t++) await tick(p, 100);
      }
      await tick(p, 1300); // экран победы появляется через 1.1 с
      await shot("01-chest-shaking");
      await tick(p, 1000);
      await shot("02-chest-open");
    },
  },
  {
    // боссы: ответный удар, миньоны, напёрстки, пузыри, вторая форма, супер-удар и отбитый шар.
    // Кампания пройдена до Короля; Сила 120: удар 141 из 182 жизней Кактуса — сразу вторая форма.
    name: "bossfx",
    kid: {
      name: "Тест",
      profile: {
        ...VETERAN,
        rv: 3,
        unlocked: 36,
        beaten: Array.from({ length: 36 }, (_, i) => i),
        up: { ...VETERAN.up, str: 120 },
      },
    },
    run: async (p, shot) => {
      await enter(p);
      await tick(p, 1100);
      const has = async (sel) => (await p.locator(sel).count()) > 0;
      /** Тикать мелкими шагами, пока не появится sel (не дольше ms). */
      const until = async (sel, ms = 30000) => {
        for (let t = 0; t < ms && !(await has(sel)); t += 100) await tick(p, 100);
        if (!(await has(sel))) throw new Error(`не дождался ${sel}`);
      };
      const fight = async (i) => {
        if (await has("#s-game:not([hidden])")) await p.click("#btn-quit");
        await tick(p, 600);
        await p.click(`#map .bcard[data-i='${i}']`);
        await tick(p);
        await p.click("#btn-fight");
        await tick(p, 300);
      };
      /** Пока ждём подлянку, Math.random = 0.1: подлянка «с шансом» срабатывает всегда, прогон не зависит от порядка событий. */
      const luck = (on) =>
        p.evaluate((on) => {
          if (on) {
            window.__rnd = Math.random;
            Math.random = () => 0.1;
          } else if (window.__rnd) {
            Math.random = window.__rnd;
            delete window.__rnd;
          }
        }, on);
      // Ластик: миньоны садятся на кнопки; не отвечаем — по таймеру босс подбегает и кусает
      await luck(true);
      await fight(4);
      await until(".minion");
      await luck(false);
      await tick(p, 600);
      await shot("01-minions");
      await until("#feedback:has(u)");
      await tick(p, 240);
      await shot("02-attack-bite");
      // Медуза: пузыри и луч
      await luck(true);
      await fight(13);
      await until(".bubblecover");
      await luck(false);
      await tick(p, 500);
      await shot("03-bubbles");
      await until("#feedback:has(u)");
      await tick(p, 170);
      await shot("04-attack-zap");
      // Хамелеон: напёрстки посреди перемешивания
      await luck(true);
      await fight(20);
      await until(".cupcover");
      await luck(false);
      await tick(p, 700);
      await shot("05-cups");
      // Кактус: два щита, потом удар срезает жизни ниже трети — превращение
      await fight(6);
      // третий верный подряд — крит, он убил бы Кактуса сразу: перед ним ждём, пока выйдет время
      for (let n = 0, streak = 0; n < 15 && !(await has("#boss-wrap.form2")); n++) {
        if (streak === 2) {
          await until("#feedback:has(u)");
          streak = 0;
        } else {
          await p.click("#opt0");
          await tick(p, 100);
          streak = (await has("#feedback:has(u)")) ? 0 : streak + 1;
        }
        for (let t = 0; t < 26 && !(await has("#boss-wrap.form2")); t++) await tick(p, 100);
      }
      await until("#boss-wrap.form2", 3000);
      await tick(p, 200);
      await shot("06-second-form");
      // Мех Диктант: копит заряд, пока ты думаешь и ошибаешься; шар супер-удара отбивается нажатием
      await fight(32);
      await until(".orbhit", 60000);
      await tick(p, 500);
      await shot("07-super-orb");
      await p.click(".orbhit");
      await tick(p, 120);
      await shot("08-deflect");
    },
  },
  {
    // репетитор задал «по росту»: в одном бою новые слова выбором, знакомые — вписать целиком
    name: "grow",
    kid: GROW_KID,
    run: async (p, shot, { expect }) => {
      await enter(p);
      await tick(p, 1100);
      await shot("01-home");
      expect(await p.locator("#play-seg").isHidden(), "переключатель режима виден, хотя режим задал репетитор");
      await p.click("#btn-campaign");
      await tick(p);
      await shot("02-intro");
      await p.click("#btn-fight");
      await tick(p, 800);
      const modes = [];
      // Ралина падает с пятого удара: 3 выбором и 2 вписанных
      for (let n = 0; n < 5; n++) {
        const typing = await p.locator("#typer").isVisible();
        expect(typing !== (await p.locator("#opts").isVisible()), "видны и кнопки, и поле ввода");
        modes.push(typing ? "t" : "p");
        if (n === 0) await shot("03-pick");
        if (typing && modes.indexOf("t") === n) await shot("04-type");
        await answerTask(p);
        await tick(p, 2500);
      }
      expect(modes.join("") === "ppptt", `режимы вопросов: ${modes.join("")}, ждали ppptt`);
      await shot("05-victory");
    },
  },
  {
    // задание от Ралины: записка при входе, подарок, логово, монстр теряет сердечки и оживает
    name: "task",
    kid: { name: "Тест", profile: VETERAN, tasks: TASKS },
    run: async (p, shot, { expect }) => {
      await enter(p);
      await tick(p, 1100);
      expect(await p.locator("#task-note:not([hidden])").count(), "нет записки о новом задании");
      expect(!(await p.textContent("#note-body")).includes("на завтра"), "задание на завтра видно уже сегодня");
      await shot("01-note");
      await p.click("[data-gift='t-gift']");
      await tick(p, 600);
      await shot("02-note-gift");
      await p.click("#btn-note-later");
      await tick(p, 600);
      await shot("03-home-card");
      await p.click("[data-task='t-double']");
      await tick(p);
      await shot("04-lair");
      await p.click("#btn-task-go");
      await tick(p);
      await shot("05-intro");
      await p.click("#btn-fight");
      await tick(p, 800);
      await shot("06-monster");
      for (let n = 0; n < 4; n++) {
        await answerTask(p);
        await tick(p, 2500);
      }
      await shot("07-after-hits");
      await answerTask(p, false);
      await tick(p, 1200);
      await shot("08-monster-revived");
      await tick(p, 1500);
      await p.click("#btn-quit");
      await tick(p, 600);
      await p.click("[data-task='t-double']");
      await tick(p);
      await shot("09-lair-progress");
      const pr = (await p.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")))).tasks;
      expect(pr["t-double"]?.right === 4 && pr["t-gift"]?.done === "2026-10-15", "прогресс задания не сохранился");
      expect(!pr["t-later"], "задание на завтра уже начато");
    },
  },
  {
    // все монстры побеждены: Хранитель, победа с поздравлением, сундуком и медалью
    name: "task-guard",
    kid: {
      name: "Тест",
      profile: {
        ...VETERAN,
        tasks: {
          "t-double": {
            title: "Удвоенные согласные",
            hp: Object.fromEntries(TASK_WORDS.map((w) => [w.replace(/[()]/g, ""), 0])),
            wrong: { класс: 2, миллион: 1 },
            right: 21,
            guard: 0,
            seen: "2026-10-15",
          },
        },
      },
      tasks: TASKS.slice(0, 1),
    },
    run: async (p, shot, { expect }) => {
      await enter(p);
      await tick(p, 1100);
      await shot("01-home-guard");
      await p.click("[data-task='t-double']");
      await tick(p);
      await shot("02-lair-all-beaten");
      await p.click("#btn-task-go");
      await tick(p);
      await shot("03-guard-intro");
      await p.click("#btn-fight");
      await tick(p, 800);
      await shot("04-guard-fight");
      for (let n = 0; n < 5 && !(await p.locator("#boss-cv.shattered").count()); n++) {
        await answerTask(p);
        await tick(p, 2500);
      }
      await tick(p, 1300);
      await shot("05-task-done");
      await tick(p, 1000);
      await shot("06-task-chest");
      await p.click("#btn-task-home");
      await tick(p, 600);
      await shot("07-home-medal");
      await p.click("#btn-trophy");
      await tick(p);
      await shot("08-trophies-medal");
      const pr = (await p.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")))).tasks["t-double"];
      expect(pr?.done === "2026-10-15" && pr.medal === 1 && pr.guard === 1, "задание не засчитано после Хранителя");
    },
  },
  {
    // удары оружием и питомцами (эффекты pixelfx): у каждого кадр замаха, попадания и хвоста, потом крит.
    // Свои слова «о, не а», чтобы знать верную кнопку.
    name: "weapons",
    kid: {
      name: "Тест",
      profile: {
        ...VETERAN,
        owned: {
          ...VETERAN.owned,
          ...Object.fromEntries(
            [...WEAPONS, ...PETS, ...ACT2_WEAPONS.map((x) => x[1]), ...ACT2_PETS.map((x) => x[1])].map((w) => [w, 1]),
          ),
        },
      },
    },
    storage: { sb_settings: { words: "custom" }, sb_custom: "к(о/а)рова\nм(о/а)локо\nс(о/а)бака\nв(о/а)рона" },
    run: async (p, shot) => {
      await enter(p);
      await tick(p, 1100);
      const right = async () => {
        const opts = await p.locator("#opts .opt span").allTextContents();
        await p.click(`#opt${Math.max(0, opts.indexOf("о"))}`);
      };
      const equip = async (slot, id) => {
        await p.click("#btn-shop");
        await tick(p);
        await p.click(`#tabs .tab[data-s="${slot}"]`);
        await tick(p);
        await p.click(`[data-eq="${id}"]`);
        await tick(p);
        await p.click("#btn-shop-back");
        await tick(p);
      };
      /** Бой с первым боссом, верный ответ и кадры через times мс (от предыдущего кадра). */
      const hit = async (name, times) => {
        await p.click("#map .bcard[data-i='0']");
        await tick(p);
        await p.click("#btn-fight");
        await tick(p, 800);
        await right();
        for (let i = 0; i < times.length; i++) {
          await tick(p, times[i]);
          await shot(`${name}-${i + 1}`);
        }
      };
      const quit = async () => {
        await tick(p, 2000);
        await p.click("#btn-quit");
        await tick(p, 600);
      };
      await equip("pet", "nopet");
      for (const w of WEAPONS) {
        await equip("weapon", w);
        await hit(w, [260, 120, 250]);
        if (w === "pencil") {
          // третий верный подряд — крит
          for (let i = 0; i < 2; i++) {
            await tick(p, 2000);
            await right();
          }
          await tick(p, 330);
          await shot("crit");
        }
        await quit();
      }
      for (const [tab, w] of ACT2_WEAPONS) {
        await equip(tab, w);
        await hit(w, [260, 120, 250]);
        await quit();
      }
      await equip("weapon", "pencil");
      for (const pet of PETS) {
        await equip("pet", pet);
        await hit(`pet-${pet}`, [550, 200, 250]);
        await quit();
      }
      for (const [tab, pet] of ACT2_PETS) {
        await equip(tab, pet);
        await hit(`pet-${pet}`, [550, 200, 250]);
        await quit();
      }
    },
  },
  {
    // середина: Тень Короля открыла вещи 10–15 этажей, наборы на герое, питомец-легенда
    name: "sasha",
    kid: { name: "Саша", code: "SAS234", profile: SASHA },
    run: (p, shot, o) => sashaScreens(p, shot, o),
  },
  {
    name: "sasha-small",
    kid: { name: "Саша", code: "SAS234", profile: SASHA },
    viewport: { width: 360, height: 640 },
    run: (p, shot, o) => sashaScreens(p, shot, o, false),
  },
  {
    // первая победа над Кактусом Колючкой: выпадает яйцо, на главной оно греется (Сила 99 — с одного удара)
    name: "egg",
    kid: {
      name: "Тест",
      settings: HATCH_KID.settings,
      profile: {
        ...HATCH_KID.profile,
        unlocked: 6,
        beaten: [0, 1, 2, 3, 4, 5],
        eggs: {},
        petXp: { cat: 30 },
        up: { str: 99, hp: 0, time: 0, gold: 0 },
      },
    },
    run: async (p, shot, { expect }) => {
      await enter(p);
      await tick(p, 1100);
      await p.click("#map .bcard[data-i='6']");
      await tick(p);
      await p.click("#btn-fight");
      await tick(p, 800);
      const dead = async () => (await p.locator("#boss-cv.shattered").count()) > 0;
      for (let i = 0; i < 8 && !(await dead()); i++) {
        await answerTask(p);
        for (let t = 0; t < 30 && !(await dead()); t++) await tick(p, 100);
      }
      await tick(p, 1300);
      await p.locator(".eggdrop").scrollIntoViewIfNeeded();
      await shot("01-victory-egg");
      expect(await p.locator("#boss-over .eggdrop canvas").count(), "на экране победы нет яйца");
      await p.click("#btn-quit");
      await tick(p, 1100);
      await shot("02-home-egg");
      expect((await p.textContent("#home-grow")).includes("0 из 50"), "на главной нет яйца 0 из 50");
    },
  },
  {
    // яйцо 49/50 и Оскар 499/500: верный ответ — «Яйцо треснуло!» и «Взрослый», на главной вылупление;
    // Кактусёнок в бою колет босса, который ударил героя
    name: "hatch",
    kid: HATCH_KID,
    run: async (p, shot, { expect }) => {
      await enter(p);
      await tick(p, 1100);
      await shot("01-home");
      await p.click("#btn-campaign");
      await tick(p);
      await p.click("#btn-fight");
      await tick(p, 800);
      await answerTask(p, true);
      await tick(p, 1500);
      await shot("02-fight-grow");
      await p.click("#btn-quit");
      await tick(p, 1200);
      expect(await p.locator("#hatch:not([hidden])").count(), "не открылось окно вылупления");
      await shot("03-hatch-egg");
      await p.click("#btn-hatch");
      await tick(p, 700);
      await shot("04-hatched");
      await p.click("#btn-hatch-wear");
      await tick(p, 600);
      await shot("05-home-cactus");
      const prof = await p.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")));
      expect(
        prof.owned.cactuspet === 1 && !("cactuspet" in prof.eggs) && prof.equip.pet === "cactuspet",
        "Кактусёнок не вылупился",
      );
      expect(prof.petXp.cat === 500, `Оскар: ${prof.petXp.cat} ответов вместо 500`);
      await p.click("#btn-shop");
      await tick(p);
      await p.click('#tabs .tab[data-s="pet"]');
      await tick(p);
      await shot("06-shop-pet");
      await p.click("#btn-shop-back");
      await p.click("#btn-campaign");
      await tick(p);
      await p.click("#btn-fight");
      await tick(p, 800);
      await answerTask(p, false);
      await tick(p, 1300);
      await shot("07-prick");
    },
  },
  // Акт 2: Тень → «Акт 1 пройден» → комикс → мир 1; Караван и Самум пальцем, мышью и клавиатурой, в обоих режимах
  { name: "act2", kid: ACT2_KID, storage: ACT2_STORAGE, run: act2 },
  { name: "shop-act2", kid: SHOP2_KID, storage: ACT2_STORAGE, run: shopAct2 },
  {
    name: "supers",
    kid: {
      ...SHOP2_KID,
      profile: {
        ...SHOP2_KID.profile,
        owned: { ...SHOP2_KID.profile.owned, ...Object.fromEntries(ACT2_WEAPONS.map(([, w]) => [w, 1])) },
      },
    },
    storage: ACT2_STORAGE,
    run: supers,
  },
  {
    name: "shop-act2-small",
    kid: SHOP2_KID,
    storage: ACT2_STORAGE,
    viewport: { width: 360, height: 640 },
    run: (p, shot, o) => shopAct2(p, shot, o, false),
  },
  // Сфинкс: Экзамен (печати, прощение в «Пишу сам»), Золотой Сфинкс, победа; все боссы мира 1 крупно
  { name: "act2-sphinx", kid: ACT2_KID_W1, storage: ACT2_STORAGE, run: act2Sphinx },
  // Акт 2 на маленьком телефоне и на большом экране: карта миров, Караван, Самум, Сфинкс
  {
    name: "act2-small",
    kid: ACT2_KID_W1,
    storage: ACT2_STORAGE,
    viewport: { width: 360, height: 640 },
    run: act2Glance,
  },
  {
    name: "act2-desktop",
    kid: ACT2_KID_W1,
    storage: ACT2_STORAGE,
    viewport: { width: 1440, height: 900 },
    run: act2Glance,
  },
  // мир 2: Мартышка и Сонная песенка пальцем, мышью и клавиатурой, в обоих режимах; Бой без часов; Змей и Дуэт
  { name: "act2-w2", kid: ACT2_KID_W2, storage: ACT2_STORAGE, run: act2W2 },
  // мир 3: Фонарик и Самоцветы, Комбо-щит, Дуэт Истуканов, Бур с двумя формами
  { name: "act2-w3", kid: ACT2_KID_W3, storage: ACT2_STORAGE, run: act2W3 },
  // миры 2–3 на маленьком телефоне и на большом экране
  {
    name: "act2-w23-small",
    kid: ACT2_KID_W3,
    storage: ACT2_STORAGE,
    viewport: { width: 360, height: 640 },
    run: act2W23Glance,
  },
  {
    name: "act2-w23-desktop",
    kid: ACT2_KID_W3,
    storage: ACT2_STORAGE,
    viewport: { width: 1440, height: 900 },
    run: act2W23Glance,
  },
  // Акт 2, мир 4 «Неон-город»: Взлом, Лагалка, Третья буква, Вирус Автозамена с двумя формами; боссы крупно
  { name: "act2-w4", kid: ACT2_KID_W4, storage: ACT2_STORAGE, run: act2W4 },
  // мир 5 «Чернильная Бездна»: Обжора, Печать, Матрёшка, Канат, Император (формы, Третья буква), конец Акта 2
  { name: "act2-w5", kid: ACT2_KID_W5, storage: ACT2_STORAGE, run: act2W5 },
  // миры 4–5 на маленьком телефоне и на большом экране
  {
    name: "act2-w45-small",
    kid: ACT2_KID_W5,
    storage: ACT2_STORAGE,
    viewport: { width: 360, height: 640 },
    run: act2W45Glance,
  },
  {
    name: "act2-w45-desktop",
    kid: ACT2_KID_W5,
    storage: ACT2_STORAGE,
    viewport: { width: 1440, height: 900 },
    run: act2W45Glance,
  },
  // маленький телефон (iPhone SE и узкие Android): всё должно влезать по ширине
  { name: "small", kid: { name: "Тест", profile: VETERAN }, viewport: { width: 360, height: 640 }, run: bigScreens },
  { name: "tablet", kid: { name: "Тест", profile: VETERAN }, viewport: { width: 820, height: 1180 }, run: bigScreens },
  { name: "laptop", kid: { name: "Тест", profile: VETERAN }, viewport: { width: 1024, height: 768 }, run: bigScreens },
  { name: "desktop", kid: { name: "Тест", profile: VETERAN }, viewport: { width: 1440, height: 900 }, run: bigScreens },
  // темы: репетитор включает в кабинете, в бою вопросы всех тем выбором и вводом, тренировка по правилу, трудные с темой
  { name: "topics", kid: TOPICS_KID, run: topicsRun },
  // Путь героя: середина октября, ступень 14 и две награды ждут (сундук и монеты), бой с новой ступенью, 30-я ступень
  // и вещь месяца (на главной, в лавке — замки других месяцев), смена месяца с автовыдачей. Функции — в конце файла.
  {
    name: "path",
    kid: pathKid({ m: "2026-10", pts: 448, got: [...pathSteps(1, 9), 11, 12, 13] }, "ABC234"),
    storage: ACT2_STORAGE,
    run: pathRun,
  },
  // Арена: гость видит «войди по коду», Маша входит — награда за босса прошлой недели, босс недели с вкладами,
  // дуэль с призраком Саши (удар призрака, победа, реванш и поражение), 360 px, кабинет: строка и переключатель
  { name: "arena", storage: ARENA_GUEST, run: arena },
  // пробуждение оружия: ★3 загорается в бою, звёзды в лавке и на главной, ★5 с супер-ударом, шкала гаснет на ошибке
  { name: "awaken", kid: AWAKEN_KID, storage: ACT2_STORAGE, run: awaken },
  // эволюция питомцев: Котик 499/500 превращается в бою, ульта пальцем; имя; Мини-дракон вырос без сцены —
  // превращение окном на главной, в бою становится легендой, ульта клавишей U; все питомцы на всех ступенях крупно
  { name: "pets", kid: PETS_KID, run: petsScenario },
];

const tick = (p, ms = 400) => p.clock.runFor(ms);

const errors = [];
const browser = await chromium.launch({ args: ["--disable-lcd-text", "--disable-gpu"] });

/**
 * Новая вкладка с фиксированными временем и случайностью и заранее заданным localStorage (только на
 * адресе url: на другие адреса, куда уходит страница переезда, он не кладётся). setup(ctx) — до загрузки.
 */
async function openPage(label, url, storage = {}, viewport = { width: 390, height: 844 }, setup = async () => {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, locale: "ru-RU" });
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, cachedFonts);
  await setup(ctx);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`[${label}] ${e.message}`));
  p.on("console", (m) => {
    // браузер пишет в консоль любой ответ 4xx; в online-сценарии они ожидаемы (неверный код),
    // в offline — оборванные запросы к API
    const expected =
      (label.startsWith("online") && /Failed to load resource: .* (404|409)/.test(m.text())) ||
      // код домашки: неверный код (403) и оборванный запрос без сети
      (label.startsWith("homework") && /Failed to load resource: .* (403|429)|net::ERR_FAILED/.test(m.text())) ||
      (label === "offline" && /Failed to load resource: net::ERR_FAILED/.test(m.text()));
    // шрифты Google — внешняя сеть: их сбой не ошибка игры (адрес у такой ошибки только в location)
    const fonts = /fonts\.g/.test(m.text() + " " + (m.location()?.url || ""));
    if (m.type() === "error" && !expected && !fonts) errors.push(`[${label}] console: ${m.text()}`);
  });
  await p.clock.install({ time: NOW });
  await p.clock.pauseAt(new Date(NOW.getTime() + 1000)); // время идёт только через tick()
  await p.addInitScript(
    ([storage, origin]) => {
      let a = 12345;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      if (location.origin === origin && !sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        localStorage.clear();
        for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, JSON.stringify(v));
      }
    },
    [storage, new URL(url).origin],
  );
  await p.goto(url);
  await loadFonts(p);
  const shot = async (name, mask = [], opts = {}) =>
    p.screenshot({
      ...opts,
      path: path.join(outDir, `${label}-${name}.png`),
      animations: "disabled",
      // полоска таймера идёт по реальным кадрам rAF, её край дрожит на 1px
      mask: [p.locator("#rage-fill").locator(".."), ...mask.map((m) => p.locator(m))],
    });
  const dump = async (file) => {
    const ls = await p.evaluate(() =>
      Object.fromEntries(
        Object.keys(localStorage)
          .sort()
          .map((k) => [k, JSON.parse(localStorage.getItem(k))]),
      ),
    );
    fs.writeFileSync(path.join(outDir, `${file}-storage.json`), JSON.stringify(ls, stableTimes, 2));
    return ls;
  };
  return { ctx, p, shot, dump };
}

// ONLY=task,online npm run check — только эти сценарии (при отладке)
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const wanted = (name) => !ONLY || ONLY.includes(name);
for (const sc of SCENARIOS.filter((sc) => wanted(sc.name))) {
  const game = await site();
  const expect = (cond, what) => cond || errors.push(`[${sc.name}] ${what}`);
  const storage = { ...(sc.kid ? await addKid(game.store, sc.kid) : {}), ...sc.storage };
  // старый адрес — отдельный сайт (другой origin, свой localStorage); адрес облака отдаёт наш сайт с API
  const old = sc.moved ? await serve(DIST) : null;
  const url = old ? old.base + "moved.html" : game.base + path.basename(page_);
  const { ctx, p, shot, dump } = await openPage(sc.name, url, storage, sc.viewport, async (ctx) => {
    await ctx.route(GAME_URL + "**", async (route) => {
      const u = new URL(route.request().url());
      await route.fulfill({ response: await route.fetch({ url: game.base + u.pathname.slice(1) + u.search }) });
    });
    if (sc.offline) await ctx.route("**/api/**", (route) => route.abort("failed"));
  });
  try {
    await sc.run(p, shot, { ctx, store: game.store, expect, name: sc.name });
  } catch (e) {
    errors.push(`[${sc.name}] шаг упал: ${e.message.split("\n")[0]}`);
    await shot("FAILED");
  }
  await dump(sc.name);
  await ctx.close();
  game.server.close();
  old?.server.close();
}

// ---------- online: репетитор заводит ученика, ученик входит по коду, прогресс и настройки ходят через API ----------
const ran =
  SCENARIOS.filter((sc) => wanted(sc.name)).length + (wanted("online") ? 1 : 0) + (wanted("homework") ? 1 : 0);
if (wanted("online")) {
  const online = await site(),
    store = online.store;
  const expect = (cond, what) => cond || errors.push(`[online] ${what}`);
  const wide = { width: 1024, height: 900 };
  const tutor = await openPage("online-tutor", online.base + "tutor.html", {}, wide);
  const kid = await openPage("online-kid", online.base + "index.html");
  const progress = (pg) =>
    pg.waitForResponse((r) => r.url().endsWith("/api/me/progress") && r.request().method() === "PUT");
  try {
    const t = tutor.p,
      k = kid.p;
    await tutor.shot("01-login");
    await t.fill("#pass", "secret");
    await t.click("#login button[type=submit]");
    await t.waitForSelector("#add-name");
    await tutor.shot("02-empty");
    // первый вход паролем администратора → учитель задаёт себе свой пароль и дальше входит им
    await t.click('a[href="#/account"]');
    await t.waitForSelector("#pw");
    await tutor.shot("02b-account");
    await t.fill("#pw-cur", "secret");
    await t.fill("#pw-new", "ralina-2026");
    await t.fill("#pw-rep", "ralina-2026");
    await t.click("#pw button[type=submit]");
    await t.waitForSelector("#pw-msg.okm");
    await tutor.shot("02c-password-saved");
    await t.goto(online.base + "tutor.html#/");
    await t.waitForSelector("#logout");
    await t.click("#logout");
    await t.waitForSelector("#pass");
    await t.fill("#pass", "ralina-2026");
    await t.click("#login button[type=submit]");
    await t.waitForSelector("#add-name");
    expect(
      (
        await t.evaluate(() =>
          fetch("api/tutor/me", { headers: { authorization: "Bearer " + localStorage.getItem("tutor_token") } }).then(
            (r) => r.json(),
          ),
        )
      ).who === "tutor",
      "учитель не вошёл своим паролем",
    );
    await t.fill("#add-name", "Маша");
    await t.click("#add button[type=submit]");
    await t.waitForSelector("#code");
    const code = (await t.textContent("#code")).trim();
    await fixCode(t);
    await tutor.shot("03-new-student");

    await tick(k, 1500);
    await k.click("#title-press");
    await tick(k, 400);
    await kid.shot("01-title");
    await k.click("#btn-login-close");
    await k.click("#btn-title-play");
    await tick(k);
    await kid.shot("02-join");
    await k.fill("#join-in", "нет такого");
    await k.click("#join-form button[type=submit]");
    await k.waitForSelector("#join-msg.err");
    await kid.shot("03-join-wrong");
    await k.fill("#join-in", code.toLowerCase());
    const firstPush = progress(k);
    await k.click("#join-form button[type=submit]");
    await firstPush;
    await k.waitForSelector("#s-story:not([hidden])");
    await tick(k, 500);
    await kid.shot("04-story");
    await storyThrough(k);
    await tick(k, 1500);
    await kid.shot("05-home");
    await k.click("#btn-campaign");
    await tick(k);
    await k.click("#btn-fight");
    await tick(k, 800);
    for (const opt of ["#opt0", "#opt1", "#opt0"]) {
      await k.click(opt);
      await tick(k, 2500);
    }
    // вышел из боя: бой с ответами записан в журнал (Profile.hist) и уходит учителю
    await k.click("#btn-quit");
    await tick(k, 600);
    const battlePush = progress(k);
    await tick(k, 30_000);
    await battlePush;
    const kidLog = (await k.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")))).hist;
    expect(kidLog?.length === 1 && kidLog[0].a.length === 3 && kidLog[0].w === 0, "бой не записан в журнал");
    // слова с ошибками в этом бою: их кабинет выделяет в истории
    const kidMiss = (kidLog?.[0]?.a ?? []).filter(([, v]) => v === 0);
    const rec = (await store.listStudents())[0];
    expect(rec?.profile?.name === "Маша", "на сервере нет профиля Маши");
    expect((rec?.profile?.tot?.correct ?? 0) + Object.keys(rec?.stats ?? {}).length > 0, "на сервер не дошли ответы");

    await t.goto(online.base + "tutor.html#/");
    await t.waitForSelector(".scard");
    await tutor.shot("04-list");
    await t.click(".scard");
    await t.waitForSelector(".ttabs");
    await tutor.shot("05-student");
    // история: только что сыгранный бой с его словами
    await t.click('.ttab[href$="/history"]');
    await t.waitForSelector(".hcal");
    await tutor.shot("05a-history");
    const histText = await t.textContent(".hlist");
    expect(
      (await t.locator(".hb").count()) === 1 && kidMiss.length && kidMiss.every(([w]) => histText.includes(w)),
      "в истории кабинета нет только что сыгранного боя",
    );
    // задания: одно сразу (свои слова и слово из поиска по словарю), второе — с завтра
    await t.click('.ttab[href$="/tasks"]');
    await t.waitForSelector("#tform");
    await t.fill("#t-title", "Удвоенные согласные");
    await t.fill("#t-words", "кла(сс)\nгру(пп)а");
    await t.fill("#t-find", "бер");
    await t.waitForSelector("#t-suggest [data-raw]");
    await tutor.shot("05b-task-form");
    await t.click("#t-suggest [data-raw]");
    await t.click("#t-texts > summary");
    await t.fill("#t-note", "Читай слово целиком!");
    await t.click("#t-save");
    await t.waitForSelector(".tcard-t");
    // задания уже есть — конструктор спрятан за кнопкой
    expect(await t.locator("#tform").isHidden(), "конструктор задания не свернулся после сохранения");
    await t.click("#t-new");
    await t.fill("#t-title", "Словарные на завтра");
    await t.fill("#t-words", "м(о)локо");
    await t.click('[name="t-when"][value="date"]');
    await t.click("#t-save");
    await t.waitForFunction(() => document.querySelectorAll(".tcard-t").length === 2);
    await tutor.shot("05c-tasks");
    const tasks = (await store.listStudents())[0].tasks;
    expect(
      tasks.length === 2 && tasks[0].words.length === 3 && tasks[1].from === "2026-10-16",
      "задания из конструктора не дошли до сервера",
    );
    await t.click('.ttab[href$="/settings"]');
    await t.waitForSelector("#settings");
    // настройки — свёрнутые разделы с текущим значением в заголовке
    await tutor.shot("06a-settings-folded");
    const sect = (id) => openSect(t, id);
    await sect("words");
    await t.click('label.mode:has(input[value="custom"])');
    // свои слова с подсказками репетитора: ученик увидит подсказку после ошибки
    await sect("custom");
    await t.fill("#custom", KID_CUSTOM + "\nбез скобок");
    expect((await t.textContent("#custom-bad")).includes("без скобок"), "свои слова: нет живой проверки строк");
    await t.click("#custom-preview summary");
    expect(
      (await t.textContent("#custom-preview")).includes("не «а»") && (await t.textContent("#sv-custom")) === "2 слова",
      "свои слова: нет предпросмотра ловушек или счётчика в заголовке",
    );
    await tutor.shot("06b-settings-custom");
    await t.fill("#custom", KID_CUSTOM);
    await sect("lim");
    await t.fill('[name="lim-min"]', "30");
    await sect("answer");
    await t.click('label.mode:has(input[name="answer"][value="grow"])');
    // несохранённое: первый уход со вкладки останавливается и объясняет почему
    await t.click('.ttab[href$="/history"]');
    await t.waitForSelector("#set-msg.err");
    expect(
      (await t.locator("#settings").count()) === 1 && (await t.evaluate(() => location.hash)).endsWith("/settings"),
      "несохранённые настройки: вкладка сменилась без предупреждения",
    );
    await t.click("#settings button[type=submit]");
    await t.waitForSelector("#set-msg.okm");
    await tutor.shot("06-settings-saved");
    expect((await store.listStudents())[0].settings.answer === "grow", "режим ответа «по росту» не дошёл до сервера");

    const pulled = k.waitForResponse((r) => r.url().endsWith("/api/me"));
    await k.reload();
    await pulled;
    await loadFonts(k);
    await enter(k);
    await tick(k, 1100);
    await kid.shot("06-note");
    expect(!(await k.textContent("#note-body")).includes("на завтра"), "задание на завтра видно уже сегодня");
    await k.click("#note-body [data-lair]");
    await tick(k);
    await kid.shot("07-lair");
    await k.click("#btn-task-go");
    await tick(k);
    await k.click("#btn-fight");
    await tick(k, 800);
    // «по росту»: слова задания новые — первое слово выбором буквы
    expect(
      (await k.locator("#opts").isVisible()) && (await k.locator("#typer").isHidden()),
      "«по росту»: новое слово не выбором буквы",
    );
    for (let n = 0; n < 3; n++) {
      await answerTask(k);
      await tick(k, 2500);
    }
    await kid.shot("08-lair-fight");
    const taskPush = progress(k);
    await tick(k, 30_000);
    await taskPush;
    await k.click("#btn-quit");
    await tick(k, 600);
    await kid.shot("09-home-after-settings");
    expect(
      (await k.locator("#play-seg").isHidden()) && (await k.textContent("#play-note")).includes("знакомое"),
      "«по росту»: на главной переключатель вместо строки от учителя",
    );
    await t.click('.ttab[href$="/tasks"]');
    await t.waitForSelector(".tcard-t");
    await tutor.shot("07-task-progress");
    expect(
      (await t.textContent(".tcard-t:last-child .tstate")).startsWith("в процессе"),
      "в кабинете нет статуса задания",
    );
    // вход по коду и имя — раздел настроек; старый адрес вкладки «Вход» открывает его сразу
    await t.goto(online.base + "tutor.html#/s/" + (await store.listStudents())[0].id + "/login");
    await t.waitForSelector("#copy");
    await fixCode(t);
    await tutor.shot("08-login-tab");
    await t.goto(online.base + "tutor.html#/");
    await t.waitForSelector(".scard");
    await tutor.shot("09-list-task");
    const ls = await kid.dump("online-kid");
    expect(ls.sb_settings?.words === "custom", "ученик не получил режим слов от репетитора");
    expect(ls.sb_settings?.lim?.min === 30, "ученик не получил лимит минут");
    expect(ls.sb_custom === KID_CUSTOM, "ученик не получил свои слова репетитора");
    expect(ls.sb_settings?.answer === "grow", "ученик не получил режим ответа «по росту»");
    const { code: _c, id: _i, ...stable } = (await store.listStudents())[0];
    fs.writeFileSync(path.join(outDir, "online-server.json"), JSON.stringify(stable, stableTimes, 2));
    // id заданий случайные: заменяем на порядковые, чтобы прогоны сравнивались побайтно
    for (const f of ["online-server.json", "online-kid-storage.json"]) {
      let text = fs.readFileSync(path.join(outDir, f), "utf8");
      stable.tasks.forEach((x, i) => (text = text.replaceAll(x.id, `task-${i + 1}`)));
      fs.writeFileSync(path.join(outDir, f), text);
    }
    // репетитор ставит «Только пишет сам»: в бою сразу поле ввода
    await t.click(".scard");
    await t.waitForSelector(".ttabs");
    await t.click('.ttab[href$="/settings"]');
    await t.waitForSelector("#settings");
    // раскрытые разделы кабинет помнит: «Как отвечает» раскрыт с прошлого раза
    expect(
      await t.evaluate(() => document.querySelector('.sect[data-sect="answer"]').open),
      "кабинет не запомнил раскрытый раздел настроек",
    );
    await openSect(t, "answer");
    await t.click('label.mode:has(input[name="answer"][value="type"])');
    await t.click("#settings button[type=submit]");
    await t.waitForSelector("#set-msg.okm");
    await tutor.shot("10-answer-type");
    const pulled2 = k.waitForResponse((r) => r.url().endsWith("/api/me"));
    await k.reload();
    await pulled2;
    await loadFonts(k);
    await enter(k);
    await tick(k, 1100);
    await kid.shot("09b-home-type");
    await k.click("#btn-campaign");
    await tick(k);
    await k.click("#btn-fight");
    await tick(k, 800);
    await kid.shot("09c-type-fight");
    expect(
      (await k.locator("#typer").isVisible()) && (await k.locator("#opts").isHidden()),
      "«только пишет сам»: в бою нет поля ввода",
    );
    // подсказки до ответа нет, после ошибки — под правильным словом
    expect(await k.locator("#feedback .fb-hint").isHidden(), "подсказка видна до ответа");
    await k.fill("#type-in", "мелоко");
    await k.click("#type-go");
    await tick(k, 1200);
    await kid.shot("09d-type-hint");
    expect(
      /Подсказка: (корова мычит|у собаки)/.test((await k.textContent("#feedback .fb-hint")) || ""),
      "после ошибки нет подсказки репетитора",
    );
    await k.click("#btn-quit");
    await tick(k, 600);
    // учитель дала поиграть со своего телефона: ученик выходит, на устройстве никого, прогресс у учителя
    await k.click("#btn-prefs");
    await tick(k);
    await kid.shot("10-prefs-logout");
    await k.click("#btn-logout");
    await kid.shot("11-logout-confirm");
    const reloaded = k.waitForEvent("load");
    await k.click("#btn-logout");
    await reloaded;
    await loadFonts(k);
    await enter(k);
    await kid.shot("12-after-logout");
    expect(
      (await k.locator("#login:not([hidden])").count()) && (await k.locator("#login-hero").isHidden()),
      "после выхода не спросили «Кто играет?» или на устройстве остался герой",
    );
    const out = await kid.dump("online-kid-logout");
    expect(
      !out.sb_token &&
        !out.sb_tasks.length &&
        out.sb2_profile.xp === 0 &&
        out.sb_settings.words === "auto" &&
        !out.sb_settings.answer,
      "после выхода на устройстве остались данные ученика",
    );
    expect(((await store.listStudents())[0].profile?.xp ?? 0) > 0, "после выхода прогресс пропал с сервера");
    // ученик с журналом за 12 недель: неделя в списке (дни, минуты, ввод, выучено и забыто), три списка слов
    // и «Слова на занятие» в обзоре, заполненный календарь и бои по дням
    await addKid(store, {
      name: "Тест",
      code: "VET234",
      profile: { ...VETERAN, ...VETERAN_LOG },
      stats: VETERAN_STATS,
      settings: { words: "a", customWords: VETERAN_CUSTOM },
    });
    await t.goto(online.base + "tutor.html#/");
    await t.waitForFunction(() => document.querySelectorAll(".scard").length === 2);
    await tutor.shot("11-list-week");
    expect(
      (await t.textContent('.scard[data-id="kid-VET234"] .wk')).includes("4 дн · 34 мин · ввод") &&
        (await t.textContent('.scard[data-id="kid-VET234"] .wk .sc-s')).includes("забыто 2"),
      "в списке нет недели ученика",
    );
    // «сначала важное»: ученик с пометкой («забывает») выше, хотя по имени он второй; «По имени» возвращает порядок
    const order = () => t.locator(".scard .sc-name b").allTextContents();
    expect(
      (await order()).join() === "Тест,Маша" &&
        (await t.textContent('.scard[data-id="kid-VET234"] .sc-flags')).includes("забывает 3 слова"),
      "список: нет пометки «забывает» или ученик с пометкой не наверху",
    );
    await t.click('[data-sort="name"]');
    await t.waitForFunction(() => document.querySelector(".scard .sc-name b")?.textContent === "Маша");
    await t.click('[data-sort="care"]');
    await t.waitForFunction(() => document.querySelector(".scard .sc-name b")?.textContent === "Тест");
    await t.click('.scard[data-id="kid-VET234"]');
    await t.waitForSelector(".ttabs");
    await tutor.shot("12-overview-week", [], { fullPage: true });
    expect((await t.textContent(".wstats")).includes("4 из 7"), "в обзоре нет недели плитками");
    // отчёт родителям: готовый текст, копируется
    await tutor.ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    await t.click("#parent-open");
    await tutor.shot("12a-parent-report");
    await t.click("#parent-copy");
    await t.waitForSelector("#parent-msg.okm");
    const parentText = await t.evaluate(() => navigator.clipboard.readText());
    expect(
      parentText.startsWith("Тест: неделя в игре") &&
        parentText.includes("Дней с игрой: 4 из 7, всего 34 минуты.") &&
        parentText.includes("Над чем работаем: ворона"),
      `отчёт родителям: ${parentText}`,
    );
    await t.click("#parent-close");
    // «Трудные» — только ещё не выученные; длинный список показывает начало
    expect(
      (await t.locator('.wlist[data-list="hard"] tbody tr:visible').count()) === 9 &&
        (await t.textContent('.wtab[data-list="hard"]')).includes("9"),
      "«Трудные»: не все 9 слов (хвост из одной строки прятать незачем)",
    );
    const wtab = async (k) => {
      await t.click(`.wtab[data-list="${k}"]`);
      return (await t.locator(`.wlist[data-list="${k}"]`).textContent()) || "";
    };
    const forgetText = await wtab("forget");
    await tutor.shot("12b-words-forget");
    expect(
      ["пальто", "тетрадь", "сапоги"].every((w) => forgetText.includes(w)) && !forgetText.includes("ученик"),
      "«Забывает»: не те слова",
    );
    await wtab("unseen");
    await tutor.shot("12c-words-unseen");
    const unseenShown = await t.locator(".wchip:visible").count();
    await t.click('.wlist[data-list="unseen"] .more');
    expect(
      unseenShown === 30 && (await t.locator(".wchip:visible").count()) > 30,
      "«Не видел»: не 30 слов сразу или «Показать все» не работает",
    );
    await t.click(".wchip:visible >> nth=0");
    await t.click("#give");
    await t.waitForSelector("#tform");
    expect((await t.inputValue("#t-words")).split("\n").length === 1, "«Дать заданием» из «Не видел» не сработало");
    await t.click('.ttab[href="#/s/kid-VET234"]');
    await t.waitForSelector("#lesson-open");
    await t.click("#lesson-open");
    await t.waitForSelector("#lesson:not([hidden])");
    await tutor.shot("12d-lesson", [], { fullPage: true });
    const gaps = await t.locator(".lesson-t td.lgap").allTextContents();
    expect(
      gaps.length === 10 && gaps[0] === "в_рона" && (await t.textContent(".lesson-t")).includes("кар-кар"),
      `«Слова на занятие»: ${gaps.join(", ")}`,
    );
    await t.click("#lesson-copy");
    await t.waitForSelector("#lesson-msg.okm");
    const copied = await t.evaluate(() => navigator.clipboard.readText());
    expect(
      copied.startsWith("Слова на занятие (Тест)\n1. в_рона") && copied.includes("Ответы\n1. ворона — ворона каркает"),
      "скопирован не тот текст",
    );
    await t.click("#lesson-give");
    await t.waitForSelector("#tform");
    expect((await t.inputValue("#t-words")).split("\n").length === 10, "«Слова на занятие» не дошли до конструктора");
    // то же задание — сразу второму ученику
    await t.fill("#t-title", "Работа над ошибками");
    await t.click("#t-others > summary");
    await t.click('#t-others-list label:has-text("Маша")');
    await tutor.shot("12e-task-others", [], { fullPage: true });
    await t.click("#t-save");
    await t.waitForSelector("#t-flash.okm");
    await tutor.shot("12f-task-given");
    const given = await store.listStudents();
    expect(
      given.every((x) => x.tasks?.some((y) => y.title === "Работа над ошибками" && y.words.length === 10)),
      "задание не дошло до обоих учеников",
    );
    // «Повторить»: конструктор с теми же словами, но как новое задание
    await t.click("[data-again]");
    expect(
      (await t.inputValue("#t-title")) === "Работа над ошибками" && (await t.textContent("#t-save")) === "Задать",
      "«Повторить» не открыл конструктор с копией задания",
    );
    await t.click("#t-cancel");
    await t.goto(online.base + "tutor.html#/s/kid-VET234");
    await t.waitForSelector(".ttabs");
    await t.setViewportSize({ width: 390, height: 844 });
    await t.click(".thero > summary");
    await t.locator("#thero-cv").scrollIntoViewIfNeeded();
    await t.waitForTimeout(400);
    expect(await t.locator(".thero[open] #thero-cv").count(), "в блоке «Герой» нет аватарки");
    expect((await t.textContent(".thero")).includes("Оружие"), "блок «Герой» не раскрылся");
    await tutor.shot("15-hero", [], { fullPage: true });
    await t.setViewportSize(wide);
    await t.click('.ttab[href$="/history"]');
    await t.waitForSelector(".hcal");
    await tutor.shot("13-history", [], { fullPage: true });
    await t.setViewportSize({ width: 390, height: 844 });
    await tutor.shot("14-history-phone", [], { fullPage: true });
    expect(
      (await t.locator(".hcal-g .hc:not(.h0):not(.future)").count()) > 30 &&
        (await t.locator(".hday").count()) === 4 &&
        (await t.locator(".hday[open]").count()) === 2 &&
        (await t.locator(".hword.good").count()) === 4,
      "история прокачанного ученика неполная",
    );
    // кабинет на телефоне: обзор со списками слов и «Слова на занятие», список учеников с неделей
    await t.click('.ttab[href="#/s/kid-VET234"]');
    await t.waitForSelector("#lesson-open");
    await t.click("#lesson-open");
    await t.waitForSelector("#lesson:not([hidden])");
    await tutor.shot("15-overview-phone", [], { fullPage: true });
    await t.click('.ttab[href$="/tasks"]');
    await t.waitForSelector(".tcard-t");
    await tutor.shot("15b-tasks-phone", [], { fullPage: true });
    await t.click('.ttab[href$="/settings"]');
    await t.waitForSelector("#settings");
    await openSect(t, "lim");
    await tutor.shot("15c-settings-phone", [], { fullPage: true });
    await t.goto(online.base + "tutor.html#/");
    await t.waitForSelector('.scard[data-id="kid-VET234"]');
    await tutor.shot("16-list-phone", [], { fullPage: true });
    expect(
      await t.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      "список учеников на телефоне шире экрана",
    );
  } catch (e) {
    errors.push(`[online] шаг упал: ${e.message.split("\n")[0]}`);
    await tutor.shot("FAILED");
    await kid.shot("FAILED");
  }
  await tutor.ctx.close();
  await kid.ctx.close();
  online.server.close();
}

// ---------- homework: «Код домашки» — репетитор включает режим, у ученика заперты ворота к боям ----------
if (wanted("homework")) {
  const hw = await site(),
    store = hw.store;
  const expect = (cond, what) => cond || errors.push(`[homework] ${what}`);
  const kidStorage = await addKid(store, { name: "Маша", code: "HWK234", profile: { ...VETERAN, name: "Маша" } });
  const tutor = await openPage("homework-tutor", hw.base + "tutor.html", {}, { width: 1024, height: 900 });
  let kid = null,
    small = null;
  // код случайный: на скриншотах кабинета — постоянный
  const fixHw = (t) =>
    t.evaluate(() => {
      const c = document.querySelector("#hw-code");
      if (c) c.textContent = "4821";
      const sv = document.querySelector("#sv-homework");
      if (sv) sv.textContent = sv.textContent.replace(/\d{4}/, "4821");
    });
  const hwAnswer = (pg) => pg.waitForResponse((r) => r.url().endsWith("/api/me/homework"));
  const onHome = (pg) => pg.evaluate(() => !document.querySelector("#s-home").hidden);
  const inGame = (pg) => pg.evaluate(() => !document.querySelector("#s-game").hidden);
  const pull = async (pg) => {
    const me = pg.waitForResponse((r) => r.url().endsWith("/api/me") && r.request().method() === "GET");
    await pg.evaluate(() => window.dispatchEvent(new Event("online")));
    await me;
    await tick(pg, 100);
  };
  try {
    const t = tutor.p;
    await t.fill("#pass", "secret");
    await t.click("#login button[type=submit]");
    await t.waitForSelector(".scard"); // список дорисовался и не перерисует страницу ученика
    await t.goto(hw.base + "tutor.html#/s/kid-HWK234/homework");
    await t.waitForSelector("#hw-on");
    await tutor.shot("01-settings-off");
    await t.click(".hw-switch");
    await t.waitForSelector("#hw-code");
    const code = (await t.textContent("#hw-code")).trim();
    expect(/^\d{4}$/.test(code), `код домашки не из 4 цифр: ${code}`);
    expect((await t.textContent("#sv-homework")).includes("ждёт ввода"), "в заголовке раздела нет «ждёт ввода»");
    await fixHw(t);
    await tutor.shot("02-settings-on");

    // ученик (уже входил по коду) открывает игру: ворота заперты, вместо «В бой!» — ввод кода
    kid = await openPage("homework-kid", hw.base + "index.html", kidStorage);
    const k = kid.p;
    await enter(k);
    await k.waitForSelector("#home-hw:not([hidden])");
    await tick(k, 400);
    expect(await k.locator("#btn-campaign").isHidden(), "«В бой!» видно, хотя код домашки не введён");
    // на устройство приходит только «закрыто» и дата кода, сам код — нет
    const known = await k.evaluate(() => JSON.parse(localStorage.getItem("sb_homework")));
    expect(
      known?.locked === true && Object.keys(known).sort().join() === "locked,since",
      `на устройстве ученика лишнее о коде домашки: ${JSON.stringify(known)}`,
    );
    await kid.shot("01-locked");
    await kid.shot("01b-locked-full", [], { fullPage: true });
    // башня, босс на карте и тренировка не открываются, ученик остаётся на главной
    for (const sel of ["#btn-tower", "#map .bcard:not(.locked) >> nth=0", "#btn-train-new"]) {
      await k.click(sel);
      await tick(k, 300);
      expect((await onHome(k)) && !(await inGame(k)), `бой открылся без кода домашки (${sel})`);
    }
    await kid.shot("02-closed-toast");
    // магазин открыт и без кода
    await k.click("#btn-shop");
    await tick(k);
    expect(await k.evaluate(() => !document.querySelector("#s-shop").hidden), "магазин закрыт кодом домашки");
    await k.click("#btn-shop-back");
    await tick(k);

    // неверный код кнопками: сторож смеётся, ввод стирается
    const wrong = code === "1111" ? "2222" : "1111";
    let answer = hwAnswer(k);
    for (const d of wrong) await k.click(`#hw-pad [data-d="${d}"]`);
    expect((await answer).status() === 403, "неверный код не отклонён");
    await tick(k, 100);
    expect((await k.textContent("#hw-msg")).includes("Не тот код"), "нет сообщения «Не тот код»");
    await kid.shot("03-wrong");

    // без сети: проверить нельзя
    await kid.ctx.route("**/api/me/homework", (r) => r.abort("failed"));
    await k.keyboard.type(code);
    await tick(k, 100);
    await k.waitForFunction(() => document.querySelector("#hw-msg").textContent.includes("интернет"));
    await kid.shot("04-offline");
    await kid.ctx.unroute("**/api/me/homework");

    // сеть вернулась: введённые цифры остались, Enter — проверить ещё раз. Код верный: сторож убегает,
    // замок падает, ворота открыты
    answer = hwAnswer(k);
    await k.keyboard.press("Enter");
    expect((await answer).status() === 200, "верный код не принят");
    await tick(k, 600);
    await kid.shot("05-right", ["#hw-digits"]); // код случайный
    await tick(k, 1600);
    expect(await k.locator("#btn-campaign").isVisible(), "после верного кода нет «В бой!»");
    expect(await k.locator("#home-hw").isHidden(), "после верного кода ворота не пропали");
    await kid.shot("06-open");
    await k.click("#btn-campaign");
    await tick(k);
    await k.click("#btn-fight");
    await tick(k, 800);
    expect(await inGame(k), "после верного кода бой не начался");

    // в кабинете — «введён»
    await t.reload();
    await t.waitForSelector("#hw-code");
    expect((await t.textContent(".hw-state")).includes("Введён"), "в кабинете не видно, что код введён");
    await fixHw(t);
    await tutor.shot("03-entered");

    // новый код посреди боя: бой не прерывается, ворота закрываются на следующем
    await t.click("#hw-new");
    await t.waitForFunction((old) => document.querySelector("#hw-code")?.textContent !== old, code);
    await pull(k);
    await k.click("#opt0");
    await tick(k, 2500);
    expect(await inGame(k), "новый код прервал идущий бой");
    await k.click("#btn-quit");
    await tick(k, 600);
    expect(await k.locator("#home-hw").isVisible(), "после нового кода ворота не закрылись");

    // обзор ученика: код домашки сверху
    await t.goto(hw.base + "tutor.html#/s/kid-HWK234");
    await t.waitForSelector("#hw-code");
    await fixHw(t);
    await tutor.shot("04-overview");

    // маленький телефон: карточка целиком влезает по ширине
    small = await openPage("homework-small", hw.base + "index.html", kidStorage, { width: 360, height: 640 });
    await enter(small.p);
    await small.p.waitForSelector("#home-hw:not([hidden])");
    await tick(small.p, 400);
    expect(
      await small.p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      "на маленьком телефоне главная с кодом домашки шире экрана",
    );
    await small.shot("01-locked");
    await small.shot("01b-locked-full", [], { fullPage: true });

    // код на срок: «на 1 бой» — ребёнок вводит код, видит «ещё 1 бой», после боя ворота снова заперты,
    // тот же код второй раз не открывает
    await t.goto(hw.base + "tutor.html#/s/kid-HWK234/homework");
    await t.waitForSelector("#hw-by");
    const put = () => t.waitForResponse((r) => r.url().endsWith("/homework") && r.request().method() === "PUT");
    let saved = put();
    await t.selectOption("#hw-by", "battles");
    await saved;
    await t.waitForSelector("#hw-n:not([hidden])");
    saved = put();
    await t.fill("#hw-n", "1");
    await t.press("#hw-n", "Tab");
    await saved;
    await t.waitForSelector("#hw-by");
    expect((await t.inputValue("#hw-n")) === "1", "срок кода не сохранился");
    expect((await t.textContent("#sv-homework")).includes("на 1 бой"), "в заголовке раздела нет срока кода");
    await fixHw(t);
    await tutor.shot("05-span");
    const code2 = (await store.getStudent("kid-HWK234")).homework.code;
    await pull(k);
    answer = hwAnswer(k);
    await k.keyboard.type(code2);
    expect((await answer).status() === 200, "новый код не принят");
    await tick(k, 2200);
    expect(await k.locator("#btn-campaign").isVisible(), "после кода на 1 бой нет «В бой!»");
    expect((await k.textContent("#today-home")).includes("ещё 1 бой"), "на главной не видно, на сколько открыт код");
    await kid.shot("07-span-left");
    await k.click("#btn-campaign");
    await tick(k);
    await k.click("#btn-fight");
    await tick(k, 800);
    expect(await inGame(k), "по коду на 1 бой бой не начался");
    await k.click("#btn-quit");
    await tick(k, 600);
    expect(await k.locator("#home-hw").isVisible(), "код на 1 бой потрачен, а ворота не закрылись");
    expect((await k.textContent("#hw-h")).toLowerCase().includes("код закончился"), "нет «Код закончился!»");
    await kid.shot("08-spent");
    answer = hwAnswer(k);
    await k.keyboard.type(code2);
    await answer;
    await tick(k, 300);
    expect((await k.textContent("#hw-msg")).includes("уже потрачен"), "потраченный код снова принят");
    await kid.shot("09-spent-again", ["#hw-digits"]);
    // игра отправила прогресс (свернули) — в кабинете «потрачен»
    const sent = k.waitForResponse((r) => r.url().endsWith("/api/me/progress"));
    await k.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
    });
    await sent;
    await t.reload();
    await t.waitForSelector("#hw-code");
    expect((await t.textContent(".hw-state")).includes("потрачен"), "в кабинете не видно, что код потрачен");
    await fixHw(t);
    await tutor.shot("06-spent");

    // репетитор выключил режим — бои открыты, когда игра узнает об этом
    await t.goto(hw.base + "tutor.html#/s/kid-HWK234/homework");
    await t.waitForSelector("#hw-on");
    await t.click(".hw-switch");
    await t.waitForFunction(() => !document.querySelector("#hw-code"));
    await pull(k);
    expect(await k.locator("#btn-campaign").isVisible(), "режим выключен, а «В бой!» не вернулся");
  } catch (e) {
    errors.push(`[homework] шаг упал: ${e.message.split("\n")[0]}`);
    await tutor.shot("FAILED");
    await kid?.shot("FAILED");
  }
  if (kid) await kid.dump("homework-kid");
  await tutor.ctx.close();
  await kid?.ctx.close();
  await small?.ctx.close();
  hw.server.close();
}

await browser.close();

if (errors.length) {
  console.error("Ошибки:\n" + errors.join("\n"));
  process.exit(1);
}
console.log(`OK: ${ran} сценария, скриншоты в ${path.relative(process.cwd(), outDir) || "."}`);

// ---------- Путь героя (сценарий path). Объявления функций всплывают, поэтому их можно держать в конце файла ----------
function pathSteps(a, b) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}
function pathKid(path, code) {
  return { name: "Тест", code, profile: { ...VETERAN, path } };
}
/** Бой «Новые слова» и n верных ответов (слова ACT2_WORDS). */
async function pathFight(p, n) {
  await p.click("#btn-train-new");
  await tick(p);
  if (await has(p, "#btn-fight:visible")) {
    await p.click("#btn-fight");
    await tick(p, 800);
  }
  for (let i = 0; i < n; i++) {
    await act2Answer(p);
    await tick(p, i < n - 1 ? 1500 : 300);
  }
}
/** Тосты на скриншотах: без анимации появления и исчезновения (иначе снимок ловит её конец — пусто). */
function pathToasts(pg) {
  return pg.addStyleTag({ content: ".toast{animation:none!important}" });
}
/** Экран пути: верх и низ дорожки (полоска «Назад» прилипает к низу окна, полный снимок прячет под ней ряд). */
async function pathScreen(pg, shot, name) {
  await pg.evaluate(() => window.scrollTo(0, 0));
  await shot(name);
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot(name + "-road");
}
async function pathRun(p, shot, { store, expect }) {
  const prof = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("sb2_profile")));
  await pathToasts(p);
  await enter(p, shot);
  await tick(p, 5000); // тосты достижений при входе (через 1.2 с) разошлись
  expect(await p.isVisible("#path-badge"), "на плитке «Путь» нет «!», хотя награды ждут");
  await shot("01-home");
  await p.click("#btn-path");
  await tick(p);
  expect((await p.textContent("#path-info")).includes("Осталось дней: 17"), "не видно «Осталось дней: 17»");
  expect((await p.textContent("#path-prog")).includes("до следующей — 2 ответа"), "не видно, сколько до ступени");
  await pathScreen(p, shot, "02-screen");
  // маленький телефон: экран пути и ряд плиток на главной
  await p.setViewportSize({ width: 360, height: 640 });
  await tick(p);
  await pathScreen(p, shot, "02b-screen-360");
  await p.click("#btn-path-back");
  await tick(p);
  await p.locator(".tiles").scrollIntoViewIfNeeded();
  await shot("02c-home-tiles-360");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#btn-path");
  await tick(p);
  // сундук 2 на ступени 10: трясётся, потом открывается
  const before = await prof(p);
  await p.click('#path-road button[data-n="10"]');
  await tick(p, 300);
  await shot("03-chest");
  await tick(p, 700);
  await shot("04-chest-open");
  await p.click("#path-pop-ok");
  await tick(p);
  // монеты на ступени 14
  await p.click('#path-road button[data-n="14"]');
  await tick(p, 300);
  await shot("05-coins");
  await p.click("#path-pop-ok");
  await tick(p);
  await pathScreen(p, shot, "06-claimed");
  const got = await prof(p);
  expect(got.path.got.includes(10) && got.path.got.includes(14), "ступени 10 и 14 не забраны");
  expect(got.coins - before.coins >= 58 + 61, `за ступени пришло мало монет: ${got.coins - before.coins}`);
  await p.click("#btn-path-back");
  await tick(p);
  expect(!(await p.isVisible("#path-badge")), "«!» на плитке «Путь» остался, хотя всё забрано");
  // бой: два верных ответа — ступень 15, тост не мешает бою
  await pathFight(p, 2);
  expect((await p.textContent("#toasts")).includes("Путь героя: ступень 15!"), "в бою нет тоста о новой ступени");
  await shot("07-battle-toast");
  await p.click("#btn-quit");
  await tick(p, 3500);
  expect(await p.isVisible("#path-badge"), "после новой ступени на плитке нет «!»");

  // 30-я ступень: последний верный ответ в бою, вещь месяца (октябрь — Тыквенный шлем), лавка с замками
  const url = p.url().replace(/#.*$/, "");
  const fullKid = pathKid({ m: "2026-10", pts: 898, got: pathSteps(1, 29) }, "PTH234");
  const full = await openPage("path-full", url, { ...(await addKid(store, fullKid)), ...ACT2_STORAGE });
  const f = full.p;
  try {
    await pathToasts(f);
    await enter(f);
    await tick(f, 5000);
    await pathFight(f, 2);
    expect((await f.textContent("#toasts")).includes("Путь героя пройден!"), "нет тоста «Путь героя пройден!»");
    await full.shot("01-battle-done");
    await f.click("#btn-quit");
    await tick(f, 3500);
    await f.click("#btn-path");
    await tick(f);
    await pathScreen(f, full.shot, "02-screen");
    await f.click('#path-road button[data-n="30"]');
    await tick(f, 2800); // конфетти улетело
    await full.shot("03-item");
    await f.click("#path-pop-wear");
    await tick(f);
    await full.shot("04-worn");
    await f.click("#btn-path-back");
    await tick(f, 1100);
    await full.shot("05-home");
    await f.click("#btn-shop");
    await tick(f);
    await f.click('#tabs .tab[data-s="helmet"]');
    await tick(f);
    await f.locator('.icard[data-try="path10"]').scrollIntoViewIfNeeded();
    await full.shot("06-shop-helmet");
    await f.click('.icard[data-try="path01"]');
    await tick(f);
    expect((await f.textContent("#keeper-say")).includes("только в январе"), "Котофей не говорит, когда вещь пути");
    await f.locator('.icard[data-try="path01"]').scrollIntoViewIfNeeded();
    await full.shot("07-shop-locked-try");
    await f.click('#tabs .tab[data-s="back"]');
    await tick(f);
    await f.locator('.icard[data-try="path12"]').scrollIntoViewIfNeeded();
    await full.shot("08-shop-back");
    const pf = await prof(f);
    expect(pf.owned.path10 === 1 && pf.equip.helmet === "path10", "вещь месяца не получена или не надета");
    expect(pf.tot.paths === 1 && pf.ach.path1 === 1, "нет достижения «Прошёл Путь героя»");
    await full.dump("path-full");
  } catch (e) {
    errors.push(`[path-full] шаг упал: ${e.message.split("\n")[0]}`);
    await full.shot("FAILED");
  }
  await full.ctx.close();

  // смена месяца: путь сентября остался с 21-й по 30-ю незабранными — они приходят сами, путь октября с нуля
  const oldKid = pathKid({ m: "2026-09", pts: 905, got: pathSteps(1, 20) }, "PTM234");
  const old = await openPage("path-month", url, { ...(await addKid(store, oldKid)), ...ACT2_STORAGE });
  const o = old.p;
  try {
    await pathToasts(o);
    await enter(o);
    await tick(o, 400); // тост через 0.7 с после главной, раньше достижений (они через 1.2 с)
    expect((await o.textContent("#toasts")).includes("Путь героя за сентябрь"), "нет тоста об автовыдаче");
    await old.shot("01-home-toast");
    const po = await prof(o);
    expect(po.owned.path09 === 1, "вещь сентября не выдана при смене месяца");
    expect(po.path.m === "2026-10" && po.path.pts === 0 && !po.path.got.length, "путь октября не начался с нуля");
    expect(po.coins - VETERAN.coins >= 640 + 79, `автовыдача дала мало монет: ${po.coins - VETERAN.coins}`);
    await tick(o, 3500);
    await o.click("#btn-path");
    await tick(o);
    await pathScreen(o, old.shot, "02-new-month");
    await old.dump("path-month");
  } catch (e) {
    errors.push(`[path-month] шаг упал: ${e.message.split("\n")[0]}`);
    await old.shot("FAILED");
  }
  await old.ctx.close();
}
