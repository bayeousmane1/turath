"""Ajouter des œuvres et corriger leur texte, dans un navigateur : un fichier seul, tout un dossier, un texte collé, un livre, une œuvre reçue ; ce qui manque,
ce qui attend son enregistrement, ce qui est déjà là ; et le bouton Retour partout. Chaque écran se lit dans les trois thèmes, sans rien exclure du contrôle."""
import io
import json
import math
import tempfile
import wave
import zipfile
from pathlib import Path

from controles import THEMES, attendre, lisible, pose, poser_theme

# Des phrases d'essai. La troisième arrive sans rien entre ses deux moitiés, ni dans l'arabe ni dans la phonétique.
VERS = [('الْوَلَدُ يَفْتَحُ الْبَابَ', 'يَكْتُبُ الدَّرْسَ فِي الْبَيْتِ', 'al-waladu yaftaḥu l-bāba, yaktubu d-darsa fī l-bayti'),
        ('الْفَلَّاحُ يَزْرَعُ الْقَمْحَ', 'يَجْمَعُ الْخَشَبَ تَحْتَ الشَّجَرَةِ', 'al-fallāḥu yazraʿu l-qamḥa, yajmaʿu l-khashaba taḥta sh-shajarati'),
        ('النَّجَّارُ يَحْمِلُ السَّلَّةَ', 'يَرْسُمُ الْجِسْرَ فِي السُّوقِ', 'an-najjāru yaḥmilu s-sallata yarsumu l-jisra fī s-sūqi'),
        ('الْحَارِسُ يَغْسِلُ الثَّوْبَ', 'يَقْرَأُ الْكِتَابَ قُرْبَ النَّهْرِ', 'al-ḥārisu yaghsilu th-thawba, yaqraʾu l-kitāba qurba n-nahri')]
DEBUTS = [200, 3100, 5900, 8800]
QUI = ['الْوَلَدُ', 'الْفَلَّاحُ', 'النَّجَّارُ', 'الْحَارِسُ', 'الْخَبَّازُ', 'الطَّبِيبُ', 'الْبَنَّاءُ', 'السَّائِقُ', 'الْبَحَّارُ', 'الرَّسَّامُ', 'الْمُعَلِّمُ', 'الْخَيَّاطُ', 'الصَّيَّادُ', 'التَّاجِرُ', 'الْحَدَّادُ', 'الرَّاعِي', 'الْبُسْتَانِيُّ', 'السَّاعِي', 'الطَّبَّاخُ', 'الْحَطَّابُ']
FAIT = ['يَفْتَحُ الْبَابَ', 'يَزْرَعُ الْقَمْحَ', 'يَحْمِلُ السَّلَّةَ', 'يَغْسِلُ الثَّوْبَ', 'يَخْبِزُ الرَّغِيفَ', 'يَكْتُبُ الْوَرَقَةَ', 'يَبْنِي الْجِدَارَ', 'يَقُودُ الْعَرَبَةَ', 'يَطْوِي الشِّرَاعَ', 'يَرْسُمُ الْجِسْرَ', 'يَشْرَحُ الدَّرْسَ', 'يَقِيسُ الْقُمَاشَ', 'يَرْمِي الشَّبَكَةَ']
OU = ['فِي الْبَيْتِ', 'تَحْتَ الشَّجَرَةِ', 'فِي السُّوقِ', 'قُرْبَ النَّهْرِ', 'أَمَامَ الْمَخْبَزِ', 'بَعْدَ الظُّهْرِ', 'فَوْقَ السَّطْحِ', 'عِنْدَ الْجِسْرِ', 'خَلْفَ الْحَدِيقَةِ', 'قَبْلَ الْمَسَاءِ', 'عَلَى الطَّرِيقِ']
ENTETE = '''Titre : Le jardin
Titre arabe : الْحَدِيقَةُ
Cheikh : Camille
Voie : Essai
Recueil : Les heures du jour
Rang : 2
Source du texte : Phrases d’essai, page 4
Source de la traduction : Traduction d’essai
'''
GARDE = """()=>new Promise(ok=>{const o=indexedDB.open('turath-oeuvres-1');o.onsuccess=()=>{const t=o.result.transaction(['textes','sons']),a=t.objectStore('textes').getAll(),b=t.objectStore('sons').getAllKeys();t.oncomplete=()=>{o.result.close();ok([a.result,b.result])}}})"""
# Le texte d'un endroit, morceau par morceau : une carte hors de l'écran n'est pas dessinée, et innerText la dirait vide.
LIRE = """z=>{const w=document.createTreeWalker(z,NodeFilter.SHOW_TEXT),l=[];while(w.nextNode())if(!w.currentNode.parentElement.closest('[hidden]'))l.push(w.currentNode.textContent.trim());return l.filter(Boolean).join(' ').replace(/\\u00a0/g,' ')}"""
ENFANT = 'الطِّفْلُ يَنَامُ'
OUVRIR = "for(const d of document.querySelectorAll('#oe-page details,#oe-dialog details'))d.open=true"


def vers(k, n):
    """n vers pour la k-ième œuvre : aucune n'a ceux d'une autre."""
    return [(f'{QUI[(a + k) % 20]} {FAIT[(a * 3 + k) % 13]}', f'{FAIT[(a + 5 * k + 4) % 13]} {OU[(a + k * 2) % 11]}') for a in (i * 7 + k * 31 for i in range(n))]


def texte(k, n, titre='', source='Jeu d’essai'):
    return ((f'Titre : {titre}\nCheikh : Dominique\nSource du texte : {source}\n\n' if titre else '') + '\n'.join(' * '.join(v) for v in vers(k, n))).encode()


def sous_titres(lignes, debuts, fin):
    h = lambda ms: f'00:00:{ms // 1000:02},{ms % 1000:03}'
    return '\r\n'.join(f'{i + 1}\r\n{h(a)} --> {h(b - 1)}\r\n{s}\r\n' for i, (s, a, b) in enumerate(zip(lignes, debuts, [*debuts[1:], fin]))).encode('utf-8-sig')


def docx(s):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w') as z:
        z.writestr('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
                   + ''.join(f'<w:p><w:r><w:t xml:space="preserve">{l}</w:t></w:r></w:p>' for l in s.split('\n')) + '</w:body></w:document>')
    return b.getvalue()


def son(secondes, ton=9):
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1, 1, 8000, 0, 'NONE', ''))
        w.writeframes(bytes(128 + int(40 * math.sin(i / ton)) for i in range(int(8000 * secondes))))
    return b.getvalue()


