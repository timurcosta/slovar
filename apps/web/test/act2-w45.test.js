// Акт 2, миры 4–5: боссы, правила подлянок (Взлом, Лагалка, Печать, Обжора) и вызовов (Третья буква, Канат,
// Матрёшка, Все миры) — без DOM. Боссов ищем по имени: индексы зависят от того, какие миры уже в игре.
import { describe, expect, it } from "vitest";
import { AB, ATTACK, BOSSES, FORMS, SHADOW, bossIdx, hpFloor } from "../src/content/bosses.js";
import { WORLDS } from "../src/content/worlds/index.js";
import { ACT2_END } from "../src/content/worlds/w5.js";
import { HACK_CELLS, lagPercent, LAG_AUTO, lock, lockPress, lockSpots } from "../src/battle/tricks/rules-w4.js";
import { chompCount, chompPick, RUNE_MIN, swipeOk } from "../src/battle/tricks/rules-w5.js";
import {
  ALL_WORLDS,
  TUG_END,
  cycleNext,
  dollNext,
  thirdLetter,
  tug,
  tugPull,
} from "../src/battle/challenges/rules-w45.js";
import { parseList } from "../src/topics/words/parse.ts";
import { W12, W34 } from "../src/topics/words/lists.js";

const seeded =
  (seed = 1) =>
  () =>
    ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const boss = (n) => BOSSES[bossIdx(n)];

describe("миры 4–5: боссы", () => {
  it("Неон-город и Бездна идут после мира 3 (индексы 67–86), по 10 боссов, босс мира последний", () => {
    const w4 = BOSSES.filter((b) => b.world === 4),
      w5 = BOSSES.filter((b) => b.world === 5);
    expect(w4).toHaveLength(10);
    expect(w5).toHaveLength(10);
    expect(w4.at(-1)).toMatchObject({ name: "Вирус Автозамена", boss: true, budget: 2 });
    expect(w5.at(-1)).toMatchObject({ name: "Император Помарок", boss: true, final: true, floorK: 24 });
    expect(w4[0].idx).toBe(BOSSES.find((b) => b.name === "Бур-Буквоед").idx + 1);
    expect(w4[0].idx).toBe(SHADOW + 31);
    expect(w5[0].idx).toBe(w4.at(-1).idx + 1);
    // финал — последний босс кампании, единственный с final
    expect(BOSSES.at(-1).name).toBe("Император Помарок");
    expect(BOSSES.filter((b) => b.final)).toHaveLength(1);
  });

  it("жизни по формуле Акта 2: финал ×1.3, босс мира ×1.2, пол по урону 24 у финала", () => {
    const emp = boss("Император Помарок"),
      s = emp.idx - SHADOW;
    expect(emp.hp).toBe(Math.round((650 + 5 * (s - 1)) * 1.3));
    const virus = boss("Вирус Автозамена");
    expect(virus.hp).toBe(Math.round((650 + 5 * (virus.idx - SHADOW - 1)) * 1.2));
    expect(hpFloor(emp, 96)).toBe(24 * 96);
    expect(emp.time).toBe(5);
  });

  it("у Императора две формы, в последней — Третья буква и Все миры, бюджет 3", () => {
    const [f1, f2] = FORMS["Император Помарок"];
    expect(f1).toMatchObject({ at: 0.66, name: "Чернильный Колосс", spr: "emperor2" });
    expect(f2).toMatchObject({ at: 0.33, name: "Император Хаоса", budget: 3 });
    expect(f2.ab).toEqual(expect.arrayContaining(["third", "allworlds"]));
    // Третья буква у Императора только в последней форме
    expect(boss("Император Помарок").ab).not.toContain("third");
    expect(boss("Император Помарок").ab).toContain("exam");
    expect(FORMS["Вирус Автозамена"].map((f) => f.name)).toEqual(["Автозамена 2.0", "Вирус Перезагрузка"]);
  });

  it("у Чернильного Дракона нет вампира (иначе «Пишу сам» на сложных слишком тяжёл)", () => {
    expect(boss("Чернильный Дракон").ab).not.toContain("vampire");
    expect(boss("Чернильный Дракон").ab).toContain("double");
  });

  it("подлянки миров описаны, у всех боссов есть атака", () => {
    for (const k of ["hack", "lag", "third", "rune", "chomp", "matryoshka", "tug", "allworlds"])
      expect(AB[k]).toBeTruthy();
    for (const b of BOSSES.filter((x) => x.world >= 4)) expect(ATTACK[b.pal], b.name).toBeTruthy();
    expect(ATTACK.inkdragon.k).toBe("fire");
  });

  it("подлянки других миров у боссов 4–5 на месте (Мартышка у Робокота), неизвестные отбросились бы", () => {
    for (const b of BOSSES) for (const a of b.ab) expect(AB[a], `${b.name}: ${a}`).toBeTruthy();
    const raw = WORLDS.find((w) => w.n === 4).bosses.find((b) => b.name === "Робокот Мурлык").ab;
    expect(raw).toContain("monkey");
    expect(boss("Робокот Мурлык").ab).toEqual(raw.filter((k) => AB[k]));
  });

  it("комикс конца Акта 2: кадры с известными боссами и героем", () => {
    expect(ACT2_END.length).toBeGreaterThanOrEqual(3);
    for (const f of ACT2_END)
      for (const [, n] of f.cast || [])
        expect(
          BOSSES.some((b) => b.name === n),
          n,
        ).toBe(true);
    expect(ACT2_END.at(-1).hero).toBe(true);
  });
});

