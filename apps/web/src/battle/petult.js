// Питомец в бою: ульта (раз за бой с боссом, после ULT_AT верных — нажать на питомца или клавишу U) и сцена
// превращения, когда питомец вырос. Правила без DOM — content/petrules.ts, облик и названия — content/petforms.js.
import { $, TOUCH, replay } from "../lib/dom.js";
import { ITEM } from "../content/items.js";
import { BREATH, petStage } from "../content/pets.js";
import { PET_ULT, petLabel, petPixels, stageAcc } from "../content/petforms.js";
import { ultAllowed, ultCount, ultDealt, ultDmg, ultFresh } from "../content/petrules.ts";
import { shownDmg } from "../content/rules.ts";
import { P } from "../state/profile.ts";
import { sfx } from "../audio/sfx.js";
import { duckMusic } from "../audio/music.js";
import { holdPetLv, petMouth } from "../render/hero.js";
import { bossCv, drawFighters, petCv, renderHUD } from "./hud.js";
import { pop, rel } from "./effects.js";
import { PALETTES } from "./superfx.js";
import * as vfx from "./vfx.js";
import { G } from "./run.js";
import { later } from "./round.js";
import * as clawSwipe from "../vendor/pixelfx/fx/melee/claw-swipe.js";
import * as lightningStrike from "../vendor/pixelfx/fx/lightning/lightning-strike.js";
import * as fireBreath from "../vendor/pixelfx/fx/fire/fire-breath.js";
import * as meteor from "../vendor/pixelfx/fx/fire/meteor.js";
import * as starFall from "../vendor/pixelfx/fx/arcane/star-fall.js";
import * as manaBurst from "../vendor/pixelfx/fx/arcane/mana-burst.js";
import * as iceSpikes from "../vendor/pixelfx/fx/ice/ice-spikes.js";
import * as acidSplash from "../vendor/pixelfx/fx/nature/acid-splash.js";
import * as geyser from "../vendor/pixelfx/fx/water/geyser.js";
import * as critHit from "../vendor/pixelfx/fx/impacts/crit-hit.js";
import * as chainLightning from "../vendor/pixelfx/fx/lightning/chain-lightning.js";
import "./petult.css";

const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const { GOLD, STAR, CRYSTAL } = PALETTES;
const STORM = ["#0b1446", "#1b2f7a", "#2f55c8", "#45d1e6", "#a8f0ff", "#fff6b0", "#ffffff"];
const CACTUS = ["#f2eecb", "#8ee07a", "#3fa34d"];
/** Ступень надетого питомца (для боя — всегда по профилю). */
const lvNow = () => petStage(P.petXp?.[P.equip.pet]);

// ---------- ульта ----------

/** Начало боя с боссом: ульта заряжается заново. */
export function ultBossStart() {
  G.ult = ultFresh();
  paintUlt();
}
/** Верный ответ (at — когда ударил питомец): счёт до заряда. */
export function ultOnCorrect(at) {
  const it = ITEM[P.equip.pet];
  if (!G.ult || !it || !ultAllowed(G.kind, lvNow(), it.dmgPlus)) return;
  if (!ultCount(G.ult)) return;
  later(() => {
    if (!G || !G.ult?.ready || !(G.hp > 0) || !$("boss-over").hidden) return;
    paintUlt();
    sfx.superCharge(500);
    banner(TOUCH ? "Питомец заряжен! Нажми на него" : "Питомец заряжен! Нажми на него или U", "note", 2200);
  }, at + 500);
}

let tag = null;
/** Надпись «Жми!» над питомцем. */
function ultTag() {
  if (!tag) {
    tag = document.createElement("div");
    tag.className = "ult-tag";
    tag.setAttribute("aria-hidden", "true");
    petCv.parentElement.appendChild(tag);
  }
  return tag;
}
/** Заряженный питомец светится и пульсирует, над ним «Жми!». */
export function paintUlt() {
  const on = !!(G && G.ult && G.ult.ready && !petCv.hidden);
  petCv.classList.toggle("ult-ready", on);
  petCv.setAttribute("aria-label", on ? "Питомец заряжен: нажми, чтобы ударить ультой" : "Питомец");
  const t = ultTag();
  t.hidden = !on;
  if (!on) return;
  const name = P.petNames?.[P.equip.pet];
  t.textContent = (name ? name + ": жми!" : "Жми!") + (TOUCH ? "" : " (U)");
  // над макушкой питомца: холст drawPet — 32 строки, питомец стоит на 31-й (дрон висит на 6 выше)
  const r = petCv.getBoundingClientRect(),
    { top } = petPixels(P.equip.pet, lvNow(), 0),
    fly = P.equip.pet === "drone" ? 6 : 0;
  t.style.bottom = Math.round((r.height * (1 - top + fly)) / 32 + 4) + "px";
  t.style.left = Math.round(r.width / 2) + "px";
}

