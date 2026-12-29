"""Les exemples à côté des vrais membres : les vrais devant dans chaque rayon, un seul geste pour tout masquer, et jamais un bouton pour ce qui serait refusé."""
import re

EX = lambda n: f'00000000-0000-4000-8000-0000000000{n:02x}'
PAGE = lambda n: f'00000000-0000-4000-8001-{n:012d}'
INVENTE = "x=>/^00000000-0000-4000-8000-/.test(x.dataset.auteur||'')"
DES_EXEMPLES = '[data-auteur^="00000000-0000-4000-8000-"]'
# Ce qui se lit dans une page, dans l'ordre : « v » pour un vrai membre, « e » pour un exemple, « | » pour l'explication. Les rayons comptent aussi.
SUITE = "ou => [...document.querySelector(ou).querySelectorAll('.modeles,[data-auteur]')].filter(x=>!x.parentElement.closest('[data-auteur]')).map(x=>x.matches('.modeles')?'|':(" + INVENTE + ")(x)?'e':'v').join('')"
FOND = "ou => {const e=document.querySelector(ou);e.scrollTop=e.scrollHeight;return !e.querySelector('.tourne,.attente')}"
OPTIONS = '.ecran:not([hidden]) [aria-label^="Options"], .ecran:not([hidden]) [aria-label^="Autres choix"]'


def descendre(v, ou, quoi, plus_de=0):
    v.vrai("a => {const e=document.querySelector(a[0]);if(e.querySelectorAll(a[1]).length>a[2])return true;e.scrollTop=e.scrollHeight;return false}", [ou, quoi, plus_de], 25000)


def choix(v, ou=OPTIONS):
    """Ce que propose le menu d'une page."""
    v.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')")  # le temps que la page d'avant s'efface
    v.p.locator(ou).locator('visible=true').first.click(); v.attendre('dialog[open] .choix >> nth=0')
    return ' | '.join(re.sub(r'\s+', ' ', x) for x in v.p.locator('dialog[open] .choix').all_inner_texts())


def masquer(v): v.toucher('dialog[open] >> text=Masquer les exemples'); v.dit('Exemples masqués')
def pas_un(v, ou): v.vrai("ou => ![...document.querySelector(ou).querySelectorAll('[data-auteur]')].some(" + INVENTE + ")", ou)


def cahier(lot):
    """On les masque depuis l'une de leurs pages, et l'on est à la fin des vraies."""
    v = lot.ouvrir('moussa'); p = v.p; v.toucher('.e-fil .portes >> text=Le cahier'); v.attendre('.e-defiler .folio:not(.attente)')
    ordre = p.evaluate(SUITE, '.e-defiler'); assert re.fullmatch('v+e+', ordre), ordre
    LA = "[...document.querySelectorAll('.e-defiler .folio[data-auteur]')].find(" + INVENTE + ")"
    p.evaluate("() => " + LA + ".scrollIntoView()"); v.vrai("() => Math.abs(" + LA + ".getBoundingClientRect().top)<4"); v.photo('cahier')
    p.evaluate("() => " + LA + ".querySelector('[aria-label^=\"Autres choix\"],[aria-label^=\"Options\"]').click()"); v.attendre('dialog[open] >> text=Signaler'); v.photo('cahier-options'); masquer(v)
    pas_un(v, '.e-defiler'); v.attendre('.e-defiler .fin >> text=C’est la fin du cahier'); v.photo('cahier-masque'); v.retour(); pas_un(v, '.e-fil')
    # Un lien direct vers un exemple s'ouvre quand même. On peut le signaler ; les masquer est déjà fait.
    v.ouvre(PAGE(202)); v.attendre('.e-discussion .mention'); c = choix(v); assert 'Signaler' in c and 'Masquer' not in c, c; v.fermer(); v.quitter()


