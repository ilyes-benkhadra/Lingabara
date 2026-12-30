// Dans les tableaux de grammaire, du cours et du récap, sur un petit téléphone : aucun mot coupé en deux, et les cases tout en arabe se lisent de droite à gauche,
// sans couper une forme d'une liste entre deux lignes quand elle tient sur une seule. Dans toute la page, une terminaison (« -keit ») garde son trait.
// Demande un export d'essai (EXPO_PUBLIC_ESSAIS=1).
// node tests/web/tableaux.mjs [langue …]
import { existsSync, readFileSync } from 'node:fs';
import { BASE, launch } from './outils.mjs';

const langs = process.argv.length > 2 ? process.argv.slice(2) : ['fr', 'es', 'it', 'de', 'en', 'ar'];
const todo = langs.flatMap((lang) => ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].flatMap((level) => {
  const f = `src/content/generated/${level}.${lang}.json`;
  if (!existsSync(f)) return [];
  return JSON.parse(readFileSync(f, 'utf8')).units.flatMap((u) => u.lessons.filter((l) => l.grammar.table)).flatMap((l) => {
    const id = `${level.toUpperCase()}.${l.id}`;
    return [{ lang, id, url: `lecon/${id}?grammaire=1&` }, ...(l.grammar.recapTable ? [{ lang, id: `${id} (récap)`, url: `recap/${id}?` }] : [])];
  });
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
      courses: { [lang]: { started: 1, estimate: { level: 'C2', at: 1 }, open: 'C2', lessons: {}, tests: {}, cards: {} } },
    }));
  });
  for (let x = todo.shift(); x; x = todo.shift()) {
    await page.goto(`${BASE}/${x.url}langue=${x.lang}`);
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
        for (const cell of table.querySelectorAll(':scope > div > div')) {
          const text = cell.textContent;
          if (!/[\u0600-\u06FF]/.test(text) || /[A-Za-z0-9\u00C0-\u024F]/.test(text)) continue;
          // Les mots de la case dans l'ordre du texte, chacun avec sa place à l'écran. Un mot peut être à cheval sur deux morceaux (gras).
          const spots = [];
          const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          let open = false;
          for (let n = w.nextNode(); n; n = w.nextNode()) for (const [i, ch] of [...n.data].entries()) {
            if (/[\u200E\u200F\u2066-\u2069\u200D]/.test(ch)) continue;
            if (/\s/.test(ch)) { open = false; continue; }
            if (/[\u064B-\u0652\u0670]/.test(ch)) continue;
            const r = document.createRange();
            r.setStart(n, i); r.setEnd(n, i + 1);
            const q = r.getBoundingClientRect();
            if (!open) spots.push({ word: '', left: q.left, right: q.right, line: (q.top + q.bottom) / 2, form: spots.length && !/[,،]$/.test(spots.at(-1).word) ? spots.at(-1).form : spots.length });
            const spot = spots.at(-1);
            spot.word += ch; spot.left = Math.min(spot.left, q.left); spot.right = Math.max(spot.right, q.right);
            open = !/[,،]/.test(ch);
          }
          const box = cell.getBoundingClientRect(), room = box.width - 2 * parseFloat(getComputedStyle(cell).paddingLeft);
          const below = (a, b) => b.line - a.line > 8;
          if (spots.some((b, k) => k && !below(spots[k - 1], b) && b.left > spots[k - 1].left)) out.push(`(à l'envers : ${text})`);
          const forms = [...Map.groupBy(spots, (x) => x.form).values()];
          for (const f of forms.length > 1 ? forms : []) {
            const wide = f.reduce((x, y) => x + y.right - y.left, 0) + 8 * (f.length - 1);
            if (below(f[0], f.at(-1)) && wide + 4 < room) out.push(`(forme coupée : ${f.map((x) => x.word).join(' ')})`);
          }
        }
        if (table.scrollWidth > table.clientWidth + 1) out.push('(tableau trop large)');
        for (const block of document.querySelectorAll('div[dir="auto"]')) {
          const chars = [];
          const t = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          for (let n = t.nextNode(); n; n = t.nextNode()) for (const [i, ch] of [...n.data].entries()) if (!/[\uFEFF\u200E\u200F]/.test(ch)) chars.push([ch, n, i]);
          const top = ([, n, i]) => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect().top; };
          chars.forEach(([ch], k) => {
            if (ch !== '-' || !/\p{L}/u.test(chars[k + 1]?.[0] ?? '') || /[\p{L}\p{M}\p{N}]/u.test(chars[k - 1]?.[0] ?? '')) return;
            if (Math.abs(top(chars[k + 1]) - top(chars[k])) > 8) out.push(`(terminaison coupée : ${chars.slice(k, k + 8).map(([c]) => c).join('')})`);
          });
        }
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
console.log(`${count} tableaux, ${bad.length} défauts`);
if (bad.length) { console.log(bad.sort().join('\n')); process.exit(1); }
