// Fabrique les questions à partir du contenu : exercices d'une leçon, révisions, tests d'unité, examens.
import { baseOf, type LevelId, type Word } from '../content/types';
import { sameSound, type CourseIndex, type LessonRef, type UnitRef } from './course';
import { pick, shuffle, type Rng } from './random';
import { withSubject } from './sujet';
import { checkTyped, fill, firstLetter, meanings, norm, plain, soundsLike, splitArticle, splitMarked, tokens, type TypedResult } from './text';

export type WordKind =
  | 'choose_meaning' | 'choose_target' | 'listen_choose' | 'listen_sentence' | 'listen_write' | 'cloze_write' | 'order';
export type GrammarKind = 'grammar_choice' | 'grammar_write' | 'grammar_listen' | 'grammar_order';
export type Kind = WordKind | GrammarKind;

export interface Question {
  /** identifiant stable : deux questions différentes n'ont jamais le même */
  id: string;
  kind: Kind;
  /** carte de révision concernée : w:<mot> ou g:<leçon> */
  key: string;
  /** texte montré en grand */
  prompt?: string;
  promptIs?: 'target' | 'base';
  /** phrase à trou : avant, après */
  gap?: [string, string];
  /** à l'écrit : première lettre du mot attendu, affichée au début du trou */
  first?: string;
  /** traduction affichée avec la question (le mot cherché reste marqué par des étoiles) */
  help?: string;
  cue?: string;
  /** texte lu par la voix pendant la question */
  audio?: string;
  options?: string[];
  optionsAre?: 'target' | 'base';
  /** étiquettes à remettre dans l'ordre, et le premier mot déjà posé */
  tiles?: string[];
  start?: string;
  answer: string;
  /** à l'écrit : toutes les réponses justes ; à remettre en ordre : les autres ordres corrects */
  accepted?: string[];
  /** formes sur lesquelles porte la question de grammaire : fausses même quand il n'y manque que l'article */
  wrong?: string[];
  /** correction affichée après la réponse ; `say` : ce que la voix prononce quand ce n'est pas le texte (nom d'une lettre) */
  solution: { t: string; g: string; say?: string };
}

export const isWritten = (k: Kind) => k === 'listen_write' || k === 'cloze_write' || k === 'grammar_write';
export const isListening = (k: Kind) =>
  k === 'listen_choose' || k === 'listen_sentence' || k === 'listen_write' || k === 'grammar_listen';

export const wordKey = (w: Word) => `w:${w.id}`;
export const grammarKey = (l: LessonRef) => `g:${l.id}`;

const LETTER_KINDS: WordKind[] = ['choose_meaning', 'choose_target', 'listen_choose', 'listen_write'];
const orderable = (s: string) => { const n = tokens(s).length; return n >= 4 && n <= 7; };