/**
 * Нажали на питомца или U. true — нажатие ушло на ульту (не ответ). Пока идёт удар или ответ, ульта ждёт и срабатывает
 * сама, как только можно.
 */
export function petUlt() {
  if (!G || !G.ult || !G.ult.ready || $("s-game").hidden || !$("boss-over").hidden) return false;
  if (G.ult.wait) return true;
  const go = () => {
    if (!G || !G.ult?.ready || !$("boss-over").hidden || !(G.hp > 0)) {
      if (G?.ult) G.ult.wait = false;
      return;
    }
    if (G.locked || G.petBusy) return later(go, 120);
    G.ult.wait = false;
    fire();
  };
  if (G.hp <= 1) {
    pop("Добей словом!", "pet", "50%");
    return true;
  }
  G.ult.wait = true;
  go();
  return true;
}

/** Сколько мс ульта длится: часы атаки на это время стоят. */
const ULT_MS = 1400;
function fire() {
  const pet = P.equip.pet,
    it = ITEM[pet],
    lv = lvNow(),
    ult = PET_ULT[pet] || { name: "Ульта", fx: "claws" },
    dmg = ultDmg(it.dmgPlus, Math.max(1, lv));
  G.ult.ready = false;
  G.ult.used = true;
  paintUlt();
  if (G.rage) G.rage.t0 += ULT_MS; // ребёнок нажал во время вопроса — время на ответ не пропадает
  G.petBusy = true;
  duckMusic(1600);
  banner(`${petLabel(pet, lv, P.petNames)}: «${ult.name}»!`, "ult", 1400);
  if (!REDUCED)
    petCv.animate(
      [
        { transform: "none", filter: "brightness(1)" },
        { transform: "translateY(-10%) scale(1.12)", filter: "brightness(1.8)", offset: 0.35 },
        { transform: "none", filter: "brightness(1)" },
      ],
      { duration: 520, easing: "ease-out" },
    );
  sfx.superCharge(350);
  const hitAt = 300 + (ULT_FX[ult.fx] || ULT_FX.claws)(lv >= 2);
  later(() => {
    const b = rel(bossCv);
    if (lv >= 2) vfx.pfx(critHit, [b.x + b.w * 0.45, b.y + b.h * 0.55], { anchor: [0, -25] });
    if (!G || !(G.hp > 0)) return;
    const dealt = ultDealt(G.hp, dmg);
    if (!dealt) return pop("Добей словом!", "pet", "50%"); // пока летела, слово сбило боссу жизни до 1
    G.hp -= dealt;
    G.score += dealt;
    replay(bossCv, "hit");
    pop(`УЛЬТА! -${shownDmg(dealt)}`, "crit ult-dmg", "56%");
    sfx.crit();
    renderHUD();
  }, hitAt);
  later(() => G && (G.petBusy = false), hitAt + 500);
}

