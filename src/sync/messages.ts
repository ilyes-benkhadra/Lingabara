import { Failure, PASSWORD_MIN, type ApiError } from './api';

type LFn = (fr: string, en: string) => string;

/** Dit ce qui n'a pas marché et quoi faire. */
export function message(e: unknown, L: LFn): string {
  const code: ApiError = e instanceof Failure ? e.code : 'inconnue';
  switch (code) {
    case 'reseau': return L('Pas de connexion. Ta progression reste sur ce téléphone, réessaie plus tard.', 'No connection. Your progress is safe on this phone, try again later.');
    case 'pseudo_pris': return L('Ce pseudo est déjà pris, choisis-en un autre.', 'This nickname is taken, pick another one.');
    case 'pseudo_invalide': return L('3 à 20 lettres sans accent, chiffres, tiret ou tiret bas.', '3 to 20 letters without accents, digits, dash or underscore.');
    case 'mot_de_passe_court': return L(`Au moins ${PASSWORD_MIN} caractères.`, `At least ${PASSWORD_MIN} characters.`);
    case 'accord_parent': return L("Avant 15 ans, il faut l'accord d'un parent.", 'Under 15, a parent has to agree.');
    case 'identifiants': return L('Pseudo ou mot de passe incorrect.', 'Wrong nickname or password.');
    case 'code_faux': return L('Ce code ne correspond pas à ce pseudo.', 'This code does not match this nickname.');
    case 'trop_essais': return L("Trop d'essais. Attends une heure avant de recommencer.", 'Too many attempts. Wait an hour before trying again.');
    case 'introuvable': return L("Personne n'a ce pseudo. Vérifie l'orthographe.", 'Nobody has this nickname. Check the spelling.');
    case 'toi_meme': return L("C'est ton propre pseudo.", 'That is your own nickname.');
    case 'deconnecte': return L('Reconnecte-toi à ton compte.', 'Please sign in again.');
    default: return L("Le service ne répond pas comme prévu. Réessaie dans un moment.", 'The service is not responding as expected. Try again in a moment.');
  }
}
