#!/usr/bin/env python3
"""Édition web de TURÂTH (iPhone, iPad, navigateur), dérivée de la page de l'application Android sans la modifier.

    python3 server/android/web/edition.py <dossier>/turath-v041                    construit <dossier>/turath-v041/web
    python3 server/android/web/edition.py <dossier>/turath-v041 --site <adresse>   essai local : où sont les pages des invités
    python3 server/android/web/edition.py <dossier>/turath-v041 --publie docs/app  construit, contrôle, puis remplace docs/app
    python3 server/android/web/edition.py --verifie docs/app                       contrôle une édition déjà publiée

L'application Android n'ouvre aucune connexion depuis sa page : ses appels passent par le téléphone. Ici, la page appelle
elle-même quatre fonctions du serveur (Kamil, Dollu, Séance, catalogue des wirds) ; sa politique de sécurité n'ajoute
que ces quatre adresses à celles de l'application (les livrets du mushaf, les voix des qaṣâ'id et l'atelier qui les publie). Tant que l'édition est une
version d'essai, elle demande aux moteurs de recherche de ne pas la référencer.
"""
import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parents[1] / 'client'))
import assembler  # noqa: E402
SITE = 'https://bayeousmane1.github.io/turath/'
COEUR = ['index.html', 'garde.js', 'donnees.js', 'web.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']
# Tawfeex, dans son dossier. Ses fichiers sont du cœur eux aussi : ils restent ensemble, toujours d'une même version, et s'ouvrent sans réseau.
TAWFEEX = ['tawfeex/' + n for n in (*assembler.FICHIERS, 'community-config.mjs')]
# Les images et les sons des comptes d'exemple : demandés au moment où on les regarde, jamais d'avance. Le mode hors connexion ne s'en occupe pas,
# et un son garde ainsi la lecture par morceaux que Safari exige.
EXEMPLES = 'tawfeex/exemples/'
RUBRIQUES = ('kamil', 'dollu', 'seance', 'wirds')
# Les tailles de l'affichage agrandi (voir edition/affichage.js).
TAILLES = (1.15, 1.3, 1.5)
TETE = ('<meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-title" content="TURÂTH"><meta name="apple-mobile-web-app-status-bar-style" content="default">'
        '<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">'
        '<link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png"><link rel="manifest" href="manifest.webmanifest">')
VUE = '<meta name="viewport" content="width=device-width, initial-scale=1">'
COULEUR = '<meta name="theme-color" content="#123c32">'
# Ce que la page de l'application joint déjà elle-même : les récitants de TURÂTH, leur liste et l'instant de leurs mots (voir recitants/install.py), les livrets du mushaf, les voix des qaṣâ'id (voir qasaid/install.py),
# puis l'atelier qui publie les unes et les autres (voir atelier/install.py et recitations/install.py).
RECITANTS = ['https://bayeousmane1.github.io/turath-coran-audio/'] + [f'https://bayeousmane1.github.io/turath-coran-audio-{n}/' for n in range(2, 41)]
PUBLICS = ['https://bayeousmane1.github.io/turath-mushaf-warsh/', 'https://bayeousmane1.github.io/turath-qasaid-audio/']
PUBLICS += [f'https://bayeousmane1.github.io/turath-qasaid-audio-{n}/' for n in range(2, 100)]
PUBLICS.append('https://api.github.com/repos/bayeousmane1/turath-qasaid-audio/')
# Une édition déjà en ligne peut en nommer moins : les livrets seuls (avant l'onglet des qaṣâ'id), puis les voix jusqu'au dépôt -9, puis toutes les voix sans l'atelier, puis l'atelier sans les récitants. La plus longue d'abord : chacune commence comme les suivantes.
ANCIENNES = [PUBLICS, PUBLICS[:-1], PUBLICS[:10], PUBLICS[:1]]
PUBLICS = [*RECITANTS, *PUBLICS, 'https://api.github.com/repos/bayeousmane1/turath-coran-audio/']
LIENS = "connect-src 'self' " + ' '.join(PUBLICS) + ';'


def empreinte(octets):
    return hashlib.sha256(octets).hexdigest()[:16]


def jeton(texte):
    return "'sha256-" + base64.b64encode(hashlib.sha256(texte.encode()).digest()).decode() + "'"


def once(texte, avant, apres):
    assert texte.count(avant) == 1, (texte.count(avant), avant[:90])
    return texte.replace(avant, apres)


