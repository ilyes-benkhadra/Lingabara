// Test de niveau (débutant, milieu, C2), test d'unité, examen, déblocage du A2, cartes, conseils.
import { readFileSync } from 'node:fs';
import { check, BASE, launch, phone } from './outils.mjs';

const lang = process.argv[2] ?? 'es';
const b = await launch();
const start = async (p) => {
  await p.page.goto(BASE);
  await p.text('Commencer').click();
  await p.id(`langue-${lang}`).click();
  await p.text('Trouver mon niveau').click();
  await p.text('10 min, avancer doucement').click();
  await p.id('demarrer').waitFor();
};
/** Répond au test de niveau avec le taux donné par `knows(question)`. */
const place = async (p, knows, shotName) => {
  await p.id('demarrer').click();
  let n = 0;
  for (; n < 60; n++) {
    await p.page.waitForTimeout(25);
    if (await p.page.locator('[data-testid="niveau"]:visible').count()) break;
    if (n === 1 && shotName) await p.shot(shotName);
    const q = await p.page.evaluate(() => globalThis.question);
    if (knows(q)) await p.answer(true, { silent: true });
    else await p.text('Je ne sais pas').click();
  }
  return { n, level: await p.id('niveau').innerText() };
};

const zero = await phone(b);
await start(zero);
let r = await place(zero, () => false, `${lang}-20-test`);
check(r.level === 'Débutant', `ne sait rien : ${r.level} en ${r.n} questions`);
await zero.id('placement-fini').click();
await zero.id('suite').waitFor();
check((await zero.state()).courses[lang].estimate.level === 'A0', 'le débutant commence à zéro');
await zero.ctx.close();

const mid = await phone(b);
await start(mid);
await mid.shot(`${lang}-21-test-intro`);
const { units } = JSON.parse(readFileSync(`src/content/generated/a1.${lang}.json`, 'utf8'));
const unitOf = new Map(units.flatMap((u) => u.lessons.flatMap((l) => [[`g:A1.${l.id}`, u.id], ...l.words.map((w) => [`w:${w.id}`, u.id])])));
r = await place(mid, (q) => unitOf.get(q.key) <= 'u05');
check(r.level === 'A1', `sait les cinq premières unités : ${r.level} en ${r.n} questions`);
check((await mid.page.locator('body').innerText()).includes("Tu commences au A1, unité 6"), "commence à l'unité 6");
await mid.shot(`${lang}-22-place`);
await mid.ctx.close();

const top = await phone(b);
await start(top);
r = await place(top, () => true);
check(r.level === 'C2', `sait tout : ${r.level} en ${r.n} questions`);
await top.shot(`${lang}-23-c2`);
await top.id('placement-fini').click();
await top.page.waitForTimeout(500);
await top.shot(`${lang}-24-parcours-c2`);
check(!(await top.id('examen-A1').isDisabled()), "au-dessus du contenu : l'examen est ouvert");

// Un test d'unité raté puis réussi, et l'examen, sur un parcours fabriqué où tout est fait sauf les tests.
const st = await top.state();
const c = st.courses[lang];
delete c.open;
delete c.tests.A1;
delete c.tests['A1.u12'];
c.estimate = { level: 'A1', at: 1 };
// L'app enregistre en se fermant : on pose l'état au tout début du chargement suivant.
await top.page.addInitScript((s) => { if (!sessionStorage.pose) { sessionStorage.pose = '1'; localStorage.setItem('lingabara.etat', s); } }, JSON.stringify(st));
await top.page.reload();
await top.id('suite').click();
await top.shot(`${lang}-25-test-unite`);
await top.id('demarrer').click();
await top.quiz(20, 3);
check((await top.id('score').innerText()).startsWith('17'), '17 sur 20 : test non validé');
await top.shot(`${lang}-26-test-rate`);
await top.id('refaire').click();
await top.quiz(20, 2);
check((await top.id('score').innerText()).startsWith('18'), '18 sur 20 : test validé');
await top.id('epreuve-finie').click();
await top.id('suite').click();
await top.shot(`${lang}-27-examen-intro`);
await top.id('demarrer').click();
await top.text('Prévois 15 à 20 minutes').waitFor();
await top.shot(`${lang}-27-examen-temps`);
await top.text('Plus tard').click();
await top.text('Prévois 15 à 20 minutes').waitFor({ state: 'hidden' });
check(await top.id('demarrer').isVisible(), "« Plus tard » : l'examen n'est pas lancé");
await top.id('demarrer').click();
await top.text("Commencer l'examen").click();
const exam = await top.quiz(60, 7);
check(exam.slice(0, 50).every((q) => q.key.startsWith('w:')) && exam.slice(50).every((q) => q.key.startsWith('g:')), 'examen : 50 mots puis 10 phrases');
check(!(await top.state()).courses[lang].tests.A1.ok, "53 sur 60 : examen non validé, le A2 reste fermé");
await top.id('refaire').click();
await top.text("Commencer l'examen").click();
await top.quiz(60, 6);
check((await top.state()).courses[lang].tests.A1.ok === 1, '54 sur 60 : examen réussi');
await top.shot(`${lang}-27-examen`);
await top.id('epreuve-finie').click();
await top.id('avenir-A2').scrollIntoViewIfNeeded();
check((await top.id('avenir-A2').innerText()).includes('Débloqué'), 'le A2 est débloqué, affiché à venir');
await top.shot(`${lang}-28-a2`);

// Cartes
await top.text('Cartes').click();
await top.shot(`${lang}-29-cartes`);
await top.id('paquet-A1.u03').click();
await top.shot(`${lang}-30-carte`);
await top.id('retourner').click();
await top.shot(`${lang}-31-carte-dos`);
await top.id('rate').click();
let turns = 1;
for (; turns < 60 && !(await top.page.locator('[data-testid="paquet-fini"]:visible').count()); turns++) { await top.id('retourner').click(); await top.id('su').click(); await top.page.waitForTimeout(20); }
check(turns === 21, `la carte ratée revient dans la séance (${turns} cartes pour 20 mots)`);
await top.shot(`${lang}-32-paquet-fini`);
await top.id('paquet-fini').click();
await top.text('Conseils').click();
await top.id('estimation').waitFor();
await top.shot(`${lang}-33-conseils`);
await top.text('Profil').click();
await top.shot(`${lang}-34-profil`);
for (const p of [zero, mid, top]) check(!p.errors.length, `aucune erreur ${p.errors.slice(0, 2).join(' | ')}`);
await b.close();
