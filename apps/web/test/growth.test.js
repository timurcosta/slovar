// Развитие: открытие вещей башни кампанией, наборы, рост питомцев, яйца и их миграция.
import { describe, expect, it } from "vitest";
import { ITEM, ITEMS } from "../src/content/items.js";
import { bossIdx } from "../src/content/bosses.js";
import { PET_EGGS, petStage } from "../src/content/pets.js";
import { SETS, setBonus, setsWorn } from "../src/content/sets.js";
import { freshProfile, grantEggs, migrateProfile } from "../src/state/migrations.ts";
import { P } from "../src/state/profile.ts";
import { gear } from "../src/progress/gear.js";
import { floorKey, itemLocked, lockText } from "../src/progress/unlocks.js";

const shadow = bossIdx("Тень Короля"),
  cactus = bossIdx("Кактус Колючка");
const base = { ...freshProfile(), equip: { ...freshProfile().equip } };

describe("вещи башни открывает кампания", () => {
  const floored = ITEMS.filter((i) => i.floor);
  const low = floored.filter((i) => i.floor <= 15),
    high = floored.filter((i) => i.floor > 15);

  it("без башни и без Тени всё с этажом закрыто", () => {
    expect(floored.every((i) => itemLocked(i, { ...base, towerBest: 5, beaten: [0, 1, 2] }))).toBe(true);
  });

  it("победа над Тенью Короля открывает этажи 10–15, но не выше", () => {
    const p = { ...base, towerBest: 5, beaten: [shadow] };
    expect(low.map((i) => i.id).sort()).toEqual(
      ["scythe", "dragonarmor", "dragonhelm", "phoenix", "cyberwolf", "dragonfire", "alienc"].sort(),
    );
    expect(low.every((i) => !itemLocked(i, p))).toBe(true);
    expect(high.every((i) => itemLocked(i, p))).toBe(true);
  });

  it("башня открывает как раньше", () => {
    const p = { ...base, towerBest: 30, beaten: [] };
    expect(floored.filter((i) => !itemLocked(i, p)).every((i) => i.floor <= 30)).toBe(true);
    expect(itemLocked(ITEM.dragonblade, p)).toBe(false);
    expect(itemLocked(ITEM.annihilator, p)).toBe(true);
  });

  it("в магазине написано, чем открывается; боссов миров пока нет — только башня", () => {
    expect(lockText(ITEM.scythe)).toBe("Этаж 10 башни или победа над Тенью Короля");
    // ключ — по имени босса, а не по индексу
    expect(floorKey(ITEM.dragonhelm).idx).toBe(shadow);
    if (bossIdx("Сфинкс Загадкин") < 0) expect(lockText(ITEM.railgun)).toBe("Башня: 20 этаж");
    expect(itemLocked({ id: "x", floor: 0 }, base)).toBe(false);
  });
});

describe("наборы", () => {
  it("вещи наборов существуют, у каждого бонус за 3 (у набора из 2 вещей — за 2)", () => {
    for (const s of SETS) {
      expect(s.items.every((id) => ITEM[id])).toBe(true);
      expect(s.tiers[0]).toMatchObject({ n: Math.min(3, s.items.length), text: "+1 сердце" });
    }
  });

  it("считаются надетые вещи, одна — ещё не бонус", () => {
    const eq = { ...base.equip, helmet: "knight", armor: "steel" };
    expect(setsWorn(eq).find((x) => x.set.id === "knight")).toMatchObject({ n: 2, max: 3, tiers: [] });
    expect(setBonus(eq).hearts).toBe(0);
    expect(setBonus({ ...eq, back: "cape" }).hearts).toBe(1);
  });

  it("не больше +2 сердец, силы за 4 и 5", () => {
    const eq = {
      weapon: "goldsword",
      armor: "goldarmor",
      helmet: "crown",
      costume: "goldc",
      back: "dragonwings",
      pet: "minidragon",
      aura: "dragonfire",
    };
    expect(setBonus(eq)).toMatchObject({ hearts: 2, shine: true, breath2: false, bark: false });
    const cyber = { ...base.equip, armor: "cyber", helmet: "visor", costume: "cyberninja", pet: "robodog" };
    expect(setBonus(cyber)).toMatchObject({ hearts: 1, bark: true });
    const dragon = {
      weapon: "dragonblade",
      armor: "dragonarmor",
      helmet: "dragonhelm",
      back: "dragonwings",
      pet: "minidragon",
      aura: "noaura",
      costume: "school",
    };
    expect(setBonus(dragon)).toMatchObject({ hearts: 1, breath2: true });
  });

  it("gear(): сердце за набор, огонь дважды удваивает долю дракона", () => {
    P.equip = { ...base.equip, helmet: "knight", armor: "steel", back: "cape" };
    P.up = { str: 0, hp: 0, time: 0, gold: 0 };
    P.lep = 0;
    P.petXp = {};
    const g = gear();
    expect(g.setHearts).toBe(1);
    expect(g.maxH).toBe(5 + 2 + 1); // 5 + Стальная броня 2 + набор
    const dragon = {
      weapon: "dragonblade",
      armor: "dragonarmor",
      helmet: "dragonhelm",
      back: "dragonwings",
      pet: "minidragon",
      aura: "noaura",
      costume: "school",
    };
    expect(gear(dragon).petDmg).toBe(6);
    expect(gear({ ...dragon, helmet: "nohelmet" }).petDmg).toBe(3);
  });
});

