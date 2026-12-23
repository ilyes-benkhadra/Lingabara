import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { LANGS, type Lang } from '../content/types';
import { isDone, shownLevel } from '../engine/progress';
import { levelName, useBase, useL } from '../i18n';
import { setLang, useApp } from '../state/store';
import { IconBtn, Screen } from '../ui/kit';
import { T } from '../ui/Text';
import { LangRow } from './bienvenue';

export default function Language() {
  const L = useL();
  const base = useBase();
  const router = useRouter();
  const lang = useApp((s) => s.lang);
  const courses = useApp((s) => s.courses);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/parcours'));
  const choose = (l: Lang) => {
    const isNew = !courses[l];
    setLang(l);
    if (isNew) router.replace('/placement'); else back();
  };
  return (
    <Screen header={<IconBtn icon="back" label={L('Retour', 'Back')} onPress={back} />}>
      <T look="title">{L('Quelle langue ?', 'Which language?')}</T>
      <View style={{ gap: 12 }}>
        {LANGS.map((l) => {
          const cs = courses[l];
          const n = cs ? Object.keys(cs.lessons).filter((id) => isDone(cs, id)).length : 0;
          return <LangRow key={l} lang={l} base={base} on={l === lang} onPress={() => choose(l)}
            detail={cs ? L(`${levelName(shownLevel(cs), base)}, ${n} leçon${n > 1 ? 's' : ''}`, `${levelName(shownLevel(cs), base)}, ${n} lesson${n === 1 ? '' : 's'}`) : undefined} />;
        })}
      </View>
      <T look="small">{L('Chaque langue garde sa propre progression.', 'Each language keeps its own progress.')}</T>
    </Screen>
  );
}
