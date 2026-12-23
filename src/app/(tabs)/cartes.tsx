import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { play } from '../../audio/sounds';
import { useL } from '../../i18n';
import { now, useCourse } from '../../state/store';
import { dueWords, hardWords, unitStats } from '../../ui/decks';
import { Icon } from '../../ui/Icon';
import { Bar, Btn, Screen } from '../../ui/kit';
import { T } from '../../ui/Text';
import { C, R } from '../../ui/theme';

export default function Decks() {
  const L = useL();
  const router = useRouter();
  const { ix, cs } = useCourse();
  const due = dueWords(ix, cs, now()).length;
  const hard = hardWords(ix, cs).length;
  const seen = Object.entries(cs.cards).filter(([k, m]) => k.startsWith('w:') && m.r > 0).length;
  const open = (id: string) => router.push(`/paquet/${id}`);
  return (
    <Screen edges={['top']}>
      <View style={{ gap: 6 }}>
        <T look="title" accessibilityRole="header">{L('Cartes', 'Cards')}</T>
        <T>{L('Un mot raté revient tout de suite. Un mot su revient de plus en plus tard.', 'A missed word comes back right away. A known word comes back later and later.')}</T>
      </View>
      {due > 0
        ? <Btn testID="paquet-due" kind="next" icon="cards" label={L(`Revoir ${due} mot${due > 1 ? 's' : ''}`, `Review ${due} word${due > 1 ? 's' : ''}`)} onPress={() => open('due')} />
        : <T look="small">{seen ? L("Aucun mot à revoir pour l'instant.", 'No words to review right now.') : L("Commence par une leçon, ou ouvre directement un paquet.", 'Start with a lesson, or open a deck right away.')}</T>}
      {hard > 0 && <Btn kind="plain" label={L(`Mots difficiles (${hard})`, `Hard words (${hard})`)} onPress={() => open('hard')} />}
      {ix.levels.map((lv) => (
        <View key={lv.id} style={{ gap: 10 }}>
          <T look="h2" style={{ marginTop: 6 }}>{L(`Paquets du ${lv.id}`, `${lv.id} decks`)}</T>
          {lv.units.map((u) => {
            const st = unitStats(u, cs);
            return (
              <Pressable key={u.id} testID={`paquet-${u.id}`} accessibilityRole="button" onPress={() => { play('tap'); open(u.id); }}
                style={({ pressed }) => [s.deck, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2, marginBottom: 2 }]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <T style={{ lineHeight: 22 }}>{u.unit.goal}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Bar value={st.seen / st.total} height={8} color={C.leafEdge} label={L('Mots vus', 'Words seen')} />
                    <T look="small">{L(`${st.seen} sur ${st.total}`, `${st.seen} of ${st.total}`)}</T>
                  </View>
                </View>
                <Icon name="next" size={22} color={C.faint} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  deck: { minHeight: 74, borderRadius: R.m, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
