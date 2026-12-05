// Арена без DOM и профиля: неделя по Москве, удары по боссу недели, жизни босса, правила дуэли с призраком.
// Нужна игре и кабинету. Неделя и босс недели считаются так же на сервере (apps/api/src/raid.ts) — правишь
// здесь, правь и там.
import type { Profile, Student } from "@repetitor/shared";

/** Жизней босса недели на участника, игравшего за 14 дней; меньше RAID_MIN не бывает. */
export const RAID_PER_KID = 150;
export const RAID_MIN = 300;
const ACTIVE_DAYS = 14;
/** Награда за босса недели, побеждённого общими силами (каждому, кто ударил хоть раз): монеты и сундук 3. */
export const RAID_COINS = 200;
export const RAID_CHEST = 3;

/** Дуэль: монет за победу (× множитель сложности слов), наградных дуэлей в день. */
export const DUEL_COINS = 40;
export const DUEL_DAY_MAX = 3;
/** Секунд на слово в дуэли (полоска атаки призрака; «Пишу сам» — дольше, как в обычном бою). */
export const DUEL_TIME = 8;
/** Сколько верных ответов нужно на призрака: не меньше и не больше (жизни — по уровню призрака, как у кампании). */
export const DUEL_HITS_MIN = 6;
export const DUEL_HITS_MAX = 14;
/** Помнить одноклассников с сервера (мс): сеть дёргаем только при открытии Арены. */
export const ARENA_TTL = 10 * 60_000;

const DAY = 86_400_000;
const MSK = 3 * 3_600_000;
const EPOCH_MONDAY = Date.UTC(2024, 0, 1);

export interface Week {
  wk: string;
  seq: number;
  start: number;
}
/** ISO-неделя по Москве (UTC+3): «2026-W49», номер по счёту с 2024 года и начало (понедельник 00:00 МСК). */
export function weekOf(ms: number): Week {
  const d = new Date(ms + MSK),
    wd = (d.getUTCDay() + 6) % 7;
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - wd * DAY;
  const year = new Date(monday + 3 * DAY).getUTCFullYear();
  const jan4 = Date.UTC(year, 0, 4),
    w1 = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY;
  const n = 1 + Math.round((monday - w1) / (7 * DAY));
  return {
    wk: `${year}-W${String(n).padStart(2, "0")}`,
    seq: Math.round((monday - EPOCH_MONDAY) / (7 * DAY)),
    start: monday - MSK,
  };
}
const mskDate = (ms: number) => new Date(ms + MSK).toISOString().slice(0, 10);

/** Удары ученика на неделе wk (его Profile.raid этой недели или прошлой). */
export function hitsIn(p: Pick<Profile, "raid"> | null | undefined, wk: string): number {
  const r = p?.raid;
  if (!r || typeof r !== "object") return 0;
  const n = r.wk === wk ? r.hits : r.last?.wk === wk ? r.last.hits : 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Верный ответ: удар по боссу недели. Новая неделя — счёт заново, прошлая остаётся в last (по ней сервер
 * решает, победили ли). Меняет p.raid, сохранение — у вызывающего.
 */
export function addHit(p: Pick<Profile, "raid">, nowMs: number): void {
  const wk = weekOf(nowMs).wk,
    r = p.raid;
  if (!r || r.wk !== wk) p.raid = { wk, hits: 0, ...(r && r.hits > 0 ? { last: { wk: r.wk, hits: r.hits } } : {}) };
  p.raid!.hits++;
}

function playedBefore(p: Profile | null | undefined, ms: number): boolean {
  if (!p?.dlog || typeof p.dlog !== "object") return false;
  const from = mskDate(ms - ACTIVE_DAYS * DAY),
    to = mskDate(ms - 1);
  return Object.entries(p.dlog).some(([day, d]) => day >= from && day <= to && (d?.r ?? 0) + (d?.x ?? 0) > 0);
}

/** Босс недели глазами кабинета: жизни, удары всех участников и кто бьёт больше всех. */
export function raidOfClass(list: Pick<Student, "name" | "settings" | "profile">[], nowMs: number) {
  const kids = list.filter((s) => s.settings?.social === true),
    w = weekOf(nowMs);
  const active = kids.filter((s) => hitsIn(s.profile, w.wk) > 0 || playedBefore(s.profile, w.start)).length;
  const rows = kids
    .map((s) => ({ name: s.name, hits: hitsIn(s.profile, w.wk) }))
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.name.localeCompare(b.name, "ru"));
  return {
    wk: w.wk,
    kids: kids.length,
    hp: Math.max(RAID_MIN, RAID_PER_KID * active),
    hits: rows.reduce((s, r) => s + r.hits, 0),
    top: rows,
  };
}

/** Удары на экране: остальные (как знает сервер) + свои на устройстве. */
export const liveHits = (serverHits: number, serverMine: number, localMine: number) =>
  Math.max(0, serverHits - serverMine) + Math.max(serverMine, localMine);

/**
 * Жизни призрака: как у босса кампании по ступени, близкой к его уровню (уровень 50 ≈ ступень 27,
 * жизни 90 + 20·ступень), но от DUEL_HITS_MIN до DUEL_HITS_MAX верных ответов героя: призрак ветерана не бьётся
 * часами, а призрак новичка — не в два удара.
 */
export function duelHp(ghostLvl: number, heroDmg: number): number {
  const step = Math.min(27, Math.round(Math.max(1, ghostLvl) * 0.54)),
    hp = 90 + 20 * step;
  return Math.round(Math.min(Math.max(hp, DUEL_HITS_MIN * heroDmg), DUEL_HITS_MAX * heroDmg));
}
/** Меткость призрака в бою: как у героя одноклассника, но не идеальный и не беспомощный. */
export const ghostAcc = (acc: number) => Math.min(0.95, Math.max(0.4, Number.isFinite(acc) ? acc : 0.75));
/**
 * Когда призрак «отвечает» на слово — доля полоски атаки (0.35…0.9): ответил раньше — призрак не успел;
 * думал дольше — призрак бьёт, если ответил верно (с вероятностью меткости).
 */
export const ghostAt = (r: number) => 0.35 + 0.55 * r;

/** Наградные дуэли сегодня: сколько уже было (новый день — с нуля). */
export const duelsToday = (d: Profile["duels"], day: string) => (d && d.day === day ? d.n : 0);
/**
 * Победа над призраком id: считается победа, и, пока за день их меньше DUEL_DAY_MAX, — монеты.
 * Возвращает новое значение Profile.duels и платить ли. Побед помним не больше чем над 40 призраками.
 */
export function duelWin(
  d: Profile["duels"],
  day: string,
  id: string,
): { duels: NonNullable<Profile["duels"]>; paid: boolean } {
  const n = duelsToday(d, day),
    w = { ...(d?.w || {}) };
  w[id] = (w[id] || 0) + 1;
  const ids = Object.keys(w);
  if (ids.length > 40) delete w[ids[0]];
  const paid = n < DUEL_DAY_MAX;
  return { duels: { day, n: paid ? n + 1 : n, w }, paid };
}
