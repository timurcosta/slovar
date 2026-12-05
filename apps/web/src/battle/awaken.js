// Пробуждение оружия в бою: верный ответ с оружием в руке копит P.wpXp, новая звезда — вспышка, надпись, фанфара и
// тост. Правила без DOM — progress/awaken.js, урон и супер-удар ★5 — gear(), свечение на герое — render/hero.js.
// round.js зовёт awakenOnCorrect одной строкой рядом с growOnCorrect.
import "./awaken.css";
import { ITEM } from "../content/items.js";
import { shownDmg } from "../content/rules.ts";
import { P } from "../state/profile.ts";
import { sfx } from "../audio/sfx.js";
import { AWAKEN_DMG, AWAKEN_MAX, awakenStar, awakenSuper, awakenedName, starsText } from "../progress/awaken.js";
import { toast } from "../ui/toast.js";
import { drawFighters, heroCv } from "./hud.js";
import { pop, rel } from "./effects.js";
import * as vfx from "./vfx.js";
import * as collectBurst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import * as fireworkBurst from "../vendor/pixelfx/fx/explosions/firework-burst.js";
import { later } from "./round.js";

const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Верный ответ: +1 к счётчику оружия в руке; at — когда герой ударил (мс от ответа). */
export function awakenOnCorrect(at) {
  const w = ITEM[P.equip.weapon];
  if (!w || w.slot !== "weapon") return; // в песочнице разработчика тоже: профиль потом вернётся как был
  P.wpXp = P.wpXp || {};
  const was = awakenStar(P.wpXp[w.id]);
  P.wpXp[w.id] = (P.wpXp[w.id] || 0) + 1;
  const now = awakenStar(P.wpXp[w.id]);
  if (now > was) later(() => starUp(w, now), at + 550);
}

/** Звезда загорелась: вспышка у героя, «★3!» над ним, фанфара; на ★5 — пробуждение и супер-удар. */
function starUp(w, star) {
  drawFighters(); // свечение оружия на герое растёт сразу
  const top = star >= AWAKEN_MAX;
  pop(top ? `ПРОБУЖДЕНИЕ! ${starsText(star)}` : `${starsText(star)} Оружие крепнет!`, "awaken", "30%");
  sfx.fanfare(top);
  const plus = `урон +${shownDmg(star * AWAKEN_DMG)}`;
  const ownSuper = !!w.super;
  toast(
    top
      ? `${awakenedName(w, star)}! ${plus}${ownSuper ? "" : " и СУПЕР-удар"}`
      : `${w.name} ${starsText(star)}: ${plus}`,
    "ach",
  );
  if (top && !ownSuper && awakenSuper(w, star)) later(() => pop("Новый СУПЕР-удар!", "crit super", "22%"), 900);
  awakenFx(w.col || "#ffd23f", top);
}

/** Сноп искр цвета оружия от героя, на ★5 — ещё и салют над ним. */
export function awakenFx(col, big) {
  if (REDUCED) return;
  const h = rel(heroCv);
  vfx.pfx(collectBurst, [h.x + h.w * 0.62, h.y + h.h * 0.55], { palette: vfx.shades(col), soft: 0.2 });
  if (big) vfx.pfx(fireworkBurst, [h.x + h.w * 0.6, h.y + h.h * 0.15], { delay: 200, seed: 3 });
}
