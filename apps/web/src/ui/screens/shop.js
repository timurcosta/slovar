// Магазин (бывший гардероб, лавка Котофея): вкладки, покупка, примерка, внешность.
import { $, esc } from "../../lib/dom.js";
import { pick } from "../../lib/random.js";
import {
  LOOK_EYE,
  LOOK_FULLHELM,
  LOOK_HAIR,
  LOOK_MASKED,
  LOOK_NOSKIN,
  LOOK_SKIN,
  LOOK_STYLE,
  hairMatches,
} from "../../content/look.js";
import { ITEM, ITEMS, SLOTS, UPGRADES, rarityOf, showcaseEquip, upCost } from "../../content/items.js";
import { SHOP_WORLDS } from "../../content/worlditems.js";
import { shownDmg } from "../../content/rules.ts";
import { COSTUMES, COSTUME_KEY } from "../../content/costumes.js";
import { MERCHANT_LINES, MERCHANT_PAL, merchantSprite, merchantTable } from "../../content/merchant.js";
import { plural } from "../../lib/text.js";
import { drawHero } from "../../render/hero.js";
import { drawSprite } from "../../render/sprite.js";
import { P, heroLook, save } from "../../state/profile.ts";
import { gear } from "../../progress/gear.js";
import { levelOf } from "../../progress/levels.ts";
import { refreshCoins } from "../../progress/rewards.js";
import { floorKey, itemLocked, lockText, worldReady } from "../../progress/unlocks.js";
import { SETS, SET_OF, setMax, setsWorn } from "../../content/sets.js";
import { EGG_OF } from "../../content/pets.js";
import { checkAch } from "../../progress/achievements.js";
import { sfx } from "../../audio/sfx.js";
import { toast } from "../toast.js";
import { show } from "../screens.js";
import { perkChips } from "./home.js";
import { pathMonthIn } from "./path.js";
import "./shop-act2.css";
import { awakenLine, weaponCardName } from "./awaken.js";

export let shopTab = "weapon",
  tryOn = null;
/** Открыть магазин; tab — вкладка (строка), например из «Копишь на …» на главной. */
export function openShop(tab) {
  tryOn = null;
  if (typeof tab === "string") shopTab = tab;
  const L = MERCHANT_LINES;
  petCount = 0;
  keeperSay(line(L.greet.concat(P.coins >= 5000 ? L.greetRich : P.coins < 50 ? L.greetPoor : [])));
  $("keeper-cat").onclick = () => {
    sfx.meow();
    if (keeperSleep) return keeperSay(line(L.wake), true);
    petCount++;
    keeperSay(L.petMany[petCount] || line(L.pet), true);
  };
  renderShop();
  show("s-shop");
}

// Котофей за прилавком: реплики, моргание, хвост; довольные глаза после покупки, засыпает без дела
const SLEEP_MS = 25000;
let keeperHappy = 0,
  keeperFr = 0,
  keeperAct = 0,
  keeperSleep = false,
  lastLine = "",
  petCount = 0;
