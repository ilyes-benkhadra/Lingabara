import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { play } from '../audio/sounds';
import { PLACEMENT, PROGRAMME } from '../content/generated';
import { LEVEL_IDS } from '../content/types';
import { answerPlacement, placementResult, startPlacement, type Placement } from '../engine/placement';
import { applyPlacement } from '../engine/progress';
import { LANG_NAMES, useL } from '../i18n';
import { now, touchTime, updateCourse, useCourse } from '../state/store';
import { Bar, Btn, Confirm, IconBtn, Panel, Screen } from '../ui/kit';
import { Moka } from '../ui/Moka';
import { QuestionView } from '../ui/QuestionView';
import { T } from '../ui/Text';
import { C, MAX } from '../ui/theme';

/** Placement test, from A1 to C2. It stops as soon as it has found the level. */
export default function PlacementScreen() {
  const L = useL();
  const router = useRouter();
  const { lang, base, ix } = useCourse();
  const [view, setView] = useState<'intro' | 'test' | 'end'>('intro');
  const [p, setP] = useState<Placement>(() => startPlacement(ix, Math.random));
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { touchTime(true); }, []);
  const home = () => router.replace('/parcours');

  if (view === 'intro') {
    return (
      <Screen center header={<IconBtn icon="close" label={L('Fermer', 'Close')} onPress={home} />} footer={(
        <>
          <Btn testID="demarrer" kind="next" label={L('Commencer le test', 'Start the test')} onPress={() => setView('test')} />
          <Btn kind="plain" label={lang === 'ar' ? L("Je ne lis pas l'alphabet arabe", "I can't read Arabic letters") : L('Partir de zéro', 'Start from zero')} onPress={home} />
        </>
      )}>
        <View style={{ alignItems: 'center' }}><Moka pose="lit" width={190} /></View>
        <T look="title">{L('Trouvons ton niveau', "Let's find your level")}</T>
        <T look="lead">{L(
          "Entre 12 et 40 questions courtes, de plus en plus difficiles tant que tu réponds juste. Si tu ne sais pas, dis-le : deviner te placerait trop loin.",
          "Between 12 and 40 short questions, harder and harder as long as you get them right. If you don't know, say so: guessing would place you too far ahead.")}</T>
        {lang === 'ar' && <T>{L("Le test est écrit en lettres arabes. Si tu ne les lis pas encore, commence par les cinq leçons d'alphabet.", '')}</T>}
      </Screen>
    );
  }

  if (view === 'end') {
    const r = placementResult(ix, p);
    const goal = PROGRAMME.find((x) => x.id === r.estimate);
    const over = r.allKnown;
    const last = ix.levels[ix.levels.length - 1].id;
    const next = LEVEL_IDS[LEVEL_IDS.indexOf(last) + 1];
    return (
      <Screen footer={<Btn testID="placement-fini" kind="next" label={L('Voir mon parcours', 'See my path')} onPress={home} />}>
        <View style={{ alignItems: 'center' }}><Moka pose="bravo" width={200} /></View>
        <View style={{ gap: 4 }}>
          <T look="label" color={C.deep}>{L(`Ton niveau estimé en ${LANG_NAMES[lang].fr.toLowerCase()}`, `Your estimated level in ${LANG_NAMES[lang].en}`)}</T>
          <T look="hero" testID="niveau" style={{ fontSize: 56, lineHeight: 62 }}>{r.estimate === 'A0' ? L('Débutant', 'Beginner') : r.estimate}</T>
          {goal && <T look="lead">{goal.goal[base]}</T>}
        </View>
        <Panel color={C.mist}>
          {over ? (
            <>
              <T look="h2">{L('Tout est ouvert', 'Everything is open')}</T>
              <T>{r.estimate === last
                ? L(`Tu maîtrises le ${last}. Toutes les leçons et les examens restent accessibles${next ? `, et le ${next} arrivera dans une prochaine version` : ''}.`,
                  `You master ${last}. All the lessons and exams stay open${next ? `, and ${next} will come in a future version` : ''}.`)
                : L(`Les leçons écrites pour le moment vont jusqu'au ${last}, en dessous de ton niveau. Elles sont toutes ouvertes, avec les cartes. Le niveau ${r.estimate} arrivera dans une prochaine version.`,
                  `The lessons written so far go up to ${last}, which is below your level. They are all open, cards included. Level ${r.estimate} will come in a future version.`)}</T>
            </>
          ) : (
            <>
              <T look="h2">{r.unitsKnown.length ? L(`Tu commences au ${r.start!.level}, unité ${r.start!.n}`, `You start at ${r.start!.level}, unit ${r.start!.n}`) : L('Tu commences au début', 'You start at the beginning')}</T>
              <T>{r.unitsKnown.length
                ? L(`${r.start!.unit.goal}. Les unités d'avant sont validées et leurs mots passeront en révision, pour vérifier.`, `${r.start!.unit.goal}. Earlier units are marked as passed, and their words will come up in reviews, just to check.`)
                : L('Le chemin est tracé, une leçon à la fois.', 'The path is ready, one lesson at a time.')}</T>
            </>
          )}
        </Panel>
        <T look="small">{L("C'est une estimation rapide de vocabulaire et de grammaire, pas un diplôme. Elle ne mesure ni l'oral ni l'écriture longue.", 'This is a quick estimate based on vocabulary and grammar, not a certificate. It does not measure speaking or longer writing.')}</T>
      </Screen>
    );
  }

  const i = p.results.length;
  const q = p.questions[i];
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={{ width: '100%', maxWidth: MAX, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 20, paddingTop: 6 }}>
        <IconBtn icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={() => setLeaving(true)} />
        <Bar value={Math.min(0.96, p.asked / (p.level ? 40 : 18))} label={L('Avancement', 'Progress')} />
        <T look="label" style={{ minWidth: 40, textAlign: 'right' }}>{String(p.asked + 1)}</T>
      </View>
      <QuestionView key={`${p.asked}-${q.id}`} silent ix={ix} q={q} onNext={() => {}} onAnswer={(ok) => {
        touchTime();
        const next = answerPlacement(ix, PLACEMENT[lang](), p, ok, Math.random);
        setP(next);
        if (next.done) {
          updateCourse((c) => applyPlacement(ix, c, placementResult(ix, next), now(), Math.random));
          play('unit');
          setView('end');
        }
      }} />
      <Confirm open={leaving} title={L('Arrêter le test ?', 'Stop the test?')} text={L('Tu pourras le refaire depuis ton profil.', 'You can take it again from your profile.')} yes={L('Arrêter', 'Stop')} no={L('Continuer', 'Keep going')} danger
        onNo={() => setLeaving(false)} onYes={() => { setLeaving(false); home(); }} />
    </SafeAreaView>
  );
}
