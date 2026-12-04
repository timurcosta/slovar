// Акт 2, миры 2–3: боссы и формы, правила Мартышки, Сонной песенки, Фонарика, Самоцветов, Дуэта и Комбо-щита — без DOM.
import { describe, expect, it } from "vitest";
import { AB, ATTACK, BOSSES, FORMS, SHADOW, bossIdx } from "../src/content/bosses.js";
import { ARENA } from "../src/content/arenas.js";
import { BLINK, PALS, SPR } from "../src/content/sprites.js";
import { pickTricks, OLD_MANUAL } from "../src/battle/tricks/budget.js";
import { MONKEY_PATH, WAKE_TAPS, monkeyKey, nap, wakeTap } from "../src/battle/tricks/rules-w2.js";
import { TORCH_LIFT, gemCount, gemSpots, torchSpot } from "../src/battle/tricks/rules-w3.js";
import { duoAb, duoAlive, duoNext, duoSplit, duoSync } from "../src/battle/challenges/duo-rules.js";
import { COMBO_N, comboHit, comboMiss, comboShield } from "../src/battle/challenges/combo-rules.js";
import { floorKey } from "../src/progress/unlocks.js";
import { migrateProfile } from "../src/state/migrations.ts";

const seeded =
  (seed = 1) =>
  () =>
    ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const world = (n) => BOSSES.filter((b) => b.world === n);

describe("миры 2–3: боссы", () => {
  it("джунгли — 47–56, с Росянки бюджет 2, Змей — босс мира; пещеры — 57–66, бюджет 2, Бур — босс мира", () => {
    const w2 = world(2),
      w3 = world(3);
    expect(w2.map((b) => b.idx)).toEqual([47, 48, 49, 50, 51, 52, 53, 54, 55, 56]);
    expect(w3.map((b) => b.idx)).toEqual([57, 58, 59, 60, 61, 62, 63, 64, 65, 66]);
    expect(w2.map((b) => b.budget)).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2, 2]);
    expect(w3.every((b) => b.budget === 2 && b.time === 5)).toBe(true);
    expect(w2.at(-1)).toMatchObject({ name: "Змей Многоточие", boss: true, hp: 894 });
    expect(w3.at(-1)).toMatchObject({ name: "Бур-Буквоед", boss: true, hp: 954 });
    // формула не менялась: жизни +5 за босса, ступень +0.4
    expect(w2[0]).toMatchObject({ hp: 700, lvl: 32 });
    expect(w3[8]).toMatchObject({ name: "Истуканы Подлежащее и Сказуемое", hp: 790, pl: true });
  });

  it("имена совпадают с предложением: по ним магазин открывает вещи этажей 30–35", () => {
    expect(bossIdx("Змей Многоточие")).toBe(56);
    expect(bossIdx("Бур-Буквоед")).toBe(66);
    expect(floorKey({ floor: 30 })).toMatchObject({ boss: "Змей Многоточие", idx: 56 });
  });

  it("у всех боссов и форм миров есть спрайт, палитра с морганием, атака, арена мира и описания подлянок", () => {
    for (const b of [...world(2), ...world(3)]) {
      expect(SPR[b.spr], b.name).toBeTruthy();
      expect(BLINK[b.pal], b.name).toBeTruthy();
      expect(ATTACK[b.pal], b.name).toBeTruthy();
      expect(ARENA[b.pal], b.name).toBe(b.world === 2 ? "jungle" : "cave");
      for (const f of FORMS[b.name] || []) {
        expect(SPR[f.spr || b.spr], f.name).toBeTruthy();
        for (const a of [].concat(f.ab)) expect(AB[a], `${f.name}: ${a}`).toBeTruthy();
      }
    }
    // перекрасок не больше трёх из двадцати: Пиранья, Нетопырь, Светлячок
    const own = new Set([...world(2), ...world(3)].map((b) => b.spr));
    expect(["shark", "bat", "slime"].every((s) => own.has(s))).toBe(true);
    expect([...world(2), ...world(3)].filter((b) => ["shark", "bat", "slime"].includes(b.spr)).length).toBe(3);
  });

  it("у голов Дуэта свои палитры (когда спрашивает и когда осталась одна), с морганием", () => {
    const heads = [...FORMS["Змей Многоточие"][0].duo, ...BOSSES[65].duo];
    for (const h of heads)
      for (const p of [h.pal, h.solo]) {
        expect(PALS[p], `${h.name}: ${p}`).toBeTruthy();
        expect(BLINK[p], `${h.name}: ${p}`).toBeTruthy();
      }
  });

  it("новые подлянки ручные: бюджет их считает, пассивный Бой без часов — нет", () => {
    const manual = [...OLD_MANUAL, "monkey", "sleep", "torch", "gems"];
    const on = pickTricks(["sleep", "notimer", "double"], 1, [], manual, () => true, seeded(3));
    expect([...on]).toEqual(["sleep"]);
    const two = pickTricks(["gems", "torch", "armor", "duo"], 2, [], manual, () => true, seeded(5));
    expect([...two].sort()).toEqual(["gems", "torch"]);
  });
});

