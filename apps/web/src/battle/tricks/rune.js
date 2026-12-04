// Подлянка «Печать» (мир 5): на кнопки (или поле ввода) ложится волшебная печать со стрелкой ← → ↑ ↓.
// Провести пальцем или мышью по печати в сторону стрелки (мазок длиннее 30 px примерно туда) — печать рвётся.
// Запасной путь — 3 нажатия на печать. Клавиатура — эта стрелка (другие клавиши, пока печать висит, не отвечают).
// Часы стоят, пока печать висит; через 4 с она гаснет сама. touch-action: none — мазок не прокручивает страницу.
import "./rune.css";
import { $, TOUCH, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { noiseSweep, tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { RUNE_ARROW, RUNE_AUTO, RUNE_DIRS, RUNE_KEY, RUNE_MIN, RUNE_TAPS, swipeOk } from "./rules-w5.js";

const SAY_DIR = { left: "влево", right: "вправо", up: "вверх", down: "вниз" };

registerTrick("rune", {
  p: 0.6,
  at: [300, 650],
  start(c) {
    const host = c.type ? $("typer") : $("opts"),
      inp = $("type-in"),
      dir = pick(RUNE_DIRS);
    const seal = document.createElement("div");
    seal.className = "seal trick";
    seal.dataset.dir = dir;
    seal.setAttribute("aria-label", `Печать: проведи ${SAY_DIR[dir]}`);
    seal.innerHTML = `<b class="rune" aria-hidden="true"><i>${RUNE_ARROW[dir]}</i></b><em class="trail" aria-hidden="true"></em>
      <small>${TOUCH ? `проведи пальцем ${SAY_DIR[dir]} ${RUNE_ARROW[dir]} или нажми 3 раза` : `проведи мышкой ${SAY_DIR[dir]} или нажми стрелку ${RUNE_ARROW[dir]}`}</small>`;
    host.appendChild(seal);
    if (c.type) inp.readOnly = true;
    const release = c.hold();
    let alive = true,
      taps = 0,
      from = null;
    const trail = seal.querySelector(".trail");
    const breakSeal = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.end();
      seal.classList.add("broken");
      setTimeout(() => seal.remove(), 420);
      // поле закрыто, пока на нём лёд, замок или печать
      if (c.type && !c.G.locked)
        inp.readOnly = !!c.G.ice || !!document.querySelector(".lockpad:not(.open), .seal:not(.broken)");
      if (byHand) {
        noiseSweep(900, 3200, 0.25, 0.05, 0.6); // магический росчерк
        tone(1500, 0.18, "sine", 0.035, 2600, 0.05);
        c.say(pick(["Мою печать?! Росчерком?!", "Ах! Печать сломана!", "Ты рисуешь лучше меня!"]));
      } else tone(700, 0.2, "sine", 0.025, 400);
    };
    const miss = () => {
      tone(260, 0.1, "triangle", 0.03, 200);
      replay(seal.querySelector(".rune"), "wiggle");
    };
    const at = (ev) => {
      const r = seal.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    seal.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!alive) return;
      from = [ev.clientX, ev.clientY];
      try {
        seal.setPointerCapture(ev.pointerId);
      } catch (err) {
        // без захвата мазок всё равно закончится на печати
      }
      const [x, y] = at(ev);
      trail.style.cssText = `left:${x}px;top:${y}px;width:0`;
      seal.classList.add("drawing");
    });
    seal.addEventListener("pointermove", (ev) => {
      if (!from || !alive) return;
      const dx = ev.clientX - from[0],
        dy = ev.clientY - from[1];
      trail.style.width = Math.hypot(dx, dy) + "px";
      trail.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      if (swipeOk(dir, dx, dy)) breakSeal(true);
    });
    const up = (ev) => {
      if (!from || !alive) return;
      const dx = ev.clientX - from[0],
        dy = ev.clientY - from[1];
      from = null;
      seal.classList.remove("drawing");
      if (swipeOk(dir, dx, dy)) return breakSeal(true);
      if (Math.hypot(dx, dy) < RUNE_MIN) {
        // не мазок, а нажатие: три нажатия тоже рвут печать
        taps++;
        seal.style.setProperty("--crack", taps / RUNE_TAPS);
        tone(900 + taps * 200, 0.07, "triangle", 0.03, 1300);
        if (taps >= RUNE_TAPS) breakSeal(true);
      } else miss();
    };
    seal.addEventListener("pointerup", up);
    seal.addEventListener("pointercancel", () => {
      from = null;
      seal.classList.remove("drawing");
    });
    seal.addEventListener("mousedown", (ev) => ev.preventDefault());
    seal.addEventListener("contextmenu", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && breakSeal(false), RUNE_AUTO);
    c.say(pick(["Печать! Попробуй сорви!", "Росчерк! Кнопки мои!", "Рисуй, если сможешь!"]));
    tone(500, 0.3, "sine", 0.03, 250);
    return {
      onKey: (e) => {
        if (e.repeat) return true;
        if (RUNE_KEY[e.key] === dir) breakSeal(true);
        else if (RUNE_KEY[e.key]) miss();
        return true; // пока печать висит, клавиши не отвечают (←/→ иначе выбрали бы букву)
      },
      blocks: () => alive,
      clear: () => {
        if (!alive) return;
        alive = false;
        release();
        seal.remove();
      },
    };
  },
});
