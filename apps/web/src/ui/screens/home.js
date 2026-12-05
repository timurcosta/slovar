// Главный экран.
import { $, IOS, esc } from "../../lib/dom.js";
import { ITEM, ITEMS } from "../../content/items.js";
import { WORDBLADE, wordbladeStage } from "../../content/worlditems.js";
import { shownDmg } from "../../content/rules.ts";
import { BOSSES, SHADOW, worldOf } from "../../content/bosses.js";
import { WORLDS } from "../../content/worlds/index.js";
import { TROPHIES } from "../../content/trophies.js";
import { drawHero } from "../../render/hero.js";
import { drawBoss } from "../../render/sprite.js";
import { errWords, newWords } from "../../topics/words/pools.js";
import { P } from "../../state/profile.ts";
import { settings } from "../../state/settings.ts";
import { gear } from "../../progress/gear.js";
import { QUESTS, ensureDaily } from "../../progress/daily.js";
import { MAXL, TITLES, levelOf, xpProgress } from "../../progress/levels.ts";
import { blockedToday, limitReason, todayHTML } from "../../progress/limits.js";
import { refreshCoins } from "../../progress/rewards.js";
import { frontier, itemLocked, towerOpen } from "../../progress/unlocks.js";
import { ACH } from "../../progress/achievements.js";
import { startCampaign, stopGame } from "../../battle/run.js";
import { diffMul, syncDiff } from "../../battle/difficulty.js";
import { show } from "../screens.js";
import { openShop } from "./shop.js";
import { badgesHTML } from "./awards.js";
import { paintTrophies } from "./trophies.js";
import { paintIcons } from "../icons.js";
import { maybeNote, renderTaskCards } from "./task.js";
import { hwLeftHTML, renderHomework } from "./homework.js";
import { growHTML, maybeHatch, paintEggs } from "./eggs.js";
import { renderTopicTrain } from "./topics.js";
import { awakenHTML } from "./awaken.js";
import { setsWorn } from "../../content/sets.js";
import { hwLocked } from "../../progress/homework.ts";
import { renderPathTile } from "./path.js";
import { renderArenaTile } from "./arena.js";

export function heroCard(prefix) {
  const { l, frac, need } = xpProgress(P.xp);
  drawHero($(prefix + "-hero"), P.equip, $(prefix + "-aura"));
  $(prefix + "-lvl").textContent = `УРОВЕНЬ ${l}`;
  $(prefix + "-name").textContent = P.name || "";
  $(prefix === "home" ? "home-title" : "end-title2").textContent = TITLES[l - 1];
  $(prefix + "-xp").style.transform = `scaleX(${frac})`;
  if (l >= MAXL) {
    $(prefix + "-next").textContent = "Максимальный уровень! Ты Владыка Слова.";
    return;
  }
  const unlock = ITEMS.filter((i) => i.lvl === l + 1 && i.price > 0 && !(i.opens && itemLocked(i))).map((i) => i.name);
  $(prefix + "-next").innerHTML =
    `До уровня ${l + 1}: <b>${need}</b> опыта.` + (unlock.length ? ` Откроется: <b>${esc(unlock.join(", "))}</b>` : "");
}
export function perkChips(g, eq = P.equip, full = false) {
  const c = [`Сердца ${g.maxH}`, `Урон ${shownDmg(g.dmg)}`];
  if (g.shield) c.push(`Щит ${g.shield}`);
  if (g.time) c.push(`+${g.time} с`);
  if (g.critMult > 2) c.push(`Крит x${g.critMult}`);
  if (g.heal8) c.push("Лечение");
  if (g.spikes) c.push("Шипы");
  if (g.heal6) c.push("Лечение");
  if (g.drone) c.push("Дрон");
  if (g.revive) c.push("Воскрешение");
  if (g.prick) c.push("Колючки");
  if (g.dodge) c.push(`Уклон ${Math.round(g.dodge * 100)}%`);
  // вещи Акта 2 (content/worlditems.js)
  if (g.super) c.push("Супер-удар");
  if (ITEM[eq.weapon]?.grow) c.push(`Клинок ${wordbladeStage(P.wordblade)}/${WORDBLADE.steps}`);
  if (g.volley) c.push("Залп");
  if (g.ball7) c.push("Шар-щит");
  if (g.heal10) c.push("Починка");
  if (g.rage) c.push("Ярость");
  if (g.wisdom) c.push("Мудрость");
  if (g.counter) c.push("Контрудар");
  if (P.lep) c.push("Лепёшка: +1 сердце");
  return c.map((t, i) => `<span class="chip${i > 1 ? " gold" : ""}">${t}</span>`).join("") + setChips(eq, full);
}
/** Наборы на герое: «Набор «Рыцарь» 2/3», собранный — зелёный; full (в лавке) — ещё и что он даёт.
 *  Одна вещь набора — ещё не набор. */
