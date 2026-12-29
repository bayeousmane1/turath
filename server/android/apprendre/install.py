"""Ajoute l'Apprentissage à l'édition : écoute de la récitation, mémoire, textes Hafs et Warsh, écrans.
Usage : python3 server/android/apprendre/install.py <racine des sources extraites>
À lancer après edition, kamil et mushaf (textes et police du Coran), avant build.cjs."""
from pathlib import Path
import json
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once  # noqa: E402

MODULES = ('oreille.js', 'reperage.js', 'memoire.js', 'textes.js', 'seance.js', 'ui.js')
# Les seules adresses de la rubrique : l'écoute des récitants, verset par verset.
HAFS = 'https://verses.quran.foundation/'
WARSH = 'https://everyayah.com/data/warsh/'
VOIX_HAFS = 'Alafasy/mp3|AbdulBaset/(Mujawwad|Murattal)/mp3|Minshawi/Murattal/mp3|Sudais/mp3|Shatri/mp3|Rifai/mp3|Shuraym/mp3'
VOIX_WARSH = 'warsh_ibrahim_aldosary_128kbps|warsh_yassin_al_jazaery_64kbps|warsh_Abdul_Basit_128kbps'
ESPACE = ("ajouter('apprendre',{nom:'Apprentissage',onglet:'quran',page:Apprendre.page,mount:Apprendre.mount,avant:Apprendre.avant,"
          "cherche:Apprendre.cherche,garde:Apprendre.garde,accueil:Apprendre.accueil});")


def app(s):
    coupes = json.loads((HERE / 'coupes.json').read_text(encoding='utf-8'))
    assert len(coupes) == 114 and sum(map(sum, coupes)) == 77427
    donnees = 'const APPRENDRE_COUPES=' + json.dumps(coupes, separators=(',', ':')) + ';'
    return module(s, '\n'.join([donnees, *((HERE / n).read_text(encoding='utf-8') for n in MODULES), ESPACE]), HAFS, WARSH)


def voix(s):
    """Le micro : l'accord au premier appui ; et pour l'Apprentissage, un découpage aux respirations, l'heure de chaque fenêtre et de chaque mot."""
    # Le premier appui : Android demande l'accord, et l'écoute part d'elle-même au oui (voir MicroAccord).
    s = once(s, 'if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){activity.requestPermissions('
                'new String[]{Manifest.permission.RECORD_AUDIO},62);send(reply,"error","Autorise le microphone, puis appuie de nouveau sur Démarrer.",false);return;}',
             'final boolean suivi=obj.optBoolean("suivi",false);'
             'if(!accord.donne()){accord.demander(()->{if(onLive())ouvrir(reply,suivi);else send(reply,"end","",false);},m->send(reply,"error",m,false));return;}')
    s = once(s, 'if(session!=null){send(reply,"error","Une session est déjà active.",false);return;}', 'ouvrir(reply,suivi);')
    s = once(s, 'session=new Session(reply);web.setKeepScreenOn(true);session.start();', '')
    s = once(s, 'if("stop".equals(action)){stop();return;}', 'if("stop".equals(action)){accord.oublier();stop();return;}')
    s = once(s, 'if("finish".equals(action)){', 'if("finish".equals(action)){accord.oublier();')
    s = once(s, 'public NativeQuranVoice(Activity a,WebView w){activity=a;web=w;}',
             'private final MicroAccord accord;\n    public NativeQuranVoice(Activity a,WebView w){activity=a;web=w;accord=new MicroAccord(a);}\n'
             '    void permission(int req){accord.permission(req);}\n'
             '    private void ouvrir(JavaScriptReplyProxy reply,boolean suivi){\n'
             '        if(session!=null){send(reply,"error","Une session est déjà active.",false);return;}\n'
             '        session=new Session(reply,suivi);web.setKeepScreenOn(true);session.start();\n    }')
    s = once(s, 'Session(JavaScriptReplyProxy r){reply=r;}', 'final boolean suivi; Session(JavaScriptReplyProxy r,boolean s){reply=r;suivi=s;}')
    s = once(s, 'AudioWindow window=new AudioWindow();', 'AudioWindow window=new AudioWindow();if(suivi)window=new SuiviWindow();')
    s = once(s, 'if(running.get())reportResult(this,text,chunk,android.os.SystemClock.elapsedRealtime()-t0);',
             'if(running.get())reportResult(this,text,chunk,android.os.SystemClock.elapsedRealtime()-t0,suivi&&chunk.fin?temps(result,text):null);')
    s = once(s, 'private void reportResult(Session s,String text,AudioWindow.Chunk chunk,long decodeMs){',
             'private void reportResult(Session s,String text,AudioWindow.Chunk chunk,long decodeMs,float[] temps){')
    s = once(s, 'obj.put("decodeMs",decodeMs);',
             'obj.put("decodeMs",decodeMs);if(chunk.finMs>=0)obj.put("finMs",chunk.finMs);'
             'if(temps!=null){org.json.JSONArray a=new org.json.JSONArray();for(float t:temps)a.put(Math.round(t*100)/100.0);obj.put("temps",a);}')
    return once(s, '    private Object recognizer()throws Exception{', '''    /** L'heure du début de chaque mot dans la fenêtre, ou rien si le moteur ne la donne pas. */
    private static float[] temps(Object result,String text){
        try{String[] tok=(String[])noarg(result,"getTokens");float[] ts=(float[])noarg(result,"getTimestamps");
            if(tok==null||ts==null||tok.length!=ts.length)return null;
            float[] out=new float[tok.length];int n=0;boolean dans=false;
            for(int i=0;i<tok.length;i++){String t=tok[i];if(t==null||t.replace('▁',' ').trim().isEmpty()){dans=false;continue;}if(t.charAt(0)=='▁')dans=false;if(!dans){out[n++]=ts[i];dans=true;}}
            return n>0&&n==text.split(" +").length?java.util.Arrays.copyOf(out,n):null;
        }catch(Exception|LinkageError e){return null;}
    }
    private Object recognizer()throws Exception{''')


