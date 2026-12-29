import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { play } from '../../audio/sounds';
import { PROGRAMME } from '../../content/generated';
import { LEVEL_IDS, type LevelId } from '../../content/types';
import { examOpen, finishTest, recordAnswer, score, testOk, testOpen, type Result } from '../../engine/progress';
import { EXAM_MINUTES, EXAM_PHRASES, EXAM_QUESTIONS, EXAM_WORDS, levelExam, PASS, UNIT_QUESTIONS, unitTest, type Question } from '../../engine/questions';
import { useL } from '../../i18n';
import { getState, now, touchTime, updateCourse, useCourse } from '../../state/store';
import { Btn, Confirm, IconBtn, Panel, Screen } from '../../ui/kit';
import { Mistakes } from '../../ui/Mistakes';
import { Moka } from '../../ui/Moka';
import { Quiz } from '../../ui/Quiz';
import { T } from '../../ui/Text';
import { VoiceGate } from '../../ui/VoiceGate';
import { C } from '../../ui/theme';

/** Test d'une unité (A1.u01) ou examen d'un niveau (A1). */
export default function TestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, ix, cs } = useCourse();
  const unit = ix.unitById.get(id);
  const level = unit?.level ?? ix.levels.find((x) => x.id === id)?.id;
  if (!level || !(unit ? testOpen(ix, cs, unit) : examOpen(ix, cs, level))) return <Redirect href="/parcours" />;
  return <VoiceGate lang={lang} levels={[level]} kind="test"><Test id={id} /></VoiceGate>;
}

