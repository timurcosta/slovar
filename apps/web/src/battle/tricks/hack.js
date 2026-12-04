// Подлянка «Взлом» (мир 4): кнопки (или поле ввода) закрывает неоновый кодовый замок с точками 1, 2, 3 в случайных
// местах. Нажать точки по порядку (палец, мышь) или клавиши 1, 2, 3. Неверный порядок — «бип», замок сбрасывается,
// штрафа нет. Часы стоят, пока замок висит; через 4 с он взламывается сам.
import "./hack.css";
import { $, TOUCH, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { HACK_AUTO, lock, lockPress, lockSpots } from "./rules-w4.js";

registerTrick("hack", {
  p: 0.6,
  at: [300, 600],
  start(c) {
    const host = c.type ? $("typer") : $("opts"),
      inp = $("type-in");
    const pad = document.createElement("div");
    pad.className = "lockpad trick";
    pad.setAttribute("role", "group");
    pad.setAttribute("aria-label", "Кодовый замок: нажми 1, 2, 3");
    const spots = lockSpots(Math.random),
      cells = Array.from({ length: 6 }, () => "<i></i>");
    spots.forEach((cell, k) => (cells[cell] = `<button type="button" class="dot" data-n="${k + 1}">${k + 1}</button>`));
    pad.innerHTML = `<b class="padlock" aria-hidden="true"></b><div class="cells">${cells.join("")}</div>
      <small>${TOUCH ? "взломай: нажми 1 → 2 → 3" : "взломай: 1 → 2 → 3 (клавиши или мышкой)"}</small>`;
    host.appendChild(pad);
    if (c.type) inp.readOnly = true;
    const release = c.hold();
    const l = lock();
    let alive = true;
    const paint = () =>
      pad.querySelectorAll(".dot").forEach((d) => d.classList.toggle("on", +d.dataset.n < l.next || l.open));
    const open = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.end();
      paint();
      pad.classList.add("open");
      setTimeout(() => pad.remove(), 380);
      // поле закрыто, пока на нём лёд, замок или печать
      if (c.type && !c.G.locked)
        inp.readOnly = !!c.G.ice || !!document.querySelector(".lockpad:not(.open), .seal:not(.broken)");
      if (byHand) {
        [1200, 1600, 2400].forEach((f, i) => setTimeout(() => tone(f, 0.08, "square", 0.025, f * 1.2), i * 70));
        c.say(pick(["Эй! Мой замок!", "ДОСТУП ОТКРЫТ?! Как?!", "Взломали взломщика!"]));
      } else tone(900, 0.15, "triangle", 0.03, 1400);
    };
    const press = (n) => {
      if (!alive) return;
      const r = lockPress(l, n);
      if (r === "open") open(true);
      else if (r === "ok") {
        tone(700 + l.next * 220, 0.07, "square", 0.025, 900 + l.next * 220);
        paint();
      } else {
        tone(180, 0.16, "square", 0.04, 120); // бип: неверно, начни сначала
        replay(pad, "wiggle");
        paint();
      }
    };
    pad.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const d = ev.target.closest(".dot");
      if (d) press(+d.dataset.n);
    });
    pad.addEventListener("mousedown", (ev) => ev.preventDefault());
    pad.addEventListener("contextmenu", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && open(false), HACK_AUTO);
    c.say(pick(["ВЗЛАМЫВАЮ! Пароль 1-2-3!", "Замок на кнопки!", "Доступ закрыт! Бип!"]));
    tone(220, 0.1, "square", 0.03, 440);
    return {
      onKey: (e) => {
        if (!e.repeat && /^[123]$/.test(e.key)) press(+e.key);
        return true; // пока замок висит, клавиши не отвечают и не печатаются
      },
      blocks: () => alive,
      clear: () => {
        if (!alive) return;
        alive = false;
        release();
        pad.remove();
      },
    };
  },
});
