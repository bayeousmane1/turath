"""Le Marché : rayons, prix, état, ville, dons, comparaison et alertes ; réserver, accepter, remettre, confirmer, donner son avis ; annulation et rupture."""


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    stock = lambda nom: lot.rpc('lamine', 'un', id=P[nom])['post'].get('st', 0)

    # ---- Chercher : ce qui s'affiche est exactement ce que le serveur rend ----
    v = lot.ouvrir('lamine'); p = v.p
    def voir(**d):
        attendu = [x['id'] for x in lot.rpc('lamine', 'marche', n=24, **d)['posts']]
        assert attendu, d
        v.vrai("x => {const l=[...document.querySelectorAll('.e-marche article[data-post]')].map(y=>y.dataset.post);return l.length===x.length&&l.every(y=>x.includes(y))}", attendu)
        return attendu
    v.onglet('marche'); tout = voir(); assert len(tout) >= 10; v.photo('marche')
    v.toucher('.rayons >> text=Livres'); assert voir(r='livres') != tout; v.toucher('.rayons >> text=Tout'); voir()
    v.toucher('.filtres >> text=À donner'); assert voir(dn=True) == [P['don']]; v.toucher('.filtres >> text=À donner')
    v.toucher('.filtres >> text="Neuf"'); voir(e='neuf'); v.toucher('.filtres >> text="Neuf"')
    v.toucher('.filtres >> text=/Moins de/'); voir(max=5000); v.toucher('.filtres >> text=/Moins de/')
    v.toucher('.filtres >> text=Prix croissant'); prix = [x.get('px', 0) for x in lot.rpc('lamine', 'marche', n=24, tri='prix')['posts']]; assert prix == sorted(prix); voir(tri='prix')
    v.vrai("x => document.querySelector('.e-marche article[data-post]').dataset.post===x", lot.rpc('lamine', 'marche', n=24, tri='prix')['posts'][0]['id'])
    v.toucher('.filtres >> text=Filtrer · 1'); v.feuille('Filtrer'); v.toucher('dialog[open] >> text=Comme neuf'); v.ecrire('dialog[open] [aria-label="Prix minimum"]', '10000'); v.ecrire('dialog[open] [aria-label="Prix maximum"]', '20 000'); v.photo('filtrer')
    v.toucher('dialog[open] >> text=Voir les annonces'); voir(tri='prix', e='comme-neuf', min=10000, max=20000)
    v.toucher('.filtres >> text=/Filtrer · 4/'); v.toucher('dialog[open] >> text=Tout effacer'); voir()
    # Une ville sans annonce, puis partout ; le choix est gardé pour la prochaine fois.
    v.toucher('.e-marche .ville'); v.feuille('Où'); v.photo('ville'); v.ecrire('dialog[open] [aria-label="Ville"]', 'Tambacounda'); v.toucher('dialog[open] >> text=Choisir'); v.attendre('.e-marche .rien-ici >> text=Rien ici pour l’instant'); v.controler('ville-vide')
    v.toucher('.e-marche >> text=Tout voir'); voir()
    # Chercher par mot, et garder une alerte.
    v.ecrire('.e-marche input[type=search]', 'registre'); assert voir(q='registre') == [P['livre']]
    v.toucher('.filtres >> text=Créer une alerte'); v.dit('Alerte créée'); v.toucher('.filtres >> text=Créer une alerte'); v.dit('Cette alerte existe déjà')
    v.ecrire('.e-marche input[type=search]', ''); voir()

    # ---- Comparer jusqu'à trois annonces ----
    def comparer(nom):
        p.evaluate('x => window.turathOuvre(x)', P[nom]); v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text="Comparer"')
    comparer('livre'); v.dit('Choisis une autre annonce'); v.retour()
    comparer('tunique'); v.feuille('Comparer'); v.fermer(); v.retour()
    comparer('parfum'); v.feuille('Comparer'); v.attendre('dialog[open] .compare article >> nth=2'); v.photo('comparer')
    assert (l := [int(''.join(c for c in x if c.isdigit())) for x in p.locator('dialog[open] .compare .px').all_inner_texts()]) == sorted(l), l
    v.fermer(); v.retour(); comparer('tissus'); v.dit('Trois annonces au plus'); v.retour()
    v.toucher('.filtres >> text=Comparer · 3'); v.toucher('dialog[open] [aria-label="Retirer de la comparaison"] >> nth=0'); v.vrai("() => document.querySelectorAll('dialog[open] .compare article').length===2"); v.toucher('dialog[open] .compare >> text=Voir l’annonce >> nth=0'); v.attendre('.e-annonce .quai'); v.retour()

    # ---- Réserver ----
    avant = stock('livre'); p.evaluate('x => window.turathOuvre(x)', P['livre']); v.attendre('.e-annonce .quai >> text=Réserver'); v.photo('annonce')
    v.toucher('.e-annonce .quai >> text=Réserver'); v.feuille('Réserver cet article'); v.photo('reserver'); v.toucher('dialog[open] >> text=Confirmer la réservation'); v.dit('Demande envoyée à Cheikh')
    assert stock('livre') == avant - 1; v.toucher('.e-annonce .quai .bouton.or'); v.attendre('.e-liste .reservation >> text=Registre relié cuir'); assert v.lu('.e-liste .etapes .fait') == 'Demandée'; v.photo('mes-reservations')
    c = lot.ouvrir('cheikh'); c.toucher('.e-fil .cloche'); c.toucher('.e-activite [aria-label*="réserv"]'); c.attendre('.e-liste .reservation >> text=Pour Lamine')
    c.toucher('.e-liste .reservation >> text="Accepter"'); c.feuille('Accepter'); c.toucher('dialog[open] >> text="Confirmer"'); c.dit('C’est noté. Lamine va le voir'); c.attendre('.e-liste .reservation >> text=Déclarer la remise')
    c.toucher('.e-liste .reservation >> text=Déclarer la remise'); c.toucher('dialog[open] >> text="Confirmer"'); c.vrai("() => document.querySelectorAll('.e-liste:not([hidden]) .etapes .fait').length===3"); c.photo('vendeur')
    v.retour(); v.retour(); v.onglet('moi'); v.toucher('.carres button:nth-child(3)'); v.toucher('.e-liste .reservation >> text=J’ai bien reçu'); v.toucher('dialog[open] >> text="Confirmer"'); v.toucher('.e-liste .reservation >> text=Donner un avis')
    v.attendre('dialog[open] [name=body]'); v.photo('donner-avis'); v.toucher('dialog[open] >> text=Publier mon avis'); v.attendre('dialog[open] .inline-error >> text=Touche une étoile'); v.toucher('dialog[open] .noter label >> nth=3'); v.attendre('dialog[open] .noter >> text=Très bien')
    v.ecrire('dialog[open] [name=body]', 'Registre conforme, remise à l’heure.'); v.toucher('dialog[open] >> text=Publier mon avis'); v.dit('Merci, ton avis est publié')
    p.evaluate('x => window.turathOuvre(x)', P['livre']); v.toucher('.e-annonce .vendeur .note'); v.feuille('Avis sur Cheikh Ba'); v.attendre('dialog[open] >> text=Registre conforme'); v.photo('avis'); v.fermer(); v.retour()
    v.toucher('.e-liste .reservation >> text=Donner un avis'); v.attendre('dialog[open] .noter label.pleine >> nth=3'); v.toucher('dialog[open] >> text=Retirer mon avis'); v.dit('Ton avis est retiré')
    c.accueil(); c.toucher('.e-fil .cloche'); c.attendre('.e-activite >> text=Lamine'); c.quitter()
    # Annuler rend l'exemplaire ; le dernier parti, l'annonce s'affiche épuisée.
    k = lot.ouvrir('sokhna'); q = k.p; avant = stock('chapelet'); q.evaluate('x => window.turathOuvre(x)', P['chapelet']); k.toucher('.e-annonce .quai >> text=Réserver'); k.toucher('dialog[open] >> text=Confirmer la réservation'); k.dit('Demande envoyée à Awa'); assert stock('chapelet') == avant - 1
    k.toucher('.e-annonce .quai .bouton.or'); k.toucher('.e-liste .reservation >> text="Annuler"'); k.toucher('dialog[open] >> text="Confirmer"'); k.attendre('.e-liste .reservation >> text=Réservation annulée'); assert stock('chapelet') == avant
    q.evaluate('x => window.turathOuvre(x)', P['don']); k.attendre('.e-annonce .quai >> text=Modifier'); assert k.nb('.e-annonce:not([hidden]) .quai >> text=Demander') == 0, 'on ne se réserve pas à soi-même'; k.quitter()
    p.evaluate('x => window.turathOuvre(x)', P['don'])
    for _ in range(stock('don') - 1): lot.rpc('awa', 'reserver', id=P['don'], total=0)
    v.toucher('.e-annonce .quai >> text=Demander'); v.feuille('Demander cet article'); v.toucher('dialog[open] >> text=Envoyer ma demande'); v.dit('Demande envoyée à Sokhna'); assert stock('don') == 0
    a = lot.ouvrir('khady'); a.p.evaluate('x => window.turathOuvre(x)', P['don']); a.attendre('.e-annonce .quai >> text=Épuisé'); a.controler('epuise'); a.quitter()

    # ---- L'alerte : une annonce qui correspond arrive, l'Activité le dit ----
    neuve = lot.rpc('mariama', 'publier', k='a', t='Petit registre toilé', r='livres', e='neuf', px=3000, st=1, v='Dakar', droits=True, total=3000)['id']
    v.accueil(); v.toucher('.e-fil .cloche'); v.attendre('.e-activite >> text=/registre/i'); v.photo('alerte'); v.toucher('.e-activite .avis:has-text("nouveauté") .lien'); v.attendre(f'.e-recherche [data-post="{neuve}"]'); assert v.valeur('.e-recherche input[type=search]') == 'registre'; v.controler('alerte-ouverte')
    v.onglet('moi')
    v.toucher('.e-moi >> text=Mes alertes'); v.feuille('Mes alertes'); v.controler('mes-alertes'); v.toucher('dialog[open] >> text=Retirer'); v.fermer()
    assert 'registre' not in (p.evaluate("localStorage.getItem('turath.cercle.alerts')") or ''); v.quitter()
