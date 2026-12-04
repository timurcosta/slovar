// Эффекты вещей Акта 2: супер-удары оружия миров (pixelfx), залпы новых питомцев, контрудар и взрыв крыльев-дронов,
// золотые буквы. Каждая функция возвращает, через сколько мс удар достиг босса (тогда показывается урон).
import { $, replay } from "../lib/dom.js";
import { P } from "../state/profile.ts";
import { sfx, tone } from "../audio/sfx.js";
import { duckMusic } from "../audio/music.js";
import { petMouth } from "../render/hero.js";
import { bossCv, heroCv, petCv } from "./hud.js";
import { rel } from "./effects.js";
import * as vfx from "./vfx.js";
import * as tornado from "../vendor/pixelfx/fx/nature/tornado.js";
import * as thorns from "../vendor/pixelfx/fx/nature/thorns.js";
import * as iceSpikes from "../vendor/pixelfx/fx/ice/ice-spikes.js";
import * as chainLightning from "../vendor/pixelfx/fx/lightning/chain-lightning.js";
import * as smite from "../vendor/pixelfx/fx/holy/smite.js";
import * as starFall from "../vendor/pixelfx/fx/arcane/star-fall.js";
import * as arcaneMissiles from "../vendor/pixelfx/fx/arcane/arcane-missiles.js";
import * as geyser from "../vendor/pixelfx/fx/water/geyser.js";
import * as hitSpark from "../vendor/pixelfx/fx/impacts/hit-spark.js";

const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
export const SAND = ["#2a1608", "#5a3418", "#8a5a2a", "#b07a3a", "#d8a050", "#f0c070", "#fff3d0", "#ffffff"];
const SAND_DUST = ["#3a2410", "#6a4420", "#a07034", "#d8a050", "#fff3d0"];
const SAND_BITS = ["#5a3418", "#8a5a2a", "#f0c070", "#fff3d0", "#2a6a6a", "#3ccfc6", "#8af0e8", "#ffffff"];
const CRYSTAL = ["#2a0a3a", "#4a1a6a", "#7a3aa0", "#b060d0", "#e88af0", "#ffc8f8", "#fff0ff", "#ffffff"];
const STAR = ["#0b0f3a", "#1b2f7a", "#2f55c8", "#7a4fd6", "#c77dff", "#e8c8ff", "#fff3a0", "#ffffff"];
const GOLD = ["#5a2a00", "#a0560a", "#e08a10", "#ffc23a", "#ffe680", "#fff6c8", "#ffffff"];

/**
 * Эффект pixelfx, сжатый по ширине в k раз: у смерча ширина воронки не задаётся опциями, а на всю сцену он закрывает
 * героя. Рисовальщик pixelfx переводит x эффекта в кадр через знак зеркала fx — его и масштабируем (копию вендора не правим).
 */
function narrow(mod, k) {
  const wrap = (fn) =>
    fn &&
    ((p, t, o) => {
      const f = p.fx;
      p.fx = f * k;
      fn(p, t, o);
      p.fx = f;
    });
  return { meta: mod.meta, drawBack: wrap(mod.drawBack), draw: wrap(mod.draw) };
}
const slimTornado = narrow(tornado, 0.55);

/** Точки сцены: ноги и грудь босса, перед героем. */
function spots() {
  const h = rel(heroCv),
    b = rel(bossCv);
  return {
    h,
    b,
    hit: [b.x + b.w * 0.45, b.y + b.h * 0.55],
    bossFeet: [b.x + b.w * 0.5, b.y + b.h * 0.97],
    heroFront: [h.x + h.w * 0.82, h.y + h.h * 0.97],
    tip: [h.x + h.w * 0.95, h.y + h.h * 0.16],
  };
}

/** Супер-удары по ключу super из content/worlditems.js. e — слово (для «Слова Силы»: только верное написание). */
const SUPERS = {
  // Песчаная сабля: песчаный смерч крутит босса
  samum() {
    const { bossFeet } = spots();
    sfx.whoosh(true);
    setTimeout(() => sfx.vortex(), 150);
    vfx.pfx(slimTornado, bossFeet, {
      height: 38,
      palette: SAND,
      dust: SAND_DUST,
      leaves: SAND_BITS,
      until: 1.1,
      soft: 0.45,
    });
    setTimeout(() => replay(bossCv, "spun"), 250);
    return 520;
  },
  // Лиана-хлыст: колючки бегут по земле к боссу
  thorns() {
    const { heroFront, bossFeet } = spots();
    sfx.whoosh(false);
    setTimeout(() => sfx.thud(), 500);
    const reach = Math.max(40, (bossFeet[0] - heroFront[0]) / vfx.qx());
    vfx.pfx(thorns, heroFront, {
      anchor: [-6, 0],
      count: Math.max(3, Math.min(7, Math.round(reach / 22))),
      until: 1.7,
    });
    return 700;
  },
  // Хрустальная кирка: кристальный обвал — гряда кристаллов до босса
  crystal() {
    const { heroFront, bossFeet } = spots();
    const reach = Math.max(40, (bossFeet[0] - heroFront[0]) / vfx.qx() + 12);
    sfx.shatter();
    setTimeout(() => sfx.shatter(), 450);
    vfx.pfx(iceSpikes, heroFront, { anchor: [0, 0], reach, height: 34, palette: CRYSTAL, until: 1.9 });
    return 650;
  },
  // Неоновый диск: цепная молния через всю сцену в босса
  chain() {
    const { hit } = spots();
    sfx.zap();
    setTimeout(() => sfx.thunder(), 200);
    vfx.pfx(chainLightning, hit, { anchor: [150, -19], until: 1.3 });
    return 420;
  },
  // Копьё Света: столп света падает на босса
  smite() {
    const { bossFeet } = spots();
    duckMusic(1200);
    sfx.charge(300, 2200);
    setTimeout(() => (sfx.bolt(), sfx.boom(true)), 600);
    vfx.pfx(smite, bossFeet, { until: 1.6, soft: 0.2 });
    return 650;
  },
  // Посох Звездопада: звёзды падают на босса
  starfall() {
    const { bossFeet } = spots();
    duckMusic(1400);
    sfx.comet();
    [500, 700, 900].forEach((t) => setTimeout(() => sfx.boom(false), t));
    vfx.pfx(starFall, [bossFeet[0] - 6 * vfx.qx(), bossFeet[1]], { palette: STAR, until: 1.6 });
    return 800;
  },
  // Клинок Владыки Слова: верно написанное слово падает на босса золотыми буквами
  word(e) {
    const { b } = spots();
    sfx.level();
    letters(e && e.word ? e.word : "СЛОВО", [b.x + b.w * 0.5, -10], [b.x + b.w * 0.5, b.y + b.h * 0.5], "fall");
    setTimeout(() => sfx.crit(), 700);
    vfx.pfx(hitSpark, [b.x + b.w * 0.45, b.y + b.h * 0.55], { anchor: [0, -20], palette: GOLD, delay: 760 });
    return 800;
  },
};
/** Супер-удар оружия: эффект и момент попадания (мс). */
export function superFx(kind, e) {
  const f = SUPERS[kind];
  if (!f) return 300;
  return f(e);
}

