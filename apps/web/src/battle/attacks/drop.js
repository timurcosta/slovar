// Атака «drop» (миры 2–3): сверху на героя падает фигура — кулак Гориллы, тройка Тролля, камни из-под свода
// пещеры (atk.shape: "fist" | "3" | "rock"; atk.n — сколько камней). Контур тёмный, заливка светлая: видно на любом фоне.
import { sfx } from "../../audio/sfx.js";
import * as vfx from "../vfx.js";
import { registerAttack } from "./registry.js";

// 0 — светлый, 1 — средний, 2 — тёмный; «.» пусто
const SHAPES = {
  fist: ["..22..", "..22..", ".1111.", "100001", "100001", "111111", "101010", ".1.1.1"],
  3: ["2222.", "...12", "..12.", "...12", "1...2", ".222."],
  rock: [".11.", "1001", "1112", ".22."],
};

registerAttack("drop", ({ to, c, n = 1, atk, outcome, feet }) => {
  const { ensure, P, add, px, burst, ring, rnd, lerp } = vfx.kit;
  ensure();
  const shape = SHAPES[atk.shape] || SHAPES.rock,
    S = 2,
    [x1, y1] = P(to[0], Math.max(to[1], feet[1] - 6)),
    fall = 300,
    rows = shape.length,
    cols = shape[0].length;
  const draw = (x, y) => {
    // тёмный контур на пиксель шире, потом заливка
    shape.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === ".") return;
        const X = x + (i - cols / 2) * S,
          Y = y + (j - rows) * S;
        px(X + S / 2, Y + S / 2, c[2], S + 2);
      }),
    );
    shape.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === ".") return;
        px(x + (i - cols / 2) * S + S / 2, y + (j - rows) * S + S / 2, c[+ch] || c[1], S);
      }),
    );
  };
  const many = atk.shape === "rock" ? Math.max(1, n) : 1;
  for (let i = 0; i < many; i++) {
    const dx = many > 1 ? (i - (many - 1) / 2) * 7 + rnd(-1, 1) : 0,
      delay = i * 90;
    add(
      fall,
      (k) => draw(x1 + dx, lerp(-14, y1, k * k)),
      delay,
      () => {
        if (outcome !== "dodge")
          burst(x1 + dx, y1, { n: 8, cols: [c[0], c[1], c[2]], speed: 70, life: 320, size: 1, grav: 160 });
      },
    );
  }
  // упавшее немного лежит и тает
  const end = fall + (many - 1) * 90;
  add(
    260,
    (k) => {
      for (let i = 0; i < many; i++) {
        const dx = many > 1 ? (i - (many - 1) / 2) * 7 : 0;
        if (k < 0.7) draw(x1 + dx, y1);
      }
    },
    end,
  );
  add(
    1,
    () => {},
    fall,
    () => {
      ring(x1, y1 + 2, 2, 14, [c[0], c[1]], 300, 1);
      sfx.thud();
      if (atk.shape === "fist") sfx.boom(false);
    },
  );
  return fall;
});
