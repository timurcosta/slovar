// Спрайты мира 5 «Чернильная Бездна» и финала Акта 2: боссы, формы Императора, щупальце-воришка, арена «abyss».
// Формат как в content/sprites.js: буква = цвет палитры, «.» пусто. BLINK — моргание и ярость.
// Перекраски: Кальмар Каракуля — octopus с палитрой kalmar, Эхо Короля — shadow с echo, Чернильный Дракон —
// dragon2 с inkdragon, Император Хаоса — emperor с emperor3.
export const SPR = {
  eater: `
.......PPPPPP.......
.....PPLLLLPPPP.....
....PLLPPPPPPPPD....
...PLPDDPPPPDDPPD...
..PLPWWWWPPWWWWPPD..
..PLPWWWWPPWWWWPPD..
.PPPPWWEWPPWEWWPPPD.
.PPPPPWWPPPPWWPPPPD.
.PKKKKKKKKKKKKKKKKD.
.PKTTTMTTTMTTTMTTKD.
.PKMTMMMTMMMTMMMTKD.
.PKMMMRRRRRRRMMMMKD.
.PKMMTMMMTMMMTMMMKD.
.PKTTTTTTTTTTTTTTKD.
.DDKKKKKKKKKKKKKKDS.
HHPYYYYYYYYYYYYYYDSH
HH.PBBBBBBBBBBBBD.HH
....PBRRBBBBRRBD....
.....DDDD..DDDD.....`,
  quill: `
..........KK.....
.........KVVK....
........KLVVK....
.......KLGBGK....
......KLGBGGGK...
.....KLGBGGBGGK..
....KLGKKGGGKKGK.
...KLGWWWGGGWWWGK
...KLGWEWGGGWEWGK
..K.KLGGGGGGGGGGK
...KLGGKTKTKTKGGK
...KLGGGKKKKKGGK.
....KLGBGGSGGBGK.
...K.KLGBGSGBGK..
.....KLGGBSBGGK..
......KLGBSBGK...
.......KLGSGK....
........KLSK.....
.........VSV.....
.........VvV.....
..........V......
..........I......
.........III.....`,
  blotgran: `
.....CC.CC.CC...
....CNNCNNCNNC..
...CNNNNNNNNNNC.
..CNNNNNNNNNRRC.
..CNNNNNNNNNRRC.
.CCBBBBBBBBBBCC.
C.BBBBBBBBBBBB.C
.BBGGGGBBGGGGBB.
.BBGWWGGGGWWGBB.
BBBGWEGBBGWEGBBB
BBBGGGGBBGGGGBBB
BLBBBBBBBBBBBBBB
BLBBBKKKKKKBBBBB
.BBBBKRRRRKBBBB.
.BBBBBKKKKBBBBB.
.SSSSSSSSSSSSSS.
.BBsSSSSSSSSsBB.
.B.BBsSSSSsBB.B.
B...BB.ss.BB...B
....B..B...B....
.......B........`,
  whiteout: `
.....CCCCC.......
....CLCCCCC......
....CLCCCCC......
....DDDDDDD...WW.
.....NNNNN....WW.
...SSSSSSSSS..hh.
..SWWSSSSSSSSShh.
..SWSSSSSSSSSShh.
..SWSEESSSEESShh.
..SWSEwSSSEwSSh..
..SWSSSSSSSSSSS..
..SWSSSKKKKSSSS..
..SWSSSSSSSSSSS..
..GGGGGGGGGGGGG..
..GgGgGgGgGgGgG..
..GGGGGGGGGGGGG..
..SWSSSSSSSSSSS..
..SSSSSSSSSSSSS..
...SSSSSSSSSSS...
....DD.....DD....
...DDD.....DDD...`,
  kol: `
.........RRRRR...
........RLLLLRD..
.......RLRRRRRD..
......RLRRRRRRD..
.....RLRRRRRRRD..
....RLRRKKRRKKD..
...RLRRRRRKRKRD..
..RLRRWWWRRWWWD..
..RRDRWEWRRWEWD..
...DDRWWWRRWWWD..
.....RRRRRRRRRD..
....KKKKRRRKKKKD.
...KK.KKKKKKK.KK.
.....RRRKKKRRRD..
.....RRRRRRRRRD..
.....RRRRRRRRRD..
.....RLRRRRRRRD..
...RRLLRRRRRRRRD.
..RLLLLLLLLLLLLRD
..RRRRRRRRRRRRRRD
...DDDDDDDDDDDDD.`,
  inkknight: `
...........PPP......
..........PpPPP.....
.........PpP.PPP....
......LLLPPA...PP...
.....LLLLAAAD...P...
....LLLAAAAAAD......
....LLAAAAAAAD...N..
....AKKKKKKKKD..NWN.
....AKVUKKUVKD..NWN.
....AKKKKKKKKD..NWN.
....ALKAKAKADD..NWN.
..LLLLAAAAAALLLLNWN.
.SSSSSLAAAALLADDNWN.
SWWWWWSLAAAAAALDDGD.
SWWIIWSALLAAAALDDG..
SWIIIWSALAAAAADD....
SWWIIWSAAAAAAADD....
.SWWWS.LAAPPAADD....
..SWS..LAA..ADD.....
...S..LAAD..LADD....`,
  emperor: `
...............Q..........
..............Qq..........
.Q.........gGGg...........
QqQ.......BBIIBB..........
QqQ....G..BIIIIB..G.......
QqQ...GRG.BwIIwB.GRG......
QqQ...GGGGGGGGGGGGGG......
.q....gCgYgCggCgYgCg......
.SVV.KKFFhhFFFFhhFFKK.VV..
.SvVKFKKFFFFFFFFFFKKFKVvV.
.SvVKFFFKKFFFFFFKKFFFKVvV.
.SvVKFEWEEFFFFFFEEWEFKVvV.
.SvVKFEEPEFFFFFFEPEEFKVvV.
.SvVKfFKTKTKTTKTKTKFfKVvV.
.SVvVKffFKKKKKKKKFffKVvV..
.HHmGGGGMMMVvvVMMMGGGGK...
.HHMYYYYMMMVvvVMMMYYYYMK..
.SmMMMMMMMVvGGvVMMMMMMMK..
.SMMMMMMMMVvRRvVMMMMMMMMK.
.SMMMMMMMVvvRRvvVMMMMMMMK.
.SMMMMMMMVvvYYvvVMMMMMMMK.
mSMMMMMMVvvvvvvvvVMMMMMMMK
mSMMMMMMVvvvvvvvvVMMMMMMMK
mSMMMMMVvvvvvvvvvvVMMMMMMK
GgGGGGGGGGGGGGGGGGGGGGGGGG
.KKKKKKKKKKKKKKKKKKKKKKKK.`,
  emperor2: `
.............G..G..G....
.............GRGGGRG....
............gGGGGGGGg...
.......BBBBBBBBBBBBB....
.....BBLLLBBBBBBBBBBBB..
....BLLBBBBBBBBBBBBBBBD.
...BLBWWWWBBBBWWWWBBBBD.
..BBLBWEPWBBBBWPEWBBBBD.
..BLBBWEEWBBBBWEEWBBBBBD
.BBLBBBWWBBBBBBWWBBBBBBD
.BBBBKKKKKKKKKKKKKKBBBBD
.BBBKTTKTTKTTKTTKTTKBBBD
BBBBKMMMMMMMMMMMMMMKBBBD
BBBBKMTMMTMMTMMTMMTKBBBD
BLBBBKKKKKKKKKKKKKKBBBBD
BBBBBBBBBBBBBBBBBBBBBBBD
.DBBBBBBBBBBBBBBBBBBBBD.
BBD..BBB..BBBB..BBB..DBB
BSD..BSB..BSSB..BSB..DSB
BB...BBB...BB...BBB...BB
BS....BSB..BB..BSB....SB
BB.....BB.BSSB.BB.....BB
.BB....SB.B..B.BS....BB.
..BB....B.B..B.B....BB..`,
  m_tentacle: `
.BBB..
BS..B.
B...BS
....BB
...BSB
..BBB.
..BSB.
.BBB..`,
};

