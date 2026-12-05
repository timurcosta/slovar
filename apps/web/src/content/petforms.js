// Эволюция питомцев: облик, имя ступени и ульта у каждого питомца на ступенях «взрослый» и «легенда»
// (ступени и пороги — PET_STAGES в content/pets.js). Только данные и чистые функции: рисует render/hero.js.
import { PET_CAP, PET_PAL, PET_SPR, PET_SPR2 } from "./pets.js";

/*
 * Облик ступени — целый спрайт (формат content/sprites.js) поверх палитры питомца (PET_PAL + pal ступени).
 * Левый нижний угол совпадает с малышом: облик растёт вверх и вправо (влево нельзя — там край холста героя).
 * Второй кадр, если не задан spr2, получается сам: где у малыша кадры различаются (моргание, хвост, лапы),
 * берутся пиксели второго кадра малыша. fx — мерцание (искры, пламя): [кадр 1, кадр 2] поверх, от верхней строки облика.
 * name — как зовут ступень, acc — «превращается в…» (винительный падеж), ult — ульта {name, fx}.
 */

const CAT_A = {
  name: "Боевой кот",
  acc: "Боевого кота",
  pal: { R: "#d8283a", r: "#a01c2c", b: "#6a3a1a", g: "#ffd23f", e: "#eeeaf2", h: "#7f8aa3", H: "#e3e8f0" },
  spr: `
..e.....e...
..E.....E...
..EE...EE...
rrRRRRRRR...
rFFKFFFKFF..
.EFFFNFFFE..
..FFMMMFF...
.hHLLLbLHh..
.hhLLgLLhh.E
..LSbLLSL.EE
..LLLLLLL.EE
..hh.L.hhLL.`,
};
const CAT_L = {
  name: "Кот-Громовержец",
  acc: "Кота-Громовержца",
  pal: {
    F: "#d4e3ff",
    L: "#eef4ff",
    E: "#3456c4",
    K: "#ffe14a",
    M: "#8ea4dc",
    S: "#b0c2ec",
    P: "#ffffff",
    y: "#ffe14a",
    Y: "#fff6b0",
  },
  spr: `
.....y......
....yYy.....
..E.yYy.E...
..EE.y.EE...
..EFFFFFE...
.FFKFFFKFF..
.FFFFNFFFF..
..FFMMMFF..y
...LLyLL..y.
..LLLyyLL.yy
..LSLLyLL..y
..LLLyLLL.y.
..PP.L.PPLL.`,
  fx: [
    `
............
y...........
............
............
............
..........Y.`,
    `
...........Y
............
y...........
............
Y...........
............`,
  ],
};

const DOG_A = {
  name: "Кибер-пёс",
  acc: "Кибер-пса",
  pal: { p: "#b8c4d8", g: "#ffd23f", C: "#45d1e6" },
  spr: `
............A.A...
............A.A...
...........MMMM...
..........MMDDMM..
..........MRRDMMM.
..........MMMMMLL.
.T.......gDMMM....
..T.p.p.gDMM......
...DpppppppMD.....
...MCMMMCMMMD.....
...DMCCCCCMD......
...D.D...D.D......
...p.p...p.p......
..LL.LL.LL.LL.....`,
};
const DOG_L = {
  name: "Мега-пёс Омега",
  acc: "Мега-пса Омегу",
  pal: {
    M: "#3e4a66",
    D: "#20253c",
    p: "#ffd23f",
    q: "#c99a12",
    R: "#45d1e6",
    C: "#45d1e6",
    A: "#ffd23f",
    L: "#fff3a0",
    k: "#6f7d93",
    f: "#ff7a1a",
    F: "#ffd23f",
  },
  spr: `
...........A...A..
............A.A...
...........pppp...
..........MMDDMM..
..........MRRDMMp.
..........MMMMMLL.
.T..kkkkkkDMMM....
..T.qpppppDM......
...DpppppppqD.....
...MCMMMCMMMD.....
...DMCCCCCMD......
...q.q...q.q......
...p.p...p.p......
..LL.LL.LL.LL.....`,
  fx: [
    `
..........
..........
..........
..........
..........
..........
fF........`,
    `
..........
..........
..........
..........
..........
..........
Ff........
f.........`,
  ],
};