describe("мир 2 открывается за Сфинксом", () => {
  it("у прошедшего пустыню открыта Мартышка, у прошедшего джунгли — Нетопырь", () => {
    const desert = Array.from({ length: SHADOW + 11 }, (_, i) => i); // 0…46, Сфинкс — 46
    expect(migrateProfile({ rv: 4, xpv: 2, unlocked: 46, beaten: desert }).unlocked).toBe(bossIdx("Мартышка Списушка"));
    const jungle = Array.from({ length: 57 }, (_, i) => i);
    expect(migrateProfile({ rv: 4, xpv: 2, unlocked: 56, beaten: jungle }).unlocked).toBe(bossIdx("Нетопырь Потёмкин"));
    // кто ещё не победил Сфинкса, в джунгли не попадает
    expect(migrateProfile({ rv: 4, xpv: 2, unlocked: 46, beaten: desert.slice(0, -1) }).unlocked).toBe(46);
  });
});

describe("Мартышка", () => {
  it("кнопку возвращает её клавиша (1 / ←, 2 / →), поле в «Пишу сам» — любая", () => {
    expect(monkeyKey(0, "1")).toBe(true);
    expect(monkeyKey(0, "ArrowLeft")).toBe(true);
    expect(monkeyKey(0, "2")).toBe(false); // другой клавишей отвечают оставшейся кнопкой
    expect(monkeyKey(1, "2")).toBe(true);
    expect(monkeyKey(1, "ArrowRight")).toBe(true);
    expect(monkeyKey("t", "ы")).toBe(true);
  });
  it("бегает по сцене, не выходя за край", () => {
    for (const [x, y] of MONKEY_PATH) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(90);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(90);
    }
  });
});

describe("Сонная песенка", () => {
  it("герой просыпается со второго нажатия", () => {
    const s = nap();
    expect(wakeTap(s)).toBe(false);
    expect(wakeTap(s)).toBe(WAKE_TAPS === 2);
  });
});

describe("Фонарик", () => {
  const box = { left: 100, top: 50, width: 200, height: 60 };
  it("мышь светит прямо под собой, палец — чуть выше себя", () => {
    expect(torchSpot(150, 80, box, false)).toEqual({ x: 50, y: 30 });
    expect(torchSpot(150, 80 + TORCH_LIFT, box, true)).toEqual({ x: 50, y: 30 });
  });
  it("пятно не уходит со слова", () => {
    expect(torchSpot(0, 0, box, false)).toEqual({ x: 0, y: 0 });
    expect(torchSpot(999, 999, box, true)).toEqual({ x: 200, y: 60 });
  });
});

