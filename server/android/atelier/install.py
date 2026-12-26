"""Ajoute « L'atelier » à l'édition : l'espace de qui publie. Il envoie des enregistrements au dépôt des voix, reçoit ce que l'atelier en ligne en fait, et publie (docs/ATELIER.md).
Usage : python3 server/android/atelier/install.py <racine des sources extraites>
À lancer après oeuvres/ et qasaid/install.py, et avant build.cjs."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
# Le seul dépôt que la page peut écrire, et seulement avec la clé de la personne ; puis la page où elle crée cette clé, qui s'ouvre dans son navigateur.
HOTE, DEPOT = 'api.github.com', '/repos/bayeousmane1/turath-qasaid-audio'
NOUVELLE = 'https://github.com/settings/personal-access-tokens/new'
CHEMINS = '(releases(/[0-9]+)?|git/blobs(/[0-9a-f]{40})?|dispatches|contents/(catalogue|qasaid/[a-z0-9-]+)\\\\.json)'


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    code = '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in ('empreinte.js', 'coeur.js', 'depot.js', 'magasin.js', 'envoi.js', 'ui.js'))
    code = once(once(code, '@@DEPOT@@', f'https://{HOTE}{DEPOT}'), '@@NOUVELLE@@', NOUVELLE)
    return module(s, code, f'https://{HOTE}{DEPOT}', NOUVELLE)


def activity(s):
    """Lire et écrire dans ce dépôt : ses lots, ses morceaux, son catalogue et ses textes, et le signal qui réveille l'atelier. Rien d'autre chez GitHub."""
    return once(s, 'if(!local(u)){if("GET".equals(r.getMethod())&&', f'if(!local(u)){{if("https".equals(u.getScheme())&&"{HOTE}".equals(u.getHost())&&u.getPort()==-1&&u.getUserInfo()==null&&u.getPath()!=null'
                f'&&u.getPath().matches("{DEPOT}/{CHEMINS}")&&r.getMethod().matches("GET|POST|PATCH|DELETE|OPTIONS"))return null;if("GET".equals(r.getMethod())&&')


def politique(s):
    return once(s, 'https://bayeousmane1.github.io/turath-qasaid-audio-99/;', f'https://bayeousmane1.github.io/turath-qasaid-audio-99/ https://{HOTE}{DEPOT}/;')


def pont(s):
    """L'écran reste allumé pendant un envoi."""
    return once(s, 'private boolean surPage(){String u=web.getUrl();return u!=null&&(', 'private boolean surPage(){String u=web.getUrl();return u!=null&&(u.startsWith(ORIGIN+"/assets/www/index.html#atelier")||')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom, change in {
        'app.js': app,
        'MainActivity.java': activity,
        'template.html': politique,
        'KamilBridge.java': pont,
        'style.css': lambda s: s + '\n' + lire('atelier.css'),
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print("Installed Atelier.")


if __name__ == '__main__':
    main()
