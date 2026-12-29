import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANGS, bank, course, index, programme } from './load';
import { LEVEL_IDS } from '../../src/content/types';
import { plain, splitMarked } from '../../src/engine/text';
import { romanize } from '../../src/engine/romanize';

describe('contenu A1', () => {
  for (const lang of LANGS) {
    it(`${lang} : 12 unités de 5 leçons, environ 600 mots, un point de grammaire par leçon`, () => {
      const c = course(lang);
      const units = c.units.filter((u) => u.id !== 'u00');
      expect(units.length).toBe(12);
      for (const u of units) { expect(u.lessons.length).toBe(5); expect(u.goal.length).toBeGreaterThan(8); }
      if (lang === 'ar') expect(c.units[0].id).toBe('u00');
      const words = units.flatMap((u) => u.lessons.flatMap((l) => l.words));
      expect(words.length).toBeGreaterThanOrEqual(585);
      for (const u of c.units) for (const l of u.lessons) {
        expect(l.words.length).toBeGreaterThanOrEqual(8);
        expect(l.grammar.title).toBeTruthy();
        expect(l.grammar.ex.length).toBeGreaterThanOrEqual(3);
        expect(l.grammar.q.length).toBeGreaterThanOrEqual(8);
        expect(l.grammar.text.length + (l.grammar.table?.length ?? 0)).toBeGreaterThan(0);
      }
    });

    it(`${lang} : aucun mot enseigné deux fois, chaque phrase contient le mot marqué`, () => {
      const c = course(lang);
      const seen = new Map<string, string>();
      const doubles: string[] = [];
      for (const u of c.units) for (const l of u.lessons) for (const w of l.words) {
        const k = w.t; // « Sie » (vous) et « sie » (elle) sont deux mots
        if (seen.has(k) && u.id !== 'u00') doubles.push(`${w.t} (${seen.get(k)}, ${l.id})`);
        seen.set(k, l.id);
        expect(splitMarked(w.s)[1].trim(), w.s).not.toBe('');
        expect(w.g && w.sg).toBeTruthy();
        expect(plain(w.s)).not.toMatch(/[{}[\]|~<>]/);
        expect(w.t + w.g + w.sg).not.toMatch(/[{}[\]|~<>]/);
      }
      // « sie » veut dire elle et ils : c'est le même mot allemand, enseigné avec ses deux sens.
      expect(doubles.filter((d) => !d.startsWith('sie '))).toEqual([]);
    });

    it(`${lang} : le récap de chaque leçon tient en peu de lignes, chaque règle a son exemple traduit`, () => {
      for (const u of course(lang).units) for (const l of u.lessons) {
        const { recap, recapTable, table } = l.grammar;
        const at = `${lang} ${l.id}`;
        expect(recap.length + (recapTable ? table!.length / 3 : 0), at).toBeGreaterThanOrEqual(2);
        expect(recap.length, at).toBeLessThanOrEqual(7);
        expect(recapTable && !table, at).toBeFalsy();
        expect(new Set(recap.map((r) => r.s)).size, at).toBe(recap.length);
        for (const r of recap) {
          expect(r.t.length, `${at} ${r.t}`).toBeLessThanOrEqual(130);
          expect(r.t.split('**').length % 2, `${at} ${r.t}`).toBe(1);
          expect(r.s && r.g, `${at} ${r.t}`).toBeTruthy();
          expect(r.s + r.g, at).not.toMatch(/[{}[\]|~<>*_=]/);
        }
      }
    });

    it(`${lang} : test de niveau de A2 à C2`, () => {
      const b = bank(lang);
      for (const l of LEVEL_IDS.slice(1)) {
        expect(b[l]!.length).toBeGreaterThanOrEqual(8);
        for (const i of b[l]!) { expect(new Set(i.o).size).toBe(4); expect(i.q.split('___').length).toBe(2); }
      }
    });
  }

  it('le programme suit les quotas validés, de A1 à C2', () => {
    const p = programme();
    expect(p.map((l) => [l.id, l.lessons])).toEqual([['A1', 60], ['A2', 80], ['B1', 120], ['B2', 150], ['C1', 180], ['C2', 180]]);
    for (const l of p.slice(1)) expect(l.units.length).toBe(l.lessons / 5);
  });

  it("l'arabe se transcrit sans laisser de lettre arabe", () => {
    for (const { word } of index('ar').words.values()) if (!word.letter) expect(romanize(word.t), word.t).not.toMatch(/[\u0600-\u06FF]/);
    expect(romanize('الشَّمْسُ')).toBe('ach-chamsou');
    expect(romanize('يَوْمُ الِاثْنَيْنِ')).toBe('yawmou al-ithnayni');
  });
});

describe('ajouter un niveau ne demande que du contenu', () => {
  it("aucun écran ne nomme un niveau écrit ou à venir, sauf la page de conseils et l'accueil", () => {
    const inApp = /après le A1|after A1|Le A1 est dans l'app|A1 is part of the app/g; // les voix du A1 sont livrées avec l'app, quel que soit le nombre de niveaux
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx$/.test(f) && !/conseils|bienvenue|Essais/.test(f));
    const named = files.filter((f) => /\b[ABC][12]\b/.test(fs.readFileSync(path.join('src', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').replace(inApp, '')));
    expect(named).toEqual([]);
  });
  it('les titres des tableaux viennent du contenu', () => {
    for (const lang of LANGS) {
      const tables = course(lang).units.flatMap((u) => u.lessons).map((l) => l.grammar).filter((g) => g.table);
      expect(tables.some((g) => g.head) && tables.some((g) => !g.head), lang).toBe(true);
    }
  });
});
