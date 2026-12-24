import { AtkinsonHyperlegibleNext_400Regular } from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular';
import { AtkinsonHyperlegibleNext_700Bold } from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { NotoNaskhArabic_500Medium } from '@expo-google-fonts/noto-naskh-arabic/500Medium';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadVoices } from '../audio/download';
import { flush, load, useReady } from '../state/store';
import { startSync } from '../sync/sync';
import { C } from '../ui/theme';

export { Oops as ErrorBoundary } from '../ui/Oops';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const [fonts, fontError] = useFonts({
    AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_700Bold, Gabarito_600SemiBold, Gabarito_700Bold,
    NotoNaskhArabic_500Medium,
    // Noto Naskh Arabic, avec moins de place réservée sous la ligne (scripts/police-arabe.py)
    LingabaraNaskh_500Medium: require('../../assets/fonts/LingabaraNaskh_500Medium.ttf'),
    LingabaraNaskh_700Bold: require('../../assets/fonts/LingabaraNaskh_700Bold.ttf'),
  });
  const [voices, setVoices] = useState(false);
  const ready = useReady() && voices && (fonts || !!fontError);

  useEffect(() => { load().then(startSync); loadVoices().then(() => setVoices(true)); }, []);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active') flush().catch(() => {}); });
    return () => sub.remove();
  }, []);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}>
        <Stack.Screen name="lecon/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="epreuve/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="placement" options={{ gestureEnabled: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
