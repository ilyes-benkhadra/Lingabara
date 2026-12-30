// Ouvre toutes les leçons d'une langue, répond aux exercices, lit les mots et la grammaire, passe les tests d'unité et l'examen.
// node tests/web/toutes.mjs es it. Un autre niveau : NIVEAU=a2, avec un export fait avec EXPO_PUBLIC_VOIX_URL=http://localhost:8083.
import { readFileSync } from 'node:fs';
import { LEVEL, launch, open, phone, serveVoices } from './outils.mjs';

const langs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mute = process.argv.includes('--sans-voix'); // tant que les voix ne sont pas toutes enregistrées
const browser = await launch();
const voices = LEVEL === 'A1' ? null : await serveVoices();
let failed = 0;

async function sweep(lang, units, part) {
  const p = await phone(browser, { width: 360, height: 740 });
  const lessons = Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [`${LEVEL}.${l.id}`, { st: 'done', at: 1 }])));
  await p.page.addInitScript(([lang, lessons]) => {
    if (sessionStorage.pret) return;
    sessionStorage.pret = '1';
    localStorage.setItem('lingabara.etat', JSON.stringify({
      v: 1, lang, langAt: 1, activity: {}, settings: { sounds: true, haptics: true, minutes: 15, roman: true, at: 1 },
      courses: { [lang]: { started: 1, lessons, tests: {}, cards: {}, estimate: { level: 'C2', at: 1 }, open: 'C2' } },
    }));
  }, [lang, lessons]);

  let questions = 0;
  const step = async (name, run) => {
    try { await run(); } catch (e) { p.errors.push(String(e).split('\n')[0]); }
    if (await p.page.locator('[data-testid="repartir"]').count()) p.errors.push('page de secours affichée');
    if (mute) p.errors.splice(0, 99, ...p.errors.filter((e) => !e.includes('voix absente')));
    if (p.errors.length) { failed++; console.log(`ÉCHEC ${lang} ${name} :`, [...new Set(p.errors)].slice(0, 3)); await p.shot(`echec-${lang}-${name}`); p.errors.length = 0; }
  };
  for (const u of units) {
    for (const l of u.lessons) await step(`${LEVEL}.${l.id}`, async () => {
      await open(p.page, `lecon/${LEVEL}.${l.id}`, 'etape-vocab');
      await p.id('etape-vocab').click();
      for (let words = 0; ;) {
        await p.page.locator('[data-testid="mot-suivant"]:visible, [data-testid="valider"]:visible, [data-testid="demarrer"]:visible').first().waitFor();
        if (await p.page.locator('[data-testid="mot-suivant"]:visible').count()) { words++; await p.id('mot-suivant').click(); }
        else if (await p.page.locator('[data-testid="valider"]:visible').count()) { await p.answer(); questions++; }
        else if (words === l.words.length) break;
        else throw new Error(`${words} mots montrés sur ${l.words.length}`);
      }
      await p.id('etape-grammar').click();
      await p.id('grammaire-finie').click();
      await p.id('demarrer').click();
      questions += (await p.quiz(24, 3)).length;
      await p.id('refaire').waitFor();
      if (l !== u.lessons[0]) return; // un deuxième essai par unité suffit
      await p.id('refaire').click();
      questions += (await p.quiz(24)).length;
    });
    await step(`test-${u.id}`, async () => {
      await open(p.page, `epreuve/${LEVEL}.${u.id}`, 'demarrer');
      await p.id('demarrer').click();
      questions += (await p.quiz(20)).length;
    });
  }
  if (part === 0) await step('examen', async () => {
    await open(p.page, `epreuve/${LEVEL}`, 'demarrer');
    await p.id('demarrer').click();
    await p.text(lang === 'fr' ? 'Start the exam' : "Commencer l'examen").click();
    questions += (await p.quiz(60)).length;
  });
  await p.ctx.close();
  return questions;
}

for (const lang of langs) {
  const t = Date.now();
  const { units } = JSON.parse(readFileSync(`src/content/generated/${LEVEL.toLowerCase()}.${lang}.json`, 'utf8'));
  const parts = [0, 1, 2].map((k) => units.filter((_, i) => i % 3 === k));
  const n = await Promise.all(parts.map((u, k) => sweep(lang, u, k)));
  console.log(`${lang} : ${units.flatMap((u) => u.lessons).length} leçons, ${units.length} tests, 1 examen, ${n.reduce((a, b) => a + b)} questions, ${Math.round((Date.now() - t) / 1000)} s`);
}
await browser.close();
voices?.close();
console.log(failed ? `${failed} échecs` : 'tout est passé');
process.exit(failed ? 1 : 0);
