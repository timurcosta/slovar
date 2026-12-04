// Правила подлянок мира 5 «Чернильная Бездна» без DOM (тесты в test/act2-w45.test.js).

// ---------- Печать ----------
export const RUNE_DIRS = ["left", "right", "up", "down"];
export const RUNE_ARROW = { left: "←", right: "→", up: "↑", down: "↓" };
export const RUNE_KEY = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
/** Мазок короче этого (px) — не мазок, а нажатие. */
export const RUNE_MIN = 30;
/** Запасной путь: столько нажатий на печать тоже её снимают. */
export const RUNE_TAPS = 3;
export const RUNE_AUTO = 4000;
const AXIS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
/**
 * Мазок (dx, dy) засчитан для стрелки dir: длиннее RUNE_MIN «примерно в ту сторону» — вдоль стрелки
 * он длиннее, чем поперёк (угол до ~55°), так что кривой детский мазок тоже проходит.
 */
export function swipeOk(dir, dx, dy) {
  const [ax, ay] = AXIS[dir];
  const along = dx * ax + dy * ay,
    across = Math.abs(dx * ay - dy * ax);
  return along >= RUNE_MIN && along >= across * 0.7;
}

// ---------- Обжора ----------
/** Буквы сами вылетают обратно через столько мс. */
export const CHOMP_AUTO = 3000;
/** Сколько букв откусить: у длинных слов две, у коротких одна. */
export const chompCount = (letters) => (letters >= 6 ? 2 : 1);
/**
 * Какие буквы откусить: позиции из candidates (только буквы, не пропуск и не пробел), n штук, не соседние —
 * чтобы слово оставалось узнаваемым. Возвращает позиции по возрастанию.
 */
export function chompPick(candidates, n, random) {
  const pool = [...candidates];
  const out = [];
  while (out.length < n && pool.length) {
    const k = Math.floor(random() * pool.length),
      p = pool[k];
    out.push(p);
    for (let i = pool.length - 1; i >= 0; i--) if (Math.abs(pool[i] - p) <= 1) pool.splice(i, 1);
  }
  return out.sort((a, b) => a - b);
}
