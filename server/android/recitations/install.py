"""Ajoute « Récitations pour tous » à l'édition : l'espace où l'administrateur donne les enregistrements d'un récitant, écoute les coupes douteuses et publie (docs/RECITANTS.md).
Usage : python3 server/android/recitations/install.py <racine des sources extraites>
À lancer après recitants/ (la liste des voix) et atelier/ (la clé, l'envoi par morceaux), et avant build.cjs."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402

# Le dépôt des récitations, que la page n'écrit qu'avec la clé de la personne ; puis la page où elle règle cette clé, qui s'ouvre dans son navigateur.
HOTE, VOIX, DEPOT = 'api.github.com', '/repos/bayeousmane1/turath-qasaid-audio/', '/repos/bayeousmane1/turath-coran-audio'
CLES = 'https://github.com/settings/personal-access-tokens'
CHEMINS = '(releases(/[0-9]+)?|git/blobs(/[0-9a-f]{40})?|dispatches|contents/machine\\\\.json)'


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    code = '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('coeur.js', 'envoi.js', 'ui.js'))
    code = once(once(code, '@@CORAN@@', f'https://{HOTE}{DEPOT}'), '@@CLES@@', CLES)
    return once(module(s, code, f'https://{HOTE}{DEPOT}', CLES), 'Quran.init({voix:RecitantsFeuille,', 'Quran.init({publier:Recitations.porte,voix:RecitantsFeuille,')


def coran(s):
    """La page des récitants mène à cet espace."""
    s = once(s, '<section class="q-panel rc-page" id="q-voix-en-ligne"></section>', '${ctx.publier(true)}<section class="q-panel rc-page" id="q-voix-en-ligne"></section>')
    return once(s, '<button class="q-primary" type="submit">Ajouter</button></form></details></section>`)}', '<button class="q-primary" type="submit">Ajouter</button></form></details></section>${ctx.publier(false)}`)}')


def activity(s):
    """Ses lots, ses morceaux, l'état du dépôt et le signal qui réveille l'atelier : les demandes que l'atelier fait déjà au dépôt des voix."""
    a = s.index(f'u.getPath().matches("{VOIX}')
    b = s.index('")', a) + 2
    return once(s, s[a:b], f'({s[a:b]}||u.getPath().matches("{DEPOT}/{CHEMINS}"))')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom, change in {
        'app.js': app,
        'quran.js': coran,
        'MainActivity.java': activity,
        'template.html': lambda s: once(s, f'https://{HOTE}{VOIX};', f'https://{HOTE}{VOIX} https://{HOTE}{DEPOT}/;'),
        'KamilBridge.java': lambda s: once(s, 'u.startsWith(ORIGIN+"/assets/www/index.html#atelier")||', 'u.startsWith(ORIGIN+"/assets/www/index.html#atelier")||u.startsWith(ORIGIN+"/assets/www/index.html#recitations")||'),
        'style.css': lambda s: s + '\n' + lire('recitations.css'),
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Récitations.')


if __name__ == '__main__':
    main()
