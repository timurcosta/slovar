// Вызов «Экзамен» (Сфинкс, потом финал): часть слов боя — трудные слова этого ученика. Чистые функции:
// статистику и случайность получают параметрами. Правила из предложения (раздел 3.5):
// набор из EXAM_SIZE слов — половина из верха работы над ошибками, половина «почти выученных» (серия 1–2);
// по кругу, каждое не больше EXAM_MAX раз за бой и никогда два раза подряд.
import type { WordStats } from "@repetitor/shared";

type Entry = { word: string };
type Random = () => number;

export const EXAM_SIZE = 12;
export const EXAM_MAX = 2;
/** Печатей на свитке над боссом: каждое верно отвеченное слово Экзамена ломает одну. */
export const EXAM_SEALS = 6;

export interface ExamState<T extends Entry> {
  set: T[];
  /** сколько раз слово уже ставилось в бой */
  counts: Record<string, number>;
  /** куда дошли по кругу */
  k: number;
}

const errScore = (s: { right: number; wrong: number }) => s.wrong * 2 - s.right;

/**
 * Набор Экзамена. errs — работа над ошибками (errorWords, трудные сверху), all — все слова, из них берутся
 * «почти выученные»: с ошибками в прошлом и серией верных 1–2. Не хватает одних — добирается другими.
 */
export function examSet<T extends Entry>(errs: T[], all: T[], stats: WordStats, random: Random): T[] {
  const half = EXAM_SIZE / 2,
    seen = new Set<string>(),
    out: T[] = [];
  const take = (e: T) => {
    if (out.length < EXAM_SIZE && !seen.has(e.word)) {
      seen.add(e.word);
      out.push(e);
    }
  };
  errs.slice(0, half).forEach(take);
  const almost = all
    .filter((e) => {
      const s = stats[e.word];
      return s && s.wrong > 0 && (s.streak ?? 0) >= 1 && (s.streak ?? 0) <= 2;
    })
    .sort((a, b) => errScore(stats[b.word]) - errScore(stats[a.word]));
  almost.forEach(take);
  errs.slice(half).forEach(take);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Следующее слово Экзамена по кругу: не больше EXAM_MAX раз и не то же, что prev. */
function nextExam<T extends Entry>(st: ExamState<T>, prev: string | null): (T & { exam: true }) | null {
  for (let n = 0; n < st.set.length; n++) {
    const e = st.set[st.k % st.set.length];
    st.k++;
    if ((st.counts[e.word] || 0) < EXAM_MAX && e.word !== prev) {
      st.counts[e.word] = (st.counts[e.word] || 0) + 1;
      return { ...e, exam: true };
    }
  }
  return null;
}

/**
 * Очередь боя с Экзаменом: каждый round(1/share)-й вопрос (у Сфинкса — каждый третий) — слово Экзамена.
 * Слова набора из обычной очереди убираются, чтобы не встречались два раза подряд и «без экзамена».
 */
export function examQueue<T extends Entry>(base: T[], st: ExamState<T>, share: number): (T & { exam?: true })[] {
  if (!st.set.length || share <= 0) return base;
  const inSet = new Set(st.set.map((e) => e.word)),
    rest = base.filter((e) => !inSet.has(e.word)),
    step = Math.max(2, Math.round(1 / share)),
    out: (T & { exam?: true })[] = [];
  for (const e of rest) {
    if (out.length % step === step - 1) {
      const x = nextExam(st, out.at(-1)?.word ?? null);
      if (x) out.push(x);
    }
    out.push(e);
  }
  return out;
}
