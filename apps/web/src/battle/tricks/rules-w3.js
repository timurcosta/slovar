// Правила подлянок мира 3 «Хрустальные пещеры» без DOM (тесты в test/act2-w23.test.js).

// ---------- Фонарик ----------
/** Свет возвращается сам через столько мс; вспышка (клавиша или нажатие) светит столько мс. */
export const TORCH_AUTO = 3500;
export const TORCH_FLASH = 1500;
/** Палец светит выше себя (иначе закрыл бы пятно), но пятно не уходит со слова. */
export const TORCH_LIFT = 30;
/**
 * Центр пятна фонарика внутри слова: x, y — где палец или мышь (координаты окна), box — рамка слова
 * {left, top, width, height}, touch — палец. Пятно не выходит за рамку слова.
 */
export function torchSpot(x, y, box, touch) {
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  return {
    x: Math.round(cl(x - box.left, 0, box.width)),
    y: Math.round(cl((touch ? y - TORCH_LIFT : y) - box.top, 0, box.height)),
  };
}

// ---------- Самоцветы ----------
/** Кристаллы осыпаются сами через столько мс (в мешочек не идут). */
export const GEMS_AUTO = 3600;
/** Сколько кристаллов на слове: 2–4. */
export const gemCount = (random) => 2 + Math.floor(random() * 3);
/**
 * Где лежат кристаллы (x в px внутри слова шириной width): первый — на пропуске (gapX), иначе ребёнок
 * читал бы слово без них; остальные — по слову, не ближе minGap к соседям.
 */
export function gemSpots(n, gapX, width, random, minGap = 26) {
  const xs = [Math.round(gapX)];
  for (let tries = 0; xs.length < n && tries < 60; tries++) {
    const x = Math.round(12 + random() * Math.max(1, width - 24));
    if (xs.every((v) => Math.abs(v - x) >= minGap)) xs.push(x);
  }
  return xs;
}
