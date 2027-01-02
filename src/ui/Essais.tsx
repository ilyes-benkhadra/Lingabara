import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Lang } from '../content/types';

/** Arabic grammar pages where bold words are mixed into the text. */
const PAGES = ['u01l3', 'u05l3', 'u07l1', 'u07l3', 'u09l2', 'u09l4', 'u10l2', 'u12l4'];

/**
 * Invisible shortcuts for the automated tests to pages that are still locked (tests/telephone/grammaire.yaml).
 * Absent from the released app: the variable is not defined there.
 */
export function TrialPages({ lang }: { lang: Lang }) {
  const router = useRouter();
  if (!process.env.EXPO_PUBLIC_ESSAIS || lang !== 'ar') return null;
  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' }}>
      {PAGES.map((p) => (
        <Pressable key={p} testID={`essai-${p}`} accessibilityLabel={p} onPress={() => router.push(`/lecon/A1.${p}?grammaire=1`)} style={{ width: 40, height: 40 }} />
      ))}
    </View>
  );
}
