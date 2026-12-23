import type { Lang } from '../content/types';

export const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g;
export const stripHarakat = (s: string) => s.replace(HARAKAT, '');
/** Retire les étoiles qui marquent le mot étudié. */
export const plain = (s: string) => s.replace(/\*/g, '');
/** Ce que la voix lit d'une forme utile : sans la précision entre parenthèses. */
export const spokenForm = (n: string) => n.replace(/\s*\([^)]*\)/g, '').trim();
export const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

const ARTICLES: Record<Lang, RegExp> = {
  fr: /^(?:(?:les?|la|une?|des|du) |l')/,
  es: /^(?:el|la|los|las|una?|unos|unas) /,
  it: /^(?:(?:il|lo|la|i|gli|le|una?|uno) |l'|un')/,
  de: /^(?:der|die|das|den|dem|des|eine?|einen|einem|einer) /,
  en: /^(?:the|an?) /,
  ar: /^ال/,
};

/** Forme comparable d'une réponse : ni majuscule, ni ponctuation, mais les accents comptent. */
export function norm(lang: Lang, s: string): string {
  let x = s.normalize('NFC').toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[.,!?¿¡;:"«»“”…()،؟؛]/g, ' ')
    .replace(/[-‐‑–—]/g, ' ');
  if (lang === 'ar') x = stripHarakat(x).replace(/[أإٱآ]/g, 'ا');
  if (lang === 'de') x = x.replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  return x.replace(/\s+/g, ' ').replace(/' /g, "'").trim();
}

export function splitArticle(lang: Lang, s: string): [string, string] {
  const x = norm(lang, s);
  const m = x.match(ARTICLES[lang]);
  return m && x.length > m[0].length + 1 ? [m[0], x.slice(m[0].length)] : ['', x];
}

/** Les sens d'une traduction, sans article ni précision : « la classe, le cours » donne classe et cours. */
export const meanings = (base: Lang, g: string): string[] =>
  g.replace(/\([^)]*\)/g, '').split(',').map((x) => splitArticle(base, x)[1].replace(/^(se |s')/, '')).filter(Boolean);

const noAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export type TypedResult = { ok: boolean; hint?: 'accent' | 'article' };

/** Corrige une réponse tapée. L'article peut manquer, mais un article faux est une faute. */
export function checkTyped(lang: Lang, typed: string, accepted: string[]): TypedResult {
  const t = norm(lang, typed);
  if (!t) return { ok: false };
  const [ta, tw] = splitArticle(lang, typed);
  let hint: TypedResult['hint'];
  for (const a of accepted) {
    const n = norm(lang, a);
    if (n === t) return { ok: true };
    const [aa, aw] = splitArticle(lang, a);
    if (aa && !ta && aw === t) return { ok: true, hint: 'article' };
    if (aw === tw && ta && aa && ta !== aa) hint = 'article';
    else if (lang !== 'ar' && noAccent(n) === noAccent(t)) hint ??= 'accent';
  }
  return { ok: false, hint };
}

/** Coupe « Je *mange* du pain. » en trois morceaux : avant, mot marqué, après. */
export function splitMarked(s: string): [string, string, string] {
  const a = s.indexOf('*');
  const b = s.indexOf('*', a + 1);
  return a < 0 || b < 0 ? [s, '', ''] : [s.slice(0, a), s.slice(a + 1, b), s.slice(b + 1)];
}

/** Mots d'une phrase, sans la ponctuation du bord. */
export const tokens = (s: string) =>
  plain(s).split(/\s+/).map((w) => w.replace(/^[¿¡«"“(]+|[.,!?…»"”);:،؟؛]+$/g, '')).filter(Boolean);
