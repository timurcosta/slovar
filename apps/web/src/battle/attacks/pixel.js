// Атака «pixel» (мир 4): глитч-квадраты — рой цветных квадратиков летит от босса к герою, дёргается помехами
// (рывками в сторону, «двоится» по горизонтали) и рассыпается на герое. n — сколько волн, big — рой крупнее.
import { noiseSweep, tone } from "../../audio/sfx.js";
import * as vfx from "../vfx.js";
import { registerAttack } from "./registry.js";

registerAttack("pixel", ({ mouth, to, c, n, atk, outcome }) => {
  const { ensure, P, add, px, burst, ring, flash, rnd, lerp } = vfx.kit;
  ensure();
  const big = !!atk.big,
    waves = Math.max(1, n || 1),
    [x0, y0] = P(...mouth),
    [x1, y1] = P(...to),
    fly = big ? 520 : 440,
    gap = 170,
    N = big ? 30 : 20,
    cols = [c[0], c[1], c[2], c[1], c[2]];
  // цифровое «пиу-пиу»: бипы вверх, шорох помех
  for (let w = 0; w < waves; w++)
    [0, 60, 120].forEach((ms, i) =>
      tone(520 + i * 260 + w * 90, 0.05, "square", 0.025, 900 + i * 300, (w * gap + ms) / 1000),
    );
  noiseSweep(3000, 900, ((waves - 1) * gap + fly) / 1000, 0.025, 0.4);
  for (let w = 0; w < waves; w++) {
    const off = waves > 1 ? (w - (waves - 1) / 2) * 8 : 0;
    for (let i = 0; i < N; i++) {
      const s = Math.round(rnd(1, big ? 3.6 : 3)),
        col = cols[i % cols.length],
        // каждый квадратик летит своей полосой: рой, а не точка
        dy = rnd(-1, 1) * (big ? 9 : 6) + off,
        lag = rnd(0, 0.18),
        jump = rnd(0.15, 0.4); // как часто «телепортируется» помехой
      let gx = 0,
        gy = 0,
        until = 0;
      add(
        fly,
        (k, dt, age) => {
          const t = Math.max(0, Math.min(1, (k - lag) / (1 - lag)));
          if (!t) return;
          // рывок-глитч: на миг сдвигается в сторону, потом возвращается
          if (age > until) {
            if (Math.random() < jump) {
              gx = rnd(-4, 4);
              gy = rnd(-2, 2);
            } else gx = gy = 0;
            until = age + rnd(40, 90);
          }
          const x = lerp(x0, x1, t) + gx,
            y = lerp(y0, y1, t) + dy * Math.sin(t * Math.PI) + gy;
          px(x, y, col, s);
          // «двоится»: тусклая копия правее, как сбой экрана
          if (gx) px(x + 3, y, c[2], 1);
        },
        w * gap,
      );
    }
  }
  const land = (waves - 1) * gap + fly;
  for (let w = 0; w < waves; w++)
    add(
      1,
      () => {},
      w * gap + fly,
      () => {
        if (outcome !== "dodge") {
          burst(x1, y1, { n: big ? 26 : 16, cols: [c[0], c[1], c[2]], speed: 90, life: 420, size: [1, 3], drag: 3 });
          ring(x1, y1, 2, big ? 14 : 10, [c[0], c[1], c[2]], 260, 1);
          // квадратики-«пиксели» на миг облепляют героя и гаснут
          for (let j = 0; j < 8; j++) {
            const qx = x1 + rnd(-6, 6),
              qy = y1 + rnd(-8, 6),
              qc = cols[j % cols.length];
            add(rnd(160, 320), (k) => k < 0.8 && px(qx, qy, qc, 2), rnd(0, 120));
          }
          if (w === waves - 1) flash(c[1], 140, 0.22);
        }
        tone(180, 0.12, "square", 0.04, 60);
        noiseSweep(1800, 300, 0.18, 0.05, 0.6);
      },
    );
  return land;
});
