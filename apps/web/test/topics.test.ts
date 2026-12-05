import { describe, expect, it } from "vitest";
import { W12, W34 } from "../src/topics/words/lists.js";
import { parseEntry, parseList } from "../src/topics/words/parse.ts";
import { VOWELS } from "../src/topics/vowels/list.ts";
import { PAIRS } from "../src/topics/pairs/list.ts";
import { TSYA } from "../src/topics/tsya/list.ts";
import {
  DICT_TOPIC,
  TOPIC,
  TOPICS,
  TOPIC_WORDS,
  afterHTML,
  beforeHTML,
  checkHTML,
  checkText,
  plainCheck,
  questionOf,
  softQuestion,
  topicOfWord,
  withTopics,
} from "../src/topics/index.ts";

const DICT = parseList(W12).concat(parseList(W34));
const slotOf = (e: { segs: unknown[]; slots: number[] }) => e.segs[e.slots[0]] as { c: string; w: string };
const upper = (s: string) => [...s].filter((ch) => /[А-ЯЁ]/.test(ch)).join("");

describe("контекст [..] в формате слов", () => {
  it("вопрос в квадратных скобках — до ответа, в слово и ключ не входит", () => {
    const e = parseEntry("[Он (что делает?)] учи(тся/ться)")!;
    expect(e.ask).toBe("Он (что делает?)");
    expect(e.word).toBe("учится");
    expect(e.slots).toEqual([1]);
    expect(e.segs[1]).toEqual({ c: "тся", w: "ться" });
  });
  it("с подсказкой и без контекста — как раньше", () => {
    expect(parseEntry("м(о)локо | корова мычит")).toEqual({
      raw: "м(о)локо | корова мычит",
      segs: [{ t: "м" }, { c: "о", w: "а" }, { t: "локо" }],
      slots: [1],
      word: "молоко",
      hint: "корова мычит",
    });
    expect(parseEntry("[Надо (что делать?)] учи(ться/тся) | вопрос с ь")!.hint).toBe("вопрос с ь");
  });
});

describe("списки тем", () => {
  it("в каждой теме 60–120 слов, всё разбирается", () => {
    for (const [t, raw] of [
      ["vowel", VOWELS],
      ["pair", PAIRS],
      ["tsya", TSYA],
    ] as const) {
      expect(TOPIC[t].list.length).toBe(raw.length);
      expect(raw.length).toBeGreaterThanOrEqual(60);
      expect(raw.length).toBeLessThanOrEqual(120);
    }
  });

  it("в каждом слове одно место, ловушка не совпадает с ответом", () => {
    for (const e of TOPIC_WORDS) {
      expect(e.slots, e.raw).toHaveLength(1);
      const s = slotOf(e);
      expect(s.w, e.raw).not.toBe("");
      expect(s.w.toLowerCase(), e.raw).not.toBe(s.c.toLowerCase());
      expect(e.word, e.raw).toBe(e.word.toLowerCase());
      expect(e.check, e.raw).toBeTruthy();
    }
  });

  it("ни одно слово не повторяется и не совпадает со словарными", () => {
    const seen = new Set<string>();
    const dict = new Set(DICT.map((e) => e.word.toLowerCase()));
    for (const e of TOPIC_WORDS) {
      expect(seen.has(e.word), e.raw).toBe(false);
      seen.add(e.word);
      expect(dict.has(e.word), `${e.raw} есть в словарных словах`).toBe(false);
    }
  });

  it("безударные: гласная и парная ловушка, в проверочном та же гласная под ударением", () => {
    const PAIR: Record<string, string[]> = { о: ["а"], а: ["о"], е: ["и"], и: ["е"], я: ["е", "и"] };
    for (const e of TOPIC.vowel.list) {
      const s = slotOf(e);
      expect(PAIR[s.c], e.raw).toContain(s.w);
      const u = upper(e.check!);
      expect(u, e.raw).toHaveLength(1); // одна ударная
      expect(u.toLowerCase() === s.c || (s.c === "е" && u === "Ё"), e.raw).toBe(true);
      // проверочное — однокоренное: первая буква та же
      expect(e.check![0].toLowerCase(), e.raw).toBe(e.word[0]);
    }
  });

  it("парные: согласная и её пара, в проверочном та же согласная перед гласной", () => {
    const PAIR: Record<string, string> = {
      б: "п",
      п: "б",
      в: "ф",
      ф: "в",
      г: "к",
      к: "г",
      д: "т",
      т: "д",
      ж: "ш",
      ш: "ж",
      з: "с",
      с: "з",
    };
    for (const e of TOPIC.pair.list) {
      const s = slotOf(e);
      expect(PAIR[s.c], e.raw).toBe(s.w);
      const u = upper(e.check!);
      expect(u.toLowerCase(), e.raw).toBe(s.c);
      const at = e.check!.indexOf(u);
      expect(/[аеёиоуыэюя]/.test(e.check![at + 1] || ""), `${e.raw}: после согласной гласная`).toBe(true);
      // в слове на месте выбора — конец слова, перед ь или перед согласной (слабая позиция)
      const after = e.word[e.segs.slice(0, e.slots[0]).reduce((n, g) => n + ("t" in g ? g.t : g.c).length, 0) + 1];
      expect(!after || /[ьбвгджзйклмнпрстфхцчшщ]/.test(after), e.raw).toBe(true);
    }
  });

  it("-тся/-ться: ответ по вопросу — «что делать?» с ь, «что делает?» без", () => {
    for (const e of TOPIC.tsya.list) {
      const q = questionOf(e.ask);
      expect(q, e.raw).toMatch(/^что (с)?дела(ет|ют|ть)\?$/);
      const s = slotOf(e);
      expect(s.c, e.raw).toBe(softQuestion(q) ? "ться" : "тся");
      expect(s.w, e.raw).toBe(softQuestion(q) ? "тся" : "ться");
      expect(e.word.endsWith(s.c), e.raw).toBe(true);
    }
    expect(TOPIC.tsya.list[0].check).toBe("что делаеТ? → учиТся");
    expect(TOPIC.tsya.list[1].check).toBe("что делаТЬ? → учиТЬся");
  });
});

