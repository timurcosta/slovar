// Подлянка «Лагалка» (мир 4): слово «лагает» — размыто, поверх крутится колёсико загрузки и ползёт «Загрузка 12%…».
// Нажать на колёсико или на слово (палец, мышь) или любую клавишу — «Перезагрузка!», слово чёткое. Через 3 с
// догружается само. Часы стоят, пока слово грузится. Буквы не меняются: слово только размыто.
import "./lag.css";
import { TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { noiseSweep, tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { LAG_AUTO, lagPercent } from "./rules-w4.js";

registerTrick("lag", {
  p: 0.6,
  at: [300, 700],
  start(c) {
    const w = c.word;
    const cover = document.createElement("div");
    cover.className = "lagcover trick";
    cover.innerHTML = `<i class="spin" aria-hidden="true"></i><small><b>Загрузка 1%…</b>${TOUCH ? "нажми — перезагрузка" : "нажми или любая клавиша"}</small>`;
    w.appendChild(cover);
    w.classList.add("lagging");
    const release = c.hold();
    const t0 = performance.now(),
      label = cover.querySelector("b");
    let alive = true;
    const reload = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.end();
      w.classList.remove("lagging");
      cover.classList.add("done");
      label.textContent = byHand ? "Перезагрузка!" : "Загрузка 100%";
      setTimeout(() => cover.remove(), 360);
      if (byHand) {
        noiseSweep(300, 2600, 0.22, 0.04, 0.5); // вжух
        tone(1400, 0.12, "sine", 0.03, 2200, 0.1);
        c.say(pick(["Эй! Я же лагаю!", "Перезагрузили?! Нечестно!", "Бип… загрузилось…"]));
      } else tone(1200, 0.1, "sine", 0.025, 1600);
    };
    const tick = () => {
      if (!alive || !c.still()) return;
      label.textContent = `Загрузка ${lagPercent(performance.now() - t0)}%…`;
      c.later(tick, 120);
    };
    c.later(tick, 120);
    cover.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      reload(true);
    });
    cover.addEventListener("mousedown", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && reload(false), LAG_AUTO);
    c.say(pick(["У вас лагает! Хи-хи", "Загрузка… загрузка…", "Подожди, буферизация!"]));
    tone(320, 0.25, "sawtooth", 0.02, 160);
    return {
      // в «Пишу сам» буква всё равно печатается в поле: перезагрузка не отнимает ввод
      onKey: (e) => {
        if (!e.repeat) reload(true);
        return !c.type;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        release();
        w.classList.remove("lagging");
        cover.remove();
      },
    };
  },
});
