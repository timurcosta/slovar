// Дуэль с призраком героя одноклассника (Арена). Бой на обычном движке, G.kind === "duel": противник — герой
// одноклассника (его вещи, внешность, питомец), полупрозрачный, с голубым свечением, лицом к герою. Подлянок нет.
// Призрак «отвечает» на каждое слово вместе с ребёнком: значок на полоске атаки — когда он ответит; ответил
// раньше ребёнка и верно (с меткостью одноклассника) — бьёт. Ошибка ребёнка — тоже удар, как у любого босса.
// Победа — DUEL_COINS × множитель сложности, не больше DUEL_DAY_MAX наградных дуэлей в день. Правила — raidrules.ts.
import { $, esc, replay } from "../lib/dom.js";
import { pick } from "../lib/random.js";
import { genitive } from "../lib/text.js";
import { today } from "../lib/date.js";
import { AB, BOSSES } from "../content/bosses.js";
import { DEFAULT_EQUIP, ITEM } from "../content/items.js";
import { petStage } from "../content/pets.js";
import { shownDmg } from "../content/rules.ts";
import { wordbladeStage } from "../content/worlditems.js";
import { awakenStar } from "../progress/awaken.js";
import { drawHero } from "../render/hero.js";
import { bossPx } from "../render/sprite.js";
import { P, save } from "../state/profile.ts";
import { gear } from "../progress/gear.js";
import { addCoins } from "../progress/rewards.js";
import { blockedToday } from "../progress/limits.js";
import { DUEL_COINS, DUEL_TIME, duelHp, duelWin, duelsToday, ghostAcc, ghostAt } from "../progress/raidrules.ts";
import { sfx, tone } from "../audio/sfx.js";
import { duckMusic } from "../audio/music.js";
import { confetti } from "../ui/confetti.js";
import { G, homeworkStop, newRun, startBoss, stopGame } from "./run.js";
import { bossCv, heroCv, renderHUD } from "./hud.js";
import { TYPE_TIME, clearRound, later } from "./round.js";
import { bossAttack, pop, rel, say, victoryFx } from "./effects.js";
import { reviveWith } from "./gearfx.js";
import { diffMul } from "./difficulty.js";
import { registerChallenge } from "./challenges/registry.js";
import * as vfx from "./vfx.js";
import { openArena } from "../ui/screens/arena.js";

AB.duel = { n: "Дуэль", d: "призрак отвечает вместе с тобой: значок на полоске — когда он ответит. Успей раньше!" };

/** Что рисовать: вещи одноклассника (незнакомые этой версии игры — по умолчанию), внешность, рост питомца и Клинка. */
export function ghostEq(k) {
  const eq = { ...DEFAULT_EQUIP };
  for (const sl of Object.keys(DEFAULT_EQUIP)) if (ITEM[k.equip?.[sl]]?.slot === sl) eq[sl] = k.equip[sl];
  return {
    ...eq,
    look: { hair: "auto", skin: "auto", eye: "auto", style: "classic", ...(k.look || {}) },
    petLv: petStage(k.pet || 0),
    bladeLv: wordbladeStage(k.blade || 0),
    // звёзды оружия — одноклассника; явный 0, иначе рисовалка возьмёт звёзды самого игрока
    wpStar: awakenStar(k.wp || 0),
  };
}

const off = typeof document !== "undefined" ? document.createElement("canvas") : null;
/**
 * Призрак: герой одноклассника, повёрнутый к нашему герою, полупрозрачный и голубоватый. На арене — во весь
 * рост крупнее героя (--bk, как у боссов); fr — кадр анимации (крылья, питомец, дыхание).
 */
export function drawGhost(cv, k, fr = 0, scale = 1) {
  drawHero(off, ghostEq(k), null, fr);
  cv.width = off.width;
  cv.height = off.height;
  const x = cv.getContext("2d");
  x.save();
  x.clearRect(0, 0, cv.width, cv.height);
  x.globalAlpha = 0.82;
  x.translate(cv.width, 0);
  x.scale(-1, 1);
  x.drawImage(off, 0, 0);
  x.restore();
  // голубой холодок поверх своих пикселей: призрак, а не сам одноклассник
  x.save();
  x.globalCompositeOperation = "source-atop";
  x.fillStyle = "rgba(120, 205, 255, 0.38)";
  x.fillRect(0, 0, cv.width, cv.height);
  x.restore();
  cv.style.setProperty("--bk", (bossPx(cv) * cv.width * scale) / 42);
}

