"""Migrate and test an isolated Supabase CLI database in GitHub Actions only.

    check_schema.py            the schema of the first journeys, from an empty database
    check_schema.py tawfeex    what production has on top of it, then Tawfeex, on the same database
    check_schema.py exemples   the example accounts, twice, with the real secret store and the real tables of the sign-in service
    check_schema.py equipe ID  one confirmed account joins the team of this throwaway database
    check_schema.py controles  every module's own checks, once the journeys are over and everyone has left
"""
from pathlib import Path
import re
import subprocess
import sys
import tomllib

config=tomllib.loads(Path('supabase/config.toml').read_text())
project=config['project_id']
assert re.fullmatch('[a-zA-Z0-9_-]+',project)
assert not Path('supabase/.temp/project-ref').exists()
assert config['api']['port']==54321 and config['db']['port']==54322
db='supabase_db_'+project
# No database URL, password or service key from the runner or the application.
def run(sql):
    subprocess.run(['docker','exec','-i',db,'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],
                    input=sql,text=True,check=True)
root=Path('../sql')
def lire(name):return (root/(name+'.sql')).read_text()
if sys.argv[1:]==['tawfeex']:
    for name in ['open','reviews','ask','garde','wird-catalog']:run(lire('community-'+name))
    # Installé deux fois, annulé, remis : comme en ligne, sous le compte d'administration ordinaire de l'hébergeur.
    for name in ['tawfeex','tawfeex','tawfeex-revert','tawfeex']:run(lire('community-'+name))
    run("notify pgrst, 'reload schema';")
    print('PASS Tawfeex on the hosted PostgreSQL: installed twice, rolled back and restored',flush=True)
    sys.exit()
if sys.argv[1:]==['exemples']:
    for _ in range(2):run(lire('community-tawfeex-exemples'))
    print('PASS example accounts on the hosted PostgreSQL: installed twice',flush=True)
    sys.exit()
if sys.argv[1:2]==['equipe']:
    qui,=sys.argv[2:]
    assert re.fullmatch('[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}',qui)
    run(f"insert into turath_private.staff_roles(user_id,role) select id,'admin' from auth.users where id='{qui}' and email_confirmed_at is not null;")
    sys.exit()
if sys.argv[1:]==['controles']:
    # Retirés d'abord : les autres modules se contrôlent comme si les exemples n'avaient jamais existé.
    run(lire('community-tawfeex-exemples-revert'))
    # Les contrôles comptent des fils entiers : ils veulent une base sans personne. Celle-ci naît et disparaît avec l'essai, et le leur dit.
    run("""begin;
set local storage.allow_delete_query='true';
delete from storage.objects where bucket_id='tawfeex';
delete from turath_private.market_orders;
delete from turath_private.market_posts;
delete from auth.users;
commit;""")
    for name in ['tawfeex','market','forum','open','reviews','ask','garde']:run("set turath.essai='oui';\n"+lire('check-'+name))
    print('PASS every rule of Tawfeex on the hosted PostgreSQL, and the earlier modules unchanged beside it',flush=True)
    run(lire('community-tawfeex-exemples'))
    run("set turath.essai='oui';\n"+lire('check-tawfeex-exemples'))
    run(lire('community-tawfeex-exemples-revert'))
    print('PASS every rule of the example accounts on the hosted PostgreSQL, then removed',flush=True)
    sys.exit()
migrations=['foundation','moderation-search','invitations-rich-chat','admin-console','account-requests','fonds','market','forum','practice']
# The restricted admin-only deployment and the delegated pilot are alternatives.
# Validate the complete restricted configuration first, then roll it all back.
core=[name for name in migrations if name!='fonds']+['admin-books']
books_test=(root/'check-admin-books.sql').read_text()
assert books_test.count('begin;')==1 and books_test.strip().endswith('rollback;')
run('begin;\n'+'\n'.join((root/('community-'+name+'.sql')).read_text() for name in core)
    +'\n'+books_test.replace('begin;','',1))
print('PASS admin book imports, independent decisions, private withdrawal and MFA on the restricted schema',flush=True)
run('begin;\n'+'\n'.join((root/('community-'+name+'.sql')).read_text() for name in migrations)+
    "\nnotify pgrst, 'reload schema';\ncommit;")
print('PASS community schema from an empty local database',flush=True)
run("""
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002');
"""+(root/'check-account-requests.sql').read_text()+"""
insert into turath_private.staff_roles(user_id,role) values ('00000000-0000-4000-8000-000000000002','admin');
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1","is_anonymous":false}';
do $checks$
begin
  if exists(select from public.account_removal_requests) then raise exception 'admin missing MFA';end if;
end
$checks$;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2","is_anonymous":false}';
do $checks$
begin
  update public.account_removal_requests set status='reviewing' where status='pending';
  if not found then raise exception 'MFA review not available';end if;
end
$checks$;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1","is_anonymous":false}';
do $checks$
begin
  delete from public.account_removal_requests;
  if found then raise exception 'race after review started';end if;
end
$checks$;
rollback;
""")
print('PASS moderator with MFA, concurrent withdrawal and rollback',flush=True)
run((root/'check-fonds.sql').read_text())
print('PASS private submissions, provenance, atomicity, MFA, independent review, withdrawal and audit',flush=True)
print('PASS reviewer scope, independent decisions, later submissions, private evidence, MFA, audit, revocation and expiry',flush=True)
run((root/'check-market.sql').read_text())
print('PASS confirmed accounts, isolation, private media, moderation, margin, stock, receipt and suspension',flush=True)

run((root/'check-forum.sql').read_text())
print('PASS public answers, blocking, follow feed, moderation, automatic margin and price confirmation',flush=True)
run((root/'check-practice.sql').read_text())
print('PASS opt-in, anonymous projection, revocation, progress isolation, stale devices and erasure',flush=True)
