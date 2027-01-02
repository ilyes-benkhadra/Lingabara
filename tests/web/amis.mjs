// Accounts and friends with three "phones": creation, recovery code, another phone, request, acceptance, removal, deletion.
import { check, BASE, launch, phone } from './outils.mjs';

const b = await launch();
const tag = Math.random().toString(36).slice(2, 7);
const [lea, sami] = [`lea_${tag}`, `sami-${tag}`];
console.log('comptes d\'essai :', lea, sami);
const begin = async (p, lang = 'es') => {
  await p.page.goto(BASE);
  await p.text('Commencer').click();
  await p.id(`langue-${lang}`).click();
  await p.text('Je débute vraiment').click();
  await p.text('10 min, avancer doucement').click();
  await p.id('suite').waitFor();
};
const tab = (p, name) => p.page.getByRole('tab', { name }).locator('visible=true').last().click();
const create = async (p, pseudo, young) => {
  await tab(p, 'Profil');
  await p.id('creer-compte').click();
  await p.id('pseudo').fill(pseudo);
  await p.id('mot-de-passe').fill('trois mots au hasard');
  check(await p.id('valider-compte').isDisabled(), "impossible de créer le compte sans dire si l'on a 15 ans");
  await p.text(young ? 'Non' : 'Oui').click();
  if (young) {
    check(await p.id('valider-compte').isDisabled(), "moins de 15 ans : il faut l'accord d'un parent");
    await p.shot('compte-01-parent');
    await p.id('accord-parent').click();
  }
  await p.id('valider-compte').click();
  await p.id('code').waitFor();
  if (young) await p.shot('compte-02-code');
  const code = await p.id('code').innerText();
  check(await p.id('code-note').isDisabled(), 'le code doit être noté avant de continuer');
  await p.id('noter').click();
  await p.id('code-note').click();
  await p.id('etat-sync').waitFor();
  return code;
};
const A = await phone(b);
const B = await phone(b);
await Promise.all([begin(A), begin(B, 'ar')]);
// Léa has already learned a deck without an account: that progress must go up to the account.
await tab(A, 'Cartes');
await A.id('paquet-A1.u01').click();
for (let i = 0; i < 20; i++) { await A.id('retourner').click(); await A.id('su').click(); await A.page.waitForTimeout(15); }
await A.id('paquet-fini').click();
const [codeA] = await Promise.all([create(A, lea, true), create(B, sami, false)]);
await A.shot('compte-03-profil');

const A2 = await phone(b);
await A2.page.goto(BASE);
await A2.text("J'ai déjà un compte").click();
await A2.id('pseudo').fill(lea.toUpperCase());
await A2.id('mot-de-passe').fill('pas le bon');
await A2.id('valider-compte').click();
check((await A2.id('erreur-compte').innerText()).includes('incorrect'), 'mauvais mot de passe expliqué');
await A2.id('mot-de-passe').fill('trois mots au hasard');
await A2.id('valider-compte').click();
await A2.id('etat-sync').waitFor();
await A2.page.waitForTimeout(500);
const words = (s) => Object.values(s.courses.es?.cards ?? {}).filter((m) => m.r > 0).length;
check(words(await A2.state()) === 20, 'les 20 mots de Léa sont sur son deuxième téléphone');

await tab(A, 'Amis');
await A.id('pseudo-ami').fill('inconnu_total');
await A.id('envoyer-demande').click();
await A.text("Personne n'a ce pseudo. Vérifie l'orthographe.").waitFor();
await A.id('pseudo-ami').fill(sami);
await A.id('envoyer-demande').click();
await A.text(`Demande envoyée à ${sami}.`).waitFor();
await A.shot('amis-01-demande');
await tab(B, 'Amis');
await B.id(`accepter-${lea}`).waitFor();
await B.shot('amis-02-recue');
await B.id(`accepter-${lea}`).click();
await B.id(`ami-${lea}`).waitFor();
check((await B.id(`ami-${lea}`).innerText()).includes('20 mots'), 'Sami voit les 20 mots de Léa');
await B.shot('amis-03-amis');
await tab(A, 'Parcours');
await tab(A, 'Amis');
await A.id(`ami-${sami}`).waitFor();
check((await A.id(`ami-${sami}`).innerText()).includes('Arabe'), "Léa voit que Sami apprend l'arabe");
await B.text('Retirer').click();
await B.page.getByRole('button', { name: 'Retirer' }).locator('visible=true').last().click();
await B.id(`ami-${lea}`).waitFor({ state: 'detached' });
await tab(A, 'Parcours');
await tab(A, 'Amis');
await A.id(`ami-${sami}`).waitFor({ state: 'detached' });
check(true, "ami retiré des deux côtés");

// Sign-out: the phone is cleared, the account keeps everything.
await tab(A2, 'Profil');
await A2.text('Me déconnecter').click();
await A2.page.getByRole('button', { name: 'Me déconnecter' }).locator('visible=true').last().click();
await A2.text('Commencer').waitFor();
check(!(await A2.state()).lang, 'téléphone vidé à la déconnexion');
await A2.text("J'ai déjà un compte").click();
await A2.text('Mot de passe oublié').click();
await A2.id('pseudo').fill(lea);
await A2.id('secours').fill(codeA);
await A2.id('mot-de-passe').fill('nouveau mot de passe');
await A2.id('valider-compte').click();
await A2.id('code').waitFor();
check((await A2.id('code').innerText()) !== codeA, 'code de secours accepté, un nouveau est donné');
await A2.id('noter').click();
await A2.id('code-note').click();
await A2.id('etat-sync').waitFor();
check(words(await A2.state()) === 20, 'progression retrouvée avec le code de secours');
await A2.text('Supprimer mon compte').click();
await A2.shot('compte-04-supprimer');
await A2.text('Supprimer pour toujours').click();
await A2.id('creer-compte').waitFor();
await A2.page.goto(`${BASE}/compte`);
await A2.id('pseudo').fill(lea);
await A2.id('mot-de-passe').fill('nouveau mot de passe');
await A2.id('valider-compte').click();
check((await A2.id('erreur-compte').innerText()).includes('incorrect'), 'compte supprimé : on ne peut plus se connecter');
// Nothing is left on the server after the test.
await tab(B, 'Profil');
await B.text('Supprimer mon compte').click();
await B.text('Supprimer pour toujours').click();
await B.id('creer-compte').waitFor();
for (const p of [A, B, A2]) check(!p.errors.filter((e) => !e.includes('voix absente')).length, `aucune erreur ${p.errors.slice(0, 2).join(' | ')}`);
await b.close();
