import { describe, expect, it } from 'vitest';
import { LANGS, bank, course, index } from './load';
import { buildIndex, type CourseIndex, type LessonRef } from '../../src/engine/course';
import { answerPlacement, placementResult, startPlacement } from '../../src/engine/placement';
import {
  addTime, applyPlacement, dayKey, dueKeys, emptyCourse, emptyState, examOpen, exerciseKeys, finishExercises, finishGrammar, finishLesson, finishTest,
  finishVocab, lessonOpen, lessonReviewKeys, levelOpen, merge, nextStep, recordAnswer, reviewKeys, shownLevel, streak, summarize, testOpen, unitOpen,
  type AppState, type CourseState, type Result,
} from '../../src/engine/progress';
import { lessonExercises, levelExam, reviewQuestion, unitTest, type Question } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { DAY, isDue, newMemo, rate } from '../../src/engine/srs';
import type { Course } from '../../src/content/types';

const T0 = Date.UTC(2026, 11, 23, 9);
const answers = (qs: Question[], wrong: number): Result[] => qs.map((question, i) => ({ question, ok: i >= wrong }));

function playLesson(ix: CourseIndex, cs: CourseState, id: string, now: number, wrong = 0): CourseState {
  const l = ix.lessonById.get(id)!;
  cs = finishGrammar(finishVocab(cs, l, now), l, now);
  const rs = answers(lessonExercises(ix, l, cs.lessons[id]?.used ?? [], new Set(), seeded(now % 1000), exerciseKeys(cs, l, now)), wrong);
  for (const r of rs) cs = recordAnswer(cs, r, now);
  cs = finishExercises(cs, l, rs).cs;
  return finishLesson(cs, l, now);
}

describe('parcours', () => {
  const ix = index('es');
  it('un débutant commence à la première leçon, le reste est fermé', () => {
    const cs = emptyCourse(T0);
    expect(ix.lessons.filter((l) => lessonOpen(ix, cs, l)).map((l) => l.id)).toEqual(['A1.u01l1']);
    expect(nextStep(ix, cs)).toMatchObject({ type: 'lesson', lesson: { id: 'A1.u01l1' } });
    expect(levelOpen(cs, 'A2')).toBe(false);
  });

  it('21 sur 24 : la suite reste fermée et on reste aux exercices ; 22 sur 24 : la suite s’ouvre', () => {
    let cs = playLesson(ix, emptyCourse(T0), 'A1.u01l1', T0, 3);
    expect(cs.lessons['A1.u01l1']).toMatchObject({ st: 'exos', best: 88, n: 1 });
    expect(lessonOpen(ix, cs, ix.lessonById.get('A1.u01l2')!)).toBe(false);
    cs = playLesson(ix, cs, 'A1.u01l1', T0 + 1000, 2);
    expect(cs.lessons['A1.u01l1']).toMatchObject({ st: 'done', best: 92, n: 2 });
    expect(cs.lessons['A1.u01l1'].used!.length).toBe(48);
    expect(lessonOpen(ix, cs, ix.lessonById.get('A1.u01l2')!)).toBe(true);
  });

  it("les 60 leçons, les 12 tests et l'examen s'enchaînent, puis l'A2 s'ouvre", () => {
    let cs = emptyCourse(T0);
    let now = T0;
    const seen: string[] = [];
    for (let i = 0; i < 200; i++) {
      const s = nextStep(ix, cs);
      now += DAY / 2;
      if (s.type === 'lesson') { expect(lessonOpen(ix, cs, s.lesson)).toBe(true); cs = playLesson(ix, cs, s.lesson.id, now); seen.push('l'); }
      else if (s.type === 'test') {
        expect(testOpen(ix, cs, s.unit)).toBe(true);
        const fail = finishTest(cs, s.unit.id, answers(unitTest(ix, s.unit, [], seeded(i)), 3), now);
        expect(fail.ok).toBe(false);
        const next = ix.units[s.unit.index + 1];
        if (next) expect(unitOpen(ix, fail.cs, next)).toBe(false);
        cs = finishTest(fail.cs, s.unit.id, answers(unitTest(ix, s.unit, fail.cs.tests[s.unit.id].used!, seeded(i)), 2), now).cs;
        seen.push('t');
      } else if (s.type === 'exam') {
        expect(examOpen(ix, cs, s.level)).toBe(true);
        expect(levelOpen(cs, 'A2')).toBe(false);
        expect(levelOpen(finishTest(cs, 'A1', answers(levelExam(ix, ix.units, [], seeded(i)), 7), now).cs, 'A2')).toBe(false);
        cs = finishTest(cs, 'A1', answers(levelExam(ix, ix.units, [], seeded(i)), 6), now).cs;
        seen.push('e');
      } else { expect(s).toEqual({ type: 'soon', level: 'A2' }); break; }
    }
    expect(seen.filter((x) => x === 'l').length).toBe(60);
    expect(seen.filter((x) => x === 't').length).toBe(12);
    expect(seen.filter((x) => x === 'e').length).toBe(1);
    expect(levelOpen(cs, 'A2')).toBe(true);
    expect(levelOpen(cs, 'B1')).toBe(false);
    expect(shownLevel(cs)).toBe('A1');
    // Toute la progression d'une langue doit rester légère à synchroniser.
    expect(JSON.stringify(cs).length).toBeLessThan(400_000);
  });

  it("ajouter un niveau, c'est seulement ajouter du contenu", () => {
    const a1 = course('es');
    const a2: Course = JSON.parse(JSON.stringify({ ...a1, level: 'A2' }));
    for (const u of a2.units) for (const l of u.lessons) for (const w of l.words) w.id = w.id.replace('a1.', 'a2.');
    const both = buildIndex('es', [a1, a2]);
    let cs = emptyCourse(T0);
    expect(unitOpen(both, cs, both.unitById.get('A2.u01')!)).toBe(false);
    for (const u of a1.units) { cs.tests[`A1.${u.id}`] = { ok: 1 }; for (const l of u.lessons) cs.lessons[`A1.${l.id}`] = { st: 'done' }; }
    expect(nextStep(both, cs)).toEqual({ type: 'exam', level: 'A1' });
    cs = { ...cs, tests: { ...cs.tests, A1: { ok: 1 } } };
    expect(nextStep(both, cs)).toMatchObject({ type: 'lesson', lesson: { id: 'A2.u01l1' } });
    cs = playLesson(both, cs, 'A2.u01l1', T0);
    expect(cs.lessons['A2.u01l1'].st).toBe('done');
  });
});