const MD_A = {
  name: "Огненный дракон",
  acc: "Огненного дракона",
  pal: { O: "#ff7a1a", o: "#ffd23f", G: "#279a46", M: "#ffa04a", B: "#c0400f", Y: "#ffd23f" },
  spr: `
..B..........O..O.
..BB.........HO.HO
..BMB.........HH..
..BMMB.......GGGG.
..BMMMB.B...GGKGGG
..BMMMMBMB..GGGGWR
...BMMMMMB.OGGG.WR
....BMMMMBOGGG....
..S.SBMMBSGGG.....
.SGSGSGGGGGGY.....
TGGGGGGGGGGYY.....
OTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  spr2: `
.............O..O.
.............HO.HO
..............HH..
.............GGGG.
............GGKGGG
............GGGGWR
..B........OGGG.WR
..BBB.....OGGG....
..BMMBBB..GGG.....
..SBMMMMBGGG......
.SGSBMMMMBGY......
TGGGGBBBBBYY......
OTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
};
const MD_L = {
  name: "Дракон-Вулкан",
  acc: "Дракона-Вулкана",
  pal: {
    G: "#b8321e",
    D: "#6a1a10",
    B: "#4a1208",
    M: "#ff8a2a",
    Y: "#ffd23f",
    S: "#4a1208",
    T: "#4a1208",
    H: "#2a2030",
    O: "#ffd23f",
    o: "#fff3a0",
    K: "#fff3a0",
    R: "#ffd23f",
  },
  spr: `
.............H...H
..B..........HO.HO
..BB.........HHOHH
..BMB.........HH..
..BMMB.......GGGG.
..BMoMB.B...GGKGGG
..BMMoMBMB..GGGGWR
...BMMoMMB.OGGG.WR
....BMMMMBOGGG....
..S.SBMMBSOGG.....
.SGSGSGGOGGGY.....
TGGGGOGGGGGYY.....
OOG.GGGOGGYY......
OO...GGD..GD......
.....HH...HH......`,
  spr2: `
.............H...H
.............HO.HO
.............HHOHH
..............HH..
.............GGGG.
............GGKGGG
............GGGGWR
..B........OGGG.WR
..BBB.....OGGG....
..BMMBBB..OGG.....
..SBMoMMBGGG......
.SGSBMMoMBGY......
TGGGGBBBBBYY......
OOG.GGGOGGYY......
OO...GGD..GD......
.....HH...HH......`,
  fx: [
    `
..
..
..
..
..
..
..
..
..
..
..
..
..
o.`,
    `
..
..
..
..
..
..
..
..
..
..
..
..
o.
O.`,
  ],
};

const DRONE_A = {
  name: "Боевой дрон",
  acc: "Боевой дрон",
  pal: { g: "#ffd23f", k: "#9aa7bd" },
  spr: `
.YYYY......YYYY.
...L........L...
...DDDDDDDDDD...
..DMMMMMMMMMMD..
.kDMCCMMMMRRMDk.
kkDMMMMMMMMRMDkk
.k.DDMMMMMMDD.k.
.....D.gg.D.....
....DD.DD.DD....`,
};
const DRONE_L = {
  name: "Дрон-Крейсер",
  acc: "Дрон-Крейсер",
  pal: {
    g: "#ffd23f",
    k: "#ffd23f",
    q: "#c99a12",
    D: "#1e2440",
    M: "#5a6a8a",
    C: "#ff4fd8",
    R: "#45d1e6",
    Y: "#ffffff",
  },
  spr: `
YYYYY......YYYYY
...L...gg...L...
...DDDDDDDDDD...
..DMMMMMMMMMMD..
qkDMCCMMMMRRMDkq
kkDMMMMMMMMRMDkk
qk.DDMMMMMMDD.kq
.....D.gg.D.....
....DD.DD.DD....`,
  fx: [
    `
................
................
................
................
................
................
................
................
................
.......C........`,
    `
................
................
................
................
................
................
................
................
................
........C.......`,
  ],
};

