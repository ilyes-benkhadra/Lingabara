// The language as a teacher sees it: a correct answer is accepted everywhere, a wrong one nowhere, and Arabic is written without mistakes.
import { describe, expect, it } from 'vitest';
import { LANGS, bank, index } from './load';
import { grammarQuestion, grammarQuestions, judge, wordQuestion } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { withSubject } from '../../src/engine/sujet';
import { checkTyped, fill, plain, soundsLike, spelled } from '../../src/engine/text';
import { allArabic, runs, tied } from '../../src/ui/morceaux';
import type { Lang } from '../../src/content/types';

const words = (lang: Lang) => [...index(lang).words.values()].map((x) => x.word);
const gap = (lang: Lang, sentence: string, kind: 'cloze_write' | 'listen_write') => {
  const w = words(lang).find((x) => plain(x.s) === sentence);
  expect(w, `${lang} : phrase absente « ${sentence} »`).toBeTruthy();
  return wordQuestion(index(lang), w!, kind, seeded(1));
};
const lines = (lang: Lang) => index(lang).lessons.flatMap((l) => {
  const g = l.lesson.grammar;
  return [g.title, ...g.text, ...(g.warn ? [g.warn] : []), ...(g.table ?? []).flat()].map((text) => ({ at: `${lang} ${l.id}`, text }));
});

describe('réponses justes, acceptées à la phrase à trou', () => {
  const cases: [Lang, string, string[]][] = [
    ['it', 'Posso aiutarLa?', ['aiutarla', 'aiutarvi']],
    ['it', 'Benvenuto a Parigi!', ['Benvenuta', 'Benvenuti', 'benvenute']],
    ['es', 'Buenas tardes, Adam.', ['Buenas noches']],
    ['es', 'Comemos juntos.', ['juntas']],
    ['es', '¡Bienvenido a París!', ['Bienvenidos', 'bienvenidas', 'Bienvenida']],
    ['en', 'I would like a coffee.', ["I'd like", 'I would like']],
    ['es', 'Vivo en París.', ['vivo', 'yo vivo']],
    ['it', 'Abito a Parigi.', ['abito', 'io abito', 'vivo']],
    ['ar', 'أَسْكُنُ فِي بَارِيس.', ['أسكن', 'أنا أسكن', 'أنا أعيش']],
  ];
  for (const [lang, s, yes] of cases) {
    it(`${lang} : ${s}`, () => {
      const q = gap(lang, s, 'cloze_write');
      for (const x of [q.answer, ...yes]) expect(checkTyped(lang, x, q.accepted!).ok, x).toBe(true);
    });
  }
});

describe('dictée : ce qui s\'entend pareil compte pareil', () => {
  it('fr : le féminin et le pluriel muets', () => {
    const q = gap('fr', 'Je suis très fatigué.', 'listen_write');
    for (const x of ['fatigué', 'fatiguée']) expect(checkTyped('fr', x, q.accepted!).ok, x).toBe(true);
    for (const x of ['fatigue', 'fatiguer', 'content']) expect(checkTyped('fr', x, q.accepted!).ok, x).toBe(false);
    expect(soundsLike('fr', 'enchanté', 'enchantée')).toBe(true);
    expect(soundsLike('fr', 'petit', 'petite')).toBe(false);
  });
  it('en : orthographes britannique et américaine, à la dictée comme à la phrase à trou', () => {
    const pairs = [['neighbour', 'neighbor'], ['colour', 'color'], ['grey', 'gray'], ['city centre', 'city center'], ['theatre', 'theater']];
    for (const [uk, us] of pairs) {
      const w = words('en').find((x) => x.t.includes(uk) || plain(x.s).includes(uk))!;
      expect(w, uk).toBeTruthy();
      for (const kind of ['listen_write', 'cloze_write'] as const) {
        const q = wordQuestion(index('en'), w, kind, seeded(1));
        expect(checkTyped('en', q.answer.replace(uk, us), q.accepted!).ok, `${us} ${kind}`).toBe(true);
      }
    }
    expect(spelled('fr', 'clef')).toBe(spelled('fr', 'clé'));
  });
  it('fr et it : les variantes admises ne font pas passer un autre mot', () => {
    for (const [a, b] of [['goût', 'gout'], ['août', 'aout'], ['dîner', 'diner']]) expect(checkTyped('fr', b, [a]).ok, b).toBe(true);
    for (const [a, b] of [['sûr', 'sur'], ['mûr', 'mur']]) expect(checkTyped('fr', b, [a]).ok, b).toBe(false);
    expect(checkTyped('it', 'tè', ['te']).ok).toBe(false);
    expect(checkTyped('it', 'thè', ['tè']).ok).toBe(true);
  });
  it("en : l'ordre « try this dress on » est accepté", () => {
    const ix = index('en');
    const w = words('en').find((x) => plain(x.s) === 'Can I try on this dress?')!;
    const q = wordQuestion(ix, w, 'order', seeded(1));
    expect(judge(ix, q, 'can I try this dress on').ok).toBe(true);
  });
});

describe('questions de grammaire : une seule option juste', () => {
  for (const lang of LANGS) {
    it(lang, () => {
      const ix = index(lang);
      for (const l of ix.lessons) {
        for (const g of grammarQuestions(l)) {
          if (g.kind !== 'grammar_choice' && g.kind !== 'grammar_write') continue;
          const q = grammarQuestion(ix, l, g, seeded(1));
          const at = `${lang} ${l.id} ${q.gap!.join('___')}`;
          if (g.kind === 'grammar_choice') expect(new Set(q.options!).size, at).toBe(q.options!.length);
          else {
            const wrong = l.lesson.grammar.q[g.i].o.slice(1).filter((o) => lang !== 'ar' || spelled('ar', o) !== spelled('ar', q.answer));
            for (const o of wrong) expect(checkTyped(lang, o, q.accepted!, q.wrong).ok, `${at} : ${o}`).toBe(false);
          }
        }
      }
    });
  }
});

