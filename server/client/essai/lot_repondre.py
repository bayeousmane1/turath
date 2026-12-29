"""Répondre et réagir : source, photo et voix, réponse utile puis retenue, demande de réponse, gestes, sujets, signalement et blocage."""
from peupler import image


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    P1 = image((40, 90, 130), (900, 1200))

    # ---- Répondre, et ce que l'auteur en fait ----
    question = P['reglure']                  # posée par Lamine
    k = lot.ouvrir('khady'); p = k.p; p.evaluate('x => window.turathOuvre(x)', question); k.attendre('.e-discussion .rien-ici >> text=Personne n’a encore répondu')
    k.toucher('.e-discussion .repondre textarea'); k.ecrire('.e-discussion .repondre textarea', 'Un atelier ouvre le samedi, près du marché.'); k.toucher('.e-discussion .outils-rep >> text=Source'); k.ecrire('.e-discussion [aria-label="Ta source"]', 'Affiche vue ce matin')
    p.set_input_files('.e-discussion .repondre input[type=file]', P1); k.attendre('.e-discussion .repondre .piece'); k.photo('repondre')
    k.toucher('.e-discussion [aria-label="Envoyer"]'); k.dit('Réponse publiée'); k.attendre('.e-discussion .rep .source >> text=Affiche vue'); k.attendre('.e-discussion .rep .photos .cliche.la'); k.photo('ma-reponse')
    # Une réponse en voix ; un brouillon de réponse gardé d'une page à l'autre.
    k.toucher('.e-discussion [aria-label="Répondre avec ta voix"]'); k.attendre('.magneto'); p.wait_for_timeout(1300); k.toucher('.magneto >> text=Garder'); k.attendre('.repondre .piece.voix'); k.toucher('.e-discussion [aria-label="Envoyer"]'); k.dit('Réponse publiée'); k.vrai("() => document.querySelectorAll('.e-discussion .rep').length===2")
    k.ecrire('.e-discussion .repondre textarea', 'Un mot en attente'); k.accueil(); p.evaluate('x => window.turathOuvre(x)', question); k.attendre('.e-discussion .rep'); assert k.valeur('.e-discussion .repondre textarea') == 'Un mot en attente'
    k.ecrire('.e-discussion .repondre textarea', '')
    lot.rpc('moussa', 'repondre', id=question, x='Demande au tailleur de la rue 10.')
    a = lot.ouvrir('lamine'); q = a.p; a.vrai("() => /nouveauté/.test(document.querySelector('.cloche').getAttribute('aria-label'))")
    a.toucher('.e-fil .cloche'); a.attendre('.e-activite >> text=a répondu à ta question'); a.photo('activite'); a.toucher('.e-activite [aria-label*="a répondu à ta question"]'); a.attendre('.e-discussion .rep >> nth=2')
    a.toucher('.e-discussion .rep:has-text("Un atelier ouvre") [aria-label^="Trouver utile"]'); a.attendre('.e-discussion .rep:has-text("Un atelier ouvre") [aria-label^="Ne plus trouver utile"]')
    a.toucher('.e-discussion .rep:has-text("Un atelier ouvre") >> text=Retenir'); a.dit('Réponse retenue. Khady va le voir'); a.attendre('.e-discussion .rep.retenue >> text=Un atelier ouvre'); a.photo('reponse-retenue')
    a.toucher('.e-discussion .rep.retenue >> text=Réagir'); a.attendre('.e-discussion .viseur >> text=Tu réagis à Khady'); a.ecrire('.e-discussion .repondre textarea', 'Merci, j’y passe samedi.'); a.toucher('.e-discussion [aria-label="Envoyer"]'); a.dit('Réaction publiée'); a.attendre('.e-discussion .rep.retenue .echange >> text=j’y passe samedi')
    a.toucher('.e-discussion .rep.retenue .echange [aria-label="Options de la réaction"]'); a.toucher('dialog[open] >> text=Retirer'); a.vrai("() => !document.querySelector('.e-discussion .rep.retenue .echange')")
    a.toucher('.e-discussion .rep.retenue >> text=Annuler le choix'); a.dit('Choix annulé'); assert a.nb('.e-discussion .rep.retenue') == 0
    # Celle qui a répondu le voit, puis retire une de ses réponses.
    k.accueil(); k.toucher('.e-fil .cloche'); k.attendre('.e-activite >> text=ta réponse utile'); k.retour()
    p.evaluate('x => window.turathOuvre(x)', question); k.attendre('.e-discussion .rep:has(.vocale)'); k.toucher('.e-discussion .rep:has(.vocale) [aria-label="Options de la réponse"]'); k.toucher('dialog[open] >> text=Retirer ma réponse'); k.vrai("() => !document.querySelector('.e-discussion .rep .vocale')")
    # Demander une réponse à quelqu'un.
    a.toucher('.e-discussion [aria-label="Options de la publication"]'); a.toucher('dialog[open] >> text=Demander une réponse'); a.feuille('Demander une réponse'); a.attendre('dialog[open] .ask-row'); q.fill('dialog[open] input[type=search]', 'cheikh'); a.vrai("() => {const l=document.querySelectorAll('dialog[open] .ask-row');return l.length===1&&l[0].textContent.includes('Cheikh Ba')}"); a.photo('demander')
    a.toucher('dialog[open] .ask-row button'); a.dit('Demande envoyée à Cheikh Ba'); a.attendre('dialog[open] .ask-row button:disabled >> text=Demandé'); a.fermer()
    # Tout membre peut demander une réponse, même pour la question d'un autre.
    a.ouvre(P['humide']); a.toucher('.e-discussion [aria-label="Options de la publication"]'); a.toucher('dialog[open] >> text=Demander une réponse'); a.feuille('Demander une réponse'); a.attendre('dialog[open] .ask-row'); a.fermer(); a.quitter()
    c = lot.ouvrir('cheikh'); c.toucher('.e-fil .cloche'); c.toucher('.e-activite [aria-label*="te demande de répondre"]'); c.attendre('.e-discussion .repondre.ouvert'); c.quitter()

    # ---- Aimer, garder, suivre ----
    k.accueil(); fil = f'.e-fil [data-post="{P["theme"]}"]'
    p.evaluate("x => document.querySelector(x).scrollIntoView({block:'center'})", fil)
    j = int(lot.rpc('khady', 'un', id=P['theme'])['post']['j']); k.toucher(fil + ' [aria-label^="Ne plus aimer"]'); k.attendre(fil + ' [aria-label^="Aimer"]'); p.wait_for_timeout(150); assert lot.rpc('khady', 'un', id=P['theme'])['post'].get('j', 0) == j - 1
    k.toucher(fil + ' [aria-label^="Aimer"]'); k.attendre(fil + ' [aria-label^="Ne plus aimer"]'); k.toucher(fil + ' [aria-label="Garder"]'); k.dit('Gardé. Retrouve-le dans Moi › Gardés')
    k.toucher(fil + ' [aria-label="Options de la publication"]'); k.feuille('Publication'); k.photo('menu'); k.toucher('dialog[open] >> text=Suivre'); k.dit('Tu suis Sokhna Gueye')
    p.evaluate("document.querySelector('.e-fil').scrollTo(0,0)"); k.toucher('.e-fil .portes >> text=Suivis'); k.vrai("x => {const l=[...document.querySelectorAll('.e-fil .liste [data-auteur]')];return l.length&&l.every(y=>x.includes(y.dataset.auteur))}", [ids['awa'], ids['sokhna']])
    k.onglet('moi'); k.toucher('.carres button:nth-child(2)'); k.attendre(f'.e-liste [data-post="{P["theme"]}"]'); k.controler('gardes'); k.retour()
    # Ses sujets passent devant.
    k.toucher('.e-moi >> text=Mes sujets'); k.feuille('Mes sujets'); k.toucher('dialog[open] .theme >> text=Livres'); k.photo('mes-sujets'); k.toucher('dialog[open] >> text=C’est bon'); k.onglet('fil'); k.vrai("() => {const l=[...document.querySelectorAll('.e-fil .portes .theme')].map(x=>x.textContent);return l.indexOf('Livres')===l.indexOf('Partages')+1}")

    # ---- Signaler et bloquer ----
    k.toucher('.e-fil .portes >> text=Pour toi'); k.attendre('.e-fil .page[data-post]')
    p.evaluate('x => window.turathOuvre(x)', P['soir']); k.toucher('.e-discussion [aria-label="Options de la publication"]'); k.toucher('dialog[open] >> text=Signaler'); k.feuille('Signaler'); k.attendre('dialog[open] >> text=Moussa Sarr ne saura pas'); k.photo('signaler')
    signales = lambda: [x['id'] for x in s.rpc('tawfeex', {'p_action': 'a-relire', 'p_data': {}}, ids['equipe'], 'aal2')['posts']]
    k.fermer(); assert signales() == []
    k.toucher('.e-discussion [aria-label="Options de la publication"]'); k.toucher('dialog[open] >> text=Signaler'); k.toucher('dialog[open] button[type=submit]'); k.attendre('dialog[open] .inline-error >> text=Choisis un motif')
    k.toucher('dialog[open] >> text=Contenu choquant'); k.ecrire('dialog[open] textarea', 'Un essai'); k.toucher('dialog[open] button[type=submit]'); k.dit('Merci. L’équipe va regarder'); assert signales() == [P['soir']]
    k.toucher('.e-discussion [aria-label="Options de la publication"]'); k.toucher('dialog[open] >> text=Bloquer Moussa'); k.feuille('Bloquer Moussa'); k.attendre('dialog[open] >> text=Vous ne verrez plus les publications l’un de l’autre et vous ne pourrez plus vous écrire'); k.toucher('dialog[open] .danger'); k.dit('Blocage fait'); k.attendre('.e-fil:not([hidden])'); assert k.nb(f'[data-auteur="{ids["moussa"]}"]') == 0
    k.onglet('fil'); p.evaluate("document.querySelector('.e-fil').scrollTo(0,0)"); k.onglet('fil'); p.wait_for_timeout(400); assert k.nb(f'.e-fil [data-auteur="{ids["moussa"]}"]') == 0
    k.onglet('moi'); k.toucher('.e-moi >> text=Mon profil'); k.toucher('.e-liste >> text=Comptes bloqués'); k.attendre('.e-liste .ligne-membre >> text=Moussa Sarr'); assert k.lu('.e-liste .ligne-membre small') == 'Compte bloqué'; k.photo('bloques'); k.toucher('.e-liste [aria-label="Débloquer Moussa Sarr"]'); k.dit('Blocage retiré'); k.attendre('.e-liste >> text=Aucun compte bloqué')
    k.quitter()

    # ---- Les tout premiers jours : personne d'autre à montrer, et aucune question posée ----
    s.psql("update public.community_profiles set directory_visible=false where user_id<>'%s'; update turath_private.market_posts set reponses=1 where question" % ids['khady'])
    n = lot.ouvrir('khady'); n.toucher('.e-fil .portes >> text=À toi d’aider'); n.attendre('.e-fil >> text=Aucune question n’attend'); n.photo('aucune-question')
    n.onglet('messages'); n.p.evaluate("() => [...document.querySelectorAll('.e-messages button')].find(b=>/Trouver un membre|Écrire à quelqu’un/.test(b.textContent+(b.ariaLabel||'')))?.click()"); n.feuille('Écrire à quelqu’un'); n.attendre('dialog[open] >> text=Aucun autre membre à montrer pour l’instant'); n.photo('personne-encore')
    n.ecrire('dialog[open] input[type=search]', 'zzz'); n.attendre('dialog[open] >> text=Personne à ce nom'); n.quitter()
