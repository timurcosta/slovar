// Сборка профиля из сохранённых данных любой старой версии. Чистые функции: без localStorage и DOM,
// поэтому их можно тестировать и переиспользовать на сервере. Миграции не удаляй: старые коды
// сохранения проходят через них при каждой загрузке.
import { BOSSES, worldOf } from "../content/bosses.js";
import { prizesOf } from "../content/worlditems.js";
import { DEFAULT_EQUIP, ITEM, ITEMS } from "../content/items.js";
import { PET_EGGS } from "../content/pets.js";
import { cleanPetNames, seenStages } from "../content/petrules.ts";
import type { Equip, Profile, Slot } from "./types.ts";

interface ItemInfo {
  id: string;
  slot: Slot;
  price: number;
  gift?: boolean;
}
const items = ITEMS as ItemInfo[];
const itemById = ITEM as Record<string, ItemInfo | undefined>;
const defaultEquip = DEFAULT_EQUIP as Equip;
const bossNames = (BOSSES as unknown as { name: string }[]).map((b) => b.name);
/**
 * Версия порядка боссов в кампании. rv 4 (декабрь 2026): после Тени Короля добавлен Акт 2 — индексы не сдвинулись,
 * но у прошедших Тень `unlocked` стоял на ней (следующего босса не было) и поднимается к первому боссу Акта 2.
 */
const RV = 4;
/** Кампания rv 3 (37 боссов, Акт 1 до Тени Короля). */
const CAMPAIGN_V3 = [
  "Репетитор Ралина",
  "Клякса",
  "Слизняк Опечатка",
  "Двойка",
  "Ластик Стиратель",
  "Мышь Путаница",
  "Кактус Колючка",
  "Кракозябра",
  "Робот Проверятор",
  "Тыква Тыквус",
  "Пчела Жужа",
  "Паук Каракуль",
  "Осьминог Чернильный",
  "Медуза Пузырь",
  "Пришелец Зырк",
  "Снеговик Запятушка",
  "Скелет Безударный",
  "Призрак Пропуска",
  "Ангел Ангелика",
  "Гоблин Безграмотный",
  "Хамелеон Подменыш",
  "Мумия Задачник",
  "Циклоп Зоркий",
  "Капитан Клякс",
  "Тарелка Похититель",
  "Олеся Отличница",
  "Злой Учебник",
  "Зомби Списун",
  "Ниндзя Невидимка",
  "Кибер-Акула",
  "Маг Безграмот",
  "Кибер-Двоечник",
  "Мех Диктант",
  "Лава-Голем",
  "Словарный дракон",
  "Король Ошибок",
  "Тень Короля",
];
/** Кампания rv 2 (28 боссов, до 16.10.2026). Имена нынешние: «Олеся Зоркая» стала «Олеся Отличница». */
const CAMPAIGN_V2 = [
  "Репетитор Ралина",
  "Клякса",
  "Слизняк Опечатка",
  "Двойка",
  "Мышь Путаница",
  "Кактус Колючка",
  "Кракозябра",
  "Робот Проверятор",
  "Тыква Тыквус",
  "Паук Каракуль",
  "Осьминог Чернильный",
  "Пришелец Зырк",
  "Снеговик Запятушка",
  "Скелет Безударный",
  "Призрак Пропуска",
  "Ангел Ангелика",
  "Гоблин Безграмотный",
  "Мумия Задачник",
  "Капитан Клякс",
  "Тарелка Похититель",
  "Олеся Отличница",
  "Злой Учебник",
  "Зомби Списун",
  "Кибер-Акула",
  "Маг Безграмот",
  "Кибер-Двоечник",
  "Словарный дракон",
  "Король Ошибок",
];
/** rv 1: ещё без Кракозябры, Ангелики и Олеси; rv 0: и без Ралины. */
const CAMPAIGN_V1 = CAMPAIGN_V2.filter((n) => !["Кракозябра", "Ангел Ангелика", "Олеся Отличница"].includes(n));
const CAMPAIGN_V0 = CAMPAIGN_V1.filter((n) => n !== "Репетитор Ралина");

export function freshProfile(): Profile {
  const owned: Record<string, number> = {};
  items.filter((i) => i.price === 0 && !i.gift).forEach((i) => (owned[i.id] = 1));
  return {
    xp: 0,
    coins: 0,
    owned,
    equip: { ...defaultEquip },
    up: { str: 0, hp: 0, time: 0, gold: 0 },
    unlocked: 0,
    beaten: [],
    towerBest: 0,
    rv: RV,
    xpv: 2,
    tot: { correct: 0, typed: 0, bosses: 0, flawless: 0, bought: 0, crits: 0 },
    bestStreak: 0,
    ach: {},
    daily: null,
    days: { last: "", streak: 0 },
    best: 0,
    tasks: {},
    hist: [],
    dlog: {},
    petXp: {},
    eggs: {},
    wordblade: 0,
    path: { m: "", pts: 0, got: [] },
    wpXp: {},
    petSeen: {},
    petNames: {},
  };
}

