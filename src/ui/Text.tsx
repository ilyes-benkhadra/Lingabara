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

const AR = /([\u0600-\u06FF][\u0600-\u06FF\u200F ]*[\u0600-\u06FF]|[\u0600-\u06FF])/;
const ISO = ['\u2067', '\u2069'];

/** Place chaque passage arabe dans sa propre police et l'isole, pour que la ponctuation française reste à sa place. */
function withArabic(s: string, size: number, bold: boolean, k: string): ReactNode[] {
  return s.split(AR).map((part, i) =>
    /[\u0600-\u06FF]/.test(part)
      ? <Text key={`${k}${i}`} style={{ fontFamily: bold ? F.arBold : F.ar, fontSize: size * 1.38 }}>{ISO[0] + part + ISO[1]}</Text>
      : part);
}

/** Texte de cours : **gras**, *mot mis en avant* et passages en arabe. */
export function Rich({ children, look = 'body', color, center, style, mark }: {
  children: string; look?: Look; color?: string; center?: boolean; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const size = (StyleSheet.flatten([looks[look], style])?.fontSize as number) ?? 17;
  const parts = children.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean);
  // les signes au-dessus et en dessous des lettres arabes demandent de la place
  const room = /[\u0600-\u06FF]/.test(children) ? { lineHeight: Math.round(size * 1.85) } : null;
  return (
    <T look={look} color={color} center={center} style={[style, room]}>
      {parts.map((p, i) => {
        if (p.startsWith('**')) return <Text key={i} style={{ fontFamily: F.bodyBold }}>{withArabic(p.slice(2, -2), size, true, `${i}-`)}</Text>;
        if (p.startsWith('*')) return <Text key={i} style={[{ fontFamily: F.bodyBold }, mark]}>{withArabic(p.slice(1, -1), size, true, `${i}-`)}</Text>;
        return <Text key={i}>{withArabic(p, size, false, `${i}-`)}</Text>;
      })}
    </T>
  );
}

const RLM = '\u200F';

/** Texte dans la langue étudiée. L'arabe s'écrit de droite à gauche, plus grand, avec sa police. */
export function Target({ lang, children, size = 24, bold, center, color = C.ink, style, mark }: {
  lang: Lang; children: string; size?: number; bold?: boolean; center?: boolean; color?: string; style?: StyleProp<TextStyle>; mark?: StyleProp<TextStyle>;
}) {
  const ar = lang === 'ar';
  const fs = ar ? size * 1.25 : size;
  const parts = children.split(/(\*[^*]+\*)/).filter(Boolean);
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
      {parts.map((p, i) => (p.startsWith('*')
        ? <Text key={i} style={[{ fontFamily: ar ? F.arBold : F.title, color: C.deep }, mark]}>{p.slice(1, -1)}</Text>
        : p))}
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
