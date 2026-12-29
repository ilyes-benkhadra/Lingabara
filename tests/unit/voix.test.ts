// Chaque texte que l'app peut lire à voix haute a sa voix dans les paquets livrés ou à télécharger.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { baseOf, clipHash, LEVEL_IDS, meaningClip, type LevelId } from '../../src/content/types';
import { grammarQuestion, grammarQuestions, wordKinds, wordQuestion } from '../../src/engine/questions';
import { seeded } from '../../src/engine/random';
import { plain, spokenForm, spokenMeaning } from '../../src/engine/text';
import { LANGS, LEVELS, wholeIndex } from './load';

const root = path.resolve(import.meta.dirname, '../..');
const generated = path.join(root, 'src/content/generated');
interface Pack { level: LevelId; size: number; bundled?: string; file?: string; md5?: string }

/** Les paquets d'une langue, lus dans le fichier généré : vitest ne sait pas ouvrir les `require` de l'app. */
const packsOf = (lang: string): Pack[] =>
  [...fs.readFileSync(path.join(generated, 'audio.ts'), 'utf8').matchAll(/lang: '(\w+)', level: '(\w+)', size: (\d+), (?:module: require\('([^']+)'\)|file: '([^']+)', md5: '(\w+)')/g)]
    .filter((m) => m[1] === lang)
    .map(([, , level, size, bundled, file, md5]) => ({ level: level as LevelId, size: Number(size), bundled, file, md5 }));
/** Un paquet à télécharger n'est pas dans le dépôt : il n'est relu que sur l'ordinateur qui vient de le fabriquer. */
const read = (p: Pack) => {
  const f = p.bundled ? path.join(generated, p.bundled) : path.join(root, 'build/voix', p.level.toLowerCase(), p.file!);
  return fs.existsSync(f) ? fs.readFileSync(f) : null;
};

describe.skipIf(!fs.existsSync(path.join(root, 'assets/audio/a1')))('voix', () => {
  test.each(LANGS)('%s : chaque niveau a toutes ses voix, avec celles du A1', (lang) => {
    const clips = JSON.parse(fs.readFileSync(path.join(generated, `audio.${lang}.json`), 'utf8')) as Record<string, number[]>;
    const packs = packsOf(lang);
    const ix = wholeIndex(lang);
    const rng = seeded(1);
    const spoken = new Map(LEVELS.map((l) => [l, new Set<string>()]));
    for (const l of ix.lessons) {
      const say = spoken.get(l.level)!;
      for (const w of l.lesson.words) {
        say.add(w.say ?? w.t).add(plain(w.s)).add(meaningClip(baseOf(lang), spokenMeaning(w)));
        if (w.n && spokenForm(w.n)) say.add(spokenForm(w.n));
        for (const k of wordKinds(w)) {
          const q = wordQuestion(ix, w, k, rng);
          if (q.audio) say.add(q.audio);
          say.add(q.solution.say ?? plain(q.solution.t));
        }
      }
      for (const e of [...l.lesson.grammar.ex, ...l.lesson.grammar.recap]) say.add(plain(e.s));
      for (const r of grammarQuestions(l)) {
        const q = grammarQuestion(ix, l, r, rng);
        if (q.audio) say.add(q.audio);
        say.add(plain(q.solution.t));
      }
    }
    const levelsWith = (t: string) => { const c = clips[clipHash(t)] ?? []; return c.filter((_, i) => i % 3 === 0).map((p) => packs[p].level); };
    for (const [level, texts] of spoken) expect([...texts].filter((t) => !levelsWith(t).some((x) => x === 'A1' || x === level)), level).toEqual([]);
  });

  test.each(LANGS)('%s : chaque extrait tombe dans un paquet et commence comme un mp3', (lang) => {
    const clips = JSON.parse(fs.readFileSync(path.join(generated, `audio.${lang}.json`), 'utf8')) as Record<string, number[]>;
    const packs = packsOf(lang);
    const data = packs.map(read);
    const broken: string[] = [];
    packs.forEach((p, i) => {
      if (p.bundled ? data[i]?.length !== p.size : !!data[i] && crypto.createHash('md5').update(data[i]!).digest('hex') !== p.md5) broken.push(p.bundled ?? p.file!);
    });
    for (const c of Object.values(clips)) {
      for (let i = 0; i < c.length; i += 3) {
        const [p, start, length] = c.slice(i, i + 3);
        const b = data[p]?.subarray(start, start + 3);
        const mp3 = !b || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || b.toString() === 'ID3';
        if (start + length > packs[p].size || length <= 1000 || !mp3) broken.push(`${p} ${start} ${length}`);
      }
    }
    expect(broken).toEqual([]);
  });

  test('le A1 est dans l\'app, les autres niveaux se téléchargent, avec un nom qui change si une voix change', () => {
    for (const lang of LANGS) {
      const packs = packsOf(lang);
      expect(packs.filter((p) => p.level === 'A1').length).toBeGreaterThan(11);
      for (const p of packs) {
        expect(!!p.bundled).toBe(p.level === LEVEL_IDS[0]);
        if (p.file) expect(p.file).toContain(p.md5!.slice(0, 10));
      }
    }
  });
});
