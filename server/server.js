// Kreisliga-Tippspiel auf TSV Cloud: liefert die PWA aus site/ und die API unter /api/.
// Anmeldung: TSV Cloud setzt X-Forwarded-Email; Rollen stehen in der Tabelle users.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import * as webpush from 'web-push';
import { plan } from './logic.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '..', 'site');
const PORT = +process.env.PORT || 8080;
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const APP_URL = process.env.APP_URL || 'https://kreisliga-tippspiel.tsv.gigges.de';
const IS_TEST = process.env.APP_STAGE === 'test'; // Testversion: eigene App mit eigener Datenbank, zeigt einen Hinweis
const NOTIFY_EVERY_MS = 15 * 60e3;
const LOCK_MIGRATE = 7101, LOCK_NOTIFY = 7102;

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
pool.on('error', e => console.error('db pool', e.message));

/* ---------- Datenbank vorbereiten ---------- */
async function migrate() {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock($1)', [LOCK_MIGRATE]);
    await c.query('create table if not exists migrations (id text primary key, applied_at timestamptz not null default now())');
    const done = new Set((await c.query('select id from migrations')).rows.map(r => r.id));
    const dir = path.join(HERE, 'migrations');
    for (const f of (await fs.readdir(dir)).filter(f => f.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      await c.query(await fs.readFile(path.join(dir, f), 'utf8'));
      await c.query('insert into migrations(id) values ($1)', [f]);
      console.log('migration', f);
    }
    await c.query('commit');
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; }
  finally { c.release(); }
}

let vapidPublic = '';
async function setupVapid() {
  const get = async () => Object.fromEntries((await pool.query(`select key, value from app_config where key in ('vapid_public_key','vapid_private_key')`)).rows.map(r => [r.key, r.value]));
  let k = await get();
  if (!k.vapid_public_key || !k.vapid_private_key) {
    const g = webpush.generateVAPIDKeys();
    await pool.query(`insert into app_config(key, value) values ('vapid_public_key', $1), ('vapid_private_key', $2) on conflict (key) do nothing`, [g.publicKey, g.privateKey]);
    k = await get();
  }
  webpush.setVapidDetails(APP_URL, k.vapid_public_key, k.vapid_private_key);
  vapidPublic = k.vapid_public_key;
}

/* ---------- Profilbilder ---------- */
const AVATAR_MAX = 200 * 1024;
// Nur echte JPEG-, PNG- oder WebP-Daten annehmen (die App schickt ein fertig zugeschnittenes JPEG mit 320 px)
function parseAvatar(v) {
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(typeof v === 'string' ? v : '');
  if (!m) return null;
  const b = Buffer.from(m[1], 'base64');
  if (b.length > AVATAR_MAX) throw Object.assign(new Error('Bild ist zu groß'), { status: 413 });
  const mime = b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg'
    : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
    : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
  return mime && { mime, data: b };
}

/* ---------- Wer ist angemeldet? ---------- */
// Manche Konten haben als Adresse nur eine technische Kennung (UUID). Die ist kein brauchbarer Namensvorschlag.
const technical = s => /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}/i.test(s);
const suggestedName = u => !u.name_set && technical(u.name) ? '' : u.name;
async function currentUser(req) {
  let email = req.headers['x-forwarded-email'];
  if (!email && process.env.DEV_MEMBER_EMAIL) email = process.env.DEV_MEMBER_EMAIL;
  email = String(email || '').trim().toLowerCase();
  if (!email) return null;
  const isAdmin = ADMIN_EMAILS.includes(email);
  // Neu: Name vorläufig aus der E-Mail. Spielleitung: ADMIN_EMAILS, sonst (nur ohne ADMIN_EMAILS) der allererste Nutzer.
  const { rows } = await pool.query(
    `insert into users(email, name, is_admin) values ($1, $2, $3 or ($4 and not exists (select 1 from users where is_admin)))
     on conflict (email) do update set is_admin = users.is_admin or $3
     returning id, name, name_set, is_admin`,
    [email, email.split('@')[0].slice(0, 40), isAdmin, ADMIN_EMAILS.length === 0]);
  return rows[0];
}

