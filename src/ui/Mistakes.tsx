import { View } from 'react-native';
import type { Lang } from '../content/types';
import type { Result } from '../engine/progress';
import { useL } from '../i18n';
import { Example } from './Lesson';
import { T } from './Text';

/** What was missed, with the correct answer to listen to again. */
export function Mistakes({ lang, results }: { lang: Lang; results: Result[] }) {
  const L = useL();
  const bad = results.filter((r) => !r.ok);
  if (!bad.length) return null;
  return (
    <View style={{ gap: 14 }}>
      <T look="h2">{L('À retenir', 'To remember')}</T>
      {bad.map((r, i) => <Example key={i} lang={lang} s={r.question.solution.t} say={r.question.solution.say} g={r.question.solution.g} />)}
    </View>
  );
}
