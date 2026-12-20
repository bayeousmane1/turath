"""Run the same mobile DOM recipe against the exact APK community assets.
All Supabase requests are intercepted by Playwright; no account or live message is used.
"""
from pathlib import Path
import tempfile, shutil, runpy, sys
assets=Path(sys.argv[1]).resolve()
source=Path(__file__).resolve().parents[1]/'client/browser_test.py'
with tempfile.TemporaryDirectory() as td:
    dest=Path(td)
    for n in ('index.html','community.css','community-api.mjs','community-ui.mjs','community-config.mjs','wird-file.mjs'):
        shutil.copyfile(assets/n,dest/n)
    s=source.read_text().replace('testproject.supabase.co','fsktclgccjayztlmorwy.supabase.co')
    lines=s.splitlines()
    drops=('page.get_by_label(\'URL du projet Supabase\')','page.get_by_label(\'Clé publiable sb_publishable_…\')',"page.get_by_role('button',name='Continuer').click()")
    removed=[line for line in lines if any(d in line for d in drops)]
    assert len(removed)==3,removed
    lines=[line for line in lines if not any(d in line for d in drops)]
    # Guard all network except localhost and the mocked API.
    s='\n'.join(lines)+'\n'
    s=s.replace("page.route('https://fsktclgccjayztlmorwy.supabase.co/**',handle)","page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else handle(route) if route.request.url.startswith('https://fsktclgccjayztlmorwy.supabase.co/') else route.abort())")
    script=dest/'browser_test.py';script.write_text(s)
    runpy.run_path(str(script),run_name='__main__')
