// Edge Function "notify": verschickt die Tipp-Erinnerungen.
// Wird alle 15 Minuten von pg_cron aufgerufen (Header x-cron-secret = app_config.cron_secret) und
// direkt nach "Spieltag abschließen" aus der App (mit Login).
// Body {"test": true} schickt eine Test-Benachrichtigung an den angemeldeten Nutzer.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'npm:web-push@4.0.0';
import { plan } from './logic.js';

const env = (k: string, d = '') => Deno.env.get(k) ?? d;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  // Einstellungen: zuerst Tabelle app_config (nur der Server kann sie lesen), sonst Umgebungsvariablen
  const { data: cfgRows } = await sb.from('app_config').select('key,value');
  const cfg = Object.fromEntries((cfgRows || []).map((r) => [r.key, r.value]));
  const get = (k: string, d = '') => cfg[k] ?? env(k.toUpperCase(), d);
  const secret = get('cron_secret');
  const isCron = !!secret && req.headers.get('x-cron-secret') === secret;
  let caller: string | null = null;
  if (!isCron) {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data } = await sb.auth.getUser(token);
    caller = data?.user?.id ?? null;
    if (!caller) return json({ error: 'nicht angemeldet' }, 401);
  }
  const body = await req.json().catch(() => ({}));

  webpush.setVapidDetails(get('vapid_subject', 'mailto:tippspiel@example.com'), get('vapid_public_key'), get('vapid_private_key'));
  const { data: subs } = await sb.from('push_subs').select('endpoint,user_id,sub');
  const send = async (userId: string, msg: Record<string, unknown>) => {
    let ok = 0;
    for (const s of (subs || []).filter((x) => x.user_id === userId)) {
      try { await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: 'high' }); ok++; }
      catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
        else console.error('push', code, (e as Error).message);
      }
    }
    return ok;
  };

  if (body?.test && caller) {
    const n = await send(caller, { title: 'Test vom Tippspiel ⚽', body: 'Läuft! So sehen deine Erinnerungen aus.', url: './#home', tag: 'test' });
    return json({ sent: n });
  }

  const [{ data: docs }, { data: profiles }, { data: log }] = await Promise.all([
    sb.from('docs').select('path,data'),
    sb.from('profiles').select('id,name'),
    sb.from('push_log').select('user_id,kind,ref').gte('sent_at', new Date(Date.now() - 60 * 864e5).toISOString()),
  ]);
  const fixtures: any[] = [], tips: Record<string, any> = {};
  let members: any = {};
  for (const d of docs || []) {
    const [coll, id] = d.path.split('/');
    if (coll === 'fixtures' && d.data?.md && d.data?.ko) fixtures.push({ id, ...d.data });
    else if (coll === 'tips' && d.data?.t) tips[id] = d.data.t;
    else if (d.path === 'meta/members') members = d.data || {};
  }
  const msgs = plan({
    fixtures, tips, users: profiles || [], out: members.out || {}, nick: members.nick || {},
    withSub: new Set((subs || []).map((s) => s.user_id)),
    sent: new Set((log || []).map((l) => `${l.user_id}|${l.kind}|${l.ref}`)),
    now: new Date(), remindHours: +get('remind_hours', '3'), dayHour: +get('day_hour', '18'),
  });

  let sent = 0;
  for (const m of msgs) {
    // Erst eintragen, dann senden: so geht auch bei zwei gleichzeitigen Läufen nichts doppelt raus.
    const { data: ins } = await sb.from('push_log').upsert({ user_id: m.user, kind: m.kind, ref: m.ref }, { onConflict: 'user_id,kind,ref', ignoreDuplicates: true }).select();
    if (!ins?.length) continue;
    sent += await send(m.user, { title: m.title, body: m.body, url: m.url, tag: m.tag });
  }
  return json({ planned: msgs.length, sent });
});