// Rechte wie früher in den RLS-Regeln: eigene Tipps immer, Spiele und Meta nur die Spielleitung
const PATH_RE = /^(fixtures|tips|meta)\/[A-Za-z0-9._-]{1,100}$/;
const canWrite = (u, p) => PATH_RE.test(p) && (p === 'tips/' + u.id || (/^(fixtures|meta)\//.test(p) && u.is_admin));

/* ---------- Erinnerungen ---------- */
async function sendTo(db, userId, msg) {
  const { rows } = await db.query('select endpoint, sub from push_subs where user_id = $1', [userId]);
  let ok = 0;
  for (const s of rows) {
    try { await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: 'high' }); ok++; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await db.query('delete from push_subs where endpoint = $1', [s.endpoint]);
      else console.error('push', e.statusCode, e.message);
    }
  }
  return ok;
}

async function runNotify() {
  const c = await pool.connect();
  let locked = false;
  try {
    locked = (await c.query('select pg_try_advisory_lock($1) as ok', [LOCK_NOTIFY])).rows[0].ok;
    if (!locked) return { skipped: true };
    const docs = await c.query('select path, data from docs');
    const users = await c.query('select id, name from users');
    const subs = await c.query('select distinct user_id from push_subs');
    const log = await c.query(`select user_id, kind, ref from push_log where sent_at > now() - interval '60 days'`);
    const cfg = await c.query('select key, value from app_config');
    const conf = Object.fromEntries(cfg.rows.map(r => [r.key, r.value]));
    const fixtures = [], tips = {};
    let members = {};
    for (const d of docs.rows) {
      const [coll, id] = d.path.split('/');
      if (coll === 'fixtures' && d.data?.md && d.data?.ko) fixtures.push({ id, ...d.data });
      else if (coll === 'tips' && d.data?.t) tips[id] = d.data.t;
      else if (d.path === 'meta/members') members = d.data || {};
    }
    const msgs = plan({
      fixtures, tips, users: users.rows, out: members.out || {}, nick: members.nick || {},
      withSub: new Set(subs.rows.map(s => s.user_id)),
      sent: new Set(log.rows.map(l => `${l.user_id}|${l.kind}|${l.ref}`)),
      now: new Date(), remindHours: +(conf.remind_hours ?? 3), dayHour: +(conf.day_hour ?? 18),
    });
    let sent = 0;
    for (const m of msgs) {
      // Erst eintragen, dann senden: so geht nichts doppelt raus.
      const ins = await c.query('insert into push_log(user_id, kind, ref) values ($1, $2, $3) on conflict do nothing', [m.user, m.kind, m.ref]);
      if (!ins.rowCount) continue;
      sent += await sendTo(c, m.user, { title: m.title, body: m.body, url: m.url, tag: m.tag });
    }
    if (msgs.length) console.log('notify planned', msgs.length, 'sent', sent);
    return { planned: msgs.length, sent };
  } finally {
    if (locked) await c.query('select pg_advisory_unlock($1)', [LOCK_NOTIFY]).catch(() => {});
    c.release();
  }
}
const notifySafe = () => runNotify().catch(e => console.error('notify', e.message));

/* ---------- HTTP ---------- */
const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};
async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const ch of req) { size += ch.length; if (size > 512 * 1024) throw Object.assign(new Error('zu groß'), { status: 413 }); chunks.push(ch); }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error('kein JSON'), { status: 400 }); }
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