def reglages():
    config = json.loads(re.search(r'Object\.freeze\((\{.*?\})\)', (ICI.parent / 'community-config.mjs').read_text(encoding='utf-8'), re.S)[1])
    assert re.fullmatch(r'https://[a-z0-9]+\.supabase\.co', config['url']) and config['key'].startswith('sb_publishable_')
    return config


def blocs(page):
    """La feuille de style et le script de la page : un seul de chaque, signés dans la politique de sécurité."""
    assert page.count('<style>') == 1 and page.count('</style>') == 1 and page.count('<script>') == 1 and page.count('</script>') >= 1
    i, j = page.index('<style>') + 7, page.index('</style>')
    k = page.index('<script>') + 8
    return (i, j), (k, page.index('</script>', k))


def reduire(base, genre, source):
    """Les mêmes outils que la page de l'application, posés avec ses sources (voir outils/reduire.cjs)."""
    return subprocess.run(['node', base / 'outils/reduire.cjs', genre], input=source, capture_output=True, encoding='utf-8', check=True).stdout


def feuille_web(base):
    css = reduire(base, 'css', (ICI / 'web.css').read_text(encoding='utf-8'))
    assert '<' not in css and 'url(' not in css and '@import' not in css
    return css


def prefixes(css):
    """Safari ne comprend encore deux propriétés qu'avec leur préfixe (flou d'arrière-plan avant iOS 18, texte non sélectionnable) :
    on l'ajoute dans chaque règle où il manque, sans rien retirer."""
    sortie, fin = [], 0
    for m in re.finditer(r'(?<![\w-])(backdrop-filter|user-select):([^;{}]+)', css):
        debut, terme = css.rfind('{', 0, m.start()), css.find('}', m.end())
        if '-webkit-' + m[1] + ':' in css[debut:terme]:
            continue
        sortie.append(css[fin:m.start()] + '-webkit-' + m[1] + ':' + m[2] + ';')
        fin = m.start()
    css = ''.join(sortie) + css[fin:]
    for nom in ('backdrop-filter', 'user-select'):
        assert len(re.findall(r'(?<![\w-])' + nom + ':', css)) == css.count('-webkit-' + nom + ':'), nom
    return css


def separer(selecteurs):
    """Coupe une liste de sélecteurs à ses virgules, sauf celles qui sont entre parenthèses ou crochets."""
    morceaux, debut, dedans = [], 0, 0
    for n, c in enumerate(selecteurs):
        dedans += (c in '([') - (c in ')]')
        if c == ',' and not dedans:
            morceaux.append(selecteurs[debut:n])
            debut = n + 1
    return morceaux + [selecteurs[debut:]]


