import { Children } from 'react';
import { StyleSheet, Text, useWindowDimensions, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Lang } from '../content/types';
import { fitting, longest } from './mesures';
import { joined, pieces, runs, tied } from './morceaux';
import { ARABIC_SIZE, C, F, GUTTER, MAX } from './theme';

type Look = 'hero' | 'title' | 'h2' | 'lead' | 'body' | 'small' | 'button' | 'label';

/** Le plus fort agrandissement suivi, quand la personne agrandit les textes dans les réglages du téléphone. */
export const LARGEST = 1.6;

/** Texte de l'interface. Suit la taille de police réglée dans le téléphone, avec une limite pour les gros titres. */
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
 * Un téléphone coupe ce qui dépasse du cadre d'un texte : la voyelle au-dessus de la hamza (أُ) et celles sous la dernière
 * ligne (عٍ) disparaissaient. Android ne coupe plus avec « visible » ; pour iPhone, le cadre s'agrandit de `room` en haut et
 * en bas, et d'un rien sur les côtés, sans rien déplacer autour.
 */
const airy = (room: number) => ({
  overflow: 'visible' as const, paddingVertical: Math.round(room), marginVertical: -Math.round(room), paddingHorizontal: 3, marginHorizontal: -3,
});
/** Isole un passage de droite à gauche au milieu d'une phrase française. */
const ISOLATE = ['\u2067', '\u2069'];

/**
 * Texte de cours : **gras**, *mot mis en avant* et passages en arabe. Chaque passage arabe est isolé d'un seul tenant,
 * gras compris : il se lit de droite à gauche en entier, et la ponctuation française reste à sa place.
 */
export function Rich({ children, look = 'body', color, center, style, mark }: {
  children: string; look?: Look; color?: string; center?: boolean; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const size = (StyleSheet.flatten([looks[look], style])?.fontSize as number) ?? 17;
  const parts = runs(tied(children));
  const ar = parts.some((r) => r.ar);
  // l'arabe demande de la place pour ses signes ; la marque du début garde la ligne de gauche à droite s'il vient en premier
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

/** Taille d'un titre, réduite s'il le faut pour garder son plus long mot entier. `aside` : place prise à côté, en plus des marges de la page. */
function useFit(text: string, size: number, aside: number, most: number, arabic = 1) {
  const { width, fontScale } = useWindowDimensions();
  return fitting(size, longest(text, arabic, true) * Math.min(fontScale, most), Math.min(width, MAX) - 2 * GUTTER - aside);
}

/** Le sens d'un mot, sous le mot ou sur sa carte. */
export function Meaning({ children, aside = 0 }: { children: string; aside?: number }) {
  const size = useFit(children, 27, aside, 1.3);
  return <T look="title" center color={C.deep} style={{ fontFamily: F.titleMid, fontSize: size, lineHeight: Math.round(size * 1.19) }}>{children}</T>;
}

/** Texte dans la langue étudiée. L'arabe s'écrit de droite à gauche, plus grand, avec sa police. */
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
