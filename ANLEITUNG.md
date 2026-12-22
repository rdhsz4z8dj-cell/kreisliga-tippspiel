> **Veraltet:** Diese Anleitung beschreibt die frühere Version mit Supabase und Netlify. Die App läuft jetzt auf TSV Cloud, siehe [README.md](README.md).

# Kreisliga-Tippspiel als eigene Website (PWA)

Die App aus dem Claude-Artifact läuft hier als eigene Website.

- **Daten und Login:** Supabase, kostenlos. Login mit E-Mail und Passwort, Passwort zurücksetzen per Mail.
- **Erinnerungen:** Push-Benachrichtigungen aufs Handy.
- **Installieren:** Die App lässt sich wie eine normale App auf den Home-Bildschirm legen.

## Was drin ist

| Ordner/Datei | Inhalt |
|---|---|
| `site/` | Die Website. Kommt so, wie sie ist, auf Netlify, Vercel o. Ä. |
| `site/config.js` | Supabase-Adresse, Anon-Key und der öffentliche VAPID-Schlüssel |
| `site/backend.js` | Login, Datenbank-Anbindung, Push-Schalter, Reset-Mail für die Spielleitung |
| `site/sw.js`, `site/manifest.webmanifest`, `site/icons/` | Das, was die Website zur PWA macht |
| `supabase/schema.sql` | Tabellen, Rechte und Tipp-Sperre nach Anpfiff |
| `supabase/seed.sql` | Echter Spielplan der Rückrunde (Spieltage 17 bis 30) und die Tabelle als Startwert |
| `supabase/functions/notify/` | Verschickt die Erinnerungen, mit Sprüchen |
| `supabase/functions/member-reset/` | Reset-Mail, die die Spielleitung für einen Mitspieler auslösen kann |
| `supabase/cron.sql` | Startet `notify` alle 15 Minuten |
| `tools/build.py` | Baut `site/index.html` aus der Artifact-Version neu |

## Die drei Erinnerungen

1. **Vorabend:** Am Abend vor dem Spieltag ab 18 Uhr, an alle, denen noch Tipps fehlen.
2. **Kurz vor Anpfiff:** 3 Stunden vor dem ersten Spiel des Tages, an alle, denen für diesen Tag noch Tipps fehlen.
3. **Spieltag ausgewertet:** Sobald alle Spiele eines Spieltags beendet sind, bekommt jeder seine Platzierung mit passendem Spruch. Sprüche gibt es für:
   - Spieltagssieger
   - Tabellenführer
   - Podest
   - Aufsteiger
   - Absturz
   - Rote Laterne
   - null Punkte
   - Mittelfeld

   Der „Spieltag abschließen“-Knopf in der Leitung löst diese Erinnerung sofort aus.

**Einstellen:** Die Zeiten stehen in der Tabelle `app_config` (`remind_hours`, `day_hour`).

**Doppelte Erinnerungen:** Jede Erinnerung geht pro Person nur einmal raus. Dafür sorgt die Tabelle `push_log`.

## Einrichten

1. **Supabase-Projekt anlegen** auf supabase.com, Region Frankfurt.
2. **Datenbank:** Im SQL-Editor nacheinander `schema.sql` und `seed.sql` ausführen.
   - Danach den Team-Code ändern: `update app_config set value='EUERCODE' where key='invite_code';`
3. **Schlüssel für Push erzeugen:** `npx web-push generate-vapid-keys`. Claude kann das auch übernehmen. Dann im SQL-Editor:
   ```sql
   insert into app_config(key, value) values
     ('vapid_public_key', '...'), ('vapid_private_key', '...'),
     ('vapid_subject', 'mailto:deine@mail.de'), ('cron_secret', 'irgendein-langes-zufallswort')
   on conflict (key) do update set value = excluded.value;
   ```
4. **Funktionen hochladen** (Supabase-CLI):
   ```
   supabase functions deploy notify --no-verify-jwt
   supabase functions deploy member-reset --no-verify-jwt
   ```
5. **Zeitsteuerung:**
   - Unter Database > Extensions `pg_cron` und `pg_net` einschalten.
   - In `cron.sql` die Projekt-Ref und das `cron_secret` eintragen.
   - `cron.sql` ausführen.
6. **Website:**
   - In `site/config.js` die Supabase-URL, den Anon-Key und den öffentlichen VAPID-Schlüssel eintragen.
   - Den Ordner `site/` auf Netlify hochladen (Drag and Drop reicht).
7. **Login-Links:**
   - In Supabase unter Authentication > URL Configuration die Netlify-Adresse als Site URL und als Redirect URL eintragen.
   - Optional: Unter Authentication > Emails die Texte auf Deutsch umstellen.
8. **Spielleitung:** Wer sich als Erstes registriert, wird automatisch Spielleitung. Also zuerst selbst registrieren.

## Handys

**Android (Chrome):** Seite öffnen, Menü, „App installieren“ wählen und im Profil oder auf Home „Erinnerungen einschalten“ tippen.

**iPhone (ab iOS 16.4):**
1. Seite in Safari öffnen.
2. Teilen tippen, dann „Zum Home-Bildschirm“.
3. Die App **vom Home-Bildschirm** starten und dort „Erinnerungen einschalten“ tippen.

Im normalen Safari-Tab gibt es auf dem iPhone keine Push-Mitteilungen. Die App zeigt das selbst an.

## App-Änderungen übernehmen

Die App wird weiter in `index.html` der Artifact-Version gepflegt. Danach mit `python3 tools/build.py <pfad>/index.html` die Website neu bauen. Die Website-Teile hängen nur an `window.tippWeb` und `window.claude`. Im Artifact bleiben sie unsichtbar.