const TANK_A = {
  name: "Боевой танк",
  acc: "Боевой танк",
  pal: { s: "#ffd23f", h: "#8a9a6a", k: "#141a20" },
  cap: [[7, 2, 5]],
  spr: `
..........A.......
..........A.......
.......DDDDD......
......DGGsGGDBBBBBB
......DGCGGGDkkkkkR
......DGGGGGDBBBBBB
..DDDDDDDDDDDDD...
.DhhhhhhhhhhhhhD..
.DGYGGGGGGGGGYGD..
..TTTTTTTTTTTTT...
.TWTTWTTWTTWTTWT..
..TTTTTTTTTTTTT...`,
};
const TANK_L = {
  name: "Танк-Титан",
  acc: "Танк-Титан",
  pal: { s: "#ffd23f", h: "#8a9a6a", r: "#d8283a", w: "#ffffff", k: "#3a4630" },
  spr: `
.....r.r..A........
....kwkwk.A........
....kkkkkDDD.......
......DDDDDDD......
......DGGsGGDBBBBBB
......DGCGGGDkkkkkR
......DGGGGGDBBBBBB
..DDDDDDDDDDDDD....
.DhhhhhhhhhhhhhD...
.DsYGGGGGGGGGYsD...
..TTTTTTTTTTTTT....
.TWTTWTTWTTWTTWT...
..TTTTTTTTTTTTT....`,
};

const DD_A = {
  name: "Дракон Тени",
  acc: "Дракона Тени",
  pal: { O: "#ff4fd8", K: "#ff4fd8", M: "#c77dff", B: "#0e0a26", G: "#33205e" },
  spr: `
..B..........O..O.
..BB.........HO.HO
..BMB.........HH..
..BMMB.......GGGG.
..BMMMB.B...GGKGGG
..BMMMMBMB..GGGGWR
...BMMMMMB.OGGG.WR
....BMMMMBOGGG....
..S.SBMMBSGGG.....
.SGSGSGGGGGGY.....
TGGGGGGGGGGYY.....
OTG.GGGGGGYY......
.T...GGD..GD......
.....HH...HH......`,
  spr2: MD_A.spr2,
};
const DD_L = {
  name: "Дракон Затмения",
  acc: "Дракона Затмения",
  pal: {
    G: "#24184a",
    D: "#0e0a26",
    B: "#0e0a26",
    M: "#b04fff",
    Y: "#ff4fd8",
    H: "#e8e0ff",
    O: "#ff4fd8",
    o: "#ffffff",
    K: "#ffffff",
    R: "#b04fff",
    W: "#ff4fd8",
  },
  spr: MD_L.spr,
  spr2: MD_L.spr2,
  fx: MD_L.fx,
};

const PHX_A = {
  name: "Огненный феникс",
  acc: "Огненного феникса",
  pal: { o: "#fff3a0", R: "#ff3a12", Y: "#ffc23a" },
  spr: `
..........YYY...
.........YRRRY..
.........RRKRY..
.........RRRRR..
YY......RRRR....
YRY..YYRRRRR....
.YRYYRRRoRRR....
..YRRRRRRoRR....
YYYYYRRRRRR.....
.YRYYYYRRR......
..Y....K.K......
.......K.K......`,
};
const PHX_L = {
  name: "Солнечный феникс",
  acc: "Солнечного феникса",
  pal: { R: "#ffb21a", Y: "#fff3a0", o: "#ffffff", K: "#8a4a10", s: "#ffd23f" },
  spr: `
.........s.s.s..
..........YYY...
.........YRRRY..
.........RRKRY..
.........RRRRR..
YY......RRRR....
YRY..YYRRRRR....
.YRYYRRRoRRR....
..YRRRRRRoRR....
YYYYYRRRRRR.....
.YRYYYYRRR......
..Y....K.K......
.......K.K......`,
  fx: [
    `
........s.......
................
................
................
................
................
................
................
................
................
................
s...............`,
    `
..........s.....
................
................
................
................
................
................
................
................
................
s...............
................`,
  ],
};

