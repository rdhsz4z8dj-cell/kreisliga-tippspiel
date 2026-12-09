-- Kreisliga-Tippspiel: Datenbank für Supabase
-- Einmal komplett im SQL-Editor von Supabase ausführen.

-- ---------- Einstellungen (nur Server) ----------
create table if not exists public.app_config (
  key text primary key,
  value text not null
);
alter table public.app_config enable row level security;
-- Team-Code, den neue Mitspieler bei der Registrierung eingeben müssen. Bitte ändern!
insert into public.app_config(key, value) values ('invite_code', 'BENGALO') on conflict (key) do nothing;

-- ---------- Profile ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

drop policy if exists "profiles lesen" on public.profiles;
create policy "profiles lesen" on public.profiles for select to authenticated using (true);
drop policy if exists "eigenen Namen ändern" on public.profiles;
create policy "eigenen Namen ändern" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and is_admin = public.is_admin());

-- Neuer Nutzer: Team-Code prüfen, Profil anlegen. Der allererste Nutzer wird Spielleitung.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare code text;
begin
  select value into code from public.app_config where key = 'invite_code';
  if code is not null and upper(trim(coalesce(new.raw_user_meta_data->>'code', ''))) <> upper(code) then
    raise exception 'Falscher Team-Code';
  end if;
  insert into public.profiles(id, name, is_admin)
  values (new.id,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)), 40),
          not exists (select 1 from public.profiles where is_admin));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.get_invite_code() returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select value from public.app_config where key = 'invite_code') end
$$;

-- ---------- Dokumente (Spiele, Tipps, Liga, Mitglieder) ----------
-- Pfade wie in der Artifact-Version: fixtures/<id>, tips/<user-id>, meta/liga, meta/members
create table if not exists public.docs (
  path text primary key check (path ~ '^(fixtures|tips|meta)/[A-Za-z0-9._-]{1,100}$'),
  coll text generated always as (split_part(path, '/', 1)) stored,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.docs enable row level security;
alter table public.docs replica identity full;

drop policy if exists "docs lesen" on public.docs;
create policy "docs lesen" on public.docs for select to authenticated using (true);
drop policy if exists "eigene Tipps anlegen" on public.docs;
create policy "eigene Tipps anlegen" on public.docs for insert to authenticated
  with check (path = 'tips/' || auth.uid()::text or (split_part(path, '/', 1) in ('fixtures', 'meta') and public.is_admin()));
drop policy if exists "eigene Tipps ändern" on public.docs;
create policy "eigene Tipps ändern" on public.docs for update to authenticated
  using (path = 'tips/' || auth.uid()::text or (split_part(path, '/', 1) in ('fixtures', 'meta') and public.is_admin()))
  with check (path = 'tips/' || auth.uid()::text or (split_part(path, '/', 1) in ('fixtures', 'meta') and public.is_admin()));
drop policy if exists "Leitung löscht" on public.docs;
create policy "Leitung löscht" on public.docs for delete to authenticated using (public.is_admin());

-- Tipps nach Anpfiff sind gesperrt (auch wenn jemand an der App vorbei schreibt)
create or replace function public.guard_tips() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; v jsonb; old_t jsonb; ko timestamptz; st text;
begin
  new.updated_at := now();
  if split_part(new.path, '/', 1) <> 'tips' then return new; end if;
  old_t := case when tg_op = 'UPDATE' then coalesce(old.data->'t', '{}'::jsonb) else '{}'::jsonb end;
  for k, v in select * from jsonb_each(coalesce(new.data->'t', '{}'::jsonb)) loop
    if old_t->k is distinct from v then
      select (data->>'ko')::timestamptz, data->>'st' into ko, st from public.docs where path = 'fixtures/' || k;
      if ko is null or ko <= now() or st <> 'geplant' then
        raise exception 'Tipp für % ist schon geschlossen', k;
      end if;
    end if;
  end loop;
  for k in select jsonb_object_keys(old_t) loop
    if not (coalesce(new.data->'t', '{}'::jsonb) ? k) then
      select (data->>'ko')::timestamptz into ko from public.docs where path = 'fixtures/' || k;
      if ko is not null and ko <= now() then raise exception 'Tipp für % ist schon geschlossen', k; end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists guard_tips on public.docs;
create trigger guard_tips before insert or update on public.docs
  for each row execute function public.guard_tips();

-- Teil-Update eines Dokuments (z. B. nur Ergebnis und Status eines Spiels)
create or replace function public.doc_merge(p text, patch jsonb) returns void
language sql security invoker set search_path = public as $$
  insert into public.docs(path, data) values (p, patch)
  on conflict (path) do update set data = public.docs.data || excluded.data
$$;

-- Live-Aktualisierung in der App
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- ---------- Benachrichtigungen ----------
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "eigene Geräte" on public.push_subs;
create policy "eigene Geräte" on public.push_subs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Merkt sich, welche Erinnerung schon raus ist (damit keiner doppelt genervt wird)
create table if not exists public.push_log (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
alter table public.push_log enable row level security;

-- Einstellungen für die Erinnerungen (Werte beim Einrichten eintragen, siehe ANLEITUNG.md):
--   vapid_public_key, vapid_private_key, vapid_subject (mailto:...), cron_secret
--   remind_hours (Standard 3: so viele Stunden vor Anpfiff), day_hour (Standard 18: Uhrzeit am Vorabend)
insert into public.app_config(key, value) values ('remind_hours', '3'), ('day_hour', '18') on conflict (key) do nothing;
