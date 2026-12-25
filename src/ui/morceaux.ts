// Découpage d'un texte de cours : mots mis en avant et passages arabes. Aucun affichage ici, pour pouvoir l'essayer seul.

/** Un passage arabe : « لَا … أَبَدًا » en est un seul. Le « ! » ou les points de suspension collés à sa fin en font partie. */
export const ARABIC_RUN = /[\u0600-\u06FF](?:[\u0600-\u06FF\u200F\u00A0 …]*[\u0600-\u06FF])?(?:[!…])?/g;

/** Interdit de passer à la ligne à cet endroit. Invisible, et sans largeur. */
export const GLUE = '\uFEFF';
/** Le trait d'une terminaison (« -keit », « (-**é**) »), mais pas celui d'un mot composé (« au-dessus »). */
const ENDING = /(?<![\p{L}\p{M}\p{N}]\**)-(?=\**\p{L})/gu;

/** « : », « ; », « ! », « ? » et les guillemets ne passent jamais seuls à la ligne, et une terminaison garde son trait. */
export const tied = (s: string) => s.replace(/ (?=[:;!?»…])/g, '\u00A0').replace(/« /g, '«\u00A0').replace(/(\d) (?=h\b|min\b|€|%)/g, '$1\u00A0')
  .replace(ENDING, `-${GLUE}`);

export type Piece = { text: string; look: 'plain' | 'bold' | 'mark' };

/** « **gras** et *mot mis en avant* » : le texte sans ses étoiles, coupé là où l'aspect change. */
export function pieces(s: string): Piece[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p) => (
    p.startsWith('**') ? { text: p.slice(2, -2), look: 'bold' } : p.startsWith('*') ? { text: p.slice(1, -1), look: 'mark' } : { text: p, look: 'plain' }));
}

/** Les morceaux compris entre deux positions du texte. */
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

/** Un texte tout en arabe, ponctuation comprise : il se lit d'un bout à l'autre de droite à gauche. */
export const allArabic = (s: string) => /[\u0600-\u06FF]/.test(s) && !/[A-Za-z0-9\u00C0-\u024F]/.test(s);

/** « A, B » tout en arabe : ses formes, chacune avec sa virgule, pour n'en couper aucune entre deux lignes. Sinon, le texte tel quel. */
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
/** Un mot arabe coupé par un changement de couleur ou de gras garde ses lettres attachées. */
export function joined(ps: Piece[]): Piece[] {
  const link = ps.map((p, i) => {
    const next = ps[i + 1]?.text;
    return !!next && JOINS_NEXT.test(p.text.replace(SIGNS, '')) && /^[\u0622-\u064A]/.test(next);
  });
  return ps.map((p, i) => ({ ...p, text: (link[i - 1] ? ZWJ : '') + p.text + (link[i] ? ZWJ : '') }));
}

/** Coupe un texte en passages, français ou arabes. Un passage arabe garde d'un seul tenant ses mots en gras et les autres. */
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
