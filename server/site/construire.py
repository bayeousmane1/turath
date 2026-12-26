#!/usr/bin/env python3
"""Le site de TURÂTH : l'accueil, les pages de texte et la page « introuvable », prêts à servir.

    python3 server/site/construire.py docs                       pose les pages dans docs/, à côté de app/, k/, d/ et s/
    python3 server/site/construire.py --publication <dossier>    prépare le site public entier : ces pages, plus app/, k/, d/ et s/, et rien d'autre du projet
                                                                 <dossier> est neuf, ou bien la copie locale du dépôt du site : son contenu est alors remplacé

Chaque page porte ses styles et son code, réduits, avec leurs empreintes dans sa politique de sécurité : elle n'appelle
aucun autre site, et un code ajouté après coup ne s'exécute pas. Tant que le site public n'est pas ouvert pour de bon,
ses pages demandent aux moteurs de recherche de ne pas les référencer.
"""
import base64
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
PROJET = ICI.parents[1]
ANDROID = PROJET / 'server/android'
OUTILS = ANDROID / 'outils'
PAGES = {
    'confidentialite': ('Confidentialité', 'Ce qui reste sur ton téléphone, ce qui en sort, quand, et pour combien de temps.'),
    'mentions': ('Mentions et droits', 'Ce que tu peux faire avec TURÂTH, ce qui demande un accord, et ce qui appartient à d’autres.'),
}
# Ce que le site public contient, en plus des pages construites ici. Les guides, le code et les textes de travail n'y vont pas.
PUBLICS = ('app', 'k', 'd', 's')


def reglages():
    r = json.loads((ICI / 'site.json').read_text(encoding='utf-8'))
    assert re.fullmatch(r'https://[a-z0-9.-]+/([a-z0-9-]+/)*', r['adresse']), r['adresse']
    return r


def reduire(genre, source):
    if not (OUTILS / 'node_modules').is_dir():
        subprocess.run(['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--silent'], cwd=OUTILS, check=True)
    return subprocess.run(['node', str(OUTILS / 'reduire.cjs'), genre], input=source, capture_output=True, text=True, check=True, encoding='utf-8').stdout


def empreinte(texte):
    return "'sha256-" + base64.b64encode(hashlib.sha256(texte.encode()).digest()).decode() + "'"


def serrer(page):
    """Les blancs répétés du gabarit n'apportent rien ; un seul reste, pour que les mots ne se collent pas."""
    page = re.sub(r'<!--.*?-->', '', page, flags=re.S)
    morceaux = re.split(r'(<(?:script|style|pre)\b.*?</(?:script|style|pre)>)', page, flags=re.S)
    # Les espaces insécables, eux, restent : ils tiennent « deux-points » et guillemets avec leur mot.
    return ''.join(m if i % 2 else re.sub(r'[ \t\r\n]+', ' ', m) for i, m in enumerate(morceaux)).strip() + '\n'


def sceller(page, indexer):
    """Réduit le code et les styles, puis écrit la politique de sécurité de la page : ses empreintes, et rien d'autre."""
    assert not re.search(r'\son[a-z]+\s*=\s*"', page) and not re.search(r'\sstyle\s*=\s*"', page), 'code ou style posé dans une balise'
    page = re.sub(r'<style>(.*?)</style>', lambda m: '<style>' + reduire('css', m[1]).strip() + '</style>', page, flags=re.S)
    page = re.sub(r'<script>(.*?)</script>', lambda m: '<script>' + reduire('js', m[1]).strip() + '</script>', page, flags=re.S)
    styles, codes = re.findall(r'<style>(.*?)</style>', page, flags=re.S), re.findall(r'<script>(.*?)</script>', page, flags=re.S)
    assert '<script src' not in page and '<link rel="stylesheet"' not in page, 'un fichier de code ou de style est resté à part'
    images = "'self' data:" if any('data:image' in s for s in styles) else "'self'"
    regle = ["default-src 'none'", 'img-src ' + images, 'style-src ' + (' '.join(map(empreinte, styles)) or "'none'")]
    if codes:
        regle.append('script-src ' + ' '.join(map(empreinte, codes)))
    if any('url(' in s and '.woff2' in s for s in styles):
        regle.append("font-src 'self'")
    if '<link rel="manifest"' in page:
        regle.append("manifest-src 'self'")
    regle += ["base-uri 'none'", "form-action 'none'"]
    tete = f'<meta http-equiv="Content-Security-Policy" content="{"; ".join(regle)}">' + ('' if indexer else '<meta name="robots" content="noindex">')
    assert page.count('<meta charset="utf-8">') == 1
    return serrer(page.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + tete))


def remplir(modele, **valeurs):
    page = re.sub(r'\{([a-z]+)\}', lambda m: valeurs[m[1]] if m[1] in valeurs else m[0], modele)
    return page


def page_texte(nom, titre, description, racine, r, indexer):
    contact = (f'Pour tout le reste, <a href="{r["contact"]}">écris-nous ici</a>. La demande est publique : n’y mets ni numéro, ni adresse, ni mot de passe.'
               if r['contact'].startswith('https://github.com/') else f'Pour tout le reste, <a href="{r["contact"]}">écris-nous</a>.')
    corps = remplir((ICI / f'textes/{nom}.html').read_text(encoding='utf-8'), racine=racine, garde=r['garde'], contact=contact)
    page = remplir((ICI / 'cadre.html').read_text(encoding='utf-8'), titre=html.escape(titre), description=html.escape(description), racine=racine,
                   corps=corps, style=(ICI / 'page.css').read_text(encoding='utf-8'))
    reste = re.findall(r'\{[a-z]+\}', re.sub(r'<(style|script)>.*?</\1>', '', page, flags=re.S))
    assert not reste, reste
    return sceller(page, indexer)


