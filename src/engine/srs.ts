// Spaced repetition (FSRS algorithm, open source, the one used by recent versions of Anki).
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type State } from 'ts-fsrs';

const MIN = 60_000;
export const DAY = 24 * 60 * MIN;

/** Saved card, in a short version for synchronization. */
export interface Memo {
  /** next review (ms) */
  d: number;
  /** stability, in days: time after which there is still a 90% chance of remembering it */
  s: number;
  /** difficulty */
  f: number;
  /** number of reviews */
  r: number;
  /** number of lapses */
  l: number;
  /** FSRS state */
  t: number;
  /** learning step */
  p: number;
  /** scheduled interval, in days */
  i: number;
  /** last review (ms), 0 if never */
  v: number;
  /** last question asked */
  q?: string;
  /** date of the last mistake (ms), as long as it has not been made up for */
  e?: number;
  /** spaced correct answers since that mistake */
  g?: number;
  /** lesson where the mistake was made (empty: elsewhere than in a lesson), until the card has come back in another lesson */
  o?: string;
}

const engine = fsrs(generatorParameters({
  request_retention: 0.9,
  maximum_interval: 365,
  enable_fuzz: false,
  enable_short_term: true,
  learning_steps: ['1m', '10m'],
  relearning_steps: ['10m'],
}));

const toCard = (m: Memo): Card => ({
  due: new Date(m.d), stability: m.s, difficulty: m.f, elapsed_days: 0, scheduled_days: m.i, learning_steps: m.p,
  reps: m.r, lapses: m.l, state: m.t as State, ...(m.v ? { last_review: new Date(m.v) } : {}),
});

const round = (x: number) => Math.round(x * 1000) / 1000;
const toMemo = (c: Card, q?: string): Memo => ({
  d: c.due.getTime(), s: round(c.stability), f: round(c.difficulty), r: c.reps, l: c.lapses, t: c.state, p: c.learning_steps,
  i: c.scheduled_days, v: c.last_review ? c.last_review.getTime() : 0, ...(q ? { q } : {}),
});

export const newMemo = (now: number): Memo => toMemo(createEmptyCard(new Date(now)));

/** A correct answer right after seeing the word again proves nothing: it counts if the word has not been seen for four hours. */
const APART = 4 * 60 * MIN;
/** A mistake is made up for after two of these correct answers: until then, the word comes before the others. */
const RECOVERED = 2;

/** Missed: the card comes back in a few minutes. Known: it comes back later and later. `lesson`: the current lesson, if any. */
export function rate(m: Memo, ok: boolean, now: number, question?: string, lesson = ''): Memo {
  const good = ok && m.e !== undefined ? (m.g ?? 0) + (now - m.v >= APART ? 1 : 0) : 0;
  const missed = !ok ? now : good < RECOVERED ? m.e : undefined;
  const owed = !ok ? lesson : lesson && isOwed(m, lesson) ? undefined : m.o;
  return {
    ...toMemo(engine.next(toCard(m), new Date(now), ok ? Rating.Good : Rating.Again).card, question ?? m.q),
    ...(missed === undefined ? {} : { e: missed, ...(good ? { g: good } : {}), ...(owed === undefined ? {} : { o: owed }) }),
  };
}

/** Word already known according to the placement test: first check 3 to 24 days later. */
export function knownMemo(now: number, spread: number): Memo {
  const s = 3 + Math.floor(spread * 22);
  return { d: now + s * DAY, s, f: 5, r: 1, l: 0, t: 2, p: 0, i: s, v: now };
}

export const isDue = (m: Memo, now: number) => m.d <= now;
/** Mistake not yet followed by a correct answer. */
export const isWrong = (m: Memo) => m.e !== undefined && m.v === m.e;
/** Missed before this lesson, and not yet taken up by a lesson: it comes up here, even if it was right on the second try five minutes ago. */
export const isOwed = (m: Memo, lesson: string) => m.o !== undefined && m.o !== lesson;
/** A mistake to make up for now, even if the review schedule put the card off until later. */
export const isMissed = (m: Memo, now: number) => m.e !== undefined && (isWrong(m) || isDue(m, now) || now - m.v >= APART);
export const isSolid = (m: Memo) => m.s >= 21;
