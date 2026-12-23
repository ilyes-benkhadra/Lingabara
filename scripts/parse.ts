// Lecture des fichiers de contenu (content/<niveau>/...). Voir content/LISEZMOI.md pour le format.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const LANGS = ['fr', 'es', 'it', 'de', 'en', 'ar'] as const;
export type Lang = (typeof LANGS)[number];
export const baseOf = (l: Lang): 'fr' | 'en' => (l === 'fr' ? 'en' : 'fr');

export interface Word {
  id: string; t: string; a?: string[]; g: string; n?: string; s: string; sg: string; letter?: 1; say?: string;
}
export interface GQuestion { q: string; o: string[]; a?: string[]; c?: string; g: string }
export interface Grammar {
  title: string; text: string[]; table?: string[][]; warn?: string; ex: { s: string; g: string }[]; q: GQuestion[];
}
export interface Lesson { id: string; title: string; words: Word[]; grammar: Grammar }
export interface Unit { id: string; goal: string; lessons: Lesson[] }
export interface Course { level: string; lang: Lang; units: Unit[] }

const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g;
export const stripHarakat = (s: string) => s.replace(HARAKAT, '');
export const plain = (s: string) => s.replace(/\*/g, '');
export const clipKey = (lang: string, text: string) =>
  createHash('sha1').update(lang + '|' + text).digest('hex').slice(0, 12);

const errors: string[] = [];
export const fail = (m: string) => { errors.push(m); };
export const takeErrors = () => errors.splice(0);

interface Cell { main: string; alts: string[]; gloss?: string; note?: string; say?: string; skip: boolean }

function cell(raw: string): Cell {
  let s = raw.trim();
  const skip = s.startsWith('!');
  if (skip) s = s.slice(1);
  const note = s.match(/\[([^\]]*)\]/)?.[1];
  const gloss = s.match(/\{([^}]*)\}/)?.[1];
  const say = s.match(/<([^>]*)>/)?.[1]; // ce que dit la voix, si ce n'est pas le texte (nom d'une lettre)
  s = s.replace(/\[[^\]]*\]/, '').replace(/\{[^}]*\}/, '').replace(/<[^>]*>/, '').trim();
  const [main, ...alts] = s.split('~').map((x) => x.trim());
  return { main, alts, gloss, note: note?.replace(/~/g, ', '), say, skip };
}

/** Un nom arabe cité avec l'article se lit sans sa voyelle finale (forme de pause). */
const pause = (s: string) => {
  const definite = /^(الْ|الِ|ال)/.test(s) || / (الْ|الِ|ال)[^ ]*$/.test(s);
  return definite ? s.replace(/[\u064E\u064F\u0650]?(\u0651?)[\u064E\u064F\u0650]?$/, '$1') : s;
};

const slug = (s: string) => s.toLowerCase().replace(/^(the|a) /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function readVocabFile(file: string) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
  const [goalFr, goalEn] = lines[0].replace(/^#\s*/, '').split('|').map((x) => x.trim());
  const lessons: { fr: string; en: string; rows: { words: string[]; sents: string[]; letter: boolean }[] }[] = [];
  let i = 1;
  while (i < lines.length) {
    if (lines[i].startsWith('## ')) {
      const [fr, en] = lines[i].slice(3).split('|').map((x) => x.trim());
      lessons.push({ fr, en, rows: [] });
      i++;
      continue;
    }
    const letter = lines[i].startsWith('@');
    const words = lines[i].replace(/^@/, '').split('|').map((x) => x.trim());
    const sents = (lines[i + 1] ?? '').split('|').map((x) => x.trim());
    if (words.length !== sents.length) fail(`${path.basename(file)}: colonnes différentes près de « ${lines[i].slice(0, 60)} »`);
    lessons[lessons.length - 1].rows.push({ words, sents, letter });
    i += 2;
  }
  return { goalFr, goalEn, lessons };
}

function readGrammar(file: string): Grammar[] {
  const out: Grammar[] = [];
  const name = path.basename(file);
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue;
    if (l.startsWith('## ')) { out.push({ title: l.slice(3).trim(), text: [], ex: [], q: [] }); continue; }
    const g = out[out.length - 1];
    if (!g) { fail(`${name}: ligne avant le premier titre`); continue; }
    if (l.startsWith('T|')) (g.table ??= []).push(l.slice(2).split('|').map((x) => x.trim()));
    else if (l.startsWith('! ')) g.warn = l.slice(2);
    else if (l.startsWith('E ')) {
      const [s, t] = l.slice(2).split(' = ').map((x) => x.trim());
      if (!t) fail(`${name}: exemple sans traduction « ${l} »`);
      g.ex.push({ s, g: t });
    } else if (l.startsWith('Q ')) {
      const [left, opts] = l.slice(2).split(' > ');
      if (!opts) { fail(`${name}: question sans options « ${l} »`); continue; }
      const [q0, tr] = left.split(' = ').map((x) => x.trim());
      const cue = q0.match(/\[([^\]]*)\]/)?.[1];
      const q = q0.replace(/\s*\[[^\]]*\]/, '');
      const all = opts.split(' / ').map((x) => x.trim());
      const [right, ...alts] = all[0].split('~').map((x) => x.trim());
      const o = [right, ...all.slice(1)];
      if (!tr) fail(`${name}: question sans traduction « ${l} »`);
      if (!q.includes('___')) fail(`${name}: question sans trou « ${l} »`);
      if (new Set(o).size !== o.length || o.length < 3) fail(`${name}: options en double ou trop peu « ${l} »`);
      if (o.slice(1).some((x) => alts.includes(x))) fail(`${name}: une option fausse est aussi acceptée « ${l} »`);
      g.q.push({ q, o, g: tr, ...(cue ? { c: cue } : {}), ...(alts.length ? { a: alts } : {}) });
    } else g.text.push(l);
  }
  return out;
}

