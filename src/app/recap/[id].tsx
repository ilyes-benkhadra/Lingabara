import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { stopVoice } from '../../audio/voice';
import type { LessonRef } from '../../engine/course';
import { lessonOpen } from '../../engine/progress';
import { useL } from '../../i18n';
import { touchTime, useCourse } from '../../state/store';
import { IconBtn, Screen, Speak } from '../../ui/kit';
import { Table } from '../../ui/Lesson';
import { Rich, T, Target } from '../../ui/Text';
import { C, R } from '../../ui/theme';
import { VoiceGate } from '../../ui/VoiceGate';

export default function RecapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, ix, cs } = useCourse();
  const l = ix.lessonById.get(id);
  if (!l || !lessonOpen(ix, cs, l)) return <Redirect href="/parcours" />;
  return <VoiceGate key={l.id} lang={lang} levels={[l.level]} kind="lesson"><Recap l={l} /></VoiceGate>;
}

/** Les règles de la leçon en court, chacune avec un exemple traduit. */
function Recap({ l }: { l: LessonRef }) {
  const L = useL();
  const router = useRouter();
  const { lang } = useCourse();
  useEffect(() => { touchTime(true); return stopVoice; }, []);
  const g = l.lesson.grammar;
  const right = lang === 'ar' ? { textAlign: 'right' as const } : undefined;
  return (
    <Screen
      header={(
        <>
          <IconBtn testID="quitter-recap" icon="close" label={L('Fermer', 'Close')} color={C.soft} onPress={() => (router.canGoBack() ? router.back() : router.replace(`/lecon/${l.id}`))} />
          <T look="label" style={{ flex: 1 }}>{L('Récap grammaire', 'Grammar recap')}</T>
        </>
      )}
    >
      <Rich look="h2">{g.title}</Rich>
      {g.recapTable && <Table rows={g.table!} head={g.head} tight />}
      {g.recap.map((r, i) => (
        <View key={i} testID="regle" style={s.rule}>
          <Rich>{r.t}</Rich>
          <View style={{ flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
            <Speak lang={lang} text={r.s} size={40} tone="white" />
            <View style={{ flex: 1 }}>
              <Target lang={lang} size={18} aside={40 + 10 + 32}>{r.s}</Target>
              <T look="small" style={right}>{r.g}</T>
            </View>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  rule: { borderRadius: R.m, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 14, paddingVertical: 10, gap: 6, marginTop: -8 },
});
