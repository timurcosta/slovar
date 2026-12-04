// Вызов «Канат» (Рыцарь Помарк, мир 5): над сценой канат из 7 делений. Верный ответ тянет узел к боссу, ошибка —
// к герою. Дотянул до босса — «РЫВОК!», этот удар ×3. Босс дотянул до героя — лишнее сердце. Потом узел снова в
// середине. Правила — rules-w45.js (tugPull); реакции нет: канат двигают только ответы.
import "./tug.css";
import { $, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { sfx, tone } from "../../audio/sfx.js";
import { pop, say } from "../effects.js";
import { later } from "../round.js";
import { registerChallenge } from "./registry.js";
import { TUG_END, TUG_JERK, TUG_YANK, tug, tugPull } from "./rules-w45.js";

const ROPE = 2 * TUG_END + 1;
function paint(G) {
  const el = document.querySelector(".tug");
  if (!el || !G.tug) return;
  el.style.setProperty("--p", G.tug.p);
  el.querySelectorAll(".notch").forEach((n, i) => n.classList.toggle("on", i - TUG_END === G.tug.p));
}

registerChallenge("tug", {
  start(G) {
    document.querySelectorAll(".tug").forEach((el) => el.remove());
    G.tug = tug();
    const el = document.createElement("div");
    el.className = "tug";
    el.setAttribute("aria-label", "Канат: верный ответ тянет к боссу");
    el.innerHTML = `<span class="end hero" aria-hidden="true"></span><span class="rope">${'<i class="notch"></i>'.repeat(ROPE)}<b class="knot"></b></span><span class="end boss" aria-hidden="true"></span>`;
    $("stage").appendChild(el);
    paint(G);
  },
  power(G) {
    if (!G.tug) return undefined;
    const r = tugPull(G.tug, true);
    later(() => {
      if (!G.tug) return;
      paint(G);
      tone(520 + G.tug.p * 90, 0.08, "triangle", 0.03, 700 + G.tug.p * 90);
    }, 200);
    if (r !== "jerk") return undefined;
    later(() => {
      const el = document.querySelector(".tug");
      if (el) replay(el, "jerk");
      pop("РЫВОК! ×3", "crit form2", "50%");
      sfx.boom(true);
      if (G.boss) say(pick(["Ой-ой! Канат!", "Не тяни так сильно!", "Ах! Я падаю!"]));
    }, 150);
    return TUG_JERK;
  },
  punish(G) {
    if (!G.tug) return undefined;
    const r = tugPull(G.tug, false);
    later(() => {
      if (!G.tug) return;
      paint(G);
      tone(300 + G.tug.p * 60, 0.1, "sawtooth", 0.025, 220);
    }, 200);
    if (r !== "yank") return undefined;
    later(() => {
      const el = document.querySelector(".tug");
      if (el) replay(el, "yank");
      pop("Босс перетянул!", "", "30%");
    }, 250);
    return TUG_YANK;
  },
  stop(G) {
    document.querySelectorAll(".tug").forEach((el) => el.remove());
    if (G) G.tug = null;
  },
});