def recherche(lot):
    """On les masque depuis un résultat ouvert : on revient à la liste, qui les a perdus."""
    v = lot.ouvrir('fatou'); p = v.p; v.toucher('.e-fil [aria-label="Rechercher"]'); v.ecrire('.e-recherche input', 'livre'); v.attendre('.e-recherche .ligne-post .mention')
    dits = p.evaluate("() => [...document.querySelectorAll('.e-recherche .ligne-post')].map(x=>[(" + INVENTE + ")(x),x.querySelector('.lien').getAttribute('aria-label')])"); assert all(l.endswith(', exemple') == e for e, l in dits) and {e for e, _ in dits} == {True, False}, dits
    v.photo('recherche'); p.locator('.e-recherche .ligne-post:has(.mention) .lien').first.click(); v.attendre('.e-annonce .mention, .e-discussion .mention'); assert 'Masquer les exemples' in choix(v); masquer(v)
    v.attendre('.e-recherche .ligne-post'); pas_un(v, '.e-recherche'); v.photo('recherche-masquee'); v.accueil()
    # Depuis la page d'une personne inventée aussi : on revient à la publication d'où l'on venait, puis au fil sans eux.
    v.onglet('moi'); v.toucher('.e-moi label >> text=Montrer les exemples'); v.dit('Les exemples sont de retour'); v.accueil(); descendre(v, '.e-fil', DES_EXEMPLES)
    v.toucher(f'.e-fil .liste {DES_EXEMPLES} .qui .nom >> nth=0'); v.attendre('.e-profil h1 .mention'); c = choix(v); assert 'Masquer les exemples' in c and 'Signaler' in c, c; masquer(v); v.attendre('.e-fil .page[data-post]'); pas_un(v, '.e-fil'); v.quitter()


def redemarrage(lot):
    """Masqués depuis un autre filtre que « Pour toi », ils ne reviennent pas au redémarrage, avec ou sans réseau."""
    s = lot.s; v = lot.ouvrir('khady'); p = v.p; v.toucher('.e-fil .portes >> text=Questions'); descendre(v, '.e-fil', '.modeles'); v.toucher('.e-fil .modeles >> text=Masquer les exemples'); v.dit('Exemples masqués')
    s.panne = lambda m, c: 'coupure'; p.reload(); v.attendre('.e-fil .page[data-post]'); pas_un(v, '.e-fil'); assert not v.nb('.e-fil .modeles'); v.photo('sans-reseau')
    s.panne = None; p.reload(); v.attendre('.e-fil .page[data-post]'); v.vrai(FOND, '.e-fil'); pas_un(v, '.e-fil'); v.quitter()
    # Masqués pendant une coupure : les vraies pages restent là, et rien ne revient avec le réseau.
    for porte in ('', 'Récents'):
        v = lot.ouvrir('khady'); p = v.p
        if porte: v.toucher(f'.e-fil .portes >> text={porte}')
        descendre(v, '.e-fil', '.modeles'); s.panne = lambda m, c: 'coupure'; v.toucher('.e-fil .modeles >> text=Masquer les exemples'); v.dit('Exemples masqués')
        v.vrai(f"() => document.querySelectorAll('.e-fil .page[data-post]').length > 1 && !document.querySelector('.e-fil .modeles, .e-fil {DES_EXEMPLES}')"); assert not v.nb('.e-fil .rien-ici'), porte
        s.panne = None; p.evaluate("dispatchEvent(new Event('online'))"); v.vrai(FOND, '.e-fil'); pas_un(v, '.e-fil'); v.quitter()


def sans_reseau(lot):
    """Le Marché et l'annuaire pendant une coupure : rafraîchir garde ce qu'on lisait, masquer les exemples n'enlève qu'eux."""
    s = lot.s; v = lot.ouvrir('khady'); p = v.p; vrais = lambda ou, quoi: p.evaluate("a => [...document.querySelectorAll(a[0]+' '+a[1])].filter(x=>!(" + INVENTE + ")(x)).length", [ou, quoi])
    def coupure(ou, quoi, rafraichir):
        n = vrais(ou, quoi); assert n > 1, (ou, n); s.panne = lambda m, c: 'coupure'; rafraichir(); v.dit('Connexion indisponible'); assert vrais(ou, quoi) == n and not v.nb(f'{ou} .rien-ici'), (ou, n, vrais(ou, quoi)); return n
    v.onglet('marche'); descendre(v, '.e-marche', '.modeles')
    n = coupure('.e-marche', '.tuile[data-post]', lambda: (p.evaluate("document.querySelector('.e-marche').scrollTop=0"), v.toucher('#nav [data-tab=marche]')))
    p.evaluate("document.querySelector('.e-marche .modeles').scrollIntoView()"); v.toucher('.e-marche .modeles >> text=Masquer les exemples'); v.dit('Exemples masqués'); pas_un(v, '.e-marche')
    assert vrais('.e-marche', '.tuile[data-post]') == n and not v.nb('.e-marche .modeles') and not v.nb('.e-marche .rien-ici'); v.photo('marche-sans-reseau')
    s.panne = None; p.evaluate("dispatchEvent(new Event('online'))"); v.vrai(FOND, '.e-marche'); pas_un(v, '.e-marche'); assert vrais('.e-marche', '.tuile[data-post]') >= n
    # Un autre choix pendant la coupure : la page dit qu'elle n'a pas pu lire, elle ne montre pas les annonces d'avant sous le mauvais rayon.
    s.panne = lambda m, c: 'coupure'; v.toucher('.e-marche .filtres >> text=Neuf'); v.attendre('.e-marche .rien-ici'); assert not v.nb('.e-marche .tuile[data-post]'); s.panne = None; v.toucher('.e-marche .rien-ici button >> nth=0'); v.attendre('.e-marche .tuile[data-post]')
    v.onglet('moi'); v.toucher('.e-moi label >> text=Montrer les exemples'); v.dit('Les exemples sont de retour'); v.toucher('.e-moi >> text=Annuaire des membres'); v.attendre('.e-annuaire .inter'); n = vrais('.e-annuaire', '.ligne-membre')
    s.panne = lambda m, c: 'coupure'; p.evaluate("dispatchEvent(new Event('online'))"); v.dit('Connexion indisponible'); assert vrais('.e-annuaire', '.ligne-membre') == n > 1 and v.nb('.e-annuaire .inter') == 1; s.panne = None; v.quitter()


