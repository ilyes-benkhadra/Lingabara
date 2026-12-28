// Liste des sons à générer : tsx scripts/clips.ts > build/clips.json
import fs from 'node:fs';
import { LANGS, buildCourse, clipsOf, takeErrors } from './parse';
const out: object[] = [];
const seen = new Set<string>();
for (const lang of LANGS) {
  const c = buildCourse('content', 'a1', lang);
  for (const u of c.units) for (const l of u.lessons) for (const { hash, ...k } of clipsOf(lang, l)) {
    if (seen.has(k.key)) continue; // une traduction est souvent aussi un mot du cours de cette langue
    seen.add(k.key);
    out.push({ lesson: l.id, ...k });
  }
}
const e = takeErrors();
if (e.length) console.error(e.slice(0, 40).join('\n'), `\n${e.length} remarques`);
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/clips.json', JSON.stringify(out));
console.error(out.length, 'sons');
