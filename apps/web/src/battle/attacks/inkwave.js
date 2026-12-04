// Атака «inkwave» (мир 5): чернильная волна катится по земле от босса к ногам героя, гребень в пене и брызгах,
// и обрушивается на героя. Цвета тёмно-синие и фиолетовые (c: [пена, середина, глубина]) — не похоже на кровь.
// atk.big — волна Чернильного Колосса выше и шире; щит — волна разбивается перед героем, уклон — проходит под ним.
import { noiseSweep, tone } from "../../audio/sfx.js";
import * as vfx from "../vfx.js";
import { registerAttack } from "./registry.js";

registerAttack("inkwave", ({ mouth, to, c, atk, outcome, feet }) => {
  const { ensure, P, add, px, burst, ring, flash, rnd, lerp } = vfx.kit;
  ensure();
  const big = !!atk.big,
    [x0] = P(...mouth),
    [, gy] = P(...feet),
    [x1, y1] = P(...to),
    // щит встречает волну перед героем, уклон — герой подпрыгнул, волна докатывается до ног
    xEnd = outcome === "block" ? x1 + 2 : x1,
    fly = big ? 720 : 620,
    crestMax = big ? 18 : 13,
    len = big ? 20 : 14,
    foam = c[0],
    mid = c[1],
    deep = c[2];
  // плеск: шум прибоя нарастает, вода «булькает»
  noiseSweep(300, 1400, fly / 1000, big ? 0.07 : 0.05, 0.8);
  tone(140, fly / 1000, "sine", 0.03, 90);
  let sprayAt = 0;
  add(fly, (k, dt, age) => {
    const e = 1 - (1 - k) * (1 - k), // быстро стартует, у героя чуть тормозит
      front = lerp(x0, xEnd, e),
      crest = lerp(3, crestMax, Math.min(1, k * 1.6)),
      L = Math.round(len * (0.6 + 0.4 * Math.min(1, k * 2)));
    for (let i = 0; i <= L; i++) {
      const t = i / L,
        // профиль: крутой передний склон, длинный пологий хвост
        prof = t < 0.22 ? t / 0.22 : Math.pow(1 - (t - 0.22) / 0.78, 0.9),
        h = Math.max(1, Math.round(crest * prof + Math.sin(age / 70 + i * 0.8) * 0.8)),
        x = front + i;
      for (let y = 0; y < h; y++) px(x, gy - y, y === h - 1 ? foam : y >= h - 3 ? mid : deep);
    }
    // гребень загибается вперёд — видно, что это волна, а не пятно
    const top = gy - Math.round(crest);
    px(front - 1, top + 1, foam);
    px(front - 2, top + 2, mid);
    px(front - 1, top + 2, mid);
    // брызги с гребня
    if (age >= sprayAt) {
      sprayAt = age + rnd(40, 80);
      burst(front + 1, top, { n: big ? 3 : 2, cols: [foam, mid], speed: 45, life: 360, size: 1, grav: 160, up: 40 });
    }
  });
  add(
    1,
    () => {},
    fly,
    () => {
      const hx = xEnd,
        hy = outcome === "dodge" ? gy : y1;
      if (outcome === "dodge") {
        // волна прошла под прыгнувшим героем и опала
        burst(hx, gy - 2, { n: 10, cols: [foam, mid, deep], speed: 50, life: 420, size: [1, 2], grav: 180, up: 30 });
      } else {
        // волна обрушивается: столб брызг, капли падают, круг пены
        burst(hx, hy, {
          n: big ? 40 : 28,
          cols: [foam, mid, deep],
          speed: big ? 130 : 105,
          life: 560,
          size: [1, 2],
          grav: 220,
          up: 70,
        });
        ring(hx, hy, 2, big ? 18 : 13, [foam, mid], 320, 2);
        for (let i = 0; i < (big ? 10 : 6); i++) {
          const dx = rnd(-7, 7),
            y0 = hy - rnd(6, 14);
          add(
            rnd(320, 520),
            (k) => px(hx + dx, lerp(y0, gy, k * k), k < 0.7 ? mid : deep, k < 0.5 ? 2 : 1),
            rnd(40, 200),
          );
        }
        flash(mid, 160, outcome === "block" ? 0.12 : 0.24);
      }
      noiseSweep(2200, 300, 0.35, 0.07, 0.6);
      tone(90, 0.18, "sine", 0.05, 50);
    },
  );
  return fly;
});
