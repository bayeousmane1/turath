"""captures.py <construction> <sortie> : les images de la fiche Play Store, prises dans la vraie application.

<construction> est le dossier qui contient dist/ (la page livrée). Deux séries sortent dans <sortie> :
  brut/   les écrans tels quels, 1080 × 1920 ;
  fiche/  les mêmes sous une courte légende, 1080 × 1920, et le visuel d'en-tête de 1024 × 500 ;
  tablette/  les mêmes écrans sur une tablette tenue en largeur, 1920 × 1080.
Rien n'est dessiné à la main : chaque écran est celui de l'application, ouverte à la taille d'un téléphone, avec des données d'exemple
(une ville, un Kamil en cours, les comptes d'exemple de Tawfeex). Tawfeex se joue sur ses vraies fonctions, dans une base locale jetable :
règle TAWFEEX_PG comme pour ses essais (server/client/README.md) ; sans elle, ses deux images ne se font pas, et le programme le dit. Les polices sont celles de la machine : pour une image fidèle à un téléphone Android, lance ce programme
avec FONTCONFIG_FILE réglé sur Roboto, Noto Serif et Noto Naskh Arabic.

Les règles de Google Play que ces images respectent : PNG sans transparence, 9:16, 1080 px au moins de large ; une légende qui tient
dans moins d'un cinquième de l'image ; ni prix, ni classement, ni appel à installer ; pas de téléphone dessiné autour de l'écran.
"""
import base64
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / 'android'))
sys.path.insert(0, str(ICI.parent / 'android' / 'kamil'))
from check_kamil import PONT as PONT_KAMIL  # noqa: E402  (le serveur du Kamil, joué dans la page)

ENTREE = 'https://appassets.androidplatform.net/assets/www/index.html'
LARGE, HAUT, ECHELLE = 360, 640, 3            # 360 × 640 points, à trois pixels par point : 1080 × 1920
ECRAN = 936                                    # largeur de l'écran dans l'image légendée
LEGENDE = 1920 - ECRAN * HAUT // LARGE         # 256 px sur 1920 : 13 % de l'image
TABLETTE = (1280, 720, 1.5)                    # une tablette en largeur : 1920 × 1080
JOUR = '2027-01-08T16:05:00Z'                  # un vendredi après-midi à Dakar, entre Tisbaar et Takussan
DAKAR = {'nom': 'Dakar', 'cc': 'SN', 'lat': 14.6937, 'lon': -17.4441, 'zone': 'Africa/Dakar', 'src': 'ville'}
DEPART = ("localStorage.setItem('turath.prieres.1'," + json.dumps(json.dumps({'v': 1, 'lieu': DAKAR})) + ");"
          "localStorage.setItem('turath.prieres.vu','1');localStorage.setItem('turath.accueil.vu','1');"
          "localStorage.setItem('turath.qibla.1'," + json.dumps(json.dumps({'place': {'lat': 14.694, 'lon': -17.444, 'label': 'Dakar', 'cc': 'SN', 'src': 'ville'}})) + ");")
LECTEURS = ['Aminata Sow', 'Moussa Diop', 'Khady Ndiaye', 'Cheikh Fall', 'Awa Ba', 'Ibrahima Sarr', 'Fatou Kane', 'Ousmane Gueye',
            'Mariama Bâ', 'Modou Lô', 'Sokhna Mbaye', 'Omar Thiam', 'Seynabou Dieng', 'Babacar Niang', 'Astou Cissé', 'Mame Diarra Seck',
            'Pape Faye', 'Ndèye Touré']


