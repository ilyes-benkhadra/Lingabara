import type { CourseIndex, UnitRef } from '../engine/course';
import { isSolid } from '../engine/srs';
import { dueKeys, reviewKeys, type CourseState } from '../engine/progress';
import { wordKey } from '../engine/questions';

/** Un paquet : `due`, `hard`, `all`, ou l'identifiant d'une unité. */
export type DeckId = string;
export const SESSION = 20;

const unitKeys = (u: UnitRef) => u.lessons.flatMap((l) => l.lesson.words.map(wordKey));
const isWord = (k: string) => k.startsWith('w:');

export const dueWords = (ix: CourseIndex, cs: CourseState, now: number) => dueKeys(cs, now, (k) => isWord(k) && ix.words.has(k.slice(2)));
/** Déjà ratés et pas encore solides. */
export const hardWords = (ix: CourseIndex, cs: CourseState) =>
  Object.entries(cs.cards).filter(([k, m]) => isWord(k) && ix.words.has(k.slice(2)) && !isSolid(m) && (m.l > 0 || (m.r > 0 && m.t === 1)))
    .sort((a, b) => b[1].l - a[1].l || a[1].s - b[1].s).map(([k]) => k);

export function unitStats(u: UnitRef, cs: CourseState) {
  const keys = unitKeys(u);
  return { total: keys.length, seen: keys.filter((k) => (cs.cards[k]?.r ?? 0) > 0).length, solid: keys.filter((k) => cs.cards[k] && isSolid(cs.cards[k])).length };
}

/** Les cartes d'une séance : d'abord ce qui est à revoir, puis le plus fragile, puis les mots jamais vus. */
export function deckSession(ix: CourseIndex, cs: CourseState, id: DeckId, now: number): string[] {
  if (id === 'due') return dueWords(ix, cs, now).slice(0, SESSION);
  if (id === 'hard') return hardWords(ix, cs).slice(0, SESSION);
  const keys = id === 'all' ? [...ix.words.keys()].map((w) => `w:${w}`) : unitKeys(ix.unitById.get(id)!);
  const set = new Set(keys);
  const known = reviewKeys(cs, now, SESSION, (k) => set.has(k));
  if (id === 'all' && known.length) return known;
  const fresh = keys.filter((k) => !cs.cards[k]);
  return [...known, ...fresh].slice(0, SESSION);
}
