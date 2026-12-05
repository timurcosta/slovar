// Экран «Арена» (плитка на главной): босс недели, которого бьют все участники вместе, и дуэли с призраками героев
// одноклассников. Только для вошедших по коду и только если учитель включил Арену (TutorSettings.social): ученики
// могут не знать друг друга. Видно только имя, уровень, героя и проценты. Сеть — только /me (босс недели приходит
// с ним) и /me/arena при открытии экрана, раз в 10 минут (net/arena.ts).
import { $, esc } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import { genitive, plural } from "../../lib/text.js";
import { today } from "../../lib/date.js";
import { RAID_SAY, raidBoss } from "../../content/raid.js";
import { shownDmg } from "../../content/rules.ts";
import { PALS, SPR } from "../../content/sprites.js";
import { drawBoss, drawSprite } from "../../render/sprite.js";
import { P } from "../../state/profile.ts";
import { arenaOn, raidNow } from "../../progress/raid.ts";
import { DUEL_COINS, DUEL_DAY_MAX, RAID_COINS, duelsToday, ghostAcc } from "../../progress/raidrules.ts";
import { SCREEN_MUSIC } from "../../audio/music.js";
import { linkedName } from "../../net/sync.ts";
import { loadArena } from "../../net/arena.ts";
import { drawGhost, startDuel } from "../../battle/duel.js";
import { addScreen, show } from "../screens.js";
import { toast } from "../toast.js";
import { coinsHTML } from "../icons.js";
import { home } from "./home.js";

addScreen("s-arena");
SCREEN_MUSIC["s-arena"] = "clouds";

/** Награда за прошлую неделю, пришедшая с /me: показать на Арене (и тостом сразу). */
let paid = null;
/** Одноклассники с сервера (последний ответ) — для перерисовки без нового запроса. */
let kids = null;

/** Сколько дней до конца недели (понедельник 00:00 по Москве). */
function daysLeft(nowMs = Date.now()) {
  const d = new Date(nowMs + 3 * 3_600_000),
    wd = (d.getUTCDay() + 6) % 7;
  return 7 - wd;
}

/** Строка под плиткой «Арена» на главной. */
export function renderArenaTile() {
  const sub = $("arena-sub");
  if (!sub) return;
  if (!linkedName()) sub.textContent = "войди по коду";
  else if (!arenaOn()) sub.textContent = "закрыта";
  else {
    const r = raidNow();
    sub.textContent = !r.fresh ? "новый босс!" : r.won ? "босс пал!" : `босс ${Math.ceil((r.left / r.hp) * 100)}%`;
  }
}

function closedHTML() {
  if (!linkedName())
    return `<div class="panel arena-closed"><canvas id="arena-lock" aria-hidden="true"></canvas>
      <h2>Войди по коду от учителя</h2>
      <p>На Арене ученики вместе бьют босса недели и вызывают на дуэль призраков героев друг друга. Для этого нужен код от учителя.</p>
      <button class="btn primary" id="btn-arena-join" type="button">Ввести код</button></div>`;
  return `<div class="panel arena-closed"><canvas id="arena-lock" aria-hidden="true"></canvas>
    <h2>Арена пока закрыта</h2>
    <p>Здесь ученики вместе бьют босса недели и сражаются с призраками героев друг друга. Попроси учителя открыть тебе Арену.</p></div>`;
}

function raidHTML() {
  const r = raidNow();
  const b = raidBoss(r.boss),
    frac = r.hp ? Math.max(0, r.left / r.hp) : 0;
  const bubble = r.won ? RAID_SAY.won : frac > 0.6 ? RAID_SAY.full : frac > 0.25 ? RAID_SAY.half : RAID_SAY.low;
  const dl = daysLeft();
  const max = Math.max(1, ...r.top.map((t) => t.hits));
  const rows = r.top
    .map(
      (t) =>
        `<li class="${t.me ? "me" : ""}"><span>${esc(t.me ? `${t.name} (ты)` : t.name)}</span><i class="rbar"><em style="transform:scaleX(${t.hits / max})"></em></i><b>${t.hits}</b></li>`,
    )
    .join("");
  const lw = r.lastWeek;
  const last = !lw
    ? ""
    : lw.won
      ? `<p class="note">Прошлая неделя: босс повержен общими силами!${lw.mine ? " Твоя награда — в сундуке." : ""}</p>`
      : `<p class="note">На прошлой неделе босс сбежал! Новая неделя — новый босс.</p>`;
  const reward = paid?.won
    ? `<div class="raid-prize"><canvas id="raid-chest" aria-hidden="true"></canvas><div><b>Награда за босса недели!</b><span>+${paid.coins} монет и большой сундук: +${paid.chest} монет${paid.item ? `, ${esc(paid.item)}` : ""}</span></div></div>`
    : "";
  return `<div class="panel raid">
      <div class="row raid-h"><h2>Босс недели</h2><small>${r.fresh ? `ещё ${dl} ${plural(dl, ["день", "дня", "дней"])}` : "новая неделя!"}</small></div>
      ${reward}
      <div class="raid-scene">
        <p class="raid-say">${esc(pick(bubble))}</p>
        <canvas id="raid-boss" class="${r.won ? "won" : ""}" aria-hidden="true"></canvas>
      </div>
      <b class="raid-name">${esc(b.name)}</b>
      <div class="bar raid-hp" aria-hidden="true"><i style="transform:scaleX(${frac})"></i></div>
      <p class="raid-num">Жизни: <b>${shownDmg(r.left)}</b> / ${shownDmg(r.hp)}</p>
      <p class="raid-left">${
        r.won
          ? `<b>Побеждён общими силами!</b> В понедельник каждому, кто бил, — большой сундук и ${RAID_COINS} монет.`
          : `До победы ещё <b>${r.left}</b> ${plural(r.left, ["верный ответ", "верных ответа", "верных ответов"])}: каждый верный ответ в любом бою — удар!`
      }</p>
      <p class="raid-mine">Твой вклад: <b>${r.mine}</b> ${plural(r.mine, ["удар", "удара", "ударов"])}</p>
      ${rows ? `<ol class="raid-top">${rows}</ol>` : `<p class="note">Пока никто не бил. Начни первым!</p>`}
      ${last}
    </div>`;
}