describe('pronom sujet facultatif', () => {
  const extra = (lang: Lang, before: string, translation: string, ...answers: string[]) => withSubject(lang, before, translation, answers).slice(answers.length);
  it('accepté quand le verbe est à la bonne personne', () => {
    expect(extra('es', '', "J'habite à Paris.", 'Vivo')).toEqual(['yo Vivo']);
    expect(extra('es', '¿', "Est-ce que tu as faim ?", 'Tienes hambre')).toEqual(['tú Tienes hambre']);
    expect(extra('it', '', "Je m'appelle Karim.", 'Mi chiamo')).toEqual(['io Mi chiamo']);
    expect(extra('ar', '', 'Nous partageons le gâteau.', 'نَتَقَاسَمُ')).toEqual(['نحن نَتَقَاسَمُ']);
  });
  it('jamais quand la personne n’est pas le sujet, ni au milieu de la phrase', () => {
    expect(extra('es', '', "J'aime le café.", 'Me gusta')).toEqual([]);
    expect(extra('es', '', 'Il pleut.', 'Llueve')).toEqual([]);
    expect(extra('it', '', 'Il faut attendre.', 'Bisogna')).toEqual([]);
    expect(extra('it', '', "J'aime la musique.", 'Mi piace')).toEqual([]);
    expect(extra('ar', '', "J'ai une sœur.", 'عِنْدِي')).toEqual([]);
    expect(extra('es', 'No ', "Je n'habite pas ici.", 'vivo')).toEqual([]);
    expect(extra('fr', '', 'I live here.', 'habite')).toEqual([]);
  });
});

describe('phrases complétées et arabe écrit', () => {
  it("l'élision colle le mot suivant, partout", () => {
    expect(fill(['Je bois ', ' eau.'], "de l'")).toBe("Je bois *de l'*eau.");
    expect(fill(['Un ', ' di sale.'], "po'")).toBe("Un *po'* di sale.");
    for (const lang of ['fr', 'it'] as const) {
      const ix = index(lang);
      const done = [
        ...ix.lessons.flatMap((l) => l.lesson.grammar.q.map((_, i) => plain(grammarQuestion(ix, l, { id: 'gc:x:0', kind: 'grammar_choice', i }, seeded(1)).solution.t))),
        ...Object.values(bank(lang)).flatMap((qs) => qs!.map((q) => plain(fill(q.q.split('___') as [string, string], q.o[0])))),
        ...words(lang).map((w) => plain(w.s)),
      ];
      for (const s of done) expect(s.replace(/\bpo' /g, ''), s).not.toMatch(/['’] /);
    }
  });

  it('« : », « ? » et les guillemets ne passent pas seuls à la ligne', () => {
    expect(tied('-keit, (-**é**) et **-er**, mais au-dessus, vas-**y** et 3 - 2')).toBe('-\uFEFFkeit, (-\uFEFF**é**) et **-\uFEFFer**, mais au-dessus, vas-**y** et 3 - 2');
    expect(tied('On dit « tu » : « ça va ? » à 9 h 30')).toBe('On dit «\u00A0tu\u00A0»\u00A0: «\u00A0ça va\u00A0?\u00A0» à 9\u00A0h 30');
  });

  it("ar : pas de kasra sur une hamza de liaison au milieu d'une phrase, pas de sukun devant l'article", () => {
    const ix = index('ar');
    const all = [
      ...words('ar').map((w) => plain(w.s)),
      ...ix.lessons.flatMap((l) => l.lesson.grammar.ex.map((e) => plain(e.s))),
      ...ix.lessons.flatMap((l) => l.lesson.grammar.q.map((q) => q.q.replace('___', q.o[0]))),
      ...Object.values(bank('ar')).flatMap((qs) => qs!.map((q) => q.q.replace('___', q.o[0]))),
    ];
    for (const s of all) {
      expect(s, s).not.toMatch(/[\u0621-\u0652] ا[\u0650\u064F]/);
      expect(s, s).not.toMatch(/\u0652 ا(?:ل|[\u0621-\u064A])/);
    }
  });

  it("ar : dans les explications, un passage arabe reste d'un seul tenant, gras compris", () => {
    expect(runs('« أُرِيدُ**هَا** » : je la veux').map((r) => [r.ar, r.pieces.length])).toEqual([[false, 1], [true, 2], [false, 1]]);
    expect(runs(tied('لَا … *أَبَدًا*, jamais')).map((r) => r.ar)).toEqual([true, false]);
    for (const { at, text } of lines('ar')) {
      const parts = runs(tied(text));
      // A text entirely in Arabic gets the Arabic comma: that is the only difference allowed.
      const same = (x: string) => (allArabic(x) ? x.replace(/,/g, '،') : x);
      expect(parts.flatMap((r) => r.pieces).map((p) => p.text).join('').replace(/\u200D/g, ''), at).toBe(same(tied(text).replace(/\*+/g, '')));
      parts.forEach((r, i) => {
        if (r.ar) expect(parts[i + 1]?.ar ?? false, `${at} : ${text}`).toBe(false);
        else expect(r.pieces.map((p) => p.text).join(''), at).not.toMatch(/[\u0600-\u06FF]/);
      });
    }
  });
});
