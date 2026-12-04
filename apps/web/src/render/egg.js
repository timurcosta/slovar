// Пиксельное яйцо питомца: пятнистая скорлупа, трещины по прогрессу (трети пути), тёмный контур.
const SHAPE = `
....XXXX....
...XXXXXX...
..XXXXXXXX..
.XXXXXXXXXX.
.XXXXXXXXXX.
XXXXXXXXXXXX
XXXXXXXXXXXX
XXXXXXXXXXXX
XXXXXXXXXXXX
XXXXXXXXXXXX
.XXXXXXXXXX.
.XXXXXXXXXX.
..XXXXXXXX..
....XXXX....`
  .trim()
  .split("\n");
// пятна и блик в координатах фигуры
const SPOTS = [
  [6, 2],
  [7, 2],
  [3, 5],
  [4, 5],
  [8, 6],
  [9, 6],
  [8, 7],
  [5, 9],
  [6, 9],
  [2, 9],
  [9, 11],
];
const SHINE = [
  [4, 2],
  [3, 3],
  [3, 4],
];
// трещины: каждая следующая добавляется к прошлым (1/3, 2/3, готово — через всё яйцо)
const CRACKS = [
  [
    [7, 1],
    [7, 2],
    [8, 3],
    [7, 4],
  ],
  [
    [2, 6],
    [3, 7],
    [4, 6],
    [5, 7],
  ],
  [
    [6, 5],
    [7, 6],
    [8, 5],
    [9, 6],
    [10, 7],
    [6, 7],
    [5, 8],
    [1, 8],
  ],
];

/**
 * Яйцо на холсте: cols — [скорлупа, пятна, тень] из PET_EGGS, k — доля пути 0..1 (трещины на 1/3, 2/3 и 1),
 * fr — кадр анимации: готовое яйцо покачивается.
 */
export function drawEgg(cv, cols, k = 0, fr = 0) {
  const W = SHAPE[0].length + 2,
    H = SHAPE.length + 3;
  cv.width = W;
  cv.height = H;
  const x = cv.getContext("2d");
  x.clearRect(0, 0, W, H);
  const cracks = Math.min(3, Math.floor(k * 3 + 1e-9));
  // готовое яйцо подпрыгивает
  const dy = cracks >= 3 && fr % 6 < 2 ? 0 : 1;
  const P = (a, b, c) => {
    x.fillStyle = c;
    x.fillRect(a + 1, b + 1 + dy, 1, 1);
  };
  const [shell, spot, shade] = cols;
  SHAPE.forEach((r, j) =>
    [...r].forEach((ch, i) => {
      if (ch !== "X") return;
      // тень справа и снизу — объём
      const edge = i >= r.lastIndexOf("X") - 1 || j >= SHAPE.length - 2;
      P(i, j, edge ? shade : shell);
    }),
  );
  SPOTS.forEach(([i, j]) => P(i, j, spot));
  SHINE.forEach(([i, j]) => P(i, j, "#ffffff"));
  CRACKS.slice(0, cracks)
    .flat()
    .forEach(([i, j]) => P(i, j, "#3a2a1a"));
  // контур
  const d = x.getImageData(0, 0, W, H).data,
    has = (i, j) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 0;
  x.fillStyle = "#141a33";
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++)
      if (!has(i, j) && (has(i - 1, j) || has(i + 1, j) || has(i, j - 1) || has(i, j + 1))) x.fillRect(i, j, 1, 1);
}
