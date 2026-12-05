// Питомец на главной: превращение, если питомец вырос не на глазах (окно вылупления #hatch), и имя питомца.
// Сцена в бою — battle/petult.js, облик и названия ступеней — content/petforms.js, правила — content/petrules.ts.
import { $, esc } from "../../lib/dom.js";
import { ITEM } from "../../content/items.js";
import { PET_STAGES, petStage } from "../../content/pets.js";
import { PET_ULT, petLabel, stageName } from "../../content/petforms.js";
import { PET_NAME_MAX, ULT_AT, cleanPetName, evolvePending } from "../../content/petrules.ts";
import { shownDmg } from "../../content/rules.ts";
import { drawPet } from "../../render/hero.js";
import { P, save } from "../../state/profile.ts";
import { sfx } from "../../audio/sfx.js";
import { confetti } from "../confetti.js";
import "./petevo.css";

/** Поле «Как зовут питомца?» для окна #hatch (вылупление, превращение, имя). */
export function nameForm(pet) {
  return `<form class="petname" id="pet-name-form" autocomplete="off">
    <label for="pet-name-in">Как зовут питомца?</label>
    <input id="pet-name-in" type="text" maxlength="${PET_NAME_MAX}" spellcheck="false" placeholder="Имя"
      value="${esc(P.petNames?.[pet] || "")}" />
  </form>`;
}
/** Сохранить имя из поля (пустое поле — имя убрано). Поля нет — ничего. */
export function readName(pet) {
  const inp = $("pet-name-in");
  if (!inp) return;
  const n = cleanPetName(inp.value);
  P.petNames = P.petNames || {};
  if (n === (P.petNames[pet] || "")) return;
  if (n) P.petNames[pet] = n;
  else delete P.petNames[pet];
  save();
}

let timer = 0;
/** Открыть окно #hatch под питомца: заголовок, холст питомца с анимацией, текст, кнопки. */
function openWin(pet, title, text, btns, lv) {
  $("hatch-h").textContent = title;
  $("hatch-text").textContent = text;
  $("hatch-egg").hidden = true;
  const cv = $("hatch-pet");
  cv.hidden = false;
  cv.className = "";
  let fr = 0;
  const draw = () => drawPet(cv, { ...P.equip, pet, petLv: lv() }, fr);
  draw();
  clearInterval(timer);
  timer = setInterval(() => {
    if ($("hatch").hidden) return clearInterval(timer);
    fr++;
    draw();
  }, 170);
  $("hatch-btns").innerHTML = btns;
  $("hatch").hidden = false;
}
function closeWin(pet) {
  readName(pet);
  $("hatch").hidden = true;
  clearInterval(timer);
  document.dispatchEvent(new CustomEvent("hatched")); // главная перерисует карточку героя
}

/** Что дала ступень: урон и ульта, понятными словами. */
function stageText(pet, lv) {
  const u = PET_ULT[pet],
    plus = `Урон питомца +${shownDmg(PET_STAGES[lv].dmg)}.`;
  if (lv === 1)
    return `${plus} Новая сила — ульта${u ? ` «${u.name}»` : ""}: после ${ULT_AT} верных ответов в бою нажми на питомца!`;
  return `${plus} Ульта${u ? ` «${u.name}»` : ""} теперь вдвое сильнее. Выше легенды не бывает!`;
}

/**
 * На главной: надетый питомец вырос, а превращения ребёнок не видел (вырос вне сцены) — окно с превращением.
 * Показывается один раз (P.petSeen). Зовёт maybeHatch, когда яиц к вылуплению нет.
 */
export function maybeEvolve() {
  if (!$("hatch") || $("s-home").hidden || !$("hatch").hidden) return;
  if (["task-note", "login", "prefs", "topics"].some((id) => $(id) && !$(id).hidden)) return;
  const pet = P.equip.pet,
    to = ITEM[pet]?.dmgPlus ? evolvePending(pet, P.petXp, P.petSeen) : 0;
  if (!to) return;
  P.petSeen = P.petSeen || {};
  P.petSeen[pet] = to;
  save();
  let lv = to - 1;
  const who = petLabel(pet, lv, P.petNames);
  openWin(pet, `${who} превращается!`, "Смотри, что происходит…", "", () => lv);
  const cv = $("hatch-pet");
  cv.className = "evolving";
  sfx.superCharge(900);
  setTimeout(() => {
    if ($("hatch").hidden) return;
    lv = to;
    cv.className = "born";
    sfx.fanfare(true);
    confetti(160, 2600);
    $("hatch-h").textContent = `Теперь это ${stageName(pet, to)}!`;
    $("hatch-text").textContent = stageText(pet, to);
    $("hatch-btns").innerHTML = nameForm(pet) + `<button class="btn gold" id="btn-evo-ok">Ура!</button>`;
    $("btn-evo-ok").onclick = () => closeWin(pet);
    $("btn-evo-ok").focus();
  }, 1100);
}

/** Окно «Как зовут питомца?» из карточки героя. */
export function openPetName() {
  const pet = P.equip.pet;
  if (!ITEM[pet]?.dmgPlus || !$("hatch").hidden) return;
  const lv = petStage(P.petXp?.[pet]);
  openWin(
    pet,
    P.petNames?.[pet] ? `${P.petNames[pet]}` : "Назови питомца",
    `${stageName(pet, lv)}. Имя будет в карточке героя и в бою.`,
    nameForm(pet) +
      `<button class="btn gold" id="btn-name-ok">Готово</button><button class="btn" id="btn-name-no">Отмена</button>`,
    () => lv,
  );
  $("btn-name-ok").onclick = () => closeWin(pet);
  $("btn-name-no").onclick = () => {
    $("pet-name-in").remove(); // без сохранения
    closeWin(pet);
  };
  $("pet-name-in").focus();
}

// поле имени: только буквы, пробел и дефис; Enter — главная кнопка окна
document.addEventListener("input", (e) => {
  if (e.target.id !== "pet-name-in") return;
  const v = e.target.value.replace(/[^\p{L} -]/gu, "");
  if (v !== e.target.value) e.target.value = v;
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "pet-name-form") return;
  e.preventDefault();
  $("hatch-btns").querySelector(".btn.gold")?.click();
});
document.addEventListener("click", (e) => {
  if (e.target.closest && e.target.closest("#btn-pet-name")) openPetName();
});
