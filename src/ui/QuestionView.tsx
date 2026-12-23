import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { play } from '../audio/sounds';
import { speak, stopVoice } from '../audio/voice';
import type { CourseIndex } from '../engine/course';
import { isListening, isRight, isWritten, type Question } from '../engine/questions';
import { romanize } from '../engine/romanize';
import { checkTyped, plain, type TypedResult } from '../engine/text';
import { useL } from '../i18n';
import { useApp } from '../state/store';
import { Icon } from './Icon';
import { Keys } from './Keys';
import { Btn, Link, Speak } from './kit';
import { Rich, T, Target } from './Text';
import { C, F, MAX, R } from './theme';

type LFn = (fr: string, en: string) => string;

function ask(q: Question, L: LFn): string {
  const letter = isLetter(q);
  switch (q.kind) {
    case 'choose_meaning': return letter ? L('Quel son fait cette lettre ?', 'What sound does this letter make?') : L('Que veut dire ce mot ?', 'What does this mean?');
    case 'choose_target': return letter ? L('Quelle lettre fait ce son ?', 'Which letter makes this sound?') : L('Comment dit-on ?', 'How do you say this?');
    case 'listen_choose': return letter ? L('Écoute. Quelle lettre est-ce ?', 'Listen. Which letter is it?') : L('Écoute. Que veut dire ce mot ?', 'Listen. What does this mean?');
    case 'listen_sentence': case 'grammar_listen': return L('Écoute. Que dit la phrase ?', 'Listen. What does the sentence say?');
    case 'listen_write': return letter ? L('Écris la lettre que tu entends', 'Write the letter you hear') : L('Écoute et écris ce qui manque', 'Listen and write what is missing');
    case 'cloze_write': return L('Écris ce qui manque', 'Write what is missing');
    case 'order': case 'grammar_order': return L("Remets les mots dans l'ordre", 'Put the words in order');
    case 'grammar_choice': return L('Choisis ce qui manque', 'Choose what is missing');
    case 'grammar_write': return L('Écris la bonne forme', 'Write the correct form');
  }
}
/** Les questions sur une lettre seule : pas de transcription, elle donnerait la réponse. */
const isLetter = (q: Question) => !q.gap && !q.tiles && plain(q.solution.t).replace(/[\u064B-\u0652]/g, '').length <= 1;

/** Ce que la voix dit à la correction. */
export const spoken = (q: Question) => q.solution.say ?? plain(q.solution.t);

/**
 * Une question, de l'énoncé à la correction. Une seule réponse possible, sans deuxième essai.
 * `silent` : pas de correction (test de niveau).
 */
