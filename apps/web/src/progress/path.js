// Путь героя в игре: очки за верные ответы в бою, смена месяца с автовыдачей, награды ступеней.
// Правила без DOM — progress/pathrules.ts; экран — ui/screens/path.js.
import { ITEM } from "../content/items.js";
import { plural } from "../lib/text.js";
import { P, save } from "../state/profile.ts";
import { addCoins, grantChest } from "./rewards.js";
import { checkAch } from "./achievements.js";
import {
  MONTHS,
  PATH_STEPS,
  claimable,
  freshPath,
  monthKey,
  monthNum,
  pathPoints,
  pathStep,
  rollPath,
  stepReward,
} from "./pathrules.ts";
import { sfx } from "../audio/sfx.js";
import { G } from "../battle/run.js";
import { toast } from "../ui/toast.js";

export const curMonth = () => monthKey(new Date());
/** Сообщение об автовыдаче прошлого месяца: покажет главная (pathNews), когда ребёнок её увидит. */
let news = "";
/** Забрать сообщение об автовыдаче (одно на смену месяца). */
export function pathNews() {
  const t = news;
  news = "";
  return t;
}

/**
 * Путь этого месяца. В новом месяце путь начинается заново, а пройденные, но не забранные ступени
 * прошлого месяца выдаются сами (одним тостом).
 */
export function ensurePath() {
  if (!P.path) P.path = freshPath();
  const m = curMonth();
  if (P.path.m === m) return P.path;
  const { path, left, old } = rollPath(P.path, m);
  P.path = path; // сразу: повторный вызов из выдачи наград ничего не выдаст второй раз
  save();
  if (left.length) {
    let coins = 0;
    const got = [];
    for (const n of left) {
      const r = grantStep(n, old);
      coins += r.coins;
      if (r.item) got.push(r.item.name);
    }
    news = `Путь героя за ${MONTHS[monthNum(old) - 1].toLowerCase()}: награды пришли сами! +${coins} ${plural(coins, ["монета", "монеты", "монет"])}${got.length ? `, ${got.join(", ")}` : ""}`;
  }
  return P.path;
}

/** Выдать награду ступени n месяца m. Возвращает {kind, coins, tier?, item?}. */
function grantStep(n, m) {
  const r = stepReward(n, m);
  if (r.kind === "coins") return { kind: "coins", coins: addCoins(r.coins, false) };
  if (r.kind === "chest") {
    const c = grantChest(r.tier, null);
    return { kind: "chest", tier: r.tier, coins: c.coins, item: c.item };
  }
  const it = ITEM[r.id];
  if (it && !P.owned[it.id]) P.owned[it.id] = 1;
  save();
  return { kind: "item", coins: 0, item: it };
}

/** Забрать награду ступени n этого месяца (только пройденной и ещё не забранной). */
export function claimStep(n) {
  const p = ensurePath();
  if (!claimable(p).includes(n)) return null;
  p.got.push(n);
  p.got.sort((a, b) => a - b);
  save();
  const r = grantStep(n, p.m);
  checkAch();
  return r;
}

/** Верный ответ в бою (не в песочнице): очки пути, тост на новой ступени. typed — «Пишу сам», очко ×2. */
export function pathOnCorrect(typed) {
  if (!G || G.sandbox) return;
  const p = ensurePath(),
    was = pathStep(p.pts);
  const n = pathNews();
  if (n) toast(n, "path");
  p.pts += pathPoints(typed);
  const now = pathStep(p.pts);
  if (now <= was) return;
  toast(now >= PATH_STEPS ? "Путь героя пройден! Забери вещь месяца" : `Путь героя: ступень ${now}!`, "path");
  sfx.pathStep();
  if (now >= PATH_STEPS) {
    P.tot.paths = (P.tot.paths || 0) + 1;
    save();
    checkAch();
  }
}
