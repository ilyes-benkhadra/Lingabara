import { Children } from 'react';
import { StyleSheet, Text, useWindowDimensions, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Lang } from '../content/types';
import { fitting, longest } from './mesures';
import { joined, pieces, runs, tied } from './morceaux';
import { ARABIC_SIZE, C, F, GUTTER, MAX } from './theme';

type Look = 'hero' | 'title' | 'h2' | 'lead' | 'body' | 'small' | 'button' | 'label';

/** The largest magnification followed, when the person enlarges text in the phone's settings. */
export const LARGEST = 1.6;

/** Interface text. Follows the font size set on the phone, with a limit for large titles. */
export function T({ look = 'body', color, center, style, children, ...p }: TextProps & { look?: Look; color?: string; center?: boolean }) {
  return (
    <Text
      maxFontSizeMultiplier={look === 'hero' || look === 'title' ? 1.3 : LARGEST}
      {...p}
      style={[looks[look], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}
    >
      {typeof children === 'string' ? tied(children) : Children.map(children, (c) => (typeof c === 'string' ? tied(c) : c))}
    </Text>
  );
}

const LRM = '\u200E';
const RLM = '\u200F';
/**
 * A phone clips whatever overflows a text's frame: the vowel above the hamza (أُ) and those below the last
 * line (عٍ) disappeared. Android no longer clips with "visible"; for iPhone, the frame grows by `room` at the top and
 * bottom, and by a tiny bit on the sides, without moving anything around it.
 */
const airy = (room: number) => ({
  overflow: 'visible' as const, paddingVertical: Math.round(room), marginVertical: -Math.round(room), paddingHorizontal: 3, marginHorizontal: -3,
});
/** Isolates a right-to-left passage in the middle of a French sentence. */
const ISOLATE = ['\u2067', '\u2069'];

/**
 * Lesson text: **bold**, *highlighted word* and passages in Arabic. Each Arabic passage is isolated as a single piece,
 * bold included: it reads entirely from right to left, and the French punctuation stays in place.
 */
export function Rich({ children, look = 'body', color, center, style, mark }: {
  children: string; look?: Look; color?: string; center?: boolean; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const size = (StyleSheet.flatten([looks[look], style])?.fontSize as number) ?? 17;
  const parts = runs(tied(children));
  const ar = parts.some((r) => r.ar);
  // Arabic needs room for its marks; the mark at the start keeps the line left-to-right if Arabic comes first
  return (
    <T look={look} color={color} center={center} style={[style, ar && { lineHeight: Math.round(size * 1.85), ...airy(size * 0.6) }]}>
      {ar ? LRM : ''}
      {parts.map((r, k) => (
        <Text key={k} style={r.ar && { fontFamily: F.ar, fontSize: size * ARABIC_SIZE }}>
          {r.ar ? ISOLATE[0] : ''}
          {r.pieces.map((p, i) => (p.look === 'plain' ? p.text
            : <Text key={i} style={[{ fontFamily: r.ar ? F.arBold : F.bodyBold }, p.look === 'mark' && mark]}>{p.text}</Text>))}
          {r.ar ? ISOLATE[1] : ''}
        </Text>
      ))}
    </T>
  );
}

/** Size of a title, reduced if needed to keep its longest word whole. `aside`: room taken on the side, on top of the page margins. */
function useFit(text: string, size: number, aside: number, most: number, arabic = 1) {
  const { width, fontScale } = useWindowDimensions();
  return fitting(size, longest(text, arabic, true) * Math.min(fontScale, most), Math.min(width, MAX) - 2 * GUTTER - aside);
}

/** The meaning of a word, under the word or on its card. */
export function Meaning({ children, aside = 0 }: { children: string; aside?: number }) {
  const size = useFit(children, 27, aside, 1.3);
  return <T look="title" center color={C.deep} style={{ fontFamily: F.titleMid, fontSize: size, lineHeight: Math.round(size * 1.19) }}>{children}</T>;
}

/** Text in the studied language. Arabic is written from right to left, larger, with its own font. */
export function Target({ lang, children, size: wanted = 24, aside = 0, bold, center, color = C.ink, style, mark }: {
  lang: Lang; children: string; size?: number; aside?: number; bold?: boolean; center?: boolean; color?: string; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const ar = lang === 'ar';
  const size = useFit(children, wanted, aside, 1.5, 1.25);
  const fs = ar ? size * 1.25 : size;
  const parts = ar ? joined(pieces(children)) : pieces(tied(children));
  return (
    <Text
      maxFontSizeMultiplier={1.5}
      style={[
        { fontFamily: ar ? (bold ? F.arBold : F.ar) : bold ? F.title : F.titleMid, fontSize: fs, lineHeight: Math.round(fs * (ar ? 1.75 : 1.3)), color },
        ar ? { writingDirection: 'rtl', textAlign: center ? 'center' : 'right', ...airy(fs * 0.2) } : { textAlign: center ? 'center' : 'left' },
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
