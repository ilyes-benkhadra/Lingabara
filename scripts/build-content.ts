// Transforme content/ (texte) en données pour l'app : npx tsx scripts/build-content.ts
// Un nouveau niveau = un nouveau dossier content/<niveau>/. Rien d'autre à changer dans l'app.
//
// Les voix du premier niveau vont dans l'app (assets/audio). Celles des autres niveaux vont dans build/voix, hors du dépôt :
// l'app les télécharge depuis GitHub, où scripts/voix.ts les dépose.
import crypto from 'node:crypto';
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
const hostedDir = path.resolve(arg('voix', path.join(repo, 'build/voix')));
const audioDir = path.resolve(arg('audio', path.join(repo, 'build/audio')));
const allowMissing = process.argv.includes('--sans-voix');

/** Le niveau dont les voix sont dans l'app, pour commencer sans internet. */
const BUNDLED: LevelId = 'A1';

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
const hostedNow = new Set<string>();
const levels = LEVEL_IDS.filter((l) => fs.existsSync(path.join(root, l.toLowerCase(), 'vocab')));

const courseLines: string[] = [];
const placementLines: string[] = [];
const audioLines: string[] = [];
let totalBytes = 0;
let missing = 0;

for (const lang of LANGS) {
  const packs: { id: string; level: LevelId; size: number; at: string }[] = [];
  /** Où trouver chaque voix : [paquet, début, longueur], une fois par niveau qui en a besoin, pour qu'un niveau se suffise avec le premier. */
  const clips: Record<string, number[]> = {};
  const byHash = new Map<string, string>();
  const bundled = new Set<string>();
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

    const here = new Set(bundled);
    for (const u of course.units) {
      const chunks: Buffer[] = [];
      let pos = 0;
      for (const l of u.lessons) {
        for (const c of clipsOf(lang as Lang, l)) {
          const h = clipHash(c.text);
          if ((byHash.get(h) ?? c.text) !== c.text) throw new Error(`collision de clé : ${c.text}`);
          if (here.has(h)) continue;
          const file = path.join(audioDir, lang, `${clipKey(lang, c.text)}.mp3`);
          if (!fs.existsSync(file)) { missing++; continue; }
          byHash.set(h, c.text);
          here.add(h);
          if (level === BUNDLED) bundled.add(h);
          const buf = fs.readFileSync(file);
          chunks.push(buf);
          (clips[h] ??= []).push(packs.length, pos, buf.length);
          pos += buf.length;
        }
      }
      if (!pos) continue;
      const data = Buffer.concat(chunks);
      const md5 = crypto.createHash('md5').update(data).digest('hex');
      const folder = level.toLowerCase();
      // Le nom d'un paquet hébergé change avec son contenu : une app déjà installée retrouve toujours les siens.
      const rel = level === BUNDLED ? `${folder}/${lang}/${u.id}.pack` : `${folder}/${lang}-${u.id}-${md5.slice(0, 10)}.pack`;
      const file = path.join(level === BUNDLED ? packsDir : hostedDir, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (!fs.existsSync(file) || !fs.readFileSync(file).equals(data)) fs.writeFileSync(file, data);
      if (level !== BUNDLED) hostedNow.add(file);
      const up = path.relative(out, packsDir).split(path.sep).join('/');
      packs.push({ id: `${folder}-${lang}-${u.id}`, level, size: pos, at: level === BUNDLED ? `module: require('${up}/${rel}')` : `file: '${path.basename(rel)}', md5: '${md5}'` });
      totalBytes += pos;
    }
  }
  courseLines.push(`  ${lang}: { ${inner.join(', ')} },`);
  fs.writeFileSync(path.join(out, `placement.${lang}.json`), JSON.stringify(readPlacement(path.join(root, 'placement', `${lang}.txt`))));
  placementLines.push(`  ${lang}: () => require('./placement.${lang}.json'),`);
  fs.writeFileSync(path.join(out, `audio.${lang}.json`), JSON.stringify(clips));
  audioLines.push(`  ${lang}: {\n    clips: () => require('./audio.${lang}.json'),\n    packs: [${packs.map((p) => `\n      { id: '${p.id}', lang: '${lang}', level: '${p.level}', size: ${p.size}, ${p.at} },`).join('')}\n    ],\n  },`);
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
import type { Lang, VoicePack } from '../types';

export const AUDIO: Record<Lang, { clips: () => Record<string, number[]>; packs: VoicePack[] }> = {
${audioLines.join('\n')}
};
`);

if (!missing) {
  for (const level of fs.existsSync(hostedDir) ? fs.readdirSync(hostedDir) : []) {
    for (const f of fs.readdirSync(path.join(hostedDir, level))) if (!hostedNow.has(path.join(hostedDir, level, f))) fs.rmSync(path.join(hostedDir, level, f));
  }
}
if (missing && !allowMissing) problems.push(`${missing} sons manquants (voix déjà faites : npx tsx scripts/voix.ts reprendre ; nouvelles : tools/voix.py ; sans voix : --sans-voix)`);
console.log(`${levels.join(', ')} · ${LANGS.length} langues · ${(totalBytes / 1e6).toFixed(1)} Mo de voix · ${missing} sons manquants`);
if (problems.length) {
  console.error(problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