def agrandissement(css):
    """En affichage agrandi, Safari ne compte pas comme le moteur d'Android, pour qui la feuille est écrite : une part de fenêtre (vw, dvh…)
    n'y grossit pas avec la page, sauf dans une taille de lettres ; une part de conteneur (cqw), elle, y grossit deux fois dans une taille de
    lettres ; et un seuil de conteneur s'y compare à la largeur agrandie. Chaque part reçoit donc son facteur, et chaque règle de conteneur
    une copie par taille, de même poids. ponts.js mesure comment compte le navigateur, puis donne le facteur et la taille ; là où il compte
    comme Android, et toujours en taille normale, chaque règle vaut ce qu'elle valait. Une scène plein écran qui défait l'agrandissement
    (l'écran TV du Kamil, le mur des prières…) reprend des parts de fenêtre sans facteur."""
    css, scenes = re.subn(r'zoom:calc\(1 ?/ ?var\(--lv-zoom,1\)\)', r'\g<0>;--lv-fois:1', css)
    assert scenes, 'aucune scène plein écran'
    a_part = r'''url\(\s*"(?:\\.|[^"\\])*"\s*\)|url\(\s*'(?:\\.|[^'\\])*'\s*\)|url\([^)"']*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[\w-]+[^{;]*[{;]'''
    lettres = r'(?<![\w-])(?:font|font-size|line-height):[^;{}]*'
    fenetre = r'(?<![\w.#-])-?(?:\d+\.?\d*|\.\d+)(?:[dsl]?v[wh]|vmin|vmax)\b'
    conteneur = r'(?<![\w.#-])(?:\d+\.?\d*|\.\d+)cq(?:[wihb]|min|max)\b'
    # Les mesures gardées sous un nom (--x) et faites de telles parts, directement ou par une autre.
    nommees, avant = set(), None
    while avant != nommees:
        avant = set(nommees)
        nommees |= {n for n, v in re.findall(r'(--[\w-]+):([^;{}]*)', css) if re.search(fenetre + '|' + conteneur, v) or any(f'var({x})' in v or f'var({x},' in v for x in avant)}

    def lire(m):
        if m['lettres']:
            texte = re.sub(conteneur, r'calc(\g<0>/var(--lv-fois,1))', m['lettres'])
            return re.sub(r'var\((--[\w-]+)\)', lambda v: f'calc({v[0]}/var(--lv-fois,1))' if v[1] in nommees else v[0], texte)
        return f"calc({m['fenetre']}*var(--lv-fois,1))" if m['fenetre'] else m[0]

    css = re.sub(f'{a_part}|(?P<lettres>{lettres})|(?P<fenetre>{fenetre})', lire, css)
    assert not re.search(fenetre + r'(?!\*var\(--lv-fois,1\))', re.sub(a_part + '|' + lettres, '', css)), 'une part de fenêtre sans son facteur'

    def regles(corps, marque):
        assert '@' not in corps and '"' not in corps, corps[:90]
        sortie = []
        for selecteurs, valeurs in re.findall(r'([^{}]+)\{([^{}]*)\}', corps):
            portes = [f'html:where({marque}){s[4:]}' if re.match(r'html(?![\w-])', s) else f':where(html{marque}) {s}' for s in separer(selecteurs.strip())]
            sortie.append(','.join(portes) + '{' + valeurs + '}')
        return ''.join(sortie)

    sortie, fin = [], 0
    for m in re.finditer(r'@container\b([^{]*)\{', css):
        assert m.start() >= fin, 'une règle de conteneur dans une autre'
        ouvertes, j = 1, m.end()
        while ouvertes:
            ouvertes += (css[j] == '{') - (css[j] == '}')
            j += 1
        corps = css[m.end():j - 1]
        sortie.append(css[fin:m.start()] + f'@container{m[1]}{{{regles(corps, ":not([class*=tw-z])")}}}')
        for z in TAILLES:
            seuil = re.sub(r'(\d+(?:\.\d+)?)px', lambda x: f'{float(x[1]) * z:g}px', m[1])
            assert seuil != m[1], m[1]
            sortie.append(f'@container{seuil}{{{regles(corps, f".tw-z{round(z * 100)}")}}}')
        fin = j
    return ''.join(sortie) + css[fin:]


def page_web(page, config, site, base):
    (i, j), (k, l) = blocs(page)
    feuille, script = page[i:j], page[k:l]
    assert jeton(feuille) in page and jeton(script) in page, 'la politique de sécurité de la page ne signe pas sa feuille ou son script'
    nouvelle = prefixes(agrandissement(feuille) + feuille_web(base))
    page = page[:i] + nouvelle + page[j:]
    page = once(page, jeton(feuille), jeton(nouvelle))
    # La zone d'affichage reste celle de l'application Android : Safari garde alors lui-même le contenu hors de l'encoche et de la barre du bas.
    assert page.count(VUE) == 1
    page = once(page, COULEUR, COULEUR + TETE)
    appels = ' '.join(config['url'] + '/rest/v1/rpc/community_' + n for n in RUBRIQUES)
    page = once(page, LIENS, LIENS[:-1] + ' ' + appels + ' ' + site + 'k/;')
    return once(page, '<script>', '<script src="web.js"></script>\n<script>')


def tawfeex(base, web, site):
    """La même page que dans l'application, préparée par le même programme. Google et Facebook attendent que l'adresse du site soit inscrite sur le serveur."""
    fichiers = assembler.assembler(maison='../', partage=site + 't/', courriel=True, tete=TETE.replace('href="', 'href="../'))
    assembler.poser(web / 'tawfeex', {n: x if n.endswith('.html') else reduire(base, 'css' if n.endswith('.css') else 'js', x).strip() + '\n' for n, x in fichiers.items()})
    assembler.poser(web / 'tawfeex', assembler.exemples())


