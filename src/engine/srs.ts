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
  /** bonnes réponses espacées depuis cette faute */
  g?: number;
  /** leçon où la faute a été faite (vide : ailleurs que dans une leçon), tant que la carte n'est pas revenue dans une autre leçon */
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

/** Une bonne réponse juste après avoir revu le mot ne prouve rien : elle compte si le mot n'a pas été vu depuis quatre heures. */
const APART = 4 * 60 * MIN;
/** Une faute est rattrapée après deux de ces bonnes réponses : d'ici là, le mot repasse avant les autres. */
const RECOVERED = 2;

/** Raté : la carte revient dans quelques minutes. Su : elle revient de plus en plus tard. `lesson` : la leçon en cours, s'il y en a une. */
export function rate(m: Memo, ok: boolean, now: number, question?: string, lesson = ''): Memo {
  const good = ok && m.e !== undefined ? (m.g ?? 0) + (now - m.v >= APART ? 1 : 0) : 0;
  const missed = !ok ? now : good < RECOVERED ? m.e : undefined;
  const owed = !ok ? lesson : lesson && isOwed(m, lesson) ? undefined : m.o;
  return {
    ...toMemo(engine.next(toCard(m), new Date(now), ok ? Rating.Good : Rating.Again).card, question ?? m.q),
    ...(missed === undefined ? {} : { e: missed, ...(good ? { g: good } : {}), ...(owed === undefined ? {} : { o: owed }) }),
  };
}

/** Mot déjà connu d'après le test de niveau : première vérification entre 3 et 24 jours plus tard. */
export function knownMemo(now: number, spread: number): Memo {
  const s = 3 + Math.floor(spread * 22);
  return { d: now + s * DAY, s, f: 5, r: 1, l: 0, t: 2, p: 0, i: s, v: now };
}

export const isDue = (m: Memo, now: number) => m.d <= now;
/** Faute pas encore suivie d'une bonne réponse. */
export const isWrong = (m: Memo) => m.e !== undefined && m.v === m.e;
/** Ratée avant cette leçon, et pas encore reprise par une leçon : elle y passe, même réussie au second essai il y a cinq minutes. */
export const isOwed = (m: Memo, lesson: string) => m.o !== undefined && m.o !== lesson;
/** Une faute à rattraper maintenant, même si le calcul des révisions remettait la carte à plus tard. */
export const isMissed = (m: Memo, now: number) => m.e !== undefined && (isWrong(m) || isDue(m, now) || now - m.v >= APART);
export const isSolid = (m: Memo) => m.s >= 21;
