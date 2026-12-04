// Подлянка «Самоцветы» (мир 3): слово обрастает кристаллами (2–4), первый — прямо на пропуске. Нажми на кристалл —
// он откалывается и летит в мешочек (счётчик самоцветов P.tot.gems, монет не даёт). Клавиатура: любая клавиша
// откалывает один. Часы стоят, пока кристаллы на слове; через 3.6 с они осыпаются сами (в мешочек не идут).
import "./gems.css";
import { TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { PALS, SPR } from "../../content/sprites.js";
import { drawSprite } from "../../render/sprite.js";
import { P, save } from "../../state/profile.ts";
import { tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { GEMS_AUTO, gemCount, gemSpots } from "./rules-w3.js";

const HUES = [0, 60, 150, 200, 280]; // голубой, сиреневый, розовый, жёлтый, зелёный — из одного спрайта

/** Где буквы слова внутри него: {left, width} по раскладке (без сдвигов других подлянок — караван едет, а камни
 *  ложатся туда, где слово будет стоять). Слово выровнено по центру, ширина — по числу букв. */
function lettersBox(w, word) {
  const fs = parseFloat(getComputedStyle(w).fontSize) || 40,
    width = Math.min(w.clientWidth - 8, word.length * fs * 0.62);
  return { left: (w.clientWidth - width) / 2, width };
}
/** x элемента внутри слова по раскладке (offsetLeft не видит transform). */
function xIn(el, w) {
  let x = el.offsetWidth / 2;
  for (let n = el; n && n !== w; n = n.offsetParent) x += n.offsetLeft;
  return x;
}

registerTrick("gems", {
  p: 0.6,
  at: [300, 600],
  start(c) {
    const w = c.word,
      box = lettersBox(w, c.e.word),
      gap = w.querySelector(".gap");
    const gapX = gap ? xIn(gap, w) - box.left : box.width / 2;
    const xs = gemSpots(gemCount(Math.random), gapX, box.width, Math.random);
    const bag = document.createElement("span");
    bag.className = "gembag trick";
    const bcv = document.createElement("canvas");
    drawSprite(bcv, SPR.m_gem, PALS.m_gem);
    const cnt = document.createElement("b");
    cnt.textContent = P.tot.gems || 0;
    bag.append(bcv, cnt);
    w.appendChild(bag);
    const gems = xs.map((x, i) => {
      const g = document.createElement("span");
      g.className = "gemrock trick";
      const cv = document.createElement("canvas");
      drawSprite(cv, SPR.m_gem, PALS.m_gem);
      g.appendChild(cv);
      g.style.left = Math.round(box.left + x) + "px";
      g.style.top = Math.round(Math.random() * 10 - 6) + "px";
      g.style.setProperty("--h", HUES[((i + Math.random() * HUES.length) | 0) % HUES.length] + "deg");
      g.style.setProperty("--r", Math.round(Math.random() * 30 - 15) + "deg");
      g.style.animationDelay = i * 90 + "ms";
      g.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        chip(g);
      });
      g.addEventListener("contextmenu", (ev) => ev.preventDefault());
      w.appendChild(g);
      return g;
    });
    const release = c.hold();
    let alive = true,
      got = 0;
    const done = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.dropTip();
      c.end();
      if (!byHand)
        gems.forEach((g) => {
          if (!g.classList.contains("chipped")) g.classList.add("crumble");
        });
      setTimeout(() => {
        gems.forEach((g) => g.remove());
        bag.classList.add("gone");
      }, 600);
      setTimeout(() => bag.remove(), 1000);
      if (byHand) c.say(pick(["Мои камушки!", "Эй, это моё!", "Отдай самоцветы!"]));
    };
    function chip(g) {
      if (!alive || g.classList.contains("chipped")) return;
      const a = g.getBoundingClientRect(),
        b = bcv.getBoundingClientRect();
      g.style.setProperty("--dx", Math.round(b.left + b.width / 2 - (a.left + a.width / 2)) + "px");
      g.style.setProperty("--dy", Math.round(b.top + b.height / 2 - (a.top + a.height / 2)) + "px");
      g.classList.add("chipped");
      got++;
      P.tot.gems = (P.tot.gems || 0) + 1;
      save();
      tone(1800 + got * 260, 0.12, "triangle", 0.035, 2600 + got * 260); // дзынь
      setTimeout(() => {
        cnt.textContent = P.tot.gems;
        bag.classList.remove("got");
        void bag.offsetWidth;
        bag.classList.add("got");
      }, 300);
      if (gems.every((x) => x.classList.contains("chipped"))) done(true);
    }
    c.later(() => alive && c.still() && done(false), GEMS_AUTO);
    c.tip(TOUCH ? "собирай самоцветы: нажимай на них" : "собирай самоцветы: нажимай на них или жми клавиши");
    c.say(pick(["Мои самоцветы! Не трожь!", "Каждый камушек на счету!", "Кристаллы, растите!"]));
    tone(1200, 0.1, "triangle", 0.03, 2400);
    return {
      // клавиша откалывает один кристалл; в «Пишу сам» буква всё равно печатается
      onKey: (e) => {
        if (!e.repeat) {
          const g = gems.find((x) => !x.classList.contains("chipped"));
          if (g) chip(g);
        }
        return !c.type;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        gems.forEach((g) => g.remove());
        bag.remove();
        release();
      },
    };
  },
});
