import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { play } from '../../audio/sounds';
import { MASCOT } from '../../brand';
import { PROGRAMME } from '../../content/generated';
import type { LevelId, PlannedLevel } from '../../content/types';
import {
  dayKey, dueKeys, examOpen, isDone, lessonOpen, levelOpen, nextStep, secondsOn, shownLevel, streak, testOk, testOpen, unitOpen, type Step,
} from '../../engine/progress';
import type { UnitRef } from '../../engine/course';
import { EXAM_MINUTES, EXAM_PHRASES, EXAM_WORDS } from '../../engine/questions';
import { LANG_NAMES, levelName, useL } from '../../i18n';
import { now, useApp, useCourse } from '../../state/store';
import { Icon } from '../../ui/Icon';
import { Bar, Btn } from '../../ui/kit';
import { Rich, T } from '../../ui/Text';
import { TrialPages } from '../../ui/Essais';
import { C, MAX, R } from '../../ui/theme';
import { Water } from '../../ui/Water';

export default function Path() {
  const L = useL();
  const router = useRouter();
  const { lang, base, ix, cs } = useCourse();
  const app = useApp((s) => s);
  const t = now();
  const step = nextStep(ix, cs);
  const due = dueKeys(cs, t).length;
  const today = secondsOn(app, dayKey(t));
  const goal = app.settings.minutes * 60;
  const days = streak(app, t);
  const go = (s: Step) => {
    if (s.type === 'lesson') router.push(`/lecon/${s.lesson.id}`);
    else if (s.type === 'test') router.push(`/epreuve/${s.unit.id}`);
    else if (s.type === 'exam') router.push(`/epreuve/${s.level}`);
    else router.push('/revision');
  };
  const what = step.type === 'lesson'
    ? { over: step.lesson.unit.n ? L(`Unité ${step.lesson.unit.n}, leçon ${step.lesson.n}`, `Unit ${step.lesson.unit.n}, lesson ${step.lesson.n}`) : L(`Alphabet, leçon ${step.lesson.n}`, `Alphabet, lesson ${step.lesson.n}`), title: step.lesson.lesson.title }
    : step.type === 'test' ? { over: step.unit.n ? L(`Unité ${step.unit.n}`, `Unit ${step.unit.n}`) : L('Alphabet', 'Alphabet'), title: L("Test de l'unité", 'Unit test') }
      : step.type === 'exam' ? { over: L('Dernière étape du niveau', 'Last step of this level'), title: L(`Examen ${step.level}`, `${step.level} exam`) }
        : { over: L('Tout ce qui est prêt est réussi', 'You have passed everything available'), title: L('Garde tes mots au chaud', 'Keep your words warm') };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.sky }}>
      <ScrollView contentContainerStyle={{ backgroundColor: C.paper, flexGrow: 1 }}>
        <View style={{ backgroundColor: C.sky }}>
          {/* couvre le rebond du défilement sur iPhone */}
          <View style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: C.sky }} />
          <View style={s.col}>
            <View style={s.top}>
              <Pressable accessibilityRole="button" accessibilityLabel={L('Changer de langue', 'Change language')} testID="changer-langue" onPress={() => { play('tap'); router.push('/langue'); }} style={({ pressed }) => [s.pill, pressed && { opacity: 0.7 }]}>
                <T look="label" color={C.ink}>{LANG_NAMES[lang][base]}</T>
                <T look="label" color={C.deep}>{levelName(shownLevel(cs), base)}</T>
                <Icon name="down" size={18} />
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }} accessible accessibilityLabel={L(`${days} jour${days > 1 ? 's' : ''} d'affilée`, `${days} day${days === 1 ? '' : 's'} in a row`)}>
                <Icon name="flame" size={28} fill={days ? C.yuzu : C.white} />
                <T look="h2">{String(days)}</T>
              </View>
            </View>
            <Water pose="bain" height={168} />
          </View>
          <TrialPages lang={lang} />
        </View>
        <View style={{ backgroundColor: C.sky2 }}>
          <View style={[s.col, { gap: 14, paddingBottom: 22, paddingTop: 4 }]}>
            <View>
              <T look="label" color={C.ink}>{what.over}</T>
              <T look="title">{what.title}</T>
            </View>
            {step.type !== 'soon' && <Btn testID="suite" kind="next" label={L('Continuer', 'Continue')} onPress={() => go(step)} />}
            {due > 0 && <Btn testID="revoir" kind={step.type === 'soon' ? 'next' : 'plain'} label={L(`Revoir (${due})`, `Review (${due})`)} onPress={() => router.push('/revision')} />}
            {step.type === 'soon' && !due && <T>{L('Rien à revoir pour le moment. Les cartes restent ouvertes.', 'Nothing to review right now. The cards are always open.')}</T>}
          </View>
        </View>
        <View style={[s.col, { paddingTop: 20, gap: 20, paddingBottom: 36 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="clock" size={24} color={C.soft} />
            <Bar value={today / goal} color={today >= goal ? C.leafEdge : C.blue} label={L("Temps d'aujourd'hui", "Today's time")} />
            <T look="label">{`${Math.floor(today / 60)} / ${app.settings.minutes} min`}</T>
          </View>

          {ix.levels.map((lv) => (
            <View key={lv.id} style={{ gap: 14 }}>
              <LevelHead plan={PROGRAMME.find((p) => p.id === lv.id)!} base={base} />
              {!levelOpen(cs, lv.id) && <T look="small">{L("S'ouvre quand l'examen du niveau d'avant est réussi.", 'Opens once you pass the exam of the previous level.')}</T>}
              {lv.units.map((u) => <UnitPanel key={u.id} u={u} current={step.type === 'lesson' ? step.lesson.unit === u : step.type === 'test' && step.unit === u} nextId={step.type === 'lesson' ? step.lesson.id : ''} />)}
              <Exam level={lv.id} />
            </View>
          ))}

          <View style={{ gap: 14 }}>
            <T look="h2" style={{ marginTop: 10 }}>{L('La suite du chemin', 'Further down the path')}</T>
            {PROGRAMME.filter((p) => !ix.levels.some((l) => l.id === p.id)).map((p) => <Planned key={p.id} plan={p} base={base} />)}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LevelHead({ plan, base }: { plan: PlannedLevel; base: 'fr' | 'en' }) {
  return (
    <View style={{ gap: 2 }}>
      <T look="title" accessibilityRole="header">{plan.id}</T>
      <T color={C.soft}>{plan.goal[base]}</T>
    </View>
  );
}

function UnitPanel({ u, current, nextId }: { u: UnitRef; current: boolean; nextId: string }) {
  const L = useL();
  const router = useRouter();
  const { ix, cs } = useCourse();
  const open = unitOpen(ix, cs, u);
  const passed = testOk(cs, u.id);
  const [shown, setShown] = useState(current);
  const [was, setWas] = useState(current);
  if (was !== current) { setWas(current); setShown(current); }
  const done = u.lessons.filter((l) => isDone(cs, l.id)).length;

  return (
    <View style={[s.unit, current && { borderColor: C.blueEdge }, !open && { backgroundColor: 'transparent' }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} testID={`unite-${u.id}`} onPress={() => { play('tap'); setShown(!shown); }} style={s.unitHead}>
        <View style={{ flex: 1 }}>
          <T look="label" color={open ? C.deep : C.faint}>{u.n ? L(`Unité ${u.n}`, `Unit ${u.n}`) : L("Avant l'unité 1", 'Before unit 1')}</T>
          <T look="h2" color={open ? C.ink : C.soft}>{u.unit.goal}</T>
          {open && !passed && done > 0 && <T look="small">{L(`${done} leçon${done > 1 ? 's' : ''} sur ${u.lessons.length}`, `${done} of ${u.lessons.length} lessons`)}</T>}
        </View>
        {passed ? <View style={[s.dot, { backgroundColor: C.leaf }]}><Icon name="check" size={20} color={C.leafInk} /></View>
          : !open ? <Icon name="lock" size={24} color={C.faint} /> : <Icon name={shown ? 'down' : 'next'} size={24} color={C.soft} />}
      </Pressable>
      {shown && (
        <View style={{ paddingBottom: 6 }}>
          <View style={s.river} />
          {u.lessons.map((l) => {
            const ok = isDone(cs, l.id);
            const can = lessonOpen(ix, cs, l);
            const here = l.id === nextId;
            return (
              <Stone key={l.id} testID={`lecon-${l.id}`} state={ok ? 'done' : here ? 'here' : can ? 'open' : 'locked'} label={String(l.n)}
                title={l.lesson.title} detail={l.lesson.grammar.title} onPress={() => router.push(`/lecon/${l.id}`)} />
            );
          })}
          <Stone testID={`test-${u.id}`} state={passed ? 'done' : testOpen(ix, cs, u) ? 'here' : 'locked'} flag title={L("Test de l'unité", 'Unit test')}
            detail={L('20 questions, 18 bonnes réponses pour valider', '20 questions, 18 right answers to pass')} onPress={() => router.push(`/epreuve/${u.id}`)} />
        </View>
      )}
    </View>
  );
}

function Stone({ state, label, flag, title, detail, onPress, testID }: {
  state: 'done' | 'here' | 'open' | 'locked'; label?: string; flag?: boolean; title: string; detail: string; onPress: () => void; testID: string;
}) {
  const L = useL();
  const look = { done: [C.leaf, C.leafEdge], here: [C.yuzu, C.yuzuEdge], open: [C.white, C.blueEdge], locked: [C.mist, C.line] }[state];
  const locked = state === 'locked';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}. ${locked ? L('Pas encore ouvert', 'Not open yet') : detail}`} accessibilityState={{ disabled: locked }} disabled={locked}
      onPress={() => { play('tap'); onPress(); }} style={({ pressed }) => [s.stoneRow, pressed && { opacity: 0.7 }]}>
      <View style={[s.stone, { backgroundColor: look[0], borderColor: look[1] }]}>
        {state === 'done' ? <Icon name="check" size={22} color={C.leafInk} /> : flag ? <Icon name="flag" size={22} color={locked ? C.faint : C.ink} /> : <T look="label" color={locked ? C.faint : C.ink}>{label}</T>}
      </View>
      <View style={{ flex: 1 }}>
        <T style={{ lineHeight: 22 }} color={locked ? C.soft : C.ink}>{title}</T>
        <Rich look="small" color={locked ? C.faint : C.soft}>{detail}</Rich>
      </View>
    </Pressable>
  );
}

function Exam({ level }: { level: LevelId }) {
  const L = useL();
  const router = useRouter();
  const { ix, cs } = useCourse();
  const ok = testOk(cs, level);
  const open = examOpen(ix, cs, level);
  return (
    <View style={[s.unit, { padding: 18, gap: 12, backgroundColor: ok ? C.leaf : open ? C.yuzuSoft : 'transparent', borderColor: ok ? C.leafEdge : open ? C.yuzuEdge : C.line }]}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T look="h2">{L(`Examen ${level}`, `${level} exam`)}</T>
          <T look="small">{ok ? L('Réussi. Le niveau suivant est débloqué.', 'Passed. The next level is unlocked.') : L(`${EXAM_WORDS} mots et ${EXAM_PHRASES} phrases, ${EXAM_MINUTES.join(' à ')} minutes. Le réussir ouvre le niveau suivant.`, `${EXAM_WORDS} words and ${EXAM_PHRASES} sentences, ${EXAM_MINUTES.join(' to ')} minutes. Passing it opens the next level.`)}</T>
        </View>
        <Icon name={ok ? 'check' : open ? 'star' : 'lock'} size={28} color={ok ? C.leafInk : open ? C.ink : C.faint} />
      </View>
      {open && <Btn testID={`examen-${level}`} kind={ok ? 'plain' : 'next'} label={ok ? L('Repasser', 'Take it again') : L("Passer l'examen", 'Take the exam')} onPress={() => router.push(`/epreuve/${level}`)} />}
    </View>
  );
}

function Planned({ plan, base }: { plan: PlannedLevel; base: 'fr' | 'en' }) {
  const L = useL();
  const { cs } = useCourse();
  const [shown, setShown] = useState(false);
  const unlocked = levelOpen(cs, plan.id);
  return (
    <View style={[s.unit, { backgroundColor: 'transparent' }]} testID={`avenir-${plan.id}`}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} onPress={() => { play('tap'); setShown(!shown); }} style={s.unitHead}>
        <View style={{ flex: 1 }}>
          <T look="label" color={C.deep}>{unlocked ? L('Débloqué, à venir', 'Unlocked, coming') : L('À venir', 'Coming')}</T>
          <T look="h2">{`${plan.id}, ${L(`${plan.lessons} leçons`, `${plan.lessons} lessons`)}`}</T>
          <T look="small">{plan.goal[base]}</T>
        </View>
        <Icon name={shown ? 'down' : 'soon'} size={24} color={C.soft} />
      </Pressable>
      {shown && (
        <View style={{ paddingHorizontal: 18, paddingBottom: 16, gap: 8 }}>
          <T look="small">{L(`Ce que ${MASCOT} prépare, unité par unité :`, `What ${MASCOT} is preparing, unit by unit:`)}</T>
          {plan.units.map((u, i) => <T key={i} look="small" color={C.ink}>{`${i + 1}. ${u[base]}`}</T>)}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  col: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 20 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, minHeight: 58 },
  pill: { minHeight: 46, borderRadius: R.m, backgroundColor: C.white, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  unit: { borderRadius: R.l, borderWidth: 2, borderColor: C.line, backgroundColor: C.white },
  unitHead: { padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  river: { position: 'absolute', left: 37, top: 20, bottom: 40, width: 6, borderRadius: 3, backgroundColor: C.sky },
  stoneRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 8, minHeight: 62 },
  stone: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
});
