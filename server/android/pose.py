"""Outils communs aux installeurs : poser un module dans la coque, une seule fois et sans rien d'extérieur."""
MARQUE = '/*@@MODULES@@*/'
ESPACE_SVG = 'http://www.w3.org/2000/svg'
BANNIS = ('eval(', 'new Function', 'document.write', 'http://', 'https://', ' style="')


def once(texte, avant, apres):
    assert texte.count(avant) == 1, (texte.count(avant), avant[:120])
    return texte.replace(avant, apres)


def propre(code, *permis):
    """Aucune adresse, aucun style en ligne : la politique de sécurité de la page les refuserait."""
    nu = code.replace(ESPACE_SVG, '')
    for p in permis:
        nu = once(nu, p, '')
    for banni in BANNIS:
        assert banni not in nu, banni
    return code


def module(app, code, *permis):
    """Ajoute un module à la coque, après ceux déjà posés."""
    return once(app, MARQUE, propre(code, *permis) + '\n' + MARQUE)


def fonction(texte, nom, neuve):
    """Remplace une fonction de premier niveau (son en-tête commence une ligne) par une nouvelle, ou la retire."""
    a = texte.index(f'\nfunction {nom}(') + 1
    b = min(x for x in (texte.find('\n' + m, a) for m in ('function ', 'async function ', 'const ', 'let ')) if x > 0)
    return texte[:a] + neuve + texte[b:].lstrip('\n') if not neuve else texte[:a] + neuve + texte[b:]
