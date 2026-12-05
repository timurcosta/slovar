// Развитие на главной: «что дальше» в карточке героя (яйцо, рост питомца), вылупление — праздник,
// яйцо на экране победы. Счёт в бою — battle/growth.js. Превращение и имя питомца — ui/screens/petevo.js.
import { $, esc } from "../../lib/dom.js";
import { ITEM } from "../../content/items.js";
import { EGG_OF, PET_STAGES, petStage } from "../../content/pets.js";
import { stageName } from "../../content/petforms.js";
import { drawEgg } from "../../render/egg.js";
import { drawPet } from "../../render/hero.js";
import { P, save } from "../../state/profile.ts";
import { sfx } from "../../audio/sfx.js";
import { confetti } from "../confetti.js";
import { maybeEvolve, nameForm, readName } from "./petevo.js";

/** Яйца, которые греются: [{id, e, n}] (n — верных ответов, e — запись PET_EGGS). */
const eggsNow = () =>
  Object.entries(P.eggs || {})
    .filter(([id]) => EGG_OF[id] && !P.owned[id])
    .map(([id, n]) => ({ id, e: EGG_OF[id], n: Math.min(n, EGG_OF[id].need) }));
const bar = (k) => `<i class="gbar"><em style="transform:scaleX(${Math.min(1, k)})"></em></i>`;

/** Строки «что дальше» под уровнем: яйцо и рост надетого питомца. Пусто — блока нет. */
export function growHTML() {
  const rows = eggsNow().map(({ id, e, n }) =>
    n >= e.need
      ? `<div class="grow-row ready"><canvas data-egg="${id}"></canvas><span><b>Яйцо треснуло!</b> Кто же там?</span></div>`
      : `<div class="grow-row"><canvas data-egg="${id}"></canvas><span><b>Яйцо</b> · ${n} из ${e.need} верных</span>${bar(n / e.need)}</div>`,
  );
  const pet = ITEM[P.equip.pet];
  if (pet?.dmgPlus) {
    // имя от ребёнка (если есть), облик сейчас и следующий: «Барсик (Котик) → Боевой кот · 30 из 500»
    const n = P.petXp?.[pet.id] || 0,
      s = petStage(n),
      next = PET_STAGES[s + 1],
      own = P.petNames?.[pet.id],
      now = stageName(pet.id, s) || pet.name,
      who = own ? `<b>${esc(own)}</b> (${esc(now)})` : `<b>${esc(now)}</b>`,
      btn = `<button class="pet-name-btn" type="button" id="btn-pet-name">${own ? "Имя" : "Назвать"}</button>`;
    rows.push(
      next
        ? `<div class="grow-row solo"><span>${who} → ${esc(stageName(pet.id, s + 1))} · ${n} из ${next.at} ${btn}</span>${bar((n - PET_STAGES[s].at) / (next.at - PET_STAGES[s].at))}</div>`
        : `<div class="grow-row solo"><span>${who} · Легенда! Сильнее не бывает ${btn}</span></div>`,
    );
  }
  return rows.join("");
}
/** Нарисовать яйца в блоке (после growHTML). fr — кадр: готовое яйцо подпрыгивает. */
export function paintEggs(root, fr = 0) {
  root.querySelectorAll("canvas[data-egg]").forEach((c) => {
    const e = EGG_OF[c.dataset.egg];
    if (e) drawEgg(c, e.egg, Math.min(1, (P.eggs?.[c.dataset.egg] || 0) / e.need), fr);
  });
}

/** Экран победы: «выпало яйцо» перед строкой о следующем боссе. ids — что выдал grantEggs. */
export function paintEggDrop(ov, ids) {
  if (!ids || !ids.length) return;
  const at = $("btn-next")?.previousElementSibling;
  ids.forEach((id) => {
    const e = EGG_OF[id],
      html = `<div class="eggdrop"><canvas data-egg="${id}"></canvas><p><b>${esc(e.boss)} оставил яйцо!</b> Отвечай верно — через ${e.need} ответов из него кто-то вылупится.</p></div>`;
    if (at) at.insertAdjacentHTML("beforebegin", html);
    else ov.insertAdjacentHTML("beforeend", html);
  });
  paintEggs(ov);
  sfx.pop();
}

// ---------- вылупление ----------
let hatchTimer = 0;
/** На главной: если яйцо готово и других окон нет — окно вылупления. */
export function maybeHatch() {
  if (!$("hatch") || $("s-home").hidden || !$("hatch").hidden) return;
  if (["task-note", "login", "prefs", "topics"].some((id) => $(id) && !$(id).hidden)) return;
  const ready = eggsNow().find(({ e, n }) => n >= e.need);
  if (!ready) return maybeEvolve(); // яйца нет — может быть, питомец вырос, а превращения ещё не видели
  const { id, e } = ready,
    pet = ITEM[id];
  $("hatch-h").textContent = "Яйцо треснуло!";
  $("hatch-text").textContent = "Внутри кто-то стучится. Помоги ему выбраться!";
  $("hatch-egg").hidden = false;
  $("hatch-pet").hidden = true;
  $("hatch-egg").className = "wobble";
  let fr = 0;
  drawEgg($("hatch-egg"), e.egg, 1, fr);
  clearInterval(hatchTimer);
  hatchTimer = setInterval(() => {
    if ($("hatch").hidden) return clearInterval(hatchTimer);
    fr++;
    if (!$("hatch-egg").hidden) drawEgg($("hatch-egg"), e.egg, 1, fr);
    else drawPet($("hatch-pet"), { ...P.equip, pet: id }, fr);
  }, 170);
  $("hatch-btns").innerHTML = `<button class="btn gold" id="btn-hatch">Разбить скорлупу!</button>`;
  $("btn-hatch").onclick = () => {
    // питомец твой с этой секунды: даже если окно закроют, он уже в owned
    P.owned[id] = 1;
    delete P.eggs[id];
    save();
    sfx.shatter();
    setTimeout(() => sfx.fanfare(false), 250);
    confetti(160, 2600);
    $("hatch-egg").hidden = true;
    $("hatch-pet").hidden = false;
    $("hatch-pet").className = "born";
    drawPet($("hatch-pet"), { ...P.equip, pet: id }, fr);
    $("hatch-h").textContent = `Ура! Это ${pet.name}!`;
    $("hatch-text").textContent = `${pet.perk}. Он твой навсегда и растёт вместе с тобой.`;
    $("hatch-btns").innerHTML =
      nameForm(id) +
      `<button class="btn gold" id="btn-hatch-wear">Взять в бой</button><button class="btn" id="btn-hatch-later">Потом</button>`;
    const close = () => {
      readName(id); // назвал малыша прямо в окне вылупления
      $("hatch").hidden = true;
      clearInterval(hatchTimer);
      document.dispatchEvent(new CustomEvent("hatched"));
    };
    $("btn-hatch-wear").onclick = () => {
      P.equip.pet = id;
      save();
      sfx.block();
      close();
    };
    $("btn-hatch-later").onclick = close;
    $("btn-hatch-wear").focus();
  };
  $("hatch").hidden = false;
  sfx.note();
  $("btn-hatch").focus();
}
