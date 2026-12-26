"""Serveur Wi-Fi local (KamilServer.java) lancé hors d'Android : fichiers, refus, charge, puis la vraie page des participants.
Usage : python3 check_serveur.py"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import http.client
import json
import re
import socket
import subprocess
import tempfile
import threading
import time
import urllib.request

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
MOTEUR = 8795
STARTS = json.loads((HERE / 'bornes.json').read_text())['hafs']['juz']
muet = set()


def moteur(corps):
    q = urllib.request.Request(f'http://127.0.0.1:{MOTEUR}/api', corps.encode(), {'Content-Type': 'application/json'})
    return urllib.request.urlopen(q, timeout=10).read().decode()


def api(action, **data):
    return json.loads(moteur(json.dumps({'p_action': action, 'p_data': data})))


def relayer(java, pool):
    """Tient le rôle de la page de l'organisateur : une demande par ligne, réponse par numéro."""
    verrou = threading.Lock()

    def repondre(numero, corps):
        d = json.loads(corps)
        if d['p_data'].get('dev') in muet:
            return
        r = '{"e":"bad"}' if d['p_action'] == 'new' else moteur(corps)
        with verrou:
            java.stdin.write(f'{numero} {r}\n')
            java.stdin.flush()
    for ligne in java.stdout:
        numero, corps = ligne.rstrip('\n').split(' ', 1)
        pool.submit(repondre, numero, corps)


def brut(port, demande, attente=4):
    with socket.create_connection(('127.0.0.1', port), attente) as s:
        s.settimeout(attente)
        s.sendall(demande)
        recu = b''
        try:
            while bloc := s.recv(65536):
                recu += bloc
        except ConnectionResetError:
            pass
        return recu


def statut(reponse):
    return int(reponse.split(b' ', 2)[1]) if reponse.startswith(b'HTTP/1.1 ') else 0


def demander(port, methode, chemin, corps=None, **entetes):
    c = http.client.HTTPConnection('127.0.0.1', port, timeout=15)
    c.request(methode, chemin, corps, {k.replace('_', '-'): v for k, v in entetes.items()})
    r = c.getresponse()
    return r.status, r.read(), dict(r.getheaders())


def fichiers(port):
    for nom in ('index.html', 't/h01.txt', 't/w60.txt', 'coran.woff2', 'LICENCES.txt'):
        code, corps, h = demander(port, 'GET', '/' if nom == 'index.html' else '/' + nom)
        assert code == 200 and corps == (SITE / nom).read_bytes(), nom
        assert h['X-Content-Type-Options'] == 'nosniff' and h['X-Frame-Options'] == 'DENY', h
    code, corps, h = demander(port, 'HEAD', '/')
    assert code == 200 and not corps and int(h['Content-Length']) == (SITE / 'index.html').stat().st_size
    for chemin in ('/sw.js', '/licences.txt', '/t/h71.txt', '/t/h00.txt', '/t/../index.html', '/../bornes.json', '/%2e%2e/bornes.json', '//etc/passwd', '/index.html/', '/T/h01.txt'):
        assert statut(brut(port, f'GET {chemin} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n\r\n'.encode())) == 404, chemin
    print('PASS serveur local : fichiers exacts, rien d’autre n’est servi')


def refus(port):
    hote = f'Host: 192.168.43.1:{port}\r\n'
    assert statut(brut(port, f'GET / HTTP/1.1\r\n{hote}\r\n'.encode())) == 200
    for h in ('', 'Host: exemple.org\r\n', 'Host: 192.168.43.1.exemple.org\r\n', 'Host: localhost\r\n'):
        assert statut(brut(port, f'GET / HTTP/1.1\r\n{h}\r\n'.encode())) == 400, h
    assert statut(brut(port, f'PUT / HTTP/1.1\r\n{hote}\r\n'.encode())) == 405
    assert statut(brut(port, f'GET /api HTTP/1.1\r\n{hote}\r\n'.encode())) == 404
    assert brut(port, f'GET / HTTP/1.1\r\n{hote}X: {"a" * 9000}\r\n\r\n'.encode()) == b''
    corps = '{"p_action":"state","p_data":{}}'

    def poster(entetes, contenu=corps):
        return statut(brut(port, f'POST /api HTTP/1.1\r\n{hote}{entetes}\r\n{contenu}'.encode()))
    taille = f'Content-Length: {len(corps)}\r\n'
    genre = 'Content-Type: application/json\r\n'
    assert poster(taille + genre) == 200
    assert poster(taille + genre + f'Origin: http://192.168.43.1:{port}\r\n') == 200
    for mauvais in (genre, taille, taille + 'Content-Type: text/plain\r\n', taille + genre + 'Origin: https://exemple.org\r\n', taille + genre + 'Origin: null\r\n',
                    genre + 'Content-Length: -5\r\n', genre + 'Content-Length: abc\r\n', genre + 'Content-Length: 999999\r\n'):
        assert poster(mauvais) == 400, mauvais
    print('PASS serveur local : hôte, origine, taille et type vérifiés')


