// Вызов «Комбо-щит» (Тролль Троечник, мир 3; Бур-Землетряс): перед боссом прозрачный щит, он режет удар вдвое.
// Три верных подряд — щит лопается с грохотом, и удары полные до первой ошибки; ошибка — щит отрастает.
// Над щитом три огонька: сколько верных подряд уже есть. Правила без DOM — combo-rules.js.
import "./combo.css";
import { $, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { noiseSweep, sfx, tone } from "../../audio/sfx.js";
import { pop, say } from "../effects.js";
import { registerChallenge } from "./registry.js";
import { COMBO_N, comboHit, comboMiss, comboShield } from "./combo-rules.js";

function paint(G, streak) {
  const el = document.querySelector(".comboshield");
  if (!el || !G.combo) return;
  el.classList.toggle("down", !G.combo.up);
  el.querySelectorAll("b i").forEach((p, i) => p.classList.toggle("on", G.combo.up && i < streak));
}

function begin(G) {
  document.querySelectorAll(".comboshield").forEach((el) => el.remove());
  G.combo = comboShield();
  const el = document.createElement("div");
  el.className = "comboshield";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<span></span><b>${"<i></i>".repeat(COMBO_N)}</b>`;
  $("boss-shields").parentElement.appendChild(el);
  paint(G, 0);
}

registerChallenge("combo", {
  start(G) {
    begin(G);
  },
  form(G, f) {
    if ([].concat(f.ab || []).includes("combo")) begin(G);
  },
  dmg(G, dmg) {
    if (!G.combo) return undefined;
    const r = comboHit(G.combo, G.streak, dmg),
      streak = G.streak;
    setTimeout(() => {
      if (!G.combo) return;
      paint(G, streak);
      const el = document.querySelector(".comboshield");
      if (r.broke) {
        pop("ЩИТ ЛОПНУЛ!", "crit", "50%");
        sfx.shatter();
        noiseSweep(3000, 300, 0.4, 0.07, 0.5);
        say(pick(["Мой щит! Так нечестно!", "Ой! Тройка не спасла!", "Серия? Опять?!"]));
      } else if (G.combo.up && el) {
        replay(el, "wiggle");
        tone(500, 0.08, "square", 0.025, 300);
      }
    }, 250);
    return r.dmg;
  },
  wrong(G) {
    if (!G.combo) return;
    const regrow = comboMiss(G.combo);
    setTimeout(() => {
      if (!G.combo) return;
      paint(G, 0);
      if (regrow) {
        pop("Щит отрос!", "", "60%");
        tone(300, 0.3, "triangle", 0.03, 700);
      }
    }, 600);
  },
  stop(G) {
    if (G) G.combo = null;
    document.querySelectorAll(".comboshield").forEach((el) => el.remove());
  },
});
