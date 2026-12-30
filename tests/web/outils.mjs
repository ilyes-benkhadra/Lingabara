import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { chromium } from 'playwright-core';

export const BASE = process.env.APP_URL ?? 'http://localhost:8081';
const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium'].find(existsSync);

/** Le niveau à essayer : NIVEAU=a2 node tests/web/fiches.mjs. Sans rien, le A1. */
export const LEVEL = (process.env.NIVEAU ?? 'a1').toUpperCase();

/** Donne à l'app les voix des niveaux à télécharger, prises dans build/voix. L'export doit être fait avec EXPO_PUBLIC_VOIX_URL=http://localhost:8083. */
export function serveVoices() {
  const server = http.createServer((req, res) => {
    const [, level, file] = req.url.match(/^\/voix-(\w+)\/([\w.-]+)$/) ?? [];
    const path = `build/voix/${level}/${file}`;
    if (!file || !existsSync(path)) return res.writeHead(404, { 'access-control-allow-origin': '*' }).end();
    res.writeHead(200, { 'access-control-allow-origin': '*' }).end(readFileSync(path));
  });
  return new Promise((ok) => server.listen(8083, () => ok(server)));
}

/** Ouvre une page d'un niveau. Si l'app propose ses voix, on les télécharge, ou on s'en passe. */
export async function open(page, url, ready, { without = false } = {}) {
  await page.goto(`${BASE}/${url}`);
  const gate = page.locator('[data-testid="voix-telecharger"]:visible');
  await page.locator(`[data-testid="${ready}"]:visible, [data-testid="voix-telecharger"]:visible`).first().waitFor();
  if (!await gate.count()) return;
  if (without) await page.getByText(/^(Continuer sans ces voix|Continue without these voices)$/).click();
  else await gate.click();
  await page.locator(`[data-testid="${ready}"]:visible`).first().waitFor({ timeout: 60_000 });
}

export const launch = () => chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

/** Un « téléphone » : sa propre mémoire, un écran de 390 x 844. Les erreurs de la page sont gardées dans `errors`. */
export async function phone(browser, { locale = 'fr-FR', width = 390, height = 844 } = {}) {
  const ctx = await browser.newContext({ locale, viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errors.push(m.text()); });
  const id = (t) => page.locator(`[data-testid="${t}"]:visible`).last();
  const text = (t, exact = true) => page.getByText(t, { exact }).locator('visible=true').last();
  const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${process.env.CAPTURES ?? 'build/captures'}/${name}.png` }); };

  let written = 0;
  /** Répond à la question affichée, juste ou faux, puis passe à la suite. */
  const answer = async (right = true, { silent = false, shotName } = {}) => {
    const q = await page.evaluate(() => globalThis.question);
    if (q.options) {
      const want = right ? q.answer : q.options.find((o) => o !== q.answer);
      await page.locator('[data-testid="option"]:visible').nth(q.options.indexOf(want)).click();
    } else if (q.tiles) {
      const rest = q.answer.split(' ').slice(q.start.split(' ').length);
      const order = right ? rest : [...rest].reverse();
      for (const w of order) await page.locator('[data-testid="etiquettes"]:visible [data-testid="etiquette"]').filter({ hasText: w }).evaluateAll((els, w) => {
        const strip = (s) => s.replace(/[\u200E\u200F\u2066-\u2069]/g, '');
        (els.find((e) => strip(e.getAttribute('aria-label') ?? '') === w) ?? els[0]).click();
      }, w);
    } else {
      // On écrit avec le clavier du téléphone : l'app ne montre pas de touches à elle.
      const keys = await page.locator('[role="button"]:visible').evaluateAll((els) => els.filter((e) => [...e.textContent.trim()].length === 1).length);
      if (keys) throw new Error(`${keys} touches affichées par l'app`);
      if (!written++) await shot(`${q.id.replace(/\W+/g, '-')}-ecrire`);
      await page.locator('[data-testid="saisie"]:visible').fill(right ? q.answer : 'xyz');
    }
    await id('valider').click();
    if (silent) return q;
    const seen = await page.locator('[data-testid="juste"]:visible, [data-testid="faux"]:visible').last().getAttribute('data-testid');
    if ((seen === 'juste') !== right) throw new Error(`réponse ${right ? 'juste' : 'fausse'} notée « ${seen} » : ${JSON.stringify(q)}`);
    if (shotName) await shot(shotName);
    await id('continuer').click();
    return q;
  };
  /** Joue une série entière. `wrong` : nombre de fautes à faire, au début. */
  const quiz = async (count, wrong = 0) => { const qs = []; for (let i = 0; i < count; i++) qs.push(await answer(i >= wrong)); return qs; };
  /** L'app enregistre un quart de seconde après le dernier geste. */
  const state = async () => { await page.waitForTimeout(400); return page.evaluate(() => JSON.parse(localStorage.getItem('lingabara.etat'))); };
  return { ctx, page, errors, id, text, shot, answer, quiz, state };
}

export function check(ok, what) {
  if (!ok) throw new Error(`ÉCHEC : ${what}`);
  console.log(`  ok  ${what}`);
}
