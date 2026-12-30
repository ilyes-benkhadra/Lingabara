// Flashcards et récap de grammaire, dans les six langues : tous les mots de la leçon, les voix des deux langues, toutes les règles, et rien de noté.
// Demande un export d'essai (EXPO_PUBLIC_ESSAIS=1) : node tests/web/fiches.mjs [langue …]
// --sans-voix : tant que les voix ne sont pas toutes enregistrées. Un autre niveau : NIVEAU=a2, avec un export fait aussi avec EXPO_PUBLIC_VOIX_URL=http://localhost:8083.
import { readFileSync } from 'node:fs';
import { clipHash } from '../../src/content/types.ts';
import { BASE, LEVEL, check, launch, open, phone, serveVoices } from './outils.mjs';

const mute = process.argv.includes('--sans-voix');
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const langs = asked.length ? asked : ['fr', 'es', 'it', 'de', 'en', 'ar'];
const json = (f) => JSON.parse(readFileSync(`src/content/generated/${f}.json`, 'utf8'));
const clean = (s) => s.replace(/[\u200D-\u200F\u2066-\u2069\uFEFF]/g, '').replace(/[\u00A0\u202F]/g, ' ').replace(/[*,،]/g, '').replace(/\s+/g, ' ').trim();
const SCREENS = 1.35; // « un écran ou presque »
const b = await launch();
const voices = LEVEL === 'A1' || mute ? null : await serveVoices();

