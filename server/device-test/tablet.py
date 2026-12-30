"""L'APK à essayer, sur un Android 15 simulé et jetable. Installé par-dessus le précédent, il garde tout : verset, livre, ville, rappels ; et l'on peut
revenir au précédent, sans rien perdre non plus. « TURÂTH Essai », lui, s'installe à côté et ne touche à rien. Puis chaque passage entre la page et
Android sert une fois : fichier choisi, écoute, PDF, essai d'un rappel, sauvegarde, catalogue des wirds, Tawfeex, moteur web arrêté. Ni compte, ni réseau, ni son ;
le réseau ne s'ouvre qu'une fois, pour lire Tawfeex comme n'importe quel visiteur.
Usage : python3 server/device-test/tablet.py nouveau.apk [précédent.apk] [TURATH-Essai.apk]   (jamais sur un appareil réel)"""
import base64
import os
import re
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from contextlib import suppress
from pathlib import Path

import pdf_fixture

PAQUET = 'org.turath.app.atelier090'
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


def au_premier_plan(nom):
    for _ in range(16):
        if any('ResumedActivity' in l and PAQUET + '/' in l and nom in l for l in shell('dumpsys', 'activity', 'activities').splitlines()):
            return
        time.sleep(.55)
    raise RuntimeError('Écran attendu : ' + nom)


def centre(n):
    b = re.fullmatch(r'\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]', n.get('bounds', ''))
    if b:
        g, h, d, s = map(int, b.groups())
        if d > g and s > h:
            return (g + d) // 2, (h + s) // 2


def lanceur_fige(racine):
    # Le lanceur de l'émulateur peut se dire bloqué par-dessus une application qui va bien. Un blocage de TURÂTH, lui, n'est jamais écarté.
    systeme = [n for n in racine.iter('node') if n.get('package') == 'android']
    if not any(n.get('text', '').replace('’', "'").rstrip('.') == "Pixel Launcher isn't responding" for n in systeme):
        return None
    for cle in ('android:id/aerr_close', 'android:id/aerr_wait'):
        for n in systeme:
            if n.get('resource-id') == cle and n.get('enabled') == 'true' and centre(n):
                return centre(n)
    raise RuntimeError('Le lanceur de l’émulateur ne se laisse pas écarter')


def ecran():
    for _ in range(4):
        shell('rm', '-f', '/sdcard/window.xml')
        shell('uiautomator', 'dump', '/sdcard/window.xml')
        racine = ET.fromstring(adb('exec-out', 'cat', '/sdcard/window.xml'))
        point = lanceur_fige(racine)
        if not point:
            return racine
        shell('input', 'tap', *point)
        time.sleep(1.5)
    raise RuntimeError('Le lanceur de l’émulateur couvre toujours l’écran')


def dits(n):
    """Ce qu'un élément dit de lui. Un champ encore vide ne dit que son indication, et certaines versions d'Android la taisent."""
    return [n.get(k, '').strip() for k in ('content-desc', 'text', 'hint')]


def dire_ecran():
    """Ce que l'écran montre, écrit dans le journal : on y comprend un arrêt sans aller chercher les captures."""
    with suppress(Exception):
        for n in ecran().iter('node'):
            if any(dits(n)):
                print('  ', n.get('package'), n.get('class', '').split('.')[-1], n.get('bounds'), ' | '.join(filter(None, dits(n)))[:110], flush=True)


def chercher(nom, essais=3, systeme=False, coche=False, champ=False):
    """Le centre de l'élément qui porte ce nom : le nom exact d'abord, puis celui qui commence ainsi, puis celui qui le contient.
    champ : à défaut, le champ de saisie qui est à l'écran."""
    nom = nom.casefold()
    for _ in range(essais):
        with suppress(ET.ParseError, subprocess.CalledProcessError):
            trouves = []
            for n in ecran().iter('node'):
                point = centre(n)
                if not point or not systeme and n.get('package') != PAQUET or coche and n.get('checked') != 'true':
                    continue
                for t in dits(n):
                    t = t.casefold()
                    if nom in t:
                        trouves.append((t != nom, not t.startswith(nom), len(trouves), point))
                if champ and n.get('class') == 'android.widget.EditText':
                    trouves.append((True, True, len(trouves), point))
            if trouves:
                return min(trouves)[-1]
        time.sleep(.6)
    return None


