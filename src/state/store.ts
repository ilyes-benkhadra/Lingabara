import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { COURSES } from '../content/generated';
import { baseOf, LEVEL_IDS, type Base, type Lang } from '../content/types';
import { buildIndex, type CourseIndex } from '../engine/course';
import { addTime, emptyCourse, emptyState, merge, type AppState, type CourseState, type Settings } from '../engine/progress';

const KEY = 'lingabara.etat';
const DEVICE = 'lingabara.appareil';

let state: AppState = emptyState();
let device = 'x';
let ready = false;
const listeners = new Set<() => void>();
const savers = new Set<(s: AppState) => void>();

export const getState = () => state;
export const isReady = () => ready;
export const now = () => Date.now();

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** Notified of every change made on this device: synchronization hooks into it. */
export const onLocalChange = (f: (s: AppState) => void) => { savers.add(f); return () => { savers.delete(f); }; };

let timer: ReturnType<typeof setTimeout> | null = null;
export async function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

function commit(next: AppState, local: boolean) {
  if (next === state) return;
  state = next;
  listeners.forEach((f) => f());
  if (!timer) timer = setTimeout(() => { flush().catch(() => {}); }, 250);
  if (local) savers.forEach((f) => f(state));
}

export const update = (f: (s: AppState) => AppState) => commit(f(state), true);
/** Merges what comes from the account with what is on the device. */
export const absorb = (remote: AppState) => commit(merge(state, remote), false);
export const replaceAll = (s: AppState) => commit(s, false);

export async function load() {
  try {
    const [raw, id] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(DEVICE)]);
    device = id ?? Math.random().toString(36).slice(2, 8);
    if (!id) await AsyncStorage.setItem(DEVICE, device);
    if (raw) state = { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    state = emptyState();
  }
  ready = true;
  listeners.forEach((f) => f());
}

export function useApp<T>(select: (s: AppState) => T): T {
  const get = () => select(state);
  return useSyncExternalStore(subscribe, get, get);
}
export const useReady = () => useSyncExternalStore(subscribe, isReady, isReady);

// ---------- Language studied ----------

const indexes: Partial<Record<Lang, CourseIndex>> = {};
export function courseIndex(lang: Lang): CourseIndex {
  return (indexes[lang] ??= buildIndex(lang, LEVEL_IDS.flatMap((l) => (COURSES[lang][l] ? [COURSES[lang][l]!()] : []))));
}

const blank: Partial<Record<Lang, CourseState>> = {};
/** The course of the current language. Use it only in screens opened after the language has been chosen. */
export function useCourse(): { lang: Lang; base: Base; ix: CourseIndex; cs: CourseState } {
  const lang = useApp((s) => s.lang) ?? 'es';
  const cs = useApp((s) => s.courses[lang]) ?? (blank[lang] ??= emptyCourse(0));
  return { lang, base: baseOf(lang), ix: courseIndex(lang), cs };
}

export const setLang = (lang: Lang) =>
  update((s) => ({ ...s, lang, langAt: now(), courses: { ...s.courses, [lang]: s.courses[lang] ?? emptyCourse(now()) } }));

export const updateCourse = (f: (cs: CourseState) => CourseState) =>
  update((s) => {
    if (!s.lang) return s;
    const cs = s.courses[s.lang] ?? emptyCourse(now());
    const next = f(cs);
    return next === cs ? s : { ...s, courses: { ...s.courses, [s.lang]: next } };
  });

export const setSettings = (p: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...p, at: now() } }));

/** Time spent, counted between two gestures. Beyond 60 s without touching anything, we stop counting. */
let lastTouch = 0;
export function touchTime(start = false) {
  const t = now();
  const gap = Math.min(60, (t - lastTouch) / 1000);
  if (!start && lastTouch) update((s) => addTime(s, device, gap, t));
  lastTouch = t;
}