class Ecran:
    """La page sous les doigts : ce qu'on touche, ce qu'on lui donne, ce qu'elle dit et ce qu'elle garde."""

    def __init__(self, browser, route, entry, width, height, capture):
        self.p = p = browser.new_page(viewport=dict(width=width, height=height))
        self.entree, self.large, self.capture, self.erreurs = entry, width, capture, []
        p.on('pageerror', lambda x: self.erreurs.append(str(x)))
        p.route('**/*', route)
        p.set_default_timeout(8000)

    def toucher(self, k):
        self.p.locator(f'[data-oe="{k}"]').first.click()

    def aller(self, ou):
        self.p.evaluate('h=>{location.hash=h}', ou)

    def depart(self):
        self.aller('oeuvres/ajouter')
        self.p.wait_for_selector('.oe-depart')

    def choisir(self, *fichiers, ou='#oe-fichiers'):
        self.p.set_input_files(ou, [dict(name=n, mimeType='application/octet-stream', buffer=o) for n, o in fichiers])

    def attendre(self, condition, delai=6000):
        attendre(self.p, condition, delai)

    def cartes(self, n):
        """La lecture est finie, et la liste a n œuvres."""
        self.attendre(f"document.querySelectorAll('.oe-oeuvre').length==={n}&&document.querySelector('#oe-cours').hidden")

    def dit(self, s, ou='#oe-page'):
        self.attendre(f'(document.querySelector({json.dumps(ou)})?.textContent||"").replace(/\\u00a0/g," ").includes({json.dumps(s, ensure_ascii=False)})')

    def coller(self, s):
        self.aller('oeuvres/ajouter/coller')
        self.p.wait_for_selector('#oe-colle')
        self.p.fill('#oe-colle', s)
        self.toucher('apercu')
        self.p.wait_for_selector('.oe-reconnue')

    def une(self, titre, vers):
        """Une œuvre de plus, sans détour : on finit sur sa lecture."""
        self.depart()
        self.choisir((titre + '.txt', f'Titre : {titre}\nCheikh : Dominique\nSource du texte : Jeu d’essai\n\n{vers}'.encode()))
        self.p.wait_for_selector('.oe-reconnue')
        self.toucher('sauver')
        self.p.wait_for_selector('#oe-v0')

    def remplir(self, titre, maitre='Camille', source='Un message'):
        for k, v in dict(titre=titre, maitre=maitre, source=source).items():
            self.p.fill('#oe-' + k, v)

    def lire(self, ou):
        return (self.p.locator(ou).first if isinstance(ou, str) else ou).evaluate(LIRE)

    def valeurs(self, ids):
        return [self.p.input_value('#oe-' + k) for k in ids.split()]

    def partout(self, ou, zone='#oe-page'):
        """Tout déplié, dans les trois thèmes : contraste, cibles et débordement."""
        self.p.evaluate(OUVRIR)
        for theme in THEMES:
            poser_theme(self.p, theme)
            lisible(self.p, zone, (theme, ou, self.large), degrades=True)
        poser_theme(self.p, 'ivory')

    def photo(self, nom):
        self.capture(self.p, f'oe-{nom}{self.large}')

    def retour(self):
        """Le bouton Retour d'Android : une feuille ouverte se ferme, et seulement elle ; sinon on revient d'un écran."""
        pose(self.p)
        feuille, ou = self.p.locator('#oe-dialog[open]').count(), self.p.evaluate('location.hash')
        self.p.go_back()
        self.attendre("!document.querySelector('#oe-dialog')&&location.hash" + ('===' if feuille else '!==') + json.dumps(ou))
        pose(self.p)

    def garde(self, titre):
        """L'œuvre de ce titre, telle que l'appareil la garde."""
        l = [d for d in self.p.evaluate(GARDE)[0] if d['f']['titre'] == titre]
        assert len(l) == 1, (titre, len(l))
        return l[0]


def entree(e):
    """Un seul bouton pour tout ; la fiche sous les yeux ; le reste replié."""
    p = e.p
    p.goto(e.entree + '#oeuvres/ajouter')
    p.wait_for_selector('#oe-fichiers', state='attached')
    assert p.locator('#oe-fichiers').evaluate('x=>x.multiple&&!x.accept'), 'le bouton prend tout, et plusieurs fichiers à la fois'
    assert p.locator('.oe-papier').is_visible() and not p.locator('.oe-formats').is_visible()
    e.photo('ajouter')
    p.evaluate("()=>{window.copie='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copie=t}}})}")
    e.toucher('modele')
    e.attendre("copie.startsWith('Titre :')")
    modele = p.evaluate('copie')
    assert all(f'\n{k} :' in modele for k in ('Titre arabe', 'Cheikh', 'Source du texte', 'Voix', 'Source de la voix')), modele
    with p.expect_download() as d:
        e.toucher('modele-partager')
    assert d.value.suggested_filename == 'TURATH-fiche.txt' and Path(d.value.path()).read_text(encoding='utf-8') == modele
    e.toucher('consigne')
    e.attendre("copie.startsWith('Mets ce document au format de la fiche TURÂTH.')")
    p.locator('.oe-bloc summary').click()
    assert p.locator('.oe-formats figure').count() == 5
    e.partout('entrée')
    e.photo('formats')


