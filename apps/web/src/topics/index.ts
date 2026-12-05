// Темы заданий, кроме словарных слов: безударные гласные, парные согласные, -тся/-ться.
// Всё — те же WordEntry («слово с местом выбора»), бой их не различает. Чистый модуль: без DOM и состояния,
// его берут и игра, и кабинет. Ключ статистики — само слово: слова тем не совпадают со словарными и друг
// с другом (проверяет test/topics.test.ts), поэтому тема слова находится по слову (topicOfWord).
import type { WordStat } from "@repetitor/shared";
import { parseEntry, type WordEntry } from "./words/parse.ts";
import { VOWELS } from "./vowels/list.ts";
import { PAIRS } from "./pairs/list.ts";
import { TSYA } from "./tsya/list.ts";

/** Словарные слова — тема по умолчанию: её id в TutorSettings.topics / settings.topics. */
export const DICT_TOPIC = "dict";

export interface Topic {
  id: string;
  /** Название для репетитора и в тренировке. */
  name: string;
  /** Коротко — подпись к слову в кабинете. */
  short: string;
  /** Пример для ребёнка: как проверять (заглавные выделяются, как в check). */
  sample: string;
  /** Показывать проверку до ответа, пока слово не отвечено верно (новое или после ошибки). */
  pre: boolean;
  list: WordEntry[];
  /** Босс тренировки по теме (спрайт и палитра — из обычных боссов). */
  boss: { name: string; spr: string; pal: string; filter: string; taunts: string[] };
}

/** «что делает?» / «что делать?» из контекста [Он (что делает?)]. */
export const questionOf = (ask = "") => /\(([^()]*\?)\s*\)/.exec(ask)?.[1].trim() ?? "";
/** Вопрос с ь на конце («что делать?», «что сделать?») — значит -ться. */
export const softQuestion = (q: string) => /ть\?$/.test(q);

/** Проверка для -тся/-ться: «что делаеТ? → учиТся», «что делаТЬ? → учиТЬся». */
function tsyaCheck(e: WordEntry): string {
  const q = questionOf(e.ask);
  if (!q) return "";
  return softQuestion(q)
    ? `${q.replace(/ть\?$/, "ТЬ?")} → ${e.word.replace(/ться$/, "ТЬся")}`
    : `${q.replace(/т\?$/, "Т?")} → ${e.word.replace(/тся$/, "Тся")}`;
}

function build(id: string, raw: string[], check: (e: WordEntry) => string): WordEntry[] {
  return raw
    .map(parseEntry)
    .filter((e): e is WordEntry => e !== null)
    .map((e) => ({ ...e, topic: id, check: check(e) }));
}

export const TOPICS: Topic[] = [
  {
    id: "vowel",
    name: "Безударные гласные",
    short: "безударная гласная",
    sample: "в_да — проверь: вОды",
    pre: true,
    list: build("vowel", VOWELS, (e) => e.hint || ""),
    boss: {
      name: "Шептун Безударный",
      spr: "skeleton",
      pal: "skeleton",
      filter: "hue-rotate(120deg) saturate(1.4)",
      taunts: ["Тс-с! Безударную не слышно!", "О или А? Не скажу!", "Ударение? Какое ударение?"],
    },
  },
  {
    id: "pair",
    name: "Парные согласные",
    short: "парная согласная",
    sample: "ду_ — проверь: дуБы",
    pre: true,
    list: build("pair", PAIRS, (e) => e.hint || ""),
    boss: {
      name: "Глухарь Звонкович",
      spr: "bat",
      pal: "bat",
      filter: "hue-rotate(60deg) saturate(1.3)",
      taunts: ["Дуб или дуп? Хе-хе!", "На конце не слышно!", "Только не меняй слово!"],
    },
  },
  {
    id: "tsya",
    name: "-тся / -ться",
    short: "-тся/-ться",
    sample: "делаеТ? — учиТся, делаТЬ? — учиТЬся",
    pre: false,
    list: build("tsya", TSYA, tsyaCheck),
    boss: {
      name: "Ниндзя Мягкий Знак",
      spr: "ninja",
      pal: "ninja",
      filter: "hue-rotate(250deg) saturate(1.5)",
      taunts: ["Есть мягкий знак или нет? Ха!", "Что делать? Что делает? Запутался?", "Я невидимка! Ь!"],
    },
  },
];
export const TOPIC: Record<string, Topic> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
/** Все id для выбора репетитора: словарные первыми. */
export const TOPIC_IDS = [DICT_TOPIC, ...TOPICS.map((t) => t.id)];
export const TOPIC_NAME: Record<string, string> = {
  [DICT_TOPIC]: "Словарные слова",
  ...Object.fromEntries(TOPICS.map((t) => [t.id, t.name])),
};
/** Все слова всех тем (не словарных). */
export const TOPIC_WORDS: WordEntry[] = TOPICS.flatMap((t) => t.list);
const BY_WORD = new Map(TOPIC_WORDS.map((e) => [e.word, e]));
/** Слово темы по ключу статистики; undefined — слово не из тем (словарное или своё). */
export const topicEntry = (word: string) => BY_WORD.get(word);
export const topicOfWord = (word: string): Topic | undefined => {
  const e = BY_WORD.get(word);
  return e?.topic ? TOPIC[e.topic] : undefined;
};

