// Вещи Акта 2: открытие по ходу мира, трофеи боссов миров, супер-удар, рост Клинка Владыки Слова, наборы миров.
import { describe, expect, it } from "vitest";
import { ITEM, ITEMS, RARITY, rarityOf } from "../src/content/items.js";
import { BOSSES, bossIdx } from "../src/content/bosses.js";
import { WORLDS } from "../src/content/worlds/index.js";
import { BOSS_PRIZE, EMPEROR, SHOP_WORLDS, prizesOf, wordbladeDmg, wordbladeStage } from "../src/content/worlditems.js";
import { PET_EGGS } from "../src/content/pets.js";
import { SETS, setBonus } from "../src/content/sets.js";
import { freshProfile, grantPrizes, migrateProfile } from "../src/state/migrations.ts";
import { P } from "../src/state/profile.ts";
import { gear } from "../src/progress/gear.js";
import { itemLocked, lockText, worldReady } from "../src/progress/unlocks.js";
import { superExtra, superStep, volleyDmg, raging, every } from "../src/progress/superrules.js";

const base = () => ({ ...freshProfile(), equip: { ...freshProfile().equip } });
const upTo = (name) => Array.from({ length: bossIdx(name) + 1 }, (_, i) => i);
const act2 = ITEMS.filter((i) => i.opens);

describe("вещи миров открываются по ходу мира", () => {
  it("25 вещей миров: по 5 на мир в разных слотах, 4 в лавке и трофей", () => {
    for (const w of SHOP_WORLDS) {
      const items = ITEMS.filter((i) => i.world === w.n);
      expect(items).toHaveLength(5);
      expect(new Set(items.map((i) => i.slot)).size).toBe(5);
      expect(items.filter((i) => i.trophy)).toHaveLength(1);
      expect(items.filter((i) => i.wkey === "first").map((i) => i.slot)).toHaveLength(2);
      expect(items.filter((i) => i.wkey === "fifth")).toHaveLength(2);
    }
  });

  it("оружие мира и самая дешёвая вещь — на первом боссе, ещё две — на пятом", () => {
    for (const w of SHOP_WORLDS) {
      const shop = ITEMS.filter((i) => i.world === w.n && !i.trophy);
      const first = shop.filter((i) => i.wkey === "first");
      const cheapest = shop.reduce((a, b) => (a.price < b.price ? a : b));
      expect(first).toContain(cheapest);
      const weapon = shop.find((i) => i.slot === "weapon");
      if (weapon) expect(first).toContain(weapon);
    }
  });

  it("имена боссов, которые открывают вещи, совпадают с мирами в игре", () => {
    for (const w of WORLDS) {
      const names = w.bosses.map((b) => b.name);
      expect(SHOP_WORLDS[w.n - 1]).toMatchObject({ first: names[0], fifth: names[4], boss: names[9] });
    }
  });

  it("мир 1: до Верблюда всё закрыто, после него — сабля и аура, после Миража — ещё две", () => {
    const p = { ...base(), beaten: upTo("Тень Короля") };
    const w1 = ITEMS.filter((i) => i.world === 1 && !i.trophy);
    expect(w1.every((i) => itemLocked(i, p))).toBe(true);
    p.beaten = upTo("Верблюд Двугорбый");
    expect(w1.filter((i) => !itemLocked(i, p)).map((i) => i.id)).toEqual(["sandsaber", "sandaura"]);
    p.beaten = upTo("Мираж Миражкин");
    expect(w1.every((i) => !itemLocked(i, p))).toBe(true);
    expect(lockText(ITEM.carpet)).toBe("Пустыня: победи 5 боссов");
    expect(lockText(ITEM.sandsaber)).toBe("Пустыня: победи первого босса");
  });

  it("мир 3: Нетопырь открывает самоцветы и броненосца, Бур отдаёт кирку", () => {
    if (bossIdx("Бур-Буквоед") < 0) return;
    const p = { ...base(), beaten: upTo("Нетопырь Потёмкин") };
    expect(ITEMS.filter((i) => i.world === 3 && !itemLocked(i, p)).map((i) => i.id)).toEqual([
      "gemaura",
      "armadillopet",
    ]);
    const w3 = WORLDS.find((w) => w.n === 3);
    expect(prizesOf("Бур-Буквоед", w3.prize)).toEqual(["crystalpick"]);
  });

  it("Император открывает ГИПЕР (уровень — отдельно), до него ГИПЕР закрыт", () => {
    if (bossIdx(EMPEROR) < 0) return;
    const hyper = ITEMS.filter((i) => i.hyper);
    expect(hyper.every((i) => itemLocked(i, { ...base(), beaten: upTo("Замазка Корректорша") }))).toBe(true);
    expect(hyper.every((i) => !itemLocked(i, { ...base(), beaten: upTo(EMPEROR) }))).toBe(true);
    expect(lockText(ITEM.starstaff)).toBe("Победи Императора Помарка");
    expect(BOSSES[bossIdx(EMPEROR)].final).toBe(true);
  });

  it("башня вещи миров не открывает", () => {
    const p = { ...base(), towerBest: 100, beaten: [] };
    expect(act2.every((i) => itemLocked(i, p))).toBe(true);
  });

  it("боссов мира ещё нет в игре — вещи закрыты, в лавке «ещё в пути»", () => {
    for (const i of act2.filter((x) => !worldReady(x))) {
      expect(itemLocked(i, { ...base(), beaten: BOSSES.map((_, k) => k) })).toBe(true);
      expect(lockText(i)).toMatch(/в пути|После Императора/);
    }
  });

  it("ГИПЕР: 5 вещей уровней 44–49, от 120 000, открывает Император", () => {
    const hyper = ITEMS.filter((i) => i.hyper);
    expect(hyper.map((i) => i.lvl).sort()).toEqual([44, 45, 46, 48, 49]);
    expect(hyper.every((i) => i.opens === EMPEROR && RARITY(i.price)[0] === "ГИПЕР")).toBe(true);
    expect(RARITY(119999)[0]).toBe("УЛЬТРА");
    expect(rarityOf(ITEM.sphinxhelm)[0]).toBe("ТРОФЕЙ");
    expect(rarityOf(ITEM.wordblade)[0]).toBe("ТРОФЕЙ АКТА 2");
  });
});

