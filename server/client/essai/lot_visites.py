"""L'administrateur entre dans les comptes d'exemple, y agit comme eux, passe de l'un à l'autre, et revient au sien : rien ne se mélange, rien ne se perd."""
import re

EX = lambda n: f'00000000-0000-4000-8000-0000000000{n:02x}'
PAGE = lambda n: f'00000000-0000-4000-8001-{n:012d}'
IDRISSA, AWA, AMINATA, BABACAR = 1, 8, 10, 12
CARTE = 'main .auth-screen'


def rien_de_perdu(lot):
    """Sur un petit téléphone : ce que l'administration avait commencé l'attend, un message comme une page et sa photo. Et le bandeau dit en entier chez qui l'on est."""
    from peupler import image
    s, ids, P = lot.s, lot.ids, lot.P; v = lot.ouvrir('equipe', aal='aal2', viewport={'width': 320, 'height': 640}); p = v.p
    v.ouvre(P['humide']); v.toucher('.e-discussion .qui .nom >> nth=0'); v.toucher('.e-profil >> text="Écrire"'); v.attendre('.chat-compose'); v.ecrire('.chat-compose textarea[name=body]', 'Bonjour Awa, je voulais te dire'); v.accueil()
    v.onglet('publier'); v.attendre('.e-publier .saisie'); v.ecrire('.e-publier .saisie', 'Une page et sa photo.'); p.set_input_files('.e-publier input[type=file]', image()); v.attendre('.e-publier .brouillon .piece'); v.retour(); v.accueil()
    def page(): v.onglet('moi'); v.toucher('.e-moi >> text=Comptes d’exemple'); v.attendre('.compte-exemple >> nth=0')
    page(); v.toucher(f'.compte-exemple[data-compte="{EX(IDRISSA)}"] >> text="Entrer"'); v.attendre('.visite'); v.attendre('.e-fil .page[data-post]')
    # Le nom du compte se lit en entier ; un lecteur d'écran entend d'abord le bandeau, et ce que fait chacun de ses boutons.
    assert p.evaluate("() => {const b=document.querySelector('.visite'),n=b.querySelector('button:last-child span');return document.body.firstElementChild===b&&n.textContent==='Oustaz Idrissa Sall'&&n.scrollWidth<=n.clientWidth+1&&innerWidth===320}"), p.evaluate("() => document.querySelector('.visite').outerHTML")
    dits = p.evaluate("() => [...document.querySelectorAll('.visite button')].map(x=>x.getAttribute('aria-label'))"); assert dits == ['Revenir à mon compte', 'Compte d’exemple : Oustaz Idrissa Sall. Changer de compte'], dits; v.photo('petit-ecran')
    # Chez lui, ni ce message ni cette page. Il en commence une à son tour, qui l'attendra aussi.
    v.onglet('publier'); v.attendre('.e-publier .saisie'); assert not v.valeur('.e-publier .saisie') and not v.nb('.e-publier .brouillon .piece'); v.ecrire('.e-publier .saisie', 'Une réflexion d’Idrissa.'); v.retour(); v.accueil()
    v.toucher('.visite button >> nth=0'); v.attendre('.compte-exemple >> nth=0'); v.accueil()
    v.onglet('publier'); v.attendre('.e-publier .brouillon .piece'); assert v.valeur('.e-publier .saisie') == 'Une page et sa photo.'; v.photo('brouillon-retrouve'); v.retour(); v.accueil()
    v.ouvre(P['humide']); v.toucher('.e-discussion .qui .nom >> nth=0'); v.toucher('.e-profil >> text="Écrire"'); v.attendre('.chat-compose'); assert v.valeur('.chat-compose textarea[name=body]') == 'Bonjour Awa, je voulais te dire'; v.photo('message-retrouve'); v.accueil()
    # La demande de vérification inventée se dit inventée, et passe après les vraies.
    s.psql(f"insert into public.scholar_applications(user_id,specialties,evidence) values('{ids['lamine']}','Reliure','Une vraie demande.')")
    v.onglet('moi'); v.toucher('.e-moi >> text=Console d’administration'); v.attendre('main >> text=Demandes de certification'); v.attendre('main >> text=Exemple, demande inventée (Oustaz Idrissa Sall)'); t = v.lu('main'); assert t.index('Une vraie demande.') < t.index('Exemple, demande inventée'); v.quitter()


