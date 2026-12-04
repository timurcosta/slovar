// Спрайты мира 4 «Неон-город»: боссы, вторая форма Вируса, робомышь-воришка и арена «neon».
// Формат как в content/sprites.js: буква = цвет палитры, «.» пусто. BLINK — моргание и ярость.
// Перекраски: Неон-Ниндзя — спрайт ninja с палитрой neoninja, Мех Изложение — mech с mechiz,
// Автозамена 2.0 — virus с virus2.
export const SPR = {
  spambot: `
.........RR.........
........RwwR........
.........RR.........
.........GG.........
.LLLLLLLLLLLLLLLLLL.
.YBBFFFFFFFFFFFFBBy.
.YYYBBFFFFFFFFBBYYy.
.YYYYYBBFFFFBBYYYYy.
GYYYYYYYBBBBYYYYYYyG
GYYWWWYYYYYYYYWWWYyG
GYYWEWYYYYYYYYWEWYyG
LYYYYYYYYYYYYYYYYYyL
.YYYYYYKKKKKKYYYYYy.
.YYYYYYKTKKTKYYYYYy.
.yyyyyyyyyyyyyyyyyy.
....GG........GG....
...BBBB......BBBB...`,
  hacker: `
.....hhhhhhhh.....
....hHHHHHHHHh....
...hHlHHHHHHHHh...
..hHlKKKKKKKKKHh..
..hHHKQQQQQQQKHh..
..hHHKQGGQGGQKHh..
..hHHKQGGQGGQKHh..
..hHHKQQQQQQQKHh..
..hHHKQQgggQQKHh..
..hHHKKKKKKKKKHh..
...hHHHDHHHDHHh...
..hHHHHDHHHDHHHh..
.hHHHHHHHHHHHHHHh.
.hHLLLLLLLLLLLLHh.
.hSLMMMMCCMMMMLSh.
.hSLMMMCCCCMMMLSh.
..hLMMCCCCCCMMLh..
...LMMMMCCMMMML...
...LLLLLLLLLLLL...
....hhh....hhh....
...KKKK....KKKK...`,
  holo: `
......cccccc......
....ccHHHHHHcc....
..PPPPPPPPPPPPPP..
..cHHhHHHHHHHHHc..
..cHHLLLLLLLLHHc..
.cHHLLLLLLLLLLHHc.
.cHLWWWLLLLWWWLHc.
.cHLWEELLLLEEWLHc.
.cHLWEELLLLEEWLHc.
.cHHLPLLLLLLPLHHc.
.cHHLLLppppLLLHHc.
.cH.cLLLLLLLLc.Hc.
.cH..ccCCCCcc..Hc.
.cH.cCCCCCCCCc.Hc.
..h.cCDCCCCDCc.h..
...LcCCCCCCCCcL...
..PPPPPPPPPPPPPP..
...cCCCCCCCCCCc...
..cCCCCCCCCCCCCc..
...YcYcYcYcYcYc...
...bBBBBBBBBBBb...
....BBBBBBBBBB....`,
  dronebot: `
.gGGGGg......gGGGGg...
....K....KK....K......
...sKs..WWWW..sKs.....
..sWWWWWWWWWWWWWWs....
.sWWWVVVVVVVVVWWWs....
.sWWVVCcVVVVCcVVWs....
.sWWVVCCVVVVCCVVWs....
.sWWWVVVVVVVVVWWWs....
..swWWWWWRRWWWWWws....
...sswwwwwwwwwwss.....
.......K....K.........
......K......K........
.....OOOOOOOOOOO......
.....OoooRRRoooO......
.....OoooooRoooO......
.....OooooRooooO......
.....OoooRoooooO......
.....OoooRRRoooO......
.....OOOOOOOOOOO......`,
  robocat: `
.L..........L.........
.LL........LL.........
.LPL......LPL.........
.LMMLLLLLLMML.........
LMMMMMMMMMMMMD........
LMNWWMMMMMWWNMD.......
LMMWEMMMMMWEMMD.......
NNMMMMMPPMMMMMNN......
.DMMMMKMMKMMMMD.......
..DDMMMKKMMMDD....YYL.
..LMMNNNNNNMMD...NYYL.
.LMMMMMMMMMMMMD..N....
.LMMNMMMMMMNMMD..N....
.LMMMMMMMMMMMMDNN.....
.LMMNMMMMMMNMMDN......
.LMMMMMMMMMMMMD.......
..LMML.DD.LMMD........`,
  vending: `
.llllllllllllll.
lRRRRRRRRRRRRRRr
lRQQQQQQQQQQQQRr
lRQWWWQQQQWWWQRr
lRQWEWQQQQWEWQRr
lRQQQQQQQQQQQQRr
lRQQQTKTKTKTQQRr
lRRRRRRRRRRRRRRr
lRgGGGGGGGGRMMRr
lRGCYPOCYGGRMKRr
lRGCYPOCYGGRMMRr
lRGGGGGGGGGRCCRr
lRGPOCYPOGGRCCRr
lRGPOCYPOGGRCCRr
lRGGGGGGGGGRMMRr
lRRRRRRRRRRRRRRr
lRKKKKKKKKKKRRRr
lRRRRRRRRRRRRRRr
.rrrrrrrrrrrrrr.
.MM..........MM.`,
  chessbot: `
...........R........
...........K........
..........KWK.......
.........KWwWKMM....
........KWWWWWKMYM..
......KKWWWWWWWKMMM.
.....KWWKKKKWWWWKMYM
....KWWWKEcKWWWWKMMM
...KWWWWKEEKWWWWWKMM
..KWWWWWWKKWWWWWWKMY
.KWWWWWWWWWWWWWWWKMM
KWWWWWWWWWWWWWWWWKM.
KkwwwwwWWWWWWWWWKM..
.KkkKKwwwWWWWWWKM...
.....KwwWWWWWWWK....
....YYYYYYYYYYYYY...
....KWKWKWKWKWKWK...
....WKWKWKWKWKWKW...
...YYYYYYYYYYYYYYY..
..KKKKKKKKKKKKKKKKKK`,
  virus: `
...........YYYY.........
...........YKKY.........
............mM..........
...YY.......mM.......YY.
...YY.......mM.......YY.
.....m..gggggggg....m...
......mgLLLGGGGGgg.m....
......gLLLGGGGGGGGD.....
.....ggLLGGGGGGGGGDD....
.....gGGKKKKKKKKKGGD....
.....gGGKQQQQQQQKGGD....
YK...gGGKQEWQEWQKGGD..KY
YYmmmgGGKQEEQEEQKGGDmmYY
YYmmmgGGKQQQQQQQKGGDmmYY
YK...gGGKQTQTQTQKGGD..KY
.....gGGKKKKKKKKKGgD....
.....ggGGGGGGGGGGggD....
......gDGGGGGGGGggD.....
......mDDGGGGGGgDD.m....
.....m..DDDDDDDD....m...
...YY.......mM.......YY.
...YY.......mM.......YY.
...........YKKY.........
...........YYYY.........`,
  m_robomouse: `
...LL.....
..LPML....
.LMMMMMM..
PMEMMMMMMN
.MMMMMMMMN
..KK..KK..`,
};

