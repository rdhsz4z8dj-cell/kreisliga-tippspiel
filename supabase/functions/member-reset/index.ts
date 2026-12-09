// Edge Function "member-reset": Die Spielleitung schickt einem Mitspieler eine Mail zum Passwort-Zurücksetzen.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: me } = await admin.auth.getUser(token);
  if (!me?.user) return json({ error: 'nicht angemeldet' }, 401);
  const { data: prof } = await admin.from('profiles').select('is_admin').eq('id', me.user.id).single();
  if (!prof?.is_admin) return json({ error: 'nur Spielleitung' }, 403);

  const { id, redirectTo } = await req.json().catch(() => ({}));
  const { data: target } = await admin.auth.admin.getUserById(String(id || ''));
  const email = target?.user?.email;
  if (!email) return json({ error: 'Mitspieler nicht gefunden' }, 404);
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
  const { error } = await anon.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return json({ error: error.message }, 400);
  return json({ ok: true, to: email.replace(/^(.).*(@.*)$/, '$1…$2') });
});
