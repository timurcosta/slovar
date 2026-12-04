// Спрайты мира 3 «Хрустальные пещеры»: боссы, Истуканы (двое на одном холсте), Бур и самоцвет.
// Формат как в content/sprites.js: буква = цвет палитры, «.» пусто. BLINK — моргание и ярость.
// Перекраски: Нетопырь Потёмкин — bat с палитрой netopyr, Слизняк Светлячок — slime с палитрой glowslime.
// Истуканы: Подлежащее (слева) и Сказуемое (справа) обведены ореолами Q и Z — в палитре idola светится левый
// (спрашивает он), в idolb правый (battle/challenges/duo.js меняет палитру).
export const SPR = {
  gnome: `
.........R..........
........RRr.........
.......RRRr.........
......RRYRRr........
.....RRRRRRRr.......
....RRRRRRRRRr......
...rrrrrrrrrrrr.MM..
....SSSSSSSSSS.MMLm.
....SWESSSSWES..mDm.
....SSSSNNSSSS...D..
...BBSSSNNSSSBB..D..
...BBBBBBBBBBBB..D..
...BBBBKKKKBBBB.SD..
..CBBBBBBBBBBBBCSD..
.CCCBBBBBBBBBBCCC...
.CCGCCBBBBBBCCCCC...
.CGgGCCCCCCCCCCCC...
..CGCYYYYYYYYYCC....
...CCCCCCCCCCCC.....
...DDD.DD..DD.DDD...`,
  troll: `
....mMMmMMm.........
...MMMMMMMMMm.......
..mGGGGGGGGGGm......
..GGGGGGGGGGGG......
.GGKKKGGGGKKKGG.....
.GGWWEGGGGWWEGG.....
.GGGGGGNNGGGGGG...DD
.gGGGGNNNNGGGGg..DdD
.gGGGGGNNGGGGGg..DdD
..gTGKKKKKKGTg...DdD
..gTKKKKKKKKTg...dDd
...gGGGGGGGGg....DD.
..gGGGGGGGGGGg..GG..
.gGGBBBBBBBBGGgGGg..
gGGgBYBYBYBBgGGGg...
gGg.BBBBBBBB..gg....
.g..gGGg.gGGg.......
...gGGGg.gGGGg......`,
  crystalhog: `
.......C...P..C.......
.....C.CC.PP.CC.P.....
....CC.LCcPLpCLcPP....
...PLpCLCcPLpCLcLp.C..
..CLcPLpCLcCcPLpCLcC..
.PLpCLcPLpCLcPLpCLcPP.
..CLcBBBBBBBBBBBBBCLc.
.FFFFBBBBBBBBBBBBBBBp.
FFWWFFBBBBBBBBBBBBBBB.
FFWEFFFBBBBBBBBBBBBBb.
NFFFFFFBBBBBBBBBBBBBb.
NNFFKFFFBBBBBBBBBBBb..
.FFFFFFbBBBBBBBBBBbb..
..FFFFbbbbbbbbbbbbb...
...FF.....FF....FF....`,
  minecart: `
.......G.Y.C..O.......
......GGYYYCC.OO......
.....OGGGYCCCOOO.G....
...MMMMMMMMMMMMMMMMM..
...MIIIIIIIIIIIIIIIM..
...MIWWWIIIIIIIWWWIM..
...MIWEWiIIIIIiWEWIM..
...MIWWWIIIIIIIWWWIM..
...MIIIIIKKKKKIIIIIM..
...MIIIIKTTTTTKIIIIM..
...MMiIIIKKKKKIIIiMM..
....MMMMMMMMMMMMMMM...
.....mKKm....mKKm.....
....mKmmKm..mKmmKm....
....mKmmKm..mKmmKm....
.....mKKm....mKKm.....
DDDDDDDDDDDDDDDDDDDDDD
d.d.d.d.d.d.d.d.d.d.d.`,
  floateye: `
......TT....TT......
....T..T.TT.T..T....
.....T.TTTTTT.T.....
....TTwWWWWWWwTT....
...TwWWWWWWWWWWwT...
..TwWWWWVVVVWWWWwT..
..TwWWWVVVVVVWWWWT..
.TwWWWVVvEEvVVWWWwT.
.TwWLWVVEEEEVVWWWwT.
.TwWWWVVEEEEVVWWWwT.
.TwWWWVVvEEvVVWWRwT.
..TwWWWVVVVVVWWRWT..
..TwWWWWVVVVWWWWwT..
...TwWWWWWWWWWWwT...
....TTwWWWWWWwTT....
.....T.TTTTTT.T.....
....T..T....T..T....
...T...T....T...T...`,
  ogre: `
.....OOOOOOOO.......
....OOOOOOOOOO......
..ooOOOOOOOOOOoo....
.oOoOKKKOOKKKOoOo...
..o.OWWEOOWWEO.o....
....OOOOooOOOOO.....
....OOOOooOOOOO..DD.
....OOKKKKKKKOO.DdDD
.....OOKKTKKOO..DdDd
..VVVVOOOOOOVVVVDdDD
.VVVVvVVVVVVVvVVVDd.
OOVVVvVBBBBVVvVVOOd.
OOVVVvVBYYBVVvVVOO..
OO.VVvVBBBBVVvVV.O..
...VVVVVVVVVVVVV....
...OOOOO...OOOOO....
..ooOOOO...OOOOoo...
..oooooo...oooooo...`,
  idol: `
..QQQQQQQQ......ZZZZZZZZ..
.QSSSSMMSSQ....ZAAAAAAAAZ.
.QSMMSSSSSQ....ZAAaAAAAAZ.
.QSSSSSSSSQ....ZAAAAAAAAZ.
QSssssssssSQ..ZAaaaaaaaaAZ
QSYYsSSsYYSQ..ZAXXaAAaXXAZ
QSYYsSSsYYSQ..ZAXXaAAaXXAZ
QSSSSssSSSSQ..ZAAAAaaAAAAZ
QSSSSssSSSSQ..ZAAAAaaAAAAZ
QSSSSssSSSSQ..ZAAAAaaAAAAZ
QSSKKKKKKSSQ..ZAAKKKKKKAAZ
QSSSSSSSSSSQ..ZAAAAAAAAAAZ
QsSSSMSSSSsQ..ZaAAAAAAAAaZ
QsssssssssMQ..ZaaaaaaaaaaZ
.QSSSSSSSSQ....ZAAAAAAAAZ.
.QsSSSSSSsQ....ZaAAAAAAaZ.
DDDDDDDDDDDDDDDDDDDDDDDDDD
dddddddddddddddddddddddddd`,
  drill: `
..............GGGGG.....
.............GLLLGGG....
............GGBBBBGG....
..........YYGBWEBWEG.Y..
.........YYYGBBBPPBG.YY.
M........YYYGGBBBBGGYYY.
MM.....YYYYYYGGGGGGYYYY.
MLM...yYYYYYYYYYYYYYYYy.
MLLM.MyYKKKKKKKKKKKKYYy.
MLMMMMyYKYYYYYYYYYYKYyy.
MLLMMMLyKYYYYYYYYYYKYYy.
MLMMMMyYKKKKKKKKKKKKYYy.
MLLM.MyYYYYYYYYYYYYYYyy.
MLM...yyYYYYYYYYYYYYyy..
MM.....yyyyyyyyyyyyyy...
M.....TTTTTTTTTTTTTTTT..
.....TtTtTtTtTtTtTtTtTT.
.....TTTTTTTTTTTTTTTTT..`,
  m_gem: `
..LCC..
.LCCCc.
LCCCCcc
CCCCccc
.cCCcc.
..ccc..
...c...`,
};
export const PALS = {
  gnome: {
    R: "#d62839",
    r: "#8e1d2b",
    Y: "#ffd23f",
    S: "#f2c29a",
    N: "#ff8a8a",
    B: "#f4f1e6",
    W: "#ffffff",
    E: "#1b1b1b",
    K: "#c9c0b0",
    C: "#3a6fd6",
    G: "#45d1e6",
    g: "#1a8aa0",
    M: "#c9d3e3",
    m: "#6e7a90",
    L: "#ffffff",
    D: "#7a4a26",
  },
  troll: {
    G: "#7a9a7a",
    g: "#4a6a52",
    M: "#5ac84a",
    m: "#2f7a2a",
    K: "#1f2a1f",
    W: "#ffffff",
    E: "#1b1b1b",
    N: "#9ab89a",
    T: "#fff7e0",
    D: "#8a5a32",
    d: "#5a3418",
    B: "#8a5a32",
    Y: "#ffd23f",
  },
  crystalhog: {
    B: "#8a5530",
    b: "#5a3418",
    F: "#e6c8a0",
    W: "#ffffff",
    E: "#1b1b1b",
    N: "#2a1608",
    K: "#5a3418",
    C: "#45d1e6",
    c: "#1a7a9a",
    P: "#ff7ad6",
    p: "#a83a8a",
    L: "#e0fbff",
  },
  minecart: {
    M: "#8a8aa0",
    m: "#4a4a5a",
    I: "#c0602a",
    i: "#8a3f1a",
    W: "#fff3a0",
    E: "#1b1b1b",
    K: "#2a1a10",
    T: "#f4f1e6",
    G: "#45d1e6",
    Y: "#ffd23f",
    C: "#ff7ad6",
    O: "#9acd5a",
    D: "#6e6e80",
    d: "#3a3a48",
  },
  floateye: {
    W: "#ffffff",
    w: "#d6d0ea",
    V: "#9a4fe0",
    v: "#5a2a9a",
    E: "#1b1b1b",
    L: "#ffffff",
    R: "#ff8a9a",
    T: "#c77dff",
  },
  ogre: {
    O: "#9aa04a",
    o: "#6a702a",
    K: "#2a2a10",
    W: "#ffffff",
    E: "#1b1b1b",
    T: "#fff7e0",
    V: "#8a5530",
    v: "#5a3418",
    B: "#3a2a1a",
    Y: "#ffd23f",
    D: "#a8a8b8",
    d: "#5a5a6a",
  },
  drill: {
    M: "#c9d3e3",
    L: "#ffffff",
    m: "#6e7a90",
    Y: "#ffc21a",
    y: "#b87d00",
    K: "#3a2a1a",
    G: "#8fdcf0",
    B: "#6b4e3a",
    P: "#ff8aa8",
    W: "#ffffff",
    E: "#1b1b1b",
    T: "#2a2a33",
    t: "#8a8aa0",
  },
  m_gem: { C: "#45d1e6", c: "#1a7a9a", L: "#ffffff" },
  // Нетопырь Потёмкин — мышь индиго с голубыми кристальными ушами
  netopyr: { P: "#2a2a7a", D: "#45d1e6", R: "#ffd23f", W: "#ffffff" },
  // Слизняк Светлячок — светится жёлто-зелёным
  glowslime: { G: "#d7ff3a", L: "#ffffff", W: "#ffffff", K: "#3a5a00", D: "#9acd1a" },
};
// Мега-Бур: бур раскалён докрасна
PALS.drill2 = { ...PALS.drill, M: "#ff7a1a", L: "#ffd23f", m: "#d62839", Y: "#ff9a1a", y: "#b8400a" };
const IDOL = {
  S: "#9aa0a8",
  s: "#6a7078",
  M: "#5ac84a",
  A: "#e0b070",
  a: "#a87840",
  K: "#2a2238",
  Y: "#45d1e6",
  X: "#ff9a3a",
  D: "#4a4a5a",
  d: "#2a2a33",
};
PALS.idola = { ...IDOL, Q: "#a8f0ff" };
PALS.idolb = { ...IDOL, Z: "#ffd27a" };
// «_» — второй истукан уже побеждён: глаза у него погасли
PALS.idola_ = { ...PALS.idola, X: IDOL.a };
PALS.idolb_ = { ...PALS.idolb, Y: IDOL.s };

export const BLINK = {
  gnome: { W: "S", E: "S" },
  troll: { W: "G", E: "G" },
  crystalhog: { W: "F", E: "F" },
  minecart: { W: "I", E: "I" },
  floateye: { V: "w", v: "w", E: "w" },
  ogre: { W: "O", E: "O" },
  idola: { Y: "s", X: "a" },
  idolb: { Y: "s", X: "a" },
  idola_: { Y: "s" },
  idolb_: { X: "a" },
  drill: { W: "B", E: "B" },
  drill2: { W: "B", E: "B" },
  netopyr: { R: "D" },
  glowslime: { W: "G" },
};
