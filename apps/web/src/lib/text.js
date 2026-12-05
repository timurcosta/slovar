// Текст: склонение числительных.

export const plural = (n, f) => {
  const a = Math.abs(n) % 100,
    b = a % 10;
  return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2];
};

/**
 * Имя в родительном падеже — «Призрак Саши», «Призрак Тимура». Склоняется первое слово по окончанию;
 * несклоняемое (на о, е, и, у, ю, ы, э) и всё непонятное остаётся как есть.
 */
export function genitive(name) {
  const s = String(name || "").trim(),
    m = /^([А-Яа-яЁё-]+)(.*)$/.exec(s);
  if (!m) return s;
  const [, w, rest] = m,
    end = w.slice(-1).toLowerCase(),
    stem = w.slice(0, -1);
  let g = w;
  if (end === "а") g = stem + (/[гкхжшщч]$/i.test(stem) ? "и" : "ы");
  else if (end === "я") g = stem + "и";
  else if (end === "й" || end === "ь") g = stem + "я";
  else if (/[бвгдзклмнпрстфхжшщц]/.test(end)) g = w + "а";
  return g + rest;
}
