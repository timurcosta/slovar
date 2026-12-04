// Атака «sand» (мир 1): песчаный вихрь — крутящийся столб песчинок едет от босса к герою и рассыпается на нём.
import { noiseSweep, sfx } from "../../audio/sfx.js";
import * as vfx from "../vfx.js";
import { registerAttack } from "./registry.js";

registerAttack("sand", ({ mouth, to, c, atk, outcome, feet }) => {
  const { ensure, P, add, px, burst, ring, flash, rnd, lerp } = vfx.kit;
  ensure();
  const big = !!atk.big,
    [x0, y0] = P(...mouth),
    [x1, y1] = P(to[0], Math.max(to[1], feet[1] - 2)),
    fly = big ? 640 : 540,
    hgt = big ? 26 : 19,
    N = big ? 54 : 38,
    cols = [c[0], c[1], c[2], c[1]];
  sfx.whoosh(true);
  noiseSweep(500, 1800, fly / 1000, 0.05, 0.7);
  for (let i = 0; i < N; i++) {
    const h = rnd(0, 1),
      ph = rnd(0, Math.PI * 2),
      spin = rnd(12, 18),
      col = cols[i % cols.length];
    add(fly, (k, dt, age) => {
      const e = k * k * (3 - 2 * k),
        cx = lerp(x0, x1, e),
        base = lerp(y0 + hgt * 0.5, y1, e), // низ столба: от пасти опускается к ногам героя
        y = base - h * hgt,
        r = 1.5 + h * (big ? 7 : 5) * (0.7 + 0.3 * Math.sin(age / 90 + i)),
        a = ph + (age / 1000) * spin,
        front = Math.sin(a) > 0;
      px(cx + Math.cos(a) * r, y + Math.sin(a) * r * 0.3, col, front ? 2 : 1);
    });
  }
  // пыль за вихрем
  for (let i = 0; i < 8; i++)
    add(
      fly * 0.8,
      (k) => {
        const cx = lerp(x0, x1, Math.max(0, k - 0.15));
        px(cx + rnd(-3, 3), lerp(y0 + hgt * 0.5, y1, k) + rnd(-1, 1), c[2], 1);
      },
      i * 40,
    );
  add(
    1,
    () => {},
    fly,
    () => {
      if (outcome !== "dodge") {
        burst(x1, y1 - hgt * 0.4, {
          n: big ? 34 : 24,
          cols: [c[0], c[1], c[2]],
          speed: 110,
          life: 520,
          size: [1, 2],
          grav: 140,
        });
        ring(x1, y1 - hgt * 0.4, 3, big ? 20 : 14, [c[0], c[1]], 320, 2);
        flash(c[1], 160, 0.25);
      }
      noiseSweep(2400, 400, 0.3, 0.06, 0.6);
    },
  );
  return fly;
});