def attendre(page, condition, delai=8000):
    """La page interdit le code évalué depuis une chaîne ailleurs que par evaluate : on y revient à petits pas."""
    for _ in range(delai // 50):
        if page.evaluate(condition):
            return
        page.wait_for_timeout(50)
    raise AssertionError('jamais vrai : ' + condition)


def pose(page):
    """Le défilement en haut, les polices arrivées, plus rien qui bouge."""
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(700)


def accueil(page):
    page.goto(ENTREE + '#home')
    attendre(page, "!!document.querySelector('.daily-hero')")


def coran(page):
    page.goto(ENTREE + '#quran/1:1')
    attendre(page, "!!document.querySelector('.q-verse.q-current')")


def explication(page):
    page.goto(ENTREE + '#quran/' + (os.environ.get('VERSET') or '94:6'))
    attendre(page, "!!document.querySelector('.q-verse.q-current [data-q=explain]')")
    page.locator('.q-verse.q-current [data-q=explain]').click()
    attendre(page, "!!document.querySelector('#q-modal:not([hidden]) h2,#q-modal[open] h2,.q-sheet h2')")


def prieres(page):
    page.goto(ENTREE + '#prieres')
    attendre(page, "!!document.querySelector('#pr-jour')")


def qibla(page):
    page.goto(ENTREE + '#qibla')
    attendre(page, "/Qibla à \\d+/.test(document.querySelector('#main').innerText)")


def kamil(page):
    page.goto(ENTREE + '#kamil/nouveau')
    km = page.locator('.km')
    attendre(page, "!!document.querySelector('.km [data-k=creer]')")
    km.locator('#km-titre').fill('Kamil du vendredi')
    km.locator('[data-k="noms:1"]').first.click()
    km.locator('[data-k=creer]').first.click()
    attendre(page, "/^#kamil\\/[A-Z2-9]{6}\\/qr/.test(location.hash)&&!!document.querySelector('.km-qr .kq')")
    code = page.evaluate('location.hash').split('/')[1]
    # Dix-huit lecteurs ont pris une part : onze l'ont terminée, sept la lisent.
    page.evaluate("""([c,noms])=>{noms.forEach((nom,i)=>{const dev=('t'+i).padEnd(24,'_'),libres=__km.serveur('state',{c}).s,
      r=__km.serveur('take',{c,dev,q:'1',n:1,a:libres[(i*7)%libres.length],nom}).part;
      if(i<11)__km.serveur('done',{c,dev,n:r[0],a:r[1],b:r[2]});else __km.serveur('state',{c,dev,pos:r[1]+(i-10)*9})})}""", [code, LECTEURS])
    page.evaluate("c=>{location.hash='#kamil/'+c}", code)
    page.clock.run_for(2600)
    attendre(page, "document.querySelector('.km .km-jauge')?.value>=30")


def direct(page):
    page.goto(ENTREE + '#quran/live-intelligent')
    attendre(page, "/Démarrer/.test(document.querySelector('#main').innerText)")


def calendrier(page):
    page.goto(ENTREE + '#calendrier')
    attendre(page, "/Prochain temps fort/i.test(document.querySelector('#main').innerText)")


def patrimoine(page):
    page.goto(ENTREE + '#patrimoine')
    attendre(page, "/Patrimoine Soufi/.test(document.querySelector('#main').innerText)")


def apprendre(page):
    page.goto(ENTREE + '#apprendre')
    attendre(page, "/Que veux-tu apprendre/.test(document.querySelector('#main').innerText)")


# ---- Tawfeex : ses écrans s'ouvrent à part, sur ses vraies fonctions, avec les seuls comptes d'exemple ----
def cahier(v):
    """Une page du cahier : la veillée du dahira."""
    v.toucher('[aria-label="Le cahier du jour, une page à la fois"]')
    v.attendre('.e-defiler .folio.plein')


def etals(v):
    """Le Marché : ses rayons sur une tablette, deux rangées d'annonces sur un téléphone."""
    v.onglet('marche')
    v.attendre('.e-marche .tuile')
    v.vrai("""() => {const e=document.querySelector('.e-marche'),y=e.querySelector('.tuile').getBoundingClientRect().top;if(innerHeight>innerWidth)e.scrollTop+=y-38;return true}""")


# L'ordre est celui de la fiche : le Play Store garde huit images pour un téléphone, les huit premières.
SCENES = [
    ('accueil', accueil, 'Ta journée, du Fajr à l’Isha'),
    ('coran', coran, 'Le Coran, verset par verset'),
    ('explication', explication, 'Chaque verset a son explication'),
    ('prieres', prieres, 'Les heures de prière de ta ville'),
    ('qibla', qibla, 'La Qibla, où que tu sois'),
    ('kamil', kamil, 'Le Khatm Kamil du dahira'),
    ('tawfeex', cahier, 'Tawfeex : demande, partage, trouve'),
    ('marche', etals, 'Le Marché : livres, tenues, artisanat'),
    ('calendrier', calendrier, 'Les temps forts de l’année'),
    ('patrimoine', patrimoine, 'Les maîtres soufis, leurs vies'),
    ('apprendre', apprendre, 'Apprendre un passage par cœur'),
    ('direct', direct, 'Suivre une récitation'),
]

TAWFEEX = {'tawfeex', 'marche'}
VEILLEE = '00000000-0000-4000-8001-000000000210'  # « Notre premier Kamil en une soirée » (community-tawfeex-exemples.sql)

CADRE = """<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0f3229}
body{background:radial-gradient(120% 60% at 50% 0%,#1d5545 0%,#143e33 48%,#0d2c24 100%)}
h1{margin:0;height:@LEGENDE@px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 72px;box-sizing:border-box;
 font:700 60px/1.18 "Noto Serif",Georgia,serif;color:#f4e3b8;letter-spacing:.2px;text-wrap:balance}
figure{margin:0 auto;width:@ECRAN@px;height:@HAUT@px;border-radius:54px 54px 0 0;overflow:hidden;box-shadow:0 0 0 3px #d5b875,0 -18px 60px rgba(0,0,0,.45)}
img{display:block;width:@ECRAN@px;height:@HAUT@px}
</style><h1>@TEXTE@</h1><figure><img src="@IMAGE@" alt=""></figure>"""

ENTETE = """<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:1024px;height:500px;overflow:hidden}
body{background:radial-gradient(90% 130% at 30% 50%,#1f5b4a 0%,#143e33 46%,#0c2921 100%);display:flex;align-items:center;justify-content:center}
svg{flex:none;width:300px;height:300px}
div{margin-left:54px}
b{display:block;font:700 104px/1 "Noto Serif",Georgia,serif;color:#f4e3b8;letter-spacing:3px}
i{display:block;margin-top:26px;font:400 34px/1.3 Roboto,system-ui,sans-serif;color:#d5b875;font-style:normal;letter-spacing:.6px}
</style>
<svg viewBox="76 76 360 360" aria-hidden="true"><path fill="#d5b875" fill-rule="evenodd" d="@ETOILE@"/><circle cx="256" cy="256" r="177.5" fill="none" stroke="#d5b875" stroke-width="5"/></svg>
<div><b>TURÂTH</b><i>Coran · Prière · Dahira</i></div>"""


def remplir(modele, **valeurs):
    for nom, valeur in valeurs.items():
        modele = modele.replace('@' + nom + '@', str(valeur))
    assert '@' not in modele.replace('data:image', ''), 'un repère est resté dans le modèle'
    return modele


def etoile():
    """L'étoile de l'icône : huit branches (rayons 160 et 68), percée d'un rond de 24."""
    import math
    points = [(256 + (160 if i % 2 == 0 else 68) * math.sin(math.radians(i * 22.5)), 256 - (160 if i % 2 == 0 else 68) * math.cos(math.radians(i * 22.5))) for i in range(16)]
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in points) + ' Z M232,256 a24,24 0 1,0 48,0 a24,24 0 1,0 -48,0 Z'


