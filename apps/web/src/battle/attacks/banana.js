// Атака «banana» (мир 2): банан-бумеранг крутится, летит дугой к герою и возвращается к боссу.
import { sfx, tone } from "../../audio/sfx.js";
import * as vfx from "../vfx.js";
import { registerAttack } from "./registry.js";

// банан в пикселях эффекта: [x, y, цвет 0 — светлый, 1 — средний, 2 — тёмный]
const BANANA = [
  [3, -3, 2],
  [2, -2, 1],
  [3, -2, 1],
  [1, -1, 1],
  [2, -1, 0],
  [0, 0, 1],
  [1, 0, 0],
  [-1, 1, 1],
  [0, 1, 0],
  [-2, 2, 1],
  [-1, 2, 1],
  [-3, 2, 2],
  [-2, 3, 2],
];

registerAttack("banana", ({ mouth, to, c, outcome }) => {
  const { ensure, P, add, px, burst, ring, lerp } = vfx.kit;
  ensure();
  const [x0, y0] = P(...mouth),
    [x1, y1] = P(...to),
    fly = 520,
    back = 460,
    top = Math.min(y0, y1) - 18;
  const draw = (x, y, a) => {
    const ca = Math.cos(a),
      sa = Math.sin(a);
    for (const [bx, by, k] of BANANA) px(x + bx * ca - by * sa, y + bx * sa + by * ca, c[k] || c[1], 1);
  };
  sfx.whoosh(false);
  tone(520, 0.4, "triangle", 0.02, 900);
  add(fly, (k, dt, age) => {
    // туда — дугой поверху
    const x = lerp(x0, x1, k),
      y = (1 - k) * (1 - k) * y0 + 2 * k * (1 - k) * top + k * k * y1;
    draw(x, y, age / 55);
  });
  add(
    back,
    (k, dt, age) => {
      // обратно — дугой понизу, к боссу в лапу
      const x = lerp(x1, x0, k),
        y = (1 - k) * (1 - k) * y1 + 2 * k * (1 - k) * (Math.max(y0, y1) + 8) + k * k * y0;
      draw(x, y, -age / 60);
    },
    fly,
  );
  add(
    1,
    () => {},
    fly,
    () => {
      if (outcome !== "dodge") {
        burst(x1, y1, { n: 16, cols: [c[0], c[1], c[2]], speed: 90, life: 380, size: [1, 2], grav: 120 });
        ring(x1, y1, 2, 10, [c[0], c[1]], 260, 1);
      }
      sfx.thud();
      tone(700, 0.3, "triangle", 0.02, 300, 0.1); // вжух обратно
    },
  );
  return fly;
});