def toucher(*noms, **k):
    """Touche le premier de ces noms qui soit à l'écran ; une page longue ou un menu défile jusqu'à lui."""
    for tour in range(6):
        for nom in noms:
            point = chercher(nom, essais=3 if not tour else 1, **k)
            # Sous la barre du bas, un élément est là sans pouvoir être touché.
            if point and (point[1] < 1130 or tour > 4 or nom in ('Plus', 'Direct', 'Accueil', 'Arrêter')):
                shell('input', 'tap', *point)
                time.sleep(.8)
                return
        shell('input', 'swipe', 400, 960, 400, 560, 450)
        time.sleep(.9)
    capture('Introuvable')
    dire_ecran()
    raise AssertionError('Rien à toucher sous le nom ' + ' ou '.join(noms))


def affiche(nom, quoi=None, **k):
    if not chercher(nom, **{'essais': 8, **k}):
        dire_ecran()
        raise AssertionError(quoi or f'« {nom} » ne s’affiche pas')


def attendre(nom, secondes, quoi):
    """Les secondes qu'il faut à ce nom pour être à l'écran."""
    debut = time.monotonic()
    while time.monotonic() - debut < secondes:
        if chercher(nom, essais=1):
            return time.monotonic() - debut
    dire_ecran()
    raise AssertionError(f'{quoi}, même après {secondes} s')


def retour():
    shell('input', 'keyevent', 'KEYCODE_BACK')
    time.sleep(.9)


def ranger_clavier():
    """La touche Retour range d'abord le clavier, s'il est sorti : la page, elle, reste."""
    if 'mInputShown=true' in shell('dumpsys', 'input_method'):
        retour()
        return True


def couper():
    """Ni wifi ni données, et on le vérifie : l'émulateur retrouve parfois le réseau tout seul."""
    for _ in range(12):
        shell('cmd', 'connectivity', 'airplane-mode', 'enable')
        shell('svc', 'wifi', 'disable')
        shell('svc', 'data', 'disable')
        time.sleep(1.5)
        if re.search(r'Active default network:\s*none', shell('dumpsys', 'connectivity')):
            return
    raise RuntimeError('Le réseau de l’émulateur ne se coupe pas')


def connecter():
    for _ in range(20):
        shell('cmd', 'connectivity', 'airplane-mode', 'disable')
        shell('svc', 'wifi', 'enable')
        shell('svc', 'data', 'enable')
        time.sleep(1.5)
        if re.search(r'Active default network:\s*\d', shell('dumpsys', 'connectivity')):
            return
    raise RuntimeError('Le réseau de l’émulateur ne revient pas')


def accueil(essais):
    """L'accueil est-il peint ? Son bouton dit « Lire le Coran », puis « Reprendre » dès que le Coran a été ouvert une fois."""
    return any(chercher(nom, essais=1) for _ in range(essais) for nom in ('Lire le Coran', 'Reprendre'))


def lancer():
    shell('am', 'start', '-W', '-n', PAQUET + '/org.turath.app.MainActivity')
    au_premier_plan('MainActivity')
    # Une activité au premier plan ne prouve pas que la page est peinte : on attend un de ses boutons.
    assert accueil(20), 'L’accueil ne vient pas'


def revenir():
    """Ramène l'application devant, à l'accueil, sans l'arrêter : un arrêt forcé lui retirerait ses rappels. Un écran resté par-dessus se ferme."""
    shell('am', 'start', '-W', '--activity-clear-top', '--activity-single-top', '-n', PAQUET + '/org.turath.app.MainActivity')
    au_premier_plan('MainActivity')
    toucher('Accueil')


def fermer():
    shell('am', 'force-stop', PAQUET)


def aller(nom):
    toucher('Plus')
    toucher(nom)


def poser(fichier):
    """Copie un fichier d'essai dans les téléchargements ; à froid, le stockage partagé peut se faire attendre."""
    la = '/sdcard/Download/' + fichier.name
    for essai in range(12):
        try:
            shell('mkdir', '-p', '/sdcard/Download')
            adb('push', fichier, la)
            break
        except subprocess.CalledProcessError:
            if essai == 11:
                raise
            time.sleep(2)
    assert adb('exec-out', 'cat', la) == fichier.read_bytes()
    shell('am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file://' + la)


