// Подлянка «Сонная песенка» (мир 2): босс поёт колыбельную (у Удава — гипноз), твой герой засыпает и храпит,
// кнопки (или поле для слова) тускнеют и не нажимаются. Нажми на своего героя 2 раза (или любую клавишу 2 раза) —
// «Проснись!». Через 3.5 с герой просыпается сам. Часы стоят, пока он спит.
import "./sleep.css";
import { $, TOUCH, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { P, save } from "../../state/profile.ts";
import { noiseSweep, tone } from "../../audio/sfx.js";
import { heroCv } from "../hud.js";
import { registerTrick } from "./registry.js";
import { SLEEP_AUTO, WAKE_TAPS, nap, wakeTap } from "./rules-w2.js";

/** Колыбельная: тихие ноты вниз (у гипноза — волной). */
function lullaby(hypno) {
  const notes = hypno ? [523, 466, 523, 466, 392] : [659, 587, 523, 494, 440];
  notes.forEach((f, i) => tone(f, 0.28, "sine", 0.025, hypno ? f * 1.06 : 0, i * 0.2));
}

registerTrick("sleep", {
  p: 0.6,
  at: [300, 600],
  start(c) {
    const fighter = heroCv.closest(".fighter"),
      pane = c.type ? $("typer") : $("opts"),
      inp = $("type-in");
    if (!fighter || !pane) return null;
    const hypno = c.G.boss.pal === "boa";
    const zone = document.createElement("button");
    zone.type = "button";
    zone.className = "wakezone trick" + (hypno ? " hypno" : "");
    zone.setAttribute("aria-label", "Разбудить героя");
    zone.innerHTML = `<b class="snore">Хр-р-р…</b><span class="zz"><i>з</i><i>з</i><i>З</i></span><small>${WAKE_TAPS}</small>`;
    fighter.appendChild(zone);
    fighter.classList.add("asleep");
    pane.classList.add("sleepy");
    if (c.type) inp.readOnly = true;
    const release = c.hold();
    const s = nap();
    let alive = true;
    const wake = (byHand) => {
      if (!alive) return;
      alive = false;
      fighter.classList.remove("asleep");
      pane.classList.remove("sleepy");
      if (c.type && !c.G.locked) inp.readOnly = false;
      zone.classList.add("awake");
      setTimeout(() => zone.remove(), 400);
      release();
      c.dropTip();
      c.end();
      replay(heroCv, "glow");
      tone(880, 0.1, "square", 0.03, 1760);
      tone(1320, 0.18, "triangle", 0.03, 1760, 0.08);
      if (byHand) {
        P.tot.wakes = (P.tot.wakes || 0) + 1;
        save();
        c.say(pick(["Эй, не спать!", "Проснулся? Жаль…", "Ну вот, опять бодрый!"]));
      }
    };
    const tap = () => {
      if (!alive) return;
      noiseSweep(1400, 600, 0.08, 0.03, 0.8);
      if (wakeTap(s)) wake(true);
      else {
        zone.querySelector("small").textContent = WAKE_TAPS - s.taps;
        replay(zone, "wiggle");
        c.tip("ещё разок!");
      }
    };
    zone.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      tap();
    });
    zone.addEventListener("contextmenu", (ev) => ev.preventDefault());
    // храп, пока спит
    const snore = () => {
      if (!alive || !c.still()) return;
      noiseSweep(180, 420, 0.5, 0.025, 2);
      c.later(snore, 1100);
    };
    c.later(snore, 500);
    c.later(() => alive && c.still() && wake(false), SLEEP_AUTO);
    lullaby(hypno);
    c.say(
      hypno
        ? pick(["Смотри мне в глаза-а-а…", "Спи-и-и… Шшш…"])
        : pick(["Баю-баю, баю-бай…", "Спи, глазки закрывай…", "Ааа-уф… Спатеньки…"]),
    );
    c.tip(TOUCH ? "разбуди героя: нажми на него 2 раза" : "разбуди героя: нажми на него или любую клавишу 2 раза");
    return {
      onKey: (e) => {
        if (!e.repeat) tap();
        return true;
      },
      // пока герой спит, кнопки и поле не отвечают: подсказка напоминает, кого будить
      blocks: () => {
        replay(zone, "wiggle");
        return true;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        fighter.classList.remove("asleep");
        pane.classList.remove("sleepy");
        zone.remove();
        release();
      },
    };
  },
});
