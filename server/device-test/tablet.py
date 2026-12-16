"""Exercise the real APK on a disposable Android emulator without incoming audio or a cloud account."""
import re
import subprocess
import sys
from contextlib import suppress
import time
import xml.etree.ElementTree as ET
from pathlib import Path
import pdf_fixture

package='org.turath.app.lecture048'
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
def active(name):
    for _ in range(16):
        activities=shell('dumpsys','activity','activities').splitlines()
        if any('ResumedActivity' in ln and package+'/' in ln and name in ln for ln in activities):return
        time.sleep(.55)
    raise RuntimeError('Expected activity '+name)
def bounds(label,attempts=3,system=False):
    for _ in range(attempts):
        try:
            shell('uiautomator','dump','/sdcard/window.xml')
            nodes=ET.fromstring(adb('exec-out','cat','/sdcard/window.xml'))
            for n in nodes.iter('node'):
                if label.casefold() in (n.get('content-desc','')+' '+n.get('text','')).casefold() and (system or n.get('package')==package):
                    x,y,X,Y=map(int,re.findall(r'\d+',n.attrib['bounds']))
                    if X>x and Y>y:return ((x+X)//2,(y+Y)//2)
        except (ValueError,ET.ParseError,subprocess.CalledProcessError):pass
        time.sleep(.6)
    return None

def tap(label,**kw):
    point=bounds(label,**kw)
    assert point,'Missing accessible control: '+label
    shell('input','tap',*point)
    time.sleep(.65)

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

assert shell('getprop','ro.kernel.qemu')=='1','emulator only'
fixture=Path('TURATH-QA.pdf')
pdf_fixture.write(fixture)
remote='/sdcard/Download/'+fixture.name
adb('push',fixture,remote)
shell('am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file://'+remote)
shell('wm','size','800x1280')
shell('wm','density','160')
shell('input','keyevent','KEYCODE_WAKEUP')
shell('wm','dismiss-keyguard')
shell('svc','wifi','disable')
shell('svc','data','disable')
assert 'Success' in adb('install','-t',sys.argv[1]).decode()
print('PASS install',flush=True)
try:
    shell('am','start','-W','-n',package+'/org.turath.app.MainActivity')
    active('MainActivity')
    print('MainActivity resumed',flush=True)
    time.sleep(7)
    screenshot('01-Accueil')
    assert bounds('Lire le Coran')
    assert not bounds('Mode hors connexion non activé',attempts=1)
    print('PASS cold launch using packaged content with Wi-Fi and mobile data off',flush=True)
    # Coordinates are for the fixed 800 dp portrait viewport when WebView exposes no child nodes.
    point=bounds('Le Cercle') or (630,70)
    shell('input','tap',*point)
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
finally:
    with suppress(Exception):screenshot('Final')
    with suppress(Exception):shell('am','force-stop',package)