/**
 * Яйца за первую победу над боссом (PET_EGGS): выдаёт те, что положены по P.beaten и ещё не выданы
 * (нет ни яйца, ни питомца). Повторный вызов ничего не меняет. Возвращает id питомцев из новых яиц.
 */
export function grantEggs(p: Profile): string[] {
  const got: string[] = [];
  p.eggs = p.eggs || {};
  for (const e of PET_EGGS as { pet: string; boss: string }[]) {
    const i = bossNames.indexOf(e.boss);
    if (i < 0 || !(p.beaten || []).includes(i) || p.owned[e.pet] || e.pet in p.eggs) continue;
    p.eggs[e.pet] = 0;
    got.push(e.pet);
  }
  return got;
}

/**
 * Трофеи боссов миров (prize мира и BOSS_PRIZE в content/worlditems.js) тем, кто победил босса мира до того, как
 * трофей появился. Повторный вызов ничего не меняет. Возвращает id выданных вещей.
 */
export function grantPrizes(p: Profile): string[] {
  const got: string[] = [];
  const bosses = BOSSES as unknown as { name: string; boss?: boolean; final?: boolean; world?: number }[];
  for (const i of p.beaten || []) {
    const b = bosses[i];
    if (!b || !(b.boss || b.final)) continue;
    const w = worldOf(b) as { prize?: string | string[] } | null;
    for (const id of prizesOf(b.name, w && w.prize) as string[])
      if (itemById[id] && !p.owned[id]) {
        p.owned[id] = 1;
        got.push(id);
      }
  }
  return got;
}

/** Подарки Ралины за победу над первым боссом: лепёшка (+1 сердце), тюбетейка и татарский костюм. */
export function applyRalinaGift(p: Profile, wear: boolean): void {
  p.lep = 1;
  p.owned.tubeteika = 1;
  p.owned.tatarc = 1;
  if (wear || p.equip.helmet === "nohelmet" || p.equip.helmet === "band") p.equip.helmet = "tubeteika";
  if (wear || p.equip.costume === "school") p.equip.costume = "tatarc";
}

/** Путь героя из сохранения: битый — пустой, очки целые, ступени 1…30 без повторов. */
function normPath(v: unknown): NonNullable<Profile["path"]> {
  const o = v as Partial<NonNullable<Profile["path"]>> | null;
  if (!o || typeof o !== "object" || Array.isArray(o) || typeof o.m !== "string") return { m: "", pts: 0, got: [] };
  const pts = typeof o.pts === "number" && o.pts > 0 ? Math.floor(o.pts) : 0;
  const got = Array.isArray(o.got) ? o.got.filter((n) => Number.isInteger(n) && n >= 1 && n <= 30) : [];
  return { m: o.m, pts, got: [...new Set(got)].sort((a, b) => a - b) };
}

/**
 * @param stored сохранённый профиль (`sb2_profile`) или null, если его нет
 * @param legacyHero самый старый формат (`sb_hero`), учитывается только без `sb2_profile`
 */