def un_fichier(e):
    """Des sous-titres seuls : on arrive sur l'œuvre. Les vers, les moitiés, la phonétique et les temps sont reconnus ; le seul doute est nommé."""
    p = e.p
    e.choisir(('essai.pdf', b'%PDF-1.4\n%%EOF'))
    e.dit('Un PDF montre des pages, pas un texte.', '#oe-refus')
    e.toucher('refus')
    e.attendre("!document.querySelector('#oe-refus section')")
    e.choisir(('coupee.json', b'{"schema":"turath-oeuvre-1","id":'), ('fautifs.srt', sous_titres([' * '.join(v[:2]) for v in VERS], DEBUTS, 11500).replace(b'00:00:05,900', b'00:0x:05,900')))
    e.dit('2 fichiers n’ont pas été lus', '#oe-refus')
    refus = e.lire('#oe-refus')
    assert 'coupee.json Impossible de lire ce fichier.' in refus and 'fautifs.srt Ligne 10 : ce temps ne se lit pas' in refus, refus
    e.toucher('refus')
    e.attendre("!document.querySelector('#oe-refus section')")
    e.choisir(('Les métiers.srt', sous_titres([(' ' if i == 2 else ' * ').join(v[:2]) + '\r\n' + v[2] for i, v in enumerate(VERS)], DEBUTS, 11500)))
    p.wait_for_selector('.oe-reconnue')
    vus = e.lire('.oe-vus')
    assert p.locator('#oe-nombre').text_content() == '4 vers reconnus' and 'Vers en deux moitiés · 3 sur 4' in vus and 'Phonétique' in vus and 'Français' not in vus and 'Temps de la voix' in vus, vus
    assert p.locator('.oe-lu').count() == 1 and 'Où finit la première moitié ?' in e.lire('.oe-doute'), e.lire('#oe-apercu')
    # Le nom du fichier propose un titre, et le dit. Il ne propose jamais un cheikh.
    assert e.valeurs('titre maitre') == ['Les métiers', ''] and 'D’après le nom du fichier : vérifie-le' in e.lire('#oe-titre-dit')
    # L'arabe à relire se lit d'aussi près que celui de la lecture : chaque voyelle compte.
    taille = lambda ou: float(p.locator(ou).first.evaluate('z=>getComputedStyle(z).fontSize').removesuffix('px'))
    assert taille('.oe-extrait .oe-moities') >= 20
    e.photo('relire')
    e.partout('une œuvre')
    e.toucher('editer:2')
    assert taille('#oe-mots button') >= 20
    mots = p.locator('#oe-mots button')
    assert mots.count() == 7 and p.locator('#oe-mots [aria-pressed=true]').count() == 7
    e.toucher('mot:3')
    assert e.valeurs('champ0 champ1 champ2') == list(VERS[2])
    assert p.locator('#oe-mots [aria-pressed=true]').count() == 3
    e.photo('mots')
    e.partout('un vers', '#oe-dialog')
    # Ce qui ne va pas se dit là où l'on est : dans la feuille.
    p.fill('#oe-champ0', '')
    e.toucher('valider:2')
    e.dit('Il faut au moins la première moitié du vers.', '#oe-dialog .oe-alerte')
    p.fill('#oe-champ0', VERS[2][0])
    e.toucher('valider:2')
    e.attendre("document.querySelectorAll('.oe-lu').length===4&&!document.querySelector('.oe-doute')")
    assert 'sur 4' not in e.lire('.oe-vus')
    pose(p)

    # Ce qui manque est dit en bas, et montré du doigt. Les temps des sous-titres calent la voix, qui doit avoir un nom.
    e.toucher('sauver')
    assert e.lire('#oe-dit') == 'Il manque le cheikh et la source.' and p.evaluate("document.activeElement.matches('#oe-maitre[aria-invalid=true]')")
    p.fill('#oe-maitre', 'Camille')
    p.fill('#oe-source', 'Phrases d’essai')
    e.choisir(('voix.wav', son(12)), ou='#oe-son0')
    e.dit('Calée par ses sous-titres : à vérifier à l’oreille', '#oe-chants')
    e.toucher('sauver')
    assert e.lire('#oe-dit') == 'Il manque le nom de la voix.' and p.evaluate("document.activeElement.matches('#oe-nom0[aria-invalid=true]')")
    p.fill('#oe-nom0', 'Groupe')
    e.toucher('style:0-kurel')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    d = e.garde('Les métiers')
    voix = d['f']['pistes'][0]
    assert d['f']['maitre'] == 'Camille' and voix['nom'] == 'Groupe · à vérifier' and voix['reperes'] == [[ms, i, 1] for i, ms in enumerate(DEBUTS)], d['f']
    assert [v[:3] for v in d['f']['vers']] == [list(v) for v in VERS] and d['fiche'] == {'voix': {voix['id']: {'style': 'kurel'}}} and not {'attente', 'relire'} & set(d), d


def corriger(e):
    """Un vers se corrige depuis la lecture ; tout le texte se reprend sur sa page, où l'on se ravise sans rien perdre. La voix et les notes suivent leurs vers."""
    p = e.p
    page = p.evaluate('location.hash')
    e.toucher('menu:1')
    e.toucher('corriger')
    p.locator('#oe-dialog summary').click()
    p.fill('#oe-champ3', 'Le paysan sème le blé.')
    e.toucher('valider:1')
    e.attendre("document.querySelector('#oe-v1').innerText.includes('Le paysan sème le blé.')")
    pose(p)
    assert not p.locator('#oe-dialog').count() and e.garde('Les métiers')['f']['vers'][1][3] == 'Le paysan sème le blé.'
    e.toucher('menu:1')
    p.fill('#oe-note', 'À revoir')
    e.toucher('note')
    pose(p)

    reprendre = lambda: (e.toucher('plus'), p.locator('#oe-dialog a[href$="/texte"]').click(), p.wait_for_selector('.oe-reconnue'))
    lus = lambda n: e.attendre(f"document.querySelectorAll('.oe-extrait').length==={n}&&document.querySelector('#oe-nombre').textContent==='{n} vers'")
    # La voix se tait quand on corrige : rien, sur cette page, ne l'arrêterait.
    p.evaluate("()=>{const jouer=HTMLMediaElement.prototype.play;window.sons=new Set();HTMLMediaElement.prototype.play=function(){sons.add(this);return jouer.call(this)}}")
    e.toucher('jouer')
    e.attendre('[...sons].some(s=>!s.paused)')
    reprendre()
    e.attendre('[...sons].every(s=>s.paused)')
    e.toucher('editer:0')
    e.toucher('inserer:0')
    e.retour()
    lus(4)
    e.toucher('editer:0')
    e.toucher('inserer:0')
    p.fill('#oe-champ0', 'الطِّفْلُ يَنَامُ')
    e.toucher('ajouter-vers:0')
    lus(5)
    pose(p)
    e.toucher('editer:4')
    assert not p.locator('[data-oe="titre:4"]').count(), 'après le dernier vers, un titre n’annoncerait rien'
    e.retour()
    # Quitter sans enregistrer : les corrections attendent.
    e.retour()
    p.wait_for_selector('#oe-v0')
    e.dit('Tes corrections ne sont pas enregistrées', '#status')
    assert len(e.garde('Les métiers')['f']['vers']) == 4
    reprendre()
    e.dit('Tes corrections sont là, comme tu les avais laissées.')
    lus(5)
    e.photo('corriger')
    # Retiré, puis remis ; pris pour un titre, puis de nouveau un vers : rien n'a bougé.
    e.toucher('editer:2')
    assert 'Ce vers porte ta note' in e.lire('.oe-porte')
    e.toucher('retirer:2')
    lus(4)
    pose(p)
    e.toucher('remettre')
    lus(5)
    e.toucher('editer:3')
    e.toucher('titre:3')
    e.dit('1 titre', '.oe-vus')
    pose(p)
    e.toucher('en-vers:0')
    e.attendre("!document.querySelector('.oe-titre-lu')")
    lus(5)
    e.toucher('editer:3')
    assert e.valeurs('champ0 champ1 champ2') == list(VERS[2])
    e.toucher('titre:3')
    e.dit('1 titre', '.oe-vus')
    pose(p)
    e.toucher('sauver')
    p.wait_for_selector('#oe-v3')
    assert p.evaluate('location.hash') == page and not p.locator('#oe-v4').count()
    d = e.garde('Les métiers')
    assert [v[0] for v in d['f']['vers']] == [VERS[0][0], 'الطِّفْلُ يَنَامُ', VERS[1][0], VERS[3][0]] and d['f']['parties'] == [[3, ' '.join(VERS[2][:2])]], d['f']
    # Le vers devenu titre n'est plus un vers : son repère ne montre plus rien. Les autres ont suivi.
    assert d['f']['pistes'][0]['reperes'] == [[200, 0, 1], [3100, 2, 1], [5900, -1, 0], [8800, 3, 1]] and d['notes'] == {'2': 'À revoir'}, (d['f']['pistes'][0]['reperes'], d['notes'])


