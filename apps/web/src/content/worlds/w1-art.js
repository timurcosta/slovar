// Спрайты мира 1 «Песчаное царство»: боссы, вторая форма Сфинкса, верблюжонок каравана и скарабей.
// Формат как в content/sprites.js: буква = цвет палитры, «.» пусто. BLINK — моргание и ярость.
// Перекраска: Кактус Пустынник — спрайт cactus с палитрой cactusd. Мираж Миражкин — оазис с хитрой рожицей: пруд с
// пальмой, по нему бегут полосы жаркого воздуха, снизу он тает в песок (и ещё дрожит: data-fx="mirage").
export const SPR = {
  camel: `
....DD................
.LDDDSS...............
SSWWWSSS..............
SSEWWSSS..............
NSSSSSKS..LLL...LLLS..
SKKKSSSS.LLSSS.LLSSS..
.SSS.SSDSSSSSS.SSSSSS.
......SSDSSSSS.SSSSSS.
.......SSSStTTTTTtTT..
........SSSYtTTTtYtTSS
........SYSYSYSYSYSYSS
........SSSSSSSSSSSSSS
........DDDDDDDDDDDDD.
........DS.DS...DS.DS.
........DL.DL...DL.DL.
........DS.DS...DS.DS.
.......DDDDDD...DDDDDD
......................`,
  scorpion: `
...............MMM...
..............MCCCM..
.............MCCLCM..
...........AACC.MCM..
..........AYAC...MCM.
LC.LC.....AAAA..LMCMC
CCKCC......KAA..CCMCM
.CCC.........K...CMCC
..CC..LLLLLLLLL..CMCC
...CCLKCKCCCCCKLCCC..
.....CWWWCCCWWWC.....
.....CWEWCCCWEWC.....
.....CCCKCCCKCCC.....
.....CCCKKWKWCCC.....
....M.MCMCMCMCM.M....
...M.M..CCCCC..M.M...
....M...........M....`,
  vulture: `
....ppp.............
...PKKPP............
..PKYEPPP...........
KYYYYPPPP...........
...YYPPP.GGDDDDDD...
.....PPPGGggggDDDD..
.....PPPwwwggggDDD..
....wwwwwwwDDGGGGD..
.....wwwwDDDDDDDDDD.
......GGGGDDDDGGGD..
......GGGGDDDDDDDD..
......GGGGDDDDDGGD..
.......GGGGDDDDDDDD.
........GGGGGGG.DDD.
........YYGYYG......
.....rrYrYrYrYRrrr..
....RRRRRRRRRRRRRR..
.....RRRRRRRRRRRRR..`,
  jackal: `
..O.............O..
..OO...........OO..
..OIO....O....OIO..
..OILOOOOOOOOOLIO..
..OIOOOOOOOOOOOIO..
...OOKKOOOOOKKOO...
...OOWWECCCEWWOO...
...OOOWCCCCCWOOO...
...CCCCCKKKCCCCC...
....OCCCCKCCCCO....
.....OCKCKwKCO.....
SSs.....CCC........
SBBSwRRwRRwRRwRR...
SSSSRRwRRwRRwRRw...
SBBS.OOCCCCOORw....
OSSOOOOCCCCOOwR....
OOOO.OOOOOOOORw....
.....OOOOOOOOO.....`,
  pharaoh: `
.....YYYYTYYYY.....
....YBYBTRTBYBY....
...YYYYYYYYYYYYY...
...BBBfffffffBBB...
..YYYYKKKFKKKYYYY..
..BBBKWEKFKEWKBBB..
..YYYYFFFfFFFYYYY..
..BBBBFFFfFFFBBBB..
...YYYFFKKKFFYYY...
....BBFFFFFFFBB..YY
...TYTYTYBYTYTYTY.Y
...TYtYtBYBTTtYtY.Y
.....YYYYYYYYY...Y.
....FFwwwwwwwFF..Y.
....wFFFFwwwFFFFFY.
....wwwFFFFFwww..Y.
....YBYBYBYBYBY..Y.
....wwwwwwwwwww..Y.
.....BB.....BB...Y.`,
  sandworm: `
........LL............
......OOOWW.WW........
....OOOOOWEOWE........
...OwMwMwOOOOODDD.....
...OMMMMMMOOOOOOO.....
...wMKKKMMwOOOOOOO....
..OMKKKKKMMOOOOOOOO...
...MKKKKKMwOOOLLOOOO..
...MKPPKKMMOOOOOOOOO..
...wMKKKMwOOOOOOOOOO..
....OwMwMOOOOdOLLOOOO.
......OOOOO..ODDOOOOO.
..............OOOOOOO.
..............dOOOOOO.
...........S..ODDDOOO.
..SsSSSsSSSSsSSOOOOOSs
SSSSSSSSSSSSSSSSSSSSSS
ssssssssssssssssssssss`,
  genie: `
........KKKK.......
........CYC........
......LLLLLCC......
.....CKKCCCKKC.....
.....CWWCCCWWC.....
....CCWECCCEWCC....
....YKKCCCCCKKY....
.....CKKKKKKKC.....
......CwwKwKC......
.......CCCCC.......
..CC.VLLLLLLLV.CC..
..YCCCCCCCCCCCCCY..
...CYCCCCCCCCCYC...
....LLLLLLLLLLL....
.....VVCCCCCVV.....
......CCCCCCC......
.....c.CCCCC.......
........CCCC....Y..
.........ccYYYYyy..
..........cCYYYY...`,
  sphinx: `
........BBBB..............
.....BBLLLLBB.............
...BBYYYYYYBB.............
..BLffffffffLB............
.BLBKKKFFKKKBLB...........
.BBKWEWFFWEWKBB...........
.BLBFFFffFFFBLB...........
.BBBFFFffFFFBBB...........
.BLBFFKFFKFFBLB.........DD
..BBFFFKKFFFBBLLLLLLLLLDD.
..BLFFFFFFFFLBSSSSSSSSSSDD
...BBBBBYBBBBSSSSSSSSDSSSD
....SSSSSSSSSSSSSDSSSSSSSS
...SSSSSSSSSSSSSSSDSSSSSSS
..LLLLLLLLLLLSSSSSSSSSSSS.
LLLLLLLLLLSSSSSSSSSSSSSSS.
SDSDSSSSSSSSSSSSSSSDDDDDD.
D.D.DDDDDDDD..............
DDDDDDDDDDDDDDDDDDDDDDDDDD`,
  mirage: `
.......gGGGGg.........
....gGGGGGGGGGGg......
..gGGGg.gGTTgGGGGg....
.gGg...gG.TT...gGGg...
..........TT.....g....
.........TTt..........
.........TT...........
.....hhhhTThhhhh......
...LLLLLLTTLLLLLLLL...
..LBBBBBBBBBBBBBBBBL..
.LBBWWBBBBBBBBBWWBBBL.
.LBBWEBBhhhhBBBWEBBBL.
hhhhhhhhBBBBhhhhhhhhhh
.LBBBBKBBBBBBBKBBBBBL.
..LBBBBKKKKKKKBBBBBL..
...LLBBBBBBBBBBBLLL...
.....LLLLLLLLLLL......
..s.s.sSSSSSSSs.s.s...
.s.s.s.s.s.s.s.s.s.s..`,
  m_calf: `
.SS.......
SWES..LL..
SSSS.LSSL.
..SSSSSSSS
..TTYTTYTS
..S.S..S.S
..D.D..D.D`,
  m_scarab: `
L.......L
.L.WEW.L.
..GgGgG..
LGgGgGgGL
.GgGGGgG.
L.GgGgG.L
...K.K...`,
};
export const PALS = {
  camel: {
    S: "#dba659",
    L: "#f6d590",
    D: "#9c5f22",
    N: "#5a2e0c",
    T: "#22b8ac",
    t: "#0f7a72",
    Y: "#ffd23f",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#4a1f08",
  },
  scorpion: {
    C: "#d9783a",
    L: "#f2a463",
    M: "#8a3f14",
    A: "#ffb000",
    Y: "#fff3a0",
    K: "#1b1b1b",
    W: "#ffffff",
    E: "#1b1b1b",
  },
  vulture: {
    G: "#8a8aa0",
    D: "#55556b",
    g: "#b8b8c8",
    W: "#ffffff",
    w: "#f4f1e6",
    P: "#ff9ab0",
    p: "#ffc6d2",
    Y: "#f0b03a",
    K: "#2a2a2a",
    E: "#1b1b1b",
    R: "#a07a4a",
    r: "#c89a5e",
  },
  jackal: {
    O: "#e0782a",
    I: "#ffb37a",
    L: "#f6a25a",
    C: "#fff0d0",
    K: "#2a1608",
    W: "#ffffff",
    E: "#1b1b1b",
    R: "#d62839",
    w: "#ffffff",
    S: "#fff7d6",
    s: "#c9b98a",
    B: "#3a6fd6",
  },
  pharaoh: {
    Y: "#f0b400",
    B: "#2a5bd6",
    T: "#22b8ac",
    t: "#0f7a72",
    R: "#ff3b3b",
    F: "#c98a5a",
    f: "#e0a878",
    K: "#1b1b1b",
    W: "#ffffff",
    w: "#f4f1e6",
    E: "#1b1b1b",
  },
  sandworm: {
    O: "#d9a04a",
    L: "#f2c878",
    D: "#9a6420",
    d: "#b87d30",
    M: "#ff7a9a",
    K: "#5a0f2a",
    W: "#ffffff",
    w: "#ffffff",
    P: "#ff4f7a",
    E: "#1b1b1b",
    S: "#f0d090",
    s: "#c9a060",
  },
  genie: {
    C: "#3ccfc6",
    L: "#8af0e8",
    c: "#9fe8e2",
    K: "#0f3a3a",
    W: "#ffffff",
    w: "#ffffff",
    E: "#1b1b1b",
    Y: "#ffd23f",
    y: "#c98a00",
    V: "#7a4fd6",
  },
  sphinx: {
    S: "#d6b07a",
    L: "#f0d4a0",
    D: "#9a7448",
    F: "#d9a868",
    f: "#efc68e",
    B: "#4ab0e8",
    Y: "#ffd23f",
    K: "#1b1b1b",
    W: "#ffffff",
    E: "#1b1b1b",
  },
  sphinx2: {
    S: "#f0b400",
    L: "#ffe27a",
    D: "#a86400",
    F: "#ffc23a",
    f: "#ffe27a",
    B: "#ff4fd8",
    Y: "#ffffff",
    K: "#3a1a00",
    W: "#ffffff",
    E: "#ff3b3b",
  },
  m_calf: { S: "#dba659", L: "#f6d590", D: "#9c5f22", T: "#22b8ac", Y: "#ffd23f", W: "#ffffff", E: "#1b1b1b" },
  m_scarab: { G: "#22b8ac", g: "#0f7a72", L: "#2a2238", K: "#2a2238", W: "#ffffff", E: "#1b1b1b" },
  cactusd: { G: "#7a9a5a", K: "#2a1a0a", Y: "#fff0c0", P: "#d9a659", D: "#9c5f22", F: "#ff7ab0" },
  mirage: {
    B: "#2ec4b6",
    L: "#a8f0e8",
    h: "#fff3c0",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#0f5a5a",
    g: "#2f7a2a",
    G: "#5ac84a",
    T: "#a86a34",
    t: "#7a4a1a",
    S: "#f0c070",
    s: "#d9a050",
  },
};
export const BLINK = {
  camel: { W: "S", E: "S" },
  scorpion: { W: "C", E: "C" },
  vulture: { W: "P", E: "P" },
  jackal: { W: "O", E: "O" },
  pharaoh: { W: "F", E: "F" },
  sandworm: { W: "O", E: "O" },
  genie: { W: "C", E: "C" },
  sphinx: { W: "F", E: "F" },
  sphinx2: { W: "F", E: "F" },
  cactusd: { F: "G" },
  mirage: { W: "B", E: "B" },
};
