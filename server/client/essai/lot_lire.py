"""Lire : sans compte puis avec, par un lien partagé, et quand le réseau manque."""
from ecrans import SITE

PIEGE = '<img src=x onerror=alert(1)> <b>gras</b>'


def jouer(lot):
    s, P = lot.s, lot.P
    alertes = []
    piege = lot.rpc('lamine', 'publier', k='q', t='Un titre ' + PIEGE + ' ?', x='Un texte ' + PIEGE, s='Autre', droits=True)['id']
    lot.rpc('awa', 'repondre', id=piege, x='Une réponse ' + PIEGE, c='Source ' + PIEGE)

    # ---- Sans compte ----
    v = lot.ouvrir(); p = v.p
    p.on('dialog', lambda d: (alertes.append(d.message), d.dismiss()))
    assert v.nb('.e-fil .page[data-post]') >= 5
    assert v.nb('.e-fil .portes [role=tab]:has-text("Suivis")') == 0, 'les suivis demandent un compte'
    v.attendre('.e-fil .bienvenue >> text=Tout se lit sans compte')
    v.photo('visiteur')
    # Aimer demande un compte et dit pourquoi ; rien ne part, et la page reste où elle était.
    v.toucher('.e-fil .page:not(.bienvenue) >> nth=2 >> [aria-label^="Aimer"]')
    v.feuille('Rejoindre Tawfeex'); haut = p.evaluate("document.querySelector('.e-fil').scrollTop")
    for x in ('Connecte-toi pour aimer cette publication', 'Continuer avec Google', 'Continuer avec Facebook', 'Se connecter avec mon e-mail', 'Créer un compte', 'Rester connecté sur cet appareil'):
        v.attendre('dialog[open] >> text=' + x)
    v.photo('visiteur-rejoindre'); v.fermer()
    assert abs(p.evaluate("document.querySelector('.e-fil').scrollTop") - haut) < 2
    assert not any(b'"aimer"' in a[2] for a in s.appels)
    # Une discussion entière : la réponse retenue d'abord, les voix, la source, les réactions.
    p.evaluate("document.querySelector('.e-fil').scrollTo(0,0)")
    v.toucher(f'.e-fil [data-post="{P["humide"]}"] h2')
    v.attendre('.e-discussion .rep.retenue >> text=La réponse retenue')
    assert v.nb('.e-discussion .rep') == 3 and v.nb('.e-discussion .rep.retenue .echange') == 2
    assert 'Guide de conservation, fiche 12' in v.lu('.e-discussion .source')
    v.photo('discussion')
    v.toucher('.e-discussion .rep .vocale .jouer')
    v.vrai("() => +getComputedStyle(document.querySelector('.e-discussion .rep .vocale')).getPropertyValue('--p')>.02")
    # Un appui qui dure, à la souris, met la voix en pause là où elle en est : l'icône ne se redessine pas dessous.
    r = p.locator('.e-discussion .rep .vocale .jouer').first.bounding_box(); p.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); p.mouse.down(); p.wait_for_timeout(250); p.mouse.up()
    avance = lambda: p.evaluate("() => +getComputedStyle(document.querySelector('.e-discussion .rep .vocale')).getPropertyValue('--p')")
    p.wait_for_timeout(200); x = avance(); p.wait_for_timeout(400); assert x > .02 and avance() == x, 'la voix continue'
    v.toucher('.e-discussion >> text=Les plus récentes')
    v.vrai("() => {const l=[...document.querySelectorAll('.e-discussion .rep')];return l[0].classList.contains('retenue')&&!!l[1].querySelector('.vocale')}")   # la retenue reste en tête
    v.toucher('.e-discussion .repondre textarea')
    v.feuille('Rejoindre Tawfeex'); v.attendre('dialog[open] >> text=Connecte-toi pour répondre'); v.fermer()
    # Le profil d'un membre, ses trois onglets, et le retour d'une page à l'autre.
    v.toucher('.e-discussion .rep.retenue .nom')
    v.attendre('.e-profil h1 >> text=Cheikh Ba'); v.attendre('.e-profil .tuile'); v.attendre('.e-profil >> text=Savant vérifié')
    v.photo('profil')
    v.toucher('.e-profil .onglets button:nth-child(2)'); v.attendre('.e-profil .reponse-de >> text=Commence par les sortir')
    v.toucher('.e-profil .onglets button:nth-child(3)'); v.attendre('.e-profil .tuile.vente')
    v.controler('profil-etal')
    v.toucher('.e-profil >> text=Écrire'); v.feuille('Rejoindre Tawfeex'); v.fermer()
    assert v.retour() == '1'; v.attendre('.e-discussion'); assert v.retour() == '1'; v.attendre('.e-fil:not([hidden])')
    # Un texte piégé reste du texte, partout où il s'affiche.
    p.evaluate('x => window.turathOuvre(x)', piege)
    v.attendre('.e-discussion .rep'); assert v.lu('.e-discussion h1').startswith('Un titre <img src=x onerror=alert(1)>')
    v.controler('piege'); v.retour()
    # Chercher : des résultats, des genres, un sujet, rien, et ce qu'on a cherché.
    v.toucher('.e-fil [aria-label="Rechercher"]')
    v.attendre('.e-recherche .grille-arches'); v.photo('recherche')
    v.ecrire('.e-recherche input', 'régistre'); p.keyboard.press('Enter')
    v.attendre('.e-recherche .ligne-post >> text=/registre/i'); v.photo('recherche-resultats')
    v.toucher('.e-recherche .filtres >> text=Annonces')
    v.vrai("() => {const l=[...document.querySelectorAll('.e-recherche .ligne-post')];return l.length&&l.every(x=>x.querySelector('.px'))}")
    v.ecrire('.e-recherche input', 'titre'); v.toucher('.e-recherche .filtres >> text=Questions')
    v.attendre('.e-recherche .ligne-post >> text=<b>gras</b>')
    v.ecrire('.e-recherche input', 'zzzz'); v.attendre('.e-recherche >> text=Rien pour « zzzz »'); v.controler('recherche-vide')
    v.retour(); v.toucher('.e-fil [aria-label="Rechercher"]'); v.attendre('.e-recherche .depart >> text=régistre')
    v.toucher('.e-recherche .grille-arches >> text=Histoire'); v.attendre(f'.e-recherche [data-post="{P["pages"]}"]')
    v.toucher('.e-recherche [aria-label="Retirer le sujet Histoire"]'); v.attendre('.e-recherche .grille-arches'); v.retour()
    # Un nom, sans compte ; un pluriel, une faute, le nom d'un sujet : chaque recherche mène quelque part.
    v.toucher('.e-fil [aria-label="Rechercher"]'); CH, voit = '.e-recherche input', lambda k: v.attendre(f'.e-recherche [data-post="{P[k]}"]')
    v.ecrire(CH, 'khady'); v.attendre('.e-recherche .gens .personne >> text=Khady Fall'); voit('carnet'); v.photo('recherche-personne')
    v.ecrire(CH, 'tissus'); voit('tissus'); v.ecrire(CH, 'calligrafie'); v.attendre('.e-recherche .pres >> text=Rien d’exact pour « calligrafie »'); voit('calli'); v.photo('recherche-voisine')
    v.ecrire(CH, 'coran'); v.toucher('.e-recherche >> text=Tout le sujet Coran'); v.attendre('.e-recherche [aria-label="Retirer le sujet Coran"]'); assert v.valeur(CH) == ''
    # Un sujet et un mot se combinent ; et « Poser la question » reprend ce qu'on cherchait.
    v.toucher('.e-recherche [aria-label="Retirer le sujet Coran"]'); v.toucher('.e-recherche .grille-arches >> text=Histoire'); voit('pages'); v.ecrire(CH, 'pages'); voit('pages'); v.vrai("x => !document.querySelector(x)", f'.e-recherche [data-post="{P["livre"]}"]')
    v.toucher('.e-recherche [aria-label="Retirer le sujet Histoire"]'); voit('livre'); v.ecrire(CH, 'teindre un boubou'); v.toucher('.e-recherche >> text=Poser la question'); assert v.valeur('.e-publier .saisie') == 'teindre un boubou'; v.ecrire('.e-publier .saisie', ''); v.retour(); v.attendre('.e-recherche'); v.retour()
    # Les portes du fil.
    v.toucher('.e-fil .portes >> text=Questions')
    v.vrai("() => {const l=[...document.querySelectorAll('.e-fil .liste>[data-post]')];return l.length>2&&l.every(x=>x.classList.contains('question')||x.querySelector('.qui small').textContent.startsWith('Question'))}")
    v.toucher('.e-fil .portes >> text=À toi d’aider'); v.attendre('.e-fil .reponse.vide >> text=Tu connais la réponse')
    v.toucher('.e-fil .portes >> text=Pour toi'); v.attendre('.e-fil .rayon >> text=Au Marché')
    # Le cahier du jour se feuillette et finit.
    v.toucher('.e-fil .portes >> text=Le cahier')
    v.attendre('.e-defiler .folio:not(.attente)')
    n = int(v.vrai("() => (document.querySelector('.e-defiler .compte').textContent.match(/^1 sur (\\d+)$/)||[])[1]"))
    assert 8 <= n <= 20 and v.nb('.e-defiler .folio[data-post]') == n
    for i in range(n):
        p.evaluate("i => {const e=document.querySelector('.e-defiler');e.style.scrollBehavior='auto';e.scrollTop=i*e.clientHeight}", i)
        v.vrai("x => document.querySelector('.e-defiler .compte').textContent===x", f'{i + 1} sur {n}')
        (v.photo if i < 2 else v.controler)(f'cahier-{i + 1}')
    p.evaluate("n => document.querySelector('.e-defiler').scrollTop=n*99999", n)
    v.attendre('.e-defiler .fin >> text=C’est la fin du cahier'); v.vrai("() => document.querySelector('.e-defiler .compte').textContent==='Fin'"); v.photo('cahier-fin')
    v.toucher('.e-defiler >> text=Revenir au fil'); v.attendre('.e-fil:not([hidden])')
    # Le Marché et une annonce.
    v.onglet('marche'); v.attendre('.e-marche .tuile >> nth=7'); v.photo('marche')
    v.toucher(f'.e-marche [data-post="{P["livre"]}"]'); v.attendre('.e-annonce .vendeur >> text=Cheikh Ba'); v.attendre('.e-annonce >> text=Paie seulement quand tu as l’article'); v.photo('annonce')
    v.toucher('.e-annonce .album .case'); v.attendre('dialog.loupe[open]'); v.controler('photo-en-grand'); v.fermer()
    v.toucher('.e-annonce .quai >> text=Réserver'); v.feuille('Rejoindre Tawfeex'); v.attendre('dialog[open] >> text=Connecte-toi pour réserver'); v.fermer()
    # Moi, sans compte : les réglages de lecture restent sur l'appareil.
    v.onglet('moi'); v.attendre('.e-moi >> text=Bienvenue'); v.photo('moi-visiteur')
    v.toucher('.e-moi >> text=Nuit'); v.vrai("() => document.documentElement.dataset.theme==='nuit'")
    v.toucher('.e-moi [aria-label="La plus grande"]'); v.vrai("() => document.documentElement.dataset.texte==='3'"); v.photo('moi-nuit-grand')
    v.toucher('.e-moi >> text=Économiser mes données')
    # Sur un appareil qui n'a encore rien reçu, chaque photo attend qu'on la touche.
    p.evaluate("localStorage.removeItem('turath.cercle.recus')"); p.reload(); v.attendre('.e-fil .page[data-post]')
    assert p.evaluate("[document.documentElement.dataset.theme,document.documentElement.dataset.texte].join()") == 'nuit,3'
    v.attendre('.e-fil .voir'); p.wait_for_timeout(300); voir = p.locator('.e-fil .voir').first; assert v.nb('.e-fil .cliche.la') == 0
    voir.scroll_into_view_if_needed(); voir.click(); v.attendre('.e-fil .cliche.la')
    assert not alertes, alertes
    v.quitter()

    # Qui ferme la lecture sans compte disparaît pour les visiteurs, et le dit à qui ouvre son lien.
    lot.rpc('fatou', 'ouvrir', oui=False)
    v = lot.ouvrir(); p = v.p
    p.evaluate('x => window.turathOuvre(x)', P['court2']); v.attendre('.e-discussion >> text=Entre membres'); v.controler('entre-membres')
    v.toucher('.e-discussion >> text=Entrer'); v.feuille('Rejoindre Tawfeex'); v.fermer(); v.retour()
    assert v.nb(f'[data-auteur="{lot.ids["fatou"]}"]') == 0
    p.evaluate('x => window.turathOuvre(x)', '00000000-0000-4000-8000-00000000dead'); v.attendre('.e-discussion >> text=Cette page n’est plus là'); v.controler('page-absente')
    v.quitter()

    # ---- Un lien partagé, sur le site ----
    e = lot.site()
    v = lot.ouvrir(sur=e, attendre='.e-discussion .rep', adresse='?p=' + P['humide'], user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15')
    p = v.p; assert p.url == SITE + 'index.html', p.url
    v.attendre('.e-discussion .autour >> text=Tawfeex fait partie de TURÂTH'); v.photo('lien-partage')
    v.toucher('.e-discussion .autour >> text=Découvrir TURÂTH'); p.wait_for_timeout(150); assert e.dehors[-1] == 'https://bayeousmane1.github.io/turath/', e.dehors
    p.evaluate('history.back()'); v.attendre('.e-fil .page[data-post]')
    v.toucher('.e-fil [aria-label="Revenir à TURÂTH"]'); p.wait_for_timeout(150); assert e.dehors[-1] == 'https://bayeousmane1.github.io/turath/app/', e.dehors
    v.toucher('.e-fil >> text=Entrer'); v.feuille('Rejoindre Tawfeex'); v.attendre('dialog[open] >> text=Se connecter avec mon e-mail')
    v.quitter()

    # Lire en grand, et la publication épinglée par personne.
    v = lot.ouvrir('khady'); p = v.p
    p.evaluate('x => window.turathOuvre(x)', P['lent']); v.attendre('.e-discussion [aria-label="Options de la publication"]')
    v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.feuille('Publication'); assert v.nb('dialog[open] >> text=Épingler') == 0
    v.toucher('dialog[open] >> text=Lire en grand'); v.feuille('Lecture'); assert 'Prenez le temps de les lire' in v.lu('.grand-texte')
    t = lambda: p.evaluate("parseFloat(getComputedStyle(document.querySelector('.grand-texte p')).fontSize)")
    a = t(); v.toucher('dialog[open] [aria-label="Texte plus grand"]'); assert t() > a; v.toucher('dialog[open] [aria-label="Texte plus petit"]'); assert t() == a
    v.photo('lire-en-grand'); v.fermer()
    v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Copier le texte'); v.dit('Texte copié')
    assert p.evaluate('navigator.clipboard.readText()').startswith('On croit qu’un vieux registre est muet')
    v.quitter()

    # ---- Quand le serveur ne répond pas ----
    s.panne = lambda m, c: 503 if c.endswith('/rpc/tawfeex') else None
    v = lot.ouvrir(attendre='.e-fil .rien-ici'); v.attendre('.e-fil >> text=Un instant'); v.photo('serveur-absent')
    s.panne = None; v.toucher('.e-fil >> text=Réessayer'); v.attendre('.e-fil .page[data-post]'); v.quitter()
    # Une session gardée, sans réseau : la dernière page reçue se lit, et la session revient avec le réseau.
    v = lot.ouvrir('awa'); p = v.p; premiere = v.lu('.e-fil .page[data-post] h2')
    s.panne = lambda m, c: 'coupure'
    p.reload(); v.dit('Hors connexion'); v.attendre('.e-fil .page[data-post]'); assert premiere in v.lu('.e-fil'); v.photo('hors-connexion')
    v.toucher('.e-fil .gestes [aria-label^="Aimer"] >> nth=0'); v.dit('Hors connexion'); assert v.nb('dialog[open]') == 0
    s.panne = None; p.evaluate("dispatchEvent(new Event('online'))")
    v.attendre('.e-fil [aria-label^="Activité"]'); v.attendre('#nav [data-tab=moi] img'); v.quitter()
