// Акт 2: формула боссов, бюджет подлянок, правила Каравана, Самума и Экзамена — без DOM.
import { describe, expect, it } from "vitest";
import { AB, BOSSES, SHADOW, act2Stats, bossTag, hpFloor } from "../src/content/bosses.js";
import { ARENA } from "../src/content/arenas.js";
import { WORLDS } from "../src/content/worlds/index.js";
import { OLD_MANUAL, pickTricks } from "../src/battle/tricks/budget.js";
import {
  CARAVAN_GAP,
  CARAVAN_RIDE,
  GUST_HOLD,
  caravanPos,
  caravanTime,
  gust,
  gustDown,
  gustProgress,
  gustUp,
} from "../src/battle/tricks/rules.js";
import { syllables } from "../src/topics/words/syllables.ts";
import { EXAM_MAX, EXAM_SIZE, examQueue, examSet } from "../src/topics/words/exam.ts";

/** Повторяемая случайность для тестов. */
const seeded =
  (seed = 1) =>
  () =>
    ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("Акт 2: формула", () => {
  it("жизни, ступень, время и пол по урону — как в предложении (раздел 3.1)", () => {
    expect(act2Stats(1)).toEqual({ lvl: 28, hp: 650, time: 5, floorK: 15 });
    expect(act2Stats(50)).toEqual({ lvl: 47.6, hp: 895, time: 5, floorK: 15 });
    expect(act2Stats(10, { boss: true }).hp).toBe(834);
    expect(act2Stats(20, { boss: true }).hp).toBe(894);
    expect(act2Stats(50, { final: true })).toMatchObject({ hp: 1164, floorK: 24 });
    expect(act2Stats(10, { boss: true }).floorK).toBe(20);
  });

  it("пол жизней по урону: Сашу (урон 34–38) не задевает, сильного — да", () => {
    const camel = BOSSES[SHADOW + 1];
    expect(hpFloor(camel, 38)).toBe(650);
    expect(hpFloor(camel, 56)).toBe(840);
    const sphinx = BOSSES.find((b) => b.name === "Сфинкс Загадкин");
    expect(hpFloor(sphinx, 38)).toBe(834);
    expect(hpFloor(sphinx, 96)).toBe(1920);
    // у Акта 1 пола нет
    expect(hpFloor(BOSSES[SHADOW], 500)).toBe(BOSSES[SHADOW].hp);
  });

  it("мир 1: 10 боссов после Тени, босс мира последний, бюджет 1", () => {
    const w1 = BOSSES.filter((b) => b.world === 1);
    expect(w1.map((b) => b.idx)).toEqual([37, 38, 39, 40, 41, 42, 43, 44, 45, 46]);
    expect(w1.at(-1)).toMatchObject({ name: "Сфинкс Загадкин", boss: true, hp: 834, lvl: 31.6 });
    expect(w1.every((b) => b.budget === 1 && b.time === 5)).toBe(true);
    expect(bossTag(w1[2])).toBe("МИР 1 · 3/10");
    expect(bossTag(BOSSES[5])).toBe("6/37");
  });

  it("у миров есть всё для боя: описание подлянок, арена", () => {
    for (const w of WORLDS)
      for (const b of w.bosses) {
        for (const a of b.ab) expect(AB[a], `${b.name}: ${a}`).toBeTruthy();
        expect(ARENA[b.pal], b.name).toBe(b.arena || w.arena);
      }
  });
});

describe("бюджет подлянок", () => {
  const manual = [...OLD_MANUAL, "caravan", "sandstorm"];
  const ok = () => true;

  it("ровно budget ручных, пассивные не считаются", () => {
    const ab = ["caravan", "sandstorm", "cloud", "armor", "enrage", "exam"];
    const r = seeded(3);
    for (let n = 0; n < 50; n++) {
      const p = pickTricks(ab, 1, [], manual, ok, r);
      expect(p.size).toBe(1);
      expect(["caravan", "sandstorm", "cloud"]).toContain([...p][0]);
    }
    expect(pickTricks(ab, 2, [], manual, ok, r).size).toBe(2);
  });

  it("та же подлянка не два слова подряд; одна подлянка — через слово", () => {
    const r = seeded(5);
    let last = [];
    for (let n = 0; n < 30; n++) {
      const p = [...pickTricks(["caravan", "swap"], 1, last, manual, ok, r)];
      expect(p).not.toEqual(last.length ? last : ["—"]);
      last = p;
    }
    const seq = [];
    last = [];
    for (let n = 0; n < 6; n++) {
      last = [...pickTricks(["caravan"], 1, last, manual, ok, r)];
      seq.push(last.length);
    }
    expect(seq).toEqual([1, 0, 1, 0, 1, 0]);
  });

  it("недоступные сейчас не выпадают (путаница в «Пишу сам»)", () => {
    const p = pickTricks(["swap", "caravan"], 1, [], manual, (k) => k !== "swap", seeded(7));
    expect([...p]).toEqual(["caravan"]);
  });
});

