// Строка над словом (#qask): контекст-вопрос («Он (что делает?)» для -тся/-ться) и проверочное слово
// темы до ответа («Проверь: во́ды» — пока слово не отвечено верно). Что показывать — topics/index.ts.
// Подлянки строку не трогают: они работают со словом (#word), а строка — подсказка к вопросу.
import { $ } from "../lib/dom.js";
import { stats } from "../state/stats.ts";
import { beforeHTML } from "../topics/index.ts";

export function showAsk(e) {
  const el = $("qask");
  if (!el) return;
  const html = beforeHTML(e, stats[e.word]);
  el.innerHTML = html;
  el.hidden = !html;
}

// слово убрали (победа, конец боя, новый бой) — строка над ним уходит вместе с ним
const word = $("word"),
  qa = $("qask");
if (word && qa)
  new MutationObserver(() => {
    if (!word.firstChild) qa.hidden = true;
  }).observe(word, { childList: true });
