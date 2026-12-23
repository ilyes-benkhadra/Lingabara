import { useSyncExternalStore } from 'react';
import { AppState as Phone, Platform } from 'react-native';
import { emptyState, summarize, type AppState } from '../engine/progress';
import { absorb, flush, getState, now, onLocalChange, replaceAll } from '../state/store';
import * as api from './api';

export interface Account {
  /** pseudo de la personne connectée */
  pseudo: string | null;
  state: 'repos' | 'en_cours' | 'hors_ligne';
  /** dernière synchronisation réussie */
  at: number;
}
let account: Account = { pseudo: null, state: 'repos', at: 0 };
const listeners = new Set<() => void>();
const set = (p: Partial<Account>) => { account = { ...account, ...p }; listeners.forEach((f) => f()); };
export const getAccount = () => account;
export const useAccount = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, getAccount, getAccount);

const DELAY = 15_000;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<boolean> | null = null;
let started = false;

/** Lit le compte, réunit avec l'appareil, puis enregistre le tout. Aucune des deux progressions n'est perdue. */
async function once(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const remote = await api.loadProgress();
    if (remote?.data?.v === 1) absorb(remote.data);
    const mine = getState();
    if (remote && same(remote.data, mine)) return;
    if (await api.saveProgress(mine, summarize(mine, now()), remote?.at ?? null)) return;
    // Un autre téléphone a écrit entre-temps : on relit et on recommence.
  }
  throw new api.Failure('inconnue');
}

const sorted = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sorted)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
const same = (a: AppState, b: AppState) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

export function syncNow(): Promise<boolean> {
  if (!account.pseudo) return Promise.resolve(false);
  if (running) return running;
  if (timer) clearTimeout(timer);
  timer = null;
  set({ state: 'en_cours' });
  running = once().then(() => { set({ state: 'repos', at: now() }); return true; }, (e) => {
    if (e instanceof api.Failure && e.code === 'deconnecte') set({ pseudo: null, state: 'repos' });
    else set({ state: 'hors_ligne' });
    return false;
  }).finally(() => { running = null; });
  return running;
}

export function startSync() {
  if (started) return;
  started = true;
  api.supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') set({ pseudo: null, state: 'repos' });
    else if (session) set({ pseudo: (session.user.user_metadata as { pseudo?: string }).pseudo ?? session.user.email?.split('@')[0] ?? null });
    if (event === 'INITIAL_SESSION' && session) setTimeout(syncNow, 0);
  });
  onLocalChange(() => { if (account.pseudo && !timer) timer = setTimeout(syncNow, DELAY); });
  Phone.addEventListener('change', (st) => {
    if (Platform.OS !== 'web') { if (st === 'active') api.supabase.auth.startAutoRefresh(); else api.supabase.auth.stopAutoRefresh(); }
    if (account.pseudo && (st === 'active' || timer)) syncNow();
  });
}

export async function signUp(p: Parameters<typeof api.createAccount>[0]): Promise<string> {
  const { code } = await api.createAccount(p);
  await signIn(p.pseudo, p.password);
  return code;
}
export async function signIn(pseudo: string, password: string) {
  await api.signIn(pseudo, password);
  set({ pseudo: pseudo.toLowerCase() });
  await syncNow();
}
export async function recover(p: Parameters<typeof api.recoverAccount>[0]): Promise<string> {
  const { code } = await api.recoverAccount(p);
  await signIn(p.pseudo, p.password);
  return code;
}

/** Déconnecte et vide le téléphone, une fois la progression à l'abri sur le compte. */
export async function signOut(): Promise<boolean> {
  if (running) await running;
  if (!(await syncNow())) return false;
  await api.supabase.auth.signOut({ scope: 'local' });
  set({ pseudo: null, state: 'repos', at: 0 });
  replaceAll(emptyState());
  await flush();
  return true;
}

/** Efface le compte, la progression en ligne et les amis. La progression du téléphone reste. */
export async function removeAccount() {
  if (running) await running;
  await api.deleteAccount();
  await api.supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  set({ pseudo: null, state: 'repos', at: 0 });
}
