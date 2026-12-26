"""Ajoute les « Heures de prière » à l'édition : calculées sur l'appareil pour la ville choisie, avec les rappels à l'heure exacte et le
widget de l'écran d'accueil. Le soleil est celui de soleil.js ; rien n'est téléchargé, aucune adresse n'est ajoutée, et le lieu ne quitte
pas le téléphone.
Usage : python3 server/android/priere/install.py <racine des sources extraites>
L'image res/drawable-nodpi/priere_apercu.webp (liste des widgets, Android 8 à 11) est une photo du vrai widget : kamil/essai/avis.py --priere --photos.
À lancer après calendrier/install.py et avant build.cjs."""
from pathlib import Path
import re
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402
JAVA = ('PrierePont.java', 'PriereRappel.java', 'PriereRegles.java', 'PriereVeille.java', 'PriereWidget.java')
SCRIPTS = ('soleil.js', 'conventions.js', 'coeur.js', 'decor.js', 'ciel.js', 'image.js', 'ui.js')
# L'aperçu du widget, dans la liste des widgets du téléphone : le même dessin, avec un jour d'exemple à Dakar.
EXEMPLE = {'priere_lieu': 'Dakar · 16 Rajab', 'priere_nom': 'Maghrib', 'priere_heure': '18:49', 'priere_reste': 'dans 1:12:04',
           'priere_nom0': 'Fajr', 'priere_nom1': 'Dhuhr', 'priere_nom2': 'Asr', 'priere_nom3': 'Maghrib', 'priere_nom4': 'Isha',
           'priere_heure0': '06:16', 'priere_heure1': '13:12', 'priere_heure2': '16:24', 'priere_heure3': '18:49', 'priere_heure4': '20:01'}


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def app(s):
    assert "ajouter('calendrier'," in s, 'les heures de prière se posent après le calendrier'
    return module(s, '\n'.join(lire(n).split('\nif(typeof module===')[0] for n in SCRIPTS))


def activite(s):
    """Le pont vers les rappels et le widget. L'un ou l'autre touché ouvre l'écran : au lancement par l'adresse ;
    application déjà ouverte, par onNewIntent (edition/native_edition.py)."""
    s = once(s, 'private CalendrierPont calendrier;', 'private CalendrierPont calendrier; private PrierePont priere;')
    s = once(s, 'calendrier=new CalendrierPont(this,web);calendrier.install();', 'calendrier=new CalendrierPont(this,web);calendrier.install();priere=new PrierePont(this,web);priere.install();')
    s, n = re.subn(r'CalendrierPont\.vise\(getIntent\(\),(DouasPont\.vise\(getIntent\(\),DolluPont\.vise\(getIntent\(\),KamilBridge\.vise\(getIntent\(\)\)\)\))\)',
                   r'PrierePont.vise(getIntent(),CalendrierPont.vise(getIntent(),\1))', s)
    assert n == 1, n
    s = once(s, 'if(calendrier!=null)calendrier.permission(req);', 'if(calendrier!=null)calendrier.permission(req);if(priere!=null)priere.permission(req);')
    s = once(s, 'super.onActivityResult(req,result,data);', 'super.onActivityResult(req,result,data);if(priere!=null&&priere.resultat(req,result,data))return;')
    return once(s, 'if(calendrier!=null)calendrier.close();', 'if(priere!=null)priere.close();if(calendrier!=null)calendrier.close();')


def agrandir(s):
    """Le même dessin, un tiers plus grand, pour un widget étiré en hauteur. La plus petite taille d'un nom long ne change pas."""
    return re.sub(r'(\w+)="(\d+)(dp|sp)"', lambda m: m[0] if m[1].endswith('MinTextSize') else f'{m[1]}="{round(int(m[2]) * 1.34)}{m[3]}"', s).replace('@layout/priere_rangee"', '@layout/priere_rangee_haut"')