describe("рост питомцев", () => {
  it("ступени: 500 и 2000 верных", () => {
    expect([0, 499, 500, 1999, 2000, 99999].map(petStage)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("взрослый и легенда бьют сильнее; у «без питомца» урона нет", () => {
    P.equip = { ...base.equip, pet: "cat" };
    P.petXp = { cat: 499 };
    expect(gear().petDmg).toBe(2);
    P.petXp = { cat: 500 };
    expect(gear().petDmg).toBe(3);
    P.petXp = { cat: 2000 };
    expect(gear().petDmg).toBe(4);
    P.equip = { ...base.equip };
    P.petXp = { nopet: 5000 };
    expect(gear().petDmg).toBe(0);
  });
});

describe("яйца", () => {
  it("Кактусёнок за Кактуса Колючку, питомец из яйца не стартовый", () => {
    expect(PET_EGGS[0]).toMatchObject({ pet: "cactuspet", boss: "Кактус Колючка", need: 50 });
    expect(cactus).toBeGreaterThan(0);
    expect(ITEM.cactuspet).toMatchObject({ slot: "pet", gift: true, egg: true });
    expect(freshProfile().owned.cactuspet).toBeUndefined();
    expect(freshProfile().eggs).toEqual({});
  });

  it("grantEggs: выдаёт один раз, не тем, у кого уже есть питомец", () => {
    const p = { ...freshProfile(), beaten: [0, cactus] };
    expect(grantEggs(p)).toEqual(["cactuspet"]);
    expect(p.eggs).toEqual({ cactuspet: 0 });
    p.eggs.cactuspet = 20;
    expect(grantEggs(p)).toEqual([]);
    expect(p.eggs.cactuspet).toBe(20);
    const hatched = { ...freshProfile(), beaten: [cactus], owned: { cactuspet: 1 }, eggs: {} };
    expect(grantEggs(hatched)).toEqual([]);
    expect(grantEggs({ ...freshProfile(), beaten: [0, 1] })).toEqual([]);
  });
});

describe("миграция: рост и яйца", () => {
  it("старое сохранение получает пустые поля, победившие Кактуса — яйцо", () => {
    const old = migrateProfile({ rv: 3, xpv: 2, xp: 5000, beaten: [0, 1, 2, 3, 4, 5, 6] });
    expect(old.petXp).toEqual({});
    expect(old.eggs).toEqual({ cactuspet: 0 });
    expect(migrateProfile(old)).toEqual(old);
  });

  it("rv 2: Кактус ищется по имени после переноса индексов", () => {
    // в rv 2 Кактус Колючка был пятым (индекс 5), сейчас 6
    const p = migrateProfile({ rv: 2, xpv: 2, beaten: [0, 1, 2, 3, 4, 5] });
    expect(p.beaten).toContain(cactus);
    expect(p.eggs).toEqual({ cactuspet: 0 });
    expect(migrateProfile({ rv: 2, xpv: 2, beaten: [0, 1, 2, 3, 4] }).eggs).toEqual({});
  });

  it("свой прогресс сохраняется, битые поля заменяются пустыми", () => {
    const p = migrateProfile({ rv: 3, xpv: 2, petXp: { cat: 700 }, eggs: { cactuspet: 31 }, beaten: [cactus] });
    expect(p.petXp).toEqual({ cat: 700 });
    expect(p.eggs).toEqual({ cactuspet: 31 });
    const bad = migrateProfile({ rv: 3, xpv: 2, petXp: [1, 2], eggs: "x" });
    expect(bad.petXp).toEqual({});
    expect(bad.eggs).toEqual({});
  });
});
