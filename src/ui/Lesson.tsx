import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { speak, stopVoice } from '../audio/voice';
import type { Lang, Word } from '../content/types';
import type { CourseIndex, LessonRef } from '../engine/course';
import { wordQuestion, wordKinds, type Question, type WordKind } from '../engine/questions';
import { shuffle } from '../engine/random';
import { romanize } from '../engine/romanize';
import { isArabic, plain, spokenForm, stripHarakat } from '../engine/text';
import { useL } from '../i18n';
import { touchTime, useApp } from '../state/store';
import { Bar, Btn, IconBtn, Panel, Screen, Speak } from './kit';
import { QuestionView } from './QuestionView';
import { Rich, T, Target } from './Text';
import { C, F, R } from './theme';

const HALF = 5;
type Card = { type: 'word'; word: Word; n: number } | { type: 'check'; q: Question; n: number };

/** Mots cinq par cinq : on les découvre, puis on vérifie tout de suite, sans note. */
function vocabCards(ix: CourseIndex, l: LessonRef): Card[] {
  const out: Card[] = [];
  const words = l.lesson.words;
  const kinds: WordKind[] = ['choose_meaning', 'listen_choose', 'choose_target'];
  for (let a = 0; a < words.length; a += HALF) {
    const part = words.slice(a, a + HALF);
    part.forEach((word, i) => out.push({ type: 'word', word, n: a + i }));
    shuffle(part, Math.random).forEach((w, i) => {
      const can = kinds.filter((k) => wordKinds(w).includes(k));
      out.push({ type: 'check', q: wordQuestion(ix, w, can[i % can.length], Math.random), n: a + part.length });
    });
  }
  return out;
}

export function VocabStage({ ix, l, from, onSeen, onDone, onQuit }: {
  ix: CourseIndex; l: LessonRef; from: number; onSeen: (n: number) => void; onDone: () => void; onQuit: () => void;
}) {
  const L = useL();
  const { lang } = ix;
  const roman = useApp((s) => s.settings.roman) && lang === 'ar';
  const [cards] = useState(() => vocabCards(ix, l));
  const [i, setI] = useState(() => (from > 0 && from < l.lesson.words.length ? Math.max(0, cards.findIndex((c) => c.type === 'word' && c.n === from)) : 0));
  const card = cards[i];
  const word = card.type === 'word' ? card.word : null;

  useEffect(() => {
    if (!word) return;
    const t = setTimeout(() => { speak(lang, word.say ?? word.t); }, 250);
    return () => { clearTimeout(t); stopVoice(); };
  }, [word, lang]);

  const next = () => {
    touchTime();
    if (card.type === 'word') onSeen(Math.min(card.n + 1, l.lesson.words.length - 1));
    if (i + 1 < cards.length) setI(i + 1); else onDone();
  };

  const header = (
    <>
      <IconBtn icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={onQuit} />
      <Bar value={i / cards.length} label={L('Avancement', 'Progress')} />
      <T look="label" style={{ minWidth: 56, textAlign: 'right', paddingRight: 8 }}>{L('Mots', 'Words')}</T>
    </>
  );

  if (card.type === 'check') {
    return (
      <Screen header={header} scroll={false} edges={['top']} wide>
        <View style={{ flex: 1, marginBottom: -28 }}>
          <QuestionView key={i} ix={ix} q={card.q} onAnswer={() => {}} onNext={next} />
        </View>
      </Screen>
    );
  }

  const w = card.word;
  return (
    <Screen header={header} center footer={(
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {i > 0 && cards[i - 1].type === 'word' && <Btn kind="plain" label={L('Avant', 'Back')} onPress={() => setI(i - 1)} />}
        <Btn testID="mot-suivant" style={{ flex: 1 }} label={cards[i + 1]?.type === 'word' ? L('Mot suivant', 'Next word') : L('Petite vérification', 'Quick check')} onPress={next} />
      </View>
    )}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Target lang={lang} size={w.letter ? 76 : w.t.length > 16 ? 32 : 40} bold center>{w.t}</Target>
        {roman && !w.letter && <T look="lead" color={C.soft}>{romanize(w.t)}</T>}
        <T look="title" color={C.deep} center style={{ fontFamily: F.titleMid }}>{w.g}</T>
        {w.n && <Forms lang={lang} text={w.n} />}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 14 }}>
        <Speak lang={lang} text={w.say ?? w.t} size={78} />
        <Speak lang={lang} text={w.say ?? w.t} size={54} slow tone="white" />
      </View>
      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Target lang={lang} size={21}>{w.s}</Target>
            {roman && <T look="small" style={{ textAlign: 'right' }}>{romanize(w.s)}</T>}
            <Rich color={C.soft}>{w.sg}</Rich>
          </View>
          <Speak lang={lang} text={w.s} tone="white" />
        </View>
      </Panel>
    </Screen>
  );
}

/** Forme utile d'un mot : son pluriel, son féminin… avec la voix. */
export function Forms({ lang, text }: { lang: Lang; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Rich color={C.soft} center style={{ flexShrink: 1 }}>{text}</Rich>
      <Speak lang={lang} text={spokenForm(text)} size={38} tone="white" />
    </View>
  );
}

