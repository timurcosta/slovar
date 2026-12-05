// Срок кода домашки без DOM и профиля: нужен и игре (progress/homework.ts), и кабинету (tutor/homework.ts).
// Та же проверка на сервере — hwSpent в apps/api/src/app.ts.
import type { HomeworkSpan, Profile } from "@repetitor/shared";

/** Код потрачен: прошло span.n суток с ввода или с тех пор насчитано столько боёв или минут боя. */
export function hwSpent(
  span: HomeworkSpan | null | undefined,
  enteredAt: string | null | undefined,
  use: Profile["hwUse"],
  nowMs: number,
): boolean {
  if (!span || !enteredAt) return false;
  if (span.by === "days") return nowMs >= Date.parse(enteredAt) + span.n * 86_400_000;
  // счётчик от другого ввода кода не считается
  if (!use || use.at !== enteredAt) return false;
  return span.by === "battles" ? use.battles >= span.n : use.sec >= span.n * 60;
}
