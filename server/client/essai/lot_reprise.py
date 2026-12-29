"""Reprendre où l'on en était : la session finit au milieu d'un geste, un nombre bouge, une publication disparaît, la place est pleine, une réponse du serveur se perd."""
from peupler import image

FINIE = lambda m, c: 401 if c.startswith('/rest/') else 400 if c == '/auth/v1/token' else None


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    REP, ENVOI = '.e-discussion .repondre textarea', '.e-discussion [aria-label="Envoyer"]'
    nombre = lambda q: int(s.psql(q))
    action = lambda nom, panne: (lambda m, c: panne if f'"{nom}"' in s.corps else None)
    texte = lambda qui, x: ' '.join(filter(None, map(lot.rpc(qui, 'un', id=x)['post'].get, 'tx')))

    def rentrer(v, qui, dit='Ta connexion a expiré. Reconnecte-toi : ce que tu écrivais est gardé.'):
        """Se reconnecter depuis la feuille ouverte, avec son mot de passe."""
        C = 'main .auth-screen'; v.attendre('dialog[open] >> text=' + dit); s.panne = None; v.toucher('dialog[open] >> text=Se connecter avec mon e-mail')
        v.ecrire(C + ' [name=email]', f'{qui}@example.test'); v.ecrire(C + ' [name=password]', 'mot-de-passe-essai'); v.toucher(C + ' >> text="Connexion"')

    # ---- La session finit pendant qu'on corrige : la même personne revient, sa correction l'attend sur la même page ----
    n = lot.rpc('awa', 'publier', k='p', t='', x='Texte de départ.', droits=True)['id']
    v = lot.ouvrir('awa'); p = v.p; v.ouvre(n); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Modifier'); v.ecrire('.e-publier .saisie', 'Une longue correction.')
    s.panne = FINIE; v.toucher('.outils >> text=Enregistrer'); rentrer(v, 'awa'); v.attendre('.e-publier h1 >> text=Modifier'); assert v.valeur('.e-publier .saisie') == 'Une longue correction.'; v.photo('correction-retrouvee')
    v.toucher('.outils >> text=Enregistrer'); v.dit('Modifié'); assert texte('awa', n) == 'Une longue correction.'

    # ---- Une réaction, puis « J'aime » : le geste se fait sur la page déjà ouverte, sans en empiler une seconde ----
    v.accueil(); v.ouvre(P['humide']); v.toucher('.e-discussion .rep >> text=Réagir'); v.ecrire(REP, 'Merci, je vais essayer.'); s.panne = FINIE; v.toucher(ENVOI); rentrer(v, 'awa'); v.attendre(REP)
    assert v.valeur(REP) == 'Merci, je vais essayer.' and v.nb('.e-discussion') == 1; v.toucher(ENVOI); v.dit('Réaction publiée')
    aimee = f"select count(*) from turath_private.market_reactions where kind='like' and actor='{ids['awa']}' and post='{P['voixq']}'"; s.psql(aimee.replace('select count(*)', 'delete')); v.accueil(); v.ouvre(P['voixq']); s.panne = FINIE
    v.toucher('.e-discussion .sujet .gestes [aria-label^="Aimer"]'); v.feuille('Rejoindre Tawfeex'); v.fermer(); v.toucher('.e-discussion .sujet .gestes [aria-label^="Aimer"]'); rentrer(v, 'awa', 'Connecte-toi pour aimer'); v.attendre('.e-discussion .sujet .gestes [aria-label^="Ne plus aimer"]')
    assert nombre(aimee) == 1 and v.nb('.e-discussion') == 1

    # ---- Sa présentation, le mot au vendeur, un message privé : rien à réécrire, et le message part tout seul ----
    v.accueil(); v.onglet('moi'); v.toucher('.e-moi >> text=Mon profil'); v.ecrire('[aria-label="Ta présentation"]', 'Relieuse à Dakar.'); s.panne = FINIE; v.toucher('.mon-profil >> text="Enregistrer"'); rentrer(v, 'awa')
    v.attendre('.mon-profil'); assert v.valeur('[aria-label="Ta présentation"]') == 'Relieuse à Dakar.'; v.attendre('.mon-profil >> text=Ce que tu as déjà publié reste en ligne'); v.toucher('.mon-profil >> text="Enregistrer"'); v.dit('Profil enregistré')
    v.accueil(); v.ouvre(P['livre']); v.ecrire('.mot-rapide input', 'Peut-on le voir samedi ?'); s.panne = FINIE; v.toucher('.mot-rapide button.or'); rentrer(v, 'awa'); v.attendre('.mot-rapide input'); assert v.valeur('.mot-rapide input') == 'Peut-on le voir samedi ?'; v.toucher('.mot-rapide button.or'); v.attendre('.mot-rapide >> text=Message envoyé à Cheikh')
    v.toucher('.mot-rapide >> text=Voir la conversation'); v.ecrire('.chat-compose textarea', 'Je passe vers dix heures.'); s.panne = FINIE; v.toucher('.mail-envoi')
    v.feuille('Rejoindre Tawfeex'); v.fermer(); v.ecrire('.chat-compose textarea', 'Et je rapporte le reçu.'); v.toucher('.mail-envoi'); rentrer(v, 'awa'); v.attendre('.chatlist >> text=Je passe vers dix heures.')
    v.vrai("() => !document.querySelector('.chatlist').textContent.includes('expiré')"); v.attendre('.chatlist >> text=Envoyé'); assert nombre("select count(*) from public.direct_messages where body in ('Je passe vers dix heures.','Et je rapporte le reçu.')") == 2 and v.nb('.e-conversation') == 1; v.photo('message-reparti')

    # ---- Ce qui n'est qu'à soi ne se lit pas en visiteur : on propose de se reconnecter, pas de vérifier son profil ----
    lot.rpc('awa', 'garder', id=P['encensoir'], oui=True); v.accueil(); v.onglet('moi'); s.panne = FINIE; v.toucher('.carres >> text=Gardés'); v.attendre('.ecran .rien-ici >> text=Ta connexion a expiré'); v.photo('gardes-a-retrouver')
    v.toucher('.ecran .rien-ici >> text=Me reconnecter'); rentrer(v, 'awa', 'Ta connexion a expiré. Reconnecte-toi pour retrouver cette page.'); v.attendre('.ecran >> text=Brûle-parfum en laiton'); v.quitter()

    # ---- Une autre personne se connecte à sa place : elle ne trouve ni ses pages, ni ses mots ----
    v = lot.ouvrir('khady'); v.ouvre(P['reglure']); v.toucher(REP); v.ecrire(REP, 'Un mot de Khady, pas fini.'); s.panne = FINIE; v.toucher(ENVOI); rentrer(v, 'moussa'); v.attendre('.e-discussion .rep, .e-discussion .rien-ici'); assert v.valeur(REP) == ''
    v.accueil(); v.quitter()
    v = lot.ouvrir('khady'); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Une page de Khady.'); s.panne = FINIE; v.toucher('.outils .publier'); rentrer(v, 'moussa'); v.attendre('.e-publier .saisie'); assert v.valeur('.e-publier .saisie') == ''; v.quitter()
    # Une publication restée en attente ne se montre pas à la personne suivante, et ne part pas sous son nom. Son autrice la retrouve à son retour.
    v = lot.ouvrir('khady'); p, e = v.p, lot.e; publiees = "select count(*) from turath_private.market_posts where concat(title,' ',body) like '%Une page de Khady%'"
    def passer(qui): s.panne = FINIE; v.accueil(); v.onglet('moi'); v.toucher('.carres >> text=Gardés'); v.toucher('.ecran .rien-ici >> text=Me reconnecter'); rentrer(v, qui, 'Ta connexion a expiré. Reconnecte-toi pour retrouver cette page.'); v.attendre('#nav')
    def partir(mots): v.accueil(); v.onglet('publier'); v.ecrire('.e-publier .saisie', mots); p.set_input_files('.e-publier input[type=file]', image((90, 60, 40), (900, 1200))); v.attendre('.e-publier .brouillon .piece'); e.retenir = '/storage/v1/object/'; v.toucher('.outils .publier'); v.attendre('.e-publier.occupe'); v.retour(); v.attendre('.envoi >> text=Envoi de ta publication')
    partir('Une page de Khady, sans réseau.'); s.panne = lambda m, c: 'coupure'; e.relacher(); v.attendre('.envoi >> text=Pas envoyé'); passer('moussa'); assert not p.is_visible('.envoi'); v.onglet('publier'); assert v.valeur('.e-publier .saisie') == ''
    passer('khady'); v.onglet('publier'); v.dit('La pièce jointe est à remettre'); assert v.valeur('.e-publier .saisie') == 'Une page de Khady, sans réseau.'; v.ecrire('.e-publier .saisie', '')
    partir('Une page de Khady, en route.'); passer('moussa'); e.relacher(); p.wait_for_timeout(900); assert not p.is_visible('.envoi') and nombre(publiees) == 0, 'une publication est partie sous un autre nom'; v.quitter()
    # Un premier message privé resté en attente faute de réseau ne part jamais sous le nom de la personne suivante.
    v = lot.ouvrir('khady'); p = v.p; v.ouvre(P['encensoir']); v.toucher('.e-annonce >> text=Écrire'); v.ecrire('.chat-compose textarea', 'Un message de Khady, en attente.'); s.panne = lambda m, c: 'coupure' if c.startswith('/rest/') else None; v.toucher('.mail-envoi')
    v.vrai("() => /Pas parti/.test(document.querySelector('.chatlist').textContent)"); s.panne = FINIE; v.accueil(); v.onglet('moi'); v.toucher('.carres >> text=Gardés'); v.toucher('.ecran .rien-ici >> text=Me reconnecter')
    rentrer(v, 'moussa', 'Ta connexion a expiré. Reconnecte-toi pour retrouver cette page.'); v.attendre('#nav'); p.wait_for_timeout(400); p.evaluate("dispatchEvent(new Event('online'))"); p.wait_for_timeout(900)
    assert nombre("select count(*) from public.direct_messages where body='Un message de Khady, en attente.'") == 0, 'un message est parti sous un autre nom'; v.quitter()

    # ---- Un acheteur réserve pendant que la vendeuse corrige : le vrai nombre s'affiche, et l'essai suivant passe ----
    lot.refuser('"stock"|→ .*stock'); etat = lambda: lot.rpc('khady', 'un', id=n)['post']
    n = lot.rpc('khady', 'publier', k='a', t='Écharpe de laine', x='Tissée main.', r='tenues', v='Dakar', px=4000, total=4000, st=3, droits=True)['id']; X, PLUS = '.e-publier [aria-label="Description"]', '.e-publier [aria-label="Un de plus"]'
    v = lot.ouvrir('khady'); p = v.p; v.ouvre(n); v.toucher('.e-annonce .quai >> text=Modifier'); v.ecrire(X, 'Tissée main, laine du pays.'); v.toucher(PLUS); lot.rpc('awa', 'reserver', id=n, total=4000); v.toucher('.e-publier >> text=Enregistrer'); v.dit('il en reste 2'); v.photo('nombre-change')
    v.attendre('.e-publier .compteur >> text="2"'); v.toucher(PLUS); v.toucher('.e-publier >> text=Enregistrer'); v.dit('Modifié'); assert (etat()['x'], etat()['st']) == ('Tissée main, laine du pays.', 3)
    # La première réponse s'était perdue : le nombre demandé est déjà le bon, tout s'enregistre du premier coup, et personne n'invente une réservation.
    v.toucher('.e-annonce .quai >> text=Modifier'); v.ecrire(X, 'Tissée main, laine du pays, 2 m.'); v.toucher(PLUS); s.panne = action('modifier', 'perdue'); v.toucher('.e-publier >> text=Enregistrer'); v.dit('Connexion indisponible'); s.panne = None; v.toucher('.e-publier >> text=Enregistrer'); v.dit('Modifié'); assert etat()['st'] == 4
    v.toucher('.e-annonce .quai >> text=Exemplaires : 4'); v.toucher('dialog[open] [aria-label="Un de plus"]'); s.panne = action('modifier', 'perdue'); v.toucher('dialog[open] >> text="Enregistrer"'); v.dit('Connexion indisponible'); s.panne = None; v.toucher('dialog[open] >> text="Enregistrer"'); v.dit('Annonce à jour'); assert etat()['st'] == 5

    # ---- Un retrait déjà fait se dit fait ; une publication partie entre-temps se dit partie ----
    lot.refuser('→ .*42501'); v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text="Retirer"'); s.panne = action('retirer', 'perdue'); v.toucher('dialog[open] .danger'); v.dit('Connexion indisponible'); s.panne = None; v.toucher('dialog[open] .danger'); v.dit('Publication retirée')
    r = lot.rpc('khady', 'repondre', id=P['reglure'], x='Une réponse à retirer.')['id']; v.accueil(); v.ouvre(P['reglure']); v.attendre('.e-discussion .rep >> text=Une réponse à retirer'); lot.rpc('khady', 'retirer-reponse', id=r)
    v.toucher('.e-discussion .rep:has-text("Une réponse à retirer") [aria-label="Options de la réponse"]'); v.toucher('dialog[open] >> text=Retirer ma réponse'); v.vrai("() => !document.querySelector('.e-discussion').textContent.includes('Une réponse à retirer')")
    q = lot.rpc('moussa', 'publier', k='q', t='Où trouver du cuir de chèvre ?', x='', droits=True)['id']; v.accueil(); v.ouvre(q); v.attendre('.e-discussion h1 >> text=cuir de chèvre'); v.toucher(REP); v.ecrire(REP, 'Au marché, près de la gare.'); lot.rpc('moussa', 'retirer', id=q)
    v.toucher(ENVOI); v.dit('Cette publication n’est plus là, ou ne t’est plus ouverte'); assert v.valeur(REP) == 'Au marché, près de la gare.'

    # ---- Un seul émoji : il suffit pour réagir, pas pour répondre ----
    v.accueil(); v.ouvre(P['humide']); v.toucher(REP); v.ecrire(REP, '👍'); v.toucher(ENVOI); v.dit('Ajoute un mot'); v.ecrire(REP, ''); v.toucher('.e-discussion .rep >> text=Réagir'); v.ecrire(REP, '👍'); v.toucher(ENVOI); v.dit('Réaction publiée')

    # ---- Écrire au sujet d'une page sans titre : son début sert de titre, et l'émoji qui tombe à la coupure reste entier ----
    longue = lot.rpc('moussa', 'publier', k='p', t='', x='x' * 139 + '😀 et la suite de la phrase.', droits=True)['id']; v.accueil(); v.ouvre(longue); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Écrire en privé')
    v.ecrire('.chat-compose textarea', 'Je lis ta page.'); v.toucher('.mail-envoi'); v.attendre('.bubble.mine .mail-etat >> text=Envoyé'); assert 'x😀 »' in s.psql("select reference from public.direct_messages where body='Je lis ta page.'"); v.retour()

    # ---- La place des fichiers est pleine : on le dit, sans accuser le réseau ----
    s.psql("insert into storage.objects(bucket_id,name,owner_id,metadata) select 'tawfeex','" + ids['khady'] + "/'||gen_random_uuid()||'.webp','" + ids['khady'] + "','{\"size\":1000,\"mimetype\":\"image/webp\"}' from generate_series(1,80)")
    v.accueil(); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Une photo de trop.'); p.set_input_files('.e-publier input[type=file]', image((40, 90, 130), (900, 1200))); v.attendre('.e-publier .brouillon .piece'); v.toucher('.outils .publier'); v.dit('Ta place pour les photos et les voix est pleine'); v.photo('place-pleine'); assert v.valeur('.e-publier .saisie') == 'Une photo de trop.'; v.quitter()

    # ---- Une page faite avec la première application, complétée ici : ses premières photos restent annoncées, à côté des nouvelles ----
    a = lot.ouvrir('awa'); c = lot.rpc('awa', 'publier', k='p', t='Atelier de reliure', x='', droits=True)['id']; g = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    s.psql(f"insert into turath_private.market_media values('{c}',jsonb_build_array('{g}','{g}'))"); a.ouvre(c); a.toucher('.e-discussion [aria-label="Options de la publication"]'); a.toucher('dialog[open] >> text=Modifier'); a.attendre('.e-publier >> text=Les 2 premières photos restent en place'); a.photo('premieres-photos')
    a.p.set_input_files('.e-publier input[type=file]', image((120, 60, 40), (900, 1200))); a.attendre('.e-publier .brouillon .piece'); a.toucher('.outils >> text=Enregistrer'); a.dit('Modifié'); a.attendre('.e-discussion .photos .cliche.la'); a.toucher('.e-discussion >> text=Voir les 2 premières photos'); a.vrai("() => document.querySelectorAll('.e-discussion .photos img[src^=\"data:image/png\"]').length===2")
    s.psql(f"insert into turath_private.market_media values('{P['chapelet']}',jsonb_build_array('{g}'))"); a.accueil(); a.ouvre(P['chapelet']); a.toucher('.e-annonce .quai >> text=Modifier'); a.attendre('.e-publier .cases >> text=La première photo reste en place'); a.photo('premiere-photo-annonce'); a.quitter()
