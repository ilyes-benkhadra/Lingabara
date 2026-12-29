// Lecture des fichiers de contenu (content/<niveau>/...). Voir content/LISEZMOI.md pour le format.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

import { LANGS, LEVEL_IDS, baseOf, clipHash, meaningClip, type Lang, type Word, type Grammar, type Lesson, type Unit, type Course, type LevelId } from '../src/content/types';
import { fill, norm, splitArticle, splitMarked, spokenForm, spokenMeaning, tokens } from '../src/engine/text';
export { LANGS, baseOf };
export type { Lang, Word, Grammar, Lesson, Unit, Course };

const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g;
export const stripHarakat = (s: string) => s.replace(HARAKAT, '');
export const plain = (s: string) => s.replace(/\*/g, '');
export const clipKey = (lang: string, text: string) =>
  createHash('sha1').update(lang + '|' + text).digest('hex').slice(0, 12);

/** Les niveaux finis : un niveau sans récap de grammaire est encore en chantier, l'app l'affiche « à venir ». */
export const writtenLevels = (root: string): LevelId[] =>
  LEVEL_IDS.filter((l) => ['vocab', 'recap'].every((d) => fs.existsSync(path.join(root, l.toLowerCase(), d))));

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

/**
 * Phrase d'exemple sans sa traduction. « *mot~autre* » : « autre » est juste aussi à cette place.
 * « *mot~autre~!* » : seulement ceux-là, les synonymes du mot ne vont pas dans cette phrase.
 * « *mer~=mère* » : « mère » s'entend pareil et donne une autre phrase possible, juste à la dictée seulement.
 */
function marked(raw: string): { s: string; others: string[]; same: string[]; only: boolean } {
  let others: string[] = [];
  const s = raw.replace(/\{[^}]*\}/, '').replace(/\*([^*]*)\*/, (_, m: string) => {
    const [main, ...alts] = m.split('~').map((x) => x.trim());
    others = alts;
    return `*${main}*`;
  });
  return {
    s: s.trim(), only: others.includes('!'),
    others: others.filter((x) => x !== '!' && !x.startsWith('=')), same: others.filter((x) => x.startsWith('=')).map((x) => x.slice(1).trim()),
  };
}

/** Les synonymes d'un mot sont justes dans sa phrase s'il y est écrit à la même forme. */
function sameFormSynonyms(lang: Lang, word: string, synonyms: string[], inSentence: string): string[] {
  const m = norm(lang, inSentence);
  if (m === norm(lang, word)) return synonyms;
  const [article, bare] = splitArticle(lang, word);
  if (!article || m !== bare) return [];
  return synonyms.map((x) => splitArticle(lang, x)).filter(([a]) => a === article).map(([, x]) => x);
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
    if (l.startsWith('## ')) { out.push({ title: l.slice(3).trim(), recap: [], text: [], ex: [], q: [] }); continue; }
    const g = out[out.length - 1];
    if (!g) { fail(`${name}: ligne avant le premier titre`); continue; }
    if (l.startsWith('H|')) {
      if (g.table) fail(`${name}: les titres du tableau viennent avant ses lignes « ${l} »`);
      g.table = [l.slice(2).split('|').map((x) => x.trim())];
      g.head = true;
    } else if (l.startsWith('T|')) (g.table ??= []).push(l.slice(2).split('|').map((x) => x.trim()));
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

/** La phrase d'une question une fois le trou rempli par la bonne réponse. */
const answered = (q: { q: string; o: string[] }) => { const [a, b = ''] = q.q.split('___'); return plain(fill([a, b], q.o[0])); };

/**
 * Le récap de chaque leçon : « R règle en court. > phrase ». La phrase vient de la leçon, sinon du niveau, et garde sa traduction.
 * Une phrase nouvelle porte la sienne : « > phrase = traduction ». Une ligne « T » montre aussi le tableau du cours.
 */
function addRecaps(lang: Lang, lessons: Lesson[], file: string) {
  const known = (l: Lesson) => [
    ...l.grammar.ex.map((e) => [plain(e.s), e.g]), ...l.grammar.q.map((q) => [answered(q), q.g]), ...l.words.map((w) => [plain(w.s), plain(w.sg)]),
  ] as [string, string][];
  const everywhere = new Map(lessons.flatMap(known).reverse());
  const seen = new Set<string>();
  let l: Lesson | undefined;
  for (const raw of fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : []) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('## ')) {
      const id = line.slice(3).trim();
      l = lessons.find((x) => x.id === id);
      if (!l || seen.has(id)) fail(`${lang} récap: leçon inconnue ou en double « ${id} »`);
      seen.add(id);
      continue;
    }
    if (!l) continue;
    if (line === 'T') {
      if (!l.grammar.table) fail(`${lang} ${l.id} récap: le cours n'a pas de tableau`);
      l.grammar.recapTable = true;
      continue;
    }
    const [t, example] = line.replace(/^R /, '').split(' > ');
    if (!line.startsWith('R ') || !example) { fail(`${lang} ${l.id} récap: règle sans exemple « ${line} »`); continue; }
    const [s, own] = example.split(' = ').map((x) => x.trim());
    const g = own ?? new Map(known(l).reverse()).get(s) ?? everywhere.get(s);
    if (!g) { fail(`${lang} ${l.id} récap: phrase absente du cours, à traduire « ${s} »`); continue; }
    if (own && everywhere.has(s)) fail(`${lang} ${l.id} récap: phrase déjà traduite dans le cours « ${s} »`);
    if (l.grammar.recap.some((r) => r.s === s)) fail(`${lang} ${l.id} récap: exemple en double « ${s} »`);
    l.grammar.recap.push({ t: t.trim(), s, g });
  }
  for (const x of lessons) if (!x.grammar.recap.length) fail(`${lang} ${x.id}: récap manquant`);
}

