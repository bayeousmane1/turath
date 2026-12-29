"""Autour des écrans principaux : connexion, accueil d'un nouveau membre, conversation, profil et compte, aux tailles extrêmes ; puis un réseau lent."""


def jouer(lot):
    P, e = lot.P, lot.e
    REGLES = "localStorage.setItem('turath.cercle.reglages','{\"texte\":3}')"
    for nom, (l, h), theme, avant in (('minuscule', (320, 520), 'light', ''), ('petit-grand-texte', (360, 640), 'dark', REGLES), ('paysage', (844, 390), 'dark', ''), ('bureau', (1280, 800), 'light', '')):
        taille = dict(theme=theme, avant=avant, viewport={'width': l, 'height': h})
        w = lot.ouvrir(**taille); w.toucher('.e-fil >> text=Entrer'); w.feuille('Rejoindre Tawfeex'); w.controler(nom + '-rejoindre')
        w.toucher('dialog[open] >> text=Créer un compte'); w.attendre('main .auth-screen >> text=Créer mon compte'); w.controler(nom + '-creer'); w.quitter()
        n = lot.ouvrir('neuf', attendre='main .arrivee', **taille); n.controler(nom + '-arrivee'); n.quitter()
        v = lot.ouvrir('awa', **taille); v.p.evaluate('x => window.turathOuvre(x)', P['livre']); v.toucher('.e-annonce .quai >> text=Écrire'); v.attendre('.chat-compose textarea[name=body]'); v.photo(nom + '-conversation')
        v.accueil(); v.onglet('messages'); v.attendre('.mail-list'); v.controler(nom + '-messages'); v.onglet('moi'); v.toucher('.e-moi >> text=Mon profil'); v.attendre('.e-liste >> text=Demander la vérification'); v.controler(nom + '-profil')
        v.retour(); v.toucher('.e-moi >> text=Compte et données'); v.attendre('main >> text=Faire une demande'); v.photo(nom + '-compte'); v.retour()
        v.toucher('.e-moi >> text=Annonces de savants'); v.attendre('main >> text=Mes annonces'); v.controler(nom + '-savants'); v.quitter()

    # ---- Un réseau lent : une feuille ouverte pendant le chargement reste ouverte, et une réponse en retard ne remplace pas la page suivante ----
    v = lot.ouvrir('awa'); p = v.p; e.retenir = '/rpc/tawfeex'
    p.evaluate('x => window.turathOuvre(x)', P['carnet']); v.attendre('.e-discussion h1 >> text=Coudre'); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.attendre('dialog[open] >> text=Lire en grand')
    e.relacher(); v.attendre('.e-discussion .rep'); assert v.nb('dialog[open]') == 1; v.photo('feuille-pendant-le-chargement'); v.fermer(); v.retour()
    e.retenir = '/rpc/tawfeex'; p.evaluate('x => window.turathOuvre(x)', P['humide']); v.attendre('.e-discussion h1 >> text=Comment garder'); v.retour(); p.evaluate('x => window.turathOuvre(x)', P['theme']); v.attendre('.e-discussion >> text=Écris une ligne')
    e.relacher(); p.wait_for_timeout(300); assert 'Écris une ligne' in v.lu('.e-discussion') and 'Comment garder' not in v.lu('.e-discussion')
    # Quitter Tawfeex pendant qu'une page charge ne laisse pas d'erreur derrière elle.
    v.accueil(); e.retenir = '/rpc/tawfeex'; v.onglet('marche'); v.onglet('fil'); e.relacher(); v.attendre('.e-fil .page[data-post]'); v.quitter()
