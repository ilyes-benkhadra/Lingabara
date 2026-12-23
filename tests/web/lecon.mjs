// Premier jour complet : choix de la langue, leçon 1 (mots, grammaire, exercices ratés puis réussis), leçon 2 avec révision.
import { check, BASE, launch, phone } from './outils.mjs';

const lang = process.argv[2] ?? 'es';
const b = await launch();
const p = await phone(b, { locale: lang === 'fr' ? 'en-GB' : 'fr-FR' });
const { page, id, text, shot } = p;
const L = (fr, en) => (lang === 'fr' ? en : fr);
await page.goto(BASE);
await text(L('Commencer', 'Get started')).waitFor();
await shot(`${lang}-01-accueil`);
await text(L('Commencer', 'Get started')).click();
await shot(`${lang}-02-langues`);
await id(`langue-${lang}`).click();
await shot(`${lang}-03-depart`);
await text(L('Je débute vraiment', "I'm a true beginner")).click();
await shot(`${lang}-04-temps`);
await text(L('15 min, progresser vraiment', '15 min, make real progress')).click();
await id('suite').waitFor();
await shot(`${lang}-05-parcours`);
const first = lang === 'ar' ? 'A1.u00l1' : 'A1.u01l1';
const second = first.replace('l1', 'l2');
check(await id(`lecon-${second}`).isDisabled(), 'la leçon 2 est fermée au départ');

await id('suite').click();
await shot(`${lang}-06-lecon`);
if (lang === 'ar') {
  await text('Pas de clavier arabe ?').click();
  await text('Ajouter le clavier arabe').waitFor();
  await shot('ar-06-clavier');
  await text("J'ai compris").click();
}
await id('demarrer').click();
let words = 0;
for (let i = 0; i < 40 && !(await page.locator('[data-testid="grammaire-finie"]:visible').count()); i++) {
  if (await page.locator('[data-testid="mot-suivant"]:visible').count()) {
    words++;
    if (words === 1 || words === 7) await shot(`${lang}-07-mot${words}`);
    await id('mot-suivant').click();
  } else await p.answer(true);
  await page.waitForTimeout(30);
}
check(words === 10, `dix mots découverts (${words})`);
await shot(`${lang}-08-grammaire`);
await id('grammaire-finie').click();
await id('valider').waitFor();
await shot(`${lang}-09-exercice`);
const seen = [];
seen.push(await p.answer(false, { shotName: `${lang}-10-faute` }));
seen.push(await p.answer(true, { shotName: `${lang}-11-juste` }));
seen.push(...await p.quiz(22, 2));
check((await id('score').innerText()).startsWith('21'), 'trois fautes : 21 sur 24');
await shot(`${lang}-12-rate`);
check((await p.state()).courses[lang].lessons[first].st === 'exos', 'sous 90 %, on reste aux exercices');
await id('refaire').click();
const again = await p.quiz(24, 2);
check(again.every((q) => !seen.some((s) => s.id === q.id)), 'le deuxième essai ne repose aucune question du premier');
check((await id('score').innerText()).startsWith('22'), 'deux fautes : 22 sur 24');
await shot(`${lang}-13-reussi`);
await id('vers-revision').click();
await id('lecon-finie').waitFor();
await shot(`${lang}-14-fin`);
await id('lecon-finie').click();
await id('suite').waitFor();
await page.waitForTimeout(400);
let st = await p.state();
check(st.courses[lang].lessons[first].st === 'done', 'leçon 1 terminée');
check(!(await id(`lecon-${second}`).isDisabled()), 'la leçon 2 est ouverte');

await id('suite').click();
await id('demarrer').click();
for (let i = 0; i < 40 && !(await page.locator('[data-testid="grammaire-finie"]:visible').count()); i++) {
  if (await page.locator('[data-testid="mot-suivant"]:visible').count()) await id('mot-suivant').click(); else await p.answer(true);
  await page.waitForTimeout(30);
}
await id('grammaire-finie').click();
await id('valider').waitFor();
const before = Object.keys(st.courses[lang].cards);
const missed = [seen[0], ...seen.slice(2, 4), ...again.slice(0, 2)].map((q) => q.key).filter((k) => k.startsWith('w:'));
const next = (await p.quiz(24)).map((q) => q.key);
check(next.filter((k) => k.startsWith('w:')).length === 20, 'leçon 2 : 20 mots aux exercices');
check(next.filter((k) => before.includes(k)).length >= 8, `leçon 2 : ${next.filter((k) => before.includes(k)).length} mots de la leçon 1`);
check(missed.length && missed.every((k) => next.includes(k)), `les mots ratés à la leçon 1 reviennent tous (${new Set(missed).size})`);
await id('vers-revision').click();
await id('valider').waitFor();
const review = await p.quiz(8);
const lessonWords = (ref) => new Set(Object.keys(st.courses[lang].cards));
check(review.every((q) => lessonWords().has(q.key)), 'la révision ne porte que sur la leçon d\'avant');
await id('lecon-finie').click();
await id('suite').waitFor();
await shot(`${lang}-15-parcours`);
await page.reload();
await id('suite').waitFor();
check((await p.state()).courses[lang].lessons[second].st === 'done', 'progression gardée après fermeture');
check(!p.errors.length, `aucune erreur dans la page ${p.errors.slice(0, 3).join(' | ')}`);
await b.close();
