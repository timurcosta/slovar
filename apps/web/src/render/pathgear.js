// Рисунок вещей Пути героя (content/pathitems.js) поверх героя. drawHero зовёт три хука в своих слоях:
// pathBack — спина (плащи, крылья, солнце за головой), pathHelmet — в обведённой группе шлемов,
// pathOver — после общего контура (сияние, лучи, ауры: светятся без тёмной обводки).
// k = {R, M, P, ox, oy, fr} — кисти и сдвиг тела из drawHero (оси и координаты — там и в CLAUDE.md).

const wave = (fr, i, n = 4) => Math.floor((fr || 0) / 2 + i) % n;

/** Плащ до щиколоток, расходится книзу (виден по бокам героя), с воротником за щеками. */
function cloak(k, c, d, collar = c) {
  const { M, ox, oy } = k;
  M(ox + 5, oy + 6, 1, 3, collar);
  M(ox + 4, oy + 9, 6, 1, c);
  for (let y = oy + 10; y <= oy + 18; y++) {
    const e = ox + 4 - Math.floor((y - oy - 10) / 2.5);
    M(e, y, ox + 10 - e, 1, c);
    M(e + 1, y, 1, 1, d); // складка
  }
}

export function pathBack(eq, k) {
  const { R, M, P, ox, oy, fr } = k;
  const b = eq.back;
  if (b === "path05") {
    // Плащ Первой грозы: тёмно-синий, рваный подол, по краю пробегает молния
    cloak(k, "#2a3a6a", "#1b2650", "#3a4f8a");
    for (let i = 0; i < 4; i++) M(ox + 1 + i * 2, oy + 19, 1, 1, "#2a3a6a");
    M(ox + 4, oy + 8, 2, 1, "#c9d3e3"); // тучки на плечах
    M(ox + 3, oy + 9, 1, 1, "#9aa7bd");
    const flash = (fr || 0) % 10;
    if (flash < 3) {
      const side = Math.floor((fr || 0) / 10) % 2;
      const zig = [
        [3, 11],
        [2, 12],
        [3, 13],
        [2, 14],
        [1, 15],
        [2, 16],
        [1, 17],
      ];
      zig.forEach(([a, y]) =>
        P(side ? 2 * (ox + 10) - (ox + a) - 1 : ox + a, oy + y, flash === 1 ? "#ffffff" : "#ffe14a"),
      );
    }
  }
  if (b === "path07") {
    // Плащ Морской волны: бирюзовый, по подолу бежит гребень с пеной
    cloak(k, "#1f8fa6", "#146a80");
    for (let i = 0; i < 18; i++) {
      const x = ox + 1 + i,
        w = wave(fr, i);
      R(x, oy + 18, 1, 1, w === 0 ? "#ffffff" : w === 1 ? "#a8f0ff" : "#3cc7d6");
      if (w === 0) P(x, oy + 17, "#e8fbff");
    }
    M(ox + 3, oy + 13, 1, 1, "#5fe0e8");
    M(ox + 2, oy + 15, 1, 1, "#5fe0e8");
  }
  if (b === "path09") {
    // Плащ Листопада: рыжий, подол из листьев
    cloak(k, "#d9641e", "#a2441a");
    const leaf = ["#ffd23f", "#e0304a", "#ff8a1a"];
    for (let i = 0; i < 9; i++) M(ox + 1 + i, oy + 19 - (i % 2), 1, 1, leaf[i % 3]);
    M(ox + 3, oy + 12, 1, 1, "#ffd23f");
    M(ox + 2, oy + 16, 1, 1, "#e0304a");
  }
  if (b === "path11") {
    // Крылья Ночного Филина: острые совиные крылья вверх и в стороны, перья ярусами, на каждом глаз-пятно
    const c = "#7a5232",
      l = "#c8a070",
      d = "#4f331d";
    const rows = [
      [3, -3, 2],
      [4, -4, 3],
      [5, -4, 5],
      [6, -4, 7],
      [7, -3, 8],
      [8, -3, 8],
      [9, -3, 8],
      [10, -2, 7],
      [11, -1, 6],
      [12, 1, 4],
      [13, 2, 2],
    ];
    rows.forEach(([y, x, w]) => M(ox + x, oy + y, w, 1, c));
    M(ox - 3, oy + 3, 1, 1, l);
    M(ox - 4, oy + 5, 1, 1, l);
    for (let i = 0; i < 4; i++) {
      M(ox - 2 + i * 2, oy + 10 + (i > 1 ? 1 : 0), 1, 1, l); // кончики перьев
      M(ox - 3 + i * 2, oy + 8, 1, 1, d);
    }
    M(ox + 1, oy + 12, 1, 1, l);
    M(ox - 2, oy + 5, 2, 2, "#ffd23f"); // глаз-пятно
    M(ox - 1, oy + 6, 1, 1, "#141a33");
    if ((fr || 0) % 17 === 3) M(ox - 2, oy + 5, 2, 2, d); // пятно «моргнуло»
  }
  if (b === "path12") {
    // Ледяной плащ Мороза: голубой лёд, зубчатый ледяной воротник за головой, сосульки по подолу
    cloak(k, "#8fd8ff", "#4a9fd6", "#c9f0ff");
    M(ox + 4, oy + 3, 1, 6, "#c9f0ff");
    M(ox + 3, oy + 1, 1, 4, "#e8f8ff");
    M(ox + 5, oy + 5, 1, 1, "#e8f8ff");
    M(ox + 2, oy + 4, 1, 2, "#8fd8ff");
    for (let i = 0; i < 9; i++) {
      const len = [2, 1, 3, 1, 2, 1, 3, 1, 2][i];
      M(ox + 1 + i, oy + 19, 1, len, i % 2 ? "#c9f0ff" : "#8fd8ff");
    }
    M(ox + 2, oy + 14, 1, 1, "#ffffff");
    M(ox + 3, oy + 11, 1, 1, "#e8f8ff");
  }
  if (eq.helmet === "path06") {
    // Солнечный нимб: солнце за головой (лучи — в pathOver)
    const cx = ox + 9.5,
      cy = oy + 3.5;
    for (let y = -3; y <= 10; y++)
      for (let x = 0; x <= 29; x++) {
        const r = Math.hypot(x - cx, y - cy);
        if (r <= 6.4) P(x, y, r > 5.2 ? "#ff9a1a" : r > 4 ? "#ffd23f" : "#fff3a0");
      }
  }
}

