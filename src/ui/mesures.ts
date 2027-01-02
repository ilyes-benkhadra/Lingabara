// Width of words on screen, so that none is split in two or overflows. Nothing is rendered here, so it can be tested on its own.
import { isArabic, plain } from '../engine/text';
import { TITLE_WIDTHS, WIDTHS } from './largeurs';
import { allArabic, GLUE, tied } from './morceaux';

const table = (widths: [number, string][]) => widths.flatMap(([w, letters]) => [...letters].map((c) => [c, w / 1000] as const));
const BODY = new Map(table(WIDTHS));
const TITLE = new Map([...BODY, ...table(TITLE_WIDTHS)]);
/** The Arabic vowel marks, placed on the letters. */
const SIGN = /[\u064B-\u0652\u0670]/;

/**
 * Width of the longest word of a text written at size 1. A line breaks after a space or a hyphen, never before "!" or "?" nor inside an ending ("-keit").
 * `arabic`: how much larger Arabic is written than the rest. `title`: with the title font.
 */
export function longest(text: string, arabic: number, title = false): number {
  const widths = title ? TITLE : BODY;
  const all = allArabic(text);
  return Math.max(...tied(plain(text)).split(new RegExp(` |(?<=-)(?!${GLUE})`)).map((w) => (
    [...w.replace(GLUE, '')].reduce((x, c) => x + (SIGN.test(c) ? 0 : (widths.get(c) ?? 0.7) * (all || isArabic(c) ? arabic : 1)), 0))));
}

/** The desired size, or less if the longest word, of width `word` at size 1, does not fit. Two points of safety: a phone rounds. */
export const fitting = (size: number, word: number, width: number) => (word > 0 ? Math.min(size, (width - 2) / word) : size);
