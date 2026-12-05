// Внешность героя, рост питомца и звёзды оружия для рисовалки берутся из профиля игрока (в кабинете их передают явно).
import { P, heroLook } from "../state/profile.ts";
import { petStage } from "../content/pets.js";
import { wordbladeStage } from "../content/worlditems.js";
import { awakenStar } from "../progress/awaken.js";
import { setAwakenSource, setBladeSource, setLookSource, setPetLvSource } from "../render/hero.js";

setLookSource(heroLook);
setPetLvSource((pet) => petStage(P.petXp?.[pet]));
setBladeSource(() => wordbladeStage(P.wordblade));
setAwakenSource((weapon) => awakenStar(P.wpXp?.[weapon]));
