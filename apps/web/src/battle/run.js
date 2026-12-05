// Забег: старт кампании, башни и тренировок, босс, победа, конец игры. G — состояние забега.
import { $, TOUCH, esc } from "../lib/dom.js";
import { plural } from "../lib/text.js";
import { pick } from "../lib/random.js";
import { ITEM, ITEMS, rarityOf, showcaseEquip } from "../content/items.js";
import { prizesOf } from "../content/worlditems.js";
import {
  AB,
  BOSSES,
  FORMS,
  LORE,
  SHADOW,
  WIN_LORE,
  bossTag,
  defeatedWord,
  hpFloor,
  towerBoss,
  worldOf,
} from "../content/bosses.js";
import { arenaOf } from "../content/arenas.js";
import { PALS, SPR } from "../content/sprites.js";
import { shownDmg } from "../content/rules.ts";
import { drawHero } from "../render/hero.js";
import { drawBoss, drawSprite } from "../render/sprite.js";
import { errWords, newWords, topicProgress, topicTrainPool } from "../topics/words/pools.js";
import { TOPIC, checkHTML } from "../topics/index.ts";
import { P, giftRalina, save } from "../state/profile.ts";
import { settings } from "../state/settings.ts";
import { gear } from "../progress/gear.js";
import { quest, touchDay } from "../progress/daily.js";
import { blockedToday, ensureDay, freshLeft, limitReason } from "../progress/limits.js";
import { addCoins, addXP, grantChest } from "../progress/rewards.js";
import { hwBattle, hwLocked, hwUsedUp } from "../progress/homework.ts";
import { checkAch } from "../progress/achievements.js";
import { sfx, tone } from "../audio/sfx.js";
import { duckMusic, nextBattleTrack, stopMusic } from "../audio/music.js";
import { bossCv, drawFighters, heroCv, renderHUD } from "./hud.js";
import { TYPE_TIME, clearRound, later, nextQ, renderCharge, wordQueue } from "./round.js";
import { chestFx, rel, trophyFx, victoryFx } from "./effects.js";
import * as vfx from "./vfx.js";
import { DIFF_NAME, applyDiff, diffMul } from "./difficulty.js";
import { toast } from "../ui/toast.js";
import { show } from "../ui/screens.js";
import { confetti } from "../ui/confetti.js";
import { heroCard, home } from "../ui/screens/home.js";
import { pokeGate } from "../ui/screens/homework.js";
import { showAct2End, showAct2Story } from "../ui/screens/intro.js";
import { chal } from "./challenges/index.js";
import { monsters } from "../progress/taskrules.ts";
import { taskDown } from "./task.js";
import * as journal from "../progress/history.ts";
import { today } from "../lib/date.js";
import { growBossStart } from "./growth.js";
import { gearBossStart } from "./gearfx.js";
import { grantEggs } from "../state/migrations.ts";
import { itemLocked, openedByBoss } from "../progress/unlocks.js";
import { paintEggDrop } from "../ui/screens/eggs.js";
import { raidHit } from "../progress/raid.ts";
import { duelDown, duelLost } from "./duel.js";

/** Время на ответ для окна знакомства: «по росту» бывает и выбор, и ввод (ввод дольше в TYPE_TIME раз). */
function introTime(b, g) {
  const t = (type) => Math.round(Math.max(3.5, b.time * (type ? TYPE_TIME : 1)) + g.time);
  return G.answer === "grow" ? `${t(false)} с, слово целиком ${t(true)} с` : `${t(G.type)} с`;
}
const loreText = (t) => esc(t.replace(/\{name\}/g, P.name || "герой"));
export let G = null;
export function newRun(kind) {
  touchDay();
  nextBattleTrack();
  const g = gear();
  G = {
    kind,
    hearts: g.maxH,
    score: 0,
    streak: 0,
    bestStreak: 0,
    mistakes: {},
    beaten: 0,
    floor: 0,
    xpGot: 0,
    coinsGot: 0,
    coinsBonus: 0, // сколько монет и опыта добавили броня, питомец, шлем и «Богатство»
    xpBonus: 0,
    items: [],
    timers: [],
    ints: [],
    // режим ответа боя: задал репетитор (settings.answer) или выбрал ученик на главной; type — режим текущего вопроса
    answer: settings.answer || (settings.play === "type" ? "type" : "pick"),
    healCount: 0,
    qid: 0,
  };
  G.type = G.answer === "type";
  $("opts").hidden = G.type;
  $("typer").hidden = !G.type;
  document.body.classList.toggle("kb", TOUCH && G.type);
  drawFighters();
  show("s-game");
}
/**
 * Бои закрыты кодом домашки: на главную, к карточке с вводом кода. Идущий бой не прерывается —
 * проверка стоит на старте каждого следующего (и на «Дальше» к следующему боссу).
 */
