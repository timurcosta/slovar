// Меню разработчика: галерея боссов и вещей, песочница боя с любым боссом, способностью и экипировкой.
// Подключается только в npm run dev (main.js, import.meta.env.DEV) — в сборку для детей не попадает.
// Открыть: кнопка DEV в углу или адрес с #dev. Песочница после выхода из боя возвращает профиль как был.
import "./dev.css";
import { $, esc } from "../lib/dom.js";
import { AB, BOSSES, TOWER_FILTER, worldOf } from "../content/bosses.js";
import { ITEMS, SLOTS } from "../content/items.js";
import { drawHero } from "../render/hero.js";
import { drawBoss } from "../render/sprite.js";
import { P, save } from "../state/profile.ts";
import { setStats, stats } from "../state/stats.ts";
import { LS } from "../state/storage.ts";
import { settings } from "../state/settings.ts";
import { gear } from "../progress/gear.js";
import { frontier } from "../progress/unlocks.js";
import { AWAKEN_AT, awakenStar, starsText } from "../progress/awaken.js";
import { G, startCustom } from "../battle/run.js";
import { renderHUD } from "../battle/hud.js";
import { answer } from "../battle/round.js";
import { petAttack } from "../battle/effects.js";
import { petUlt } from "../battle/petult.js";
import { PET_STAGES, petStage } from "../content/pets.js";
import { stageName } from "../content/petforms.js";
import { ultFresh } from "../content/petrules.ts";
import { addScreen, show } from "../ui/screens.js";
import { home } from "../ui/screens/home.js";
import { showAct2End, showAct2Story, showStory } from "../ui/screens/intro.js";
import { showTitle } from "../ui/screens/title.js";
import { openPath } from "../ui/screens/path.js";
import { ensurePath } from "../progress/path.js";
import { monthKey } from "../progress/pathrules.ts";
import { startDuel } from "../battle/duel.js";

const TABS = [
  ["bosses", "Боссы"],
  ["hero", "Вещи"],
  ["abil", "Способности"],
  ["screens", "Экраны"],
];
let tab = "bosses",
  slot = "weapon",
  angry = false,
  tower = -1,
  boss = 0,
  equip = { ...P.equip },
  backup = null,
  god = true,
  petLv = 0, // ступень питомца в песочнице: 0 малыш, 1 взрослый, 2 легенда
  frame = 0;

const sec = document.createElement("section");
sec.className = "screen dev";
sec.id = "s-dev";
sec.hidden = true;
document.querySelector("main.sheet").appendChild(sec);
addScreen("s-dev");

const fab = document.createElement("button");
fab.className = "dev-fab";
fab.textContent = "DEV";
fab.onclick = () => open();
document.body.appendChild(fab);

const bar = document.createElement("div");
bar.className = "dev-bar";
bar.hidden = true;
bar.innerHTML = `
  <button data-a="ok">Верно</button><button data-a="crit">Крит</button><button data-a="bad">Ошибка</button>
  <button data-a="pet">Питомец</button><button data-a="rage">Ярость</button><button data-a="charge">Заряд</button><button data-a="trick">Подлянка</button><button data-a="kill">Добить</button><button data-a="ult">Ульта питомца</button><button data-a="evo">Вырасти</button>
  <label><input type="checkbox" data-a="god" checked> Бессмертие</label>`;
document.body.appendChild(bar);

function open() {
  equip = backup ? equip : { ...P.equip };
  boss = Math.min(frontier(), BOSSES.length - 1);
  render();
  show("s-dev");
}

function render() {
  sec.innerHTML = `
    <div class="topbar"><h1>Разработчик</h1><button class="btn small" id="dev-close">Закрыть</button></div>
    <p class="note">Видно только в <b>npm run dev</b>. Бой из песочницы не меняет прогресс: после выхода профиль возвращается как был.</p>
    <div class="tabs">${TABS.map(([k, n]) => `<button class="tab" data-tab="${k}" aria-selected="${k === tab}">${n}</button>`).join("")}</div>
    <div id="dev-body"></div>`;
  $("dev-close").onclick = () => (P.name ? home() : showTitle());
  sec.querySelectorAll("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab;
        render();
      }),
  );
  const body = $("dev-body");
  if (tab === "bosses") bossesTab(body);
  if (tab === "hero") heroTab(body);
  if (tab === "abil") abilTab(body);
  if (tab === "screens") screensTab(body);
}

