// Наборы слов для боя: по классам, слова учителя, работа над ошибками, новые слова, темы (topics/index.ts).
import { W12, W34 } from "./lists.js";
import { parseEntry, parseList, splitEntries } from "./parse.ts";
import { buildQueue, errorWords } from "./schedule.ts";
import { TOPIC, TOPIC_WORDS, withTopics } from "../index.ts";
import { isLearned } from "../../content/rules.ts";
import { stats } from "../../state/stats.ts";
import { LS } from "../../state/storage.ts";
import { settings } from "../../state/settings.ts";
import { G } from "../../battle/run.js";

export const PA = parseList(W12),
  PB = parseList(W34),
  PAB = PA.concat(PB);
export let customRaw = LS.get("sb_custom", "");
export function setCustomRaw(v) {
  customRaw = v;
}
export const customPool = () => splitEntries(customRaw).map(parseEntry).filter(Boolean);
export function poolFor(b) {
  if (b.pool === "train" && G && G.trainPool) return G.trainPool;
  // темы от репетитора (settings.topics): их слова вперемешку со словарными или вместо них
  return withTopics(dictPool(b), settings.topics);
}
function dictPool(b) {
  if (settings.words === "custom") {
    const c = customPool();
    if (c.length) return c;
  }
  if (settings.words === "a") return PA;
  if (settings.words === "b") return PB;
  if (settings.words === "ab") return PAB;
  return b.pool === "a" ? PA : b.pool === "b" ? PB : PAB;
}
// работа над ошибками: недавние и частые ошибки (errorWords в schedule.ts)
export function errWords() {
  // слова тем — всегда: тренировка по теме открыта и без репетитора, её ошибки тоже нужно исправлять
  return errorWords(PAB.concat(settings.words === "custom" ? customPool() : [], TOPIC_WORDS), stats, Date.now());
}
export function newWords() {
  const base =
    settings.words === "custom" && customPool().length
      ? customPool()
      : settings.words === "a"
        ? PA
        : settings.words === "b"
          ? PB
          : PAB;
  return withTopics(base, settings.topics).filter((e) => !stats[e.word]);
}
/**
 * Тренировка по теме: 20 слов в порядке боя (пора повторить, 3–5 новых, знакомые) — как в кампании,
 * только из одной темы. freshLeft — сколько новых слов ещё можно сегодня (лимит учителя).
 */
export const topicTrainPool = (id, freshLeft) =>
  buildQueue(TOPIC[id].list, stats, Date.now(), { random: Math.random, freshLeft }).slice(0, 20);
/** Тема для ребёнка: выучено, с ошибками, всего. */
export function topicProgress(id) {
  const list = TOPIC[id].list;
  return {
    learned: list.filter((e) => stats[e.word] && isLearned(stats[e.word])).length,
    errors: errorWords(list, stats, Date.now()).length,
    total: list.length,
  };
}
