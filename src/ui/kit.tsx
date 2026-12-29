import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { play } from '../audio/sounds';
import { speak } from '../audio/voice';
import type { Lang } from '../content/types';
import { plain } from '../engine/text';
import { useL } from '../i18n';
import { Icon, type IconName } from './Icon';
import { T } from './Text';
import { C, F, GUTTER, MAX, R } from './theme';

const KINDS = {
  next: { bg: C.yuzu, edge: C.yuzuEdge, ink: C.ink },
  main: { bg: C.blue, edge: C.blueEdge, ink: C.ink },
  plain: { bg: C.white, edge: C.line, ink: C.ink },
  good: { bg: C.leafEdge, edge: '#62A888', ink: C.ink },
  bad: { bg: C.coralEdge, edge: '#C97C70', ink: C.ink },
} as const;

/** Gros bouton. `next` (jaune) est réservé à la prochaine chose à faire. */
export function Btn({ label, onPress, kind = 'main', icon, disabled, sound = true, style, testID }: {
  label: string; onPress: () => void; kind?: keyof typeof KINDS; icon?: IconName; disabled?: boolean; sound?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const k = KINDS[kind];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => { if (sound) play('tap'); onPress(); }}
      style={style}
    >
      {({ pressed }) => (
        <View style={[
          s.btn,
          { backgroundColor: disabled ? C.mist : k.bg, borderBottomColor: disabled ? C.line : k.edge },
          kind === 'plain' && !disabled && { borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, borderColor: C.line },
          pressed && { transform: [{ translateY: 3 }], borderBottomWidth: 2, marginBottom: 3 },
        ]}>
          {icon && <Icon name={icon} size={24} color={disabled ? C.faint : k.ink} />}
          <T look="button" color={disabled ? C.faint : k.ink} center style={{ flexShrink: 1 }}>{label}</T>
        </View>
      )}
    </Pressable>
  );
}

/** Petit lien d'action, avec une zone de toucher assez grande. */
export function Link({ label, onPress, color = C.deep, center, testID }: { label: string; onPress: () => void; color?: string; center?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => [s.link, center && { alignSelf: 'center' }, pressed && { opacity: 0.6 }]}>
      <T look="label" color={color} center={center} style={{ textDecorationLine: 'underline' }}>{label}</T>
    </Pressable>
  );
}

export function IconBtn({ icon, label, onPress, color = C.ink, bg, size = 48, testID }: { icon: IconName; label: string; onPress: () => void; color?: string; bg?: string; size?: number; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color={color} size={size * 0.55} />
    </Pressable>
  );
}

/** Le bouton qui lit à voix haute. */
export function Speak({ lang, text, size = 52, slow, meaning, tone = 'blue', testID }: {
  lang: Lang; text: string; size?: number; slow?: boolean; /** lit une traduction */ meaning?: boolean; tone?: 'blue' | 'white'; testID?: string;
}) {
  const L = useL();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={meaning ? L('Écouter la traduction', 'Listen to the translation') : slow ? L('Écouter lentement', 'Listen slowly') : L('Écouter', 'Listen')}
      onPress={() => { speak(lang, plain(text), slow, meaning); }}
      hitSlop={6}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size * 0.36, alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'blue' ? C.blue : C.white },
        tone === 'white' && { borderWidth: 2, borderColor: C.line },
        { borderBottomWidth: size > 60 ? 5 : 4, borderBottomColor: tone === 'blue' ? C.blueEdge : C.line },
        pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
      ]}
    >
      <Icon name={slow ? 'slow' : 'speaker'} size={size * 0.54} />
    </Pressable>
  );
}

/** Page défilante. `footer` reste visible en bas de l'écran. */
export function Screen({ children, footer, header, bg = C.paper, edges = ['top', 'bottom'], scroll = true, center, wide }: {
  children: ReactNode; footer?: ReactNode; header?: ReactNode; bg?: string; edges?: ('top' | 'bottom')[]; scroll?: boolean; center?: boolean; wide?: boolean;
}) {
  const inner = [s.inner, wide && { paddingHorizontal: 0 }, center && { flexGrow: 1, justifyContent: 'center' as const }];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {header && <View style={s.header}>{header}</View>}
        {scroll
          ? <ScrollView style={{ flex: 1 }} contentContainerStyle={inner} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          : <View style={[inner, { flex: 1 }]}>{children}</View>}
        {footer && <View style={s.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Panel({ children, color = C.white, edge, style }: { children: ReactNode; color?: string; edge?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, { backgroundColor: color, borderColor: edge ?? (color === C.white ? C.line : color) }, style]}>{children}</View>;
}

export function Bar({ value, color = C.blue, track = C.mist, height = 14, label }: { value: number; color?: string; track?: string; height?: number; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden', flex: 1 }}>
      <View style={{ width: `${pct}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function Field({ label, help, error, ...p }: TextInputProps & { label: string; help?: string; error?: string }) {
  const [on, setOn] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T look="label" color={C.ink}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.faint}
        {...p}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        style={[s.input, on && { borderColor: C.blueEdge }, !!error && { borderColor: C.coralEdge }]}
      />
      {(error || help) && <T look="small" color={error ? C.coralInk : C.soft} accessibilityLiveRegion="polite">{error ?? help}</T>}
    </View>
  );
}

export function Toggle({ label, help, value, onChange }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {help && <T look="small">{help}</T>}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.blueEdge, false: C.line }} thumbColor={C.white}
        {...(Platform.OS === 'web' ? { activeThumbColor: C.white } : {})} />
    </View>
  );
}

/** Choix parmi quelques valeurs. */
export function Choice<V extends string | number>({ options, value, onChange }: { options: { v: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={o.v} accessibilityRole="radio" accessibilityState={{ checked: o.v === value }} onPress={() => { play('tap'); onChange(o.v); }}
          style={[s.chip, o.v === value && { backgroundColor: C.sky, borderColor: C.blueEdge }]}>
          <T look="label" color={C.ink}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** Question à confirmer avant une action qui ne s'annule pas. */
export function Confirm({ open, title, text, yes, no, danger, onYes, onNo }: {
  open: boolean; title: string; text?: string; yes: string; no: string; danger?: boolean; onYes: () => void; onNo: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onNo}>
      <View style={s.veil}>
        <View style={s.dialog} accessibilityViewIsModal>
          <T look="h2">{title}</T>
          {text && <T>{text}</T>}
          <View style={{ gap: 10, marginTop: 6 }}>
            <Btn label={no} kind={danger ? 'main' : 'plain'} onPress={onNo} />
            <Btn testID="confirmer" label={yes} kind={danger ? 'bad' : 'main'} onPress={onYes} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Une petite fenêtre d'explication, avec un seul bouton pour la fermer. */
export function Notice({ open, title, close, onClose, children }: { open: boolean; title: string; close: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.veil}>
        <View style={s.dialog} accessibilityViewIsModal>
          <T look="h2">{title}</T>
          {children}
          <Btn label={close} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 60, borderRadius: R.m, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 5, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  inner: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 28, gap: 18 },
  header: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 6, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10 },
  footer: { width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, gap: 10 },
  panel: { borderRadius: R.l, borderWidth: 2, padding: 18, gap: 12 },
  input: { minHeight: 58, borderRadius: R.m, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.body, fontSize: 19, color: C.ink, outlineStyle: 'solid', outlineWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  chip: { minHeight: 48, paddingHorizontal: 13, borderRadius: R.m, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  veil: { flex: 1, backgroundColor: 'rgba(23,51,75,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: C.white, borderRadius: R.l, padding: 22, gap: 12 },
});