export function wordKinds(w: Word): WordKind[] {
  if (w.letter) return LETTER_KINDS;
  const k: WordKind[] = ['choose_meaning', 'choose_target', 'listen_choose', 'listen_write', 'cloze_write', 'listen_sentence'];
  if (orderable(w.s)) k.push('order');
  return k;
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const known = new WeakMap<Word, { senses: string[]; forms: string[] }>();
function sensesAndForms(ix: CourseIndex, w: Word) {
  let k = known.get(w);
  if (!k) {
    const forms = [w.t, splitMarked(w.s)[1], ...(w.a ?? []), ...(w.m ?? [])].map((x) => splitArticle(ix.lang, x)[1]);
    k = { senses: meanings(baseOf(ix.lang), w.g), forms: forms.filter(Boolean) };
    known.set(w, k);
  }
  return k;
}

/** Deux mots trop proches pour être proposés ensemble : même son, un sens commun, ou l'un irait à la place de l'autre. */
export function clashes(ix: CourseIndex, a: Word, b: Word): boolean {
  if (a.id === b.id || sameText(a.g, b.g)) return true;
  if (sameSound(ix.lang, a.t, b.t)) return true;
  const x = sensesAndForms(ix, a);
  const y = sensesAndForms(ix, b);
  return x.senses.some((s) => y.senses.includes(s)) || x.forms.some((f) => y.forms.includes(f));
}

/** Mots proches dans le parcours, pour que les mauvaises réponses soient plausibles. */
function distractors(ix: CourseIndex, w: Word, count: number, rng: Rng): Word[] {
  const here = ix.words.get(w.id)!.lesson;
  const out: Word[] = [];
  const add = (ws: Word[]) => {
    for (const x of shuffle(ws, rng)) {
      if (out.length >= count) return;
      if (!!x.letter !== !!w.letter) continue;
      if (clashes(ix, w, x) || out.some((o) => clashes(ix, o, x))) continue;
      out.push(x);
    }
  };
  add(here.lesson.words);
  for (let i = here.index - 1; i >= 0 && out.length < count; i--) add(ix.lessons[i].lesson.words);
  for (let i = here.index + 1; i < ix.lessons.length && out.length < count; i++) add(ix.lessons[i].lesson.words);
  return out;
}

function orderParts(ix: CourseIndex, s: string) {
  const ts = tokens(s);
  if (!ix.lower.has(ts[0]) && ix.lower.has(ts[0].toLowerCase())) ts[0] = ts[0].toLowerCase();
  return { start: ts[0], rest: ts.slice(1) };
}

function orderQuestion(ix: CourseIndex, s: string, others: string[] | undefined, rng: Rng) {
  const { start, rest } = orderParts(ix, s);
  let tiles = shuffle(rest, rng);
  for (let i = 0; i < 5 && tiles.join(' ') === rest.join(' '); i++) tiles = shuffle(rest, rng);
  return { start, tiles, answer: [start, ...rest].join(' '), ...(others ? { accepted: others } : {}) };
}

export function wordQuestion(ix: CourseIndex, w: Word, kind: WordKind, rng: Rng): Question {
  const base = { id: `${kind}:${w.id}`, kind, key: wordKey(w) };
  const word = { t: w.t, g: w.g, ...(w.say ? { say: w.say } : {}) };
  const sentence = { t: w.s, g: w.sg };
  const wrong = () => distractors(ix, w, 3, rng);
  switch (kind) {
    case 'choose_meaning':
      return { ...base, prompt: w.t, promptIs: 'target', options: shuffle([w.g, ...wrong().map((x) => x.g)], rng), optionsAre: 'base', answer: w.g, solution: word };
    case 'choose_target':
      return { ...base, prompt: w.g, promptIs: 'base', options: shuffle([w.t, ...wrong().map((x) => x.t)], rng), optionsAre: 'target', answer: w.t, solution: word };
    case 'listen_choose':
      return w.letter
        ? { ...base, audio: w.say ?? w.t, options: shuffle([w.t, ...wrong().map((x) => x.t)], rng), optionsAre: 'target', answer: w.t, solution: word }
        : { ...base, audio: w.t, options: shuffle([w.g, ...wrong().map((x) => x.g)], rng), optionsAre: 'base', answer: w.g, solution: word };
    case 'listen_sentence': {
      const ws = distractors(ix, w, 8, rng).filter((x) => !sameText(plain(x.sg), plain(w.sg))).slice(0, 2);
      return { ...base, audio: plain(w.s), options: shuffle([plain(w.sg), ...ws.map((x) => plain(x.sg))], rng), optionsAre: 'base', answer: plain(w.sg), solution: sentence };
    }
    case 'listen_write': {
      if (w.letter) return { ...base, audio: w.say ?? w.t, answer: w.t, accepted: [w.t], solution: word };
      const [a, m, b] = splitMarked(w.s);
      const alike = [...(w.m ?? []).filter((x) => soundsLike(ix.lang, x, m)), ...(w.h ?? [])];
      return { ...base, audio: plain(w.s), gap: [a, b], first: firstLetter(ix.lang, m), answer: m, accepted: [m, ...alike], solution: sentence };
    }
    case 'cloze_write': {
      const [a, m, b] = splitMarked(w.s);
      return { ...base, gap: [a, b], first: firstLetter(ix.lang, m), help: w.sg, answer: m, accepted: withSubject(ix.lang, a, w.sg, [m, ...(w.m ?? [])]), solution: sentence };
    }
    case 'order':
      return { ...base, prompt: plain(w.sg), promptIs: 'base', ...orderQuestion(ix, w.s, w.o, rng), solution: sentence };
  }
}

export function grammarQuestions(l: LessonRef): { id: string; kind: GrammarKind; i: number }[] {
  const out: { id: string; kind: GrammarKind; i: number }[] = [];
  l.lesson.grammar.q.forEach((q, i) => {
    out.push({ id: `gc:${l.id}:${i}`, kind: 'grammar_choice', i });
    if (q.c) out.push({ id: `gw:${l.id}:${i}`, kind: 'grammar_write', i });
  });
  l.lesson.grammar.ex.forEach((e, i) => {
    out.push({ id: `gl:${l.id}:${i}`, kind: 'grammar_listen', i });
    if (orderable(e.s)) out.push({ id: `go:${l.id}:${i}`, kind: 'grammar_order', i });
  });
  return out;
}

export function grammarQuestion(ix: CourseIndex, l: LessonRef, ref: { id: string; kind: GrammarKind; i: number }, rng: Rng): Question {
  const base = { id: ref.id, kind: ref.kind, key: grammarKey(l) };
  if (ref.kind === 'grammar_choice' || ref.kind === 'grammar_write') {
    const q = l.lesson.grammar.q[ref.i];
    const [a, b = ''] = q.q.split('___');
    const gap: [string, string] = [a, b];
    const common = { ...base, gap, help: q.g, cue: q.c, answer: q.o[0], solution: { t: fill(gap, q.o[0]), g: q.g } };
    return ref.kind === 'grammar_choice'
      ? { ...common, options: shuffle(q.o, rng), optionsAre: 'target' }
      : { ...common, first: firstLetter(ix.lang, q.o[0]), accepted: withSubject(ix.lang, a, q.g, [q.o[0], ...(q.a ?? [])]), wrong: q.o.slice(1) };
  }
  const e = l.lesson.grammar.ex[ref.i];
  const solution = { t: e.s, g: e.g };
  if (ref.kind === 'grammar_order') return { ...base, prompt: plain(e.g), promptIs: 'base', ...orderQuestion(ix, e.s, e.o, rng), solution };
  const others: string[] = [];
  const near = [l, ...ix.lessons.slice(Math.max(0, l.index - 4), l.index + 5)];
  for (const x of shuffle(near.flatMap((r) => r.lesson.grammar.ex), rng)) {
    if (others.length < 2 && !sameText(x.g, e.g) && !others.includes(plain(x.g)) && !sameText(plain(x.s), plain(e.s))) others.push(plain(x.g));
  }
  return { ...base, audio: plain(e.s), options: shuffle([plain(e.g), ...others], rng), optionsAre: 'base', answer: plain(e.g), solution };
}

/** Choisit d'abord ce qui n'a jamais été posé, puis ce qui l'a été il y a le plus longtemps. */
function freshest<T extends { id: string }>(xs: T[], used: string[], rng: Rng, tie: (x: T) => number = () => 0): T | undefined {
  let best: T | undefined;
  let score = Infinity;
  for (const x of shuffle(xs, rng)) {
    const s = (used.lastIndexOf(x.id) + 1) * 100 + tie(x);
    if (s < score) { score = s; best = x; }
  }
  return best;
}

type Slot = WordKind[];
/** Les mots de la leçon : chacun une fois, puis un deuxième tour sous une autre forme quand il n'y a pas assez de mots d'avant. */
const NEW_SLOTS: Slot[] = [
  ['listen_choose', 'listen_sentence'], ['choose_meaning', 'choose_target'], ['choose_target', 'order'], ['order', 'listen_sentence', 'choose_target'],
  ['listen_write'], ['cloze_write'], ['choose_meaning', 'listen_choose'], ['choose_target'], ['listen_sentence', 'order'], ['cloze_write', 'listen_write'],
];
/** Les mots d'avant : on demande plus souvent de les produire. */
const OLD_SLOTS: Slot[] = [
  ['choose_target'], ['cloze_write'], ['listen_choose', 'listen_sentence'], ['listen_write'], ['order', 'choose_target'],
  ['choose_meaning'], ['cloze_write'], ['listen_sentence', 'listen_choose'], ['choose_target'], ['order', 'listen_write'],
];
const slotsFor = (slots: Slot[], count: number) => Array.from({ length: count }, (_, i) => slots[i % slots.length]);

/** Les niveaux d'où viennent des cartes. */
export const levelsOf = (ix: CourseIndex, keys: string[]): LevelId[] =>
  [...new Set(keys.flatMap((k) => (k.startsWith('g:') ? ix.lessonById.get(k.slice(2)) : ix.words.get(k.slice(2))?.lesson)?.level ?? []))];

/** Niveaux dont les voix ne sont pas sur le téléphone : leurs mots et leurs phrases ne sont pas demandés à l'écoute. */
export type Muted = ReadonlySet<LevelId>;
const HEARD: Muted = new Set();

function pickWords(ix: CourseIndex, words: Word[], slots: Slot[], used: string[], missed: Set<string>, rng: Rng, muted = HEARD): Question[] {
  const times = new Map<string, number>();
  const out: Question[] = [];
  const silent = (w: Word) => muted.has(ix.words.get(w.id)!.lesson.level);
  const all = words.flatMap((w) => wordKinds(w).filter((k) => !isListening(k) || !silent(w)).map((kind) => ({ id: `${kind}:${w.id}`, w, kind })));
  const last = used.slice(-LESSON_QUESTIONS);
  for (const slot of slots) {
    const least = Math.min(...words.map((w) => times.get(w.id) ?? 0));
    const pool = all.filter((c) => (times.get(c.w.id) ?? 0) === least);
    const inSlot = pool.filter((c) => slot.includes(c.kind));
    const now = out.map((q) => q.id);
    const first = (xs: typeof all) => freshest(xs, [...used, ...now], rng, (x) => (missed.has(wordKey(x.w)) ? 0 : 1));
    let c = first(inSlot);
    // Rien de neuf pour cette place : plutôt un autre exercice qu'une question vue à l'essai d'avant.
    if (!c || last.includes(c.id) || now.includes(c.id)) c = first(pool);
    if (!c) break;
    times.set(c.w.id, least + 1);
    out.push(wordQuestion(ix, c.w, c.kind, rng));
  }
  return out;
}

function pickGrammar(ix: CourseIndex, l: LessonRef, count: number, used: string[], rng: Rng, muted = HEARD): Question[] {
  const all = grammarQuestions(l).filter((q) => !isListening(q.kind) || !muted.has(l.level));
  const asked = used.map((id) => id.slice(3)); // même phrase sous une autre forme : on préfère une phrase neuve
  const chosen: typeof all = [];
  const take = (kinds: GrammarKind[], onlyNew = false) => {
    const pool = all.filter((q) => kinds.includes(q.kind) && !(onlyNew && used.includes(q.id)) && !chosen.some((c) => c.id.slice(3) === q.id.slice(3) && isExample(c.kind) === isExample(q.kind)));
    const q = freshest(pool, used, rng, (x) => (asked.includes(x.id.slice(3)) ? 1 : 0));
    if (q) chosen.push(q);
    return !!q;
  };
  if (count >= 4) take(['grammar_listen', 'grammar_order']);
  if (count >= 2) take(['grammar_write'], true) || take(['grammar_choice']);
  while (chosen.length < count) if (!take(['grammar_choice', 'grammar_write'])) break;
  return chosen.map((r) => grammarQuestion(ix, l, r, rng));
}
const isExample = (k: GrammarKind) => k === 'grammar_listen' || k === 'grammar_order';

/** On reconnaît d'abord, on produit ensuite, en alternant mots et grammaire. */
const EFFORT: Record<Kind, number> = {
  choose_meaning: 0, listen_choose: 1, grammar_choice: 2, listen_sentence: 3, grammar_listen: 3, choose_target: 4,
  order: 5, grammar_order: 5, grammar_write: 6, listen_write: 7, cloze_write: 8,
};
const byEffort = (qs: Question[], rng: Rng) =>
  qs.map((q) => ({ q, e: EFFORT[q.kind] + rng() * 3 })).sort((a, b) => a.e - b.e).map((x) => x.q);

/** Exercices d'une leçon : vingt mots (les nouveaux, puis des mots d'avant) et quatre questions de grammaire. */
export const LESSON_WORDS = 20;
export const LESSON_GRAMMAR = 4;
export const LESSON_QUESTIONS = LESSON_WORDS + LESSON_GRAMMAR;
export const UNIT_QUESTIONS = 20;
/** Examen de fin de niveau : cinquante mots, puis dix phrases. */
export const EXAM_WORDS = 50;
export const EXAM_PHRASES = 10;
export const EXAM_QUESTIONS = EXAM_WORDS + EXAM_PHRASES;
/** Durée annoncée avant l'examen, en minutes : 15 à 20 secondes par question, correction lue comprise. */
export const EXAM_MINUTES = [15, 20] as const;
export const PASS = 0.9;
export const passed = (good: number, total: number) => total > 0 && good / total >= PASS - 1e-9;

/** `older` : cartes des mots d'avant à reprendre, les ratés en premier. `used` : questions déjà posées, la plus récente à la fin. */
export function lessonExercises(ix: CourseIndex, l: LessonRef, used: string[], missed: Set<string>, rng: Rng, older: string[] = [], muted = HEARD): Question[] {
  const mine = l.lesson.words;
  const before = older.flatMap((k) => ix.words.get(k.slice(2))?.word ?? []).slice(0, Math.max(0, LESSON_WORDS - mine.length));
  const words = [
    ...pickWords(ix, mine, slotsFor(NEW_SLOTS, LESSON_WORDS - before.length), used, missed, rng, muted),
    ...pickWords(ix, before, slotsFor(OLD_SLOTS, before.length), used, missed, rng, muted),
  ];
  return byEffort([...words, ...pickGrammar(ix, l, LESSON_GRAMMAR, used, rng, muted)], rng);
}

export function unitTest(ix: CourseIndex, u: UnitRef, used: string[], rng: Rng): Question[] {
  const writes: Slot[] = [['cloze_write'], ['listen_write']];
  const reads: Slot[] = [['listen_choose', 'listen_sentence'], ['choose_target', 'order']];
  const per = Math.floor(UNIT_QUESTIONS / u.lessons.length);
  const qs = u.lessons.flatMap((l, i) => {
    const g = pickGrammar(ix, l, Math.floor(per / 2), used, rng);
    const slots = [writes[i % 2], reads[(i + 1) % 2], ...reads, ...writes].slice(0, per - g.length);
    return [...pickWords(ix, l.lesson.words, slots, used, new Set(), rng), ...g];
  });
  return byEffort(qs, rng);
}

/** Examen de niveau : cinquante mots pris dans toutes les unités, puis dix phrases à comprendre, à compléter ou à construire. */
export function levelExam(ix: CourseIndex, units: UnitRef[], used: string[], rng: Rng): Question[] {
  const slots: Slot[] = [['choose_meaning'], ['listen_choose'], ['choose_target'], ['cloze_write'], ['listen_write']];
  const share = Math.floor(EXAM_WORDS / units.length);
  const extra = new Set(shuffle(units, rng).slice(0, EXAM_WORDS - share * units.length));
  let k = 0;
  const words = units.flatMap((u) => {
    const count = share + (extra.has(u) ? 1 : 0);
    return pickWords(ix, u.lessons.flatMap((l) => l.lesson.words), Array.from({ length: count }, () => slots[k++ % slots.length]), used, new Set(), rng);
  });
  const kinds: GrammarKind[] = ['grammar_listen', 'grammar_write', 'grammar_order'];
  const order = shuffle(units, rng);
  const phrases: Question[] = [];
  for (let i = 0; i < EXAM_PHRASES; i++) {
    const seen = phrases.map((q) => q.id);
    const all = order[i % order.length].lessons.flatMap((l) => grammarQuestions(l).filter((q) => isPhrase(l, q)).map((q) => ({ ...q, l })));
    const kind = kinds[i % kinds.length];
    const c = freshest(all.filter((q) => q.kind === kind && !seen.includes(q.id)), used, rng) ?? freshest(all.filter((q) => !seen.includes(q.id)), used, rng);
    if (c) phrases.push(grammarQuestion(ix, c.l, c, rng));
  }
  return [...shuffle(words, rng), ...byEffort(phrases, rng)];
}
/** Une vraie phrase, pas une lettre ni un nombre à compléter. */
const isPhrase = (l: LessonRef, q: { kind: GrammarKind; i: number }) => {
  const { ex, q: qs } = l.lesson.grammar;
  return tokens(isExample(q.kind) ? ex[q.i].s : qs[q.i].q).length >= 3;
};

/** Une question de révision pour une carte. Plus la carte est solide, plus on demande de produire. */
export function reviewQuestion(ix: CourseIndex, key: string, strength: number, last: string | undefined, rng: Rng, muted = HEARD): Question | null {
  if (key.startsWith('g:')) {
    const l = ix.lessonById.get(key.slice(2));
    if (!l) return null;
    const all = grammarQuestions(l).filter((q) => q.id !== last && !(isListening(q.kind) && muted.has(l.level)));
    return grammarQuestion(ix, l, pick(all, rng), rng);
  }
  const ref = ix.words.get(key.slice(2));
  if (!ref) return null;
  const w = ref.word;
  const easy: WordKind[] = ['choose_meaning', 'listen_choose', 'choose_target'];
  const hard: WordKind[] = ['listen_write', 'cloze_write', 'order', 'listen_sentence', 'choose_target'];
  const can = wordKinds(w).filter((k) => `${k}:${w.id}` !== last && !(isListening(k) && muted.has(ref.lesson.level)));
  const want = can.filter((k) => (strength < 3 ? easy : hard).includes(k));
  return wordQuestion(ix, w, pick(want.length ? want : can, rng), rng);
}

export function judge(ix: CourseIndex, q: Question, given: string): TypedResult {
  if (q.tiles) return { ok: [q.answer, ...(q.accepted ?? [])].some((x) => norm(ix.lang, given) === norm(ix.lang, x)) };
  if (!isWritten(q.kind)) return { ok: given === q.answer };
  const check = (typed: string) => checkTyped(ix.lang, typed, q.accepted ?? [q.answer], q.wrong);
  const r = check(given);
  const same = (x: string) => norm(ix.lang, x) === norm(ix.lang, given);
  if (r.ok || !q.first || !given.trim() || same(q.first) || q.wrong?.some(same)) return r;
  // Le début est déjà affiché : écrire seulement la suite compte aussi (« à g____ » : « auche » ou « gauche »).
  return [q.first, q.first.slice(0, -1)].map((x) => check(x + given.trim())).find((x) => x.ok) ?? r;
}
