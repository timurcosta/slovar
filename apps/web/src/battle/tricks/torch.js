// Подлянка «Фонарик» (мир 3): в пещере гаснет свет, слово видно только в пятне фонарика. Мышь: води над словом.
// Палец: води по слову (пятно светит чуть выше пальца) или нажми — вспышка. Клавиатура: любая клавиша — вспышка на
// 1.5 с. Часы стоят, пока темно; через 3.5 с свет возвращается сам. Ответить можно в любой момент.
import "./torch.css";
import { TOUCH } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { tone } from "../../audio/sfx.js";
import { registerTrick } from "./registry.js";
import { TORCH_AUTO, TORCH_FLASH, torchSpot } from "./rules-w3.js";

registerTrick("torch", {
  p: 0.6,
  at: [250, 500],
  start(c) {
    const w = c.word;
    const cover = document.createElement("div");
    cover.className = "torchcover trick";
    w.appendChild(cover);
    w.classList.add("torchy");
    const release = c.hold();
    let alive = true,
      flashes = 0;
    const spot = (ev) => {
      if (!alive) return;
      const s = torchSpot(ev.clientX, ev.clientY, cover.getBoundingClientRect(), ev.pointerType === "touch");
      cover.style.setProperty("--tx", s.x + "px");
      cover.style.setProperty("--ty", s.y + "px");
    };
    const flash = () => {
      if (!alive) return;
      const n = ++flashes;
      cover.classList.add("flash");
      tone(2600, 0.05, "square", 0.025, 1800); // щёлк
      c.later(() => n === flashes && cover.classList.remove("flash"), TORCH_FLASH);
    };
    const lights = (byHand) => {
      if (!alive) return;
      alive = false;
      cover.classList.add("lit");
      setTimeout(() => cover.remove(), 300);
      w.classList.remove("torchy");
      release();
      c.dropTip();
      c.end();
      if (!byHand) tone(660, 0.2, "sine", 0.03, 990);
    };
    cover.addEventListener("pointermove", spot);
    cover.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      spot(ev);
      if (ev.pointerType !== "mouse") flash(); // палец: нажал — вспышка, повёл — пятно
    });
    cover.addEventListener("contextmenu", (ev) => ev.preventDefault());
    c.later(() => alive && c.still() && lights(false), TORCH_AUTO);
    c.tip(TOUCH ? "свети: води пальцем по слову или нажми" : "свети: води мышкой по слову, клавиша — вспышка");
    c.say(pick(["Кто погасил свет? Я!", "Темно! Ищи фонариком!", "В темноте все буквы прячутся!"]));
    tone(300, 0.25, "sawtooth", 0.02, 120);
    return {
      // в «Пишу сам» буква всё равно печатается: вспышка не отнимает ввод
      onKey: (e) => {
        if (!e.repeat) flash();
        return !c.type;
      },
      clear: () => {
        if (!alive) return;
        alive = false;
        cover.remove();
        w.classList.remove("torchy");
        release();
      },
    };
  },
});