const GLOW = "drop-shadow(0 0 2px #c8f1ff) drop-shadow(0 0 7px rgba(110, 200, 255, 0.75))";

function ghostBoss(k, hp) {
  const who = genitive(k.name),
    f = BOSSES[Math.min(P.unlocked, BOSSES.length - 1)];
  let fr = 0;
  return {
    name: `Призрак ${who}`,
    spr: "ghost",
    pal: "ghostduel",
    draw: (cv) => drawGhost(cv, k, fr++, 1.05),
    f: false,
    ab: ["duel"],
    pool: f.pool, // слова — как у следующего босса кампании (или как задал учитель)
    idx: f.idx,
    lvl: 0,
    hp,
    time: DUEL_TIME,
    duel: true,
    ghost: k,
    acc: ghostAcc(k.acc),
    atk: { k: "spell", c: ["#ffffff", "#c8f1ff", "#45d1e6"], n: 2 },
    filter: GLOW,
    taunts: [
      "Хи-хи, я бы ответил верно!",
      "Призраки не ошибаются… почти!",
      "Внимательнее, {name}!",
      "Эту букву я помню!",
    ],
    intro: `<p class="lore">Это призрак героя <b>${esc(who)}</b>: те же доспехи, тот же питомец. Он попадает так же метко, как ${esc(k.name)}: <b>${Math.round(ghostAcc(k.acc) * 100)}%</b>.</p>`,
  };
}

/** Вызвать призрака одноклассника на дуэль (карточка на Арене, «Реванш»). */
export function startDuel(k) {
  if (homeworkStop() || blockedToday()) return;
  newRun("duel");
  G.duelKid = k;
  startBoss(ghostBoss(k, duelHp(k.lvl, gear().dmg)));
  $("boss-num").textContent = "ДУЭЛЬ";
}

// ---------- призрак отвечает на слово ----------

const still = (qid) => G && G.kind === "duel" && G.qid === qid && !G.locked && G.hp > 0 && G.hearts > 0;

/** Призрак ответил: верно — удар по герою (щит отбивает), неверно — промах. */
function ghostAnswers(qid, right, mark) {
  if (!still(qid)) return;
  mark?.classList.add(right ? "hit" : "miss");
  if (!right) {
    pop("Призрак ошибся!", "shield", "72%");
    say(pick(["Ой, не та буква!", "Эх, промахнулся!", "Ну вот, перепутал…"]));
    tone(520, 0.12, "triangle", 0.03, 260);
    return;
  }
  say(pick(["Я ответил первым!", `Быстрее, ${P.name || "герой"}!`, "Бу! Опередил!", "Мой ход!"]));
  const block = G.shieldLeft > 0;
  if (block) G.shieldLeft--;
  const hitAt = bossAttack(block ? "block" : "hit");
  later(() => {
    if (!G || G.kind !== "duel" || G.duelOver || G.hp <= 0) return;
    if (block) {
      pop("ЩИТ!", "shield", "22%");
      sfx.block();
      return;
    }
    G.hearts = Math.max(0, G.hearts - 1);
    sfx.hurt();
    replay(heroCv, "ouch");
    document.body.classList.remove("hurt");
    void document.body.offsetWidth;
    document.body.classList.add("hurt");
    pop("-1", "", "22%");
    renderHUD();
    if (G.hearts <= 0) knockout();
  }, hitAt);
}

/** Сердца кончились от удара призрака: крылья воскрешают, иначе проигрыш. */
function knockout() {
  const g = gear();
  if (g.revive && !G.revived) {
    G.revived = true;
    G.hearts = reviveWith(g);
    pop(g.reviveFull ? `ДРОНЫ! +${G.hearts}` : "ФЕНИКС! +3", "heal", "22%");
    replay(heroCv, "glow");
    sfx.level();
    renderHUD();
    return;
  }
  G.locked = true;
  clearRound();
  later(duelLost, 900);
}