async function api(req, res, url) {
  const me = await currentUser(req);
  if (!me) return json(res, 401, { error: 'nicht angemeldet' });
  const p = url.pathname, m = req.method;

  if (p === '/api/me' && m === 'GET') return json(res, 200, { id: me.id, name: suggestedName(me), nameSet: me.name_set, isAdmin: me.is_admin, test: IS_TEST });
  if (p === '/api/me' && m === 'PUT') {
    const name = String((await readBody(req)).name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!name) return json(res, 400, { error: 'Name fehlt' });
    await pool.query('update users set name = $1, name_set = true where id = $2', [name, me.id]);
    return json(res, 200, { id: me.id, name, nameSet: true, isAdmin: me.is_admin, test: IS_TEST });
  }

  if (p === '/api/profiles' && m === 'GET') {
    const { rows } = await pool.query('select u.id, u.name, u.name_set, a.version as avatar from users u left join avatars a on a.user_id = u.id');
    return json(res, 200, rows.map(u => ({ id: u.id, name: suggestedName(u), avatar: u.avatar })));
  }

  if (p === '/api/me/avatar' && m === 'PUT') {
    const img = parseAvatar((await readBody(req)).image);
    if (!img) return json(res, 400, { error: 'kein gültiges Bild' });
    const version = crypto.createHash('sha1').update(img.data).digest('base64url').slice(0, 12);
    await pool.query(`insert into avatars(user_id, mime, data, version) values ($1, $2, $3, $4)
      on conflict (user_id) do update set mime = excluded.mime, data = excluded.data, version = excluded.version, updated_at = now()`, [me.id, img.mime, img.data, version]);
    return json(res, 200, { avatar: version });
  }
  if (p === '/api/me/avatar' && m === 'DELETE') {
    await pool.query('delete from avatars where user_id = $1', [me.id]);
    return json(res, 200, { avatar: null });
  }
  const am = p.match(/^\/api\/avatar\/([A-Za-z0-9._-]{1,100})$/);
  if (am && m === 'GET') {
    const { rows } = await pool.query('select mime, data from avatars where user_id = $1', [am[1]]);
    if (!rows.length) return json(res, 404, { error: 'kein Bild' });
    // Die Adresse enthält die Version (?v=), ein neues Foto hat also eine neue Adresse
    res.writeHead(200, { 'Content-Type': rows[0].mime, 'Content-Length': rows[0].data.length, 'Cache-Control': 'private, max-age=604800', 'X-Content-Type-Options': 'nosniff' });
    return res.end(rows[0].data);
  }

  if (p === '/api/docs' && m === 'GET') {
    const { rows } = await pool.query('select path, data from docs order by path');
    const body = JSON.stringify(rows);
    const etag = '"' + crypto.createHash('sha1').update(body).digest('base64url') + '"';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' }); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', ETag: etag });
    return res.end(body);
  }

  const dm = p.match(/^\/api\/docs\/([a-z]+)\/([A-Za-z0-9._-]{1,100})$/);
  if (dm && (m === 'PUT' || m === 'PATCH')) {
    const docPath = dm[1] + '/' + dm[2];
    if (!canWrite(me, docPath)) return json(res, 403, { error: 'keine Berechtigung' });
    const { data } = await readBody(req);
    if (!isObj(data)) return json(res, 400, { error: 'data fehlt' });
    try {
      const { rows } = await pool.query(m === 'PUT'
        ? 'insert into docs(path, data) values ($1, $2) on conflict (path) do update set data = excluded.data returning data'
        : 'insert into docs(path, data) values ($1, $2) on conflict (path) do update set data = docs.data || excluded.data returning data',
        [docPath, data]);
      return json(res, 200, { path: docPath, data: rows[0].data });
    } catch (e) {
      if (e.code === 'P0001') return json(res, 409, { error: e.message });
      throw e;
    }
  }

  if (p === '/api/push/key' && m === 'GET') return json(res, 200, { key: vapidPublic });
  if (p === '/api/push/subscribe' && m === 'POST') {
    const { sub } = await readBody(req);
    if (!isObj(sub) || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !isObj(sub.keys)) return json(res, 400, { error: 'ungültig' });
    await pool.query(`insert into push_subs(endpoint, user_id, sub) values ($1, $2, $3)
      on conflict (endpoint) do update set user_id = excluded.user_id, sub = excluded.sub`, [sub.endpoint, me.id, sub]);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/push/unsubscribe' && m === 'POST') {
    const { endpoint } = await readBody(req);
    await pool.query('delete from push_subs where endpoint = $1 and user_id = $2', [String(endpoint || ''), me.id]);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/notify' && m === 'POST') {
    const body = await readBody(req);
    if (body.test) return json(res, 200, { sent: await sendTo(pool, me.id, { title: 'Test vom Tippspiel ⚽', body: 'Läuft! So sehen deine Erinnerungen aus.', url: './#home', tag: 'test' }) });
    return json(res, 200, await runNotify());
  }
  return json(res, 404, { error: 'unbekannt' });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
async function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(SITE, '.' + rel);
  if (!file.startsWith(SITE + path.sep)) { res.writeHead(404); return res.end(); }
  let buf;
  try { buf = await fs.readFile(file); } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Nicht gefunden'); }
  const ext = path.extname(file).toLowerCase();
  const fresh = ['.html', '.js', '.webmanifest'].includes(ext);
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': fresh ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : buf);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    return await serveStatic(req, res, url);
  } catch (e) {
    console.error(req.method, url.pathname, e.message);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : 'Serverfehler' });
    else res.end();
  }
});

await migrate();
await setupVapid();
server.listen(PORT, '0.0.0.0', () => console.log('Tippspiel läuft auf Port', PORT));
setTimeout(notifySafe, 30e3);
setInterval(notifySafe, NOTIFY_EVERY_MS);
const stop = () => server.close(() => pool.end().finally(() => process.exit(0)));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
