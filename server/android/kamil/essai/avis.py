#!/usr/bin/env python3
"""Les notifications du Khatm Kamil, les rappels du Dollu, du carnet de douas et du calendrier, les heures de prière et leur widget, l'écoute écran éteint
(qaṣâ’id, Écoute & Trajet), les fichiers enregistrés par la page et ceux que l'on partage vers l'application, le catalogue des wirds, l'accord du micro, l'écran de Tawfeex, exécutés sur Android 15 : les vrais
fichiers Java de l'application, et les vrais dessins du widget. Le Kamil et le catalogue y parlent à des serveurs d'essai ; le reste ne quitte pas l'appareil.

Android tourne ici dans une machine Java (Robolectric). Il faut Java 17, Maven, Node, et l'outil aapt2 pour les dessins du widget : celui du SDK Android
(ANDROID_HOME), ou celui d'Ubuntu (apt-get install aapt android-framework-res). Le premier passage télécharge environ 400 Mo.
Usage : python3 avis.py [port] [--priere] [--photos=<dossier>]
        --priere : seulement les heures de prière ; --photos : y enregistre les images du widget.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ICI = Path(__file__).resolve().parent
KAMIL = ICI.parent
DOLLU = KAMIL.parent / 'dollu'
QASAID = KAMIL.parent / 'qasaid'
ECOUTE = KAMIL.parent / 'ecoute'
DOUAS = KAMIL.parent / 'douas'
CALENDRIER = KAMIL.parent / 'calendrier'
PRIERE = KAMIL.parent / 'priere'
QIBLA = KAMIL.parent / 'qibla'
EDITION = KAMIL.parent / 'edition'
STUDIO = KAMIL.parent / 'studio'
WIRD = KAMIL.parent / 'wird'
APPRENDRE = KAMIL.parent / 'apprendre'
ARGS = [x for x in sys.argv[1:] if not x.startswith('--')]
PORT = int(ARGS[0]) if ARGS else 8931
SEULE = '--priere' in sys.argv
PHOTOS = next((x.split('=', 1)[1] for x in sys.argv if x.startswith('--photos=')), None)
# Android 15 en deux exemplaires : l'original pour compiler, et celui que Robolectric sait exécuter.
ANDROID = {'api': 'org.robolectric:android-all:15-robolectric-12650502', 'moteur': 'org.robolectric:android-all-instrumented:15-robolectric-12650502-i7'}
POM = '''<project xmlns="http://maven.apache.org/POM/4.0.0"><modelVersion>4.0.0</modelVersion><groupId>essai</groupId><artifactId>avis</artifactId><version>1</version>
<dependencies><dependency><groupId>org.robolectric</groupId><artifactId>robolectric</artifactId><version>4.14.1</version><exclusions>
<exclusion><groupId>androidx.test</groupId><artifactId>*</artifactId></exclusion><exclusion><groupId>androidx.test.espresso</groupId><artifactId>*</artifactId></exclusion></exclusions></dependency>
<dependency><groupId>junit</groupId><artifactId>junit</artifactId><version>4.13.2</version></dependency></dependencies></project>'''
# De l'application, ces essais n'ont besoin que du nom de l'activité ; de WebView, que de ses messages, gardés ici pour être joués.
FAUX = {
    'org.turath.app.MainActivity': 'public class MainActivity extends android.app.Activity{}',
    'androidx.webkit.JavaScriptReplyProxy': 'public abstract class JavaScriptReplyProxy{public abstract void postMessage(String m);}',
    'androidx.webkit.WebMessageCompat': 'public class WebMessageCompat{private final String s;public WebMessageCompat(String s){this.s=s;}public String getData(){return s;}}',
    # Tawfeex : la page vient des fichiers de l'application, que ces essais n'ouvrent pas.
    'androidx.webkit.WebViewAssetLoader': '''public final class WebViewAssetLoader{public interface PathHandler{}
public static final class AssetsPathHandler implements PathHandler{public AssetsPathHandler(android.content.Context c){}}
public static final class Builder{public Builder setDomain(String d){return this;}public Builder addPathHandler(String p,PathHandler h){return this;}public WebViewAssetLoader build(){return new WebViewAssetLoader();}}
public android.webkit.WebResourceResponse shouldInterceptRequest(android.net.Uri u){return null;}}''',
    'androidx.webkit.WebViewFeature': 'public class WebViewFeature{public static final String WEB_MESSAGE_LISTENER="";public static boolean isFeatureSupported(String s){return true;}}',
    'androidx.webkit.WebViewCompat': '''public class WebViewCompat{public static WebMessageListener recu;
public interface WebMessageListener{void onPostMessage(android.webkit.WebView v,WebMessageCompat m,android.net.Uri o,boolean cadre,JavaScriptReplyProxy r);}
public static void addWebMessageListener(android.webkit.WebView v,String n,java.util.Set<String> o,WebMessageListener l){recu=l;}}''',
}
# Robolectric attend quelques types d'androidx.test, publiés dans un format que Maven ne lit pas. Aucun ne sert ici : leur forme suffit.
L, I, P = 'androidx.test.runner.lifecycle.', 'androidx.test.runner.intent.', 'androidx.test.internal.'
def registre(nom, type_):
    return f'public final class {nom}{{private static {type_} m;public static {type_} getInstance(){{return m;}}public static void registerInstance({type_} x){{m=x;}}}}'
FAUX.update({
    L + 'Stage': 'public enum Stage{PRE_ON_CREATE,CREATED,STARTED,RESUMED,PAUSED,STOPPED,RESTARTED,DESTROYED}',
    L + 'ApplicationStage': 'public enum ApplicationStage{PRE_ON_CREATE,CREATED}',
    L + 'ActivityLifecycleMonitor': 'public interface ActivityLifecycleMonitor{Stage getLifecycleStageOf(android.app.Activity a);}',
    L + 'ActivityLifecycleMonitorRegistry': registre('ActivityLifecycleMonitorRegistry', 'ActivityLifecycleMonitor'),
    L + 'ApplicationLifecycleMonitor': 'public interface ApplicationLifecycleMonitor{}',
    L + 'ApplicationLifecycleMonitorRegistry': registre('ApplicationLifecycleMonitorRegistry', 'ApplicationLifecycleMonitor'),
    I + 'IntentStubber': 'public interface IntentStubber{android.app.Instrumentation.ActivityResult getActivityResultForIntent(android.content.Intent i);}',
    I + 'IntentStubberRegistry': 'public final class IntentStubberRegistry{public static boolean isLoaded(){return false;}public static IntentStubber getInstance(){return null;}}',
    I + 'IntentMonitor': 'public interface IntentMonitor{}',
    I + 'IntentMonitorRegistry': registre('IntentMonitorRegistry', 'IntentMonitor'),
    'androidx.test.platform.app.InstrumentationRegistry': 'public final class InstrumentationRegistry{private static android.app.Instrumentation i;public static android.app.Instrumentation getInstrumentation(){return i;}public static void registerInstance(android.app.Instrumentation x,android.os.Bundle b){i=x;}}',
    'androidx.test.platform.ui.UiController': 'public interface UiController{}',
    'androidx.test.platform.ui.InjectEventSecurityException': 'public final class InjectEventSecurityException extends Exception{}',
    P + 'runner.lifecycle.ActivityLifecycleMonitorImpl': f'public final class ActivityLifecycleMonitorImpl implements {L}ActivityLifecycleMonitor{{private final java.util.Map<android.app.Activity,{L}Stage> m=new java.util.WeakHashMap<>();public {L}Stage getLifecycleStageOf(android.app.Activity a){{return m.get(a);}}public void signalLifecycleChange({L}Stage s,android.app.Activity a){{m.put(a,s);}}}}',
    P + 'runner.lifecycle.ApplicationLifecycleMonitorImpl': f'public final class ApplicationLifecycleMonitorImpl implements {L}ApplicationLifecycleMonitor{{public void signalLifecycleChange(android.app.Application a,{L}ApplicationStage s){{}}}}',
    P + 'runner.intent.IntentMonitorImpl': f'public final class IntentMonitorImpl implements {I}IntentMonitor{{public void signalIntent(android.content.Intent i){{}}}}',
    P + 'platform.util.TestOutputEmitter': 'public final class TestOutputEmitter{public static void dumpThreadStates(String s){}}',
    P + 'platform.os.ControlledLooper': 'public interface ControlledLooper{}',
    P + 'platform.content.PermissionGranter': 'public interface PermissionGranter{}',
    P + 'platform.app.ActivityInvoker': 'public interface ActivityInvoker{}',
    P + 'platform.ThreadChecker': 'public interface ThreadChecker{}',
    'androidx.test.espresso.IdlingResource': 'public interface IdlingResource{interface ResourceCallback{void onTransitionToIdle();}String getName();boolean isIdleNow();void registerIdleTransitionCallback(ResourceCallback c);}',
    'androidx.test.espresso.IdlingRegistry': 'public final class IdlingRegistry{private static final IdlingRegistry I=new IdlingRegistry();public static IdlingRegistry getInstance(){return I;}public java.util.Collection<IdlingResource> getResources(){return new java.util.ArrayList<>();}public java.util.Collection<android.os.Looper> getLoopers(){return new java.util.ArrayList<>();}}',
})


def lancer(*a, **k):
    return subprocess.run([str(x) for x in a], check=True, **k)


def maven(d, *a):
    """Maven Central refuse parfois les machines partagées (429) : on commence par son miroir officiel, puis on alterne."""
    miroir = d / 'miroir.xml'
    miroir.write_text('<settings><mirrors><mirror><id>central</id><mirrorOf>central</mirrorOf>'
                      '<url>https://maven-central.storage-download.googleapis.com/maven2/</url></mirror></mirrors></settings>', encoding='utf-8')
    for essai in range(4):
        try:
            return lancer('mvn', '-q', '-B', *([] if essai % 2 else ['-s', miroir]), *a, cwd=d, timeout=300)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            if essai == 3:
                raise
            time.sleep(5 + 10 * essai)


def outil_ressources():
    """aapt2 et les ressources d'Android : ceux du SDK s'il est là, sinon ceux d'Ubuntu."""
    sdk = Path(os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT') or '/nulle/part')
    def rang(f):
        return [int(x) for x in re.findall(r'\d+', f.parent.name)]
    outils = sorted((f for f in sdk.glob('build-tools/*/aapt2') if re.fullmatch(r'[\d.]+', f.parent.name)), key=rang)
    cadres = sorted((f for f in sdk.glob('platforms/android-*/android.jar') if re.fullmatch(r'android-\d+', f.parent.name)), key=rang)
    if outils and cadres:
        return outils[-1], cadres[-1]
    ubuntu, cadre = shutil.which('aapt2'), Path('/usr/share/android-framework-res/framework-res.apk')
    if ubuntu and cadre.is_file():
        return ubuntu, cadre
    sys.exit('aapt2 est introuvable : installer le SDK Android, ou « apt-get install aapt android-framework-res ».')


def widget(d, src):
    """Compile les vrais dessins du widget et le vrai bout de manifeste, comme le fera l'application : R.java, et de quoi les lire pendant l'essai."""
    sys.path.insert(0, str(PRIERE))
    from importlib import util
    spec = util.spec_from_file_location('priere_install', PRIERE / 'install.py')
    pose = util.module_from_spec(spec)
    spec.loader.exec_module(pose)
    dossier = d / 'widget'
    (dossier / 'assets').mkdir(parents=True)
    pose.ressources(dossier / 'res')
    ancres = ("'CalendrierPont.java',", '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>',
              "shutil.copyfile(ROOT/'icon-192.png',draw/'turath_icon.png')", '<receiver android:name=".CalendrierRappel"')
    projet = pose.projet('\n'.join(ancres))
    droits = '\n'.join(re.findall(r'<uses-permission [^>]*/>', projet)) + '<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>'
    recepteurs = '\n'.join(re.findall(r'<receiver android:name="\.Priere\w+".*?</receiver>', projet, re.S))
    assert recepteurs.count('<receiver ') == 3, recepteurs
    manifeste = dossier / 'AndroidManifest.xml'
    manifeste.write_text('<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="org.turath.app"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/>'
                         f'{droits}<application android:label="TURÂTH"><activity android:name=".MainActivity" android:exported="true"/>{recepteurs}</application></manifest>', encoding='utf-8')
    aapt2, cadre = outil_ressources()
    lancer(aapt2, 'compile', '--dir', dossier / 'res', '-o', dossier / 'res.zip')
    lancer(aapt2, 'link', '-I', cadre, '--manifest', manifeste, '-o', dossier / 'res.apk', '--java', src, '--auto-add-overlay', dossier / 'res.zip')
    reglage = dossier / 'classes/com/android/tools/test_config.properties'
    reglage.parent.mkdir(parents=True)
    reglage.write_text(f'android_resource_apk={dossier / "res.apk"}\nandroid_merged_manifest={manifeste}\nandroid_merged_assets={dossier / "assets"}\nandroid_custom_package=org.turath.app\n')
    return dossier / 'classes'


def main():
    t0 = time.time()
    with tempfile.TemporaryDirectory(prefix='kamil-avis-') as d:
        d = Path(d)
        src, classes = d / 'src', d / 'classes'
        for x in (src, classes):
            x.mkdir()
        (d / 'pom.xml').write_text(POM, encoding='utf-8')
        maven(d, 'dependency:build-classpath', f'-Dmdep.outputFile={d}/cp.txt')
        for nom, artefact in ANDROID.items():
            maven(d, 'dependency:get', f'-Dartifact={artefact}', '-Dtransitive=false')
            maven(d, 'dependency:copy', f'-Dartifact={artefact}', f'-DoutputDirectory={d / nom}')
        jar = next((d / 'api').glob('*.jar'))
        cp = (d / 'cp.txt').read_text().strip()
        for nom, corps in FAUX.items():
            f = src / (nom.replace('.', '/') + '.java')
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(f'package {nom.rsplit(".", 1)[0]};\n{corps}\n', encoding='utf-8')
        app = src / 'org/turath/app'
        for f in [*KAMIL.glob('Kamil*.java'), *(DOLLU / n for n in ('DolluRegles.java', 'DolluRappel.java', 'DolluPont.java')),
                  *(QASAID / n for n in ('QasaidRegles.java', 'QasaidPont.java', 'QasaidService.java')),
                  *(ECOUTE / n for n in ('EcouteRegles.java', 'EcoutePont.java', 'EcouteService.java')),
                  *(DOUAS / n for n in ('DouasRegles.java', 'DouasPont.java', 'DouasRappel.java')),
                  *(CALENDRIER / n for n in ('CalendrierRegles.java', 'CalendrierPont.java', 'CalendrierRappel.java')),
                  *(PRIERE / n for n in ('PriereRegles.java', 'PrierePont.java', 'PriereRappel.java', 'PriereVeille.java', 'PriereWidget.java')), QIBLA / 'QiblaSensors.java', EDITION / 'ReaderExport.java', EDITION / 'MoteurRegles.java', EDITION / 'MoteurPanneau.java', WIRD / 'WirdCatalogue.java',
                  *(STUDIO / n for n in ('StudioRegles.java', 'StudioPont.java', 'StudioRecevoir.java'))]:
            texte = f.read_text(encoding='utf-8')
            for marque, valeur in (('__URL__', f'http://127.0.0.1:{PORT}'), ('__CLE__', 'essai'), ('__PAGE__', f'http://127.0.0.1:{PORT}/')):
                texte = texte.replace(marque, valeur)
            (app / f.name).write_text(texte, encoding='utf-8')
        shutil.copy(ICI / 'KamilAvisTest.java', app)
        shutil.copy(DOLLU / 'essai/DolluRappelTest.java', app)
        shutil.copy(QASAID / 'QasaidServiceTest.java', app)
        shutil.copy(ECOUTE / 'EcouteServiceTest.java', app)
        shutil.copy(DOUAS / 'DouasRappelTest.java', app)
        shutil.copy(CALENDRIER / 'CalendrierRappelTest.java', app)
        shutil.copy(PRIERE / 'PriereRappelTest.java', app)
        dessins = widget(d, src)
        shutil.copy(EDITION / 'ReaderExportTest.java', app)
        shutil.copy(EDITION / 'MoteurPanneauTest.java', app)
        shutil.copy(STUDIO / 'StudioRecevoirTest.java', app)
        shutil.copy(WIRD / 'WirdCatalogueTest.java', app)
        shutil.copy(APPRENDRE / 'MicroAccord.java', app)
        shutil.copy(APPRENDRE / 'MicroAccordTest.java', app)
        shutil.copy(KAMIL.parent / 'CommunityActivity.java', app)
        shutil.copy(KAMIL.parent / 'CommunityActivityTest.java', app)
        chemin = os.pathsep.join([str(classes), cp, str(jar)])
        lancer('javac', '-encoding', 'UTF-8', '-nowarn', '-d', classes, '-cp', chemin, *src.rglob('*.java'))
        java = ['java', '--add-opens', 'java.base/java.io=ALL-UNNAMED', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Drobolectric.offline=true', f'-Drobolectric.dependency.dir={d / "moteur"}', *([f'-Dphotos={Path(PHOTOS).resolve()}'] if PHOTOS else [])]
        # Les heures de prière ont besoin des dessins du widget : une machine à part, en même temps que les autres.
        heures = subprocess.Popen([*java, '-cp', os.pathsep.join([str(dessins), chemin]), 'org.junit.runner.JUnitCore', 'org.turath.app.PriereRappelTest'],
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8')
        if SEULE:
            print(heures.communicate()[0])
            sys.exit(heures.returncode)
        serveur = subprocess.Popen(['node', str(ICI / 'serveur_avis.cjs'), str(PORT)], stdout=subprocess.PIPE, text=True)
        try:
            assert serveur.stdout.readline().strip() == 'pret'
            lancer(*java, f'-Dessai=http://127.0.0.1:{PORT}', '-cp', chemin, 'org.junit.runner.JUnitCore', 'org.turath.app.KamilAvisTest', 'org.turath.app.DolluRappelTest',
                   'org.turath.app.QasaidServiceTest', 'org.turath.app.EcouteServiceTest', 'org.turath.app.DouasRappelTest', 'org.turath.app.CalendrierRappelTest', 'org.turath.app.ReaderExportTest',
                   'org.turath.app.StudioRecevoirTest', 'org.turath.app.MoteurPanneauTest', 'org.turath.app.WirdCatalogueTest', 'org.turath.app.MicroAccordTest', 'org.turath.app.CommunityActivityTest')
        finally:
            serveur.terminate()
            sortie = heures.communicate()[0]
            print(sortie)
        assert heures.returncode == 0, 'les heures de prière ont échoué'
    print(f'PASS notifications du Khatm Kamil, rappels du Dollu, du carnet de douas et du calendrier, heures de prière et widget, écoute écran éteint, fichiers enregistrés et partagés, catalogue des wirds, accord du micro, écran de Tawfeex sur Android 15 ({time.time() - t0:.0f} s)')


if __name__ == '__main__':
    main()
