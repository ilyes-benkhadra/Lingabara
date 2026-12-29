import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Lang } from '../content/types';
import { applyPlacement } from '../engine/progress';
import { now, updateCourse, useCourse } from '../state/store';

/** Pages de grammaire arabe où des mots en gras se mêlent au texte, ou dont une case de tableau contient plusieurs formes. */
const PAGES = ['u01l3', 'u05l3', 'u06l1', 'u07l1', 'u07l3', 'u09l2', 'u09l4', 'u10l2', 'u12l4'];

/**
 * Raccourcis invisibles des essais automatiques vers des pages encore fermées : la grammaire arabe (tests/telephone/grammaire.yaml)
 * et, dans les autres langues, la première leçon du niveau après le A1, dont les voix se téléchargent (tests/telephone/voix-*.yaml).
 * Absents de l'app livrée : la variable n'y est pas définie.
 */
export function TrialPages({ lang }: { lang: Lang }) {
  const router = useRouter();
  const { ix } = useCourse();
  if (!process.env.EXPO_PUBLIC_ESSAIS) return null;
  const next = ix.levels[1]?.units[0].lessons[0];
  const openAll = () => updateCourse((c) => applyPlacement(ix, c, { estimate: 'C2', unitsKnown: [], allKnown: true }, now(), Math.random));
  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' }}>
      {lang === 'ar'
        ? PAGES.map((p) => (
          <Pressable key={p} testID={`essai-${p}`} accessibilityLabel={p} onPress={() => router.push(`/lecon/A1.${p}?grammaire=1`)} style={{ width: 40, height: 40 }} />
        ))
        : next && <Pressable testID="essai-niveau" accessibilityLabel="niveau" onPress={() => { openAll(); router.push(`/lecon/${next.id}`); }} style={{ width: 40, height: 40 }} />}
    </View>
  );
}
