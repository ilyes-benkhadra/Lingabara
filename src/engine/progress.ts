// Toute la progression d'une personne : ce qui est ouvert, ce qui est réussi, ce qui est à revoir.
// Fonctions pures : elles prennent un état et en rendent un nouveau.
import { LANGS, LEVEL_IDS, type Lang, type LevelId } from '../content/types';
import type { CourseIndex, LessonRef, UnitRef } from './course';
import { LESSON_WORDS, passed, wordKey, grammarKey, type Question } from './questions';
import { isDue, isMissed, isOwed, isWrong, knownMemo, newMemo, rate, DAY, type Memo } from './srs';

export const STAGES = ['vocab', 'grammar', 'exos', 'review', 'done'] as const;
export type Stage = (typeof STAGES)[number];

export interface LessonState {
  st: Stage;
  /** mots déjà découverts dans l'étape vocabulaire */
  v?: number;
  /** meilleur score, en pourcentage */
  best?: number;
  /** nombre d'essais aux exercices */
  n?: number;
  /** questions déjà posées, la plus récente à la fin */
  used?: string[];
  /** date de fin */
  at?: number;
  /** acquise grâce au test de niveau */
  placed?: 1;
}
export interface TestState { ok?: 1; best?: number; n?: number; used?: string[]; at?: number; placed?: 1 }
export type Estimate = 'A0' | LevelId;
export interface CourseState {
  started: number;
  lessons: Record<string, LessonState>;
  /** tests d'unité (A1.u01) et examens de niveau (A1) */
  tests: Record<string, TestState>;
  cards: Record<string, Memo>;
  estimate?: { level: Estimate; at: number };
  /** tout est ouvert jusqu'à ce niveau compris */
  open?: LevelId;
}
export interface Settings { sounds: boolean; haptics: boolean; minutes: number; roman: boolean; at: number }
export interface AppState {
  v: 1;
  lang: Lang | null;
  langAt: number;
  courses: Partial<Record<Lang, CourseState>>;
  settings: Settings;
  /** secondes d'activité par jour et par appareil */
  activity: Record<string, Record<string, number>>;
}

export const emptyState = (): AppState => ({
  v: 1, lang: null, langAt: 0, courses: {},
  settings: { sounds: true, haptics: true, minutes: 15, roman: true, at: 0 },
  activity: {},
});
export const emptyCourse = (now: number): CourseState => ({ started: now, lessons: {}, tests: {}, cards: {} });

const USED_MAX = 150;
const remember = (used: string[] | undefined, ids: string[]) =>
  [...(used ?? []).filter((x) => !ids.includes(x)), ...ids].slice(-USED_MAX);

// ---------- Ce qui est ouvert ----------

const rank = (l: LevelId) => LEVEL_IDS.indexOf(l);
export const isDone = (cs: CourseState, id: string) => cs.lessons[id]?.st === 'done';
export const testOk = (cs: CourseState, id: string) => !!cs.tests[id]?.ok;

/** Un niveau s'ouvre quand l'examen du niveau d'avant est réussi. */
export function levelOpen(cs: CourseState, level: LevelId): boolean {
  if (cs.open && rank(level) <= rank(cs.open)) return true;
  const i = rank(level);
  return i === 0 || testOk(cs, LEVEL_IDS[i - 1]);
}

export function unitOpen(ix: CourseIndex, cs: CourseState, u: UnitRef): boolean {
  if (!levelOpen(cs, u.level)) return false;
  if (cs.open && rank(u.level) <= rank(cs.open)) return true;
  const units = ix.levels.find((l) => l.id === u.level)!.units;
  const i = units.indexOf(u);
  return i === 0 || testOk(cs, units[i - 1].id);
}

export function lessonOpen(ix: CourseIndex, cs: CourseState, l: LessonRef): boolean {
  if (!unitOpen(ix, cs, l.unit)) return false;
  if (cs.open && rank(l.level) <= rank(cs.open)) return true;
  const i = l.unit.lessons.indexOf(l);
  return i === 0 || isDone(cs, l.unit.lessons[i - 1].id);
}

export const testOpen = (ix: CourseIndex, cs: CourseState, u: UnitRef) =>
  unitOpen(ix, cs, u) && ((!!cs.open && rank(u.level) <= rank(cs.open)) || u.lessons.every((l) => isDone(cs, l.id)));

