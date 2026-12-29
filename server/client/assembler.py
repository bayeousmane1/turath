#!/usr/bin/env python3
"""Les fichiers de Tawfeex, prêts à servir : une seule liste et une seule préparation pour tous les endroits où il s'ouvre.

    l'application Android            server/android/integrate_community.py
    l'iPhone et le navigateur        server/android/web/edition.py
    « Supprimer mon compte »         server/site/construire.py et server/android/prepare_account_page.py

Le code ne change pas d'un endroit à l'autre. Ce qui change est écrit dans la page, où l'on peut le lire :

    <link rel="up" href="…">                 où mène « Revenir à TURÂTH » ; sans elle, ce chemin n'est pas proposé
    <meta name="partage" content="…">        l'adresse des publications partagées ; sans elle, « Partager » n'est pas proposé
    <meta name="connexion" content="e-mail"> Google et Facebook ne sont pas proposés
    <html data-seul="compte">                la page ne sert qu'à suivre ou demander la suppression d'un compte

    python3 server/client/assembler.py <dossier neuf> [--maison <adresse>] [--partage <adresse>]     pour l'essayer à la main
"""
import re
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
CONFIG = ICI.parent / 'android/community-config.mjs'
FICHIERS = ('index.html', 'community.css', 'tawfeex.css', 'community-api.mjs', 'community-ui.mjs', 'tawfeex.mjs', 'tawfeex-ecrans.mjs', 'tawfeex-ecrire.mjs',
            'tawfeex-messages.mjs', 'tawfeex-art.mjs', 'tawfeex-regles.mjs', 'tawfeex-fichiers.mjs', 'wird-file.mjs')
TITRE = '<title>TURÂTH · Tawfeex</title>'
# Les premiers octets d'un fichier disent ce qu'il est : une page d'erreur ou un fichier vide ne passe pas pour une image.
SIGNES = {'webp': lambda o: o[:4] == b'RIFF' and o[8:12] == b'WEBP', 'm4a': lambda o: o[4:8] == b'ftyp', 'mp4': lambda o: o[4:8] == b'ftyp'}


def une(texte, ancien, nouveau, fois=1):
    assert texte.count(ancien) == fois, (texte.count(ancien), ancien)
    return texte.replace(ancien, nouveau)


def lies(f):
    """Rien ne manque et rien ne traîne : tout ce que la page appelle est là, tout ce qui est là est appelé."""
    vus, reste = {'index.html'}, ['index.html']
    while reste:
        nom = reste.pop()
        motif = r'<(?:link rel="stylesheet" href|script type="module" src)="([a-z.-]+)"' if nom.endswith('.html') else r'''(?:from |import\()'\./([a-z.-]+)\''''
        for n in re.findall(motif, f[nom]):
            assert n in f, f'{nom} appelle {n}, qui n’est pas livré'
            if n not in vus:
                vus.add(n)
                reste.append(n)
    assert vus == set(f), f'livrés sans être appelés : {sorted(set(f) - vus)}'


def assembler(maison='', partage='', courriel=False, compte=False, titre='', tete=''):
    """Rend {nom: texte}, réglé sur le serveur de TURÂTH."""
    f = {n: (ICI / n).read_text(encoding='utf-8') for n in FICHIERS}
    config = f['community-config.mjs'] = CONFIG.read_text(encoding='utf-8')
    serveur = re.search(r'"url":"(https://[a-z0-9]+\.supabase\.co)"', config)[1]
    assert re.search(r'"key":"sb_publishable_[A-Za-z0-9_-]+"', config)

    ui = une(f['community-ui.mjs'], "import {createCommunityApi,mergeWird} from './community-api.mjs';",
             "import {createCommunityApi,mergeWird} from './community-api.mjs';\nimport {config} from './community-config.mjs';")
    # L'écran qui demande l'adresse d'un serveur ne sert qu'aux essais.
    ui = une(ui, "button('Changer de serveur',configure)", 'null')
    ui, n = re.subn(r'^function configure\(\).*\n', '', ui, flags=re.M)
    assert n == 1 and ui.endswith('configure();\n') and ui.count('configure()') == 1
    f['community-ui.mjs'] = ui[:-len('configure();\n')] + 'api=createCommunityApi(config.url,config.key,{onSession:keepSession});start();\n'

    # La page ne parle qu'à ce serveur : les appels, les photos, puis les voix et les films.
    page = une(f['index.html'], 'https://*.supabase.co', serveur, 3)
    ajouts = tete
    if maison:
        ajouts += f'<link rel="up" href="{maison}">'
    if partage:
        ajouts += f'<meta name="partage" content="{partage}">'
    if courriel:
        ajouts += '<meta name="connexion" content="e-mail">'
    for adresse in (maison, partage):
        assert re.fullmatch(r'[A-Za-z0-9:/._?=-]*', adresse), adresse
    page = une(page, TITRE, (f'<title>{titre}</title>' if titre else TITRE) + ajouts)
    if compte:
        page = une(page, '<html lang="fr">', '<html lang="fr" data-seul="compte">')
    f['index.html'] = page

    for nom, texte in f.items():
        assert 'sb_secret_' not in texte and 'service_role' not in texte, nom
        assert '*.supabase.co' not in texte, nom
    lies(f)
    return f


def exemples():
    """Les images, les sons et le film des comptes d'exemple (server/sql/community-tawfeex-exemples.sql) : {nom: octets}.
    Livrés avec Tawfeex, ils ne prennent ni place ni trafic sur le serveur. La page de suppression d'un compte, qui ne montre pas le fil, s'en passe."""
    f = {}
    for p in sorted((ICI / 'exemples').glob('*')):
        assert re.fullmatch(r'[a-z0-9-]{1,40}\.(webp|m4a|mp4)', p.name), p.name
        f['exemples/' + p.name] = p.read_bytes()
        assert SIGNES[p.suffix[1:]](f['exemples/' + p.name]) and p.stat().st_size < 700_000, p.name
    return f


def poser(dossier, fichiers):
    for nom, contenu in fichiers.items():
        (dossier / nom).parent.mkdir(parents=True, exist_ok=True)
        (dossier / nom).write_bytes(contenu if isinstance(contenu, bytes) else contenu.encode('utf-8'))


def main(args):
    valeur = lambda nom: args[args.index(nom) + 1] if nom in args else ''
    dossier = Path(args[0]).resolve()
    assert not dossier.exists(), f'{dossier} existe déjà'
    f, images = assembler(maison=valeur('--maison'), partage=valeur('--partage')), exemples()
    poser(dossier, {**f, **images})
    print(f'{len(f)} fichiers, {sum(len(t.encode()) for t in f.values()) / 1000:.0f} Ko, et {len(images)} images et sons, {sum(map(len, images.values())) / 1000:.0f} Ko, dans {dossier}')


if __name__ == '__main__':
    main(sys.argv[1:])