function bossesTab(body) {
  body.innerHTML = `
    <div class="row">
      <label><input type="checkbox" id="dev-angry" ${angry ? "checked" : ""}> Ярость (красные глаза)</label>
      <label>Башня: <select id="dev-tower"><option value="-1">обычные</option>${TOWER_FILTER.map((f, i) => `<option value="${i}" ${i === tower ? "selected" : ""}>фильтр ${i + 1}</option>`).join("")}</select></label>
    </div>
    <p class="note">Нажми на босса, чтобы начать с ним бой со всеми его способностями.</p>
    <div class="dev-grid">${BOSSES.map(
      (b, i) =>
        (i === 0 || BOSSES[i - 1].world !== b.world
          ? `<h3 class="dev-h">${b.world ? `Мир ${b.world}: ${esc(worldOf(b).name)}` : "Акт 1"}</h3>`
          : "") +
        `<button class="dev-card" data-boss="${i}"><canvas class="bob" data-b="${i}"></canvas><b>${i + 1}. ${esc(b.name)}</b>
        <small>${b.ab.map((a) => AB[a].n).join(", ") || "без способностей"} · ${b.hp} жизней${b.budget ? ` · ${b.budget} подлянка на слово` : ""}</small></button>`,
    ).join("")}</div>`;
  $("dev-angry").onchange = (e) => (angry = e.target.checked);
  $("dev-tower").onchange = (e) => {
    tower = +e.target.value;
    render();
  };
  body.querySelectorAll("[data-boss]").forEach((b) => (b.onclick = () => fight(BOSSES[+b.dataset.boss])));
}

function heroTab(body) {
  body.innerHTML = `
    <div class="dev-hero"><canvas id="dev-hero"></canvas><div>
      <p class="note">Песочница носит эту экипировку. Твой профиль не меняется.</p>
      <label>Ступень питомца: <select id="dev-petlv">${PET_STAGES.map((s, i) => `<option value="${i}" ${i === petLv ? "selected" : ""}>${s.name} · ${esc(stageName(equip.pet, i) || "—")}</option>`).join("")}</select></label>
      <div class="row"><button class="btn small" id="dev-mine">Как у меня</button>
      <button class="btn small primary" id="dev-go">В бой: ${esc(BOSSES[boss].name)}</button></div>
    </div></div>
    <div class="tabs">${SLOTS.map(([k, n]) => `<button class="tab" data-slot="${k}" aria-selected="${k === slot}">${n}</button>`).join("")}</div>
    ${slot === "weapon" ? awakenRow() : ""}
    <div class="dev-grid">${ITEMS.filter((i) => i.slot === slot)
      .map(
        (i) =>
          `<button class="dev-card${equip[slot] === i.id ? " on" : ""}" data-item="${i.id}"><canvas data-eq="${i.id}"></canvas>
          <b>${esc(i.name)}</b><small>${i.id} · ${i.price}</small></button>`,
      )
      .join("")}</div>`;
  body.querySelectorAll("[data-slot]").forEach(
    (b) =>
      (b.onclick = () => {
        slot = b.dataset.slot;
        render();
      }),
  );
  body.querySelectorAll("[data-item]").forEach(
    (b) =>
      (b.onclick = () => {
        equip = { ...equip, [slot]: b.dataset.item };
        render();
      }),
  );
  body.querySelectorAll("[data-star]").forEach(
    (b) =>
      (b.onclick = () => {
        // звёзды пишутся в настоящий профиль (бой-песочница потом вернёт как было); «почти» — на ответ до звезды
        const [s, near] = b.dataset.star.split(":").map(Number);
        P.wpXp = P.wpXp || {};
        P.wpXp[equip.weapon] = s ? AWAKEN_AT[s - 1] - near : 0;
        save();
        render();
      }),
  );
  $("dev-petlv").onchange = (e) => {
    petLv = +e.target.value;
    render();
  };
  $("dev-mine").onclick = () => {
    equip = { ...P.equip };
    petLv = petStage(P.petXp?.[equip.pet]);
    render();
  };
  $("dev-go").onclick = () => fight(BOSSES[boss]);
}

