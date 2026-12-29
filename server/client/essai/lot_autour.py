"""Autour des écrans principaux : connexion, accueil d'un nouveau membre, conversation, profil et compte, aux tailles extrêmes ; un iPhone couché ; puis un réseau lent."""
import parcours

BORDS = {'top': 0, 'right': 47, 'bottom': 21, 'left': 47}
# Les mots, les boutons et les photos qui passent sous l'encoche, à moins de m points d'un bord. Une rangée qui défile y entre et en sort : elle ne compte pas.
SOUS_L_ENCOCHE = """m => {
 const dit=[],plage=document.createRange(),hors=r=>r.width>1&&r.height&&r.bottom>0&&r.top<innerHeight&&(r.left<m-.5&&r.right>0||r.right>innerWidth-m+.5&&r.left<innerWidth);
 const vu=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&!e.closest('.glisse'),ou='#tawfeex .ecran:not([hidden]),body[data-ancien] main,#nav,dialog[open]';
 const noter=(nom,r)=>dit.push(nom.trim().slice(0,40)+' '+Math.round(r.left)+'→'+Math.round(r.right));
 for(const e of document.querySelectorAll(':is('+ou+') :is(button,input,textarea,.vignette,.tuile img,.em)')){const r=e.getBoundingClientRect();if(vu(e)&&hors(r))noter(e.getAttribute('aria-label')||e.textContent||e.placeholder||e.className,r)}
 const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n;n=t.nextNode();){const e=n.parentElement;if(!n.data.trim()||!e.closest(ou)||!vu(e))continue;plage.selectNodeContents(n);for(const r of plage.getClientRects())if(hors(r)){noter(n.data,r);break}}
 return [...new Set(dit)].slice(0,8);
}"""


def encoche(lot):
    """iPhone couché : les fonds vont jusqu'aux bords ; ni un mot, ni un bouton, ni une photo ne passe sous l'encoche."""
    P = lot.P; v = lot.ouvrir('awa', viewport={'width': 844, 'height': 390}); p = v.p
    p.context.new_cdp_session(p).send('Emulation.setSafeAreaInsetsOverride', {'insets': {**BORDS, **{k + 'Max': x for k, x in BORDS.items()}}})

    def degage(ou):
        v.vrai(parcours.PRETES); r = p.evaluate(SOUS_L_ENCOCHE, 47); lot.defauts += [f'{ou}, iPhone couché : sous l’encoche, {x}' for x in r]
    degage('fil'); v.toucher('.e-fil .portes >> text=Le cahier'); v.attendre('.e-defiler .folio:not(.attente)'); degage('cahier'); v.retour()
    v.ouvre(P['humide']); v.attendre('.e-discussion .rep'); degage('discussion'); v.retour()
    v.onglet('marche'); v.attendre('.e-marche .tuile >> nth=5'); degage('marché'); p.evaluate("() => {document.querySelector('.e-marche').scrollTop=260}"); degage('marché, plus bas')
    v.toucher(f'.e-marche [data-post="{P["livre"]}"]'); v.attendre('.e-annonce .vendeur >> text=Cheikh Ba'); degage('annonce')
    v.toucher('.e-annonce .nom'); v.attendre('.e-profil .tuile'); degage('profil'); v.toucher('.e-profil .barre-haut button >> nth=1'); v.attendre('dialog[open]'); degage('feuille'); v.fermer(); v.accueil()
    v.onglet('moi'); v.attendre('.e-moi .carres'); degage('moi'); v.toucher('.e-moi >> text=Compte et données'); v.attendre('main >> text=Faire une demande'); degage('compte'); v.retour()
    v.onglet('publier'); v.toucher('.sortes button:nth-child(3)'); v.attendre('.e-publier .cases'); degage('vendre'); v.retour()
    v.onglet('messages'); v.attendre('.e-messages .mail-list'); degage('messages'); v.accueil()
    v.ouvre(P['livre']); v.toucher('.e-annonce .quai >> text=Écrire'); v.attendre('.chat-compose textarea[name=body]'); v.ecrire('.chat-compose textarea[name=body]', 'Salam, est-il encore disponible ?'); degage('conversation'); v.quitter()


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

    encoche(lot)

    # ---- Un réseau lent : une feuille ouverte pendant le chargement reste ouverte, et une réponse en retard ne remplace pas la page suivante ----
    v = lot.ouvrir('awa'); p = v.p; e.retenir = '/rpc/tawfeex'
    p.evaluate('x => window.turathOuvre(x)', P['carnet']); v.attendre('.e-discussion h1 >> text=Coudre'); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.attendre('dialog[open] >> text=Lire en grand')
    e.relacher(); v.attendre('.e-discussion .rep'); assert v.nb('dialog[open]') == 1; v.photo('feuille-pendant-le-chargement'); v.fermer(); v.retour()
    e.retenir = '/rpc/tawfeex'; p.evaluate('x => window.turathOuvre(x)', P['humide']); v.attendre('.e-discussion h1 >> text=Comment garder'); v.retour(); p.evaluate('x => window.turathOuvre(x)', P['theme']); v.attendre('.e-discussion >> text=Écris une ligne')
    e.relacher(); p.wait_for_timeout(300); assert 'Écris une ligne' in v.lu('.e-discussion') and 'Comment garder' not in v.lu('.e-discussion')
    # Quitter Tawfeex pendant qu'une page charge ne laisse pas d'erreur derrière elle.
    v.accueil(); e.retenir = '/rpc/tawfeex'; v.onglet('marche'); v.onglet('fil'); e.relacher(); v.attendre('.e-fil .page[data-post]'); v.quitter()
