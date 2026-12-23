import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CourseIndex } from '../engine/course';
import type { Result } from '../engine/progress';
import type { Question } from '../engine/questions';
import { useL } from '../i18n';
import { touchTime } from '../state/store';
import { Bar, Confirm, IconBtn } from './kit';
import { QuestionView } from './QuestionView';
import { T } from './Text';
import { C, MAX } from './theme';

/** Une série de questions, une seule réponse par question. `onAnswer` reçoit chaque réponse dès qu'elle est donnée. */
export function Quiz({ ix, questions, onAnswer, onEnd, onQuit, quitText, note }: {
  ix: CourseIndex; questions: Question[]; onAnswer?: (r: Result) => void; onEnd: (rs: Result[]) => void; onQuit: () => void;
  /** ce que l'on perd en partant maintenant ; sans texte, on part sans confirmation */
  quitText?: string;
  note?: string;
}) {
  const L = useL();
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [leaving, setLeaving] = useState(false);
  const q = questions[i];

  const answer = (ok: boolean) => {
    const r = { question: q, ok };
    setResults((rs) => [...rs, r]);
    touchTime();
    onAnswer?.(r);
  };
  const next = () => { if (i + 1 < questions.length) setI(i + 1); else onEnd(results); };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={s.head}>
        <IconBtn icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={() => (quitText && results.length ? setLeaving(true) : onQuit())} />
        <Bar value={results.length / questions.length} label={L('Avancement', 'Progress')} />
        <T look="label" style={{ minWidth: 48, textAlign: 'right' }}>{`${i + 1}/${questions.length}`}</T>
      </View>
      <QuestionView key={`${i}-${q.id}`} ix={ix} q={q} onAnswer={answer} onNext={next} last={i + 1 === questions.length} note={note} />
      <Confirm open={leaving} title={L('Arrêter maintenant ?', 'Stop now?')} text={quitText} yes={L('Arrêter', 'Stop')} no={L('Continuer', 'Keep going')} danger
        onNo={() => setLeaving(false)} onYes={() => { setLeaving(false); onQuit(); }} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  head: { width: '100%', maxWidth: MAX, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 20, paddingTop: 6 },
});
