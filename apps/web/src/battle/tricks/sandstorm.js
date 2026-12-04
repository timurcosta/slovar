// Подлянка «Самум» (мир 1): песчаная буря засыпает слово, буквы уносит ветром вправо (порядок не меняется).
// Держать палец или мышь на песке 0.7 с (кольцо заполняется) или нажать 3 раза; клавиатура — держать любую
// клавишу или нажать 3 раза. Часы стоят, пока песок на слове; через 3.5 с песок осыпается сам.
import "./sandstorm.css";
import { TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { noiseSweep, tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { SAND_AUTO, gust, gustDown, gustProgress, gustUp } from "./rules.js";

registerTrick("sandstorm", {
  p: 0.6,
  at: [300, 600],
  start(c) {
    const w = c.word;
    // буквы слова — в обёртку, которую уносит ветром; служебное (подсказка, другие подлянки) остаётся
    const dune = document.createElement("span");
    dune.className = "dune";
    [...w.childNodes]
      .filter((n) => !(n.nodeType === 1 && n.classList.contains("trick")))
      .forEach((n) => dune.append(n));
    if (!dune.childNodes.length) return null;
    w.prepend(dune);
    w.classList.add("sandy");
    const cover = document.createElement("div");
    cover.className = "sandcover trick";
    cover.innerHTML = `<i class="ring"></i><small>${TOUCH ? "держи или нажми 3 раза" : "держи или нажми 3 раза, или жми клавишу"}</small>`;
    w.appendChild(cover);
    const release = c.hold();
    const g = gust();
    let alive = true;
    const now = () => performance.now();
    const unwrap = () => {
      if (dune.isConnected) dune.replaceWith(...dune.childNodes);
      w.classList.remove("sandy");
    };
    const blow = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.end();
      cover.classList.add("blown");
      setTimeout(() => cover.remove(), 400);
      unwrap();
      noiseSweep(2400, 500, 0.35, 0.06, 0.6);
      if (byHand) {
        tone(900, 0.2, "sine", 0.03, 1600);
        c.say(pick(["Ветер! Мой песок!", "Эй, не дуй!", "Ах, всё сдуло!"]));
      }
    };
    const paint = () => cover.style.setProperty("--p", gustProgress(g, now()).toFixed(3));
    const check = () => {
      if (!alive) return;
      paint();
      if (gustProgress(g, now()) >= 1) blow(true);
      else if (g.down !== null) c.later(check, 50);
    };
    const down = () => {
      if (!alive) return;
      const was = g.down;
      gustDown(g, now());
      if (was === null) {
        noiseSweep(1800, 900, 0.12, 0.03, 0.5);
        check();
      }
    };
    const up = () => {
      if (!alive) return;
      gustUp(g, now());
      paint();
    };
    cover.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        cover.setPointerCapture(ev.pointerId);
      } catch (err) {
        // без захвата отпускание всё равно поймает окно
      }
      down();
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => cover.addEventListener(t, up));
    cover.addEventListener("contextmenu", (ev) => ev.preventDefault());
    cover.addEventListener("mousedown", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && blow(false), SAND_AUTO);
    c.say(pick(["Песок в глаза!", "Самум! Держись!", "Ш-ш-ш, буря!"]));
    noiseSweep(600, 2200, 0.5, 0.05, 0.5);
    return {
      onKey: (e) => {
        if (!e.repeat) down();
        return true; // и повтор при удержании не уходит в ответ
      },
      onKeyUp: () => {
        up();
        return true;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        release();
        cover.remove();
        unwrap();
      },
    };
  },
});