/** Première ligne d'un tableau : des titres de colonnes, ou déjà des exemples ? */
const HEADS = /^(You see|Person|One|Masculine only|Man|On écrit|Personne|Pronom|À qui \?|Une fois|Question|Un|Oui|On dit|Fin du mot|Verbe|Modèle|Français|Signe|Courte|Homme|Destination|Adjectif|Forme pleine|1|hay|ser|\w+ \+ adjectif)$/;
const LABELS = /^(Masculin|Féminin|Femme|Woman|Several|Complément|Verbe|Non|Adverbe|Plusieurs|Participe|Allemand|Réponse|Une)$/;
export const hasHead = (rows: string[][]) => {
  const [a, b] = rows[0];
  if (/ \+ adjectif$/.test(a)) return !!b && / \+ nom$/.test(b);
  return rows[0].includes('') || HEADS.test(a) || (LABELS.test(a) && LABELS.test(b));
};

/** Largeur approchée d'un mot en taille normale. */
const wordWidth = (w: string) => [...stripHarakat(w)].reduce((x, c) => x + (/[mwMW]/.test(c) ? 15 : /[iljtfrI.,:;!?'’()]/.test(c) ? 6.4 : /[A-Z]/.test(c) ? 11.8 : 9.8), 0);
/** Largeur d'un tableau sur un téléphone étroit. */
const TABLE = 312;

/** Largeur de chaque colonne : selon son texte, sans couper son mot le plus long. Le texte rapetisse si tout ne tient pas. */
function columns(rows: string[][]) {
  const n = rows[0].length;
  const cols = rows[0].map((_, k) => {
    const cells = rows.map((r) => plain(r[k]));
    return { flex: 1 + Math.min(1.5, Math.max(...cells.map((c) => c.length)) / 20), word: Math.max(...cells.flatMap((c) => c.split(/[ -]/).map(wordWidth))) };
  });
  const width = (small: boolean, pad: number) => cols.map((c) => c.word * (small ? 0.89 : 1) + 2 * pad + 2);
  const sum = (w: number[]) => w.reduce((x, y) => x + y, 0);
  const small = n > 3 || sum(width(false, 10)) > TABLE;
  const pad = small && sum(width(true, 10)) > TABLE ? 5 : 10;
  const min = width(small, pad), fit = Math.min(1, TABLE / sum(min));
  return { small, cells: cols.map((c, k) => ({ paddingHorizontal: pad, paddingVertical: 10, flex: c.flex, minWidth: n > 4 ? 0 : min[k] * fit })) };
}

/** Un tableau de grammaire. Quand le nombre de colonnes change en route, la suite a ses propres largeurs. */
function Table({ rows }: { rows: string[][] }) {
  const groups: string[][][] = [];
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (last && last[0].length === r.length) last.push(r); else groups.push([r]);
  }
  const head = hasHead(rows);
  return (
    <View style={s.table}>
      {groups.map((g, i) => {
        const { small, cells } = columns(g);
        return g.map((row, r) => {
          const title = head && i === 0 && r === 0;
          return (
            <View key={`${i}-${r}`} style={[s.tr, i + r > 0 && { borderTopWidth: 1.5, borderTopColor: C.line }, title && { backgroundColor: C.mist }]}>
              {row.map((c, k) => (
                <View key={k} style={cells[k]}>
                  <Rich look={title || small ? 'small' : 'body'} color={title || (k === row.length - 1 && row.length > 1 && !isArabic(c)) ? C.soft : C.ink}
                    style={k === 0 && !title ? { fontFamily: F.bodyBold } : undefined}>{c}</Rich>
                </View>
              ))}
            </View>
          );
        });
      })}
    </View>
  );
}

export function GrammarStage({ ix, l, onDone, onQuit, doneLabel }: { ix: CourseIndex; l: LessonRef; onDone: () => void; onQuit: () => void; doneLabel: string }) {
  const L = useL();
  const { lang } = ix;
  const g = l.lesson.grammar;
  const roman = useApp((s) => s.settings.roman) && lang === 'ar';
  const start = useRef(false);
  useEffect(() => { if (!start.current) { start.current = true; touchTime(true); } return stopVoice; }, []);
  return (
    <Screen
      header={(
        <>
          <IconBtn testID="quitter-grammaire" icon="close" label={L('Quitter', 'Quit')} color={C.soft} onPress={onQuit} />
          <T look="label" testID={`grammaire-${l.id}`} style={{ flex: 1 }}>{L('Grammaire', 'Grammar')}</T>
        </>
      )}
      footer={<Btn testID="grammaire-finie" label={doneLabel} onPress={() => { touchTime(); onDone(); }} />}
    >
      <Rich look="title">{g.title}</Rich>
      {g.text.map((t, i) => <Rich key={i} look="lead">{t}</Rich>)}
      {g.table && <Table rows={g.table} />}
      <View style={{ gap: 14 }}>
        {g.ex.map((e, i) => <Example key={i} lang={lang} s={e.s} g={e.g} roman={roman} />)}
      </View>
      {g.warn && (
        <Panel color={C.yuzuSoft} edge={C.yuzu}>
          <T look="h2">{L('Attention', 'Watch out')}</T>
          <Rich>{g.warn}</Rich>
        </Panel>
      )}
    </Screen>
  );
}

export function Example({ lang, s: text, g, roman, say }: { lang: Lang; s: string; g: string; roman?: boolean; say?: string }) {
  // en arabe, tout le bloc est en miroir : on lit depuis la droite
  const right = lang === 'ar' ? { textAlign: 'right' as const } : undefined;
  return (
    <View style={{ flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
      <Speak lang={lang} text={say ?? text} size={48} />
      <View style={{ flex: 1 }}>
        <Target lang={lang} size={20}>{text}</Target>
        {roman && <T look="small" style={right}>{romanize(text)}</T>}
        <T color={C.soft} style={right}>{plain(g)}</T>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  table: { borderRadius: R.m, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center' },
});
