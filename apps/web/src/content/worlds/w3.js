// Мир 3 Акта 2 «Хрустальные пещеры» (idx 57–66): боссы, реплики, лор, формы Бура-Буквоеда, атаки, арена «cave».
// Только данные и чистые функции (как весь content/). Подлянки мира — battle/tricks/torch.js и gems.js, вызовы —
// battle/challenges/combo.js («Комбо-щит») и duo.js («Дуэт», Истуканы), камни и «3» — battle/attacks/drop.js.
import * as art from "./w3-art.js";

const GEMS = [
  ["#ffffff", "#45d1e6", "#1a7a9a"],
  ["#ffffff", "#ff7ad6", "#a83a8a"],
  ["#ffffff", "#9acd5a", "#3f7a2a"],
  ["#ffffff", "#c77dff", "#5a2a9a"],
  ["#ffffff", "#ffd23f", "#a87800"],
];
/** Тёмный свод, каменные стены, гроздья светящихся кристаллов, сталактиты, рельсы внизу. d — кисти render/arena.js. */
function cave(d, fr) {
  const { R, sky, ground, rng, W, H, G } = d;
  sky(["#0a0818", "#0e0b22", "#120f2c", "#161236", "#1a1640"]);
  // каменные стены по краям: неровные, со светлой кромкой
  const r = rng(29 + W);
  for (let y = 0; y < G; y++) {
    const l = 3 + Math.round(2 * Math.sin(y / 4) + r() * 1.5),
      rr = 3 + Math.round(2 * Math.sin(y / 5 + 2) + r() * 1.5);
    R("#231d3c", 0, y, l, 1);
    R("#3a3058", l, y, 1, 1);
    R("#231d3c", W - rr, y, rr, 1);
    R("#3a3058", W - rr - 1, y, 1, 1);
  }
  // свод и сталактиты
  R("#231d3c", 0, 0, W, 2);
  for (let x = 2; x < W - 2; x += 3 + Math.floor(r() * 4)) {
    const len = 2 + Math.floor(r() * 5);
    for (let y = 2; y < 2 + len; y++)
      R(y === 1 + len ? "#4a3e6e" : "#231d3c", x + (y > len ? 1 : 0), y, y > len - 1 ? 1 : 2, 1);
  }
  // кристалл: столбик с белым бликом, светится и мерцает
  const crystal = (cx, base, h, [hi, mid, dark], up, k) => {
    const glow = (fr + k * 4) % 12 < 7;
    if (glow) R("rgba(255,255,255,.08)", cx - 2, up ? base - h - 1 : base, 5, h + 2);
    for (let j = 0; j < h; j++) {
      const y = up ? base - 1 - j : base + j,
        tip = j >= h - 1;
      R(tip ? hi : mid, cx, y, tip ? 1 : 2, 1);
      if (!tip) R(dark, cx + 1, y);
    }
    R(hi, cx, up ? base - 2 : base + 1); // блик
  };
  const cluster = (cx, base, up, k) =>
    [
      [-2, 2],
      [0, 4],
      [2, 3],
      [4, 2],
    ].forEach(([dx, h], i) => crystal(cx + dx, base, h + (k % 2), GEMS[(k + i) % GEMS.length], up, k + i));
  cluster(Math.round(W * 0.07), 2, false, 0); // висят со свода
  cluster(Math.round(W * 0.86), 2, false, 2);
  cluster(Math.round(W * 0.42), 2, false, 3);
  cluster(2, Math.round(G * 0.55), true, 1); // растут из стен
  cluster(W - 7, Math.round(G * 0.62), true, 4);
  // искорки в воздухе
  for (let i = 0; i < 6; i++) {
    const sx = (r() * W + fr * 0.3 * (i % 2 ? 1 : -1) + W) % W,
      sy = 4 + r() * (G - 10);
    if ((fr + i * 4) % 10 < 6) R(GEMS[i % GEMS.length][1], sx, sy);
  }
  ground("#2a2436", "#3e3654");
  // рельсы вагонетки: шпалы и рельс
  for (let i = 1; i < W; i += 4) R("#5a3a24", i, G + 1, 2, Math.max(1, H - G - 1));
  R("#9aa0b8", 0, G + 1, W, 1);
}

