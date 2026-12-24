import { describe, expect, it } from 'vitest';
import { LANGS, index } from './load';
import { EXAM_PHRASES, EXAM_WORDS, LESSON_QUESTIONS, LESSON_WORDS, grammarQuestions, isRight, isWritten, isListening, lessonExercises, levelExam, passed, reviewQuestion, unitTest, wordKinds, wordQuestion, grammarQuestion, type Question } from '../../src/engine/questions';
import { romanize } from '../../src/engine/romanize';
import { seeded } from '../../src/engine/random';
import { checkTyped, norm } from '../../src/engine/text';
import type { Lang, LevelId } from '../../src/content/types';

function valid(lang: Lang, q: Question) {
  const at = `${lang} ${q.id}`;
  expect(q.answer.trim(), at).not.toBe('');
  if (q.options) {
    expect(q.options, at).toContain(q.answer);
    expect(q.options.length, at).toBeGreaterThanOrEqual(3);
    expect(new Set(q.options).size, at).toBe(q.options.length);
  } else if (q.tiles) {
    expect([q.start, ...q.tiles].map((x) => norm(lang, x!)).sort(), at).toEqual(q.answer.split(' ').map((x) => norm(lang, x)).sort());
  } else {
    expect(q.accepted?.length, at).toBeGreaterThan(0);
    expect(checkTyped(lang, q.answer, q.accepted!).ok, at).toBe(true);
  }
  if (isListening(q.kind)) expect(q.audio, at).toBeTruthy();
  // tout ce que l'écran transcrit en lettres latines
  if (lang === 'ar') for (const t of [q.promptIs === 'target' ? q.prompt : '', ...(q.gap ?? []), ...(q.optionsAre === 'target' ? q.options! : []), ...(q.tiles ?? []), q.start, q.solution.t]) {
    if (t) expect(romanize(t), `${at} : ${t}`).not.toMatch(/undefined|NaN/);
  }
}

