// Wer bekommt wann welche Erinnerung? Reine Logik ohne Datenbank, damit sie testbar bleibt.
// Punkte wie in der App: exakt 4, Tordifferenz 3, Tendenz 2.

const PTS = { exact: 4, diff: 3, tend: 2 };
export function pts(t, m) {
  if (!t || m.hg == null || m.ag == null) return null;
  const [h, a] = t;
  if (h === m.hg && a === m.ag) return PTS.exact;
  if (h - a === m.hg - m.ag) return PTS.diff;
  if (Math.sign(h - a) === Math.sign(m.hg - m.ag)) return PTS.tend;
  return 0;
}

const TZ = 'Europe/Berlin';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });
export const berlinDay = d => dayFmt.format(d);
export const berlinHour = d => +hourFmt.format(d);
const tomorrow = d => berlinDay(new Date(d.getTime() + 24 * 3600e3));
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 131 + c.charCodeAt(0)) >>> 0; return h; };
const pick = (list, seed) => list[hash(seed) % list.length];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// ---------- Sprüche ----------
export const TXT = {
  tagTitle: ['Morgen ist Spieltag ⚽', 'Dein Tippschein ist leer', 'Weckruf vom Platzwart', 'Morgen rollt der Ball'],
  tag: [
    'Morgen rollt der Ball, {name}! {n} {tipps} fehlen noch. Nicht dass du wieder die Bratwurst zahlst.',
    '{name}, der {md}. Spieltag steht vor der Tür und dein Tippschein ist leer wie die Tribüne bei Nieselregen.',
    'Deine Tipps hocken noch in der Kabine, {name}. {n} {spiele} warten auf dich.',
    'Wer nicht tippt, holt die Bratwurst. Morgen geht’s los, {n} {tipps} offen.',
    'Selbst der Linienrichter hat schon getippt, {name}. Du noch nicht.',
    '{n} offene {tipps} für morgen. Der Kreisliga-Gott sieht alles, {name}.',
    'Stollen geputzt, Trikot gewaschen, nur deine Tipps fehlen noch. {n} Stück, {name}.',
    'Morgen ist Spieltag. Tippen dauert kürzer als der Weg zum Bierstand, {name}.',
    'Wie willst du Tipp-König werden, wenn du nicht tippst? {n} {spiele} offen.',
    'Kleiner Reminder aus der Kabine: {n} {tipps} fehlen dir für morgen.'
  ],
  baldTitle: ['Letzter Aufruf!', 'Gleich ist Anpfiff', 'Tick, tack, {name}', 'Tippschluss naht'],
  bald: [
    'Noch {zeit} bis Anpfiff und {n} {spiele} sind nicht getippt. Jetzt oder nie, {name}!',
    'Die Jungs laufen sich schon warm. Du dich hoffentlich auch: {n} {tipps} fehlen.',
    '{name}, der Schiri pfeift gleich an und dein Tippschein ist noch leer.',
    'Bevor du nachher wieder sagst „hab ich vergessen“: {n} {tipps} offen, Anpfiff in {zeit}.',
    'Alle anderen haben einen Vorsprung. Hol ihn dir zurück, {name}: {n} {tipps} fehlen.',
    'Letzte Chance! {n} {spiele} offen, Anpfiff in {zeit}. Daumen raus, tippen.',
    'Der Platzwart kreidet schon die Linien. Und du? {n} {tipps} offen.',
    'In {zeit} ist Anpfiff. Kein Tipp heißt null Punkte, {name}. Auch in der Kreisliga.'
  ],
  fertigTitle: ['Abpfiff! Spieltag {md} ist durch', 'Spieltag {md} ist ausgewertet', 'Die Punkte sind verteilt'],
  sieger: [
    'Spieltagssieger, {name}! {pts} Punkte am {md}. Spieltag. Die nächste Runde geht auf dich 🍺',
    'Du hast den {md}. Spieltag gewonnen, {name}! {pts} Punkte. Lass dich feiern.',
    'Niemand war besser als du: {pts} Punkte am {md}. Spieltag. Weltklasse, {name}!'
  ],
  erster: [
    'Tabellenführer, {name}! Platz 1 nach dem {md}. Spieltag. Die Meute ist dir auf den Fersen.',
    'Ganz oben, {name}! Platz 1. Genieß die Aussicht, solange sie hält.'
  ],
  podest: [
    'Podest! Platz {pos} nach dem {md}. Spieltag. Da geht noch was, {name}.',
    'Platz {pos}, {name}. Fast oben. Schau rein, wer dir noch im Weg steht.'
  ],
  hoch: [
    'Aufsteiger! {d} {plaetze} nach oben, jetzt Platz {pos}. Läuft bei dir, {name}.',
    '{d} {plaetze} gutgemacht, {name}. Platz {pos}. Weiter so!'
  ],
  runter: [
    'Absturz um {d} {plaetze}, {name}. Jetzt Platz {pos}. Kreisliga ist kein Wunschkonzert.',
    'Autsch, {name}: {d} {plaetze} runter auf Platz {pos}. Schau mal, wer dich überholt hat.'
  ],
  letzter: [
    'Rote Laterne, {name}. Platz {pos} von {of}. Immerhin hast du ein Licht dabei.',
    'Letzter Platz, {name}. Von hier aus geht’s nur nach oben. Versprochen.'
  ],
  null: [
    '{pts} Punkte am {md}. Spieltag, {name}. Selbst der Rasenmäher hätte besser getippt.',
    'Null Punkte, {name}. Das war ein Spieltag zum Vergessen. Schau trotzdem rein.'
  ],
  mitte: [
    'Spieltag {md} ist durch. Du hast {pts} Punkte geholt und stehst auf Platz {pos}. Schau, wo die anderen gelandet sind.',
    '{pts} Punkte am {md}. Spieltag, Platz {pos} gesamt. Rein da und nachgucken, {name}!',
    'Abpfiff! Du stehst auf Platz {pos}. Mal schauen, wer heute den Mund zu voll genommen hat.'
  ]
};