/** Точки сцены: пасть питомца, грудь и ноги босса, перед питомцем. */
function spots() {
  const p = rel(petCv),
    b = rel(bossCv),
    m = petMouth(P.equip.pet);
  return {
    mouth: [p.x + p.w * m.x, p.y + p.h * m.y],
    hit: [b.x + b.w * 0.45, b.y + b.h * 0.55],
    feet: [b.x + b.w * 0.5, b.y + b.h * 0.97],
    front: [p.x + p.w * 0.95, p.y + p.h * 0.97],
  };
}
const at300 = (fn) => setTimeout(fn, 300);
/** Эффекты ульт по ключу fx из PET_ULT: запускаются через 300 мс (питомец подпрыгнул), возвращают мс до попадания. */
const ULT_FX = {
  // Котик: три удара когтями, у легенды — ещё и молния с неба
  claws(big) {
    const { hit, feet } = spots();
    sfx.meow();
    at300(() =>
      [0, 140, 280].forEach((d, i) =>
        vfx.pfx(clawSwipe, [hit[0] + (i - 1) * 6, hit[1] - (i % 2) * 8], {
          anchor: [30, -17],
          palette: big ? STORM : GOLD,
          delay: d,
          flip: i === 1,
        }),
      ),
    );
    setTimeout(() => sfx.scratch(5), 300);
    if (big) {
      vfx.pfx(lightningStrike, feet, { from: 0.75, until: 1.4, soft: 0, delay: 500 });
      setTimeout(() => sfx.thunder(), 540);
    }
    return 420;
  },
  // Робопёс: лай и три лазера из пасти
  barklaser(big) {
    const { mouth, hit } = spots();
    sfx.bark();
    setTimeout(() => sfx.bark(), 160);
    [0, 160, 320].forEach((d) =>
      setTimeout(() => {
        sfx.laser();
        vfx.laser(mouth, hit, big ? "#45d1e6" : "#ff3b3b", true);
      }, 300 + d),
    );
    return 360;
  },
  // Драконы: огненный шторм — две струи и взрывы
  firestorm(big, cols) {
    const { mouth, hit } = spots(),
      pal = cols || BREATH[P.equip.pet] || BREATH.minidragon;
    sfx.roar(600);
    [0, 220].forEach((d, i) =>
      vfx.pfx(fireBreath, mouth, { ...vfx.aim(mouth, hit), palette: vfx.shades(pal[i]), until: 0.5, delay: 300 + d }),
    );
    [460, 640].concat(big ? [820] : []).forEach((d, i) =>
      setTimeout(() => {
        vfx.boomAt([hit[0] + (i - 1) * 10, hit[1] + (i % 2) * 8], true);
        sfx.boom(i === 0);
      }, d),
    );
    return 180;
  },
  darkfire(big) {
    const { hit } = spots();
    if (big) {
      vfx.pfx(chainLightning, hit, { anchor: [150, -19], until: 1.2, delay: 560, palette: vfx.shades("#b04fff") });
      setTimeout(() => sfx.zap(), 600);
    }
    return ULT_FX.firestorm(big, ["#ffb0f0", "#b04fff"]);
  },
  // Дрон: шквал лазеров
  lasers(big) {
    const { mouth, hit } = spots();
    const n = big ? 6 : 4;
    for (let i = 0; i < n; i++)
      setTimeout(
        () => {
          sfx.laser();
          vfx.laser(
            mouth,
            [hit[0] + ((i % 3) - 1) * 6, hit[1] + ((i % 2) - 0.5) * 10],
            i % 2 ? "#45d1e6" : "#ff4fd8",
            true,
          );
        },
        300 + i * 110,
      );
    return 60;
  },
  // Танк: ракетный залп
  rockets(big) {
    const { mouth, hit } = spots();
    sfx.rocketLaunch();
    const n = big ? 4 : 3;
    let fly = 520;
    for (let i = 0; i < n; i++)
      setTimeout(
        () => {
          fly = vfx.rocket(mouth, [hit[0] + (i - 1) * 7, hit[1] + ((i % 2) - 0.5) * 12]);
          setTimeout(() => sfx.boom(i === n - 1), fly);
        },
        300 + i * 150,
      );
    return 520;
  },
  // Феникс: метеор падает на босса
  meteor(big) {
    const { feet } = spots();
    sfx.screech();
    setTimeout(() => sfx.comet(), 300);
    setTimeout(() => sfx.boom(true), 900);
    vfx.pfx(meteor, feet, { delay: 300, until: big ? 2.2 : 1.6, soft: 0.3 });
    return 620;
  },
  // Звёздный дракон: звездопад
  starfall(big) {
    const { feet, mouth, hit } = spots();
    sfx.comet();
    [800, 1000, 1200].forEach((t) => setTimeout(() => sfx.boom(false), t));
    vfx.pfx(starFall, [feet[0] - 6 * vfx.qx(), feet[1]], { palette: STAR, until: 1.6, delay: 300 });
    if (big)
      vfx.pfx(fireBreath, mouth, { ...vfx.aim(mouth, hit), palette: vfx.shades("#45d1e6"), until: 0.45, delay: 300 });
    return 800;
  },
  // Кактусёнок: иглопад
  needles(big) {
    const { mouth, hit } = spots();
    sfx.whoosh(true);
    (big ? [0, 160, 320] : [0, 200]).forEach((d) => setTimeout(() => vfx.needles(mouth, hit, CACTUS, 8), 300 + d));
    return 420;
  },
  // Змейка: три укуса и ядовитые брызги
  venom(big) {
    const { hit, feet } = spots();
    [0, 150, 300].forEach((d) =>
      setTimeout(() => {
        vfx.bite([hit[0] + (d / 150 - 1) * 6, hit[1]]);
        sfx.chomp();
      }, 300 + d),
    );
    vfx.pfx(acidSplash, feet, { from: 0.3, until: 0.9, palette: vfx.shades(big ? "#ffd23f" : "#3fbf5a"), delay: 500 });
    return 180;
  },
  // Броненосец: кристальный град — гряда кристаллов до босса
  crystals(big) {
    const { front, feet } = spots();
    const reach = Math.max(40, (feet[0] - front[0]) / vfx.qx() + 12);
    sfx.shatter();
    setTimeout(() => sfx.shatter(), 650);
    vfx.pfx(iceSpikes, front, {
      anchor: [0, 0],
      reach,
      height: big ? 40 : 32,
      palette: CRYSTAL,
      until: 1.9,
      delay: 300,
    });
    return 500;
  },
  // Робо-сова: луч мудрости из глаз и взрыв знаний
  eyebeam(big) {
    const { mouth, hit } = spots();
    sfx.charge(300, 2600);
    [0, 150].forEach((d) =>
      setTimeout(() => {
        sfx.laser();
        vfx.laser(mouth, hit, big ? "#ff4fd8" : "#45d1e6", true);
      }, 300 + d),
    );
    vfx.pfx(manaBurst, hit, { anchor: [0, -29], palette: big ? GOLD : vfx.shades("#45d1e6"), until: 0.6, delay: 380 });
    return 120;
  },
  // Звёздный кит: звёздный фонтан и звездопад
  starspout(big) {
    const { feet } = spots();
    sfx.splat();
    vfx.pfx(geyser, feet, { height: 56, palette: STAR, from: 1.6, until: 2.8, soft: 0.3, delay: 300 });
    if (big) vfx.pfx(starFall, [feet[0] - 6 * vfx.qx(), feet[1]], { palette: STAR, until: 1.6, delay: 450 });
    return 320;
  },
};