function setChips(eq, full) {
  return setsWorn(eq)
    .filter((x) => x.n >= 2)
    .map(
      ({ set, n, max, tiers }) =>
        `<span class="chip set${tiers.length ? " on" : ""}">Набор «${esc(set.name)}» ${n}/${max}${full && tiers.length ? `: ${esc(tiers.map((t) => t.text).join(", "))}` : ""}</span>`,
    )
    .join("");
}
export function questsHTML() {
  ensureDaily();
  const rows = P.daily.q
    .map(
      (q) =>
        `<div class="quest${q.done ? " done" : ""}"><span>${esc(QUESTS[q.t].label(q.n))}</span><b>${q.done ? "Готово" : `${q.p}/${q.n} · ${q.reward}`}</b><div class="qbar"><i style="transform:scaleX(${q.p / q.n})"></i></div></div>`,
    )
    .join("");
  const streak = P.days.streak > 1 ? `<span class="days">Дней подряд: ${P.days.streak}</span>` : "";
  return `<div class="row" style="justify-content:space-between"><h2>Задания дня</h2>${streak}</div>${rows}<p class="note">${P.daily.bonus ? "Все задания выполнены! Завтра будут новые." : "Выполни все три и получи большой сундук."}</p>`;
}
/** Задания дня одной полоской; полный список — на экране достижений. */
function questStrip() {
  const q = P.daily.q,
    done = q.filter((x) => x.done).length;
  const bars = q
    .map((x) => `<i class="${x.done ? "on" : ""}"><em style="transform:scaleX(${x.p / x.n})"></em></i>`)
    .join("");
  return `<b>Задания дня: ${done} из ${q.length}</b><span class="minibars">${bars}</span><small>${P.daily.bonus ? "Все выполнены! Завтра новые" : "За все три: большой сундук"}</small>`;
}
/** Ближайшая покупка для плитки «Магазин»: что уже по карману или сколько осталось накопить. */
function goal() {
  const lvl = levelOf(P.xp),
    open = ITEMS.filter((i) => i.price > 0 && !i.gift && !P.owned[i.id] && i.lvl <= lvl && !itemLocked(i));
  const can = open.filter((i) => i.price <= P.coins).sort((a, b) => b.price - a.price)[0];
  if (can) return { item: can, can: true, text: "купить!" };
  const next = open.sort((a, b) => a.price - b.price)[0];
  return next ? { item: next, can: false, text: `ещё ${next.price - P.coins}` } : null;
}
/** Группы карты: Акт 1 и миры Акта 2 (вкладки над картой), чтобы не листать все 87 боссов лентой. */
const GROUPS = [
  { key: "act1", name: "Акт 1", from: 0, to: SHADOW },
  ...WORLDS.map((w) => {
    const ids = BOSSES.filter((b) => b.world === w.n).map((b) => b.idx);
    return { key: w.id, name: w.short, from: ids[0], to: ids.at(-1) };
  }),
];
let mapGroup = null; // выбранная вкладка; null — та, где следующий босс
/** Карта боссов: вкладки групп и карточки выбранной группы. */
function renderMap(f) {
  const cur = GROUPS.find((g) => f >= g.from && f <= g.to) || GROUPS[0],
    sel = GROUPS.find((g) => g.key === mapGroup && g.from <= P.unlocked) || cur;
  $("map-worlds").innerHTML = GROUPS.map((g) => {
    const open = g.from <= P.unlocked,
      n = g.to - g.from + 1,
      done = P.beaten.filter((i) => i >= g.from && i <= g.to).length;
    return `<button class="wtab${g === sel ? " on" : ""}${open ? "" : " locked"}${done === n ? " done" : ""}" data-g="${g.key}" role="tab" aria-selected="${g === sel}" ${open ? "" : "disabled"}>
      <b>${esc(g.name)}</b><small>${open ? `${done}/${n}` : "закрыто"}</small></button>`;
  }).join("");
  $("map-worlds")
    .querySelectorAll(".wtab:not(.locked)")
    .forEach(
      (el) =>
        (el.onclick = () => {
          mapGroup = el.dataset.g;
          renderMap(f);
        }),
    );
  const list = BOSSES.slice(sel.from, sel.to + 1);
  $("map").innerHTML = list
    .map((b) => {
      const i = b.idx,
        open = i <= P.unlocked,
        done = P.beaten.includes(i),
        next = i === f && !done;
      return `<button class="bcard${open ? "" : " locked"}${next ? " next" : ""}${b.boss ? " wboss" : ""}" data-i="${i}" ${open ? "" : "disabled"} aria-label="${open ? esc(b.name) : "Закрытый босс"}">
      <canvas id="mp${i}"></canvas><span>${open ? esc(b.name) : "???"}</span><small>${b.world ? b.wk : i + 1}</small>${done ? '<em class="done">✓</em>' : ""}</button>`;
    })
    .join("");
  list.forEach((b) => drawBoss($("mp" + b.idx), b, b.idx > P.unlocked));
  $("map")
    .querySelectorAll(".bcard:not(.locked)")
    .forEach(
      (el) =>
        (el.onclick = () => {
          if (!blockedToday()) startCampaign(+el.dataset.i);
        }),
    );
  $("map").scrollLeft = 0;
  requestAnimationFrame(centerMap);
}
/** Карта боссов на телефоне — лента: прокручиваем к следующему боссу. */
function centerMap() {
  const m = $("map"),
    el = m.querySelector(".next") || m.querySelector(".bcard:not(.locked):last-of-type");
  if (el && m.scrollWidth > m.clientWidth) m.scrollLeft = el.offsetLeft - m.clientWidth / 2 + el.clientWidth / 2;
}
export function renderHome() {
  ensureDaily();
  refreshCoins();
  heroCard("home");
  $("home-perks").innerHTML = perkChips(gear());
  // что дальше: яйцо и рост питомца (ui/screens/eggs.js); готовое яйцо вылупляется прямо здесь
  $("home-grow").innerHTML = growHTML() + awakenHTML(); // + звёзды оружия (ui/screens/awaken.js)
  $("home-grow").hidden = !$("home-grow").innerHTML;
  paintEggs($("home-grow"));
  setTimeout(maybeHatch, 900);
  $("home-badges").innerHTML = badgesHTML();
  paintTrophies($("home-badges"));
  $("trophy-sub").textContent = `${TROPHIES.filter((t) => (P.troph || {})[t.id]).length} из ${TROPHIES.length}`;
  $("today-home").innerHTML = todayHTML() + hwLeftHTML();
  // лимит дня или код домашки: бои закрыты, кнопки боёв бледнее
  const lim = !!limitReason() || hwLocked();
  ["btn-campaign", "btn-tower", "btn-train-err", "btn-train-new", "btn-train-topic"].forEach((id) =>
    $(id).classList.toggle("dim", lim),
  );
  $("train-err-sub").textContent = errWords().length ? `слов с ошибками: ${errWords().length}` : "ошибок пока нет";
  $("train-new-sub").textContent = newWords().length
    ? `ещё не встречались: ${newWords().length}`
    : "все слова уже встречались";
  renderTopicTrain(); // тренировка по правилам: безударные, парные, -тся/-ться (ui/screens/topics.js)
  const f = frontier();
  const mul = diffMul();
  const allBeaten = BOSSES.every((b) => P.beaten.includes(b.idx)),
    fw = worldOf(BOSSES[f]);
  $("campaign-sub").textContent =
    (allBeaten
      ? "Все боссы побеждены! Выбери босса или иди в Башню"
      : fw
        ? `${fw.short}: ${BOSSES[f].name}`
        : `Босс ${f + 1}: ${BOSSES[f].name}`) + (mul > 1 ? ` · награды ×${mul}` : "");
  $("btn-tower").disabled = !towerOpen();
  $("tower-sub").textContent = towerOpen() ? (P.towerBest ? `этаж ${P.towerBest}` : "открыта!") : "с 6-го босса";
  $("awards-sub").textContent = `${Object.keys(P.ach).length} из ${ACH.length}`;
  renderPathTile(); // Путь героя: ступень и «!», когда награда ждёт (ui/screens/path.js)
  renderArenaTile(); // Арена: «войди по коду», «закрыта» или сколько осталось у босса недели
  renderTaskCards();
  setTimeout(maybeNote, 500); // записка от Ралины: новое задание или напоминание раз в день
  $("home-qstrip").innerHTML = questStrip();
  $("home-qstrip").onclick = () => $("btn-awards").click();
  const gl = goal();
  $("shop-sub").textContent = gl ? gl.text : "всё куплено!";
  $("shop-badge").hidden = !gl?.can;
  // вещи Акта 2 лежат на вкладках «Миры» и «ГИПЕР», а не на вкладке своего слота
  const tabOf = (i) => (i.hyper ? "hyper" : i.world || i.act2 ? "worlds" : i.slot);
  $("btn-shop").onclick = () => openShop(gl?.can ? tabOf(gl.item) : undefined);
  $("map-count").textContent = `${P.beaten.length} из ${BOSSES.length}`;
  renderMap(f);
  $("ios-sound").hidden = !IOS;
  document.querySelectorAll('input[name="play"]').forEach((r) => (r.checked = r.value === settings.play));
  // режим ответа задал репетитор: вместо переключателя — что он выбрал
  $("play-seg").hidden = !!settings.answer;
  $("play-note").hidden = !settings.answer;
  $("play-note").innerHTML = PLAY_NOTE[settings.answer] || "";
  renderHomework(); // код домашки не введён — вместо «В бой!» запертые ворота
  syncDiff();
}

