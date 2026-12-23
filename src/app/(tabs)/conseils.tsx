import { useState } from 'react';
import { Linking, View } from 'react-native';
import { LEVEL_IDS, type Lang, type LevelId } from '../../content/types';
import { shownLevel } from '../../engine/progress';
import { LANG_NAMES, useL } from '../../i18n';
import { setSettings, useApp, useCourse } from '../../state/store';
import { Btn, Choice, Link, Panel, Screen } from '../../ui/kit';
import { Rich, T } from '../../ui/Text';
import { C } from '../../ui/theme';

/** Heures d'étude cumulées pour atteindre chaque niveau, haut de la fourchette donnée par Cambridge English. */
const HOURS: Record<LevelId, number> = { A1: 100, A2: 200, B1: 400, B2: 600, C1: 800, C2: 1200 };
/** L'institut qui forme les diplomates américains compte 88 semaines pour l'arabe, 24 à 30 pour les langues proches. */
const SLOWER: Partial<Record<Lang, number>> = { ar: 3 };
const PER_DAY = [5, 10, 15, 30, 60];

const PLACES: Record<Lang, { name: string; url: string; fr: string; en: string }[]> = {
  fr: [
    { name: 'TV5MONDE', url: 'https://apprendre.tv5monde.com', fr: 'courtes vidéos avec exercices, du A1 au B2', en: 'short videos with exercises, from A1 to B2' },
    { name: 'Easy French', url: 'https://www.youtube.com/@EasyFrench', fr: 'des gens interrogés dans la rue, avec sous-titres', en: 'street interviews with subtitles' },
  ],
  es: [
    { name: 'Dreaming Spanish', url: 'https://www.dreamingspanish.com/browse?level=superbeginner', fr: 'des histoires dessinées et lentes, faites pour les débutants', en: 'slow, drawn stories made for beginners' },
    { name: 'Easy Spanish', url: 'https://www.youtube.com/@EasySpanish', fr: 'des gens interrogés dans la rue, avec sous-titres', en: 'street interviews with subtitles' },
  ],
  it: [
    { name: 'Easy Italian', url: 'https://easy-languages.org/easy-italian', fr: 'des gens interrogés dans la rue, avec sous-titres', en: 'street interviews with subtitles' },
  ],
  de: [
    { name: 'Nicos Weg (Deutsche Welle)', url: 'https://learngerman.dw.com', fr: 'une série gratuite pour apprendre, dès le A1', en: 'a free series for learners, from A1' },
    { name: 'Easy German', url: 'https://www.youtube.com/@EasyGerman', fr: 'des gens interrogés dans la rue, avec sous-titres', en: 'street interviews with subtitles' },
  ],
  en: [
    { name: 'BBC Learning English', url: 'https://www.bbc.co.uk/learningenglish', fr: 'émissions courtes avec le texte', en: 'short shows with transcripts' },
    { name: 'LearnEnglish (British Council)', url: 'https://learnenglish.britishcouncil.org', fr: 'écoutes et lectures classées par niveau', en: 'listening and reading sorted by level' },
  ],
  ar: [
    { name: 'Al Jazeera Learning Arabic', url: 'https://learning.aljazeera.net/en', fr: "arabe littéraire, gratuit, dès le niveau débutant (site en anglais)", en: 'standard Arabic, free, from beginner level' },
  ],
};

