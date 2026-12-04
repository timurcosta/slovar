// Подлянка «Караван слогов» (мир 1): слово приезжает по слогам, каждый слог везёт верблюжонок справа налево.
// Нажатие на слово (палец, мышь) или любая клавиша — «Свисток!», караван доезжает сразу. Иначе доезжает сам.
// Часы стоят, пока караван едет. Слово никогда не бывает с ошибкой: слоги едут по порядку, видно только часть.
import "./caravan.css";
import { TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { PALS, SPR } from "../../content/sprites.js";
import { drawSprite } from "../../render/sprite.js";
import { tone } from "../../audio/sfx.js";
import { syllables } from "../../topics/words/syllables.ts";
import { registerTrick } from "./registry.js";
import { caravanPos, caravanTime } from "./rules.js";

/** Разложить слово на слоги: span.syl с буквами и пропуском, верблюжонок под каждым. null — не вышло. */
function wrap(w, e, slot) {
  const kids = [...w.childNodes];
  if (kids.some((n) => n.nodeType === 1 && !n.classList.contains("gap") && !n.classList.contains("trick"))) return null;
  const syl = syllables(e.word);
  if (syl.length < 2) return null;
  const startOf = [];
  syl.reduce((a, s) => (startOf.push(a), a + s.length), 0);
  const sylAt = (i) => {
    let k = 0;
    while (k + 1 < startOf.length && startOf[k + 1] <= i) k++;
    return k;
  };
  const groups = syl.map(() => {
    const g = document.createElement("span");
    g.className = "syl";
    return g;
  });
  let at = 0;
  for (const n of kids) {
    if (n.nodeType === 3) {
      for (const ch of n.nodeValue) groups[sylAt(at++)].append(ch);
      n.remove();
    } else if (n.classList.contains("gap")) {
      groups[sylAt(at)].append(n);
      at += (e.segs[slot]?.c || "?").length;
    }
  }
  if (at !== e.word.length) return null;
  const first = w.querySelector(".trick");
  groups.forEach((g) => {
    if (!g.childNodes.length) return;
    const cv = document.createElement("canvas");
    cv.className = "calf";
    drawSprite(cv, SPR.m_calf, PALS.m_calf);
    g.appendChild(cv);
    w.insertBefore(g, first);
  });
  return groups.filter((g) => g.childNodes.length);
}

registerTrick("caravan", {
  p: 0.6,
  at: [250, 450],
  start(c) {
    const w = c.word,
      groups = wrap(w, c.e, c.G.cur.slot);
    if (!groups) return null;
    w.classList.add("caravan");
    const shift = groups.map((g) => Math.max(40, w.clientWidth - g.offsetLeft + 12));
    const release = c.hold();
    let alive = true,
      t = 0,
      came = 0;
    const place = () =>
      groups.forEach((g, k) => {
        const p = caravanPos(k, t);
        g.style.transform = p ? `translateX(${Math.round(shift[k] * p)}px)` : "";
        if (!p && !g.classList.contains("came")) {
          g.classList.add("came");
          came++;
          tone(190 + came * 30, 0.05, "square", 0.02, 140); // топ-топ
        }
      });
    const finish = (whistle) => {
      if (!alive) return;
      alive = false;
      t = 1e9;
      place();
      w.classList.remove("caravan");
      w.removeEventListener("pointerdown", onPress);
      c.dropTip();
      release();
      c.end();
      if (whistle) {
        tone(1900, 0.09, "sine", 0.05, 2500);
        c.later(() => tone(2500, 0.16, "sine", 0.05, 2900), 90);
        c.say(pick(["Тпру! Приехали!", "Эй, кто свистел?", "Караван, стой!"]));
      }
    };
    const onPress = () => finish(true);
    w.addEventListener("pointerdown", onPress);
    place();
    const step = () => {
      if (!alive || !c.still()) return;
      t += 50;
      place();
      if (t >= caravanTime(groups.length)) finish(false);
      else c.later(step, 50);
    };
    c.later(step, 50);
    c.tip(TOUCH ? "свистни: нажми на слово" : "свистни: нажми на слово или любую клавишу");
    c.say(pick(["Караван слогов, трогай!", "Не догонишь мой караван!", "Слово едет по слогам!"]));
    tone(520, 0.12, "triangle", 0.03, 380);
    return {
      // в «Пишу сам» буква всё равно печатается в поле: свисток не отнимает ввод
      onKey: () => {
        finish(true);
        return !c.type;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        w.classList.remove("caravan");
        w.removeEventListener("pointerdown", onPress);
        release();
      },
    };
  },
});
