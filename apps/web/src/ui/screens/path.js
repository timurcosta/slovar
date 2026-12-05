// Экран «Путь героя» (s-path, плитка «Путь» на главной): вещь месяца на герое, дорожка из 30 ступеней змейкой,
// герой стоит на текущей ступени, светящиеся ступени забираются нажатием. Правила — progress/pathrules.ts.
import "./path.css";
import { $, esc } from "../../lib/dom.js";
import { plural } from "../../lib/text.js";
import { ITEM, rarityOf, showcaseEquip } from "../../content/items.js";
import { drawHero } from "../../render/hero.js";
import { P, save } from "../../state/profile.ts";
import { claimStep, ensurePath, pathNews } from "../../progress/path.js";
import {
  MONTHS,
  MONTHS_IN,
  PATH_STEPS,
  PATH_STEP_PTS,
  claimable,
  daysLeft,
  monthNum,
  pathItemId,
  pathStep,
  stepReward,
  toNext,
} from "../../progress/pathrules.ts";
import { sfx } from "../../audio/sfx.js";
import { SCREEN_MUSIC } from "../../audio/music.js";
import { coinsHTML, iconSVG } from "../icons.js";
import { confetti } from "../confetti.js";
import { addScreen, show } from "../screens.js";
import { home } from "./home.js";
import { toast } from "../toast.js";

/** Колонок в змейке: 30 ступеней — 6 рядов по 5. */
const COLS = 5;
let fr = 0;

/** Плитка «Путь» на главной: ступень и «!», когда есть что забрать. */
export function renderPathTile() {
  const p = ensurePath();
  $("path-sub").textContent = `ступень ${pathStep(p.pts)}/${PATH_STEPS}`;
  $("path-badge").hidden = !claimable(p).length;
  // новый месяц: награды прошлого пришли сами — сказать, когда ребёнок уже на главной, а не на заставке
  setTimeout(() => {
    if ($("s-home").hidden) return;
    const n = pathNews();
    if (!n) return;
    toast(n, "path");
    sfx.coin();
  }, 700);
}

let registered = false;
export function openPath() {
  // не при загрузке модуля: screens.js и music.js могут быть ещё не готовы (циклические импорты)
  if (!registered) {
    addScreen("s-path");
    SCREEN_MUSIC["s-path"] = "clouds";
    registered = true;
  }
  $("path-pop").hidden = true;
  renderPath();
  show("s-path");
}

/** «в декабре» для замка в лавке. */
export const pathMonthIn = (it) => `Путь героя: только в ${MONTHS_IN[(it.path || 1) - 1]}`;

const monthItem = (p) => ITEM[pathItemId(p.m)];
const coinWord = (n) => plural(n, ["монета", "монеты", "монет"]);

function drawHeroes() {
  const p = ensurePath(),
    it = monthItem(p);
  drawHero($("path-hero"), { ...P.equip, [it.slot]: it.id }, $("path-aura"), fr);
  const me = $("path-me");
  if (me) drawHero(me, { ...P.equip, pet: "nopet" }, null, fr); // на ступени — только герой, питомец остался на главной
  const gift = $("path-gift");
  if (gift) drawHero(gift, showcaseEquip(P.equip, it), null, fr);
}

function renderPath() {
  const p = ensurePath(),
    it = monthItem(p),
    step = pathStep(p.pts),
    own = !!P.owned[it.id],
    worn = P.equip[it.slot] === it.id,
    left = daysLeft(new Date()),
    [rn, rc] = rarityOf(it);
  $("path-coins").innerHTML = coinsHTML(P.coins);
  $("path-info").innerHTML = `
    <span class="rar" style="color:${rc}">${rn} · ${MONTHS[monthNum(p.m) - 1].toUpperCase()}</span>
    <b>${esc(it.name)}</b>
    <small>${esc(it.perk)}</small>
    ${
      own
        ? `<p class="path-days got">Получено!</p>${worn ? "" : `<button class="btn small gold" id="path-wear" type="button">Надеть</button>`}`
        : `<p class="path-days">Осталось дней: ${left}</p><small class="path-only">Вещь месяца — за 30-ю ступень. Потом её не достать!</small>`
    }`;
  if ($("path-wear")) $("path-wear").onclick = () => wear(it);
  const next = toNext(p.pts),
    frac = step >= PATH_STEPS ? 1 : (p.pts % PATH_STEP_PTS) / PATH_STEP_PTS,
    ready = claimable(p);
  $("path-prog").innerHTML = `
    <div class="row"><b>Ступень ${step} из ${PATH_STEPS}</b><small>${
      step >= PATH_STEPS ? "Путь пройден!" : `до следующей — ${next} ${plural(next, ["ответ", "ответа", "ответов"])}`
    }</small></div>
    <span class="path-bar"><i style="transform:scaleX(${frac})"></i></span>
    <small class="note">${
      ready.length
        ? `Светится — значит награда ждёт. Нажми на ступень!`
        : step >= PATH_STEPS
          ? "Путь пройден! Новый путь и новая вещь — с первого числа."
          : "Верный ответ в любом бою — шаг по пути, «Пишу сам» — два шага."
    }</small>`;
  const at = Math.min(step + 1, PATH_STEPS);
  let html = "";
  for (let n = 1; n <= PATH_STEPS; n++) {
    const row = Math.floor((n - 1) / COLS),
      back = row % 2 === 1,
      col = back ? COLS - 1 - ((n - 1) % COLS) : (n - 1) % COLS,
      dir = n === PATH_STEPS ? "" : n % COLS === 0 ? "d" : back ? "l" : "r";
    const st = ready.includes(n) ? "ready" : n <= step ? "got" : n === step + 1 ? "now" : "lock",
      r = stepReward(n, p.m);
    const ico =
      r.kind === "coins"
        ? `<span class="pc">${coinsHTML(r.coins)}</span>`
        : r.kind === "chest"
          ? `<span class="pi">${iconSVG("chest" + r.tier)}</span>`
          : `<canvas id="path-gift" aria-hidden="true"></canvas>`;
    const what =
      r.kind === "coins" ? `${r.coins} ${coinWord(r.coins)}` : r.kind === "chest" ? `сундук ${r.tier}` : it.name;
    html += `<li class="pstep ${st}${r.kind === "item" ? " item" : ""}${n === at ? " here" : ""}" style="grid-row:${row + 1};grid-column:${col + 1}" data-dir="${dir}">
      <button type="button" data-n="${n}" ${st === "ready" ? "" : "disabled"} aria-label="Ступень ${n}: ${esc(what)}${st === "got" ? ", забрано" : st === "ready" ? ", забрать" : ""}">
        <span class="pn">${n}</span>${ico}${st === "got" ? `<span class="pok">✓</span>` : ""}
        ${n === at ? `<canvas class="pme" id="path-me" aria-hidden="true"></canvas>` : ""}
        ${st === "now" ? `<i class="pfill" style="transform:scaleX(${frac})"></i>` : ""}
      </button></li>`;
  }
  $("path-road").innerHTML = html;
  $("path-road")
    .querySelectorAll("button[data-n]:not([disabled])")
    .forEach((b) => (b.onclick = () => claim(+b.dataset.n)));
  drawHeroes();
}

