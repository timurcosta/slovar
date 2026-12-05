// «Код домашки»: репетитор может закрыть бои, пока ученик не введёт код из конца домашки (4 цифры).
// Верен ли код — знает только сервер; игра помнит последний ответ (/me при запуске, при возврате в игру и когда
// появляется сеть, net/sync.ts кладёт его в sb_homework). Не знает о новом коде — играет как раньше.
// Код может открывать бои не до нового кода, а на срок (HomeworkSpan): сутки, бои или минуты боя. Потраченное
// игра считает сама (P.hwUse), поэтому срок кончается и без сети.
// Гостям режим не применяется: только вошедшему по коду.
import type { HomeworkSpan, MeHomework, Profile } from "@repetitor/shared";
import { LS } from "../state/storage.ts";
import { P, save } from "../state/profile.ts";
import { hwSpent } from "./homeworkrules.ts";

export { hwSpent };

export const HOMEWORK_KEY = "sb_homework";

const state = () => (LS.get<string | null>("sb_token", null) ? LS.get<MeHomework | null>(HOMEWORK_KEY, null) : null);

/** Код введён и уже потрачен (сервер или игра так считает): нужен новый код из следующей домашки. */
export function hwUsedUp(): boolean {
  const s = state();
  if (!s?.enteredAt) return false;
  return s.locked || hwSpent(s.span, s.enteredAt, P.hwUse, Date.now());
}
/** Бои закрыты кодом домашки: код не введён или потрачен. */
export const hwLocked = (): boolean => !!state()?.locked || hwUsedUp();
/** Когда репетитор создал код, который надо ввести (ISO), или null. */
export const hwSince = (): string | null => state()?.since ?? null;
/** На сколько открывает бои код (для текстов), или null — до нового кода. */
export const hwSpan = (): HomeworkSpan | null => state()?.span ?? null;

/** Счётчик потраченного по текущему коду: заводится заново, когда введён другой код. */
function use(): NonNullable<Profile["hwUse"]> | null {
  const at = state()?.enteredAt;
  if (!at) return null;
  if (!P.hwUse || P.hwUse.at !== at) P.hwUse = { at, battles: 0, sec: 0 };
  return P.hwUse;
}
/** Начался бой («В бой!»): в счёт кода. save() — у вызывающего. */
export function hwBattle() {
  const u = use();
  if (u) u.battles++;
}
/** Секунда боя (тик лимитов дня в progress/limits.js): в счёт кода. */
export function hwSecond() {
  const u = use();
  if (u) u.sec++;
}
/** Сколько ещё открыто по коду: боёв, минут или мс до конца суток — или null, если без срока или потрачено. */
export function hwLeft(nowMs = Date.now()): { by: HomeworkSpan["by"]; left: number } | null {
  const s = state();
  if (!s?.span || !s.enteredAt || hwLocked()) return null;
  const u = P.hwUse && P.hwUse.at === s.enteredAt ? P.hwUse : { battles: 0, sec: 0 };
  if (s.span.by === "days") return { by: "days", left: Date.parse(s.enteredAt) + s.span.n * 86_400_000 - nowMs };
  if (s.span.by === "battles") return { by: "battles", left: s.span.n - u.battles };
  return { by: "minutes", left: Math.ceil((s.span.n * 60 - u.sec) / 60) };
}
/** Код введён: новый счётчик (тот же ввод — счётчик остаётся). */
export function hwEntered(r: MeHomework) {
  LS.set(HOMEWORK_KEY, r);
  if (r.enteredAt && (!P.hwUse || P.hwUse.at !== r.enteredAt)) {
    P.hwUse = { at: r.enteredAt, battles: 0, sec: 0 };
    save();
  }
}