export const PALS = {
  spambot: {
    R: "#ff3b3b",
    w: "#ffffff",
    G: "#8a96ab",
    L: "#fff3a0",
    Y: "#ffc83a",
    y: "#c98a14",
    F: "#ffe27a",
    B: "#3aa8ff",
    W: "#ffffff",
    E: "#1b1b2e",
    K: "#2a1a10",
    T: "#ffffff",
  },
  hacker: {
    h: "#1c1f30",
    H: "#3a3f5a",
    l: "#5a6080",
    K: "#12121e",
    Q: "#0b2e18",
    G: "#3dff7a",
    g: "#1fb04f",
    D: "#e8e8f0",
    L: "#c9d3e3",
    M: "#8a96ab",
    C: "#7afcff",
    S: "#f2c7a5",
  },
  holo: {
    c: "#1a6aa8",
    H: "#4aa8ff",
    h: "#b8e0ff",
    C: "#7afcff",
    L: "#d8ffff",
    W: "#ffffff",
    E: "#0a3a5a",
    P: "#ff7ad8",
    p: "#c03aa8",
    D: "#3ac8e8",
    Y: "#b8ffff",
    B: "#3a3f5a",
    b: "#8a96ab",
  },
  dronebot: {
    g: "#dfe6f0",
    G: "#a8b0c0",
    K: "#3a4258",
    s: "#8a96ab",
    W: "#f4f8ff",
    w: "#c9d3e3",
    V: "#1a2a4a",
    C: "#45d1e6",
    c: "#ffffff",
    R: "#ff3b3b",
    O: "#c98a4a",
    o: "#e0a868",
  },
  robocat: {
    L: "#c9d3e3",
    M: "#8a96ab",
    D: "#3a4258",
    P: "#ff4fd8",
    N: "#7afcff",
    W: "#7afcff",
    E: "#0a2a4a",
    K: "#1b1b2e",
    Y: "#ffd23f",
  },
  vending: {
    l: "#ff6a6a",
    R: "#e0283a",
    r: "#8a1424",
    Q: "#1a1a2e",
    W: "#7afcff",
    E: "#0a2a4a",
    T: "#ffffff",
    K: "#0a0a12",
    g: "#6a8ab0",
    G: "#2a3a5a",
    C: "#45d1e6",
    Y: "#ffd23f",
    P: "#ff7ad8",
    O: "#ff9a3a",
    M: "#c9d3e3",
  },
  chessbot: {
    K: "#2a2a3a",
    k: "#14141e",
    R: "#ff3b3b",
    W: "#f4f4f8",
    w: "#b8b8c8",
    E: "#45d1e6",
    c: "#ffffff",
    Y: "#ffd23f",
    C: "#8a96ab",
    M: "#6a6a8e",
  },
  virus: {
    Y: "#ffd23f",
    K: "#3a4258",
    m: "#c9d3e3",
    M: "#8a96ab",
    G: "#b6ff3a",
    g: "#7ad62a",
    D: "#2f7a1a",
    L: "#f0ffc0",
    Q: "#10202a",
    E: "#ff3ad8",
    W: "#ffffff",
    T: "#7afcff",
  },
  virus2: {
    Y: "#ff4fd8",
    K: "#3a1a4a",
    m: "#e0e8ff",
    M: "#8a96ab",
    G: "#7afcff",
    g: "#3ac8e8",
    D: "#1a5a8a",
    L: "#e0ffff",
    Q: "#1a0a2a",
    E: "#b6ff3a",
    W: "#ffffff",
    T: "#ff4fd8",
  },
  m_robomouse: { L: "#c9d3e3", M: "#8a96ab", P: "#ff4fd8", E: "#7afcff", K: "#3a4258", N: "#7afcff" },
  // Неон-Ниндзя: спрайт ninja, чёрный с маджентой и цианом
  neoninja: {
    N: "#1a1a2a",
    D: "#0c0c16",
    V: "#2ad8ff",
    S: "#f2c7a5",
    K: "#0c0c16",
    W: "#ffffff",
    E: "#1b1b1b",
    R: "#ff4fd8",
    Y: "#7afcff",
    H: "#b02aa8",
  },
  // Мех Изложение: спрайт mech, белый с неон-голубым
  mechiz: {
    M: "#e8eef8",
    L: "#ffffff",
    D: "#5a6a8a",
    V: "#2ad8ff",
    C: "#7afcff",
    R: "#ff4fd8",
    Y: "#7afcff",
    K: "#1b1b2e",
  },
};