def qr(adresse):
    code = f"process.stdout.write(require({json.dumps(str(ANDROID / 'kamil/qr.js'))}).svg({json.dumps(adresse)},'QR Code vers TURÂTH'))"
    return subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True, encoding='utf-8').stdout


def accueil(r, indexer):
    """L'accueil est écrit en trois fichiers, plus faciles à relire ; il est servi en une seule page."""
    d = ICI / 'accueil'
    page = (d / 'index.html').read_text(encoding='utf-8')

    def une(motif, par):
        nonlocal page
        page, n = re.subn(motif, lambda m: par, page)
        assert n == 1, (n, motif)
    une(r'<link rel="stylesheet" href="accueil\.css">', '<style>' + (d / 'accueil.css').read_text(encoding='utf-8') + '</style>')
    une(r'<script src="accueil\.js" defer></script>', '')
    une(r'</body>', '<script>' + (d / 'accueil.js').read_text(encoding='utf-8') + '</script></body>')
    page = re.sub(r'(<div class="qr"[^>]*data-qr[^>]*>)\s*(</div>)', lambda m: m[1] + qr(r['adresse'] + 'app/#installer') + m[2], page)
    page = page.replace('{adresse}', r['adresse'])
    return sceller(page, indexer)


def poser(dossier, r, indexer):
    dossier = Path(dossier)
    pages = {'index.html': accueil(r, indexer)}
    for nom, (titre, description) in PAGES.items():
        pages[nom + '/index.html'] = page_texte(nom, titre, description, '../', r, indexer)
    # GitHub sert cette page pour toute adresse inconnue, à n'importe quelle profondeur : ses liens partent de la racine du site.
    racine = '/' + r['adresse'].split('/', 3)[3]
    pages['404.html'] = page_texte('introuvable', 'Page introuvable', 'Cette adresse ne mène à rien.', racine, r, False)
    for nom, page in pages.items():
        f = dossier / nom
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(page, encoding='utf-8')
    shutil.rmtree(dossier / 'img', ignore_errors=True)
    shutil.copytree(ICI / 'accueil/img', dossier / 'img')
    return pages


def vider(dossier, r):
    """Seule la copie locale du dépôt du site peut être vidée : son adresse d'envoi doit porter le nom du site, et rien ne doit y attendre d'être enregistré."""
    git = lambda *a: subprocess.run(['git', '-C', str(dossier), *a], capture_output=True, text=True, check=True).stdout.strip()
    nom = r['adresse'].split('/')[2]
    assert (dossier / '.git').exists(), f'{dossier} n’est pas vide'
    assert re.search(r'[/:]' + re.escape(nom) + r'(\.git)?/?$', git('remote', 'get-url', 'origin')), f'{dossier} n’est pas la copie du dépôt {nom}'
    assert not git('status', '--porcelain'), f'{dossier} contient des changements non enregistrés'
    for f in dossier.iterdir():
        if f.name != '.git':
            shutil.rmtree(f) if f.is_dir() and not f.is_symlink() else f.unlink()


def publication(dossier, r):
    """Le site public entier : rien du projet n'y entre sans être nommé ici."""
    dossier = Path(dossier)
    if dossier.exists() and any(dossier.iterdir()):
        vider(dossier, r)
    site = dossier / r['adresse'].split('/', 3)[3].strip('/')
    for nom in PUBLICS:
        shutil.copytree(PROJET / 'docs' / nom, site / nom)
    poser(site, r, True)
    (dossier / '404.html').write_text((site / '404.html').read_text(encoding='utf-8'), encoding='utf-8')
    (site / '404.html').unlink()
    (dossier / '.nojekyll').write_text('')
    vers = '/' + site.name + '/'
    (dossier / 'index.html').write_text(serrer(
        '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TURÂTH</title>'
        f'<meta http-equiv="refresh" content="0; url={vers}"><link rel="canonical" href="{r["adresse"]}"></head>'
        f'<body><p><a href="{vers}">TURÂTH</a></p></body></html>'), encoding='utf-8')
    (dossier / 'README.md').write_text((ICI / 'depot/README.md').read_text(encoding='utf-8'), encoding='utf-8')
    droits, lien = (PROJET / 'DROITS.md').read_text(encoding='utf-8'), 'server/android/droits/NOTICES.txt'
    assert droits.count(lien) == 2
    (dossier / 'LICENCE.md').write_text(droits.replace(lien, site.name + '/app/NOTICES.txt'), encoding='utf-8')
    return site


def main(args):
    r = reglages()
    if len(args) == 2 and args[0] == '--publication':
        # Le code du projet n'est pas dans le dépôt du site : c'est là, et non ici, qu'un visiteur peut écrire.
        site = publication(args[1], {**r, 'contact': r['contact_publication']})
        n = [f for f in Path(args[1]).rglob('*') if f.is_file() and '.git' not in f.relative_to(args[1]).parts]
        print(f'PASS site public : {len(n)} fichiers, {sum(f.stat().st_size for f in n) / 1e6:.1f} Mo, servi sous {r["adresse"]} ({site})')
    elif len(args) == 1:
        pages = poser(args[0], r, False)
        print('PASS pages du site :', ', '.join(f'{n} {len(p.encode()) / 1024:.0f} Ko' for n, p in pages.items()))
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
