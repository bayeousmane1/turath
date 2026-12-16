"""Cold launch and navigate the real APK on a clean emulator, with no account or microphone grant."""
import re
import subprocess
import sys
from contextlib import suppress
import time
import xml.etree.ElementTree as ET
from pathlib import Path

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
def bounds(label):
    for _ in range(3):
        try:
            shell('uiautomator','dump','/sdcard/window.xml')
            nodes=ET.fromstring(adb('exec-out','cat','/sdcard/window.xml'))
            for n in nodes.iter('node'):
                if label.casefold() in (n.get('content-desc','')+' '+n.get('text','')).casefold() and n.get('package')==package:
                    x,y,X,Y=map(int,re.findall(r'\d+',n.attrib['bounds']))
                    if X>x and Y>y:return ((x+X)//2,(y+Y)//2)
        except (ValueError,ET.ParseError,subprocess.CalledProcessError):pass
        time.sleep(.6)
    return None

assert shell('getprop','ro.kernel.qemu')=='1','emulator only'
shell('wm','size','800x1280')
shell('wm','density','160')
shell('input','keyevent','KEYCODE_WAKEUP')
shell('wm','dismiss-keyguard')
assert 'Success' in adb('install','-t',sys.argv[1]).decode()
print('PASS install',flush=True)
try:
    shell('am','start','-W','-n',package+'/org.turath.app.MainActivity')
    active('MainActivity')
    print('MainActivity resumed',flush=True)
    time.sleep(7)
    screenshot('01-Accueil')
    # Coordinates are for the fixed 800 dp portrait viewport when WebView exposes no child nodes.
    point=bounds('Le Cercle') or (630,70)
    shell('input','tap',*point)
    active('CommunityActivity')
    time.sleep(1.5)
    screenshot('02-Cercle')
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
    assert 'android.permission.RECORD_AUDIO: granted=true' not in shell('dumpsys','package',package)
    shell('input','keyevent','KEYCODE_BACK')
    active('MainActivity')
    point=bounds('Ouvrir un PDF') or (183,1001)
    shell('input','tap',*point)
    active('PdfActivity')
    screenshot('04-PDF')
    print('PASS native PDF entry',flush=True)
finally:
    with suppress(Exception):screenshot('Final')
    with suppress(Exception):shell('am','force-stop',package)
