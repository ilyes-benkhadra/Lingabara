// Les voix des niveaux après le premier : ce qui est sur le téléphone, et le téléchargement en cours.
// Un niveau est fait de paquets, un par unité. Un paquet arrivé est gardé : après une coupure, seul le reste est à reprendre.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AUDIO } from '../content/generated/audio';
import { isHosted, LANGS, LEVEL_IDS, type HostedPack, type Lang, type LevelId, type VoicePack } from '../content/types';
import { freeSpace, removePacks, savedPacks, savePack } from './packs';

const REMOVED = 'lingabara.voix.supprimees';
/** Place à laisser libre sur le téléphone, en plus du niveau. */
export const MARGIN = 30_000_000;
/** Attente avant chaque nouvel essai, puis on dit que la connexion a coupé. */
const RETRIES = [1000, 3000];
/** Sans rien recevoir pendant ce temps, la connexion est tenue pour coupée. */
const SILENCE = 20_000;

type Key = `${Lang}-${LevelId}`;
export type Trouble = 'reseau' | 'place';
interface State {
  /** identifiants des paquets présents */
  have: ReadonlySet<string>;
  job: { key: Key; bytes: number } | null;
  trouble: { key: Key; why: Trouble } | null;
  /** niveaux supprimés exprès : les révisions ne proposent plus de les reprendre */
  removed: ReadonlySet<Key>;
}

let state: State = { have: new Set(), job: null, trouble: null, removed: new Set() };
let stop: AbortController | null = null;
const listeners = new Set<() => void>();
const set = (x: Partial<State>) => { state = { ...state, ...x }; listeners.forEach((f) => f()); };
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

const keyOf = (lang: Lang, level: LevelId): Key => `${lang}-${level}`;
const hosted = (lang: Lang, level?: LevelId) => AUDIO[lang].packs.filter(isHosted).filter((p) => !level || p.level === level);
const total = (packs: VoicePack[]) => packs.reduce((n, p) => n + p.size, 0);
const missing = (lang: Lang, level: LevelId) => hosted(lang, level).filter((p) => !state.have.has(p.id));

/** À appeler au démarrage, avant le premier écran. */
export async function loadVoices(): Promise<void> {
  try {
    const [found, raw] = await Promise.all([savedPacks(LANGS.flatMap((l) => hosted(l))), AsyncStorage.getItem(REMOVED)]);
    set({ have: new Set(found.map((p) => p.id)), removed: new Set(raw ? (JSON.parse(raw) as Key[]) : []) });
  } catch {
    // Dossier illisible : les niveaux seront à télécharger de nouveau, la progression n'est pas touchée.
  }
}

export const hasPack = (p: VoicePack) => !isHosted(p) || state.have.has(p.id);
export const voicesReady = (lang: Lang, level: LevelId) => missing(lang, level).length === 0;
export const wasRemoved = (lang: Lang, level: LevelId) => state.removed.has(keyOf(lang, level));
/** Les niveaux dont les voix ne sont pas là : on n'y pose pas de question d'écoute. */
export const mutedLevels = (lang: Lang): ReadonlySet<LevelId> => new Set(LEVEL_IDS.filter((l) => !voicesReady(lang, l)));

export interface LevelVoices { lang: Lang; level: LevelId; size: number; got: number; running: boolean; trouble: Trouble | null }

export function levelVoices(lang: Lang, level: LevelId, s: State = state): LevelVoices {
  const key = keyOf(lang, level);
  const packs = hosted(lang, level);
  const running = s.job?.key === key;
  return {
    lang, level, running, size: total(packs), trouble: s.trouble?.key === key ? s.trouble.why : null,
    got: total(packs.filter((p) => s.have.has(p.id))) + (running ? s.job!.bytes : 0),
  };
}

const useVoicesState = () => useSyncExternalStore(subscribe, () => state, () => state);
export const useLevelVoices = (lang: Lang, level: LevelId) => levelVoices(lang, level, useVoicesState());
/** Tous les niveaux à télécharger, dans toutes les langues, avec ce qui est déjà là. */
export function useAllVoices(): LevelVoices[] {
  const s = useVoicesState();
  return LANGS.flatMap((lang) => LEVEL_IDS.map((level) => levelVoices(lang, level, s))).filter((v) => v.size > 0);
}

const wait = (ms: number, signal: AbortSignal) => new Promise<void>((done) => {
  const end = () => { clearTimeout(t); signal.removeEventListener('abort', end); done(); };
  const t = setTimeout(end, ms);
  signal.addEventListener('abort', end);
});

/** Un essai pour un paquet, abandonné si plus rien n'arrive. */
async function attempt(p: HostedPack, onBytes: (n: number) => void, signal: AbortSignal) {
  const mine = new AbortController();
  const abort = () => mine.abort();
  let quiet = setTimeout(abort, SILENCE);
  signal.addEventListener('abort', abort);
  try {
    await savePack(p, (n) => { clearTimeout(quiet); quiet = setTimeout(abort, SILENCE); onBytes(n); }, mine.signal);
  } finally {
    clearTimeout(quiet);
    signal.removeEventListener('abort', abort);
  }
}

/** Télécharge ce qui manque d'un niveau. Un seul à la fois : en lancer un autre arrête celui d'avant, sans perdre ses paquets arrivés. */
export async function download(lang: Lang, level: LevelId): Promise<void> {
  cancelDownload();
  const key = keyOf(lang, level);
  const todo = missing(lang, level);
  const ctrl = new AbortController();
  const mine = () => !ctrl.signal.aborted;
  const step = total(hosted(lang, level)) / 100;
  stop = ctrl;
  set({ job: { key, bytes: 0 }, trouble: null });
  if (freeSpace() < total(todo) + MARGIN) {
    set({ job: null, trouble: { key, why: 'place' } });
    return;
  }
  for (const p of todo) {
    for (let i = 0; ; i++) {
      let shown = 0;
      try {
        await attempt(p, (n) => { if (mine() && n - shown >= step) { shown = n; set({ job: { key, bytes: Math.min(n, p.size) } }); } }, ctrl.signal);
        break;
      } catch {
        if (!mine()) return;
        set({ job: { key, bytes: 0 }, ...(i < RETRIES.length ? {} : { job: null, trouble: { key, why: 'reseau' } }) });
        if (i >= RETRIES.length) return;
        await wait(RETRIES[i], ctrl.signal);
        if (!mine()) return;
      }
    }
    set({ have: new Set([...state.have, p.id]), ...(mine() ? { job: { key, bytes: 0 } } : {}) });
    if (!mine()) return;
  }
  set({ job: null });
  await keepRemoved(key, false);
}

export function cancelDownload() {
  stop?.abort();
  stop = null;
  if (state.job || state.trouble) set({ job: null, trouble: null });
}

/** Libère la place d'un niveau. La progression est ailleurs : elle n'est pas touchée. */
export async function removeVoices(lang: Lang, level: LevelId): Promise<void> {
  if (state.job?.key === keyOf(lang, level)) cancelDownload();
  const packs = hosted(lang, level);
  const gone = new Set(packs.map((p) => p.id));
  set({ have: new Set([...state.have].filter((id) => !gone.has(id))) });
  await removePacks(packs);
  await keepRemoved(keyOf(lang, level), true);
}

async function keepRemoved(key: Key, yes: boolean) {
  if (state.removed.has(key) === yes) return;
  const removed = new Set(state.removed);
  if (yes) removed.add(key); else removed.delete(key);
  set({ removed });
  await AsyncStorage.setItem(REMOVED, JSON.stringify([...removed])).catch(() => {});
}
