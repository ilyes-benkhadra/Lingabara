import { describe, expect, it } from 'vitest';
import { LANGS, bank, index } from './load';
import { clashes, grammarQuestion, grammarQuestions, isRight, wordKinds, wordQuestion, type Question } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { checkTyped, meanings, norm, plain, splitArticle, tokens } from '../../src/engine/text';
import { baseOf, type Lang, type Word } from '../../src/content/types';

const letters = (lang: Lang, s: string) => tokens(s).map((t) => norm(lang, t)).sort().join(' ');

/** Toutes les questions « remets dans l'ordre » d'une langue. */
function orders(lang: Lang): Question[] {
  const ix = index(lang);
  const rng = seeded(1);
  return [
    ...[...ix.words.values()].filter((x) => wordKinds(x.word).includes('order')).map((x) => wordQuestion(ix, x.word, 'order', rng)),
    ...ix.lessons.flatMap((l) => grammarQuestions(l).filter((g) => g.kind === 'grammar_order').map((g) => grammarQuestion(ix, l, g, rng))),
  ];
}

const words = (lang: Lang) => [...index(lang).words.values()].map((x) => x.word);
const gapOf = (lang: Lang, sentence: string) => {
  const w = words(lang).find((x) => plain(x.s) === sentence);
  expect(w, `${lang} : phrase absente « ${sentence} »`).toBeTruthy();
  return wordQuestion(index(lang), w!, 'cloze_write', seeded(1));
};

describe("remettre dans l'ordre : chaque ordre correct est accepté", () => {
  const right: Partial<Record<Lang, string[]>> = {
    de: ['Wir sehen einen Film im Wohnzimmer', 'Ich suche im Internet ein Hotel', 'Die Leute hier sind nett', 'Nehmen Sie am Abend das Medikament', 'Ich nehme die U-Bahn jeden Tag'],
    es: ['Voy en bicicleta al trabajo', 'La gente aquí es amable', 'Tomo todos los días el metro'],
    it: ['Vado in bicicletta al lavoro', 'Prendo ogni giorno la metro', 'La gente qui è gentile'],
    en: ['People here are nice', 'It rains often in April', 'The weather today is good', 'Everything here is good'],
    fr: ['Les gens ici sont gentils', "L'hiver ici est long"],
  };
  for (const lang of Object.keys(right) as Lang[]) {
    it(`${lang}`, () => {
      const all = orders(lang);
      for (const s of right[lang]!) {
        const qs = all.filter((q) => letters(lang, q.answer) === letters(lang, s));
        expect(qs.length, s).toBeGreaterThan(0);
        for (const q of qs) expect(isRight(index(lang), q, s), s).toBe(true);
      }
    });
  }

  it('un ordre faux reste faux, et les autres ordres se font avec les mêmes étiquettes, depuis le même premier mot', () => {
    for (const lang of LANGS) {
      const ix = index(lang);
      for (const q of orders(lang)) {
        const at = `${lang} ${q.id}`;
        const all = [q.answer, ...(q.accepted ?? [])];
        for (const s of all) {
          expect(letters(lang, s), at).toBe(letters(lang, [q.start, ...q.tiles!].join(' ')));
          expect(norm(lang, tokens(s)[0]), at).toBe(norm(lang, q.start!));
        }
        const back = [q.start, ...q.answer.split(' ').slice(1).reverse()].join(' ');
        if (!all.some((s) => norm(lang, s) === norm(lang, back))) expect(isRight(ix, q, back), at).toBe(false);
      }
    }
  });
});