describe("трофеи боссов миров", () => {
  it("Сфинкс отдаёт Шлем Сфинкса (prize мира 1), Змей — яйцо Змейки", () => {
    const w1 = WORLDS.find((w) => w.n === 1);
    expect(prizesOf("Сфинкс Загадкин", w1.prize)).toEqual(["sphinxhelm"]);
    expect(PET_EGGS.find((e) => e.pet === "snakepet")).toMatchObject({ boss: "Змей Многоточие", need: 150 });
  });

  it("у каждого трофея есть, кто его отдаёт; у Императора — Крылья Бездны и Клинок", () => {
    const given = new Set([...Object.values(BOSS_PRIZE).flat(), "sphinxhelm", "snakepet"]);
    expect(ITEMS.filter((i) => i.trophy).every((i) => given.has(i.id))).toBe(true);
    expect(prizesOf(EMPEROR)).toEqual(["abysswings", "wordblade"]);
    expect(
      Object.values(BOSS_PRIZE)
        .flat()
        .every((id) => ITEM[id]?.trophy),
    ).toBe(true);
  });

  it("трофеи не продаются и не лежат в стартовом профиле", () => {
    const p = freshProfile();
    expect(ITEMS.filter((i) => i.trophy).every((i) => i.price === 0 && i.gift && !p.owned[i.id])).toBe(true);
  });

  it("победившим Сфинкса раньше трофей выдаётся один раз", () => {
    const sph = bossIdx("Сфинкс Загадкин");
    const p = { ...base(), owned: { ...freshProfile().owned }, beaten: [sph] };
    expect(grantPrizes(p)).toEqual(["sphinxhelm"]);
    expect(p.owned.sphinxhelm).toBe(1);
    expect(grantPrizes(p)).toEqual([]);
    const m = migrateProfile({ ...base(), beaten: upTo("Сфинкс Загадкин") });
    expect(m.owned.sphinxhelm).toBe(1);
    expect(m.wordblade).toBe(0);
  });
});