const STAR_A = {
  name: "Космический дракон",
  acc: "Космического дракона",
  pal: { O: "#ffd23f", w: "#ffffff", M: "#1b2f7a", B: "#a8f0ff", S: "#a8f0ff" },
  spr: `
..B..........O..O.
..BB.........HO.HO
..BMB.........HH..
..BwB........GGGG.
..BMMB.B....GGKGGG
..BMMwMBMB..GGGGWR
...BMMMMMB.OGGG.WR
....BMMwMBOGGG....
..S.SBMMBSGGG.....
.SGSGSGGwGGGY.....
TGGwGGGGGGGYY.....
OTG.GGGGGwYY......
.T...GGD..GD......
.....HH...HH......`,
  spr2: MD_A.spr2,
};
const STAR_L = {
  name: "Дракон Галактик",
  acc: "Дракона Галактик",
  pal: {
    G: "#2a1a6a",
    D: "#120a3a",
    B: "#120a3a",
    M: "#7a4fd6",
    Y: "#ffd23f",
    O: "#a8f0ff",
    w: "#ffffff",
    v: "#ff4fd8",
    H: "#fff3a0",
  },
  spr: `
.............H...H
..B..........HO.HO
..BB.........HHOHH
..BMB.........HH..
..BwvB.......GGGG.
..BMMMB.B...GGKGGG
..BvMwMBMB..GGGGWR
...BMMMvMB.OGGG.WR
....BwMMMBOGGG....
..S.SBMMBSOGG.....
.SGSGSGwGGGGY.....
TGGvGGGGGwGYY.....
OOG.GGwGGGYY......
OO...GGD..GD......
.....HH...HH......`,
  spr2: MD_L.spr2,
  fx: [
    `
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
w.................`,
    `
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
..................
w.................
..................`,
  ],
};

const CACT_A = {
  name: "Кактус-воин",
  acc: "Кактуса-воина",
  pal: { n: "#fff6d8", h: "#9aa7bd", k: "#6f7d93" },
  spr: `
.....FF....
....FfF....
....hhh....
...hkkkh...
...LGGGGn..
.n.LGGGGGn.
n..GEWGEWn.
G..GGGGGG..
GnSGGMMGGnG
GGGgGGGgGGG
.n.gGGGgGS.
...GGGGGG..
..RRRRRRRR.
...PPPPPP..
...PpPPpP..
....PPPP...`,
};
const CACT_L = {
  name: "Кактус-Великан",
  acc: "Кактуса-Великана",
  pal: {
    n: "#fff6d8",
    F: "#ff4fa0",
    f: "#ffd23f",
    o: "#ffd23f",
    R: "#ffd23f",
    P: "#e0a020",
    p: "#a06a10",
    w: "#ffffff",
  },
  spr: `
...F.FF.F..
..FfFFfFfF.
...FFfF.F..
....LGGG...
...LGGGGGn.
nS.LGGGGGSn
n..GEWGEWn.
Gn.GGGGGG..
GnSGGMMGGnG
GGGgGGGgGGG
nn.gGGGgGSn
...GGGGGG..
..RRRRRRRR.
...PPwPPP..
...PpPPpP..
....PPPP...`,
};

const SNAKE_A = {
  name: "Королевская кобра",
  acc: "Королевскую кобру",
  pal: { h: "#ffd23f", k: "#2b7a36" },
  cap: [[11, 0, 3]],
  spr: `
..........kGGGk
.........kGGGGGk
.........kGWEGGk
.........kGGGGGk
..........GGGG..
.GGG..GGG.GGGh..
GGYGGGGYGGGYG...
GgGgGgGgGgGg....
.ggg..ggg.gg....`,
};
const SNAKE_L = {
  name: "Змей Горыныч",
  acc: "Змея Горыныча",
  pal: { h: "#ffd23f", k: "#2b7a36", c: "#ffd23f", r: "#e0304a" },
  spr: `
...c.c.....c.c.
...ccc.....ccc.
..GGG.....GGG..
.GWEGG...GWEGG.
.GGGGG.c.GGGGG.
..GGG.ccc.GGG..
...GG.GGG.GG...
....GGWEGGG....
.GGG.GGGGG.....
GGYGGGGYGGG....
GgGgGgGgGgGg...
.ggg..ggg.gg...`,
  spr2: `
...c.c.....c.c.
...ccc.....ccc.
..GGG.....GGG..
.GWEGG...GWEGG.
.GGGGG.c.GGGGGR
..GGG.ccc.GGG.R
...GG.GGG.GG...
....GGWEGGG....
.GGG.GGGGG.....
GGYGGGGYGGG....
GgGgGgGgGgGg...
.ggg..ggg.gg...`,
};