def charge(port, code):
    def prendre(i):
        for essai in range(12):
            try:
                r = demander(port, 'POST', '/api', json.dumps({'p_action': 'take', 'p_data': {'c': code, 'dev': f'tel{i:03}'.ljust(24, '_'), 'q': f'q{i}'}}), Content_Type='application/json')
                assert r[0] == 200, r
                return json.loads(r[1])
            except (ConnectionError, http.client.HTTPException):
                time.sleep(.15 * (essai + 1))
        raise AssertionError('sans réponse')
    lents = [socket.create_connection(('127.0.0.1', port)) for _ in range(8)]
    debut = time.time()
    with ThreadPoolExecutor(40) as pool:
        tout = list(pool.map(prendre, range(40)))
    parts = [tuple(r['part'][:2]) for r in tout if 'part' in r]
    assert len(parts) == 30 and len(set(parts)) == 30 and sum(r.get('e') == 'none' for r in tout) == 10, tout
    for s in lents:
        s.close()
    print(f'PASS serveur local : 40 téléphones à la fois, 30 parts, aucun doublon ({time.time() - debut:.1f} s)')


def silence(port, code):
    muet.add('muet'.ljust(24, '_'))
    debut = time.time()
    r = demander(port, 'POST', '/api', json.dumps({'p_action': 'state', 'p_data': {'c': code, 'dev': 'muet'.ljust(24, '_')}}), Content_Type='application/json')
    assert r[0] == 503 and 8 < time.time() - debut < 12, r
    print('PASS serveur local : organisateur muet, le téléphone est prévenu')


def page(port, code):
    def attendre(p, expression, secondes=9):
        fin = time.time() + secondes
        while not p.evaluate(expression):
            assert time.time() < fin, expression
            p.wait_for_timeout(60)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_context(viewport={'width': 360, 'height': 760}, locale='fr-FR', has_touch=True).new_page()
        erreurs, dehors = [], []
        p.on('pageerror', lambda e: erreurs.append(str(e)))
        p.on('request', lambda r: dehors.append(r.url) if not r.url.startswith((f'http://127.0.0.1:{port}/', 'data:')) else None)
        p.goto(f'http://127.0.0.1:{port}/#{code}')
        attendre(p, "!!document.querySelector('.k-carte')")
        p.locator('.k-carte').first.click()
        attendre(p, "document.querySelectorAll('#texte [data-i]').length>10")
        assert 'بِسْمِ' in p.evaluate("document.querySelector('#texte').textContent")
        assert '1' in api('state', c=code)['rd'][0][2]
        p.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
        p.wait_for_timeout(250)
        p.get_by_text(re.compile('terminé ma lecture')).click()
        attendre(p, "!document.querySelector('#texte [data-i]')")
        fin = time.time() + 6
        while '2' not in api('state', c=code)['rd'][0][2]:
            assert time.time() < fin, api('state', c=code)
            time.sleep(.1)
        p.goto(f'http://127.0.0.1:{port}/#{code}/tv')
        attendre(p, "!!document.querySelector('.kt .kq')")
        assert not erreurs and not dehors, (erreurs, dehors)
        b.close()
    print('PASS serveur local : page ouverte, part prise, texte lu, lecture validée, écran TV, aucune requête extérieure')


def main():
    with tempfile.TemporaryDirectory() as classes:
        subprocess.run(['javac', '-nowarn', '-d', classes, str(HERE / 'KamilServer.java'), *map(str, (HERE / 'essai').glob('*/**/*.java'))], check=True)
        engine = subprocess.Popen(['node', str(HERE / 'essai_serveur.cjs'), str(MOTEUR)], stdout=subprocess.PIPE, text=True)
        java = subprocess.Popen(['java', '-cp', classes, 'org.turath.app.EssaiServeur', str(SITE)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding='utf-8')
        try:
            assert engine.stdout.readline().strip() == 'pret'
            port = int(java.stdout.readline().split()[1])
            pool = ThreadPoolExecutor(32)
            threading.Thread(target=relayer, args=(java, pool), daemon=True).start()
            codes = [api('new', admin=f'org{i}'.ljust(24, '_'), t='Kamil du Daara', r='h', m='juz', s=STARTS, g=1)['c'] for i in range(3)]
            with ThreadPoolExecutor(4) as tous:
                travaux = [tous.submit(f, *a) for f, a in ((fichiers, (port,)), (refus, (port,)), (silence, (port, codes[1])), (page, (port, codes[2])))]
                for t in travaux:
                    t.result()
            charge(port, codes[0])
            java.stdin.write('FIN\n')
            java.stdin.flush()
            java.wait(6)
            try:
                socket.create_connection(('127.0.0.1', port), 1).close()
                raise AssertionError('le port reste ouvert')
            except ConnectionRefusedError:
                print('PASS serveur local : arrêt net, port rendu')
        finally:
            java.kill()
            engine.kill()


if __name__ == '__main__':
    main()