const STONE = ["#ffffff", "#c9d3e3", "#6a7078"];

export default {
  n: 3,
  id: "cave",
  name: "Хрустальные пещеры",
  short: "Пещеры",
  feather: "Хрустальное перо",
  budget: 2,
  arena: "cave",
  art,
  themes: { cave },
  ab: {
    torch: {
      n: "Фонарик",
      d: "гасит свет: слово видно только в пятне фонарика. Води по слову пальцем или мышкой, клавиша — вспышка",
    },
    gems: {
      n: "Самоцветы",
      d: "обкладывает слово кристаллами: нажимай на них (или жми клавиши), и они полетят в твой мешочек",
    },
    combo: {
      n: "Комбо-щит",
      d: "щит режет удар вдвое. Ответь верно 3 раза подряд, и щит лопнет до первой ошибки",
    },
  },
  minions: {},
  minionSay: {},
  bosses: [
    {
      name: "Нетопырь Потёмкин",
      spr: "bat",
      pal: "netopyr",
      ab: ["torch"],
      pool: "b",
      atk: { k: "bite", c: ["#ffffff", "#45d1e6", "#2a2a7a"] },
      taunts: ["Кто погасил свет? Я!", "Пи-пи! Ищи фонариком!", "В темноте все буквы прячутся!"],
      lore: "Двоюродный брат Мыши Путаницы. В пещерах гасит все фонари.",
    },
    {
      name: "Гном Скряга",
      spr: "gnome",
      pal: "gnome",
      ab: ["gems", "steal"],
      pool: "b",
      atk: { k: "bone", c: ["#ffffff", "#c9d3e3", "#6e7a90"] },
      taunts: ["Мои самоцветы! Не трожь!", "Каждый камушек на счету!", "И монетки мои!"],
      lore: "Копит самоцветы и ни с кем не делится. Облепляет слова камнями — отбери их!",
    },
    {
      name: "Тролль Троечник",
      spr: "troll",
      pal: "troll",
      ab: ["torch", "armor", "combo"],
      pool: "b",
      atk: { k: "drop", shape: "3", c: ["#ffffff", "#ffd23f", "#8a5a00"] },
      taunts: ["Тройка — тоже оценка!", "Мне и так сойдёт!", "Троечка, троечка, хе-хе!"],
      lore: "Живёт под мостом и всегда получает тройки. Его щит ломается только серией из трёх верных ответов.",
    },
    {
      name: "Слизняк Светлячок",
      spr: "slime",
      pal: "glowslime",
      ab: ["torch", "regen"],
      pool: "b",
      atk: { k: "splat", c: ["#ffffff", "#d7ff3a", "#6a8a00"] },
      taunts: ["Свечусь, когда хочу!", "Хлюп! Светло? Темно!", "Опять целенький!"],
      lore: "Светится в темноте, но только когда ему выгодно.",
    },
    {
      name: "Ёж Колюкин",
      spr: "crystalhog",
      pal: "crystalhog",
      ab: ["gems", "armor", "haste"],
      pool: "b",
      atk: { k: "needles", n: 6, c: ["#ffffff", "#45d1e6", "#ff7ad6"] },
      taunts: ["Колючки-кристаллы!", "Попробуй погладь!", "Свернусь в шарик — не пробьёшь!"],
      lore: "Вместо иголок у него кристаллы. Красивые, но колются.",
    },
    {
      name: "Вагонетка Неслушка",
      spr: "minecart",
      pal: "minecart",
      f: true,
      ab: ["caravan", "rush", "haste"],
      pool: "b",
      atk: { k: "drop", shape: "rock", n: 3, c: ["#ffffff", "#9aa0a8", "#4a4a5a"] },
      taunts: ["Ту-ту! Без тормозов!", "Вагончики слогов, поехали!", "Держись крепче!"],
      lore: "Сбежала с рудника и катается без тормозов, развозя слоги.",
    },
    {
      name: "Глаз Зыркало",
      spr: "floateye",
      pal: "floateye",
      ab: ["torch", "lens", "dark"],
      pool: "b",
      atk: { k: "zap", c: ["#ffffff", "#c77dff"] },
      taunts: ["Я всё вижу! А ты?", "Свет мой, тьма твоя!", "Зырк!"],
      lore: "Парит в темноте и ищет ошибки. Через его линзу видно только кусочек слова.",
    },
    {
      name: "Огр Опечаткин",
      spr: "ogre",
      pal: "ogre",
      ab: ["gems", "torch", "vampire", "enrage"],
      pool: "b",
      atk: { k: "bone", c: ["#ffffff", "#c9d3e3", "#5a5a6a"] },
      taunts: ["Ошибки — моя еда!", "Огр голодный!", "Камни и темнота, ха!"],
      lore: "Огромный и вечно голодный. Чем больше ошибок, тем он сильнее.",
    },
    {
      name: "Истуканы Подлежащее и Сказуемое",
      spr: "idol",
      pal: "idola",
      pl: true,
      ab: ["gems", "torch", "armor", "duo"],
      pool: "b",
      atk: { k: "drop", shape: "rock", c: STONE },
      // Дуэт с первого слова: Подлежащее светит фонариком, Сказуемое кладёт самоцветы
      duo: [
        { name: "Подлежащее", ab: ["torch"], pal: "idola", solo: "idola_", say: "Кто?" },
        { name: "Сказуемое", ab: ["gems"], pal: "idolb", solo: "idolb_", say: "Что делает?" },
      ],
      taunts: ["— Кто? — Что делает? — Ошибается!", "Мы главные члены предложения!", "Без нас нет предложения!"],
      lore: "Два каменных стража: один спрашивает «кто?», другой «что делает?». Победить надо обоих.",
    },
    {
      name: "Бур-Буквоед",
      spr: "drill",
      pal: "drill",
      ab: ["torch", "gems", "armor", "charge", "enrage"],
      pool: "b",
      boss: true, // босс мира: жизни ×1.2, пол по урону 20, сундук 3 и вещь мира за первую победу
      atk: { k: "drop", shape: "rock", n: 3, c: STONE },
      taunts: ["Бурю-бурю, буквы ем!", "Дррр! Сверлю твою пятёрку!", "Под землёй я царь!"],
      lore: "Крот-изобретатель построил буровую машину и прогрыз пещеры насквозь. В машине спрятано Хрустальное перо.",
      win: "Бур заглох, и из кабины вылез довольный крот: «Ух, какая поездка! Держи, заслужил». Хрустальное перо твоё, {name}! Осталось ещё два пера.",
      forms: [
        {
          at: 0.66,
          name: "Мега-Бур",
          pal: "drill2",
          ab: "sandstorm",
          say: "Полный вперёд!",
          atk: { k: "drop", shape: "rock", n: 4, c: ["#ffffff", "#ff9a3a", "#a83a0a"] },
        },
        {
          at: 0.33,
          name: "Бур-Землетряс",
          pal: "drill2",
          ab: ["caravan", "combo"],
          budget: 3,
          filter: "saturate(1.5) drop-shadow(0 0 8px #ff7a1a)",
          fx: "quake",
          say: "Сверлю до ядра Земли!",
          atk: { k: "rocket" },
        },
      ],
    },
  ],
  /** Вещь мира за первую победу над боссом мира (id из content/items.js). Пока нет — только сундук 3. */
  prize: null,
};