def choisir(nom):
    """Dans le sélecteur de fichiers d'Android."""
    point = chercher(nom, essais=5, systeme=True)
    if not point:
        # Il s'ouvre parfois sur une liste « Récents » vide.
        shell('input', 'tap', 42, 65)
        toucher('Downloads', systeme=True)
        point = chercher(nom, essais=5, systeme=True)
    assert point, nom + ' absent du sélecteur de fichiers'
    shell('input', 'tap', *point)
    time.sleep(1.4)


def rappels():
    """Les réveils que l'application a confiés à Android."""
    return sum(bool(re.search(r'(RTC|ELAPSED)\w* #\d+: Alarm\{', l)) and PAQUET in l for l in shell('dumpsys', 'alarm').splitlines())


def rappels_la(sinon):
    """L'application les repose elle-même après une mise à jour ou un redémarrage : quelques secondes peuvent passer."""
    for _ in range(12):
        if rappels():
            return
        time.sleep(1)
    raise AssertionError(sinon)


def remplir():
    """Ce que garde une personne qui se sert de l'application depuis longtemps : un verset, un livre, sa ville et ses cinq rappels."""
    toucher('Lire le Coran')
    toucher('Garder le verset 1:1')
    retour()
    aller('Mes livres')
    toucher('Choisir un fichier')
    choisir('LIVRE-ESSAI')
    au_premier_plan('MainActivity')
    affiche('Bleu vert rouge', 'Pas d’aperçu du fichier choisi')
    toucher('Ajouter à mes livres')
    affiche('Un deux trois')
    retour()  # un livre ouvert prend tout l'écran : la barre du bas revient avec la liste
    aller('Heures de prière')
    toucher('Choisir ma ville')
    toucher('Chercher une ville', champ=True)
    shell('input', 'text', 'dakar')
    if 'mInputShown=true' in shell('dumpsys', 'input_method'):
        retour()  # le clavier se range, la feuille reste
    toucher('Dakar Sénégal', 'Sénégal')
    toucher('Oui, aux cinq')
    toucher('Allow', 'Autoriser', systeme=True)
    affiche('Rappel Fajr', coche=False)
    capture('01-Rappels')
    rappels_la('Aucun rappel confié à Android')
    print('PASS un verset, un livre, une ville et', rappels(), 'réveil(s) gardés', flush=True)


def retrouver():
    aller('Favoris et notes')
    affiche('Versets gardés', 'Le verset gardé a disparu')
    capture('03-Favoris')
    aller('Mes livres')
    toucher('LIVRE-ESSAI')
    affiche('Bleu vert rouge', 'Le livre a disparu')
    retour()
    aller('Heures de prière')
    affiche('Dakar', 'La ville a disparu')
    capture('04-Prieres')
    rappels_la('Les rappels ont disparu')
    print('PASS tout est encore là', flush=True)


def essayer_rappel():
    """Android montre-t-il vraiment la notification ? Son icône est un des dessins que la réduction pourrait retirer."""
    aller('Heures de prière')
    toucher('Réglages et rappels')
    toucher('Écouter')
    for _ in range(12):
        if any('NotificationRecord' in l and PAQUET in l for l in shell('dumpsys', 'notification', '--noredact').splitlines()):
            break
        time.sleep(.5)
    else:
        capture('Sans-notification')
        raise AssertionError('Aucune notification à l’essai du rappel')
    shell('cmd', 'statusbar', 'expand-notifications')
    capture('05-Notification')
    shell('cmd', 'statusbar', 'collapse')
    time.sleep(.6)
    print('PASS un rappel d’essai arrive en notification', flush=True)


def repondre(bouton):
    """Répond à la question d'Android. Ses boutons se reconnaissent à leur identifiant, le même dans toutes les langues."""
    for _ in range(16):
        with suppress(ET.ParseError, subprocess.CalledProcessError):
            for n in ecran().iter('node'):
                if n.get('resource-id', '').endswith(':id/' + bouton) and centre(n):
                    shell('input', 'tap', *centre(n))
                    time.sleep(.8)
                    return
        time.sleep(.5)
    dire_ecran()
    raise AssertionError('Android ne pose pas sa question : ' + bouton)