def avis(lot):
    """Les avis sur un vendeur inventé : son nom seul, une phrase qui le dit, et aucune date."""
    for qui in ('awa', None):
        v = lot.ouvrir(qui); v.ouvre(PAGE(101)); v.toucher('.e-annonce .vendeur .note'); v.feuille('Avis sur Oustaz Idrissa Sall'); v.attendre('dialog[open] >> text=Un compte et des avis inventés'); t = v.lu('dialog[open]')
        assert not re.search(r'\d{1,2}/\d{1,2}/\d{4}', t) and '· Exemple' not in t, t; v.photo('avis-' + (qui or 'visiteur')); v.quitter()


def comparer_et_ecrire(lot):
    """Comparer : la vraie annonce d'abord, et aucun prix inventé ne lui sert de repère. Écrire : un brouillon commencé garde sa nature et son sujet."""
    P = lot.P; v = lot.ouvrir('awa'); p = v.p
    def comparer(x): v.ouvre(x); v.toucher('.e-annonce [aria-label="Options de l’annonce"]'); v.toucher('dialog[open] >> text="Comparer"')
    comparer(P['livre']); v.dit('Choisis une autre annonce'); v.accueil(); comparer(PAGE(105)); v.feuille('Comparer'); v.attendre('dialog[open] .compare article >> nth=1')
    l = p.locator('dialog[open] .compare article').all_inner_texts(); assert 'Registre relié cuir' in l[0] and not re.search(r'\+\s?\d', l[0] + l[1]) and '(exemple)' in l[1], l; v.photo('comparer'); v.fermer(); v.accueil()
    v.toucher('#nav [data-tab=publier]'); v.attendre('.e-publier .saisie'); v.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')"); v.toucher('.e-publier .sortes >> text=Partage'); v.toucher('.e-publier .ligne-sujet .puce >> nth=0'); v.toucher('dialog[open] >> text="Coran"'); v.ecrire('.e-publier .saisie', 'Une page que je n’ai pas finie.')
    lu = lambda: (v.lu('.e-publier .sortes .choisi'), v.lu('.e-publier .ligne-sujet .puce >> nth=0')); avant = lu(); assert avant == ('Partage', 'Coran'), avant; v.retour(); v.accueil()
    v.ouvre(PAGE(301)); v.toucher('.e-discussion .quai >> text=Poser ma question'); v.attendre('.e-publier .saisie'); assert v.valeur('.e-publier .saisie') == 'Une page que je n’ai pas finie.' and lu() == avant, (avant, lu()); v.accueil()
    # Un objet à donner n'est pas « à vendre », un dahira n'est pas « une personne ».
    v.ouvre(PAGE(139)); v.attendre('.e-annonce .quai'); assert 'à vendre' not in v.lu('.e-annonce') and 'il n’y a rien à réserver' in v.lu('.e-annonce'), v.lu('.e-annonce'); v.photo('don'); v.accueil()
    # Aider quelqu'un : de vraies questions seulement, même quand il n'en reste aucune.
    v.toucher('.e-fil .portes >> text=/aider/i'); v.vrai(FOND, '.e-fil'); assert set(p.evaluate(SUITE, '.e-fil')) <= {'v'}, p.evaluate(SUITE, '.e-fil'); v.photo('aider'); v.quitter()