def dossier(e):
    """Deux textes, trois sons et un fichier que l'on ne sait pas lire, choisis d'un coup."""
    p = e.p
    e.depart()
    p.evaluate("""()=>{window.vus=[];new MutationObserver(()=>{const z=document.querySelector('#oe-cours');if(z&&!z.hidden)vus.push(z.textContent.replace(/\\s+/g,' ').trim())})
      .observe(document.querySelector('#oe-page'),{subtree:true,childList:true,characterData:true,attributes:true})}""")
    fiche = ENTETE + 'Voix : Groupe du soir, Kurel\nSon : groupe.wav\nSource de la voix : Enregistrée au quartier\nVoix : Maxime, Rajass\nCouleur du papier : bleu\n\n' + '\n\n'.join(
        f'{i + 1}\n{" * ".join(v)}\n-\nTraduction d’essai numéro {i + 1}.' for i, v in enumerate(vers(1, 4)))
    e.choisir(('Le jardin.docx', docx(fiche)), ('notes.doc', b'\xd0\xcf\x11\xe0' + bytes(600)), ('Le port.txt', texte(2, 3)), ('groupe.wav', son(12, 8)),
              ('Le port - Rajass Dominique.wav', son(7, 7)), ('AUD-20260101-WA0007.wav', son(5, 6)))
    e.cartes(2)
    assert [f'{n} sur 6' in ' '.join(p.evaluate('vus')) for n in range(1, 7)] == [True] * 6 and 'Je lis tes fichiers' in p.evaluate('vus')[-1], p.evaluate('vus')
    jardin, port = p.locator('.oe-oeuvre').nth(0), p.locator('.oe-oeuvre').nth(1)
    assert '4 vers · 2 voix' in e.lire(jardin) and '1 voix attend son enregistrement' in e.lire(jardin) and 'Prête' in e.lire(jardin), e.lire(jardin)
    assert vers(1, 1)[0][0] in e.lire(jardin), 'le premier vers se lit sur la carte'
    assert '3 vers · 1 voix' in e.lire(port) and 'Il manque le cheikh et la source' in e.lire(port) and 'Un titre est deviné : vérifie-le.' in e.lire('#oe-compte'), e.lire(port)
    refus = e.lire('#oe-refus')
    assert 'notes.doc' in refus and 'Enregistre-le en DOCX, puis ajoute-le.' in refus and 'PDF' not in refus, refus
    assert 'AUD-20260101-WA0007.wav' in e.lire('#oe-seuls') and e.lire('#oe-dit') == '1 prête · 1 à compléter'
    p.evaluate('scrollTo(0,0)')
    e.photo('liste')
    e.partout('la liste')

    # Une carte s'ouvre, une feuille par-dessus, et l'on revient pas à pas sans rien perdre.
    port.locator('a').click()
    p.wait_for_selector('.oe-reconnue')
    assert e.valeurs('titre maitre nom0') == ['Le port', '', 'Dominique'] and p.locator('[data-oe="style:0-rajass"][aria-pressed=true]').count() == 1
    e.partout('une œuvre du lot')
    p.fill('#oe-titre', 'Le vieux port')
    e.toucher('editer:0')
    e.retour()
    e.retour()
    e.attendre("document.querySelectorAll('.oe-oeuvre').length===2")
    assert 'Le vieux port' in e.lire(port) and 'vérifie-le' not in e.lire('#oe-compte'), e.lire('#oe-compte')
    # Même en repassant par la bibliothèque, qui dit ce qui attend.
    e.retour()
    e.aller('oeuvres')
    p.wait_for_selector('.oe-reprise')
    assert '2 œuvres attendent d’être enregistrées' in e.lire('.oe-reprise')
    p.locator('.oe-reprise').click()
    e.attendre("document.querySelectorAll('.oe-oeuvre').length===2")

    # « Pour toutes » remplit ce qui est vide, et rien d'autre.
    if not p.locator('#oe-tous-maitre').is_visible():
        p.locator('#oe-pour summary').click()
    p.fill('#oe-tous-maitre', 'Dominique')
    p.fill('#oe-tous-source', 'Jeu d’essai')
    e.attendre("document.querySelector('#oe-dit').textContent==='2 prêtes'")
    # Le son sans nom : on cherche son œuvre, dans le lot comme sur l'appareil. Sa voix n'a pas de nom non plus : l'œuvre attend, l'autre s'enregistre.
    p.locator('[data-oe^="chez:"]').click()
    p.wait_for_selector('#oe-qui-liste strong')
    assert sorted(p.locator('#oe-qui-liste strong').all_inner_texts()) == ['Le jardin', 'Le vieux port', 'Les métiers']
    e.partout('à quelle œuvre', '#oe-dialog')
    p.fill('#oe-qui', 'vieux')
    e.attendre("document.querySelectorAll('#oe-qui-liste button').length===1")
    e.toucher('donner:0')
    e.attendre("!document.querySelector('#oe-seuls section')")
    pose(p)
    assert '3 vers · 2 voix' in e.lire(port) and 'Il manque le nom de la voix' in e.lire(port) and e.lire('#oe-dit') == '1 prête · 1 à compléter', e.lire(port)
    e.toucher('tout')
    p.wait_for_selector('.oe-faites')
    assert '1 œuvre ajoutée' in e.lire('.oe-faites') and 'attend encore' in e.lire('#oe-compte') and p.locator('.oe-oeuvre').count() == 1
    p.locator('.oe-oeuvre a').click()
    p.fill('#oe-nom1', 'Camille')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')

    d = e.garde('Le jardin')
    f, su = d['f'], d['fiche']
    assert [f['arabe'], f['maitre'], f['genre'], f['source']['texte']] == ['الْحَدِيقَةُ', 'Camille', 'poeme', 'Phrases d’essai, page 4'], f
    assert f['vers'] == [[*v, '', f'Traduction d’essai numéro {i + 1}.', ''] for i, v in enumerate(vers(1, 4))], f['vers']
    assert [t['nom'] for t in f['pistes']] == ['Groupe du soir'] and su == {'voie': 'Essai', 'recueil': 'Les heures du jour', 'rang': '2', 'traduction': 'Traduction d’essai', 'voix': {f['pistes'][0]['id']: {'style': 'kurel', 'source': 'Enregistrée au quartier'}}}, su
    assert [(v['nom'], v['style'], v['temps']) for v in d['attente']] == [('Maxime', 'rajass', None)]
    d = e.garde('Le vieux port')
    assert [d['f']['maitre'], d['f']['source']['texte'], [t['nom'] for t in d['f']['pistes']]] == ['Dominique', 'Jeu d’essai', ['Dominique', 'Camille']], d['f']
    assert len(p.evaluate(GARDE)[1]) == 4