describe("Караван слогов", () => {
  it("слоги по-детски", () => {
    const s = (w) => syllables(w).join("-");
    expect(s("корова")).toBe("ко-ро-ва");
    expect(s("карандаш")).toBe("ка-ран-даш");
    expect(s("касса")).toBe("кас-са");
    expect(s("пальто")).toBe("паль-то");
    expect(s("тайна")).toBe("тай-на");
    expect(s("класс")).toBe("класс");
    expect(s("берёза")).toBe("бе-рё-за");
  });

  it("слоги склеиваются обратно в слово (с пробелами, дефисами, заглавными)", () => {
    for (const w of ["в течение", "Москва", "кое-где", "объявление", "здравствуйте", "а", "щавель"])
      expect(syllables(w).join("")).toBe(w);
  });

  it("слоги приезжают по очереди и доезжают сами", () => {
    expect(caravanPos(0, 0)).toBe(1);
    expect(caravanPos(0, CARAVAN_RIDE)).toBe(0);
    expect(caravanPos(1, CARAVAN_GAP)).toBe(1); // второй только выезжает
    expect(caravanPos(1, CARAVAN_GAP + CARAVAN_RIDE / 2)).toBeGreaterThan(0);
    expect(caravanTime(3)).toBe(2 * CARAVAN_GAP + CARAVAN_RIDE);
    expect(caravanTime(3)).toBeLessThan(2500); // доезжает сам за ~2 с
    for (let k = 0; k < 4; k++) expect(caravanPos(k, caravanTime(4))).toBe(0);
  });
});

describe("Самум", () => {
  it("удержание 0.7 с сдувает песок", () => {
    const g = gust();
    gustDown(g, 0);
    expect(gustProgress(g, GUST_HOLD / 2)).toBeCloseTo(0.5, 1);
    expect(gustProgress(g, GUST_HOLD)).toBe(1);
  });

  it("или три нажатия", () => {
    const g = gust();
    for (let i = 0; i < 2; i++) {
      gustDown(g, i * 100);
      gustUp(g, i * 100 + 20);
    }
    expect(gustProgress(g, 300)).toBeLessThan(1);
    gustDown(g, 300);
    expect(gustProgress(g, 300)).toBe(1);
  });

  it("повтор нажатия без отпускания (автоповтор клавиши) не считается вторым", () => {
    const g = gust();
    gustDown(g, 0);
    gustDown(g, 30);
    gustDown(g, 60);
    expect(g.taps).toBe(1);
    // а удержание копится между нажатиями
    gustUp(g, 400);
    gustDown(g, 1000);
    expect(gustProgress(g, 1300)).toBe(1);
  });
});

describe("Экзамен", () => {
  const W = (w) => ({ word: w });
  const all = Array.from({ length: 40 }, (_, i) => W("слово" + i));
  const errs = all.slice(0, 10); // работа над ошибками: трудные сверху
  const stats = {};
  all.slice(20, 30).forEach((e, i) => (stats[e.word] = { right: 3, wrong: 1 + i, streak: 1 + (i % 2) }));
  stats["слово30"] = { right: 9, wrong: 1, streak: 5 }; // давно выучено — не в Экзамене

  it("набор из 12: половина трудных сверху, половина почти выученных", () => {
    const set = examSet(errs, all, stats, seeded(2));
    expect(set).toHaveLength(EXAM_SIZE);
    const words = set.map((e) => e.word);
    expect(words.filter((w) => errs.slice(0, 6).some((e) => e.word === w))).toHaveLength(6);
    expect(words.filter((w) => stats[w]?.streak <= 2)).toHaveLength(6);
    expect(words).not.toContain("слово30");
    expect(new Set(words).size).toBe(12);
  });

  it("каждое третье слово — из Экзамена, по кругу, не больше 2 раз и не подряд", () => {
    const set = examSet(errs, all, stats, seeded(4));
    const st = { set, counts: {}, k: 0 };
    const base = all.slice(30).concat(all.slice(0, 30)); // обычная очередь; слова набора из неё уходят
    const q1 = examQueue(base, st, 1 / 3),
      q2 = examQueue(base, st, 1 / 3); // очередь кончилась и собрана заново
    for (const qq of [q1, q2]) qq.forEach((e, i) => e.exam && expect(i % 3, `позиция ${i}`).toBe(2));
    const q = q1.concat(q2);
    q.forEach((e, i) => i && expect(e.word, `подряд на ${i}`).not.toBe(q[i - 1].word));
    const counts = {};
    q.filter((e) => e.exam).forEach((e) => (counts[e.word] = (counts[e.word] || 0) + 1));
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(EXAM_MAX);
    // слова набора встречаются только как Экзамен
    expect(q.filter((e) => !e.exam && set.some((x) => x.word === e.word))).toHaveLength(0);
  });

  it("трудных слов нет — обычный бой", () => {
    const set = examSet([], all, {}, seeded(1));
    expect(set).toEqual([]);
    const base = all.slice(0, 5);
    expect(examQueue(base, { set, counts: {}, k: 0 }, 1 / 3)).toBe(base);
  });
});
