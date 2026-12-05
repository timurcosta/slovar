// Правила питомцев без DOM: ульта в бою, имя питомца, какие превращения ещё не показаны.
// Облик и названия ступеней — content/petforms.js, пороги роста — PET_STAGES в content/pets.js.
import { petStage } from "./pets.js";

/** Сколько верных ответов в бою с боссом заряжают ульту. */
export const ULT_AT = 5;
/** Урон ульты по ступени питомца: множитель к его dmgPlus (малыш ульты не знает). */
export const ULT_K = [0, 5, 10];

/** Ульта в текущем бою: n — верных ответов, ready — заряжена (ждёт нажатия), used — уже была. */
export interface UltState {
  n: number;
  ready: boolean;
  used: boolean;
}
export const ultFresh = (): UltState => ({ n: 0, ready: false, used: false });

/** Есть ли у питомца ульта в этом бою: со ступени «взрослый», питомец бьёт сам, не в задании Ралины. */
export const ultAllowed = (kind: string | undefined, lv: number, dmgPlus = 0): boolean =>
  kind !== "task" && kind !== "duel" && lv >= 1 && dmgPlus > 0;

/** Урон ульты в мелких числах (на экране ×10): 5 × dmgPlus у взрослого, 10 × dmgPlus у легенды. */
export const ultDmg = (dmgPlus = 0, lv = 0): number => (ULT_K[Math.min(2, Math.max(0, lv))] || 0) * dmgPlus;

/** Верный ответ в бою: счёт до заряда. true — ульта только что зарядилась. */
export function ultCount(u: UltState): boolean {
  if (u.used || u.ready) return false;
  u.n++;
  if (u.n < ULT_AT) return false;
  u.ready = true;
  return true;
}

/**
 * Ульта бьёт босса с hp жизнями: сколько урона дошло. Ульта не добивает — у босса остаётся хотя бы 1, последний удар
 * всегда словом (и превращения, Матрёшка, победа идут обычным путём).
 */
export const ultDealt = (hp: number, dmg: number): number => Math.max(0, Math.min(dmg, hp - 1));

/** Самое длинное имя питомца. */
export const PET_NAME_MAX = 12;
/** Имя питомца из ввода ребёнка: только буквы, пробел и дефис, без лишних пробелов, до PET_NAME_MAX. Пусто — нет имени. */
export function cleanPetName(s: unknown): string {
  if (typeof s !== "string") return "";
  return s
    .replace(/[^\p{L} -]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/-{2,}/g, "-")
    .trimStart()
    .slice(0, PET_NAME_MAX)
    .trim();
}
/** Имена питомцев из сохранения: битые и пустые выкидываются. */
export function cleanPetNames(m: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!m || typeof m !== "object" || Array.isArray(m)) return out;
  for (const [pet, name] of Object.entries(m as Record<string, unknown>)) {
    const n = cleanPetName(name);
    if (n) out[pet] = n;
  }
  return out;
}

/** Ступени, до которых питомцы уже выросли: {питомец: ступень} — то, что показывать не нужно. */
export function seenStages(petXp: Record<string, number> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [pet, n] of Object.entries(petXp || {})) {
    const s = petStage(n);
    if (s) out[pet] = s;
  }
  return out;
}

/** Превращение, которое ещё не показано: ступень питомца, если она выше показанной, иначе 0. */
export function evolvePending(pet: string, petXp?: Record<string, number>, petSeen?: Record<string, number>): number {
  const s = petStage(petXp?.[pet]);
  return s > (petSeen?.[pet] || 0) ? s : 0;
}
