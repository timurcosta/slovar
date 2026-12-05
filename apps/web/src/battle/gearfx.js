// Умения вещей Акта 2 в бою: супер-удар оружия, рост Клинка Владыки Слова, залпы и шар-щит питомцев, починка
// нано-брони, ярость, Мудрость Сфинкса, контрудар крыльев, наборы миров (Мираж, Лиана). Правила без DOM —
// progress/superrules.js, данные вещей — content/worlditems.js, эффекты — battle/superfx.js. round.js зовёт хуки
// отсюда одной строкой в нужных местах.
import { $, replay } from "../lib/dom.js";
import "./gearfx.css";
import { ITEM } from "../content/items.js";
import { WORDBLADE, wordbladeStage } from "../content/worlditems.js";
import { shownDmg } from "../content/rules.ts";
import { P } from "../state/profile.ts";
import { noiseSweep, sfx } from "../audio/sfx.js";
import { gear } from "../progress/gear.js";
import {
  RAGE_MUL,
  SUPER_NAME,
  every,
  raging,
  superExtra,
  superKeeps,
  superStep,
  volleyDmg,
} from "../progress/superrules.js";
import { bossCv, drawFighters, renderHUD } from "./hud.js";
import { healFx, pop } from "./effects.js";
import { ballFx, counterFx, droneBlast, superFx, volleyFx } from "./superfx.js";
import { G } from "./run.js";
import { later } from "./round.js";

/** Удар по боссу через ms: урон уже снят с G.hp, полоска падает в момент попадания. */
function strikeAt(ms, dmg, text, cls = "crit", left = "60%") {
  G.hp = Math.max(0, G.hp - dmg);
  G.score += dmg;
  G.hpLag = (G.hpLag || 0) + dmg;
  later(() => {
    pop(`${text} -${shownDmg(dmg)}`, cls, left);
    replay(bossCv, "hit");
    G.hpLag = Math.max(0, G.hpLag - dmg);
    renderHUD();
  }, ms);
}

/** Множитель урона героя: ярость брони на 1–2 сердцах (видно надписью). */
export function rageMul(g) {
  if (!raging(g, G.hearts)) return 1;
  if (!G.rageShown) {
    G.rageShown = true;
    later(() => pop("ЯРОСТЬ! x1.5", "crit", "22%"), 200);
  }
  return RAGE_MUL;
}

/**
 * Верный ответ: супер-удар, Клинок растёт, залп питомца, шар-щит, починка. heroPart — доля героя (с критом),
 * heroBase — удар героя без крита (от него залп совы, как у дрона), delay/petHit — когда ударили герой и питомец.
 * Возвращает, до какого момента (мс) идут эффекты: дальше следующий вопрос.
 */
export function gearOnCorrect({ g, e, heroPart, heroBase, blocked, delay, petHit }) {
  let end = 0;
  const fight = G.kind !== "task" && !blocked;
  // Клинок Владыки Слова растёт от верных ответов с ним (не в песочнице разработчика)
  if (ITEM[P.equip.weapon]?.grow && !G.sandbox) {
    const was = wordbladeStage(P.wordblade);
    P.wordblade = (P.wordblade || 0) + 1;
    const now = wordbladeStage(P.wordblade);
    if (now > was)
      later(() => {
        pop(`Клинок растёт! ${now}/${WORDBLADE.steps}`, "crit", "22%");
        sfx.level();
        drawFighters();
      }, delay + 500);
  }
  // супер-удар: шкала копится, полная срабатывает сама на верном ответе
  if (g.super) {
    const st = superStep(G.super || 0, g.superNeed, !!G.type);
    if (st.fire && !fight) {
      // по щиту панциря или в задании супер не тратится
    } else {
      // шкала только что заполнилась: видно и слышно, что следующий верный ответ — супер
      if (!st.fire && st.pts >= g.superNeed && (G.super || 0) < g.superNeed)
        later(() => {
          pop("СУПЕР готов!", "crit super", "22%");
          sfx.superCharge(500);
        }, delay + 350);
      G.super = st.pts;
      if (st.fire) {
        const extra = Math.max(1, superExtra(heroPart));
        const at = delay + 120;
        later(() => {
          pop(`СУПЕР «${SUPER_NAME[g.super] || "Удар"}»!`, "crit super", "40%");
          const t = superFx(g.super, e);
          G.timers.push(setTimeout(() => renderHUD(), t));
        }, at);
        // момент попадания супера: время эффекта известно только при запуске, берём с запасом
        strikeAt(at + SUPER_HIT[g.super], extra, "СУПЕР");
        end = Math.max(end, at + SUPER_HIT[g.super] + 500);
      }
    }
  }
  // залп питомца (Змейка — тройной укус, Робо-сова — лазер)
  if (g.volley && fight && G.hp > 0) {
    G.volleyN = (G.volleyN || 0) + 1;
    if (every(G.volleyN, g.volley.n)) {
      const dd = volleyDmg(g.volley, g, heroBase, G.type ? 1.5 : 1),
        at = petHit + 260;
      later(() => volleyFx(g.volley.of), at);
      strikeAt(at + 200, dd, g.volley.say.replace("!", ""));
      end = Math.max(end, at + 700);
    }
  }
  // броненосец: каждый 7-й верный — шар-щит от одной ошибки
  if (g.ball7) {
    G.ballN = (G.ballN || 0) + 1;
    if (every(G.ballN, 7)) {
      G.shieldLeft++;
      later(() => {
        pop("Шар-щит!", "shield", "22%");
        ballFx();
        renderHUD();
      }, petHit + 300);
    }
  }
  // нано-броня: каждый 10-й верный чинит сердце
  if (g.heal10) {
    G.heal10N = (G.heal10N || 0) + 1;
    if (every(G.heal10N, 10) && G.hearts < g.maxH) {
      G.hearts++;
      later(() => {
        pop("Нано-починка! +1", "heal", "22%");
        sfx.heal();
        healFx();
      }, 650);
    }
  }
  return end;
}
/** Когда супер-удар долетает до босса (мс от старта эффекта, как вернёт superFx). */
const SUPER_HIT = { samum: 520, thorns: 700, crystal: 650, chain: 420, smite: 650, starfall: 800, word: 800 };

