// Подлянка «Обжора» (мир 5): босс откусывает 1–2 буквы из слова (не пропуск) и жуёт. На их месте — след укуса
// с крошками шириной в букву: видно, что букву съели, слово никогда не выглядит написанным с ошибкой.
// Нажать на самого босса (палец, мышь) или любую клавишу — «Тьфу!», буквы вылетают обратно. Через 3 с выплёвывает
// сам. Часы стоят, пока буквы у босса во рту.
import "./chomp.css";
import { $, TOUCH, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { noiseSweep, tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { CHOMP_AUTO, chompCount, chompPick } from "./rules-w5.js";

const SKIP = ["trick", "gap", "cloudcover", "calf"];
/** Буквы слова по порядку: [текстовый узел, позиция в нём], без пропуска и служебных вставок. */
function letters(w) {
  const out = [];
  const walk = (el) =>
    el.childNodes.forEach((n) => {
      if (n.nodeType === 3) [...n.nodeValue].forEach((ch, i) => /[а-яёa-z]/i.test(ch) && out.push([n, i]));
      else if (n.nodeType === 1 && !SKIP.some((k) => n.classList.contains(k))) walk(n);
    });
  walk(w);
  return out;
}

registerTrick("chomp", {
  p: 0.6,
  at: [350, 700],
  start(c) {
    const w = c.word,
      all = letters(w);
    if (all.length < 3) return null;
    const picks = chompPick(
      all.map((_, i) => i),
      chompCount(all.length),
      Math.random,
    );
    // режем с конца, чтобы позиции в узлах не съезжали
    const holes = [];
    for (const i of [...picks].reverse()) {
      const [node, at] = all[i],
        ch = node.nodeValue[at];
      const tail = node.splitText(at);
      tail.nodeValue = tail.nodeValue.slice(1);
      const hole = document.createElement("span");
      hole.className = "bitten";
      hole.setAttribute("aria-label", "откушенная буква");
      hole.dataset.ch = ch; // буква «во рту» у босса, на экране её нет
      node.after(hole);
      holes.push(hole);
    }
    const wrap = $("boss-wrap");
    wrap.classList.add("chewing");
    const release = c.hold();
    let alive = true;
    const spit = (byHand) => {
      if (!alive) return;
      alive = false;
      release();
      c.end();
      wrap.classList.remove("chewing");
      wrap.removeEventListener("pointerdown", onBoss);
      c.dropTip();
      holes.forEach((h) => {
        const back = document.createElement("span");
        back.className = "spat";
        back.textContent = h.dataset.ch;
        if (h.isConnected) h.replaceWith(back);
      });
      if (byHand) {
        replay($("boss-cv"), "hit");
        noiseSweep(1800, 500, 0.18, 0.05, 0.5); // тьфу
        tone(600, 0.08, "square", 0.03, 900, 0.12);
        c.say(pick(["Тьфу! Невкусно!", "Ай! Забирай свои буквы!", "Тьфу-тьфу! Отдаю!"]));
      } else {
        tone(500, 0.12, "triangle", 0.025, 800);
        c.say(pick(["Фу, жёсткие буквы…", "Тьфу. Не вкусно."]));
      }
    };
    const onBoss = (ev) => {
      ev.preventDefault();
      spit(true);
    };
    wrap.addEventListener("pointerdown", onBoss);
    // чавканье
    [0, 220, 440].forEach((ms) => c.later(() => alive && tone(140 + ms / 10, 0.07, "square", 0.03, 90), ms));
    c.later(() => alive && c.still() && spit(false), CHOMP_AUTO);
    c.tip(TOUCH ? "стукни босса: нажми на него" : "стукни босса: клик по нему или любая клавиша");
    c.say(pick(["Ням! Вкусная буковка!", "Ам! Хрум-хрум!", "Ещё одну, пожалуйста!"]));
    return {
      // в «Пишу сам» буква всё равно печатается в поле: «тьфу» не отнимает ввод
      onKey: (e) => {
        if (!e.repeat) spit(true);
        return !c.type;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        release();
        wrap.classList.remove("chewing");
        wrap.removeEventListener("pointerdown", onBoss);
        holes.forEach((h) => h.isConnected && h.replaceWith(h.dataset.ch));
      },
    };
  },
});
