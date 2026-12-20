"""Exercise the real APK on a disposable Android emulator without incoming audio or a cloud account."""
import re
import struct
import subprocess
import sys
from contextlib import suppress
import time
import xml.etree.ElementTree as ET
from pathlib import Path
import pdf_fixture

package='org.turath.app.atelier090'
output=Path('device-screens')
output.mkdir(exist_ok=True)
def adb(*args):
    return subprocess.check_output(['adb',*map(str,args)],timeout=70)
def shell(*args):
    return adb('shell',*args).decode().strip()
def screenshot(name):
    time.sleep(.8)
    data=adb('exec-out','screencap','-p')
    assert data.startswith(b'\x89PNG')
    (output/(name+'.png')).write_bytes(data)
    return struct.unpack('>II',data[16:24])
def active(name):
    for _ in range(16):
        activities=shell('dumpsys','activity','activities').splitlines()
        if any('ResumedActivity' in ln and package+'/' in ln and name in ln for ln in activities):return
        time.sleep(.55)
    raise RuntimeError('Expected activity '+name)

def center(node):
    match=re.fullmatch(r'\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]',node.get('bounds',''))
    if not match:return None
    x,y,X,Y=map(int,match.groups())
    if X>x and Y>y:return ((x+X)//2,(y+Y)//2)

def launcher_wait(root):
    # API 35 can show an unrelated launcher ANR over an already resumed WebView.
    # Never acknowledge an ANR in TURÂTH, or a button in app content.
    system=[n for n in root.iter('node') if n.get('package')=='android']
    if not any(n.get('text','').replace('’',"'").rstrip('.')=="Pixel Launcher isn't responding" for n in system):
        return None
    # Waiting can leave the AVD launcher stuck in a new ANR every few seconds.
    # This file only runs on a throwaway emulator. Dismiss that process only.
    for key in ('android:id/aerr_close','android:id/aerr_wait'):
        for n in system:
            if n.get('resource-id')==key and n.get('enabled')=='true' and center(n):
                return key,center(n)
    raise RuntimeError('No identified system action on Pixel Launcher dialog')

def window():
    for attempt in range(4):
        shell('rm','-f','/sdcard/window.xml')
        shell('uiautomator','dump','/sdcard/window.xml')
        root=ET.fromstring(adb('exec-out','cat','/sdcard/window.xml'))
        action=launcher_wait(root)
        if not action:return root
        key,point=action
        print('Emulator Pixel Launcher dialog',key,flush=True)
        shell('input','tap',*point)
        time.sleep(1.5)
    raise RuntimeError('Pixel Launcher still obstructs the emulator')

def bounds(label,attempts=3,system=False):
    for _ in range(attempts):
        try:
            nodes=window()
            for n in nodes.iter('node'):
                if label.casefold() in (n.get('content-desc','')+' '+n.get('text','')).casefold() and (system or n.get('package')==package):
                    point=center(n)
                    if point:return point
        except (ValueError,ET.ParseError,subprocess.CalledProcessError):pass
        time.sleep(.6)
    return None

def tap(label,**kw):
    point=bounds(label,**kw)
    assert point,'Missing accessible control: '+label
    shell('input','tap',*point)
    time.sleep(.65)

home_screens=[]
def home_snapshot(name,size='800x1280'):
    # WebView may expose just the root on its first accessibility pass.
    # A resumed MainActivity alone doesn't prove that the home page rendered.
    assert bounds('Lire le Coran',attempts=5), 'Missing offline home action at '+name
    width,height=screenshot(name)
    assert f'{width}x{height}'==size, (name,width,height)
    home_screens.append(output/(name+'.png'))

def check_layouts():
    for size in ['960x1536','1280x800','393x852','800x1280']:
        shell('wm','size',size)
        time.sleep(2.5)
        # API 35 may retain a stale accessibility tree when moving from
        # landscape to a small portrait. Keep and inspect that frame too.
        if not bounds('Lire le Coran',attempts=2):
            active('MainActivity')
            name='06-Resize-'+size
            screenshot(name)
            home_screens.append(output/(name+'.png'))
            assert shell('getprop','ro.kernel.qemu')=='1'
            shell('am','force-stop',package)
            shell('am','start','-W','-n',package+'/org.turath.app.MainActivity')
            active('MainActivity')
            time.sleep(4)
            print('Recheck accessibility on a fresh WebView at '+size,flush=True)
        home_snapshot('06-Accueil-'+size,size)
        active('MainActivity')
    print('PASS offline home visible at four display sizes',flush=True)
    # Check every saved frame together, leaving all screenshots for diagnosis.
    subprocess.run(['java','-Djava.awt.headless=true',Path(__file__).with_name('HomePaintTest.java'),
                    *home_screens],check=True,timeout=45)

def direct_smoke():
    # Disposable qemu with -noaudio. Never run this script on a physical device.
    assert shell('getprop','ro.kernel.qemu')=='1'
    assert 'android.permission.RECORD_AUDIO: granted=true' not in shell('dumpsys','package',package)
    shell('pm','grant',package,'android.permission.RECORD_AUDIO')
    tap('Démarrer')
    assert bounds('Écoute active',attempts=9),'local model or emulated AudioRecord did not start'
    screenshot('03b-Ecoute')
    tap('Arrêter')
    assert bounds('micro est inactif',attempts=6),'microphone still active'
    print('PASS native model load, start and stop on silent emulator. No speech accuracy test.',flush=True)
    shell('input','swipe',615,1030,615,300,480)
    time.sleep(1)
    tap('Exporter la dernière session')
    assert bounds('Exporter la séance')
    screenshot('03c-Export')
    tap('Annuler')
    assert bounds('Exporter la dernière session')
    print('PASS native confirmation and cancellation before private JSON export',flush=True)

def stage_fixture(fixture):
    # On a cold API 35 boot, the shell can connect before shared storage
    # is writable. Retry only the disposable fixture, never app operations.
    remote='/sdcard/Download/'+fixture.name
    for attempt in range(12):
        try:
            shell('mkdir','-p','/sdcard/Download')
            adb('push',fixture,remote)
            break
        except subprocess.CalledProcessError:
            if attempt==11:raise
            time.sleep(2)
    assert adb('exec-out','cat',remote)==fixture.read_bytes(),'Emulator fixture copy is incomplete'
    shell('am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file://'+remote)
    print('PASS fixture copied and verified',fixture.name,flush=True)

def pdf_smoke():
    tap('Choisir un fichier PDF')
    point=bounds('TURATH-QA',attempts=4,system=True)
    if not point:
        # A fresh DocumentsUI may start on a blank Recents view.
        shell('input','tap',42,65)
        tap('Downloads',system=True)
        point=bounds('TURATH-QA',system=True)
    assert point,'No fixture in the system document picker'
    shell('input','tap',*point)
    active('PdfActivity')
    assert bounds('Page 1 / 2')
    tap('Page suivante')
    assert bounds('Page 2 / 2')
    tap('Agrandir')
    assert bounds('125 %')
    tap('Tourner la page')
    screenshot('05-PDF-Rotation')
    tap('Aller à la page')
    tap('Numéro de page')
    shell('input','text','1')
    tap('Ouvrir')
    assert bounds('Page 1 / 2')
    print('PASS native PDF open, second page, zoom, rotation and page number',flush=True)

def fonds_fixture():
    # TURÂTH transfer, no published works, real authors or cloud accounts.
    import hashlib
    import json
    def compact(value):
        return json.dumps(value,ensure_ascii=False,separators=(',',':'))
    import array, io, math, wave
    values=['Bleu vert rouge','Un deux trois']
    rows=[dict(text=v,phonetic='',translation='',refrain=False) for v in values]
    buf=io.BytesIO()
    with wave.open(buf,'wb') as sound:
        sound.setnchannels(1)
        sound.setsampwidth(2)
        sound.setframerate(16000)
        sound.writeframes(array.array('h',(int(3800*math.sin(math.tau*f*i/16000))
            for f in [330,392] for i in range(48000))).tobytes())
    data=buf.getvalue()
    asset=dict(kind='audio',name='essai.wav',bytes=len(data),digest=hashlib.sha256(data).hexdigest(),
        credit='Équipe QA',origin='Tonalités de test',rights='Exercice de navigation',date='',
        cues=[[0,3000,'manual'],[3000,6000,'manual']],duration=6000,peaks=[70]*120)
    meta=dict(title='Atelier mobile QA',author='Equipe QA',folder='Essais',lang='Français')
    manifest=dict(schema=1,sum=hashlib.sha256(compact(rows).encode()).hexdigest(),
        meta=meta,mode='line',text='\n'.join(values),assets=[asset])
    body=compact(manifest).encode()
    file=Path('FONDS-ESSAI.turath')
    file.write_bytes(b'TURATH1\n'+f'{len(body):08d}'.encode()+hashlib.sha256(body).hexdigest().encode()+body+data)
    stage_fixture(file)

def visible_control(*labels):
    for attempt in range(4):
        root=window()
        for label in labels:
            for node in root.iter('node'):
                if node.get('package')!=package:continue
                title=(node.get('content-desc','')+' '+node.get('text','')).strip()
                point=center(node)
                if point and 100<point[1]<1140 and label.casefold() in title.casefold():
                    return point
        shell('input','swipe',600,1030,600,520,480)
        time.sleep(1)
    raise RuntimeError('No accessible control for '+labels[0])

def choose(*labels):
    shell('input','tap',*visible_control(*labels))
    time.sleep(1)

def fonds_smoke():
    tap('Fonds')
    assert bounds('Cheikh Ahmadou Bamba') and bounds('Baye Niass') and bounds('Ibn Arabi')
    screenshot('07-Fonds')
    tap('Importer un lot')
    assert bounds('Destination commune')
    screenshot('08-Import')
    choose('Choose Files','Choose File','Choisir des fichiers','Choisir plusieurs fichiers','Parcourir')
    point=bounds('FONDS-ESSAI',attempts=4,system=True)
    if not point:
        # Restrict the fallback to the emulator's Files application.
        root=window()
        packages={n.get('package','') for n in root.iter('node')}
        assert any(p.endswith('documentsui') for p in packages),packages
        shell('input','tap',42,65)
        tap('Downloads',system=True)
        point=bounds('FONDS-ESSAI',system=True)
    assert point,'Transfer absent from DocumentsUI'
    shell('input','tap',*point)
    time.sleep(1.4)
    if bounds('OPEN',attempts=1,system=True) and not bounds('Contenus',attempts=1):
        tap('OPEN',system=True)
    active('MainActivity')
    choose('Préparer l’aperçu')
    screenshot('09-Apercu')
    choose('Enregistrer les brouillons')
    assert bounds('Écoute et feuillets',attempts=6),'Draft did not commit to local storage'
    assert bounds('Atelier mobile QA') and bounds('Brouillon')
    screenshot('10-Dossier')
    choose('Exporter cette fiche')
    assert bounds('Exporter les œuvres')
    tap('Annuler')
    assert bounds('Atelier mobile QA')
    choose('Lire')
    assert bounds('Bleu vert rouge')
    choose('Suivant')
    assert bounds('Un deux trois')
    screenshot('11-Lecture')
    print('PASS Android picker, multimedia import, draft, export cancellation and passage navigation',flush=True)
    choose('Écouter ce passage')
    assert bounds('Passage 2 / 2',attempts=5) and bounds('Repère manuel')
    screenshot('12-Ecoute')
    assert bounds('00:03') and bounds('00:06'),'Missing current or total time'
    choose('Caler')
    visible_control('Minutage du passage')
    screenshot('13-Calage')
    print('PASS native WebView opens the second audio cue and editor offline',flush=True)
    # Discard only the synthetic file we created in this disposable emulator.
    assert shell('getprop','ro.kernel.qemu')=='1'
    shell('am','force-stop',package)
    shell('rm','-f','/sdcard/Download/FONDS-ESSAI.turath')
    shell('am','start','-W','-n',package+'/org.turath.app.MainActivity')
    active('MainActivity')
    assert bounds('Lire le Coran',attempts=6),'Home missing after restart'
    tap('Fonds')
    assert bounds('Cheikh Ahmadou Bamba')
    choose('Atelier mobile QA')
    choose('Écoute et feuillets')
    assert bounds('Passage 2 / 2',attempts=5) and bounds('Repère manuel')
    assert bounds('00:03') and bounds('00:06')
    screenshot('14-Apres-redemarrage')
    print('PASS stored audio, manual timing and reading position after cold restart without the source file',flush=True)
    tap('Fiche')
    choose('Lire')
    tap('Direct de l’œuvre')
    assert bounds('Microphone inactif') and bounds('Figer le suivi')
    tap('Figer le suivi')
    assert bounds('Reprendre le suivi') and bounds('Microphone inactif')
    screenshot('15-Suivi-fige')
    tap('Reprendre le suivi')
    assert bounds('Figer le suivi')
    print('PASS native Direct hold and resume without enabling the microphone',flush=True)

assert shell('getprop','ro.kernel.qemu')=='1','emulator only'
shell('input','keyevent','KEYCODE_WAKEUP')
shell('wm','dismiss-keyguard')
fixture=Path('TURATH-QA.pdf')
pdf_fixture.write(fixture)
stage_fixture(fixture)
shell('wm','size','800x1280')
shell('wm','density','160')
shell('svc','wifi','disable')
shell('svc','data','disable')
assert 'Success' in adb('install','-t',sys.argv[1]).decode()
print('PASS install',flush=True)
try:
    shell('am','start','-W','-n',package+'/org.turath.app.MainActivity')
    active('MainActivity')
    print('MainActivity resumed',flush=True)
    time.sleep(7)
    home_snapshot('01-Accueil')
    assert not bounds('Mode hors connexion non activé',attempts=1)
    print('PASS cold launch using packaged content with Wi-Fi and mobile data off',flush=True)
    # Coordinates are for the fixed 800 dp portrait viewport when WebView exposes no child nodes.
    tap('Le Cercle')
    try:
        active('CommunityActivity')
    except RuntimeError:
        # Retry once from the same foreground screen in case of a transient overlay.
        active('MainActivity')
        tap('Le Cercle')
        active('CommunityActivity')
    time.sleep(1.5)
    screenshot('02-Cercle')
    tap('Compte et données')
    assert bounds('Suppression de compte')
    screenshot('02b-Compte')
    print('PASS account page visible before sign in',flush=True)
    shell('input','keyevent','KEYCODE_BACK')
    active('MainActivity')
    print('PASS native Circle entry and return',flush=True)
    time.sleep(.8)
    home_snapshot('02c-Retour')
    tap('Wirds')
    assert bounds('Bibliothèque privée') or bounds('Mes wirds')
    screenshot('02d-Wirds')
    shell('input','keyevent','KEYCODE_BACK')
    assert bounds('Lire le Coran',attempts=5)
    tap('Régie verticale')
    assert bounds('Studio vertical') or bounds('Projeter')
    screenshot('02e-Regie')
    shell('input','keyevent','KEYCODE_BACK')
    assert bounds('Lire le Coran',attempts=5)
    print('PASS native access to offline litanies and vertical studio',flush=True)
    point=bounds('Direct intelligent') or (352,630)
    shell('input','tap',*point)
    time.sleep(2)
    active('MainActivity')
    screenshot('03-Direct')
    assert bounds('Démarrer') or bounds('Mode Prière'),'Direct not visible in accessible WebView'
    print('PASS Direct page with no microphone permission',flush=True)
    direct_smoke()
    shell('input','keyevent','KEYCODE_BACK')
    active('MainActivity')
    point=bounds('Ouvrir un PDF') or (183,1001)
    shell('input','tap',*point)
    active('PdfActivity')
    screenshot('04-PDF')
    assert bounds('Choisir un fichier PDF') or bounds('Choisir un document')
    print('PASS native PDF entry',flush=True)
    pdf_smoke()
    shell('input','keyevent','KEYCODE_BACK')
    active('MainActivity')
    time.sleep(1)
    home_snapshot('05b-Retour')
    check_layouts()
    fonds_fixture()
    fonds_smoke()
finally:
    with suppress(Exception):screenshot('Final')
    with suppress(Exception):shell('am','force-stop',package)