describe("показ проверки", () => {
  const voda = TOPIC.vowel.list[0];
  it("заглавные — выделены, гласная с ударением", () => {
    expect(plainCheck("вОды")).toBe("во́ды");
    expect(plainCheck("звЁзды")).toBe("звёзды");
    expect(plainCheck("дуБы")).toBe("дубы");
    expect(checkHTML("вОды")).toBe('в<b class="chk">о́</b>ды');
    expect(checkHTML("что делаТЬ? → учиТЬся")).toBe('что дела<b class="chk">ть</b>? → учи<b class="chk">ть</b>ся');
  });
  it("до ответа: проверочное — пока слово не отвечено верно; контекст — всегда", () => {
    expect(beforeHTML(voda, undefined)).toContain("Проверь: ");
    expect(beforeHTML(voda, { right: 1, wrong: 1, streak: 0 })).toContain("Проверь: ");
    expect(beforeHTML(voda, { right: 1, wrong: 0, streak: 1 })).toBe("");
    const uch = TOPIC.tsya.list[0];
    expect(beforeHTML(uch, undefined)).toBe('<span class="qa-ctx">Он <i>(что делает?)</i></span>');
    expect(beforeHTML(DICT[0], undefined)).toBe("");
  });
  it("после ошибки: проверка темы, у словарного — подсказка репетитора", () => {
    expect(afterHTML(voda)).toContain("Проверь: ");
    expect(afterHTML(voda)).not.toContain("Подсказка");
    // задание из кабинета: «в(о/а)да | вОды» без темы — тема находится по слову
    expect(afterHTML(parseEntry(voda.raw)!)).toBe(afterHTML(voda));
    expect(afterHTML(parseEntry("м(о)локо | корова мычит")!)).toBe(
      '<span class="fb-hint">Подсказка: корова мычит</span>',
    );
    expect(checkText(voda)).toBe("во́ды");
  });
});

describe("набор боя с темами", () => {
  const dict = DICT.slice(0, 3);
  it("без тем и только словарные — как раньше", () => {
    expect(withTopics(dict, undefined)).toBe(dict);
    expect(withTopics(dict, [])).toBe(dict);
    expect(withTopics(dict, [DICT_TOPIC])).toBe(dict);
    expect(withTopics(dict, ["zzz"])).toBe(dict);
  });
  it("темы вперемешку со словарными или одни темы", () => {
    expect(withTopics(dict, [DICT_TOPIC, "pair"])).toHaveLength(3 + TOPIC.pair.list.length);
    expect(withTopics(dict, ["vowel", "tsya"])).toHaveLength(TOPIC.vowel.list.length + TOPIC.tsya.list.length);
    expect(topicOfWord("вода")?.id).toBe("vowel");
    expect(topicOfWord("берёза")).toBeUndefined();
    expect(TOPICS.map((t) => t.id)).toEqual(["vowel", "pair", "tsya"]);
  });
});
