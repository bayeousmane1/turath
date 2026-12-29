"""Entrer et son compte : inscription depuis un geste, codes, mot de passe oublié, Google, session non gardée, profil, savants, annuaire, wirds, suppression, déconnexion."""
import json, sys, tempfile
from pathlib import Path
from urllib.parse import urlparse, parse_qs

CARTE = 'main .auth-screen'


def remplir(v, **champs):
    for k, x in champs.items(): v.ecrire(f'{CARTE} [name={k}]', x)


def garde(v):
    """Ce qui reste sur l'appareil."""
    return v.p.evaluate("() => [Object.keys(localStorage).sort(),Object.keys(sessionStorage)]")


def sortir(v):
    """Se déconnecter depuis « Moi », puis lire que c'est fait."""
    v.toucher('.e-moi >> text=Se déconnecter'); v.feuille('Se déconnecter'); v.toucher('dialog[open] .choix-final >> text=Se déconnecter'); v.attendre('.e-fil >> text=Entrer'); v.dit('Déconnexion faite')


def jouer(lot):
    s, ids, P = lot.s, lot.ids, lot.P
    PASSE, NEUF = 'une-phrase-de-passe', 'un-autre-mot-de-passe'

    # ---- Un visiteur garde une publication : il crée son compte, et le geste se termine tout seul ----
    v = lot.ouvrir(); p = v.p
    p.evaluate('x => window.turathOuvre(x)', P['carnet']); v.toucher('.e-discussion [aria-label="Garder"]'); v.feuille('Rejoindre Tawfeex'); v.photo('rejoindre')
    v.toucher('dialog[open] >> text=Créer un compte'); v.attendre(f'{CARTE} >> text=Créer mon compte'); v.photo('creer-un-compte')
    assert p.get_attribute(f'{CARTE} [name=password]', 'minlength') == '12'; v.toucher(f'{CARTE} >> text=Afficher'); assert p.get_attribute(f'{CARTE} [name=password]', 'type') == 'text'
    remplir(v, email='coumba@example.test', password=PASSE); v.toucher(f'{CARTE} >> text=Créer mon compte')
    v.attendre(f'{CARTE} h2 >> text=Confirmer mon e-mail'); assert v.valeur(f'{CARTE} [name=email]') == 'coumba@example.test'; v.photo('code')
    v.toucher(f'{CARTE} >> text=Renvoyer le code'); v.attendre(f'{CARTE} >> text=/Attends encore \\d+ s/')
    lot.refuser(r'^403 POST /auth/v1/verify'); remplir(v, code='000000'); v.toucher(f'{CARTE} >> text=Vérifier mon code'); v.attendre(f'{CARTE} .auth-error'); v.controler('mauvais-code')
    # Partir lire en attendant le code : le fil le rappelle, l'adresse n'est pas à retaper.
    v.toucher('main >> text=Lire Tawfeex sans compte'); v.attendre('.e-discussion h1 >> text=Coudre'); v.accueil(); v.attendre('.e-fil .etape >> text=Il reste à confirmer ton adresse'); v.photo('rappel-du-code'); v.toucher('.e-fil .etape')
    v.attendre(f'{CARTE} h2 >> text=Confirmer mon e-mail'); assert v.valeur(f'{CARTE} [name=email]') == 'coumba@example.test'
    # Le bon code fait entrer aussitôt : rien à retaper.
    remplir(v, code='123456'); v.toucher(f'{CARTE} >> text=Vérifier mon code')
    # Rejoindre : un nom, les règles à portée de main.
    v.attendre('.arrivee >> text=Comment t’appelle-t-on'); v.photo('arrivee'); v.toucher('main >> text=Les règles de Tawfeex'); v.attendre('main .rules li >> nth=5'); v.controler('regles')
    v.ecrire('main [name=name]', 'Coumba Sy'); v.toucher('main >> text=Entrer dans Tawfeex')
    v.attendre('.e-discussion [aria-label="Ne plus garder"]'); v.dit('Bienvenue, Coumba'); assert v.lu('.e-discussion h1').startswith('Coudre un cahier'), 'le geste reprend où il en était'
    # La session revient au prochain lancement.
    p.reload(); v.attendre('.e-fil .page:not(.attente)'); v.attendre('#nav [data-tab=moi] img')
    v.onglet('moi'); v.attendre('.e-moi h1 >> text=Coumba Sy'); v.photo('moi')

    # ---- Se déconnecter : il ne reste que l'apparence choisie ----
    p.evaluate("() => localStorage.setItem('turath.reglages.1','{}')")   # TURÂTH partage l'adresse sur le site : ses réglages ne sont pas ceux de Tawfeex
    v.toucher('.e-moi >> text=Se déconnecter'); v.feuille('Se déconnecter'); v.attendre('dialog[open] >> text=Tes publications et tes messages envoyés restent'); v.photo('se-deconnecter'); v.toucher('dialog[open] >> text=Annuler'); v.attendre('.e-moi h1 >> text=Coumba Sy')
    sortir(v); cles, session = garde(v)
    assert set(cles) <= {'turath.cercle.reglages', 'turath.reglages.1', 'turath.cercle.accueil'} and not p.evaluate("JSON.parse(localStorage.getItem('turath.cercle.accueil')||'{}').qui") and 'turath.reglages.1' in cles and not session, (cles, session)

    # ---- Mot de passe oublié, puis connexion par code, sans rester connecté ----
    v.toucher('.e-fil >> text=Entrer'); v.toucher('dialog[open] >> text=Se connecter avec mon e-mail'); lot.refuser(r'^400 POST /auth/v1/token'); remplir(v, email='coumba@example.test', password='pas-le-bon-mot'); v.toucher(f'{CARTE} >> text="Connexion"'); v.attendre(f'{CARTE} .auth-error >> text=Adresse ou mot de passe incorrect'); v.photo('mauvais-mot-de-passe')
    # Qui n'a jamais eu de compte l'apprend ici, au lieu d'attendre un code qui ne partira pas.
    assert 'Première fois ici ? Touche « Créer un compte »' in v.lu(f'{CARTE} .auth-error'); v.toucher(f'{CARTE} .auth-links >> text=Mot de passe oublié'); v.attendre(f'{CARTE} >> text=Crée-le d’abord, sinon aucun code ne part'); v.photo('mot-de-passe-oublie')
    v.toucher(f'{CARTE} .auth-links >> text=Créer un compte'); v.attendre(f'{CARTE} [autocomplete="new-password"]'); assert v.valeur(f'{CARTE} [name=email]') == 'coumba@example.test'; v.toucher(f'{CARTE} >> text=/J’ai déjà un compte|Retour à la connexion|Se connecter/')
    v.toucher(f'{CARTE} >> text=Rester connecté sur cet appareil'); v.toucher(f'{CARTE} .auth-links >> text=Mot de passe oublié'); assert v.valeur(f'{CARTE} [name=email]') == 'coumba@example.test'; v.toucher(f'{CARTE} >> text=Demander un code')
    v.attendre(f'{CARTE} >> text=Changer mon mot de passe'); v.controler('nouveau-mot-de-passe'); remplir(v, code='123456', password=NEUF); v.toucher(f'{CARTE} >> text=Changer mon mot de passe'); v.attendre('#nav [data-tab=moi] img'); assert 'turath.cercle.keep' not in garde(v)[0]
    p.reload(); v.attendre('.e-fil >> text=Entrer')
    # Le nouveau mot de passe est bien celui qui ouvre.
    v.toucher('.e-fil >> text=Entrer'); v.toucher('dialog[open] >> text=Se connecter avec mon e-mail'); remplir(v, email='coumba@example.test', password=NEUF); v.toucher(f'{CARTE} >> text="Connexion"'); v.attendre('#nav [data-tab=moi] img'); v.onglet('moi'); sortir(v)
    v.toucher('.e-fil >> text=Entrer'); v.toucher('dialog[open] >> text=Se connecter avec mon e-mail'); v.toucher(f'{CARTE} >> text=Autres façons d’entrer'); v.toucher(f'{CARTE} >> text=Recevoir un code de connexion'); remplir(v, email='coumba@example.test'); v.toucher(f'{CARTE} >> text=Envoyer mon code de connexion')
    v.attendre(f'{CARTE} >> text=Saisir le code de connexion'); remplir(v, code='123456'); v.toucher(f'{CARTE} >> text=Entrer dans Tawfeex'); v.attendre('#nav [data-tab=moi] img')
    # Lire sans compte reste possible depuis la page de connexion.
    v.onglet('moi'); sortir(v); v.toucher('.e-fil >> text=Entrer'); v.toucher('dialog[open] >> text=Se connecter avec mon e-mail'); v.toucher('main >> text=Lire Tawfeex sans compte'); v.attendre('.e-fil .page[data-post]'); v.quitter()

    # ---- Google : l'aller demande la bonne adresse, le retour termine le geste ----
    g = lot.ouvrir(); q = g.p; q.evaluate('x => window.turathOuvre(x)', P['theme']); g.toucher('.e-discussion [aria-label^="Aimer"]'); lot.e.dehors.clear(); g.toucher('dialog[open] >> text=Continuer avec Google'); g.vrai("() => !!localStorage.getItem('turath.cercle.pkce')")
    q.wait_for_timeout(150); u = urlparse(lot.e.dehors[-1]); d = parse_qs(u.query); assert u.path == '/auth/v1/authorize' and d['provider'] == ['google'] and d['redirect_to'] == ['org.turath.cercle://auth'] and len(d['code_challenge'][0]) == 43, d
    s.retours['retour-de-google'] = ids['fatou']; q.evaluate("window.turathOAuth('code=retour-de-google')"); g.attendre('.e-discussion [aria-label^="Ne plus aimer"]'); assert 'turath.cercle.pkce' not in garde(g)[0]
    q.evaluate("window.turathOAuth('error=access_denied')"); g.dit('Connexion annulée'); g.quitter()

    # ---- Son profil, et la demande pour être reconnu savant ----
    k = lot.ouvrir('khady'); r = k.p; k.onglet('moi'); k.toucher('.e-moi >> text=Mon profil'); k.ecrire('.e-liste [aria-label="Ta présentation"]', 'Couture et reliure. J’aide volontiers.'); k.photo('mon-profil')
    # Partir sans enregistrer se demande ; rester ne perd rien.
    k.retour(); k.feuille('Garder tes changements'); k.fermer(); assert k.valeur('.e-liste [aria-label="Ta présentation"]').startswith('Couture')
    langue = lambda x: f'.e-liste [aria-label="Langues parlées"] button:has-text("{x}"), .e-liste .rangee button:has-text("{x}")'
    for x in ('Français', 'Wolof'):
        if r.get_attribute(langue(x), 'aria-pressed') != 'true': k.toucher(langue(x))
    k.toucher('.e-liste >> text="Enregistrer"'); k.dit('Profil enregistré'); k.attendre('.e-moi h1 >> text=Khady Fall'); d = lot.rpc('awa', 'profil', id=ids['khady']); assert d['bio'].startswith('Couture') and {'Français', 'Wolof'} <= set(d['langues']), d
    k.toucher('.e-moi >> text=Mon profil'); k.toucher('.e-liste >> text=Demander la vérification'); k.feuille('Demander la vérification'); k.ecrire('dialog[open] [aria-label="Domaines de compétence"]', 'x'); k.ecrire('dialog[open] [aria-label="Références"]', 'court'); k.toucher('dialog[open] [type=submit]'); k.attendre('dialog[open] .inline-error >> text=Indique au moins un domaine'); k.photo('verification')
    k.ecrire('dialog[open] [aria-label="Domaines de compétence"]', 'Reliure'); k.ecrire('dialog[open] [aria-label="Références"]', 'Dix ans d’atelier, trois ouvrages restaurés.'); k.toucher('dialog[open] [type=submit]'); k.dit('Demande envoyée'); k.attendre('.e-liste >> text=Ta demande est enregistrée'); assert int(s.psql(f"select count(*) from public.scholar_applications where user_id='{ids['khady']}'")) == 1
    k.retour(); k.toucher('.e-moi >> text=Voir ma page'); k.attendre('.e-profil >> text=J’aide volontiers'); k.controler('ma-page'); k.retour()

    # ---- L'annuaire : sans les accents, savants seulement, par langue ; puis écrire ----
    noms = lambda: r.locator('.e-annuaire .lignes b').all_inner_texts()
    k.toucher('.e-moi >> text=Annuaire des membres'); k.attendre('.e-annuaire .lignes b >> nth=3'); k.photo('annuaire'); k.ecrire('.e-annuaire input', 'gueye'); k.vrai("() => {const l=document.querySelectorAll('.e-annuaire .lignes b');return l.length===1&&l[0].textContent.includes('Sokhna')}")
    k.ecrire('.e-annuaire input', 'zzz'); k.attendre('.e-annuaire >> text=Personne à ce nom'); k.ecrire('.e-annuaire input', ''); k.toucher('.e-annuaire >> text=Savants vérifiés'); k.vrai("() => {const l=document.querySelectorAll('.e-annuaire .lignes b');return l.length===1&&l[0].textContent.includes('Cheikh Ba')}")
    k.toucher('.e-annuaire .lignes b >> text=Cheikh Ba'); k.attendre('.e-profil h1 >> text=Cheikh Ba'); k.photo('profil-savant'); k.toucher('.e-profil >> text="Écrire"'); k.attendre('.e-conversation .mail-qui >> text=Cheikh Ba'); assert k.retour() == '1'; k.attendre('.e-profil h1 >> text=Cheikh Ba'); k.accueil()

    # ---- Les annonces de savants : proposer, puis garder en favori une fois validée ----
    c = lot.ouvrir('cheikh', theme='dark'); c.onglet('moi'); c.toucher('.e-moi >> text=Annonces de savants'); c.attendre('main >> text=Mes annonces'); c.controler('annonces-de-savants'); c.toucher('main >> text=Mes annonces')
    c.ecrire('main [name=title]', 'Lire une écriture ancienne'); c.ecrire('main [name=description]', 'Six séances en petit groupe, à distance.'); c.photo('mes-annonces'); c.toucher('main form [type=submit]'); c.attendre('main h3 >> text=Lire une écriture ancienne'); c.quitter()

    # ---- Synchroniser ses wirds : rien ne part avant l'accord ----
    wird = {'selected': 'lazim', 'profile': {'lazim': [{'mode': 'pair', 'since': '2026-12-01'}]}, 'entries': {'lazim:2026-12-28:am': {'at': 0, 'counts': [3], 'seen': [0], 'done': 1766900000000, 'changed': 1766900000000}}}
    lu = lambda: s.rpc('community_personal', {'p_action': 'get', 'p_data': {}}, ids['khady'])
    r.evaluate('x => window.turathWird(x)', json.dumps(wird)); k.attendre('main >> text=Synchroniser ta progression'); k.photo('wirds'); assert 'lazim:2026-12-28:am' not in json.dumps(lu())
    k.toucher('main >> text=Synchroniser maintenant'); k.attendre('main >> text=Synchronisation terminée'); assert 'lazim:2026-12-28:am' in json.dumps(lu())
    lien = r.get_attribute('main a.button', 'href'); assert lien.startswith('/actions/wird-done?s=')
    k.toucher('main >> text=Effacer la copie de mon compte'); k.feuille('Effacer la copie'); k.toucher('dialog[open] .danger'); k.dit('Copie du compte effacée'); assert 'lazim:2026-12-28:am' not in json.dumps(lu()); k.quitter()

    # ---- Ouvert ou réservé aux membres ; demander la suppression, puis la retirer ----
    m = lot.ouvrir('mariama', theme='dark'); m.onglet('moi'); m.toucher('.e-moi >> text=Lecture sans compte'); m.vrai("() => /Réservé aux membres|Lisible par tous/.test(document.getElementById('notice').textContent)")
    if 'Lisible' in m.lu('#notice'): m.toucher('.e-moi >> text=Lecture sans compte'); m.dit('Réservé aux membres')
    assert lot.rpc(None, 'un', id=P['cours']).get('absent') and not lot.rpc('awa', 'un', id=P['cours']).get('absent')
    m.toucher('.e-moi >> text=Lecture sans compte'); m.dit('Lisible par tous'); assert not lot.rpc(None, 'un', id=P['cours']).get('absent')
    m.toucher('.e-moi >> text=Compte et données'); m.attendre('main >> text=Faire une demande'); m.photo('compte-et-donnees'); m.toucher('main >> text=Envoyer ma demande de suppression'); assert m.nb('main >> text=Demande enregistrée') == 0, 'la case se coche d’abord'
    m.toucher('main >> text=Je souhaite demander la suppression'); m.toucher('main >> text=Envoyer ma demande de suppression'); m.attendre('main >> text=Demande enregistrée'); m.toucher('main >> text=Retirer ma demande'); m.attendre('main >> text=Faire une demande'); m.quitter()

    # ---- La page du site réservée aux demandes : sans mot de passe, un code suffit ----
    from assembler import assembler, poser
    from ecrans import Ecrans
    d = Path(tempfile.mkdtemp()) / 'compte'; poser(d, assembler(compte=True))
    e = Ecrans(s, lot.monde, fichiers=d, base='https://bayeousmane1.github.io/turath/compte/demande/', avec=lot.e); w = lot.ouvrir(sur=e, attendre='main .auth-screen')
    w.attendre('main >> text=Accéder à mes données'); assert w.nb('main >> text=Lire Tawfeex sans compte') == 0; w.photo('page-de-demande'); w.toucher(f'{CARTE} >> text=recevoir un code'); remplir(w, email='sokhna@example.test'); w.toucher(f'{CARTE} >> text=Envoyer mon code de connexion'); w.attendre(f'{CARTE} [name=code]')
    remplir(w, code='123456'); w.toucher(f'{CARTE} >> text=Continuer'); w.toucher('main >> text=Je souhaite demander la suppression'); w.toucher('main >> text=Envoyer ma demande de suppression'); w.attendre('main >> text=Demande enregistrée'); lot.e.erreurs += e.erreurs; lot.e.refus += e.refus; w.quitter()
