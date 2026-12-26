"""Essaie une seule rubrique dans un navigateur, sur la page déjà construite par construire.sh.
Usage : python3 server/android/verifier.py <dossier> <rubrique> [largeurxhauteur …]
La rubrique apporte son contrôle : <rubrique>/check_<rubrique>.py, fonction check_<rubrique>(browser, route, entry, width, height, capture).
Un contrôle de plus dans une rubrique s'essaie sous son nom : « scene » trouve qasaid/check_scene.py.
Les captures vont dans <dossier>/captures. Rien ne sort sur le réseau."""
from importlib import import_module
from pathlib import Path
from urllib.parse import urlparse
import os
import sys

from playwright.sync_api import sync_playwright

ENTREE = 'https://appassets.androidplatform.net/assets/www/index.html'


def main():
    ici = Path(__file__).resolve().parent
    sys.path.insert(0, str(ici))
    dossier, nom = Path(sys.argv[1]).resolve(), sys.argv[2]
    range_dans = nom if (ici / nom / f'check_{nom}.py').is_file() else next(ici.glob(f'*/check_{nom}.py')).parent.name
    page_livree, captures = dossier / 'turath-v041/dist', dossier / 'captures'
    captures.mkdir(exist_ok=True)
    controle = getattr(import_module(f'{range_dans}.check_{nom}'), f'check_{nom}')

    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == 'appassets.androidplatform.net' and u.path.startswith('/assets/www/'):
            f = (page_livree / u.path[12:]).resolve()
            if f.is_relative_to(page_livree) and f.is_file():
                return r.fulfill(path=f, content_type='text/javascript' if f.suffix == '.mjs' else None)
        return r.abort()

    def capture(page, cle):
        page.evaluate('document.fonts.ready')
        page.screenshot(path=captures / (cle + '.png'))
        t = page.evaluate('({large:innerWidth,contenu:document.documentElement.scrollWidth})')
        assert t['contenu'] <= t['large'] + 1, (cle, t)

    with sync_playwright() as pw:
        navigateur = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for vue in sys.argv[3:] or ['393x852', '800x1220', '1280x800', '360x760']:
            controle(navigateur, route, ENTREE, *map(int, vue.split('x')), capture)
            print(f'{nom} {vue} : PASS', flush=True)
        navigateur.close()


if __name__ == '__main__':
    main()