export function homeworkStop() {
  if (!hwLocked()) return false;
  home();
  toast(
    hwUsedUp()
      ? `${P.name ? P.name + ", к" : "К"}од из домашки закончился! Новый будет в конце следующей домашки.`
      : `${P.name ? P.name + ", с" : "С"}начала домашка! В конце неё есть код: введи его, и бои откроются.`,
    "quest",
  );
  $("home-hw")?.scrollIntoView({ block: "center" });
  pokeGate();
  return true;
}
/** Тренировка: «err» — работа над ошибками, «new» — новые слова, id темы (topics/index.ts) — по правилу. */
export function startTraining(kind) {
  if (homeworkStop()) return;
  const topic = TOPIC[kind];
  const pool = topic ? topicTrainPool(kind, freshLeft()) : kind === "err" ? errWords() : newWords().slice(0, 20);
  if (!pool.length) {
    toast(kind === "err" ? "Слов с ошибками нет. Отлично!" : "Новых слов не осталось: все уже встречались!", "quest");
    return;
  }
  newRun("training");
  G.trainKind = kind;
  G.trainPool = pool;
  const g = gear(),
    lvlIdx = Math.min(P.beaten.length, BOSSES.length - 1);
  const b = topic
    ? {
        ...topic.boss,
        f: true,
        ab: [],
        pool: "train",
        idx: lvlIdx,
        lvl: BOSSES[lvlIdx].lvl,
        topic: kind,
        logName: topic.name, // в журнале — вид «topic» и название темы (кабинет: «Правило: Безударные гласные»)
        intro: `<p class="lore">Тренировка «${esc(topic.name)}»: ${pool.length} ${plural(pool.length, ["слово", "слова", "слов"])}. ${topic.pre ? "Сначала подскажу проверочное слово, потом — сам!" : "Задай вопрос к слову!"}<br>${checkHTML(topic.sample)}</p>`,
      }
    : kind === "err"
      ? {
          name: "Тень Ошибок",
          spr: "ghost",
          pal: "ghost",
          f: true,
          ab: [],
          pool: "train",
          idx: lvlIdx,
          lvl: BOSSES[lvlIdx].lvl,
          filter: "brightness(.6) saturate(1.6) hue-rotate(200deg)",
          taunts: ["Я помню все твои ошибки!", "Опять эта буква?", "Ну-ка, вспомни правило!"],
        }
      : {
          name: "Книга Знаний",
          spr: "book",
          pal: "book",
          f: true,
          ab: [],
          pool: "train",
          idx: lvlIdx,
          lvl: BOSSES[lvlIdx].lvl,
          filter: "hue-rotate(160deg) saturate(1.3)",
          taunts: ["Новое слово! Запоминай!", "Читай внимательно!", "Это слово ты ещё не встречал!"],
        };
  b.hp = Math.round(Math.max(6, Math.min(20, pool.length)) * (g.dmg * 1.6));
  b.time = 12;
  b.training = kind;
  startBoss(b);
}
/** Бой с любым боссом как есть (меню разработчика). */
export function startCustom(b) {
  newRun("campaign");
  G.sandbox = true; // песочница не пишется в журнал боёв
  G.bossIdx = b.idx || 0;
  startBoss(b);
}
export function startCampaign(idx) {
  if (homeworkStop()) return;
  // в Акт 2 впервые (в том числе те, кто прошёл Тень до его появления): сначала комикс
  if (idx > SHADOW && !P.act2Seen) {
    stopGame();
    showAct2Story(() => startCampaign(idx));
    return;
  }
  newRun("campaign");
  G.bossIdx = idx;
  startBoss(BOSSES[idx]);
}
export function startTower() {
  if (homeworkStop()) return;
  newRun("tower");
  G.floor = 1;
  startBoss(towerBoss(1));
}
export const abilChips = (ab) =>
  ab.map((a) => `<span class="chip${a === "enrage" ? " red" : ""}" title="${esc(AB[a].d)}">${AB[a].n}</span>`).join("");