def fenetre(s):
    s = once(s, 'public final class AudioWindow {', 'public class AudioWindow {')
    return once(s, 'public final String boundary; Chunk(', 'public final String boundary; public long finMs=-1; Chunk(')


def activite(s):
    """La réponse à la question du micro ; et les récitants de l'Apprentissage : sept voix en Hafs, trois en Warsh, un fichier par verset et rien d'autre."""
    avant = '("verses.quran.foundation".equals(u.getHost())&&u.getPath().matches("/(Alafasy/mp3|AbdulBaset/Mujawwad/mp3)/[0-9]{6}\\\\.mp3"))'
    s = once(s, 'super.onRequestPermissionsResult(req,names,grants);', 'super.onRequestPermissionsResult(req,names,grants);if(quranVoice!=null)quranVoice.permission(req);')
    return once(s, avant, f'("verses.quran.foundation".equals(u.getHost())&&u.getQuery()==null&&u.getPath().matches("/({VOIX_HAFS})/[0-9]{{6}}\\\\.mp3"))'
                f'||("everyayah.com".equals(u.getHost())&&u.getQuery()==null&&u.getPath().matches("/data/warsh/({VOIX_WARSH})/[0-9]{{6}}\\\\.mp3"))')


def main():
    root = Path(sys.argv[1]).resolve()
    assert (root / 'dist/kamil/site/t/w01.txt').is_file(), 'Le Khatm Kamil (textes du Coran) doit être posé avant.'
    for nom in ('SuiviWindow.java', 'SuiviWindowTest.java', 'MicroAccord.java'):
        shutil.copyfile(HERE / nom, root / nom)
    for nom, change in {
        'app.js': app,
        'NativeQuranVoice.java': voix,
        'AudioWindow.java': fenetre,
        'MainActivity.java': activite,
        'android-project.py': lambda s: once(s, "'AudioWindow.java',", "'AudioWindow.java','SuiviWindow.java','MicroAccord.java',"),
        'template.html': lambda s: once(s, f"media-src 'self' blob: {HAFS[:-1]};", f"media-src 'self' blob: {HAFS[:-1]} {WARSH};"),
        'style.css': lambda s: s + (HERE / 'apprendre.css').read_text(encoding='utf-8'),
        'QURAN-SOURCES.md': lambda s: s + (HERE / 'SOURCES.md').read_text(encoding='utf-8'),
    }.items():
        p = root / nom
        p.write_text(change(p.read_text(encoding='utf-8')), encoding='utf-8')
    print('Apprentissage : écoute, mémoire, textes Hafs et Warsh, écrans, micro aux respirations.')


if __name__ == '__main__':
    main()