export const BLINK = {
  spambot: { W: "Y", E: "Y" },
  hacker: { G: "Q" },
  holo: { W: "L", E: "L" },
  dronebot: { C: "V", c: "V" },
  robocat: { W: "M", E: "M" },
  vending: { W: "Q", E: "Q" },
  chessbot: { E: "w", c: "w" },
  virus: { E: "Q", W: "Q" },
  virus2: { E: "Q", W: "Q" },
  m_robomouse: { E: "M" },
  neoninja: { W: "S", E: "S" },
  mechiz: { V: "D" },
};

// цифра 3×5 для неоновой вывески (латиницы на вывесках нет)
const DIGIT = {
  2: ["###", "..#", "###", "#..", "###"],
  4: ["#.#", "#.#", "###", "..#", "..#"],
};
const WIN = ["#45d1e6", "#ff4fd8", "#ffd23f", "#9df5ff"];

/**
 * Тема арены «Неон-город»: ночное небо, небоскрёбы по краям (середина свободна для бойцов), мигающие окна,
 * провода, неоновые вывески «2» и «24» (двойки круглосуточно), асфальт с неоновой кромкой и лужами.
 * d — кисти render/arena.js: R, sky, disc, stars, ground, rng, W, H, G.
 */
export function neon(d, fr) {
  const { R, sky, stars, ground, rng, W, G } = d;
  sky(["#0a0320", "#110630", "#1a0a40", "#25104e", "#30145a"]);
  stars(8, G * 0.35, ["#ffffff", "#ffd1f0", "#9df5ff"], fr, 57);
  // дальний город — низкий тёмный силуэт по всей ширине
  const r0 = rng(17 + W);
  for (let x = 0; x < W;) {
    const bw = 3 + Math.floor(r0() * 5),
      bh = Math.round(G * (0.12 + r0() * 0.16));
    R("#1c0b38", x, G - bh, bw, bh);
    if (r0() < 0.5) R("#3a1a5a", x + 1, G - bh + 2);
    x += bw;
  }
  // ближние небоскрёбы: высокие по краям, ниже к середине
  const r = rng(29 + W);
  const tower = (x, bw, bh, side) => {
    const top = G - bh;
    R("#120624", x, top, bw, bh);
    R("#2a1048", side < 0 ? x + bw - 1 : x, top, 1, bh); // грань к свету
    for (let wy = top + 2, j = 0; wy < G - 1; wy += 2, j++)
      for (let wx = x + 1, i = 0; wx < x + bw - 1; wx += 2, i++) {
        const k = Math.floor(r() * 997);
        if (k % 3 === 0) continue; // тёмное окно
        if ((fr + k) % 41 < 3) continue; // мигнуло
        R(WIN[k % WIN.length], wx, wy);
      }
    // антенна с красным огоньком
    R("#120624", x + (bw >> 1), top - 3, 1, 3);
    if (fr % 8 < 5) R("#ff3b3b", x + (bw >> 1), top - 4);
    return top;
  };
  const lw = Math.max(9, Math.round(W * 0.16)),
    lTop = tower(0, lw, Math.round(G * 0.78), -1),
    l2Top = tower(lw + 1, 6, Math.round(G * 0.52), -1),
    rw = Math.max(9, Math.round(W * 0.15)),
    rTop = tower(W - rw, rw, Math.round(G * 0.72), 1),
    r2Top = tower(W - rw - 7, 6, Math.round(G * 0.46), 1);
  // провода между крышами провисают дугой, по ним бежит огонёк
  const wire = (x0, y0, x1, y1, sag, c) => {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / Math.max(1, x1 - x0);
      R(c, x, Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)));
    }
    const t = ((fr * 1.5) % (x1 - x0 + 20)) / Math.max(1, x1 - x0);
    if (t <= 1) R("#7afcff", Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)));
  };
  wire(lw, lTop + 3, W - rw - 1, rTop + 4, 6, "#3a2a5a");
  wire(lw + 6, l2Top + 2, W - rw - 8, r2Top + 2, 4, "#2a1d44");
  // неоновые вывески: «2» в розовой рамке слева, «24» в голубой справа; иногда мигают
  const sign = (x, y, text, c, glow, on) => {
    const w = text.length * 4 + 3;
    R(on ? glow : "#2a1d44", x - 1, y - 1, w + 2, 11);
    R("#0a0414", x, y, w, 9);
    if (!on) return;
    R(c, x, y, w, 1);
    R(c, x, y + 8, w, 1);
    R(c, x, y, 1, 9);
    R(c, x + w - 1, y, 1, 9);
    [...text].forEach((ch, n) =>
      DIGIT[ch].forEach((row, j) => [...row].forEach((p, i) => p === "#" && R(c, x + 2 + n * 4 + i, y + 2 + j))),
    );
  };
  sign(2, lTop + 4, "2", "#ff4fd8", "#4a0a3a", fr % 53 > 2);
  sign(W - rw + 1, rTop + 5, "24", "#7afcff", "#0a3a4a", fr % 37 !== 5);
  // асфальт: неоновая кромка, разметка, отблески в лужах
  ground("#140f22", "#ff4fd8");
  for (let i = 2; i < W; i += 8) R("#3a2a5a", i, G + 2, 4, 1);
  const pr = rng(43 + W);
  for (let i = 0; i < 3; i++) {
    const px = Math.round(pr() * (W - 6)),
      c = WIN[(i + (fr >> 3)) % WIN.length];
    R(c, px, G + 1, 2, 1);
    R("#2a1d44", px + 2, G + 1, 2, 1);
  }
}
