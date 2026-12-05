// Одноклассники для дуэлей с призраками: GET /api/me/arena — только при открытии экрана «Арена», ответ помним
// ARENA_TTL (10 минут): бесплатный уровень облака, лишних запросов не делаем.
import type { ArenaKid, ArenaResponse } from "@repetitor/shared";
import { HttpError, request } from "./http.ts";
import { LS } from "../state/storage.ts";
import { ARENA_KEY, raidFromServer } from "../progress/raid.ts";
import { ARENA_TTL } from "../progress/raidrules.ts";

export type ArenaResult = { kids: ArenaKid[]; cached: boolean } | { error: "off" | "offline" };

/** Одноклассники-участники: из памяти, если спрашивали меньше 10 минут назад, иначе с сервера. */
export async function loadArena(nowMs = Date.now()): Promise<ArenaResult> {
  const token = LS.get<string | null>("sb_token", null);
  if (!token) return { error: "off" };
  const cache = LS.get<{ at: number; kids: ArenaKid[] } | null>(ARENA_KEY, null);
  if (cache && nowMs >= cache.at && nowMs - cache.at < ARENA_TTL) return { kids: cache.kids, cached: true };
  try {
    const r = await request<ArenaResponse>("GET", "/me/arena", { token });
    LS.set(ARENA_KEY, { at: nowMs, kids: r.kids });
    return { kids: r.kids, cached: false };
  } catch (e) {
    // учитель выключил Арену: босса недели тоже больше не показываем
    if (e instanceof HttpError && e.status === 403) {
      raidFromServer(undefined);
      return { error: "off" };
    }
    // без сети — что помним, даже старое
    return cache ? { kids: cache.kids, cached: true } : { error: "offline" };
  }
}