def chez_un_exemple(lot):
    """Depuis un compte d'exemple, on ne signale pas un vrai membre et l'on ne masque pas les siens. L'équipe, elle, les cache à tous d'un geste, et le voit aussitôt."""
    P = lot.P; v = lot.ouvrir('equipe', aal='aal2'); p = v.p; page = lambda: (v.onglet('moi'), v.toucher('.e-moi >> text=Comptes d’exemple'), v.attendre('.compte-exemple >> nth=0'))
    page(); v.toucher(f'.compte-exemple[data-compte="{EX(8)}"] >> text="Entrer"'); v.attendre('.visite'); v.attendre('.e-fil .page[data-post]')
    v.ouvre(P['humide']); c = choix(v); assert 'Partager' in c and 'Signaler' not in c and 'Masquer' not in c, c; v.photo('vraie-page-depuis-un-exemple'); v.fermer()
    v.toucher('.e-discussion .qui .nom >> nth=0'); v.attendre('.e-profil h1 >> text=Awa Ndiaye'); assert not v.nb('.e-profil [aria-label="Options"] >> visible=true'); v.accueil()
    # « Demander une réponse » : d'un exemple à un autre, et cela se dit. Sur une vraie question, de vrais membres seulement.
    demander = lambda: (choix(v), v.toucher('dialog[open] >> text=Demander une réponse'), v.attendre('dialog[open] .ask-row >> nth=0'), p.locator('dialog[open] .ask-row').all_inner_texts())[-1]
    v.ouvre(PAGE(302)); l = demander(); assert len(l) > 5 and all(re.search(r'\nExemple( |\n|$)', x) and '· Exemple' not in x for x in l), l; v.fermer(); v.accueil()
    v.toucher('.visite >> text=Mon compte'); v.attendre('.compte-exemple >> nth=0'); v.accueil()
    v.ouvre(P['humide']); l = demander(); assert len(l) > 5 and not any('Exemple' in x for x in l), l; v.fermer(); v.accueil()
    v.onglet('marche'); v.attendre('.e-marche .tuile'); descendre(v, '.e-marche', '.badge.exemple', 3); page(); v.toucher('.corps-moi label >> text=Visibles par tous'); v.vrai("() => {const i=[...document.querySelectorAll('.corps-moi label')].find(x=>x.textContent.startsWith('Visibles par tous')).querySelector('input');return !i.checked&&!i.disabled}")
    v.accueil(); v.attendre('.e-fil .page[data-post]'); v.vrai(FOND, '.e-fil'); pas_un(v, '.e-fil'); v.onglet('marche'); v.attendre('.e-marche .tuile'); v.vrai(FOND, '.e-marche'); pas_un(v, '.e-marche')
    # Plus personne n'a de réglage pour ce qui n'existe plus.
    w = lot.ouvrir('lamine'); w.onglet('moi'); w.attendre('.e-moi h1'); assert not w.nb('.e-moi >> text=Montrer les exemples'); w.quitter()
    lot.s.rpc('tawfeex', {'p_action': 'exemples', 'p_data': {'faire': 'montrer'}}, lot.ids['equipe'], 'aal2'); v.quitter()


def premier_jour(lot):
    """Deux vraies publications et une vraie annonce : elles d'abord, l'explication ensuite, les exemples enfin, dans chaque rayon."""
    P = lot.P; lot.s.psql(f"update turath_private.market_posts set state='withdrawn' where not turath_private.tawfeex_exemple(author) and id not in ('{P['humide']}','{P['soir']}','{P['livre']}')")
    for qui in (None, 'awa'):
        v = lot.ouvrir(qui); p = v.p; descendre(v, '.e-fil', '.liste>' + DES_EXEMPLES, 7); t = p.evaluate(SUITE, '.e-fil')
        assert re.fullmatch(r'v+\|e+', t), (qui, t); assert v.nb(f'.e-fil .rayon:has({DES_EXEMPLES})') == 1, (qui, t)
        p.evaluate("() => document.querySelector('.e-fil .modeles').scrollIntoView({block:'start'})"); v.photo('premier-jour-' + (qui or 'visiteur')); v.quitter()


PARTIES = [cahier, recherche, redemarrage, sans_reseau, avis, comparer_et_ecrire, chez_un_exemple, premier_jour]


def jouer(lot):
    lot.s.exemples()
    for f in PARTIES: f(lot)
