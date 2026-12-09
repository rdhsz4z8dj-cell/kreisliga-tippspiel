# Kreisliga-Tippspiel

Tippspiel für die Kreisliga A Nahe (TSV Sotzweiler-Bergweiler) als Handy-App (PWA).

- `site/`: die Website, statisch, z. B. für Netlify
- `supabase/`: Datenbank, Rechte, Erinnerungs-Funktionen, Zeitsteuerung
- `artifact/`: Quelle der App (Claude-Artifact-Version); `python3 tools/build.py artifact/index.html` baut daraus `site/index.html`
- Einrichtung: siehe [ANLEITUNG.md](ANLEITUNG.md)
