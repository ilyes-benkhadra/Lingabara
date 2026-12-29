import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { play } from '../../audio/sounds';
import { levelsOf } from '../../engine/questions';
import { DAY, newMemo, rate, type Memo } from '../../engine/srs';
import { useL } from '../../i18n';
import { getState, now, touchTime, updateCourse, useCourse } from '../../state/store';
import { deckSession } from '../../ui/decks';
import { afterAnswer, Flashcard, useCardKeys, useCardVoice } from '../../ui/Flashcard';
import { Bar, Btn, IconBtn, Link, Screen } from '../../ui/kit';
import { Moka } from '../../ui/Moka';
import { T } from '../../ui/Text';
import { C } from '../../ui/theme';
import { VoiceGate } from '../../ui/VoiceGate';

export default function DeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, ix, cs } = useCourse();
  const known = ['due', 'hard', 'all'].includes(id) || ix.unitById.has(id);
  const [first] = useState(() => (known ? deckSession(ix, cs, id, now()) : []));
  if (!known) return <Redirect href="/cartes" />;
  return <VoiceGate lang={lang} levels={levelsOf(ix, first)} kind="review"><Deck id={id} first={first} /></VoiceGate>;
}

function Deck({ id, first }: { id: string; first: string[] }) {
  const L = useL();
  const router = useRouter();
  const { lang, ix, cs } = useCourse();
  const build = () => { const s = getState(); return s.lang ? deckSession(ix, s.courses[s.lang] ?? cs, id, now()) : []; };
  const [queue, setQueue] = useState<string[]>(first);
  const [total, setTotal] = useState(queue.length);
  const [cleared, setCleared] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => { touchTime(true); }, []);

  const key = queue[0];
  const word = key ? ix.words.get(key.slice(2))?.word : undefined;

  useCardVoice(lang, word, flipped === reverse, turn);

  const answer = (ok: boolean) => {
    if (!key) return;
    touchTime();
    play(ok ? 'right' : 'wrong');
    updateCourse((c) => ({ ...c, cards: { ...c.cards, [key]: rate(c.cards[key] ?? newMemo(now()), ok, now()) } }));
    const rest = afterAnswer(queue, ok);
    if (ok) setCleared(cleared + 1);
    else if (!missed.includes(key)) setMissed([...missed, key]);
    setQueue(rest);
    setFlipped(false);
    setTurn(turn + 1);
    if (!rest.length) setTimeout(() => play('lesson'), 350);
  };
  const flip = () => { if (!flipped) { play('flip'); setFlipped(true); } };

  useCardKeys(!!word, flipped, flip, answer);

  const quit = () => (router.canGoBack() ? router.back() : router.replace('/cartes'));

  if (!word) {
    return (
      <Screen center footer={(
        <>
          {total > 0 && id !== 'due' && <Btn label={L('Encore une série', 'Another round')} onPress={() => { const q = build(); setQueue(q); setTotal(q.length); setCleared(0); setMissed([]); }} />}
          <Btn testID="paquet-fini" kind={total ? 'next' : 'main'} label={L('Terminer', 'Finish')} onPress={quit} />
        </>
      )}>
        <View style={{ alignItems: 'center' }}><Moka pose={total ? 'bravo' : 'dort'} width={210} /></View>
        <T look="title" center>{total ? L(`${total} mot${total > 1 ? 's' : ''} revu${total > 1 ? 's' : ''}`, `${total} word${total > 1 ? 's' : ''} reviewed`) : L('Rien dans ce paquet', 'Nothing in this deck')}</T>
        {missed.length > 0 && <T look="lead" center>{missed.length > 1
          ? L(`${missed.length} à consolider : ils reviendront bientôt.`, `${missed.length} to strengthen: they will be back soon.`)
          : L('Un seul à consolider : il reviendra bientôt.', 'Just one to strengthen: it will be back soon.')}</T>}
      </Screen>
    );
  }

  const memo = cs.cards[key] ?? newMemo(now());
  return (
    <Screen
      header={(
        <>
          <IconBtn icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={quit} />
          <Bar value={cleared / total} label={L('Avancement', 'Progress')} />
          <T look="label" style={{ minWidth: 52, textAlign: 'right', paddingRight: 8 }}>{`${cleared}/${total}`}</T>
        </>
      )}
      center
      footer={flipped ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Btn testID="rate" sound={false} kind="bad" label={L('Raté', 'Missed')} onPress={() => answer(false)} />
            <T look="small" center>{L('dans un instant', 'in a moment')}</T>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Btn testID="su" sound={false} kind="good" label={L('Je savais', 'I knew it')} onPress={() => answer(true)} />
            <T look="small" center>{later(rate(memo, true, now()), L)}</T>
          </View>
        </View>
      ) : <Btn testID="retourner" sound={false} label={L('Retourner la carte', 'Flip the card')} onPress={flip} />}
    >
      <Flashcard lang={lang} word={word} flipped={flipped} reverse={reverse} onFlip={flip} />
      <Link center label={reverse ? L('Voir le mot étranger en premier', 'Show the foreign word first') : L('Voir le sens en premier', 'Show the meaning first')} onPress={() => { setReverse(!reverse); setFlipped(false); }} />
    </Screen>
  );
}

/** Quand la carte reviendra si on la sait. */
function later(m: Memo, L: (fr: string, en: string) => string): string {
  const ms = m.d - now();
  if (ms < DAY * 0.8) { const min = Math.max(1, Math.round(ms / 60_000)); return L(`dans ${min} min`, `in ${min} min`); }
  const d = Math.round(ms / DAY);
  if (d >= 60) { const n = Math.round(d / 30); return L(`dans ${n} mois`, `in ${n} months`); }
  return L(`dans ${d} jour${d > 1 ? 's' : ''}`, `in ${d} day${d > 1 ? 's' : ''}`);
}