export function migrateProfile(stored: Partial<Profile> | null, legacyHero?: { xp?: number } | null): Profile {
  const st: Partial<Profile> = stored ? JSON.parse(JSON.stringify(stored)) : {};
  const P = Object.assign(freshProfile(), st) as Profile;

  if (legacyHero && legacyHero.xp && !stored) {
    P.xp = legacyHero.xp;
    P.coins = Math.floor(legacyHero.xp / 4);
  }
  items.filter((i) => i.price === 0 && !i.gift).forEach((i) => (P.owned[i.id] = 1));
  P.equip = Object.assign({ ...defaultEquip }, P.equip);
  (Object.keys(defaultEquip) as Slot[]).forEach((sl) => {
    const it = itemById[P.equip[sl]];
    if (!it || it.slot !== sl) P.equip[sl] = defaultEquip[sl];
  });

  // rv: перенос прогресса, когда в кампанию вставляются новые боссы. Победы хранятся индексами, поэтому
  // старый индекс → имя по списку той версии → индекс в нынешней кампании.
  const rv = st.rv || 0;
  if (!Object.keys(st).length || rv >= RV) P.rv = RV;
  else {
    const old = rv >= 3 ? CAMPAIGN_V3 : rv === 2 ? CAMPAIGN_V2 : rv === 1 ? CAMPAIGN_V1 : CAMPAIGN_V0;
    const idx = (n: string) => bossNames.indexOf(n);
    P.beaten = (P.beaten || []).map((i) => idx(old[i])).filter((i) => i >= 0);
    const u = idx(old[Math.min(P.unlocked || 0, old.length - 1)]);
    P.unlocked = u >= 0 ? u : P.unlocked || 0;
    // за последним побеждённым открыт следующий (Тень Короля за Королём, первый босс Акта 2 за Тенью);
    // вставленные раньше — уже открыты
    if (P.beaten.length) P.unlocked = Math.max(P.unlocked, Math.max(...P.beaten) + 1);
    P.rv = RV;
  }

  // xpv 2: поздние уровни стали дороже, поэтому опыт поднимается до прежнего уровня
  if (!Object.keys(st).length || (st.xpv ?? 0) >= 2) P.xpv = 2;
  else {
    const oldLvl = (xp: number) => {
      let l = 1;
      while (l < 50 && xp >= 50 * (l + 1) * l) l++;
      return l;
    };
    const l = oldLvl(P.xp || 0),
      need = 50 * l * (l - 1) + l * l * l;
    if ((P.xp || 0) < need) P.xp = need;
    P.xpv = 2;
  }

  // за последним побеждённым всегда открыт следующий. Когда в конец кампании добавляется мир, у прошедших
  // прежнего последнего босса unlocked стоял на нём (дальше никого не было) — теперь откроется новый без новой rv
  if (P.beaten && P.beaten.length) P.unlocked = Math.max(P.unlocked || 0, Math.max(...P.beaten) + 1);
  P.unlocked = Math.min(P.unlocked || 0, bossNames.length - 1);
  // журнал боёв и итоги дней (октябрь 2026): у старых сохранений их нет, битые заменяются пустыми
  if (!Array.isArray(P.hist)) P.hist = [];
  if (!P.dlog || typeof P.dlog !== "object" || Array.isArray(P.dlog)) P.dlog = {};
  P.tot = Object.assign(freshProfile().tot, P.tot);
  P.up = Object.assign({ str: 0, hp: 0, time: 0, gold: 0 }, P.up);

  // рост питомцев и яйца (декабрь 2026): у старых сохранений их нет, битые заменяются пустыми
  const isMap = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isMap(P.petXp)) P.petXp = {};
  if (!isMap(P.eggs)) P.eggs = {};
  // кто уже победил Кактуса Колючку, получает яйцо Кактусёнка при первом запуске
  grantEggs(P);
  // трофеи боссов миров тем, кто победил их раньше, чем трофей появился в игре
  grantPrizes(P);

  // Путь героя (декабрь 2026): у старых сохранений его нет, битый заменяется пустым; месяц ставит игра
  P.path = normPath(P.path);
  // эволюция питомцев (декабрь 2026): кто вырос раньше, сцену превращения задним числом не видит — новый облик
  // и так на главной, а несколько окон подряд закрыли бы игру. Имена — только допустимые
  if (!isMap(st.petSeen)) P.petSeen = seenStages(P.petXp);
  P.petNames = cleanPetNames(P.petNames);

  // котик Оскар заменён обычным котом, разница возвращается монетами
  if (P.owned && P.owned.oscar) {
    delete P.owned.oscar;
    P.owned.cat = 1;
    P.coins += 2500;
    if (P.equip.pet === "oscar") P.equip.pet = "cat";
  }
  // подарки Ралины для тех, кто победил её до их появления
  if ((!P.lep || !P.owned.tatarc) && (P.beaten || []).includes(0)) {
    applyRalinaGift(P, false);
    P.lepToast = 1;
  }
  // Арена (декабрь 2026): удары по боссу недели и дуэли — необязательные поля, битые убираются
  if (P.raid != null && !(isMap(P.raid) && typeof P.raid.wk === "string" && Number.isFinite(P.raid.hits)))
    delete P.raid;
  if (P.raid?.last && !(isMap(P.raid.last) && Number.isFinite(P.raid.last.hits))) delete P.raid.last;
  if (P.duels != null && !(isMap(P.duels) && typeof P.duels.day === "string" && Number.isFinite(P.duels.n)))
    delete P.duels;

  // пробуждение оружия (декабрь 2026): у старых сохранений счётчика нет, битый заменяется пустым, мусор выкидывается
  const wp = P.wpXp;
  P.wpXp = {};
  if (isMap(wp))
    for (const [id, n] of Object.entries(wp as Record<string, unknown>))
      if (typeof n === "number" && Number.isFinite(n) && n > 0) P.wpXp[id] = Math.floor(n);
  return P;
}