export function buildCourse(root: string, level: string, lang: Lang): Course {
  const base = baseOf(lang);
  const col = LANGS.indexOf(lang);
  const baseCol = LANGS.indexOf(base);
  const dir = path.join(root, level.toLowerCase());
  const vdir = path.join(dir, 'vocab');
  const files = fs.readdirSync(vdir).filter((f) => /^u\d+\.txt$/.test(f)).sort();
  const own = path.join(dir, 'vocab', `${lang}`);
  const units: Unit[] = [];
  const ids = new Set<string>();
  const sources = [
    ...(fs.existsSync(own) ? fs.readdirSync(own).sort().map((f) => ({ f: path.join(own, f), own: true })) : []),
    ...files.map((f) => ({ f: path.join(vdir, f), own: false })),
  ];
  for (const { f, own: isOwn } of sources) {
    const uid = path.basename(f, '.txt');
    const v = readVocabFile(f);
    units.push({
      id: uid,
      goal: base === 'fr' ? v.goalFr : v.goalEn,
      lessons: v.lessons.map((l, li) => {
        const words: Word[] = [];
        for (const row of l.rows) {
          // Fichier propre à une langue : deux colonnes seulement (langue cible | langue de base).
          const c = cell(row.words[isOwn ? 0 : col]);
          const b = cell(row.words[isOwn ? 1 : baseCol]);
          const sc = row.sents[isOwn ? 0 : col] ?? '';
          const bc = row.sents[isOwn ? 1 : baseCol] ?? '';
          if (c.skip) continue;
          const over = sc.match(/\{([^}]*)\}/)?.[1];
          const s = sc.replace(/\{[^}]*\}/, '').trim();
          const sg = (over ?? bc.replace(/\{[^}]*\}/, '')).trim();
          const g = lang !== 'fr' && lang !== 'en' && c.gloss ? c.gloss : b.gloss ?? b.main;
          const en = isOwn ? b.main : cell(row.words[4]).gloss ?? cell(row.words[4]).main;
          let id = `${level.toLowerCase()}.${slug(en) || clipKey(lang, c.main)}`;
          if (ids.has(id)) { id += `.${uid}`; if (ids.has(id)) fail(`${lang} ${uid}: mot en double ${id}`); }
          ids.add(id);
          if ((s.match(/\*/g) ?? []).length !== 2) fail(`${lang} ${uid}: phrase mal marquée « ${s} »`);
          if (!g || !sg) fail(`${lang} ${uid}: traduction manquante pour ${c.main}`);
          words.push({
            id, t: lang === 'ar' ? pause(c.main) : c.main, g, s, sg,
            ...(c.alts.length ? { a: c.alts.map((x) => (lang === 'ar' ? pause(x) : x)) } : {}),
            ...(c.note ? { n: c.note } : {}),
            ...(row.letter ? { letter: 1 as const } : {}),
            ...(c.say ? { say: c.say } : {}),
          });
        }
        return { id: `${uid}l${li + 1}`, title: base === 'fr' ? l.fr : l.en, words, grammar: null as unknown as Grammar };
      }),
    });
  }
  const gfile = path.join(dir, 'grammar', `${lang}.txt`);
  const gs = fs.existsSync(gfile) ? readGrammar(gfile) : [];
  const lessons = units.flatMap((u) => u.lessons);
  if (gs.length !== lessons.length) fail(`${lang}: ${gs.length} points de grammaire pour ${lessons.length} leçons`);
  lessons.forEach((l, i) => { l.grammar = gs[i]; });
  return { level: level.toUpperCase(), lang, units };
}

/** Tous les textes à lire à voix haute dans une leçon : mots, formes utiles, phrases d'exemple. */
export function clipsOf(lang: Lang, l: Lesson): { key: string; text: string; kind: 'word' | 'note' | 'sentence' }[] {
  const seen = new Map<string, { key: string; text: string; kind: 'word' | 'note' | 'sentence' }>();
  const add = (text: string, kind: 'word' | 'note' | 'sentence') => {
    const t = plain(text).trim();
    const key = clipKey(lang, t);
    if (!seen.has(key)) seen.set(key, { key, text: t, kind });
  };
  for (const w of l.words) { add(w.say ?? w.t, 'word'); if (w.n) add(w.n, 'note'); add(w.s, 'sentence'); }
  for (const e of l.grammar?.ex ?? []) add(e.s, 'sentence');
  return [...seen.values()];
}