/** Autres ordres corrects d'une phrase à remettre en ordre : « phrase = autre ordre = autre ordre ». */
function addOrders(lang: Lang, lessons: Lesson[], file: string) {
  if (!fs.existsSync(file)) return;
  const all = lessons.flatMap((l) => [...l.words, ...(l.grammar?.ex ?? [])]);
  const words = (s: string) => tokens(s).map((t) => norm(lang, t));
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue;
    const [s, ...others] = l.split(' = ').map((x) => x.trim());
    const targets = all.filter((x) => plain(x.s) === s);
    if (!targets.length) fail(`${lang} ordres: phrase absente du cours « ${s} »`);
    if (!others.length) fail(`${lang} ordres: aucun autre ordre pour « ${s} »`);
    const want = words(s);
    for (const o of others) {
      const w = words(o);
      if (w[0] !== want[0] || [...w].sort().join(' ') !== [...want].sort().join(' ')) fail(`${lang} ordres: pas les mêmes mots « ${o} »`);
      if (w.join(' ') === want.join(' ')) fail(`${lang} ordres: ordre déjà connu « ${o} »`);
    }
    for (const t of targets) t.o = others;
  }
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
          const { s, others, same, only } = marked(sc);
          const sg = over?.trim() ?? marked(bc).s;
          const g = lang !== 'fr' && lang !== 'en' && c.gloss ? c.gloss : b.gloss ?? b.main;
          const en = isOwn ? b.main : cell(row.words[4]).gloss ?? cell(row.words[4]).main;
          let id = `${level.toLowerCase()}.${slug(en) || clipKey(lang, c.main)}`;
          if (ids.has(id)) { id += `.${uid}`; if (ids.has(id)) fail(`${lang} ${uid}: mot en double ${id}`); }
          ids.add(id);
          if ((s.match(/\*/g) ?? []).length !== 2) fail(`${lang} ${uid}: phrase mal marquée « ${s} »`);
          if (!g || !sg) fail(`${lang} ${uid}: traduction manquante pour ${c.main}`);
          const synonyms = only ? [] : sameFormSynonyms(lang, c.main, c.alts, splitMarked(s)[1]);
          const fits = [...new Set([...others, ...synonyms])];
          words.push({
            id, t: lang === 'ar' ? pause(c.main) : c.main, g, s, sg,
            ...(c.alts.length ? { a: c.alts.map((x) => (lang === 'ar' ? pause(x) : x)) } : {}),
            ...(fits.length ? { m: fits } : {}),
            ...(same.length ? { h: same } : {}),
            ...(c.note ? { n: c.note } : {}),
            ...(row.letter ? { letter: 1 as const } : {}),
            ...(c.say ? { say: c.say } : {}),
            ...(b.say ? { gsay: b.say } : {}),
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
  addRecaps(lang, lessons, path.join(dir, 'recap', `${lang}.txt`));
  addOrders(lang, lessons, path.join(dir, 'ordres', `${lang}.txt`));
  return { level: level.toUpperCase() as LevelId, lang, units };
}

export interface Clip { lang: Lang; key: string; hash: string; text: string; kind: 'word' | 'note' | 'sentence' }

/**
 * Tous les textes à lire à voix haute dans une leçon : mots, formes utiles, phrases d'exemple, corrections, récap,
 * et la traduction de chaque mot, dite dans la langue des explications (`lang` est la langue de la voix).
 */
export function clipsOf(lang: Lang, l: Lesson): Clip[] {
  const base = baseOf(lang);
  const seen = new Map<string, Clip>();
  const add = (text: string, kind: Clip['kind'], meaning = false) => {
    const t = plain(text).trim();
    const voice = meaning ? base : lang;
    const hash = clipHash(meaning ? meaningClip(base, t) : t);
    if (!seen.has(hash)) seen.set(hash, { lang: voice, key: clipKey(voice, t), hash, text: t, kind });
  };
  for (const w of l.words) {
    add(w.say ?? w.t, 'word');
    add(spokenMeaning(w), 'word', true);
    if (w.n && spokenForm(w.n)) add(spokenForm(w.n), 'note');
    add(w.s, 'sentence');
  }
  for (const e of l.grammar?.ex ?? []) add(e.s, 'sentence');
  for (const q of l.grammar?.q ?? []) add(answered(q), 'sentence'); // lue à la correction
  for (const r of l.grammar?.recap ?? []) add(r.s, 'sentence');
  return [...seen.values()];
}
