"""Pose les cartes à partager en image : un verset, un passage d'un livre, un vers d'une œuvre, une étape du Patrimoine.
Se pose après le lecteur du Coran, les livres, les œuvres, le Patrimoine et le Kamil (dont les cartes reprennent la police du Coran).
Usage : python3 server/android/cartes/install.py <racine des sources extraites>"""
from pathlib import Path
import re
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import module, once  # noqa: E402

MODULES = ('coeur.js', 'dessin.js', 'ui.js')
JAVA = ('CartesRegles.java', 'CartesPont.java', 'CartesImage.java')
lire = lambda nom: (ICI / nom).read_text(encoding='utf-8')
propre = lambda s: re.sub(r"\nif\(typeof module!=='undefined'\)module\.exports=\w+;", '', s)


def app(s):
    for attendu in ('const Livres=', 'const KamilQR=', 'const PATRIMOINE_DONNEES='):
        assert attendu in s, 'les cartes se posent après les livres, le Kamil et le Patrimoine'
    s = module(s, '\n'.join(propre(lire(n)) for n in MODULES))
    # Le Coran : le bouton d'envoi d'un verset ouvre la carte ; l'envoi du texte seul reste proposé dans la feuille.
    s = once(s, 'Quran.init({route,notice,present,partager});',
             'Quran.init({route,notice,present,partager,carte:(v,s,texte,titre)=>Cartes.ouvrir(Cartes.verset(v,s),{texte,titre})});')
    # Un livre de la personne : « En image » dans le menu d'un passage.
    s = once(s, "+bouton('envoyer','partager','Envoyer'):''}", "+bouton('envoyer','partager','Envoyer')+bouton('image','photo','En image'):''}")
    s = once(s, "async envoyer(){const t=partage(lecture.l[lecture.choisi]);fermer();await partager(t,lecture.f.titre)},",
             "async envoyer(){const t=partage(lecture.l[lecture.choisi]);fermer();await partager(t,lecture.f.titre)},\n"
             "    image(){const p=lecture.l[lecture.choisi],f=lecture.f;fermer();Cartes.ouvrir(Cartes.passage(p,f),{texte:partage(p),titre:f.titre})},")
    # Une œuvre : « En image » dans le menu d'un vers.
    s = once(s, "${bouton('envoyer','Envoyer') }", "${bouton('envoyer','Envoyer') }${bouton('image','En image') }")
    s = once(s, " case 'copier':case 'envoyer':{const s=x.f.vers[index].filter(Boolean).join('\\n');",
             " case 'image':{const v=x.f.vers[index],f=x.f;await fin();return Cartes.ouvrir(Cartes.vers(v,f,nom(f)),{texte:v.filter(Boolean).join('\\n'),titre:f.titre})}\n"
             " case 'copier':case 'envoyer':{const s=x.f.vers[index].filter(Boolean).join('\\n');")
    # Le Patrimoine : chaque étape d'une vie se partage, avec l'illustration du lieu (jamais de portrait).
    s = once(s, """${x.lieu?`<button type="button" class="pt-ou" data-pt="etape:${i}">""", """<div class="ca-rang">${x.lieu?`<button type="button" class="pt-ou" data-pt="etape:${i}">""")
    s = once(s, """:''}<i class="pt-fin" data-fin="${i}"></i></article>""",
             """:''}<button type="button" class="pt-ou" data-pt="image:${i}" aria-label="Partager cette étape en image">${icon('photo',17)} En image</button></div><i class="pt-fin" data-fin="${i}"></i></article>""")
    return once(s, "    etape(i){const m=ici();pas=P.voyage(m).findIndex(x=>x.i===Number(i));changerVolet(m,'lieux')},",
                "    etape(i){const m=ici();pas=P.voyage(m).findIndex(x=>x.i===Number(i));changerVolet(m,'lieux')},\n"
                "    image(i){const m=ici();Cartes.ouvrir(Cartes.etape(m,m.etapes[Number(i)],image(m.scene)))},")


def coran(s):
    return once(s, "a==='partager'&&v)ctx.partager(envoi(v),'Coran '+v.key);else if(a==='bookmark'",
                "a==='partager'&&v)(ctx.carte?ctx.carte(v,sur(v),envoi(v),'Coran '+v.key):ctx.partager(envoi(v),'Coran '+v.key));else if(a==='bookmark'")


def activite(s):
    s = once(s, 'private KamilBridge kamil;', 'private KamilBridge kamil; private CartesPont cartes;')
    s = once(s, 'kamil=new KamilBridge(this,web);kamil.install();', 'kamil=new KamilBridge(this,web);kamil.install();cartes=new CartesPont(this,web);cartes.install();')
    return once(s, 'if(kamil!=null)kamil.close();', 'if(cartes!=null)cartes.close();if(kamil!=null)kamil.close();')


def projet(s):
    s = once(s, '<service android:name=".NativeAudioService"', '''<provider android:name=".CartesImage" android:authorities="${applicationId}.cartes" android:exported="false" android:grantUriPermissions="true"/>
<service android:name=".NativeAudioService"''')
    return once(s, "'KamilRecepteur.java',", "'KamilRecepteur.java'," + ','.join(f"'{n}'" for n in JAVA) + ',')


def main():
    racine = Path(sys.argv[1]).resolve()
    for nom in (*JAVA, 'CartesReglesTest.java'):
        (racine / nom).write_text(lire(nom), encoding='utf-8')
    for nom, change in {'app.js': app, 'quran.js': coran, 'MainActivity.java': activite, 'android-project.py': projet,
                        'style.css': lambda s: s + '\n' + lire('cartes.css')}.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Cartes à partager posées.')


if __name__ == '__main__':
    main()
