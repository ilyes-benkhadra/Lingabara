import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { play } from '../../audio/sounds';
import { speak, stopVoice } from '../../audio/voice';
import { romanize } from '../../engine/romanize';
import { levelsOf } from '../../engine/questions';
import { DAY, newMemo, rate, type Memo } from '../../engine/srs';
import { useL } from '../../i18n';
import { getState, now, touchTime, updateCourse, useApp, useCourse } from '../../state/store';
import { deckSession } from '../../ui/decks';
import { Bar, Btn, IconBtn, Link, Screen, Speak } from '../../ui/kit';
import { Forms } from '../../ui/Lesson';
import { Moka } from '../../ui/Moka';
import { Rich, T, Target } from '../../ui/Text';
import { C, F, R } from '../../ui/theme';
import { VoiceGate } from '../../ui/VoiceGate';

/** Nombre de cartes avant qu'un mot raté ne revienne dans la même séance. */
const COMEBACK = 3;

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
  const roman = useApp((s) => s.settings.roman) && lang === 'ar';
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

  // La voix part quand le mot étranger apparaît : sur le devant, ou au dos en sens inverse.
  useEffect(() => {
    if (!word || flipped !== reverse) return;
    const t = setTimeout(() => { speak(lang, word.say ?? word.t); }, 200);
    return () => { clearTimeout(t); stopVoice(); };
  }, [word, lang, reverse, flipped, turn]);

  const answer = (ok: boolean) => {
    if (!key) return;
    touchTime();
    play(ok ? 'right' : 'wrong');
    updateCourse((c) => ({ ...c, cards: { ...c.cards, [key]: rate(c.cards[key] ?? newMemo(now()), ok, now()) } }));
    const rest = queue.slice(1);
    if (ok) setCleared(cleared + 1);
    else {
      rest.splice(Math.min(COMEBACK, rest.length), 0, key);
      if (!missed.includes(key)) setMissed([...missed, key]);
    }
    setQueue(rest);
    setFlipped(false);
    setTurn(turn + 1);
    if (!rest.length) setTimeout(() => play('lesson'), 350);
  };
  const flip = () => { if (!flipped) { play('flip'); setFlipped(true); } };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (!word) return;
      if (!flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
      else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) answer(false);
      else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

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
  const front = !reverse;
  const target = (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Target lang={lang} size={word.letter ? 76 : word.t.length > 16 ? 32 : 42} bold center>{word.t}</Target>
      {roman && !word.letter && <T look="lead" color={C.soft}>{romanize(word.t)}</T>}
    </View>
  );
  const meaning = <T look="title" center color={C.deep} style={{ fontFamily: F.titleMid }}>{word.g}</T>;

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
      <Card onFlip={flipped ? undefined : flip} label={L('Retourner la carte', 'Flip the card')}>
        {front ? target : meaning}
        {(front || flipped) && (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
            <Speak lang={lang} text={word.say ?? word.t} size={64} />
            <Speak lang={lang} text={word.say ?? word.t} size={48} slow tone="white" />
          </View>
        )}
        {flipped && (
          <>
            {front ? meaning : target}
            {word.n && <Forms lang={lang} text={word.n} />}
            <View style={s.example}>
              <View style={{ flex: 1, gap: 2 }}>
                <Target lang={lang} size={20}>{word.s}</Target>
                {roman && <T look="small" style={{ textAlign: 'right' }}>{romanize(word.s)}</T>}
                <Rich color={C.soft}>{word.sg}</Rich>
              </View>
              <Speak lang={lang} text={word.s} tone="white" size={48} />
            </View>
          </>
        )}
      </Card>
      <Link center label={reverse ? L('Voir le mot étranger en premier', 'Show the foreign word first') : L('Voir le sens en premier', 'Show the meaning first')} onPress={() => { setReverse(!reverse); setFlipped(false); }} />
    </Screen>
  );
}

/** La carte se retourne au toucher. Une fois retournée, ce n'est plus un bouton : un bouton inactif rendait muets ceux du dos. */
function Card({ onFlip, label, children }: { onFlip?: () => void; label: string; children: ReactNode }) {
  if (!onFlip) return <View style={s.card}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onFlip} style={s.card}>{children}</Pressable>;
}

/** Quand la carte reviendra si on la sait. */
function later(m: Memo, L: (fr: string, en: string) => string): string {
  const ms = m.d - now();
  if (ms < DAY * 0.8) { const min = Math.max(1, Math.round(ms / 60_000)); return L(`dans ${min} min`, `in ${min} min`); }
  const d = Math.round(ms / DAY);
  if (d >= 60) { const n = Math.round(d / 30); return L(`dans ${n} mois`, `in ${n} months`); }
  return L(`dans ${d} jour${d > 1 ? 's' : ''}`, `in ${d} day${d > 1 ? 's' : ''}`);
}

const s = StyleSheet.create({
  card: { minHeight: 330, borderRadius: R.l, borderWidth: 2, borderBottomWidth: 6, borderColor: C.line, backgroundColor: C.white, padding: 22, gap: 18, alignItems: 'center', justifyContent: 'center' },
  example: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 2, borderTopColor: C.mist, paddingTop: 16 },
});
