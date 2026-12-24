"""Ajoute le mushaf Warsh page par page à l'édition. Aucune image n'est embarquée : l'application télécharge les livrets demandés, ou lit ceux qu'on lui donne.
Usage : python3 server/android/mushaf/install.py <racine des sources extraites>
À lancer après kamil/install.py et avant build.cjs."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
# Le seul site, et les seuls fichiers, que la page du mushaf peut demander (voir publier.py).
HOTE, CHEMIN = 'bayeousmane1.github.io', '/turath-mushaf-warsh/'


def once(text, old, new):
    assert text.count(old) == 1, (text.count(old), old)
    return text.replace(old, new)


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    code = lire('livret.js') + '\n' + lire('ligne.js') + '\n' + lire('ui.js')
    for banni in ('eval(', 'new Function', 'document.write', 'http://', 'https://', ' style="'):
        assert banni not in code, banni
    code = once(code, '@@SITE@@', 'https://' + HOTE + CHEMIN)
    code = once(code, '/*@@CATALOGUE@@*/null', json.dumps(json.loads(lire('catalogue.json')), ensure_ascii=False, separators=(',', ':')))
    s = once(s, "main.innerHTML=p==='kamil'?Kamil.page():", "main.innerHTML=p==='mushaf'?Mushaf.page():p==='kamil'?Kamil.page():")
    s = once(s, 'Kamil.mount(p,id);', 'Kamil.mount(p,id);Mushaf.mount(p,id);')
    s = once(s, "(live||page==='kamil'?'quran/live-intelligent':page)", "(live||page==='kamil'?'quran/live-intelligent':page==='mushaf'?'quran':page)")
    s = once(s, "const extra=[['kamil',", "const extra=[['mushaf','Mushaf Warsh'],['kamil',")
    s = once(s, "href:'#quran',open:['quran'],", "href:'#quran',open:['quran','mushaf'],")  # le mode familial garde la page du mushaf avec le Coran
    s = once(s, "home:'home',kamil:'kamil',", "home:'home',mushaf:'library',kamil:'kamil',")
    return once(s, '\nfunction library(', '\n' + code + '\nfunction library(')


def quran(s):
    s = once(s, '<a href="#quran">Lire</a><a href="#quran/live">', '<a href="#quran">Lire</a><a href="#mushaf">Mushaf Warsh</a><a href="#quran/live">')
    return once(s, '<div class="q-actions-grid">', '<div class="q-actions-grid"><a href="#mushaf"><span>◫</span><strong>Mushaf Warsh</strong><small>La version imprimée, page par page</small></a>')


def activity(s):
    """Le site des livrets, puis le sélecteur de fichiers. WebView ne transmet que le premier type demandé, et une extension (« .zip ») n'en est pas un :
    les fichiers seraient grisés. Il ignore aussi le ClipData dans lequel Android rend plusieurs fichiers choisis d'un coup."""
    s = once(s, '(("verses.quran.foundation".equals(u.getHost())&&', f'''(("{HOTE}".equals(u.getHost())&&u.getQuery()==null&&u.getPath().matches("{CHEMIN}(catalogue\\\\.json|couvertures/toutes-[0-9a-f]{{8}}\\\\.bin|livrets/mushaf-warsh-[0-3][0-9]-[0-9a-f]{{8}}\\\\.zip)"))||("verses.quran.foundation".equals(u.getHost())&&''')
    s = once(s, 'startActivityForResult(params.createIntent(),PICK);', 'startActivityForResult(choix(params),PICK);')
    s = once(s, 'chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));', 'chooser.onReceiveValue(choisis(result,data));')
    return once(s, '@Override protected void onSaveInstanceState(', '''private static Intent choix(WebChromeClient.FileChooserParams p){
        java.util.LinkedHashSet<String> types=new java.util.LinkedHashSet<>();String large=null;boolean tout=false;
        String[] demande=p.getAcceptTypes();
        if(demande!=null)for(String groupe:demande)for(String x:groupe.split(",")){
            String t=x.trim().toLowerCase(java.util.Locale.ROOT);
            if(t.startsWith("."))t=android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(t.substring(1));
            if(t==null)tout=true;else if(t.endsWith("/*")){if(large==null)large=t;}else if(!t.isEmpty())types.add(t);
        }
        // Un ZIP ou un JSON reçu d'une messagerie porte souvent un autre type : la page contrôle elle-même le contenu.
        if(types.contains("application/zip"))java.util.Collections.addAll(types,"application/x-zip-compressed","application/x-zip","application/octet-stream");
        else for(String t:types)if(!t.startsWith("image/")&&!t.equals("application/pdf"))tout=true;
        Intent i=new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(large!=null?large:"*/*");
        if(large==null&&!tout&&!types.isEmpty())i.putExtra(Intent.EXTRA_MIME_TYPES,types.toArray(new String[0]));
        return i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
    }
    private static Uri[] choisis(int result,Intent data){
        android.content.ClipData c=result==RESULT_OK&&data!=null?data.getClipData():null;
        if(c==null||c.getItemCount()<2)return WebChromeClient.FileChooserParams.parseResult(result,data);
        java.util.ArrayList<Uri> l=new java.util.ArrayList<>();
        for(int i=0;i<c.getItemCount();i++)if(c.getItemAt(i).getUri()!=null)l.add(c.getItemAt(i).getUri());
        return l.toArray(new Uri[0]);
    }
    @Override protected void onSaveInstanceState(''')


def pont(s):
    """L'écran reste allumé pendant la lecture d'une page."""
    s = once(s, 'boolean ici=onPage();ecran(ici&&o.optBoolean("veille"),', 'boolean ici=onPage();ecran((ici||surPage())&&o.optBoolean("veille"),')
    return once(s, '    private boolean onPage(){', '''    private boolean surPage(){String u=web.getUrl();return u!=null&&u.startsWith(ORIGIN+"/assets/www/index.html#mushaf/");}
    private boolean onPage(){''')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom, change in {
        'app.js': app,
        'quran.js': quran,
        'MainActivity.java': activity,
        'template.html': lambda s: once(s, "connect-src 'self';", f"connect-src 'self' https://{HOTE}{CHEMIN};"),
        'KamilBridge.java': pont,
        'style.css': lambda s: s + '\n' + lire('mushaf.css'),
        'QURAN-SOURCES.md': lambda s: s + lire('SOURCES.md'),
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Mushaf Warsh reader (no page embedded).')


if __name__ == '__main__':
    main()