/** Звёзды пробуждения оружия, которое в песочнице: выставить ровно или «почти» (следующий верный зажжёт звезду). */
function awakenRow() {
  const n = P.wpXp?.[equip.weapon] || 0;
  const btn = (s, near) =>
    `<button class="btn small" data-star="${s}:${near ? 1 : 0}">${near ? `почти ★${s}` : starsText(s)}</button>`;
  return `<div class="row"><span>Пробуждение: ${starsText(awakenStar(n))} (${n} верных)</span>
    ${[0, 1, 2, 3, 4, 5].map((s) => btn(s, false)).join("")}${[1, 2, 3, 4, 5].map((s) => btn(s, true)).join("")}</div>`;
}

function abilTab(body) {
  body.innerHTML = `
    <label>Босс: <select id="dev-boss">${BOSSES.map((b, i) => `<option value="${i}" ${i === boss ? "selected" : ""}>${i + 1}. ${esc(b.name)}</option>`).join("")}</select></label>
    <p class="note">Бой, где у босса только одна способность. Срабатывают они случайно, жми «Верно», пока не увидишь.</p>
    <div class="dev-list">${Object.entries(AB)
      .map(([k, a]) => `<button class="btn small" data-ab="${k}"><b>${esc(a.n)}</b><small>${esc(a.d)}</small></button>`)
      .join("")}</div>`;
  $("dev-boss").onchange = (e) => (boss = +e.target.value);
  body
    .querySelectorAll("[data-ab]")
    .forEach(
      (b) =>
        (b.onclick = () => fight({ ...BOSSES[boss], ab: b.dataset.ab === "enrage" ? ["enrage"] : [b.dataset.ab] })),
    );
}

function screensTab(body) {
  body.innerHTML = `<div class="dev-list">
    <button class="btn small" id="dev-title">Заставка</button>
    <button class="btn small" id="dev-story">История</button>
    <button class="btn small" id="dev-home">Главная</button>
    <button class="btn small" id="dev-act2">Комикс Акта 2</button>
    <button class="btn small" id="dev-act2end">Конец Акта 2</button>
    <button class="btn small" id="dev-duel">Дуэль с призраком</button></div>
    <div class="dev-list"><label>Путь героя, очки (30 на ступень): <input id="dev-path" type="number" min="0" max="900" step="30" value="${P.path?.pts ?? 0}"></label>
    <button class="btn small" id="dev-path-set">Задать и открыть Путь</button>
    <button class="btn small" id="dev-path-month">Прошлый месяц (автовыдача)</button></div>`;
  $("dev-title").onclick = showTitle;
  $("dev-story").onclick = showStory;
  $("dev-home").onclick = home;
  $("dev-act2").onclick = () => showAct2Story();
  $("dev-act2end").onclick = () => showAct2End();
  // Путь героя: очки этого месяца (забранные ступени выше нового числа снимаются) и смена месяца
  $("dev-path-set").onclick = () => {
    const pts = Math.max(0, +$("dev-path").value || 0),
      p = ensurePath();
    p.pts = pts;
    p.got = p.got.filter((n) => n <= Math.floor(pts / 30));
    save();
    openPath();
  };
  $("dev-path-month").onclick = () => {
    const d = new Date();
    d.setDate(0); // последний день прошлого месяца
    ensurePath().m = monthKey(d); // следующий ensurePath увидит новый месяц и выдаст незабранное
    save();
    home();
  };
  // выдуманный одноклассник (Арена): профиль после боя вернётся как был, как в песочнице
  $("dev-duel").onclick = () => {
    if (!backup) backup = { p: JSON.parse(JSON.stringify(P)), stats: JSON.parse(JSON.stringify(stats)) };
    bar.hidden = false;
    startDuel({
      id: "dev-ghost",
      name: "Саша",
      lvl: 18,
      acc: 0.85,
      pet: 600,
      equip: {
        weapon: "lasersword",
        armor: "cyber",
        helmet: "knight",
        back: "wings",
        pet: "minidragon",
        aura: "sparks",
        costume: "school",
      },
      look: { hair: "h3", skin: "auto", eye: "auto", style: "classic" },
    });
  };
}