def ecouter():
    """Le moteur d'écoute, son modèle et le micro s'ouvrent et se referment. L'émulateur est muet : rien n'est dit de la reconnaissance.
    Au premier appui, Android demande l'accord : au refus, la page dit quoi faire ; au oui, l'écoute part d'elle-même, sans second appui."""
    toucher('Direct')
    toucher('Démarrer')
    repondre('permission_deny_button')
    affiche('Autorise le microphone', 'Le refus du micro n’est pas dit')
    toucher('Démarrer')
    repondre('permission_allow_foreground_only_button')
    affiche('Arrêter', 'Le moteur d’écoute ou le micro ne démarre pas', essais=25)
    time.sleep(4)
    affiche('Arrêter', 'L’écoute s’est arrêtée seule')
    capture('06-Ecoute')
    toucher('Arrêter')
    affiche('Démarrer', 'Le micro reste ouvert', essais=15)
    print('PASS micro demandé une fois, puis moteur d’écoute chargé, démarré, arrêté', flush=True)


def lire_pdf():
    aller('Ouvrir un PDF')
    au_premier_plan('PdfActivity')
    toucher('Choisir un fichier PDF')
    choisir('TURATH-QA')
    au_premier_plan('PdfActivity')
    affiche('Page 1 / 2')
    toucher('Page suivante')
    affiche('Page 2 / 2')
    toucher('Agrandir')
    affiche('125 %')
    toucher('Tourner la page')
    capture('07-PDF')
    retour()
    au_premier_plan('MainActivity')
    print('PASS PDF ouvert, page suivante, agrandi, tourné', flush=True)


def sauvegarder():
    aller('Paramètres')
    toucher('Sauvegarder')
    affiche('Enregistrer', 'Android ne demande pas où enregistrer la sauvegarde')
    capture('08-Sauvegarde')
    toucher('Annuler')
    affiche('Aucune sauvegarde faite', 'Une sauvegarde annulée ne doit pas être datée')
    print('PASS sauvegarde proposée, puis annulée', flush=True)


def wirds():
    """La page demande le catalogue à Android, qui n'a pas de réseau ici : elle le dit, et les wirds livrés avec l'application restent là."""
    couper()
    aller('Wirds')
    affiche('Mouridiyya', 'Les wirds livrés avec l’application ne s’affichent pas')
    toucher('Recevoir le catalogue')
    affiche('Catalogue indisponible', 'Android ne répond pas à la page qui demande le catalogue', essais=20)
    capture('09-Wirds')
    affiche('Mouridiyya', 'Les wirds livrés avec l’application ont disparu')
    retour()
    affiche('Accueil')
    print('PASS catalogue des wirds demandé sans réseau : la page le dit et garde les siens', flush=True)


def cercle():
    """Sans compte ni réseau, Tawfeex s'ouvre, le dit, garde le texte commencé, propose d'entrer et se tourne. La touche Retour ferme d'abord ce qui est ouvert."""
    def onglet(nom):
        affiche(nom, 'Pas d’onglet ' + nom, essais=6)
        shell('input', 'tap', *chercher(nom))
        time.sleep(1.2)
    couper()
    toucher('Accueil')
    toucher('Tawfeex')
    au_premier_plan('CommunityActivity')
    affiche('Pour toi', 'Tawfeex ne s’ouvre pas à la lecture')
    affiche('Réessayer', 'Sans réseau, Tawfeex ne le dit pas')
    capture('09-Tawfeex')
    onglet('Marché')
    affiche('Chapelets', 'Le Marché ne s’ouvre pas')
    onglet('Publier')
    toucher('Ton texte', champ=True)
    shell('input', 'text', 'Bonjour')
    capture('09-Tawfeex-clavier')
    ranger_clavier()
    affiche('Bonjour', 'Le texte ne s’écrit pas')
    retour()
    affiche('Chapelets', 'Retour ne ramène pas de la page Publier au Marché')
    onglet('Publier')
    affiche('Bonjour', 'Le texte commencé a disparu')
    ranger_clavier()  # la page l'ouvre d'elle-même, prête à continuer
    retour()
    affiche('Chapelets', 'Retour ne ramène pas de la page Publier au Marché, la seconde fois')
    onglet('Messages')
    affiche('Continuer avec Google', 'Tawfeex ne propose pas d’entrer')
    capture('09-Tawfeex-entrer')
    retour()
    au_premier_plan('CommunityActivity')
    affiche('Chapelets')
    assert not chercher('Continuer avec Google', essais=1), 'Retour n’a pas fermé la feuille'
    shell('settings', 'put', 'system', 'accelerometer_rotation', '0')
    try:
        shell('settings', 'put', 'system', 'user_rotation', '1')
        time.sleep(2.5)
        au_premier_plan('CommunityActivity')
        affiche('Chapelets', 'Écran tourné, le Marché a disparu')
        capture('09-Tawfeex-couche')
    finally:
        shell('settings', 'put', 'system', 'user_rotation', '0')
        time.sleep(2)
    retour()
    affiche('Pour toi', 'Retour ne ramène pas du Marché au fil')
    retour()
    au_premier_plan('MainActivity')
    print('PASS Tawfeex sans compte ni réseau : onglets, brouillon gardé, feuille d’entrée, écran tourné, retour pas à pas', flush=True)


