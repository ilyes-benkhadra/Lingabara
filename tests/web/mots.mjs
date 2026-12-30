// Les mots les plus longs de chaque langue tiennent sur un petit téléphone, entiers : dans la leçon et sur les cartes.
// Demande un export d'essai (EXPO_PUBLIC_ESSAIS=1) : node tests/web/mots.mjs [langue …]
import { existsSync, readFileSync } from 'node:fs';
import { BASE, launch, open } from './outils.mjs';

const langs = process.argv.length > 2 ? process.argv.slice(2) : ['fr', 'es', 'it', 'de', 'en', 'ar'];
const longest = (s) => Math.max(...s.replace(/[\u064B-\u0652\u0670*]/g, '').split(/[ -]/).map((w) => w.length));
const b = await launch();
const bad = [];
let seen = 0;

/** Les mots affichés coupés entre deux lignes, ou qui sortent de l'écran. */
const broken = (page) => page.evaluate(() => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.parentElement.checkVisibility()) continue;
    for (const m of n.data.matchAll(/[^\s-]+-?/g)) {
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      const rects = [...r.getClientRects()].filter((q) => q.width > 0.5);
      if (rects.some((q) => q.top - rects[0].top > q.height * 0.6)) out.push(`${m[0]} coupé`);
      else if (rects.some((q) => q.left < 0 || q.right > innerWidth)) out.push(`${m[0]} dépasse`);
    }
  }
  return out;
});

for (const lang of langs) {
  const levels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].filter((l) => existsSync(`src/content/generated/${l}.${lang}.json`));
  const words = levels.flatMap((level) => JSON.parse(readFileSync(`src/content/generated/${level}.${lang}.json`, 'utf8')).units
    .flatMap((u) => u.lessons.flatMap((l) => l.words.map((w, n) => ({ ...w, n, lesson: `${level.toUpperCase()}.${l.id}` })))));
  const top = new Set([(w) => longest(w.t), (w) => longest(w.s), (w) => longest(w.g)].flatMap((f) => [...words].sort((x, y) => f(y) - f(x)).slice(0, 8)));
  const page = await (await b.newContext({ locale: 'fr-FR', viewport: { width: 360, height: 1400 } })).newPage();
  page.setDefaultTimeout(10_000);
  const look = async (where) => {
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 1400 });
      await page.waitForTimeout(60);
      seen++;
      for (const x of await broken(page)) bad.push(`${lang} ${width} px, ${where} : ${x}`);
    }
  };
  for (const w of top) {
    // La leçon reprend au mot voulu, et il est seul dans le paquet à revoir.
    await page.goto(BASE);
    await page.evaluate(([l, id, n, key]) => localStorage.setItem('lingabara.etat', JSON.stringify({
      v: 1, lang: l, langAt: 1, activity: {}, settings: { sounds: false, haptics: false, minutes: 15, roman: true, at: 1 },
      courses: { [l]: {
        started: 1, tests: {}, estimate: { level: 'C2', at: 1 }, open: 'C2', lessons: { [id]: { st: 'vocab', v: n } },
        cards: { [key]: { d: 1, s: 1, f: 5, r: 1, l: 0, t: 2, p: 0, i: 1, v: 1 } },
      } },
    })), [lang, w.lesson, w.n, `w:${w.id}`]);
    await open(page, `lecon/${w.lesson}`, 'demarrer', { without: true });
    await page.locator('[data-testid="demarrer"]').click();
    await page.locator('[data-testid="mot-suivant"]').waitFor();
    // L'écran précédent peut encore être là : on laisse au mot le temps d'arriver.
    if (!await page.waitForFunction((t) => document.body.innerText.replace(/\u00A0/g, ' ').includes(t), w.t).catch(() => null)) bad.push(`${lang} ${w.lesson} : « ${w.t} » n'est pas affiché`);
    await look(`leçon ${w.lesson}`);
    await open(page, 'paquet/due', 'retourner', { without: true });
    await page.locator('[data-testid="retourner"]').click();
    await page.locator('[data-testid="su"]').waitFor();
    await look(`carte ${w.lesson}`);
  }
  await page.context().close();
}
await b.close();
console.log(`${seen} écrans, ${bad.length} défauts`);
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
