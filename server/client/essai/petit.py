"""Le serveur de Tawfeex, joué sans base de données : une question, une annonce, un compte. Tout y est inventé.

Il sert aux contrôles qui essaient le chemin jusqu'à Tawfeex (site, édition web, moteur de Safari).
Les écrans eux-mêmes sont essayés sur le vrai SQL, avec « serveur.py »."""
import json
from urllib.parse import parse_qsl, urlparse

MOI, AUTRE = '00000000-0000-4000-8000-00000000aaaa', '00000000-0000-4000-8000-00000000bbbb'
ADRESSE, PASSE, SESSION = 'essai@example.invalid', 'mot-de-passe-essai', 'essai-' + MOI
QUESTION = {'id': 'aabbccdd-eeff-0011-2233-445566778899', 'a': AUTRE, 'nom': 'Personne Essai', 'k': 'q', 't': 'Où faire relier un ancien cahier ?', 'x': 'Il a perdu sa couverture.', 'le': 1798000000}
ANNONCE = {'id': 'aabbccdd-eeff-0011-2233-44556677889a', 'a': AUTRE, 'nom': 'Personne Essai', 'k': 'a', 't': 'Cahier relié, papier ivoire', 'x': 'Jamais servi.', 'le': 1798000500, 'r': 'livres', 'e': 'neuf',
           'v': 'Dakar', 'px': 12500, 'st': 2}
CODE = 'qrvM3e7_ABEiM0RVZneImQ'   # la question, dans une adresse partagée
ENTETES = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json'}


class Petit:
    def __init__(self):
        self.appels, self.suivi = [], {'revision': 0, 'snapshot': None}

    def rpc(self, nom, corps):
        action, d = corps.get('p_action'), corps.get('p_data') or {}
        if nom == 'community_access':
            return {'aal': 'aal1', 'role': 'user', 'member': True, 'verified': False, 'can_review': False, 'can_moderate': False}
        if nom == 'community_personal':
            if action == 'save':
                if d['revision'] != self.suivi['revision']:
                    return {'conflict': True}
                self.suivi = {'revision': d['revision'] + 1, 'snapshot': d['snapshot']}
                return {'revision': self.suivi['revision']}
            return self.suivi
        assert nom == 'tawfeex', nom
        trouve = next((c for c in (QUESTION, ANNONCE) if c['id'] == d.get('id')), None)
        return {'accueil': {'posts': [QUESTION], 'marche': [ANNONCE], 'themes': []}, 'fil': {'posts': [QUESTION]}, 'marche': {'posts': [ANNONCE]}, 'pouls': {'a': 0, 'm': 0},
                'moi': {'policy': 'instant', 'bp': 0, 'ouvert': True, 'publiees': 0, 'attente': 0, 'gardees': 0, 'suivis': 0, 'abonnes': 0, 'commandes': 0, 'octets': 0, 'octets_max': 60_000_000},
                'un': {'post': trouve, 'reponses': [], 'proches': []} if trouve else {'absent': True}}[action]

    def repondre(self, methode, chemin, params=(), entetes=None, corps=b''):
        """La même forme que « Serveur.repondre » : code, sorte de contenu, octets."""
        corps = json.loads(corps or b'{}')
        self.appels.append((chemin, corps))
        if chemin.startswith('/auth/v1/token'):
            juste = corps.get('refresh_token') == SESSION or (corps.get('email'), corps.get('password')) == (ADRESSE, PASSE)
            r = {'access_token': SESSION, 'refresh_token': SESSION, 'expires_in': 3600, 'token_type': 'bearer', 'user': {'id': MOI, 'email': ADRESSE}} if juste else {'error_code': 'invalid_credentials'}
            code = 200 if juste else 400
        elif chemin == '/rest/v1/community_profiles':
            code, r = 200, [{'user_id': MOI, 'display_name': 'Compte Essai', 'bio': '', 'languages': [], 'directory_visible': True, 'created_at': '2026-12-01T10:00:00+00:00'}]
        elif chemin.startswith('/rest/v1/rpc/'):
            code, r = 200, self.rpc(chemin.rsplit('/', 1)[1], corps)
        else:
            code, r = 404, {'message': 'adresse inconnue ' + chemin}
        return code, 'application/json', json.dumps(r).encode()

    def servir(self, route):
        """Pour « context.route » : répond à la page comme le ferait le serveur."""
        q = route.request
        if q.method == 'OPTIONS':
            return route.fulfill(status=204, headers=ENTETES)
        u = urlparse(q.url)
        code, _, r = self.repondre(q.method, u.path, parse_qsl(u.query), q.headers, q.post_data_buffer)
        return route.fulfill(status=code, headers=ENTETES, body=r)
