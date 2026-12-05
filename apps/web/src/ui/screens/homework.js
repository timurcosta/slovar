// «Код домашки» на главной: пока ученик не ввёл код от репетитора, вместо «В бой!» — запертые ворота.
// Замок повесил Король Ошибок, на воротах сидит его сторож (Двойка или Клякса) и дразнится, а код из
// 4 цифр Ралина пишет в конце домашки. Ввод — крупными кнопками-цифрами или с клавиатуры, проверяет сервер.
// Карточка — не новая кнопка на главной, а другое состояние «В бой!» (как карточка заданий).
import { $, esc, replay } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { gatekeeperFor, hwLine } from "../../content/homework.js";
import { PALS, SPR } from "../../content/sprites.js";
import { drawBoss, drawSprite } from "../../render/sprite.js";
import { P } from "../../state/profile.ts";
import { hwLeft, hwLocked, hwSince, hwSpan, hwUsedUp } from "../../progress/homework.ts";
import { plural } from "../../lib/text.js";
import { enterHomework } from "../../net/sync.ts";
import { sfx, tone } from "../../audio/sfx.js";
import { confetti } from "../confetti.js";
import { toast } from "../toast.js";
import { renderHome } from "./home.js";

const LEN = 4;
let digits = "",
  busy = false,
  opening = false,
  /** Для какого кода (дата создания) нарисована карточка: новый код — новый сторож и чистый ввод. */
  shownFor = undefined,
  keeper = null,
  /** Кадр, когда сторож последний раз что-то сказал: молчит долго — дразнится снова. */
  saidAt = 0,
  frame = 0;

const name = () => P.name || "";
const say = (text) => {
  $("hw-say").textContent = hwLine(text, name());
  saidAt = frame;
};
const note = (text, kind = "") => {
  $("hw-msg").textContent = text;
  $("hw-msg").className = "hw-msg" + (kind ? " " + kind : "");
};
const day = (iso) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });

function paintDigits() {
  $("hw-digits").innerHTML = Array.from(
    { length: LEN },
    (_, i) => `<i class="${i === digits.length ? "cur" : ""}${digits[i] ? " on" : ""}">${esc(digits[i] || "")}</i>`,
  ).join("");
  $("hw-digits").setAttribute("aria-label", `Код из домашки: введено ${digits.length} из ${LEN}`);
}

/** Сторож на воротах; моргает на тике анимации героя (ui/animation.js). */
export function drawGatekeeper(fr = frame) {
  frame = fr;
  if (!keeper) return;
  drawBoss($("hw-boss"), keeper, false, fr % 13 === 0 || fr % 13 === 1);
  // долго ничего не происходит — новая дразнилка (примерно раз в 7 секунд)
  if (!busy && !opening && fr - saidAt > 40) say(pick(keeper.idle));
}

/** Карточка вместо «В бой!»: видна, только если бои закрыты кодом домашки. Вызывается из renderHome. */
export function renderHomework() {
  const locked = hwLocked() || opening;
  $("home-hw").hidden = !locked;
  $("btn-campaign").hidden = locked;
  if (!locked) return;
  $("play-seg").hidden = true;
  $("play-note").hidden = true;
  const since = hwSince();
  if (since !== shownFor && !opening) {
    shownFor = since;
    digits = "";
    keeper = gatekeeperFor(since);
    note("");
    say(pick(keeper.idle));
    $("hw-boss").classList.remove("flee", "laugh");
    $("hw-lock").classList.remove("drop");
  }
  const spent = hwUsedUp();
  if (!opening)
    $("hw-h").textContent = spent
      ? `${name() ? name() + ", к" : "К"}од закончился!`
      : `${name() ? name() + ", в" : "В"}орота к боям заперты!`;
  $("hw-text").innerHTML = spent
    ? `Код из домашки открывал ворота <b>${esc(spanText(hwSpan()))}</b>, и Король Ошибок снова повесил замок. ` +
      `Новый код Ралина напишет в конце следующей домашки: сделай её и введи <b>${LEN} цифры</b>!`
    : `Король Ошибок повесил на них замок, а код от замка Ралина спрятала в конце домашки` +
      `${since ? ` от <b>${esc(day(since))}</b>` : ""}. Сделай домашку и введи <b>${LEN} цифры</b>!`;
  if (!opening) {
    drawSprite($("hw-gate"), SPR.gate, PALS.gate);
    drawSprite($("hw-lock"), SPR.padlock, PALS.padlock);
  }
  drawGatekeeper();
  paintDigits();
}

/** «на 3 боя», «на 2 дня», «на 30 минут боя» — на сколько открывает бои код. */
export function spanText(sp) {
  if (!sp) return "до новой домашки";
  if (sp.by === "battles") return `на ${sp.n} ${plural(sp.n, ["бой", "боя", "боёв"])}`;
  if (sp.by === "days") return sp.n === 1 ? "на сутки" : `на ${sp.n} ${plural(sp.n, ["день", "дня", "дней"])}`;
  return `на ${sp.n} ${plural(sp.n, ["минуту", "минуты", "минут"])} боя`;
}

