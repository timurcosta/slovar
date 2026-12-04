// Питомцы: спрайты (два кадра), палитры, тюбетейки, атаки в бою.

// second animation frame for each pet: blink, tail wag, wing flap, propellers
export const PET_SPR2 = {
  cactuspet: `
......FF...
.....FfF...
.....F.....
....LGGG...
...LGGGGG..
.S.LGGGGGS.
...GEWGEW..
G..GGGGGG..
G.SGGMMGG.G
GGGgGGGgGGG
...gGGGgGS.
...GGGGGG..
..RRRRRRRR.
...PPPPPP..
...PpPPpP..
....PPPP...`,
  cat: `
..E.....E...
..EE...EE...
..EFFFFFE...
.FFFFFFFFF..
.FFMFNFMFF..
..FFMMMFF...
...LLLLL....
..LLLLLLL..E
..LSLLLSL..E
..LLLLLLL.EE
..PP.L.PPLL.`,
  robodog: `
............A.....
............A.....
...........MMM....
..........MMDDM...
..........MRRDMM..
..T.......MMMMML..
...T.....DDMMM....
...T....DDMM......
...DDMMMMMMMD.....
...MCMMMCMMMD.....
...DMMMMMMMD......
....D.D.D.D.......
....M.M.M.M.......
...LL.LL.LLLL.....`,
  minidragon: `
.............H..H.
..............HH..
.............GGGG.
............GGKGGG
............GGGGWR
..B.........GGG.WR
..BBB......GGG....
..BMMBBB..GGG.....
..SBMMMMBGGG......
.SGSBMMMMBGY......
TGGGGBBBBBYY......
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  drone: `
..YY........YY..
...L........L...
...DDDDDDDDDD...
..DMMMMMMMMMMD..
..DMCCMMMMRRMD..
..DMMMMMMMMRMD..
...DDMMMMMMDD...
.....D....D.....
....DD....DD....`,
  cyberwolf: `
.........A........
..........A.......
.......DDDDD......
......DGGGGGDBBBBB
......DGCGGGDBBBBR
..DDDDDDDDDDDDD...
.DGGGGGGGGGGGGGD..
.DGYGGGGGGGGGYGD..
..TTTTTTTTTTTTT...
.TTWTTWTTWTTWTTW..
..TTTTTTTTTTTTT...`,
  darkdragon: `
.............H..H.
..............HH..
.............GGGG.
............GGKGGG
............GGGGWR
..B.........GGG.WR
..BBB......GGG....
..BMMBBB..GGG.....
..SBMMMMBGGG......
.SGSBMMMMBGY......
TGGGGBBBBBYY......
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  phoenixpet: `
..........YY....
.........YRRR...
....Y....RRKRY..
...YRY...RRRR...
YY.YRRY.RRRR....
YRY.YRRRRRRR....
.YRY.RRRRRRR....
..YRRRRRRRRR....
...YYRRRRRR.....
.....YYRRR......
.......K.K......
.......K.K......`,
  stardragon: `
.............H..H.
..............HH..
.............GGGG.
............GGKGGG
............GGGGWR
..B.........GGG.WR
..BBB......GGG....
..BMMBBB..GGG.....
..SBMMMMBGGG......
.SGSBMMMMBGY......
TGGGGBBBBBYY......
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
};
export const PET_SPR = {
  cactuspet: `
.....FF....
....FfF....
.....F.....
....LGGG...
...LGGGGG..
.S.LGGGGGS.
...GEWGEW..
G..GGGGGG..
G.SGGMMGG.G
GGGgGGGgGGG
...gGGGgGS.
...GGGGGG..
..RRRRRRRR.
...PPPPPP..
...PpPPpP..
....PPPP...`,
  cat: `
..E.....E...
..EE...EE...
..EFFFFFE...
.FFKFFFKFF..
.FFFFNFFFF..
..FFMMMFF...
...LLLLL....
..LLLLLLL...
..LSLLLSL..E
..LLLLLLL.EE
..PP.L.PPLL.`,
  robodog: `
............A.....
............A.....
...........MMM....
..........MMDDM...
..........MRRDMM..
..........MMMMML..
.T.......DDMMM....
..T.....DDMM......
...DDMMMMMMMD.....
...MCMMMCMMMD.....
...DMMMMMMMD......
...D.D...D.D......
...M.M...M.M......
..LL.LL.LL.LL.....`,
  minidragon: `
..B...............
..BB.........H..H.
..BMB.........HH..
..BMMB.......GGGG.
..BMMMB.B...GGKGGG
..BMMMMBMB..GGGGWR
...BMMMMMB..GGG.WR
....BMMMMB.GGG....
..S.SBMMBSGGG.....
.SGSGSGGGGGGY.....
TGGGGGGGGGGYY.....
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  drone: `
.YYYY......YYYY.
...L........L...
...DDDDDDDDDD...
..DMMMMMMMMMMD..
..DMCCMMMMRRMD..
..DMMMMMMMMRMD..
...DDMMMMMMDD...
.....D....D.....
....DD....DD....`,
  cyberwolf: `
..........A.......
..........A.......
.......DDDDD......
......DGGGGGDBBBBB
......DGCGGGDBBBBR
..DDDDDDDDDDDDD...
.DGGGGGGGGGGGGGD..
.DGYGGGGGGGGGYGD..
..TTTTTTTTTTTTT...
.TWTTWTTWTTWTTWT..
..TTTTTTTTTTTTT...`,
  darkdragon: `
..B...............
..BB.........H..H.
..BMB.........HH..
..BMMB.......GGGG.
..BMMMB.B...GGKGGG
..BMMMMBMB..GGGGWR
...BMMMMMB..GGG.WR
....BMMMMB.GGG....
..S.SBMMBSGGG.....
.SGSGSGGGGGGY.....
TGGGGGGGGGGYY.....
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  phoenixpet: `
..........YY....
.........YRRR...
.........RRKRY..
.........RRRR...
YY......RRRR....
YRY..YYRRRRR....
.YRYYRRRRRRR....
..YRRRRRRRRR....
...YYRRRRRR.....
.....YYRRR......
.......K.K......
.......K.K......`,
  stardragon: `
..B...............
..BB.........H..H.
..BMB.........HH..
..BMMB.......GGGG.
..BMMMB.B...GGKGGG
..BMMMMBMB..GGGGWR
...BMMMMMB..GGG.WR
....BMMMMB.GGG....
..S.SBMMBSGGG.....
.SGSGSGGGGGGY.....
TGGGGGGGGGGYY.....
TTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
};
export const PET_PAL = {
  cactuspet: {
    G: "#3fa34d",
    g: "#2b7a36",
    L: "#8ee07a",
    S: "#f2eecb",
    E: "#141a33",
    W: "#ffffff",
    M: "#e8607a",
    F: "#ff7ab0",
    f: "#ffd23f",
    R: "#e0844f",
    P: "#c0602f",
    p: "#8a3e1e",
  },
  cat: {
    L: "#d8d2dc",
    F: "#c9c2d2",
    E: "#8f8cab",
    K: "#e08a2a",
    O: "#2a1a10",
    N: "#e8a0b0",
    M: "#9a96ae",
    P: "#eeeaf2",
    S: "#bdb5c8",
  },
  robodog: { M: "#4a5670", D: "#2a2f4a", R: "#ff3b3b", C: "#45d1e6", L: "#9aa7bd", A: "#ff3b3b", T: "#4a5670" },
  minidragon: {
    G: "#2b9348",
    D: "#1b5e30",
    Y: "#d9c36a",
    K: "#ffd23f",
    H: "#f2e6c9",
    B: "#1b5e30",
    M: "#7fc8a9",
    R: "#ff7a1a",
    T: "#1b5e30",
    S: "#1b5e30",
    W: "#ffffff",
  },
  drone: { C: "#45d1e6", M: "#6f7d93", D: "#2a2f4a", R: "#ff3b3b", Y: "#c9d3e3", L: "#4a5670" },
  cyberwolf: {
    G: "#6b7a5a",
    D: "#3a4630",
    B: "#4a5670",
    R: "#ff7a1a",
    C: "#45d1e6",
    Y: "#ffd23f",
    T: "#2a2f2a",
    W: "#9aa7bd",
    A: "#9aa7bd",
  },
  darkdragon: {
    G: "#3d2a6b",
    D: "#1b1446",
    Y: "#ff4fd8",
    K: "#ff3b3b",
    H: "#c9c3d3",
    B: "#1b1446",
    M: "#7a4fd6",
    R: "#ff4fd8",
    T: "#1b1446",
    S: "#1b1446",
    W: "#ffffff",
  },
  phoenixpet: { R: "#f0501a", Y: "#ffd23f", K: "#5a2a10" },
  stardragon: {
    G: "#2f55c8",
    D: "#1b2f7a",
    Y: "#ffd23f",
    K: "#ffffff",
    H: "#fff3a0",
    B: "#1b2f7a",
    M: "#a8f0ff",
    R: "#45d1e6",
    T: "#1b2f7a",
    S: "#1b2f7a",
    W: "#ffffff",
  },
};
// where each pet's head is, per animation frame: [left x, band row, width] in sprite pixels
export const PET_CAP = {
  cactuspet: [
    [4, 3, 4],
    [4, 3, 4],
  ],
  cat: [
    [3, 2, 5],
    [3, 2, 5],
  ],
  robodog: [
    [10, 2, 5],
    [10, 2, 5],
  ],
  minidragon: [
    [13, 2, 4],
    [13, 1, 4],
  ],
  darkdragon: [
    [13, 2, 4],
    [13, 1, 4],
  ],
  stardragon: [
    [13, 2, 4],
    [13, 1, 4],
  ],
  drone: [
    [6, 1, 5],
    [6, 1, 5],
  ],
  cyberwolf: [
    [7, 2, 5],
    [7, 2, 5],
  ],
  phoenixpet: [
    [9, 0, 4],
    [9, 0, 4],
  ],
};
export const PET_ATK = {
  cactuspet: "needles",
  cat: "pounce",
  robodog: "bite",
  minidragon: "breath",
  darkdragon: "breath",
  stardragon: "breath",
  drone: "laser",
  cyberwolf: "shell",
  phoenixpet: "swoop",
};
export const BREATH = {
  minidragon: ["#ffd23f", "#ff7a1a"],
  darkdragon: ["#ffb0f0", "#ff4fd8"],
  stardragon: ["#ffffff", "#45d1e6"],
};

// ---------- рост питомцев и яйца ----------

/** Ступени роста питомца: сколько верных ответов с ним надето, бонус к урону питомца (в мелких числах, ×10 на экране). */
export const PET_STAGES = [
  { name: "Малыш", at: 0, dmg: 0 },
  { name: "Взрослый", at: 500, dmg: 1, to: "взрослого" },
  { name: "Легенда", at: 2000, dmg: 2, to: "легенды" },
];
/** Ступень по числу верных ответов: 0 — малыш, 1 — взрослый, 2 — легенда. */
export const petStage = (n = 0) => PET_STAGES.reduce((s, st, i) => (n >= st.at ? i : s), 0);

/**
 * Яйца: за первую победу над боссом (по имени) — яйцо, оно вылупляется за need верных ответов.
 * Новое яйцо — одна запись. egg — цвета скорлупы: фон, пятна, тень.
 */
export const PET_EGGS = [
  { pet: "cactuspet", boss: "Кактус Колючка", need: 50, egg: ["#e9f5d0", "#5fbf5a", "#b5cf98"] },
];
export const EGG_OF = Object.fromEntries(PET_EGGS.map((e) => [e.pet, e]));