def arreter_le_moteur():
    lignes = [l.split() for l in shell('ps', '-A', '-o', 'PID,NAME').splitlines() if 'sandboxed_process' in l]
    assert lignes, 'Aucun moteur web en marche'
    shell('su', '0', 'kill', '-9', *(l[0] for l in lignes))


def moteur_arrete():
    """Quand la mémoire manque, Android arrête le moteur qui dessine les pages. TURÂTH reste ouvert, et la page revient seule là où l'on était."""
    arreter = arreter_le_moteur

    temps = []

    def reste(quoi, sinon):
        temps.append(attendre(quoi, 60, sinon))
        assert shell('pidof', PAQUET) == application, 'L’application s’est fermée avec son moteur web'
    couper()
    revenir()
    aller('Mes livres')
    affiche('LIVRE-ESSAI')
    application = shell('pidof', PAQUET)
    assert application, 'TURÂTH ne tourne pas'
    arreter()
    reste('LIVRE-ESSAI', 'La page ouverte ne revient pas')
    # Pendant que l'on est ailleurs : la page attend le retour. Deux arrêts trop proches ramèneraient à l'accueil.
    time.sleep(31)
    shell('input', 'keyevent', 'KEYCODE_HOME')
    time.sleep(1)
    arreter()
    time.sleep(2)
    shell('am', 'start', '-W', '-n', PAQUET + '/org.turath.app.MainActivity')
    au_premier_plan('MainActivity')
    reste('LIVRE-ESSAI', 'Au retour, la page ouverte ne revient pas')
    # Tawfeex, et la page qui attend derrière lui.
    time.sleep(31)
    toucher('Accueil')
    toucher('Tawfeex')
    ouverture = attendre('Pour toi', 60, 'Tawfeex ne s’ouvre pas')
    au_premier_plan('CommunityActivity')
    arreter()
    reste('Pour toi', 'Tawfeex ne revient pas')
    au_premier_plan('CommunityActivity')
    retour()
    au_premier_plan('MainActivity')
    assert accueil(12), 'Derrière Tawfeex, la page ne revient pas'
    assert shell('pidof', PAQUET) == application, 'L’application s’est fermée avec son moteur web'
    capture('11-Moteur-reparti')
    print(f'Page revenue en {temps[0]:.0f} s, puis {temps[1]:.0f} s ; Tawfeex ouvert en {ouverture:.0f} s, revenu en {temps[2]:.0f} s', flush=True)
    print('PASS moteur web arrêté par Android : la page revient où l’on était, ouverte, en arrière-plan et derrière Tawfeex', flush=True)


def moteur_souvent():
    """Dix fois de suite, à la demande : une page qui ne revient que de temps en temps ne se voit pas en un seul essai."""
    couper()
    venus, manques = [], []
    for tour in range(10):
        revenir()
        toucher('Accueil')
        time.sleep(31)
        toucher('Tawfeex')
        attendre('Pour toi', 60, 'Tawfeex ne s’ouvre pas')
        arreter_le_moteur()
        try:
            venus.append(attendre('Pour toi', 25, 'Tawfeex ne revient pas'))
        except AssertionError:
            manques.append(tour + 1)
            noeuds = [(n.get('class', '').split('.')[-1], n.get('bounds'), ' | '.join(filter(None, dits(n)))[:50]) for n in ecran().iter('node')]
            print('Tour', tour + 1, ':', len(noeuds), 'éléments à l’écran', noeuds[:12], flush=True)
            capture(f'12-Tour-{tour + 1}')
            # Ce que fait la page quand on la touche, puis quand on la quitte et qu'on y revient.
            shell('input', 'tap', '276', '165')
            time.sleep(3)
            capture(f'12-Tour-{tour + 1}-touche')
            print('  touchée :', chercher('Pour toi', essais=1), flush=True)
            shell('input', 'keyevent', 'KEYCODE_HOME')
            time.sleep(2)
            shell('am', 'start', '-W', '-n', PAQUET + '/org.turath.app.MainActivity')
            time.sleep(4)
            print('  quittée puis reprise :', chercher('Pour toi', essais=1), flush=True)
            for ligne in [l for l in adb('logcat', '-d', '-t', '2500').decode(errors='replace').splitlines() if re.search(r'chromium|cr_|WebView|RenderProc|ccessib', l)][-40:]:
                print('  ', ligne[:210], flush=True)
        retour()
        au_premier_plan('MainActivity')
        assert accueil(12), 'Derrière Tawfeex, la page ne revient pas'
    print('Tawfeex revenu', len(venus), 'fois sur 10, en', ' '.join(f'{v:.0f}' for v in venus), 's', flush=True)
    assert not manques, f'Tawfeex n’est pas revenu aux tours {manques}'
    print('PASS dix arrêts du moteur web : Tawfeex revient dix fois', flush=True)


