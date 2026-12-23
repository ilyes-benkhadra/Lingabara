import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useL } from '../../i18n';
import { useApp } from '../../state/store';
import { Icon, type IconName } from '../../ui/Icon';
import { C, F } from '../../ui/theme';

export default function TabsLayout() {
  const L = useL();
  const insets = useSafeAreaInsets();
  const started = useApp((s) => !!s.lang);
  if (!started) return <Redirect href="/bienvenue" />;
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => <Icon name={icon} size={27} color={focused ? C.ink : C.faint} fill={focused ? C.blue : 'none'} />,
  });
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: C.ink,
      tabBarInactiveTintColor: C.faint,
      tabBarLabelStyle: { fontFamily: F.titleMid, fontSize: 13 },
      tabBarLabelPosition: 'below-icon',
      tabBarStyle: { height: 66 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6, backgroundColor: C.white, borderTopWidth: 2, borderTopColor: C.line, elevation: 0 },
      sceneStyle: { backgroundColor: C.paper },
    }}>
      <Tabs.Screen name="parcours" options={tab(L('Parcours', 'Path'), 'path')} />
      <Tabs.Screen name="cartes" options={tab(L('Cartes', 'Cards'), 'cards')} />
      <Tabs.Screen name="conseils" options={tab(L('Conseils', 'Tips'), 'tips')} />
      <Tabs.Screen name="amis" options={tab(L('Amis', 'Friends'), 'friends')} />
      <Tabs.Screen name="profil" options={tab(L('Profil', 'Me'), 'me')} />
    </Tabs>
  );
}
