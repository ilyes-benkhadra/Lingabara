import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { removeVoices, useAllVoices, type LevelVoices } from '../../audio/download';
import { play } from '../../audio/sounds';
import { emptyState, isDone, lastWeek, shownLevel, streak } from '../../engine/progress';
import { isSolid } from '../../engine/srs';
import { LANG_NAMES, levelName, megabytes, minutes, useL } from '../../i18n';
import { flush, now, replaceAll, setSettings, useApp, useCourse } from '../../state/store';
import { message } from '../../sync/messages';
import { removeAccount, signOut, syncNow, useAccount } from '../../sync/sync';
import { Btn, Choice, Confirm, Link, Panel, Screen, Toggle } from '../../ui/kit';
import { T } from '../../ui/Text';
import { C, R } from '../../ui/theme';
import { DAILY } from '../bienvenue';

type Ask = null | 'sortir' | 'supprimer' | 'effacer';

export default function Profile() {
  const L = useL();
  const router = useRouter();
  const account = useAccount();
  const app = useApp((s) => s);
  const { lang, base, ix, cs } = useCourse();
  const [ask, setAsk] = useState<Ask>(null);
  const [error, setError] = useState<string | null>(null);
  const voices = useAllVoices();
  const here = voices.filter((v) => v.got > 0);
  const [drop, setDrop] = useState<LevelVoices | null>(null);
  const t = now();
  const week = lastWeek(app, t);
  const most = Math.max(app.settings.minutes * 60, ...week.map((d) => d.seconds));
  const words = Object.entries(cs.cards).filter(([k, m]) => k.startsWith('w:') && m.r > 0);
  const done = ix.lessons.filter((l) => isDone(cs, l.id)).length;
  const set = app.settings;
  const run = streak(app, t);
  const days = L('D L M M J V S', 'S M T W T F S').split(' ');

  const confirm = async () => {
    const a = ask;
    setAsk(null);
    setError(null);
    if (a === 'sortir') { if (await signOut()) router.replace('/bienvenue'); else setError(L('Pas de connexion : ta progression n\'est pas encore à l\'abri sur ton compte. Réessaie avec du réseau.', 'No connection: your progress is not saved to your account yet. Try again when online.')); }
    if (a === 'supprimer') { try { await removeAccount(); } catch (e) { setError(message(e, L)); } }
    if (a === 'effacer') { replaceAll(emptyState()); await flush(); router.replace('/bienvenue'); }
  };

  return (
    <Screen edges={['top']}>
      <T look="title" accessibilityRole="header">{account.pseudo ?? L('Profil', 'Profile')}</T>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 14 }}>
        <Stat n={levelName(shownLevel(cs), base)} label={LANG_NAMES[lang][base]} />
        <Stat n={`${done}/${ix.lessons.length}`} label={L('leçons', 'lessons')} />
        <Stat n={String(words.length)} label={words.length > 1 ? L('mots vus', 'words seen') : L('mot vu', words.length ? 'word seen' : 'words seen')} />
        <Stat n={String(words.filter(([, m]) => isSolid(m)).length)} label={L('bien ancrés', 'well learned')} />
        <Stat n={String(run)} label={run > 1 ? L("jours d'affilée", 'days in a row') : L("jour d'affilée", run ? 'day in a row' : 'days in a row')} />
      </View>

      <View style={{ gap: 8 }}>
        <T look="h2">{L('Cette semaine', 'This week')}</T>
        <View style={s.week} accessible accessibilityLabel={L(`${minutes(week.reduce((a, d) => a + d.seconds, 0), base)} en sept jours`, `${minutes(week.reduce((a, d) => a + d.seconds, 0), base)} in seven days`)}>
          <View style={[s.goal, { bottom: 26 + (set.minutes * 60 * 90) / most }]} />
          {week.map((d, i) => (
            <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: '62%', maxWidth: 34, height: Math.max(4, (d.seconds * 90) / most), borderRadius: 7, backgroundColor: d.seconds >= set.minutes * 60 ? C.leafEdge : d.seconds ? C.blue : C.line }} />
              <T look="small" color={i === 6 ? C.ink : C.soft}>{days[new Date(`${d.day}T12:00`).getDay()]}</T>
            </View>
          ))}
        </View>
        <T look="small">{L(`${minutes(week.reduce((a, d) => a + d.seconds, 0), base)} en sept jours. Le trait marque ton but du jour.`, `${minutes(week.reduce((a, d) => a + d.seconds, 0), base)} in seven days. The line is your daily goal.`)}</T>
      </View>

      {error && <Panel color={C.coral}><T color={C.coralInk}>{error}</T></Panel>}

      <Panel color={C.mist}>
        <T look="h2">{L('Compte', 'Account')}</T>
        {account.pseudo ? (
          <>
            <T>{L(`Connecté avec le pseudo ${account.pseudo}.`, `Signed in as ${account.pseudo}.`)}</T>
            <T look="small" testID="etat-sync">{account.state === 'en_cours' ? L('Synchronisation…', 'Syncing…') : account.state === 'hors_ligne' ? L('Pas de connexion. Ta progression sera envoyée plus tard.', 'Offline. Your progress will be sent later.') : L('Ta progression est à jour sur ton compte.', 'Your progress is up to date on your account.')}</T>
            <View>
              <Link label={L('Synchroniser maintenant', 'Sync now')} onPress={() => { syncNow(); }} />
              <Link label={L('Me déconnecter', 'Sign out')} onPress={() => setAsk('sortir')} />
              <Link label={L('Supprimer mon compte', 'Delete my account')} color={C.coralInk} onPress={() => setAsk('supprimer')} />
            </View>
          </>
        ) : (
          <>
            <T>{L("Ta progression n'est que sur ce téléphone. Un compte la garde à l'abri et te permet d'ajouter des amis.", 'Your progress is only on this phone. An account keeps it safe and lets you add friends.')}</T>
            <Btn testID="creer-compte" label={L('Créer un compte', 'Create an account')} onPress={() => router.push('/compte?mode=creer')} />
            <Link label={L("J'ai déjà un compte", 'I already have an account')} onPress={() => router.push('/compte')} />
          </>
        )}
      </Panel>

      <View style={{ gap: 6 }}>
        <T look="h2">{L('Réglages', 'Settings')}</T>
        <Toggle label={L('Sons', 'Sounds')} help={L('Les voix restent toujours disponibles.', 'Voices always stay available.')} value={set.sounds} onChange={(v) => { setSettings({ sounds: v }); if (v) play('right'); }} />
        <Toggle label={L('Vibrations', 'Vibration')} value={set.haptics} onChange={(v) => setSettings({ haptics: v })} />
        {lang === 'ar' && <Toggle label={L("Écrire l'arabe aussi en lettres latines", '')} help={L('Utile au début. Coupe-le dès que tu lis les lettres.', '')} value={set.roman} onChange={(v) => setSettings({ roman: v })} />}
        <T style={{ marginTop: 8 }}>{L('But par jour', 'Daily goal')}</T>
        <Choice options={[...new Set([...DAILY, set.minutes])].sort((a, b) => a - b).map((v) => ({ v, label: `${v} min` }))} value={set.minutes} onChange={(v) => setSettings({ minutes: v })} />
      </View>

      {voices.length > 0 && (
        <View style={{ gap: 6 }}>
          <T look="h2">{L('Voix téléchargées', 'Downloaded voices')}</T>
          <T look="small">{L("Le A1 est dans l'app et marche toujours sans internet. Les autres niveaux se téléchargent quand tu les ouvres.", 'A1 is part of the app and always works offline. Other levels download when you open them.')}</T>
          {here.map((v) => (
            <View key={v.lang + v.level} testID={`voix-${v.lang}-${v.level}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
              <View style={{ flex: 1 }}>
                <T>{`${LANG_NAMES[v.lang][base]} ${v.level}`}</T>
                <T look="small">{v.got < v.size ? L(`${megabytes(v.got, base)} sur ${megabytes(v.size, base)}, à reprendre`, `${megabytes(v.got, base)} of ${megabytes(v.size, base)}, not finished`) : megabytes(v.size, base)}</T>
              </View>
              <Link testID={`supprimer-voix-${v.lang}-${v.level}`} label={L('Supprimer', 'Delete')} color={C.coralInk} onPress={() => setDrop(v)} />
            </View>
          ))}
          {!here.length && <T>{L('Aucun pour le moment.', 'None yet.')}</T>}
        </View>
      )}

      <View>
        <Link label={L('Changer ou ajouter une langue', 'Change or add a language')} onPress={() => router.push('/langue')} />
        <Link label={L('Repasser le test de niveau', 'Retake the level test')} onPress={() => router.push('/placement')} />
        <Link label={L("Ce que l'app garde sur toi", 'What the app stores about you')} onPress={() => router.push('/confidentialite')} />
        {!account.pseudo && <Link label={L('Effacer la progression de ce téléphone', "Erase this phone's progress")} color={C.coralInk} onPress={() => setAsk('effacer')} />}
      </View>

      <Confirm open={!!drop} title={drop ? L(`Supprimer les voix : ${LANG_NAMES[drop.lang].fr} ${drop.level} ?`, `Delete the voices: ${LANG_NAMES[drop.lang].en} ${drop.level}?`) : ''}
        text={L("Ta progression est gardée. Tu pourras retélécharger ces voix en ouvrant une leçon de ce niveau.", 'Your progress is kept. You can download these voices again by opening a lesson of this level.')}
        yes={L('Supprimer', 'Delete')} no={L('Garder', 'Keep')} onNo={() => setDrop(null)} onYes={() => { if (drop) removeVoices(drop.lang, drop.level); setDrop(null); }} />
      <Confirm open={ask === 'sortir'} title={L('Te déconnecter ?', 'Sign out?')} text={L('Ta progression reste sur ton compte et disparaît de ce téléphone.', 'Your progress stays on your account and is removed from this phone.')}
        yes={L('Me déconnecter', 'Sign out')} no={L('Rester', 'Stay')} onNo={() => setAsk(null)} onYes={confirm} />
      <Confirm open={ask === 'supprimer'} danger title={L('Supprimer ton compte ?', 'Delete your account?')} text={L("Le compte, la progression en ligne et tes amis sont effacés pour toujours. La progression de ce téléphone reste ici.", 'The account, your online progress and your friends are erased for good. The progress on this phone stays here.')}
        yes={L('Supprimer pour toujours', 'Delete for good')} no={L('Garder mon compte', 'Keep my account')} onNo={() => setAsk(null)} onYes={confirm} />
      <Confirm open={ask === 'effacer'} danger title={L('Tout effacer ?', 'Erase everything?')} text={L('Sans compte, cette progression ne pourra pas être retrouvée.', 'Without an account, this progress cannot be recovered.')}
        yes={L('Tout effacer', 'Erase everything')} no={L('Garder', 'Keep')} onNo={() => setAsk(null)} onYes={confirm} />
    </Screen>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return <View><T look="title">{n}</T><T look="small">{label}</T></View>;
}

const s = StyleSheet.create({
  week: { height: 126, flexDirection: 'row', alignItems: 'flex-end', borderRadius: R.m },
  goal: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: C.yuzuEdge, opacity: 0.6 },
});