def exemples():
    """Avec le réseau, comme un visiteur : la voix d'un compte d'exemple se lit, un doigt sur l'onde l'avance au lieu de la reprendre au début, et le film se lit."""
    def ouvrir(n, titre):
        code = base64.urlsafe_b64encode(bytes.fromhex(f'00000000000040008001{n:012d}')).decode().rstrip('=')
        shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', f"'org.turath.cercle://publication?p={code}'", PAQUET)
        au_premier_plan('CommunityActivity')
        return chercher(titre, essais=14)

    def rangee():
        """Le bouton de la voix et le temps qu'elle affiche : leurs bords et leurs mots."""
        bouton = temps = None
        for n in ecran().iter('node'):
            if n.get('package') == PAQUET and centre(n):
                bords = [int(x) for x in re.findall(r'-?\d+', n.get('bounds'))]
                for d in dits(n):
                    if d.startswith('Écouter Modou Sarr'):
                        bouton = bords
                    elif re.fullmatch(r'\d:\d\d', d):
                        temps = bords, int(d[0]) * 60 + int(d[2:])
        assert bouton and temps, 'La voix ne s’affiche pas'
        return bouton, temps
    connecter()
    try:
        if not ouvrir(219, 'Pour ceux qui sont loin'):
            dire_ecran()
            print('NON FAIT voix des comptes d’exemple : ils sont masqués, retirés, ou le serveur ne répond pas', flush=True)
            return
        affiche('Exemple', 'La mention « Exemple » manque')
        bouton, (temps, entier) = rangee()
        x, y = (bouton[0] + bouton[2]) // 2, (bouton[1] + bouton[3]) // 2
        shell('input', 'tap', x, y)
        time.sleep(2)
        shell('input', 'tap', bouton[2] + round((temps[0] - bouton[2]) * .6), y)
        time.sleep(1.5)
        shell('input', 'tap', x, y)  # en pause, l'écran se lit
        time.sleep(1)
        la = rangee()[1][1]
        capture('09-Tawfeex-voix')
        assert entier * .5 <= la < entier, f'Un doigt aux six dixièmes d’une voix de {entier} s la mène à {la} s'
        assert ouvrir(217, 'Il n’avait pas tourné depuis 1987'), 'Le film d’un compte d’exemple ne s’ouvre pas'
        toucher('Lire la vidéo')
        time.sleep(2.5)
        capture('09-Tawfeex-film')
        assert not chercher('Cette vidéo ne se lit pas', essais=1), 'Le film ne se lit pas'
        print(f'PASS comptes d’exemple lus en ligne : la voix avance où l’on touche ({la} s sur {entier}), le film se lit', flush=True)
    finally:
        couper()
        revenir()


def tailles():
    """L'accueil aux quatre tailles, peint une seule fois."""
    fermer()
    lancer()
    vues = []
    for taille in ('960x1536', '1280x800', '393x852', '800x1280'):
        shell('wm', 'size', taille)
        time.sleep(2.5)
        if not accueil(3):
            # Android 15 garde parfois l'ancien arbre d'accessibilité : l'image est gardée aussi, puis l'application repart.
            capture('10-Change-' + taille)
            vues.append(captures / f'10-Change-{taille}.png')
            fermer()
            lancer()
        assert '%dx%d' % capture('10-Accueil-' + taille) == taille
        vues.append(captures / f'10-Accueil-{taille}.png')
        au_premier_plan('MainActivity')
    subprocess.run(['java', '-Djava.awt.headless=true', Path(__file__).with_name('HomePaintTest.java'), *vues], check=True, timeout=60)
    print('PASS accueil aux quatre tailles', flush=True)


