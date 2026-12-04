// Внешность героя и рост питомца для рисовалки берутся из профиля игрока (в кабинете их передают явно).
import { P, heroLook } from "../state/profile.ts";
import { petStage } from "../content/pets.js";
import { setLookSource, setPetLvSource } from "../render/hero.js";

setLookSource(heroLook);
setPetLvSource((pet) => petStage(P.petXp?.[pet]));