describe("супер-удар", () => {
  it("+1 за верный ответ, +2 за «Пишу сам», полная шкала срабатывает сама и обнуляется", () => {
    let pts = 0,
      fired = 0;
    for (let k = 0; k < 9; k++) {
      const st = superStep(pts, 8, false);
      pts = st.pts;
      fired += st.fire;
    }
    expect(fired).toBe(1);
    expect(pts).toBe(0);
    expect(superStep(0, 8, true)).toEqual({ fire: false, pts: 2 });
    expect(superStep(7, 8, true)).toEqual({ fire: false, pts: 8 });
    expect(superStep(8, 8, false)).toEqual({ fire: true, pts: 0 });
  });

  it("удар героя × 1.5: добавка — половина", () => {
    expect(superExtra(40)).toBe(20);
    expect(superExtra(81)).toBe(41);
  });

  it("супер есть у 6 видов оружия миров, Клинка и Посоха; набор «Неон» — шкала 6", () => {
    expect(ITEMS.filter((i) => i.super).map((i) => i.id)).toEqual([
      "sandsaber",
      "vinewhip",
      "crystalpick",
      "neondisc",
      "lightspear",
      "wordblade",
      "starstaff",
    ]);
    const neon = SETS.find((s) => s.id === "neon").items;
    const eq = { ...P.equip };
    for (const id of neon) eq[ITEM[id].slot] = id;
    expect(gear(eq).superNeed).toBe(6);
    expect(gear({ ...P.equip, weapon: "sandsaber" })).toMatchObject({ super: "samum", superNeed: 8 });
  });

  it("залпы: Змейка от урона питомца ×2, Робо-сова от удара героя ×2.5; ярость на 1–2 сердцах", () => {
    const g = { petDmg: 4 };
    expect(volleyDmg(ITEM.snakepet.volley, g, 30)).toBe(8);
    expect(volleyDmg(ITEM.owlpet.volley, g, 30)).toBe(75);
    expect(every(10, 5) && !every(0, 5) && !every(4, 5)).toBe(true);
    expect([raging({ rage: true }, 2), raging({ rage: true }, 3), raging({}, 1)]).toEqual([true, false, false]);
  });
});

describe("Клинок Владыки Слова растёт", () => {
  it("400 → 650: +50 каждые 300 верных ответов, 5 ступеней", () => {
    expect([0, 299, 300, 900, 1500, 99999].map(wordbladeDmg)).toEqual([40, 40, 45, 55, 65, 65]);
    expect([0, 600, 5000].map(wordbladeStage)).toEqual([0, 2, 5]);
  });

  it("gear() берёт урон Клинка из профиля", () => {
    const was = P.wordblade;
    P.wordblade = 0;
    const eq = { ...P.equip, weapon: "wordblade", pet: "nopet" };
    const d0 = gear(eq).dmg;
    P.wordblade = 600;
    expect(gear(eq).dmg - d0).toBe(10);
    P.wordblade = was;
  });
});

describe("наборы миров", () => {
  const wear = (id) => {
    const eq = { ...P.equip };
    for (const x of SETS.find((s) => s.id === id).items) eq[ITEM[x].slot] = x;
    return eq;
  };

  it("каждый мир — набор из своих 5 вещей: за 3 +1 сердце, за 5 — сила мира", () => {
    for (const w of SHOP_WORLDS) {
      const ids = ITEMS.filter((i) => i.world === w.n).map((i) => i.id);
      const set = SETS.find((s) => ids.every((id) => s.items.includes(id)));
      expect(set.items).toHaveLength(5);
      expect(set.tiers.map((t) => t.n)).toEqual([3, 5]);
    }
  });

  it("силы за 5: Мираж, Лиана, Самоцвет (крит +0.5), Перегрузка, Созвездие (крит с серии 2)", () => {
    expect(setBonus(wear("desert"))).toMatchObject({ mirage: true, hearts: 1 });
    expect(setBonus(wear("jungle")).liana).toBe(true);
    expect(gear(wear("cave")).critMult).toBe(3); // броненосец ×2.5 + самоцвет 0.5
    expect(gear(wear("abyss")).critAt).toBe(2);
    expect(gear(wear("abyss"))).toMatchObject({ counter: true, rage: true });
  });
});
