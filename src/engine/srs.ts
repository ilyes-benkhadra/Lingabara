// Répétition espacée (algorithme FSRS, libre, celui des versions récentes d'Anki).
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type State } from 'ts-fsrs';

const MIN = 60_000;
export const DAY = 24 * 60 * MIN;

/** Carte enregistrée, en version courte pour la synchronisation. */
export interface Memo {
  /** prochaine révision (ms) */
  d: number;
  /** stabilité, en jours : temps après lequel on a encore 90 % de chances de s'en souvenir */
  s: number;
  /** difficulté */
  f: number;
  /** nombre de révisions */
  r: number;
  /** nombre d'oublis */
  l: number;
  /** état FSRS */
  t: number;
  /** étape d'apprentissage */
  p: number;
  /** intervalle prévu, en jours */
  i: number;
  /** dernière révision (ms), 0 si jamais */
  v: number;
  /** dernière question posée */
  q?: string;
  /** date de la dernière faute (ms), tant qu'elle n'est pas rattrapée */
  e?: number;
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

/** Une bonne réponse juste après la faute ne prouve rien : il faut la donner au moins quatre heures plus tard. */
const RECOVERED = 4 * 60 * MIN;

/** Raté : la carte revient dans quelques minutes. Su : elle revient de plus en plus tard. */
export function rate(m: Memo, ok: boolean, now: number, question?: string): Memo {
  const missed = !ok ? now : m.e !== undefined && now - m.e < RECOVERED ? m.e : undefined;
  return {
    ...toMemo(engine.next(toCard(m), new Date(now), ok ? Rating.Good : Rating.Again).card, question ?? m.q),
    ...(missed === undefined ? {} : { e: missed }),
  };
}

/** Mot déjà connu d'après le test de niveau : première vérification entre 3 et 24 jours plus tard. */
export function knownMemo(now: number, spread: number): Memo {
  const s = 3 + Math.floor(spread * 22);
  return { d: now + s * DAY, s, f: 5, r: 1, l: 0, t: 2, p: 0, i: s, v: now };
}

export const isDue = (m: Memo, now: number) => m.d <= now;
/** Une faute à rattraper maintenant : la carte est à revoir, ou sa dernière réponse était fausse. */
export const isMissed = (m: Memo, now: number) => m.e !== undefined && (isDue(m, now) || m.v === m.e);
export const isSolid = (m: Memo) => m.s >= 21;
