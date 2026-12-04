// Правила вызовов миров 4–5 без DOM (тесты в test/act2-w45.test.js): Третья буква, Канат, Матрёшка, Все миры.

// ---------- Третья буква ----------
const VOWELS = "аеёиоуыэюя";
/** Третья гласная к паре: о/а → е, е/и → я, я/е → и (раздел 6.1 предложения); остальным — первая свободная. */
const THIRD = { "а|о": "е", "е|и": "я", "е|я": "и" };
const SPARE = "еаоияу";
/**
 * Третья кнопка в «Выборе буквы»: ещё одна неверная гласная. Только для мест, где выбирают из двух разных
 * строчных гласных (не заглавная/строчная, не согласные, не удвоение). Иначе null — кнопок остаётся две.
 */
export function thirdLetter(c, w) {
  if (c.length !== 1 || w.length !== 1 || c === w) return null;
  if (!VOWELS.includes(c) || !VOWELS.includes(w)) return null;
  const key = [c, w].sort().join("|");
  const t = THIRD[key] || [...SPARE].find((v) => v !== c && v !== w);
  return t && t !== c && t !== w ? t : null;
}

// ---------- Канат ----------
/** 7 делений: от −3 (у героя) до +3 (у босса), старт в середине. */
export const TUG_END = 3;
/** Рывок у босса — удар ×3; босс дотянул до героя — лишнее сердце. */
export const TUG_JERK = 3;
export const TUG_YANK = 1;
export const tug = () => ({ p: 0 });
/**
 * Верный ответ тянет к боссу, ошибка — к герою. На краю — «jerk» (рывок героя) или «yank» (рывок босса),
 * и канат возвращается в середину. @returns "jerk" | "yank" | null
 */
export function tugPull(t, ok) {
  t.p += ok ? 1 : -1;
  if (t.p >= TUG_END) {
    t.p = 0;
    return "jerk";
  }
  if (t.p <= -TUG_END) {
    t.p = 0;
    return "yank";
  }
  return null;
}

// ---------- Матрёшка ----------
/**
 * Побеждённый босс раскрывается, внутри следующая кукла (boss.dolls: {name, hp — доля полных жизней, scale}).
 * opened — сколько кукол уже вылезло. @returns {doll, hp} или null — кукол больше нет, это настоящая победа.
 */
export function dollNext(boss, opened) {
  const d = (boss.dolls || [])[opened];
  return d ? { doll: d, hp: Math.max(1, Math.round(boss.hp * d.hp)) } : null;
}

// ---------- Все миры ----------
/** Последняя форма Императора: на каждое слово подлянка следующего мира по кругу. */
export const ALL_WORLDS = ["caravan", "monkey", "torch", "hack", "rune"];
/**
 * Следующая подлянка круга с места k: пропускает те, что сейчас недоступны (мира ещё нет, подлянка не
 * работает в этом режиме). @returns {key, k — откуда считать в следующий раз} или null.
 */
export function cycleNext(k, ok, list = ALL_WORLDS) {
  for (let i = 0; i < list.length; i++) {
    const j = (k + i) % list.length;
    if (ok(list[j])) return { key: list[j], k: j + 1 };
  }
  return null;
}
