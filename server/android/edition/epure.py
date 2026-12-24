"""Retire de la feuille de style de base les règles des rubriques qui n'existent plus."""
import re


def blocs(css):
    """Découpe en règles de premier niveau : (sélecteur ou @règle, corps ou None)."""
    out, i, n = [], 0, len(css)
    while i < n:
        m = re.match(r'\s+|/\*.*?\*/', css[i:], re.S)
        if m:
            i += m.end()
            continue
        k = i
        while k < n and css[k] not in '{;':
            k += 1
        if k >= n:
            break
        if css[k] == ';':
            out.append((css[i:k].strip(), None))
            i = k + 1
            continue
        profondeur, j = 1, k + 1
        while profondeur:
            c = css[j]
            if c in '"\'':
                j = css.index(c, j + 1)
            profondeur += (c == '{') - (c == '}')
            j += 1
        out.append((css[i:k].strip(), css[k + 1:j - 1]))
        i = j
    return out


def selecteurs(s):
    out, niveau, debut = [], 0, 0
    for i, c in enumerate(s):
        niveau += (c in '([') - (c in ')]')
        if c == ',' and not niveau:
            out.append(s[debut:i].strip())
            debut = i + 1
    return out + [s[debut:].strip()]


def epurer(css, code):
    """Garde un sélecteur si toutes ses classes et tous ses identifiants existent encore dans le code de la page."""
    mots = set(re.findall(r'[A-Za-z][\w-]*', code))
    # Noms composés à l'exécution, comme `q-${theme}` : le préfixe est écrit, la fin est un mot du code.
    prefixes = {p for p in re.findall(r'([A-Za-z][\w-]*-)\$\{', code)} | {p for p in re.findall(r"([A-Za-z][\w-]*-)['\"]\s*\+", code)}

    def vivant(nom):
        return nom in mots or any(nom.startswith(p) and (nom[len(p):] in mots or nom[len(p):].isdigit()) for p in prefixes)

    def garder(x):
        noms = re.findall(r'[.#]([A-Za-z_][\w-]*)', re.sub(r'\[[^\]]*\]', '', x))
        return all(vivant(n) for n in noms)

    def tri(texte):
        out = []
        for s, corps in blocs(texte):
            if corps is None:
                out.append(s + ';')
            elif s.startswith(('@media', '@supports')):
                dedans = tri(corps)
                if dedans:
                    out.append(s + '{' + dedans + '}')
            elif s.startswith('@'):
                out.append(s + '{' + corps + '}')
            else:
                l = [x for x in selecteurs(s) if garder(x)]
                if l:
                    out.append(','.join(l) + '{' + corps + '}')
        return '\n'.join(out)

    return tri(css)
