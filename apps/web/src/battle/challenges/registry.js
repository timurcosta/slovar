// Реестр вызовов Акта 2 — правил, которые меняют сам бой (Экзамен, Бой без часов, Комбо-щит, Дуэт…). Вызов —
// ключ в подлянках босса (b.ab, описание в AB), модуль в battle/challenges/ регистрирует хуки. round.js и run.js
// зовут хуки только через chal(), про конкретные вызовы ничего не знают. Новый хук — новая строка chal(...) там,
// где он нужен, и описание здесь.
//
// Хуки (все необязательные; G — текущий забег):
//   start(G)              — бой с боссом начался (startBoss): нарисовать своё над боссом и т. п.;
//   queue(G, q) → q       — очередь слов собрана (wordQueue): можно подмешать свои слова;
//   hit(G, e)             — верный ответ на слово e;
//   miss(G, e) → "forgive" — ошибка на слове e; "forgive" — простить: без удара босса, выбор из двух букв;
//   stop(G)               — бой с боссом закончился (победа, поражение, выход).

export const CHALLENGES = {};
export function registerChallenge(key, def) {
  CHALLENGES[key] = def;
}
/** Хук name у вызовов текущего босса: первый результат, который не undefined. */
export function chal(G, name, ...args) {
  if (!G || !G.boss) return undefined;
  for (const k of G.boss.ab) {
    const fn = CHALLENGES[k] && CHALLENGES[k][name];
    if (fn) {
      const r = fn(G, ...args);
      if (r !== undefined) return r;
    }
  }
  return undefined;
}
