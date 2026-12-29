import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { speak, stopVoice } from '../audio/voice';
import type { Lang, Word } from '../content/types';
import { romanize } from '../engine/romanize';
import { spokenMeaning } from '../engine/text';
import { useL } from '../i18n';
import { useApp } from '../state/store';
import { Speak } from './kit';
import { Forms } from './Lesson';
import { Meaning, Rich, T, Target } from './Text';
import { C, R } from './theme';

/** Nombre de cartes avant qu'un mot raté ne revienne dans la même séance. */
const COMEBACK = 3;

/** La suite des cartes après une réponse : un mot su s'en va, un mot raté revient un peu plus loin. */
export function afterAnswer<X>(queue: X[], ok: boolean): X[] {
  const [first, ...rest] = queue;
  if (!ok) rest.splice(Math.min(COMEBACK, rest.length), 0, first);
  return rest;
}

/** La voix part quand le mot étranger apparaît : sur le devant, ou au dos si la carte montre d'abord le sens. `turn` change à chaque carte. */
export function useCardVoice(lang: Lang, word: Word | undefined, shown: boolean, turn: number) {
  useEffect(() => {
    if (!word || !shown) return;
    const t = setTimeout(() => { speak(lang, word.say ?? word.t); }, 200);
    return () => { clearTimeout(t); stopVoice(); };
  }, [word, lang, shown, turn]);
}

/** Au clavier, dans un navigateur : espace retourne la carte, 1 et 2 répondent. */
export function useCardKeys(on: boolean, flipped: boolean, flip: () => void, answer: (ok: boolean) => void) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (!on) return;
      if (!flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
      else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) answer(false);
      else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}

/** Une carte. Devant : le mot et sa voix. Derrière : la traduction, qui se lit aussi à voix haute, et la phrase d'exemple. `reverse` : le sens d'abord. */
export function Flashcard({ lang, word, flipped, reverse, onFlip }: { lang: Lang; word: Word; flipped: boolean; reverse?: boolean; onFlip: () => void }) {
  const L = useL();
  const roman = useApp((s) => s.settings.roman) && lang === 'ar';
  const target = (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Target lang={lang} size={word.letter ? 76 : word.t.length > 16 ? 32 : 42} bold center aside={48}>{word.t}</Target>
      {roman && !word.letter && <T look="lead" color={C.soft}>{romanize(word.t)}</T>}
    </View>
  );
  const meaning = (
    <View style={s.meaning}>
      <View style={{ flexShrink: 1 }}><Meaning aside={48 + 58}>{word.g}</Meaning></View>
      <Speak testID="lire-traduction" lang={lang} text={spokenMeaning(word)} meaning tone="white" size={48} />
    </View>
  );
  return (
    <Face onFlip={flipped ? undefined : onFlip} label={L('Retourner la carte', 'Flip the card')}>
      {reverse ? meaning : target}
      {(!reverse || flipped) && (
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
          <Speak testID="lire-mot" lang={lang} text={word.say ?? word.t} size={64} />
          <Speak lang={lang} text={word.say ?? word.t} size={48} slow tone="white" />
        </View>
      )}
      {flipped && (
        <>
          {reverse ? target : meaning}
          {word.n && <Forms lang={lang} text={word.n} />}
          <View style={s.example}>
            <View style={{ flex: 1, gap: 2 }}>
              <Target lang={lang} size={20} aside={108}>{word.s}</Target>
              {roman && <T look="small" style={{ textAlign: 'right' }}>{romanize(word.s)}</T>}
              <Rich color={C.soft}>{word.sg}</Rich>
            </View>
            <Speak lang={lang} text={word.s} tone="white" size={48} />
          </View>
        </>
      )}
    </Face>
  );
}

/** La carte se retourne au toucher. Une fois retournée, ce n'est plus un bouton : un bouton inactif rendait muets ceux du dos. */
function Face({ onFlip, label, children }: { onFlip?: () => void; label: string; children: ReactNode }) {
  if (!onFlip) return <View testID="carte-dos" style={s.card}>{children}</View>;
  return <Pressable testID="carte-devant" accessibilityRole="button" accessibilityLabel={label} onPress={onFlip} style={s.card}>{children}</Pressable>;
}

const s = StyleSheet.create({
  card: { minHeight: 330, borderRadius: R.l, borderWidth: 2, borderBottomWidth: 6, borderColor: C.line, backgroundColor: C.white, padding: 22, gap: 18, alignItems: 'center', justifyContent: 'center' },
  meaning: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, alignSelf: 'stretch' },
  example: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 2, borderTopColor: C.mist, paddingTop: 16 },
});