const ARM_A = {
  name: "Алмазный броненосец",
  acc: "Алмазного броненосца",
  pal: { c: "#ffffff", C: "#7fe0ff", S: "#9a50c8", s: "#5e2a88", w: "#ffffff" },
  spr: `
...c..c..c..
...C..C..C..
...CC.C.CC..
...CSSCSC...
..SSSSSSSS..
.SsSSsSSsSH.
.SSSSSSSSSHE
.CsssssssHHN
..FF....FF..`,
  spr2: `
...c..c..c..
...C..C..C..
...CC.C.CC..
...CSSCSC...
..SsSSsSSS..
..SSSSSSsS..
..SSsSSSSS..
...SSSSSS...
....ssss....`,
};
const ARM_L = {
  name: "Броненосец-Крепость",
  acc: "Броненосца-Крепость",
  pal: { S: "#e0a020", s: "#a06a10", C: "#ffffff", c: "#e88af0", w: "#ffffff", F: "#5a4a3a", H: "#e8c8a8" },
  spr: `
..c..c..c..c
..cC.cC.cC..
..CCSCSSCS..
..CSSSSSSSS.
.SSSSSSSSSS.
.SsSSsSSsSHH
.SSSSSSSSSHE
..sssssssHHN
..FF....FF..`,
  spr2: `
..c..c..c..c
..cC.cC.cC..
..CSSCSSCS..
..SSsSSsSSS.
..SSSSSSSsS.
..SSSsSSSSS.
...SSSSSSS..
....sssss...
............`,
};

const OWL_A = {
  name: "Кибер-сова",
  acc: "Кибер-сову",
  pal: { k: "#4a5670", p: "#9aa7bd", Y: "#ff3b3b", W: "#ff9a9a", c: "#45d1e6" },
  cap: [[4, 2, 6]],
  spr: `
...M......M...
...MM....MM...
...SSSSSSSS...
..SSOOSSOOSS..
..SOYOSSOYOS..
..SSOOSSOOSS..
kk.SSSKKSSS.kk
kpkSLLLLLLSkpk
kpSSLcLLcLSSpk
.kkSLLLLLLSkk.
....S....S....
....KK..KK....`,
  spr2: `
...M......M...
...MM....MM...
...SSSSSSSS...
..SSOOSSOOSS..
k.SOWOSSOWOS.k
kkSSOOSSOOSSkk
pk.SSSKKSSS.kp
.kkSLLLLLLSkk.
..SSLcLLcLSS..
...SLLLLLLS...
....S....S....
....KK..KK....`,
};
const OWL_L = {
  name: "Сова-Сверхразум",
  acc: "Сову-Сверхразум",
  pal: {
    k: "#c99a12",
    p: "#fff3a0",
    M: "#ffd23f",
    Y: "#ff4fd8",
    W: "#ffb0f0",
    c: "#ff4fd8",
    b: "#a8f0ff",
    B: "#45d1e6",
  },
  spr: `
.....bbbb.....
...MbBBBBbM...
...MMbbbbMM...
...SSSSSSSS...
..SSOOSSOOSS..
..SOYOSSOYOS..
..SSOOSSOOSS..
kk.SSSKKSSS.kk
kpkSLLLLLLSkpk
kpSSLcLLcLSSpk
.kkSLLLLLLSkk.
....S....S....
....KK..KK....`,
  spr2: `
.....bbbb.....
...MbBBBBbM...
...MMbbbbMM...
...SSSSSSSS...
..SSOOSSOOSS..
k.SOWOSSOWOS.k
kkSSOOSSOOSSkk
pk.SSSKKSSS.kp
.kkSLLLLLLSkk.
..SSLcLLcLSS..
...SLLLLLLS...
....S....S....
....KK..KK....`,
};

