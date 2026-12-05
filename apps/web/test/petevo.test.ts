// Эволюция питомцев: облик и имена ступеней у каждого питомца, ульта, имя питомца, миграция показанных превращений.
import { describe, expect, it } from "vitest";
import { ITEMS } from "../src/content/items.js";
import { PET_SPR as SPR, PET_STAGES } from "../src/content/pets.js";
import {
  PET_EVO as EVO,
  PET_ULT as ULT,
  petCap,
  petPixels as pix,
  stageAcc,
  stageName,
} from "../src/content/petforms.js";
import {
  ULT_AT,
  cleanPetName,
  cleanPetNames,
  evolvePending,
  seenStages,
  ultAllowed,
  ultCount,
  ultDealt,
  ultDmg,
  ultFresh,
} from "../src/content/petrules.ts";
import { freshProfile, migrateProfile } from "../src/state/migrations.ts";

const PET_SPR = SPR as Record<string, string>,
  PET_EVO = EVO as Record<string, unknown[]>,
  PET_ULT = ULT as Record<string, { name: string }>;
const petPixels = (id: string, lv: number, f: number) =>
  pix(id, lv, f) as { px: [number, number, string][]; top: number; w: number };
const pets = (ITEMS as { id: string; slot: string; dmgPlus?: number }[]).filter(
  (i) => i.slot === "pet" && PET_SPR[i.id],
);