function Test({ id }: { id: string }) {
  const L = useL();
  const router = useRouter();
  const { lang, base, ix, cs } = useCourse();
  const [view, setView] = useState<'intro' | 'quiz' | 'score'>('intro');
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [ok, setOk] = useState(false);
  const [warning, setWarning] = useState(false);
  useEffect(() => { touchTime(true); }, []);

  const unit = ix.unitById.get(id);
  const level = ix.levels.find((x) => x.id === id);

  const total = unit ? UNIT_QUESTIONS : EXAM_QUESTIONS;
  const need = Math.ceil(total * PASS);
  const home = () => (router.canGoBack() ? router.back() : router.replace('/parcours'));
  const start = () => {
    const s = getState();
    const used = s.courses[s.lang!]?.tests[id]?.used ?? [];
    setQuiz(unit ? unitTest(ix, unit, used, Math.random) : levelExam(ix, level!.units.filter((u) => u.n > 0), used, Math.random));
    setView('quiz');
  };
  /** Un examen est long : on prévient toujours du temps avant de le lancer. */
  const begin = () => (unit ? start() : setWarning(true));
  const [from, to] = EXAM_MINUTES;
  const warn = (
    <Confirm open={warning} title={L(`Prévois ${from} à ${to} minutes`, `Allow ${from} to ${to} minutes`)}
      text={L(`L'examen se fait d'une traite : ${EXAM_WORDS} mots, puis ${EXAM_PHRASES} phrases. Mets-toi au calme, avec le son. Si tu t'arrêtes avant la fin, il faudra tout recommencer.`,
        `You take the exam in one go: ${EXAM_WORDS} words, then ${EXAM_PHRASES} sentences. Find a quiet place and turn the sound on. If you stop before the end, you will have to start over.`)}
      yes={L("Commencer l'examen", 'Start the exam')} no={L('Plus tard', 'Later')} onNo={() => setWarning(false)} onYes={() => { setWarning(false); start(); }} />
  );
  const title = unit ? (unit.n ? L(`Test de l'unité ${unit.n}`, `Unit ${unit.n} test`) : L("Test de l'alphabet", 'Alphabet test')) : L(`Examen ${id}`, `${id} exam`);

  if (view === 'quiz') {
    return (
      <Quiz key={quiz.map((q) => q.id).join()} ix={ix} questions={quiz} onQuit={() => setView('intro')} quitText={L('Cet essai ne comptera pas.', "This attempt won't count.")}
        onAnswer={(r) => updateCourse((c) => recordAnswer(c, r, now()))}
        onEnd={(rs) => {
          let passed = false;
          updateCourse((c) => { const f = finishTest(c, id, rs, now()); passed = f.ok; return f.cs; });
          setOk(passed);
          setResults(rs);
          play(passed ? (unit ? 'unit' : 'level') : 'retry');
          setView('score');
        }} />
    );
  }

  if (view === 'score') {
    const { good } = score(results);
    const next = unit ? null : (LEVEL_IDS[LEVEL_IDS.indexOf(id as LevelId) + 1] as LevelId | undefined);
    const plan = next && PROGRAMME.find((p) => p.id === next);
    const written = next && ix.levels.some((x) => x.id === next);
    const following = unit && ix.units[unit.index + 1]?.level === unit.level ? ix.units[unit.index + 1] : undefined;
    return (
      <Screen footer={ok
        ? <Btn testID="epreuve-finie" kind="next" label={L('Retour au parcours', 'Back to the path')} onPress={home} />
        : (
          <>
            <Btn testID="refaire" kind="next" label={L('Réessayer avec de nouvelles questions', 'Try again with new questions')} onPress={begin} />
            <Btn kind="plain" label={L("Réviser d'abord", 'Review first')} onPress={() => router.replace(unit ? `/paquet/${unit.id}` : '/revision')} />
          </>
        )}>
        <View style={{ alignItems: 'center' }}><Moka pose={ok ? 'bravo' : 'oups'} width={ok && !unit ? 240 : 180} /></View>
        <View style={{ gap: 6 }}>
          <T look="hero" testID="score">{L(`${good} sur ${total}`, `${good} out of ${total}`)}</T>
          <T look="lead">{!ok
            ? L(`Il faut ${need} bonnes réponses. Revois ce qui a coincé, puis réessaie quand tu veux.`, `You need ${need} right answers. Go over what was hard, then try again whenever you like.`)
            : unit
              ? L(`Tu sais maintenant : ${unit.unit.goal.toLowerCase()}.`, `You can now: ${unit.unit.goal.toLowerCase()}.`)
              : L(`Tu as le niveau ${id}.`, `You have reached ${id}.`)}</T>
        </View>
        {ok && following && <Panel color={C.mist}><T look="label">{L('Unité débloquée', 'Unit unlocked')}</T><T look="h2">{following.unit.goal}</T></Panel>}
        {ok && plan && (
          <Panel color={C.yuzuSoft} edge={C.yuzu}>
            <T look="h2">{L(`Niveau ${next} débloqué`, `Level ${next} unlocked`)}</T>
            <T>{written ? plan.goal[base] : L(`${plan.goal[base]}. Ses ${plan.lessons} leçons arrivent dans une prochaine version. En attendant, tes révisions continuent.`, `${plan.goal[base]}. Its ${plan.lessons} lessons will come in a future version. Until then, your reviews go on.`)}</T>
          </Panel>
        )}
        <Mistakes lang={lang} results={results} />
        {warn}
      </Screen>
    );
  }

  const done = testOk(cs, id);
  const best = cs.tests[id]?.best;
  return (
    <Screen header={<IconBtn icon="back" label={L('Retour au parcours', 'Back to the path')} onPress={home} />}
      footer={<Btn testID="demarrer" kind={done ? 'main' : 'next'} label={done ? L('Repasser le test', 'Take it again') : L('Commencer', 'Start')} onPress={begin} />} center>
      <View style={{ alignItems: 'center' }}><Moka pose="lit" width={190} /></View>
      <T look="title">{title}</T>
      <T look="lead">{unit ? unit.unit.goal : PROGRAMME.find((p) => p.id === id)!.goal[base]}</T>
      <T>{unit
        ? L(`${total} questions sur toute l'unité, une seule réponse par question. Il en faut ${need} justes pour ouvrir l'unité suivante.`,
          `${total} questions on the whole unit, one answer per question. You need ${need} right to open the next unit.`)
        : L(`${EXAM_WORDS} mots de vocabulaire et ${EXAM_PHRASES} phrases, pris dans tout le niveau. Une seule réponse par question. Il en faut ${need} justes sur ${total} pour débloquer le niveau suivant.`,
          `${EXAM_WORDS} vocabulary words and ${EXAM_PHRASES} sentences, from the whole level. One answer per question. You need ${need} right out of ${total} to unlock the next level.`)}</T>
      {best !== undefined && <T look="small">{L(`Meilleur score : ${best} %`, `Best score: ${best}%`)}</T>}
      {warn}
    </Screen>
  );
}