def legender(navigateur, image, texte, cible):
    feuille = navigateur.new_page(viewport=dict(width=1080, height=1920))
    feuille.set_content(remplir(CADRE, LEGENDE=LEGENDE, ECRAN=ECRAN, HAUT=ECRAN * HAUT // LARGE, TEXTE=texte, IMAGE='data:image/png;base64,' + base64.b64encode(image).decode()))
    feuille.evaluate('document.fonts.ready')
    feuille.screenshot(path=cible)
    feuille.close()


TAILLES = (('brut', LARGE, HAUT, ECHELLE), ('fiche', LARGE, HAUT, ECRAN / LARGE), ('tablette', *TABLETTE))


def tawfeex_en_images(sortie, scenes):
    """Les écrans de Tawfeex : une base locale jetable, les seuls comptes d'exemple, et la veillée en première page du cahier."""
    sys.path.insert(0, str(ICI.parent / 'client' / 'essai'))
    import tempfile
    from parcours import Lot
    lot = Lot('fiche', tempfile.mkdtemp())
    try:
        lot.s.exemples()
        lot.s.psql(f"delete from turath_private.market_posts where not turath_private.tawfeex_exemple(author); update turath_private.market_posts set created=now() where id='{VEILLEE}'")
        for rang, nom, scene, texte in scenes:
            for dossier, large, haut, echelle in TAILLES:
                v = lot.ouvrir(theme='dark', viewport={'width': large, 'height': haut}, device_scale_factor=echelle)
                scene(v)
                pose(v.p)
                v.controler(nom)
                if dossier == 'fiche':
                    legender(lot.e.nav, v.p.screenshot(), texte, sortie / dossier / f'{rang:02d}-{nom}.png')
                else:
                    v.p.screenshot(path=sortie / dossier / f'{rang:02d}-{nom}.png')
                v.quitter()
            print('PASS', f'{rang:02d}-{nom}.png', '·', texte, flush=True)
    finally:
        defauts = lot.bilan()
    assert not defauts, defauts


def main(construction, sortie, seules=None):
    page_livree = (Path(construction) / 'dist').resolve()
    assert (page_livree / 'index.html').is_file(), page_livree
    sortie = Path(sortie)
    for d in ('brut', 'fiche', 'tablette'):
        (sortie / d).mkdir(parents=True, exist_ok=True)

    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == 'appassets.androidplatform.net' and u.path.startswith('/assets/www/'):
            f = (page_livree / u.path[12:]).resolve()
            if f.is_relative_to(page_livree) and f.is_file():
                return r.fulfill(path=f, content_type='text/javascript' if f.suffix == '.mjs' else None)
        return r.abort()

    with sync_playwright() as pw:
        navigateur = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for rang, (nom, scene, texte) in enumerate(SCENES, 1):
            if nom in TAWFEEX or seules and nom not in seules:
                continue
            fichier = f'{rang:02d}-{nom}.png'
            for dossier, large, haut, echelle in TAILLES:
                cadre = navigateur.new_context(viewport=dict(width=large, height=haut), locale='fr-FR', timezone_id='Africa/Dakar',
                                               service_workers='block', has_touch=True, device_scale_factor=echelle)
                page = cadre.new_page()
                erreurs = []
                page.on('pageerror', lambda e: erreurs.append(str(e)))
                page.set_default_timeout(9000)
                page.route('**/*', route)
                page.add_init_script(DEPART + (PONT_KAMIL if nom == 'kamil' else ''))
                if nom == 'kamil':
                    page.clock.install(time=JOUR)
                else:
                    page.clock.set_fixed_time(JOUR)
                scene(page)
                pose(page)
                assert not erreurs, (nom, erreurs)
                vue = page.evaluate('document.documentElement.scrollWidth')
                assert vue == large, (nom, dossier, 'la page déborde', vue)
                if dossier != 'fiche':
                    page.screenshot(path=sortie / dossier / fichier)
                else:
                    legender(navigateur, page.screenshot(), texte, sortie / dossier / fichier)
                cadre.close()
            print('PASS', fichier, '·', texte, flush=True)
        if not seules or 'entete' in seules:
            feuille = navigateur.new_page(viewport=dict(width=1024, height=500))
            feuille.set_content(remplir(ENTETE, ETOILE=etoile()))
            feuille.evaluate('document.fonts.ready')
            feuille.screenshot(path=sortie / 'fiche' / 'visuel-en-tete-1024x500.png')
            print('PASS visuel d’en-tête', flush=True)
        navigateur.close()

    siennes = [(rang, nom, scene, texte) for rang, (nom, scene, texte) in enumerate(SCENES, 1) if nom in TAWFEEX and (not seules or nom in seules)]
    if siennes and os.environ.get('TAWFEEX_PG'):
        tawfeex_en_images(sortie, siennes)
    elif siennes:
        print('NON FAIT : sans TAWFEEX_PG, les images de Tawfeex ne sont pas prises.', flush=True)

    # Ce que Google Play exige d'une image : PNG sans transparence, aux bonnes dimensions.
    from PIL import Image
    for f in sorted(sortie.glob('*/*.png')):
        with Image.open(f) as im:
            attendu = (1024, 500) if 'en-tete' in f.name else (1920, 1080) if f.parent.name == 'tablette' else (1080, 1920)
            assert im.size == attendu, (f.name, im.size)
            if im.mode != 'RGB':
                im.convert('RGB').save(f, optimize=True)
    print('PASS images sans transparence, aux dimensions du Play Store', flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], set(sys.argv[3:]) or None)
