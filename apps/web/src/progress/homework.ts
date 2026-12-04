// «Код домашки»: репетитор может закрыть бои, пока ученик не введёт код из конца домашки (4 цифры).
// Закрыто или открыто — знает только сервер; игра помнит последний ответ (/me при запуске и когда
// появляется сеть, net/sync.ts кладёт его в sb_homework). Не знает о новом коде — играет как раньше.
// Гостям режим не применяется: только вошедшему по коду.
import type { MeHomework } from "@repetitor/shared";
import { LS } from "../state/storage.ts";

export const HOMEWORK_KEY = "sb_homework";

const state = () => (LS.get<string | null>("sb_token", null) ? LS.get<MeHomework | null>(HOMEWORK_KEY, null) : null);

/** Бои закрыты кодом домашки. */
export const hwLocked = (): boolean => !!state()?.locked;
/** Когда репетитор создал код, который надо ввести (ISO), или null. */
export const hwSince = (): string | null => state()?.since ?? null;