/** Крупная надпись над сценой (ульта, превращение). */
function banner(text, cls, ms = 1600) {
  // прежняя надпись того же места уступает новой (подсказки — сверху, отдельно)
  const note = cls.includes("note");
  $("arena")
    .querySelectorAll(".evo-banner")
    .forEach((b) => b.classList.contains("note") === note && b.remove());
  const el = document.createElement("div");
  el.className = "evo-banner " + cls;
  el.textContent = text;
  $("arena").appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

// ---------- превращение ----------

/**
 * Питомец вырос в бою (from → to): после ответа пауза, питомец светится, вспышка, новый облик, крик и фанфары.
 * at — когда питомец ударил (мс от ответа). Возвращает, когда сцена кончилась (мс от ответа): следующее слово — после.
 */
export function evolveInBattle(pet, from, to, at) {
  P.petSeen = P.petSeen || {};
  P.petSeen[pet] = Math.max(P.petSeen[pet] || 0, to);
  holdPetLv(pet, from); // до вспышки — прежний облик
  setTimeout(() => holdPetLv(pet, null), at + 3500); // бой прервали посреди сцены — облик всё равно новый
  const who = petLabel(pet, from, P.petNames),
    into = stageAcc(pet, to).toUpperCase(),
    t0 = at + 350;
  later(() => {
    petCv.classList.add("evolving");
    duckMusic(2600);
    sfx.superCharge(800);
    banner(`${who} превращается в…`, "evo", 900);
    const p = rel(petCv);
    vfx.transform([p.x + p.w * 0.5, p.y + p.h * 0.75], ["#ffffff", "#a8f0ff", "#fff3a0", "#ffd23f"]);
  }, t0);
  later(() => {
    holdPetLv(pet, null);
    petCv.classList.remove("evolving");
    petCv.classList.add("evolved");
    drawFighters();
    banner(`${into}!`, "evo big", 1250);
    sfx.fanfare(true);
  }, t0 + 750);
  later(() => {
    petCv.classList.remove("evolved");
    const u = PET_ULT[pet];
    if (u) banner(to === 1 ? `Новая сила: ульта «${u.name}»!` : `Ульта «${u.name}» вдвое сильнее!`, "note", 2200);
  }, t0 + 2000);
  return t0 + 2700;
}

// клавиша U — ульта (в «Пишу сам» U — буква, там только нажатием); раньше подлянок, которым годится любая клавиша
document.addEventListener(
  "keydown",
  (e) => {
    if (e.code !== "KeyU" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !G || G.type) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (petUlt()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
// нажатие на питомца: не ответ и не уводит фокус с поля ввода
petCv?.addEventListener("pointerdown", (e) => {
  if (!G || !G.ult?.ready) return;
  e.preventDefault();
  petUlt();
});
