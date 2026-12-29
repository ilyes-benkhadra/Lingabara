import { useLocalSearchParams, useRouter, Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { mutedLevels } from '../../audio/download';
import { play } from '../../audio/sounds';
import type { LessonRef } from '../../engine/course';
import {
  exerciseKeys, finishExercises, finishGrammar, finishLesson, finishVocab, lessonReviewKeys, recordAnswer, saveVocab, score, STAGES, streak, testOpen, lessonOpen, type Result, type Stage,
} from '../../engine/progress';
import { grammarKey, lessonExercises, LESSON_GRAMMAR, LESSON_QUESTIONS, LESSON_WORDS, PASS, reviewQuestion, wordKey, type Question } from '../../engine/questions';
import { useL } from '../../i18n';
import { getState, now, touchTime, updateCourse, useApp, useCourse } from '../../state/store';
import { ArabicKeyboard } from '../../ui/ArabicKeyboard';
import { Icon, type IconName } from '../../ui/Icon';
import { Btn, IconBtn, Link, Screen } from '../../ui/kit';
import { GrammarStage, VocabStage } from '../../ui/Lesson';
import { Mistakes } from '../../ui/Mistakes';
import { Moka } from '../../ui/Moka';
import { Quiz } from '../../ui/Quiz';
import { Rich, T } from '../../ui/Text';
import { VoiceGate } from '../../ui/VoiceGate';
import { C, R } from '../../ui/theme';

type View_ = 'plan' | 'vocab' | 'grammar' | 'exos' | 'score' | 'review' | 'end';

export default function LessonScreen() {
  const { id, grammaire } = useLocalSearchParams<{ id: string; grammaire?: string }>();
  const { lang, ix, cs } = useCourse();
  const l = ix.lessonById.get(id);
  // Les essais automatiques ouvrent directement une page de grammaire. Absent de l'app livrée (la variable n'y est pas définie).
  const direct = !!process.env.EXPO_PUBLIC_ESSAIS && !!grammaire;
  if (!l || (!direct && !lessonOpen(ix, cs, l))) return <Redirect href="/parcours" />;
  return <VoiceGate key={l.id} lang={lang} levels={[l.level]} kind="lesson"><Lesson l={l} first={direct ? 'grammar' : 'plan'} /></VoiceGate>;
}

function Lesson({ l, first }: { l: LessonRef; first: View_ }) {
  const L = useL();
  const router = useRouter();
  const { lang, ix, cs } = useCourse();
  const days = useApp((s) => streak(s, now()));
  const st = cs.lessons[l.id]?.st ?? 'vocab';
  const [view, setView] = useState<View_>(first);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [ok, setOk] = useState(false);
  const [wasDone] = useState(st === 'done');
  const need = Math.ceil(LESSON_QUESTIONS * PASS);
  const mine = new Set([grammarKey(l), ...l.lesson.words.map(wordKey)]);
  const hasEarlier = Object.keys(cs.cards).some((k) => !mine.has(k));

  useEffect(() => { touchTime(true); }, []);

  const course = () => { const s = getState(); return s.courses[s.lang!]!; };
  const startExos = () => {
    const missed = new Set(results.filter((r) => !r.ok).map((r) => r.question.key));
    const c = course();
    const older = exerciseKeys(c, l, now());
    const used = [...older.flatMap((k) => c.cards[k].q ?? []), ...(c.lessons[l.id]?.used ?? [])];
    setQuiz(lessonExercises(ix, l, used, missed, Math.random, older, mutedLevels(lang)));
    setView('exos');
  };
  /** Révision des leçons d'avant : d'abord les fautes, puis ce qui est dû, puis le plus fragile. */
  const startReview = () => {
    const c = course();
    const muted = mutedLevels(lang);
    const qs = lessonReviewKeys(c, l, now())
      .map((k) => reviewQuestion(ix, k, c.cards[k].s, c.cards[k].q, Math.random, muted)).filter((q): q is Question => !!q);
    if (!qs.length) { finish(); return; }
    setQuiz(qs);
    setView('review');
  };
  const finish = () => {
    updateCourse((c) => finishLesson(c, l, now()));
    play('lesson');
    setView('end');
  };
  const run = (stage: Stage) => {
    touchTime(true);
    if (stage === 'vocab' || stage === 'grammar') setView(stage);
    else if (stage === 'exos') startExos();
    else startReview();
  };
  const home = () => (router.canGoBack() ? router.back() : router.replace('/parcours'));

  if (view === 'vocab') {
    return (
      <VocabStage ix={ix} l={l} from={st === 'vocab' ? cs.lessons[l.id]?.v ?? 0 : 0} onSeen={(n) => updateCourse((c) => saveVocab(c, l, n))}
        onQuit={() => setView('plan')} onDone={() => { updateCourse((c) => finishVocab(c, l, now())); play('step'); setView(st === 'vocab' ? 'grammar' : 'plan'); }} />
    );
  }
  if (view === 'grammar') {
    return (
      <GrammarStage ix={ix} l={l} onQuit={() => (first === 'grammar' ? home() : setView('plan'))} doneLabel={st === 'vocab' || st === 'grammar' ? L('Passer aux exercices', 'Go to the exercises') : L("J'ai compris", 'Got it')}
        onDone={() => { const next = st === 'grammar'; updateCourse((c) => finishGrammar(c, l, now())); play('step'); if (next) startExos(); else setView('plan'); }} />
    );
  }
  if (view === 'exos') {
    return (
      <Quiz key={quiz[0].id + results.length} ix={ix} questions={quiz} onQuit={() => setView('plan')}
        quitText={L('Cet essai ne comptera pas. Les mots et la grammaire restent acquis.', "This attempt won't count. Your words and grammar are kept.")}
        note={L("Ce point reviendra dans tes révisions.", 'This will come back in your reviews.')}
        onAnswer={(r) => updateCourse((c) => recordAnswer(c, r, now(), l.id))}
        onEnd={(rs) => {
          let passed = false;
          updateCourse((c) => { const f = finishExercises(c, l, rs); passed = f.ok; return f.cs; });
          setOk(passed);
          setResults(rs);
          play(passed ? 'step' : 'retry');
          setView('score');
        }} />
    );
  }
  if (view === 'review') {
    return (
      <Quiz key="review" ix={ix} questions={quiz} onQuit={() => setView('plan')} onAnswer={(r) => updateCourse((c) => recordAnswer(c, r, now(), l.id))}
        quitText={L('Il reste quelques questions de révision pour finir la leçon.', 'A few review questions are left to finish the lesson.')} onEnd={finish} />
    );
  }
  if (view === 'score') {
    const { good, total } = score(results);
    return (
      <Screen footer={ok
        ? <Btn testID="vers-revision" kind="next" label={st === 'done' || !hasEarlier ? L('Terminer', 'Finish') : L('Réviser les leçons passées', 'Review earlier lessons')} onPress={() => (st === 'done' ? home() : startReview())} />
        : (
          <>
            <Btn testID="refaire" kind="next" label={L('Refaire avec de nouvelles questions', 'Try again with new questions')} onPress={startExos} />
            <Btn kind="plain" label={L('Relire la leçon avant', 'Read the lesson again first')} onPress={() => setView('plan')} />
          </>
        )}>
        <View style={{ alignItems: 'center' }}><Moka pose={ok ? 'bravo' : 'oups'} width={170} /></View>
        <View style={{ gap: 6 }}>
          <T look="hero" testID="score">{L(`${good} sur ${total}`, `${good} out of ${total}`)}</T>
          <T look="lead">{ok
            ? L('Les exercices sont validés.', 'You passed the exercises.')
            : L(`Il faut ${need} bonnes réponses pour passer à la suite. Les mots et la grammaire sont gardés, seuls les exercices sont à refaire.`,
              `You need ${need} right answers to move on. Your words and grammar are kept: only the exercises need another go.`)}</T>
        </View>
        <Mistakes lang={lang} results={results} />
      </Screen>
    );
  }
  if (view === 'end') {
    const unitReady = !wasDone && testOpen(ix, cs, l.unit) && l.unit.lessons[l.unit.lessons.length - 1] === l;
    return (
      <Screen center footer={<Btn testID="lecon-finie" kind="next" label={unitReady ? L("Voir le test de l'unité", 'See the unit test') : L('Retour au parcours', 'Back to the path')}
        onPress={() => (unitReady ? router.replace(`/epreuve/${l.unit.id}`) : home())} />}>
        <View style={{ alignItems: 'center' }}><Moka pose="bravo" width={220} /></View>
        <T look="hero" center>{L('Leçon terminée', 'Lesson complete')}</T>
        <T look="lead" center>{L(
          `${l.lesson.words.length} mots et une règle de plus. Ils reviendront juste avant que tu les oublies.`,
          `${l.lesson.words.length} more words and one more rule. They will come back just before you forget them.`)}</T>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
          <Icon name="flame" size={30} />
          <T look="h2">{days > 1 ? L(`${days} jours d'affilée`, `${days} days in a row`) : L('Premier jour, reviens demain', 'Day one, come back tomorrow')}</T>
        </View>
      </Screen>
    );
  }

  const at = STAGES.indexOf(st);
  const rows: { stage: Stage; title: string; detail: string }[] = [
    { stage: 'vocab', title: L('Vocabulaire', 'Vocabulary'), detail: L(`${l.lesson.words.length} mots, avec la voix et une phrase`, `${l.lesson.words.length} words, with audio and a sentence`) },
    { stage: 'grammar', title: L('Grammaire', 'Grammar'), detail: l.lesson.grammar.title },
    { stage: 'exos', title: L('Exercices', 'Exercises'), detail: L(`${LESSON_WORDS} mots et ${LESSON_GRAMMAR} questions de grammaire, ${need} bonnes réponses pour passer`, `${LESSON_WORDS} words and ${LESSON_GRAMMAR} grammar questions, ${need} right answers to pass`) },
    { stage: 'review', title: L('Révision', 'Review'), detail: L("Quelques questions des leçons d'avant", 'A few questions from earlier lessons') },
  ];
  return (
    <Screen
      header={<IconBtn icon="back" label={L('Retour au parcours', 'Back to the path')} onPress={home} />}
      footer={st === 'done'
        ? <Btn testID="demarrer" label={L('Refaire les exercices', 'Redo the exercises')} onPress={() => run('exos')} />
        : <Btn testID="demarrer" kind="next" label={at === 0 && !cs.lessons[l.id]?.v ? L('Commencer', 'Start') : L('Continuer', 'Continue')} onPress={() => run(st)} />}
    >
      <View style={{ gap: 4 }}>
        <T look="label" color={C.deep}>{l.unit.n ? L(`Unité ${l.unit.n}, leçon ${l.n}`, `Unit ${l.unit.n}, lesson ${l.n}`) : L(`Alphabet, leçon ${l.n}`, `Alphabet, lesson ${l.n}`)}</T>
        <T look="title" style={{ fontSize: 31, lineHeight: 36 }}>{l.lesson.title}</T>
        <T color={C.soft}>{l.unit.unit.goal}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tool testID="flashcards" icon="cards" label={L('Flashcards', 'Flashcards')} onPress={() => router.push(`/flashcards/${l.id}`)} />
        <Tool testID="recap" icon="tips" label={L('Récap grammaire', 'Grammar recap')} onPress={() => router.push(`/recap/${l.id}`)} />
      </View>
      <View style={{ gap: 4 }}>
        {rows.map((r, i) => {
          const passed = i < at;
          const can = passed || i === at;
          const open = can && r.stage !== 'review' && !(r.stage === 'exos' && st === 'review');
          return (
            <Pressable key={r.stage} testID={`etape-${r.stage}`} accessibilityRole="button" accessibilityState={{ disabled: !open }} disabled={!open} onPress={() => { play('tap'); run(r.stage); }}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
              <View style={[s.dot, passed ? { backgroundColor: C.leaf, borderColor: C.leafEdge } : i === at ? { backgroundColor: C.yuzu, borderColor: C.yuzuEdge } : null]}>
                {passed ? <Icon name="check" size={22} color={C.leafInk} /> : <T look="h2" color={i === at ? C.ink : C.faint}>{String(i + 1)}</T>}
              </View>
              <View style={{ flex: 1 }}>
                <T look="h2" color={can ? C.ink : C.soft}>{r.title}</T>
                <Rich look="small">{r.detail}</Rich>
              </View>
              {passed && open && <Icon name="next" size={22} color={C.faint} />}
            </Pressable>
          );
        })}
      </View>
      {lang === 'ar' && !l.unit.n && <ArabicKeyboard />}
      {!!cs.lessons[l.id]?.best && <T look="small">{L(`Meilleur score : ${cs.lessons[l.id].best} %`, `Best score: ${cs.lessons[l.id].best}%`)}</T>}
      {st === 'done' && <Link label={L('Voir les cartes de cette unité', 'See the cards of this unit')} onPress={() => router.push(`/paquet/${l.unit.id}`)} />}
    </Screen>
  );
}

/** Un raccourci de la page de leçon, ouvert à tout moment. */
function Tool({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => { play('tap'); onPress(); }} style={({ pressed }) => [s.tool, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={28} color={C.deep} />
      <T look="label" color={C.ink} center>{label}</T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tool: { flex: 1, minHeight: 84, borderRadius: R.m, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingVertical: 8 },
  dot: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' },
});