/**
 * Золотые буквы: слово letter-by-letter летит from → to (fall — падают сверху, fly — летят вбок от героя).
 * Слово всегда верное (берётся e.word), с ошибкой ничего не показываем.
 */
export function letters(word, from, to, mode = "fly") {
  const arena = $("arena");
  if (!arena) return;
  const chars = [...word.toUpperCase()].slice(0, 12);
  chars.forEach((ch, i) => {
    const el = document.createElement("span");
    el.className = "goldletter";
    el.textContent = ch;
    const dx = (i - (chars.length - 1) / 2) * 13;
    el.style.left = from[0] + (mode === "fall" ? dx : 0) + "px";
    el.style.top = from[1] + "px";
    arena.appendChild(el);
    const tx = to[0] - from[0] + (mode === "fall" ? dx * 0.4 : (i - chars.length / 2) * 3),
      ty = to[1] - from[1];
    if (REDUCED) setTimeout(() => el.remove(), 600);
    else
      el.animate(
        [
          { transform: "translate(0, 0) scale(1.2)", opacity: 0 },
          { transform: `translate(${tx * 0.15}px, ${ty * 0.15}px) scale(1.2)`, opacity: 1, offset: 0.2 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.9)`, opacity: 1, offset: 0.9 },
          { transform: `translate(${tx}px, ${ty}px) scale(1.6)`, opacity: 0 },
        ],
        { duration: 820, delay: i * 45, easing: "ease-in", fill: "both" },
      ).onfinish = () => el.remove();
  });
}

/** Контрудар Крыльев Бездны (уклон): золотые буквы слова летят от героя в босса. */
export function counterFx(word) {
  const { h, hit } = spots();
  sfx.whoosh(false);
  letters(word, [h.x + h.w * 0.7, h.y + h.h * 0.4], hit, "fly");
  setTimeout(() => sfx.clang(), 700);
  return 760;
}

/** Залп питомца: тройной укус Змейки или лазер Робо-совы. */
export function volleyFx(of) {
  if (petCv.hidden) return 0;
  const p = rel(petCv),
    { hit } = spots(),
    m = petMouth(P.equip.pet);
  if (of === "pet") {
    [0, 140, 280].forEach((t) =>
      setTimeout(() => {
        vfx.bite([hit[0] + (t / 140 - 1) * 6, hit[1] + 4]);
        sfx.bark();
      }, t),
    );
    return 320;
  }
  sfx.laser();
  sfx.zap();
  vfx.laser([p.x + p.w * m.x, p.y + p.h * m.y], hit, "#45d1e6", true);
  return 200;
}

/** Фонтан звёзд Звёздного кита (атака питомца): гейзер в звёздной палитре под боссом. */
export function spoutFx() {
  const { bossFeet } = spots();
  sfx.splat();
  tone(500, 0.2, "sine", 0.04, 900);
  vfx.pfx(geyser, bossFeet, { height: 46, palette: STAR, from: 1.6, until: 2.6, soft: 0.3 });
  return 260;
}

/** Звёзды Посоха Звездопада (обычный удар): веер чародейских снарядов. */
export function starsFx() {
  const { hit } = spots();
  sfx.spell();
  vfx.pfx(arcaneMissiles, hit, { anchor: [152, -22], palette: STAR, until: 1.3 });
  setTimeout(() => sfx.zap(), 520);
  return 560;
}

/** Крылья-дроны воскресили героя: взрыв по боссу. */
export function droneBlast() {
  const { hit } = spots();
  sfx.boom(true);
  vfx.boomAt(hit, true);
  replay(bossCv, "hit");
}

/** Шар-щит броненосца: искры щита у героя. */
export function ballFx() {
  const { h } = spots();
  sfx.block();
  vfx.pfx(hitSpark, [h.x + h.w * 0.7, h.y + h.h * 0.5], { anchor: [0, -20], palette: CRYSTAL });
}

export const PALETTES = { SAND, CRYSTAL, STAR, GOLD };