export const PALS = {
  eater: {
    P: "#8a4fd6",
    L: "#c9a0ff",
    D: "#4a2a8a",
    W: "#ffffff",
    E: "#1b1030",
    K: "#2a0f2a",
    T: "#ffffff",
    M: "#6a1a3a",
    R: "#ff7ab0",
    Y: "#ffd23f",
    B: "#fff6e0",
    S: "#8ad8ff",
    H: "#c9a0ff",
  },
  quill: {
    K: "#0c0818",
    L: "#a898e0",
    G: "#3e3468",
    B: "#5e5294",
    W: "#ffffff",
    E: "#c9a0ff",
    T: "#ffffff",
    S: "#e8e0ff",
    V: "#b46bff",
    v: "#e0c0ff",
    I: "#5a4fd6",
  },
  blotgran: {
    B: "#7a4fd6",
    L: "#b89aff",
    W: "#ffffff",
    E: "#1a0f3a",
    K: "#1a0f3a",
    R: "#ff7aa8",
    C: "#fff6ff",
    N: "#ff9ec4",
    G: "#ffd23f",
    S: "#3ac4b0",
    s: "#1f8a7a",
  },
  whiteout: {
    C: "#45a8ff",
    L: "#a8dcff",
    D: "#1f5ab0",
    N: "#b8c4d8",
    S: "#e3ecf8",
    W: "#ffffff",
    K: "#1b1b2e",
    E: "#1b1b2e",
    w: "#ffffff",
    G: "#45a8ff",
    g: "#ffffff",
    h: "#8a96ab",
  },
  kol: {
    R: "#e0283a",
    L: "#ff7a7a",
    D: "#8a1424",
    K: "#1b0a10",
    W: "#ffffff",
    E: "#1b0a10",
  },
  inkknight: {
    P: "#b46bff",
    p: "#e0c0ff",
    A: "#6a5ea8",
    L: "#b4a8e4",
    D: "#40367a",
    K: "#140c26",
    V: "#e8b0ff",
    U: "#ffffff",
    N: "#8a96ab",
    W: "#e3e8f0",
    S: "#c9d3e3",
    I: "#2a1a6a",
    G: "#ffd23f",
  },
  emperor: {
    Q: "#f4ecff",
    q: "#b46bff",
    S: "#ffd23f",
    g: "#c08a1a",
    G: "#ffd23f",
    Y: "#fff3a0",
    R: "#ff3a6a",
    C: "#45d1e6",
    B: "#a8f0ff",
    I: "#2a1a6a",
    w: "#7a6aff",
    V: "#7a3ad6",
    v: "#b46bff",
    F: "#3a54c0",
    f: "#24388a",
    h: "#8aa0f0",
    P: "#2a0a3a",
    K: "#0a0614",
    E: "#ffe14a",
    W: "#ffffff",
    T: "#ffffff",
    M: "#262048",
    m: "#4a3f7a",
    H: "#3a2a7a",
  },
  // Император Хаоса: тот же спрайт, золото и радужно-фиолетовое сияние
  emperor3: {
    Q: "#ffffff",
    q: "#ff7af0",
    S: "#ffe14a",
    g: "#ffb000",
    G: "#ffe14a",
    Y: "#ffffff",
    R: "#ff4fd8",
    C: "#7afcff",
    B: "#ffffff",
    I: "#b46bff",
    w: "#7afcff",
    V: "#ff4fd8",
    v: "#ffb0f0",
    F: "#7a2ad6",
    f: "#5a1aa8",
    h: "#ffb0f0",
    P: "#2a0a3a",
    K: "#2a0a3a",
    E: "#7afcff",
    W: "#ffffff",
    T: "#ffffff",
    M: "#4a1a8a",
    m: "#7a3ad6",
    H: "#5a2ab0",
  },
  emperor2: {
    G: "#ffd23f",
    g: "#c08a1a",
    R: "#ff3a6a",
    B: "#2a2a8a",
    L: "#5a5ad6",
    D: "#141450",
    W: "#fff3a0",
    E: "#ffd23f",
    K: "#0a0614",
    P: "#0a0614",
    T: "#ffffff",
    M: "#3a1a5a",
    S: "#b46bff",
  },
  m_tentacle: { B: "#2a2a8a", S: "#b46bff" },
  // перекраски
  kalmar: { P: "#1f3a8a", W: "#7afcff", K: "#0a0f2a" },
  echo: { Q: "#d9c27a", G: "#fff3c0", W: "#ffffff", K: "#4a4658", D: "#6a6478", P: "#8a8498", F: "#b8b0a0" },
  inkdragon: {
    G: "#4e3c86",
    N: "#2a1c52",
    H: "#0d0818",
    E: "#7afcff",
    K: "#111111",
    T: "#ffffff",
    A: "#b46bff",
    B: "#7a3ad6",
    F: "#9a5cff",
    Y: "#e8c8ff",
  },
};