describe("Самоцветы", () => {
  it("2–4 кристалла", () => {
    const r = seeded(7);
    for (let i = 0; i < 50; i++) {
      const n = gemCount(r);
      expect(n >= 2 && n <= 4).toBe(true);
    }
    expect(gemCount(() => 0)).toBe(2);
    expect(gemCount(() => 0.999)).toBe(4);
  });
  it("первый — на пропуске, остальные по слову и не друг на друге", () => {
    const xs = gemSpots(4, 90, 240, seeded(11));
    expect(xs[0]).toBe(90);
    expect(xs.length).toBe(4);
    for (const x of xs) expect(x >= 0 && x <= 240).toBe(true);
    for (let i = 0; i < xs.length; i++)
      for (let j = i + 1; j < xs.length; j++) expect(Math.abs(xs[i] - xs[j])).toBeGreaterThanOrEqual(26);
  });
});

describe("Дуэт", () => {
  it("жизни делятся поровну, первой спрашивает голова Раз, потом по очереди", () => {
    const d = duoSplit(501);
    expect(d.hp).toEqual([251, 250]);
    expect(duoNext(d)).toBe(0);
    expect(duoNext(d)).toBe(1);
    expect(duoNext(d)).toBe(0);
  });
  it("урон — той, что спрашивала, лишний — второй; павшая больше не спрашивает", () => {
    const d = duoSplit(200);
    duoNext(d); // спрашивает 0
    expect(duoSync(d, 170)).toEqual({ total: 170, fell: [] });
    expect(d.hp).toEqual([70, 100]);
    const r = duoSync(d, 60); // удар на 110: 70 снесли нулевой, 40 — первой
    expect(r.fell).toEqual([0]);
    expect(d.hp).toEqual([0, 60]);
    expect(duoAlive(d)).toBe(1);
    expect(duoNext(d)).toBe(1);
    expect(duoNext(d)).toBe(1);
  });
  it("лечение (вампир) — той, что спрашивала, не выше её запаса; павшие не оживают", () => {
    const d = duoSplit(200);
    duoNext(d);
    duoSync(d, 150); // [50, 100]
    expect(duoSync(d, 230)).toEqual({ total: 200, fell: [] }); // сверх запаса не лечит
    expect(d.hp).toEqual([100, 100]);
    duoSync(d, 100); // [0, 100]
    duoNext(d);
    duoSync(d, 90);
    expect(duoSync(d, 140).total).toBe(100); // [0, 100]: нулевая не ожила
    expect(d.hp).toEqual([0, 100]);
  });
  it("подлянки слова — свои у той, что спрашивает, плюс общие", () => {
    const heads = [{ ab: ["sleep"] }, { ab: ["monkey"] }];
    const ab = ["monkey", "sleep", "swap", "duo", "enrage"];
    expect(duoAb(ab, heads, 0)).toEqual(["sleep", "swap", "duo", "enrage"]);
    expect(duoAb(ab, heads, 1)).toEqual(["monkey", "swap", "duo", "enrage"]);
  });
});

describe("Комбо-щит", () => {
  it("режет удар вдвое, на серии 3 лопается, ошибка — отрастает", () => {
    const s = comboShield();
    expect(comboHit(s, 1, 40)).toEqual({ dmg: 20, broke: false });
    expect(comboHit(s, 2, 41)).toEqual({ dmg: 21, broke: false });
    expect(comboHit(s, COMBO_N, 40)).toEqual({ dmg: 40, broke: true });
    expect(comboHit(s, 4, 40)).toEqual({ dmg: 40, broke: false });
    expect(comboMiss(s)).toBe(true);
    expect(comboHit(s, 1, 1)).toEqual({ dmg: 1, broke: false }); // меньше 1 не бывает
    expect(comboHit(s, 1, 0)).toEqual({ dmg: 0, broke: false }); // удар в Панцирь
    expect(comboMiss(s)).toBe(false); // щит и так стоял
  });
});