/** Бой-песочница: снимок профиля, экипировка из меню, огромный запас жизней у босса. */
function fight(b) {
  if (!backup) backup = { p: JSON.parse(JSON.stringify(P)), stats: JSON.parse(JSON.stringify(stats)) };
  Object.assign(P.equip, equip);
  // ступень питомца из меню; превращение «уже показано», чтобы на главной не всплыло окно
  P.petXp = { ...P.petXp, [equip.pet]: PET_STAGES[petLv].at };
  P.petSeen = { ...P.petSeen, [equip.pet]: petLv };
  const play = settings.play;
  settings.play = "pick"; // кнопки «Верно»/«Ошибка» жмут варианты ответа
  startCustom({ ...b, hp: 99999, filter: tower >= 0 ? TOWER_FILTER[tower] : b.filter });
  settings.play = play;
  bar.hidden = false;
}

function restore() {
  Object.keys(P).forEach((k) => delete P[k]);
  Object.assign(P, backup.p);
  save();
  setStats(backup.stats);
  LS.set("sb_stats", backup.stats);
  backup = null;
  bar.hidden = true;
}

function pickOpt(right) {
  if (!G || !G.cur || G.locked || !$("boss-over").hidden) return;
  const { e, slot: s, opts } = G.cur,
    c = e.segs[s].c;
  answer(right ? opts.indexOf(c) : opts.findIndex((o) => o !== c)); // кнопок бывает три («Третья буква»)
}
bar.addEventListener("click", (e) => {
  const a = e.target.dataset && e.target.dataset.a;
  if (!G || !a) return;
  if (a === "ok") pickOpt(true);
  if (a === "bad") pickOpt(false);
  if (a === "crit") {
    G.streak = Math.max(G.streak, 10);
    pickOpt(true);
  }
  if (a === "pet") petAttack();
  if (a === "rage") {
    G.hp = Math.ceil(G.boss.hp * 0.25);
    renderHUD();
  }
  if (a === "trick") {
    // со следующего слова подлянка срабатывает наверняка: бюджет 1 и «прошлой» подлянки нет
    G.boss.budget = G.boss.budget || 1;
    G.lastTricks = [];
  }
  if (a === "charge") {
    G.charge = 4; // супер-удар со следующего слова (у босса с «Супер-ударом» видна шкала)
  }
  if (a === "ult") {
    // ульта сразу, без 5 верных ответов (у малыша — как у взрослого)
    G.ult = { ...(G.ult || ultFresh()), ready: true, used: false };
    petUlt();
  }
  if (a === "evo") {
    // следующий верный ответ — превращение питомца в бою
    const s = petStage(P.petXp?.[P.equip.pet]);
    if (s < 2) P.petXp[P.equip.pet] = PET_STAGES[s + 1].at - 1;
  }
  if (a === "kill") {
    G.hp = 1;
    renderHUD();
    pickOpt(true);
  }
});
bar.addEventListener("change", (e) => {
  if (e.target.dataset.a === "god") god = e.target.checked;
});

setInterval(() => {
  frame++;
  if (backup && G && god && G.hearts < 2) {
    G.hearts = gear().maxH;
    renderHUD();
  }
  // бой закончился и игрок ушёл с экранов боя — вернуть профиль
  if (backup && $("s-game").hidden && $("s-end").hidden) {
    restore();
    open();
  }
  if (sec.hidden) return;
  sec.querySelectorAll("canvas[data-b]").forEach((cv) => {
    const b = BOSSES[+cv.dataset.b];
    drawBoss(cv, b, false, !angry && frame % 13 < 2, angry);
    cv.style.filter = tower >= 0 ? TOWER_FILTER[tower] : "";
  });
  sec
    .querySelectorAll("canvas[data-eq]")
    .forEach((cv) => drawHero(cv, { ...equip, [slot]: cv.dataset.eq, petLv }, null, frame));
  const hero = $("dev-hero");
  if (hero) drawHero(hero, { ...equip, petLv }, null, frame);
}, 170);

window.addEventListener("hashchange", () => location.hash === "#dev" && open());
if (location.hash === "#dev") setTimeout(open, 0);
