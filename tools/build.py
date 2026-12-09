"""Baut site/index.html aus der App-Datei der Artifact-Version.
Aufruf: python3 tools/build.py <pfad/zur/app/index.html>"""
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text()
head = '''<meta name="theme-color" content="#1557c0">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Tippspiel">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">'''
src = re.sub(r'<meta name="claude:search"[^>]*>\n', '', src)
src = src.replace('</title>\n', '</title>\n' + head + '\n', 1)
marker = '<script>\n{'
assert src.count(marker) == 1, 'App-Skript nicht gefunden'
src = src.replace(marker, '<script src="config.js"></script>\n<script src="supabase.js"></script>\n<script src="backend.js"></script>\n' + marker)
src = src.replace('width=device-width, initial-scale=1"', 'width=device-width, initial-scale=1, viewport-fit=cover"', 1)
out = pathlib.Path(__file__).resolve().parent.parent / 'site' / 'index.html'
out.write_text(src)
print('geschrieben:', out)