def sceller(web, version):
    """Écrit le mode hors connexion : la liste de tous les fichiers de l'édition, chacun avec son empreinte."""
    (web / 'sw.js').unlink(missing_ok=True)
    fichiers, images = {}, {}
    for f in sorted(web.rglob('*')):
        if f.is_file():
            nom = f.relative_to(web).as_posix()
            assert re.fullmatch(r'[A-Za-z0-9._/-]+', nom) and not nom.startswith(('.', '_')), nom
            (images if nom.startswith(EXEMPLES) else fichiers)[nom] = empreinte(f.read_bytes())
    coeur = COEUR + TAWFEEX
    assert all(n in fichiers for n in coeur)
    tout = empreinte(json.dumps(fichiers, sort_keys=True).encode())
    sw = (ICI / 'sw.js').read_text(encoding='utf-8')
    sw = once(sw, "'__VERSION__'", json.dumps(version + '+' + tout))
    sw = once(sw, '__COEUR__', json.dumps(coeur))
    sw = once(sw, '__FICHIERS__', json.dumps(fichiers, sort_keys=True, separators=(',', ':')))
    # Les images des exemples ne se gardent pas d'avance sur le téléphone : leurs empreintes, en dernière ligne, servent au seul contrôle.
    (web / 'sw.js').write_text(sw + '// images ' + json.dumps(images, sort_keys=True) + '\n', encoding='utf-8')
    return fichiers