export const examOpen = (ix: CourseIndex, cs: CourseState, level: LevelId) =>
  levelOpen(cs, level) && ((!!cs.open && rank(level) <= rank(cs.open)) || (ix.levels.find((l) => l.id === level)?.units ?? []).every((u) => testOk(cs, u.id)));

export type Step =
  | { type: 'lesson'; lesson: LessonRef }
  | { type: 'test'; unit: UnitRef }
  | { type: 'exam'; level: LevelId }
  | { type: 'soon'; level: LevelId | null };

/** La prochaine chose à faire dans le parcours. */
export function nextStep(ix: CourseIndex, cs: CourseState): Step {
  for (const level of ix.levels) {
    for (const u of level.units) {
      if (testOk(cs, u.id)) continue;
      const l = u.lessons.find((x) => !isDone(cs, x.id));
      return l ? { type: 'lesson', lesson: l } : { type: 'test', unit: u };
    }
    if (!testOk(cs, level.id)) return { type: 'exam', level: level.id };
  }
  const last = ix.levels[ix.levels.length - 1];
  return { type: 'soon', level: last ? LEVEL_IDS[rank(last.id) + 1] ?? null : 'A1' };
}

// ---------- Leçon ----------

const lessonState = (cs: CourseState, id: string): LessonState => cs.lessons[id] ?? { st: 'vocab' };
const setLesson = (cs: CourseState, id: string, s: LessonState): CourseState => ({ ...cs, lessons: { ...cs.lessons, [id]: s } });

/** Fin de l'étape vocabulaire : les mots entrent dans les cartes de révision. */
export function finishVocab(cs: CourseState, l: LessonRef, now: number): CourseState {
  const cards = { ...cs.cards };
  for (const w of l.lesson.words) cards[wordKey(w)] ??= newMemo(now);
  const s = lessonState(cs, l.id);
  return setLesson({ ...cs, cards }, l.id, s.st === 'vocab' ? { ...s, st: 'grammar', v: undefined } : s);
}

export function saveVocab(cs: CourseState, l: LessonRef, seen: number): CourseState {
  const s = lessonState(cs, l.id);
  return s.st === 'vocab' ? setLesson(cs, l.id, { ...s, v: seen }) : cs;
}

export function finishGrammar(cs: CourseState, l: LessonRef, now: number): CourseState {
  const cards = { ...cs.cards };
  cards[grammarKey(l)] ??= newMemo(now);
  const s = lessonState(cs, l.id);
  return setLesson({ ...cs, cards }, l.id, s.st === 'grammar' ? { ...s, st: 'exos' } : s);
}

export interface Result { question: Question; ok: boolean }

/** Chaque réponse compte pour la répétition espacée, où qu'elle soit donnée. `lesson` : la leçon où elle est donnée, s'il y en a une. */
export function recordAnswer(cs: CourseState, r: Result, now: number, lesson?: string): CourseState {
  const k = r.question.key;
  return { ...cs, cards: { ...cs.cards, [k]: rate(cs.cards[k] ?? newMemo(now), r.ok, now, r.question.id, lesson) } };
}

export const score = (rs: Result[]) => ({ good: rs.filter((r) => r.ok).length, total: rs.length });
const percent = (good: number, total: number) => Math.round((good / total) * 100);

/** 90 % aux exercices, et 90 % des mots, ouvrent la suite. En dessous, on reste à l'étape des exercices. */
export function finishExercises(cs: CourseState, l: LessonRef, rs: Result[]): { cs: CourseState; ok: boolean } {
  const { good, total } = score(rs);
  const words = score(rs.filter((r) => r.question.key.startsWith('w:')));
  const ok = passed(good, total) && passed(words.good, words.total);
  const s = lessonState(cs, l.id);
  const next: LessonState = {
    ...s,
    st: s.st === 'exos' && ok ? 'review' : s.st,
    best: Math.max(s.best ?? 0, percent(good, total)),
    n: (s.n ?? 0) + 1,
    used: remember(s.used, rs.map((r) => r.question.id)),
  };
  return { cs: setLesson(cs, l.id, next), ok };
}