export function pathHelmet(eq, k) {
  const { R, M, P, ox, oy, fr } = k;
  const h = eq.helmet;
  if (h === "path01") {
    // Корона Северного сияния: ледяной обруч с камнями (сияние — в pathOver)
    R(ox + 7, oy + 1, 6, 1, "#c9f0ff");
    M(ox + 6, oy + 2, 1, 1, "#c9f0ff");
    M(ox + 7, oy, 1, 1, "#e8f8ff");
    P(ox + 9, oy + 1, "#5cffb0");
    P(ox + 10, oy + 1, "#c77dff");
    P(ox + 9, oy, "#e8f8ff");
    P(ox + 10, oy, "#e8f8ff");
  }
  if (h === "path02") {
    // Шлем Богатыря: стальной шишак, золотой обод, наносник, кольчужная бармица, алый еловец
    R(ox + 7, oy + 1, 6, 1, "#b9c4d6");
    R(ox + 6, oy + 2, 8, 2, "#b9c4d6");
    R(ox + 7, oy + 2, 2, 1, "#e3e8f0");
    R(ox + 8, oy, 4, 1, "#9aa7bd");
    R(ox + 9, oy - 1, 2, 1, "#9aa7bd");
    P(ox + 9, oy - 2, "#ffd23f");
    R(ox + 6, oy + 4, 8, 1, "#ffd23f");
    P(ox + 9, oy + 4, "#e0304a");
    R(ox + 9, oy + 5, 2, 2, "#9aa7bd"); // наносник
    M(ox + 5, oy + 3, 1, 6, "#6f7d93");
    M(ox + 6, oy + 8, 1, 1, "#6f7d93");
    for (let y = 0; y < 6; y += 2) M(ox + 5, oy + 4 + y, 1, 1, "#9aa7bd");
    const fl = (fr || 0) % 8 < 4 ? 0 : 1; // флажок-еловец полощется
    R(ox + 10, oy - 3, 2, 1, "#e0304a");
    R(ox + 11, oy - 2 - fl, 2, 1, "#b01f2e");
  }
  if (h === "path03") {
    // Венок Весны: зелёный венок, цветы торчат над головой и по бокам
    R(ox + 6, oy + 2, 8, 1, "#2b9348");
    R(ox + 7, oy + 1, 6, 1, "#5cc95c");
    M(ox + 5, oy + 2, 1, 2, "#5cc95c");
    P(ox + 8, oy, "#ff7ab0");
    P(ox + 7, oy, "#ffb3d0");
    P(ox + 8, oy - 1, "#ffb3d0");
    P(ox + 11, oy, "#ffd23f");
    P(ox + 12, oy, "#fff3a0");
    P(ox + 11, oy - 1, "#fff3a0");
    P(ox + 9, oy + 1, "#ffffff");
    M(ox + 5, oy + 1, 1, 1, "#ff7ab0");
    P(ox + 13, oy + 1, "#c77dff");
  }
  if (h === "path06") {
    R(ox + 7, oy + 1, 6, 1, "#ffb000");
    P(ox + 9, oy + 1, "#e0304a");
    P(ox + 10, oy + 1, "#fff3a0");
  }
  if (h === "path10") {
    // Тыквенный шлем: тыква на всю голову, рёбра, глаза и улыбка светятся, хвостик с листком
    const o = "#ff8a1a",
      rib = "#d9661a",
      glow = (fr || 0) % 12 < 9 ? "#ffe14a" : "#fff3a0";
    R(ox + 8, oy - 1, 4, 1, o);
    R(ox + 6, oy, 8, 1, o);
    R(ox + 5, oy + 1, 10, 7, o);
    R(ox + 4, oy + 2, 12, 4, o);
    R(ox + 7, oy + 8, 6, 1, rib);
    M(ox + 7, oy, 1, 8, rib);
    R(ox + 6, oy + 1, 1, 2, "#ffb04a");
    P(ox + 5, oy + 2, "#ffb04a");
    M(ox + 7, oy + 3, 1, 1, glow); // глаза-треугольники
    M(ox + 6, oy + 4, 3, 1, glow);
    R(ox + 9, oy + 5, 2, 1, "#c94f12");
    R(ox + 6, oy + 6, 8, 1, glow); // улыбка
    P(ox + 8, oy + 6, o);
    P(ox + 11, oy + 6, o);
    P(ox + 7, oy + 7, glow);
    P(ox + 9, oy + 7, glow);
    P(ox + 12, oy + 7, glow);
    R(ox + 9, oy - 2, 2, 1, "#2b6e2b");
    P(ox + 10, oy - 3, "#2b6e2b");
    R(ox + 11, oy - 2, 2, 1, "#5cc95c");
  }
}

