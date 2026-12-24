// Aucun mot coupé en deux dans les tableaux de grammaire, sur un petit téléphone. Demande un export d'essai (EXPO_PUBLIC_ESSAIS=1).
// node tests/web/tableaux.mjs [langue …]
import { existsSync, readFileSync } from 'node:fs';
import { BASE, launch } from './outils.mjs';

const langs = process.argv.length > 2 ? process.argv.slice(2) : ['fr', 'es', 'it', 'de', 'en', 'ar'];
const todo = langs.flatMap((lang) => ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].flatMap((level) => {
  const f = `src/content/generated/${level}.${lang}.json`;
  if (!existsSync(f)) return [];
  return JSON.parse(readFileSync(f, 'utf8')).units.flatMap((u) => u.lessons.filter((l) => l.grammar.table)).map((l) => ({ lang, id: `${level.toUpperCase()}.${l.id}` }));
}));
const count = todo.length;
const b = await launch();
const bad = [];

async function worker() {
  const ctx = await b.newContext({ locale: 'fr-FR', viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  // La langue est donnée dans l'adresse : elle est choisie avant que l'app ne démarre.
  await page.addInitScript(() => {
    const lang = new URLSearchParams(location.search).get('langue');
    localStorage.setItem('lingabara.etat', JSON.stringify({
      v: 1, lang, langAt: 1, activity: {}, settings: { sounds: false, haptics: false, minutes: 15, roman: true, at: 1 },
      courses: { [lang]: { started: 1, lessons: {}, tests: {}, cards: {} } },
    }));
  });
  for (let x = todo.shift(); x; x = todo.shift()) {
    await page.goto(`${BASE}/lecon/${x.id}?grammaire=1&langue=${x.lang}`);
    await page.locator('[data-testid="tableau"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const cut = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const out = [];
        const table = document.querySelector('[data-testid="tableau"]');
        const walk = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          for (const m of n.data.matchAll(/[^\s-]+-?/g)) {
            const r = document.createRange();
            r.setStart(n, m.index);
            r.setEnd(n, m.index + m[0].length);
            const rects = [...r.getClientRects()].filter((q) => q.width > 0.5);
            if (rects.some((q) => q.top - rects[0].top > q.height * 0.6)) out.push(m[0]);
          }
        }
        if (table.scrollWidth > table.clientWidth + 1) out.push('(tableau trop large)');
        done(out);
      }))));
      if (cut.length) bad.push(`${x.lang} ${x.id} ${width} px : ${cut.join(', ')}`);
    }
    await page.setViewportSize({ width: 360, height: 800 });
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: 6 }, worker));
await b.close();
console.log(`${count} tableaux, ${bad.length} coupures`);
if (bad.length) { console.log(bad.sort().join('\n')); process.exit(1); }
