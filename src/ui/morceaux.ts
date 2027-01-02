// Splits a lesson text: highlighted words and Arabic passages. Nothing is rendered here, so it can be tested on its own.

/** An Arabic passage: "لَا … أَبَدًا" is a single one. The "!" or the ellipsis attached to its end is part of it. */
export const ARABIC_RUN = /[\u0600-\u06FF](?:[\u0600-\u06FF\u200F\u00A0 …]*[\u0600-\u06FF])?(?:[!…])?/g;

/** No line break allowed here. Invisible, and with no width. */
export const GLUE = '\uFEFF';
/** The hyphen of an ending ("-keit", "(-**é**)"), but not that of a compound word ("au-dessus"). */
const ENDING = /(?<![\p{L}\p{M}\p{N}]\**)-(?=\**\p{L})/gu;

/** ":", ";", "!", "?" and quotation marks never wrap to the next line alone, and an ending keeps its hyphen. */
export const tied = (s: string) => s.replace(/ (?=[:;!?»…])/g, '\u00A0').replace(/« /g, '«\u00A0').replace(/(\d) (?=h\b|min\b|€|%)/g, '$1\u00A0')
  .replace(ENDING, `-${GLUE}`);

export type Piece = { text: string; look: 'plain' | 'bold' | 'mark' };

/** "**bold** and *highlighted word*": the text without its asterisks, split where the appearance changes. */
export function pieces(s: string): Piece[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p) => (
    p.startsWith('**') ? { text: p.slice(2, -2), look: 'bold' } : p.startsWith('*') ? { text: p.slice(1, -1), look: 'mark' } : { text: p, look: 'plain' }));
}

/** The pieces between two positions of the text. */
function cut(ps: Piece[], from: number, to: number): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const p of ps) {
    const text = p.text.slice(Math.max(0, from - at), Math.max(0, to - at));
    if (text) out.push({ ...p, text });
    at += p.text.length;
  }
  return out;
}

/** A text entirely in Arabic, punctuation included: it reads from right to left from one end to the other. */
export const allArabic = (s: string) => /[\u0600-\u06FF]/.test(s) && !/[A-Za-z0-9\u00C0-\u024F]/.test(s);

/** "A, B" entirely in Arabic: its forms, each with its comma, so that none is split between two lines. Otherwise, the text as is. */
export function forms(s: string): string[] {
  if (!allArabic(s)) return [s];
  const out = [''];
  for (const { text, look } of pieces(s)) {
    const star = look === 'bold' ? '**' : look === 'mark' ? '*' : '';
    text.split(/(?<=[,،]) */).forEach((t, i) => {
      if (i) out.push('');
      if (t.trim()) out[out.length - 1] += star + t + star;
    });
  }
  return out.map((f) => f.trim()).filter(Boolean);
}

const ZWJ = '\u200D';
const SIGNS = /[\u064B-\u0652\u0670]/g;
const JOINS_NEXT = /[\u0628\u062A-\u062E\u0633-\u063A\u0640-\u0647\u0649\u064A\u0626]$/;
/** An Arabic word split by a change of color or weight keeps its letters joined. */
export function joined(ps: Piece[]): Piece[] {
  const link = ps.map((p, i) => {
    const next = ps[i + 1]?.text;
    return !!next && JOINS_NEXT.test(p.text.replace(SIGNS, '')) && /^[\u0622-\u064A]/.test(next);
  });
  return ps.map((p, i) => ({ ...p, text: (link[i - 1] ? ZWJ : '') + p.text + (link[i] ? ZWJ : '') }));
}

/** Splits a text into passages, French or Arabic. An Arabic passage keeps its bold words and the others as a single piece. */
export function runs(s: string): { ar: boolean; pieces: Piece[] }[] {
  const ps = pieces(s);
  const text = ps.map((p) => p.text).join('');
  if (allArabic(text)) return [{ ar: true, pieces: joined(ps.map((p) => ({ ...p, text: p.text.replace(/,/g, '،') }))) }];
  const out: { ar: boolean; pieces: Piece[] }[] = [];
  let at = 0;
  const add = (to: number, ar: boolean) => {
    if (to > at) out.push({ ar, pieces: ar ? joined(cut(ps, at, to)) : cut(ps, at, to) });
    at = to;
  };
  for (const m of text.matchAll(ARABIC_RUN)) {
    add(m.index, false);
    add(m.index + m[0].length, true);
  }
  add(text.length, false);
  return out;
}