def deja(e):
    """La fiche d'une œuvre ressort de l'application, et y revient : c'est la même œuvre. Son texte ne change pas, et le son qui vient avec elle rejoint la voix qui l'attendait."""
    p = e.p
    e.aller('oeuvres')
    p.locator('.oe-ligne a', has_text='Le jardin').click()
    p.wait_for_selector('#oe-v0')
    page, avant = p.evaluate('location.hash'), e.garde('Le jardin')
    e.toucher('plus')
    e.partout('ses outils', '#oe-dialog')
    e.toucher('export')
    e.partout('envoyer', '#oe-dialog')
    with p.expect_download() as d:
        e.toucher('fiche')
    fiche = Path(d.value.path()).read_text(encoding='utf-8')
    assert d.value.suggested_filename == 'TURATH-le-jardin.txt'
    assert fiche.split('\n')[:13] == [*ENTETE.split('\n')[:4], 'Genre : Poème', *ENTETE.split('\n')[4:8], 'Voix : Groupe du soir, Kurel', 'Source de la voix : Enregistrée au quartier', 'Voix : Maxime, Rajass', ''], fiche[:600]
    pose(p)
    e.depart()
    e.choisir(('TURATH-le-jardin.txt', fiche.replace('Traduction d’essai numéro 2.', 'Autre chose.').replace('Titre : Le jardin', 'Titre : Le jardin, copie').encode()), ('Le jardin - Rajass Maxime.wav', son(9, 5)))
    e.dit('Elle est déjà sur ton appareil')
    assert not p.locator('#oe-titre').count() and e.lire('#oe-dit') == 'Tout y est.'
    e.partout('déjà là')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    assert p.evaluate('location.hash') == page
    d = e.garde('Le jardin')
    assert d['f']['vers'] == avant['f']['vers'] and d['f']['titre'] == 'Le jardin' and 'attente' not in d, d
    assert [t['nom'] for t in d['f']['pistes']] == ['Groupe du soir', 'Maxime'] and d['fiche']['voix'][d['f']['pistes'][1]['id']] == {'style': 'rajass'}, d['fiche']


def deux_voix(e):
    """Deux sous-titres du même texte : une œuvre, et deux voix qui attendent leur enregistrement. Un vers inséré décale tous leurs temps. Le son, à sa durée, retrouve la sienne."""
    p = e.p
    l, un, deux = vers(4, 5), [200, 1700, 3200, 4700, 6200], [400, 2900, 5400, 7900, 10400]
    lignes = [' * '.join(v) for v in l]
    e.depart()
    e.choisir(('La barque - Kourel du port.srt', sous_titres(lignes, un, 7700)), ('La barque - Rajass Dominique.srt', sous_titres(lignes, deux, 12900)))
    p.wait_for_selector('.oe-reconnue')
    assert 'Temps de 2 voix' in e.lire('.oe-vus') and e.valeurs('titre nom0 nom1') == ['La barque', 'Kourel du port', 'Dominique']
    assert [p.locator(f'[data-oe="style:{k}"][aria-pressed=true]').count() for k in ('0-kurel', '1-rajass')] == [1, 1]
    # Ce que l'on a écrit la dernière fois se redonne d'un geste, et jamais tout seul.
    assert e.valeurs('maitre source') == ['', ''] and 'Comme la dernière fois' in e.lire('#oe-puces-maitre')
    e.toucher('mettre:maitre-0')
    assert e.valeurs('maitre source') == ['Dominique', 'Jeu d’essai'] and e.lire('#oe-dit') == 'Tout y est.'
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    en_attente = lambda: [(v['nom'], v['style'], v['temps']['debuts']) for v in e.garde('La barque').get('attente', [])]
    assert en_attente() == [('Kourel du port', 'kurel', [[ms, i] for i, ms in enumerate(un)]), ('Dominique', 'rajass', [[ms, i] for i, ms in enumerate(deux)])], en_attente()

    p.evaluate("location.hash+='/texte'")
    p.wait_for_selector('.oe-reconnue')
    e.toucher('editer:1')
    e.toucher('inserer:1')
    p.fill('#oe-champ0', ENFANT)
    e.toucher('ajouter-vers:1')
    pose(p)
    e.toucher('editer:5')
    e.toucher('retirer:5')
    pose(p)
    e.toucher('sauver')
    p.wait_for_selector('#oe-v4')
    suivis = lambda t: [[t[0], 0], [t[1], 1], [t[2], 3], [t[3], 4]]
    assert [x[2] for x in en_attente()] == [suivis(un), suivis(deux)], en_attente()

    e.toucher('joindre')
    e.dit('Attendent leur enregistrement : Kourel du port, Dominique.', '#oe-dialog')
    e.partout('joindre une voix', '#oe-dialog')
    e.choisir(('piste.wav', son(13)), ou='#oe-son')
    p.wait_for_selector('#oe-cette')
    assert p.locator('#oe-cette option:checked').text_content() == 'Dominique' and 'Calée par ses sous-titres' in e.lire('#oe-joint')
    e.photo('joindre')
    e.partout('une voix à joindre', '#oe-dialog')
    e.toucher('attacher')
    e.attendre("!document.querySelector('#oe-dialog')&&!!document.querySelector('#oe-voix')")
    pose(p)
    d = e.garde('La barque')
    assert [(t['nom'], t['reperes']) for t in d['f']['pistes']] == [('Dominique · à vérifier', [[ms, i, 1] for ms, i in suivis(deux)])] and [x[0] for x in en_attente()] == ['Kourel du port'], d['f']['pistes']
    e.toucher('plus')
    e.toucher('joindre')
    e.choisir(('autre.wav', son(8, 6)), ou='#oe-son')
    p.wait_for_selector('#oe-cette')
    e.toucher('attacher')
    e.attendre("!document.querySelector('#oe-dialog')&&document.querySelectorAll('#oe-voix option').length===2")
    pose(p)
    d = e.garde('La barque')
    assert (d['f']['pistes'][1]['nom'], d['f']['pistes'][1]['reperes']) == ('Kourel du port · à vérifier', [[ms, i, 1] for ms, i in suivis(un)]) and 'attente' not in d, d['f']['pistes']


