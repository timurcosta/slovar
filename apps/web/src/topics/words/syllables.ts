// Деление слова на слоги для чтения (подлянка «Караван слогов»). Чистая функция, без DOM.
// Школьное правило «сколько гласных, столько слогов», согласные между гласными — по-простому, как читают дети:
// одна согласная уходит к следующему слогу (ко-ро-ва), й остаётся (тай-на), ь и ъ — с согласной перед ними
// (паль-то), удвоенные делятся (кас-са), звонкая сонорная перед другой согласной остаётся (кар-ман),
// остальные стечения — к следующему слогу (ка-пу-ста). Пробел и дефис — граница.

const VOWELS = "аеёиоуыэюя";
const SONOR = "лмнр";
const isV = (c: string) => VOWELS.includes(c.toLowerCase());
const isL = (c: string) => /[а-яё]/i.test(c);

function splitPart(w: string): string[] {
  const vs: number[] = [];
  [...w].forEach((c, i) => isV(c) && vs.push(i));
  if (vs.length < 2) return [w];
  const cuts: number[] = [];
  for (let k = 0; k < vs.length - 1; k++) {
    const a = vs[k],
      b = vs[k + 1],
      cl = w.slice(a + 1, b).toLowerCase(); // согласные между гласными
    let cut = a + 1; // по умолчанию всё стечение уходит к следующему слогу
    if (cl.length) {
      let j = 0;
      if (cl[0] === "й") j = 1;
      else if (cl.length > 1 && (cl[1] === "ь" || cl[1] === "ъ")) j = 2;
      else if (cl.length > 1 && cl[0] === cl[1]) j = 1;
      else if (cl.length > 1 && SONOR.includes(cl[0]) && !SONOR.includes(cl[1])) j = 1;
      // после й/сонорной может ещё стоять ь (Брь-…) — держим его с согласной
      if (j && j < cl.length && (cl[j] === "ь" || cl[j] === "ъ")) j++;
      cut = a + 1 + Math.min(j, cl.length);
    }
    cuts.push(cut);
  }
  const out: string[] = [];
  let from = 0;
  for (const c of cuts) {
    out.push(w.slice(from, c));
    from = c;
  }
  out.push(w.slice(from));
  return out.filter(Boolean);
}

/** Слоги слова по порядку; склеенные обратно дают слово как было (с пробелами и дефисами). */
export function syllables(word: string): string[] {
  const out: string[] = [];
  let buf = "";
  for (const ch of word) {
    if (isL(ch)) buf += ch;
    else {
      if (buf) out.push(...splitPart(buf));
      buf = "";
      // пробел, дефис и прочее — приклеиваются к предыдущему слогу
      if (out.length) out[out.length - 1] += ch;
      else out.push(ch);
    }
  }
  if (buf) out.push(...splitPart(buf));
  return out;
}
