-- Kreisliga-Tippspiel: Datenbank auf TSV Cloud (läuft einmal beim Start, siehe server.js)

-- ---------- Einstellungen (nur Server) ----------
create table if not exists app_config (
  key text primary key,
  value text not null
);
-- remind_hours: so viele Stunden vor Anpfiff erinnern; day_hour: Uhrzeit am Vorabend
insert into app_config(key, value) values ('remind_hours', '3'), ('day_hour', '18') on conflict (key) do nothing;

-- ---------- Mitspieler ----------
-- Die Anmeldung macht TSV Cloud (Header X-Forwarded-Email); hier stehen Name und Rolle.
create table if not exists users (
  id text primary key default gen_random_uuid()::text,
  email text not null unique,
  name text not null default '',
  name_set boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Dokumente (Spiele, Tipps, Liga, Mitglieder) ----------
-- Pfade wie in der Artifact-Version: fixtures/<id>, tips/<user-id>, meta/liga, meta/members
create table if not exists docs (
  path text primary key check (path ~ '^(fixtures|tips|meta)/[A-Za-z0-9._-]{1,100}$'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Tipps nach Anpfiff sind gesperrt (auch wenn jemand an der App vorbei schreibt)
create or replace function guard_tips() returns trigger
language plpgsql as $$
declare k text; v jsonb; old_t jsonb; ko timestamptz; st text;
begin
  new.updated_at := now();
  if split_part(new.path, '/', 1) <> 'tips' then return new; end if;
  old_t := case when tg_op = 'UPDATE' then coalesce(old.data->'t', '{}'::jsonb) else '{}'::jsonb end;
  for k, v in select * from jsonb_each(coalesce(new.data->'t', '{}'::jsonb)) loop
    if old_t->k is distinct from v then
      select (data->>'ko')::timestamptz, data->>'st' into ko, st from docs where path = 'fixtures/' || k;
      if ko is null or ko <= now() or st <> 'geplant' then
        raise exception 'Tipp für % ist schon geschlossen', k using errcode = 'P0001';
      end if;
    end if;
  end loop;
  for k in select jsonb_object_keys(old_t) loop
    if not (coalesce(new.data->'t', '{}'::jsonb) ? k) then
      select (data->>'ko')::timestamptz into ko from docs where path = 'fixtures/' || k;
      if ko is not null and ko <= now() then raise exception 'Tipp für % ist schon geschlossen', k using errcode = 'P0001'; end if;
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists guard_tips on docs;
create trigger guard_tips before insert or update on docs
  for each row execute function guard_tips();

-- ---------- Benachrichtigungen ----------
create table if not exists push_subs (
  endpoint text primary key,
  user_id text not null references users(id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);

-- Merkt sich, welche Erinnerung schon raus ist (damit keiner doppelt genervt wird)
create table if not exists push_log (
  user_id text not null references users(id) on delete cascade,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
