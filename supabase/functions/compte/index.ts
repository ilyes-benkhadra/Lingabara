// Account creation, recovery and deletion. No e-mail address is asked for:
// a username, a password, and a recovery code shown only once.
// Deployed with verify_jwt = false: "creer" and "recuperer" are called without being signed in.
import { createClient } from 'npm:@supabase/supabase-js@2';

const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-region',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Refus extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}

const PSEUDO = /^[a-z0-9_-]{3,20}$/;
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // without 0/O or 1/I

async function sha(text: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Sixteen randomly drawn characters: 80 bits, impossible to guess. */
function newCode(): string {
  const c = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => ALPHABET[b % 32]).join('');
  return c.match(/.{4}/g)!.join('-');
}
const codeHash = (pseudo: string, code: string) => sha(`${pseudo}:${code.toUpperCase().replace(/[^A-Z0-9]/g, '')}`);

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}
async function limit(key: string, max: number, minutes: number) {
  if (!(await rpc<boolean>('compte_autorise', { p_key: await sha(key), p_max: max, p_minutes: minutes }))) throw new Refus('trop_essais', 429);
}

function readPseudo(v: unknown): string {
  const p = String(v ?? '').trim().toLowerCase();
  if (!PSEUDO.test(p)) throw new Refus('pseudo_invalide');
  return p;
}
function readPassword(v: unknown): string {
  // bcrypt only reads 72 bytes: beyond that, the end of the password would be ignored.
  if (typeof v !== 'string' || v.length < 8 || new TextEncoder().encode(v).length > 72) throw new Refus('mot_de_passe_court');
  return v;
}

async function creer(b: Record<string, unknown>, ip: string) {
  const pseudo = readPseudo(b.pseudo);
  const password = readPassword(b.motDePasse);
  if (typeof b.moinsDe15 !== 'boolean') throw new Refus('accord_parent');
  if (b.moinsDe15 && b.accordParent !== true) throw new Refus('accord_parent');
  await limit(`creer:${ip}`, 10, 60);
  await limit('creer:tous', 200, 60);
  const { data, error } = await admin.auth.admin.createUser({
    email: `${pseudo}@lingabara.invalid`, password, email_confirm: true, user_metadata: { pseudo },
  });
  if (error) {
    if (error.code === 'email_exists' || error.status === 422 && /already/i.test(error.message)) throw new Refus('pseudo_pris', 409);
    if (error.code === 'weak_password') throw new Refus('mot_de_passe_court');
    throw error;
  }
  const code = newCode();
  try {
    await rpc('compte_profil', { p_id: data.user.id, p_pseudo: pseudo, p_under_15: b.moinsDe15, p_parent_ok: b.accordParent === true, p_code_hash: await codeHash(pseudo, code) });
  } catch (e) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw e;
  }
  return { code };
}

async function recuperer(b: Record<string, unknown>, ip: string) {
  const pseudo = readPseudo(b.pseudo);
  const password = readPassword(b.motDePasse);
  await limit(`code-ip:${ip}`, 20, 60);
  await limit(`code:${pseudo}`, 10, 60);
  const id = await rpc<string | null>('compte_verifie_code', { p_pseudo: pseudo, p_code_hash: await codeHash(pseudo, String(b.code ?? '')) });
  if (!id) throw new Refus('code_faux', 403);
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) throw error;
  const code = newCode(); // a code can only be used once
  await rpc('compte_change_code', { p_id: id, p_code_hash: await codeHash(pseudo, code) });
  return { code };
}

async function supprimer(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new Refus('deconnecte', 401);
  // The profile, progress, friends and recovery code go with it (on delete cascade).
  const r = await admin.auth.admin.deleteUser(data.user.id);
  if (r.error) throw r.error;
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ erreur: 'inconnue' }, 405);
  // A caller can lie about their address: the per-username limits and the global limit do not depend on it.
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '?';
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'creer') return reply(await creer(b, ip));
    if (b.action === 'recuperer') return reply(await recuperer(b, ip));
    if (b.action === 'supprimer') return reply(await supprimer(req));
    return reply({ erreur: 'inconnue' }, 400);
  } catch (e) {
    if (e instanceof Refus) return reply({ erreur: e.code }, e.status);
    console.error(e instanceof Error ? e.message : e);
    return reply({ erreur: 'inconnue' }, 500);
  }
});
