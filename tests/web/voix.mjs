// Les voix d'un niveau à télécharger : avancée, annulation, coupure, reprise, sans internet, suppression.
// Il faut un niveau après le A1 dans l'app, ses paquets dans build/voix, et un export fait avec EXPO_PUBLIC_VOIX_URL=http://localhost:8083.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { BASE, check, launch, phone } from './outils.mjs';

const lang = process.argv[2] ?? 'es';
/** Le serveur des voix, que l'on peut ralentir, couper après un certain nombre d'octets, ou éteindre. */
const net = { left: Infinity, slow: 0, asked: [], on: true };
const server = http.createServer(async (req, res) => {
  const [, level, file] = req.url.match(/^\/voix-(\w+)\/([\w.-]+)$/) ?? [];
  if (!net.on || !file) { req.socket.destroy(); return; }
  net.asked.push(file);
  const data = readFileSync(`build/voix/${level}/${file}`);
  res.writeHead(200, { 'access-control-allow-origin': '*', 'content-length': data.length });
  for (let i = 0; i < data.length; i += 65_536) {
    const part = data.subarray(i, i + 65_536);
    if ((net.left -= part.length) < 0) { req.socket.destroy(); return; }
    res.write(part);
    if (net.slow) await new Promise((r) => setTimeout(r, net.slow));
  }
  res.end();
}).listen(8083);

const generated = (f) => readFileSync(`src/content/generated/${f}`, 'utf8');
const packs = [...generated('audio.ts').matchAll(new RegExp(`lang: '${lang}', level: 'A2', size: (\\d+), file: '([^']+)'`, 'g'))].map((m) => ({ size: Number(m[1]), file: m[2] }));
const size = packs.reduce((n, p) => n + p.size, 0);
const course = JSON.parse(generated(`a2.${lang}.json`));
const first = course.units[0].lessons[0];
const mb = (n) => `${Math.ceil(n / 1e6)}`;

/** Une personne qui vient de réussir l'examen du A1. */
function afterA1(a2 = []) {
  const { units } = JSON.parse(generated(`a1.${lang}.json`));
  const at = Date.now() - 86_400_000;
  const tests = Object.fromEntries([...units.map((u) => `A1.${u.id}`), 'A1'].map((id) => [id, { ok: 1, best: 100, at }]));
  const lessons = Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [`A1.${l.id}`, { st: 'done', best: 100, at }])));
  for (const l of a2) lessons[`A2.${l.id}`] = { st: 'done', best: 100, at };
  const cards = Object.fromEntries((a2.length ? a2 : units.at(-1).lessons).flatMap((l) => l.words.map((w) => [`w:${w.id}`, { d: at + 1000, s: 2, f: 5, r: 2, l: 0, t: 2, p: 0, i: 1, v: at }])));
  return { v: 1, lang, langAt: at, courses: { [lang]: { started: at, lessons, tests, cards } }, settings: { sounds: true, haptics: true, minutes: 15, roman: true, at }, activity: {} };
}

/** Ouvre l'app avec une progression toute prête. */
const enter = (p, st) => p.page.addInitScript((s) => { if (!sessionStorage.pose) { sessionStorage.pose = '1'; localStorage.setItem('lingabara.etat', s); } }, JSON.stringify(st));
const count = (p, id) => p.page.locator(`[data-testid="${id}"]:visible`).count();

const b = await launch();
const p = await phone(b);
const open = `/lecon/A2.${first.id}`;
await enter(p, afterA1());
await p.page.goto(BASE);
await p.id('suite').waitFor();
await p.shot(`${lang}-40-parcours`);

// Le A1 marche sans rien télécharger
check(net.asked.length === 0, "l'app n'a encore rien téléchargé");

await p.page.goto(BASE + open);
await p.id('voix-telecharger').waitFor();
const label = await p.id('voix-telecharger').innerText();
check(label.includes(mb(size)), `la taille est annoncée : « ${label} »`);
await p.shot(`${lang}-41-voix`);

// Avancée, puis annulation
net.slow = 12;
await p.id('voix-telecharger').click();
await p.page.waitForFunction(() => /^[2-9] (Mo|MB)|^[1-9]\d (Mo|MB)|^[2-9][,.]/.test(document.querySelector('[data-testid="voix-avance"]')?.textContent ?? ''), null, { timeout: 30_000 });
await p.shot(`${lang}-42-avance`);
console.log(`      ${await p.id('voix-avance').innerText()}`);
await p.id('voix-annuler').click();
await p.id('voix-telecharger').waitFor();
await p.page.waitForTimeout(300);
const stopped = net.asked.length;
const after = await p.id('voix-telecharger').innerText();
await p.page.waitForTimeout(700);
check(net.asked.length === stopped, `annuler arrête le téléchargement (${after})`);
check(/Reprendre|Resume/.test(after), 'ce qui est arrivé est gardé après une annulation');