export function QuestionView({ ix, q, silent, onAnswer, onNext, last, note }: {
  ix: CourseIndex; q: Question; silent?: boolean; onAnswer: (ok: boolean) => void; onNext: () => void; last?: boolean;
  /** petite phrase sous une réponse fausse */
  note?: string;
}) {
  const L = useL();
  const { lang } = ix;
  const roman = useApp((s) => s.settings.roman) && lang === 'ar' && !isLetter(q);
  const insets = useSafeAreaInsets();
  const [given, setGiven] = useState('');
  const [placed, setPlaced] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<TypedResult | null>(null);
  const answered = useRef(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const caret = useRef<number | null>(null);
  const [ownKeys, setOwnKeys] = useState(false);

  // Laisse les essais automatiques lire la question. Absent de l'app livrée (la variable n'y est pas définie).
  if (process.env.EXPO_PUBLIC_ESSAIS) (globalThis as { question?: Question }).question = q;

  const written = isWritten(q.kind);
  const listening = isListening(q.kind);
    // Pour une lettre montrée à l'écran, l'entendre donnerait la réponse : la voix vient après.
  const sayPrompt = q.promptIs === 'target' && !isLetter(q);
  const autoplay = q.audio ?? (sayPrompt ? q.prompt : undefined);

  useEffect(() => {
    if (!autoplay || silent) return stopVoice;
    const t = setTimeout(() => { speak(lang, autoplay); }, 250);
    return () => { clearTimeout(t); stopVoice(); };
  }, [autoplay, lang, silent]);

  const current = q.tiles ? [q.start, ...placed.map((i) => q.tiles![i])].join(' ') : given;
  const complete = q.tiles ? placed.length === q.tiles.length : given.trim() !== '';

  const submit = (skip = false) => {
    if (answered.current || (!complete && !skip)) return;
    answered.current = true;
    const r: TypedResult = skip ? { ok: false }
      : written ? checkTyped(lang, given, q.accepted ?? [q.answer])
        : { ok: isRight(ix, q, current) };
    if (silent) { play('tap'); onAnswer(r.ok); onNext(); return; }
    setVerdict(r);
    play(r.ok ? 'right' : 'wrong');
    onAnswer(r.ok);
    if (!listening) setTimeout(() => { speak(lang, spoken(q)); }, r.ok ? 450 : 750);
  };

  // Clavier d'ordinateur : 1 à 4 pour choisir, Entrée pour valider puis continuer.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el?.tagName === 'INPUT';
      if (e.key === 'Enter') {
        const role = el?.getAttribute?.('role');
        if (typing && !verdict) return;
        if ((role === 'button' || role === 'radio') && el?.getAttribute('aria-checked') !== 'true') return;
        e.preventDefault();
        e.stopPropagation();
        if (verdict) onNext(); else submit();
      } else if (!typing && !verdict && q.options && /^[1-9]$/.test(e.key) && q.options[+e.key - 1]) setGiven(q.options[+e.key - 1]);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const insert = (k: string) => {
    const at = Math.min(caret.current ?? given.length, given.length);
    setGiven(given.slice(0, at) + k + given.slice(at));
    caret.current = at + k.length;
  };
  const erase = () => {
    const at = Math.min(caret.current ?? given.length, given.length);
    if (!at) return;
    setGiven(given.slice(0, at - 1) + given.slice(at));
    caret.current = at - 1;
  };

  const gapText = q.gap ? `${q.gap[0]}*${lang === 'ar' ? 'ـــــــ' : '____'}*${q.gap[1]}` : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <T look="h2" accessibilityRole="header">{ask(q, L)}</T>

        {q.audio && (
          <View style={s.listen}>
            <Speak lang={lang} text={q.audio} size={92} />
            <Speak lang={lang} text={q.audio} size={58} slow tone="white" />
          </View>
        )}

        {q.prompt && (q.promptIs === 'target'
          ? (
            <View style={s.prompt}>
              {sayPrompt && <Speak lang={lang} text={q.prompt} />}
              <View style={{ flex: 1 }}>
                <Target lang={lang} size={isLetter(q) ? 64 : 32} bold center={isLetter(q)}>{q.prompt}</Target>
                {roman && <T look="small" center={isLetter(q)} style={isLetter(q) ? null : { textAlign: 'right' }}>{romanize(q.prompt)}</T>}
              </View>
            </View>
          )
          : <Rich look="lead" style={{ fontSize: q.tiles ? 21 : 27, lineHeight: q.tiles ? 29 : 34, fontFamily: F.titleMid }}>{q.prompt}</Rich>)}

        {gapText && (
          <View style={{ gap: 6 }}>
            <Target lang={lang} size={26} mark={{ color: C.blueEdge }}>{gapText}</Target>
            {roman && <T look="small" style={{ textAlign: 'right' }}>{romanize(`${q.gap![0]}`)}{' … '}{romanize(q.gap![1])}</T>}
            {q.help ? <Rich color={C.soft} mark={{ color: C.deep }}>{q.help}</Rich> : null}
            {q.cue && (q.kind === 'grammar_write' || !q.options) && <T look="lead">{L('Avec : ', 'Using: ')}<T look="lead" style={{ fontFamily: F.bodyBold }}>{q.cue}</T></T>}
          </View>
        )}

        {q.options && (
          <View style={{ gap: 10 }} accessibilityRole="radiogroup">
            {q.options.map((o) => {
              const chosen = given === o;
              const show = verdict ? (o === q.answer ? 'good' : chosen ? 'bad' : 'off') : chosen ? 'on' : 'idle';
              return (
                <Pressable
                  key={o}
                  testID="option"
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen, disabled: !!verdict }}
                  disabled={!!verdict}
                  onPress={() => { play('tap'); setGiven(o); }}
                  style={({ pressed }) => [s.option, optionLook[show], pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 }]}
                >
                  <View style={{ flex: 1 }}>
                    {q.optionsAre === 'target'
                      ? <Target lang={lang} size={21}>{o}</Target>
                      : <T look="lead">{o}</T>}
                    {roman && q.optionsAre === 'target' && <T look="small" style={{ textAlign: 'right' }}>{romanize(o)}</T>}
                  </View>
                  {show === 'good' && <Icon name="check" color={C.leafInk} />}
                  {show === 'bad' && <Icon name="cross" color={C.coralInk} />}
                </Pressable>
              );
            })}
          </View>
        )}

        {written && (
          <View style={{ gap: 12 }}>
            <TextInput
              ref={input}
              testID="saisie"
              value={given}
              onChangeText={(t) => { setGiven(t); caret.current = null; }}
              onSelectionChange={(e) => { caret.current = e.nativeEvent.selection.start; }}
              editable={!verdict}
              autoFocus={lang !== 'ar' || Platform.OS === 'web'}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
              showSoftInputOnFocus={lang !== 'ar' || ownKeys}
              onSubmitEditing={() => submit()}
              submitBehavior="submit"
              returnKeyType="done"
              accessibilityLabel={L('Ta réponse', 'Your answer')}
              placeholder={lang === 'ar' ? undefined : L('Ta réponse', 'Your answer')}
              placeholderTextColor={C.faint}
              style={[s.input, lang === 'ar' && { fontFamily: F.ar, fontSize: 28, textAlign: 'right', writingDirection: 'rtl', minHeight: 72 },
                verdict && { backgroundColor: verdict.ok ? C.leaf : C.coral, borderColor: verdict.ok ? C.leafEdge : C.coralEdge }]}
            />
            {!verdict && <Keys lang={lang} onKey={insert} onErase={erase} />}
            {!verdict && lang === 'ar' && Platform.OS !== 'web' && !ownKeys && (
              <Link label="Utiliser le clavier de mon téléphone" onPress={() => { setOwnKeys(true); setTimeout(() => { input.current?.blur(); input.current?.focus(); }, 60); }} />
            )}
          </View>
        )}

        {q.tiles && (
          <View style={{ gap: 18 }}>
            <View style={[s.line, lang === 'ar' && { flexDirection: 'row-reverse' }]} testID="phrase">
              <View style={[s.tile, { backgroundColor: 'transparent', borderColor: 'transparent' }]}><Target lang={lang} size={20}>{q.start!}</Target></View>
              {placed.map((i, k) => (
                <Tile key={i} testID="placee" lang={lang} text={q.tiles![i]} roman={roman} disabled={!!verdict} onPress={() => { play('tap'); setPlaced(placed.filter((_, j) => j !== k)); }} />
              ))}
            </View>
            <View style={[s.pool, lang === 'ar' && { flexDirection: 'row-reverse' }]} testID="etiquettes">
              {q.tiles.map((t, i) => placed.includes(i)
                ? <View key={i} style={[s.tile, { opacity: 0.25 }]}><Target lang={lang} size={20} color="transparent">{t}</Target></View>
                : <Tile key={i} lang={lang} text={t} roman={roman} disabled={!!verdict} onPress={() => { play('tap'); setPlaced([...placed, i]); }} />)}
            </View>
          </View>
        )}
      </ScrollView>

      {verdict ? (
        <View style={{ backgroundColor: verdict.ok ? C.leaf : C.coral }}>
          <View style={[s.foot, { paddingBottom: Math.max(16, insets.bottom + 6), gap: 12 }]} accessibilityLiveRegion="assertive" testID={verdict.ok ? 'juste' : 'faux'}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T look="h2" color={verdict.ok ? C.leafInk : C.coralInk}>
                  {verdict.ok ? L("C'est juste", 'Correct') : L('La bonne réponse', 'The right answer')}
                </T>
                <Target lang={lang} size={21} color={C.ink} mark={{ color: verdict.ok ? C.leafInk : C.coralInk }}>{q.solution.t}</Target>
                {roman && <T look="small" color={C.ink} style={{ textAlign: 'right' }}>{romanize(q.solution.t)}</T>}
                {q.solution.g ? <Rich color={C.ink}>{plain(q.solution.g)}</Rich> : null}
              </View>
              <Speak lang={lang} text={spoken(q)} tone="white" />
            </View>
            {verdict.hint && (
              <T look="small" color={C.ink}>
                {verdict.hint === 'accent' ? L('Il ne manquait que les accents.', 'Only the accents were off.')
                  : verdict.ok ? L("Pense aussi à apprendre l'article.", 'Remember to learn the article too.')
                    : L("C'est l'article qui n'était pas le bon.", 'The article was not the right one.')}
              </T>
            )}
            {!verdict.ok && note && <T look="small" color={C.ink}>{note}</T>}
            <Btn testID="continuer" sound={false} kind={verdict.ok ? 'good' : 'bad'} label={last ? L('Voir le résultat', 'See my result') : L('Continuer', 'Continue')} onPress={onNext} />
          </View>
        </View>
      ) : (
        <View style={[s.foot, { paddingBottom: Math.max(16, insets.bottom + 6) }]}>
          <Btn testID="valider" sound={false} label={L('Valider', 'Check')} disabled={!complete} onPress={() => submit()} />
          {silent && <Link center label={L('Je ne sais pas', "I don't know")} onPress={() => submit(true)} />}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function Tile({ lang, text, roman, disabled, onPress, testID = 'etiquette' }: { testID?: string; lang: CourseIndex['lang']; text: string; roman: boolean; disabled: boolean; onPress: () => void }): ReactNode {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={text} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.tile, pressed && { backgroundColor: C.sky }]}>
      <Target lang={lang} size={20} center>{text}</Target>
      {roman && <T look="small" center>{romanize(text)}</T>}
    </Pressable>
  );
}

const optionLook = StyleSheet.create({
  idle: {},
  on: { backgroundColor: C.mist, borderColor: C.blueEdge },
  good: { backgroundColor: C.leaf, borderColor: C.leafEdge },
  bad: { backgroundColor: C.coral, borderColor: C.coralEdge },
  off: { opacity: 0.55 },
});

const s = StyleSheet.create({
  body: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, gap: 20 },
  foot: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14 },
  listen: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 16, paddingVertical: 8 },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  option: { minHeight: 62, borderRadius: R.m, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { minHeight: 64, borderRadius: R.m, borderWidth: 2, borderColor: C.blue, backgroundColor: C.white, paddingHorizontal: 18, fontFamily: F.titleMid, fontSize: 23, color: C.ink, outlineStyle: 'solid', outlineWidth: 0 },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 70, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: C.line, paddingBottom: 10 },
  pool: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tile: { minHeight: 52, minWidth: 48, paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.s + 2, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