function wear(it) {
  P.equip[it.slot] = it.id;
  save();
  sfx.block();
  renderPath();
}

/** Нажали на светящуюся ступень: награда сразу в профиле, окошко с сундуком, монетами или вещью месяца. */
function claim(n) {
  const r = claimStep(n);
  if (!r) return;
  $("path-coins").innerHTML = coinsHTML(P.coins);
  const pop = $("path-pop"),
    box = $("path-pop-in");
  pop.hidden = false;
  const close = () => {
    pop.hidden = true;
    renderPath();
  };
  pop.onclick = (e) => e.target === pop && close();
  const ok = `<button class="btn primary" id="path-pop-ok" type="button">Ура!</button>`;
  if (r.kind === "coins") {
    box.className = "path-pop-in coins";
    box.innerHTML = `<small>Ступень ${n}</small><span class="pp-ico">${coinsHTML("")}</span><b>+${r.coins} ${coinWord(r.coins)}</b>${ok}`;
    sfx.coin();
  } else if (r.kind === "chest") {
    box.className = "path-pop-in chest shut";
    box.innerHTML = `<small>Ступень ${n}: сундук ${r.tier}</small><span class="pp-ico">${iconSVG("chest" + r.tier)}</span><b class="pp-what"></b>${ok}`;
    sfx.thud();
    setTimeout(() => {
      if (pop.hidden) return;
      box.classList.remove("shut");
      box.querySelector(".pp-ico").innerHTML = iconSVG("chesto");
      box.querySelector(".pp-what").textContent =
        `+${r.coins} ${coinWord(r.coins)}${r.item ? ` и ${r.item.name}!` : ""}`;
      sfx.chestOpen();
      if (r.item) sfx.fanfare(false);
    }, 700);
  } else {
    const it = r.item;
    box.className = "path-pop-in item";
    box.innerHTML = `<small>Ступень ${n}: вещь месяца!</small><span class="pp-hero"><canvas id="path-pop-hero"></canvas></span>
      <span class="rar">${rarityOf(it)[0]}</span><b>${esc(it.name)}</b><small>${esc(it.perk)}</small>
      <div class="row"><button class="btn primary" id="path-pop-wear" type="button">Надеть!</button><button class="btn" id="path-pop-ok" type="button">Потом</button></div>`;
    drawHero($("path-pop-hero"), { ...P.equip, [it.slot]: it.id }, null, fr);
    $("path-pop-wear").onclick = () => {
      P.equip[it.slot] = it.id;
      save();
      close();
    };
    sfx.fanfare(true);
    confetti(140, 2600);
  }
  $("path-pop-ok").onclick = close;
  $("path-pop-ok").focus();
}

// без разметки (модульные тесты) экрана нет
if ($("s-path")) {
  $("btn-path").onclick = openPath;
  $("btn-path-back").onclick = home;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("path-pop").hidden) $("path-pop-ok")?.click();
  });
  // живой герой (аура, питомец) и вещь месяца, пока экран открыт
  setInterval(() => {
    if (document.hidden || $("s-path").hidden) return;
    fr++;
    drawHeroes();
    const ph = $("path-pop-hero");
    if (ph && !$("path-pop").hidden) {
      const it = monthItem(ensurePath());
      drawHero(ph, { ...P.equip, [it.slot]: it.id }, null, fr);
    }
  }, 170);
}
