"""Erzeugt supabase/seed.sql aus dem echten Spielplan (seed.json der App)."""
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src))
q = lambda s: "'" + s.replace("'", "''") + "'"
rows = [f"({q('fixtures/' + f['id'])}, {q(json.dumps({k: v for k, v in f.items() if k != 'id'}, ensure_ascii=False))}::jsonb)" for f in d['fx']]
meta = {'name': d['meta']['name'], 'team': d['meta']['team'], 'base': d['meta'].get('base') or d['meta'].get('baseReal') or []}
rows.append(f"('meta/liga', {q(json.dumps(meta, ensure_ascii=False))}::jsonb)")
rows.append("('meta/members', '{\"nick\":{},\"out\":{}}'::jsonb)")
open(dst, 'w').write("-- Echter Spielplan Rückrunde und Tabelle als Startwert (nach schema.sql ausführen)\ninsert into public.docs(path, data) values\n" + ",\n".join(rows) + "\non conflict (path) do nothing;\n")
print(len(d['fx']), 'Spiele')
