-- Lingabara accounts, progress and friends.
--
-- Principle: no table can be read or modified directly by the app. Everything goes through the functions
-- below, which only look at the signed-in person (auth.uid()). Row-level security is enabled everywhere,
-- without any policy granting access: if a function is forgotten, access is denied.

create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null unique check (pseudo ~ '^[a-z0-9_-]{3,20}$'),
  under_15 boolean not null,
  -- date on which a parent gave their consent
  parent_consent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint accord_parent check (not under_15 or parent_consent_at is not null)
);

create table public.progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 3000000),
  -- what friends see: languages, levels, number of lessons and words, regularity
  summary jsonb not null check (jsonb_typeof(summary) = 'object' and octet_length(summary::text) < 4000),
  updated_at timestamptz not null default clock_timestamp()
);

create table public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index friendships_paire on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);
create index friendships_requester on public.friendships (requester);

-- Recovery code, kept as a hash.
create table prive.recovery (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code_hash text not null
);

-- Counters against abuse. The key is a hash, never a plaintext IP address.
create table prive.throttle (
  key text primary key,
  hits int not null,
  until timestamptz not null
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.friendships enable row level security;
alter table prive.recovery enable row level security;
alter table prive.throttle enable row level security;
revoke all on public.profiles, public.progress, public.friendships from public, anon, authenticated;
revoke all on all tables in schema prive from public, anon, authenticated;

------------ Internal helpers ----------

-- True as long as the limit is not reached for this key, within the given window.
create function prive.allow(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from prive.throttle where until < now();
  insert into prive.throttle as t (key, hits, until) values (p_key, 1, now() + p_window)
  on conflict (key) do update set hits = t.hits + 1
  returning hits into n;
  return n <= p_max;
end $$;

create function prive.me() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or not exists (select 1 from public.profiles where id = v) then
    raise exception 'deconnecte' using errcode = '42501';
  end if;
  return v;
end $$;

------------ Progress ----------

create function public.load_progress() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := prive.me();
begin
  return (select jsonb_build_object('data', p.data, 'at', p.updated_at) from public.progress p where p.user_id = v);
end $$;

-- Saves only if nothing has changed since p_seen (the date read). Otherwise returns null: the app reads again and merges.
create function public.save_progress(p_data jsonb, p_summary jsonb, p_seen timestamptz) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v uuid := prive.me(); r timestamptz;
begin
  if p_seen is null then
    insert into public.progress (user_id, data, summary) values (v, p_data, p_summary)
    on conflict (user_id) do nothing returning updated_at into r;
  else
    update public.progress set data = p_data, summary = p_summary, updated_at = clock_timestamp()
    where user_id = v and updated_at = p_seen returning updated_at into r;
  end if;
  return r;
end $$;

------------ Friends ----------

-- The summary is returned only for an accepted friendship. A declined request stays "sent" for the person who made it.
create function public.list_friends() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := prive.me();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id,
      'pseudo', o.pseudo,
      'state', case when f.status = 'accepted' then 'ami' when f.addressee = v then 'recue' else 'envoyee' end,
      'summary', case when f.status = 'accepted' then g.summary end,
      'seen_at', case when f.status = 'accepted' then g.updated_at end
    ) order by o.pseudo)
    from public.friendships f
    join public.profiles o on o.id = case when f.requester = v then f.addressee else f.requester end
    left join public.progress g on g.user_id = o.id
    where v in (f.requester, f.addressee) and not (f.status = 'declined' and f.addressee = v)
  ), '[]'::jsonb);
end $$;

create function public.ask_friend(p_pseudo text) returns text
language plpgsql security definer set search_path = '' as $$
declare v uuid := prive.me(); o uuid; f public.friendships;
begin
  if not prive.allow('ami:' || v, 30, interval '1 day') then raise exception 'trop_essais'; end if;
  select id into o from public.profiles where pseudo = lower(trim(p_pseudo));
  if o is null then return 'introuvable'; end if;
  if o = v then return 'toi_meme'; end if;
  select * into f from public.friendships
    where least(requester, addressee) = least(v, o) and greatest(requester, addressee) = greatest(v, o) for update;
  if not found then
    insert into public.friendships (requester, addressee) values (v, o) on conflict do nothing;
    return 'envoyee';
  end if;
  if f.status = 'accepted' then return 'deja_ami'; end if;
  if f.requester = v then return 'deja_envoyee'; end if;
  if f.status = 'pending' then -- the other person had already asked: that is a yes
    update public.friendships set status = 'accepted' where id = f.id;
    return 'acceptee';
  end if;
  -- the person had declined and changes their mind: the request goes the other way
  update public.friendships set requester = v, addressee = o, status = 'pending', created_at = now() where id = f.id;
  return 'envoyee';
end $$;

create function public.answer_friend(p_id bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := prive.me();
begin
  update public.friendships set status = case when p_accept then 'accepted' else 'declined' end
  where id = p_id and addressee = v and status = 'pending';
end $$;

-- Removes a friend or cancels one's own request. A declined request stays hidden: it cannot be sent again this way.
create function public.remove_friend(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := prive.me();
begin
  delete from public.friendships
  where id = p_id and ((status = 'accepted' and v in (requester, addressee)) or (status = 'pending' and requester = v));
end $$;

------------ Reserved for the "compte" function (service key) ----------

create function public.compte_autorise(p_key text, p_max int, p_minutes int) returns boolean
language sql security definer set search_path = '' as $$
  select prive.allow(p_key, p_max, make_interval(mins => p_minutes));
$$;

create function public.compte_profil(p_id uuid, p_pseudo text, p_under_15 boolean, p_parent_ok boolean, p_code_hash text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, pseudo, under_15, parent_consent_at)
  values (p_id, p_pseudo, p_under_15, case when p_under_15 and p_parent_ok then now() end);
  insert into prive.recovery (user_id, code_hash) values (p_id, p_code_hash);
end $$;

-- Returns the identifier if the code is correct.
create function public.compte_verifie_code(p_pseudo text, p_code_hash text) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p join prive.recovery r on r.user_id = p.id
  where p.pseudo = p_pseudo and r.code_hash = p_code_hash;
$$;

create function public.compte_change_code(p_id uuid, p_code_hash text) returns void
language sql security definer set search_path = '' as $$
  update prive.recovery set code_hash = p_code_hash where user_id = p_id;
$$;

------------ Who can call what ----------

revoke all on all functions in schema prive from public, anon, authenticated;
revoke all on function
  public.load_progress(), public.save_progress(jsonb, jsonb, timestamptz), public.list_friends(), public.ask_friend(text),
  public.answer_friend(bigint, boolean), public.remove_friend(bigint),
  public.compte_autorise(text, int, int), public.compte_profil(uuid, text, boolean, boolean, text),
  public.compte_verifie_code(text, text), public.compte_change_code(uuid, text)
from public, anon, authenticated;
grant execute on function
  public.load_progress(), public.save_progress(jsonb, jsonb, timestamptz), public.list_friends(), public.ask_friend(text),
  public.answer_friend(bigint, boolean), public.remove_friend(bigint)
to authenticated;
grant execute on function
  public.compte_autorise(text, int, int), public.compte_profil(uuid, text, boolean, boolean, text),
  public.compte_verifie_code(text, text), public.compte_change_code(uuid, text)
to service_role;