def hauteur(nom):
    """La hauteur d'une ligne de texte de la page, en points d'écran. Android lit un texte tel qu'il s'affiche, donc parfois en capitales."""
    nom = nom.casefold()
    for _ in range(12):
        with suppress(ET.ParseError, subprocess.CalledProcessError):
            for n in ecran().iter('node'):
                if n.get('package') == PAQUET and nom in [t.casefold() for t in dits(n)]:
                    _, haut, _, bas = map(int, re.findall(r'-?\d+', n.get('bounds')))
                    if bas > haut:
                        return bas - haut
        time.sleep(.6)
    raise RuntimeError('Texte attendu : ' + nom)


def grands_caracteres():
    """Un téléphone réglé en grands caractères, comme chez beaucoup d'aînés. Les lettres de l'application suivent, jusqu'à une fois et demie :
    au-delà, c'est « Affichage » qui agrandit tout l'écran."""
    lignes = {}
    try:
        # La hauteur pour laquelle toucher() fait défiler un menu.
        shell('wm', 'size', '480x1280')
        for echelle in ('1.0', '1.3', '2.0'):
            shell('settings', 'put', 'system', 'font_scale', echelle)
            time.sleep(2)
            fermer()
            lancer()
            capture('11-Accueil-lettres-' + echelle)
            toucher('Reprendre')
            time.sleep(1.5)
            capture('11-Coran-lettres-' + echelle)
            revenir()
            aller('Affichage')
            lignes[echelle] = hauteur('Accessibilité')
    finally:
        shell('settings', 'put', 'system', 'font_scale', '1.0')
        shell('wm', 'size', '800x1280')
        time.sleep(2)
        fermer()
        lancer()
    grand, tres_grand = (lignes[e] / lignes['1.0'] for e in ('1.3', '2.0'))
    assert 1.15 < grand < 1.45 and 1.35 < tres_grand < 1.65, ('Les lettres ne suivent pas le téléphone', lignes)
    print(f'PASS téléphone réglé en grands caractères : une ligne de {lignes["1.0"]} points en prend {lignes["1.3"]}, puis {lignes["2.0"]}', flush=True)


def sans_panne():
    """Ni arrêt brutal, ni classe ou fonction que la réduction du code aurait retirée."""
    assert PAQUET not in adb('logcat', '-d', '-b', 'crash').decode(errors='replace'), adb('logcat', '-d', '-b', 'crash').decode(errors='replace')[-3000:]
    manque = re.compile(r'ClassNotFoundException|NoClassDefFoundError|NoSuchMethodError|NoSuchFieldError|UnsatisfiedLinkError')
    lignes = [l for l in adb('logcat', '-d').decode(errors='replace').splitlines() if manque.search(l) and ('org.turath' in l or 'k2fsa' in l)]
    assert not lignes, lignes[:8]


rates = []


def passage(faire, *a):
    """Chaque passage est indépendant : s'il échoue, on le note, on repart de l'accueil, et l'on voit tous les arrêts en une fois."""
    try:
        faire(*a)
    except (AssertionError, RuntimeError, subprocess.SubprocessError) as e:
        # Ce qui a manqué d'abord compte plus que ce qui a manqué ensuite, en rangeant.
        causes = [e]
        while causes[-1].__context__:
            causes.append(causes[-1].__context__)
        rates.append(f'{faire.__name__} : ' + ' ; puis '.join(str(c) for c in reversed(causes)))
        print('RATÉ', rates[-1], flush=True)
        with suppress(Exception):
            capture('Rate-' + faire.__name__)
        fermer()
        lancer()


def installer(apk, *options):
    # Un APK de mise au point demande « -t » ; celui que l'on donne s'installe comme n'importe quelle application.
    assert 'Success' in adb('install', *options, apk).decode(), apk


