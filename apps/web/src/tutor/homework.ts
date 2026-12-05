// «Код домашки» в кабинете: переключатель режима и «Новый код домашки». Код (4 цифры) репетитор пишет
// в конце домашки; пока ученик его не введёт, бои в игре закрыты, а магазин, герой и достижения работают.
// Панель есть в настройках ученика и, когда режим включён, в обзоре — туда репетитор заходит после занятия.
import type { Homework, HomeworkModeRequest, Student } from "@repetitor/shared";
import { esc } from "../lib/dom.js";
import { api, msg, seen } from "./common.ts";

/** Коротко для заголовка раздела: «выключен», «4821 · ждёт ввода», «4821 · введён». */
export function homeworkStatus(h: Homework | null): string {
  if (!h?.on) return "выключен";
  if (!h.code) return "включён";
  return `${h.code} · ${h.enteredAt ? "введён" : "ждёт ввода"}`;
}

function html(s: Student): string {
  const h = s.homework,
    on = !!h?.on;
  const state = !h?.code
    ? ""
    : `<p class="hw-state">Создан ${esc(seen(h.createdAt))}. ${
        h.enteredAt
          ? `<b class="okm">Введён ${esc(seen(h.enteredAt))}</b> — бои открыты.`
          : `<b class="bad">Ещё не введён</b> — бои закрыты.`
      }</p>`;
  return `
    <label class="hw-switch"><input type="checkbox" id="hw-on"${on ? " checked" : ""} /><span class="knob" aria-hidden="true"></span>
      <span><b>Игра открывается кодом из домашки</b><small>Пока ученик не введёт код, ворота к боям заперты, а на них сидит Двойка или Клякса: «Без домашки не пущу!» Магазин, герой и достижения открыты.</small></span></label>
    ${
      on && h?.code
        ? `<div class="row hw-coderow"><span class="tutor-code hw-code" id="hw-code">${esc(h.code)}</span>${state}</div>`
        : ""
    }
    ${on ? `<div class="row"><button class="btn primary small" type="button" id="hw-new">Новый код домашки</button><span class="msg" id="hw-msg"></span></div>` : `<p class="msg" id="hw-msg"></p>`}
    <p class="note">${
      on
        ? "Напишите код в конце домашки. Новый код снова закроет бои, пока ученик его не введёт. Ученик узнает о новом коде, когда откроет игру или вернётся в неё (нужна сеть)."
        : "Включите, и сразу появится код из 4 цифр. Выключить можно в любой момент — бои откроются при следующем запуске игры."
    }</p>`;
}

/** Рисует панель в el и вешает обработчики; onChange — после каждого изменения (заголовок раздела). */
export function mountHomework(el: HTMLElement, s: Student, onChange: () => void = () => {}) {
  el.innerHTML = html(s);
  const m = el.querySelector("#hw-msg");
  const done = (r: Student, text: string) => {
    s.homework = r.homework;
    mountHomework(el, s, onChange);
    msg(el.querySelector("#hw-msg"), text, "okm");
    onChange();
  };
  const toggle = el.querySelector<HTMLInputElement>("#hw-on")!;
  toggle.onchange = async () => {
    const body: HomeworkModeRequest = { on: toggle.checked };
    try {
      const r = await api<Student>("PUT", `/tutor/students/${s.id}/homework`, body);
      done(r, body.on ? "Включено. Код готов — напишите его в конце домашки." : "Выключено: бои открыты.");
    } catch {
      toggle.checked = !body.on;
      msg(m, "Не получилось сохранить. Проверьте сеть и попробуйте ещё раз.", "err");
    }
  };
  const btn = el.querySelector<HTMLButtonElement>("#hw-new");
  let armed = false;
  if (btn)
    btn.onclick = async () => {
      // прежний код мог уже попасть в тетрадь: если ученик его не ввёл, переспрашиваем
      if (s.homework?.code && !s.homework.enteredAt && !armed) {
        armed = true;
        return msg(m, "Прежний код ещё не введён и перестанет подходить. Нажмите ещё раз.", "err");
      }
      armed = false;
      try {
        const r = await api<Student>("POST", `/tutor/students/${s.id}/homework/code`);
        done(r, "Новый код готов. Прежний больше не подходит.");
      } catch {
        msg(m, "Не получилось выдать код. Проверьте сеть и попробуйте ещё раз.", "err");
      }
    };
}
