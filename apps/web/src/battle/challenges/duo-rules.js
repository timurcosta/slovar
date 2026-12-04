// Правила вызова «Дуэт» без DOM (тесты в test/act2-w23.test.js). Двое на одного: у каждой головы (истукана) свои
// жизни и подлянка, спрашивают по очереди. Общие жизни босса (G.hp) — сумма жизней голов: весь прежний бой (урон,
// дрон, шипы, вампир, лечение) меняет G.hp как раньше, а duoSync раскладывает разницу по головам.

/** Поделить total жизней на n голов поровну (остаток — первой). cur — та, что спрашивала последней. */
export function duoSplit(total, n = 2) {
  const each = Math.floor(total / n);
  const hp = Array.from({ length: n }, (_, i) => each + (i ? 0 : total - each * n));
  return { hp, max: [...hp], cur: n - 1, last: total };
}

/**
 * Свести головы с общими жизнями total: урон снимается с той, что спрашивала (лишнее — со следующей), лечение
 * идёт ей же, не выше её запаса, павшие не оживают. Возвращает {total — сумма жизней голов, fell — кто пал сейчас}.
 */
export function duoSync(d, total) {
  const n = d.hp.length,
    order = Array.from({ length: n }, (_, k) => (d.cur + k) % n),
    fell = [];
  let delta = d.last - total;
  if (delta > 0)
    for (const i of order) {
      if (delta <= 0) break;
      const was = d.hp[i],
        take = Math.min(was, delta);
      d.hp[i] -= take;
      delta -= take;
      if (was > 0 && !d.hp[i]) fell.push(i);
    }
  else if (delta < 0) {
    let heal = -delta;
    for (const i of order) {
      if (heal <= 0) break;
      if (d.hp[i] <= 0) continue;
      const add = Math.min(d.max[i] - d.hp[i], heal);
      d.hp[i] += add;
      heal -= add;
    }
  }
  d.last = d.hp.reduce((a, b) => a + b, 0);
  return { total: d.last, fell };
}

/** Следующая живая голова спрашивает (если жива одна — она). Возвращает её номер. */
export function duoNext(d) {
  const n = d.hp.length;
  for (let k = 1; k <= n; k++) {
    const i = (d.cur + k) % n;
    if (d.hp[i] > 0) return (d.cur = i);
  }
  return d.cur;
}

/** Сколько голов ещё стоит. */
export const duoAlive = (d) => d.hp.filter((h) => h > 0).length;

/** Подлянки на слово головы cur: всё, что у босса, кроме подлянок других голов (если у этой такой нет). */
export function duoAb(ab, heads, cur) {
  const mine = heads[cur].ab || [],
    others = heads.flatMap((h, i) => (i === cur ? [] : h.ab || []));
  return ab.filter((k) => mine.includes(k) || !others.includes(k));
}
