export const LANGS = ['fr', 'es', 'it', 'de', 'en', 'ar'] as const;
export type Lang = (typeof LANGS)[number];
export type Base = 'fr' | 'en';
/** Langue des explications : l'anglais pour apprendre le français, le français pour tout le reste. */
export const baseOf = (l: Lang): Base => (l === 'fr' ? 'en' : 'fr');

export const LEVEL_IDS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export interface Word {
  id: string;
  /** le mot, avec son article */
  t: string;
  /** autres formes acceptées */
  a?: string[];
  /** traduction */
  g: string;
  /** forme utile : pluriel, féminin, présent arabe */
  n?: string;
  /** phrase d'exemple, le mot est entre étoiles */
  s: string;
  /** traduction de la phrase */
  sg: string;
  /** autres mots justes à la place du mot étudié, dans cette phrase */
  m?: string[];
  /** mots qui s'entendent pareil et vont aussi dans la phrase, avec un autre sens : justes à la dictée seulement */
  h?: string[];
  /** autres ordres corrects de la phrase */
  o?: string[];
  letter?: 1;
  /** ce que la voix prononce quand ce n'est pas le texte affiché (nom d'une lettre) */
  say?: string;
  /** la même chose pour la traduction : « b » se lit « comme le b français » */
  gsay?: string;
}

export interface GQuestion {
  q: string;
  /** options, la bonne en premier */
  o: string[];
  a?: string[];
  /** indice affiché, qui permet aussi de poser la question à l'écrit */
  c?: string;
  g: string;
}

/** Une règle en version courte et son exemple traduit. */
export interface Rule { t: string; s: string; g: string }

export interface Grammar {
  title: string;
  /** le récap de la leçon : toutes ses règles, en court */
  recap: Rule[];
  /** le récap montre aussi le tableau du cours */
  recapTable?: true;
  text: string[];
  table?: string[][];
  /** la première ligne du tableau porte les titres des colonnes */
  head?: true;
  warn?: string;
  /** `o` : autres ordres corrects de l'exemple */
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

/** Texte d'une traduction, dans les voix de la langue étudiée : la langue des explications y est écrite devant. */
export const meaningClip = (base: Base, text: string) => `${base}|${text}`;

/** Clé courte d'un texte lu à voix haute (cyrb53). La même fonction sert à la fabrication et dans l'app. */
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

/** Un paquet de voix : une unité dans une langue. Celui du premier niveau est dans l'app, les autres se téléchargent. */
export type VoicePack = { id: string; lang: Lang; level: LevelId; size: number } & ({ module: number } | { file: string; md5: string });
export type HostedPack = Extract<VoicePack, { file: string }>;
export const isHosted = (p: VoicePack): p is HostedPack => 'file' in p;
