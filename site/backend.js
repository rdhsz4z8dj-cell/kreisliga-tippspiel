/* Kreisliga-Tippspiel, Website-Version für TSV Cloud.
   Ersetzt die Claude-Artifact-Schnittstelle (window.claude) durch die eigene Server-API unter /api/:
   Anmeldung macht TSV Cloud, Dokumente in der Tabelle "docs", Aktualisierung per Abfrage alle paar Sekunden.
   Dazu: Push-Benachrichtigungen (PWA) und ein paar Knöpfe für die Spielleitung. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), Math.max(2200, t.length * 55)); };
  const rerender = () => dispatchEvent(new Event('tipp:render'));

  /* ---------- Server-Aufrufe ---------- */
  // 401 oder Weiterleitung zur Anmeldung (fetch meldet sie als Netzwerkfehler): Sitzung ist abgelaufen, Seite neu laden.
  const sessionEnded = () => {
    if (!navigator.onLine) return;
    const k = 'tipp-reload', last = +sessionStorage.getItem(k) || 0;
    if (Date.now() - last < 30000) return;
    sessionStorage.setItem(k, String(Date.now()));
    location.reload();
  };
  async function request(method, url, body, headers = {}) {
    let res;
    try {
      res = await fetch(url, {
        method, credentials: 'same-origin',
        headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
    } catch (e) { sessionEnded(); throw e; }
    if (res.status === 401) { sessionEnded(); throw new Error('Sitzung abgelaufen'); }
    return res;
  }
  async function api(method, url, body) {
    const res = await request(method, url, body);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || res.statusText);
    return j;
  }

  /* ---------- Anmeldung: wer bin ich? ---------- */
  let profile = null;
  let resolveReady; const ready = new Promise(r => (resolveReady = r));

  const AUTH_CSS = `
  #auth{position:fixed;inset:0;z-index:90;background:var(--bg);display:grid;place-items:end center;overflow:auto}
  #auth .bg{position:fixed;inset:0 0 auto;height:68vh;background:url(img/team.jpg) 50% 78%/cover}
  #auth .bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,29,48,0) 35%,rgba(11,29,48,.35) 70%,var(--bg) 100%)}
  #auth form{position:relative;width:min(560px,100%);padding:0 16px calc(24px + env(safe-area-inset-bottom))}
  #auth h1{font:italic 800 clamp(44px,13vw,64px)/.9 var(--disp);color:#fff;margin:0 0 12px;text-transform:uppercase;letter-spacing:-.01em;text-shadow:0 2px 18px rgba(0,0,0,.35)}
  #auth h1 em{color:var(--lime);font-style:inherit}
  #auth .lead{margin:0 0 4px;color:var(--ink);font-weight:600;line-height:1.35}
  #auth .card{background:var(--card);border-radius:var(--r);padding:16px;box-shadow:var(--sh);display:grid;gap:12px}
  #auth label{display:grid;gap:4px;font-weight:700;font-size:14px;color:var(--mute)}
  #auth input{width:100%;border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;font-size:17px;background:var(--bg);color:var(--ink)}
  #auth input:focus{outline:none;border-color:var(--pu)}
  #auth .go{width:100%;justify-content:center;margin-top:4px}
  #auth .tst{margin:0;justify-self:start}
  #auth .msg{margin:0;font-size:14px;color:var(--mute)}
  #auth .msg.err{color:var(--bad);font-weight:700}
  .pushc{position:relative;overflow:hidden;display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center;background:var(--navy);color:#fff;border-radius:var(--r);padding:16px;margin-top:12px;box-shadow:var(--sh)}
  .pushc .bell{grid-row:span 2;width:52px;height:52px;border-radius:16px;background:var(--lime);color:var(--limeink);display:grid;place-items:center}
  .pushc .bell svg{width:28px;height:28px}
  .pushc b{font:italic 800 22px/1 var(--disp);text-transform:uppercase}
  .pushc p{margin:0;font-size:14px;line-height:1.35;color:#c9d8e8}
  .pushc .acts{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
  .pushc .x{position:absolute;top:6px;right:6px;background:none;border:0;color:#9fb3c8;font-size:22px;line-height:1;padding:6px 10px}
  .pushc .steps{grid-column:1/-1;margin:8px 0 0;padding-left:20px;font-size:14px;color:#c9d8e8;line-height:1.5}
  `;
  const style = document.createElement('style'); style.textContent = AUTH_CSS; document.head.appendChild(style);

  // Beim ersten Besuch: Namen eintragen (die Anmeldung selbst macht TSV Cloud)
  function showNameForm(msg = '', err = false) {
    let el = document.getElementById('auth');
    if (!el) { el = document.createElement('div'); el.id = 'auth'; document.body.appendChild(el); }
    document.body.style.overflow = 'hidden';
    el.innerHTML = `<div class="bg"></div><form novalidate><h1>Neu im<br><em>Kader</em></h1><div class="card">${profile?.test ? '<span class="tag pu tst">Testversion</span>' : ''}<p class="lead">Willkommen beim Tippspiel! Wie sollen dich die anderen in der Rangliste sehen? Wer nicht tippt, holt die Bratwurst.</p><label>Dein Name<input name="name" autocomplete="name" required maxlength="40" placeholder="Vorname Nachname" value="${esc(profile?.name || '')}"></label>${msg ? `<p class="msg ${err ? 'err' : ''}" role="status">${esc(msg)}</p>` : ''}<button class="btn lime go" type="submit">Los geht’s</button></div></form>`;
    el.querySelector('input')?.focus();
  }
  function hideAuth() { document.getElementById('auth')?.remove(); document.body.style.overflow = ''; }
  document.addEventListener('submit', async e => {
    if (!e.target.closest('#auth')) return;
    e.preventDefault();
    const name = String(new FormData(e.target).get('name') || '').trim(), btn = e.target.querySelector('.go');
    if (!name) return showNameForm('Bitte trag deinen Namen ein.', true);
    btn.disabled = true;
    try { profile = await api('PUT', '/api/me', { name }); hideAuth(); resolveReady(); }
    catch (err) { showNameForm('Hat nicht geklappt: ' + (err.message || err), true); }
    finally { btn.disabled = false; }
  });

  api('GET', '/api/me').then(p => {
    profile = p;
    if (p.test) { document.title = 'TEST ' + document.title; rerender(); } // Hinweis steht oben neben dem Logo
    if (!p.nameSet) showNameForm(); else resolveReady();
  }).catch(e => { console.error(e); toast('Keine Verbindung zum Server. Bitte später nochmal probieren.'); });

  /* ---------- Datenbank wie im Artifact: collection/doc/onSnapshot/set/update ---------- */
  const cache = new Map(), subs = new Set();
  let loaded = null, etag = null;
  const snapDoc = path => ({ id: path.split('/')[1], exists: cache.has(path), data: () => cache.get(path) });
  const emit = () => { for (const s of subs) fire(s); };
  function fire(s) {
    try {
      if (s.coll) s.cb({ docs: [...cache.keys()].filter(p => p.startsWith(s.coll + '/')).map(snapDoc) });
      else s.cb(snapDoc(s.path));
    } catch (e) { console.error(e); }
  }
  async function loadAll() {
    const res = await request('GET', '/api/docs', undefined, etag ? { 'If-None-Match': etag } : {});
    if (res.status === 304) return;
    if (!res.ok) throw new Error(res.statusText);
    const all = await res.json();
    etag = res.headers.get('ETag');
    cache.clear(); for (const d of all) cache.set(d.path, d.data); emit();
  }
  function start() {
    if (loaded) return loaded;
    loaded = loadAll().catch(e => console.error(e));
    // Statt Live-Updates: alle 15 Sekunden nachschauen, solange die App sichtbar ist
    setInterval(() => { if (document.visibilityState === 'visible') loadAll().catch(() => {}); }, 15000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadAll().catch(() => {}); });
    return loaded;
  }
  const [collOf, idOf] = [p => p.split('/')[0], p => p.split('/')[1]];
  const save = async (method, path, data) => {
    const r = await api(method, `/api/docs/${encodeURIComponent(collOf(path))}/${encodeURIComponent(idOf(path))}`, { data });
    cache.set(path, r.data); etag = null; emit();
  };
  const docRef = path => ({
    set: d => save('PUT', path, d), update: d => save('PATCH', path, d),
    onSnapshot(cb) { const s = { path, cb }; subs.add(s); start().then(() => fire(s)); return () => subs.delete(s); }
  });
  const db = {
    collection: name => ({
      doc: id => docRef(name + '/' + id),
      onSnapshot(cb) { const s = { coll: name, cb }; subs.add(s); start().then(() => fire(s)); return () => subs.delete(s); }
    }),
    doc: path => docRef(path)
  };
  const user = {
    id: async () => profile.id,
    canEdit: async () => !!profile?.isAdmin,
    isOwner: async () => !!profile?.isAdmin,
    async profiles(ids) {
      const want = new Set(ids.filter(Boolean));
      const all = await api('GET', '/api/profiles');
      return Object.fromEntries(all.filter(p => want.has(p.id)).map(p => [p.id, { name: p.name, pic: p.avatar ? `/api/avatar/${encodeURIComponent(p.id)}?v=${encodeURIComponent(p.avatar)}` : null }]));
    }
  };
  window.claude = { use: async kind => { await ready; return kind === 'db' ? db : kind === 'user' ? user : null; } };

  /* ---------- Push-Benachrichtigungen ---------- */
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let pushState = 'unbekannt', pushBusy = false;
  const swReg = 'serviceWorker' in navigator ? navigator.serviceWorker.register('sw.js').catch(e => { console.error(e); return null; }) : Promise.resolve(null);
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const saveSub = sub => api('POST', '/api/push/subscribe', { sub: sub.toJSON() });
  async function refreshPush() {
    if (!canPush) pushState = isIOS && !standalone ? 'installieren' : 'geht-nicht';
    else if (Notification.permission === 'denied') pushState = 'blockiert';
    else {
      const reg = await swReg, sub = await reg?.pushManager.getSubscription();
      pushState = sub && Notification.permission === 'granted' ? 'an' : 'aus';
      if (sub && profile) saveSub(sub).catch(() => {});
    }
    rerender();
  }
  async function enablePush() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { await refreshPush(); return toast('Ohne Erlaubnis keine Erinnerungen. Du kannst es später nochmal probieren.'); }
      const reg = await swReg; if (!reg) throw new Error('Service Worker fehlt');
      const { key } = await api('GET', '/api/push/key');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
      await saveSub(sub);
      toast('Erinnerungen sind an. Ab jetzt verpasst du keinen Spieltag mehr.');
    } catch (e) { console.error(e); toast('Hat nicht geklappt: ' + (e.message || e)); }
    await refreshPush();
  }
  async function disablePush() {
    const reg = await swReg, sub = await reg?.pushManager.getSubscription();
    if (sub) { await api('POST', '/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
    toast('Erinnerungen sind aus.'); await refreshPush();
  }
  ready.then(refreshPush);

  const BELL = '<svg class="i" aria-hidden="true"><use href="#i-bell"/></svg>';
  const WHAT = 'Am Abend vor dem Spieltag und 3 Stunden vor Anpfiff, wenn dir noch Tipps fehlen. Und sobald der Spieltag ausgewertet ist.';
  const IOS_STEPS = '<li>Unten in Safari auf Teilen tippen</li><li>„Zum Home-Bildschirm“ wählen</li><li>App von dort öffnen und hier einschalten</li>';
  // Home: nur ein Hinweis, solange Erinnerungen noch möglich, aber nicht eingeschaltet sind
  function homeCard() {
    if (!['aus', 'installieren'].includes(pushState) || localStorage.getItem('tipp-push-x') === '1') return '';
    const x = '<button class="x" data-push="x" aria-label="Ausblenden">×</button>';
    if (pushState === 'installieren') return `<div class="pushc">${x}<span class="bell">${BELL}</span><b>Erinnerungen holen</b><p>Auf dem iPhone geht das nur, wenn die App auf dem Home-Bildschirm liegt:</p><ol class="steps">${IOS_STEPS}</ol></div>`;
    return `<div class="pushc">${x}<span class="bell">${BELL}</span><b>Nie mehr vergessen</b><p>${WHAT}</p><div class="acts"><button class="btn sm lime" data-push="an">Erinnerungen einschalten</button></div></div>`;
  }
  // Einstellungen: ein Schalter, darunter was gerade gilt
  function pushRows(sw, ico) {
    const on = pushState === 'an', can = on || pushState === 'aus';
    const why = {
      installieren: 'Auf dem iPhone geht das nur, wenn die App auf dem Home-Bildschirm liegt:',
      blockiert: 'Du hast Mitteilungen für diese App abgelehnt. Erlaube sie in den Einstellungen deines Handys, dann kannst du sie hier einschalten.',
      'geht-nicht': 'Dieser Browser kann keine Mitteilungen. Probier Chrome oder auf dem iPhone die App vom Home-Bildschirm.'
    }[pushState] || WHAT;
    return `<div class="sr">${ico('bell')}<span>Erinnerungen<small>${why}</small>${pushState === 'installieren' ? `<ol>${IOS_STEPS}</ol>` : ''}</span>${sw(on, `data-push="${on ? 'aus' : 'an'}"`, 'Erinnerungen', !can || pushBusy)}</div>`
      + (on ? `<div class="sr"><span>Probe-Mitteilung</span><button class="btn sm ghost" data-push="test">Test schicken</button></div>` : '');
  }

  window.tippWeb = {
    homeCard, pushRows,
    isTest: () => !!profile?.test,
    name: () => profile?.nameSet ? profile.name : '',
    saveName: async name => { profile = await api('PUT', '/api/me', { name }); dispatchEvent(new Event('tipp:profiles')); },
    // dataUrl null: Foto löschen
    savePhoto: async dataUrl => { await (dataUrl ? api('PUT', '/api/me/avatar', { image: dataUrl }) : api('DELETE', '/api/me/avatar')); dispatchEvent(new Event('tipp:profiles')); },
    membersNote: () => `<div class="banner"><svg class="i" aria-hidden="true"><use href="#i-lock"/></svg><div>Mitspielen kann jedes Mitglied der TSV Cloud: Neue Mitspieler lädst du im TSV-Portal ein, beim ersten Öffnen tragen sie ihren Namen ein. Passwörter gibt es hier nicht, die Anmeldung läuft über TSV Cloud. Spitznamen und „aus der Wertung nehmen“ gehen wie gewohnt.</div></div>`,
    memberBtn: () => '',
    afterClose: () => { api('POST', '/api/notify', {}).catch(() => {}); }
  };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-push]'); if (!b) return;
    const a = b.dataset.push;
    if (a === 'x') { localStorage.setItem('tipp-push-x', '1'); toast('Okay. Einschalten kannst du sie jederzeit oben rechts im Profil.'); return rerender(); }
    if (a === 'an' || a === 'aus') {
      if (pushBusy) return;
      pushBusy = true; b.disabled = true;
      try { await (a === 'an' ? enablePush() : disablePush()); }
      finally { pushBusy = false; rerender(); }
      return;
    }
    if (a === 'test') {
      b.disabled = true;
      try {
        const r = await api('POST', '/api/notify', { test: true });
        toast(r.sent ? 'Test ist raus. Gleich sollte es klingeln.' : 'Kein Gerät gefunden. Schalte die Erinnerungen nochmal ein.');
      } catch { toast('Test hat nicht geklappt.'); }
      finally { b.disabled = false; }
    }
  });
})();
