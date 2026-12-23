import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';
import type { AppState, Summary } from '../engine/progress';
import { sessionStorage } from './storage';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: sessionStorage, storageKey: 'lingabara.session', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

export type ApiError =
  | 'reseau' | 'pseudo_pris' | 'pseudo_invalide' | 'mot_de_passe_court' | 'accord_parent' | 'identifiants' | 'code_faux' | 'trop_essais' | 'introuvable' | 'toi_meme' | 'deconnecte' | 'inconnue';
export class Failure extends Error {
  constructor(public code: ApiError) { super(code); }
}

/** Les comptes n'ont pas d'adresse e-mail. Supabase en veut une : on en fabrique une qui ne peut pas exister (.invalid). */
export const emailOf = (pseudo: string) => `${pseudo.toLowerCase()}@lingabara.invalid`;
export const PSEUDO = /^[a-z0-9_-]{3,20}$/;
export const PASSWORD_MIN = 8;

async function account<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('compte', { body });
  if (error) {
    const res = (error as { context?: unknown }).context;
    if (res instanceof Response) {
      const j = await res.json().catch(() => null) as { erreur?: ApiError } | null;
      throw new Failure(j?.erreur ?? 'inconnue');
    }
    throw new Failure('reseau');
  }
  return data as T;
}

/** Crée le compte et rend le code de secours, montré une seule fois. */
export const createAccount = (p: { pseudo: string; password: string; under15: boolean; parentOk: boolean }) =>
  account<{ code: string }>({ action: 'creer', pseudo: p.pseudo, motDePasse: p.password, moinsDe15: p.under15, accordParent: p.parentOk });
export const recoverAccount = (p: { pseudo: string; code: string; password: string }) =>
  account<{ code: string }>({ action: 'recuperer', pseudo: p.pseudo, code: p.code, motDePasse: p.password });
export const deleteAccount = () => account<{ ok: true }>({ action: 'supprimer' });

export async function signIn(pseudo: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: emailOf(pseudo), password });
  if (!error) return;
  if (error.status === 429) throw new Failure('trop_essais');
  if (error.status === 400) throw new Failure('identifiants');
  throw new Failure('reseau');
}

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error, status } = await supabase.rpc(name, args);
  if (!error) return data as T;
  if (status === 401 || status === 403) throw new Failure('deconnecte');
  const known = ['introuvable', 'toi_meme', 'trop_essais', 'deconnecte'].find((c) => error.message.includes(c)) as ApiError | undefined;
  throw new Failure(known ?? (status === 0 ? 'reseau' : 'inconnue'));
}

export const loadProgress = () => rpc<{ data: AppState; at: string } | null>('load_progress');
/** Enregistre si personne n'a écrit depuis `seen`. Rend la nouvelle date, ou null s'il faut relire d'abord. */
export const saveProgress = (data: AppState, summary: Summary, seen: string | null) =>
  rpc<string | null>('save_progress', { p_data: data, p_summary: summary, p_seen: seen });

export type FriendState = 'ami' | 'recue' | 'envoyee';
export interface Friend { id: number; pseudo: string; state: FriendState; summary: Summary | null; seen_at: string | null }
export const listFriends = () => rpc<Friend[]>('list_friends');
export const askFriend = (pseudo: string) => rpc<'envoyee' | 'deja_envoyee' | 'deja_ami' | 'acceptee'>('ask_friend', { p_pseudo: pseudo.trim().toLowerCase() });
export const answerFriend = (id: number, accept: boolean) => rpc<null>('answer_friend', { p_id: id, p_accept: accept });
export const removeFriend = (id: number) => rpc<null>('remove_friend', { p_id: id });
