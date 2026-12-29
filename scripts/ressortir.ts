// Ressort les voix livrées (assets/audio) vers build/audio, un mp3 par texte : npx tsx scripts/ressortir.ts
// À lancer avant tools/voix.py et tools/volume.py dans un dossier neuf : ainsi rien de ce qui existe n'est refait.
import fs from 'node:fs';
import path from 'node:path';
import { LANGS, buildCourse, clipsOf, takeErrors } from './parse';
import { LEVEL_IDS } from '../src/content/types';

const repo = path.resolve(import.meta.dirname, '..');
const json = (f: string) => JSON.parse(fs.readFileSync(path.join(repo, 'src/content/generated', f), 'utf8'));
let out = 0;
let absent = 0;
for (const lang of LANGS) {
  const clips = json(`audio.${lang}.json`) as Record<string, [number, number, number]>;
  const packs = LEVEL_IDS.map((l) => path.join(repo, 'assets/audio', l.toLowerCase(), lang)).filter((d) => fs.existsSync(d))
    .flatMap((d) => fs.readdirSync(d).sort().map((f) => fs.readFileSync(path.join(d, f))));
  for (const level of LEVEL_IDS.filter((l) => fs.existsSync(path.join(repo, 'content', l.toLowerCase(), 'vocab')))) {
    for (const c of buildCourse(path.join(repo, 'content'), level, lang).units.flatMap((u) => u.lessons).flatMap((l) => clipsOf(lang, l))) {
      const file = path.join(repo, 'build/audio', c.lang, `${c.key}.mp3`);
      const at = clips[c.hash];
      if (!at) { absent++; continue; }
      if (fs.existsSync(file)) continue;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, packs[at[0]].subarray(at[1], at[1] + at[2]));
      out++;
    }
  }
}
takeErrors();
console.log(`${out} sons ressortis, ${absent} textes sans voix`);
