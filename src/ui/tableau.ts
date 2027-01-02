// Measurements of a grammar table: column widths and text size, so that no word is split in two.
// Nothing is rendered here, so it can be tested on its own.
import { plain } from '../engine/text';
import { longest } from './mesures';
import { ARABIC_SIZE } from './theme';

/** Thickness of the table's frame. */
export const BORDER = 2;
export interface Columns { size: number; cells: { flex: number; minWidth: number; paddingHorizontal: number }[] }

/**
 * Each column is at least as wide as its longest word. When not everything fits, we tighten the margins, then the text.
 * `width`: width of the table. `scale`: text magnification set on the phone. `most`: size not to exceed.
 */
export function columns(rows: string[][], width: number, scale = 1, most = 17): Columns {
  const cols = rows[0].map((_, k) => {
    const cells = rows.map((r) => r[k]);
    return { flex: 1 + Math.min(1.5, Math.max(...cells.map((c) => plain(c).length)) / 20), word: Math.max(...cells.map((c) => longest(c, ARABIC_SIZE))) };
  });
  const word = cols.reduce((n, c) => n + c.word, 0);
  // Two points of safety per column: a phone rounds letter widths.
  const fits = (size: number, pad: number) => word * size * scale + cols.length * (2 * pad + 2) <= width;
  const wide = most > 15 && cols.length <= 3 && fits(17, 10);
  const pad = wide || fits(15, 10) ? 10 : 5;
  const size = wide ? 17 : Math.min(15, most, (width - cols.length * (2 * pad + 2)) / (word * scale));
  return { size, cells: cols.map((c) => ({ flex: c.flex, minWidth: c.word * size * scale + 2 * pad + 2, paddingHorizontal: pad })) };
}
