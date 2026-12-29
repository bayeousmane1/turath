"""Les messages entre deux membres : annonce jointe, brouillon, réseau coupé, non lus, réponse, référence, recherche, signalement, archive, blocage, tablette."""
from datetime import datetime, timedelta, timezone


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    zone, envoyer = '.chat-compose textarea[name=body]', '.chat-compose .mail-envoi'
    nombre = lambda q: int(s.psql(q))
    a = lot.ouvrir('awa', theme='dark'); p = a.p

    # ---- Depuis une annonce : l'annonce est jointe, les phrases sont prêtes ----
    p.evaluate('x => window.turathOuvre(x)', P['livre']); a.toucher('.e-annonce .quai >> text=Écrire'); a.attendre('.e-conversation .mail-about >> text=Registre relié cuir'); a.photo('depuis-annonce')
    assert nombre('select count(*) from public.direct_threads') == 0, 'rien ne se crée avant le premier message'
    # Une suggestion remplit un message vide, jamais un message commencé.
    a.ecrire(zone, 'Je commence'); a.toucher('.mail-quick button >> nth=1'); a.dit('Termine ton brouillon'); assert a.valeur(zone) == 'Je commence'
    a.ecrire(zone, ''); a.toucher('.mail-quick button >> nth=1'); dit = a.valeur(zone); assert dit
    a.toucher(envoyer); a.attendre(f'.bubble.mine >> text={dit}'); a.attendre('.bubble.mine .lien-pub >> text=Registre relié cuir'); a.attendre('.bubble.mine .mail-etat >> text=Envoyé'); assert a.valeur(zone) == '' and a.nb('.mail-about') == 0
    # Le retour ramène à l'annonce d'où l'on écrivait.
    a.toucher('.mail-back'); a.attendre('.e-annonce .quai'); a.accueil(); a.onglet('messages'); a.toucher('.thread >> text=Cheikh Ba')
    # Le champ grandit avec le texte, sans manger l'écran.
    haut = lambda: p.evaluate("[...document.querySelectorAll('.chat-compose textarea[name=body]')].find(x=>x.offsetParent).getBoundingClientRect().height")
    a.ecrire(zone, 'Une ligne'); h1 = haut(); a.ecrire(zone, '\n'.join('Ligne ' + str(i) for i in range(30))); assert h1 < haut() < 260, (h1, haut()); a.controler('long-message')
    # Quitter la conversation garde ce qui n'est pas parti, en mémoire seulement.
    a.ecrire(zone, 'Je passe demain matin.'); a.retour(); a.attendre('.thread >> text=Brouillon · Je passe demain'); a.photo('liste'); assert 'Je passe demain' not in p.evaluate('JSON.stringify({...localStorage,...sessionStorage})')
    a.toucher('.thread >> nth=0'); a.vrai("() => [...document.querySelectorAll('.chat-compose textarea[name=body]')].some(x=>x.offsetParent&&x.value==='Je passe demain matin.')")

    # ---- Le réseau tombe : le message reste là, se renvoie sans se doubler, et repart seul au retour du réseau ----
    s.panne = lambda m, c: 'coupure'
    a.toucher(envoyer); a.attendre('.bubble.manque >> text=Pas parti'); a.photo('pas-parti'); a.toucher('.bubble.manque >> text=Réessayer'); a.attendre('.bubble.manque >> text=Pas parti')
    a.retour(); a.attendre('.thread >> text=Pas parti · Je passe demain'); a.toucher('.thread >> nth=0')
    s.panne = None; p.evaluate("dispatchEvent(new Event('online'))"); a.vrai("() => !document.querySelector('.bubble.manque')"); a.attendre('.bubble.mine >> text=Je passe demain matin.'); assert nombre("select count(*) from public.direct_messages where body='Je passe demain matin.'") == 1

    # ---- L'autre personne : non lu, le trait des nouveaux, répondre à un message précis, référence ----
    c = lot.ouvrir('cheikh'); q = c.p; c.vrai("() => /2/.test(document.querySelector('#nav [data-tab=messages]').getAttribute('aria-label')+document.querySelector('#nav [data-tab=messages]').textContent)")
    c.onglet('messages'); c.toucher('.mail-tri >> text=Non lus'); c.attendre('.thread.non-lu .mail-count >> text=2'); c.toucher('.thread >> text=Awa Ndiaye'); c.attendre('.mail-neuf >> text=Nouveaux messages'); c.attendre('.bubble >> text=Je passe demain matin.')
    c.vrai("() => document.querySelector('#nav [data-tab=messages] .pastille').hidden")
    c.toucher('.bubble:has-text("Je passe demain") [aria-label="Options du message"]'); c.feuille('Message'); c.toucher('dialog[open] >> text="Répondre"'); c.attendre('.mail-quote >> text=Réponse à Awa'); c.ecrire(zone, 'Neuf heures, devant la boutique.')
    c.toucher('.chat-compose [aria-label="Joindre une référence"]'); c.ecrire('.chat-compose [name=reference]', 'Fiche 12, page 3'); c.photo('repondre'); c.toucher(envoyer); c.attendre('.bubble.mine .quote >> text=Je passe demain matin.'); c.attendre('.bubble.mine .ref >> text=Fiche 12, page 3')
    # La réponse arrive d'elle-même chez la première, qui voit aussi que ses messages sont lus.
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.attendre('.bubble:not(.mine) >> text=Neuf heures, devant la boutique.'); a.photo('conversation')
    a.ecrire(zone, 'Parfait 👍'); a.toucher(zone); p.keyboard.press('Control+Enter'); a.attendre('.bubble.mine >> text=Parfait'); q.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); c.attendre('.bubble:not(.mine) >> text=Parfait')
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.attendre('.bubble.mine .mail-etat >> text=Lu')

    # ---- Chercher dans la conversation, copier, signaler un message ----
    a.toucher('.mail-find'); a.ecrire('.mail-find-panel input', 'boutique'); a.attendre('.mail-find-panel >> text=1 message'); a.photo('recherche'); a.toucher('.trouve >> nth=0'); a.attendre('.bubble.vise >> text=Neuf heures'); assert a.nb('.mail-find-panel:not([hidden])') == 0
    a.toucher('.bubble:has-text("Neuf heures") .dit-message'); a.feuille('Message'); a.toucher('dialog[open] >> text=Copier'); a.dit('Message copié'); assert p.evaluate('navigator.clipboard.readText()') == 'Neuf heures, devant la boutique.'
    avant = nombre('select count(*) from public.community_reports'); a.toucher('.bubble:has-text("Neuf heures") [aria-label="Options du message"]'); a.toucher('dialog[open] >> text=Signaler ce message'); a.feuille('Signaler'); a.controler('signaler'); a.toucher('dialog[open] >> text=Publicité ou arnaque'); a.toucher('dialog[open] button[type=submit]'); a.dit('Merci. L’équipe va regarder'); assert nombre('select count(*) from public.community_reports') == avant + 1

    # ---- Archiver, retrouver ; bloquer, débloquer ----
    a.toucher('.mail-tools'); a.photo('options'); a.toucher('dialog[open] >> text="Archiver"'); a.dit('Conversation archivée'); a.vrai("() => !document.querySelector('.e-messages:not([hidden]) .thread')")
    a.toucher('.mail-tri >> text=Archivées'); a.toucher('.thread >> text=Cheikh Ba'); a.toucher('.mail-tools'); a.toucher('dialog[open] >> text=Désarchiver'); a.dit('Conversation de retour'); a.attendre('.mail-list >> text=Aucune conversation archivée'); a.toucher('.mail-tri >> text=Toutes'); a.toucher('.thread >> text=Cheikh Ba')
    blocages = lambda: nombre(f"select count(*) from public.community_blocks where blocker_id='{ids['awa']}'")
    a.toucher('.mail-tools'); a.toucher('dialog[open] >> text=Bloquer Cheikh'); a.feuille('Bloquer Cheikh Ba'); a.photo('bloquer'); a.fermer(); assert blocages() == 0
    a.toucher('.mail-tools'); a.toucher('dialog[open] >> text=Bloquer Cheikh'); a.toucher('dialog[open] .danger'); a.dit('Blocage fait'); assert blocages() == 1
    # Qui est bloqué lit pourquoi son message ne part pas ; il ne disparaît pas.
    lot.refuser('403 POST /rest/v1/direct_messages'); c.ecrire(zone, 'Es-tu là ?'); c.toucher(envoyer); c.attendre('.bubble.manque >> text=Cette personne ne peut pas recevoir ton message'); c.controler('refuse'); c.toucher('.bubble.manque [aria-label="Options du message"]'); c.toucher('dialog[open] >> text="Supprimer"'); c.vrai("() => !document.querySelector('.bubble.manque')"); c.quitter()
    a.attendre('.mail-bloque >> text=Tu as bloqué Cheikh'); a.photo('bloque'); a.toucher('.mail-bloque >> text=Débloquer'); a.dit('Blocage retiré'); a.attendre(zone); assert blocages() == 0

    # ---- Une longue conversation : on remonte sans saut, puis on revient en bas ----
    fil = s.psql('select id from public.direct_threads limit 1'); t0 = datetime.now(timezone.utc) - timedelta(days=3)
    s.psql(f"set session_replication_role=replica;insert into public.direct_messages(thread_id,sender_id,client_id,body,created_at) select '{fil}',case when i%3=0 then '{ids['awa']}' else '{ids['cheikh']}' end::uuid,gen_random_uuid(),'Ancien message '||to_char(i,'FM000'),'{t0.isoformat()}'::timestamptz+i*interval '1 minute 1 second' from generate_series(200,330) i")
    a.quitter(); a = lot.ouvrir('awa'); p = a.p; a.onglet('messages'); a.toucher('.thread >> text=Cheikh Ba'); a.attendre('.bubble >> text=Parfait'); n0 = a.nb('.bubble')
    p.evaluate("() => {const l=document.querySelector('.chatlist');l.scrollTop=120;l.dispatchEvent(new Event('scroll'))}"); a.vrai("n => document.querySelectorAll('.bubble').length>n", n0); a.attendre('.mail-jump >> text=Derniers messages'); a.photo('anciens'); a.toucher('.mail-jump'); a.vrai("() => {const l=document.querySelector('.chatlist');return l.scrollHeight-l.scrollTop-l.clientHeight<60}")
    a.toucher('.mail-find'); a.ecrire('.mail-find-panel input', 'message 201'); a.toucher('.trouve >> text=Ancien message 201'); a.attendre('.bubble.vise >> text=Ancien message 201', timeout=9000)
    # De la liste : trouver un membre à qui l'on n'a jamais écrit.
    a.retour(); a.ecrire('.e-messages .cherche input', 'khady'); a.attendre('.mail-list h2 >> text=Écrire à'); a.toucher('.mail-list .thread >> text=Khady Fall'); a.attendre('.mail-vide >> text=Ton premier message ouvre la conversation'); a.photo('premier-message'); a.quitter()

    # ---- Une tablette : la liste et la conversation côte à côte ----
    g = lot.ouvrir('awa', viewport={'width': 1024, 'height': 700}, device_scale_factor=1); g.onglet('messages'); g.attendre('.mail-salle >> text=Tes échanges privés'); g.controler('tablette-vide'); g.toucher('.thread >> text=Cheikh Ba'); g.attendre('.mail-salle .bubble >> text=Parfait'); assert g.nb('.thread.selected') == 1 and not g.p.is_visible('.mail-back'); g.photo('tablette')
    g.p.set_viewport_size({'width': 390, 'height': 800}); g.vrai("() => !document.body.classList.contains('deux')"); g.attendre('.mail-salle .bubble >> text=Parfait'); assert not g.p.is_visible('.mail-rail'); assert g.retour() == '1'; g.attendre('.thread >> text=Cheikh Ba'); g.quitter()

    # Sans aucune conversation, l'écran dit quoi faire, et l'on peut commencer d'ici.
    n = lot.ouvrir('abdou', theme='dark'); n.onglet('messages'); n.attendre('.e-messages >> text=Pas encore de message'); n.photo('vide-nuit'); n.toucher('.e-messages >> text=Trouver un membre'); n.feuille('Écrire à quelqu’un'); n.attendre('dialog[open] .thread >> nth=2'); n.photo('ecrire-a'); n.ecrire('dialog[open] input[type=search]', 'sokhna'); n.vrai("() => document.querySelectorAll('dialog[open] .thread').length===1"); n.toucher('dialog[open] .thread'); n.attendre('.e-conversation .mail-qui >> text=Sokhna Gueye'); n.quitter()
