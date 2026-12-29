"""Publier : question, partage avec photos, voix et vidéo, page dorée, annonce ; brouillon, aperçu, coupure, correction, retrait."""
import subprocess, tempfile
from pathlib import Path
from peupler import image


def film(secondes=3):
    f = Path(tempfile.mkdtemp()) / 'f.webm'
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', f'testsrc=size=320x240:rate=10:duration={secondes}', '-c:v', 'libvpx', '-b:v', '200k', str(f)], check=True)
    return f


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    derniere = lambda qui: lot.rpc(qui, 'un', id=s.psql(f"select id from turath_private.market_posts where author='{ids[qui]}' order by created desc limit 1"))['post']
    fichiers = lambda qui: sorted(n for n in s.fichiers if n.startswith(ids[qui]))
    P1, P2, P3 = image((40, 90, 130), (900, 1200)), image((150, 40, 60)), image((60, 130, 60), (1600, 900))

    # ---- Une question : la phrase suffit, Tawfeex la reconnaît ----
    v = lot.ouvrir('awa'); p = v.p
    v.onglet('publier'); v.attendre('.e-publier .saisie'); assert 'pas-pret' in p.get_attribute('.outils .publier', 'class')
    v.toucher('.outils .publier'); v.dit('Écris quelques mots')
    v.ecrire('.e-publier .saisie', 'Où apprendre la reliure à Dakar')
    v.attendre('.e-publier .conseil >> text=Ta phrase est une question')
    v.attendre('.e-publier .voisines >> text=Où apprendre la reliure'); v.photo('question')
    v.toucher('.e-publier .voisine'); v.attendre('.e-discussion h1 >> text=Où apprendre la reliure'); v.retour()
    assert v.valeur('.e-publier .saisie') == 'Où apprendre la reliure à Dakar'
    v.toucher('.e-publier .ligne-sujet .puce >> nth=0'); v.feuille('Un sujet'); v.photo('sujets'); v.toucher('dialog[open] >> text=Métiers')
    v.toucher('.e-publier .ligne-sujet >> text=Aperçu'); v.feuille('Aperçu'); v.attendre('dialog[open] .page h2 >> text=Où apprendre'); v.controler('apercu-question'); v.fermer()
    v.toucher('.outils .publier'); v.dit('C’est publié'); v.attendre('.e-discussion h1 >> text=Où apprendre la reliure'); c = derniere('awa')
    assert (c['k'], c['t'], c['s']) == ('q', 'Où apprendre la reliure à Dakar', 'Métiers'), c

    # ---- Un partage : photos, voix, dorure, brouillon ----
    v.onglet('publier'); assert v.valeur('.e-publier .saisie') == '', 'le brouillon part avec la publication'
    v.ecrire('.e-publier .saisie', 'Trois carnets cousus ce week-end. Le vert est mon préféré.')
    p.evaluate("() => {const z=document.querySelector('.e-publier .saisie');z.focus();z.setSelectionRange(38,38)}")
    v.toucher('.outils >> text=Dorer'); assert '*' in v.valeur('.e-publier .saisie'); v.attendre('.e-publier .miroir .dore')
    p.set_input_files('.e-publier input[type=file]', [P1, P2, P3]); v.vrai("() => document.querySelectorAll('.e-publier .brouillon .piece').length===3")
    v.toucher('.e-publier .brouillon .piece:nth-child(3) >> text=En premier')
    v.toucher('.e-publier .brouillon .piece:nth-child(2) [aria-label^="Retirer la pièce"]'); v.vrai("() => document.querySelectorAll('.e-publier .brouillon .piece').length===2")
    v.toucher('.outils >> text=Voix'); v.attendre('.magneto'); v.vrai("() => [...document.querySelectorAll('.magneto .vive i')].some(i=>+i.style.getPropertyValue('--n')>.05)"); p.wait_for_timeout(1100); v.photo('voix-en-cours')
    v.toucher('.outils .publier'); v.dit('Garde ou jette d’abord ta voix')
    v.toucher('.magneto >> text=Garder'); v.attendre('.e-publier .brouillon .piece.voix .vocale'); v.photo('partage')
    # Quitter garde le texte ; tout est là au retour.
    v.retour(); v.dit('Brouillon gardé'); v.onglet('publier'); assert v.valeur('.e-publier .saisie').startswith('Trois carnets'); assert v.nb('.e-publier .brouillon .piece') == 3
    # Le réseau tombe pendant l'envoi : rien n'est perdu, et ce qui est parti ne repart pas.
    s.panne = lambda m, chemin: 503 if chemin.endswith('/rpc/tawfeex') else None
    v.toucher('.outils .publier'); v.dit('Service indisponible'); avant = len(fichiers('awa')); assert v.valeur('.e-publier .saisie').startswith('Trois carnets')
    s.panne = None; v.toucher('.outils .publier'); v.dit('C’est publié'); v.attendre('.e-discussion .album .cliche.la'); assert len(fichiers('awa')) == avant
    c = derniere('awa'); assert [m['t'] for m in c['m']] == ['i', 'i', 'v'] and c['m'][0]['w'] > c['m'][0]['h'], c
    assert '*' in c['t'] + c.get('x', '') and all(len(f[1]) < 400000 for f in s.fichiers.values()); v.photo('partage-publie')

    # ---- Corriger : le texte, une photo en moins ; le fichier retiré s'efface ----
    v.toucher('.e-discussion [aria-label="Options de la publication"]'); v.feuille('Ma publication'); v.photo('mon-menu'); v.toucher('dialog[open] >> text=Modifier')
    v.attendre('.e-publier h1 >> text=Modifier'); v.vrai("() => document.querySelectorAll('.e-publier .brouillon .piece').length===3")
    v.ecrire('.e-publier .saisie', 'Deux carnets cousus ce week-end.'); v.toucher('.e-publier .brouillon .piece:nth-child(2) [aria-label^="Retirer la pièce"]')
    v.toucher('.outils >> text=Enregistrer'); v.dit('Modifié'); v.attendre('.e-discussion .sujet >> text=Deux carnets')
    v.vrai("() => true"); p.wait_for_timeout(200); assert len(derniere('awa')['m']) == 2 and len(fichiers('awa')) == avant - 2, fichiers('awa')
    v.attendre('.e-discussion .sujet small >> text=modifié')

    # ---- Un envoi repris bien plus tard : la photo déjà déposée n'est plus sur le serveur, elle repart toute seule ----
    v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Une photo retrouvée.'); p.set_input_files('.e-publier input[type=file]', P1); v.attendre('.e-publier .brouillon .piece'); deja = fichiers('awa')
    s.panne = lambda m, chemin: 503 if chemin.endswith('/rpc/tawfeex') else None; v.toucher('.outils .publier'); v.dit('Service indisponible'); s.panne = None
    perdus = [n for n in fichiers('awa') if n not in deja]; assert len(perdus) == 2; noms = ','.join(f"'{n}'" for n in perdus); s.psql(f"set storage.allow_delete_query='true'; delete from storage.objects where name in ({noms})")
    for n in perdus: del s.fichiers[n]
    lot.refuser('medias'); v.toucher('.outils .publier'); v.dit('C’est publié'); m = derniere('awa')['m'][0]; assert m['p'] in s.fichiers and m['g'] in s.fichiers and m['p'] not in perdus; v.attendre('.e-discussion .sujet >> text=Une photo retrouvée'); v.accueil()

    # ---- Une page de texte sur un fond choisi, et une vidéo ----
    v.onglet('publier'); v.ecrire('.e-publier .saisie', 'Une ligne chaque soir.'); v.toucher('.sortes button:nth-child(1)')
    v.toucher('.outils >> text=Fond'); v.toucher('.fonds >> text=Bordeaux'); v.toucher('.fonds >> text=Cadre'); v.attendre('.brouillon[data-ton=bordeaux] .coins .cadre'); v.photo('page-doree')
    v.toucher('.outils .publier'); v.dit('C’est publié'); assert derniere('awa')['f'] == 19
    v.onglet('publier'); p.set_input_files('.e-publier input[type=file]', film()); v.attendre('.e-publier .piece'); v.ecrire('.e-publier .saisie', 'Le métier en trois secondes.')
    v.toucher('.outils .publier'); v.dit('C’est publié'); v.toucher('.e-discussion .film .jouer'); v.vrai("() => {const x=document.querySelector('.e-discussion .film video');return x&&x.currentTime>.1}"); v.controler('video')
    # Un fichier qui n'est pas une image se dit simplement.
    v.onglet('publier'); faux = Path(tempfile.mkdtemp()) / 'x.jpg'; faux.write_bytes(b'rien'); p.set_input_files('.e-publier input[type=file]', faux); v.dit('Cette image ne s’ouvre pas')
    # Une photo abîmée au milieu n'empêche pas les deux autres d'arriver.
    p.set_input_files('.e-publier input[type=file]', [P1, faux, P2]); v.dit('1 pièce sur 3 n’a pas été ajoutée'); assert v.nb('.e-publier .brouillon .piece') == 2; v.toucher('.e-publier >> text=Effacer'); v.toucher('dialog[open] .danger'); assert v.nb('.e-publier .brouillon .piece') == 0; v.retour()

    # ---- Une annonce ----
    v.onglet('publier'); v.toucher('.sortes button:nth-child(3)'); v.toucher('.outils .publier'); v.dit('Donne un titre')
    v.ecrire('.e-publier [aria-label="Titre de l’annonce"]', 'Presse à relier'); v.toucher('.outils .publier'); v.dit('Choisis un rayon')
    v.toucher('.e-publier .cases >> text=Artisanat'); v.toucher('.outils .publier'); v.dit('Indique ton prix')
    # Une virgule, des chiffres arabes : le prix lu est celui qu'on a voulu écrire.
    prix = lambda x: (v.ecrire('.e-publier [aria-label="Ton prix en francs CFA"]', x), p.keyboard.press('Tab'), v.valeur('.e-publier [aria-label="Ton prix en francs CFA"]').replace('\u202f', ' '))[2]
    assert (prix('5000,50'), prix('5.000'), prix('١٥٠٠'), prix('٥٠٠٠٫٥٠'), prix('12 500 F')) == ('5 000', '5 000', '1 500', '5 000', '12 500')
    v.ecrire('.e-publier [aria-label="Ton prix en francs CFA"]', '45000'); assert v.valeur('.e-publier [aria-label="Ton prix en francs CFA"]').replace('\u202f', ' ') == '45 000'; v.attendre('.e-publier .calcul >> text=≈ 69')
    v.toucher('.e-publier .cases >> text=Bon état'); v.toucher('.e-publier [aria-label="Un de plus"]'); v.ecrire('.e-publier [aria-label="Lieu de remise"]', 'Thiès'); v.ecrire('.e-publier [aria-label="Description"]', 'Bois dur, vis en acier.')
    p.set_input_files('.e-publier input[type=file]', P2); v.attendre('.e-publier .cases .piece'); v.photo('annonce')
    v.toucher('.outils .publier'); v.dit('C’est publié'); v.attendre('.e-annonce h1 >> text=Presse à relier'); c = derniere('awa')
    assert (c['k'], c['r'], c['e'], c['px'], c['st'], c['v']) == ('a', 'artisanat', 'bon', 45000, 2, 'Thiès'), c
    v.attendre('.e-annonce .quai >> text=Modifier'); assert v.nb('.e-annonce .quai >> text=Réserver') == 0
    v.toucher('.e-annonce .quai >> text=Exemplaires'); v.feuille('Combien'); [v.toucher('dialog[open] [aria-label="Un de moins"]') for _ in range(2)]; v.toucher('dialog[open] >> text=Enregistrer'); v.dit('Annonce marquée épuisée'); v.attendre('.e-annonce .faits >> text=Épuisé')
    v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text=Remettre en vente'); v.toucher('dialog[open] >> text=Enregistrer'); v.dit('Annonce à jour')
    v.toucher('.e-annonce .quai >> text=Modifier'); v.attendre('.e-publier h1 >> text=Modifier'); v.ecrire('.e-publier [aria-label="Ton prix en francs CFA"]', '40000'); v.toucher('.outils >> text=Enregistrer'); v.dit('Modifié'); assert derniere('awa')['px'] == 40000
    # Retirer : la confirmation, puis la publication et ses fichiers disparaissent.
    v.attendre('.e-annonce h1 >> text=Presse à relier'); restent = len(fichiers('awa')); v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text=Retirer'); v.feuille('Retirer cette publication'); v.controler('retirer'); v.toucher('dialog[open] .danger'); v.dit('Publication retirée')
    p.wait_for_timeout(200); assert len(fichiers('awa')) == restent - 2
    v.onglet('moi'); v.toucher('.carres button:nth-child(1)'); v.attendre('.e-liste .ligne-post >> nth=3'); v.photo('mes-publications'); v.quitter()