export default function Tips() {
  const L = useL();
  const { lang, base, cs } = useCourse();
  const minutes = useApp((s) => s.settings.minutes);
  const level = shownLevel(cs);
  const goals = LEVEL_IDS.filter((l) => level === 'A0' || LEVEL_IDS.indexOf(l) > LEVEL_IDS.indexOf(level));
  const [goal, setGoal] = useState<LevelId>(goals.includes('A2') ? 'A2' : goals[0] ?? 'C2');
  const [per, setPer] = useState(PER_DAY.includes(minutes) ? minutes : 15);
  const name = LANG_NAMES[lang][base].toLowerCase();
  const from = level === 'A0' || !Object.values(cs.tests).some((t) => t.ok) ? 0 : level === 'A1' && !cs.tests.A1?.ok ? HOURS.A1 / 2 : HOURS[level as LevelId];
  const hours = Math.max(20, HOURS[goal] - from) * (SLOWER[lang] ?? 1);
  const months = (hours * 60) / per / 30.4;

  return (
    <Screen edges={['top']}>
      <T look="title" accessibilityRole="header">{L('Conseils', 'Tips')}</T>

      <Part title={L('Combien de temps par jour ?', 'How much time per day?')}>
        <T>{L('Choisis ton but et ton rythme.', 'Pick your goal and your pace.')}</T>
        <T look="label">{L('Je vise le niveau', 'I am aiming for')}</T>
        <Choice options={(goals.length ? goals : LEVEL_IDS.slice(-1)).map((v) => ({ v, label: v }))} value={goal} onChange={setGoal} />
        <T look="small">{GOALS[goal][base]}</T>
        <T look="label">{L('Temps par jour', 'Time per day')}</T>
        <Choice options={PER_DAY.map((v) => ({ v, label: v === 60 ? '1 h' : `${v} min` }))} value={per} onChange={setPer} />
        <Panel color={C.sky}>
          <T look="label" color={C.ink}>{L(`${goal} en ${per === 60 ? '1 h' : `${per} min`} par jour`, `${goal} at ${per === 60 ? '1 h' : `${per} min`} a day`)}</T>
          <T look="hero" testID="estimation">{duration(months, L)}</T>
          <T look="small" color={C.ink}>{L(
            `Environ ${Math.round(hours)} heures en tout, app et reste compris. C'est un ordre de grandeur, pas une promesse.`,
            `About ${Math.round(hours)} hours in total, app and everything else included. It is a rough guide, not a promise.`)}</T>
        </Panel>
        {per !== minutes && <Btn label={L(`Viser ${per} min par jour`, `Aim for ${per} min a day`)} onPress={() => setSettings({ minutes: per })} />}
        <Rich>{L(
          '**En pratique** : 5 minutes gardent le contact, 15 minutes font vraiment avancer, 30 minutes changent la donne en quelques mois. Mieux vaut 15 minutes chaque jour que deux heures le dimanche : espacer les révisions est ce qui marche le mieux pour retenir.',
          '**In practice**: 5 minutes keep you in touch, 15 minutes move you forward, 30 minutes make a real difference within months. 15 minutes every day beats two hours on Sunday: spacing your reviews is what works best to remember.')}</Rich>
        {lang === 'ar' && <T>{L("L'arabe demande environ trois fois plus de temps que l'espagnol ou l'italien à un francophone. Le calcul en tient compte.", '')}</T>}
      </Part>

      <Part title={L('Une séance de 15 minutes', 'A 15-minute session')}>
        <Steps items={[
          [L('Révise d\'abord, 5 minutes', 'Review first, 5 minutes'), L('Le bouton « Revoir » du parcours. C\'est le moment le plus rentable de la journée.', 'The “Review” button on your path. It is the most useful part of the day.')],
          [L('Avance dans la leçon, 8 minutes', 'Move on in your lesson, 8 minutes'), L('Une leçon peut se faire en deux ou trois fois, tout est gardé.', 'You can split a lesson over two or three sittings, everything is saved.')],
          [L('Répète à voix haute, 2 minutes', 'Repeat out loud, 2 minutes'), L('Appuie sur le haut-parleur et redis la phrase juste après la voix, en l\'imitant.', 'Tap the speaker and say the sentence right after the voice, copying it.')],
        ]} />
      </Part>

      <Part title={L("Progresser en dehors de l'app", 'Make progress outside the app')}>
        <T>{L("L'app te donne les mots et les règles. Pour parler, il faut aussi vivre la langue.", 'The app gives you words and rules. To speak, you also need to live with the language.')}</T>
        <Steps items={[
          [L('Parle dès la première semaine', 'Speak from the first week'), L("Seul, c'est déjà bien : décris ce que tu fais en cuisinant, raconte ta journée en trois phrases. Puis cherche quelqu'un de ta famille, un voisin ou une association.", 'Even alone: describe what you are doing while you cook, tell your day in three sentences. Then find a relative, a neighbour or a local group.')],
          [L('Écoute un peu chaque jour', 'Listen a little every day'), L('Dix minutes de quelque chose que tu comprends en grande partie. Réécoute le même extrait trois jours de suite.', 'Ten minutes of something you mostly understand. Play the same clip three days in a row.')],
          [L('Lis très facile', 'Read very easy things'), L("Livres pour enfants, étiquettes, recettes. Si tu cherches plus d'un mot par ligne, prends plus simple.", 'Children\'s books, labels, recipes. If you look up more than one word per line, pick something easier.')],
          [L('Écris trois phrases', 'Write three sentences'), L("Le soir, avec les mots de la leçon. Fais-les corriger si tu peux : une erreur corrigée s'oublie moins.", 'In the evening, with the words of your lesson. Have them corrected if you can: a corrected mistake sticks better.')],
          [L('Mets la langue sur ta route', 'Put the language in your way'), L("Change la langue d'un jeu ou d'une série que tu connais déjà par cœur.", 'Switch the language of a game or a series you already know by heart.')],
        ]} />
      </Part>

      <Part title={L(`Où écouter et lire en ${name}`, `Where to listen and read in ${LANG_NAMES[lang].en}`)}>
        {PLACES[lang].map((p) => (
          <View key={p.url}>
            <Link label={p.name} onPress={() => { Linking.openURL(p.url).catch(() => {}); }} />
            <T look="small">{p[base]}</T>
          </View>
        ))}
        <T look="small">{L("Ces sites sont extérieurs à l'app. Avec un enfant, regardez-les ensemble.", 'These sites are not part of the app. With a child, look at them together.')}</T>
      </Part>

      <Part title={L('Quand ça coince', 'When it gets hard')}>
        <Steps items={[
          [L("J'oublie tout", 'I forget everything'), L("C'est prévu. Un mot oublié puis retrouvé tient plus longtemps qu'un mot facile. Fais tes révisions, c'est tout.", 'That is expected. A word you forget and find again lasts longer than an easy one. Just do your reviews.')],
          [L("Je n'arrive pas aux 90 %", "I can't reach 90%"), L('Relis la leçon à voix haute, passe les cartes de l\'unité, dors dessus, puis refais les exercices le lendemain.', 'Read the lesson out loud, go through the unit cards, sleep on it, then redo the exercises the next day.')],
          [L("J'ai raté plusieurs jours", 'I missed a few days'), L('Reprends par une révision de cinq minutes, sans chercher à rattraper.', 'Start again with a five-minute review. No need to catch up.')],
        ]} />
      </Part>

      <Part title={L("D'où viennent ces conseils", 'Where this advice comes from')}>
        <T look="small">{L("Les heures par niveau sont celles de Cambridge English pour l'anglais avec un professeur, reprises ici comme repère pour les autres langues.", 'Hours per level come from Cambridge English, for English with a teacher. They are used here as a guide for other languages.')}</T>
        <Link label={L('Cambridge English, heures par niveau', 'Cambridge English, hours per level')} onPress={() => { Linking.openURL('https://support.cambridgeenglish.org/hc/en-gb/articles/202838506-Guided-learning-hours').catch(() => {}); }} />
        <Link label={L("Département d'État américain, durée par langue", 'US State Department, time per language')} onPress={() => { Linking.openURL('https://webarchive.library.unt.edu/web/20210105072258/https://www.state.gov/foreign-language-training').catch(() => {}); }} />
        <Link label={L("Kim et Webb, 2022, l'effet des révisions espacées", 'Kim and Webb, 2022, spaced practice')} onPress={() => { Linking.openURL('https://ir.lib.uwo.ca/etd/8600/').catch(() => {}); }} />
      </Part>
    </Screen>
  );
}

