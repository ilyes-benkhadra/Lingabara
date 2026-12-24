import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Lang } from '../content/types';

/** Pages de grammaire arabe où des mots en gras se mêlent au texte. */
const PAGES = ['u01l3', 'u05l3', 'u07l1', 'u07l3', 'u09l2', 'u09l4', 'u10l2', 'u12l4'];

/**
 * Raccourcis invisibles des essais automatiques vers des pages encore fermées (tests/telephone/grammaire.yaml).
 * Absents de l'app livrée : la variable n'y est pas définie.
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