describe('répétition espacée', () => {
  it('un mot su revient de plus en plus tard', () => {
    let m = newMemo(T0);
    let now = T0;
    const gaps: number[] = [];
    for (let i = 0; i < 7; i++) { m = rate(m, true, now); gaps.push(m.d - now); now = m.d; }
    for (let i = 2; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
    expect(gaps[6]).toBeGreaterThan(60 * DAY);
  });
  it('un mot raté revient dans les minutes qui suivent', () => {
    let m = newMemo(T0);
    let now = T0;
    for (let i = 0; i < 5; i++) { m = rate(m, true, now); now = m.d; }
    const before = m.s;
    m = rate(m, false, now);
    expect(m.d - now).toBeLessThanOrEqual(10 * 60_000);
    expect(m.s).toBeLessThan(before);
    expect(m.l).toBe(1);
  });
  it('les exercices nourrissent les révisions : le raté passe en premier', () => {
    const ix = index('it');
    const l = ix.lessonById.get('A1.u01l1')!;
    let cs = finishGrammar(finishVocab(emptyCourse(T0), l, T0), l, T0);
    const qs = lessonExercises(ix, l, [], new Set(), seeded(4));
    const missed = qs[0].key;
    for (const q of qs) cs = recordAnswer(cs, { question: q, ok: q.key !== missed }, T0 + 1000);
    const ok = qs.find((q) => q.key !== missed)!.key;
    expect(isDue(cs.cards[missed], T0 + 2 * 60_000)).toBe(true);
    expect(cs.cards[missed].d).toBeLessThan(cs.cards[ok].d);
    expect(dueKeys(cs, T0 + DAY * 30).length).toBe(Object.keys(cs.cards).length);
    expect(reviewKeys(cs, T0 + 2 * 60_000, 5).length).toBe(5);
    expect(reviewKeys(cs, T0 + 2 * 60_000, 5)[0]).toBe(missed);
  });
});

describe('les fautes reviennent dans la révision suivante', () => {
  /** Une leçon par jour avec « Continuer ». Rend, pour chaque jour, les cartes ratées et les cartes revues. */
  const days = (lang: (typeof LANGS)[number], count: number, missLesson: number, missReview: number, everyHours = 24) => {
    const ix = index(lang);
    const rng = seeded(7);
    let cs = emptyCourse(T0);
    return ix.lessons.slice(0, count).map((l, i) => {
      const now = T0 + i * everyHours * 3_600_000;
      cs = finishGrammar(finishVocab(cs, l, now), l, now);
      const missed = new Set<string>();
      const say = (q: Question, ok: boolean) => { if (!ok) missed.add(q.key); cs = recordAnswer(cs, { question: q, ok }, now); };
      const older = exerciseKeys(cs, l, now);
      let left = missLesson;
      for (const q of lessonExercises(ix, l, [], new Set(), rng, older)) say(q, !(q.key.startsWith('w:') && left-- > 0));
      const keys = lessonReviewKeys(cs, l, now);
      const asked = keys.map((k) => reviewQuestion(ix, k, cs.cards[k].s, cs.cards[k].q, rng)!);
      expect(asked.every((q, j) => q.key === keys[j])).toBe(true);
      asked.forEach((q, j) => say(q, j >= missReview));
      return { missed: [...missed], keys, back: new Set([...older, ...keys]) };
    });
  };
  for (const [name, lessonMiss, reviewMiss, hours] of [['une par leçon', 1, 0, 24], ['une par leçon et trois par révision', 1, 3, 24], ['trois leçons le même soir', 2, 1, 1]] as const) {
    it(`${name} : toujours présentes, et il reste de la place pour les anciennes cartes`, () => {
      for (const lang of LANGS) {
        const d = days(lang, 60, lessonMiss, reviewMiss, hours);
        for (let i = 1; i < d.length; i++) {
          for (const k of d[i - 1].missed) expect(d[i].back).toContain(k);
          expect(d[i].keys.length).toBeGreaterThanOrEqual(8);
          expect(d[i].keys.length).toBeLessThanOrEqual(16);
          expect(d[i].keys.filter((k) => !d[i - 1].missed.includes(k)).length).toBeGreaterThanOrEqual(4);
        }
      }
    });
  }
  it('raté au premier essai puis réussi au second : le mot et la règle reviennent dans la leçon suivante, faite aussitôt', () => {
    for (const lang of LANGS) {
      const ix = index(lang);
      for (const [from, wait] of [[1, 0], [8, 15 * 60_000], [30, 3_600_000]] as const) {
        const rng = seeded(from);
        let cs = emptyCourse(T0 - 9 * DAY);
        let now = T0;
        const play = (l: LessonRef, bad: (q: Question, i: number) => boolean) => {
          const older = exerciseKeys(cs, l, now);
          const qs = lessonExercises(ix, l, cs.lessons[l.id]?.used ?? [], new Set(), rng, older);
          const rs = qs.map((question, i) => ({ question, ok: !bad(question, i) }));
          for (const r of rs) { now += 10_000; cs = recordAnswer(cs, r, now, l.id); }
          const f = finishExercises(cs, l, rs);
          cs = f.cs;
          return { ok: f.ok, older, missed: rs.filter((r) => !r.ok).map((r) => r.question.key) };
        };
        const review = (l: LessonRef) => {
          const keys = lessonReviewKeys(cs, l, now);
          for (const k of keys) { now += 10_000; cs = recordAnswer(cs, { question: reviewQuestion(ix, k, cs.cards[k].s, cs.cards[k].q, rng)!, ok: true }, now, l.id); }
          cs = finishLesson(cs, l, now);
          return keys;
        };
        const begin = (l: LessonRef) => { cs = finishGrammar(finishVocab(cs, l, now), l, now); };
        ix.lessons.slice(0, from).forEach((l, i) => { now = T0 - (from - i) * DAY; begin(l); play(l, () => false); review(l); });
        now = T0;
        const [a, b] = ix.lessons.slice(from, from + 2);
        begin(a);
        const first = play(a, (q, i) => i % 4 === 0 || q.key.startsWith('g:'));
        expect(first.ok).toBe(false);
        expect(play(a, () => false).ok).toBe(true);
        review(a);
        now += wait;
        begin(b);
        const { older } = play(b, () => false);
        const back = [...older, ...review(b)];
        for (const k of new Set(first.missed)) expect(back, `${lang} ${a.id} ${k}`).toContain(k);
        // Revenus une fois et sus : plus rien ne force leur retour, ils suivent le calcul des révisions.
        expect(Object.values(cs.cards).filter((m) => m.o !== undefined)).toEqual([]);
      }
    }
  });
  it('raté dans une révision puis corrigé aussitôt : le mot revient aussi dans la leçon suivante', () => {
    const ix = index('es');
    const [a, b] = ix.lessons;
    let cs = finishGrammar(finishVocab(emptyCourse(T0), a, T0), a, T0);
    for (const q of lessonExercises(ix, a, [], new Set(), seeded(1))) cs = recordAnswer(cs, { question: q, ok: true }, T0, a.id);
    const k = `w:${a.lesson.words[3].id}`;
    const ask = (ok: boolean, at: number) => { cs = recordAnswer(cs, { question: reviewQuestion(ix, k, 1, undefined, seeded(2))!, ok }, at); };
    ask(false, T0 + 60_000);
    ask(true, T0 + 120_000);
    expect(exerciseKeys(cs, b, T0 + 180_000)[0]).toBe(k);
  });
  it('beaucoup de fautes : les plus anciennes passent d’abord, aucune ne se perd', () => {
    const ix = index('de');
    let cs = emptyCourse(T0);
    const ls = ix.lessons.slice(0, 3);
    ls.forEach((l, i) => {
      cs = finishGrammar(finishVocab(cs, l, T0 + i), l, T0 + i);
      for (const q of lessonExercises(ix, l, [], new Set(), seeded(i))) cs = recordAnswer(cs, { question: q, ok: false }, T0 + i);
    });
    const wrong = new Set(Object.entries(cs.cards).filter(([, m]) => m.e).map(([k]) => k));
    for (let i = 3; i < 12; i++) {
      const now = T0 + i * DAY;
      for (const k of lessonReviewKeys(cs, ix.lessons[i], now)) {
        wrong.delete(k);
        cs = recordAnswer(cs, { question: reviewQuestion(ix, k, cs.cards[k].s, cs.cards[k].q, seeded(i))!, ok: true }, now);
      }
    }
    expect([...wrong]).toEqual([]);
    expect(Object.values(cs.cards).some((m) => m.e)).toBe(false);
  });
  it('une faute est rattrapée après deux bonnes réponses espacées, pas avant', () => {
    let m = rate(newMemo(T0), false, T0);
    m = rate(m, true, T0 + 5 * 60_000);
    expect([m.e, m.g]).toEqual([T0, undefined]);
    m = rate(m, true, T0 + DAY);
    expect([m.e, m.g]).toEqual([T0, 1]);
    m = rate(m, true, T0 + DAY + 60_000);
    expect([m.e, m.g]).toEqual([T0, 1]);
    expect(rate(m, true, T0 + 2 * DAY).e).toBeUndefined();
    const again = rate(m, false, T0 + 2 * DAY);
    expect([again.e, again.g]).toEqual([T0 + 2 * DAY, undefined]);
  });
  it('avec des centaines de cartes en retard, le raté revient dans les deux leçons suivantes et plus souvent que le reste', () => {
    for (const lang of LANGS) {
      const ix = index(lang);
      const rng = seeded(11);
      let cs = emptyCourse(T0);
      for (const l of ix.lessons.slice(0, 40)) {
        cs = finishGrammar(finishVocab(cs, l, T0), l, T0);
        for (const w of l.lesson.words) cs = { ...cs, cards: { ...cs.cards, [`w:${w.id}`]: rate(rate(newMemo(T0), true, T0), true, T0 + 600_000) } };
      }
      const start = T0 + 60 * DAY;
      expect(dueKeys(cs, start).length).toBeGreaterThan(300);
      const seen = new Map<string, number>();
      const missed = new Set<string>();
      let fresh: string[] = [];
      ix.lessons.slice(40, 52).forEach((l, i) => {
        const now = start + i * DAY;
        cs = finishGrammar(finishVocab(cs, l, now), l, now);
        const older = exerciseKeys(cs, l, now);
        for (const k of fresh) expect(older).toContain(k);
        const wrongNow: string[] = [];
        lessonExercises(ix, l, [], new Set(), rng, older).forEach((q) => {
          const bad = q.key.startsWith('w:') && i < 6 && !missed.has(q.key) && wrongNow.length < 2;
          if (bad) { wrongNow.push(q.key); missed.add(q.key); }
          seen.set(q.key, (seen.get(q.key) ?? 0) + 1);
          cs = recordAnswer(cs, { question: q, ok: !bad }, now);
        });
        for (const k of lessonReviewKeys(cs, l, now)) {
          seen.set(k, (seen.get(k) ?? 0) + 1);
          cs = recordAnswer(cs, { question: reviewQuestion(ix, k, 1, undefined, rng)!, ok: true }, now);
        }
        fresh = wrongNow;
      });
      const mean = (ks: string[]) => ks.reduce((a, k) => a + (seen.get(k) ?? 0), 0) / ks.length;
      const rest = Object.keys(cs.cards).filter((k) => k.startsWith('w:') && !missed.has(k));
      expect(missed.size).toBe(12);
      for (const k of missed) expect(seen.get(k), `${lang} ${k}`).toBeGreaterThanOrEqual(3);
      expect(mean([...missed])).toBeGreaterThan(2 * mean(rest));
    }
  });
});

describe('test de niveau', () => {
  const run = (lang: (typeof LANGS)[number], known: number, upTo: string | null, seed: number) => {
    const ix = index(lang);
    const rng = seeded(seed);
    const units = ix.units.filter((u) => u.n > 0);
    const keys = new Map<string, number>(ix.lessons.flatMap((l) => [[`g:${l.id}`, l.unit.n] as const, ...l.lesson.words.map((w) => [`w:${w.id}`, l.unit.n] as const)]));
    let p = startPlacement(ix, rng);
    const levels = ['A2', 'B1', 'B2', 'C1', 'C2'];
    while (!p.done) {
      const q = p.questions[p.results.length];
      const ok = q.key ? keys.get(q.key)! <= known : !!upTo && levels.indexOf(q.id.split(':')[1]) <= levels.indexOf(upTo);
      p = answerPlacement(ix, bank(lang), p, ok, rng);
    }
    return { ix, units, p, r: placementResult(ix, p) };
  };

  for (const lang of LANGS) {
    it(`${lang} : place juste après ce qui est su, du zéro au C2`, () => {
      for (let k = 0; k <= 12; k++) {
        const { r, p } = run(lang, k, null, k + 1);
        expect(r.unitsKnown.filter((u) => u.n > 0).length).toBe(k);
        expect(r.estimate).toBe(k === 0 ? 'A0' : 'A1');
        expect(r.allKnown).toBe(k === 12);
        expect(p.asked).toBeLessThanOrEqual(21);
      }
      for (const l of ['A2', 'B1', 'B2', 'C1', 'C2'] as const) expect(run(lang, 12, l, 9).r.estimate).toBe(l);
      expect(run(lang, 12, 'C2', 9).p.asked).toBeLessThanOrEqual(45);
    });
  }

  it('au milieu du contenu : les unités sues sont acquises et le parcours reprend juste après', () => {
    const { ix, r } = run('de', 4, null, 5);
    const cs = applyPlacement(ix, emptyCourse(T0), r, T0, seeded(1));
    expect(nextStep(ix, cs)).toMatchObject({ type: 'lesson', lesson: { id: 'A1.u05l1' } });
    expect(shownLevel(cs)).toBe('A1');
    expect(lessonOpen(ix, cs, ix.lessonById.get('A1.u05l2')!)).toBe(false);
    expect(dueKeys(cs, T0).length).toBe(0);
    expect(dueKeys(cs, T0 + 30 * DAY).length).toBeGreaterThan(150);
  });

  it('au-dessus du contenu : niveau estimé affiché, tout est ouvert', () => {
    const { ix, r } = run('en', 12, 'B2', 5);
    const cs = applyPlacement(ix, emptyCourse(T0), r, T0, seeded(1));
    expect(shownLevel(cs)).toBe('B2');
    expect(ix.lessons.every((l) => lessonOpen(ix, cs, l))).toBe(true);
    expect(ix.units.every((u) => unitOpen(ix, cs, u) && testOpen(ix, cs, u))).toBe(true);
    expect(nextStep(ix, cs)).toEqual({ type: 'soon', level: 'A2' });
  });

  it('un vrai débutant commence à zéro, y compris par l’alphabet en arabe', () => {
    const { ix, r } = run('ar', 0, null, 2);
    const cs = applyPlacement(ix, emptyCourse(T0), r, T0, seeded(1));
    expect(nextStep(ix, cs)).toMatchObject({ type: 'lesson', lesson: { id: 'A1.u00l1' } });
    expect(shownLevel(cs)).toBe('A0');
  });
});

describe('deux téléphones', () => {
  const ix = index('es');
  const base = (): AppState => ({ ...emptyState(), lang: 'es', langAt: T0, courses: { es: emptyCourse(T0) } });
  const phone = (from: AppState, device: string, steps: number, at: number, wrong: number) => {
    let s = from;
    for (let i = 0; i < steps; i++) {
      const step = nextStep(ix, s.courses.es!);
      if (step.type !== 'lesson') break;
      s = addTime({ ...s, courses: { ...s.courses, es: playLesson(ix, s.courses.es!, step.lesson.id, at + i * 1000, wrong) } }, device, 300, at);
    }
    return s;
  };
  it('réunit les deux progressions, dans un sens comme dans l’autre, sans rien perdre', () => {
    const start = phone(base(), 'a', 2, T0, 0);
    const a = phone(start, 'a', 2, T0 + DAY, 1);
    const b = phone(start, 'b', 1, T0 + 2 * DAY, 0);
    const ab = merge(a, b);
    expect(merge(b, a)).toEqual(ab);
    expect(merge(ab, a)).toEqual(ab);
    expect(merge(ab, ab)).toEqual(ab);
    expect(merge(merge(start, a), b)).toEqual(merge(start, merge(a, b)));
    const done = (s: AppState) => Object.values(s.courses.es!.lessons).filter((l) => l.st === 'done').length;
    expect(done(ab)).toBe(4);
    expect(Object.keys(ab.activity).length).toBe(3);
    expect(Object.keys(ab.courses.es!.cards).length).toBeGreaterThanOrEqual(Object.keys(a.courses.es!.cards).length);
  });
  it('un état vide ne change rien', () => {
    const a = phone(base(), 'a', 1, T0, 0);
    expect(merge(a, emptyState()).courses).toEqual(a.courses);
    expect(merge(a, emptyState()).lang).toBe('es');
  });
});

describe('régularité et résumé', () => {
  it('compte les jours d’affilée sans punir la journée en cours', () => {
    let s = emptyState();
    const noon = new Date(2026, 11, 23, 12).getTime();
    for (const d of [3, 2, 1]) s = addTime(s, 'x', 600, noon - d * DAY);
    expect(streak(s, noon)).toBe(3);
    s = addTime(s, 'x', 60, noon);
    expect(streak(s, noon)).toBe(4);
    expect(streak(s, noon + 2 * DAY)).toBe(0);
    expect(dayKey(noon)).toBe('2026-12-23');
  });
  it('le résumé partagé avec les amis ne contient que l’avancée', () => {
    const ix = index('fr');
    const s: AppState = { ...emptyState(), lang: 'fr', courses: { fr: playLesson(ix, emptyCourse(T0), 'A1.u01l1', T0) } };
    const sum = summarize(s, T0);
    expect(sum.courses).toEqual([{ lang: 'fr', level: 'A0', lessons: 1, words: expect.any(Number) }]);
    expect(Object.keys(sum).sort()).toEqual(['courses', 'streak', 'week']);
  });
});
