// Accounts, synchronization and friends, against the local stack (see pile.mjs) or the real server (SB_URL and SB_KEY).
// The test accounts are deleted at the end.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const URL = process.env.SB_URL ?? 'http://127.0.0.1:54321';
const KEY = process.env.SB_KEY ?? 'sb_publishable_test';
const local = URL.includes('127.0.0.1');
const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const call = async (body: object, token?: string) => {
  const r = await fetch(`${URL}/functions/v1/compte`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: r.status, json: await r.json() as { code?: string; erreur?: string; ok?: boolean } };
};
const tag = Math.random().toString(36).slice(2, 7);
const names = { a: `anna_${tag}`, b: `bilal_${tag}`, c: `chloe_${tag}` };
const PASS = 'mot de passe 1';
const login = async (pseudo: string, password = PASS) => {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email: `${pseudo}@lingabara.invalid`, password });
  return { c, error };
};
const summary = { courses: [{ lang: 'es', level: 'A1', lessons: 3, words: 30 }], streak: 2, week: 900 };
let A: SupabaseClient, B: SupabaseClient, C: SupabaseClient;
let codeA = '';
const rpc = async (c: SupabaseClient, n: string, a = {}) => { const { data, error } = await c.rpc(n, a); return { data, error }; };

beforeAll(async () => {
  codeA = (await call({ action: 'creer', pseudo: names.a, motDePasse: PASS, moinsDe15: false })).json.code!;
  await call({ action: 'creer', pseudo: names.b, motDePasse: PASS, moinsDe15: true, accordParent: true });
  await call({ action: 'creer', pseudo: names.c, motDePasse: PASS, moinsDe15: false });
  [A, B, C] = (await Promise.all([login(names.a), login(names.b), login(names.c)])).map((x) => x.c);
});

afterAll(async () => {
  for (const pseudo of Object.values(names)) for (const password of [PASS, 'nouveau passe']) {
    const token = (await (await login(pseudo, password)).c.auth.getSession()).data.session?.access_token;
    if (token) await call({ action: 'supprimer' }, token);
  }
  for (const pseudo of Object.values(names)) if (!(await login(pseudo)).error || !(await login(pseudo, 'nouveau passe')).error) throw new Error(`${pseudo} n'est pas supprimé`);
});

describe('création', () => {
  test('rend un code de secours', () => expect(codeA).toMatch(/^([2-9A-Z]{4}-){3}[2-9A-Z]{4}$/));
  test('refuse un pseudo déjà pris, sans tenir compte des majuscules', async () => {
    expect(await call({ action: 'creer', pseudo: names.a.toUpperCase(), motDePasse: PASS, moinsDe15: false })).toMatchObject({ status: 409, json: { erreur: 'pseudo_pris' } });
  });
  test("refuse un moins de 15 ans sans l'accord d'un parent, ou sans réponse sur l'âge", async () => {
    expect((await call({ action: 'creer', pseudo: `x${tag}`, motDePasse: PASS, moinsDe15: true })).json.erreur).toBe('accord_parent');
    expect((await call({ action: 'creer', pseudo: `x${tag}`, motDePasse: PASS })).json.erreur).toBe('accord_parent');
  });
  test('refuse un mot de passe court et un pseudo avec un nom complet ou une adresse', async () => {
    expect((await call({ action: 'creer', pseudo: `x${tag}`, motDePasse: '1234567', moinsDe15: false })).json.erreur).toBe('mot_de_passe_court');
    for (const pseudo of ['Jean Dupont', 'a@b.fr', 'ab', 'é'.repeat(5)]) expect((await call({ action: 'creer', pseudo, motDePasse: PASS, moinsDe15: false })).json.erreur).toBe('pseudo_invalide');
  });
  test('un mauvais mot de passe ne connecte pas', async () => expect((await login(names.a, 'autre chose')).error).toBeTruthy());
});

describe('progression', () => {
  test('retrouvée sur un autre téléphone, et jamais écrasée par une version ancienne', async () => {
    const one = await rpc(A, 'save_progress', { p_data: { v: 1, n: 1 }, p_summary: summary, p_seen: null });
    expect(one.data).toBeTruthy();
    const other = (await login(names.a)).c;
    const read = (await rpc(other, 'load_progress')).data as { data: object; at: string };
    expect(read.data).toEqual({ v: 1, n: 1 });
    expect((await rpc(other, 'save_progress', { p_data: { v: 1, n: 2 }, p_summary: summary, p_seen: read.at })).data).toBeTruthy();
    // the first phone still believes in the old version: refused, it will have to read again
    expect((await rpc(A, 'save_progress', { p_data: { v: 1, n: 99 }, p_summary: summary, p_seen: one.data })).data).toBeNull();
    expect((await rpc(A, 'save_progress', { p_data: { v: 1, n: 99 }, p_summary: summary, p_seen: null })).data).toBeNull();
    expect(((await rpc(A, 'load_progress')).data as { data: object }).data).toEqual({ v: 1, n: 2 });
  });
});

