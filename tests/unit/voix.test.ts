// Chaque texte que l'app peut lire à voix haute a sa voix dans les paquets livrés.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { baseOf, clipHash, meaningClip } from '../../src/content/types';
import { grammarQuestion, grammarQuestions, wordKinds, wordQuestion } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { plain, spokenForm, spokenMeaning } from '../../src/engine/text';
import { LANGS, LEVELS, wholeIndex } from './load';

const root = path.resolve(import.meta.dirname, '../..');
const packs = path.join(root, 'assets/audio');

describe.skipIf(!fs.existsSync(packs))('voix', () => {
  test.each(LANGS)('%s', (lang) => {
    const clips = JSON.parse(fs.readFileSync(path.join(root, `src/content/generated/audio.${lang}.json`), 'utf8')) as Record<string, [number, number, number]>;
    const ix = wholeIndex(lang);
    const rng = seeded(1);
    const spoken = new Set<string>();
    for (const l of ix.lessons) {
      for (const w of l.lesson.words) {
        spoken.add(w.say ?? w.t).add(plain(w.s)).add(meaningClip(baseOf(lang), spokenMeaning(w)));
        if (w.n && spokenForm(w.n)) spoken.add(spokenForm(w.n));
        for (const k of wordKinds(w)) {
          const q = wordQuestion(ix, w, k, rng);
          if (q.audio) spoken.add(q.audio);
          spoken.add(q.solution.say ?? plain(q.solution.t));
        }
      }
      for (const e of [...l.lesson.grammar.ex, ...l.lesson.grammar.recap]) spoken.add(plain(e.s));
      for (const r of grammarQuestions(l)) {
        const q = grammarQuestion(ix, l, r, rng);
        if (q.audio) spoken.add(q.audio);
        spoken.add(plain(q.solution.t));
      }
    }
    expect([...spoken].filter((t) => !clips[clipHash(t)])).toEqual([]);
    // Chaque extrait tombe bien dans un paquet et commence comme un mp3.
    const files = LEVELS.flatMap((level) => {
      const dir = path.join(packs, level.toLowerCase(), lang);
      return fs.readdirSync(dir).sort().map((f) => fs.readFileSync(path.join(dir, f)));
    });
    const broken: string[] = [];
    for (const [p, start, length] of Object.values(clips)) {
      const b = files[p].subarray(start, start + length);
      const mp3 = (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || b.subarray(0, 3).toString() === 'ID3';
      if (b.length !== length || length <= 1000 || !mp3) broken.push(`${p} ${start} ${length}`);
    }
    expect(broken).toEqual([]);
  });
});
