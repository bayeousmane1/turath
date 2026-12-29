"""Les messages entre deux membres : phrase prête, annonce jointe, réponse, référence, brouillon, recherche, signalement, archive et blocage."""


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    a = lot.ouvrir('awa', theme='dark'); p = a.p
    zone = '.chat-compose textarea[name=body]'

    # ---- Depuis une annonce : la phrase est prête, l'annonce jointe ----
    p.evaluate('x => window.turathOuvre(x)', P['livre']); a.toucher('.e-annonce .amorces button >> nth=0'); a.attendre('.mail-about >> text=Registre relié cuir'); dit = a.valeur(zone); assert dit; a.photo('depuis-annonce')
    # Une suggestion remplit un message vide, jamais un message commencé.
    a.ecrire(zone, 'Je commence'); a.toucher('.mail-quick button >> nth=1'); a.dit('Termine ton brouillon'); assert a.valeur(zone) == 'Je commence'
    a.ecrire(zone, ''); a.toucher('.mail-quick button >> nth=1'); dit = a.valeur(zone); assert dit
    a.toucher('.chat-compose [type=submit]'); a.attendre(f'main >> text={dit}'); assert a.valeur(zone) == ''; assert a.nb('.mail-about') == 0
    # Le champ grandit avec le texte, sans manger l'écran.
    haut = lambda: p.evaluate("document.querySelector('.chat-compose textarea[name=body]').getBoundingClientRect().height")
    a.ecrire(zone, 'Une ligne'); h1 = haut(); a.ecrire(zone, '\n'.join('Ligne ' + str(i) for i in range(30))); assert h1 < haut() < 260, (h1, haut()); a.controler('long-message')
    # Quitter la conversation garde ce qui n'est pas parti.
    a.ecrire(zone, 'Je passe demain matin.'); a.toucher('.mail-back'); a.attendre('.mail-list button >> text=Brouillon'); a.photo('liste'); a.toucher('.mail-list button >> nth=0'); a.vrai("() => document.querySelector('.chat-compose textarea[name=body]')?.value==='Je passe demain matin.'")
    a.toucher('.chat-compose [type=submit]'); a.attendre('main >> text=Je passe demain matin.')

    # ---- L'autre personne : non lu, réponse à un message précis, référence ----
    c = lot.ouvrir('cheikh'); q = c.p; c.vrai("() => /[1-9]/.test(document.querySelector('#nav [data-tab=messages]').textContent+document.querySelector('#nav [data-tab=messages]').getAttribute('aria-label'))")
    c.onglet('messages'); c.toucher('main >> text=Non lus'); c.toucher('.mail-list button >> text=Awa Ndiaye'); c.attendre('main >> text=Je passe demain matin.')
    c.toucher('main .bubble:has-text("Je passe demain") >> text=Répondre'); c.attendre('main >> text=Annuler la réponse'); c.ecrire(zone, 'Neuf heures, devant la boutique.'); c.toucher('.chat-compose >> text=Joindre une référence')
    c.ecrire('.chat-compose [name=reference]', 'Fiche 12, page 3'); c.photo('repondre'); c.toucher('.chat-compose [type=submit]'); c.attendre('main >> text=Neuf heures, devant la boutique.'); c.attendre('main >> text=Fiche 12, page 3')
    a.toucher('.mail-back'); a.toucher('.mail-list button >> nth=0'); a.attendre('main >> text=Neuf heures, devant la boutique.'); a.photo('conversation')

    # ---- Chercher dans la conversation, signaler un message ----
    a.toucher('.mail-find'); a.ecrire('main [name=query]', 'boutique'); a.toucher('.mail-find-panel [type=submit]'); a.attendre('main >> text=Résultats'); a.attendre('.mail-find-panel >> text=Neuf heures'); a.photo('recherche'); a.toucher('main >> text=Fermer la recherche')
    avant = int(s.psql('select count(*) from public.community_reports'))
    a.toucher('main .bubble:has-text("Neuf heures") >> text=Signaler'); a.attendre('dialog[open]'); a.controler('signaler'); a.toucher('dialog[open] >> text=Publicité ou arnaque'); a.toucher('dialog[open] button[type=submit]'); a.dit('Merci. L’équipe va regarder'); assert int(s.psql('select count(*) from public.community_reports')) == avant + 1

    # ---- Archiver, retrouver ; bloquer, débloquer ----
    a.toucher('.mail-tools summary'); a.photo('options'); a.toucher('.mail-tools >> text=Archiver'); a.attendre('.mail-list'); a.vrai("() => !document.querySelector('.mail-list button')")
    a.toucher('main >> text=Archivées'); a.toucher('.mail-list button >> text=Cheikh Ba'); a.toucher('.mail-tools summary'); a.toucher('.mail-tools >> text=Désarchiver'); a.attendre('main >> text=Aucune conversation archivée')
    a.toucher('main >> text=Actives'); a.toucher('.mail-list button >> text=Cheikh Ba'); a.toucher('.mail-tools summary'); a.toucher('.mail-tools >> text=Bloquer'); a.feuille('Bloquer Cheikh Ba'); a.photo('bloquer'); a.toucher('dialog[open] >> text=Annuler'); assert int(s.psql('select count(*) from public.community_blocks')) == 0
    if not p.locator('.mail-tools[open]').count(): a.toucher('.mail-tools summary')
    a.toucher('.mail-tools >> text=Bloquer'); a.toucher('dialog[open] .danger'); a.dit('Compte bloqué')
    assert int(s.psql(f"select count(*) from public.community_blocks where blocker_id='{ids['awa']}'")) == 1
    a.quitter(); c.quitter()

    # Sans aucune conversation, l'écran dit quoi faire.
    n = lot.ouvrir('abdou', theme='dark'); n.onglet('messages'); n.photo('vide-nuit'); n.quitter()
