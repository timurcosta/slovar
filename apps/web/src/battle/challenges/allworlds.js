// Вызов «Все миры» (Император Хаоса, последняя форма финала): на каждое слово одна из подлянок пяти миров по
// кругу — караван → мартышка → фонарик → взлом → печать (rules-w45.js). Она входит в бюджет слова: остальные
// подлянки босса добирают до budget. Подлянки миров, которых ещё нет в игре, пропускаются.
import { TRICKS } from "../tricks/index.js";
import { registerChallenge } from "./registry.js";
import { cycleNext } from "./rules-w45.js";

registerChallenge("allworlds", {
  pick(G, picked) {
    const ok = (k) => !!TRICKS[k] && (!TRICKS[k].ok || TRICKS[k].ok(G)) && !picked.has(k);
    const r = cycleNext(G.allK || 0, ok);
    if (!r) return;
    G.allK = r.k;
    if (picked.size >= (G.boss.budget || 1)) picked.delete([...picked].pop());
    picked.add(r.key);
  },
});
