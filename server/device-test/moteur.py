"""Un Android plus ancien, tel qu'il sort de sa boîte, jamais mis à jour : TURÂTH y dit quoi faire au lieu de rester sur « Ouverture… ».
L'APK est installé sur un émulateur jetable, lancé, et l'écran est lu. Ce qui est attendu dépend du moteur web que cet Android embarque :
trop ancien, un panneau mène à sa mise à jour ; « Continuer quand même » ouvre la page, qui s'explique à son tour si elle ne peut pas démarrer.
Usage : python3 server/device-test/moteur.py nouveau.apk   (jamais sur un appareil réel)"""
import os
import re
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from contextlib import suppress
from pathlib import Path

# Les mêmes nombres que dans server/android/edition : sous le premier, le programme ne démarre pas ; sous le second, la page s'affiche abîmée.
DEMARRE, PLANCHER = 98, 109
captures = Path('device-screens')
captures.mkdir(exist_ok=True)


def adb(*a):
    return subprocess.check_output(['adb', *map(str, a)], timeout=150)


def shell(*a):
    return adb('shell', *a).decode(errors='replace').strip()


def capture(nom):
    time.sleep(.8)
    image = adb('exec-out', 'screencap', '-p')
    assert image.startswith(b'\x89PNG')
    (captures / (nom + '.png')).write_bytes(image)
    return struct.unpack('>II', image[16:24])


def ecran():
    shell('rm', '-f', '/sdcard/window.xml')
    shell('uiautomator', 'dump', '/sdcard/window.xml')
    return ET.fromstring(adb('exec-out', 'cat', '/sdcard/window.xml'))


def dits(paquet=None):
    """Tout ce que l'écran dit, élément par élément, avec le centre de chacun."""
    o = []
    with suppress(ET.ParseError, subprocess.CalledProcessError):
        for n in ecran().iter('node'):
            if paquet and n.get('package') != paquet:
                continue
            b = re.fullmatch(r'\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]', n.get('bounds', ''))
            for t in (n.get('text', '').strip(), n.get('content-desc', '').strip()):
                if t and b:
                    g, h, d, s = map(int, b.groups())
                    o.append((t, ((g + d) // 2, (h + s) // 2)))
    return o


def attendre(paquet, *morceaux, essais=40):
    """Attend qu'un de ces textes soit à l'écran ; rend ce que l'écran dit alors."""
    lus = []
    for _ in range(essais):
        lus = dits(paquet)
        if any(m in t for t, _ in lus for m in morceaux):
            return lus
        time.sleep(1)
    raise AssertionError(f'Jamais à l’écran : {morceaux} | lu : ' + ' · '.join(t for t, _ in lus)[:900])


def toucher(lus, debut):
    point = next(p for t, p in lus if t.startswith(debut))
    shell('input', 'tap', *point)


apk = sys.argv[1]
assert shell('getprop', 'ro.kernel.qemu') == '1', 'Seulement sur un émulateur'
android, sdk = shell('getprop', 'ro.build.version.release'), shell('getprop', 'ro.build.version.sdk')
moteur = re.search(r'Current WebView package \(name, version\): \(([^,]+), ([^)]+)\)', shell('dumpsys', 'webviewupdate'))
assert moteur, shell('dumpsys', 'webviewupdate')[:600]
version = int(re.match(r'\d+', moteur.group(2)).group())
print(f'Android {android} (API {sdk}), moteur web d’origine : {moteur.group(1)} {moteur.group(2)}', flush=True)
shell('input', 'keyevent', 'KEYCODE_WAKEUP')
shell('wm', 'dismiss-keyguard')
shell('svc', 'wifi', 'disable')
shell('svc', 'data', 'disable')
avant = set(shell('pm', 'list', 'packages', 'org.turath').split())
assert 'Success' in adb('install', apk).decode(), apk
(paquet,) = [p.split(':', 1)[1] for p in set(shell('pm', 'list', 'packages', 'org.turath').split()) - avant]
try:
    shell('am', 'start', '-W', '-n', paquet + '/org.turath.app.MainActivity')
    if version < PLANCHER:
        lus = attendre(paquet, 'Une mise à jour gratuite est nécessaire')
        textes = [t for t, _ in lus]
        assert any('Sur ce téléphone, il est trop ancien' in t and '«' in t for t in textes), textes
        for bouton in ('Mettre à jour', 'C’est fait : rouvrir TURÂTH', 'Continuer quand même'):
            assert bouton in textes, (bouton, textes)
        capture('Moteur-1-panneau')
        print('PASS moteur trop ancien : le panneau le dit, nomme le composant et propose la mise à jour', flush=True)
        # « C'est fait » sans avoir rien mis à jour : la vérification est refaite, le panneau revient.
        toucher(lus, 'C’est fait')
        time.sleep(2)
        lus = attendre(paquet, 'Une mise à jour gratuite est nécessaire')
        print('PASS « C’est fait » refait la vérification', flush=True)
        toucher(lus, 'Continuer quand même')
        if version < DEMARRE:
            # Le programme ne peut pas démarrer : la page le dit à son tour, avec les gestes de la mise à jour.
            lus = attendre(paquet, 'Ouvre le Play Store')
            textes = ' · '.join(t for t, _ in lus)
            assert 'Une mise à jour gratuite est nécessaire' in textes and 'Rouvre TURÂTH' in textes and 'Ouverture…' not in textes, textes
            capture('Moteur-2-page')
            print('PASS « Continuer quand même » : la page explique la mise à jour au lieu de rester sur « Ouverture… »', flush=True)
        else:
            attendre(paquet, 'Lire le Coran', 'Reprendre')
            capture('Moteur-2-accueil')
            print('PASS « Continuer quand même » ouvre l’application', flush=True)
    else:
        lus = attendre(paquet, 'Lire le Coran', 'Reprendre')
        assert not any('Une mise à jour gratuite est nécessaire' in t for t, _ in lus), [t for t, _ in lus]
        capture('Moteur-accueil')
        print('PASS moteur suffisant : l’application s’ouvre directement, sans panneau', flush=True)
    pannes = adb('logcat', '-d', '-b', 'crash').decode(errors='replace')
    assert paquet not in pannes, pannes[-3000:]
    print(f'PASS Android {android}, moteur {version} : aucun arrêt brutal', flush=True)
finally:
    with suppress(Exception):
        capture('Moteur-fin')
    # La fiche de l'application dans les réglages d'Android : son icône telle que ce téléphone la dessine, et son nom.
    with suppress(Exception):
        shell('am', 'start', '-W', '-a', 'android.settings.APPLICATION_DETAILS_SETTINGS', '-d', 'package:' + paquet)
        time.sleep(2.5)
        capture('Moteur-fiche')
    with suppress(Exception):
        (captures / 'journal.txt').write_bytes(adb('logcat', '-d', '-v', 'time', '-t', '3000'))
    with suppress(Exception):
        shell('am', 'force-stop', paquet)
    if os.environ.get('VUES') == 'true':
        with suppress(Exception):
            subprocess.run(['java', '-Djava.awt.headless=true', Path(__file__).with_name('Vues.java'), *sorted(captures.glob('*.png'))], check=True, timeout=120)