export const BLINK = {
  eater: { W: "P", E: "P" },
  quill: { W: "G", E: "G" },
  blotgran: { W: "B", E: "B" },
  whiteout: { E: "S", w: "S" },
  kol: { W: "R", E: "R" },
  inkknight: { V: "K", U: "K" },
  emperor: { E: "F", W: "F", P: "F" },
  emperor3: { E: "F", W: "F", P: "F" },
  emperor2: { W: "B", E: "B", P: "B" },
  m_tentacle: { S: "B" },
  kalmar: { W: "P" },
  echo: { G: "K", W: "K" },
  inkdragon: { E: "G" },
};

// буквы 3×5 для летающих букв Бездны (только кириллица)
const GLYPH = {
  Ж: ["#.#", "###", ".#.", "###", "#.#"],
  Б: ["###", "#..", "###", "#.#", "###"],
  Ш: ["#.#", "#.#", "#.#", "#.#", "###"],
  Я: ["###", "#.#", "###", ".##", "#.#"],
  Ф: [".#.", "###", "#.#", "###", ".#."],
};
const FLY = Object.keys(GLYPH);

/**
 * Тема арены «Чернильная Бездна»: тёмно-фиолетовая бездна, вдали светится Чернильница Хаоса, наверху и по краям
 * кружат страницы и буквы, внизу течёт чернильная река. d — кисти render/arena.js: R, sky, disc, stars, ground,
 * rng, W, H, G; fr — кадр анимации.
 */