const GOALS: Record<LevelId, { fr: string; en: string }> = {
  A1: { fr: 'Se présenter, commander, demander son chemin.', en: 'Introduce yourself, order food, ask the way.' },
  A2: { fr: 'Voyager seul et parler de sa vie avec des mots simples.', en: 'Travel alone and talk about your life in simple words.' },
  B1: { fr: 'Tenir une conversation, raconter, régler un problème.', en: 'Hold a conversation, tell a story, sort out a problem.' },
  B2: { fr: 'Étudier ou travailler dans la langue sans trop d\'effort.', en: 'Study or work in the language without much strain.' },
  C1: { fr: 'S\'exprimer avec aisance dans presque toutes les situations.', en: 'Express yourself with ease in almost any situation.' },
  C2: { fr: 'Tout comprendre, ou presque, et manier les nuances.', en: 'Understand nearly everything and handle nuance.' },
};

function duration(months: number, L: (fr: string, en: string) => string) {
  if (months < 1.5) return L('environ 1 mois', 'about 1 month');
  if (months < 18) { const n = Math.round(months); return L(`environ ${n} mois`, `about ${n} months`); }
  const y = months / 12;
  const n = y < 5 ? Math.round(y * 2) / 2 : Math.round(y);
  return L(`environ ${String(n).replace('.', ',')} an${n >= 2 ? 's' : ''}`, `about ${n} years`);
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12, paddingTop: 10 }}>
      <T look="h2" accessibilityRole="header">{title}</T>
      {children}
    </View>
  );
}

function Steps({ items }: { items: [string, string][] }) {
  return (
    <View style={{ gap: 14 }}>
      {items.map(([a, b]) => (
        <View key={a} style={{ borderLeftWidth: 5, borderLeftColor: C.sky2, paddingLeft: 14, gap: 2 }}>
          <T look="label" color={C.ink}>{a}</T>
          <T color={C.soft}>{b}</T>
        </View>
      ))}
    </View>
  );
}
