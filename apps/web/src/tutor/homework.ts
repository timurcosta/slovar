// «Код домашки» в кабинете: переключатель режима и «Новый код домашки». Код (4 цифры) репетитор пишет
// в конце домашки; пока ученик его не введёт, бои в игре закрыты, а магазин, герой и достижения работают.
// Панель есть в настройках ученика и, когда режим включён, в обзоре — туда репетитор заходит после занятия.
import type { Homework, HomeworkModeRequest, HomeworkSpan, Student } from "@repetitor/shared";
import { hwSpent } from "../progress/homeworkrules.ts";
import { plural } from "../lib/text.js";
import { esc } from "../lib/dom.js";
import { api, msg, seen } from "./common.ts";

/** Коротко для заголовка раздела: «выключен», «4821 · ждёт ввода», «4821 · введён». */
export function homeworkStatus(h: Homework | null, s?: Student): string {
  if (!h?.on) return "выключен";
  if (!h.code) return "включён";
  const use = s?.profile?.hwUse && s.profile.hwUse.at === h.enteredAt ? s.profile.hwUse : null;
  const st = !h.enteredAt ? "ждёт ввода" : hwSpent(h.span, h.enteredAt, use, Date.now()) ? "потрачен" : "введён";
  return `${h.code} · ${st}${h.span ? ` · ${spanWords(h.span)}` : ""}`;
}

const SPAN_MAX: Record<HomeworkSpan["by"], number> = { days: 30, battles: 100, minutes: 600 };
const SPAN_DEF: Record<HomeworkSpan["by"], number> = { days: 1, battles: 3, minutes: 30 };
const unit = (sp: HomeworkSpan, n: number) =>
  sp.by === "days"
    ? plural(n, ["сутки", "суток", "суток"])
    : sp.by === "battles"
      ? plural(n, ["бой", "боя", "боёв"])
      : plural(n, ["минута", "минуты", "минут"]) + " боя";
const spanWords = (sp: HomeworkSpan) => `на ${sp.n} ${unit(sp, sp.n)}`;

/** Что сейчас с кодом: ждёт ввода, открыт (и сколько осталось по сроку) или потрачен. */
function stateText(s: Student, h: Homework): string {
  if (!h.enteredAt) return `<b class="bad">Ещё не введён</b> — бои закрыты.`;
  const entered = `Введён ${esc(seen(h.enteredAt))}`,
    sp = h.span,
    use = s.profile?.hwUse && s.profile.hwUse.at === h.enteredAt ? s.profile.hwUse : null;
  if (!sp) return `<b class="okm">${entered}</b> — бои открыты до нового кода.`;
  if (hwSpent(sp, h.enteredAt, use, Date.now()))
    return `<b class="bad">${entered} и потрачен</b> — бои закрыты до нового кода.`;
  let left: string;
  if (sp.by === "days") {
    const end = new Date(Date.parse(h.enteredAt) + sp.n * 86_400_000);
    left = `до ${end.toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`;
  } else {
    const used = !use ? 0 : sp.by === "battles" ? use.battles : Math.floor(use.sec / 60);
    left = `сыграно ${used} из ${sp.n} ${unit(sp, sp.n)}`;
  }
  return `<b class="okm">${entered}</b> — бои открыты, ${esc(left)}.`;
}

/** Выбор срока: до нового кода или на N суток / боёв / минут боя. */
function spanHTML(h: Homework | null): string {
  const sp = h?.span ?? null,
    by = sp?.by ?? "",
    opt = (v: string, t: string) => `<option value="${v}"${v === by ? " selected" : ""}>${t}</option>`;
  return `<div class="row hw-span"><label for="hw-by">Один код открывает бои</label>
    <select id="hw-by">${opt("", "до нового кода")}${opt("days", "на N суток")}${opt("battles", "на N боёв")}${opt("minutes", "на N минут боя")}</select>
    <input id="hw-n" type="number" min="1" inputmode="numeric" value="${sp ? sp.n : ""}"${sp ? ` max="${SPAN_MAX[sp.by]}"` : " hidden"} aria-label="Сколько" />
  </div>`;
}

function html(s: Student): string {
  const h = s.homework,
    on = !!h?.on;
  const state = !h?.code ? "" : `<p class="hw-state">Создан ${esc(seen(h.createdAt))}. ${stateText(s, h)}</p>`;
  return `
    <label class="hw-switch"><input type="checkbox" id="hw-on"${on ? " checked" : ""} /><span class="knob" aria-hidden="true"></span>
      <span><b>Игра открывается кодом из домашки</b><small>Пока ученик не введёт код, ворота к боям заперты, а на них сидит Двойка или Клякса: «Без домашки не пущу!» Магазин, герой и достижения открыты.</small></span></label>
    ${
      on && h?.code
        ? `<div class="row hw-coderow"><span class="tutor-code hw-code" id="hw-code">${esc(h.code)}</span>${state}</div>`
        : ""
    }
    ${on ? spanHTML(h) : ""}
    ${on ? `<div class="row"><button class="btn primary small" type="button" id="hw-new">Новый код домашки</button><span class="msg" id="hw-msg"></span></div>` : `<p class="msg" id="hw-msg"></p>`}
    <p class="note">${
      on
        ? "Напишите код в конце домашки. Новый код снова закроет бои, пока ученик его не введёт. Код со сроком закроет бои сам: сутки считаются с ввода кода, бои и минуты — в игре, начатый бой можно доиграть. Ученик узнает о новом коде, когда откроет игру или вернётся в неё (нужна сеть)."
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
  // срок кода: сохраняется сразу при выборе и при смене числа
  const by = el.querySelector<HTMLSelectElement>("#hw-by"),
    num = el.querySelector<HTMLInputElement>("#hw-n");
  if (by && num) {
    const saveSpan = async () => {
      const k = by.value as HomeworkSpan["by"] | "";
      let span: HomeworkSpan | null = null;
      if (k) {
        const n = Math.round(Number(num.value));
        span = { by: k, n: n >= 1 ? Math.min(n, SPAN_MAX[k]) : SPAN_DEF[k] };
      }
      const body: HomeworkModeRequest = { on: true, span };
      try {
        const r = await api<Student>("PUT", `/tutor/students/${s.id}/homework`, body);
        done(
          r,
          span
            ? `Сохранено: один код открывает бои ${spanWords(span)}.`
            : "Сохранено: код открывает бои до нового кода.",
        );
      } catch {
        msg(m, "Не получилось сохранить. Проверьте сеть и попробуйте ещё раз.", "err");
      }
    };
    by.onchange = () => {
      const k = by.value as HomeworkSpan["by"] | "";
      if (k) num.value = String(SPAN_DEF[k]);
      saveSpan();
    };
    num.onchange = saveSpan;
  }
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