async function run(lang) {
  const base = lang === 'fr' ? 'en' : 'fr';
  const lessons = json(`${LEVEL.toLowerCase()}.${lang}`).units.flatMap((u) => u.lessons);
  const clips = json(`audio.${lang}`);
  const { page, id, shot, state, errors } = await phone(b, { locale: lang === 'fr' ? 'en-GB' : 'fr-FR' });
  await page.addInitScript(() => {
    globalThis.joues = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.startsWith('blob:')) globalThis.joues.push(fetch(this.src).then((r) => r.arrayBuffer()).then((x) => ({ length: x.byteLength, volume: this.volume })));
      return play.call(this);
    };
  });
  await page.goto(BASE);
  await page.evaluate((l) => localStorage.setItem('lingabara.etat', JSON.stringify({
    v: 1, lang: l, langAt: 1, activity: {}, settings: { sounds: true, haptics: false, minutes: 15, roman: true, at: 1 },
    courses: { [l]: { started: 1, tests: {}, estimate: { level: 'C2', at: 1 }, open: 'C2', lessons: {}, cards: {} } },
  })), lang);
  const heard = async () => { const x = await page.evaluate(() => Promise.all(globalThis.joues)); return x[x.length - 1]; };
  const said = async (text, what) => {
    if (mute) return true;
    const want = clips[clipHash(text)]?.[2];
    for (let i = 0; i < 40; i++) {
      const h = await heard();
      if (want && h?.length === want) return h.volume === 1 || `volume ${h.volume}`;
      await page.waitForTimeout(50);
    }
    throw new Error(`ÉCHEC : ${lang}, ${what} : voix de « ${text} » (${want} octets) non entendue, dernière : ${JSON.stringify(await heard())}`);
  };

  // Les cartes de trois leçons, en entier : la première, une du milieu, la dernière.
  for (const l of [lessons[0], lessons[Math.floor(lessons.length / 2)], lessons[lessons.length - 1]]) {
    await open(page, `lecon/${LEVEL}.${l.id}`, 'flashcards', { without: mute });
    if (l === lessons[0]) await shot(`${lang}-lecon-boutons`);
    const before = (await state()).courses[lang];
    await id('flashcards').click();
    const seen = [];
    let missed = false;
    for (let i = 0; i < l.words.length + 1; i++) {
      await id('retourner').waitFor();
      const front = clean(await id('carte-devant').innerText());
      // Le mot raté revient : on le retrouve par son texte.
      const w = l.words.find((x) => front.split(' ').join('').startsWith(clean(x.t).split(' ').join('')) && !(seen.includes(x.id) && x.id !== missed))
        ?? l.words.find((x) => front.includes(clean(x.t)));
      if (!w) throw new Error(`ÉCHEC : ${lang} ${l.id}, carte inconnue « ${front} »`);
      // « sociable » s'écrit pareil dans les deux langues : ce n'est pas une traduction montrée.
      if (front.includes(clean(w.g)) && !clean(w.t).includes(clean(w.g)) && clean(w.g).length > 2) throw new Error(`ÉCHEC : ${lang} ${l.id}, la traduction est visible devant : ${front}`);
      if (i < 3) await said(w.say ?? w.t, 'mot au recto');
      if (i === 1 && l !== lessons[0]) await shot(`${lang}-carte-devant`);
      await id('retourner').click();
      const back = clean(await id('carte-dos').innerText());
      for (const [what, t] of [['traduction', w.g], ['phrase', w.s], ['phrase traduite', w.sg]]) if (!back.includes(clean(t))) throw new Error(`ÉCHEC : ${lang} ${l.id}, ${what} absente du verso : « ${t} » dans « ${back} »`);
      await id('lire-traduction').click();
      const v = await said(`${base}|${w.gsay ?? w.g.replace(/\s*\([^)]*\)/g, '').trim()}`, 'traduction');
      if (v !== true) throw new Error(`ÉCHEC : ${lang}, ${v}`);
      if (i === 1) await shot(`${lang}-carte-dos-${l.id}`);
      if (!missed) { missed = w.id; await id('a-revoir').click(); } else { seen.push(w.id); await id('su').click(); }
    }
    await id('flashcards-finies').waitFor();
    check(new Set(seen).size === l.words.length && l.words.every((w) => seen.includes(w.id)), `${lang} ${l.id} : les ${l.words.length} mots en cartes, voix et traduction lues, le mot raté est revenu`);
    if (l === lessons[0]) await shot(`${lang}-cartes-finies`);
    await id('flashcards-refaire').click();
    await id('retourner').waitFor();
    await id('quitter-flashcards').click();
    await id('recap').waitFor();
    const after = (await state()).courses[lang];
    check(JSON.stringify([after.lessons, after.cards, after.tests]) === JSON.stringify([before.lessons, before.cards, before.tests]), `${lang} ${l.id} : score et révisions inchangés`);
  }

  // Le récap de toutes les leçons.
  const long = [];
  let tallest = 1;
  for (const [i, l] of lessons.entries()) {
    await open(page, `lecon/${LEVEL}.${l.id}`, 'recap', { without: mute });
    await id('recap').click();
    await id('regle').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const rules = await page.locator('[data-testid="regle"]:visible').allInnerTexts();
    const { recap, recapTable, table } = l.grammar;
    if (rules.length !== recap.length) throw new Error(`ÉCHEC : ${lang} ${l.id}, ${rules.length} règles affichées sur ${recap.length}`);
    recap.forEach((r, k) => { for (const t of [r.t, r.s, r.g]) if (!clean(rules[k]).includes(clean(t))) throw new Error(`ÉCHEC : ${lang} ${l.id}, « ${t} » absent du récap : ${clean(rules[k])}`); });
    if (recapTable && !clean(await page.innerText('body')).includes(clean(table[1][0]))) throw new Error(`ÉCHEC : ${lang} ${l.id}, tableau absent du récap`);
    const h = await page.evaluate(() => Math.max(...[...document.querySelectorAll('*')].filter((e) => e.checkVisibility() && e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight), 0));
    tallest = Math.max(tallest, 1 + h / 844);
    if (h > 844 * (SCREENS - 1)) long.push(`${l.id} (${(1 + h / 844).toFixed(2)})`);
    if (i % 10 === 0) { await page.locator('[data-testid="regle"]:visible').first().getByRole('button').first().click(); await said(recap[0].s.replaceAll('*', ''), 'exemple du récap'); }
    if ([5, 30, 55].includes(i)) await shot(`${lang}-recap-${l.id}`);
  }
  check(true, `${lang} : récap des ${lessons.length} leçons complet, exemples lus`);
  check(!long.length, `${lang} : chaque récap tient en un écran ou presque (le plus long : ${tallest.toFixed(2)})${long.length ? `, sauf ${long.join(', ')}` : ''}`);
  if (mute) errors.splice(0, 999, ...errors.filter((e) => !e.includes('voix absente')));
  check(!errors.length, `${lang} : aucune erreur${errors.length ? ` : ${errors.slice(0, 3).join(' | ')}` : ''}`);
  await page.context().close();
}

const results = await Promise.allSettled(langs.map(run));
await b.close();
voices?.close();
const bad = results.filter((r) => r.status === 'rejected');
for (const r of bad) console.error(r.reason.message);
process.exit(bad.length ? 1 : 0);
