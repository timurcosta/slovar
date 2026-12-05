// Арена: босс недели и одноклассники для дуэлей. Чистые функции над списком учеников — без базы и HTTP.
// Участвует только тот, кому учитель включил Арену (TutorSettings.social): ученики могут не знать друг друга.
// Наружу уходят только имя (как задал учитель), уровень, герой, меткость и удары по боссу недели.
// Неделя и удары считаются так же в игре и кабинете (apps/web/src/progress/raidrules.ts) — правишь здесь, правь и там.
import { createHmac } from "node:crypto";
import type { ArenaKid, MeRaid, Profile, RaidTop } from "@repetitor/shared";
import type { StudentRecord } from "./store/types.ts";

/** Жизней босса недели на участника, игравшего за 14 дней; меньше RAID_MIN не бывает. */
export const RAID_PER_KID = 150;
export const RAID_MIN = 300;
/** Сколько дней до начала недели ученик считается «играющим». */
export const RAID_ACTIVE_DAYS = 14;
const DAY = 86_400_000;
const MSK = 3 * 3_600_000;
// понедельник 1 января 2024 по Москве: от него считается номер недели (MeRaid.boss)
const EPOCH_MONDAY = Date.UTC(2024, 0, 1);

export interface Week {
  /** «2026-W49». */
  wk: string;
  /** Номер недели по счёту с 2024 года. */
  seq: number;
  /** Начало недели (понедельник 00:00 по Москве), мс UTC. */
  start: number;
}

/** ISO-неделя по Москве (UTC+3), в которую попадает момент ms. */
export function weekOf(ms: number): Week {
  const d = new Date(ms + MSK),
    wd = (d.getUTCDay() + 6) % 7; // понедельник — 0
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - wd * DAY;
  const year = new Date(monday + 3 * DAY).getUTCFullYear(); // год недели — год её четверга
  const jan4 = Date.UTC(year, 0, 4),
    w1 = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY;
  const n = 1 + Math.round((monday - w1) / (7 * DAY));
  return {
    wk: `${year}-W${String(n).padStart(2, "0")}`,
    seq: Math.round((monday - EPOCH_MONDAY) / (7 * DAY)),
    start: monday - MSK,
  };
}
/** Дата по Москве «ГГГГ-ММ-ДД» (ключи P.dlog — даты устройства, у учеников это Москва). */
const mskDate = (ms: number) => new Date(ms + MSK).toISOString().slice(0, 10);

/** Удары ученика на неделе wk: Profile.raid этой недели или прошлой (raid.last). */
export function hitsIn(p: Profile | null | undefined, wk: string): number {
  const r = p?.raid;
  if (!r || typeof r !== "object") return 0;
  const n = r.wk === wk ? r.hits : r.last?.wk === wk ? r.last.hits : 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
/** Играл в последние RAID_ACTIVE_DAYS дней до момента ms (по итогам дней P.dlog). */
function playedBefore(p: Profile | null | undefined, ms: number): boolean {
  if (!p?.dlog || typeof p.dlog !== "object") return false;
  const from = mskDate(ms - RAID_ACTIVE_DAYS * DAY),
    to = mskDate(ms - 1);
  return Object.entries(p.dlog).some(([day, d]) => day >= from && day <= to && (d?.r ?? 0) + (d?.x ?? 0) > 0);
}
export const isSocial = (r: StudentRecord) => r.settings?.social === true;

/** Жизни босса недели: участники, игравшие за 14 дней до начала недели или уже ударившие на ней. */
export function raidHp(list: StudentRecord[], w: Week): number {
  const active = list.filter((r) => hitsIn(r.profile, w.wk) > 0 || playedBefore(r.profile, w.start)).length;
  return Math.max(RAID_MIN, RAID_PER_KID * active);
}

/** Босс недели для ученика me (участника); list — все ученики, участники отбираются здесь. */
export function raidFor(list: StudentRecord[], me: StudentRecord, nowMs: number): MeRaid {
  const kids = list.filter(isSocial),
    w = weekOf(nowMs),
    prev = weekOf(w.start - 1);
  const top: RaidTop[] = kids
    .map((r) => ({ name: r.name, hits: hitsIn(r.profile, w.wk), ...(r.id === me.id ? { me: true } : {}) }))
    .filter((t) => t.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.name.localeCompare(b.name, "ru"))
    .slice(0, 10);
  const total = kids.reduce((s, r) => s + hitsIn(r.profile, w.wk), 0);
  const lastTotal = kids.reduce((s, r) => s + hitsIn(r.profile, prev.wk), 0);
  return {
    wk: w.wk,
    boss: w.seq,
    hp: raidHp(kids, w),
    hits: total,
    mine: hitsIn(me.profile, w.wk),
    top,
    ...(lastTotal > 0
      ? { lastWeek: { wk: prev.wk, won: lastTotal >= raidHp(kids, prev), mine: hitsIn(me.profile, prev.wk) } }
      : {}),
  };
}

// уровень — как в игре (apps/web/src/progress/levels.ts): lvlXP(n) = 50·n·(n−1) + n³, максимум 50
const lvlXP = (n: number) => 50 * n * (n - 1) + n * n * n;
export function levelOf(xp: number): number {
  let l = 1;
  while (l < 50 && xp >= lvlXP(l + 1)) l++;
  return l;
}

/** Меткость за 14 дней по итогам дней; мало ответов — по статистике слов; совсем нет — 0.75. */
export function accuracyOf(r: StudentRecord, nowMs: number): number {
  const from = mskDate(nowMs - RAID_ACTIVE_DAYS * DAY);
  let right = 0,
    wrong = 0;
  for (const [day, d] of Object.entries(r.profile?.dlog ?? {}))
    if (day >= from) {
      right += d?.r ?? 0;
      wrong += d?.x ?? 0;
    }
  if (right + wrong < 10) {
    right = wrong = 0;
    for (const s of Object.values(r.stats ?? {})) {
      right += s?.right ?? 0;
      wrong += s?.wrong ?? 0;
    }
  }
  return right + wrong >= 10 ? Math.round((right / (right + wrong)) * 100) / 100 : 0.75;
}

/** Отпечаток ученика для игры: не настоящий id записи, но всегда один и тот же. */
export const ghostId = (secret: string, id: string) =>
  createHmac("sha256", secret)
    .update("arena:" + id)
    .digest("hex")
    .slice(0, 12);

/** Одноклассники-участники для дуэлей (кроме самого ученика и тех, кто ещё не входил). Ничего лишнего. */
export function arenaFor(list: StudentRecord[], me: StudentRecord, nowMs: number, secret: string): ArenaKid[] {
  return list
    .filter((r) => isSocial(r) && r.id !== me.id && r.profile && r.profile.equip)
    .map((r) => {
      const p = r.profile!;
      const kid: ArenaKid = {
        id: ghostId(secret, r.id),
        name: r.name,
        lvl: levelOf(p.xp || 0),
        equip: { ...p.equip },
        acc: accuracyOf(r, nowMs),
      };
      if (p.look) kid.look = { ...p.look };
      const pet = p.petXp?.[p.equip.pet];
      if (pet) kid.pet = pet;
      if (p.wordblade) kid.blade = p.wordblade;
      const wp = p.wpXp?.[p.equip.weapon];
      if (wp) kid.wp = wp;
      return kid;
    })
    .sort((a, b) => b.lvl - a.lvl || a.name.localeCompare(b.name, "ru"));
}
