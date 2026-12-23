import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Lang } from '../content/types';
import { C, F } from './theme';

type Look = 'hero' | 'title' | 'h2' | 'lead' | 'body' | 'small' | 'button' | 'label';

/** Texte de l'interface. Suit la taille de police réglée dans le téléphone, avec une limite pour les gros titres. */
export function T({ look = 'body', color, center, style, ...p }: TextProps & { look?: Look; color?: string; center?: boolean }) {
  return (
    <Text
      maxFontSizeMultiplier={look === 'hero' || look === 'title' ? 1.3 : 1.6}
      {...p}
      style={[looks[look], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}
    />
  );
}

/** Un passage arabe, avec le « ! » ou les points de suspension collés à sa fin. */
const AR = /[\u0600-\u06FF](?:[\u0600-\u06FF\u200F ]*[\u0600-\u06FF])?(?:[!…])?/g;
const LRM = '\u200E';
const RLM = '\u200F';
const ISO = ['\u2067', '\u2069'];

type Piece = { text: string; look: 'plain' | 'bold' | 'mark' };

/** « **gras** et *mot mis en avant* » : le texte sans ses étoiles, coupé là où l'aspect change. */
function pieces(s: string): Piece[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p) => (
    p.startsWith('**') ? { text: p.slice(2, -2), look: 'bold' } : p.startsWith('*') ? { text: p.slice(1, -1), look: 'mark' } : { text: p, look: 'plain' }));
}

/** Les morceaux compris entre deux positions du texte. */
function cut(ps: Piece[], from: number, to: number): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const p of ps) {
    const text = p.text.slice(Math.max(0, from - at), Math.max(0, to - at));
    if (text) out.push({ ...p, text });
    at += p.text.length;
  }
  return out;
}

const ZWJ = '\u200D';
const SIGNS = /[\u064B-\u0652\u0670]/g;
const JOINS_NEXT = /[\u0628\u062A-\u062E\u0633-\u063A\u0640-\u0647\u0649\u064A\u0626]$/;
/** Un mot arabe coupé par un changement de couleur ou de gras garde ses lettres attachées. */
function joined(ps: Piece[]): Piece[] {
  const link = ps.map((p, i) => {
    const next = ps[i + 1]?.text;
    return !!next && JOINS_NEXT.test(p.text.replace(SIGNS, '')) && /^[\u0622-\u064A]/.test(next);
  });
  return ps.map((p, i) => ({ ...p, text: (link[i - 1] ? ZWJ : '') + p.text + (link[i] ? ZWJ : '') }));
}

/**
 * Texte de cours : **gras**, *mot mis en avant* et passages en arabe. Chaque passage arabe est isolé d'un seul tenant,
 * gras compris : il se lit de droite à gauche en entier, et la ponctuation française reste à sa place.
 */
export function Rich({ children, look = 'body', color, center, style, mark }: {
  children: string; look?: Look; color?: string; center?: boolean; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const size = (StyleSheet.flatten([looks[look], style])?.fontSize as number) ?? 17;
  const ps = pieces(children);
  const text = ps.map((p) => p.text).join('');
  const show = (from: number, to: number, ar: boolean) => {
    const part = cut(ps, from, to);
    return (ar ? joined(part) : part).map((p, i) => (p.look === 'plain' ? p.text
      : <Text key={i} style={[{ fontFamily: ar ? F.arBold : F.bodyBold }, p.look === 'mark' && mark]}>{p.text}</Text>));
  };
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(AR)) {
    out.push(<Text key={at}>{show(at, m.index, false)}</Text>);
    at = m.index + m[0].length;
    out.push(<Text key={`ar${at}`} style={{ fontFamily: F.ar, fontSize: size * 1.38 }}>{ISO[0]}{show(m.index, at, true)}{ISO[1]}</Text>);
  }
  out.push(<Text key={at}>{show(at, text.length, false)}</Text>);
  // l'arabe demande de la place pour ses signes ; la marque du début garde la ligne de gauche à droite s'il vient en premier
  const ar = out.length > 1;
  return (
    <T look={look} color={color} center={center} style={[style, ar && { lineHeight: Math.round(size * 1.85) }]}>
      {ar ? LRM : ''}{out}
    </T>
  );
}

/** Texte dans la langue étudiée. L'arabe s'écrit de droite à gauche, plus grand, avec sa police. */
export function Target({ lang, children, size = 24, bold, center, color = C.ink, style, mark }: {
  lang: Lang; children: string; size?: number; bold?: boolean; center?: boolean; color?: string; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const ar = lang === 'ar';
  const fs = ar ? size * 1.25 : size;
  const parts = ar ? joined(pieces(children)) : pieces(children);
  return (
    <Text
      maxFontSizeMultiplier={1.5}
      style={[
        { fontFamily: ar ? (bold ? F.arBold : F.ar) : bold ? F.title : F.titleMid, fontSize: fs, lineHeight: Math.round(fs * (ar ? 1.75 : 1.3)), color },
        ar ? { writingDirection: 'rtl', textAlign: center ? 'center' : 'right' } : { textAlign: center ? 'center' : 'left' },
        style,
      ]}
      accessibilityLanguage={lang}
    >
      {ar ? RLM : ''}
      {parts.map((p, i) => (p.look === 'plain' ? p.text
        : <Text key={i} style={[{ fontFamily: ar ? F.arBold : F.title, color: C.deep }, mark]}>{p.text}</Text>))}
    </Text>
  );
}

const looks = StyleSheet.create({
  hero: { fontFamily: F.title, fontSize: 34, lineHeight: 39, color: C.ink },
  title: { fontFamily: F.title, fontSize: 27, lineHeight: 32, color: C.ink },
  h2: { fontFamily: F.title, fontSize: 21, lineHeight: 26, color: C.ink },
  lead: { fontFamily: F.body, fontSize: 19, lineHeight: 27, color: C.ink },
  body: { fontFamily: F.body, fontSize: 17, lineHeight: 25, color: C.ink },
  small: { fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.soft },
  button: { fontFamily: F.title, fontSize: 20, lineHeight: 25, color: C.ink },
  label: { fontFamily: F.titleMid, fontSize: 16, lineHeight: 21, color: C.soft },
});
