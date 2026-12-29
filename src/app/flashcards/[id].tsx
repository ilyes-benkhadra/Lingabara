import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { play } from '../../audio/sounds';
import type { Word } from '../../content/types';
import type { LessonRef } from '../../engine/course';
import { lessonOpen } from '../../engine/progress';
import { shuffle } from '../../engine/random';
import { useL } from '../../i18n';
import { touchTime, useCourse } from '../../state/store';
import { afterAnswer, Flashcard, useCardKeys, useCardVoice } from '../../ui/Flashcard';
import { Bar, Btn, IconBtn, Screen } from '../../ui/kit';
import { Moka } from '../../ui/Moka';
import { T } from '../../ui/Text';
import { C } from '../../ui/theme';
import { VoiceGate } from '../../ui/VoiceGate';

export default function LessonCards() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, ix, cs } = useCourse();
  const l = ix.lessonById.get(id);
  if (!l || !lessonOpen(ix, cs, l)) return <Redirect href="/parcours" />;
  return <VoiceGate key={l.id} lang={lang} levels={[l.level]} kind="lesson"><Cards l={l} /></VoiceGate>;
}

/** Tous les mots d'une leçon en cartes, autant de fois qu'on veut. Rien n'est noté : ni le score, ni les révisions ne changent. */
function Cards({ l }: { l: LessonRef }) {
  const L = useL();
  const router = useRouter();
  const { lang } = useCourse();
  const words = l.lesson.words;
  const [queue, setQueue] = useState<Word[]>(words);
  const [again, setAgain] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [turn, setTurn] = useState(0);
  const word = queue[0] as Word | undefined;
  useEffect(() => { touchTime(true); }, []);
  useCardVoice(lang, word, !flipped, turn);

  const answer = (ok: boolean) => {
    touchTime();
    play(ok ? 'tap' : 'flip');
    if (!ok) setAgain(again + 1);
    const rest = afterAnswer(queue, ok);
    setQueue(rest);
    setFlipped(false);
    setTurn(turn + 1);
    if (!rest.length) play('step');
  };
  const flip = () => { if (!flipped) { play('flip'); setFlipped(true); } };
  useCardKeys(!!word, flipped, flip, answer);
  const restart = () => { setQueue(shuffle(words, Math.random)); setAgain(0); setFlipped(false); setTurn(turn + 1); };
  const quit = () => (router.canGoBack() ? router.back() : router.replace(`/lecon/${l.id}`));

  if (!word) {
    return (
      <Screen center footer={(
        <>
          <Btn testID="flashcards-refaire" label={L('Revoir toutes les cartes', 'Go through all the cards again')} onPress={restart} />
          <Btn testID="flashcards-finies" kind="next" label={L('Retour à la leçon', 'Back to the lesson')} onPress={quit} />
        </>
      )}>
        <View style={{ alignItems: 'center' }}><Moka pose="bravo" width={210} /></View>
        <T look="title" center>{L(`Les ${words.length} mots de la leçon sont passés`, `You went through all ${words.length} words`)}</T>
        {again > 0 && <T look="lead" center>{L('Les mots à revoir sont revenus jusqu\'à ce que tu les saches.', 'The words you missed came back until you knew them.')}</T>}
      </Screen>
    );
  }

  const done = words.length - new Set(queue).size;
  return (
    <Screen
      header={(
        <>
          <IconBtn testID="quitter-flashcards" icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={quit} />
          <Bar value={done / words.length} label={L('Avancement', 'Progress')} />
          <T look="label" testID="flashcards-avancement" style={{ minWidth: 52, textAlign: 'right', paddingRight: 8 }}>{`${done}/${words.length}`}</T>
        </>
      )}
      center
      footer={flipped ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn testID="a-revoir" style={{ flex: 1 }} sound={false} kind="bad" label={L('À revoir', 'Again')} onPress={() => answer(false)} />
          <Btn testID="su" style={{ flex: 1 }} sound={false} kind="good" label={L('Je savais', 'I knew it')} onPress={() => answer(true)} />
        </View>
      ) : <Btn testID="retourner" sound={false} label={L('Retourner la carte', 'Flip the card')} onPress={flip} />}
    >
      <Flashcard lang={lang} word={word} flipped={flipped} onFlip={flip} />
      <T look="small" center>{L('Pour t\'entraîner : ces cartes ne changent pas ton score.', 'Just for practice: these cards do not change your score.')}</T>
    </Screen>
  );
}
