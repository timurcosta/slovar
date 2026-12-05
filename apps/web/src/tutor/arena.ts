// Арена в кабинете: переключатель «Участвует» в настройках ученика, строка «Босс недели» над списком учеников
// и вклад ученика в обзоре. Участники (TutorSettings.social) видят друг друга в игре: имя, уровень, героя и
// меткость — больше ничего. По умолчанию выключено: ученики могут не знать друг друга.
import type { Student } from "@repetitor/shared";
import { esc } from "../lib/dom.js";
import { plural } from "../lib/text.js";
import { raidBoss } from "../content/raid.js";
import { hitsIn, raidOfClass, weekOf } from "../progress/raidrules.ts";
import { api, msg } from "./common.ts";

const answers = (n: number) => `${n} ${plural(n, ["верный ответ", "верных ответа", "верных ответов"])}`;

/** Коротко для заголовка раздела. */
const status = (s: Student) => (s.settings?.social ? "участвует" : "выключена");

/** Раздел настроек ученика (сворачиваемый, как остальные). */
export function arenaSectHTML(s: Student, open: boolean): string {
  return `<details class="panel sect" data-sect="arena"${open ? " open" : ""}>
      <summary><b>Арена: босс недели и дуэли</b><span class="sv" id="sv-arena">${esc(status(s))}</span></summary>
      <div class="sect-in" id="arena-set"></div>
    </details>`;
}

function html(s: Student): string {
  const on = !!s.settings?.social;
  return `<label class="hw-switch"><input type="checkbox" id="arena-on"${on ? " checked" : ""} /><span class="knob" aria-hidden="true"></span>
      <span><b>Участвует (видит имена и героев других участников)</b><small>Вместе с другими участниками бьёт босса недели: каждый верный ответ — удар, победа — сундук и 200 монет каждому. И вызывает на дуэль призраков их героев (до 3 наградных побед в день).</small></span></label>
    <p class="msg" id="arena-msg"></p>
    <p class="note">Участники видят друг у друга только имя (как вы его записали), уровень, героя и меткость в процентах. Слова, ошибки, задания и коды не видны. Ученик узнает о переключателе, когда откроет игру или вернётся в неё.</p>`;
}

/** Переключатель сохраняется сразу; форма остальных настроек его не трогает (сервер сохраняет поле). */
export function mountArena(el: HTMLElement, s: Student) {
  el.innerHTML = html(s);
  const box = el.querySelector<HTMLInputElement>("#arena-on")!,
    m = el.querySelector("#arena-msg");
  box.onchange = async () => {
    const social = box.checked;
    try {
      const r = await api<Student>("PATCH", `/tutor/students/${s.id}`, { settings: { ...s.settings, social } });
      s.settings = r.settings;
      document.getElementById("sv-arena")!.textContent = status(s);
      msg(m, social ? "Участвует: в игре откроется Арена." : "Выключено: Арена в игре закроется.", "okm");
    } catch {
      box.checked = !social;
      msg(m, "Не получилось сохранить. Проверьте сеть и попробуйте ещё раз.", "err");
    }
  };
}

/** Строка над списком учеников: «Босс недели «Кибер-Акула»: 1240 из 1500, больше всех — Саша». */
export function raidLineHTML(list: Student[], nowMs = Date.now()): string {
  const r = raidOfClass(list, nowMs);
  if (!r.kids) return "";
  const boss = raidBoss(weekOf(nowMs).seq).name,
    done = r.hits >= r.hp;
  return `<p class="note raidline">Арена · босс недели «${esc(boss)}»: <b>${Math.min(r.hits, r.hp)} из ${r.hp}</b> верных ответов${done ? " — побеждён!" : ""}${r.top.length ? `, больше всех — ${esc(r.top[0].name)}` : ""}</p>`;
}

/** Вклад ученика в обзоре (только участнику Арены). */
export function raidNoteHTML(s: Student, nowMs = Date.now()): string {
  if (!s.settings?.social || !s.profile) return "";
  const wk = weekOf(nowMs).wk,
    mine = hitsIn(s.profile, wk),
    duels = s.profile.duels,
    wins = duels?.w ? Object.values(duels.w).reduce((a, b) => a + b, 0) : 0;
  return `<p class="note raidline">Арена: на этой неделе ${mine ? `${answers(mine)} по боссу недели` : "ударов по боссу недели ещё нет"}${wins ? ` · побед в дуэлях с призраками: ${wins}` : ""}</p>`;
}
