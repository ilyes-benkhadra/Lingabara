// Transforme content/ (texte) en données pour l'app : npx tsx scripts/build-content.ts
// Un nouveau niveau = un nouveau dossier content/<niveau>/. Rien d'autre à changer dans l'app.
import fs from 'node:fs';
import path from 'node:path';
import { LANGS, buildCourse, clipKey, clipsOf, takeErrors, type Lang } from './parse';
import { LEVEL_IDS, clipHash, type LevelId, type PlannedLevel, type PlacementBank } from '../src/content/types';

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const repo = path.resolve(import.meta.dirname, '..');
const root = path.resolve(arg('content', path.join(repo, 'content')));
const out = path.resolve(arg('out', path.join(repo, 'src/content/generated')));
const packsDir = path.resolve(arg('packs', path.join(repo, 'assets/audio')));
const audioDir = path.resolve(arg('audio', path.join(repo, 'build/audio')));
const allowMissing = process.argv.includes('--sans-voix');

const problems: string[] = [];

export function readProgramme(file: string): PlannedLevel[] {
  const levels: PlannedLevel[] = [];
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue;
    const c = l.replace(/^#\s*/, '').split('|').map((x) => x.trim());
    if (l.startsWith('#')) levels.push({ id: c[0] as LevelId, lessons: Number(c[1]), goal: { fr: c[2], en: c[3] }, units: [] });
    else levels[levels.length - 1].units.push({ fr: c[0], en: c[1] });
  }
  return levels;
}

export function readPlacement(file: string): PlacementBank {
  const bank: PlacementBank = {};
  let cur: LevelId | null = null;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith('## ')) { cur = l.slice(3) as LevelId; bank[cur] = []; continue; }
    const [q, o] = l.split(' > ');
    bank[cur!]!.push({ q, o: o.split(' / ') });
  }
  return bank;
}

fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) fs.rmSync(path.join(out, f));

const programme = readProgramme(path.join(root, 'programme.txt'));
const levels = LEVEL_IDS.filter((l) => fs.existsSync(path.join(root, l.toLowerCase(), 'vocab')));

const courseLines: string[] = [];
const placementLines: string[] = [];
const audioLines: string[] = [];
let totalBytes = 0;
let missing = 0;

for (const lang of LANGS) {
  const packs: { id: string; rel: string }[] = [];
  const clips: Record<string, [number, number, number]> = {};
  const byHash = new Map<string, string>();
  const inner: string[] = [];
  for (const level of levels) {
    const course = buildCourse(root, level, lang as Lang);
    problems.push(...takeErrors());
    const count = course.units.filter((u) => u.id !== 'u00').reduce((n, u) => n + u.lessons.length, 0);
    const want = programme.find((p) => p.id === level)!.lessons;
    if (count !== want) problems.push(`${lang} ${level} : ${count} leçons, ${want} prévues`);
    for (const u of course.units) {
      if (!u.goal) problems.push(`${lang} ${level} ${u.id} : objectif manquant`);
      for (const l of u.lessons) if (l.words.length < 8) problems.push(`${lang} ${level} ${l.id} : ${l.words.length} mots seulement`);
    }
    fs.writeFileSync(path.join(out, `${level.toLowerCase()}.${lang}.json`), JSON.stringify(course));
    inner.push(`${level}: () => require('./${level.toLowerCase()}.${lang}.json')`);

    for (const u of course.units) {
      const chunks: Buffer[] = [];
      let pos = 0;
      const rel = `${level.toLowerCase()}/${lang}/${u.id}.pack`;
      for (const l of u.lessons) {
        for (const c of clipsOf(lang as Lang, l)) {
          const h = clipHash(c.text);
          if (byHash.has(h)) {
            if (byHash.get(h) !== c.text) throw new Error(`collision de clé : ${c.text}`);
            continue;
          }
          const file = path.join(audioDir, lang, `${clipKey(lang, c.text)}.mp3`);
          if (!fs.existsSync(file)) { missing++; continue; }
          byHash.set(h, c.text);
          const buf = fs.readFileSync(file);
          chunks.push(buf);
          clips[h] = [packs.length, pos, buf.length];
          pos += buf.length;
        }
      }
      if (!pos) continue;
      const file = path.join(packsDir, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const data = Buffer.concat(chunks);
      if (!fs.existsSync(file) || !fs.readFileSync(file).equals(data)) fs.writeFileSync(file, data);
      packs.push({ id: `${level.toLowerCase()}-${lang}-${u.id}`, rel });
      totalBytes += pos;
    }
  }
  courseLines.push(`  ${lang}: { ${inner.join(', ')} },`);
  fs.writeFileSync(path.join(out, `placement.${lang}.json`), JSON.stringify(readPlacement(path.join(root, 'placement', `${lang}.txt`))));
  placementLines.push(`  ${lang}: () => require('./placement.${lang}.json'),`);
  fs.writeFileSync(path.join(out, `audio.${lang}.json`), JSON.stringify(clips));
  const up = path.relative(out, packsDir).split(path.sep).join('/');
  audioLines.push(`  ${lang}: {\n    clips: () => require('./audio.${lang}.json'),\n    packs: [${packs.map((p) => `\n      { id: '${p.id}', module: require('${up}/${p.rel}') },`).join('')}\n    ],\n  },`);
}

fs.writeFileSync(path.join(out, 'programme.json'), JSON.stringify(programme));
fs.writeFileSync(path.join(out, 'index.ts'), `// Fichier généré par scripts/build-content.ts. Ne pas modifier à la main.
import type { Course, Lang, LevelId, PlacementBank, PlannedLevel } from '../types';

export const COURSES: Record<Lang, Partial<Record<LevelId, () => Course>>> = {
${courseLines.join('\n')}
};

export const PLACEMENT: Record<Lang, () => PlacementBank> = {
${placementLines.join('\n')}
};

export const PROGRAMME: PlannedLevel[] = require('./programme.json');
`);
fs.writeFileSync(path.join(out, 'audio.ts'), `// Fichier généré par scripts/build-content.ts. Ne pas modifier à la main.
import type { Lang } from '../types';

export const AUDIO: Record<Lang, { clips: () => Record<string, [number, number, number]>; packs: { id: string; module: number }[] }> = {
${audioLines.join('\n')}
};
`);

if (missing && !allowMissing) problems.push(`${missing} sons manquants (lancer tools/voix.py, ou ajouter --sans-voix)`);
console.log(`${levels.join(', ')} · ${LANGS.length} langues · ${(totalBytes / 1e6).toFixed(1)} Mo de voix · ${missing} sons manquants`);
if (problems.length) {
  console.error(problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
