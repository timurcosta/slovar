// Развитие в бою: питомец растёт от верных ответов (превращение и ульта — battle/petult.js), яйца греются,
// Кактусёнок колется, супер-лай кибер-набора.
// Здесь только то, что видно в бою; вылупление и рост на главной — ui/screens/eggs.js.
import { replay } from "../lib/dom.js";
import { ITEM } from "../content/items.js";
import { EGG_OF, petStage } from "../content/pets.js";
import { shownDmg } from "../content/rules.ts";
import { P } from "../state/profile.ts";
import { gear } from "../progress/gear.js";
import { sfx } from "../audio/sfx.js";
import { bossCv, renderHUD } from "./hud.js";
import { petPrick, pop } from "./effects.js";
import { G } from "./run.js";
import { later } from "./round.js";
import { evolveInBattle, ultBossStart, ultOnCorrect } from "./petult.js";

/** Сколько слов в начале боя робо-питомец отгоняет подлянки лаем (кибер-набор из 4 вещей). */
const BARK_WORDS = 3;

/** Начало боя с боссом: супер-лай сторожит первые слова. */
export function growBossStart() {
  ultBossStart(); // ульта питомца заряжается заново (battle/petult.js)
  G.bark = gear().bark && G.boss.ab.length && !G.boss.duel ? BARK_WORDS - 1 : 0;
  if (G.bark) G.guard = true; // первое слово без подлянок, следующие — в barkNext
}
/** Следующее слово тоже под защитой лая (после верного ответа или ошибки). */
function barkNext(at) {
  if (!(G.bark > 0)) return;
  G.bark--;
  G.guard = true;
  later(() => pop("Гав! Без подлянок!", "pet", "14%"), at);
}

/**
 * Верный ответ: опыт питомцу, тепло яйцам, лай, заряд ульты. at — когда питомец ударил (мс от ответа).
 * Возвращает, когда кончится сцена превращения питомца (мс от ответа; 0 — сцены нет): следующее слово — после неё.
 */
export function growOnCorrect(at) {
  const pet = P.equip.pet;
  let end = 0;
  if (ITEM[pet]?.dmgPlus) {
    P.petXp = P.petXp || {};
    const was = petStage(P.petXp[pet]);
    P.petXp[pet] = (P.petXp[pet] || 0) + 1;
    const now = petStage(P.petXp[pet]);
    if (now > was) end = evolveInBattle(pet, was, now, at); // сцена превращения (battle/petult.js)
  }
  ultOnCorrect(end || at);
  P.eggs = P.eggs || {};
  for (const id of Object.keys(P.eggs)) {
    const e = EGG_OF[id],
      was = P.eggs[id];
    if (!e || was >= e.need) continue;
    P.eggs[id] = was + 1;
    // трещина на каждой трети пути; последняя — яйцо вылупится на главной
    const third = (n) => Math.floor((n * 3) / e.need);
    if (P.eggs[id] >= e.need) later(() => (pop("Яйцо треснуло!", "heal", "22%"), sfx.pop()), at + 1000);
    else if (third(P.eggs[id]) > third(was)) later(() => pop("Яйцо шевелится!", "heal", "22%"), at + 1000);
  }
  barkNext(at + 250);
  return end;
}

/** Ошибка: outcome — чем кончился удар босса (hit, block, dodge), hitAt — когда он долетел. */
export function growOnMiss(outcome, hitAt) {
  barkNext(hitAt + 300);
  const g = gear();
  if (!g.prick || outcome !== "hit" || !(G.hp > 0) || G.kind === "task") return;
  G.hp = Math.max(1, G.hp - g.prick);
  later(() => {
    petPrick();
    later(() => {
      pop(`Колючки! -${shownDmg(g.prick)}`, "pet", "62%");
      replay(bossCv, "hit");
      renderHUD();
    }, 240);
  }, hitAt + 200);
}