describe("Взлом", () => {
  it("1 → 2 → 3 открывает замок", () => {
    const l = lock();
    expect(lockPress(l, 1)).toBe("ok");
    expect(lockPress(l, 2)).toBe("ok");
    expect(lockPress(l, 3)).toBe("open");
    expect(l.open).toBe(true);
  });

  it("неверный порядок сбрасывает без штрафа; «1» сразу начинает заново", () => {
    const l = lock();
    lockPress(l, 1);
    expect(lockPress(l, 3)).toBe("reset");
    expect(l.next).toBe(1);
    expect(lockPress(l, 2)).toBe("reset");
    lockPress(l, 1);
    lockPress(l, 2);
    expect(lockPress(l, 1)).toBe("reset");
    expect(l.next).toBe(2); // «1» засчитана
    expect(lockPress(l, 2)).toBe("ok");
    expect(lockPress(l, 3)).toBe("open");
    expect(l.fails).toBe(3);
  });

  it("точки в трёх разных ячейках", () => {
    const r = seeded(9);
    for (let n = 0; n < 50; n++) {
      const s = lockSpots(r);
      expect(new Set(s).size).toBe(3);
      s.forEach((c) => expect(c).toBeGreaterThanOrEqual(0) && expect(c).toBeLessThan(HACK_CELLS));
    }
  });
});

describe("Лагалка", () => {
  it("проценты растут, но до конца не доходят — догружается сама", () => {
    expect(lagPercent(0)).toBe(1);
    expect(lagPercent(500)).toBeLessThan(lagPercent(1500));
    expect(lagPercent(LAG_AUTO)).toBeLessThan(100);
    expect(lagPercent(1e9)).toBe(99);
  });
});

describe("Печать", () => {
  it("мазок в сторону стрелки засчитан, кривой тоже", () => {
    expect(swipeOk("left", -40, 0)).toBe(true);
    expect(swipeOk("left", -40, 25)).toBe(true); // кривенько, но влево
    expect(swipeOk("up", 5, -60)).toBe(true);
    expect(swipeOk("down", 0, RUNE_MIN)).toBe(true);
  });

  it("короткий мазок, не туда и поперёк — не засчитаны", () => {
    expect(swipeOk("right", RUNE_MIN - 1, 0)).toBe(false);
    expect(swipeOk("right", -60, 0)).toBe(false);
    expect(swipeOk("up", 40, -10)).toBe(false);
    expect(swipeOk("down", 30, 31)).toBe(true);
    expect(swipeOk("down", 60, 31)).toBe(false);
  });
});