export function finishLesson(cs: CourseState, l: LessonRef, now: number): CourseState {
  const s = lessonState(cs, l.id);
  return s.st === 'review' ? setLesson(cs, l.id, { ...s, st: 'done', at: now }) : cs;
}

/** Test d'unité ou examen de niveau. */
export function finishTest(cs: CourseState, id: string, rs: Result[], now: number): { cs: CourseState; ok: boolean } {
  const { good, total } = score(rs);
  const ok = passed(good, total);
  const s = cs.tests[id] ?? {};
  const next: TestState = {
    ...s, best: Math.max(s.best ?? 0, percent(good, total)), n: (s.n ?? 0) + 1,
    used: remember(s.used, rs.map((r) => r.question.id)),
    ...(ok && !s.ok ? { ok: 1 as const, at: now } : {}),
  };
  return { cs: { ...cs, tests: { ...cs.tests, [id]: next } }, ok };
}

// ---------- Révisions ----------

const cardsOf = (cs: CourseState, only?: (key: string) => boolean) => Object.entries(cs.cards).filter(([k]) => !only || only(k));

/**
 * Les fautes à rattraper passent avant tout le reste : d'abord les réponses encore fausses, puis celles qu'aucune leçon n'a
 * reprises depuis, puis la plus ancienne. `lesson` : la leçon qui les demande.
 */
export function missedKeys(cs: CourseState, now: number, only?: (key: string) => boolean, lesson?: string): string[] {
  const owed = (m: Memo) => lesson !== undefined && isOwed(m, lesson);
  return cardsOf(cs, only).filter(([, m]) => isMissed(m, now) || owed(m))
    .sort((a, b) => Number(isWrong(b[1])) - Number(isWrong(a[1])) || Number(owed(b[1])) - Number(owed(a[1])) || a[1].e! - b[1].e!).map(([k]) => k);
}

/** Ce qui est à revoir maintenant : d'abord les fautes, puis ce qui attend depuis le plus longtemps. */
export function dueKeys(cs: CourseState, now: number, only?: (key: string) => boolean, lesson?: string): string[] {
  const missed = missedKeys(cs, now, only, lesson);
  const first = new Set(missed);
  const due = cardsOf(cs, only).filter(([k, m]) => !first.has(k) && isDue(m, now)).sort((a, b) => a[1].d - b[1].d).map(([k]) => k);
  return [...missed, ...due];
}

/** Vu dans la même séance : inutile de le redemander tout de suite s'il y a autre chose. */
const JUST_SEEN = DAY / 24;

/** À revoir : d'abord les fautes, puis ce qui est dû, puis le plus fragile. */
export function reviewKeys(cs: CourseState, now: number, count: number, only?: (key: string) => boolean, lesson?: string): string[] {
  const due = dueKeys(cs, now, only, lesson).slice(0, count);
  if (due.length >= count) return due;
  const rest = cardsOf(cs, only)
    .filter(([k]) => !due.includes(k))
    .sort((a, b) => Number(now - a[1].v < JUST_SEEN) - Number(now - b[1].v < JUST_SEEN) || a[1].s - b[1].s || a[1].d - b[1].d)
    .map(([k]) => k);
  return [...due, ...rest.slice(0, count - due.length)];
}

/** Les mots d'avant qui complètent les exercices d'une leçon : les ratés d'abord. */
export function exerciseKeys(cs: CourseState, l: LessonRef, now: number): string[] {
  const mine = new Set(l.lesson.words.map(wordKey));
  return reviewKeys(cs, now, Math.max(0, LESSON_WORDS - mine.size), (k) => k.startsWith('w:') && !mine.has(k), l.id);
}

const REVIEW_MIN = 8;
const REVIEW_MAX = 16;
/** Au moins quatre cartes de la révision vont aux mots plus anciens, même après beaucoup de fautes. */
const REVIEW_OLD = 4;

/** La révision en fin de leçon, sans les cartes de la leçon elle-même. Elle s'allonge pour reprendre toutes les fautes d'avant. */
export function lessonReviewKeys(cs: CourseState, l: LessonRef, now: number): string[] {
  const mine = new Set([grammarKey(l), ...l.lesson.words.map(wordKey)]);
  const only = (k: string) => !mine.has(k);
  const missed = missedKeys(cs, now, only, l.id);
  const count = Math.min(REVIEW_MAX, Math.max(REVIEW_MIN, missed.length + REVIEW_OLD));
  const kept = missed.slice(0, REVIEW_MAX - REVIEW_OLD);
  const rest = reviewKeys(cs, now, count, (k) => only(k) && !missed.includes(k));
  return [...kept, ...rest].slice(0, count);
}

