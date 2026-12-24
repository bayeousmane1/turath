"""Ajoute le mushaf Warsh page par page à l'édition. Aucune image n'est embarquée : l'application lit les livrets ajoutés par l'utilisateur.
Usage : python3 server/android/mushaf/install.py <racine des sources extraites>
À lancer après kamil/install.py et avant build.cjs."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent


def once(text, old, new):
    assert text.count(old) == 1, (text.count(old), old)
    return text.replace(old, new)


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    code = lire('livret.js') + '\n' + lire('ui.js')
    for banni in ('eval(', 'new Function', 'document.write', 'http://', 'https://', ' style="'):
        assert banni not in code, banni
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
    """Plusieurs fichiers choisis d'un coup : le sélecteur d'Android les rend dans un ClipData que WebView ignore."""
    s = once(s, 'startActivityForResult(params.createIntent(),PICK);',
             'Intent choix=params.createIntent();if(params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)choix.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);startActivityForResult(choix,PICK);')
    s = once(s, 'chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));', 'chooser.onReceiveValue(choisis(result,data));')
    return once(s, '@Override protected void onSaveInstanceState(', '''private static Uri[] choisis(int result,Intent data){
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
        'KamilBridge.java': pont,
        'style.css': lambda s: s + '\n' + lire('mushaf.css'),
        'QURAN-SOURCES.md': lambda s: s + lire('SOURCES.md'),
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Mushaf Warsh reader (no page embedded).')


if __name__ == '__main__':
    main()
