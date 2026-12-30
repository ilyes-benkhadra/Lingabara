// Les voyelles arabes de toutes les pages de grammaire et de tous les récaps sont-elles entières ? Un téléphone coupe ce qui dépasse du cadre d'un texte,
// pas un navigateur : on impose donc la même coupe au navigateur, et l'image ne doit pas changer.
// Demande une version d'essai (EXPO_PUBLIC_ESSAIS=1) : node tests/web/arabe.mjs [u01l3 …]. Un autre niveau : NIVEAU=a2.
import { readFileSync } from 'node:fs';
import { LEVEL, launch, open } from './outils.mjs';

const only = process.argv.slice(2);
const { units } = JSON.parse(readFileSync(`src/content/generated/${LEVEL.toLowerCase()}.ar.json`, 'utf8'));
const lessons = units.flatMap((u) => u.lessons.map((l) => l.id)).filter((id) => !only.length || only.includes(id));
const browser = await launch();
const pages = lessons.flatMap((id) => [{ id, url: `lecon/${LEVEL}.${id}?grammaire=1`, ready: 'grammaire-finie' }, { id: `${id} (récap)`, url: `recap/${LEVEL}.${id}`, ready: 'regle' }]);
const count = pages.length;
let cut = 0;

async function worker() {
  const page = await (await browser.newContext({ locale: 'fr-FR', viewport: { width: 390, height: 2200 }, deviceScaleFactor: 2 })).newPage();
  await page.addInitScript(() => localStorage.setItem('lingabara.etat', JSON.stringify({
    v: 1, lang: 'ar', langAt: 1, activity: {}, settings: { sounds: false, haptics: true, minutes: 15, roman: true, at: 1 },
    courses: { ar: { started: 1, estimate: { level: 'C2', at: 1 }, open: 'C2', lessons: {}, tests: {}, cards: {} } },
  })));
  for (let x = pages.shift(); x; x = pages.shift()) {
    await open(page, x.url, x.ready, { without: true });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const texts = await page.evaluate(() => {
      const found = [...document.querySelectorAll('[dir="auto"]')].filter((e) => /[\u0600-\u06FF]/.test(e.textContent) && !e.parentElement.closest('[dir="auto"]'));
      found.forEach((e) => e.setAttribute('data-arabe', ''));
      return found.length;
    });
    const whole = await page.screenshot();
    await page.addStyleTag({ content: '[data-arabe] { overflow: hidden !important }' });
    if (!texts || !whole.equals(await page.screenshot())) { cut++; console.log(`${x.id} : ${texts ? 'un signe est coupé' : 'aucun texte arabe trouvé'}`); }
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
await browser.close();
console.log(cut ? `${cut} pages à revoir sur ${count}` : `${count} pages, aucune voyelle coupée`);
process.exit(cut ? 1 : 0);