/** Темы, включённые репетитором, кроме словарных (неизвестные id пропускаются). */
export const extraTopics = (ids: string[] | undefined) =>
  [...new Set(ids || [])].filter((id) => id !== DICT_TOPIC && TOPIC[id]).map((id) => TOPIC[id]);

/**
 * Набор слов боя с темами: пусто или только словарные — как раньше (dict); иначе слова выбранных тем
 * вперемешку со словарными (если словарные отмечены) или одни темы.
 */
export function withTopics<T extends WordEntry>(dict: T[], ids: string[] | undefined): (T | WordEntry)[] {
  const extra = extraTopics(ids);
  if (!extra.length) return dict;
  const words = extra.flatMap((t) => t.list);
  return ids!.includes(DICT_TOPIC) ? [...dict, ...words] : words;
}

// ---------- показ: проверочное слово, контекст ----------

const escHTML = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const VOWEL = /[аеёиоуыэюя]/;
const ACUTE = "́";

/** «вОды» → «во́ды» текстом: заглавная гласная — ударная (кроме ё), заглавная согласная — просто строчная. */
export const plainCheck = (s: string) =>
  [...s]
    .map((ch) => {
      const lo = ch.toLowerCase();
      if (lo === ch) return ch;
      return VOWEL.test(lo) && lo !== "ё" ? lo + ACUTE : lo;
    })
    .join("");

/** «вОды» → HTML: заглавные буквы выделены (гласная — с ударением). */
export const checkHTML = (s: string) =>
  (s.match(/[А-ЯЁ]+|[^А-ЯЁ]+/g) || [])
    .map((m) => (/[А-ЯЁ]/.test(m) ? `<b class="chk">${escHTML(plainCheck(m))}</b>` : escHTML(m)))
    .join("");

/** Слово с темой: само (если пришло из темы) или слово темы с тем же ключом (задание из кабинета, свои слова). */
const asTopic = (e: WordEntry) => (e.topic ? e : BY_WORD.get(e.word));

/** Контекст «Он (что делает?)»: вопрос в скобках — курсивом. */
const askHTML = (ask: string) => escHTML(ask).replace(/\(([^()]*)\)/, "<i>($1)</i>");

/**
 * Что видно над словом до ответа: контекст-вопрос (всегда) и проверочное слово — у тем с pre, пока слово
 * не отвечено верно (новое или последний ответ — ошибка). Пусто — строки нет.
 */
export function beforeHTML(e: WordEntry, st: WordStat | undefined): string {
  const t = asTopic(e),
    parts: string[] = [];
  const ask = e.ask || t?.ask;
  if (ask) parts.push(`<span class="qa-ctx">${askHTML(ask)}</span>`);
  if (t?.check && t.topic && TOPIC[t.topic]?.pre && !st?.streak)
    parts.push(`<span class="qa-chk">Проверь: ${checkHTML(t.check)}</span>`);
  return parts.join("");
}

/** Строки под ответом после ошибки: проверка темы и подсказка репетитора (если она своя). */
export function afterHTML(e: WordEntry): string {
  const t = asTopic(e),
    out: string[] = [];
  if (t?.check) out.push(`<span class="fb-hint fb-chk">Проверь: ${checkHTML(t.check)}</span>`);
  if (e.hint && e.hint !== t?.check) out.push(`<span class="fb-hint">Подсказка: ${escHTML(e.hint)}</span>`);
  return out.join("");
}

/** После верного ответа — коротко та же проверка («Проверка: во́ды»), чтобы связь закрепилась. */
export function goodHTML(e: WordEntry): string {
  const t = asTopic(e);
  return t?.check ? `<span class="fb-hint fb-chk">Проверка: ${checkHTML(t.check)}</span>` : "";
}

/** Проверка текстом для кабинета: «во́ды», «что делать? → учиться». */
export const checkText = (e: WordEntry) => {
  const t = asTopic(e);
  return t?.check ? plainCheck(t.check) : e.hint || "";
};
