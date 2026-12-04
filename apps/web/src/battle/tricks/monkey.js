// Подлянка «Мартышка» (мир 2): мартышка утаскивает кнопку с буквой (в «Пишу сам» — поле для слова) и скачет
// с ней по веткам над сценой боя. Нажми на мартышку (или на пустое место кнопки), клавиша этой кнопки (1 / ←, 2 / →),
// в «Пишу сам» любая клавиша — и она всё вернёт. Через 3.5 с ей надоедает, и она бросает сама. Часы стоят.
// Другой кнопкой можно ответить как обычно. Буква в лапах — один из вариантов ответа, слово не меняется.
import "./monkey.css";
import { $, TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { PALS, SPR } from "../../content/sprites.js";
import { WORLDS } from "../../content/worlds/index.js";
import { drawSprite } from "../../render/sprite.js";
import { P, save } from "../../state/profile.ts";
import { sfx, tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { MONKEY_AUTO, MONKEY_HOP, MONKEY_PATH, MONKEY_REST, monkeyKey } from "./rules-w2.js";

/** Кто ворует у босса (палитра → спрайт): мир может задать своего воришку (`thieves` в модуле мира). */
const THIEF = Object.assign({}, ...WORLDS.map((w) => w.thieves || {}));

registerTrick("monkey", {
  p: 0.6,
  at: [300, 600],
  start(c) {
    const k = c.type ? "t" : Math.random() < 0.5 ? 0 : 1,
      host = k === "t" ? $("typer") : $("opt" + k),
      arena = $("stage"),
      inp = $("type-in");
    if (!host || !arena) return null;
    const key = THIEF[c.G.boss.pal] || "m_monkey";
    const m = document.createElement("button");
    m.type = "button";
    m.className = "monkeythief trick";
    m.setAttribute("aria-label", "Мартышка: нажми, и она отдаст");
    const cv = document.createElement("canvas");
    drawSprite(cv, SPR[key], PALS[key]);
    const loot = document.createElement("span");
    loot.className = "loot" + (k === "t" ? " field" : "");
    loot.textContent = k === "t" ? "" : c.G.cur.opts[k];
    m.append(cv, loot);
    arena.appendChild(m);
    host.classList.add("stolen");
    if (k === "t") inp.readOnly = true;
    const release = c.hold();
    let alive = true,
      leg = 0;
    const go = (i) => {
      const [x, y] = MONKEY_PATH[i];
      m.style.left = x + "%";
      m.style.top = y + "%";
      m.classList.toggle("flip", i > 0 && MONKEY_PATH[i][0] < MONKEY_PATH[i - 1][0]);
    };
    go(0);
    const hop = () => {
      if (!alive || !c.still() || ++leg >= MONKEY_PATH.length) return;
      go(leg);
      tone(500 + leg * 90, 0.12, "triangle", 0.03, 900 + leg * 90); // у-а!
      c.later(hop, MONKEY_HOP + MONKEY_REST);
    };
    c.later(hop, MONKEY_REST);
    const unsteal = () => {
      host.classList.remove("stolen");
      if (k === "t" && !c.G.locked) {
        inp.readOnly = false;
        try {
          inp.focus({ preventScroll: true });
        } catch (err) {
          // фокус не главное: поле и так открыто
        }
      }
    };
    const give = (byHand) => {
      if (!alive) return;
      alive = false;
      unsteal();
      m.classList.add(byHand ? "caught" : "bored");
      setTimeout(() => m.remove(), 380);
      release();
      c.dropTip();
      c.end();
      if (byHand) {
        P.tot.monkeys = (P.tot.monkeys || 0) + 1;
        save();
        sfx.pop();
        tone(900, 0.14, "triangle", 0.04, 1500, 0.05);
        c.say(pick(["Ой! Отдаю, отдаю!", "У-у-а! Поймали!", "Ладно, держи свою кнопку!"]));
      } else c.say(pick(["Скучно! Забирай!", "Не нужна мне твоя буква!"]));
    };
    m.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      give(true);
    });
    m.addEventListener("contextmenu", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && give(false), MONKEY_AUTO);
    c.tip(
      k === "t"
        ? "мартышка утащила поле! Нажми на неё или любую клавишу"
        : TOUCH
          ? "лови мартышку: нажми на неё"
          : `лови мартышку: нажми на неё или клавишу ${k + 1}`,
    );
    c.say(pick(["Чур, моя кнопка!", "У-у-а-а! Утащила!", "Отними, если догонишь!"]));
    tone(700, 0.1, "square", 0.03, 1300);
    tone(1300, 0.16, "triangle", 0.03, 600, 0.1);
    return {
      onKey: (e) => {
        if (!monkeyKey(k, e.key)) return false; // другой клавишей отвечают оставшейся кнопкой
        if (!e.repeat) give(true);
        return true;
      },
      // нажатие на пустое место кнопки (или «Ударить» без поля) тоже возвращает утащенное
      blocks: (i) => {
        if (i !== k) return false;
        give(true);
        return true;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        host.classList.remove("stolen");
        m.remove();
        release();
      },
    };
  },
});