def jouer(lot):
    lot.s.exemples()
    for f in PARTIES: f(lot)


def essais(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    nombre = lambda q: int(s.psql(q))
    mail = lambda n: next(m for m, (i, _) in s.comptes.items() if i == EX(n))

    def page(v): v.onglet('moi'); v.toucher('.e-moi >> text=Comptes d’exemple'); v.attendre('.compte-exemple >> nth=0')
    def entrer(v, n): v.toucher(f'.compte-exemple[data-compte="{EX(n)}"] >> text="Entrer"'); v.attendre('.visite'); v.attendre('.e-fil .page[data-post]'); assert qui(v) == EX(n)
    def changer(v, n, nom): v.toucher('.visite button >> nth=1'); v.feuille('Changer de compte'); v.toucher(f'dialog[open] >> text={nom}'); v.vrai('n => document.querySelector(".visite button:last-child").textContent===n', nom); v.attendre('.e-fil .page[data-post]'); assert qui(v) == EX(n)
    def revenir(v): v.toucher('.visite >> text=Mon compte'); v.attendre('.compte-exemple >> nth=0'); assert not v.nb('.visite >> visible=true') and 'en-exemple' not in v.p.evaluate('document.body.className')
    def qui(v): return re.search(r'essai-([0-9a-f-]{36})', v.p.evaluate("localStorage.getItem('turath.cercle.keep')||''"))[1]
    def composer(v): v.toucher('#nav [data-tab=publier]'); v.attendre('.e-publier .saisie'); v.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')")
    def garde(v, k): return v.p.evaluate('k => localStorage.getItem(k)', k)

    # ---- Chez Oustaz Idrissa : accepter la réservation de son livre, répondre à un message, publier une réflexion ----
    v = lot.ouvrir('equipe', aal='aal2'); p = v.p
    # Ce que l'équipe écrivait et a lu dans son propre compte l'attendra à son retour.
    v.ouvre(P['humide']); v.accueil(); composer(v); v.ecrire('.e-publier .saisie', 'Mon brouillon à moi.'); v.retour(); v.attendre('.e-fil .page'); vus = garde(v, 'turath.cercle.vus'); assert vus
    page(v); entrer(v, IDRISSA); assert v.lu('.visite button >> nth=1') == 'Oustaz Idrissa Sall'; v.photo('chez-idrissa')
    composer(v); assert not v.valeur('.e-publier .saisie'), 'le brouillon de l’équipe ne suit pas chez un exemple'; v.controler('publier-chez-un-exemple')
    v.ecrire('.e-publier .saisie', 'Une question de mes élèves : que veut dire « himma » ? L’élan du cœur vers un but.'); v.toucher('.outils >> text=Publier'); v.attendre('.e-discussion h1 >> text=Une question de mes élèves'); v.photo('publie-chez-un-exemple'); v.accueil()
    neuve = s.psql(f"select id from turath_private.market_posts where author='{EX(IDRISSA)}' order by created desc limit 1"); assert not neuve.startswith('00000000')
    # Tout le monde la lit, avec sa mention et, cette fois, sa date : elle vient d'être écrite.
    w = lot.ouvrir(); w.ouvre(neuve); w.attendre('.e-discussion .mention'); w.attendre('.e-discussion >> text=L’élan du cœur'); assert re.search(r'\bmin\b|instant', w.lu('.e-discussion .qui small')); w.quitter()
    v.onglet('moi'); v.toucher('.e-moi .carre >> text=Réservations'); v.toucher('.reservation[data-etat=requested] >> text="Accepter"'); v.toucher('dialog[open] .bouton.or'); v.attendre('.reservation[data-etat=accepted] >> text=Babacar Ndao'); v.photo('reservation-acceptee')
    v.onglet('messages'); v.toucher('.thread >> text=Aminata Ly'); v.attendre('.mail-qui .mention'); v.ecrire('.chat-compose textarea[name=body]', 'Envoie-les toutes.'); v.toucher('.chat-compose .mail-envoi'); v.attendre('.bubble.mine >> text=Envoie-les toutes.'); v.attendre('.bubble.mine .mail-etat >> text=Envoyé'); v.photo('repondre-a-aminata'); v.accueil()

    # Avec un vrai membre, rien à faire : ni réserver, ni répondre, et le serveur dit pourquoi.
    v.ouvre(P['livre']); v.attendre('.e-annonce .quai >> text=Publier mon annonce'); assert not v.nb('.e-annonce .quai >> text=/^(Réserver|Écrire)$/'); v.accueil()
    lot.refuser(r'"aimer".*exemple'); v.ouvre(P['humide']); v.toucher('.e-discussion .sujet .gestes [aria-label^="Aimer"]'); v.dit('Un compte d’exemple n’agit qu’avec'); v.accueil()
    # Mais il peut répondre à l'équipe, son vrai compte : on essaie les deux côtés.
    sienne = lot.rpc('equipe', 'publier', k='q', t='Une question de l’équipe, pour essayer ?', x='', droits=True)['id']; v.ouvre(sienne); v.ecrire('.e-discussion .repondre textarea', 'Je vois ta question.'); v.toucher('.e-discussion [aria-label="Envoyer"]'); v.dit('Réponse publiée'); v.accueil()

    # ---- D'un exemple à l'autre, sans repasser par son compte ----
    changer(v, BABACAR, 'Babacar Ndao'); v.onglet('moi'); v.attendre('.e-moi h1 .mention'); v.toucher('.e-moi .carre >> text=Réservations'); v.attendre('.reservation[data-etat=accepted] >> text=Oustaz Idrissa Sall'); v.photo('babacar')
    changer(v, AMINATA, 'Aminata Ly'); v.onglet('messages'); v.attendre('.thread.non-lu >> text=Envoie-les toutes.'); v.photo('aminata')
    # Son nom change, sa mention reste.
    v.onglet('moi'); v.toucher('.e-moi >> text=Mon profil'); v.attendre('.e-liste input >> nth=0'); assert v.valeur('.e-liste input >> nth=0') == 'Aminata Ly'; v.ecrire('.e-liste input >> nth=0', 'Aminata Ly Diop'); v.toucher('.e-liste >> text=Enregistrer'); v.dit('nregistré'); assert s.psql(f"select display_name from public.community_profiles where user_id='{EX(AMINATA)}'") == 'Aminata Ly Diop · Exemple'
    # L'application redémarre : on est toujours chez elle, et le chemin du retour est là.
    p.reload(); v.attendre('.visite >> text=Aminata Ly Diop'); v.attendre('.e-fil .page[data-post]'); v.photo('apres-redemarrage')
    # Ses wirds à soi n'entrent pas dans un compte d'exemple.
    WIRD = "() => window.turathWird(JSON.stringify({selected:'',profile:{},entries:{a:{done:true}}}))"
    p.evaluate(WIRD); v.attendre('main >> text=Tu es chez un exemple.'); v.photo('wirds'); v.toucher('main >> text=Annuler'); v.vrai('() => true'); assert lot.e.dehors and lot.e.dehors[-1].endswith('/actions/bibliotheque'), lot.e.dehors; p.reload(); v.attendre('.visite >> text=Aminata Ly Diop'); v.attendre('.e-fil .page[data-post]')

    # ---- Revenir : son compte, son brouillon, ses lectures, et la page de l'équipe où l'on en était ----
    revenir(v); assert qui(v) == ids['equipe'] and garde(v, 'turath.cercle.keep').endswith('aal2') and not garde(v, 'turath.cercle.moi') and garde(v, 'turath.cercle.vus') == vus; v.photo('retour')
    composer(v); assert v.valeur('.e-publier .saisie') == 'Mon brouillon à moi.'; v.retour(); v.attendre('.compte-exemple >> nth=0')
    assert not [k for k in p.evaluate('Object.keys(localStorage)') if k.endswith('.exemple')], p.evaluate('Object.keys(localStorage)')
    assert nombre(f"select count(*) from public.direct_messages where sender_id='{ids['equipe']}'") == 0

    # ---- Remettre à neuf : ce qu'on a essayé s'efface, les vrais membres ne bougent pas ----
    VRAIS = f"select md5(string_agg(t::text,'|' order by id)) from turath_private.market_posts t where not turath_private.tawfeex_exemple(author) and id<>'{sienne}'"; vrais = s.psql(VRAIS); assert lot.rpc('equipe', 'un', id=sienne)['post']['n'] == 1
    v.toucher('.corps-moi >> text=Remettre à neuf'); v.feuille('Remettre les exemples à neuf'); v.photo('remettre-a-neuf'); v.toucher('dialog[open] .choix-final >> text=Remettre à neuf'); v.dit('comme au premier jour')
    assert nombre(f"select count(*) from turath_private.market_posts where id='{neuve}'") == 0 and s.psql(f"select display_name from public.community_profiles where user_id='{EX(AMINATA)}'") == 'Aminata Ly · Exemple'
    assert vrais == s.psql(VRAIS) and not lot.rpc('equipe', 'un', id=sienne)['post'].get('n'); v.attendre(f'.compte-exemple[data-compte="{EX(IDRISSA)}"] >> text=1 réservation à traiter · 1 message à lire')

    # ---- Le réseau tombe en entrant, puis en revenant : on reste où l'on est, et le geste se refait ----
    s.panne = lambda m, c: 'coupure' if c == '/auth/v1/token' else None
    v.toucher(f'.compte-exemple[data-compte="{EX(AWA)}"] >> text="Entrer"'); v.dit('réseau'); assert qui(v) == ids['equipe'] and not v.nb('.visite >> visible=true')
    s.panne = None; entrer(v, AWA); s.panne = lambda m, c: 'coupure' if c == '/auth/v1/token' else None; v.toucher('.visite >> text=Mon compte'); v.dit('réseau'); assert qui(v) == EX(AWA); s.panne = None
    # La synchronisation des wirds ramène d'elle-même à son propre compte, et lui demande avant d'envoyer.
    p.evaluate(WIRD); v.toucher('main >> text=Revenir à mon compte et synchroniser'); v.attendre('main >> text=Synchroniser ta progression'); assert qui(v) == ids['equipe'] and not v.nb('.visite >> visible=true') and not [x for x in s.appels if b'"save"' in x[2] and 'personal' in x[1]]; p.reload(); v.attendre('.e-fil .page[data-post]'); page(v); entrer(v, AWA)
    # Une publication est en train de partir : on attend qu'elle soit en ligne avant de changer de compte.
    composer(v); v.ecrire('.e-publier .saisie', 'Le fil de lin du registre.'); lot.e.retenir = '/rpc/tawfeex'; v.toucher('.outils >> text=Publier'); v.toucher('.visite >> text=Mon compte'); v.dit('Une publication est en train de partir'); lot.e.relacher(); v.attendre('.e-discussion h1 >> text=Le fil de lin'); assert qui(v) == EX(AWA)
    # La session de l'équipe a fini entre-temps : on le dit, et il faut se reconnecter à son compte.
    lot.refuser(r'^400 POST /auth/v1/token'); m = next(m for m, (i, _) in s.comptes.items() if i == ids['equipe']); garder = s.comptes.pop(m); v.toucher('.visite >> text=Mon compte'); v.attendre(f'{CARTE} >> text=Ta connexion a expiré pendant l’essai'); s.comptes[m] = garder
    assert not v.nb('.visite >> visible=true') and not garde(v, 'turath.cercle.moi') and not garde(v, 'turath.cercle.keep'), (v.nb('.visite >> visible=true'), p.evaluate('({...localStorage})')); v.photo('reconnexion'); v.quitter()

    # ---- Depuis un autre téléphone, avec l'adresse et le mot de passe copiés : le bandeau dit où l'on est ----
    v = lot.ouvrir(viewport={'width': 360, 'height': 640}, theme='dark'); p = v.p; v.toucher('.e-fil >> text=Entrer'); v.toucher('dialog[open] >> text=Se connecter avec mon e-mail'); v.ecrire(f'{CARTE} [name=email]', mail(IDRISSA)); v.ecrire(f'{CARTE} [name=password]', s.comptes[mail(IDRISSA)][1]); v.toucher(f'{CARTE} >> text="Connexion"')
    v.attendre('.visite >> text=Exemple : Oustaz Idrissa Sall'); v.attendre('.e-fil .page[data-post]'); assert not v.nb('.visite button'); v.photo('connexion-directe'); v.onglet('moi'); v.attendre('.e-moi h1'); assert not v.nb('.e-moi >> text=Compte et données') and not v.nb('.e-moi >> text=Comptes d’exemple'); v.toucher('.e-moi >> text=Se déconnecter'); v.toucher('dialog[open] .choix-final >> text=Se déconnecter'); v.attendre('.e-fil >> text=Entrer'); assert not v.nb('.visite >> visible=true'); v.quitter()


def croisements(lot):
    """Réseau lent, gestes trop rapides, autre personne au même téléphone, téléphone plein : rien ne passe d'un compte à l'autre, et la session de l'administration n'est jamais perdue."""
    from parcours import Vue
    s, ids = lot.s, lot.ids; REP, SIEN, QQ = '.e-discussion .repondre textarea', 'Mon brouillon à moi, long à écrire.', PAGE(203)
    def page(v): v.onglet('moi'); v.toucher('.e-moi >> text=Comptes d’exemple'); v.attendre('.compte-exemple >> nth=0')
    def entrer(v, n=AWA): v.toucher(f'.compte-exemple[data-compte="{EX(n)}"] >> text="Entrer"'); v.attendre('.visite'); v.attendre('.e-fil .page[data-post]')
    def composer(v): v.toucher('#nav [data-tab=publier]'); v.attendre('.e-publier .saisie'); v.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')")
    def qui(v): return re.search(r'essai-([0-9a-f-]{36})', v.p.evaluate("localStorage.getItem('turath.cercle.keep')||''"))[1]
    def cles(v, fin='.exemple'): return [k for k in v.p.evaluate('Object.keys(localStorage)') if k.endswith(fin)]
    def lent(v, geste, encore=None):
        """Le geste part, le réseau tarde ; on continue, puis la réponse arrive."""
        lot.e.retenir = '/auth/v1/token'; geste()
        for _ in range(60):
            if lot.e.retenus: break
            v.p.wait_for_timeout(50)
        if encore: encore()
        lot.e.relacher()
    v = lot.ouvrir('equipe', aal='aal2'); p = v.p; p.evaluate("() => {localStorage.setItem('turath.cercle.reglages',JSON.stringify({vente:'Dakar'}))}"); p.reload(); v.attendre('.e-fil .page[data-post]')
    composer(v); v.ecrire('.e-publier .saisie', SIEN); v.retour(); v.ouvre(QQ); v.ecrire(REP, 'Ma réponse commencée.'); v.accueil()

    # Elle touche « Mon compte » et continue d'écrire chez l'exemple : ni son brouillon ni sa réponse ne changent.
    page(v); entrer(v); composer(v); v.ecrire('.e-publier .saisie', 'Texte d’Awa.')
    lent(v, lambda: v.toucher('.visite >> text=Mon compte'), lambda: p.locator('.e-publier .saisie >> visible=true').press_sequentially(' Et la suite.')); v.attendre('.compte-exemple >> nth=0'); p.wait_for_timeout(700)
    composer(v); assert v.valeur('.e-publier .saisie') == SIEN, v.valeur('.e-publier .saisie'); v.retour()
    entrer(v); v.ouvre(QQ); v.attendre(REP); assert not v.valeur(REP); v.ecrire(REP, 'Réponse d’Awa.')
    lent(v, lambda: v.toucher('.visite >> text=Mon compte'), lambda: p.locator(REP + ' >> visible=true').press_sequentially(' Et la suite.')); v.attendre('.compte-exemple >> nth=0'); p.wait_for_timeout(700)
    v.accueil(); v.ouvre(QQ); v.attendre(REP); assert v.valeur(REP) == 'Ma réponse commencée.', v.valeur(REP); v.accueil()

    # Deux changements coup sur coup : le second attend, et la session de l'administration reste ouverte.
    page(v); entrer(v); v.toucher('.visite button >> nth=1'); v.feuille('Changer de compte')
    lent(v, lambda: v.toucher('dialog[open] >> text=Babacar Ndao'), lambda: (p.evaluate("() => document.querySelector('.visite button').click()"), v.dit('le changement de compte est en cours')))
    v.vrai('n => document.querySelector(".visite button:last-child").textContent===n', 'Babacar Ndao'); assert qui(v) == EX(BABACAR); v.attendre('.e-fil .page[data-post]')

    # La ville du Marché et le lieu de remise sont à chacun.
    v.onglet('marche'); p.evaluate("() => {const k='turath.cercle.reglages',x=JSON.parse(localStorage.getItem(k));if(x.ville||x.vente)throw Error('lieux de l’administration : '+JSON.stringify(x));localStorage.setItem(k,JSON.stringify({...x,ville:'Touba',vente:'Kaolack'}))}")

    # Le réseau coupe juste après le changement : le retour du téléphone ne ramène pas chez l'exemple.
    composer(v); v.ecrire('.e-publier .saisie', 'Texte de Babacar.'); s.panne = lambda m, c: 'coupure' if 'community_access' in c else None
    v.toucher('.visite >> text=Mon compte'); v.attendre('main >> text=Réessayer'); assert not v.retour() and not v.nb('.e-publier .saisie >> visible=true'); v.photo('coupure-au-retour'); s.panne = None
    v.toucher('main >> text=Réessayer'); v.attendre('.compte-exemple >> nth=0'); assert qui(v) == ids['equipe'] and not cles(v)
    x = p.evaluate("() => JSON.parse(localStorage.getItem('turath.cercle.reglages'))"); assert (x['ville'], x['vente']) == ('', 'Dakar'), x
    composer(v); assert v.valeur('.e-publier .saisie') == SIEN; v.retour()

    # Une réponse arrivée après coup ne dit rien à personne.
    entrer(v); v.ouvre(QQ); lot.e.retenir = '/rpc/tawfeex'; v.toucher('.e-discussion .sujet .gestes button >> nth=0'); lot.e.retenir = ''; v.toucher('.visite >> text=Mon compte'); v.attendre('.compte-exemple >> nth=0')
    p.evaluate("() => {window.mots=[];new MutationObserver(()=>{const x=document.getElementById('notice').textContent;if(x)mots.push(x)}).observe(document.getElementById('notice'),{childList:true,characterData:true,subtree:true})}"); lot.e.relacher(); p.wait_for_timeout(500); assert not p.evaluate('mots'), p.evaluate('mots')

    # Téléphone plein : le chemin du retour ne tiendrait pas, on n'entre pas.
    p.evaluate("() => {let b='x'.repeat(65536),i=0;for(;;)try{localStorage.setItem('livres.'+i++,b)}catch{if(b.length<2)break;b=b.slice(0,b.length>>1)}}")
    v.toucher(f'.compte-exemple[data-compte="{EX(AWA)}"] >> text="Entrer"'); v.dit('Ton téléphone est plein'); assert qui(v) == ids['equipe'] and not v.nb('.visite >> visible=true'); v.photo('telephone-plein')
    p.evaluate("() => {for(const k of Object.keys(localStorage))if(k.startsWith('livres.'))localStorage.removeItem(k)}")

    # Une vraie membre se connecte là où l'essai était ouvert : ni bandeau, ni chemin vers le compte de l'administration.
    entrer(v); m = next(m for m, (i, _) in s.comptes.items() if i == EX(AWA)); garder = s.comptes.pop(m); s.panne = lambda m, c: 401 if c.startswith('/rest') else None; lot.refuser('^40[01] ')
    v.onglet('messages'); v.toucher('text=Me reconnecter'); s.panne = None; v.toucher('dialog[open] >> text=Se connecter avec mon e-mail')
    v.ecrire(f'{CARTE} [name=email]', 'awa@example.test'); v.ecrire(f'{CARTE} [name=password]', s.comptes['awa@example.test'][1]); v.toucher(f'{CARTE} >> text="Connexion"'); v.attendre('#nav [data-tab=moi] img.em'); s.comptes[m] = garder
    v.vrai("() => document.querySelector('.visite').hidden"); assert qui(v) == ids['awa'] and not cles(v) and not cles(v, 'cercle.moi'), p.evaluate('({...localStorage})'); v.photo('une-vraie-membre'); v.quitter()

    # Sans « Rester connecté », application fermée pendant l'essai : il n'en reste rien au démarrage.
    v = lot.ouvrir('equipe', aal='aal2'); p = v.p; page(v); p.evaluate("() => localStorage.setItem('turath.cercle.remember','0')"); entrer(v); composer(v); v.ecrire('.e-publier .saisie', 'Texte d’Awa.'); v.retour(); assert cles(v)
    p.evaluate("() => localStorage.removeItem('turath.cercle.keep')"); p.reload(); v.attendre('.e-fil .page[data-post]'); assert not cles(v), cles(v); v.quitter()

    # Un navigateur qui ne garde rien : l'essai s'ouvre et se ferme en mémoire, sans parler d'un téléphone plein.
    v = lot.ouvrir('equipe', aal='aal2'); p = v.p; page(v); p.evaluate("() => {for(const x of ['getItem','setItem','removeItem'])Storage.prototype[x]=()=>{throw new DOMException('refusé','SecurityError')}}")
    v.toucher(f'.compte-exemple[data-compte="{EX(AWA)}"] >> text="Entrer"'); v.attendre('.visite >> text=Mon compte'); v.attendre('.e-fil .page[data-post]'); v.toucher('.visite >> text=Mon compte'); v.attendre('.compte-exemple >> nth=0'); assert not v.nb('.visite >> visible=true'); v.quitter()

    # Deux onglets du site : revenu à son compte dans l'un, l'autre relit la page au lieu de redemander une session déjà servie.
    site = lot.site(); v = lot.ouvrir('equipe', sur=site, aal='aal2'); page(v); entrer(v); w = Vue(lot, v.p.context.new_page()); w.p.goto(site.base + 'index.html'); w.attendre('.e-fil .page[data-post]'); w.toucher('.visite >> text=Mon compte'); w.attendre('.compte-exemple >> nth=0')
    v.p.bring_to_front(); v.p.evaluate('window.avant=1'); v.toucher('.visite >> text=Mon compte'); v.vrai('() => !window.avant'); v.attendre('.e-fil .page[data-post]'); assert qui(v) == ids['equipe'] and not v.nb('.visite >> visible=true') and not cles(v); v.quitter()


PARTIES = [essais, rien_de_perdu, croisements]
