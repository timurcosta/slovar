// Пробуждение оружия на экранах: строка «что дальше» в карточке героя на главной, звёзды и имя на карточке оружия
// в лавке, реплика Котофея. Правила — progress/awaken.js, счёт в бою — battle/awaken.js.
import "./awaken.css";
import { esc } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { ITEM } from "../../content/items.js";
import { MERCHANT_LINES } from "../../content/merchant.js";
import { P } from "../../state/profile.ts";
import { AWAKEN_MAX, awakenNext, awakenSuper, awakenedName, starsText } from "../../progress/awaken.js";
import { SUPER_NAME } from "../../progress/superrules.js";

const wpN = (id) => P.wpXp?.[id] || 0;
const stars = (s) => `<i class="wstars${s >= AWAKEN_MAX ? " max" : ""}">${starsText(s)}</i>`;

/** Строка в карточке героя (после первого верного ответа с оружием): «Меч Сверхновой ★★☆☆☆ · до ★3 ещё 120» с полоской; на ★5 — пробуждён и его супер. */
export function awakenHTML() {
  const w = ITEM[P.equip.weapon];
  // до первого верного ответа с этим оружием строки нет: главная новичка остаётся лёгкой
  if (!w || w.slot !== "weapon" || !wpN(w.id)) return "";
  const { star, next, left, frac } = awakenNext(wpN(w.id));
  if (next === null) {
    const sup = awakenSuper(w, star);
    return `<div class="grow-row solo awaken max"><span><b>${esc(awakenedName(w, star))}</b> ${stars(star)}${sup ? ` · СУПЕР «${esc(SUPER_NAME[sup] || "Удар")}»` : ""}</span></div>`;
  }
  return `<div class="grow-row solo awaken"><span><b>${esc(w.name)}</b> ${stars(star)} · до ★${star + 1} ещё ${left}</span><i class="gbar"><em style="transform:scaleX(${Math.min(1, frac)})"></em></i></div>`;
}

/** Карточка оружия в лавке: имя (на ★5 — «Пробуждённый …») и звёзды, если оружие своё. */
export function weaponCardName(i) {
  if (i.slot !== "weapon" || !P.owned[i.id]) return esc(i.name);
  const { star } = awakenNext(wpN(i.id));
  return `${esc(awakenedName(i, star))} ${stars(star)}`;
}

/** Котофей про своё оружие: сколько звёзд и сколько до следующей. Не оружие — пусто. */
export function awakenLine(i) {
  if (i.slot !== "weapon" || !P.owned[i.id]) return "";
  const L = MERCHANT_LINES,
    { star, next, left } = awakenNext(wpN(i.id));
  if (next === null) return L.awakenTop.replace("{name}", awakenedName(i, star));
  if (!star) return L.awakenZero;
  return pick(L.awaken).replace("{stars}", starsText(star)).replace("{n}", left);
}