describe('questions', () => {
  for (const lang of LANGS) {
    const ix = index(lang);
    it(`${lang} : toutes les questions possibles sont correctes`, () => {
      const rng = seeded(1);
      for (const { word } of ix.words.values()) for (const k of wordKinds(word)) valid(lang, wordQuestion(ix, word, k, rng));
      for (const l of ix.lessons) for (const g of grammarQuestions(l)) valid(lang, grammarQuestion(ix, l, g, rng));
    });

    it(`${lang} : 20 mots et 4 questions de grammaire par essai, avec écoute et écriture, et de nouvelles questions à chaque essai`, () => {
      for (const l of ix.lessons) {
        const rng = seeded(l.index + 7);
        const before = ix.lessons.slice(0, l.index).flatMap((x) => x.lesson.words.map((w) => `w:${w.id}`)).slice(-15);
        const mine = l.lesson.words.map((w) => `w:${w.id}`);
        let used: string[] = [];
        for (let attempt = 0; attempt < 2; attempt++) {
          const qs = lessonExercises(ix, l, used, new Set(), rng, before);
          const asked = qs.map((q) => q.key).filter((k) => k.startsWith('w:'));
          expect(qs.length, l.id).toBe(LESSON_QUESTIONS);
          expect(asked.length, l.id).toBe(LESSON_WORDS);
          for (const k of mine) expect(asked, l.id).toContain(k);
          // Vingt mots différents dès qu'il y en a assez. À la toute première leçon, chaque mot revient sous une autre forme.
          expect(new Set(asked).size, l.id).toBe(Math.min(LESSON_WORDS, before.length + mine.length));
          if (!before.length) for (const k of mine) expect(asked.filter((x) => x === k).length, l.id).toBeGreaterThanOrEqual(2);
          expect(new Set(qs.map((q) => q.id)).size, l.id).toBe(LESSON_QUESTIONS);
          expect(qs.filter((q) => isListening(q.kind)).length, l.id).toBeGreaterThanOrEqual(2);
          expect(qs.filter((q) => isWritten(q.kind)).length, l.id).toBeGreaterThanOrEqual(2);
          expect(qs.filter((q) => q.key.startsWith('g:')).length, l.id).toBe(4);
          expect(qs.filter((q) => used.includes(q.id)), l.id).toEqual([]);
          used = [...used, ...qs.map((q) => q.id)];
        }
        // Même après beaucoup d'essais, deux essais de suite n'ont pas la même question.
        for (let attempt = 0; attempt < 8; attempt++) {
          const last = used.slice(-LESSON_QUESTIONS);
          const qs = lessonExercises(ix, l, used, new Set(), rng, before);
          expect(qs.length).toBe(LESSON_QUESTIONS);
          expect(qs.filter((q) => last.includes(q.id)).map((q) => q.id), `${l.id} essai ${attempt + 3}`).toEqual([]);
          used = [...used.filter((u) => !qs.some((q) => q.id === u)), ...qs.map((q) => q.id)];
        }
      }
    });

    it(`${lang} : sans les voix d'un niveau, des exercices et des révisions complets, mais sans écoute`, () => {
      const muted = new Set<LevelId>(['A1']);
      const rng = seeded(5);
      for (const l of ix.lessons) {
        const before = ix.lessons.slice(0, l.index).flatMap((x) => x.lesson.words.map((w) => `w:${w.id}`)).slice(-15);
        const qs = lessonExercises(ix, l, [], new Set(), rng, before, muted);
        expect(qs.length, l.id).toBe(LESSON_QUESTIONS);
        expect(new Set(qs.map((q) => q.id)).size, l.id).toBe(LESSON_QUESTIONS);
        expect(qs.filter((q) => isListening(q.kind)), l.id).toEqual([]);
        for (const k of [`g:${l.id}`, ...l.lesson.words.map((w) => `w:${w.id}`)]) expect(isListening(reviewQuestion(ix, k, 1, undefined, rng, muted)!.kind), k).toBe(false);
      }
      expect(lessonExercises(ix, ix.lessons[9], [], new Set(), rng, [], new Set<LevelId>(['A2'])).some((q) => isListening(q.kind))).toBe(true);
    });

    it(`${lang} : tests d'unité de 20 questions, examen de 50 mots et 10 phrases`, () => {
      const rng = seeded(3);
      for (const u of ix.units) {
        const a = unitTest(ix, u, [], rng);
        expect(a.length, u.id).toBe(20);
        expect(new Set(a.map((q) => q.id)).size).toBe(20);
        for (const l of u.lessons) expect(a.some((q) => q.key === `g:${l.id}`), `${u.id} ${l.id}`).toBe(true);
        const b = unitTest(ix, u, a.map((q) => q.id), rng);
        expect(b.filter((q) => a.some((x) => x.id === q.id)).length, u.id).toBe(0);
      }
      const units = ix.units.filter((u) => u.n > 0);
      const e = levelExam(ix, units, [], rng);
      const words = e.slice(0, EXAM_WORDS);
      const phrases = e.slice(EXAM_WORDS);
      expect([EXAM_WORDS, EXAM_PHRASES]).toEqual([50, 10]);
      expect(new Set(words.map((q) => q.key)).size).toBe(50);
      expect(words.every((q) => q.key.startsWith('w:'))).toBe(true);
      expect(phrases.length).toBe(10);
      expect(new Set(phrases.map((q) => q.key)).size).toBe(10);
      expect(phrases.every((q) => q.key.startsWith('g:') && q.solution.t.trim().split(/\s+/).length >= 3), phrases.map((q) => q.solution.t).join(' | ')).toBe(true);
      const again = levelExam(ix, units, e.map((q) => q.id), rng);
      expect(again.filter((q) => e.some((x) => x.id === q.id)).map((q) => q.id)).toEqual([]);
      for (const u of units) expect(e.some((q) => q.key.includes(u.id) || u.lessons.some((l) => l.lesson.words.some((w) => q.key === `w:${w.id}`))), u.id).toBe(true);
    });

    it(`${lang} : les révisions savent poser une question sur chaque carte`, () => {
      const rng = seeded(5);
      for (const { word } of ix.words.values()) for (const s of [0, 30]) valid(lang, reviewQuestion(ix, `w:${word.id}`, s, undefined, rng)!);
      for (const l of ix.lessons) valid(lang, reviewQuestion(ix, `g:${l.id}`, 1, undefined, rng)!);
    });
  }

  it('90 % : 9 sur 10 passe, 8 sur 10 ne passe pas ; 18 sur 20, 22 sur 24 et 54 sur 60 passent', () => {
    expect(passed(9, 10)).toBe(true);
    expect(passed(8, 10)).toBe(false);
    expect(passed(18, 20)).toBe(true);
    expect(passed(17, 20)).toBe(false);
    expect(passed(22, 24)).toBe(true);
    expect(passed(21, 24)).toBe(false);
    expect(passed(54, 60)).toBe(true);
    expect(passed(53, 60)).toBe(false);
  });

  it('une étiquette mal placée compte faux', () => {
    const ix = index('fr');
    const w = [...ix.words.values()].find((x) => wordKinds(x.word).includes('order'))!.word;
    const q = wordQuestion(ix, w, 'order', seeded(2));
    expect(isRight(ix, q, q.answer)).toBe(true);
    expect(isRight(ix, q, q.answer.split(' ').reverse().join(' '))).toBe(false);
  });
});

describe('réponses tapées', () => {
  const ok = (l: Lang, t: string, ...a: string[]) => checkTyped(l, t, a);
  it('majuscules, ponctuation et apostrophes ne comptent pas', () => {
    expect(ok('fr', " L’Eau ", "l'eau").ok).toBe(true);
    expect(ok('es', '¿Qué?', 'qué').ok).toBe(true);
    expect(ok('fr', 'week end', 'week-end').ok).toBe(true);
  });
  it('les accents comptent, avec un indice', () => {
    expect(ok('fr', 'francais', 'français')).toEqual({ ok: false, hint: 'accent' });
    expect(ok('es', 'manana', 'mañana')).toEqual({ ok: false, hint: 'accent' });
  });
  it("l'article peut manquer, mais un article faux est une faute", () => {
    expect(ok('de', 'Hund', 'der Hund').ok).toBe(true);
    expect(ok('de', 'die Hund', 'der Hund')).toEqual({ ok: false, hint: 'article' });
    expect(ok('fr', 'maison', 'la maison').ok).toBe(true);
  });
  it('allemand sans clavier allemand : ss pour ß, ae pour ä', () => {
    expect(ok('de', 'heisse', 'heiße').ok).toBe(true);
    expect(ok('de', 'schoen', 'schön').ok).toBe(true);
    expect(ok('de', 'schon', 'schön').ok).toBe(false);
  });
  it('arabe : les voyelles courtes ne sont pas demandées', () => {
    expect(ok('ar', 'البيت', 'الْبَيْتُ').ok).toBe(true);
    expect(ok('ar', 'بيت', 'الْبَيْتُ').ok).toBe(true);
    expect(ok('ar', 'بنت', 'الْبَيْتُ').ok).toBe(false);
  });
  it('une réponse vide est fausse', () => expect(ok('fr', '  ', 'oui').ok).toBe(false));
});
