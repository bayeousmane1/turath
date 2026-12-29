"""L'équipe : authentificateur et code, règles et marge, annonces à valider, contenus signalés, santé, catalogue des wirds, invitations, accès et demandes."""
import json, re, tempfile, time
from pathlib import Path

# Le modèle que la console montre : un fichier de wird toujours valable.
MODELE = re.search(r'export const MODEL=`(.*?)`', (Path(__file__).resolve().parents[1] / 'wird-file.mjs').read_text(encoding='utf-8'), re.S)[1]


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    equipe = lambda action, **d: s.rpc('tawfeex', {'p_action': action, 'p_data': d}, ids['equipe'], 'aal2')
    nouvelle = lambda qui, **d: lot.rpc(qui, 'publier', droits=True, **d)['id']

    # ---- La première fois : associer un authentificateur, sans jamais montrer la clé d'office ----
    s.facteurs[ids['equipe']] = []
    v = lot.ouvrir('equipe'); p = v.p; v.onglet('moi'); v.toucher('.e-moi >> text=Règles et marge'); v.attendre('main >> text=Associer un authentificateur')
    v.toucher('main >> text=Créer une nouvelle association'); v.attendre('main >> text=Associer TURÂTH'); assert v.nb('main .mfa-secret') == 0 and v.nb('main .mfa-qr') == 0
    v.toucher('main >> text=Afficher le QR code privé'); v.attendre('main img.mfa-qr'); v.toucher('main >> text=Afficher la clé de saisie manuelle'); assert v.lu('main .mfa-secret'); v.controler('associer')
    v.toucher('main >> text=Masquer maintenant'); assert v.nb('main .mfa-secret') == 0 and v.nb('main .mfa-qr') == 0; v.photo('association-masquee')
    lot.refuser(r'^422 POST /auth/v1/factors/'); v.ecrire('main [name=code]', '000000'); v.toucher('main >> text=Ouvrir l’administration'); v.attendre('main .inline-error >> text=n’a pas été accepté'); v.controler('mauvais-code')
    v.ecrire('main [name=code]', '123456'); v.toucher('main >> text=Ouvrir l’administration')

    # ---- Le code ouvre l'écran demandé : règles et marge ----
    v.attendre('.e-liste >> text=Mise en ligne'); v.toucher('.e-liste >> text=Annonces relues avant'); v.ecrire('.e-liste [aria-label="Marge en pourcentage"]', '10'); v.attendre('.e-liste .calcul >> text=/5.500/'); v.photo('regles'); v.toucher('.e-liste >> text="Enregistrer"'); v.dit('Règles enregistrées')
    # Une membre propose une annonce : le prix affiché avec la marge, puis la relecture.
    m = lot.ouvrir('mariama'); q = m.p; m.onglet('publier'); m.toucher('.sortes button:nth-child(3)'); m.ecrire('.e-publier [aria-label="Titre de l’annonce"]', 'Lampe de lecture'); m.toucher('.e-publier .cases >> text=Artisanat'); m.toucher('.e-publier .cases >> text=Bon état'); m.ecrire('.e-publier [aria-label="Ton prix en francs CFA"]', '8000')
    # Celle qui vend lit les deux prix : ce qu'elle touche, ce que l'acheteur paie.
    m.attendre('.e-publier .calcul >> text=/Tu touches 8.000/'); m.attendre('.e-publier .calcul >> text=/L’acheteur paie 8.800.*dont 800/'); m.controler('marge'); m.toucher('.outils .publier'); m.dit('Bien reçu. L’équipe relit avant de mettre en ligne'); lampe = lot.rpc('mariama', 'fil', mode='miens', n=1)['posts'][0]['id']
    assert lampe not in [x['id'] for x in lot.rpc('awa', 'marche', n=24)['posts']], 'rien en ligne sans relecture'
    refusee = nouvelle('mariama', k='a', t='Annonce trop vague', r='divers', e='bon', px=1000, st=1, v='Dakar', total=1100); assert nouvelle('awa', k='p', x='Un partage reste publié tout de suite.', t='')
    v.accueil(); v.onglet('moi'); v.attendre('.e-moi .rang-moi:has-text("À valider") .pastille >> text="2"'); v.toucher('.e-moi >> text=À valider'); v.attendre('.e-liste .relire:has-text("Lampe de lecture")'); v.photo('a-valider')
    v.ecrire('.e-liste .relire:has-text("Lampe de lecture") [aria-label^="Marge"]', '500'); v.attendre('.e-liste .relire:has-text("Lampe de lecture") .calcul >> text=/L’auteur touche 8.000.*l’acheteur paie 8.500/'); v.toucher('.e-liste .relire:has-text("Lampe de lecture") >> text=Proposer ce prix'); v.dit('Prix proposé : l’auteur doit l’accepter')
    v.toucher('.e-liste .relire:has-text("Annonce trop vague") >> text="Refuser"'); v.attendre('text=Écris le motif du refus'); v.ecrire('.e-liste .relire:has-text("Annonce trop vague") [aria-label="Motif du refus"]', 'Ajoute une photo et décris l’article.'); v.toucher('.e-liste .relire:has-text("Annonce trop vague") >> text="Refuser"'); v.dit('Refusé'); v.attendre('.e-liste >> text=Rien à valider')
    # Son activité dit les deux décisions, et mène à chacune.
    m.accueil(); m.toucher('.e-fil .cloche'); m.attendre('.e-activite >> text=/propose un autre prix/'); m.attendre('.e-activite >> text=/n’a pas mis en ligne/'); m.photo('decisions')
    # Elle accepte le prix proposé ; le refus lui dit pourquoi, et se corrige.
    q.evaluate('x => window.turathOuvre(x)', lampe); m.attendre('.e-annonce >> text=L’équipe propose d’afficher'); assert '8 500' in m.lu('.e-annonce .prix').replace('\u202f', ' ').replace('\xa0', ' '); m.photo('prix-propose'); m.toucher('.e-annonce .quai >> text=Accepter ce prix'); m.dit('Ton annonce est en ligne'); assert lampe in [x['id'] for x in lot.rpc('awa', 'marche', n=24)['posts']]
    q.evaluate('x => window.turathOuvre(x)', refusee); m.attendre('.e-annonce >> text=Ajoute une photo et décris'); m.controler('refusee'); m.toucher('.e-annonce .quai >> text=Modifier'); m.ecrire('.e-modifier [aria-label="Description"], .e-publier [aria-label="Description"]', 'Vannerie de Thiès, trente centimètres.'); m.photo('corriger'); m.toucher('.ecran:not([hidden]) .outils .publier'); m.dit('Bien reçu. L’équipe relit'); assert refusee in [x['id'] for x in equipe('a-valider')['posts']]; m.quitter(); equipe('valider', id=refusee, garder=True, marge=100)
    s.rpc('community_forum', {'p_action': 'configure', 'p_data': {'policy': 'instant', 'basis_points': 0}}, ids['equipe'], 'aal2')

    # ---- Ce que les membres signalent : garder, ou masquer avec un motif que l'auteur lit ----
    reponse = next(x for x in lot.rpc('awa', 'un', id=P['humide'])['reponses'] if x['a'] == ids['fatou'])['id']
    lot.rpc('khady', 'signaler', quoi='post', id=P['soir'], motif='Contenu choquant'); lot.rpc('khady', 'signaler', quoi='reponse', id=reponse, motif='Fausse information'); lot.rpc('awa', 'signaler', quoi='post', id=P['theme'], motif='Publicité ou arnaque')
    # Et ce qui n'est pas une publication : un message privé, un profil, une annonce de savant arrivent dans la même file.
    fil = s.comme(f"insert into public.direct_threads(member_low,member_high) values(least('{ids['lamine']}'::uuid,'{ids['awa']}'),greatest('{ids['lamine']}'::uuid,'{ids['awa']}')) returning to_jsonb(id)", ids['lamine'])
    for mot in ('Bonjour, une question toute privée.', 'Tu ne vaux rien.'): s.comme(f"insert into public.direct_messages(thread_id,client_id,body) values('{fil}',gen_random_uuid(),'{mot}') returning to_jsonb(id)", ids['lamine'])
    s.comme("insert into public.community_reports(target_type,target_id,reason) select 'message',id,'Propos blessants' from public.direct_messages where body='Tu ne vaux rien.' returning to_jsonb(id)", ids['awa'])
    lot.rpc('khady', 'signaler', quoi='membre', id=ids['abdou'], motif='Se fait passer pour un autre')
    cours = s.comme("insert into public.scholar_listings(title,description,category,language,mode,status) values('Cours de grammaire','Deux heures par semaine, en ligne.','teaching','fr','online','submitted') returning to_jsonb(id)", ids['cheikh'])
    s.psql(f"insert into public.listing_reviews(listing_id,status,reason) values('{cours}','approved','Vu')"); s.comme(f"insert into public.community_reports(target_type,target_id,reason) values('listing','{cours}','Ce cours n’existe pas') returning to_jsonb(id)", ids['khady'])
    # L'équipe voit ce qui l'attend dès la barre du bas. Les autres membres n'en savent rien.
    v.retour(); v.attendre('.barre [data-tab=moi] .pastille >> text="6"'); v.attendre('.e-moi .rang-moi:has-text("À relire") .pastille >> text="6"'); assert v.nb('.e-moi .rang-moi:has-text("À valider") .pastille') == 0; v.photo('ce-qui-attend')
    assert 'equipe' not in lot.rpc('mariama', 'moi') and 'e' not in lot.rpc('mariama', 'pouls')
    v.toucher('.e-moi >> text=À relire'); v.attendre('.e-liste .relire >> nth=5'); v.photo('a-relire'); carte = lambda mot: f'.e-liste .relire:has-text("{mot}")'
    assert v.nb('.e-liste >> text=toute privée') == 0, 'du message privé, on ne lit que celui qui a été signalé'
    decider = lambda mot, texte, geste: (v.ecrire(carte(mot) + ' [aria-label^="Ta décision"]', texte), v.toucher(carte(mot) + f' >> text={geste}'))
    v.toucher(carte('ne vaux rien') + ' >> text="Réglé"'); v.dit('Écris d’abord ta décision'); p.locator(carte('ne vaux rien')).scroll_into_view_if_needed(); v.photo('message-signale')
    decider('ne vaux rien', 'Insulte.', 'Suspendre'); v.feuille('Suspendre ce compte'); v.toucher('dialog[open] >> text=Annuler'); assert v.nb(carte('ne vaux rien')) == 1
    v.toucher(carte('ne vaux rien') + ' >> text=Suspendre'); v.feuille('Suspendre ce compte'); v.controler('suspendre-depuis-la-file'); v.toucher('dialog[open] .danger'); v.dit('Décision gardée'); assert s.psql(f"select revoked_at is not null from turath_private.community_members where user_id='{ids['lamine']}'") == 't'
    s.rpc('community_set_member_revoked', {'p_user': ids['lamine'], 'p_revoke': False}, ids['equipe'], 'aal2')
    v.toucher(carte('Se fait passer') + ' >> text=Sans suite'); v.dit('Classé sans suite')
    decider('Cours de grammaire', 'Cours introuvable.', 'Retirer'); v.feuille('Retirer cette annonce'); v.toucher('dialog[open] .danger'); v.dit('Décision gardée'); assert s.psql(f"select status||' '||reason from public.listing_reviews where listing_id='{cours}'") == 'revoked Cours introuvable.'
    assert s.psql("select string_agg(status,' ' order by status) from public.report_reviews") == 'dismissed resolved resolved'; v.attendre('.barre [data-tab=moi] .pastille >> text="3"')
    v.toucher('.e-liste .relire:has-text("Contenu choquant") >> text=Garder'); v.dit('Gardé en ligne'); assert not lot.rpc(None, 'un', id=P['soir']).get('absent')
    v.ecrire('.e-liste .relire:has-text("Publicité") [aria-label="Motif lu par l’auteur"]', 'Une publicité n’a pas sa place ici.'); v.toucher('.e-liste .relire:has-text("Publicité") >> text=Masquer'); v.dit('Masqué'); assert lot.rpc(None, 'un', id=P['theme']).get('absent')
    v.toucher('.e-liste .relire:has-text("Fausse information") >> text=Masquer'); v.attendre('.e-liste >> text=Rien à relire'); v.controler('rien-a-relire')
    a = lot.ouvrir('sokhna'); a.p.evaluate('x => window.turathOuvre(x)', P['theme']); a.attendre('.e-discussion >> text=Une publicité n’a pas sa place ici'); a.photo('masquee-pour-l-auteur'); a.quitter()
    # Épingler, réservé à l'équipe.
    p.evaluate('x => window.turathOuvre(x)', P['humide']); v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Épingler'); v.dit('Épinglé pour sept jours'); assert lot.rpc(None, 'accueil', n=8)['posts'][0]['id'] == P['humide']
    v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.toucher('dialog[open] >> text=Ne plus épingler'); v.vrai("() => !document.querySelector('dialog[open]')")

    # ---- La santé : ce qui se remplit, et les fichiers qui ne servent plus ----
    v.accueil(); v.onglet('moi'); v.toucher('.e-moi >> text=Santé de Tawfeex'); v.attendre('.e-liste .verdict'); v.attendre('.e-liste .jauge >> nth=2'); v.photo('sante')
    d = equipe('sante'); assert d['comptes'] >= len(ids); v.retour()
    # Les photos ont presque tout pris : pour tout le monde, elles attendent qu'on les touche. Ce qui est déjà sur l'appareil se montre.
    pris = lambda: int(s.psql("select coalesce(sum(n),0) from turath_private.garde_totaux where quoi='tawfeex-photos'"))
    s.psql("update turath_private.tawfeex_reglages set part=1 where seul; delete from turath_private.garde_totaux where quoi='tawfeex-photos'")
    a = lot.ouvrir(); a.attendre('.e-fil .cliche.la'); assert a.nb('.e-fil .avis >> text=Beaucoup de monde') == 0; a.onglet('marche'); a.attendre('.e-marche .cliche.la'); a.onglet('fil'); a.p.reload(); a.attendre('.e-fil .cliche.la')
    a.onglet('marche'); a.attendre('.e-marche .tuile'); fin = time.time() + 6
    while (n := pris()) < 20000 and time.time() < fin: a.p.wait_for_timeout(150)
    assert 20000 < n < 5000000, n; a.quitter()
    s.psql("update turath_private.garde_totaux set n=4400000000 where quoi='tawfeex-photos'"); a = lot.ouvrir(); a.attendre('.e-fil >> text=Beaucoup de monde ce mois-ci'); a.attendre('.e-fil .cliche .voir')
    assert a.nb('.e-fil .cliche.la') == 0; a.photo('photos-au-toucher'); a.controler('photos-au-toucher'); x = a.p.locator('.e-fil .page .voir').first; x.scroll_into_view_if_needed(); x.click(); a.attendre('.e-fil .cliche.la')
    a.onglet('marche'); a.attendre('.e-marche .tuile .voir'); a.photo('marche-au-toucher'); a.toucher('.e-marche .tuile .voir'); a.attendre('.e-marche .tuile .cliche.la'); assert a.nb('.e-annonce') == 0
    # Une page ouverte garde la petite photo, et la laisse attendre aussi : la grande ne part que si on l'agrandit.
    grande = json.loads(s.psql(f"select medias from turath_private.market_posts where id='{P['carnet']}'"))[0]['g']; parties = []; a.p.on('request', lambda r: parties.append(r.url)); venue = lambda: any(grande in x for x in parties)
    a.ouvre(P['carnet']); a.toucher('.e-discussion .album .voir >> nth=0'); a.attendre('.e-discussion .album .cliche.la'); assert not venue(), 'la grande photo est partie sans qu’on la touche'
    a.toucher('.e-discussion .album .case >> nth=0'); a.attendre('dialog.loupe[open] .cliche.la'); assert venue(); a.p.keyboard.press('Escape'); a.vrai("() => !document.querySelector('dialog.loupe')"); a.accueil()
    # Dans une liste où toute la ligne est un lien, la gravure du rayon tient la place de la photo.
    a.onglet('fil'); a.toucher('.e-fil [aria-label="Rechercher"]'); a.p.keyboard.type('registre'); a.attendre('.vignette .gravure'); assert a.nb('.vignette .voir') == 0; a.accueil(); a.p.reload(); a.attendre('.e-fil .cliche.la'); a.attendre('.e-fil .cliche .voir')
    # L'administration le voit dans son fil, et arrive droit à la page de santé. Personne d'autre ne reçoit cette ligne.
    assert a.nb('.e-fil >> text=La formule Supabase') == 0; v.onglet('fil'); v.p.reload(); v.attendre('.e-fil >> text=La formule Supabase est remplie à 88'); v.photo('equipe-prevenue')
    v.toucher('.e-fil .etape >> text=Agrandir'); v.attendre('.e-liste .verdict.agir >> text=les photos attendent'); v.attendre('.e-liste .jauge.agir >> text=Photos, voix et vidéos chargées'); v.attendre('.e-liste .formule >> text=arrête tout jusqu’au mois suivant'); v.photo('sante-a-agrandir')
    v.toucher('.e-liste >> text=J’ai pris la formule Pro'); v.feuille('Relever toutes les limites'); v.photo('formule-pro'); v.toucher('dialog[open] >> text=C’est fait, relever'); v.dit('Toutes les limites sont relevées'); v.attendre('.e-liste .verdict.calme >> text=La formule Pro suffit'); v.controler('sante-pro')
    a.p.reload(); a.attendre('.e-fil .page[data-post]'); a.vrai("() => !document.querySelector('.e-fil .voir')"); assert a.nb('.e-fil .avis >> text=Beaucoup de monde') == 0
    v.toucher('.e-liste >> text=Photos au toucher, pour tous'); v.vrai("() => document.querySelector('.e-liste .formule input')?.checked===true"); a.p.reload(); a.attendre('.e-fil >> text=Beaucoup de monde ce mois-ci'); a.quitter()
    v.toucher('.e-liste >> text=Photos au toucher, pour tous'); v.vrai("() => document.querySelector('.e-liste .formule input')?.checked===false"); s.psql("delete from turath_private.garde_totaux where quoi='tawfeex-photos'; update turath_private.tawfeex_reglages set part=0.1 where seul"); v.toucher('.e-liste >> text=Revenir à la formule gratuite'); v.feuille('Revenir aux limites gratuites'); v.toucher('dialog[open] .danger'); v.dit('Limites de la formule gratuite')
    v.attendre('.e-liste >> text=Formule gratuite de Supabase'); v.retour(); v.attendre('.e-fil .page[data-post]'); assert v.nb('.e-fil >> text=La formule Supabase') == 0; v.onglet('moi')

    # ---- La console : les wirds du catalogue ----
    dossier = Path(tempfile.mkdtemp()); bon, faux = dossier / 'wird.txt', dossier / 'autre.txt'; bon.write_text(MODELE, encoding='utf-8'); faux.write_text('Une liste de courses\n', encoding='utf-8')
    v.toucher('.e-moi >> text=Console d’administration'); v.attendre('main >> text=Wirds publiés'); v.photo('console'); v.toucher('main >> text=Voir le modèle de fichier'); v.attendre('main .wird-model >> text=Modèle de fichier TURÂTH')
    entree = p.locator('main .card:has-text("Wirds publiés") input[type=file] >> nth=0'); entree.set_input_files(faux); v.attendre('main .inline-error, #notice:not(:empty)'); assert v.nb('main >> text=APERÇU AVANT PUBLICATION') == 0
    entree.set_input_files(bon); v.attendre('main >> text=APERÇU AVANT PUBLICATION'); v.attendre('main >> text=Nom du wird'); v.controler('apercu-wird'); v.toucher('main .card:has-text("APERÇU") >> text="Enregistrer"'); v.dit('Wird publié'); assert [x['title'] for x in s.rpc('community_wirds', {'p_action': 'list', 'p_data': {}}) if x['title'] == 'Nom du wird'] == ['Nom du wird']
    v.toucher('main >> text=Repasser en brouillon'); v.dit('Wird retiré du catalogue'); v.toucher('main .stack >> text="Supprimer"'); v.feuille('Supprimer « Nom du wird »'); v.controler('supprimer-wird'); v.toucher('dialog[open] .danger'); v.dit('Wird supprimé')

    # ---- Invitations, accès, journal, demandes ----
    v.toucher('main >> text=Créer une invitation'); v.attendre('main >> text=Transmets ce code en privé'); v.toucher('main .stack >> text=Révoquer'); v.feuille('Révoquer cette invitation'); v.toucher('dialog[open] .danger'); v.attendre('main .tag >> text=Révoquée')
    v.ecrire('main .card:has-text("Accès des membres") [name=query]', 'Abdou'); v.toucher('main .card:has-text("Accès des membres") form [type=submit]'); v.vrai("() => [...document.querySelectorAll('main .stack h3')].filter(x=>/Abdou/.test(x.textContent)).length===1&&[...document.querySelectorAll('main .stack .danger,main .stack button')].filter(x=>x.textContent==='Suspendre').length===1")
    v.toucher('main .stack >> text=Suspendre'); v.feuille('Suspendre cet accès'); v.photo('suspendre'); v.toucher('dialog[open] .danger'); v.attendre('main .tag >> text=Suspendu'); assert int(s.psql(f"select count(*) from turath_private.community_members where user_id='{ids['abdou']}' and revoked_at is not null")) == 1
    v.toucher('main .stack >> text=Rétablir'); v.toucher('dialog[open] >> text="Rétablir"'); v.vrai("() => ![...document.querySelectorAll('main .tag')].some(x=>x.textContent==='Suspendu')")
    s.rpc('request_account_removal', {}, ids['lamine']) if s.psql("select count(*) from pg_proc where proname='request_account_removal'") != '0' else None
    v.toucher('main >> text=Afficher les demandes'); v.controler('demandes'); v.quitter()
