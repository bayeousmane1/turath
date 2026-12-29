"""Rien ne se perd, rien ne se double : réponse du serveur perdue, page quittée pendant l'envoi, téléphone plein, session finie, micro et sons, réponses tardives."""
from peupler import image

# Chaque son lancé par la page, pour savoir s'il joue encore ; et un micro qui tarde à répondre, comme quand le téléphone demande l'accès.
SONS = """window.sons=new Set();const jouer=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){sons.add(this);return jouer.call(this)};"""
MICRO = """window.flux=[];const ouvrir=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async x=>{window.demande=true;await new Promise(r=>setTimeout(r,900));const f=await ouvrir(x);flux.push(f);return f};"""
PLEIN = """const poser=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.plein&&/brouillon|reponses|reglages|alerts/.test(k))throw new DOMException('plein','QuotaExceededError');return poser.call(this,k,v)};"""
ANCIEN = """for(const x of ['showPopover','hidePopover','togglePopover'])delete HTMLElement.prototype[x];delete HTMLElement.prototype.popover;new MutationObserver(()=>{for(const x of document.querySelectorAll('[popover]'))x.removeAttribute('popover')}).observe(document,{childList:true,subtree:true});"""
MUETS = "() => sons.size>0&&[...sons].every(x=>x.paused)"


