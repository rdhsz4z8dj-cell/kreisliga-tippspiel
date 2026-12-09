/* Kreisliga-Tippspiel, Website-Version.
   Ersetzt die Claude-Artifact-Schnittstelle (window.claude) durch Supabase:
   Login mit E-Mail und Passwort, Dokumente in der Tabelle "docs", Live-Updates per Realtime.
   Dazu: Push-Benachrichtigungen (PWA) und ein paar Knöpfe für die Spielleitung. */
(() => {
  const C = window.TIPP_CONFIG || {};
  const sb = supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.tippSupabase = sb;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = t => { const e = document.getElementById('toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), Math.max(2200, t.length * 55)); };
  const rerender = () => dispatchEvent(new Event('tipp:render'));

  /* ---------- Anmeldung ---------- */
  let session = null, profile = null, recovering = false;
  let resolveReady; const ready = new Promise(r => (resolveReady = r));
  const loadProfile = async () => {
    const { data } = await sb.from('profiles').select('id,name,is_admin').eq('id', session.user.id).maybeSingle();
    profile = data || { id: session.user.id, name: '', is_admin: false };
  };
  // Supabase empfiehlt, im Callback nichts zu awaiten; deshalb per setTimeout entkoppelt.
  sb.auth.onAuthStateChange((ev, s) => setTimeout(async () => {
    if (ev === 'PASSWORD_RECOVERY') { recovering = true; session = s; showAuth('neu'); return; }
    if (ev === 'SIGNED_OUT') { location.hash = '#home'; location.reload(); return; }
    if (s && !session) { session = s; if (!recovering) { await loadProfile(); hideAuth(); resolveReady(); } }
    else if (s) session = s;
  }, 0));
  sb.auth.getSession().then(({ data }) => { if (!data.session) showAuth('login'); });

  const AUTH_CSS = `
  #auth{position:fixed;inset:0;z-index:90;background:var(--bg);display:grid;place-items:end center;overflow:auto}
  #auth .bg{position:fixed;inset:0 0 auto;height:68vh;background:url(img/team.jpg) 46% 100%/cover}
  #auth .bg::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,29,48,0) 35%,rgba(11,29,48,.35) 70%,var(--bg) 100%)}
  #auth form{position:relative;width:min(560px,100%);padding:0 18px calc(28px + env(safe-area-inset-bottom))}
  #auth h1{font:italic 800 clamp(44px,13vw,64px)/.9 var(--disp);color:#fff;margin:0 0 6px;text-transform:uppercase;letter-spacing:-.01em;text-shadow:0 2px 18px rgba(0,0,0,.35)}
  #auth h1 em{color:var(--lime);font-style:inherit}
  #auth .lead{margin:0 0 4px;color:var(--ink);font-weight:600;line-height:1.35}
  #auth .card{background:#fff;border-radius:22px;padding:18px;box-shadow:var(--sh);display:grid;gap:10px}
  #auth label{display:grid;gap:4px;font-weight:700;font-size:14px;color:var(--mute)}
  #auth input{width:100%;border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;font-size:17px;background:var(--bg);color:var(--ink)}
  #auth input:focus{outline:none;border-color:var(--pu);background:#fff}
  #auth .go{width:100%;justify-content:center;margin-top:4px}
  #auth .links{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:4px}
  #auth .links button{background:none;border:0;padding:6px 0;color:var(--bl);font-weight:700;text-decoration:underline;text-underline-offset:3px}
  #auth .msg{margin:0;font-size:14px;color:var(--mute)}
  #auth .msg.err{color:#c62828;font-weight:700}
  .pushc{position:relative;overflow:hidden;display:grid;grid-template-columns:auto 1fr;gap:4px 14px;align-items:center;background:var(--navy);color:#fff;border-radius:22px;padding:16px 16px 16px 14px;margin-top:14px;box-shadow:var(--sh)}
  .pushc .bell{grid-row:span 2;width:52px;height:52px;border-radius:16px;background:var(--lime);color:var(--limeink);display:grid;place-items:center}
  .pushc .bell svg{width:28px;height:28px}
  .pushc b{font:italic 800 22px/1 var(--disp);text-transform:uppercase}
  .pushc p{margin:0;font-size:14px;line-height:1.35;color:#c9d8e8}
  .pushc .acts{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
  .pushc .x{position:absolute;top:6px;right:6px;background:none;border:0;color:#9fb3c8;font-size:22px;line-height:1;padding:6px 10px}
  .pushc.on{background:#fff;color:var(--ink)}.pushc.on p{color:var(--mute)}
  .mem [data-reset]{order:5}
  .pushc .steps{grid-column:1/-1;margin:8px 0 0;padding-left:20px;font-size:14px;color:#c9d8e8;line-height:1.5}
  `;
  const style = document.createElement('style'); style.textContent = AUTH_CSS; document.head.appendChild(style);

  let authMode = 'login';
  function showAuth(mode, msg = '', err = false) {
    authMode = mode;
    let el = document.getElementById('auth');
    if (!el) { el = document.createElement('div'); el.id = 'auth'; document.body.appendChild(el); }
    document.body.style.overflow = 'hidden';
    const f = {
      login: ['', 'Melde dich an und tipp mit. Wer nicht tippt, holt die Bratwurst.', `<label>E-Mail<input type="email" name="email" autocomplete="email" required></label><label>Passwort<input type="password" name="pw" autocomplete="current-password" required minlength="6"></label>`, 'Anmelden', `<button type="button" data-a="signup">Neu hier? Registrieren</button><button type="button" data-a="forgot">Passwort vergessen</button>`],
      signup: ['', 'Den Team-Code für die Registrierung bekommst du von der Spielleitung.', `<label>Dein Name<input name="name" autocomplete="name" required maxlength="40" placeholder="Vorname Nachname"></label><label>E-Mail<input type="email" name="email" autocomplete="email" required></label><label>Passwort<input type="password" name="pw" autocomplete="new-password" required minlength="6"></label><label>Team-Code<input name="code" autocomplete="off" required autocapitalize="characters"></label>`, 'Registrieren', `<button type="button" data-a="login">Schon dabei? Anmelden</button>`],
      forgot: ['', 'Passiert den Besten. Wir schicken dir einen Link zum Zurücksetzen.', `<label>E-Mail<input type="email" name="email" autocomplete="email" required></label>`, 'Link schicken', `<button type="button" data-a="login">Zurück zur Anmeldung</button>`],
      neu: ['', 'Leg ein neues Passwort fest, dann geht’s weiter.', `<label>Neues Passwort<input type="password" name="pw" autocomplete="new-password" required minlength="6"></label>`, 'Speichern', '']
    }[mode];
    const [a, b] = mode === 'login' ? ['Tipp', 'spiel'] : mode === 'signup' ? ['Neu im', 'Kader'] : mode === 'forgot' ? ['Passwort', 'vergessen'] : ['Neues', 'Passwort'];
    el.innerHTML = `<div class="bg"></div><form novalidate><h1>${a}<br><em>${b}</em></h1><div class="card"><p class="lead">${esc(f[1])}</p>${f[2]}${msg ? `<p class="msg ${err ? 'err' : ''}" role="status">${esc(msg)}</p>` : ''}<button class="btn lime go" type="submit">${f[3]}</button>${f[4] ? `<div class="links">${f[4]}</div>` : ''}</div></form>`;
    el.querySelector('input')?.focus();
  }
  function hideAuth() { document.getElementById('auth')?.remove(); document.body.style.overflow = ''; }
  const authErr = e => {
    const m = String(e?.message || e || '');
    if (/Invalid login/i.test(m)) return 'E-Mail oder Passwort stimmt nicht.';
    if (/Team-Code|Database error saving new user/i.test(m)) return 'Der Team-Code stimmt nicht. Frag die Spielleitung.';
    if (/already registered/i.test(m)) return 'Diese E-Mail ist schon registriert. Melde dich an.';
    if (/Email not confirmed/i.test(m)) return 'Bitte bestätige zuerst deine E-Mail (Link im Postfach).';
    if (/rate limit/i.test(m)) return 'Zu viele Versuche. Bitte kurz warten.';
    if (/Password should/i.test(m)) return 'Das Passwort braucht mindestens 6 Zeichen.';
    return 'Hat nicht geklappt: ' + m;
  };
  document.addEventListener('click', e => { const b = e.target.closest('#auth [data-a]'); if (b) showAuth(b.dataset.a); });
  document.addEventListener('submit', async e => {
    if (!e.target.closest('#auth')) return;
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target)), btn = e.target.querySelector('.go');
    btn.disabled = true;
    try {
      if (authMode === 'login') {
        const { error } = await sb.auth.signInWithPassword({ email: fd.email.trim(), password: fd.pw }); if (error) throw error;
      } else if (authMode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email: fd.email.trim(), password: fd.pw, options: { data: { name: fd.name.trim(), code: fd.code.trim() }, emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) return showAuth('login', 'Fast geschafft: Bestätige deine E-Mail über den Link im Postfach, dann kannst du dich anmelden.');
      } else if (authMode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(fd.email.trim(), { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        return showAuth('login', 'Link ist unterwegs. Schau in dein Postfach (auch im Spam).');
      } else if (authMode === 'neu') {
        const { error } = await sb.auth.updateUser({ password: fd.pw }); if (error) throw error;
        recovering = false; await loadProfile(); hideAuth(); resolveReady(); toast('Neues Passwort gespeichert');
      }
    } catch (err) { showAuth(authMode, authErr(err), true); }
    finally { btn.disabled = false; }
  });

  /* ---------- Datenbank wie im Artifact: collection/doc/onSnapshot/set/update ---------- */
  const cache = new Map(), subs = new Set();
  let loaded = null;
  const snapDoc = path => ({ id: path.split('/')[1], exists: cache.has(path), data: () => cache.get(path) });
  const emit = () => { for (const s of subs) fire(s); };
  function fire(s) {
    try {
      if (s.coll) s.cb({ docs: [...cache.keys()].filter(p => p.startsWith(s.coll + '/')).map(snapDoc) });
      else s.cb(snapDoc(s.path));
    } catch (e) { console.error(e); }
  }
  async function loadAll() {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('docs').select('path,data').range(from, from + 999);
      if (error) throw error;
      all.push(...data); if (data.length < 1000) break;
    }
    cache.clear(); for (const d of all) cache.set(d.path, d.data); emit();
  }
  function start() {
    if (loaded) return loaded;
    loaded = loadAll().catch(e => console.error(e));
    sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
      if (p.eventType === 'DELETE') cache.delete(p.old.path); else cache.set(p.new.path, p.new.data);
      emit();
    }).subscribe();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadAll().catch(() => {}); });
    return loaded;
  }
  const write = async (path, data) => {
    const { error } = await sb.from('docs').upsert({ path, data }); if (error) throw error;
    cache.set(path, data); emit();
  };
  const merge = async (path, patch) => {
    const { error } = await sb.rpc('doc_merge', { p: path, patch }); if (error) throw error;
    cache.set(path, { ...(cache.get(path) || {}), ...patch }); emit();
  };
  const docRef = path => ({
    set: d => write(path, d), update: d => merge(path, d),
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
    id: async () => session.user.id,
    canEdit: async () => !!profile?.is_admin,
    isOwner: async () => !!profile?.is_admin,
    async profiles(ids) {
      const { data } = await sb.from('profiles').select('id,name').in('id', ids.filter(Boolean));
      return Object.fromEntries((data || []).map(p => [p.id, { name: p.name }]));
    }
  };
  window.claude = { use: async kind => { await ready; return kind === 'db' ? db : kind === 'user' ? user : null; } };

  /* ---------- Push-Benachrichtigungen ---------- */
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let pushState = 'unbekannt';
  const swReg = 'serviceWorker' in navigator ? navigator.serviceWorker.register('sw.js').catch(e => { console.error(e); return null; }) : Promise.resolve(null);
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  async function refreshPush() {
    if (!canPush) pushState = isIOS && !standalone ? 'installieren' : 'geht-nicht';
    else if (Notification.permission === 'denied') pushState = 'blockiert';
    else {
      const reg = await swReg, sub = await reg?.pushManager.getSubscription();
      pushState = sub && Notification.permission === 'granted' ? 'an' : 'aus';
      if (sub && session) sb.from('push_subs').upsert({ endpoint: sub.endpoint, user_id: session.user.id, sub: sub.toJSON() }).then(() => {});
    }
    rerender();
  }
  async function enablePush() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { await refreshPush(); return toast('Ohne Erlaubnis keine Erinnerungen. Du kannst es später nochmal probieren.'); }
      const reg = await swReg; if (!reg) throw new Error('Service Worker fehlt');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(C.vapidPublicKey) });
      const { error } = await sb.from('push_subs').upsert({ endpoint: sub.endpoint, user_id: session.user.id, sub: sub.toJSON() });
      if (error) throw error;
      toast('Erinnerungen sind an. Ab jetzt verpasst du keinen Spieltag mehr.');
    } catch (e) { console.error(e); toast('Hat nicht geklappt: ' + (e.message || e)); }
    refreshPush();
  }
  async function disablePush() {
    const reg = await swReg, sub = await reg?.pushManager.getSubscription();
    if (sub) { await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    toast('Erinnerungen sind aus.'); refreshPush();
  }
  ready.then(refreshPush);

  const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  const WHAT = 'Am Abend vor dem Spieltag und 3 Stunden vor Anpfiff, wenn dir noch Tipps fehlen. Und sobald der Spieltag ausgewertet ist.';
  function pushCard(where) {
    const dismissed = localStorage.getItem('tipp-push-x') === '1';
    if (where === 'home' && (pushState === 'an' || pushState === 'unbekannt' || pushState === 'geht-nicht' || dismissed)) return '';
    const x = where === 'home' ? '<button class="x" data-push="x" aria-label="Ausblenden">×</button>' : '';
    if (pushState === 'installieren') return `<div class="pushc">${x}<span class="bell">${BELL}</span><b>Erinnerungen holen</b><p>Auf dem iPhone geht das nur, wenn die App auf dem Home-Bildschirm liegt:</p><ol class="steps"><li>Unten in Safari auf Teilen tippen</li><li>„Zum Home-Bildschirm“ wählen</li><li>App von dort öffnen und hier einschalten</li></ol></div>`;
    if (pushState === 'blockiert') return `<div class="pushc">${x}<span class="bell">${BELL}</span><b>Erinnerungen blockiert</b><p>Du hast Mitteilungen für diese App abgelehnt. Erlaube sie in den Einstellungen deines Handys, dann klappt’s.</p></div>`;
    if (pushState === 'geht-nicht') return `<div class="pushc on"><span class="bell">${BELL}</span><b>Erinnerungen</b><p>Dieser Browser kann leider keine Mitteilungen. Probier Chrome oder auf dem iPhone die App vom Home-Bildschirm.</p></div>`;
    if (pushState === 'an') return `<div class="pushc on"><span class="bell">${BELL}</span><b>Erinnerungen an</b><p>${WHAT}</p><div class="acts"><button class="btn sm ghost" data-push="test">Test schicken</button><button class="btn sm ghost" data-push="aus">Ausschalten</button></div></div>`;
    return `<div class="pushc">${x}<span class="bell">${BELL}</span><b>Nie mehr vergessen</b><p>${WHAT}</p><div class="acts"><button class="btn sm lime" data-push="an">Erinnerungen einschalten</button></div></div>`;
  }

  let invite = null;
  window.tippWeb = {
    homeCard: () => pushCard('home'),
    profileCard: () => `<div class="sh"><h2>Einstellungen</h2></div>${pushCard('profil')}<div class="row" style="margin-top:12px;justify-content:center"><button class="btn sm ghost" data-push="logout">Abmelden</button></div>`,
    membersNote() {
      if (invite === null && profile?.is_admin) { invite = ''; sb.rpc('get_invite_code').then(({ data }) => { invite = data || ''; rerender(); }); }
      return `<div class="banner"><svg class="i" aria-hidden="true"><use href="#i-lock"/></svg><div>Neue Mitspieler registrieren sich selbst mit dem Team-Code${invite ? ` <b>${esc(invite)}</b>` : ''}. Passwort vergessen? Das kann jeder auf der Anmeldeseite selbst zurücksetzen, oder du schickst hier eine Reset-Mail. Spitznamen und „aus der Wertung nehmen“ gehen wie gewohnt.</div></div>`;
    },
    memberBtn: id => profile?.is_admin && id !== session?.user.id ? `<button class="btn sm ghost" data-reset="${esc(id)}">Reset-Mail</button>` : '',
    afterClose: () => { sb.functions.invoke('notify', { body: {} }).catch(() => {}); }
  };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-push],[data-reset]'); if (!b) return;
    const a = b.dataset.push;
    if (a === 'x') { localStorage.setItem('tipp-push-x', '1'); toast('Okay. Im Profil kannst du sie jederzeit einschalten.'); return rerender(); }
    if (a === 'an') return enablePush();
    if (a === 'aus') return disablePush();
    if (a === 'logout') { await disablePush().catch(() => {}); return sb.auth.signOut(); }
    if (a === 'test') {
      b.disabled = true;
      const { data, error } = await sb.functions.invoke('notify', { body: { test: true } });
      b.disabled = false;
      return toast(error ? 'Test hat nicht geklappt.' : data?.sent ? 'Test ist raus. Gleich sollte es klingeln.' : 'Kein Gerät gefunden. Schalte die Erinnerungen nochmal ein.');
    }
    if (b.dataset.reset) {
      b.disabled = true;
      const { data, error } = await sb.functions.invoke('member-reset', { body: { id: b.dataset.reset, redirectTo: location.origin + location.pathname } });
      b.disabled = false;
      toast(error ? 'Reset-Mail hat nicht geklappt.' : `Reset-Mail ist raus an ${data?.to || 'den Mitspieler'}.`);
    }
  });
})();