def redit_et_lourd(e, tiroir):
    """Un vers redit, écrit autrement la seconde fois ; et un enregistrement de plus de 50 Mo, qui n'empêche pas d'enregistrer le reste."""
    p = e.p
    l = [' * '.join(v) for v in vers(6, 4)]
    a, b = tiroir / 'Le moulin - Kourel du quai.srt', tiroir / 'Le moulin - Kourel du quai.wav'
    a.write_bytes(sous_titres([*l, l[1].replace('لْ', 'رْ', 1)], [0, 1000, 2000, 3000, 4000], 5000))
    b.write_bytes(son(5) + bytes(51_000_000))
    e.depart()
    p.set_input_files('#oe-fichiers', [str(a), str(b)])
    p.wait_for_selector('.oe-reconnue')
    e.dit('Presque le même que le vers 2', '.oe-doute')
    e.toucher('editer:4')
    for k, s in enumerate(vers(6, 2)[1]):
        p.fill(f'#oe-champ{k}', s)
    e.toucher('valider:4')
    e.attendre("document.querySelector('#oe-nombre').textContent==='4 vers reconnus'&&!document.querySelector('.oe-doute')")
    pose(p)
    e.dit('Enregistrement trop lourd : 52 Mo', '#oe-chants')
    e.dit('Ses temps l’attendent. Tout le reste s’enregistre.', '#oe-chants')
    e.partout('trop lourd')
    e.toucher('mettre:maitre-0')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    d = e.garde('Le moulin')
    assert len(d['f']['vers']) == 4 and not d['f']['pistes'] and [(v['nom'], v['temps']['debuts']) for v in d['attente']] == [('Kourel du quai', [[0, 0], [1000, 1], [2000, 2], [3000, 3], [4000, 1]])], d


def colle(e):
    """Un texte collé, puis retouché : ce qui est dans le champ est toujours ce qui est gardé."""
    p = e.p
    e.aller('oeuvres/ajouter')
    p.locator('a[href$="/coller"]').click()
    p.wait_for_selector('#oe-colle')
    e.toucher('apercu')
    e.dit('Colle d’abord le texte.', '#status')
    e.partout('coller')
    e.photo('coller')
    s = texte(7, 3).decode()
    p.fill('#oe-colle', s)
    e.toucher('apercu')
    p.wait_for_selector('.oe-reconnue')
    lus = lambda n: e.attendre(f"document.querySelector('#oe-nombre').textContent==='{n} vers reconnus'")
    lus(3)
    # Retour revient au départ, où ce texte attend.
    assert p.input_value('#oe-titre') == '' and not p.locator('#oe-titre-dit').count(), 'un texte collé ne propose pas de titre'
    p.locator('#oe-donne summary').click()
    assert p.input_value('#oe-brut') == s and not p.locator('[data-oe="relire-texte"]').is_visible()
    p.fill('#oe-brut', s + '\n' + ' * '.join(vers(7, 4)[3]))
    e.toucher('relire-texte')
    lus(4)
    e.toucher('editer:0')
    p.fill('#oe-champ0', 'الطِّفْلُ يَنَامُ')
    e.toucher('valider:0')
    pose(p)
    # Tout relire ferait perdre ce que l'on a corrigé à la main : la page le demande.
    p.fill('#oe-brut', s)
    e.toucher('relire-texte')
    e.dit('Relire tout le texte ?', '#oe-dialog')
    e.toucher('garder-corrections')
    pose(p)
    assert len(p.input_value('#oe-brut').split('\n')) == 4 and 'الطِّفْلُ يَنَامُ' in e.lire('#oe-apercu')
    p.fill('#oe-brut', s)
    e.toucher('relire-texte')
    e.toucher('relire-tout')
    lus(3)
    pose(p)
    assert 'الطِّفْلُ يَنَامُ' not in e.lire('#oe-apercu')
    # Retouché, et enregistré sans le faire relire : la page le relit d'elle-même.
    e.remplir('La pluie')
    p.fill('#oe-brut', s + '\n' + ' * '.join(vers(7, 5)[4]))
    e.toucher('sauver')
    p.wait_for_selector('#oe-v3')
    assert [v[:2] for v in e.garde('La pluie')['f']['vers']] == [list(vers(7, 5)[i]) for i in (0, 1, 2, 4)]
    # Une seconde fiche, écrite avant la première, en fait deux œuvres : la première garde ce qu'on y a mis, et l'autre est reconnue si l'appareil l'a déjà.
    un, connu = texte(13, 3, 'Le four').decode(), texte(7, 3, 'La pluie').decode()
    e.coller(un)
    p.fill('#oe-source', 'Un cahier')
    e.toucher('autre-voix')
    e.choisir(('piste 4.wav', son(4)), ou='#oe-son0')
    e.dit('piste 4.wav', '#oe-chants')
    p.fill('#oe-nom0', 'Dominique')
    p.locator('#oe-donne summary').click()
    p.fill('#oe-brut', connu + '\n\n' + un)
    e.toucher('relire-texte')
    e.attendre("document.querySelectorAll('.oe-oeuvre').length===2")
    assert not p.locator('#oe-seuls section').count() and 'Déjà sur ton appareil' in e.lire('#oe-cartes'), e.lire('#oe-cartes')
    p.locator('.oe-oeuvre a', has_text='Le four').click()
    p.wait_for_selector('#oe-nom0', state='attached')
    assert e.valeurs('titre source nom0') == ['Le four', 'Un cahier', 'Dominique'] and 'piste 4.wav' in e.lire('#oe-chants')
    e.retour()
    p.wait_for_selector('.oe-oeuvre')
    e.toucher('abandon')
    e.toucher('abandon:oui')
    p.wait_for_selector('.oe-depart')


def doutes(e):
    """« C'est juste » mène au doute suivant, au clavier aussi. Des phrases qui n'ont pas deux moitiés n'en sont pas un : elles ne restent pas « à relire »."""
    p = e.p
    l = [' * '.join(v) for v in vers(3, 4)]
    e.coller('\n'.join([l[0], l[1] + ' * الْيَوْمَ', l[2], l[3] + ' * غَدًا']))
    # Le nombre de vers s'entend aussi : une zone qui reste d'un écran à l'autre le dit.
    assert p.locator('#oe-nombre').text_content() == '4 vers reconnus' and p.locator('.oe-annonce[role=status]').text_content() == '4 vers reconnus.'
    assert 'À relire · 2' in e.lire('#oe-apercu')
    for ou, suite in (1, 'editer:3'), (3, 'editer:0'):
        p.locator(f'[data-oe="juste:{ou}"]').press('Enter')
        assert p.evaluate('document.activeElement.dataset.oe') == suite
    e.remplir('Le quai')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    assert 'relire' not in e.garde('Le quai')
    e.coller('كَانَ الْوَلَدُ فِي الْبَيْتِ يَقْرَأُ الْكِتَابَ\nثُمَّ خَرَجَ إِلَى السُّوقِ\nوَرَجَعَ بَعْدَ الظُّهْرِ وَهُوَ يَحْمِلُ السَّلَّةَ')
    dit = e.lire('#oe-apercu')
    assert '3 vers restent d’une pièce.' in dit and 'Rien ne semble à revoir' not in dit and not p.locator('.oe-doute').count(), dit
    for i in 0, 1:
        e.toucher(f'editer:{i}')
        p.fill('#oe-champ1', 'مَعَ أُخْتِهِ')
        e.toucher(f'valider:{i}')
    e.dit('1 vers reste d’une pièce. S’il a deux moitiés, touche-le pour montrer où finit la première.', '#oe-apercu')
    e.remplir('La promenade')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    assert not p.locator('.oe-outils a[href$="/texte"]').count()