const PLAY_NOTE = {
  pick: "Учитель задал: <b>выбираешь букву</b>",
  type: "Учитель задал: <b>пишешь слово сам ×2</b>",
  grow: "Учитель задал: новое слово — <b>выбор буквы</b>, знакомое — <b>пишешь сам ×2</b>",
};

export function home() {
  stopGame();
  renderHome();
  show("s-home");
}

// ---------- настройки (шестерёнка): звук, сложность, история, вход по коду ----------
// без разметки (модульные тесты грузят модули без страницы) кнопок нет
if ($("s-home")) {
  paintIcons($("s-home"));
  const closePrefs = () => ($("prefs").hidden = true);
  $("btn-prefs").onclick = () => ($("prefs").hidden = false);
  $("btn-prefs-close").onclick = closePrefs;
  $("prefs").addEventListener("click", (e) => {
    if (e.target === $("prefs")) closePrefs();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePrefs();
  });
  // История и вход по коду уводят с главной — окно закрываем (их обработчики ставят intro.js и join.js)
  ["btn-story", "btn-join"].forEach((id) => $(id).addEventListener("click", closePrefs));
  document.addEventListener("hatched", renderHome); // вылупился питомец: в карточке героя он уже рядом
  // сменили сложность — на «В бой!» сразу видно множитель наград
  document
    .querySelectorAll('input[name="diff"]')
    .forEach((r) => r.addEventListener("change", () => setTimeout(renderHome))); // после сохранения в main.js
}
