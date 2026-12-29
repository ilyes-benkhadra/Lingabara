// Liste des sons à générer, tous niveaux écrits confondus : npx tsx scripts/clips.ts [langue …]
// Les langues demandées sont celles des cours ; les traductions, elles, sont dites dans la langue des explications.
import fs from 'node:fs';
import { LANGS, buildCourse, clipsOf, takeErrors, type Lang } from './parse';
import { LEVEL_IDS } from '../src/content/types';
const wanted = process.argv.slice(2);
const seen = new Set<string>();
const out: object[] = [];
for (const lang of LANGS.filter((l) => !wanted.length || wanted.includes(l)) as Lang[]) {
  for (const level of LEVEL_IDS.map((l) => l.toLowerCase())) {
    if (!fs.existsSync(`content/${level}/grammar/${lang}.txt`)) continue;
    const c = buildCourse('content', level, lang);
    for (const u of c.units) for (const l of u.lessons) for (const { hash, ...k } of clipsOf(lang, l)) {
      if (seen.has(k.key)) continue; // une traduction est souvent aussi un mot du cours de cette langue
      seen.add(k.key);
      out.push({ level, lesson: l.id, ...k });
    }
  }
}
const e = takeErrors();
if (e.length) console.error(e.slice(0, 40).join('\n'), `\n${e.length} remarques`);
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/clips.json', JSON.stringify(out));
console.error(out.length, 'sons');
