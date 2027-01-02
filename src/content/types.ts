export const LANGS = ['fr', 'es', 'it', 'de', 'en', 'ar'] as const;
export type Lang = (typeof LANGS)[number];
export type Base = 'fr' | 'en';
/** Language of the explanations: English for learning French, French for everything else. */
export const baseOf = (l: Lang): Base => (l === 'fr' ? 'en' : 'fr');

export const LEVEL_IDS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export interface Word {
  id: string;
  /** the word, with its article */
  t: string;
  /** other accepted forms */
  a?: string[];
  /** translation */
  g: string;
  /** useful form: plural, feminine, Arabic present tense */
  n?: string;
  /** example sentence, the word is between asterisks */
  s: string;
  /** translation of the sentence */
  sg: string;
  /** other words that are correct in place of the studied word, in this sentence */
  m?: string[];
  /** words that sound the same and also fit in the sentence, with another meaning: correct in dictation only */
  h?: string[];
  /** other correct orders of the sentence */
  o?: string[];
  letter?: 1;
  /** what the voice says when it is not the displayed text (name of a letter) */
  say?: string;
}

export interface GQuestion {
  q: string;
  /** options, the correct one first */
  o: string[];
  a?: string[];
  /** hint displayed, which also makes it possible to ask the question in writing */
  c?: string;
  g: string;
}

export interface Grammar {
  title: string;
  text: string[];
  table?: string[][];
  /** the first row of the table holds the column titles */
  head?: true;
  warn?: string;
  /** `o`: other correct orders of the example */
  ex: { s: string; g: string; o?: string[] }[];
  q: GQuestion[];
}

export interface Lesson { id: string; title: string; words: Word[]; grammar: Grammar }
export interface Unit { id: string; goal: string; lessons: Lesson[] }
export interface Course { level: LevelId; lang: Lang; units: Unit[] }

export interface PlannedLevel {
  id: LevelId;
  lessons: number;
  goal: Record<Base, string>;
  units: Record<Base, string>[];
}

export interface PlacementItem { q: string; o: string[] }
export type PlacementBank = Partial<Record<LevelId, PlacementItem[]>>;

/** Short key of a text read aloud (cyrb53). The same function is used at build time and in the app. */
export function clipHash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