const CHEST_PAL = { 1: PALS.chest, 2: PALS.chest2, 3: PALS.chest3 };
// свет из сундука без вещи: обычный — голубой, большой — фиолетовый, задания — золотой
const CHEST_GLOW = { 1: "#45d1e6", 2: "#c77dff", 3: "#ffd23f" };
/** Сундук на экране победы: трясётся, открывается, потом видно монеты и вещь в рамке её редкости. */
export function openChest(chest, tier, rewardHTML) {
  const pal = CHEST_PAL[tier] || PALS.chest;
  drawSprite($("chest-cv"), SPR.chest, pal);
  chestFx($("chest-cv"), chest.item ? rarityOf(chest.item)[1] : CHEST_GLOW[tier] || CHEST_GLOW[1], !!chest.item, 900);
  [0, 160, 320, 480].forEach((ms) => later(() => tone(190 + ms / 4, 0.06, "square", 0.03, 120), ms));
  // награда под сундуком сразу занимает своё место (невидимой): при открытии ничего не сдвигается
  const loot = $("chest-loot");
  let item = "";
  if (chest.item) {
    const [rn, rc] = rarityOf(chest.item);
    item = `<div class="lootitem" style="--rc:${rc}"><canvas id="loot-cv"></canvas><div><span class="rar">${rn}</span><b>${esc(chest.item.name)}</b>
        <button class="btn small gold" id="btn-equip-new">Надеть</button></div></div>`;
  }
  loot.innerHTML = rewardHTML + item;
  loot.classList.add("pending");
  loot.hidden = false;
  if (chest.item) {
    drawHero($("loot-cv"), showcaseEquip(P.equip, chest.item));
    $("btn-equip-new").onclick = () => {
      P.equip[chest.item.slot] = chest.item.id;
      save();
      drawFighters();
      $("btn-equip-new").textContent = "Надето!";
      $("btn-equip-new").disabled = true;
      renderHUD();
    };
  }
  later(() => {
    const cv = $("chest-cv");
    if (!cv || !loot.isConnected) return;
    drawSprite(cv, SPR.chestOpen, pal);
    cv.classList.replace("shaking", "opened");
    loot.classList.remove("pending");
    if (chest.item) sfx.fanfare(true);
    else sfx.coin();
  }, 900);
}
/**
 * Вещи за первую победу над боссом мира: w.prize (мир 1 — в content/worlds/w1.js) или BOSS_PRIZE по имени
 * (миры 2–5 и Император — content/worlditems.js; у мира 2 вместо вещи яйцо в PET_EGGS). Первая вещь кладётся в
 * сундук вместо случайной, остальные (у Императора — Клинок Владыки Слова) — в «Новые предметы» и тостом.
 */