def renoncer(e):
    """On renonce à ce qui attend : la liste se vide, en deux gestes."""
    e.retour()
    e.p.wait_for_selector('.oe-oeuvre')
    e.toucher('abandon')
    assert e.p.locator('.oe-oeuvre').count() == 1
    e.toucher('abandon:oui')
    e.p.wait_for_selector('.oe-depart')


def livre(e):
    """Un livre de « Mes livres ». Rangé en longs passages, il ne donnerait qu'un vers : la page dit pourquoi, et ce qu'elle conseille marche."""
    p = e.p

    def prendre(nom, octets, mode):
        e.aller('livres/ajouter')
        p.wait_for_selector('#lr-fichier', state='attached')
        e.choisir((nom + '.txt', octets), ou='#lr-fichier')
        p.select_option('#lr-mode', label=mode)
        p.fill('#lr-fiche [name=titre]', nom)
        p.locator('#lr-fiche [type=submit]').click()
        e.attendre("/^#livres\\/(?!ajouter)/.test(location.hash)")
        e.aller('oeuvres/ajouter')
        p.wait_for_selector('.oe-depart')
        e.toucher('biblio')
        p.locator('#oe-dialog .oe-rang', has_text=nom).click()

    prendre('Le puits', texte(8, 6), 'Un paragraphe par passage')
    e.dit('il lui faudrait la mise en page « Une ligne par passage »', '#oe-dialog .oe-alerte')
    e.partout('mes livres', '#oe-dialog')
    e.retour()
    e.choisir(('Le puits.txt', texte(8, 6)))
    p.wait_for_selector('.oe-reconnue')
    assert p.locator('#oe-nombre').text_content() == '6 vers reconnus'
    renoncer(e)
    l = texte(12, 5).decode().split('\n')
    prendre('Le pont', '\n'.join([l[0], 'L’enfant ouvre la porte.', l[1], 'Le paysan sème le blé.', *l[2:]]).encode(), 'Une ligne par passage')
    p.wait_for_selector('.oe-reconnue')
    assert p.locator('#oe-nombre').text_content() == '5 vers reconnus' and p.input_value('#oe-titre') == 'Le pont'
    lu = e.lire('#oe-apercu')
    assert 'Français · 2 sur 5' in lu and 'L’enfant ouvre la porte.' in lu and '|' not in lu, lu
    renoncer(e)


def recue(e):
    """Une œuvre reçue avec sa fiche, au milieu d'autres fichiers : une seule œuvre, et rien n'y manque. Relue par quelqu'un, elle le reste tant que ses mots ne changent pas."""
    p = e.p
    f = dict(schema='turath-oeuvre-1', id='essai-lanternes', maitre='Camille', titre='Les lanternes', arabe='', genre='poeme', source=dict(texte='Un proche'), statut='relu', relecteur='Dominique',
             parties=[], vers=[[*v, '', 'Une phrase,\net une autre.'] for v in vers(9, 3)], pistes=[])
    fiche = 'Titre : Les lanternes\nRecueil : Recueil d’essai\nVoix : Groupe du port, Kurel\nSource de la voix : Un disque\n\n' + '\n'.join(' * '.join(v) for v in vers(9, 3))
    e.depart()
    e.choisir(('Les lanternes.json', json.dumps(f).encode()), ('Les lanternes.txt', fiche.encode()), ('Le pain.txt', texte(10, 3, 'Le pain')))
    e.cartes(2)
    assert 'Œuvre reçue' in e.lire('#oe-cartes') and e.lire('#oe-dit') == '2 prêtes'
    # Retirée par mégarde, remise à sa place.
    p.locator('[data-oe^="ecarter:"]').last.click()
    assert p.locator('.oe-oeuvre').count() == 1 and 'retirée de la liste' in e.lire('#oe-ote')
    e.toucher('rendre')
    assert p.locator('.oe-oeuvre').count() == 2
    e.toucher('tout')
    p.wait_for_selector('.oe-faites')
    assert '2 œuvres ajoutées' in e.lire('.oe-faites') and not p.locator('.oe-oeuvre').count()
    e.partout('ajoutées')
    e.photo('ajoutees')
    p.locator('.oe-faites a', has_text='Les lanternes').click()
    p.wait_for_selector('#oe-v0')
    d = e.garde('Les lanternes')
    assert d['fiche']['recueil'] == 'Recueil d’essai' and [(v['nom'], v['style'], v['source']) for v in d['attente']] == [('Groupe du port', 'kurel', 'Un disque')], d
    e.toucher('menu:0')
    e.toucher('corriger')
    assert p.input_value('#oe-champ3') == 'Une phrase,\net une autre.'
    e.toucher('valider:0')
    pose(p)
    assert e.garde('Les lanternes')['f'] == f, 'valider sans rien changer ne change rien'
    e.toucher('menu:0')
    e.toucher('corriger')
    p.fill('#oe-champ3', 'Une autre phrase,\nen deux lignes.')
    e.toucher('valider:0')
    e.attendre("document.querySelector('#oe-v0').innerText.includes('en deux lignes.')")
    pose(p)
    lu = e.garde('Les lanternes')['f']
    assert lu['statut'] == 'a-relire' and lu['vers'][0][3] == 'Une autre phrase,\nen deux lignes.' and lu['vers'][1:] == f['vers'][1:], lu


def connue(e):
    """Une œuvre dont l'application ne connaît que le titre : ce titre et son maître attendent, même après un détour."""
    p = e.p
    e.aller('oeuvres')
    p.locator('.oe-ligne a[href*="notice-"]').first.click()
    p.wait_for_selector('.oe-fiche')
    titre = p.locator('.oe-fiche h2').inner_text()
    p.locator('.oe-fiche a[href="#oeuvres/ajouter"]').click()
    p.wait_for_selector('.oe-depart')
    e.aller('livres/ajouter')
    p.wait_for_selector('#lr-fichier', state='attached')
    e.retour()
    p.wait_for_selector('.oe-depart')
    assert titre in p.locator('.oe-depart .oe-ruban').text_content()
    e.choisir(('Document (3).txt', texte(11, 3)))
    p.wait_for_selector('.oe-reconnue')
    assert p.input_value('#oe-titre') == titre and p.input_value('#oe-maitre')
    renoncer(e)


