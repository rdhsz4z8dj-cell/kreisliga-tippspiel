-- Korrektur der Tipp-Sperre: Beim Speichern per "insert ... on conflict do update" läuft der Trigger zuerst als INSERT.
-- Der alte Stand war dort leer, dadurch galten längst gesperrte Tipps als neu und nach dem ersten Anpfiff
-- konnte niemand mehr einen Tipp speichern. Jetzt wird auch beim INSERT mit der vorhandenen Zeile verglichen.
create or replace function guard_tips() returns trigger
language plpgsql as $$
declare k text; v jsonb; old_t jsonb; ko timestamptz; st text;
begin
  new.updated_at := now();
  if split_part(new.path, '/', 1) <> 'tips' then return new; end if;
  if tg_op = 'UPDATE' then old_t := old.data->'t';
  else select data->'t' into old_t from docs where path = new.path; end if;
  old_t := coalesce(old_t, '{}'::jsonb);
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