registerChallenge("duel", {
  start(G) {
    G.duelOver = false;
  },
  // новое слово: когда и как ответит призрак; значок на полоске атаки — после того, как она запущена
  ask(G) {
    const qid = G.qid,
      at = ghostAt(Math.random()),
      right = Math.random() < G.boss.acc;
    later(() => {
      if (!still(qid)) return;
      const T = G.rage?.T || DUEL_TIME * (G.type ? TYPE_TIME : 1) * 1000;
      let mark = null;
      const bar = $("rage-fill")?.parentElement;
      if (bar && !$("rage-wrap").hidden) {
        mark = document.createElement("span");
        mark.className = "ghost-mark trick"; // .trick снимается вместе с подлянками после ответа
        mark.style.left = at * 100 + "%";
        bar.appendChild(mark);
        $("rage-label").textContent = "Успей раньше призрака!";
      }
      later(() => ghostAnswers(qid, right, mark), at * T);
    }, 0);
    return undefined;
  },
});

// ---------- конец дуэли ----------

function overlay(html) {
  const ov = $("boss-over");
  ov.hidden = false;
  $("opts").hidden = true;
  $("typer").hidden = true;
  $("word").innerHTML = "";
  $("feedback").textContent = "";
  ov.innerHTML = html;
  return ov;
}
function duelButtons(k) {
  $("btn-duel-again").onclick = () => {
    stopGame();
    startDuel(k);
  };
  $("btn-duel-arena").onclick = () => {
    stopGame();
    openArena();
  };
  $("btn-duel-again").focus();
}

/** Ребёнок победил призрака (bossDown, журнал уже записан). */
export function duelDown() {
  clearRound();
  G.duelOver = true;
  const k = G.duelKid,
    who = genitive(k.name);
  const { duels, paid } = duelWin(P.duels, today(), k.id);
  P.duels = duels;
  const coins = paid ? addCoins(Math.round(DUEL_COINS * diffMul())) : 0;
  save();
  vfx.shatter(bossCv, rel(bossCv), $("boss-wrap").style.filter);
  victoryFx();
  bossCv.className = "shattered";
  sfx.fanfare(false);
  duckMusic(2600);
  G.beaten++;
  renderHUD();
  const wins = duels.w?.[k.id] || 1,
    left = Math.max(0, 3 - duelsToday(duels, today()));
  later(() => {
    confetti(150, 2600);
    overlay(`<div class="victory"><b>ПОБЕДА!</b><span>Призрак ${esc(who)} говорит: реванш!</span></div>
      <div class="duel-end"><canvas id="duel-end-cv" aria-hidden="true"></canvas></div>
      ${coins ? `<p class="reward">+${coins} монет за победу</p>` : `<p class="note">Монеты за победы в дуэлях на сегодня собраны — завтра снова! Монеты за ответы уже твои.</p>`}
      <p class="note">Побед над призраком ${esc(who)}: <b>${wins}</b>${coins && left ? ` · наградных дуэлей сегодня ещё ${left}` : ""}</p>
      <div class="row" style="justify-content:center"><button class="btn primary" id="btn-duel-again">Ещё дуэль</button><button class="btn" id="btn-duel-arena">На Арену</button></div>`);
    drawGhost($("duel-end-cv"), k, 0);
    duelButtons(k);
  }, 1100);
}

/** Призрак оказался сильнее: без стыда, сразу «Реванш?». Журнал пишет stopGame. */
export function duelLost() {
  if (!G || G.duelOver) return;
  G.duelOver = true;
  const k = G.duelKid,
    who = genitive(k.name),
    hp = Math.max(0, G.hp);
  stopGame(false);
  sfx.lose();
  overlay(`<div class="victory duel-lost"><b>ПОЧТИ!</b><span>Призрак ${esc(who)} в этот раз сильнее. Реванш?</span></div>
    <div class="duel-end"><canvas id="duel-end-cv" aria-hidden="true"></canvas></div>
    <p class="note">У призрака осталось ${shownDmg(hp)} жизней. Монеты и опыт за ответы сохранились.</p>
    <div class="row" style="justify-content:center"><button class="btn primary" id="btn-duel-again">Реванш!</button><button class="btn" id="btn-duel-arena">На Арену</button></div>`);
  drawGhost($("duel-end-cv"), k, 0);
  duelButtons(k);
}
