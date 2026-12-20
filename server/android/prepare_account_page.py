"""Static entry point for account requests. Builds locally, never uploads to a site."""
from pathlib import Path
import sys

source,destination=map(Path,sys.argv[1:])
destination.mkdir(parents=True,exist_ok=False)
for name in ['community-config.mjs','community-api.mjs','community-ui.mjs','index.html','community.css']:
    body=(source/name).read_text(encoding='utf8')
    assert 'sb_secret_' not in body and 'service_role' not in body
    if name=='community-config.mjs':
        assert 'sb_publishable_' in body and 'https://fsktclgccjayztlmorwy.supabase.co' in body
    if name=='index.html':
        assert 'connect-src https://fsktclgccjayztlmorwy.supabase.co;' in body
        body=body.replace('<title>TURÂTH · Cercle des savants</title>','<title>TURÂTH · Suppression du compte</title>')
        assert 'Suppression du compte' in body
    if name=='community-ui.mjs':
        assert body.endswith(';start();\n')
        body=body[:-len('start();\n')]+"login('manage');\n"
    (destination/name).write_text(body,encoding='utf8')
print('PASS standalone account entry, fixed endpoint and public configuration only')