describe("Обжора", () => {
  it("кусает 1–2 буквы, не соседние, из разрешённых мест", () => {
    expect(chompCount(4)).toBe(1);
    expect(chompCount(8)).toBe(2);
    const r = seeded(3);
    for (let n = 0; n < 100; n++) {
      const cand = [0, 1, 2, 4, 5, 6, 7];
      const p = chompPick(cand, 2, r);
      expect(p).toHaveLength(2);
      p.forEach((i) => expect(cand).toContain(i));
      expect(Math.abs(p[1] - p[0])).toBeGreaterThan(1);
    }
    expect(chompPick([3], 2, r)).toEqual([3]);
  });
});

describe("Третья буква", () => {
  it("о/а → е, е/и → я, я/е → и", () => {
    expect(thirdLetter("о", "а")).toBe("е");
    expect(thirdLetter("а", "о")).toBe("е");
    expect(thirdLetter("е", "и")).toBe("я");
    expect(thirdLetter("я", "е")).toBe("и");
    expect(thirdLetter("у", "ю")).toBe("е");
  });

  it("не для согласных, удвоений и заглавных", () => {
    expect(thirdLetter("лл", "л")).toBe(null);
    expect(thirdLetter("б", "п")).toBe(null);
    expect(thirdLetter("М", "м")).toBe(null);
    expect(thirdLetter("о", "о")).toBe(null);
  });

  it("на настоящих словах третья буква всегда неверная и не совпадает с ловушкой; гласных мест большинство", () => {
    const entries = parseList(W12 + "," + W34);
    let places = 0,
      third = 0;
    for (const e of entries)
      for (const i of e.slots) {
        const s = e.segs[i];
        places++;
        const t = thirdLetter(s.c, s.w);
        if (!t) continue;
        third++;
        expect(t).not.toBe(s.c);
        expect(t).not.toBe(s.w);
      }
    expect(third / places).toBeGreaterThan(0.7);
  });
});

describe("Канат", () => {
  it("три верных подряд — рывок, узел в середину", () => {
    const t = tug();
    expect(tugPull(t, true)).toBe(null);
    expect(tugPull(t, true)).toBe(null);
    expect(tugPull(t, true)).toBe("jerk");
    expect(t.p).toBe(0);
  });

  it("ошибки тянут к герою; верный ответ отыгрывает", () => {
    const t = tug();
    tugPull(t, false);
    tugPull(t, false);
    expect(t.p).toBe(-2);
    tugPull(t, true);
    expect(tugPull(t, false)).toBe(null);
    expect(tugPull(t, false)).toBe("yank");
    expect(t.p).toBe(0);
    expect(TUG_END).toBe(3); // 7 делений
  });
});

describe("Матрёшка", () => {
  it("две куклы внутри: 50% и 25% жизней, потом настоящая победа", () => {
    const b = { ...boss("Клякса Прабабушка"), hp: 800 };
    expect(dollNext(b, 0)).toMatchObject({ hp: 400, doll: { name: "Клякса Бабушка" } });
    expect(dollNext(b, 1)).toMatchObject({ hp: 200, doll: { name: "Клякса Внучка" } });
    expect(dollNext(b, 2)).toBe(null);
    expect(dollNext({ hp: 800 }, 0)).toBe(null);
  });
});

describe("Все миры", () => {
  it("по кругу: караван → мартышка → фонарик → взлом → печать", () => {
    let k = 0;
    const seq = [];
    for (let n = 0; n < 7; n++) {
      const r = cycleNext(k, () => true);
      seq.push(r.key);
      k = r.k;
    }
    expect(seq).toEqual([...ALL_WORLDS, ...ALL_WORLDS.slice(0, 2)]);
  });

  it("подлянки миров, которых нет, пропускаются", () => {
    const have = ["caravan", "hack", "rune"];
    let k = 0;
    const seq = [];
    for (let n = 0; n < 4; n++) {
      const r = cycleNext(k, (x) => have.includes(x));
      seq.push(r.key);
      k = r.k;
    }
    expect(seq).toEqual(["caravan", "hack", "rune", "caravan"]);
    expect(cycleNext(0, () => false)).toBe(null);
  });
});