def jouer(lot):
    s, ids, P, e = lot.s, lot.ids, lot.P, lot.e
    P1 = image((40, 90, 130), (900, 1200))
    nombre = lambda q: int(s.psql(q))
    posts = lambda qui: nombre(f"select count(*) from turath_private.market_posts where author='{ids[qui]}'")
    reponses = lambda x: nombre(f"select count(*) from turath_private.forum_answers where body='{x}'")
    action = lambda nom, panne: (lambda m, c: panne if f'"{nom}"' in s.corps else None)
    REP, ENVOI = '.e-discussion .repondre textarea', '.e-discussion [aria-label="Envoyer"]'

    # ---- Le serveur a tout reçu, sa réponse s'est perdue : on réessaie, et il n'y en a qu'une ----
    v = lot.ouvrir('awa', avant=SONS + PLEIN); p = v.p; avant = posts('awa')
    v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Un mot envoyé sous un mauvais réseau.'); s.panne = action('publier', 'perdue'); v.toucher('.outils .publier'); v.dit('Connexion indisponible')
    assert v.valeur('.e-publier .saisie').startswith('Un mot envoyé'); s.panne = None; v.toucher('.outils .publier'); v.dit('C’est publié'); assert posts('awa') == avant + 1
    v.ouvre(P['reglure']); v.toucher(REP); v.ecrire(REP, 'Essai de réponse perdue'); s.panne = action('repondre', 'perdue'); v.toucher(ENVOI); v.dit('Connexion indisponible'); s.panne = None; v.toucher(ENVOI); v.dit('Réponse publiée'); assert reponses('Essai de réponse perdue') == 1
    # Réagir met de côté la réponse commencée, puis la rend.
    v.ouvre(P['humide']); v.toucher(REP); v.ecrire(REP, 'Une réponse déjà bien avancée.'); v.toucher('.e-discussion .rep >> text=Réagir'); assert v.valeur(REP) == ''
    v.ecrire(REP, 'Merci pour ce conseil.'); s.panne = action('repliquer', 'perdue'); v.toucher(ENVOI); v.dit('Connexion indisponible'); s.panne = None; v.toucher(ENVOI); v.dit('Réaction publiée'); assert v.valeur(REP) == 'Une réponse déjà bien avancée.'
    assert nombre("select count(*) from turath_private.forum_replies where body='Merci pour ce conseil.'") == 1

    # ---- TURÂTH se ferme : la réponse commencée se retrouve sous sa publication ----
    p.wait_for_timeout(450); p.reload(); v.attendre('.e-fil .page[data-post]'); v.ouvre(P['humide']); v.attendre('.e-discussion .rep'); assert v.valeur(REP) == 'Une réponse déjà bien avancée.'; v.toucher(REP); v.ecrire(REP, ''); p.wait_for_timeout(450); v.accueil()

    # ---- Quitter pendant l'envoi : il continue, une ligne le dit partout, et l'on reste où l'on est ----
    v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Une photo qui met du temps.'); p.set_input_files('.e-publier input[type=file]', P1); v.attendre('.e-publier .brouillon .piece'); avant = posts('awa')
    e.retenir = '/storage/v1/object/'; v.toucher('.outils .publier'); v.attendre('.e-publier.occupe'); v.retour(); v.attendre('.envoi >> text=Envoi de ta publication'); v.photo('envoi-en-cours')
    v.ouvre(P['livre']); v.attendre('.e-annonce h1 >> text=Registre'); v.accueil(); v.onglet('publier'); assert v.valeur('.e-publier .saisie') == '', 'la page en route ne se propose pas une seconde fois'
    v.ecrire('.e-publier .saisie', 'La suivante.'); v.toucher('.outils .publier'); v.dit('Ta publication précédente part encore'); v.ecrire('.e-publier .saisie', ''); v.retour(); v.ouvre(P['livre']); v.attendre('.e-annonce h1 >> text=Registre')
    e.relacher(); v.attendre('.envoi >> text=C’est publié'); assert p.is_visible('.e-annonce') and posts('awa') == avant + 1; v.photo('envoi-fini'); v.toucher('.envoi >> text=Voir'); v.attendre('.e-discussion h1, .e-discussion .sujet >> text=Une photo qui met du temps')
    # L'arrêter : rien ne part, le texte et la photo attendent.
    v.accueil(); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Je change d’avis.'); p.set_input_files('.e-publier input[type=file]', P1); v.attendre('.e-publier .brouillon .piece'); e.retenir = '/storage/v1/object/'; v.toucher('.outils .publier'); v.attendre('.e-publier.occupe'); v.retour(); v.toucher('.envoi >> text=Annuler'); v.dit('Envoi arrêté'); e.relacher()
    assert posts('awa') == avant + 1; v.onglet('publier'); assert v.valeur('.e-publier .saisie') == 'Je change d’avis.' and v.nb('.e-publier .brouillon .piece') == 1
    # Le réseau tombe après le départ : la ligne le dit, un appui reprend.
    e.retenir = '/storage/v1/object/'; v.toucher('.outils .publier'); v.attendre('.e-publier.occupe'); v.retour(); v.attendre('.envoi >> text=Envoi de ta publication'); s.panne = lambda m, c: 'coupure'; e.relacher(); v.attendre('.envoi >> text=Pas envoyé'); v.photo('envoi-rate'); s.panne = None
    v.toucher('.envoi >> text=Reprendre'); assert v.valeur('.e-publier .saisie') == 'Je change d’avis.'; v.toucher('.outils .publier'); v.dit('C’est publié'); assert posts('awa') == avant + 2
    # TURÂTH se ferme pendant l'envoi : au retour, le texte est là, et l'on sait que la photo manque.
    v.accueil(); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Coupé en plein envoi.'); p.set_input_files('.e-publier input[type=file]', P1); v.attendre('.e-publier .brouillon .piece'); e.retenir = '/storage/v1/object/'; v.toucher('.outils .publier'); v.attendre('.e-publier.occupe'); e.retenir, e.retenus = '', []
    p.reload(); v.attendre('.envoi >> text=Ta publication n’est pas partie'); v.photo('envoi-interrompu'); v.toucher('.envoi >> text=Reprendre'); v.dit('La pièce jointe est à remettre'); assert v.valeur('.e-publier .saisie') == 'Coupé en plein envoi.'; v.ecrire('.e-publier .saisie', ''); v.retour(); v.attendre('.e-fil .page[data-post]'); assert not p.is_visible('.envoi')

    # ---- Modifier : partir se demande ; un partage devient une question tant que personne n'a répondu ----
    n = lot.rpc('awa', 'publier', k='p', t='', x='Comment teindre un boubou sans abîmer le tissu ? Le mien est en bazin.', droits=True)['id']
    v.ouvre(n); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Modifier'); v.toucher('.e-publier .sortes >> text=Question'); assert v.nb('.e-publier .sortes >> text=Annonce') == 0; v.retour(); v.feuille('Garder tes changements'); v.photo('garder-tes-changements'); v.toucher('dialog[open] >> text=Abandonner'); assert lot.rpc('awa', 'un', id=n)['post']['k'] == 'p'
    v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Modifier'); v.toucher('.e-publier .sortes >> text=Question'); v.toucher('.outils >> text=Enregistrer'); v.dit('Modifié'); c = lot.rpc('awa', 'un', id=n)['post']; assert c['k'] == 'q' and c['t'].startswith('Comment teindre') and 'bazin' in c['t'] + c.get('x', ''), c
    # La même phrase, écrite sans rien choisir, est reconnue comme une question.
    v.accueil(); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Où trouver du fil ciré ? Le mien casse au troisième point.'); v.attendre('.e-publier .conseil >> text=Ta phrase est une question'); v.ecrire('.e-publier .saisie', ''); v.retour()

    # ---- Une réponse tardive n'emmène personne ailleurs ----
    e.retenir = '/rpc/tawfeex'; v.ouvre(P['tunique']); p.wait_for_timeout(120); v.accueil(); v.onglet('marche'); e.relacher(); p.wait_for_timeout(350); assert p.is_visible('.e-marche') and not p.is_visible('.e-annonce')
    v.ouvre(n); v.attendre('.e-discussion h1 >> text=Comment teindre'); v.toucher('.e-discussion [aria-label="Options de la publication"]'); e.retenir = '/rpc/tawfeex'; v.toucher('dialog[open] >> text=Modifier'); v.accueil(); v.onglet('marche'); e.relacher(); p.wait_for_timeout(350); assert p.is_visible('.e-marche') and not p.is_visible('.e-publier')

    # ---- Les sons s'arrêtent avec la page, un seul à la fois ----
    v.ouvre(P['voixq']); v.toucher('.e-discussion .sujet .vocale button >> nth=0'); v.vrai("() => [...sons].some(x=>!x.paused&&x.currentTime>.05)"); v.accueil(); v.onglet('marche'); v.vrai(MUETS)

    # ---- Le téléphone est plein : on le dit, et ce qui est choisi marche quand même ----
    p.evaluate('window.plein=true'); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Un texte qui ne tiendra pas.'); v.attendre('.e-publier >> text=Téléphone plein'); v.retour(); v.dit('Téléphone plein : ton texte n’est pas gardé'); v.onglet('moi'); v.toucher('.e-moi >> text="Nuit"'); v.vrai("() => document.documentElement.dataset.theme==='nuit'"); v.photo('plein-et-nuit'); v.quitter()

    # ---- La session est finie : on le dit tout de suite, et ce qu'on écrivait attend ----
    v = lot.ouvrir('khady'); v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Un texte qui attend la reconnexion.'); s.panne = lambda m, c: 401 if c.startswith('/rest/') else 400 if c == '/auth/v1/token' else None
    v.toucher('.outils .publier'); v.feuille('Rejoindre Tawfeex'); v.attendre('dialog[open] >> text=Ta connexion a expiré. Reconnecte-toi : ce que tu écrivais est gardé.'); v.photo('session-finie'); s.panne = None; v.fermer(); assert v.valeur('.e-publier .saisie') == 'Un texte qui attend la reconnexion.'; v.quitter()

    # ---- Le micro tarde, on est déjà parti : il se referme aussitôt, rien n'est enregistré ----
    v = lot.ouvrir('moussa', avant=MICRO); p = v.p; v.onglet('publier'); v.toucher('.outils >> text=Voix'); v.vrai('() => window.demande'); v.retour(); v.accueil(); v.vrai("() => flux.length===1&&flux[0].getTracks().every(x=>x.readyState==='ended')"); v.onglet('publier'); assert v.nb('.e-publier .brouillon .piece') == 0 and v.nb('.magneto') == 0; v.retour()
    v.ouvre(P['livre']); v.toucher('.e-annonce >> text=Poser une question'); v.toucher('.e-annonce [aria-label="Répondre avec ta voix"]'); v.vrai('() => flux.length===2'); v.accueil(); v.onglet('fil'); v.vrai("() => flux[1].getTracks().every(x=>x.readyState==='ended')"); v.quitter()

    # ---- Un vieux téléphone, sans la fonction qui met un message au premier plan : il se lit dans la feuille ouverte ----
    v = lot.ouvrir('sokhna', avant=ANCIEN); p = v.p; v.ouvre(P['chapelet']); v.toucher('.e-annonce .quai >> text=Réserver'); v.attendre('dialog[open]'); s.panne = lambda m, c: 503 if c.endswith('/rpc/tawfeex') else None; v.toucher('dialog[open] .bouton.or'); v.dit('Service indisponible')
    assert p.evaluate("() => {const n=document.getElementById('notice'),r=n.getBoundingClientRect();n.style.pointerEvents='auto';const x=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);n.style.pointerEvents='';return r.width>0&&n===x}"), 'le message est caché derrière la feuille'; v.photo('ancien-telephone'); s.panne = None; v.fermer(); v.quitter()

    # ---- Sans réseau, une publication inconnue : une flèche pour repartir, « Réessayer » en entier, pas de case pour répondre ----
    v = lot.ouvrir(); p = v.p; s.panne = lambda m, c: 'coupure'; v.ouvre(P['pages']); v.attendre('.e-discussion >> text=Hors connexion'); assert p.locator('.e-discussion [aria-label="Retour"] >> visible=true').count() == 1 and p.locator('.e-discussion .repondre >> visible=true').count() == 0; v.photo('hors-connexion'); s.panne = None; v.toucher('.e-discussion >> text=Réessayer'); v.attendre('.e-discussion .repondre'); v.accueil()

    # ---- S'inscrire pour publier : au retour, le texte est là, et l'on sait ce qu'il reste à faire ----
    v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Qui répare les reliures anciennes à Touba ?'); v.toucher('.outils .publier'); v.toucher('dialog[open] >> text=Créer un compte'); C = 'main .auth-screen'
    v.ecrire(C + ' [name=email]', 'ami@example.test'); v.ecrire(C + ' [name=password]', 'une-phrase-de-passe'); v.toucher(C + ' >> text=Créer mon compte'); v.ecrire(C + ' [name=code]', '123456'); v.toucher(C + ' >> text=Vérifier mon code'); v.ecrire('main [name=name]', 'Ami Diallo'); v.toucher('main >> text=Entrer dans Tawfeex')
    v.dit('Bienvenue, Ami. Ta question est prête'); v.photo('bienvenue'); v.toucher('.outils .publier'); v.dit('C’est publié'); v.attendre('.e-discussion h1 >> text=Qui répare les reliures'); v.quitter()