def apercu(s, rangee):
    """Le dessin du widget, rempli d'un jour d'exemple : la liste des widgets d'Android le montre sans lancer l'application."""
    s = once(s, '<include layout="@layout/priere_rangee"/>', re.sub(r'^<\?xml.*?-->\n', '', rangee, flags=re.S).replace(' xmlns:android="http://schemas.android.com/apk/res/android"', '').strip())
    s = s.replace('<Chronometer ', '<TextView ').replace(' android:format="dans %s"', '')
    s = once(s, 'android:id="@+id/priere_case3"', 'android:background="@drawable/priere_ici"')
    for nom, texte in EXEMPLE.items():
        s = once(s, f'android:id="@+id/{nom}"', f'android:text="{texte}"')
    # Les couleurs que PriereWidget.java donne aux heures passées, et à la prochaine.
    for case, encre in {'Fajr': '9FB8AA', '06:16': '9FB8AA', 'Dhuhr': '9FB8AA', '13:12': '9FB8AA', 'Asr': '9FB8AA', '16:24': '9FB8AA', 'Maghrib': '06241B', '18:49': '06241B'}.items():
        avant, apres = s.rsplit(f'android:text="{case}"', 1)
        s = f'{avant}android:text="{case}"' + re.sub(r'android:textColor="#\w+"', f'android:textColor="#FF{encre}"', apres, count=1)
    return re.sub(r' android:id="@\+id/priere_\w+"', '', s)


def projet(s):
    """L'autorisation des alarmes exactes, les trois récepteurs, et les dessins du widget. PriereVeille est le seul qu'Android prévient
    quand le téléphone a redémarré et attend encore son code."""
    s = once(s, "'CalendrierPont.java',", "'CalendrierPont.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')
    s = once(s, '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>',
             '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>\n<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>')
    s = once(s, "shutil.copyfile(ROOT/'icon-192.png',draw/'turath_icon.png')", "shutil.copyfile(ROOT/'icon-192.png',draw/'turath_icon.png');shutil.copytree(ROOT/'priere-res',src/'res',dirs_exist_ok=True)")
    return once(s, '<receiver android:name=".CalendrierRappel"', '''<receiver android:name=".PriereRappel" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"/><action android:name="android.intent.action.TIME_SET"/><action android:name="android.intent.action.TIMEZONE_CHANGED"/><action android:name="android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"/></intent-filter></receiver>
<receiver android:name=".PriereVeille" android:exported="false" android:directBootAware="true"><intent-filter><action android:name="android.intent.action.LOCKED_BOOT_COMPLETED"/></intent-filter></receiver>
<receiver android:name=".PriereWidget" android:exported="false" android:label="@string/priere_widget_nom"><intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE"/></intent-filter><meta-data android:name="android.appwidget.provider" android:resource="@xml/priere_widget"/></receiver>
<receiver android:name=".CalendrierRappel"''')


def ressources(dossier):
    """Les dessins du widget, et son aperçu, prêts à être rangés dans res/."""
    shutil.copytree(HERE / 'res', dossier, dirs_exist_ok=True)
    grand, rangee = lire('res/layout/priere_widget.xml'), lire('res/layout/priere_rangee.xml')
    for nom, dessin in {'priere_widget_haut': agrandir(grand), 'priere_rangee_haut': agrandir(rangee), 'priere_widget_apercu': apercu(grand, rangee)}.items():
        (dossier / f'layout/{nom}.xml').write_text(dessin, encoding='utf-8')


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'PriereReglesTest.java'):
        shutil.copy(HERE / nom, root / nom)
    ressources(root / 'priere-res')
    for nom, change in {
        'app.js': app,
        'MainActivity.java': activite,
        'style.css': lambda s: s + '\n' + lire('priere.css'),
        'android-project.py': projet,
    }.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed Heures de prière (computed on the device, exact reminders, home screen widget, no address).')


if __name__ == '__main__':
    main()
