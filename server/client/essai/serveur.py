"""Un serveur d'essai pour Tawfeex : les vraies fonctions SQL sur une base PostgreSQL locale, derrière les mêmes adresses que Supabase.
Comptes, lectures, écritures et fichiers passent par les vrais droits de la base. Jamais la base en ligne.

    TAWFEEX_PG=postgres://essai:essai@127.0.0.1:5432/postgres python3 serveur.py [port]
"""
import json, os, re, subprocess, sys, threading, uuid
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, parse_qsl, unquote

SQL = Path(__file__).resolve().parents[2] / 'sql'
MODULES = 'foundation moderation-search invitations-rich-chat admin-console account-requests market forum practice open reviews ask garde'.split()
JETON = re.compile(r'essai-([0-9a-f-]{36})-(aal[12])$')
HTTP = {'42501': 403, '23505': 409, '42883': 404, '23503': 409, '40001': 500}
q = lambda v: 'null' if v is None else "'" + (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)).replace("'", "''") + "'"
nom = lambda s: '"' + re.fullmatch(r'[a-z_]+', s).group() + '"'


class Erreur(Exception):
    def __init__(self, code, message):
        super().__init__(message); self.code, self.message = code, message


class Serveur:
    def __init__(self, pg, base='tawfeex_ecrans'):
        if not re.search(r'127\.0\.0\.1|localhost', pg): raise SystemExit('Base locale seulement.')
        self.racine, self.base, self.nom = pg, pg.rsplit('/', 1)[0] + '/' + base, base
        self.fichiers, self.comptes, self.signatures, self.appels = {}, {}, {}, []
        self.lent = 0          # secondes ajoutées à chaque réponse
        self.panne = None      # une fonction (méthode, chemin) → code HTTP, pour essayer les coupures
        self.http = None

    # ---- La base ----
    def psql(self, sql, base=None):
        r = subprocess.run(['psql', base or self.base, '-XqAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-f', '-'], input=sql, capture_output=True, text=True,
                           env={**os.environ, 'PGOPTIONS': '-c client_min_messages=error'})
        if r.returncode:
            m = re.search(r'(?:ERROR|ERREUR)\s*:\s+([0-9A-Z]{5}): (.*)', r.stderr)
            raise Erreur(m.group(1), m.group(2)) if m else RuntimeError(r.stderr[:900])
        return r.stdout.strip()

    def installer(self, neuf=True):
        if neuf:
            for s in (f'drop database if exists {self.nom} with (force)', f'create database {self.nom}'): self.psql(s, self.racine)
            for f in ['essai/hebergeur.sql', *[f'community-{m}.sql' for m in MODULES], 'community-tawfeex.sql']: self.psql((SQL / f).read_text())
        return self

    def comme(self, sql, qui=None, aal='aal1'):
        """Exécute une requête avec les droits d'une personne connectée, ou d'un visiteur."""
        role = 'authenticated' if qui else 'anon'
        jeton = json.dumps({'role': role, 'aal': aal, **({'sub': qui} if qui else {})})
        entetes = json.dumps({'cf-connecting-ip': '203.0.113.7'})
        t = self.psql(f"begin;\nselect set_config('request.jwt.claims',{q(jeton)},true),set_config('request.headers',{q(entetes)},true) \\g /dev/null\nset local role {role};\n{sql};\ncommit;")
        return json.loads(t) if t else None

    def rpc(self, f, args, qui=None, aal='aal1'):
        if f not in self.signatures:
            t = self.psql(f"select proretset or (select typtype from pg_type where oid=prorettype)='c',prorettype='void'::regtype from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname='public' and proname={q(f)}")
            if not t: raise Erreur('42883', 'fonction absente')
            self.signatures[f] = [x == 't' for x in t.split('\n')[0].split('|')]
        table, vide = self.signatures[f]
        appel = f"public.{nom(f)}({','.join(nom(k) + '=>' + q(v) for k, v in args.items())})"
        return self.comme(f"select coalesce(jsonb_agg(to_jsonb(t)),'[]') from {appel} t" if table else f"select {appel} \\g /dev/null\nselect null" if vide else f'select to_jsonb({appel})', qui, aal)

    # ---- Une petite partie de PostgREST : ce que l'application emploie ----
    def table(self, methode, t, params, corps, qui, aal, rendre):
        OU = {'eq': '=', 'neq': '<>', 'gt': '>', 'lt': '<', 'gte': '>=', 'lte': '<='}
        ou, jointure = [], ''
        for k, v in params:
            if k in ('select', 'order', 'limit', 'offset'): continue
            op, _, x = v.partition('.')
            c = '.'.join(nom(p) for p in k.split('.')) if '.' in k else 't.' + nom(k)
            if '.' in k: jointure = f" join public.direct_messages on direct_messages.id=t.message_id"
            ou.append(f"{c} in ({','.join(q(y) for y in x.strip('()').split(','))})" if op == 'in' else f'{c} is null' if op == 'is' else f'{c}{OU[op]}{q(x)}')
        ou = ' where ' + ' and '.join(ou) if ou else ''
        p = dict(params)
        if methode == 'GET':
            cols = [c for c in re.sub(r'\w+!inner\([^)]*\)', '', p.get('select', '*')).split(',') if c]
            liste = 't.*' if cols == ['*'] else ','.join('t.' + nom(c) for c in cols)
            ordre = ','.join('t.' + nom(o.split('.')[0]) + (' desc' if o.endswith('.desc') else '') for o in p.get('order', '').split(',') if o)
            suite = (f' order by {ordre}' if ordre else '') + f" limit {int(p.get('limit', 1000))} offset {int(p.get('offset', 0))}"
            return self.comme(f"select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select {liste} from public.{nom(t)} t{jointure}{ou}{suite}) r", qui, aal)
        if methode == 'POST':
            cols = ','.join(nom(k) for k in corps)
            vals = ','.join(('array[' + ','.join(q(x) for x in v) + ']::text[]') if isinstance(v, list) else q(v) for v in corps.values())
            r = f'insert into public.{nom(t)}({cols}) values({vals})'
        elif methode == 'PATCH':
            r = f'update public.{nom(t)} t set ' + ','.join(nom(k) + '=' + (('array[' + ','.join(q(x) for x in v) + ']::text[]') if isinstance(v, list) else q(v)) for k, v in corps.items()) + ou
        else: r = f'delete from public.{nom(t)} t{ou}'
        return self.comme(f"with t as ({r} returning *) select coalesce(jsonb_agg(to_jsonb(t)),'[]') from t" if rendre else r + ';\nselect null', qui, aal)

    # ---- Les adresses ----
    def session(self, qui, aal='aal1'):
        mail = next(m for m, (i, _) in self.comptes.items() if i == qui)
        return {'access_token': f'essai-{qui}-{aal}', 'refresh_token': f'essai-{qui}-{aal}', 'expires_in': 3600, 'token_type': 'bearer', 'user': {'id': qui, 'email': mail}}

    def compte(self, mail, passe='mot-de-passe-essai', qui=None):
        qui = qui or str(uuid.uuid4())
        self.psql(f"insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values({q(qui)},{q(mail)},now(),now()) on conflict do nothing; insert into auth.sessions(user_id,refreshed_at) values({q(qui)},now())")
        self.comptes[mail] = (qui, passe)
        return qui

    def repondre(self, methode, chemin, params, entetes, corps):
        """Rend (code, type, octets)."""
        en_json = lambda v, code=200: (code, 'application/json', json.dumps(v, ensure_ascii=False).encode())
        m = JETON.search(entetes.get('authorization', ''))
        qui, aal = m.groups() if m else (None, 'aal1')
        p = dict(params)
        lire = lambda: json.loads(corps or b'null')
        try:
            if chemin == '/auth/v1/token':
                d = lire(); sorte = p.get('grant_type')
                if sorte == 'password':
                    c = self.comptes.get(d['email'])
                    return en_json(self.session(c[0])) if c and c[1] == d['password'] else en_json({'error_code': 'invalid_credentials'}, 400)
                r = JETON.search(d.get('refresh_token', ''))
                return en_json(self.session(*r.groups())) if r and any(i == r.group(1) for i, _ in self.comptes.values()) else en_json({'error_code': 'refresh_token_not_found'}, 400)
            if chemin == '/auth/v1/logout': return 204, 'application/json', b''
            if chemin == '/auth/v1/user': return en_json({'id': qui, 'factors': [{'id': str(uuid.UUID(int=7)), 'factor_type': 'totp', 'status': 'verified', 'friendly_name': 'Essai'}]})
            if chemin.startswith('/auth/v1/factors/'):
                return en_json({'id': str(uuid.UUID(int=8))}) if chemin.endswith('/challenge') else en_json(self.session(qui, 'aal2'))
            if chemin.startswith('/rest/v1/rpc/'): return en_json(self.rpc(chemin[13:], lire() or {}, qui, aal))
            if chemin.startswith('/rest/v1/'):
                rendre = methode == 'GET' or 'representation' in entetes.get('prefer', '')
                return en_json(self.table(methode, chemin[9:], params, lire() if corps else None, qui, aal, rendre), {'POST': 201}.get(methode, 200))
            if chemin.startswith('/storage/v1/object/public/tawfeex/') and methode in ('GET', 'HEAD'):
                f = self.fichiers.get(unquote(chemin[34:]))
                return (200, *f) if f else en_json({'message': 'Object not found'}, 400)
            if chemin.startswith('/storage/v1/object/tawfeex/') and methode == 'POST':
                n, sorte = unquote(chemin[27:]), entetes.get('content-type', '').split(';')[0]
                g = self.psql(f"select file_size_limit,array_to_string(allowed_mime_types,',') from storage.buckets where id='tawfeex'").split('|')
                if len(corps) > int(g[0]) or sorte not in g[1].split(','): return en_json({'message': 'mime type or size'}, 400)
                poids = json.dumps({'size': len(corps), 'mimetype': sorte})
                self.comme(f"insert into storage.objects(bucket_id,name,owner_id,metadata) values('tawfeex',{q(n)},{q(qui)},{q(poids)}::jsonb);\nselect null", qui, aal)
                self.fichiers[n] = (sorte, corps)
                return en_json({'Key': 'tawfeex/' + n})
            if chemin == '/storage/v1/object/tawfeex' and methode == 'DELETE':
                noms = lire()['prefixes']
                partis = self.comme(f"with t as (delete from storage.objects where bucket_id='tawfeex' and name in ({','.join(q(n) for n in noms)}) returning name) select coalesce(jsonb_agg(to_jsonb(t)),'[]') from t", qui, aal)
                for x in partis: self.fichiers.pop(x['name'], None)
                return en_json(partis)
        except Erreur as e:
            return en_json({'code': 'PGRST202' if e.code == '42883' else e.code, 'message': e.message}, 401 if e.code == '42501' and not qui else HTTP.get(e.code, 400))
        return en_json({'message': 'adresse inconnue ' + chemin}, 404)

    def demarrer(self, port=0):
        s = self

        class Requete(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def tout(self):
                u = urlparse(self.path)
                corps = self.rfile.read(int(self.headers.get('content-length') or 0))
                s.appels.append((self.command, u.path, corps if len(corps) < 4000 else b''))
                if s.lent: threading.Event().wait(s.lent)
                panne = s.panne and s.panne(self.command, u.path)
                code, sorte, r = (panne, 'application/json', b'{}') if panne else (204, 'text/plain', b'') if self.command == 'OPTIONS' else s.repondre(
                    self.command, u.path, parse_qsl(u.query), {k.lower(): v for k, v in self.headers.items()}, corps)
                self.send_response(code)
                for k, v in {'content-type': sorte, 'content-length': str(len(r)), 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS',
                             'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-upsert,cache-control', 'accept-ranges': 'none'}.items(): self.send_header(k, v)
                self.end_headers()
                if self.command != 'HEAD': self.wfile.write(r)
            do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = do_HEAD = tout

            def log_message(self, *a): pass
        self.http = ThreadingHTTPServer(('127.0.0.1', port), Requete)
        self.http.daemon_threads = True
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.adresse = f'http://127.0.0.1:{self.http.server_address[1]}'
        return self


if __name__ == '__main__':
    s = Serveur(os.environ['TAWFEEX_PG']).installer().demarrer(int(sys.argv[1]) if len(sys.argv) > 1 else 0)
    print(s.adresse, flush=True)
    threading.Event().wait()
