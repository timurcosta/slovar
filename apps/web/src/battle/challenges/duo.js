// Вызов «Дуэт» (Змей Двоеточие — форма Змея Многоточия, мир 2; Истуканы, мир 3): двое на одного. У каждой головы
// свои жизни (две полоски вместо одной) и своя подлянка, слова спрашивают по очереди — светится та, что спрашивает
// (палитра спрайта с ореолом). Верно — удар по ней, ошибка — бьёт она. Одну победил — вторая в ярости.
// Головы — b.duo (или duo формы): [{name, ab, pal — палитра, когда спрашивает она, solo — когда осталась одна, say}].
// Правила без DOM — duo-rules.js.
import "./duo.css";
import { $, esc } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { ATTACK } from "../../content/bosses.js";
import { PALS } from "../../content/sprites.js";
import { drawBoss } from "../../render/sprite.js";
import { sfx } from "../../audio/sfx.js";
import { bossCv, renderHUD } from "../hud.js";
import { pop, say } from "../effects.js";
import { registerChallenge } from "./registry.js";
import { duoAb, duoAlive, duoNext, duoSplit, duoSync } from "./duo-rules.js";

const DEF = [
  { name: "Левый", ab: [] },
  { name: "Правый", ab: [] },
];

function bars(G) {
  const d = G.duo,
    el = document.querySelector(".duohp");
  if (!d || !el) return;
  el.querySelectorAll(".h").forEach((h, i) => {
    h.classList.toggle("on", i === d.cur && d.hp[i] > 0);
    h.classList.toggle("gone", d.hp[i] <= 0);
    h.querySelector("i").style.transform = `scaleX(${Math.max(0, d.hp[i] / d.max[i])})`;
  });
}

function begin(G, heads) {
  document.querySelectorAll(".duohp").forEach((el) => el.remove());
  const hs = heads && heads.length >= 2 ? heads : DEF;
  G.duo = { ...duoSplit(G.hp, hs.length), heads: hs };
  // атака на ошибку не зависит от того, чья палитра сейчас на спрайте
  if (!G.boss.atk && ATTACK[G.boss.pal]) G.boss = { ...G.boss, atk: ATTACK[G.boss.pal] };
  const el = document.createElement("div");
  el.className = "duohp";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = hs.map((h) => `<div class="h"><i></i><b>${esc(h.name)}</b></div>`).join("");
  const main = $("hp-fill").parentElement;
  main.after(el);
  main.classList.add("duo-off");
  bars(G);
}

/** Разложить урон и лечение по головам; павшую — объявить, вторая в ярости. */
function sync(G) {
  const d = G.duo;
  if (!d) return;
  const { total, fell } = duoSync(d, G.hp);
  if (total !== G.hp) {
    G.hp = total;
    renderHUD();
  }
  if (fell.length && G.hp > 0) {
    G.enraged = true;
    $("boss-wrap").classList.add("enraged");
    pop("МИНУС ОДИН!", "crit", "50%");
    sfx.boom(false);
    setTimeout(() => G.boss && say(pick(["Я один! Я В ЯРОСТИ!", "Где моя половинка?!"])), 500);
  }
  bars(G);
}

registerChallenge("duo", {
  start(G) {
    begin(G, G.boss.duo);
  },
  form(G, f) {
    if (f.duo || [].concat(f.ab || []).includes("duo")) begin(G, f.duo);
  },
  ask(G) {
    const d = G.duo;
    if (!d) return undefined;
    sync(G);
    const i = duoNext(d),
      h = d.heads[i],
      pal = (duoAlive(d) > 1 ? h.pal : h.solo || h.pal) || G.boss.pal;
    if (PALS[pal] && pal !== G.boss.pal) {
      G.boss = { ...G.boss, pal };
      drawBoss(bossCv, G.boss);
    }
    bars(G);
    if (h.say) setTimeout(() => G.duo === d && say(h.say), 250);
    return duoAb(G.boss.ab, d.heads, i);
  },
  hit(G) {
    const d = G.duo;
    if (d) setTimeout(() => G.duo === d && sync(G), 450);
  },
  wrong(G) {
    const d = G.duo;
    if (d) setTimeout(() => G.duo === d && sync(G), 900); // вампир лечит ту, что спрашивала
  },
  stop(G) {
    if (G) G.duo = null;
    document.querySelectorAll(".duohp").forEach((el) => el.remove());
    document.querySelectorAll(".duo-off").forEach((el) => el.classList.remove("duo-off"));
  },
});