/** Полоска на главной под «Сегодня»: на сколько ещё открыт код домашки (код со сроком). */
export function hwLeftHTML(nowMs = Date.now()) {
  const l = hwLeft(nowMs);
  if (!l) return "";
  let t;
  if (l.by === "battles") t = `ещё ${l.left} ${plural(l.left, ["бой", "боя", "боёв"])}`;
  else if (l.by === "minutes") t = `ещё ${l.left} ${plural(l.left, ["минута", "минуты", "минут"])} боя`;
  else {
    const end = new Date(nowMs + l.left),
      time = end.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    t =
      l.left < 86_400_000 && end.getDate() === new Date(nowMs).getDate()
        ? `до ${time}`
        : `до ${day(end.toISOString())}, ${time}`;
  }
  return `<div class="todaybar"><b>Код домашки</b><span>бои открыты ${esc(t)}</span></div>`;
}

/** Ученик пробовал начать бой: сторож на воротах его останавливает (battle/run.js, homeworkStop). */
export function pokeGate() {
  if (!keeper || busy || opening) return;
  say(pick(keeper.stop));
  replay($("hw-boss"), "laugh");
  sfx.boing();
}

function press(d) {
  if (busy || opening || digits.length >= LEN) return;
  digits += d;
  tone(520 + digits.length * 90, 0.06, "square", 0.04);
  paintDigits();
  if (digits.length === LEN) submit();
}
function back() {
  if (busy || opening || !digits) return;
  digits = digits.slice(0, -1);
  paintDigits();
}

async function submit() {
  if (busy || opening) return;
  if (digits.length < LEN) return note(`Нужно ${LEN} цифры — они в самом конце домашки.`);
  busy = true;
  $("home-hw").classList.add("busy");
  note("Проверяю код...");
  const r = await enterHomework(digits);
  busy = false;
  $("home-hw").classList.remove("busy");
  if (r.ok) return open();
  if (r.why === "wrong") {
    digits = "";
    paintDigits();
    replay($("hw-digits"), "shake");
    replay($("hw-boss"), "laugh");
    say(pick(keeper.wrong));
    sfx.boing();
    const left = r.left > 0 && r.left <= 3 ? ` Попыток на этот час: ${r.left}.` : "";
    return note(`Не тот код${name() ? ", " + name() : ""}. Проверь домашку и попробуй ещё раз!${left}`, "err");
  }
  if (r.why === "many") {
    digits = "";
    paintDigits();
    say("Хи-хи, замок устал от цифр! Приходи попозже.");
    const at = r.retryAt
      ? ` Снова можно в ${new Date(r.retryAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}.`
      : "";
    return note(`Много попыток подряд. Отдохни и найди код в тетради.${at}`, "err");
  }
  if (r.why === "spent") {
    digits = "";
    paintDigits();
    replay($("hw-boss"), "laugh");
    say(pick(keeper.wrong));
    sfx.boing();
    renderHomework();
    return note("Этот код уже потрачен. Нужен код из новой домашки!", "err");
  }
  if (r.why === "offline") return note("Нужен интернет, чтобы проверить код. Подключись и попробуй ещё раз!", "err");
  note("Не получилось проверить код. Попробуй ещё раз!", "err");
}

/** Верный код: сторож убегает, замок падает, ворота открываются, и вместо карточки снова «В бой!». */
function open() {
  opening = true;
  $("hw-h").textContent = `Ура${name() ? ", " + name() : ""}! Ворота открываются!`;
  note("Код верный! Бои открыты!", "ok");
  say(pick(keeper.win));
  replay($("hw-boss"), "flee");
  drawSprite($("hw-lock"), SPR.padlockOpen, PALS.padlock);
  replay($("hw-lock"), "drop");
  sfx.fanfare(true);
  confetti(160, 2600);
  setTimeout(() => drawSprite($("hw-gate"), SPR.gateOpen, PALS.gate), 450);
  setTimeout(() => {
    opening = false;
    shownFor = undefined;
    renderHome();
    toast(`Ура${name() ? ", " + name() : ""}! Домашка сделана — бои открыты!`, "ach");
    $("btn-campaign").focus();
  }, 1900);
}

// без разметки (модульные тесты) карточки нет
if ($("home-hw")) {
  $("hw-pad").innerHTML = [..."123456789"]
    .map((d) => `<button class="btn" type="button" data-d="${d}">${d}</button>`)
    .concat([
      `<button class="btn hw-back" type="button" data-back aria-label="Стереть цифру">⌫</button>`,
      `<button class="btn" type="button" data-d="0">0</button>`,
      `<button class="btn primary hw-ok" type="button" data-ok>ОК</button>`,
    ])
    .join("");
  $("hw-pad").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.d) press(b.dataset.d);
    else if (b.hasAttribute("data-back")) back();
    else if (b.hasAttribute("data-ok")) submit();
  });
  // сторожа можно потыкать — он отвечает новой дразнилкой
  $("hw-boss").addEventListener("click", () => {
    if (!keeper || busy || opening) return;
    say(pick(keeper.idle));
    replay($("hw-boss"), "laugh");
    sfx.boing();
  });
  // с клавиатуры: цифры, стереть, Enter — без поля ввода, чтобы на телефоне не выезжала клавиатура
  document.addEventListener("keydown", (e) => {
    if ($("s-home").hidden || $("home-hw").hidden || document.querySelector(".modal:not([hidden])")) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea")) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace" || e.key === "Delete") back();
    else if (e.key === "Enter" && digits) submit();
    else return;
    e.preventDefault();
  });
}