function duelsHTML(state) {
  const n = duelsToday(P.duels, today()),
    left = Math.max(0, DUEL_DAY_MAX - n);
  const head = `<div class="row raid-h"><h2>Дуэль с призраком</h2><small>${left ? `награда ${DUEL_COINS} монет: ещё ${left} из ${DUEL_DAY_MAX}` : "награды на сегодня собраны"}</small></div>
    <p class="note">Призрак героя одноклассника отвечает вместе с тобой и так же метко. Успей раньше!</p>`;
  if (state === "loading") return `<div class="panel duels">${head}<p class="note">Ищу героев…</p></div>`;
  if (state === "offline")
    return `<div class="panel duels">${head}<p class="note">Нужна сеть, чтобы позвать призраков. Загляни, когда интернет появится.</p></div>`;
  if (!kids || !kids.length)
    return `<div class="panel duels">${head}<p class="note">Пока на Арене никого, кроме тебя. Учитель может позвать сюда других учеников.</p></div>`;
  const cards = kids
    .map((k, i) => {
      const wins = P.duels?.w?.[k.id] || 0;
      return `<div class="gcard"><canvas id="ghost-${i}" aria-hidden="true"></canvas>
        <b>${esc(k.name)}</b><small>Уровень ${k.lvl} · меткость ${Math.round(ghostAcc(k.acc) * 100)}%</small>
        ${wins ? `<em>Побед: ${wins}</em>` : ""}
        <button class="btn small primary" type="button" data-duel="${i}" aria-label="Вызвать призрака ${esc(genitive(k.name))}">Вызвать</button></div>`;
    })
    .join("");
  return `<div class="panel duels">${head}<div class="gcards">${cards}</div></div>`;
}

function paint(state) {
  $("arena-coins").innerHTML = coinsHTML(P.coins);
  const body = $("arena-body");
  if (!linkedName() || !arenaOn()) {
    body.innerHTML = closedHTML();
    drawSprite($("arena-lock"), SPR.padlock, PALS.padlock);
    const j = $("btn-arena-join");
    if (j)
      j.onclick = () => {
        home();
        $("btn-join").click();
      };
    return;
  }
  body.innerHTML = raidHTML() + duelsHTML(state);
  const r = raidNow();
  drawBoss($("raid-boss"), raidBoss(r.boss), false, false, !r.won && r.left / r.hp < 0.25);
  if (paid?.won) drawSprite($("raid-chest"), SPR.chestOpen, PALS.chest3);
  (kids || []).forEach((k, i) => {
    const cv = $("ghost-" + i);
    if (cv) drawGhost(cv, k, 0);
  });
  body.querySelectorAll("[data-duel]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const k = kids[+btn.dataset.duel];
        if (k) startDuel(k);
      }),
  );
}

/** Открыть Арену: босс недели сразу, одноклассники — из памяти или с сервера. */
export async function openArena() {
  show("s-arena");
  if (!linkedName() || !arenaOn()) return paint();
  paint(kids ? "" : "loading");
  const res = await loadArena();
  if ($("s-arena").hidden) return;
  if ("error" in res) {
    if (res.error === "offline") paint("offline");
    else paint();
    return;
  }
  kids = res.kids;
  paint("");
}

if ($("s-arena")) {
  $("btn-arena").onclick = openArena;
  $("btn-arena-back").onclick = home;
  // босс недели пал (свой удар или пришло с сервера) — один раз за неделю
  document.addEventListener("raidwon", () =>
    setTimeout(() => toast(`Босс недели побеждён общими силами! В понедельник — награда.`, "ach"), 900),
  );
  document.addEventListener("raidpaid", (e) => {
    paid = e.detail;
    setTimeout(
      () =>
        toast(
          paid.won
            ? `Босс недели повержен! Награда: +${paid.coins} монет и большой сундук (+${paid.chest} монет${paid.item ? `, ${paid.item}` : ""})`
            : "На прошлой неделе босс сбежал! Новая неделя — новый босс.",
          paid.won ? "ach" : "quest",
        ),
      1200,
    );
  });
  document.addEventListener("raidupdate", () => {
    renderArenaTile();
    if (!$("s-arena").hidden) paint(kids ? "" : "loading");
  });
}
