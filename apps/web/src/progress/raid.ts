// Арена на устройстве: босс недели (что прислал сервер в /me + свои новые удары) и награда за прошлую неделю.
// Сервер присылает босса недели только участнику Арены (учитель включил её в кабинете): нет sb_raid — Арена
// закрыта, удары не копятся. Свои удары — в P.raid, уходят обычной синхронизацией. Правила — raidrules.ts.
import type { MeRaid } from "@repetitor/shared";
import { LS } from "../state/storage.ts";
import { P, save } from "../state/profile.ts";
import { addCoins, grantChest } from "./rewards.js";
import { RAID_CHEST, RAID_COINS, addHit, hitsIn, liveHits, weekOf } from "./raidrules.ts";

export const RAID_KEY = "sb_raid";
/** Одноклассники для дуэлей с сервера и когда пришли (net/arena.ts). */
export const ARENA_KEY = "sb_arena";
/** Неделя, когда уже сказали «босс недели побеждён общими силами». */
const WON_KEY = "sb_raid_won";

const drop = (k: string) => {
  try {
    localStorage.removeItem(k);
  } catch (e) {}
};
const linked = () => !!LS.get<string | null>("sb_token", null);

/** Босс недели, как его прислал сервер; null — Арена закрыта (гость, не участник, старый сервер). */
export const raidState = (): MeRaid | null => (linked() ? LS.get<MeRaid | null>(RAID_KEY, null) : null);
/** Ученик участвует в Арене (учитель включил). */
export const arenaOn = (): boolean => !!raidState();

/** Босс недели на экране: удары всех (с моими новыми), мой вклад, таблица. null — Арена закрыта. */
export function raidNow(nowMs = Date.now()) {
  const r = raidState();
  if (!r) return null;
  const fresh = r.wk === weekOf(nowMs).wk; // в понедельник до ответа сервера — неделя прошлая
  const local = hitsIn(P, r.wk),
    hits = liveHits(r.hits, r.mine, local),
    mine = Math.max(r.mine, local); // играл и на другом устройстве — сервер знает больше
  const top = r.top.map((t) => (t.me ? { ...t, hits: Math.max(t.hits, mine) } : t));
  if (mine > 0 && !top.some((t) => t.me)) top.push({ name: P.name || "Я", hits: mine, me: true });
  top.sort((a, b) => b.hits - a.hits);
  return { ...r, fresh, hits, mine, top, left: Math.max(0, r.hp - hits), won: hits >= r.hp };
}

/** Верный ответ в любом бою (кроме песочницы): удар по боссу недели. Сохранение — у боя (resolve). */
export function raidHit(nowMs = Date.now()) {
  const r = raidState();
  if (!r) return;
  addHit(P, nowMs);
  const now = raidNow(nowMs);
  // босс недели пал общими силами прямо сейчас — один раз за неделю тост (ui/screens/arena.js)
  if (now && now.fresh && now.won && LS.get(WON_KEY, "") !== r.wk) {
    LS.set(WON_KEY, r.wk);
    document.dispatchEvent(new CustomEvent("raidwon"));
  }
}

/**
 * Ответ /me: запомнить босса недели и, если прошлую неделю закрыли общими силами, выдать награду — один раз
 * (P.raidPaid). Не победили — без наказания, просто скажем. Нет raid — Арена закрыта (учитель выключил).
 */
export function raidFromServer(raid: MeRaid | undefined) {
  if (!raid) {
    drop(RAID_KEY);
    drop(ARENA_KEY);
    document.dispatchEvent(new CustomEvent("raidupdate"));
    return;
  }
  LS.set(RAID_KEY, raid);
  const lw = raid.lastWeek;
  if (lw && lw.mine > 0 && P.raidPaid !== lw.wk) {
    P.raidPaid = lw.wk;
    let detail: { won: boolean; coins?: number; chest?: number; item?: string | null } = { won: lw.won };
    if (lw.won) {
      const coins = addCoins(RAID_COINS, false),
        chest = grantChest(RAID_CHEST, null);
      detail = { won: true, coins, chest: chest.coins, item: chest.item?.name ?? null };
    }
    save();
    document.dispatchEvent(new CustomEvent("raidpaid", { detail }));
  }
  // пока не заходил, одноклассники уже добили босса недели — тоже скажем, один раз
  if (raid.hits >= raid.hp && raid.wk === weekOf(Date.now()).wk && LS.get(WON_KEY, "") !== raid.wk) {
    LS.set(WON_KEY, raid.wk);
    document.dispatchEvent(new CustomEvent("raidwon"));
  }
  document.dispatchEvent(new CustomEvent("raidupdate"));
}

/** Вышел или код сменили: Арена этого ученика с устройства уходит. */
export function raidForget() {
  drop(RAID_KEY);
  drop(ARENA_KEY);
  drop(WON_KEY);
}
