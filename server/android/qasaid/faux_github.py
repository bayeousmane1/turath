"""Un GitHub d'essai, en mémoire : ce que l'atelier et l'application lui demandent, et ses refus. Rien ne sort de la machine.

    f = Faux(); f.repondre('GET', '/repos/…/releases', {}, {'authorization': 'Bearer clé'}, b'')   ->   (code, en-têtes, octets)
    with f.serveur() as (api, envois): …              le même, derrière une vraie adresse locale"""
import base64
import contextlib
import hashlib
import http.server
import json
import threading
import urllib.parse


class Faux:
    def __init__(self, depot='bayeousmane1/turath-qasaid-audio', cles=('clé',)):
        self.depot, self.cles, self.lecture = depot, set(cles), set()      # lecture : des clés qui lisent sans pouvoir écrire
        self.lots, self.pieces, self.blobs, self.appels, self.suite, self.pannes = {}, {}, {}, [], 100, []
        self.appele, self.mises_en_ligne, self.hote = [], 0, 'http://stockage.invalid'
        self.catalogue = lambda: b'{"v":1,"du":"2026-01-01","qasaid":[]}'      # ce que le dépôt tient dans catalogue.json
        self.fiche = lambda nom: None                                          # et sous un autre nom
        self.tarde, self.vue = 0, []           # tarde : autant de fois, la liste des lots montre encore ce qu'elle montrait la dernière fois

    def neuf(self):
        self.suite += 1
        return self.suite

    def montrer(self, r):
        return {**r, 'assets': [{k: p[k] for k in ('id', 'name', 'label', 'size', 'state')} for p in self.pieces.values() if p['lot'] == r['id']]}

    def repondre(self, geste, chemin, query, tetes, corps):
        dit = lambda code, x=None, **t: (code, {'content-type': 'application/json', **t}, b'' if x is None else json.dumps(x).encode())
        tetes = {k.lower(): v for k, v in tetes.items()}
        self.appels.append((geste, chemin))
        if chemin.startswith('/stockage/'):    # le stockage refuse un jeton : sa seule adresse suffit
            return dit(400, {'message': 'deux signatures'}) if 'authorization' in tetes else (200, {'content-type': 'application/octet-stream'}, self.pieces[int(chemin.rsplit('/', 1)[1])]['octets'])
        if self.pannes:                        # [code, en-têtes] : la prochaine demande échoue
            code, plus = self.pannes.pop(0)
            return dit(code, {'message': 'API rate limit exceeded' if code in (403, 429) else 'panne d’essai'}, **plus)
        cle = tetes.get('authorization', '').removeprefix('Bearer ')
        if cle and cle not in self.cles | self.lecture:
            return dit(401, {'message': 'Bad credentials'})
        ecrit, base = cle in self.cles, f'/repos/{self.depot}'
        if chemin == base and geste == 'GET':
            return dit(200, {'full_name': self.depot, 'permissions': {'push': ecrit, 'pull': True}} if cle else {'full_name': self.depot})
        if not chemin.startswith(base + '/'):
            return dit(404, {'message': 'Not Found'})
        l = chemin[len(base) + 1:].split('/')
        if geste != 'GET' and not ecrit:
            return dit(403 if cle else 401, {'message': 'Resource not accessible by personal access token'})
        if l == ['releases']:
            if geste == 'POST':
                x = json.loads(corps)
                i = self.neuf()
                self.lots[i] = {'id': i, 'tag_name': x['tag_name'], 'name': x.get('name', ''), 'body': x.get('body', ''), 'draft': bool(x.get('draft'))}
                return dit(201, self.montrer(self.lots[i]))
            if self.tarde:
                self.tarde -= 1
            else:
                self.vue = [self.montrer(r) for r in sorted(self.lots.values(), key=lambda r: -r['id'])]
            tous = [r for r in self.vue if ecrit or not r['draft']]
            n, p = int(query.get('per_page', 30)), int(query.get('page', 1))
            return dit(200, tous[(p - 1) * n:p * n])
        if l[0] == 'releases' and len(l) == 2 and l[1].isdigit():
            r = self.lots.get(int(l[1]))
            if not r or r['draft'] and not ecrit:
                return dit(404, {'message': 'Not Found'})
            if geste == 'DELETE':
                del self.lots[r['id']]
                self.pieces = {i: p for i, p in self.pieces.items() if p['lot'] != r['id']}
                return dit(204)
            if geste == 'PATCH':
                r.update({k: v for k, v in json.loads(corps).items() if k in ('body', 'name', 'draft', 'tag_name')})
            return dit(200, self.montrer(r))
        if l[0] == 'releases' and l[-1] == 'assets' and geste == 'POST':
            if int(l[1]) not in self.lots:
                return dit(404, {'message': 'Not Found'})
            if any(p['lot'] == int(l[1]) and p['name'] == query['name'] for p in self.pieces.values()):
                return dit(422, {'message': 'already_exists'})
            i = self.neuf()
            self.pieces[i] = {'id': i, 'lot': int(l[1]), 'name': query['name'], 'label': query.get('label', ''), 'size': len(corps), 'state': 'uploaded', 'octets': corps}
            return dit(201, {k: v for k, v in self.pieces[i].items() if k != 'octets'})
        if l[:2] == ['releases', 'assets'] and int(l[2]) in self.pieces:
            p = self.pieces[int(l[2])]
            if geste == 'DELETE':
                del self.pieces[p['id']]
                return dit(204)
            if geste == 'PATCH':
                p.update({k: v for k, v in json.loads(corps).items() if k in ('name', 'label')})
            elif tetes.get('accept') == 'application/octet-stream':
                return 302, {'location': f"{self.hote}/stockage/{p['id']}"}, b''
            return dit(200, {k: v for k, v in p.items() if k != 'octets'})
        if l == ['git', 'blobs'] and geste == 'POST':
            x = json.loads(corps)
            b = base64.b64decode(x['content'], validate=True) if x.get('encoding') == 'base64' else x['content'].encode()
            sha = hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()
            self.blobs[sha] = b
            return dit(201, {'sha': sha})
        if l[:2] == ['git', 'blobs'] and l[2] in self.blobs:
            b = self.blobs[l[2]]
            return (200, {'content-type': 'application/vnd.github.raw+json'}, b) if tetes.get('accept') == 'application/vnd.github.raw+json' else dit(200, {'content': base64.b64encode(b).decode(), 'encoding': 'base64'})
        if l[0] == 'contents' and geste == 'GET':
            b = self.catalogue() if l[1:] == ['catalogue.json'] else self.fiche('/'.join(l[1:]))
            return (200, {'content-type': 'application/vnd.github.raw+json'}, b) if b else dit(404, {'message': 'Not Found'})
        if l == ['pages', 'builds'] and geste == 'POST':
            self.mises_en_ligne += 1
            return dit(201, {'status': 'queued'})
        if l == ['dispatches'] and geste == 'POST':
            self.appele.append(json.loads(corps)['event_type'])
            return dit(204)
        return dit(404, {'message': 'Not Found'})

    @contextlib.contextmanager
    def serveur(self):
        faux = self

        class Poste(http.server.BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def traiter(self):
                u = urllib.parse.urlsplit(self.path)
                corps = self.rfile.read(int(self.headers.get('content-length', 0)))
                code, tetes, b = faux.repondre(self.command, urllib.parse.unquote(u.path), dict(urllib.parse.parse_qsl(u.query)), dict(self.headers), corps)
                self.send_response(code)
                for k, v in {**tetes, 'content-length': str(len(b))}.items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(b)
            do_GET = do_POST = do_PATCH = do_DELETE = traiter

            def log_message(self, *_):
                pass
        s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Poste)
        self.hote = f'http://127.0.0.1:{s.server_port}'
        fil = threading.Thread(target=s.serve_forever, daemon=True)
        fil.start()
        try:
            yield self.hote, self.hote
        finally:
            s.shutdown()
            s.server_close()