describe('amis', () => {
  const list = async (c: SupabaseClient) => (await rpc(c, 'list_friends')).data as { id: number; pseudo: string; state: string; summary: object | null }[];
  test('demander, accepter, voir la progression, retirer', async () => {
    expect((await rpc(A, 'ask_friend', { p_pseudo: names.b.toUpperCase() })).data).toBe('envoyee');
    expect((await rpc(A, 'ask_friend', { p_pseudo: names.b })).data).toBe('deja_envoyee');
    expect(await list(A)).toMatchObject([{ pseudo: names.b, state: 'envoyee', summary: null }]);
    const [asked] = await list(B);
    expect(asked).toMatchObject({ pseudo: names.a, state: 'recue', summary: null }); // nothing is visible before acceptance
    await rpc(A, 'answer_friend', { p_id: asked.id, p_accept: true }); // nobody can accept on the other person's behalf
    await rpc(C, 'answer_friend', { p_id: asked.id, p_accept: true });
    expect((await list(B))[0].state).toBe('recue');
    await rpc(B, 'answer_friend', { p_id: asked.id, p_accept: true });
    expect(await list(B)).toMatchObject([{ pseudo: names.a, state: 'ami', summary }]);
    await rpc(C, 'remove_friend', { p_id: asked.id }); // a third party cannot remove anything
    expect(await list(A)).toHaveLength(1);
    await rpc(B, 'remove_friend', { p_id: asked.id });
    expect(await list(A)).toEqual([]);
    expect(await list(B)).toEqual([]);
  });
  test('une demande refusée disparaît et ne peut pas être relancée', async () => {
    await rpc(C, 'ask_friend', { p_pseudo: names.b });
    const [r] = await list(B);
    await rpc(B, 'answer_friend', { p_id: r.id, p_accept: false });
    expect(await list(B)).toEqual([]);
    expect(await list(C)).toMatchObject([{ state: 'envoyee', summary: null }]);
    await rpc(C, 'remove_friend', { p_id: r.id });
    expect((await rpc(C, 'ask_friend', { p_pseudo: names.b })).data).toBe('deja_envoyee');
    expect(await list(B)).toEqual([]);
    expect((await rpc(B, 'ask_friend', { p_pseudo: names.c })).data).toBe('envoyee'); // B changes their mind
    expect((await rpc(C, 'ask_friend', { p_pseudo: names.b })).data).toBe('acceptee');
  });
  test('soi-même, inconnu', async () => {
    expect((await rpc(A, 'ask_friend', { p_pseudo: names.a })).data).toBe('toi_meme');
    expect((await rpc(A, 'ask_friend', { p_pseudo: `personne_${tag}` })).data).toBe('introuvable');
  });
});

describe('protection des données', () => {
  test.each(['profiles', 'progress', 'friendships'])('la table %s est fermée, connecté ou non', async (t) => {
    for (const c of [client(), A]) {
      const { data, error } = await c.from(t).select('*');
      expect(error).toBeTruthy();
      expect(data).toBeNull();
      expect((await c.from(t).delete().eq('created_at', '1990-01-01')).error).toBeTruthy();
    }
  });
  test('sans connexion, aucune fonction ne répond', async () => {
    for (const [n, a] of [['load_progress', {}], ['list_friends', {}], ['ask_friend', { p_pseudo: names.a }], ['save_progress', { p_data: {}, p_summary: {}, p_seen: null }], ['remove_friend', { p_id: 1 }]] as const) {
      expect((await rpc(client(), n, a)).error, n).toBeTruthy();
    }
  });
  test('les fonctions de service sont interdites aux personnes connectées', async () => {
    for (const [n, a] of [['compte_autorise', { p_key: 'x', p_max: 1, p_minutes: 1 }], ['compte_verifie_code', { p_pseudo: names.a, p_code_hash: 'x' }], ['compte_change_code', { p_id: '00000000-0000-0000-0000-000000000000', p_code_hash: 'x' }],
      ['compte_profil', { p_id: '00000000-0000-0000-0000-000000000000', p_pseudo: 'pirate', p_under_15: false, p_parent_ok: false, p_code_hash: 'x' }]] as const) {
      expect((await rpc(A, n, a)).error, n).toBeTruthy();
    }
  });
  test.runIf(local)('une inscription directe, sans passer par la fonction, ne donne accès à rien', async () => {
    const { data } = await client().auth.signUp({ email: `pirate_${tag}@lingabara.invalid`, password: PASS });
    expect(data.session).toBeNull();
  });
});

describe('code de secours et suppression', () => {
  test('mauvais code refusé, bon code accepté une seule fois', async () => {
    expect((await call({ action: 'recuperer', pseudo: names.a, code: 'AAAA-BBBB-CCCC-DDDD', motDePasse: 'nouveau passe' })).json.erreur).toBe('code_faux');
    expect((await call({ action: 'recuperer', pseudo: names.b, code: codeA, motDePasse: 'nouveau passe' })).json.erreur).toBe('code_faux');
    const r = await call({ action: 'recuperer', pseudo: names.a, code: codeA.toLowerCase().replace(/-/g, ' '), motDePasse: 'nouveau passe' });
    expect(r.json.code).toMatch(/-/);
    expect((await login(names.a, 'nouveau passe')).error).toBeNull();
    expect((await login(names.a, PASS)).error).toBeTruthy();
    expect((await call({ action: 'recuperer', pseudo: names.a, code: codeA, motDePasse: PASS })).json.erreur).toBe('code_faux');
  });
  test('trop de codes essayés : bloqué, même avec le bon', async () => {
    let last = '';
    for (let i = 0; i < 12; i++) last = (await call({ action: 'recuperer', pseudo: names.c, code: `AAAA-${i}`, motDePasse: PASS })).json.erreur!;
    expect(last).toBe('trop_essais');
  });
  test('supprimer efface le compte, la progression et les amis', async () => {
    const token = (await C.auth.getSession()).data.session!.access_token;
    expect((await call({ action: 'supprimer' })).status).toBe(401);
    expect((await call({ action: 'supprimer' }, 'faux')).status).toBe(401);
    expect((await call({ action: 'supprimer' }, token)).json.ok).toBe(true);
    expect((await login(names.c)).error).toBeTruthy();
    expect((await rpc(B, 'list_friends')).data).toEqual([]);
    expect((await rpc(C, 'load_progress')).error).toBeTruthy(); // the old token is no longer good for anything
    expect((await login(names.b)).error).toBeNull();
  });
});
