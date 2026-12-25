// Largeur des mots à l'écran, pour qu'aucun ne soit coupé en deux ni ne dépasse. Aucun affichage ici, pour pouvoir l'essayer seul.
import { isArabic, plain } from '../engine/text';
import { TITLE_WIDTHS, WIDTHS } from './largeurs';
import { allArabic, GLUE, tied } from './morceaux';

const table = (widths: [number, string][]) => widths.flatMap(([w, letters]) => [...letters].map((c) => [c, w / 1000] as const));
const BODY = new Map(table(WIDTHS));
const TITLE = new Map([...BODY, ...table(TITLE_WIDTHS)]);
/** Les signes de voyelle arabes, posés sur les lettres. */
const SIGN = /[\u064B-\u0652\u0670]/;

/**
 * Largeur du plus long mot d'un texte écrit en taille 1. Une ligne se coupe après une espace ou un trait d'union, jamais devant « ! » ou « ? » ni dans une terminaison (« -keit »).
 * `arabic` : de combien l'arabe est écrit plus grand que le reste. `title` : avec la police des titres.
 */
export function longest(text: string, arabic: number, title = false): number {
  const widths = title ? TITLE : BODY;
  const all = allArabic(text);
  return Math.max(...tied(plain(text)).split(new RegExp(` |(?<=-)(?!${GLUE})`)).map((w) => (
    [...w.replace(GLUE, '')].reduce((x, c) => x + (SIGN.test(c) ? 0 : (widths.get(c) ?? 0.7) * (all || isArabic(c) ? arabic : 1)), 0))));
}

/** La taille voulue, ou moins si le plus long mot, de largeur `word` en taille 1, ne tient pas. Deux points de sûreté : un téléphone arrondit. */
export const fitting = (size: number, word: number, width: number) => (word > 0 ? Math.min(size, (width - 2) / word) : size);
