// Mesures d'un tableau de grammaire : largeur des colonnes et taille du texte, pour qu'aucun mot ne soit coupé en deux.
// Aucun affichage ici, pour pouvoir l'essayer seul.
import { plain } from '../engine/text';
import { longest } from './mesures';
import { ARABIC_SIZE } from './theme';

/** Épaisseur du cadre du tableau. */
export const BORDER = 2;
export interface Columns { size: number; cells: { flex: number; minWidth: number; paddingHorizontal: number }[] }

/**
 * Chaque colonne a au moins la largeur de son mot le plus long. Quand tout ne tient pas, on serre les marges, puis le texte.
 * `width` : largeur du tableau. `scale` : agrandissement du texte réglé dans le téléphone. `most` : taille à ne pas dépasser.
 */
export function columns(rows: string[][], width: number, scale = 1, most = 17): Columns {
  const cols = rows[0].map((_, k) => {
    const cells = rows.map((r) => r[k]);
    return { flex: 1 + Math.min(1.5, Math.max(...cells.map((c) => plain(c).length)) / 20), word: Math.max(...cells.map((c) => longest(c, ARABIC_SIZE))) };
  });
  const word = cols.reduce((n, c) => n + c.word, 0);
  // Deux points de sûreté par colonne : un téléphone arrondit la largeur des lettres.
  const fits = (size: number, pad: number) => word * size * scale + cols.length * (2 * pad + 2) <= width;
  const wide = most > 15 && cols.length <= 3 && fits(17, 10);
  const pad = wide || fits(15, 10) ? 10 : 5;
  const size = wide ? 17 : Math.min(15, most, (width - cols.length * (2 * pad + 2)) / (word * scale));
  return { size, cells: cols.map((c) => ({ flex: c.flex, minWidth: c.word * size * scale + 2 * pad + 2, paddingHorizontal: pad })) };
}
