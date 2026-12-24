import { useRouter } from 'expo-router';
import { APP_NAME } from '../brand';
import { useL } from '../i18n';
import { IconBtn, Screen } from '../ui/kit';
import { T } from '../ui/Text';

export default function Privacy() {
  const L = useL();
  const router = useRouter();
  const parts: [string, string][] = [
    [L('Sans compte', 'Without an account'), L('Tout reste sur ce téléphone. Rien de ce que tu fais n\'est envoyé.', 'Everything stays on this phone. Nothing you do is sent.')],
    [L('Avec un compte', 'With an account'), L(
      "Sont gardés en ligne : ton pseudo, ton mot de passe sous une forme illisible, si tu as moins de 15 ans et la date de l'accord d'un parent, ta progression (langues, leçons, mots, temps passé, réglages) et la liste de tes amis.",
      'Stored online: your nickname, your password in an unreadable form, whether you are under 15 and when a parent agreed, your progress (languages, lessons, words, time spent, settings) and your list of friends.')],
    [L('Ce qui n\'est jamais demandé', 'Never asked for'), L('Ni nom, ni adresse e-mail, ni numéro, ni photo, ni position. Pas de publicité, pas de mesure d\'audience, pas de messagerie.', 'No name, email, phone number, photo or location. No ads, no tracking, no messaging.')],
    [L('Ce que voient tes amis', 'What your friends see'), L("Seulement les personnes que tu as acceptées : tes langues, ton niveau, ton nombre de leçons et de mots, tes jours d'affilée et ton temps de la semaine.", 'Only people you accepted: your languages, level, number of lessons and words, your streak and your time this week.')],
    [L('Où', 'Where'), L("Chez l'hébergeur Supabase, sur des serveurs situés à Paris. Pour limiter les abus, une empreinte de l'adresse internet est gardée au plus une heure lors de la création d'un compte.", 'With the hosting company Supabase, on servers in Paris. To limit abuse, a fingerprint of the internet address is kept for an hour at most when an account is created.')],
    [L('Les voix à télécharger', 'Voices to download'), L("Les voix des niveaux après le A1 viennent du site GitHub. Comme tout site, il voit l'adresse internet du téléphone, mais ni ton pseudo ni ta progression.", 'Voices for the levels after A1 come from the GitHub website. Like any website, it sees your phone\'s internet address, but neither your nickname nor your progress.')],
    [L('Tout effacer', 'Delete everything'), L('Profil, puis « Supprimer mon compte ». Le compte, la progression en ligne et les amitiés sont effacés tout de suite, sans retour possible.', 'Profile, then “Delete my account”. The account, online progress and friendships are erased at once, for good.')],
  ];
  return (
    <Screen header={<IconBtn icon="back" label={L('Retour', 'Back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <T look="title">{L(`Ce que ${APP_NAME} garde sur toi`, `What ${APP_NAME} stores about you`)}</T>
      {parts.map(([a, b]) => <T key={a}><T look="h2">{a}</T>{'\n'}{b}</T>)}
    </Screen>
  );
}
