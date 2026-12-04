// Вызов «Матрёшка» (Клякса Прабабушка, мир 5): побеждённый босс раскрывается, внутри такой же поменьше — свои
// жизни (доля полных), меньше ростом, своё имя и писклявая реплика (boss.dolls, правило dollNext в rules-w45.js).
// Победа, награда и сундук — только после последней куклы: хук down перехватывает bossDown.
import { $, replay } from "../../lib/dom.js";
import { drawBoss } from "../../render/sprite.js";
import { sfx, tone } from "../../audio/sfx.js";
import { formFx, pop, rel, say } from "../effects.js";
import { bossCv, renderHUD } from "../hud.js";
import { later, nextQ } from "../round.js";
import * as vfx from "../vfx.js";
import { registerChallenge } from "./registry.js";
import { dollNext } from "./rules-w45.js";

registerChallenge("matryoshka", {
  start(G) {
    G.dolls = 0;
    G.dollHp = G.boss.hp; // полные жизни первой куклы (после пола по урону и сложности)
  },
  down(G) {
    // у босса без своих кукол (песочница в меню разработчика) — две безымянные поменьше
    const dolls = G.boss.dolls || [
      { name: G.name0 + " поменьше", hp: 0.5, scale: 0.8, say: "А вот и я!" },
      { name: G.name0 + "-малыш", hp: 0.25, scale: 0.62, say: "Пи! Я самый маленький!" },
    ];
    const r = dollNext({ hp: G.dollHp, dolls }, G.dolls || 0);
    if (!r) return undefined;
    G.dolls = (G.dolls || 0) + 1;
    G.locked = true;
    const b = rel(bossCv);
    vfx.transform([b.x + b.w / 2, b.y + b.h / 2], ["#ffffff", "#d6c8ff", "#b46bff", "#5a4fd6"]);
    formFx();
    sfx.boing();
    replay($("boss-wrap"), "morphing");
    later(() => {
      if (!G.boss) return;
      G.boss = { ...G.boss, name: r.doll.name, hp: r.hp, scale: r.doll.scale };
      G.hp = r.hp;
      G.hpLag = 0;
      G.enraged = false;
      $("boss-wrap").classList.remove("enraged", "angry");
      drawBoss(bossCv, G.boss);
      $("boss-name").textContent = r.doll.name;
      renderHUD();
      pop("ВНУТРИ ЕЩЁ ОДНА!", "crit form2", "50%");
      tone(1400, 0.1, "square", 0.03, 2000);
      tone(1800, 0.12, "square", 0.03, 2400, 0.1); // писклявый голосок
      say(r.doll.say);
    }, 650);
    later(nextQ, 2000);
    return true;
  },
});
