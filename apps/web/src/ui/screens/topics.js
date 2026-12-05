// Тренировка по правилам (темы кроме словарных): кнопка «Правила» в блоке тренировки на главной и окно
// выбора темы. Открыто всегда, даже если репетитор тему в бои не включал. Сам бой — startTraining(id)
// в battle/run.js, слова и прогресс — topics/index.ts и topicProgress в topics/words/pools.js.
import "./topics.css";
import { $, esc } from "../../lib/dom.js";
import { drawBoss } from "../../render/sprite.js";
import { TOPICS, checkHTML } from "../../topics/index.ts";
import { topicProgress } from "../../topics/words/pools.js";
import { blockedToday } from "../../progress/limits.js";
import { startTraining } from "../../battle/run.js";

/** Подпись под кнопкой «Правила»: сколько слов с ошибками по темам, иначе — какие правила есть. */
export function renderTopicTrain() {
  const sub = $("train-topic-sub");
  if (!sub) return;
  const err = TOPICS.reduce((n, t) => n + topicProgress(t.id).errors, 0);
  sub.textContent = err
    ? `безударные, парные, -тся/-ться · с ошибками: ${err}`
    : "безударные гласные, парные согласные, -тся/-ться";
}

function modal() {
  let m = $("topics");
  if (m) return m;
  m = document.createElement("div");
  m.className = "modal";
  m.id = "topics";
  m.hidden = true;
  m.innerHTML = `<div class="modal-card topics-card" role="dialog" aria-modal="true" aria-labelledby="topics-h">
      <button class="modal-x" id="btn-topics-close" type="button" aria-label="Закрыть">×</button>
      <h2 id="topics-h">Тренировка по правилам</h2>
      <div class="topic-picks" id="topic-picks"></div>
    </div>`;
  document.body.appendChild(m);
  const close = () => (m.hidden = true);
  $("btn-topics-close").onclick = close;
  m.addEventListener("click", (e) => {
    if (e.target === m) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  return m;
}

export function openTopics() {
  const m = modal();
  $("topic-picks").innerHTML = TOPICS.map((t) => {
    const p = topicProgress(t.id);
    const line = [`выучено ${p.learned} из ${p.total}`, p.errors ? `с ошибками: ${p.errors}` : ""].filter(Boolean);
    return `<button class="btn topic-pick" type="button" data-topic="${t.id}">
        <canvas aria-hidden="true"></canvas>
        <span><b>${esc(t.name)}</b><i>${checkHTML(t.sample)}</i><small>${esc(line.join(" · "))}</small></span>
      </button>`;
  }).join("");
  $("topic-picks")
    .querySelectorAll(".topic-pick")
    .forEach((b) => {
      const t = TOPICS.find((x) => x.id === b.dataset.topic);
      drawBoss(b.querySelector("canvas"), t.boss);
      b.querySelector("canvas").style.filter = t.boss.filter;
      b.onclick = () => {
        m.hidden = true;
        if (!blockedToday()) startTraining(t.id);
      };
    });
  m.hidden = false;
}

if ($("btn-train-topic")) $("btn-train-topic").onclick = openTopics;
