// Les fichiers de voix.
//   npx tsx scripts/voix.ts reprendre [dossier]   remplit build/audio avec les voix déjà faites, tirées des paquets d'une copie du dépôt
//                                                 (celle-ci par défaut). À lancer avant tools/voix.py : seules les phrases nouvelles sont à dire.
//   npx tsx scripts/voix.ts preparer              prépare build/depot : les paquets des niveaux à télécharger, prêts pour la branche « voix »,
//                                                 où .github/workflows/voix.yml les ajoute aux versions GitHub « voix-a2 », « voix-b1 »…
import fs from 'node:fs';
import path from 'node:path';
import { VOICES_URL } from '../src/config';
import { LANGS } from '../src/content/types';
import { buildCourse, clipsOf, takeErrors } from './parse';

const here = path.resolve(import.meta.dirname, '..');
const [action, from = here] = process.argv.slice(2);

/** Les paquets d'une langue, dans l'ordre de l'index : ceux de l'app, puis les autres, pris dans build/voix ou sur GitHub. */
async function readPacks(root: string, lang: string): Promise<Buffer[]> {
  const generated = path.join(root, 'src/content/generated');
  const source = fs.readFileSync(path.join(generated, 'audio.ts'), 'utf8');
  const packs = [...source.matchAll(/\{ id: '(\w+)-(\w+)-\w+',.*?(?:require\('([^']+)'\)|file: '([^']+)')/g)].filter((m) => m[2] === lang);
  return Promise.all(packs.map(async ([, level, , bundled, file]) => {
    if (bundled) return fs.readFileSync(path.join(generated, bundled));
    const local = path.join(root, 'build/voix', level, file);
    if (fs.existsSync(local)) return fs.readFileSync(local);
    const r = await fetch(`${VOICES_URL}/voix-${level}/${file}`);
    if (!r.ok) throw new Error(`${file} : ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  }));
}

async function restore(root: string) {
  let count = 0;
  const levels = fs.readdirSync(path.join(root, 'content')).filter((l) => fs.existsSync(path.join(root, 'content', l, 'grammar/fr.txt')));
  for (const lang of LANGS) {
    const index = JSON.parse(fs.readFileSync(path.join(root, `src/content/generated/audio.${lang}.json`), 'utf8')) as Record<string, number[]>;
    const packs = await readPacks(root, lang);
    for (const level of levels) {
      for (const l of buildCourse(path.join(root, 'content'), level, lang).units.flatMap((u) => u.lessons)) {
        for (const c of clipsOf(lang, l)) {
          const at = index[c.hash]; // une traduction est rangée avec les voix de la langue où elle est dite
          const file = path.join(here, 'build/audio', c.lang, `${c.key}.mp3`);
          if (!at || fs.existsSync(file)) continue;
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, packs[at[0]].subarray(at[1], at[1] + at[2]));
          count++;
        }
      }
    }
  }
  takeErrors();
  console.log(`${count} voix reprises`);
}

function prepare() {
  const packs = path.join(here, 'build/voix');
  const out = path.join(here, 'build/depot');
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(packs, out, { recursive: true });
  fs.mkdirSync(path.join(out, '.github/workflows'), { recursive: true });
  fs.copyFileSync(path.join(here, '.github/workflows/voix.yml'), path.join(out, '.github/workflows/voix.yml'));
  for (const level of fs.readdirSync(packs)) console.log(`${level} : ${fs.readdirSync(path.join(packs, level)).length} paquets`);
  console.log(`prêt dans ${path.relative(here, out)}`);
}

if (action === 'reprendre') restore(path.resolve(from)).catch((e) => { console.error(e); process.exit(1); });
else if (action === 'preparer') prepare();
else throw new Error('reprendre ou preparer ?');