/** Набор «Пустыня» из 5: первая ошибка в бою с боссом — мираж, босс промахивается. */
export function mirageSaves(g) {
  if (!g.mirage || G.mirageUsed) return false;
  G.mirageUsed = true;
  return true;
}
/** Набор «Джунгли» из 5: первая ошибка в бою с боссом не сбрасывает серию. */
export function lianaSaves(g) {
  if (!g.liana || G.lianaUsed || !G.streak) return false;
  G.lianaUsed = true;
  G.lianaQ = G.q; // эта ошибка спасена: шкала супер-удара тоже цела (gearOnMiss)
  later(() => pop("Лиана держит серию!", "heal", "22%"), 700);
  return true;
}
/** Начало боя с боссом: наборы миров срабатывают заново, ярость показывается заново. */
export function gearBossStart() {
  // Каска с фонарём: пятно «Фонарика» (мир 3) в полтора раза шире — gearfx.css, body.lamp
  document.body.classList.toggle("lamp", !!gear().lamp);
  G.mirageUsed = false;
  G.lianaUsed = false;
  G.lianaQ = -1;
  G.superLag = null;
  G.rageShown = false;
}

/** Ошибка: шкала супер-удара гаснет, Мудрость Сфинкса (+с на следующее слово), контрудар крыльев на уклоне. */
export function gearOnMiss(g, e, outcome, hitAt) {
  // удар дошёл до героя — шкала супер-удара трескается и обнуляется; спасённая ошибка (щит, уклон, Мираж, Лиана) — нет
  if (g.super && (G.super || 0) > 0 && !superKeeps(outcome, G.lianaQ === G.q)) {
    G.superLag = G.super; // полоска гаснет, когда удар долетел (renderHUD)
    G.super = 0;
    later(() => {
      G.superLag = null;
      const bar = $("hero-super");
      bar.classList.add("cracked"); // трещина видна, пока полоска гаснет
      replay(bar, "crack");
      later(() => bar.classList.remove("cracked", "crack"), 900);
      noiseSweep(1800, 300, 0.22, 0.05, 2);
      renderHUD();
    }, hitAt);
  }
  if (g.wisdom) {
    G.wisdomQ = G.q + 1;
    later(() => pop(`Мудрость Сфинкса: +${g.wisdom} с`, "heal", "22%"), hitAt + 450);
  }
  if (g.counter && outcome === "dodge" && G.hp > 1 && G.kind !== "task") {
    const dd = g.dmg - g.petDmg;
    const t = hitAt + 200;
    later(() => counterFx(e.word), t);
    G.hp = Math.max(1, G.hp - dd);
    G.score += dd;
    G.hpLag = (G.hpLag || 0) + dd;
    later(() => {
      pop(`Контрудар! -${shownDmg(dd)}`, "crit", "60%");
      replay(bossCv, "hit");
      G.hpLag = Math.max(0, G.hpLag - dd);
      renderHUD();
    }, t + 760);
  }
}
/** Сколько секунд добавить к текущему слову (Мудрость Сфинкса после ошибки). */
export const wisdomTime = (g) => (g.wisdom && G.wisdomQ === G.q ? g.wisdom : 0);

/** Воскрешение крыльями: сколько сердец вернуть; крылья-дроны ещё и взрывают босса. */
export function reviveWith(g) {
  if (!g.reviveFull) return 3;
  later(droneBlast, 300);
  return g.maxH;
}