/** Случайная реплика из списка, не та же, что в прошлый раз. */
function line(list) {
  const t = pick(list.length > 1 ? list.filter((x) => x !== lastLine) : list);
  lastLine = t;
  return t.replace("{name}", P.name || "герой");
}
function keeperSay(text, happy) {
  $("keeper-say").textContent = text;
  keeperAct = Date.now();
  keeperSleep = false;
  if (happy) {
    keeperHappy = Date.now() + 2200;
    const c = $("keeper-cv");
    c.classList.remove("hop");
    void c.offsetWidth;
    c.classList.add("hop");
  }
  drawKeeper();
}
/** Кадр Котофея (fr — кадр анимации героя, тикает каждые 170 мс). */
export function drawKeeper(fr = keeperFr) {
  keeperFr = fr;
  if (!keeperSleep && keeperAct && Date.now() - keeperAct > SLEEP_MS) {
    keeperSleep = true;
    $("keeper-say").textContent = line(MERCHANT_LINES.sleep);
  }
  const happy = Date.now() < keeperHappy,
    blink = keeperSleep || (!happy && fr % 19 >= 17),
    f = (fr >> 2) & 1;
  drawSprite($("keeper-cv"), merchantSprite(f, happy ? "happy" : blink ? "blink" : "open"), MERCHANT_PAL);
  drawSprite($("keeper-table"), merchantTable(f), MERCHANT_PAL);
}
const RARITY_STEP = [400, 1500, 5000, 15000];
/** Реплика про набор при примерке: сколько вещей набора будет надето вместе с этой. */
function setLine(i) {
  const set = SET_OF[i.id];
  if (!set) return "";
  const w = setsWorn({ ...P.equip, [i.slot]: i.id }).find((x) => x.set === set);
  const t = set.tiers.find((x) => x.n === w.n);
  return (t ? MERCHANT_LINES.setDone : line(MERCHANT_LINES.set))
    .replace("{set}", set.name)
    .replace("{n}", w.n)
    .replace("{max}", w.max)
    .replace("{bonus}", t ? t.text : "");
}
function keeperOnItem(i) {
  const L = MERCHANT_LINES;
  if (P.owned[i.id]) return keeperSay(awakenLine(i) || setLine(i) || line(L.owned));
  if (i.egg) return keeperSay((i.id in (P.eggs || {}) ? L.eggWarm : L.egg).replace("{boss}", EGG_OF[i.id]?.boss || ""));
  if (i.path) return keeperSay(L.pathItem.replace("{key}", pathMonthIn(i)));
  if (i.trophy) return keeperSay(L.trophy.replace("{key}", i.opens));
  if (i.gift) return keeperSay(L.gift);
  // вещи Акта 2: свои шутки Котофея, закрытые — чем открываются
  if (i.opens && !worldReady(i)) return keeperSay(L.soonWorld);
  if (i.opens && itemLocked(i)) return keeperSay(L.lockedWorld.replace("{key}", lockText(i)));
  if (L.item[i.id] && !(i.lvl > levelOf(P.xp))) return keeperSay(L.item[i.id]);
  if (itemLocked(i)) return keeperSay(floorKey(i) ? L.lockedBoss.replace("{key}", floorKey(i).boss) : L.locked);
  const sl = setLine(i);
  if (sl && P.coins >= i.price && i.lvl <= levelOf(P.xp)) return keeperSay(sl);
  if (i.lvl > levelOf(P.xp)) return keeperSay(L.level.replace("{lvl}", i.lvl));
  if (P.coins < i.price) {
    const n = i.price - P.coins;
    return keeperSay(line(L.short).replace("{n}", `${n} ${plural(n, ["монета", "монеты", "монет"])}`));
  }
  const tier = RARITY_STEP.filter((p) => i.price >= p).length;
  keeperSay(line(L.rarity[tier]));
}
/** Надел вещь, которая собрала ступень набора: «Набор собран!» и тост. */
function setDone(it) {
  const set = SET_OF[it.id],
    w = set && setsWorn(P.equip).find((x) => x.set === set),
    t = w && set.tiers.find((x) => x.n === w.n);
  if (!t) return "";
  sfx.level();
  toast(`Набор «${set.name}» ${w.n}/${w.max}: ${t.text}!`, "ach");
  return MERCHANT_LINES.setDone
    .replace("{set}", set.name)
    .replace("{n}", w.n)
    .replace("{max}", w.max)
    .replace("{bonus}", t.text);
}
function renderShop() {
  refreshCoins();
  $("tabs").innerHTML = SLOTS.concat([
    ["worlds", "Миры"],
    ["hyper", "ГИПЕР"],
    ["look", "Внешность"],
    ["forge", "Кузница"],
  ])
    .map(
      ([s, n]) =>
        `<button class="tab${s === "hyper" ? " hyper" : ""}" role="tab" aria-selected="${s === shopTab}" data-s="${s}">${n}</button>`,
    )
    .join("");
  $("tabs")
    .querySelectorAll(".tab")
    .forEach(
      (b) =>
        (b.onclick = () => {
          shopTab = b.dataset.s;
          tryOn = null;
          keeperSay(line(MERCHANT_LINES.tab[shopTab]));
          renderShop();
        }),
    );
  const eq = tryOn ? { ...P.equip, [ITEM[tryOn].slot]: tryOn } : P.equip;
  drawHero($("shop-hero"), eq, $("shop-aura"));
  $("shop-perks").innerHTML = perkChips(gear(eq), eq, true);
  $("shop-pv-name").textContent = tryOn ? `Примерка: ${ITEM[tryOn].name}` : "Твой боец";
  const lvl = levelOf(P.xp);
  if (shopTab === "look") {
    renderLook();
    return;
  }
  if (shopTab === "forge") {
    $("items").className = "forge";
    $("items").innerHTML =
      UPGRADES.map((u) => {
        const n = P.up[u.id] || 0,
          max = n >= u.max,
          cost = upCost(u, n);
        const bar =
          u.max <= 10
            ? `<div class="lvlbar">${Array.from({ length: u.max }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</div>`
            : `<span class="chip gold">Уровень ${n}</span>`;
        return `<div class="fcard"><b>${u.name}</b><small class="note">${u.d}. Сейчас: ${u.id === "str" ? "+" + shownDmg(n) + " урона" : u.id === "hp" ? "+" + n + " сердец" : u.id === "time" ? "+" + n * 0.5 + " с" : "+" + n * 10 + "% монет"}</small>${bar}
        <button class="btn small ${!max && P.coins >= cost ? "gold" : ""}" data-up="${u.id}" ${max || P.coins < cost ? "disabled" : ""}>${max ? "Максимум" : `Улучшить · ${cost}`}</button></div>`;
      }).join("") +
      `<p class="note" style="grid-column:1/-1">Кузница бесконечная: Силу можно качать до 99. Чем выше этаж в Башне, тем больше монет.</p>`;
    $("items")
      .querySelectorAll("[data-up]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            const u = UPGRADES.find((x) => x.id === b.dataset.up),
              n = P.up[u.id] || 0,
              cost = upCost(u, n);
            if (P.coins < cost || n >= u.max) return;
            P.coins -= cost;
            P.up[u.id] = n + 1;
            save();
            sfx.level();
            toast(`${u.name}: уровень ${n + 1}!`, "quest");
            keeperSay(n + 1 >= u.max ? MERCHANT_LINES.forgeMax : line(MERCHANT_LINES.forge), true);
            renderShop();
          }),
      );
    return;
  }
  $("items").className = "items";
  // вещи Акта 2 живут на своих вкладках: «Миры» (по мирам, с наборами) и «ГИПЕР»; на вкладках слотов — Акт 1
  const act2 = (i) => !!(i.world || i.act2 || i.hyper);
  let list, html;
  if (shopTab === "worlds") {
    const groups = SHOP_WORLDS.map((w) => ({ w, items: ITEMS.filter((i) => i.world === w.n) }));
    list = groups.flatMap((g) => g.items).concat(ITEMS.filter((i) => i.act2));
    html =
      `<p class="note shop-hint">Вещи открываются по ходу мира: первый босс, пятый, а трофей — у босса мира.</p>` +
      groups.map(({ w, items }) => worldHead(w, items) + items.map((i) => card(i, lvl)).join("")).join("") +
      `<h3 class="shop-world">Трофей Акта 2</h3>` +
      ITEMS.filter((i) => i.act2)
        .map((i) => card(i, lvl))
        .join("");
  } else if (shopTab === "hyper") {
    list = ITEMS.filter((i) => i.hyper);
    html =
      `<p class="note shop-hint">ГИПЕР — вещи для самых сильных героев: откроются после победы над Императором Помарком, с 44 уровня.</p>` +
      list.map((i) => card(i, lvl)).join("");
  } else {
    list = ITEMS.filter((i) => i.slot === shopTab && !act2(i));
    html = list.map((i) => card(i, lvl)).join("");
  }
  $("items").innerHTML = html;
  // на карточке только сама вещь на герое: в полной экипировке оружие и шлем теряются за крыльями и питомцем
  list.forEach((i) => drawHero($("ic-" + i.id), showcaseEquip(P.equip, i)));
  $("items")
    .querySelectorAll("[data-try]")
    .forEach(
      (el) =>
        (el.onclick = (e) => {
          if (e.target.closest("button")) return;
          tryOn = el.dataset.try;
          keeperOnItem(ITEM[tryOn]);
          renderShop();
        }),
    );
  $("items")
    .querySelectorAll("[data-eq]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          const it = ITEM[b.dataset.eq];
          P.equip[it.slot] = it.id;
          save();
          tryOn = null;
          sfx.block();
          keeperSay(setDone(it) || line(MERCHANT_LINES.equip), true);
          renderShop();
        }),
    );
  $("items")
    .querySelectorAll("[data-buy]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          const it = ITEM[b.dataset.buy];
          if (P.coins < it.price) return;
          P.coins -= it.price;
          P.owned[it.id] = 1;
          P.equip[it.slot] = it.id;
          P.tot.bought++;
          save();
          sfx.coin();
          if (it.hyper) sfx.fanfare(true);
          toast(`Куплено: ${it.name}!`, "quest");
          keeperSay(setDone(it) || (it.hyper ? MERCHANT_LINES.hyperBuy : line(MERCHANT_LINES.buy)), true);
          tryOn = null;
          checkAch();
          renderShop();
        }),
    );
}
/** Заголовок мира на вкладке «Миры»: название и сколько вещей набора на герое. */
function worldHead(w, items) {
  const set = SETS.find((x) => items.some((i) => x.items.includes(i.id))),
    sw = set && setsWorn(P.equip).find((x) => x.set === set),
    ready = items.some((i) => worldReady(i));
  const bonus = set ? set.tiers.map((t) => `${t.n}: ${t.text}`).join(" · ") : "";
  return `<h3 class="shop-world${ready ? "" : " soon"}">Мир ${w.n} · ${esc(w.short)}${ready ? "" : " <small>скоро</small>"}${set ? `<span class="shop-set">Набор ${sw ? sw.n : 0}/${setMax(set)}</span>` : ""}</h3>${set ? `<p class="note shop-bonus">${esc(bonus)}</p>` : ""}`;
}
/** Карточка вещи в лавке: картинка, редкость, набор, что даёт, кнопка. */
function card(i, lvl) {
  const own = !!P.owned[i.id],
    on = P.equip[i.slot] === i.id;
  const floorLock = !own && itemLocked(i),
    lvlLock = !own && i.lvl > lvl,
    locked = floorLock || lvlLock || (!own && !!i.path); // вещь Пути героя — только за 30-ю ступень в свой месяц
  const [rn, rc] = rarityOf(i);
  let act;
  if (on) act = `<button class="btn small" disabled>Надето</button>`;
  else if (own) act = `<button class="btn small" data-eq="${i.id}">Надеть</button>`;
  else if (i.egg)
    act =
      i.id in (P.eggs || {})
        ? `<button class="btn small" disabled>В яйце: ${Math.min(P.eggs[i.id], EGG_OF[i.id].need)} из ${EGG_OF[i.id].need} ответов</button>`
        : `<button class="btn small" disabled>Яйцо за победу над: ${esc(EGG_OF[i.id]?.boss || "")}</button>`;
  else if (i.path) act = `<button class="btn small" disabled>${esc(pathMonthIn(i))}</button>`;
  else if (i.trophy) act = `<button class="btn small" disabled>${esc(lockText(i))}</button>`;
  else if (i.gift) act = `<button class="btn small" disabled>Подарок за победу над Ралиной</button>`;
  else if (floorLock) act = `<button class="btn small" disabled>${esc(lockText(i))}</button>`;
  else if (lvlLock) act = `<button class="btn small" disabled>С ${i.lvl} уровня</button>`;
  else
    act = `<button class="btn small ${P.coins >= i.price ? "gold" : ""}" data-buy="${i.id}" ${P.coins >= i.price ? "" : "disabled"}>Купить · ${i.price}</button>`;
  const tier = i.hyper
    ? " hyper"
    : i.path
      ? " myth"
      : i.trophy
        ? " leg"
        : i.price >= 40000
          ? " ultra"
          : i.price >= 15000
            ? " myth"
            : i.price >= 5000
              ? " leg"
              : "";
  const badge =
    i.price || i.path || (i.trophy && !i.egg)
      ? `<span class="rar" style="color:${rc}">${rn}</span>`
      : i.egg
        ? `<span class="rar" style="color:#2b9348">ИЗ ЯЙЦА</span>`
        : i.gift
          ? `<span class="rar" style="color:#2a9d8f">ПОДАРОК</span>`
          : "";
  // набор: сколько его вещей на герое сейчас
  const set = SET_OF[i.id],
    sw = set && setsWorn(P.equip).find((x) => x.set === set);
  const setTag = set ? `<span class="shop-set">Набор «${esc(set.name)}» ${sw ? sw.n : 0}/${setMax(set)}</span>` : "";
  return `<div class="icard${on ? " on" : ""}${locked ? " lock" : ""}${tier}" data-try="${i.id}" tabindex="0"><canvas id="ic-${i.id}"></canvas>${badge}<b>${weaponCardName(i)}</b>${setTag}<small>${esc(i.perk)}</small><div class="act">${act}</div></div>`;
}
function renderLook() {
  const L = heroLook(),
    eq = P.equip,
    ck = COSTUME_KEY[eq.costume] || "school",
    masked = LOOK_MASKED.includes(ck);
  const good = hairMatches(eq),
    costumeName = ITEM[eq.costume].name;
  const sw = (group, dict, cur, starred) =>
    `<div class="looksw">${Object.entries(dict)
      .map(
        ([k, [n, c]]) =>
          `<button class="swatch${k === cur ? " on" : ""}" data-g="${group}" data-v="${k}" aria-pressed="${k === cur}" title="${esc(n)}">
      <i style="background:${c || COSTUMES[ck][group === "eye" ? "eye" : group]}"${c ? "" : ' class="auto"'}></i><span>${esc(n)}${starred && starred.includes(k) ? " ★" : ""}</span></button>`,
      )
      .join("")}</div>`;
  $("items").className = "lookpanel";
  $("items").innerHTML = `
    ${masked ? `<p class="note lookwarn">Костюм «${esc(costumeName)}» закрывает лицо, поэтому внешности сейчас не видно. Она появится с другими костюмами.</p>` : ""}
    <div class="fcard"><b>Подобрать к образу</b>
      <small class="note">К костюму «${esc(costumeName)}»${ITEM[eq.armor].price ? ` и броне «${esc(ITEM[eq.armor].name)}»` : ""} лучше всего идут: ${good.map((h) => LOOK_HAIR[h][0].toLowerCase()).join(", ")} волосы. Такие цвета отмечены ★</small>
      <div class="row"><button class="btn small gold" id="look-match">Подобрать</button><button class="btn small" id="look-reset">Как у костюма</button></div></div>
    <h3>Причёска</h3>
    ${!masked && (LOOK_FULLHELM.includes(eq.helmet) || ck === "space" || ck === "dragonknight") ? `<p class="note lookwarn">${ck === "space" ? "Космонавт в шлеме" : ck === "dragonknight" ? "Капюшон Рыцаря дракона" : `${esc(ITEM[eq.helmet].name)}`} закрывает макушку, поэтому Ёжик и Ирокез сейчас не видно. Длинные волосы и чёлка видны. Сними шлем, чтобы показать причёску целиком.</p>` : ""}
    <div class="items lookstyles">${Object.entries(LOOK_STYLE)
      .map(
        ([k, n]) =>
          `<button class="icard${k === L.style ? " on" : ""}" data-g="style" data-v="${k}"><span class="headcrop"><canvas id="ls-${k}"></canvas></span><b>${n}</b></button>`,
      )
      .join("")}</div>
    <h3>Волосы</h3>${sw("hair", LOOK_HAIR, L.hair, good)}
    <h3>Кожа</h3>${LOOK_NOSKIN.includes(ck) ? `<p class="note">У ледяного костюма своя кожа, она не меняется.</p>` : ""}${sw("skin", LOOK_SKIN, L.skin)}
    <h3>Глаза</h3>${sw("eye", LOOK_EYE, L.eye)}
    <p class="note">Внешность бесплатная, меняй сколько хочешь.</p>`;
  const bare = {
    ...eq,
    helmet: "nohelmet",
    weapon: "none",
    armor: "noarmor",
    back: "noback",
    pet: "nopet",
    aura: "noaura",
  };
  Object.keys(LOOK_STYLE).forEach((k) => drawHero($("ls-" + k), { ...bare, look: { ...L, style: k } }));
  const setLook = (g, v) => {
    P.look = { ...heroLook(), [g]: v };
    save();
    sfx.block();
    keeperSay(line(MERCHANT_LINES.lookSet));
    renderShop();
  };
  $("items")
    .querySelectorAll("[data-g]")
    .forEach((b) => (b.onclick = () => setLook(b.dataset.g, b.dataset.v)));
  $("look-match").onclick = () => {
    const opts = good.filter((h) => h !== L.hair);
    const h = opts.length ? pick(opts) : good[0];
    P.look = { ...heroLook(), hair: h };
    save();
    sfx.coin();
    toast(`${LOOK_HAIR[h][0]} волосы отлично подходят к образу!`, "quest");
    renderShop();
  };
  $("look-reset").onclick = () => {
    P.look = { hair: "auto", skin: "auto", eye: "auto", style: L.style };
    save();
    sfx.block();
    renderShop();
  };
}