function worldPrize(w, b, chest) {
  // имя до превращения: во второй форме у босса другое имя (Бур-Землетряс), а трофей — по имени босса мира
  const got = prizesOf(G.name0 || b.name, w && w.prize)
    .filter((id) => ITEM[id] && !P.owned[id])
    .map((id) => ITEM[id]);
  if (!got.length) return;
  got.forEach((it, i) => {
    P.owned[it.id] = 1;
    G.items.push(it.name);
    if (i === 0) chest.item = it;
    // Клинок Владыки Слова — свой большой показ на экране конца Акта 2 (bladeReveal), остальное — тостом
    else if (it.id === "wordblade") G.newBlade = it;
    else setTimeout(() => toast(`Трофей: ${it.name}!`, "ach"), 2600 + i * 800);
  });
  save();
}
/** Клинок Владыки Слова после первой победы над Императором: появляется после сундука, герой с клинком в золотом свете. */
function bladeReveal(it) {
  drawHero($("blade-cv"), showcaseEquip(P.equip, it));
  $("btn-blade").onclick = () => {
    P.equip.weapon = it.id;
    save();
    drawFighters();
    renderHUD();
    $("btn-blade").textContent = "Клинок в руке!";
    $("btn-blade").disabled = true;
    sfx.crit();
  };
  later(() => {
    const box = $("blade-box");
    if (!box) return;
    box.classList.remove("pending");
    sfx.level();
    later(() => sfx.fanfare(true), 350);
    trophyFx($("blade-cv"), "#ffd23f");
  }, 2600);
}
/** Строка о бонусах снаряжения за этого босса: чтобы «+25% монет» было видно, а не только написано. */
function bonusHTML() {
  const c = G.coinsBonus - G.bonus0.c,
    x = G.xpBonus - G.bonus0.x,
    it = (s) => ITEM[P.equip[s]],
    parts = [];
  if (c > 0) {
    const who = [
      it("armor").coinMul && it("armor").name,
      it("pet").coinMul && it("pet").name,
      P.up.gold && "Богатство",
    ];
    parts.push(`${who.filter(Boolean).join(" и ")}: +${c} монет`);
  }
  if (x > 0 && it("helmet").xpMul) parts.push(`${it("helmet").name}: +${x} опыта`);
  return parts.length ? `<p class="note bonus">${esc(parts.join(" · "))}</p>` : "";
}
export function startBoss(b) {
  clearRound();
  chal(G, "stop"); // вызовы прошлого босса (свиток Экзамена) уходят
  b = applyDiff(b);
  const g = gear();
  // Акт 2: пол жизней по урону героя — сильный герой не убивает босса за 4–5 ответов (награда от этого не растёт)
  if (G.kind === "campaign" && !G.sandbox && b.floorK) b = { ...b, hp: hpFloor(b, g.dmg) };
  G.boss = b;
  G.name0 = b.name; // имя до превращения: по нему лор победы (форма меняет имя)
  G.scene = arenaOf(b, G.kind);
  G.forms = b.forms || FORMS[b.name] || [];
  G.formN = 0;
  G.final = G.forms.length > 0 && b.pool === "b"; // у финальных боссов своя музыка
  G.music = b.music || null; // а у Императора — совсем своя (TRACKS.emperor)
  G.hp = b.hp0 ?? b.hp;
  G.hpLag = 0;
  G.lastTricks = [];
  G.hold = 0;
  G.exam = null;
  chal(G, "start");
  G.queue = wordQueue(b);
  G.shieldLeft = g.shield;
  G.armorLeft = b.ab.includes("armor") ? 2 : 0;
  $("boss-shields").innerHTML = '<i class="shield"></i>'.repeat(G.armorLeft);
  G.firstHit = false;
  G.q = 0;
  G.enraged = false;
  G.charge = 0;
  G.orb = null;
  G.mobs = {};
  G.stolen = 0;
  G.bonus0 = { c: G.coinsBonus, x: G.xpBonus };
  G.bossMistakes = 0;
  G.log = G.sandbox
    ? null
    : journal.startLog(
        Date.now(),
        G.kind === "training" ? (b.topic ? "topic" : G.trainKind) : G.kind,
        G.answer,
        G.kind === "task" ? G.task.title : b.logName || b.name,
        G.kind === "tower" ? b.floor : 0,
      );
  G.angryShown = false;
  $("boss-wrap").classList.remove("angry");
  bossCv.className = "";
  $("boss-wrap").style.filter = b.filter || "";
  $("boss-wrap").dataset.fx = b.fx || "";
  $("boss-wrap").classList.remove("enraged", "form2");
  drawBoss(bossCv, b);
  growBossStart(); // супер-лай кибер-набора (battle/growth.js)
  gearBossStart(); // наборы миров: Мираж и Лиана заново (battle/gearfx.js)
  heroCv.className = "";
  drawFighters();
  $("boss-name").textContent = b.name;
  $("boss-num").textContent =
    G.kind === "tower"
      ? `ЭТАЖ ${b.floor}`
      : G.kind === "training"
        ? "ТРЕНИРОВКА"
        : G.kind === "task"
          ? "ЗАДАНИЕ"
          : bossTag(b);
  $("boss-abil").innerHTML = abilChips(b.ab);
  renderCharge();
  $("word").innerHTML = "";
  $("feedback").textContent = "";
  [0, 1, 2].forEach((i) => {
    $("opt" + i).disabled = true;
    $("opt" + i).querySelector("span").textContent = "";
  });
  $("opt2").hidden = true;
  $("opts").classList.remove("three");
  renderHUD();
  // intro
  const ov = $("boss-over");
  ov.hidden = false;
  ov.innerHTML = `<canvas id="intro-cv"></canvas><h2>${esc(b.name)}</h2>
    ${LORE[b.name] && G.kind !== "tower" ? `<p class="lore">${loreText(LORE[b.name])}</p>` : ""}
    ${b.training && !b.topic ? `<p class="lore">${b.training === "err" ? `Тренировка: ${G.trainPool.length} ${plural(G.trainPool.length, ["слово", "слова", "слов"])}, в которых ты ошибался. Каждый верный ответ стирает ошибку из памяти Тени.` : `Тренировка: ${G.trainPool.length} ${plural(G.trainPool.length, ["слово", "слова", "слов"])}, которые ты ещё не встречал. Запоминай!`}</p>` : ""}
    ${b.intro || ""}
    ${b.diff ? `<p class="note"><b>${b.diff === "b" ? "Сложный" : "Средний"} режим:</b> босс злее обычного</p>` : ""}
    ${b.ab.length ? `<ul>${b.ab.map((a) => `<li>${AB[a].n}: ${esc(AB[a].d)}</li>`).join("")}</ul>` : b.training || b.task ? "" : b.spr === "ralina" ? "<p>Добрая, но строгая. Разминка перед настоящими монстрами! Победишь, и она тебя чем-то угостит.</p>" : "<p>Разминка!</p>"}
    ${b.task ? "" : `<p class="note">Жизни ${shownDmg(b.hp)} · ${chal(G, "noclock") ? "без часов" : "время " + introTime(b, g)} · слова: ${DIFF_NAME[settings.words] || "по боссам"}</p>`}
    <button class="btn primary" id="btn-fight">Бой!</button>`;
  drawBoss($("intro-cv"), b);
  $("intro-cv").style.filter = b.filter || "";
  $("opts").hidden = true;
  $("typer").hidden = true;
  $("btn-fight").onclick = () => {
    // задание Ралины — домашка: открыто и после лимита дня (время и ответы всё равно считаются)
    const lr = b.task ? null : limitReason();
    if (lr) {
      limitStop(lr);
      return;
    }
    // код домашки потрачен, пока висело окно знакомства с боссом: ворота закрываются (homeworkStop)
    if (homeworkStop()) return;
    ensureDay().battles++;
    hwBattle();
    save();
    ov.hidden = true;
    $("opts").hidden = G.type;
    $("typer").hidden = !G.type;
    nextQ(); // режим ответа на слово ставит nextQ (setTyping), там же прокрутка к полю ввода
  };
  $("btn-fight").focus();
}
/** Ответ в журнал текущего боя: ok — верно, learned — слово стало выученным (stat). */
export function logAnswer(word, ok, learned) {
  if (G && G.log) journal.logAnswer(G.log, word, ok, !!G.type, learned);
  if (ok && G && !G.sandbox) raidHit(); // Арена: верный ответ в любом бою — удар по боссу недели
}
/** Конец боя (одного босса) для журнала: победа, поражение, выход, лимит. Бой без ответов не пишется. */
function finishLog(won) {
  const log = G && G.log;
  if (!log) return;
  G.log = null;
  if (journal.writeLog(P, log, won, today())) save();
}
export function bossDown() {
  if (chal(G, "down")) return; // вызов продолжает бой: в Матрёшке внутри ещё кукла
  finishLog(true);
  if (G.kind === "task") return taskDown();
  if (G.kind === "duel") return duelDown(); // дуэль с призраком: свой финал (battle/duel.js)
  clearRound();
  const b = G.boss,
    g = gear();
  G.beaten++;
  P.tot.bosses++;
  const flawless = G.bossMistakes === 0;
  if (flawless) P.tot.flawless++;
  let unlockedNew = false,
    firstWin = false;
  if (settings.words === "b" && G.kind !== "training") P.tot.hardWins = (P.tot.hardWins || 0) + 1;
  if (G.hearts === 1) P.tot.clutch = (P.tot.clutch || 0) + 1;
  if (G.kind === "training") {
    if (b.training === "err") P.tot.errRuns = (P.tot.errRuns || 0) + 1;
    else P.tot.newRuns = (P.tot.newRuns || 0) + 1;
  } else if (G.kind === "campaign") {
    firstWin = !P.beaten.includes(b.idx);
    if (firstWin) {
      // первая победа: яйцо (PET_EGGS) и вещи, которые этот босс открывает вместо этажа башни
      const shut = ITEMS.filter((i) => itemLocked(i));
      P.beaten.push(b.idx);
      G.newEggs = grantEggs(P);
      const un = shut.filter((i) => !itemLocked(i)).map((i) => i.name);
      if (un.length) setTimeout(() => toast(`Победа открыла в магазине: ${un.join(", ")}`, "ach"), 1200);
    }
    if (b.spr === "ralina" && !P.lep) {
      giftRalina(true);
      G.hearts++;
      G.gotGift = true;
    }
    if (b.idx + 1 < BOSSES.length && P.unlocked < b.idx + 1) {
      P.unlocked = b.idx + 1;
      unlockedNew = true;
    }
  } else {
    const prev = P.towerBest;
    P.towerBest = Math.max(P.towerBest, b.floor);
    quest("tower");
    if (P.towerBest > prev) {
      const un = ITEMS.filter((i) => i.floor && i.floor > prev && i.floor <= P.towerBest && !openedByBoss(i)).map(
        (i) => i.name,
      );
      if (un.length) setTimeout(() => toast(`Башня открыла в магазине: ${un.join(", ")}`, "ach"), 1200);
    }
    if (b.floor % 10 === 0) {
      const bonus = addCoins(300 + b.floor * 20, false);
      setTimeout(() => toast(`Этаж ${b.floor} покорён! Бонус +${bonus} монет`, "ach"), 600);
    }
  }
  save();
  $("boss-wrap").classList.remove("angry");
  // босс рассыпается на свои пиксели
  vfx.shatter(bossCv, rel(bossCv), $("boss-wrap").style.filter);
  victoryFx();
  bossCv.className = "shattered";
  chal(G, "stop");
  $("boss-charge").hidden = true;
  const lastCampaign = G.kind === "campaign" && !!b.final; // финал Акта 2 (Император)
  sfx.fanfare(lastCampaign || (G.kind === "campaign" && (b.idx === SHADOW || b.boss)));
  duckMusic(2600);
  G.score += 50;
  const bossCoins = addCoins(Math.round((G.kind === "tower" ? 30 + b.floor * 9 : 30 + b.lvl * 9) * diffMul()));
  addXP(Math.round((G.kind === "tower" ? 30 + b.floor * 4 : 30 + b.lvl * 5) * diffMul()));
  // первая победа над боссом мира — большой сундук и вещь мира (если мир её задал)
  const worldWin = G.kind === "campaign" && (b.boss || b.final) && firstWin;
  const tier = G.kind === "tower" ? (b.floor % 5 === 0 ? 3 : 1) : worldWin ? 3 : unlockedNew ? 2 : 1;
  const chest = grantChest(tier, null);
  if (worldWin) worldPrize(worldOf(b), b, chest);
  // Воришка побеждён: всё украденное возвращается
  const back = G.stolen ? addCoins(G.stolen, false) : 0;
  G.stolen = 0;
  quest("bosses");
  if (flawless) quest("flawless");
  if (G.hearts < g.maxH) G.hearts++;
  checkAch();
  renderHUD();
  if (G.kind === "training") {
    later(() => {
      const ov = $("boss-over");
      ov.hidden = false;
      $("opts").hidden = true;
      $("typer").hidden = true;
      $("word").innerHTML = "";
      $("feedback").textContent = "";
      confetti(120, 2200);
      // тренировка по теме открыта всегда: «Ещё тренировка» есть, внизу — сколько выучено в теме
      const tp = b.topic ? topicProgress(b.topic) : null;
      const left = tp ? 1 : b.training === "err" ? errWords().length : newWords().length;
      ov.innerHTML = `<div class="victory"><b>ТРЕНИРОВКА ПРОЙДЕНА!</b><span>${P.name ? esc(P.name) + ", " : ""}так держать!</span></div>
        <p class="reward">+${bossCoins + chest.coins} монет${flawless ? " · без ошибок!" : ""}</p>
        <p>${tp ? `Выучено по правилу «${esc(TOPIC[b.topic].name)}»: <b>${tp.learned}</b> из ${tp.total}` : b.training === "err" ? (left ? `Осталось слов с ошибками: <b>${left}</b>` : "Все ошибки исправлены!") : left ? `Ещё не встречалось: <b>${left}</b>` : "Ты встретил все слова!"}</p>
        <div class="row" style="justify-content:center">${left ? `<button class="btn primary" id="btn-train-more">Ещё тренировка</button>` : ""}<button class="btn" id="btn-train-home">На главную</button></div>`;
      if (left)
        $("btn-train-more").onclick = () => {
          const k = b.training;
          stopGame();
          if (!blockedToday()) startTraining(k);
        };
      $("btn-train-home").onclick = home;
    }, 1100);
    return;
  }
  later(() => {
    const ov = $("boss-over");
    ov.hidden = false;
    $("opts").hidden = true;
    $("typer").hidden = true;
    $("word").innerHTML = "";
    $("feedback").textContent = "";
    const reward = `<p class="reward">+${bossCoins + chest.coins} монет${flawless ? " · без ошибок!" : ""}</p>${back ? `<p class="reward">Отобрал своё: +${back} монет!</p>` : ""}${bonusHTML()}`;
    const chestBox = `<div class="chestrow"><canvas class="chest shaking" id="chest-cv"></canvas><div class="loot" id="chest-loot" hidden></div></div>`;
    const praise = pick([
      "ты наш герой!",
      "так держать!",
      "вот это удар!",
      "отличная работа!",
      "словарь гордится тобой!",
      "ты лучше всех!",
      "настоящий чемпион!",
    ]);
    const cheer = `<div class="victory"><b>ПОБЕДА!</b><span>${P.name ? esc(P.name) + ", " + praise : praise.charAt(0).toUpperCase() + praise.slice(1)}</span></div>`;
    confetti(lastCampaign ? 260 : 150, lastCampaign ? 3600 : 2600);
    if (lastCampaign) {
      // финал Акта 2: перо, сундук и яйцо видно, пока ребёнок сам не нажмёт «Дальше»
      ov.innerHTML = `${cheer}<p>${esc(b.name)} ${defeatedWord(b)}!</p>${WIN_LORE[G.name0] ? `<p class="lore">${loreText(WIN_LORE[G.name0])}</p>` : ""}${chestBox}${G.newBlade ? `<div class="bladebox pending" id="blade-box"><span class="rar">Трофей Акта 2</span><canvas id="blade-cv"></canvas><b>Клинок Владыки Слова</b><span class="note">Оружие героя, спасшего Словарь. С каждым верным ответом он становится сильнее!</span><button class="btn gold" id="btn-blade">Взять Клинок</button></div>` : ""}<p><b>Акт 2 пройден!</b> Дальше ждёт Башня.</p>
        <button class="btn primary" id="btn-next">Дальше</button>`;
      openChest(chest, tier, reward);
      if (G.newBlade) bladeReveal(G.newBlade);
      G.newBlade = null;
      paintEggDrop(ov, G.newEggs);
      G.newEggs = null;
      // первая победа: комикс конца Акта 2, потом итоги; повторная — сразу итоги
      $("btn-next").onclick = () => (firstWin ? showAct2End(() => endGame(true)) : endGame(true));
      $("btn-next").focus();
      return;
    }
    const nb = G.kind === "tower" ? null : BOSSES[b.idx + 1];
    const act1 = G.kind === "campaign" && b.idx === SHADOW;
    const nextLine =
      G.kind === "tower"
        ? `Следующий этаж: ${b.floor + 1}`
        : nb
          ? `${act1 ? '<b class="actdone">Акт 1 пройден!</b><br>Новая земля: ' : unlockedNew ? "Открыт новый босс: " : "Следующий босс: "}<b>${esc(nb.name)}</b>`
          : "Ты прошёл все открытые земли! Новый мир уже в пути.";
    const gift = G.gotGift;
    G.gotGift = false;
    ov.innerHTML = `${cheer}<p>${esc(b.name)} ${defeatedWord(b)}!</p>${G.kind !== "tower" && WIN_LORE[G.name0] ? `<p class="lore">${loreText(WIN_LORE[G.name0])}</p>` : ""}
      ${gift ? `<div class="gifts"><canvas id="gift-lep"></canvas><canvas id="gift-hat"></canvas></div><p class="reward">Подарки от Ралины: лепёшка с каймаком (+1 сердце навсегда) и татарский национальный костюм с тюбетейкой, уже на тебе!</p>${reward}${chest.item ? `<button class="link" id="btn-equip-new">Надеть ${esc(chest.item.name)}</button>` : ""}` : chestBox}
      <p>${nextLine}</p>
      <button class="btn primary" id="btn-next">${nb || G.kind === "tower" ? "Дальше" : "На главную"}</button>`;
    paintEggDrop(ov, G.newEggs); // выпало яйцо (ui/screens/eggs.js)
    G.newEggs = null;
    if (gift) {
      drawSprite($("gift-lep"), SPR.lep, PALS.lep);
      drawHero($("gift-hat"), {
        ...P.equip,
        weapon: "none",
        armor: "noarmor",
        back: "noback",
        pet: "nopet",
        aura: "noaura",
      });
      sfx.level();
      renderHUD();
      drawFighters();
    } else openChest(chest, tier, reward);
    if (gift && chest.item)
      $("btn-equip-new").onclick = () => {
        P.equip[chest.item.slot] = chest.item.id;
        save();
        drawFighters();
        $("btn-equip-new").textContent = "Надето!";
        $("btn-equip-new").disabled = true;
        renderHUD();
      };
    $("btn-next").onclick = () => {
      if (homeworkStop()) return;
      if (G.kind !== "tower" && !nb) return home();
      if (act1 && !P.act2Seen) {
        // Тень повержена впервые: комикс Акта 2, потом сразу первый босс мира 1
        stopGame();
        showAct2Story(() => startCampaign(SHADOW + 1));
        return;
      }
      if (G.kind === "tower") {
        G.floor++;
        startBoss(towerBoss(G.floor));
      } else {
        G.bossIdx++;
        startBoss(BOSSES[G.bossIdx]);
      }
    };
    $("btn-next").focus();
  }, 1100);
}
export function endGame(won) {
  if (!won && G.kind === "duel") return duelLost(); // «Призрак в этот раз сильнее. Реванш?» — прямо на арене
  stopGame(false);
  if (!won) sfx.lose();
  const isRecord = G.score > P.best;
  P.best = Math.max(P.best, G.score);
  save();
  const tower = G.kind === "tower";
  const task = G.kind === "task";
  $("end-title").textContent = won
    ? "Акт 2 пройден!"
    : tower
      ? `Башня: этаж ${G.floor}`
      : task
        ? G.guardian
          ? "Хранитель устоял"
          : "Монстры ещё ждут"
        : "Босс оказался сильнее";
  let sub = won
    ? "Чернильница запечатана! Новые ошибки больше не рождаются… Но кто это стучит в дверь Башни?"
    : task
      ? `Монстры запомнили свои сердечки, побеждено ${monsters(G.task, P.tasks?.[G.task.id]).beaten} из ${monsters(G.task, P.tasks?.[G.task.id]).total}. Отдохни и возвращайся!`
      : "Монеты и опыт сохранились. Загляни в магазин и попробуй ещё раз.";
  if (isRecord && G.score > 0) sub = `Новый рекорд очков! ${sub}`;
  $("end-sub").textContent = sub;
  heroCard("end");
  const cells = [
    ["Очки", shownDmg(G.score) + (isRecord ? " ★" : "")],
    ["Монеты", "+" + G.coinsGot],
    ["Опыт", "+" + G.xpGot],
    ["Лучшая серия", G.bestStreak],
  ];
  if (tower) cells.push(["Рекорд башни", `этаж ${P.towerBest}`]);
  else if (task) cells.push(["Монстров побеждено", G.monstersDown || 0]);
  else cells.push(["Боссов побеждено", G.beaten]);
  cells.push(["Всего монет", P.coins]);
  $("end-stats").innerHTML = cells.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join("");
  $("end-loot").hidden = !G.items.length;
  $("end-loot").innerHTML = G.items.length
    ? `<h2>Новые предметы</h2><ul>${G.items.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
    : "";
  const m = Object.entries(G.mistakes).sort((a, b) => b[1] - a[1]);
  $("end-mist").innerHTML = m.length
    ? `<h2>Повторить слова</h2><ul>${m.map(([w, n]) => `<li>${esc(w)}${n > 1 ? ` <small>x${n}</small>` : ""}</li>`).join("")}</ul>`
    : `<h2>Ни одной ошибки!</h2>`;
  show("s-end");
}
export function stopGame(drop = true) {
  document.body.classList.remove("kb");
  chal(G, "stop");
  stopMusic();
  finishLog(false);
  if (G) {
    clearRound();
    G.timers.forEach(clearTimeout);
    G.timers = [];
  }
  if (drop) G = null;
}
export function limitStop(r) {
  stopGame(false);
  const ov = $("boss-over");
  ov.hidden = false;
  $("opts").hidden = true;
  $("typer").hidden = true;
  ov.innerHTML = `<div class="victory"><b>НА СЕГОДНЯ ВСЁ!</b><span>${P.name ? esc(P.name) + ", ты" : "Ты"} отлично поработал</span></div>
    <p>Лимит на сегодня: <b>${esc(r)}</b>. Монеты, опыт и вещи сохранились.</p><p class="note">Завтра бои снова откроются. Отдыхай, герой!</p>
    <button class="btn primary" id="btn-lim-home">На главную</button>`;
  $("btn-lim-home").onclick = home;
  sfx.level();
}
