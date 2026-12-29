import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { mutedLevels } from '../audio/download';
import { play } from '../audio/sounds';
import { dueKeys, recordAnswer, reviewKeys, score, type Result } from '../engine/progress';
import { levelsOf, reviewQuestion, type Question } from '../engine/questions';
import { useL } from '../i18n';
import { getState, now, touchTime, updateCourse, useCourse } from '../state/store';
import { Btn, IconBtn, Screen } from '../ui/kit';
import { Mistakes } from '../ui/Mistakes';
import { Moka } from '../ui/Moka';
import { Quiz } from '../ui/Quiz';
import { T } from '../ui/Text';
import { VoiceGate } from '../ui/VoiceGate';

const ROUND = 12;

/** Révision espacée : ce qui est dû aujourd'hui, mots et grammaire mélangés. */
export default function ReviewScreen() {
  const { lang, ix, cs } = useCourse();
  const [levels] = useState(() => levelsOf(ix, reviewKeys(cs, now(), ROUND)));
  return <VoiceGate lang={lang} levels={levels} kind="review"><Review /></VoiceGate>;
}

function Review() {
  const L = useL();
  const router = useRouter();
  const { lang, ix, cs } = useCourse();
  const build = () => {
    const s = getState();
    const c = s.courses[s.lang!];
    if (!c) return [];
    const muted = mutedLevels(lang);
    return reviewKeys(c, now(), ROUND).map((k) => reviewQuestion(ix, k, c.cards[k].s, c.cards[k].q, Math.random, muted)).filter((q): q is Question => !!q);
  };
  const [quiz, setQuiz] = useState(build);
  const [results, setResults] = useState<Result[] | null>(null);
  useEffect(() => { touchTime(true); }, []);
  const home = () => (router.canGoBack() ? router.back() : router.replace('/parcours'));

  if (!quiz.length) {
    return (
      <Screen center header={<IconBtn icon="back" label={L('Retour', 'Back')} onPress={home} />} footer={<Btn label={L('Retour au parcours', 'Back to the path')} onPress={home} />}>
        <View style={{ alignItems: 'center' }}><Moka pose="dort" width={230} /></View>
        <T look="title">{L('Rien à revoir', 'Nothing to review')}</T>
        <T look="lead">{L('Fais une première leçon : ses mots reviendront ici au bon moment.', 'Take your first lesson: its words will come back here at the right time.')}</T>
      </Screen>
    );
  }
  if (results) {
    const { good, total } = score(results);
    const left = dueKeys(cs, now()).length;
    return (
      <Screen footer={(
        <>
          {left > 0 && <Btn kind="next" label={L(`Continuer (${left})`, `Keep going (${left})`)} onPress={() => { setQuiz(build()); setResults(null); }} />}
          <Btn testID="revision-finie" kind={left ? 'plain' : 'next'} label={L('Retour au parcours', 'Back to the path')} onPress={home} />
        </>
      )}>
        <View style={{ alignItems: 'center' }}><Moka pose="bravo" width={170} /></View>
        <T look="hero">{L(`${good} sur ${total}`, `${good} out of ${total}`)}</T>
        <T look="lead">{L('Ce que tu sais reviendra plus tard, ce que tu as raté reviendra vite.', 'What you know will come back later, what you missed will come back soon.')}</T>
        <Mistakes lang={lang} results={results} />
      </Screen>
    );
  }
  return (
    <Quiz key={quiz.map((q) => q.id).join()} ix={ix} questions={quiz} onQuit={home} onAnswer={(r) => updateCourse((c) => recordAnswer(c, r, now()))}
      onEnd={(rs) => { play('lesson'); setResults(rs); }} />
  );
}