def coupure(e):
    """La page se ferme au beau milieu de l'enregistrement : ce qui est gardé l'est en entier, le reste attend encore dans la liste, et choisir de nouveau tout le dossier ne refait que lui."""
    p = e.p
    noms = [f'Atelier numéro {n}' for n in 'un deux trois quatre cinq six sept huit'.split()]
    tout = [(n + '.txt', texte(20 + k, 3, n)) for k, n in enumerate(noms)] + [(n + ' - Groupe.wav', son(3, 4 + k)) for k, n in enumerate(noms)]
    avant = len(p.evaluate(GARDE)[0])
    ici = lambda: (lambda l, sons: (len(l) - avant, {t['sha256'] for d in l for t in d['f']['pistes']} == set(sons), all(d['f']['pistes'] for d in l if d['f']['titre'] in noms)))(*p.evaluate(GARDE))
    e.depart()
    e.choisir(*tout)
    e.cartes(8)
    assert e.lire('#oe-dit') == '8 prêtes', e.lire('#oe-cartes')
    # La quatrième œuvre est écrite sans être finie : son bloc reste ouvert.
    p.evaluate("""()=>{const vrai=IDBObjectStore.prototype.put;let n=0;IDBObjectStore.prototype.put=function(...x){const r=vrai.apply(this,x);
      if(this.name==='textes'&&++n===4){const tenir=()=>{window.tenue=true;this.get('').onsuccess=tenir};tenir()}return r}}""")
    e.toucher('tout')
    e.attendre('window.tenue')
    assert 'J’enregistre' in e.lire('#oe-cours') and '4 sur 8' in e.lire('#oe-cours')
    p.reload()
    e.cartes(5)
    assert ici() == (3, True, True), ici()
    e.dit('Ta liste est revenue, sauf 5 fichiers : choisis-les de nouveau, chacun retrouvera sa place.', '#oe-perdus')
    e.photo('revenue')
    e.partout('la liste revenue')
    e.choisir(*tout, ou='#oe-rendus')
    e.cartes(8)
    assert e.lire('#oe-cartes').count('Déjà sur ton appareil') == 3 and 'la rejoindra' not in e.lire('#oe-cartes') and not e.lire('#oe-perdus'), e.lire('#oe-page')
    e.toucher('tout')
    p.wait_for_selector('.oe-faites')
    assert '5 œuvres ajoutées' in e.lire('.oe-faites') and '3 y étaient déjà.' in e.lire('.oe-faites'), e.lire('.oe-faites')
    # Le bilan s'entend, et l'on repart de lui.
    assert p.evaluate("document.activeElement.matches('.oe-faites h2')") and p.locator('.oe-annonce').text_content() == '5 œuvres ajoutées.'
    assert ici() == (8, True, True), ici()


def restauree(e):
    """Une sauvegarde d'avant deux corrections : l'œuvre supprimée revient, la voix qui attendait et la note aussi. Les textes corrigés depuis restent comme ils sont, et l'écran les nomme tous les deux."""
    p = e.p

    def ouvrir(titre):
        e.aller('oeuvres')
        p.locator('.oe-ligne a', has_text=titre).click()
        p.wait_for_selector('#oe-v0')

    def noter(s):
        ouvrir('Le moulin')
        e.toucher('menu:0')
        p.fill('#oe-note', s)
        e.toucher('note')
        e.attendre("!document.querySelector('#oe-dialog')")
        pose(p)

    noter('Une note d’avant.')
    e.aller('parametres')
    with p.expect_download() as d:
        p.locator('[data-rg-faire=sauver]').click()
    copie = d.value.path()
    noter('Une note d’après.')
    p.evaluate("location.hash+='/texte'")
    p.wait_for_selector('.oe-reconnue')
    e.toucher('oter-voix:0')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    d = e.garde('Le moulin')
    assert 'attente' not in d and d['notes'] == {'0': 'Une note d’après.'}, d
    ouvrir('Le quai')
    e.toucher('plus')
    e.toucher('supprimer')
    e.toucher('supprimer:oui')
    e.attendre("location.hash==='#oeuvres'")
    pose(p)
    for titre in 'La pluie', 'Le pain':
        ouvrir(titre)
        e.toucher('menu:0')
        e.toucher('corriger')
        p.fill('#oe-champ0', ENFANT)
        e.toucher('valider:0')
        e.attendre(f"document.querySelector('#oe-v0').innerText.includes('{ENFANT}')")
        pose(p)
    e.aller('parametres')
    p.set_input_files('#rg-fichier', copie)
    p.locator('[data-rg-faire=restaurer]').click()
    e.dit(' : tes textes diffèrent de ceux de la sauvegarde. Les tiens sont conservés.', '#rg-venu')
    dit = e.lire('#rg-venu')
    assert '« La pluie »' in dit and '« Le pain »' in dit and 'Ta sauvegarde est revenue.' in dit and 'Tout est restauré' not in dit, dit
    e.photo('restauree')
    assert [e.garde(t)['f']['vers'][0][0] for t in ('La pluie', 'Le pain')] == [ENFANT] * 2 and len(e.garde('Le quai')['f']['vers']) == 4
    d = e.garde('Le moulin')
    assert d['notes'] == {'0': 'Une note d’après.\nUne note d’avant.'} and [(v['nom'], len(v['temps']['debuts'])) for v in d['attente']] == [('Kourel du quai', 5)], d


def agrandi(e):
    """L'affichage agrandi : rien ne déborde, et dans la feuille d'un vers tous les mots et « Fermer » s'atteignent."""
    p = e.p
    page = 'oeuvres/' + e.garde('La pluie')['f']['id'] + '/texte'
    def regler(zoom):
        p.evaluate('z=>localStorage.setItem("turath.affichage.1",JSON.stringify({zoom:z}))', zoom)
        p.reload()

    e.aller('oeuvres/ajouter')
    regler(1.5)
    p.wait_for_selector('.oe-depart')
    e.partout('entrée agrandie')
    e.aller(page)
    p.wait_for_selector('.oe-reconnue')
    e.partout('une œuvre agrandie')
    e.toucher('editer:1')
    e.partout('un vers agrandi', '#oe-dialog')
    perdus = p.evaluate("""()=>[...document.querySelectorAll('#oe-mots button,#oe-dialog [data-oe=fin]')].filter(b=>{b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();
      return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).map(b=>b.textContent)""")
    assert p.locator('#oe-mots button').count() > 4 and not perdus, perdus
    e.toucher('fin')
    pose(p)
    regler(1)


def check_ajout(browser, route, entry, width, height, capture):
    e = Ecran(browser, route, entry, width, height, capture)
    for scene in entree, un_fichier, corriger, dossier, deja, deux_voix:
        scene(e)
    with tempfile.TemporaryDirectory() as d:
        redit_et_lourd(e, Path(d))
    for scene in colle, doutes, livre, recue, connue, coupure, restauree, agrandi:
        scene(e)
    assert not e.erreurs, e.erreurs
    e.p.close()
