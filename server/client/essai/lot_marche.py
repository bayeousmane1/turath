"""Le Marché, chercher : rayons, prix, état, ville, dons ; chaque choix s'enlève seul ; mots voisins ; alertes précises ; comparaison ; l'étal d'un membre."""


def jouer(lot):
    ids, P = lot.ids, lot.P
    v = lot.ouvrir('lamine'); p = v.p

    # ---- Ce qui s'affiche est exactement ce que le serveur rend ----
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
    # Un prix illisible se dit dans la feuille ; deux prix donnés à l'envers se remettent dans l'ordre.
    v.toucher('.filtres >> text=Filtrer · 1'); v.feuille('Filtrer'); v.toucher('dialog[open] >> text=Comme neuf'); v.ecrire('dialog[open] [aria-label="Prix minimum"]', 'cher'); v.toucher('dialog[open] >> text=Voir les annonces'); v.attendre('dialog[open] .inline-error >> text=Écris les prix en chiffres')
    v.ecrire('dialog[open] [aria-label="Prix minimum"]', '20 000'); v.ecrire('dialog[open] [aria-label="Prix maximum"]', '10000'); v.photo('filtrer')
    v.toucher('dialog[open] >> text=Voir les annonces'); voir(tri='prix', e='comme-neuf', min=10000, max=20000)
    # Un prix qui ne tient dans aucune case du serveur se ramène au plus grand prix permis.
    v.toucher('.filtres >> text=/Filtrer · 3/'); v.ecrire('dialog[open] [aria-label="Prix maximum"]', '999 999 999 999'); v.toucher('dialog[open] >> text=Voir les annonces'); voir(tri='prix', e='comme-neuf', min=10000, max=100000000)
    v.toucher('.filtres >> text=/Filtrer · 3/'); v.toucher('dialog[open] >> text=Tout effacer'); voir()
    # Une ville sans annonce : chaque choix posé s'enlève d'un appui, et la ville est gardée pour la prochaine fois.
    v.toucher('.e-marche .ville'); v.feuille('Où'); v.photo('ville'); v.ecrire('dialog[open] [aria-label="Ville"]', 'Tambacounda'); v.toucher('dialog[open] >> text=Choisir'); v.attendre('.e-marche .rien-ici >> text=Rien ici pour l’instant')
    v.toucher('.rayons >> text=Livres'); v.attendre('.e-marche .rien-ici >> text=Enlève un choix pour en voir plus'); v.photo('ville-vide')
    assert p.evaluate("JSON.parse(localStorage.getItem('turath.cercle.reglages')).ville") == 'Tambacounda'
    v.toucher('.e-marche [aria-label="Enlever Tambacounda"]'); voir(r='livres'); v.toucher('.rayons >> text=Tout'); voir()

    # ---- Chercher par mot ----
    chercher = lambda mot: v.ecrire('.e-marche input[type=search]', mot)
    chercher('registre'); assert voir(q='registre') == [P['livre']]
    chercher('livres'); assert P['livre'] in voir(q='livres'), 'le nom du rayon trouve ses articles'
    v.toucher('.e-marche .pres >> text=Voir le rayon Livres'); voir(r='livres'); assert v.valeur('.e-marche input[type=search]') == ''; v.toucher('.rayons >> text=Tout')
    chercher('regitre'); v.attendre('.e-marche .pres >> text=Rien d’exact pour « regitre »'); assert P['livre'] in voir(q='regitre'); v.photo('mot-voisin')
    chercher(''); voir()

    # ---- Une alerte garde tous les choix, et ne sonne que pour eux ----
    chercher('registre'); v.toucher('.filtres >> text=Moins de 5 000 F'); v.toucher('.e-marche .ville'); v.toucher('dialog[open] >> text="Dakar"')
    v.attendre('.e-marche .rien-ici'); v.toucher('.e-marche >> text=Me prévenir s’il y en a'); v.dit('Alerte créée'); v.toucher('.e-marche >> text=Me prévenir s’il y en a'); v.dit('Cette alerte existe déjà')
    neuf = lambda **d: lot.rpc('mariama', 'publier', **{**dict(k='a', r='livres', e='neuf', st=1, droits=True), **d, 'total': d['px']})['id']
    neuf(t='Registre ancien', px=95000, v='Paris')
    v.toucher('.e-marche >> text=Tout voir'); voir(); v.onglet('fil'); v.toucher('.e-fil .cloche'); v.attendre('.e-activite .lignes>:not(.ligne-vide)'); assert v.nb('.e-activite >> text=/nouveauté/') == 0; v.retour()
    petit = neuf(t='Petit registre toilé', px=3000, v='Dakar')
    v.toucher('.e-fil .cloche'); v.attendre('.e-activite .avis:has-text("nouveauté") >> text=/registre\\s» · jusqu’à 5\\s000\\sF\\sCFA · Dakar/'); v.photo('alerte'); v.toucher('.e-activite .avis:has-text("nouveauté") .lien')
    voir(q='registre', max=5000, v='Dakar'); assert v.nb(f'.e-marche [data-post="{petit}"]') == 1 and v.valeur('.e-marche input[type=search]') == 'registre'; v.controler('alerte-ouverte')
    v.onglet('moi'); v.toucher('.e-moi >> text=Mes alertes'); v.feuille('Mes alertes'); v.controler('mes-alertes'); v.toucher('dialog[open] >> text=Retirer'); v.fermer()
    assert 'registre' not in (p.evaluate("localStorage.getItem('turath.cercle.alerts')") or '')

    # ---- Comparer jusqu'à trois annonces, du prix le plus bas au plus haut ----
    v.onglet('marche'); v.toucher('.filtres >> text=/Moins de/'); chercher(''); v.toucher('.e-marche .ville'); v.toucher('dialog[open] >> text=Partout'); voir()
    def comparer(nom):
        p.evaluate('x => window.turathOuvre(x)', P[nom]); v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text="Comparer"')
    comparer('livre'); v.dit('Choisis une autre annonce'); v.retour()
    comparer('tunique'); v.feuille('Comparer'); v.fermer(); v.retour()
    comparer('parfum'); v.feuille('Comparer'); v.attendre('dialog[open] .compare article >> nth=2'); v.photo('comparer')
    assert (l := [int(''.join(c for c in x if c.isdigit())) for x in p.locator('dialog[open] .compare .px').all_inner_texts()]) == sorted(l), l
    v.fermer(); v.retour(); comparer('tissus'); v.dit('Trois annonces au plus'); v.retour()
    v.toucher('.filtres >> text=Comparer · 3'); v.toucher('dialog[open] [aria-label="Retirer de la comparaison"] >> nth=0'); v.vrai("() => document.querySelectorAll('dialog[open] .compare article').length===2")
    v.toucher('dialog[open] .compare >> text=Voir l’annonce >> nth=0'); v.attendre('.e-annonce .quai'); v.toucher('.e-annonce .vendeur .nom'); v.attendre('.e-profil .tuile.vente'); v.photo('etal-du-membre'); v.quitter()

    # ---- Une grande tablette : trois colonnes, la recherche reste alignée ----
    g = lot.ouvrir('awa', viewport={'width': 1000, 'height': 700}, device_scale_factor=1); g.onglet('marche'); g.attendre('.e-marche .tuile >> nth=7'); assert g.nb('.e-marche .mosaique>div') == 4; g.photo('tablette'); g.quitter()