const WHALE_A = {
  name: "Кит-Созвездие",
  acc: "Кита-Созвездие",
  pal: { y: "#ffd23f", B: "#2440a8", T: "#142a70", s: "#ffffff", L: "#ffd23f", F: "#142a70" },
  spr: `
.......W.W.....
TT......W......
.T.FBBBBB......
.TBBBsBBByBs...
BBByBBsBBBBBB..
TBBsBBBBBBEBBB.
TTBBBBByBBBBBBB
TBBLLLLLLLLBBy.
y..BLLLLLLBB...
....BB..BB.....`,
};
const WHALE_L = {
  name: "Галактический кит",
  acc: "Галактического кита",
  pal: { B: "#5a2fb0", T: "#2a1270", F: "#2a1270", y: "#ffd23f", v: "#ff4fd8", L: "#e8c8ff", c: "#ffd23f" },
  spr: `
...y..c.c.c....
.y.....W.W.....
TT....W.W.W....
.T.FBBBBB......
.TBBBsBBvBs....
BBvBBByBBBBBB..
TBBsBBBBBBEBBB.
TTBBvBByBBBvBBB
TBBLLLLLLLLBBy.
y..BLLLLLLBB...
....BB..BB.....`,
  fx: [
    `
.....y.........
...............
..............y`,
    `
.........y.....
............y..
...............`,
  ],
};

/** Ступени каждого питомца: [малыш, взрослый, легенда]. У малыша имя короче названия в лавке (без «Оскара»). */
export const PET_EVO = {
  cat: [{ name: "Котик", acc: "Котика" }, CAT_A, CAT_L],
  robodog: [{ name: "Робопёс", acc: "Робопса" }, DOG_A, DOG_L],
  minidragon: [{ name: "Мини-дракон", acc: "Мини-дракона" }, MD_A, MD_L],
  drone: [{ name: "Лазерный дрон", acc: "Лазерный дрон" }, DRONE_A, DRONE_L],
  cyberwolf: [{ name: "Мини-танк", acc: "Мини-танк" }, TANK_A, TANK_L],
  darkdragon: [{ name: "Дракончик Тьмы", acc: "Дракончика Тьмы" }, DD_A, DD_L],
  phoenixpet: [{ name: "Феникс", acc: "Феникса" }, PHX_A, PHX_L],
  stardragon: [{ name: "Звёздный дракон", acc: "Звёздного дракона" }, STAR_A, STAR_L],
  cactuspet: [{ name: "Кактусёнок", acc: "Кактусёнка" }, CACT_A, CACT_L],
  snakepet: [{ name: "Змейка", acc: "Змейку" }, SNAKE_A, SNAKE_L],
  armadillopet: [{ name: "Броненосец", acc: "Броненосца" }, ARM_A, ARM_L],
  owlpet: [{ name: "Робо-сова", acc: "Робо-сову" }, OWL_A, OWL_L],
  whalepet: [{ name: "Звёздный кит", acc: "Звёздного кита" }, WHALE_A, WHALE_L],
};

/** Ульта питомца (со ступени «взрослый»): название и эффект (battle/petult.js). */
export const PET_ULT = {
  cat: { name: "Громовые когти", fx: "claws" },
  robodog: { name: "Лазерный лай", fx: "barklaser" },
  minidragon: { name: "Огненный шторм", fx: "firestorm" },
  drone: { name: "Лазерный шквал", fx: "lasers" },
  cyberwolf: { name: "Ракетный залп", fx: "rockets" },
  darkdragon: { name: "Чёрное пламя", fx: "darkfire" },
  phoenixpet: { name: "Метеор феникса", fx: "meteor" },
  stardragon: { name: "Звездопад", fx: "starfall" },
  cactuspet: { name: "Иглопад", fx: "needles" },
  snakepet: { name: "Ядовитый вихрь", fx: "venom" },
  armadillopet: { name: "Кристальный град", fx: "crystals" },
  owlpet: { name: "Луч мудрости", fx: "eyebeam" },
  whalepet: { name: "Звёздный фонтан", fx: "starspout" },
};

