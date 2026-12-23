// Test de niveau. D'abord une recherche par moitiés dans les unités disponibles, puis, si tout est su,
// des questions de plus en plus difficiles jusqu'au C2.
import { LEVEL_IDS, type LevelId, type PlacementBank } from '../content/types';
import type { CourseIndex, UnitRef } from './course';
import type { Estimate } from './progress';
import { grammarQuestion, grammarQuestions, wordQuestion, wordKinds, type Question, type WordKind } from './questions';
import { shuffle, type Rng } from './random';
import { fill } from './text';

export const UNIT_PROBE = 4;
export const UNIT_PASS = 3;
export const LEVEL_PROBE = 5;
export const LEVEL_PASS = 4;

export interface Placement {
  units: UnitRef[];
  /** la première unité non sue est entre lo et hi */
  lo: number;
  hi: number;
  /** niveau supérieur en cours de test, une fois tout le contenu su */
  level?: LevelId;
  best: Estimate;
  questions: Question[];
  results: boolean[];
  asked: number;
  done: boolean;
}

export function startPlacement(ix: CourseIndex, rng: Rng): Placement {
  const units = ix.units.filter((u) => u.n > 0);
  const p: Placement = { units, lo: 0, hi: units.length, best: 'A0', questions: [], results: [], asked: 0, done: false };
  return { ...p, questions: unitProbe(ix, units[(p.lo + p.hi) >> 1], rng) };
}

function unitProbe(ix: CourseIndex, u: UnitRef, rng: Rng): Question[] {
  const lessons = shuffle(u.lessons, rng);
  const kinds: WordKind[] = ['choose_target', 'choose_meaning'];
  const words = lessons.slice(0, 2).map((l, i) => {
    const w = shuffle(l.lesson.words.filter((x) => wordKinds(x).includes(kinds[i])), rng)[0];
    return wordQuestion(ix, w, kinds[i], rng);
  });
  const grammar = lessons.slice(2, 4).map((l) => {
    const g = shuffle(grammarQuestions(l).filter((q) => q.kind === 'grammar_choice'), rng)[0];
    return grammarQuestion(ix, l, g, rng);
  });
  return shuffle([...words, ...grammar], rng);
}

function levelProbe(bank: PlacementBank, level: LevelId, rng: Rng): Question[] {
  return shuffle(bank[level] ?? [], rng).slice(0, LEVEL_PROBE).map((item, i) => {
    const [a, b = ''] = item.q.split('___');
    return {
      id: `p:${level}:${i}`, kind: 'grammar_choice', key: '', gap: [a, b], options: shuffle(item.o, rng), optionsAre: 'target',
      answer: item.o[0], solution: { t: fill([a, b], item.o[0]), g: '' },
    } satisfies Question;
  });
}

/** Enregistre une réponse et prépare la suite du test. */
export function answerPlacement(ix: CourseIndex, bank: PlacementBank, p: Placement, ok: boolean, rng: Rng): Placement {
  const results = [...p.results, ok];
  const next = { ...p, results, asked: p.asked + 1 };
  if (results.length < p.questions.length) return next;
  const good = results.filter(Boolean).length;
  if (!p.level) {
    const mid = (p.lo + p.hi) >> 1;
    const [lo, hi] = good >= UNIT_PASS ? [mid + 1, p.hi] : [p.lo, mid];
    const best: Estimate = lo > 0 ? p.units[lo - 1].level : 'A0';
    if (lo < hi) return { ...next, lo, hi, best, results: [], questions: unitProbe(ix, p.units[(lo + hi) >> 1], rng) };
    if (lo < p.units.length) return { ...next, lo, hi, best, done: true };
    return goUp({ ...next, lo, hi, best }, ix, bank, rng);
  }
  if (good < LEVEL_PASS) return { ...next, done: true };
  return goUp({ ...next, best: p.level }, ix, bank, rng);
}

function goUp(p: Placement, ix: CourseIndex, bank: PlacementBank, rng: Rng): Placement {
  const from = p.level ?? ix.levels[ix.levels.length - 1].id;
  const level = LEVEL_IDS[LEVEL_IDS.indexOf(from) + 1];
  if (!level || !bank[level]?.length) return { ...p, done: true };
  return { ...p, level, results: [], questions: levelProbe(bank, level, rng) };
}

export function placementResult(ix: CourseIndex, p: Placement) {
  const allKnown = p.lo >= p.units.length;
  // Savoir lire est nécessaire pour réussir une unité : l'alphabet est alors acquis aussi.
  const alphabet = p.lo > 0 ? ix.units.filter((u) => u.n === 0) : [];
  return { estimate: p.best, unitsKnown: [...alphabet, ...p.units.slice(0, p.lo)], allKnown, start: p.units[p.lo] as UnitRef | undefined };
}