// Coupure au milieu, avec les nouveaux essais, puis reprise
net.slow = 0;
net.left = 5_000_000;
await p.id('voix-telecharger').click();
await p.id('voix-souci').waitFor({ timeout: 20_000 });
await p.shot(`${lang}-43-coupure`);
console.log(`      ${await p.id('voix-souci').innerText()} ${await p.id('voix-telecharger').innerText()}`);
// On ferme et on rouvre l'app sans réseau : ce qui est arrivé est toujours là
net.on = false;
await p.page.reload();
await p.id('voix-telecharger').waitFor();
const resume = await p.id('voix-telecharger').innerText();
check(/Reprendre|Resume/.test(resume) && !resume.includes(`(${mb(size)}`), `après une coupure et une app fermée, il ne reste que la fin : « ${resume} »`);
const had = new Set(net.asked);
Object.assign(net, { on: true, left: Infinity, asked: [] });
await p.id('voix-telecharger').click();
await p.id('demarrer').waitFor({ timeout: 30_000 });
check(net.asked.length < packs.length && new Set([...had, ...net.asked]).size === packs.length, `la reprise ne prend que ${net.asked.length} fichiers sur ${packs.length}, puis la leçon s'ouvre seule`);

// Sans internet : on rouvre l'app, la leçon du A2 parle avec les voix téléchargées
net.on = false;
net.asked = [];
await p.page.addInitScript(() => {
  globalThis.phoneVoice = 0;
  const say = window.speechSynthesis?.speak?.bind(window.speechSynthesis);
  if (say) window.speechSynthesis.speak = (u) => { globalThis.phoneVoice++; say(u); };
  globalThis.played = [];
  const play = HTMLAudioElement.prototype.play;
  HTMLAudioElement.prototype.play = function () { globalThis.played.push(this.src); return play.call(this); };
});
await p.page.reload();
await p.id('demarrer').click();
await p.page.waitForTimeout(900);
const voice = await p.page.evaluate(() => ({ played: globalThis.played.filter((x) => x.startsWith('blob:')).length, phone: globalThis.phoneVoice }));
check(voice.played > 0 && !voice.phone && !net.asked.length, `sans internet, le A2 parle avec ses voix (${voice.played} lue)`);
await p.shot(`${lang}-44-lecon`);

// Suppression dans le profil : la progression reste
const before = (await p.state()).courses[lang];
await p.page.goto(`${BASE}/profil`);
await p.id(`voix-${lang}-A2`).scrollIntoViewIfNeeded();
await p.shot(`${lang}-45-profil`);
await p.id(`voix-${lang}-A2`).getByRole('button').click();
await p.page.waitForTimeout(400);
await p.shot(`${lang}-46-supprimer`);
await p.text(lang === 'fr' ? 'Delete' : 'Supprimer').click();
await p.id(`voix-${lang}-A2`).waitFor({ state: 'hidden' });
const kept = (await p.state()).courses[lang];
check(JSON.stringify(kept.lessons) === JSON.stringify(before.lessons) && JSON.stringify(kept.cards) === JSON.stringify(before.cards) && JSON.stringify(kept.tests) === JSON.stringify(before.tests), 'supprimer les voix garde la progression');
check((await p.page.evaluate(async () => (await (await caches.open('voix')).keys()).length)) === 0, 'la place est rendue');

// Un niveau supprimé exprès n'est plus proposé par les cartes, mais une leçon le propose encore
await p.page.goto(`${BASE}/paquet/A2.${course.units[0].id}`);
await p.id('retourner').waitFor();
check(!(await count(p, 'voix-telecharger')), 'les cartes ne redemandent pas un niveau supprimé exprès');

// Sans les voix : la leçon reste possible, sans écoute ; le A1 parle toujours
await p.page.goto(BASE + open);
await p.id('voix-telecharger').waitFor();
await p.id('voix-telecharger').click();
await p.id('voix-souci').waitFor({ timeout: 20_000 });
await p.shot(`${lang}-47-hors-ligne`);
await p.text(lang === 'fr' ? 'Continue without these voices' : 'Continuer sans ces voix').click();
await p.id('demarrer').waitFor();
check(true, 'hors ligne et sans les voix, la leçon s\'ouvre quand même');

// Un autre téléphone, où la progression du A2 arrive par le compte, sans les voix
const other = await phone(b);
await enter(other, afterA1(course.units[0].lessons));
await other.page.goto(`${BASE}/revision`);
await other.id('voix-telecharger').waitFor();
check(true, 'sur un nouveau téléphone, les révisions proposent les voix du A2');
await other.page.goto(`${BASE}/epreuve/A2.${course.units[0].id}`);
await other.id('voix-telecharger').waitFor();
check(!(await other.page.getByText(/sans ces voix|without these voices/).count()), "un test avec de l'écoute ne s'ouvre pas sans les voix");
await other.shot(`${lang}-48-test`);
await other.page.goto(BASE);
await other.id('suite').waitFor();
await other.page.goto(`${BASE}/lecon/A1.${JSON.parse(generated(`a1.${lang}.json`)).units.at(-1).lessons[0].id}`);
await other.id('demarrer').waitFor();
check(!(await count(other, 'voix-telecharger')), "le A1 s'ouvre sans rien demander");
for (const x of [p, other]) check(!x.errors.length, `aucune erreur ${x.errors.slice(0, 2).join(' | ')}`);
await b.close();
server.close();
