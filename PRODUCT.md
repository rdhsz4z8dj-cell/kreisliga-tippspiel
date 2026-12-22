# Kreisliga-Tippspiel

Web-App für eine Amateurmannschaft: Mitspieler tippen die Spiele ihrer eigenen Kreisliga.

- Nutzer: Spieler, Trainer, Umfeld einer Kreisliga-Mannschaft; meist am Handy, oft draußen am Sportplatz.
- Kernabläufe: Spieltag tippen (Sperre ab Anpfiff), Rangliste, Spieltagsbericht (wer hat was getippt, Tippkönig, Kopiertext für die WhatsApp-Gruppe), Ligatabelle, Spielleitung (Ergebnisse live/Ende, Spielplan-Import).
- Punkte: exakt 4, Tordifferenz 3, Tendenz 2.
- Datenquellen: FuPa (inoffizielle API) und fussball.de (keine API, nur Widgets). Bis auf Weiteres Import per Zeile "Spieltag;Datum;Uhrzeit;Heim;Gast" und Ergebnis-Eingabe durch die Spielleitung.
- Mannschaft: TSV Sotzweiler-Bergweiler, Kreisliga A Nahe (Kreis Nordsaar, Saarland), Saison 2026/27. Rückrunde ab Spieltag 17 (Nachholspiele 24.02.2027) bis 30 (23.05.2027). Spiele gegen die zurückgezogene SG Bliesen-Winterbach 2 sind nicht im Tippspiel.
- Design (Stand 22.12.2026, Pascals Wünsche): hell und dunkel (Einstellungen: Hell, Dunkel, Automatisch), Farben immer über die Variablen in `:root`. Abstände 4/8/12/16/24/32: Rand und Karten innen 16, zwischen Karten 12, vor Überschriften 32. Profil und Einstellungen über das Bild oben rechts. Vereinsfarben Blau #1557c0 und Türkis #18b2cc, Navy #0b2a4f, Himmelblau. Mannschaftsfoto (Pyro, blauer und weißer Rauch) als Kopf von Tippen und Bericht. Rauchschwaden (img/smoke.svg, img/wisp.svg) als roter Faden: hinter dem Fotokopf, im Tippkönig, beim Ranglistenersten, in leeren Zuständen. Runde weiße Karten, Wappen-Kreise mit Initialen, Tab-Leiste unten, Schrift Urbanist.
