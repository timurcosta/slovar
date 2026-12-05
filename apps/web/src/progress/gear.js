// gear(): итоговые статы героя из экипировки, прокачки и настроек.
import { ITEM } from "../content/items.js";
import { BREATH, PET_STAGES, petStage } from "../content/pets.js";
import { setBonus } from "../content/sets.js";
import { wordbladeDmg } from "../content/worlditems.js";
import { awakenDmg, awakenStar, awakenSuper } from "./awaken.js";
import { P } from "../state/profile.ts";
import { settings } from "../state/settings.ts";

export function gear(eq = P.equip) {
  const w = ITEM[eq.weapon],
    a = ITEM[eq.armor],
    h = ITEM[eq.helmet],
    b = ITEM[eq.back],
    p = ITEM[eq.pet];
  const up = P.up || {},
    sets = setBonus(eq);
  // питомец растёт от верных ответов с ним (PET_STAGES), драконий набор — огонь дважды
  // пробуждение оружия ★1–★5 (progress/awaken.js): +1 урона за звезду, на ★5 — супер-удар, если своего нет
  const wpN = P.wpXp?.[eq.weapon] || 0;
  const breath2 = sets.breath2 && !!BREATH[eq.pet],
    petDmg = p.dmgPlus ? (p.dmgPlus + PET_STAGES[petStage(P.petXp?.[eq.pet])].dmg) * (breath2 ? 2 : 1) : 0;
  return {
    dmg: (w.grow ? wordbladeDmg(P.wordblade) : w.dmg || 10) + awakenDmg(wpN) + petDmg + (up.str || 0), // вместе с питомцем
    petDmg, // доля питомца: он бьёт её сам, своей атакой
    fx: w.fx,
    fxCol: w.col,
    maxH: 5 + (a.hp || 0) + (up.hp || 0) + (settings.words === "a" ? 2 : 0) + (P.lep ? 1 : 0) + sets.hearts,
    setHearts: sets.hearts,
    spikes: a.spikes || 0,
    coinMul: (a.coinMul || 1) * (p.coinMul || 1) * (1 + 0.1 * (up.gold || 0)),
    shield: h.shield || 0,
    firstCrit: !!h.firstCrit,
    xpMul: h.xpMul || 1,
    time: (b.time || 0) + 0.5 * (up.time || 0) + (settings.words === "a" ? 1.5 : 0),
    revive: !!b.revive,
    dodge: b.dodge || 0,
    heal8: !!p.heal8,
    heal6: !!p.heal6,
    heal5: !!p.heal5,
    drone: !!p.drone,
    guard5: !!p.guard5,
    prick: p.prick || 0, // Кактусёнок колет босса, когда тот бьёт героя
    bark: sets.bark, // супер-лай кибер-набора: первые слова боя без подлянок
    breath2,
    critMult: (p.critMult || 2) + (sets.gem ? 0.5 : 0),
    critAt: sets.constel ? 2 : 3,
    // Акт 2 (content/worlditems.js, battle/gearfx.js, battle/super.js)
    super: awakenSuper(w, awakenStar(wpN)), // супер-удар оружия: шкала копится от верных ответов
    superNeed: sets.overload ? 6 : 8,
    breakAll: !!w.breakAll, // кирка разбивает оба щита панциря сразу
    volley: p.volley || null, // залп питомца каждый n-й верный ответ
    ball7: !!p.ball7, // броненосец: шар-щит каждый 7-й верный
    heal10: !!a.heal10, // нано-броня чинит сердце каждый 10-й верный
    rage: !!a.rage, // ярость героя на 1–2 сердцах
    wisdom: h.wisdom || 0, // Шлем Сфинкса: +с на слово после ошибки
    lamp: !!h.lamp, // Каска с фонарём: в темноте слово видно дольше
    counter: !!b.counter, // контрудар при уклоне
    reviveFull: b.revive === "full", // крылья-дроны: воскрешение с полными сердцами
    mirage: sets.mirage, // набор «Пустыня» 5: первая ошибка — промах босса
    liana: sets.liana, // набор «Джунгли» 5: первая ошибка не сбрасывает серию
  };
}
