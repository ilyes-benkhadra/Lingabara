// Ce que chaque niveau écrit après le A1 doit respecter, quel que soit le niveau.
import { describe, expect, it } from 'vitest';
import { baseOf, type Lang, type Word } from '../../src/content/types';
import { grammarQuestion, grammarQuestions, wordKinds, wordQuestion } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { romanize } from '../../src/engine/romanize';
import { checkTyped, fill, isArabic, norm, plain, spelled, splitMarked, stripHarakat, tokens } from '../../src/engine/text';
import { LANGS, LEVELS, courseOf, programme, wholeIndex } from './load';

const same = (lang: Lang, a: string, b: string) => norm(lang, a) === norm(lang, b);

describe.each(LEVELS.slice(1))('contenu %s', (level) => {
  const plan = programme().find((p) => p.id === level)!;

  describe.each(LANGS)('%s', (lang) => {
    const c = courseOf(level, lang);
    const lessons = c.units.flatMap((u) => u.lessons);
    const words = lessons.flatMap((l) => l.words);

    it(`${plan.lessons} leçons en unités de 5, avec l'objectif du programme`, () => {
      expect(lessons.length).toBe(plan.lessons);
      expect(c.units.map((u) => u.lessons.length)).toEqual(plan.units.map(() => 5));
      expect(c.units.map((u) => u.goal)).toEqual(plan.units.map((u) => u[baseOf(lang)]));
      expect(new Set(lessons.map((l) => l.title)).size).toBe(lessons.length);
    });

    it('chaque leçon a dix mots, un point de grammaire, trois exemples et au moins huit questions', () => {
      for (const l of lessons) {
        expect(l.words.length, l.id).toBe(10);
        expect(l.grammar.title, l.id).toBeTruthy();
        expect(l.grammar.ex.length, l.id).toBeGreaterThanOrEqual(3);
        expect(l.grammar.q.length, l.id).toBeGreaterThanOrEqual(8);
        expect(l.grammar.q.filter((q) => q.c).length, l.id).toBeGreaterThanOrEqual(2);
        expect(l.grammar.text.length + (l.grammar.table?.length ?? 0), l.id).toBeGreaterThan(0);
      }
      expect(new Set(lessons.map((l) => l.grammar.title)).size).toBe(lessons.length);
    });

    it('un mot ne revient que dans un autre sens, et sa phrase montre bien le mot', () => {
      const seen = new Map<string, Word>();
      const doubles: string[] = [];
      for (const l of lessons) for (const w of l.words) {
        const k = `${w.t} = ${w.g}`;
        if (seen.has(k)) doubles.push(`${k} (${l.id})`);
        seen.set(k, w);
        for (const s of [w.s, w.sg]) expect(splitMarked(s)[1].trim(), s).not.toBe('');
        expect(plain(w.s + w.sg) + w.t + w.g).not.toMatch(/[{}[\]|~<>*_]/);
      }
      expect(doubles).toEqual([]);
    });

    it('une seule option juste par question, et la réponse ne se lit pas dans l\'indice', () => {
      const wrong: string[] = [];
      for (const l of lessons) for (const q of l.grammar.q) {
        const [right, ...others] = q.o;
        const seen = lang === 'ar' ? q.o.map(stripHarakat) : q.o;
        if (new Set(seen).size !== seen.length) wrong.push(`${l.id} options pareilles : ${q.q}`);
        if (others.some((o) => (q.a ?? []).some((a) => same(lang, a, o)))) wrong.push(`${l.id} option fausse acceptée : ${q.q}`);
        if (q.q.split('___').length !== 2) wrong.push(`${l.id} trou : ${q.q}`);
        if (!right || /[{}[\]|~<>*]/.test(plain(q.q) + q.g + q.o.join(''))) wrong.push(`${l.id} signe oublié : ${q.q}`);
      }
      expect(wrong).toEqual([]);
    });

    it('les autres ordres acceptés ont les mêmes mots et le même début', () => {
      const wrong: string[] = [];
      const bag = (s: string) => tokens(s).map((t) => norm(lang, t)).sort().join(' ');
      for (const l of lessons) for (const x of [...l.words, ...l.grammar.ex]) for (const o of x.o ?? []) {
        if (bag(o) !== bag(x.s) || !same(lang, tokens(o)[0], tokens(x.s)[0])) wrong.push(`${l.id} ${o}`);
      }
      expect(wrong).toEqual([]);
    });

    it('chaque mot et chaque point donnent des questions complètes', () => {
      const ix = wholeIndex(lang);
      const rng = seeded(7);
      const wrong: string[] = [];
      for (const l of ix.lessons.filter((x) => x.level === level)) {
        const qs = [
          ...l.lesson.words.flatMap((w) => wordKinds(w).map((k) => wordQuestion(ix, w, k, rng))),
          ...grammarQuestions(l).map((r) => grammarQuestion(ix, l, r, rng)),
        ];
        for (const q of qs) {
          if (!q.answer) wrong.push(`${q.id} sans réponse`);
          if (q.options && (q.options.length < 3 || new Set(q.options).size !== q.options.length || !q.options.includes(q.answer))) wrong.push(`${q.id} options`);
        }
      }
      expect(wrong).toEqual([]);
    });

    it('à l\'écrit, une option fausse reste fausse, et la phrase complétée s\'écrit bien', () => {
      const ix = wholeIndex(lang);
      const wrong: string[] = [];
      for (const l of ix.lessons.filter((x) => x.level === level)) {
        for (const g of grammarQuestions(l).filter((x) => x.kind === 'grammar_write')) {
          const q = grammarQuestion(ix, l, g, seeded(1));
          for (const o of l.lesson.grammar.q[g.i].o.slice(1)) {
            if (lang === 'ar' && spelled('ar', o) === spelled('ar', q.answer)) continue;
            if (checkTyped(lang, o, q.accepted!, q.wrong).ok) wrong.push(`${l.lesson.id} ${q.gap!.join('___')} : ${o}`);
          }
        }
        if (lang !== 'fr' && lang !== 'it') continue;
        const written = [...l.lesson.words.map((w) => w.s), ...l.lesson.grammar.q.map((q) => fill(q.q.split('___') as [string, string], q.o[0]))];
        for (const s of written.map(plain)) if (/['’] /.test(s.replace(/\b(?:po|mo|di|da|fa|va|sta)' /gi, ''))) wrong.push(`${l.lesson.id} élision : ${s}`);
      }
      expect(wrong).toEqual([]);
    });

    if (lang === 'ar') it('tout est vocalisé et se transcrit', () => {
      for (const w of words) {
        expect(w.s, w.s).toMatch(/[\u064B-\u0652]/);
        if (isArabic(w.t)) expect(romanize(w.t), w.t).not.toMatch(/[\u0600-\u06FF]/);
      }
      // hamza de liaison : ni voyelle écrite ni sukun devant elle au milieu d'une phrase
      const all = lessons.flatMap((l) => [...l.words.map((w) => w.s), ...l.grammar.ex.map((e) => e.s), ...l.grammar.q.map((q) => q.q.replace('___', q.o[0]))]).map(plain);
      expect(all.filter((s) => /[\u0621-\u0652] ا[\u0650\u064F]|\u0652 ا(?:ل|[\u0621-\u064A])/.test(s))).toEqual([]);
    });
  });
});

describe('ensemble des niveaux', () => {
  it.each(LANGS)('%s : aucun identifiant de mot en double d\'un niveau à l\'autre', (lang) => {
    const ids = LEVELS.flatMap((level) => courseOf(level, lang).units.flatMap((u) => u.lessons.flatMap((l) => l.words.map((w) => w.id))));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
