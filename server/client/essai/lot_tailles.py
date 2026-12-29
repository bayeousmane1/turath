"""Les écrans d'un membre, du plus petit téléphone à l'ordinateur, de jour et de nuit, avec le plus grand texte."""


def jouer(lot):
    P = lot.P
    REGLES = "localStorage.setItem('turath.cercle.reglages','{\"texte\":3}')"
    for nom, (l, h), theme, avant in (('minuscule', (320, 520), 'light', ''), ('petit-grand-texte', (360, 640), 'dark', REGLES), ('tablette', (800, 1280), 'light', ''), ('paysage', (844, 390), 'dark', ''), ('bureau', (1280, 800), 'dark', '')):
        v = lot.ouvrir('awa', theme=theme, avant=avant, viewport={'width': l, 'height': h}); p = v.p
        v.photo(nom + '-fil')
        v.toucher(f'.e-fil [data-post="{P["humide"]}"] h2 >> nth=0') if v.nb(f'.e-fil [data-post="{P["humide"]}"] h2') else p.evaluate('x => window.turathOuvre(x)', P['humide'])
        v.attendre('.e-discussion .rep'); v.controler(nom + '-discussion'); v.retour()
        v.toucher('.e-fil [aria-label="Défiler le cahier du jour"]'); v.attendre('.e-defiler .folio:not(.attente)'); v.controler(nom + '-cahier'); v.retour()
        v.onglet('marche'); v.attendre('.e-marche .tuile >> nth=5'); v.photo(nom + '-marche')
        v.toucher(f'.e-marche [data-post="{P["livre"]}"]'); v.attendre('.e-annonce .vendeur >> text=Cheikh Ba'); v.controler(nom + '-annonce')
        v.toucher('.e-annonce .nom'); v.attendre('.e-profil .tuile'); v.controler(nom + '-profil')
        v.onglet('moi'); v.attendre('.e-moi .carres'); v.controler(nom + '-moi')
        v.toucher('.carres button:nth-child(4)'); v.attendre('.e-activite .avis'); v.controler(nom + '-activite')
        v.onglet('publier'); v.attendre('.e-publier .saisie'); v.controler(nom + '-publier'); v.toucher('.sortes button:nth-child(3)'); v.attendre('.e-publier .cases'); v.controler(nom + '-vendre'); v.retour()
        v.onglet('messages'); v.attendre('main .mail-list'); v.controler(nom + '-messages')
        v.quitter()
