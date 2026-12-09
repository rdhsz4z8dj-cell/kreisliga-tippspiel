-- Zeitsteuerung: alle 15 Minuten prüfen, ob Erinnerungen fällig sind.
-- Vorher in Supabase unter Database > Extensions "pg_cron" und "pg_net" einschalten.
-- PROJEKT-REF und CRON-SECRET unten ersetzen (das Secret ist dasselbe wie bei der Funktion "notify").
select cron.unschedule('tipp-notify') where exists (select 1 from cron.job where jobname = 'tipp-notify');
select cron.schedule(
  'tipp-notify',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://PROJEKT-REF.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'CRON-SECRET'),
    body := '{}'::jsonb
  );
  $$
);
