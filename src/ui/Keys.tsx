import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Lang } from '../content/types';
import { useL } from '../i18n';
import { Icon } from './Icon';
import { C, F, R } from './theme';

const ACCENTS: Partial<Record<Lang, string>> = {
  fr: 'éèêàâçùûîïôœ', es: 'áéíóúüñ', it: 'àèéìòù', de: 'äöüß',
};
const ARABIC = ['ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ذءؤرىةوزظد', 'أإآئ'];

/** Lettres que le clavier du téléphone n'a pas toujours, et clavier arabe complet. */
export function Keys({ lang, onKey, onErase }: { lang: Lang; onKey: (k: string) => void; onErase: () => void }) {
  const L = useL();
  if (lang !== 'ar') {
    const row = ACCENTS[lang];
    if (!row) return null;
    return (
      <View style={s.accents}>
        {[...row].map((k) => <Key key={k} k={k} onPress={() => onKey(k)} />)}
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {ARABIC.map((row, i) => (
        <View key={row} style={s.row}>
          {[...row].map((k) => <Key key={k} k={k} ar onPress={() => onKey(k)} />)}
          {i === 3 && (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={L('Espace', 'Space')} onPress={() => onKey(' ')} style={({ pressed }) => [s.key, { flex: 4 }, pressed && s.on]} />
              <Pressable accessibilityRole="button" accessibilityLabel={L('Effacer', 'Delete')} onPress={onErase} style={({ pressed }) => [s.key, { flex: 2 }, pressed && s.on]}>
                <Icon name="delete" size={24} />
              </Pressable>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

function Key({ k, ar, onPress }: { k: string; ar?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={k} onPress={onPress} style={({ pressed }) => [s.key, ar ? { flex: 1 } : { width: 46 }, pressed && s.on]}>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: ar ? F.ar : F.titleMid, fontSize: ar ? 23 : 21, lineHeight: ar ? 36 : 26, color: C.ink }}>{k}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  accents: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  // L'ordre des touches suit un clavier arabe : la première lettre de chaque ligne est à gauche.
  row: { flexDirection: 'row', gap: 5 },
  key: { minHeight: 46, borderRadius: R.s, backgroundColor: C.white, borderWidth: 1.5, borderBottomWidth: 3, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: C.sky },
});