// ---------- Test de niveau ----------

/** Place la personne : les unités d'avant sont acquises, leurs mots viendront plus tard en révision. */
export function applyPlacement(
  ix: CourseIndex, cs: CourseState, r: { estimate: Estimate; unitsKnown: UnitRef[]; allKnown: boolean }, now: number, rng: () => number,
): CourseState {
  const lessons = { ...cs.lessons };
  const tests = { ...cs.tests };
  const cards = { ...cs.cards };
  for (const u of r.unitsKnown) {
    tests[u.id] ??= { ok: 1, placed: 1, at: now };
    if (!tests[u.id].ok) tests[u.id] = { ...tests[u.id], ok: 1, placed: 1, at: now };
    for (const l of u.lessons) {
      if (lessons[l.id]?.st !== 'done') lessons[l.id] = { ...lessons[l.id], st: 'done', placed: 1, at: now };
      for (const w of l.lesson.words) if (!w.letter) cards[wordKey(w)] ??= knownMemo(now, rng());
      cards[grammarKey(l)] ??= knownMemo(now, rng());
    }
  }
  let open = cs.open;
  if (r.allKnown && ix.levels.length) {
    const last = ix.levels[ix.levels.length - 1].id;
    for (const l of ix.levels) tests[l.id] = { ...tests[l.id], ok: 1, placed: 1, at: tests[l.id]?.at ?? now };
    open = r.estimate !== 'A0' && rank(r.estimate) > rank(last) ? r.estimate : last;
  } else {
    for (const l of ix.levels) {
      if (l.units.every((u) => tests[u.id]?.ok) && ix.levels[ix.levels.length - 1] !== l) tests[l.id] = { ...tests[l.id], ok: 1, placed: 1, at: now };
    }
  }
  return { ...cs, lessons, tests, cards, open, estimate: { level: r.estimate, at: now } };
}

/** Niveau montré à la personne et à ses amis. */
export function shownLevel(cs: CourseState): Estimate {
  let l = cs.estimate?.level ?? 'A0';
  for (const x of LEVEL_IDS) if (testOk(cs, x) && (l === 'A0' || rank(x) > rank(l))) l = x;
  if (l === 'A0' && Object.values(cs.tests).some((t) => t.ok)) l = 'A1';
  return l;
}

// ---------- Temps et régularité ----------

export const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function addTime(s: AppState, device: string, seconds: number, now: number): AppState {
  if (seconds <= 0) return s;
  const day = dayKey(now);
  const a = s.activity[day] ?? {};
  return { ...s, activity: { ...s.activity, [day]: { ...a, [device]: Math.round((a[device] ?? 0) + seconds) } } };
}

export const secondsOn = (s: AppState, day: string) => Object.values(s.activity[day] ?? {}).reduce((a, b) => a + b, 0);

const daysBefore = (now: number, n: number) => {
  const d = new Date(now);
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12).getTime());
};

/** Jours d'affilée. Le jour en cours ne casse rien tant qu'il n'est pas fini. */
export function streak(s: AppState, now: number): number {
  let n = 0;
  for (let i = secondsOn(s, dayKey(now)) > 0 ? 0 : 1; secondsOn(s, daysBefore(now, i)) > 0; i++) n++;
  return n;
}

/** Secondes des sept derniers jours, du plus ancien à aujourd'hui. */
export const lastWeek = (s: AppState, now: number) =>
  Array.from({ length: 7 }, (_, i) => daysBefore(now, 6 - i)).map((day) => ({ day, seconds: secondsOn(s, day) }));

// ---------- Résumé pour les amis ----------

export interface CourseSummary { lang: Lang; level: Estimate; lessons: number; words: number }
export interface Summary { courses: CourseSummary[]; streak: number; week: number }