export function pathOver(eq, k) {
  const { R, P, ox, oy, fr } = k;
  const f = fr || 0;
  if (eq.helmet === "path01") {
    // сияние над короной: колонки переливаются зелёным, бирюзой и сиреневым
    const cols = ["#5cffb0", "#45d1e6", "#7fe0ff", "#c77dff"];
    for (let i = 0; i < 10; i++) {
      const h = 2 + Math.round(1.5 + 1.5 * Math.sin(i * 0.9 + f * 0.45));
      for (let j = 0; j < h; j++) if ((i + j + f) % 5 !== 0) P(ox + 5 + i, oy - 1 - j, cols[Math.min(3, j)]);
    }
  }
  if (eq.helmet === "path06") {
    // лучи солнца крутятся
    for (let i = 0; i < 8; i++) {
      const an = (i / 8) * Math.PI * 2 + f * 0.12;
      for (const r of [7.2, 8.2]) {
        const x = Math.round(ox + 9.5 + Math.cos(an) * r),
          y = Math.round(oy + 3.5 + Math.sin(an) * r);
        if (y < 9) P(x, y, r < 8 ? "#ffd23f" : "#ff9a1a");
      }
    }
  }
  if (eq.helmet === "path03") {
    // росток над венком качается, бутон раскрывается
    const sw = Math.floor(f / 4) % 2;
    P(ox + 10, oy - 1, "#5cc95c");
    P(ox + 10 + sw, oy - 2, "#5cc95c");
    P(ox + 9 + sw * 2, oy - 2, "#2b9348");
    P(ox + 10 + sw, oy - 3, f % 24 < 12 ? "#ff7ab0" : "#ffd23f");
  }
  if (eq.back === "path09") {
    // листья слетают с плаща и кружат вниз
    [
      [1, 0],
      [27, 5],
      [3, 9],
    ].forEach(([x0, ph], i) => {
      const t = (f + ph * 2) % 18,
        y = 10 + t,
        x = x0 + (Math.floor(t / 3) % 2);
      if (y <= 26) {
        R(x, y, 2, 1, ["#ffd23f", "#e0304a", "#ff8a1a"][i]);
        P(x + 1, y - 1, "#a2441a");
      }
    });
  }
  if (eq.back === "path12") {
    // снежинки кружат у плаща
    [
      [2, 0],
      [27, 6],
      [25, 12],
      [4, 15],
    ].forEach(([x0, ph]) => {
      const t = (f + ph) % 20,
        y = 4 + t;
      if (y > 25) return;
      const x = x0 + (Math.floor(t / 4) % 2);
      P(x, y, "#ffffff");
      if (t % 4 === 1) {
        P(x - 1, y, "#c9f0ff");
        P(x + 1, y, "#c9f0ff");
        P(x, y - 1, "#c9f0ff");
        P(x, y + 1, "#c9f0ff");
      }
    });
  }
  if (eq.aura === "path04") {
    // Аура Орбиты: пунктир орбиты, ракета с огненным хвостом и планета с кольцом
    const at = (a) => [Math.round(15 + Math.cos(a) * 13.5), Math.round(13 + Math.sin(a) * 11.5)];
    for (let i = 0; i < 30; i += 3) {
      const [x, y] = at((i / 30) * Math.PI * 2);
      P(x, y, "#8a9ae6");
    }
    const an = f * 0.16;
    [0.42, 0.3, 0.19].forEach((dt, i) => {
      const [x, y] = at(an - dt);
      P(x, y, ["#d62839", "#ff7a1a", "#ffd23f"][i]);
    });
    // ракета: белый корпус, красный нос и стабилизаторы, голубой иллюминатор
    const [rx, ry] = at(an);
    R(rx - 1, ry - 2, 2, 4, "#e3e8f0");
    R(rx - 1, ry - 3, 2, 1, "#d62839");
    P(rx - 1, ry - 1, "#45d1e6");
    P(rx - 2, ry + 1, "#d62839");
    P(rx + 1, ry + 1, "#d62839");
    P(rx - 1 + (f % 2), ry + 2, "#ffd23f");
    // планета с кольцом — на другой стороне орбиты
    const [ax, ay] = at(an + Math.PI);
    R(ax - 1, ay - 1, 3, 3, "#ff9a4a");
    R(ax - 1, ay - 1, 2, 1, "#ffd23f");
    R(ax - 2, ay, 5, 1, "#c9f0ff");
    // маленькая голубая планета
    const [bx, by] = at(an + Math.PI / 2 + 0.6);
    R(bx, by, 2, 2, "#45d1e6");
    P(bx, by, "#c9f0ff");
  }
  if (eq.aura === "path08") {
    // Аура Звездопада: звёзды-крестики падают наискосок с длинным хвостом, по краям мерцают звёздочки
    [
      [3, 0],
      [23, 7],
      [8, 14],
    ].forEach(([x0, ph]) => {
      const t = (f + ph) % 21;
      const x = x0 + Math.floor(t / 2) - 4,
        y = t + 1;
      if (y > 26) return;
      [1, 2, 3, 4].forEach((j) => {
        const tx = x - Math.ceil(j / 2),
          ty = y - j;
        if (ty >= -4) P(tx, ty, j < 3 ? "#ffe27a" : "#c9a227");
      });
      P(x, y, "#ffffff");
      P(x - 1, y, "#ffe27a");
      P(x + 1, y, "#ffe27a");
      P(x, y - 1, "#ffe27a");
      P(x, y + 1, "#ffe27a");
    });
    [
      [1, 4],
      [28, 10],
      [2, 20],
      [27, 22],
      [15, -2],
    ].forEach(([x, y], i) => {
      if ((f + i * 3) % 7 < 3) P(x, y, "#ffe27a");
    });
  }
}