export function zeit(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(5, Math.round(min / 5) * 5)} Minuten`;
  const h = Math.ceil(min / 60);
  return (h * 60 - min > 10 ? 'knapp ' : '') + (h === 1 ? '1 Stunde' : `${h} Stunden`);
}

const plural = n => ({ tipps: n === 1 ? 'Tipp' : 'Tipps', spiele: n === 1 ? 'Spiel' : 'Spiele' });

function standings(fixtures, tips, ids, upToMd) {
  const rows = ids.map(p => {
    let s = 0, ex = 0;
    for (const m of fixtures) {
      if (m.md > upToMd || m.st !== 'beendet') continue;
      const v = pts(tips[p]?.[m.id], m);
      if (v != null) { s += v; if (v === 4) ex++; }
    }
    return { p, s, ex };
  });
  rows.sort((a, b) => b.s - a.s || b.ex - a.ex);
  let last = null, pos = 0;
  rows.forEach((r, i) => { if (!last || r.s !== last.s || r.ex !== last.ex) pos = i + 1; r.pos = pos; last = r; });
  return rows;
}

/**
 * @param o.fixtures [{id, md, ko, h, a, hg, ag, st}]
 * @param o.tips {userId: {matchId: [h, a]}}
 * @param o.users [{id, name}] alle Konten
 * @param o.out {userId: true} aus der Wertung genommen
 * @param o.nick {userId: Spitzname}
 * @param o.withSub Set der Nutzer mit mindestens einem Gerät
 * @param o.sent Set "user|kind|ref" schon verschickt
 * @returns [{user, kind, ref, title, body, url, tag}]
 */
export function plan(o) {
  const now = o.now || new Date();
  const H = o.remindHours ?? 3, dayHour = o.dayHour ?? 18;
  const out = o.out || {}, nick = o.nick || {};
  const users = o.users.filter(u => !out[u.id]);
  const name = u => (nick[u.id] || u.name || 'Tipper').split(/\s+/)[0];
  const msgs = [];
  const add = (u, kind, ref, title, body, url) => {
    const key = `${u.id}|${kind}|${ref}`;
    if (o.sent.has(key) || !o.withSub.has(u.id)) return;
    msgs.push({ user: u.id, kind, ref, title, body, url, tag: `${kind}-${ref}` });
  };

  const byMd = new Map();
  for (const f of o.fixtures) { if (!byMd.has(f.md)) byMd.set(f.md, []); byMd.get(f.md).push(f); }
  const ids = [...new Set([...users.map(u => u.id), ...Object.keys(o.tips).filter(p => !out[p])])];

  for (const [md, games] of [...byMd].sort((a, b) => a[0] - b[0])) {
    games.sort((a, b) => new Date(a.ko) - new Date(b.ko));
    const open = games.filter(g => g.st === 'geplant' && new Date(g.ko) > now);

    if (open.length) {
      const first = new Date(open[0].ko);
      const firstDay = berlinDay(first);
      const missing = u => open.filter(g => !o.tips[u.id]?.[g.id]);
      // 1) Am Vorabend des Spieltags (ab 18 Uhr), wenn noch Tipps fehlen
      if (firstDay === tomorrow(now) && berlinHour(now) >= dayHour && first - now > H * 3600e3) {
        for (const u of users) {
          const n = missing(u).length; if (!n) continue;
          const ref = `${md}@${firstDay}`, v = { name: name(u), n, md, ...plural(n) };
          add(u, 'tag', ref, fill(pick(TXT.tagTitle, u.id + ref), v), fill(pick(TXT.tag, ref + u.id), v), './#tippen');
        }
      }
      // 2) Kurz vor Anpfiff (Standard 3 Stunden), wenn für diesen Tag noch Tipps fehlen
      if (first - now <= H * 3600e3) {
        for (const u of users) {
          const n = missing(u).filter(g => berlinDay(new Date(g.ko)) === firstDay).length; if (!n) continue;
          const ref = `${md}@${open[0].ko}`, v = { name: name(u), n, md, zeit: zeit(first - now), ...plural(n) };
          add(u, 'bald', ref, fill(pick(TXT.baldTitle, u.id + ref), v), fill(pick(TXT.bald, ref + u.id), v), './#tippen');
        }
      }
    }

    // 3) Spieltag komplett beendet: Platzierung melden (nur frische Spieltage, max. 7 Tage alt)
    const allDone = games.length && games.every(g => g.st === 'beendet');
    const lastKo = new Date(games[games.length - 1].ko);
    if (allDone && now - lastKo < 7 * 24 * 3600e3) {
      const doneMds = [...byMd.keys()].filter(x => byMd.get(x).every(g => g.st === 'beendet')).sort((a, b) => a - b);
      const prevMd = doneMds[doneMds.indexOf(md) - 1];
      const rows = standings(o.fixtures, o.tips, ids, md);
      const prev = prevMd != null ? standings(o.fixtures, o.tips, ids, prevMd) : null;
      const day = ids.map(p => { let s = 0; for (const g of games) s += pts(o.tips[p]?.[g.id], g) ?? 0; return { p, s }; });
      const top = Math.max(0, ...day.map(x => x.s));
      const of = rows.length, lastPos = Math.max(...rows.map(r => r.pos));
      for (const u of users) {
        const r = rows.find(x => x.p === u.id); if (!r) continue;
        const mine = day.find(x => x.p === u.id)?.s ?? 0;
        const was = prev?.find(x => x.p === u.id)?.pos;
        const d = was ? was - r.pos : 0;
        const ref = String(md);
        const v = { name: name(u), md, pos: r.pos, of, pts: mine, d: Math.abs(d), plaetze: Math.abs(d) === 1 ? 'Platz' : 'Plätze' };
        const list = top > 0 && mine === top ? TXT.sieger
          : r.pos === 1 ? TXT.erster
          : of > 3 && r.pos === lastPos ? TXT.letzter
          : mine === 0 ? TXT.null
          : d >= 2 ? TXT.hoch
          : d <= -2 ? TXT.runter
          : r.pos <= 3 ? TXT.podest
          : TXT.mitte;
        add(u, 'fertig', ref, fill(pick(TXT.fertigTitle, u.id + ref), v), fill(pick(list, ref + u.id), v), './#bericht');
      }
    }
  }
  return msgs;
}
