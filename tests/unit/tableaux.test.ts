// Les tableaux de grammaire tiennent sur un petit téléphone, sans couper un mot en deux.
import { describe, expect, it } from 'vitest';
import { spokenForm } from '../../src/engine/text';
import { BORDER, columns } from '../../src/ui/tableau';
import { GUTTER } from '../../src/ui/theme';
import { LANGS, wholeIndex } from './load';

const tables = LANGS.flatMap((lang) => wholeIndex(lang).lessons.flatMap((l) => (l.lesson.grammar.table ? [{ at: `${lang} ${l.id}`, rows: l.lesson.grammar.table }] : [])));
const widthOn = (screen: number) => screen - 2 * (GUTTER + BORDER);

describe('tableaux', () => {
  it('chaque colonne garde la place de son mot le plus long, même avec un texte agrandi dans le téléphone', () => {
    const bad: string[] = [];
    for (const { at, rows } of tables) for (const screen of [320, 360, 390]) for (const scale of [1, 1.3, 1.6]) {
      for (const n of new Set(rows.map((r) => r.length))) {
        const { size, cells } = columns(rows.filter((r) => r.length === n), widthOn(screen), scale);
        const sum = cells.reduce((x, c) => x + c.minWidth, 0);
        if (sum > widthOn(screen) + 0.01 || !(size * scale > 10)) bad.push(`${at} ${screen} ×${scale} : ${Math.round(sum)} points, texte ${size.toFixed(1)}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('à 360 points de large, le texte reste lisible', () => {
    const small = tables.flatMap(({ at, rows }) => {
      const { size } = columns(rows.filter((r) => r.length === rows[0].length), widthOn(360));
      return size < 12 ? [`${at} ${size.toFixed(1)}`] : [];
    });
    expect(small).toEqual([]);
  });
});

describe('ce que la voix lit d’une forme utile', () => {
  it.each([
    ['die Städte', 'die Städte'], ['أَنْتِ (à une femme)', 'أَنْتِ'], ['was, were born', 'was, were born'], ['die Schüler ; die Schülerin', 'die Schüler ; die Schülerin'],
    ['sans pluriel', ''], ['au pluriel', ''], ['invariable', ''], ['sans article', ''], ['surtout au pluriel', ''], ['feminine', ''], ['masculine or feminine', ''], ['féminin pluriel', ''],
    ['pluriel : le lenzuola', 'le lenzuola'], ['aussi : il bagaglio', 'il bagaglio'], ['au singulier : il parente', 'il parente'], ['invariable : le radio', 'le radio'],
    ['au pluriel ; der Verwandte', 'der Verwandte'], ['masculine, les oiseaux', 'les oiseaux'], ['die Enkel ; die Enkelin : la petite-fille', 'die Enkel, die Enkelin'],
    ['feel dizzy : avoir la tête qui tourne', 'feel dizzy'], ['(aussi : la petite-fille)', ''], ['i nipoti (aussi : le neveu)', 'i nipoti'],
  ])('« %s » : « %s »', (note, said) => { expect(spokenForm(note)).toBe(said); });
});