/** Имя ступени питомца: «Котик», «Боевой кот», «Кот-Громовержец». */
export const stageName = (pet, lv = 0) => PET_EVO[pet]?.[Math.min(2, lv)]?.name || "";
/** Как назвать питомца в репликах: имя от ребёнка (names — P.petNames), иначе имя ступени. */
export const petLabel = (pet, lv = 0, names) => names?.[pet] || stageName(pet, lv);
/** «Превращается в…» — имя ступени в винительном падеже. */
export const stageAcc = (pet, lv = 0) => PET_EVO[pet]?.[Math.min(2, lv)]?.acc || stageName(pet, lv);

const rowsOf = (s) =>
  s
    .trim()
    .split("\n")
    .map((r) => r.trim());
/** Пиксели строкового спрайта, выровненного по низу: y от -(высота) до -1, x от 0. h — выровнять по верху спрайта
 *  высотой h (мерцание fx пишется короче облика, от его верхней строки). */
function cells(spr, h) {
  const rows = rowsOf(spr),
    out = new Map();
  rows.forEach((r, i) => [...r].forEach((ch, x) => ch !== "." && out.set(`${x},${i - (h || rows.length)}`, ch)));
  return out;
}
const cache = new Map();
/**
 * Питомец pet на ступени lv, кадр frame (0/1): {px: [[x, y, цвет]], top, w}. y отсчитан от нижней линии (последняя
 * строка — y = -1), x — от левого края малыша. top — самая верхняя строка (отрицательная), w — ширина.
 */
export function petPixels(pet, lv = 0, frame = 0) {
  const key = `${pet}/${lv}/${frame}`;
  if (cache.has(key)) return cache.get(key);
  if (!PET_SPR[pet]) return { px: [], top: 0, w: 0 };
  const st = lv > 0 && PET_EVO[pet]?.[Math.min(2, lv)];
  const pal = { ...PET_PAL[pet], ...(st && st.pal) };
  const b1 = cells(PET_SPR[pet]),
    b2 = cells(PET_SPR2[pet] || PET_SPR[pet]);
  let map;
  if (!st || !st.spr) map = frame ? b2 : b1;
  else if (frame && st.spr2) map = cells(st.spr2);
  else {
    map = new Map(cells(st.spr));
    // второй кадр: где у малыша кадры различаются — пиксель второго кадра малыша
    if (frame)
      for (const k of new Set([...b1.keys(), ...b2.keys()]))
        if (b1.get(k) !== b2.get(k)) {
          if (b2.has(k)) map.set(k, b2.get(k));
          else map.delete(k);
        }
  }
  map = new Map(map);
  if (st && st.fx) for (const [k, ch] of cells(st.fx[frame ? 1 : 0], rowsOf(st.spr).length)) map.set(k, ch);
  const px = [];
  let top = 0,
    w = 0;
  for (const [k, ch] of map) {
    if (!pal[ch]) continue;
    const [x, y] = k.split(",").map(Number);
    px.push([x, y, pal[ch]]);
    top = Math.min(top, y);
    w = Math.max(w, x + 1);
  }
  const res = { px, top, w };
  cache.set(key, res);
  return res;
}

/**
 * Где у питомца голова (тюбетейка в цвет к шапке героя): [x, y от нижней линии, ширина]. Голова малыша — PET_CAP,
 * облик ступени со сдвинутой головой задаёт свою cap: [[x, строка, ширина], …] в строках своего спрайта (по кадрам).
 */
export function petCap(pet, lv = 0, frame = 0) {
  const st = lv > 0 && PET_EVO[pet]?.[Math.min(2, lv)];
  if (st && st.cap) {
    const [x, row, w] = st.cap[frame] || st.cap[0];
    return [x, row - rowsOf(frame && st.spr2 ? st.spr2 : st.spr).length, w];
  }
  const c = PET_CAP[pet]?.[frame];
  if (!c) return null;
  return [c[0], c[1] - rowsOf(frame ? PET_SPR2[pet] || PET_SPR[pet] : PET_SPR[pet]).length, c[2]];
}
