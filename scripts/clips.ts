// List of the sounds to generate: tsx scripts/clips.ts > build/clips.json
import fs from 'node:fs';
import { LANGS, buildCourse, clipsOf, takeErrors } from './parse';
const out: any[] = [];
for (const lang of LANGS) {
  const c = buildCourse('content', 'a1', lang);
  for (const u of c.units) for (const l of u.lessons) for (const k of clipsOf(lang, l)) out.push({ lang, lesson: l.id, ...k });
}
const e = takeErrors();
if (e.length) console.error(e.slice(0, 40).join('\n'), `\n${e.length} remarques`);
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/clips.json', JSON.stringify(out));
console.error(out.length, 'sons');
