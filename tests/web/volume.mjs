// La voix passe toujours à pleine force, et le son de réussite ou d'erreur qui dure encore s'efface derrière elle.
// Demande un export d'essai (EXPO_PUBLIC_ESSAIS=1) : node tests/web/volume.mjs [langue]
import { BASE, check, launch, phone } from './outils.mjs';

const lang = process.argv[2] ?? 'es';
const b = await launch();
const { page, id, answer, errors } = await phone(b, { locale: lang === 'fr' ? 'en-GB' : 'fr-FR' });
await page.addInitScript(() => {
  const all = new Set();
  globalThis.voix = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    all.add(this);
    // Une voix est un extrait de paquet (blob:) ; tout le reste est un son de l'app.
    if (this.src.startsWith('blob:')) globalThis.voix.push({ volume: this.volume, autres: [...all].filter((x) => x !== this && !x.paused && !x.ended).map((x) => ({ nom: x.src.split('/').pop(), volume: x.volume })) });
    return play.call(this);
  };
});
await page.goto(BASE);
const lesson = 'A1.u01l1';
await page.evaluate(([l, id]) => localStorage.setItem('lingabara.etat', JSON.stringify({
  v: 1, lang: l, langAt: 1, activity: {}, settings: { sounds: true, haptics: false, minutes: 15, roman: true, at: 1 },
  courses: { [l]: { started: 1, tests: {}, estimate: { level: 'C2', at: 1 }, open: 'C2', lessons: { [id]: { st: 'exos' } }, cards: {} } },
})), [lang, lesson]);
await page.goto(`${BASE}/lecon/${lesson}`);
await id('demarrer').click();
await id('valider').waitFor();
let under = 0;
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => { globalThis.voix.length = 0; });
  const right = i % 2 === 0;
  await answer(right, { silent: true });
  await page.waitForFunction(() => globalThis.voix.length > 0, null, { timeout: 5000 });
  const v = (await page.evaluate(() => globalThis.voix)).pop();
  if (v.volume !== 1) throw new Error(`ÉCHEC : voix à ${v.volume}`);
  for (const o of v.autres) { under++; if (o.volume > 0.1) throw new Error(`ÉCHEC : « ${o.nom} » à ${o.volume} pendant la voix`); }
  await id('continuer').click();
}
check(true, `${lang} : huit réponses, la voix est toujours à pleine force`);
check(under > 0, `${lang} : le son de réponse encore en cours est passé derrière la voix (${under} fois)`);
check(!errors.filter((e) => !/voix absente/.test(e)).length, `${lang} : aucune erreur${errors.length ? ` ${errors[0]}` : ''}`);
await b.close();
