import { useRouter, type ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useL } from '../i18n';
import { Btn, Screen } from './kit';
import { Moka } from './Moka';
import { T } from './Text';

/** Affiché à la place d'une page qui a échoué : la progression est déjà enregistrée, on peut repartir. */
export function Oops({ error, retry }: ErrorBoundaryProps) {
  const L = useL();
  const router = useRouter();
  if (process.env.EXPO_PUBLIC_ESSAIS) console.error(error);
  return (
    <SafeAreaProvider>
      <Screen center footer={<Btn testID="repartir" label={L('Revenir au parcours', 'Back to my path')} onPress={() => { router.replace('/'); retry(); }} />}>
        <View style={{ alignItems: 'center' }}><Moka width={150} still /></View>
        <T look="title" center accessibilityRole="header">{L("Cette page n'a pas pu s'afficher", 'This page could not be shown')}</T>
        <T look="lead" center>{L('Ta progression est enregistrée. Reviens au parcours et reprends où tu en étais.', 'Your progress is saved. Go back to your path and pick up where you were.')}</T>
      </Screen>
    </SafeAreaProvider>
  );
}
