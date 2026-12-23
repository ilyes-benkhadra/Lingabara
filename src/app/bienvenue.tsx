import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { play } from '../audio/sounds';
import { APP_NAME, MASCOT } from '../brand';
import { baseOf, LANGS, type Lang } from '../content/types';
import { emptyCourse } from '../engine/progress';
import { deviceBase, LANG_NAMES } from '../i18n';
import { now, setLang, setSettings, updateCourse } from '../state/store';
import { Btn, IconBtn, Link, Screen } from '../ui/kit';
import { Moka } from '../ui/Moka';
import { T, Target } from '../ui/Text';
import { Water } from '../ui/Water';
import { C, R } from '../ui/theme';

type Step = 'hello' | 'lang' | 'start' | 'time';
export const DAILY = [5, 10, 15, 30];

export default function Welcome() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('hello');
  const [ui, setUi] = useState(deviceBase());
  const [lang, pick] = useState<Lang | null>(null);
  const [test, setTest] = useState(false);
  const base = lang ? baseOf(lang) : ui;
  const L = (fr: string, en: string) => (base === 'fr' ? fr : en);

  if (step === 'hello') {
    return (
      <Screen bg={C.sky} scroll={false} edges={['top', 'bottom']} footer={(
        <>
          <Btn testID="commencer" kind="next" label={L('Commencer', 'Get started')} onPress={() => setStep('lang')} />
          <Btn kind="plain" label={L("J'ai déjà un compte", 'I already have an account')} onPress={() => router.push('/compte')} />
        </>
      )}>
        <View style={{ alignSelf: 'flex-end' }}>
          <Link label={ui === 'fr' ? 'English' : 'Français'} onPress={() => setUi(ui === 'fr' ? 'en' : 'fr')} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 26 }}>
          <Water pose="bain" height={230} />
          <View style={{ gap: 10 }}>
            <T look="hero" style={{ fontSize: 44, lineHeight: 48 }}>{APP_NAME}</T>
            <T look="lead">{L(
              'Des mots, une règle claire, des exercices, puis la bonne révision au bon moment.',
              'Words, one clear rule, practice, then the right review at the right time.')}</T>
          </View>
        </View>
      </Screen>
    );
  }

  const back = (to: Step) => <IconBtn icon="back" label={L('Retour', 'Back')} onPress={() => setStep(to)} />;

  if (step === 'lang') {
    return (
      <Screen header={back('hello')}>
        <T look="title">{L('Quelle langue veux-tu apprendre ?', 'Which language do you want to learn?')}</T>
        <View style={{ gap: 12 }}>
          {LANGS.map((l) => (
            <LangRow key={l} lang={l} base={ui} on={false} onPress={() => { pick(l); setStep('start'); }} />
          ))}
        </View>
        <T look="small">{L(
          "Tu pourras en ajouter d'autres plus tard. Les explications sont en français, sauf pour apprendre le français, où elles sont en anglais.",
          'You can add more later. Explanations are in French, except in the French course, where they are in English.')}</T>
      </Screen>
    );
  }

  const name = L(LANG_NAMES[lang!].fr, LANG_NAMES[lang!].en);
  if (step === 'start') {
    return (
      <Screen header={back('lang')} footer={(
        <>
          <Btn testID="debutant" label={L('Je débute vraiment', "I'm a true beginner")} onPress={() => { setTest(false); setStep('time'); }} />
          <Btn testID="trouver-niveau" label={L('Trouver mon niveau', 'Find my level')} onPress={() => { setTest(true); setStep('time'); }} />
        </>
      )} center>
        <View style={{ alignItems: 'center' }}><Moka pose="assis" width={190} /></View>
        <T look="title">{L(`${name} : où en es-tu ?`, `${name}: where are you now?`)}</T>
        <T look="lead">{L(
          'Si tu connais déjà quelques mots, un test court de vocabulaire et de grammaire te place au bon endroit, du A1 au C2.',
          'If you already know some words, a short vocabulary and grammar test puts you in the right place, from A1 to C2.')}</T>
      </Screen>
    );
  }

  return (
    <Screen header={back('start')}>
      <T look="title">{L('Combien de temps par jour ?', 'How much time per day?')}</T>
      <T>{L(
        "Peu mais tous les jours bat une grosse séance de temps en temps. Tu pourras changer quand tu veux.",
        'A little every day beats one big session now and then. You can change this any time.')}</T>
      <View style={{ gap: 12 }}>
        {DAILY.map((m) => (
          <Btn key={m} testID={`temps-${m}`} kind="plain" label={dailyLabel(m, L)} onPress={() => {
            setLang(lang!);
            setSettings({ minutes: m });
            updateCourse((cs) => (Object.keys(cs.lessons).length ? cs : emptyCourse(now())));
            router.replace(test ? '/placement' : '/parcours');
          }} />
        ))}
      </View>
      <T look="small">{L(`${MASCOT} conseille 15 minutes.`, `${MASCOT} suggests 15 minutes.`)}</T>
    </Screen>
  );
}

export function dailyLabel(m: number, L: (fr: string, en: string) => string) {
  const what = m <= 5 ? L('garder le contact', 'keep in touch') : m <= 10 ? L('avancer doucement', 'move gently') : m <= 15 ? L('progresser vraiment', 'make real progress') : L('aller vite', 'move fast');
  return `${m} min, ${what}`;
}

export function LangRow({ lang, base, on, detail, onPress }: { lang: Lang; base: 'fr' | 'en'; on: boolean; detail?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={LANG_NAMES[lang][base]} testID={`langue-${lang}`} onPress={() => { play('tap'); onPress(); }}
      style={({ pressed }) => [s.lang, on && { backgroundColor: C.sky, borderColor: C.blueEdge }, pressed && { backgroundColor: C.mist }]}>
      <View style={{ flex: 1 }}>
        <T look="h2">{LANG_NAMES[lang][base]}</T>
        {detail && <T look="small">{detail}</T>}
      </View>
      <Target lang={lang} size={20} color={C.soft}>{LANG_NAMES[lang].own}</Target>
    </Pressable>
  );
}

const s = StyleSheet.create({
  lang: { minHeight: 68, borderRadius: R.m, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
