"""Le Marché, vendre et acheter : écrire au vendeur, réserver, accepter, remettre, confirmer, l'avis ; motifs d'annulation ; exemplaires et corrections ; annonce retirée."""
import json, time


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    stock = lambda nom: lot.rpc('lamine', 'un', id=P[nom])['post'].get('st', 0)
    nombre = lambda q: int(s.psql(q))
    def lire(v, nom, attendu='.e-annonce .faits'):
        v.p.evaluate('x => window.turathOuvre(x)', P.get(nom, nom)); v.attendre(attendu)

    # ---- Écrire au vendeur sans quitter l'annonce : rien ne part avant l'appui, et rien n'apparaît chez lui ----
    m = lot.ouvrir('mariama'); lire(m, 'babouches', '.e-annonce .mot-rapide'); assert m.valeur('.e-annonce .mot-rapide input') == 'Est-ce encore disponible ?'
    m.toucher('.e-annonce .mot-rapide >> text=Le prix est-il ferme ?'); assert m.valeur('.e-annonce .mot-rapide input') == 'Le prix est-il ferme ?'
    fils = "select count(*) from public.direct_threads"; avant = nombre(fils); m.retour(); assert nombre(fils) == avant, 'aucune conversation vide'
    lire(m, 'babouches', '.e-annonce .mot-rapide'); m.ecrire('.e-annonce .mot-rapide input', 'Avez-vous la pointure 41 ?'); m.p.locator('.e-annonce .mot-rapide').scroll_into_view_if_needed(); m.photo('mot-rapide'); m.toucher('.e-annonce [aria-label^="Envoyer à"]'); m.attendre('.e-annonce .envoye >> text=Message envoyé à Abdou')
    assert nombre(fils) == avant + 1 and '« Babouches brodées, pointure 42 »' in s.psql("select reference from public.direct_messages order by created_at desc limit 1"); m.toucher('.e-annonce >> text=Voir la conversation'); m.attendre('.e-conversation .bubble.mine >> text=pointure 41'); m.quitter()

    # ---- Réserver : un exemplaire est mis de côté, l'annonce dit où l'on en est ----
    v = lot.ouvrir('lamine'); p = v.p; avant = stock('livre'); lire(v, 'livre'); assert 'Paie seulement quand tu as l’article en main' in v.lu('.e-annonce .prudence'); v.photo('annonce'); v.toucher('.e-annonce .quai >> text=Réserver'); v.feuille('Réserver cet article'); v.photo('reserver')
    v.toucher('dialog[open] >> text=Confirmer la réservation'); v.dit('Demande envoyée à Cheikh'); assert stock('livre') == avant - 1
    v.attendre('.e-annonce .mes-res >> text=En attente de la réponse de Cheikh'); v.attendre('.e-annonce .mes-res >> text=Il reste 5 jours'); assert v.lu('.e-annonce .etapes .fait') == 'Demandée'; v.photo('ma-reservation')
    # Chez le vendeur : l'activité, puis la réservation avec le temps qui reste, puis les gestes.
    c = lot.ouvrir('cheikh'); c.toucher('.e-fil .cloche'); c.toucher('.e-activite [aria-label*="souhaite réserver"]'); c.attendre('.e-liste .reservation.a-toi >> text=Accepte ou refuse'); assert 'Lamine souhaite l’acheter. Il reste 5 jours pour répondre' in c.lu('.e-liste .reservation'); c.photo('vendeur-demande')
    faire = lambda qui, label, titre=None: (qui.toucher(f'.reservation >> text="{label}"'), qui.feuille(titre or label), qui.toucher('dialog[open] .bouton >> nth=-1'))
    faire(c, 'Accepter'); c.dit('Réservation acceptée. Convenez de la remise'); c.attendre('.e-liste .reservation >> text=Remets l’article')
    faire(c, 'C’est remis'); c.dit('Lamine doit maintenant confirmer'); c.vrai("() => document.querySelectorAll('.e-liste:not([hidden]) .etapes .fait').length===3")
    c.toucher('.reservation >> text="Écrire"'); c.attendre('.e-conversation .mail-about >> text=Registre relié cuir'); assert not c.nb('.e-conversation >> text=/encore disponible|prix est-il ferme/'); c.controler('vendeur-ecrit'); c.retour(); c.attendre('.e-liste .reservation')
    # Déclarée trop tôt : le vendeur revient en arrière ; l'acheteur le lit, et l'annonce ouverte se relit.
    faire(c, 'Pas encore remis'); c.dit('C’est corrigé'); c.attendre('.e-liste .reservation >> text=Remets l’article'); faire(c, 'C’est remis'); c.attendre('.e-liste .reservation >> text=En attente de Lamine')
    v.retour(); lire(v, 'livre', '.e-annonce .quai >> text=As-tu bien reçu ?'); v.toucher('.e-annonce .quai >> text=As-tu bien reçu ?'); v.attendre('.e-annonce .mes-res .toi >> text=C’est à toi')
    v.toucher('.reservation >> text="Je n’ai rien reçu"'); v.feuille('Je n’ai rien reçu'); v.toucher('dialog[open] >> text=Rendez-vous manqué'); v.photo('pas-recu'); v.toucher('dialog[open] >> text=Prévenir Cheikh'); v.dit('Cheikh va le savoir'); v.attendre('.e-annonce .mes-res >> text=Cheikh sait que tu n’as rien reçu')
    c.accueil(); c.toucher('.e-fil .cloche'); c.attendre('.e-activite .avis:has-text("dit n’avoir rien reçu") >> text=« Rendez-vous manqué »'); c.toucher('.e-activite [aria-label*="dit n’avoir rien reçu"]'); c.attendre('.e-liste .reservation >> text=Lamine n’a rien reçu'); faire(c, 'C’est remis'); c.dit('Lamine doit maintenant confirmer')
    # L'acheteur confirme depuis ses réservations, puis donne son avis ; la note se lit chez le vendeur.
    v.accueil(); v.onglet('moi'); v.toucher('.carres button:nth-child(3)'); v.photo('mes-reservations'); faire(v, 'Oui, je l’ai'); v.dit('Merci. Ton avis aidera'); v.toucher('.e-liste .reservation >> text=Donner un avis')
    v.attendre('dialog[open] [name=body]'); v.toucher('dialog[open] >> text=Publier mon avis'); v.attendre('dialog[open] .inline-error >> text=Touche une étoile'); v.toucher('dialog[open] .noter label >> nth=3'); v.attendre('dialog[open] .noter >> text=Très bien'); v.photo('donner-avis')
    v.ecrire('dialog[open] [name=body]', 'Registre conforme, remise à l’heure.'); v.toucher('dialog[open] >> text=Publier mon avis'); v.dit('Merci, ton avis est publié'); v.attendre('.e-liste .reservation >> text=Mon avis : 4 sur 5')
    lire(v, 'livre', '.e-annonce .vendeur .note'); v.toucher('.e-annonce .vendeur .note'); v.feuille('Avis sur Cheikh Ba'); v.attendre('dialog[open] >> text=Registre conforme'); v.photo('avis'); v.fermer(); v.retour()
    c.accueil(); c.toucher('.e-fil .cloche'); c.attendre('.e-activite >> text=t’a laissé un avis : 4 sur 5'); c.retour(); c.onglet('moi'); c.toucher('.carres button:nth-child(3)'); c.attendre('.e-liste .reservation >> text=Registre conforme'); c.controler('vente-finie'); c.quitter()
    # Un avis blessant se signale comme le reste : jamais le sien, et l'équipe reçoit son texte avec le motif.
    v.accueil(); lire(v, 'livre', '.e-annonce .vendeur .note'); v.toucher('.e-annonce .vendeur .note'); v.feuille('Avis sur Cheikh Ba'); v.attendre('dialog[open] >> text=Registre conforme'); assert v.nb('dialog[open] >> text="Signaler"') == 0 == v.nb('dialog[open] >> text="Retirer"'), 'son propre avis ne se signale pas'; v.fermer(); v.retour()
    t = lot.ouvrir('awa'); lire(t, 'livre', '.e-annonce .vendeur .note'); t.toucher('.e-annonce .vendeur .note'); t.feuille('Avis sur Cheikh Ba'); assert t.nb('dialog[open] >> text="Retirer"') == 0; t.photo('avis-d-un-autre'); t.toucher('dialog[open] >> text="Signaler"')
    t.toucher('dialog[open] >> text=/fausse information/'); t.toucher('dialog[open] >> text="Envoyer"'); t.dit('Merci. L’équipe va regarder'); t.quitter()
    assert s.psql("select target_type||' '||reason from public.community_reports order by created_at desc limit 1") == 'profile Avis sur Cheikh Ba : « Registre conforme, remise à l’heure. ». Faux compte ou fausse information'
    q = lot.ouvrir('equipe', aal='aal2'); lire(q, 'livre', '.e-annonce .vendeur .note'); q.toucher('.e-annonce .vendeur .note'); q.feuille('Avis sur Cheikh Ba'); q.toucher('dialog[open] >> text="Retirer"'); q.feuille('Retirer cet avis'); q.toucher('dialog[open] >> text="Retirer" >> nth=-1'); q.dit('L’avis est retiré'); assert nombre('select count(*) from turath_private.market_reviews') == 0; q.quitter()
    v.accueil(); v.onglet('moi'); v.toucher('.carres button:nth-child(3)'); v.toucher('.e-liste .reservation >> text=Donner un avis'); v.attendre('dialog[open] [name=body]'); v.toucher('dialog[open] .noter label >> nth=3'); v.toucher('dialog[open] >> text=Publier mon avis'); v.dit('Merci, ton avis est publié')
    v.toucher('.e-liste .reservation >> text=Mon avis : 4 sur 5'); v.attendre('dialog[open] .noter label.pleine >> nth=3'); v.toucher('dialog[open] >> text=Retirer mon avis'); v.dit('Ton avis est retiré'); v.attendre('.e-liste .reservation >> text=Donner un avis')

    # ---- Annuler avec un motif rend l'exemplaire, et le vendeur lit le motif ----
    k = lot.ouvrir('sokhna'); avant = stock('chapelet'); lire(k, 'chapelet'); k.toucher('.e-annonce .quai >> text=Réserver'); k.toucher('dialog[open] >> text=Confirmer la réservation'); k.dit('Demande envoyée à Awa'); assert stock('chapelet') == avant - 1
    k.toucher('.reservation >> text="Annuler"'); k.feuille('Annuler'); k.toucher('dialog[open] >> text=J’ai trouvé ailleurs'); k.ecrire('dialog[open] .motifs ~ input', 'merci quand même'); k.photo('annuler'); k.toucher('dialog[open] >> text=Annuler la réservation'); k.dit('Réservation annulée'); k.attendre('.e-annonce .quai >> text=Réserver'); assert stock('chapelet') == avant
    # Qui a fermé sa page ne prend plus de réservation : l'acheteur le lit, et rien n'est mis de côté.
    page = lambda ouverte: s.psql(f"update public.community_profiles set directory_visible={ouverte} where user_id='{ids['awa']}'"); page('false'); lot.refuser('ferme'); k.toucher('.e-annonce .quai >> text=Réserver'); k.toucher('dialog[open] >> text=Confirmer la réservation')
    k.vrai("() => /ne prend pas de réservation pour le moment/.test((document.querySelector('dialog[open]')?.textContent||'')+document.getElementById('notice').textContent)"); assert stock('chapelet') == avant; page('true'); k.fermer()
    a = lot.ouvrir('awa'); a.toucher('.e-fil .cloche'); a.attendre('.e-activite .avis:has-text("a annulé sa demande") >> text=« J’ai trouvé ailleurs · merci quand même »'); a.quitter()
    # On ne se réserve pas à soi-même ; le dernier parti, l'annonce s'affiche épuisée.
    lire(k, 'don'); k.attendre('.e-annonce .quai >> text=Modifier'); k.attendre('.e-annonce .prudence >> text=Ton téléphone ne sonne pas'); k.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')"); assert k.nb('.e-annonce:not([hidden]) .prudence >> text=Paie seulement') == 0; assert k.nb('.e-annonce:not([hidden]) .quai >> text=Demander') == 0; k.quitter()
    lire(v, 'don'); v.toucher('.e-annonce .quai >> text=Demander'); v.feuille('Demander cet article'); v.toucher('dialog[open] >> text=Envoyer ma demande'); v.dit('Demande envoyée à Sokhna'); assert stock('don') == 0; v.quitter()

    # ---- Corriger le texte d'une annonce ne remet pas en vente ce qui est promis ----
    lot.rpc('fatou', 'reserver', id=P['tunique'], total=15000); assert stock('tunique') == 0
    h = lot.ouvrir('khady'); lire(h, 'don'); h.attendre('.e-annonce .quai >> text=Épuisé'); h.controler('epuise'); h.retour()
    lire(h, 'tunique', '.e-annonce .mes-res >> text=1 demande à accepter'); h.toucher('.e-annonce .quai >> text=Modifier'); h.ecrire('.e-publier [aria-label="Description"]', 'Coton épais, broderie or au col et aux manches.'); h.toucher('.e-publier >> text=Enregistrer'); h.dit('Modifié'); assert stock('tunique') == 0; h.photo('chez-la-vendeuse')
    # Partir sans enregistrer : on demande ; rester garde tout.
    h.toucher('.e-annonce .quai >> text=Modifier'); h.ecrire('.e-publier [aria-label="Titre de l’annonce"]', 'Tunique brodée, taille XL'); h.toucher('.e-publier [aria-label="Fermer"]'); h.feuille('Garder tes changements'); h.photo('garder-tes-changements'); h.fermer(); assert h.valeur('.e-publier [aria-label="Titre de l’annonce"]') == 'Tunique brodée, taille XL'
    h.retour(); h.feuille('Garder tes changements'); h.toucher('dialog[open] >> text=/Abandonner|Jeter/'); h.attendre('.e-annonce .quai >> text=Modifier'); assert lot.rpc('khady', 'un', id=P['tunique'])['post']['t'] == 'Tunique brodée, taille L'; h.quitter()
    # Le compteur part du vrai nombre : une réservation arrivée entre-temps se dit au lieu de s'effacer.
    b = lot.ouvrir('moussa'); lire(b, 'parfum'); b.toucher('.e-annonce .quai >> text=Exemplaires : 12'); b.feuille('Combien d’exemplaires'); com = lot.rpc('abdou', 'reserver', id=P['parfum'], total=9000)['id']; lot.refuser('"stock"|stock$|→ .*stock')
    b.toucher('dialog[open] [aria-label="Un de plus"]'); b.toucher('dialog[open] >> text="Enregistrer"'); b.attendre('dialog[open] >> text=il en reste 11'); b.photo('exemplaires'); assert stock('parfum') == 11; b.toucher('dialog[open] [aria-label="Un de plus"]'); b.toucher('dialog[open] >> text="Enregistrer"'); b.dit('Annonce à jour'); assert stock('parfum') == 12

    # ---- Retirer l'annonce ne coupe pas la vente en cours : le vendeur accepte et remet, l'acheteur lit encore ce qu'il a réservé ----
    b.toucher('.e-annonce [aria-label="Options de l’annonce"]'); b.toucher('dialog[open] >> text="Retirer"'); b.feuille('Retirer cette publication'); b.toucher('dialog[open] .danger'); b.dit('Publication retirée')
    b.accueil(); b.onglet('moi'); b.toucher('.carres button:nth-child(3)'); faire(b, 'Accepter'); b.dit('Réservation acceptée'); faire(b, 'C’est remis'); b.dit('Abdou doit maintenant confirmer'); b.quitter()
    d = lot.ouvrir('abdou'); d.toucher('.e-fil .cloche'); d.toucher('.e-activite [aria-label*="a déclaré la remise"]'); d.toucher(f'.e-liste [data-commande="{com}"] .lien'); d.attendre('.e-annonce .quai >> text=As-tu bien reçu ?'); d.attendre('.e-annonce >> text=Flacon neuf'); d.photo('annonce-retiree'); faire(d, 'Oui, je l’ai'); d.dit('Merci. Ton avis aidera'); d.quitter()
    assert [x['et'] for x in lot.rpc('abdou', 'commandes')['commandes'] if x['id'] == com] == ['completed']

    # ---- La vente finie, les photos de l'annonce retirée quittent le serveur dès que Moussa rouvre Tawfeex ; les autres restent ----
    siens = lambda: sorted(n for n in s.fichiers if n.startswith(ids['moussa'])); photo = json.loads(s.psql(f"select medias from turath_private.market_posts where id='{P['parfum']}'"))[0]
    s.psql("update storage.objects set created_at=now()-interval '2 days'"); avant = siens(); assert photo['p'] in avant and photo['g'] in avant, 'elles servaient encore pendant la vente'
    b = lot.ouvrir('moussa'); b.attendre('.e-fil .page[data-post]'); fin = time.time() + 6
    while siens() == avant and time.time() < fin: b.p.wait_for_timeout(40)
    assert siens() == [n for n in avant if n not in (photo['p'], photo['g'])], (avant, siens()); b.attendre('.e-fil .page[data-post]'); b.quitter()