def retour_de_connexion():
    """Qui répond à l'adresse où Google et Facebook ramènent après une connexion. Deux réponses, et Android demanderait laquelle ouvrir."""
    vus = shell('cmd', 'package', 'query-activities', '--brief', '-a', 'android.intent.action.VIEW', '-c', 'android.intent.category.BROWSABLE', '-d', 'org.turath.cercle://auth')
    return set(re.findall(r'(org\.turath\.[\w.]+)/', vus))


def a_cote(apk):
    """« TURÂTH Essai », à côté de l'application en place : il démarre vide, ne voit rien d'elle, et elle garde tout, même après son retrait."""
    global PAQUET
    en_place, PAQUET = PAQUET, 'org.turath.app.essai'
    try:
        installer(apk)
        assert retour_de_connexion() == {en_place}, f'Le retour de connexion doit n’aller qu’à l’application en place : {retour_de_connexion()}'
        lancer()
        capture('02-A-cote')
        aller('Favoris et notes')
        affiche('Rien pour l’instant', 'TURÂTH Essai voit les versets de l’application en place')
        aller('Heures de prière')
        affiche('Choisir ma ville', 'TURÂTH Essai voit la ville de l’application en place')
        sans_panne()
        fermer()
    finally:
        PAQUET = en_place
    assert rappels(), 'Les rappels de l’application en place ont disparu'
    revenir()
    retrouver()
    assert 'Success' in adb('uninstall', 'org.turath.app.essai').decode()
    revenir()
    retrouver()
    print('PASS TURÂTH Essai s’installe à côté, puis s’en va : l’application en place garde tout', flush=True)


nouveau, *autres = sys.argv[1:]
essai = next((a for a in autres if a.endswith(('TURATH-Essai.apk', 'app-acote.apk'))), None)
precedent = next((a for a in autres if a != essai), None)
assert shell('getprop', 'ro.kernel.qemu') == '1', 'Seulement sur un émulateur'
shell('input', 'keyevent', 'KEYCODE_WAKEUP')
shell('wm', 'dismiss-keyguard')
Path('LIVRE-ESSAI.txt').write_text('Bleu vert rouge\nUn deux trois\n', encoding='utf-8')  # texte inventé
pdf_fixture.write(Path('TURATH-QA.pdf'))
poser(Path('LIVRE-ESSAI.txt'))
poser(Path('TURATH-QA.pdf'))
shell('wm', 'size', '800x1280')
shell('wm', 'density', '160')
couper()
try:
    installer(precedent, '-t') if precedent else installer(nouveau)
    lancer()
    capture('00-Accueil')
    remplir()
    if essai:
        passage(a_cote, essai)
    if precedent:
        installer(nouveau, '-r')
        print('PASS installé par-dessus le précédent', flush=True)
        rappels_la('La mise à jour a perdu les rappels')
        # Et si la nouvelle version ne convient pas ? La précédente se remet par-dessus.
        lancer()
        retrouver()
        installer(precedent, '-r', '-t')
        lancer()
        retrouver()
        installer(nouveau, '-r')
        print('PASS retour à la version précédente, puis à la nouvelle : rien ne manque', flush=True)
    else:
        fermer()
    drapeaux = re.search(r'pkgFlags=\[(.*?)\]', shell('dumpsys', 'package', PAQUET)).group(1).split()
    assert 'DEBUGGABLE' not in drapeaux and 'TEST_ONLY' not in drapeaux, drapeaux
    lancer()
    retrouver()
    tous = (essayer_rappel, ecouter, lire_pdf, sauvegarder, wirds, cercle, moteur_arrete, exemples, sans_panne, grands_caracteres, tailles, sans_panne)
    voulus = os.environ.get('PASSAGES', '').split()
    a_la_demande = (moteur_souvent,)
    assert set(voulus) <= {faire.__name__ for faire in tous + a_la_demande}, voulus
    for faire in (tous + a_la_demande if voulus else tous):
        if not voulus or faire.__name__ in voulus:
            passage(faire)
    assert not rates, ' ; '.join(rates)
finally:
    with suppress(Exception):
        capture('Fin')
    with suppress(Exception):
        Path('device-screens/journal.txt').write_bytes(adb('logcat', '-d', '-v', 'time', '-t', '4000'))
    with suppress(Exception):
        fermer()
    if os.environ.get('VUES') == 'true':
        with suppress(Exception):
            subprocess.run(['java', '-Djava.awt.headless=true', Path(__file__).with_name('Vues.java'), *sorted(captures.glob('*.png'))], check=True, timeout=120)
