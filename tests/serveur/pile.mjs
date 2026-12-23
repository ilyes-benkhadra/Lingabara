// Lance en local les mêmes briques que Supabase (Postgres, Auth, PostgREST, Edge Function) derrière une seule adresse,
// pour essayer les comptes et les amis sans toucher à la vraie base.
//
//   SB_BIN=<dossier des programmes> node tests/serveur/pile.mjs [port]
//
// SB_BIN contient : a/auth et a/migrations (supabase/auth), p/postgrest, d/deno. Postgres 16 est pris sur la machine.
import { spawn, execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { chmodSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';

const PORT = Number(process.argv[2] ?? 54321);
const BIN = process.env.SB_BIN;
const PG = '/usr/lib/postgresql/16/bin';
const DATA = '/tmp/lingabara-pg';
const [PGPORT, AUTH, REST, FN] = [PORT + 1, PORT + 2, PORT + 3, PORT + 4];
const SECRET = 'secret-local-de-test-au-moins-32-caracteres';
export const KEY = 'sb_publishable_test';

const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const jwt = (role) => {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ role, iss: 'supabase', aud: 'authenticated', iat: 1700000000, exp: 4000000000 })}`;
  return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
};
const [ANON, SERVICE] = [jwt('anon'), jwt('service_role')];
const asPg = (cmd, args) => execFileSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
const sql = (text, user = 'postgres') => execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-qAt', `postgres://${user}@127.0.0.1:${PGPORT}/postgres`, '-c', text]).toString();

const kids = [];
const run = (cmd, args, env, cwd) => {
  const p = spawn(cmd, args, { env: { ...process.env, ...env }, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const log = (d) => { if (process.env.SB_LOG) process.stderr.write(d); };
  p.stdout.on('data', log); p.stderr.on('data', log);
  kids.push(p);
  return p;
};
const waitFor = async (url) => {
  for (let i = 0; i < 100; i++) {
    try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error(`pas de réponse de ${url}`);
};
const stop = () => {
  kids.forEach((k) => k.kill());
  try { asPg(`${PG}/pg_ctl`, ['-D', DATA, '-m', 'immediate', 'stop']); } catch { /* déjà arrêté */ }
};
process.on('SIGINT', () => { stop(); process.exit(0); });
process.on('SIGTERM', () => { stop(); process.exit(0); });

rmSync(DATA, { recursive: true, force: true });
mkdirSync(DATA);
execFileSync('chown', ['postgres', DATA]);
chmodSync(DATA, 0o700);
asPg(`${PG}/initdb`, ['-D', DATA, '-A', 'trust', '-U', 'postgres', '--no-sync']);
asPg(`${PG}/pg_ctl`, ['-D', DATA, '-w', '-l', `${DATA}/log`, '-o', `-p ${PGPORT} -c fsync=off -c unix_socket_directories=/tmp`, 'start']);

// Rôles comme chez Supabase. « proprio » joue le rôle postgres de l'hébergement, qui n'est pas super-utilisateur.
sql(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
  create role supabase_auth_admin login createrole; create schema auth authorization supabase_auth_admin;
  alter role supabase_auth_admin set search_path = auth;
  create role proprio login createrole bypassrls; grant create on database postgres to proprio; grant all on schema public to proprio;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges for role proprio in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role proprio in schema public grant all on functions to anon, authenticated, service_role;`);

const authEnv = {
  GOTRUE_API_HOST: '127.0.0.1', PORT: String(AUTH), GOTRUE_API_PORT: String(AUTH), API_EXTERNAL_URL: `http://127.0.0.1:${PORT}/auth/v1`,
  GOTRUE_DB_DRIVER: 'postgres', GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin@127.0.0.1:${PGPORT}/postgres`, DATABASE_URL: `postgres://supabase_auth_admin@127.0.0.1:${PGPORT}/postgres`,
  GOTRUE_SITE_URL: 'http://127.0.0.1', GOTRUE_JWT_SECRET: SECRET, GOTRUE_JWT_EXP: '3600', GOTRUE_JWT_AUD: 'authenticated', GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
  GOTRUE_JWT_ADMIN_ROLES: 'service_role', GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true', GOTRUE_MAILER_AUTOCONFIRM: 'false', GOTRUE_LOG_LEVEL: 'error',
};
execFileSync(join(BIN, 'a/auth'), ['migrate'], { env: { ...process.env, ...authEnv }, cwd: join(BIN, 'a'), stdio: ['ignore', 'ignore', 'inherit'] });
sql('grant usage on schema auth to proprio, anon, authenticated, service_role; grant select, references on auth.users to proprio;');
for (const f of readdirSync('supabase/migrations').sort()) sql(readFileSync(join('supabase/migrations', f), 'utf8'), 'proprio');

run(join(BIN, 'a/auth'), ['serve'], authEnv, join(BIN, 'a'));
run(join(BIN, 'p/postgrest'), [], {
  PGRST_DB_URI: `postgres://authenticator@127.0.0.1:${PGPORT}/postgres`, PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: SECRET, PGRST_SERVER_PORT: String(REST), PGRST_LOG_LEVEL: 'error',
});
run(join(BIN, 'd/deno'), ['run', '--no-lock', '--allow-net', '--allow-env', '--allow-read', '--allow-sys', 'supabase/functions/compte/index.ts'], {
  SUPABASE_URL: `http://127.0.0.1:${PORT}`, SUPABASE_SERVICE_ROLE_KEY: SERVICE, DENO_SERVE_ADDRESS: `tcp:127.0.0.1:${FN}`, DENO_NO_PACKAGE_JSON: '1', DENO_CERT: process.env.SSL_CERT_FILE ?? '',
});

// Passerelle : une seule adresse, et la clé publique devient un jeton anonyme, comme chez Supabase.
const ROUTES = [['/auth/v1', AUTH, ''], ['/rest/v1', REST, ''], ['/functions/v1/compte', FN, '/']];
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, content-profile, prefer', 'access-control-allow-methods': '*' };
http.createServer((req, res) => {
  const r = ROUTES.find(([p]) => req.url.startsWith(p));
  if (!r) { res.writeHead(404).end(); return; }
  if (req.method === 'OPTIONS' && r[1] !== FN) { res.writeHead(204, CORS).end(); return; }
  const headers = { ...req.headers, 'x-forwarded-for': '203.0.113.7' };
  if (!headers.authorization || headers.authorization === `Bearer ${KEY}`) headers.authorization = `Bearer ${ANON}`;
  const up = http.request({ host: '127.0.0.1', port: r[1], path: req.url.slice(r[0].length) || '/', method: req.method, headers }, (x) => {
    res.writeHead(x.statusCode, { ...x.headers, ...CORS });
    x.pipe(res);
  });
  up.on('error', () => res.writeHead(502, CORS).end());
  req.pipe(up);
}).listen(PORT, '127.0.0.1');

await waitFor(`http://127.0.0.1:${AUTH}/health`);
await waitFor(`http://127.0.0.1:${REST}/`);
await waitFor(`http://127.0.0.1:${FN}/`);
console.log(`prêt http://127.0.0.1:${PORT}`);
