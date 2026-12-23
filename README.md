# Kreisliga-Tippspiel

Tippspiel für die Kreisliga A Nahe (TSV Sotzweiler-Bergweiler) als Handy-App (PWA), läuft auf TSV Cloud:
https://kreisliga-tippspiel.tsv.gigges.de

- `site/`: die PWA (statisch, wird vom Server ausgeliefert)
- `server/`: Node-Server: API unter `/api/`, Datenbank-Migrationen und Startdaten (`server/migrations/`), Erinnerungen per Web-Push (Timer alle 15 Minuten)
- `artifact/`: Quelle der App (Claude-Artifact-Version); `python3 tools/build.py artifact/index.html` baut daraus `site/index.html`
- Anmeldung macht TSV Cloud (jeder Mitspieler braucht eine Einladung ins TSV-Portal); Spielleitung über `ADMIN_EMAILS` beim Deploy
- Deploy: `docker build --platform linux/amd64 -t registry.tsv.gigges.de/kreisliga-tippspiel/web:<tag> .`, pushen, per TSV-Cloud-MCP `deploy_app`
- Test lokal: `tools/smoke-test.mjs` (nur gegen eine Testdatenbank)

## Updates: erst test, dann live

| Branch | App in der TSV Cloud | Deploy-Werte (`values.env`) |
|---|---|---|
| `test` | https://kreisliga-tippspiel-test.tsv.gigges.de (eigene Datenbank) | `APP_STAGE=test`, `APP_URL=https://kreisliga-tippspiel-test.tsv.gigges.de` |
| `main` | https://kreisliga-tippspiel.tsv.gigges.de | `ADMIN_EMAILS` wie beim letzten Deploy |

1. Änderung auf `test` committen, Image mit dem Commit als Tag bauen und als `kreisliga-tippspiel-test` deployen.
2. Am Handy ausprobieren (oben steht „Testversion“).
3. Erst nach Freigabe `test` nach `main` mergen und von dort als `kreisliga-tippspiel` deployen.

Datenbank-Änderungen immer als neue Datei in `server/migrations/` anlegen, bestehende nicht ändern: Sie laufen beim Start genau einmal.

## Ergebnisse per Link vorausfüllen

`/?ergebnisse=<Spiel-id>_<Heimtore>-<Gasttore>,<Spiel-id>_...` öffnet für die Spielleitung eine Liste mit den Ergebnissen und einem Knopf zum Speichern. Die Spiel-id ist der Teil hinter `fixtures/` in der Datenbank, z. B. `md18-sc-falscheid-2-tsv-sotzweiler-bergweiler`. Der Link selbst speichert nichts. Ausgefallene Spiele einfach weglassen, Nachholspiele aus anderen Spieltagen können mit in denselben Link.
