// Schnelltest der Server-API gegen einen laufenden Container (mit Testdatenbank!), z. B.:
//   docker exec -i <container> node --input-type=module < tools/smoke-test.mjs
// Erwartet ADMIN_EMAILS=admin@example.org. Schreibt Testdaten: nie gegen die echte Datenbank laufen lassen.
const B = 'http://127.0.0.1:8080';
const call = async (method, path, email, body, headers = {}) => {
  const r = await fetch(B + path, { method, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(email ? { 'X-Forwarded-Email': email } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t.slice(0, 60); }
  return { s: r.status, j, h: r.headers };
};
let fails = 0;
const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name, cond ? '' : JSON.stringify(extra)); };

let r = await call('GET', '/healthz'); ok('healthz', r.s === 200);
r = await call('GET', '/', null); ok('index served', r.s === 200 && String(r.j).includes('<!'), r.s);
r = await call('GET', '/manifest.webmanifest'); ok('manifest', r.s === 200);
r = await call('GET', '/supabase.js'); ok('supabase.js not shipped', r.s === 404);
r = await call('GET', '/../server/server.js'); ok('no traversal', r.s === 404);
r = await call('GET', '/api/me'); ok('401 without email', r.s === 401);

const p1 = await call('GET', '/api/me', 'Player@Example.org');
ok('player: email lower-cased, default name', p1.j.name === 'player' && p1.j.nameSet === false, p1.j);
const adm = await call('GET', '/api/me', 'admin@example.org');
ok('admin from ADMIN_EMAILS', adm.j.isAdmin === true, adm.j);
r = await call('PUT', '/api/me', 'player@example.org', { name: '  Hans   Meier ' }); ok('set name', r.j.name === 'Hans Meier' && r.j.nameSet, r.j);

r = await call('GET', '/api/docs', 'player@example.org');
const docs = r.j, etag = r.h.get('etag');
ok('seed loaded', Array.isArray(docs) && docs.length > 50 && docs.some(d => d.path === 'meta/liga'), docs.length);
r = await call('GET', '/api/docs', 'player@example.org', null, { 'If-None-Match': etag }); ok('etag 304', r.s === 304, r.s);

const open = docs.find(d => d.path.startsWith('fixtures/') && d.data.st === 'geplant' && new Date(d.data.ko) > new Date());
const fid = open.path.split('/')[1];
const pid = p1.j.id;
r = await call('PUT', `/api/docs/tips/${pid}`, 'player@example.org', { data: { t: { [fid]: [2, 1] } } }); ok('own tip saved', r.s === 200, r.j);
r = await call('PUT', `/api/docs/tips/${adm.j.id}`, 'player@example.org', { data: { t: {} } }); ok('foreign tip forbidden', r.s === 403, r.j);
r = await call('PATCH', `/api/docs/fixtures/${fid}`, 'player@example.org', { data: { hg: 1 } }); ok('player cannot edit fixture', r.s === 403, r.j);
r = await call('PATCH', '/api/docs/meta/members', 'admin@example.org', { data: { nick: { [pid]: 'Hansi' } } }); ok('admin merges meta', r.s === 200 && r.j.data.out && r.j.data.nick[pid] === 'Hansi', r.j);
r = await call('PATCH', `/api/docs/fixtures/${fid}`, 'admin@example.org', { data: { st: 'beendet', hg: 2, ag: 1 } }); ok('admin closes fixture', r.s === 200, r.j);
r = await call('PUT', `/api/docs/tips/${pid}`, 'player@example.org', { data: { t: { [fid]: [0, 0] } } }); ok('locked tip rejected 409', r.s === 409, r.j);
const open2 = docs.find(d => d.path.startsWith('fixtures/') && d.path !== open.path && d.data.st === 'geplant' && new Date(d.data.ko) > new Date()).path.split('/')[1];
r = await call('PUT', `/api/docs/tips/${pid}`, 'player@example.org', { data: { t: { [fid]: [2, 1], [open2]: [1, 1] } } }); ok('new tip works while older tip is locked', r.s === 200, r.j);
r = await call('PUT', '/api/docs/evil/x', 'admin@example.org', { data: {} }); ok('bad collection rejected', r.s === 403, r.s);

r = await call('GET', '/api/profiles', 'player@example.org'); ok('profiles', r.j.some(p => p.name === 'Hans Meier'), r.j);
// Profilbild
const jpg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64');
r = await call('PUT', '/api/me/avatar', 'player@example.org', { image: jpg }); ok('avatar saved', r.s === 200 && r.j.avatar, r.j);
r = await call('GET', '/api/profiles', 'admin@example.org'); ok('avatar in profiles', r.j.find(p => p.id === pid)?.avatar && !r.j.find(p => p.id === adm.j.id)?.avatar, r.j);
r = await call('GET', `/api/avatar/${pid}`, 'admin@example.org'); ok('avatar served as jpeg', r.s === 200 && r.h.get('content-type') === 'image/jpeg', r.s);
r = await call('GET', `/api/avatar/${pid}`); ok('avatar needs login', r.s === 401, r.s);
r = await call('PUT', '/api/me/avatar', 'player@example.org', { image: 'data:image/jpeg;base64,' + Buffer.from('<svg onload=x>').toString('base64') }); ok('fake image rejected', r.s === 400, r.j);
r = await call('PUT', '/api/me/avatar', 'player@example.org', { image: 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(210 * 1024)]).toString('base64') }); ok('large image rejected', r.s === 413, r.j);
r = await call('DELETE', '/api/me/avatar', 'player@example.org'); ok('avatar deleted', r.s === 200, r.j);
r = await call('GET', `/api/avatar/${pid}`, 'player@example.org'); ok('avatar gone', r.s === 404, r.s);
r = await call('GET', '/api/me', '4987c894-9ccf-4843-89b0-339d0c087abc@example.org'); ok('no technical id as name', r.j.name === '' && r.j.nameSet === false, r.j);

r = await call('GET', '/api/push/key', 'player@example.org'); ok('vapid key', typeof r.j.key === 'string' && r.j.key.length > 60, r.j);
r = await call('POST', '/api/push/subscribe', 'player@example.org', { sub: { endpoint: 'http://x' } }); ok('bad sub rejected', r.s === 400);
r = await call('POST', '/api/notify', 'player@example.org', { test: true }); ok('test notify (no device)', r.s === 200 && r.j.sent === 0, r.j);
r = await call('POST', '/api/notify', 'player@example.org', {}); ok('notify run', r.s === 200 && ('planned' in r.j || r.j.skipped), r.j);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