export function abyss(d, fr) {
  const { R, sky, disc, stars, ground, rng, W, G } = d;
  sky(["#07041a", "#0d0726", "#140a34", "#1b0d42", "#231050"]);
  stars(10, G * 0.6, ["#8a6ad8", "#5a4fd6", "#c9a6ff"], fr, 57);
  // Чернильница Хаоса далеко в глубине, высоко над бойцами: тёмный силуэт в фиолетовом сиянии, сияние дышит
  const ix = Math.round(W * 0.5),
    iy = Math.round(G * 0.3) + 4,
    pulse = fr % 12 < 6 ? 1 : 0;
  disc(ix, iy - 2, 8 + pulse, "#22104e");
  disc(ix, iy - 2, 6, "#331a74");
  disc(ix, iy - 2, 4, "#4a26a0");
  R("#0c0620", ix - 4, iy - 3, 9, 5); // склянка
  R("#0c0620", ix - 2, iy - 5, 5, 2); // горлышко
  R("#5a3ac0", ix - 4, iy - 3, 1, 4); // блик на стекле
  R("#c08a1a", ix - 1, iy - 1, 3, 1); // золотая наклейка
  R("#c9a6ff", ix - 3, iy - 6, 7, 1); // светящийся край горлышка
  R("#ffffff", ix, iy - 6);
  R("#2a1a6a", ix - 3, iy + 1, 7, 1); // чернила за стеклом
  // из горлышка поднимается чернильный дымок
  for (let k = 0; k < 4; k++) {
    const t = (fr + k * 5) % 20;
    R(k % 2 ? "#5a3ab0" : "#3e2a8a", ix + Math.round(Math.sin((fr + k * 7) / 4) * 1.5), iy - 7 - t * 0.6);
  }
  // далёкие острые скалы по краям
  for (let i = 0; i < W; i++) {
    const e = Math.min(i, W - 1 - i) / W, // 0 у края, 0.5 в середине
      h = Math.round(G - 2 - Math.max(0, 0.22 - e) * 40 - 1.5 * Math.abs(Math.sin(i / 2.3)));
    if (e < 0.22 && h < G - 2) R("#120a2e", i, h, 1, G - h);
  }
  // страницы Словаря кружат наверху и по краям, медленно переворачиваясь
  const r = rng(131 + W);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? r() * 0.22 : 0.78 + r() * 0.2,
      px = Math.round(W * (i < 2 ? side : i === 2 ? 0.28 : 0.66) + Math.sin((fr + i * 9) / 9) * 2),
      py = Math.round(2 + r() * (i < 2 ? G * 0.55 : 3) + Math.sin((fr + i * 5) / 6) * 1.5),
      flip = (fr + i * 7) % 16 < 3; // страница повернулась ребром
    if (flip) {
      R("#c9c0ee", px + 2, py, 1, 4);
      continue;
    }
    R("#e8e0ff", px, py, 5, 4);
    R("#c9c0ee", px + 4, py + 1, 1, 3); // загнутый край
    R("#8a80c0", px + 1, py + 1, 3, 1); // строчки
    R("#8a80c0", px + 1, py + 2, 2, 1);
  }
  // буквы медленно всплывают из бездны и гаснут наверху
  for (let i = 0; i < 3; i++) {
    const g = GLYPH[FLY[(i * 2 + Math.floor(fr / 40)) % FLY.length]],
      span = G - 6,
      t = (fr * 0.25 + i * (span / 3)) % span,
      bx = Math.round(W * [0.08, 0.92, 0.34][i] - 1 + Math.sin((fr + i * 11) / 7) * 1.5),
      by = Math.round(G - 6 - t),
      c = t > span * 0.75 ? "#3e2a8a" : "#7a5ad6";
    g.forEach((row, j) => [...row].forEach((p, k) => p === "#" && R(c, bx + k, by + j)));
  }
  // чернильная река: тёмная, гребешки волн бегут к герою (влево)
  ground("#1a1650", "#5a4fd6");
  for (let i = 0; i < W + 8; i += 8) {
    const x = (((i - fr * 0.6) % (W + 8)) + W + 8) % (W + 8);
    R("#3a32a8", x, d.G + 1, 3, 1);
    R("#8a80ff", x + 1, d.G + 1, 1, 1);
  }
  for (let i = 4; i < W; i += 11) R("#2a2480", (i + fr * 0.3) % W, d.G + 2, 2, 1);
}