export function summarize(s: AppState, now: number): Summary {
  const courses = LANGS.flatMap((lang) => {
    const cs = s.courses[lang];
    if (!cs) return [];
    return [{
      lang, level: shownLevel(cs),
      lessons: Object.values(cs.lessons).filter((l) => l.st === 'done' && !l.placed).length,
      words: Object.entries(cs.cards).filter(([k, m]) => k.startsWith('w:') && m.r > 0).length,
    }];
  });
  return { courses, streak: streak(s, now), week: lastWeek(s, now).reduce((a, d) => a + d.seconds, 0) };
}

// ---------- Fusion de deux téléphones ----------

const maxOf = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));
const minOf = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.min(a, b));
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Deux listes de questions posées : on garde l'ordre de la plus longue et on ajoute devant ce qui manque. */
function mergeUsed(a?: string[], b?: string[]): string[] | undefined {
  if (!a || !b) return a ?? b;
  const [x, y] = a.length > b.length || (a.length === b.length && a.join() >= b.join()) ? [a, b] : [b, a];
  const missing = y.filter((i) => !x.includes(i));
  return missing.length ? [...missing, ...x].slice(-USED_MAX) : x;
}

function mergeLesson(a: LessonState, b: LessonState): LessonState {
  const st = STAGES[Math.max(STAGES.indexOf(a.st), STAGES.indexOf(b.st))];
  return clean({
    st,
    v: st === 'vocab' ? maxOf(a.v, b.v) : undefined,
    best: maxOf(a.best, b.best), n: maxOf(a.n, b.n), used: mergeUsed(a.used, b.used), at: minOf(a.at, b.at),
    placed: st === 'done' && [a, b].every((x) => x.st !== 'done' || x.placed) ? (1 as const) : undefined,
  });
}
const mergeTest = (a: TestState, b: TestState): TestState => clean({
  ok: a.ok ?? b.ok, best: maxOf(a.best, b.best), n: maxOf(a.n, b.n), used: mergeUsed(a.used, b.used), at: minOf(a.at, b.at),
  placed: [a, b].every((x) => !x.ok || x.placed) && (a.placed || b.placed) ? (1 as const) : undefined,
});
/** La carte révisée le plus récemment gagne. */
function mergeMemo(a: Memo, b: Memo): Memo {
  const d = a.v - b.v || a.r - b.r || b.s - a.s || a.d - b.d;
  return d > 0 ? a : d < 0 ? b : JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}
function mergeMaps<T>(a: Record<string, T>, b: Record<string, T>, f: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = a[k] && b[k] ? f(a[k], b[k]) : a[k] ?? b[k];
  return out;
}
const mergeCourse = (a: CourseState, b: CourseState): CourseState => clean({
  started: Math.min(a.started, b.started),
  lessons: mergeMaps(a.lessons, b.lessons, mergeLesson),
  tests: mergeMaps(a.tests, b.tests, mergeTest),
  cards: mergeMaps(a.cards, b.cards, mergeMemo),
  estimate: !a.estimate || !b.estimate ? a.estimate ?? b.estimate
    : a.estimate.at !== b.estimate.at ? (a.estimate.at > b.estimate.at ? a.estimate : b.estimate)
      : a.estimate.level >= b.estimate.level ? a.estimate : b.estimate,
  open: !a.open || !b.open ? a.open ?? b.open : rank(a.open) >= rank(b.open) ? a.open : b.open,
});

/** Réunit deux progressions sans rien perdre. L'ordre n'a pas d'importance. */
export function merge(a: AppState, b: AppState): AppState {
  const courses: AppState['courses'] = {};
  for (const l of LANGS) {
    const [x, y] = [a.courses[l], b.courses[l]];
    if (x || y) courses[l] = x && y ? mergeCourse(x, y) : (x ?? y);
  }
  const newer = a.settings.at !== b.settings.at ? (a.settings.at > b.settings.at ? a : b)
    : JSON.stringify(a.settings) >= JSON.stringify(b.settings) ? a : b;
  const l = a.langAt !== b.langAt ? (a.langAt > b.langAt ? a : b) : (a.lang ?? '') >= (b.lang ?? '') ? a : b;
  return {
    v: 1, lang: l.lang, langAt: l.langAt, courses, settings: newer.settings,
    activity: mergeMaps(a.activity, b.activity, (x, y) => mergeMaps(x, y, Math.max)),
  };
}

export { DAY };
