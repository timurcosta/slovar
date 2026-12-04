// Спрайты мира 2 «Джунгли Каракулей»: боссы, Змей Двоеточие (две головы), мартышка-воришка и банан.
// Формат как в content/sprites.js: буква = цвет палитры, «.» пусто. BLINK — моргание и ярость.
// Перекраска: Пиранья Кусака — спрайт shark с палитрой piranha.
// Змей Двоеточие: головы Раз и Два обведены ореолами Q и Z — в палитре serpent2a светится только Q (спрашивает
// голова Раз), в serpent2b только Z (battle/challenges/duo.js меняет палитру).
export const SPR = {
  monkeyb: `
.......RRRRRR.......
......RRRRRRRR......
.....RRRRRRRRRrrrr..
..bb.rrrrrrrrrr.bb..
.bFFbBBBBBBBBBBbFFb.
.bFfbBFFFFFFFFBbfFb.
..bbBFFWWFFWWFFBbb..
....BFFWEFFWEFFB....
....BFFFFFFFFFFB....
....BFFFKFFKFFFB....
.....BFKPPPPKFB.....
......BBKKKKBB...b..
....BBBBBBBBBBB...b.
...BBFFFFFFFFBB...b.
..YBBFFFFFFFFBBB.b..
.YyBBBFFFFFFBBBbbb..
.Yy.BBBBBBBBBB......
..Y.bbb....bbb......`,
  parrot: `
.......RRRRR........
......RRRRRRR.......
.....RRRRRRRRR......
....RRWWWRRRRRR.....
..HHHRWEWRRRRRRr....
.HHHHHWWWRRRRRRr....
HHHHHHRRRRRRRRRr....
HhhhhHRRRRRRRRrBB...
H..hhRRRRRRRRRBBBb..
....RYYYYYRRRBBBBb..
....YYYYYYYRBBBBBBb.
....RYYYYYRRBBbBBBb.
.....RRRRRRRBBbbBBb.
......RRRRRRRBBbbbb.
....DDDDKDKDDDDDbBb.
...DDDDDDDDDDDDDDGb.
..L..............Gb.
.LL...............G.`,
  sloth: `
DDDDDDDDDDDDDDDDDDDD
dLdddddddddddddddLLd
.LCC...........CCL..
...SS.........SS....
...SS.........SS....
...SSs.SSSSSS.sSS...
....SSSSSSSSSSSS....
....SSFFFFFFFFSS....
...SSFMMMFFMMMFSS...
...SSMMWEMMWEMMSS...
...SSFMMMFFMMMFSS...
....SSFFFKKFFFSS....
....SSFFKFFKFFSS....
.....SSFFFFFFSS.....
....SSSSSSSSSSSS....
....SSsSSSSSSsSS....
....SSsSSSSSSsSS....
.....SSSSSSSSSS.....
....CCC.SSSS.CCC....`,
  toad: `
....PP..PP..........
...gGPPPPgg....gGGg.
..gGWWPPWWg...gWWWWg
..GWWEEWWEEg..GWEEWG
..GWWEEWWEEGGGGWEEWG
.gGgWWWWWWWGGGGWWWWg
.GGGGGwGGGGGGGwGGGGG
gGGwGGGGGGGGGGGGGwGg
gGKKKKKGGGGGGGKKKKKg
gGGGGKKKKKKKKKKGGGGg
.gGGYYYYYYYYYYYYGGg.
gGGYYYYYYYYYYYYYYGGg
gGwYYYYYYYYYYYYYYwGg
GGGgYYYYYYYYYYYYgGGG
GGG.gGGgGGGGgGGg.GGG
.LLLLLLLLLLLLLLLLLL.
..llllllllllllllll..`,
  toucan: `
............KKKK....
...........KkKKKK...
....OOOOOOOBBBKKKK..
..OOOOOOOOBWEBKKKK..
.YOOOOOOOOBBBBKKKKK.
YYooooooooKKKKWWWKK.
.RRooooooKKKKWWWWWKK
...RRRR...KKWWWWWWKK
..........KWWWYYWWKK
..........KKWWWWWKkK
...........KKKKKKKkK
...........KKKKKKkKK
............KKKKkKK.
...........DDKDKDDK.
..........DDDDDDDDDK
.............RRR.KK.
..............R...K.`,
  boa: `
.....GGGGGG..........
....GLLGGGGG.........
...GSSSGGSSSG........
...SWSWGSWSWS........
...SSWSGSSWSS........
...GSSSGGSSSG........
..GGGGGGGGGGGg.......
..GKGGGGGKGGGg.......
RRGGGGGGGGGGg........
.RgGGGGGGGGgg........
R..gGYYYYGGg.........
....gGYYGGg..........
....GGGGGGg...gGGGGg.
...GGYGGYGGGGGGYGGYGg
..GYYYGYYYGGGGYYYGYYY
.gGGYGGGYGGGGGGYGGGYg
GGGGGGGGGGGGGGGGGGGGG
gGYGGGYGGGYGGGYGGGYGg
.ggggggggggggggggggg.`,
  flytrap: `
.......gGGGGGg....D.
.....gGGWWGGGGg..DLD
....gGGWWEEGGGGg..D.
...gGGGWWEEGGGGGg...
..TgGGGGGGGGGGGGg...
.TTGGGGGGGGGGGGGg...
TTPPPPPPPPPPPPGGg...
.PPPppppppppppPGg...
..pp........pPGg....
.PPPppppppppppPGg...
TTPPPPPPPPPPPPGGg...
.TTGGGGGGGGGGGGg....
..TgGGGGGGGGGg..D...
.......gGGg....DLD..
..LL....GG....LLD...
.LLLL...GG...LLLL...
LLlLLL..GG..LLLlLL..
.LLlLLLLGGLLLLlLL...
...KKKKKKKKKKKK.....`,
  gorilla: `
.......KKKKKK.......
......KKKKKKKK......
.....KKKKKKKKKK.....
.....KFFKKKKFFK.....
....KKFWEFFWEFKK....
....KFFFFFFFFFFK....
..kKKFFFKFFKFFFKKk..
.kKKKKFTTTTTTFKKKKk.
kKKKKKKFFFFFFKKKKKKk
kKSSKKKKKKKKKKKKSSKk
kKSSSKKFFFFFFKKSSSKk
kKKSKKFFFFFFFFKKSKKk
FFFFKKFFFFFFFFKKFFFF
FFFFK.FFFFFFFF.KFFFF
.FFK..KKKKKKKK..KFF.
......KKKKKKKK......
.....KKKK..KKKK.....
....FFFKK..KKFFF....`,
  serpent: `
...gGGGGGGg..........yYy
..gGLLGGGGGGg........YlY
.gGWWWGGGGGGGg.......yYy
.GGWWEGGGGGGGGg.........
GGGGGGGGGGGGGGg...yYy...
KKKKGGGGGGGGGGg...YlY...
gTKKKKKGGGGGGg....yYy...
R.ggggggGGGGGg..........
RR.....YYYYYYy.yYy......
R......gGGGYGg.YlY......
.......gGGGGGg.yYy......
.......gGLGGGg..........
.......gGGGYGg...gGGg...
.......gGGGGGg..gGLGGg..
.......gGLGGGGggGGYGGg..
.......ggGGYGGGGGGGGg...
........gGGGGGGLGGGGg...
.........ggGGGYGGGgg....
...........gggggg.......`,
  serpent2: `
..QQQQQQQQ...y............
.QgGGGGGGgQQYlY...........
QgGLLGGGGGGgQy............
gGWWWGGGGGGGQ.............
GGWWEGGGGGGGQy.ZZZZZZZZ...
GGGGGGGGGGGgYlYhHHHHHHhZZ.
RKKKGGGGGGGgQyhHMMHHHHHHhZ
RRKKKKGGGGggZhHXXXHHHHHHHZ
RQggggGGGgGgZHHXXVHHHHHHHZ
..QQQQgGGGGgZHHHHHHHHHHHhZ
......gGLGGgZRKKKHHHHHHHhZ
......gGGYGgZRRKKKKHHHHhZ.
......gGGGGg.RZhhhhHHHhZ..
......gGLGGg...ZZhHMHHh...
......gGGYGg.....hHHYHh...
......gGGGGGg...hhHHHHh...
...gGGGGLGGGGGGGGhHMHHhh..
..gGLGGYGGGGYGGGGYGHHYHh..
.gGGGGGGGGGGGGGGGGGGGGgg..
..ggggggggggggggggggggg...`,
  m_monkey: `
....RRRR....
...RRRRRrrr.
.bbrrrrrrbb.
bFFBBBBBBFFb
.bBFFFFFFBb.
..BFWEEWFB..
..BFFKKFFB..
...BFPPFB...
..BBBBBBBB.b
.FBBFFFFBBFb
.F.BFFFFB.Fb
...bb..bb...`,
  banana: `
.....yK
....YYy
...YYy.
..YYy..
.YYy...
yYy....
yy.....`,
};
export const PALS = {
  monkeyb: {
    R: "#d62839",
    r: "#8e1d2b",
    B: "#8a5530",
    b: "#5a3418",
    F: "#f2c99a",
    f: "#e0a878",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#3a1a0a",
    P: "#ff7a9a",
    Y: "#ffd23f",
    y: "#c98a00",
  },
  parrot: {
    R: "#e8283a",
    r: "#a01a2a",
    Y: "#ffd23f",
    B: "#2a6fe0",
    b: "#1a3f8a",
    G: "#3fbf5a",
    H: "#f4f1e6",
    h: "#2a2238",
    W: "#ffffff",
    E: "#1b1b1b",
    D: "#7a4a26",
    K: "#3a2a1a",
    L: "#3f9f4a",
  },
  sloth: {
    S: "#9a8470",
    s: "#6e5a48",
    F: "#e6d2b0",
    M: "#4a3426",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#2a1a10",
    C: "#f4f1e6",
    D: "#7a4a26",
    d: "#5a3418",
    L: "#3f9f4a",
  },
  toad: {
    G: "#5a9a3a",
    g: "#2f6a1f",
    w: "#9acd5a",
    Y: "#f2d860",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#1f3a14",
    P: "#ff4fd8",
    L: "#3fbf8a",
    l: "#1f7a5a",
  },
  toucan: {
    K: "#1b1b24",
    k: "#4a4a5a",
    O: "#ff8c1a",
    o: "#d9600a",
    Y: "#ffd23f",
    R: "#e8283a",
    W: "#ffffff",
    B: "#45b0e6",
    E: "#1b1b1b",
    D: "#7a4a26",
  },
  boa: {
    G: "#3f9f4a",
    g: "#1f5e2a",
    L: "#8fdc7a",
    Y: "#ffd23f",
    S: "#c77dff",
    W: "#ffffff",
    K: "#1b1b1b",
    R: "#ff3b3b",
  },
  flytrap: {
    G: "#4ab83a",
    g: "#1f6a1f",
    P: "#ff6fa8",
    p: "#a01a4a",
    T: "#ffffff",
    W: "#ffffff",
    E: "#1b1b1b",
    D: "#a8f0ff",
    L: "#3f9f4a",
    l: "#1f5e2a",
    K: "#5a3418",
  },
  gorilla: {
    K: "#2a2a33",
    k: "#4a4a58",
    S: "#c9d3e3",
    F: "#7a6460",
    W: "#ffffff",
    E: "#1b1b1b",
    T: "#f4f1e6",
  },
  serpent: {
    G: "#1fae6a",
    g: "#0f5e3a",
    L: "#8af0c0",
    Y: "#ffd23f",
    y: "#c98a00",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#0a2a1a",
    R: "#ff3b3b",
  },
  m_monkey: {
    R: "#d62839",
    r: "#8e1d2b",
    B: "#8a5530",
    b: "#5a3418",
    F: "#f2c99a",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#3a1a0a",
    P: "#ff7a9a",
  },
  banana: { Y: "#ffd23f", y: "#c98a00", K: "#5a3418" },
  // Пиранья Кусака — акула в серебре с красным брюхом, глаз без лазера
  piranha: { S: "#9aa7bd", W: "#e8283a", K: "#1b1b1b", T: "#ffffff", R: "#ffd23f", M: "#c9d3e3" },
};
const SERP2 = {
  G: "#1fae6a",
  g: "#0f5e3a",
  L: "#8af0c0",
  H: "#2ec4a0",
  h: "#0f5e4a",
  M: "#a8f0e0",
  Y: "#ffd23f",
  y: "#c98a00",
  l: "#fff3a0",
  W: "#ffffff",
  E: "#1b1b1b",
  X: "#ffffff",
  V: "#1b1b1b",
  K: "#0a2a1a",
  T: "#ffffff",
  R: "#ff3b3b",
};
// спрашивает голова Раз (Q светится) / голова Два (Z светится); «_» — вторая голова уже побеждена (глаза закрыты)
PALS.serpent2a = { ...SERP2, Q: "#ffe27a" };
PALS.serpent2b = { ...SERP2, Z: "#ffe27a" };
PALS.serpent2a_ = { ...SERP2, Q: "#ffe27a", X: SERP2.H, V: SERP2.h };
PALS.serpent2b_ = { ...SERP2, Z: "#ffe27a", W: SERP2.G, E: SERP2.g };

export const BLINK = {
  monkeyb: { W: "F", E: "F" },
  parrot: { W: "R", E: "R" },
  sloth: { W: "M", E: "M" },
  toad: { W: "G", E: "G" },
  toucan: { W: "B", E: "B" },
  boa: { W: "S" },
  flytrap: { W: "G", E: "G" },
  gorilla: { W: "F", E: "F" },
  serpent: { W: "G", E: "G" },
  serpent2a: { W: "G", E: "G", X: "H", V: "H" },
  serpent2b: { W: "G", E: "G", X: "H", V: "H" },
  serpent2a_: { W: "G", E: "G" },
  serpent2b_: { X: "H", V: "H" },
  piranha: { R: "S" },
};