def construire(base, site, web=None):
    dist, web = base / 'dist', web or base / 'web'
    assert (dist / 'index.html').is_file(), 'Construire d’abord la page : node build.cjs'
    shutil.rmtree(web, ignore_errors=True)
    shutil.copytree(dist, web)
    config = reglages()
    page = (dist / 'index.html').read_text(encoding='utf-8')
    (web / 'index.html').write_text(page_web(page, config, site, base), encoding='utf-8')
    js = (ICI / 'ponts.js').read_text(encoding='utf-8')
    for marque, valeur in (('__API__', config['url'] + '/rest/v1/rpc/community_'), ('__CLE__', config['key']), ('__PAGES__', site)):
        js = once(js, "'" + marque + "'", json.dumps(valeur))
    for interdit in ('eval(', 'new Function', 'document.write', ' style="', '__'):
        assert interdit not in js, interdit
    (web / 'web.js').write_text(reduire(base, 'js', js), encoding='utf-8')
    shutil.copyfile(ICI / 'apple-touch-icon.png', web / 'apple-touch-icon.png')
    fiche = json.loads((dist / 'manifest.webmanifest').read_text(encoding='utf-8'))
    fiche.update(description='Coran, explications, wirds, Khatm Kamil, Qibla et patrimoine, même hors connexion.', dir='ltr', orientation='any',
                 categories=['books', 'education', 'lifestyle'])
    fiche['icons'] = fiche['icons'] + [{'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]
    (web / 'manifest.webmanifest').write_text(json.dumps(fiche, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    tawfeex(base, web, site)
    version = re.search(r'TURÂTH ([0-9]+\.[0-9]+\.[0-9]+)<', page)[1]
    sceller(web, version)
    return web


def verifier(web, essai=False, ancienne=False):
    """Une édition complète et cohérente : chaque fichier a l'empreinte que le mode hors connexion attend, rien ne manque, rien ne traîne."""
    page = (web / 'index.html').read_text(encoding='utf-8')
    (i, j), (k, l) = blocs(page)
    regle = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', page)[1]
    assert jeton(page[i:j]) in regle and jeton(page[k:l]) in regle, 'feuille ou script non signé'
    for interdit in ("'unsafe-inline'", "'unsafe-eval'", ' * ') + (() if essai else ('http:',)):
        assert interdit not in regle, interdit
    config = reglages()
    liens = re.search(r"connect-src ([^;]*);", regle)[1].split()
    # Celle que l'on construit nomme tout ; une édition mise en ligne plus tôt nomme ce que l'on nommait alors.
    publics = next((l for l in ([PUBLICS] + ANCIENNES if ancienne else [PUBLICS]) if liens[1:1 + len(l)] == l), PUBLICS)
    m = 1 + len(publics)
    n = m + len(RUBRIQUES)
    assert liens[:m] == ["'self'"] + publics, liens
    assert liens[m:n] == [config['url'] + '/rest/v1/rpc/community_' + r for r in RUBRIQUES] and len(liens) == n + 1 and liens[n].endswith('/k/'), liens
    assert essai and liens[n].startswith('http://127.0.0.1:') or liens[n] == SITE + 'k/', liens[n]
    # Celle que l'on construit charge d'abord la garde, puis les textes. Mise en ligne plus tôt, une édition n'avait pas encore la garde ;
    # plus tôt encore, elle portait les textes du Coran dans la page elle-même.
    a_part = '<script src="donnees.js"></script>\n<script src="web.js"></script>\n<script>' in page
    gardee = a_part and '<script src="garde.js"></script>\n<script src="donnees.js"></script>' in page
    assert gardee and page.count('<script') == 4 or ancienne and (a_part and page.count('<script') == 3 or page.count('<script') == 2 and '<script src="web.js"></script>' in page)
    sw = (web / 'sw.js').read_text(encoding='utf-8')
    fichiers = json.loads(re.search(r',FICHIERS=(\{.*?\});', sw)[1])
    coeur = json.loads(re.search(r',COEUR=(\[.*?\]),', sw)[1])
    # Tawfeex est entier dans celle que l'on construit ; une édition mise en ligne plus tôt n'en avait rien.
    echanges = sorted(n for n in fichiers if n.startswith('tawfeex/'))
    assert echanges == sorted(TAWFEEX) or ancienne and not echanges, echanges
    assert coeur == [n for n in COEUR if (gardee or n != 'garde.js') and (a_part or n != 'donnees.js')] + (TAWFEEX if echanges else [])
    assert all(n in fichiers for n in coeur)
    if echanges:
        t = {n: (web / n).read_text(encoding='utf-8') for n in echanges}
        assert f"connect-src {config['url']};" in t['tawfeex/index.html'] and config['key'] in t['tawfeex/community-config.mjs']
        assert ("./tawfeex/index.html" in page) and not any('sb_secret_' in x or 'service_role' in x for x in t.values())
    presents = {f.relative_to(web).as_posix(): f for f in web.rglob('*') if f.is_file()}
    images = {n: presents.pop(n).read_bytes() for n in list(presents) if n.startswith(EXEMPLES)}
    assert ancienne or images == {'tawfeex/' + n: o for n, o in assembler.exemples().items()}, 'images des comptes d’exemple'
    notees = re.search(r'^// images (.*)$', sw, re.M)
    assert {n: empreinte(o) for n, o in images.items()} == json.loads(notees[1] if notees else '{}'), 'images des comptes d’exemple abîmées ou manquantes'
    assert set(presents) == set(fichiers) | {'sw.js'}, sorted(set(presents) ^ (set(fichiers) | {'sw.js'}))[:8]
    octets = 0
    for nom, attendu in fichiers.items():
        contenu = presents[nom].read_bytes()
        octets += len(contenu)
        assert empreinte(contenu) == attendu, nom
    js = (web / 'web.js').read_text(encoding='utf-8')
    for texte in (page, js, sw):
        assert 'sb_secret_' not in texte and 'service_role' not in texte
    assert '__' not in js and config['key'] in js and js.count('sb_publishable_') == 1
    json.loads((web / 'manifest.webmanifest').read_text(encoding='utf-8'))
    print(f'PASS édition web : {len(fichiers) + 1} fichiers, {octets / 1e6:.1f} Mo, et {len(images)} images et sons d’exemple, {sum(map(len, images.values())) / 1e6:.1f} Mo, version {re.search(chr(34) + r"([0-9.]+\+[0-9a-f]{16})" + chr(34), sw)[1]}')


def main(args):
    if args[:1] == ['--verifie']:
        return verifier(Path(args[1]).resolve(), ancienne=True)
    base = Path(args[0]).resolve()
    site = args[args.index('--site') + 1] if '--site' in args else SITE
    assert re.fullmatch(r'https?://[A-Za-z0-9.:-]+/([A-Za-z0-9._-]+/)*', site), site
    web = construire(base, site)
    verifier(web, essai=site != SITE)
    if '--publie' in args:
        cible = Path(args[args.index('--publie') + 1]).resolve()
        assert site == SITE and cible.name == 'app' and cible.parent.name == 'docs', 'On ne publie que vers docs/app, avec l’adresse du site.'
        shutil.rmtree(cible, ignore_errors=True)
        shutil.copytree(web, cible)
        verifier(cible)
        print('Publié dans', cible)


if __name__ == '__main__':
    main(sys.argv[1:])
