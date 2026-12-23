import type { Course, Lang, Lesson, LevelId, Unit, Word } from '../content/types';
import { splitArticle, stripHarakat, tokens } from './text';

export interface LessonRef { id: string; n: number; level: LevelId; unit: UnitRef; lesson: Lesson; index: number }
export interface UnitRef { id: string; n: number; level: LevelId; unit: Unit; lessons: LessonRef[]; index: number }

/** Tout le contenu disponible d'une langue, tous niveaux confondus, prêt à être parcouru. */
export interface CourseIndex {
  lang: Lang;
  levels: { id: LevelId; units: UnitRef[] }[];
  units: UnitRef[];
  lessons: LessonRef[];
  lessonById: Map<string, LessonRef>;
  unitById: Map<string, UnitRef>;
  words: Map<string, { word: Word; lesson: LessonRef }>;
  /** mots vus en minuscules au milieu d'une phrase : sert à savoir si une majuscule vient du début de phrase */
  lower: Set<string>;
}

export function buildIndex(lang: Lang, courses: Course[]): CourseIndex {
  const ix: CourseIndex = {
    lang, levels: [], units: [], lessons: [], lessonById: new Map(), unitById: new Map(), words: new Map(), lower: new Set(),
  };
  for (const c of courses) {
    const level = { id: c.level, units: [] as UnitRef[] };
    let n = 0;
    for (const u of c.units) {
      // L'unité d'alphabet porte le numéro 0 : elle précède les unités numérotées à partir de 1.
      const num = u.id === 'u00' ? 0 : ++n;
      const ref: UnitRef = { id: `${c.level}.${u.id}`, n: num, level: c.level, unit: u, lessons: [], index: ix.units.length };
      u.lessons.forEach((l, i) => {
        const lr: LessonRef = { id: `${c.level}.${l.id}`, n: i + 1, level: c.level, unit: ref, lesson: l, index: ix.lessons.length };
        ref.lessons.push(lr);
        ix.lessons.push(lr);
        ix.lessonById.set(lr.id, lr);
        for (const w of l.words) {
          ix.words.set(w.id, { word: w, lesson: lr });
          for (const t of tokens(w.s).slice(1)) if (t === t.toLowerCase()) ix.lower.add(t);
        }
        for (const e of l.grammar.ex) for (const t of tokens(e.s).slice(1)) if (t === t.toLowerCase()) ix.lower.add(t);
      });
      level.units.push(ref);
      ix.units.push(ref);
      ix.unitById.set(ref.id, ref);
    }
    ix.levels.push(level);
  }
  return ix;
}

/** Mots français qui se prononcent pareil : jamais ensemble dans une question d'écoute. */
const HOMOPHONES = ['mer mère', 'vert verre', 'cent sans', 'fin faim', 'père pair', 'sel selle', 'cou coup', 'mai mais', 'ou où août', 'et est', 'dans dent', 'cours court', 'ces ses c\'est', 'son sont', 'on ont', 'quel quelle']
  .map((x) => new Set(x.split(' ')));

export function sameSound(lang: Lang, a: string, b: string): boolean {
  const x = splitArticle(lang, a)[1];
  const y = splitArticle(lang, b)[1];
  if (x === y) return true;
  if (lang === 'ar') return stripHarakat(a) === stripHarakat(b);
  return lang === 'fr' && HOMOPHONES.some((h) => h.has(x) && h.has(y));
}