describe("phrase à trou : un synonyme juste est accepté, un autre mot ne l'est pas", () => {
  const cases: [Lang, string, string[], string[]][] = [
    ['es', 'La lección empieza.', ['lección', 'clase'], ['mesa', 'curso']],
    ['it', 'Indossa una camicia bianca.', ['indossa', 'porta'], ['mangia', 'portano']],
    ['de', 'Der Unterricht beginnt.', ['Unterricht', 'Kurs'], ['Tisch']],
    ['en', 'The lesson is starting.', ['lesson', 'class'], ['table']],
  ];
  for (const [lang, s, yes, no] of cases) {
    it(`${lang} : ${s}`, () => {
      const q = gapOf(lang, s);
      for (const x of yes) expect(checkTyped(lang, x, q.accepted!).ok, x).toBe(true);
      for (const x of no) expect(checkTyped(lang, x, q.accepted!).ok, x).toBe(false);
    });
  }

  it('fr : aimer et adorer se remplacent dans les deux sens', () => {
    const swap: Record<string, string> = { aime: 'adore', adore: 'aime' };
    const qs = words('fr').map((w) => wordQuestion(index('fr'), w, wordKinds(w).includes('cloze_write') ? 'cloze_write' : 'choose_target', seeded(1))).filter((q) => q.gap && swap[norm('fr', q.answer)]);
    expect(new Set(qs.map((q) => norm('fr', q.answer)))).toEqual(new Set(['aime', 'adore']));
    for (const q of qs) expect(checkTyped('fr', swap[norm('fr', q.answer)], q.accepted!).ok, q.id).toBe(true);
  });

  it("à la dictée, seul le mot entendu est juste", () => {
    const w = words('es').find((x) => plain(x.s) === 'La lección empieza.')!;
    const q = wordQuestion(index('es'), w, 'listen_write', seeded(1));
    expect(checkTyped('es', 'lección', q.accepted!).ok).toBe(true);
    expect(checkTyped('es', 'clase', q.accepted!).ok).toBe(false);
  });
});

describe('questions à choix : une seule réponse juste', () => {
  for (const lang of LANGS) {
    it(`${lang} : deux réponses proposées n'ont jamais un sens en commun`, () => {
      const ix = index(lang);
      const base = baseOf(lang);
      const all = words(lang).filter((w) => !w.letter);
      const senses = (g: string) => meanings(base, g);
      const byText = new Map<string, Word[]>();
      for (const w of all) byText.set(w.t, [...(byText.get(w.t) ?? []), w]);
      const apart = (sets: string[][], at: string) => {
        const flat = sets.flatMap((s) => [...new Set(s)]);
        expect(new Set(flat).size, `${at} : ${flat.join(' | ')}`).toBe(flat.length);
      };
      for (let seed = 0; seed < 4; seed++) {
        const rng = seeded(seed);
        for (const w of all) {
          for (const kind of ['choose_meaning', 'listen_choose'] as const) {
            const q = wordQuestion(ix, w, kind, rng);
            apart(q.options!.map(senses), `${lang} ${q.id}`);
          }
          const q = wordQuestion(ix, w, 'choose_target', rng);
          apart(q.options!.map((t) => byText.get(t)!.flatMap((x) => senses(x.g))), `${lang} ${q.id}`);
          expect(new Set(q.options!.map((t) => splitArticle(lang, norm(lang, t))[1])).size, `${lang} ${q.id}`).toBe(4);
        }
      }
    });
  }

  it('deux mots qui se remplacent ne sont jamais proposés ensemble', () => {
    const by = (lang: Lang, t: string) => words(lang).find((w) => splitArticle(lang, w.t)[1] === t)!;
    expect(clashes(index('fr'), by('fr', 'aimer'), by('fr', 'adorer'))).toBe(true);
    expect(clashes(index('fr'), by('fr', 'aimer'), by('fr', 'manger'))).toBe(false);
  });

  it("grammaire : une option fausse n'est jamais aussi acceptée à l'écrit", () => {
    for (const lang of LANGS) for (const l of index(lang).lessons) for (const q of l.lesson.grammar.q) {
      for (const wrong of q.o.slice(1)) expect((q.a ?? []).map((x) => norm(lang, x)), `${lang} ${l.id} ${q.q}`).not.toContain(norm(lang, wrong));
    }
  });

  it('test de niveau : pas deux options justes dans une phrase où le subjonctif et le futur, ou plusieurs particules, conviennent', () => {
    const es = (bank('es').B2 ?? []).find((q) => q.q.includes('iremos a la playa'));
    expect(es!.o).not.toContain('lloverá');
    for (const q of Object.values(bank('ar')).flat()) {
      expect(q.o.filter((x) => ['إِنَّ', 'لَعَلَّ', 'لَيْتَ', 'أَصْبَحَ'].includes(x)).length, q.q).toBeLessThan(2);
    }
  });
});