describe("облик по ступеням", () => {
  it("у каждого питомца из лавки, яйца и Акта 2 три ступени с именами и ульта", () => {
    expect(pets.length).toBeGreaterThanOrEqual(13);
    for (const { id } of pets) {
      expect(PET_EVO[id], id).toHaveLength(PET_STAGES.length);
      for (let lv = 0; lv < 3; lv++) {
        expect(stageName(id, lv), `${id} ${lv}`).toBeTruthy();
        expect(stageAcc(id, lv), `${id} ${lv}`).toBeTruthy();
      }
      expect(new Set([0, 1, 2].map((lv) => stageName(id, lv))).size, id).toBe(3);
      expect(PET_ULT[id]?.name, id).toBeTruthy();
    }
  });

  it("взрослый и легенда выглядят иначе, чем малыш и друг друга", () => {
    const sig = (id: string, lv: number) =>
      JSON.stringify([...petPixels(id, lv, 0).px].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    for (const { id } of pets) {
      expect(sig(id, 1), id).not.toBe(sig(id, 0));
      expect(sig(id, 2), id).not.toBe(sig(id, 1));
    }
  });

  it("облик стоит на земле, не уходит влево и влезает в холст героя", () => {
    for (const { id } of pets)
      for (let lv = 0; lv < 3; lv++)
        for (const f of [0, 1]) {
          const { px, top, w } = petPixels(id, lv, f);
          expect(px.length, `${id} ${lv}/${f}`).toBeGreaterThan(20);
          // дрон висит в воздухе — его выхлоп может быть ниже линии
          expect(Math.max(...px.map((p) => p[1])), `${id} ${lv}/${f}`).toBeLessThanOrEqual(id === "drone" ? 0 : -1);
          expect(Math.min(...px.map((p) => p[0])), `${id} ${lv}/${f}`).toBeGreaterThanOrEqual(0);
          expect(-top, `${id} ${lv}/${f}: высота`).toBeLessThanOrEqual(22); // H 27 + запас TOP 4, минус место над питомцем
          expect(w, `${id} ${lv}/${f}: ширина`).toBeLessThanOrEqual(20);
          for (const [, , c] of px) expect(c, `${id} ${lv}/${f}`).toMatch(/^#[0-9a-f]{6}$/i);
        }
  });

  it("у малыша облик прежний: кадры спрайта и тюбетейка по PET_CAP", () => {
    const rows = PET_SPR.cat.trim().split("\n");
    expect(petPixels("cat", 0, 0).top).toBe(-rows.length);
    expect(petCap("cat", 0, 0)).toEqual([3, 2 - rows.length, 5]);
  });
});

describe("ульта", () => {
  it("урон 5 × dmgPlus у взрослого и 10 × у легенды, у малыша нет", () => {
    expect(ultDmg(2, 0)).toBe(0);
    expect(ultDmg(2, 1)).toBe(10);
    expect(ultDmg(2, 2)).toBe(20);
    expect(ultDmg(10, 1)).toBe(50);
    expect(ultDmg(10, 2)).toBe(100);
  });

  it("только у выросшего питомца и не в задании Ралины", () => {
    expect(ultAllowed("campaign", 1, 2)).toBe(true);
    expect(ultAllowed("training", 2, 3)).toBe(true);
    expect(ultAllowed("task", 2, 3)).toBe(false);
    expect(ultAllowed("duel", 2, 3)).toBe(false); // дуэль — честная гонка ответов, призрак не ждёт ульту
    expect(ultAllowed("campaign", 0, 3)).toBe(false);
    expect(ultAllowed("campaign", 2, 0)).toBe(false);
  });

  it(`заряжается за ${ULT_AT} верных и один раз за бой`, () => {
    const u = ultFresh();
    for (let i = 1; i < ULT_AT; i++) expect(ultCount(u)).toBe(false);
    expect(ultCount(u)).toBe(true);
    expect(u.ready).toBe(true);
    expect(ultCount(u)).toBe(false); // заряд держится, счёт не идёт
    u.ready = false;
    u.used = true;
    expect(ultCount(u)).toBe(false);
    expect(u.ready).toBe(false);
  });

  it("не добивает: последний удар — словом", () => {
    expect(ultDealt(500, 50)).toBe(50);
    expect(ultDealt(30, 50)).toBe(29);
    expect(ultDealt(1, 50)).toBe(0);
  });
});

describe("имя питомца", () => {
  it("буквы, пробел и дефис, до 12 знаков", () => {
    expect(cleanPetName("  Барсик ")).toBe("Барсик");
    expect(cleanPetName("Мистер   Пух")).toBe("Мистер Пух");
    expect(cleanPetName("Кот-Баюн")).toBe("Кот-Баюн");
    expect(cleanPetName("Rex2000!")).toBe("Rex");
    expect(cleanPetName("<b>Пушок</b>")).toBe("bПушокb");
    expect(cleanPetName("Оченьдлинноеимя")).toBe("Оченьдлинное");
    expect(cleanPetName("Ёжик")).toBe("Ёжик");
    expect(cleanPetName("123")).toBe("");
    expect(cleanPetName(42)).toBe("");
  });

  it("из сохранения — только допустимые имена", () => {
    expect(cleanPetNames({ cat: "Барсик", drone: "", owlpet: 5, robodog: "Рекс!!" })).toEqual({
      cat: "Барсик",
      robodog: "Рекс",
    });
    expect(cleanPetNames(null)).toEqual({});
    expect(cleanPetNames(["a"])).toEqual({});
  });
});

describe("показанные превращения", () => {
  it("ступень выше показанной — превращение ждёт", () => {
    expect(evolvePending("cat", { cat: 499 }, {})).toBe(0);
    expect(evolvePending("cat", { cat: 500 }, {})).toBe(1);
    expect(evolvePending("cat", { cat: 500 }, { cat: 1 })).toBe(0);
    expect(evolvePending("cat", { cat: 2000 }, { cat: 1 })).toBe(2);
    expect(seenStages({ cat: 520, minidragon: 2100, drone: 10 })).toEqual({ cat: 1, minidragon: 2 });
  });

  it("новый профиль — пусто; старый — выросшие уже показаны; повтор ничего не меняет", () => {
    expect(freshProfile().petSeen).toEqual({});
    expect(freshProfile().petNames).toEqual({});
    const old = migrateProfile({ xp: 5000, petXp: { cat: 520, minidragon: 2100 } } as never);
    expect(old.petSeen).toEqual({ cat: 1, minidragon: 2 });
    expect(old.petNames).toEqual({});
    expect(migrateProfile(old)).toEqual(old);
    // своё сохраняется, битое чинится
    const mine = migrateProfile({
      xp: 5000,
      petXp: { cat: 520 },
      petSeen: { cat: 0 },
      petNames: { cat: "Барсик" },
    } as never);
    expect(mine.petSeen).toEqual({ cat: 0 });
    expect(mine.petNames).toEqual({ cat: "Барсик" });
    const bad = migrateProfile({ xp: 1, petSeen: [1], petNames: "x" } as never);
    expect(bad.petSeen).toEqual({});
    expect(bad.petNames).toEqual({});
  });
});
