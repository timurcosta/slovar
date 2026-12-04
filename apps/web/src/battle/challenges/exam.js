// Вызов «Экзамен» (Сфинкс Загадкин, мир 1): треть слов боя — трудные слова этого ученика (topics/words/exam.ts).
// Над боссом свиток из 6 печатей: каждое верно отвеченное слово Экзамена ломает печать. Первая ошибка на слове
// Экзамена в «Пишу сам» прощается: «Подумай ещё!» и выбор из двух букв без потери сердца (round.js, forgive).
// Весь свиток разгадан (6 печатей за бой) — маленькая награда EXAM_PRIZE монет.
import "./exam.css";
import { $ } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { EXAM_SEALS, examQueue, examSet } from "../../topics/words/exam.ts";
import { PAB, customPool, errWords } from "../../topics/words/pools.js";
import { settings } from "../../state/settings.ts";
import { stats } from "../../state/stats.ts";
import { addCoins } from "../../progress/rewards.js";
import { sfx, tone } from "../../audio/sfx.js";
import { pop, say } from "../effects.js";
import { registerChallenge } from "./registry.js";

const word = (n) => (n === 1 ? "загадка" : n < 5 ? "загадки" : "загадок");
/** Награда за полностью разгаданный свиток (все 6 печатей за бой): маленькая, монет за ответы она не меняет. */
export const EXAM_PRIZE = 30;

registerChallenge("exam", {
  start(G) {
    document.querySelectorAll(".exam-seals").forEach((el) => el.remove());
    const all = PAB.concat(settings.words === "custom" ? customPool() : []);
    G.exam = { set: examSet(errWords(), all, stats, Math.random), counts: {}, k: 0, broken: 0, forgiven: {} };
    if (!G.exam.set.length) return; // трудных слов нет: обычный бой
    const el = document.createElement("div");
    el.className = "exam-seals";
    el.setAttribute("aria-label", "Свиток загадок");
    el.innerHTML = "<i></i>".repeat(EXAM_SEALS);
    // над сценой, под полоской жизней: свиток не закрывает босса (корону Сфинкса и Императора)
    $("hp-fill").parentElement.after(el);
  },
  queue(G, q) {
    return G.exam ? examQueue(q, G.exam, G.boss.exam || 1 / 3) : undefined;
  },
  hit(G, e) {
    if (!e.exam || !G.exam || G.exam.broken >= EXAM_SEALS) return;
    const n = ++G.exam.broken,
      seal = document.querySelectorAll(".exam-seals i")[n - 1];
    if (seal) seal.classList.add("broke");
    tone(1600, 0.12, "triangle", 0.04, 2400);
    tone(2400, 0.2, "sine", 0.03, 3200, 0.09);
    const left = EXAM_SEALS - n;
    const prize = left ? 0 : addCoins(EXAM_PRIZE, false);
    if (prize) setTimeout(() => sfx.coin(), 650);
    setTimeout(() => {
      pop(left ? "Печать сломана!" : `Свиток разгадан! +${prize} монет`, "heal", "50%");
      if (G.boss)
        say(left ? `Осталось ${left} ${word(left)}…` : pick(["Все загадки разгаданы?!", "Ты знаешь все ответы!"]));
    }, 500);
  },
  miss(G, e) {
    if (!e.exam || !G.exam || !G.type || G.exam.forgiven[e.word]) return undefined;
    G.exam.forgiven[e.word] = 1;
    return "forgive";
  },
  stop() {
    document.querySelectorAll(".exam-seals").forEach((el) => el.remove());
  },
});
