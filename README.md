# Kreisliga-Tippspiel

Tippspiel für die Kreisliga A Nahe (TSV Sotzweiler-Bergweiler) als Handy-App (PWA), läuft auf TSV Cloud:
https://kreisliga-tippspiel.tsv.gigges.de

- `site/`: die PWA (statisch, wird vom Server ausgeliefert)
- `server/`: Node-Server: API unter `/api/`, Datenbank-Migrationen und Startdaten (`server/migrations/`), Erinnerungen per Web-Push (Timer alle 15 Minuten)
- `artifact/`: Quelle der App (Claude-Artifact-Version); `python3 tools/build.py artifact/index.html` baut daraus `site/index.html`
- Anmeldung macht TSV Cloud (jeder Mitspieler braucht eine Einladung ins TSV-Portal); Spielleitung über `ADMIN_EMAILS` beim Deploy
- Deploy: `docker build --platform linux/amd64 -t registry.tsv.gigges.de/kreisliga-tippspiel/web:<tag> .`, pushen, per TSV-Cloud-MCP `deploy_app`
- Test lokal: `tools/smoke-test.mjs` (nur gegen eine Testdatenbank)
