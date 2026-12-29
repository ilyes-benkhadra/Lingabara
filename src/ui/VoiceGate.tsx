import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { cancelDownload, download, MARGIN, useLevelVoices, voicesReady, wasRemoved } from '../audio/download';
import type { Lang, LevelId } from '../content/types';
import { LANG_NAMES, megabytes, useBase, useL } from '../i18n';
import { Bar, Btn, IconBtn, Link, Screen } from './kit';
import { Moka } from './Moka';
import { T } from './Text';

/** Niveaux que la personne a choisi d'ouvrir sans leurs voix, jusqu'à la prochaine ouverture de l'app. */
const without = new Set<string>();

/**
 * Devant ce qui parle : si les voix d'un niveau ne sont pas sur le téléphone, propose de les télécharger, puis ouvre la suite.
 * `test` : l'écoute y est notée, on n'entre pas sans les voix.
 * `review` : on ne redemande pas un niveau que la personne a supprimé exprès.
 */
export function VoiceGate({ lang, levels, kind, children }: { lang: Lang; levels: LevelId[]; kind: 'lesson' | 'test' | 'review'; children: ReactNode }) {
  const [passed, setPassed] = useState<LevelId[]>([]);
  const level = levels.find((l) => !voicesReady(lang, l) && !passed.includes(l)
    && (kind === 'test' || !without.has(`${lang}-${l}`)) && !(kind === 'review' && wasRemoved(lang, l)));
  if (!level) return children;
  const skip = () => { without.add(`${lang}-${level}`); setPassed([...passed, level]); };
  return <Gate key={level} lang={lang} level={level} onReady={() => setPassed([...passed, level])} onSkip={kind === 'test' ? undefined : skip} />;
}

function Gate({ lang, level, onReady, onSkip }: { lang: Lang; level: LevelId; onReady: () => void; onSkip?: () => void }) {
  const L = useL();
  const base = useBase();
  const router = useRouter();
  const { size, got, running, trouble } = useLevelVoices(lang, level);
  const left = size - got;
  const partial = got > 0;
  const mb = (n: number) => megabytes(n, base);

  // Quitter l'écran arrête le téléchargement : rien ne consomme du réseau sans être visible.
  useEffect(() => cancelDownload, []);
  useEffect(() => { if (voicesReady(lang, level)) onReady(); });

  const home = () => (router.canGoBack() ? router.back() : router.replace('/parcours'));
  const start = () => { download(lang, level); };
  return (
    <Screen center
      header={<IconBtn icon="back" label={L('Retour', 'Back')} onPress={home} />}
      footer={running
        ? <Btn testID="voix-annuler" kind="plain" label={L('Annuler', 'Cancel')} onPress={cancelDownload} />
        : (
          <>
            <Btn testID="voix-telecharger" kind="next" label={partial ? L(`Reprendre (${mb(left)})`, `Resume (${mb(left)})`) : L(`Télécharger (${mb(size)})`, `Download (${mb(size)})`)} onPress={start} />
            {onSkip && <Link center label={L('Continuer sans ces voix', 'Continue without these voices')} onPress={onSkip} />}
          </>
        )}
    >
      <View style={{ alignItems: 'center' }}><Moka pose={trouble ? 'oups' : 'lit'} width={190} /></View>
      <T look="title">{L(`Les voix du ${level}`, `${level} voices`)}</T>
      {running ? (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row' }}><Bar value={got / size} label={L('Téléchargement', 'Download')} height={18} /></View>
          <T look="lead" testID="voix-avance">{L(`${mb(got)} sur ${mb(size)}`, `${mb(got)} of ${mb(size)}`)}</T>
          <T>{L("Laisse cet écran ouvert. La suite s'ouvrira toute seule.", 'Keep this screen open. What comes next will open by itself.')}</T>
        </View>
      ) : trouble === 'place' ? (
        <T look="lead" testID="voix-souci">{L(`Il n'y a pas assez de place sur ce téléphone : il faut ${mb(left + MARGIN)} libres.`, `There is not enough space on this phone: ${mb(left + MARGIN)} must be free.`)}</T>
      ) : trouble === 'reseau' ? (
        <T look="lead" testID="voix-souci">{partial
          ? L('La connexion a coupé. Ce qui est déjà arrivé est gardé.', 'The connection dropped. What has already arrived is kept.')
          : L("Le téléchargement n'a pas pu commencer. Vérifie ta connexion, puis réessaie.", 'The download could not start. Check your connection, then try again.')}</T>
      ) : (
        <T look="lead">{L(
          `${LANG_NAMES[lang].fr} ${level} : ${mb(size)} à télécharger une seule fois. Ensuite, ce niveau marche sans internet.`,
          `${LANG_NAMES[lang].en} ${level}: ${mb(size)} to download just once. After that, this level works offline.`)}</T>
      )}
      {!running && onSkip && <T look="small">{L("Sans elles, la voix du téléphone lit les mots, et il n'y a pas d'exercices d'écoute pour ce niveau.", "Without them, your phone's own voice reads the words, and there are no listening exercises for this level.")}</T>}
      {!running && !onSkip && <T look="small">{L("Ce test a des questions d'écoute : il lui faut ces voix.", 'This test has listening questions, so it needs these voices.')}</T>}
    </Screen>
  );
}
