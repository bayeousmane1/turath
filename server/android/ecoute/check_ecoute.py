"""Écoute & Trajet dans le navigateur : composer la file, écouter à la suite, la minuterie de sommeil, le grand écran, le petit lecteur.
Les récitants sont joués par l'essai : chaque verset demandé reçoit un court silence, et l'on regarde lesquels la page demande, dans quel ordre.
Le service Android et ses boutons (avis, casque) sont joués par la page. Les titres de l'œuvre et du livre d'essai sont inventés."""
import base64
import json
import re
import struct

from apprendre import warsh
from controles import THEMES, attendre as patienter, lisible, pose, poser_theme

HAFS, WARSH = 'https://verses.quran.foundation/', 'https://everyayah.com/data/warsh/'
SITES = re.compile(r'^https://(verses\.quran\.foundation|everyayah\.com|bayeousmane1\.github\.io/turath-coran-audio)/')
MINSHAWI, DOSARY = HAFS + 'Minshawi/Murattal/mp3/', WARSH + 'warsh_ibrahim_aldosary_128kbps/'
LIVRE = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'
MOTS = [[[m for m, _ in v] for v in x] for x in warsh.sourates('h')]      # les mots de chaque verset, comme à l'écran


def calage(durees, sans=()):
    """À quel instant chaque mot est dit, dans l'écriture de l'application : les mots se suivent sans hâte, avec un souffle après le deuxième mot du premier verset."""
    c, lignes = lambda v: chr(33 + v), []
    for s, versets in enumerate(MOTS, 1):
        l = []
        for a, mots in enumerate(versets, 1):
            n, pas = len(mots), max(1, (durees.get(s, 1500) - 300) // len(mots) // 40)
            t = [c(2), *[c(pas)] * n]
            if a == 1 and n > 2:
                t[2:3] = ['{', c(pas), c(5)]
            l.append('' if (s, a) in sans or s not in durees else ''.join(t))
        lignes.append(' '.join(l))
    return '\n'.join(lignes)


def silence(ms):
    """Un son WAV muet : tous les moteurs le lisent, et il dure juste ce qu'il faut à l'essai."""
    n = 8 * ms
    return b'RIFF' + struct.pack('<I', 36 + n) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 8000, 8000, 1, 8) + b'data' + struct.pack('<I', n) + b'\x80' * n


class Recitants:
    """Les deux sites des récitants, joués par l'essai."""

    def __init__(self):
        self.demandes, self.manque, self.coupe, self.muet, self.retenues, self.son = [], set(), False, False, [], silence(260)

    def repondre(self, r):
        u = r.request.url
        if u.endswith('/catalogue.json'):       # aucune voix de TURÂTH n'est encore publiée (recitants/check_recitants.py joue les autres cas)
            return r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, json={'v': 1, 'du': '', 'voix': []})
        self.demandes.append(u)
        if self.muet:
            return self.retenues.append(r)
        if self.coupe:
            return r.abort('internetdisconnected')
        if u.rsplit('/', 1)[1][:6] in self.manque:
            return r.fulfill(status=404, body='')
        r.fulfill(status=200, headers={'content-type': 'audio/wav', 'cache-control': 'no-store'}, body=self.son)

    def versets(self, base=MINSHAWI):
        """Les versets demandés à une voix, dans l'ordre, sans les redites (le verset suivant est demandé d'avance)."""
        l = []
        for u in self.demandes:
            if u.startswith(base) and (not l or l[-1] != u[len(base):-4]):
                l.append(u[len(base):-4])
        return l


# Android joué par la page : le service d'écoute (avis, casque), l'écran qui reste allumé ; et une horloge que l'essai peut avancer.
PONT = """(()=>{const A=window.Audio,sons=window.__sons=[];
 window.Audio=function(...x){const a=new A(...x);sons.push(a);return a};window.Audio.prototype=A.prototype;
 const vrai=Date.now.bind(Date);window.__plus=0;Date.now=()=>vrai()+window.__plus;
 window.TurathEcoute={dits:[],postMessage(s){this.dits.push(JSON.parse(s))},dire(c){this.onmessage&&this.onmessage({data:c})}};
 window.TurathKamil={ops:[],postMessage(s){this.ops.push(JSON.parse(s))}};
 window.TurathSave={postMessage:s=>{window.__copie=s}};
 document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI))})();"""

# Une œuvre et un livre d'essai, avec chacun un son gardé sur l'appareil.
SEMER = """async ({son,livre})=>{
 const octets=Uint8Array.from(atob(son),c=>c.charCodeAt(0));
 const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',octets))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const ouvrir=(nom,cree)=>new Promise((ok,non)=>{const r=indexedDB.open(nom,1);r.onupgradeneeded=()=>cree(r.result);r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
 const ecrire=(base,noms,f)=>new Promise((ok,non)=>{const t=base.transaction(noms,'readwrite');f(n=>t.objectStore(n));t.oncomplete=ok;t.onabort=()=>non(t.error)});
 const o=await ouvrir('turath-oeuvres-1',d=>['textes','sons','partiels'].forEach(n=>d.createObjectStore(n)));
 await ecrire(o,['textes','sons'],s=>{
  s('textes').put({f:{schema:'turath-oeuvre-1',id:'essai-route',maitre:'Auteur d’essai',titre:'Le chemin du matin',arabe:'',genre:'poeme',source:{texte:'Texte inventé pour l’essai'},statut:'a-relire',parties:[],
   vers:[['Un premier vers inventé',''],['Un second vers inventé','']],pistes:[{id:'voix-a',nom:'Voix d’essai',duree:1300,type:'audio/wav',octets:octets.length,sha256:h,reperes:[]}]},notes:{},favoris:[],positions:{},voix:'',ouvert:0,place:0},'essai-route');
  s('sons').put(new Blob([octets],{type:'audio/wav'}),h)});
 o.close();
 const l=await ouvrir('turath-livres-1',d=>{d.createObjectStore('fiches',{keyPath:'id'});d.createObjectStore('textes');d.createObjectStore('fichiers')});
 await ecrire(l,['fiches','fichiers'],s=>{
  s('fiches').put({id:livre,titre:'Carnet de route',auteur:'Auteur d’essai',type:'texte',n:1,empreinte:'essai',signets:[],notes:{},place:0,favori:false,ajout:1,audio:{nom:'lecture-essai.wav'}});
  s('fichiers').put({type:'audio/wav',octets:octets.buffer},[livre,'audio',0,0])});
 l.close()}"""

# Une œuvre calée sur sa voix (texte inventé pour l'essai) : deux moitiés par vers, un silence, un vers redit, une partie qui commence.
CALER = """async son=>{
 const octets=Uint8Array.from(atob(son),c=>c.charCodeAt(0)),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',octets))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const o=await new Promise((ok,non)=>{const r=indexedDB.open('turath-oeuvres-1',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
 const vers=[['مشى الصباح على الطريق','وفتح الباب للضياء','mashâ ṣ-ṣabâḥu ʿalâ ṭ-ṭarîq','Le matin a marché sur la route et ouvert la porte à la lumière.'],['وقال للبيت الصغير','هذا نهار من رجاء','wa qâla li-l-bayti ṣ-ṣaghîr','Il a dit à la petite maison : voici un jour d’espoir.'],
  ['فقام أهل الدار جمعا','إلى الحقول مع النداء','fa-qâma ahlu d-dâri jamʿan','Tous se sont levés vers les champs, à l’appel.']];
 for(let i=0;i<30;i++)vers.push(['سطر رقمه '+(i+4),'تتمة السطر','saṭrun raqmuhu '+(i+4),'Ligne d’essai numéro '+(i+4)+'.']);
 const t=o.transaction(['textes','sons'],'readwrite');
 t.objectStore('textes').put({f:{schema:'turath-oeuvre-1',id:'essai-cale',maitre:'Auteur d’essai',titre:'La route du matin',arabe:'طريق الصباح',genre:'poeme',source:{texte:'Texte inventé pour l’essai'},statut:'a-relire',parties:[[0,'Ouverture'],[2,'Les champs']],vers,
  pistes:[{id:'voix-c',nom:'Voix calée',duree:20000,type:'audio/wav',octets:octets.length,sha256:h,reperes:[[300,0,1],[1300,0,2],[2300,1,1],[3300,1,2],[4300,-1,0],[5300,0,1],[6300,0,2],[7300,2,1],[12000,30,0]]}]},notes:{},favoris:[],positions:{},voix:'',ouvert:0,place:0},'essai-cale');
 t.objectStore('sons').put(new Blob([octets],{type:'audio/wav'}),h);
 await new Promise((ok,non)=>{t.oncomplete=ok;t.onabort=()=>non(t.error)});o.close()}"""

# Ce qui dépasse de l'écran, s'il y a lieu.
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#ec-page *,#ec-feuille *,#ec-mini *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>l+1&&!e.closest('.ec-lueur')});      // la lueur derrière le mot dit se perd hors du cadre
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""


# Les boutons d'une barre du bas que le petit lecteur recouvre, parmi ceux qui se voient.
COUVERTS = """barre=>{const m=document.querySelector('#ec-mini').getBoundingClientRect();
 return [...document.querySelectorAll(barre+' button,'+barre+' a,'+barre+' input')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&e.checkVisibility()&&r.bottom>m.top+1&&r.top<m.bottom-1&&r.right>m.left&&r.left<m.right}).map(e=>e.getAttribute('aria-label')||e.textContent.trim())}"""


def check_ecoute(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    erreurs, voix = [], Recitants()
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' and 'ERR_INTERNET_DISCONNECTED' not in m.text and '404' not in m.text else None)
    p.route('**/*', route)
    p.route(SITES, voix.repondre)
    p.route('**/mots/*.txt', lambda r: r.fulfill(status=200, content_type='text/plain', body=calage({1: 1500, 2: 9000, 112: 1500}, sans=((112, 3),))))
    p.set_default_timeout(8000)
    p.add_init_script(PONT)
    js, entier = p.evaluate, width == 393
    vue = lambda n: capture(p, f'ec-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    etat = lambda: js("document.querySelector('#ec-scene')?.dataset.etat||''")
    garde = lambda: js("JSON.parse(localStorage.getItem('turath.ecoute.1'))")
    dits = lambda: js('TurathEcoute.dits')

    def attendre(condition, delai=6000):
        patienter(p, condition, delai)

    def devient(e, delai=6000):
        attendre(f"document.querySelector('#ec-scene')?.dataset.etat==={json.dumps(e)}", delai)

    def affiche(mots, ou='body', delai=6000):
        attendre(f"(document.querySelector({json.dumps(ou)})?.innerText||'').includes({json.dumps(mots)})", delai)

    def geste(k, dans='#ec-page', n=0):
        if dans == '#ec-page' and js("!!document.querySelector('.ec-repos .ec-theatre')"):      # les commandes sont parties : la souris qui bouge les rappelle, comme un premier appui du doigt
            p.mouse.move(20, 200)
            p.mouse.move(60, 240, steps=3)
            attendre("!document.body.classList.contains('ec-repos')")
        b = p.locator(f'{dans} [data-ec="{k}"]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def feuille(ouverte=True):
        attendre(f"!!document.querySelector('#ec-feuille')?.open==={json.dumps(ouverte)}")
        if not ouverte:
            pose(p)

    def tient(ou, racine='#ec-page'):
        assert not erreurs, (ou, erreurs)
        assert not js('window.__refus||null'), (ou, js('window.__refus'))
        trop = js(DEBORDE)
        assert not trop, (ou, trop)
        lisible(p, racine, ou)

    def ouvrir(fragment):
        p.goto(entry + '#' + fragment)
        attendre("!!document.querySelector('main')?.children.length")

    # ---- L'entrée : l'accueil, le menu, puis l'écran vide ----
    ouvrir('home')
    js(SEMER, dict(son=base64.b64encode(silence(1300)).decode(), livre=LIVRE))
    p.reload()
    attendre("!!document.querySelector('.ec-accueil')")
    assert 'Écoute & Trajet' in texte('.ec-accueil') and 'écran éteint' in texte('.ec-accueil'), texte('.ec-accueil')
    assert js("!!document.querySelector('a[href=\"#ecoute\"]:not(.ec-accueil)')"), 'le menu ouvre l’écoute'
    if entier:
        p.locator('.ec-accueil').evaluate("e=>e.scrollIntoView({block:'center'})")
        vue('accueil')
    p.locator('.ec-accueil').click()
    attendre("location.hash==='#ecoute'&&!!document.querySelector('.ec-une')")
    assert 'Au volant, prépare ta liste avant de partir.' in texte('.ec-une')
    assert js("document.querySelectorAll('.ec-portes button').length") == 3 and not js("!!document.querySelector('#ec-scene')")
    tient('vide')
    vue('vide')

    # ---- Ajouter : une sourate cherchée par son numéro, par son nom, puis ajoutée ----
    geste('feuille:ajout:sourates')
    feuille()
    assert js("document.querySelectorAll('#ec-rangs li').length") == 114
    # Chaque sourate garde son nom entier, même longue, même sur un petit téléphone.
    p.set_viewport_size(dict(width=min(width, 320), height=height))
    coupes = js("[...document.querySelectorAll('#ec-rangs .ec-r-nom>*')].filter(e=>e.scrollWidth>e.clientWidth+1||getComputedStyle(e).whiteSpace==='nowrap').map(e=>e.textContent).slice(0,6)")
    p.set_viewport_size(dict(width=width, height=height))
    assert not coupes, ('noms coupés', coupes)
    assert js("document.querySelector('.ec-onglets [aria-selected=true]').textContent") == 'Sourates'
    p.fill('#ec-mots', '112')
    attendre("document.querySelectorAll('#ec-rangs li').length===1")
    nom112 = texte('#ec-rangs li strong')
    assert nom112.startswith('112. '), nom112
    p.fill('#ec-mots', 'zzzz')
    affiche('Aucune sourate ne porte ce nom.', '#ec-rangs')
    p.fill('#ec-mots', nom112[5:9].lower())
    attendre("[...document.querySelectorAll('#ec-rangs li strong')].some(x=>x.textContent.startsWith('112. '))")
    p.fill('#ec-mots', '112')
    attendre("document.querySelectorAll('#ec-rangs li').length===1")
    tient('ajout', '#ec-feuille')
    vue('ajout')
    geste('ajout-s:112', '#ec-feuille')
    affiche('Ajouté à la suite : ' + nom112[5:])
    attendre("!!document.querySelector('#ec-feuille .ec-fait')")
    # Le bouton Retour d'Android referme la feuille, sans quitter l'écran.
    p.go_back()
    feuille(False)
    assert js('location.hash') == '#ecoute'
    attendre("!!document.querySelector('#ec-scene')")
    assert etat() == 'pause' and not voix.demandes, 'ajouter ne lance rien'
    assert texte('#ec-titre') == nom112[5:] and texte('#ec-rang') == 'Piste 1 / 1', (texte('#ec-titre'), texte('#ec-rang'))
    assert js("document.querySelectorAll('#ec-file li').length") == 1 and '1 piste · 4 versets' in texte('.ec-ligne-t')
    tient('une piste')

    # ---- Écouter : la basmala, puis les versets, puis la fin de la liste ; le service Android suit ----
    geste('basculer')
    devient('lecture')
    assert js("document.querySelector('#ec-jouer').getAttribute('aria-label')") == 'Mettre en pause'
    devient('fini', 9000)
    assert voix.versets() == ['001001', '112001', '112002', '112003', '112004'], voix.versets()
    assert texte('#ec-rang') == 'Liste terminée' and 'La liste est terminée.' in texte('#status')
    d = dits()
    assert d[0] == {'etat': 'lecture', 'titre': nom112[5:], 'sous': 'Basmala · Muhammad Siddiq al-Minshawi'}, d[0]
    assert [x['sous'].split(' · ')[0] for x in d if x.get('sous')][1:5] == ['Verset 1 / 4', 'Verset 2 / 4', 'Verset 3 / 4', 'Verset 4 / 4'], d
    assert d[-1] == {'etat': 'arret'}, d[-1]
    assert garde()['file'] == [{'t': 's', 's': 112, 'de': 1, 'a': 4}] and garde()['ou'] is None

    # ---- Un juz : une piste par sourate traversée ; toucher une piste la lance ----
    geste('feuille:ajout')
    feuille()
    geste('onglet:juz', '#ec-feuille')
    attendre("document.querySelectorAll('#ec-rangs li').length===30")
    assert 'Juz 30' in texte('#ec-rangs li:last-child') and '114' not in texte('#ec-rangs li:first-child')
    geste('ajout-j:29', '#ec-feuille')
    affiche('Ajouté à la suite : Juz 30')
    geste('fermer', '#ec-feuille')
    feuille(False)
    attendre("document.querySelectorAll('#ec-file li').length===38")
    assert '38 pistes' in texte('.ec-ligne-t') and len(garde()['file']) == 38
    assert garde()['file'][1] == {'t': 's', 's': 78, 'de': 1, 'a': 40} and garde()['file'][-1] == {'t': 's', 's': 114, 'de': 1, 'a': 6}
    tient('juz')
    voix.demandes.clear()
    geste('aller:31')  # la sourate 108, trois versets
    devient('lecture')
    attendre("document.querySelector('#ec-file li[aria-current]')===document.querySelectorAll('#ec-file li')[31]")
    assert texte('#ec-rang') == 'Piste 32 / 38'
    # La piste suivante part seule, sans geste : la sourate 109.
    attendre("document.querySelector('#ec-rang').textContent==='Piste 33 / 38'", 9000)
    assert voix.versets()[:5] == ['001001', '108001', '108002', '108003', '001001'], voix.versets()
    # Les commandes de l'écran, puis celles de l'avis et du casque.
    geste('suivant')
    attendre("document.querySelector('#ec-rang').textContent==='Piste 34 / 38'")
    assert texte('#ec-plus') == 'Verset' and js("document.querySelector('#ec-avant').getAttribute('aria-label')") == 'Verset suivant'
    geste('glisser:1')
    affiche('Verset 1 / 3', '#ec-sous')
    geste('glisser:1')
    affiche('Verset 2 / 3', '#ec-sous')
    geste('precedent')
    affiche('Basmala', '#ec-sous')
    assert texte('#ec-rang') == 'Piste 34 / 38', 'précédent revient d’abord au début de la piste'
    geste('precedent')
    attendre("document.querySelector('#ec-rang').textContent==='Piste 33 / 38'")
    geste('suivant')
    attendre("document.querySelector('#ec-rang').textContent==='Piste 34 / 38'")
    js("TurathEcoute.dire('pause')")
    devient('pause')
    assert dits()[-1]['etat'] == 'pause'
    js("TurathEcoute.dire('lire')")
    devient('lecture')
    js("TurathEcoute.dire('apres')")
    attendre("document.querySelector('#ec-rang').textContent==='Piste 35 / 38'")
    js("TurathEcoute.dire('avant')")
    attendre("document.querySelector('#ec-rang').textContent==='Piste 34 / 38'")
    geste('basculer')
    devient('pause')
    js('scrollTo(0,0)')
    vue('file')

    # ---- La voix : une lecture de Warsh, demandée à son site ----
    def choisir_voix(id):
        geste('feuille:voix')
        attendre("!!document.querySelector('#rc-feuille')?.open")
        lecture = p.locator(f'#rc-feuille [data-rc="lecture:{"w" if id.startswith("w-") else "h"}"]')
        lecture.click()
        attendre(f"!!document.querySelector('#rc-feuille [data-rc=\"prendre:{id}\"]')")
        if entier:
            tient('voix', '#rc-feuille')
            vue('voix')
        p.locator(f'#rc-feuille [data-rc="prendre:{id}"]').click()
        attendre("!document.querySelector('#rc-feuille')?.open")
        pose(p)

    choisir_voix('w-dosary')
    affiche('Voix : Ibrahim ad-Dosary · Warsh')
    assert texte('#ec-voix') == 'Ibrahim ad-Dosary · Warsh' and garde()['voix'] == 'w-dosary' and 'الدوسري' in p.locator('.ec-puce .rc-med').text_content()
    geste('basculer')
    devient('lecture')
    attendre(f"true", 100)
    assert voix.versets(DOSARY), 'la voix de Warsh est demandée à son site'
    geste('basculer')
    devient('pause')
    choisir_voix('minshawi')

    # ---- Répéter : la liste, la piste, puis rien ----
    for mot, avis in (('La liste', 'La liste reprendra à son début.'), ('La piste', 'Cette piste sera répétée.'), ('Répéter', 'Sans répétition')):
        geste('repete')
        affiche(avis, '#status')
        assert texte('#ec-repete') == mot
    assert garde()['repete'] == 'non'

    # ---- La minuterie de sommeil : le son baisse, s'arrête, et l'on reprend là où il a commencé à baisser ----
    geste('aller:1')  # la sourate 78, quarante versets
    devient('lecture')
    geste('feuille:sommeil')
    feuille()
    assert js("document.querySelectorAll('#ec-feuille .ec-choix button').length") == 6
    assert 'baisse doucement pendant la dernière minute' in texte('#ec-feuille')
    tient('sommeil', '#ec-feuille')
    vue('sommeil')
    geste('sommeil:15', '#ec-feuille')
    feuille(False)
    affiche('La lecture s’arrêtera dans 15 minutes.', '#status')
    affiche('15 min', '#ec-dodo')
    assert js("document.querySelector('#ec-b-dodo').getAttribute('aria-pressed')") == 'true'
    lecteur = "__sons.find(a=>a.src.includes('/Minshawi/')&&!a.paused)"
    js('window.__plus=14*60000+30000')
    attendre(f"{lecteur}.volume<1&&{lecteur}.volume>0")
    affiche('moins d’une minute', '#ec-dodo')
    debut = js("JSON.parse(localStorage.getItem('turath.ecoute.1')).ou.n")
    js('window.__plus=15*60000+2000')
    devient('pause')
    affiche('Minuterie : la lecture s’est arrêtée.', '#status')
    assert js("__sons.every(a=>a.volume===1&&a.paused)"), 'le volume est rendu pour la prochaine fois'
    assert texte('#ec-dodo') == 'Sommeil' and garde()['ou']['n'] <= debut + 1
    js('window.__plus=0')
    # « À la fin de cette piste » : la piste va à son terme, la suivante attend.
    geste('aller:31')
    devient('lecture')
    geste('feuille:sommeil')
    feuille()
    geste('sommeil:piste', '#ec-feuille')
    feuille(False)
    affiche('Fin de la piste', '#ec-dodo')
    devient('pause', 9000)
    assert texte('#ec-rang') == 'Piste 33 / 38' and garde()['i'] == 32 and garde()['ou'] is None

    # ---- Le réseau : une coupure fait attendre, le retour relance ; un verset introuvable est passé et signalé ----
    if entier:
        geste('aller:35')  # la sourate 112
        devient('lecture')
        voix.coupe = True
        p.context.set_offline(True)
        devient('attente', 9000)
        affiche('Le réseau manque : la lecture reprend dès qu’il revient.', '#ec-sous')
        # Sur un tout petit téléphone, avec cette longue phrase, le lecteur tient encore dans son cadre : rien ne dépasse.
        p.set_viewport_size(dict(width=320, height=640))
        trop = js("""(()=>{const c=document.querySelector('#ec-scene').getBoundingClientRect();return [...document.querySelectorAll('#ec-scene *')].filter(e=>{const r=e.getBoundingClientRect();
          return r.width&&!e.closest('svg,[aria-hidden=true]')&&(r.right>c.right+1||r.left<c.left-1)}).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)).concat(c.right>innerWidth||c.left<0?['le cadre']:[])})()""")
        assert not trop, ('lecteur à 320', trop)
        p.set_viewport_size(dict(width=width, height=height))
        js('scrollTo(0,0)')
        vue('attente')
        voix.coupe = False
        p.context.set_offline(False)
        devient('lecture', 9000)
        geste('basculer')
        devient('pause')
        erreurs.clear()
        voix.manque = {'103002'}
        geste('aller:26')  # la sourate 103, trois versets
        affiche('Le verset 103:2 n’a pas pu être chargé avec cette voix : il a été passé.', '#ec-alerte', 12000)
        affiche('Verset 3 / 3', '#ec-sous')
        voix.manque = set()
        js('scrollTo(0,0)')
        vue('verset-passe')
        attendre("document.querySelector('#ec-rang').textContent==='Piste 28 / 38'", 9000)
        geste('basculer')
        devient('pause')
        assert js("document.querySelector('#ec-alerte').hidden"), 'un appui efface l’ancien message'
        erreurs.clear()

    # ---- Mes sons : une œuvre et un livre gardés sur l'appareil, écoutés sans réseau ----
    geste('feuille:ajout')
    feuille()
    geste('onglet:sons', '#ec-feuille')
    affiche('Le chemin du matin', '#ec-rangs')
    assert 'Auteur d’essai · Voix d’essai · 0:01' in texte('#ec-rangs') and 'Carnet de route' in texte('#ec-rangs') and 'lecture-essai.wav' in texte('#ec-rangs')
    assert js("document.querySelectorAll('#ec-rangs li').length") == 2
    tient('mes sons', '#ec-feuille')
    if entier:
        vue('sons')
    geste('ajout-x:1', '#ec-feuille')
    affiche('Ajouté à la suite : Carnet de route')
    voix.demandes.clear()
    geste('jouer-x:0', '#ec-feuille')
    feuille(False)
    devient('lecture')
    assert texte('#ec-titre') == 'Le chemin du matin' and js("document.querySelector('#ec-scene').dataset.sorte") == 'o'
    assert 'Auteur d’essai · Voix d’essai' in texte('#ec-sous') and texte('#ec-moins') == '− 15 s' and texte('#ec-plus') == '+ 15 s'
    assert js("document.querySelector('#ec-recul').getAttribute('aria-label')") == 'Reculer de 15 secondes'
    assert dits()[-1] == {'etat': 'lecture', 'titre': 'Le chemin du matin', 'sous': 'Auteur d’essai · Voix d’essai'}, dits()[-1]
    assert js("__sons.some(a=>a.src.startsWith('blob:')&&!a.paused)"), 'ce son vient de l’appareil, pas du réseau'
    # « Écouter maintenant » l'a posé juste après la piste en cours : à sa fin, la file reprend où elle en était.
    rang = texte('#ec-rang')
    attendre(f"document.querySelector('#ec-rang').textContent!=={json.dumps(rang)}", 9000)
    geste('basculer')
    devient('pause')
    n = len(garde()['file'])
    assert n == 40 and garde()['file'][-1] == {'t': 'l', 'id': LIVRE}
    geste(f'aller:{n - 1}')
    devient('lecture')
    assert texte('#ec-titre') == 'Carnet de route' and 'lecture-essai.wav' in texte('#ec-sous')
    devient('fini', 9000)

    # ---- Modifier : monter, descendre, retirer ; garder la liste ; tout vider ----
    geste('modifier')
    attendre("document.querySelectorAll('.ec-outils').length===40")
    assert js("document.querySelector('[data-ec=\"monter:0\"]').disabled&&document.querySelector('[data-ec=\"descendre:39\"]').disabled")
    tient('modifier')
    if entier:
        js("document.querySelector('.ec-outils').scrollIntoView({block:'start'})")
        vue('modifier')
    avant = [garde()['file'][0], garde()['file'][1]]
    geste('descendre:0')
    attendre("JSON.parse(localStorage.getItem('turath.ecoute.1')).file[1].s===112")
    assert garde()['file'][:2] == avant[::-1] and garde()['i'] == 1, 'la piste en cours suit son rang'
    geste('oter:0')
    affiche('Retiré : ', '#status')
    assert len(garde()['file']) == 39 and garde()['i'] == 0
    geste('modifier')
    attendre("!document.querySelector('.ec-outils')")
    geste('feuille:garder')
    feuille()
    geste('garder', '#ec-feuille')
    affiche('Donne un nom à la liste.', '#status')
    p.fill('#ec-nom', '  Trajet   du matin ')
    p.keyboard.press('Enter')
    feuille(False)
    affiche('Liste gardée : Trajet du matin', '#status')
    attendre("!!document.querySelector('.ec-rayon button')")
    assert 'Trajet du matin' in texte('.ec-rayon') and '39 pistes' in texte('.ec-rayon')
    tient('listes')
    geste('modifier')
    geste('feuille:vider')
    feuille()
    assert 'Les 39 pistes à suivre seront retirées. Tes listes gardées restent.' in texte('#ec-feuille')
    tient('vider', '#ec-feuille')
    geste('vider', '#ec-feuille')
    feuille(False)
    attendre("!!document.querySelector('.ec-une')&&!!document.querySelector('.ec-rayon button')")
    assert garde()['file'] == [] and len(garde()['listes']) == 1
    assert dits()[-1] == {'etat': 'arret'}
    # La liste gardée se rouvre d'un appui.
    geste('feuille:liste:0')
    feuille()
    assert texte('#ec-feuille h2') == 'Trajet du matin' and '39 pistes' in texte('#ec-feuille')
    tient('liste', '#ec-feuille')
    geste('liste-jouer:0', '#ec-feuille')
    feuille(False)
    devient('lecture')
    assert len(garde()['file']) == 39 and texte('#ec-rang') == 'Piste 1 / 39'

    # ---- Le grand écran : trois gros boutons, l'écran qui reste allumé ----
    js('TurathKamil.ops.length=0')
    geste('entrer')
    attendre("location.hash==='#ecoute/grand'&&document.body.classList.contains('ec-grand')")
    r = js("(()=>{const r=document.querySelector('#ec-scene').getBoundingClientRect();return [r.left,r.top,Math.round(r.width),Math.round(r.height),innerWidth,innerHeight]})()")
    assert r[:2] == [0, 0] and r[2:4] == r[4:], ('la scène prend tout l’écran', r)
    gros = lambda: js("[...document.querySelectorAll('.ec-touches button')].map(b=>Math.round(b.getBoundingClientRect().width))")
    tout_tient = lambda: js("""[...document.querySelectorAll('#ec-scene button:not(.ec-l)')].filter(b=>b.offsetParent).every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})""")
    # Écran allumé : le texte prend toute la scène, les boutons sont posés dessus, sous le pouce.
    attendre("!!document.querySelector('.ec-texte #ec-fil .ec-carte.ec-ici')")
    assert min(gros()) >= 44 and max(gros()) >= 60, gros()
    assert tout_tient(), 'tous les boutons tiennent dans l’écran, texte ouvert'
    assert js('TurathKamil.ops.filter(o=>o.op==="ecran").pop()') == {'i': 0, 'op': 'ecran', 'veille': True, 'plein': True}
    assert js("getComputedStyle(document.querySelector('.mobile-nav')).display") == 'none' or width > 900
    assert js("['.ec-suite','.ec-tete'].every(s=>getComputedStyle(document.querySelector(s)).display==='none')")
    assert re.fullmatch(r'\d\d:\d\d', texte('#ec-heure')), texte('#ec-heure')
    tient('grand, texte')
    # Au repos, les commandes s'effacent tout à fait ; le premier appui les rappelle, sans presser le bouton que l'on ne voyait pas.
    seules = "['.ec-commandes','.ec-haut'].every(s=>getComputedStyle(document.querySelector('#ec-scene>'+s)).opacity===%s)&&getComputedStyle(document.querySelector('#ec-fil')).opacity==='1'"
    js("document.body.classList.add('ec-repos')")
    attendre(seules % "'0'")
    o = js("(()=>{const r=document.querySelector('#ec-jouer').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    p.mouse.click(*o)
    attendre(seules % "'1'")
    assert js("document.querySelector('#ec-scene').dataset.etat") in ('lecture', 'attente'), 'le premier appui rappelle les commandes, il ne met pas en pause'
    # Écran éteint : la présentation simple, trois gros boutons et le titre.
    geste('veille')
    affiche('L’écran s’éteindra comme d’habitude : le son continue.', '#status')
    assert not js("document.body.classList.contains('ec-repos')"), 'un appui rend la lumière'
    assert js('TurathKamil.ops.filter(o=>o.op==="ecran").pop().veille') is False and garde()['veille'] is False
    assert not js("!!document.querySelector('.ec-texte,#ec-fil')")
    assert min(gros()) >= 72 and gros()[1] >= 112, gros()
    assert js("getComputedStyle(document.querySelector('.ec-pas')).display") == 'none'
    assert tout_tient(), 'tous les boutons tiennent dans l’écran'
    tient('grand')
    vue('grand')
    js("document.body.classList.add('ec-repos')")
    attendre("getComputedStyle(document.querySelector('#ec-titre')).opacity<.5")
    if entier:
        vue('grand-repos')
        # Le téléphone couché sur le tableau de bord.
        p.set_viewport_size(dict(width=height, height=width))
        attendre(f"innerWidth==={height}")
        assert tout_tient(), 'couché, tout tient'
        assert js("(()=>{const t=document.querySelector('#ec-titre').getBoundingClientRect(),b=document.querySelector('#ec-jouer').getBoundingClientRect();return t.right<=b.left})()"), 'le titre à gauche, les boutons à droite'
        tient('grand couché')
        vue('grand-couche')
        p.set_viewport_size(dict(width=width, height=height))
        attendre(f"innerWidth==={width}")
    geste('veille')
    affiche('L’écran reste allumé : le texte suit la voix.', '#status')
    assert js('TurathKamil.ops.filter(o=>o.op==="ecran").pop().veille') is True
    geste('basculer')
    devient('pause')
    geste('feuille:sommeil')
    feuille()
    geste('fermer', '#ec-feuille')
    feuille(False)
    geste('sortir')
    attendre("location.hash==='#ecoute'&&!document.body.classList.contains('ec-grand')")
    assert js('TurathKamil.ops.filter(o=>o.op==="ecran").pop().veille') is False, 'hors du grand écran, l’écran peut s’éteindre'

    # ---- Le petit lecteur : la lecture accompagne sur les autres écrans, et se tait au micro ----
    geste('basculer')
    devient('lecture')
    ouvrir('home')
    attendre("!!document.querySelector('#ec-mini>a')")
    assert 'Écoute en cours' in texte('.ec-accueil')
    assert js("getComputedStyle(document.querySelector('#ec-mini')).display") == 'flex'
    lisible(p, '#ec-mini', 'petit lecteur')
    vue('mini')
    p.locator('#ec-mini [data-ec="basculer"]').click()
    attendre("document.querySelector('#ec-mini [data-ec=\"basculer\"]').getAttribute('aria-label')==='Écouter'")
    assert dits()[-1]['etat'] == 'pause'
    p.locator('#ec-mini [data-ec="basculer"]').click()
    attendre("document.querySelector('#ec-mini [data-ec=\"basculer\"]').getAttribute('aria-label')==='Mettre en pause'")
    # Là où l'écran a déjà sa barre en bas, il passe au-dessus d'elle : tous les boutons restent sous le doigt.
    for fragment, barre in (('oeuvres/essai-route', '.oe-barre'), ('oeuvres/essai-route/caler', '.oe-barre'), ('oeuvres/essai-route/texte', '.oe-agir'), ('qibla', '.qb-tabs')):
        ouvrir(fragment)
        attendre(f"!!document.querySelector('{barre} button,{barre} a')&&!!document.querySelector('#ec-mini>a')")
        assert not js(COUVERTS, barre), (fragment, js(COUVERTS, barre))
        dedans = js("(()=>{const r=document.querySelector('#ec-mini').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()")
        assert dedans, (fragment, 'le petit lecteur sort de l’écran')
    ouvrir('quran/live-intelligent')
    attendre("!document.querySelector('#ec-mini>a')")
    attendre("TurathEcoute.dits.at(-1).etat!=='lecture'")
    assert js("__sons.every(a=>a.paused)"), 'au micro, plus aucun son'
    ouvrir('home')
    attendre("!!document.querySelector('#ec-mini>a')")
    assert js("document.querySelector('#ec-mini [data-ec=\"basculer\"]').getAttribute('aria-label')") == 'Écouter', 'la lecture ne repart pas seule'
    # Un autre lecteur de l'application prend la parole : celui-ci cède et s'efface.
    p.locator('#ec-mini [data-ec="basculer"]').click()
    attendre("TurathEcoute.dits.at(-1).etat==='lecture'")
    js("dispatchEvent(new CustomEvent('turath-son',{detail:'coran'}))")
    attendre("!document.querySelector('#ec-mini>a')&&TurathEcoute.dits.at(-1).etat==='arret'")
    assert js("__sons.every(a=>a.paused)")

    # ---- Depuis le lecteur du Coran : la sourate ouverte part dans l'écoute ----
    # L'entrée est dans la feuille « Écoute » de la page des versets, que le casque de l'en-tête ouvre.
    ouvrir('quran/36:1')
    attendre("!!document.querySelector('.ql-outils [data-q=ecoute]')")
    p.locator('.ql-outils [data-q=ecoute]').click()
    attendre("!!document.querySelector('#q-modal[open] [data-ec=\"ecouter:s:36\"]')")
    voix.demandes.clear()
    p.locator('#q-modal [data-ec="ecouter:s:36"]').click()
    attendre("location.hash==='#ecoute'&&!document.querySelector('dialog[open]')")
    devient('lecture')
    assert js("document.querySelector('#ec-file li[aria-current] strong').textContent") == texte('#ec-titre')
    assert garde()['file'][garde()['i']] == {'t': 's', 's': 36, 'de': 1, 'a': 83} and voix.versets()[:2] == ['001001', '036001'], voix.versets()
    geste('basculer')
    devient('pause')
    # Au même endroit, le grand écran : la récitation part du verset où l'on en est, le texte la suit, et le retour ramène à la page.
    ouvrir('quran/36:5')
    attendre("!!document.querySelector('.ql-outils [data-q=ecoute]')")
    p.locator('.ql-outils [data-q=ecoute]').click()
    p.wait_for_selector('#q-modal[open] .ql-grand')
    capture(p, f'ec-depuis-coran-{width}')
    voix.demandes.clear()
    p.locator('#q-modal .ql-grand').click()
    attendre("location.hash==='#ecoute/grand'&&!document.querySelector('dialog[open]')&&!!document.querySelector('#ec-fil')")
    devient('lecture')
    assert voix.versets()[0] == '036005', voix.versets()
    attendre("document.querySelector('#ec-fil').textContent.includes('تَنزِيلَ')")
    geste('basculer')
    devient('pause')
    js('history.back()')
    attendre("location.hash==='#quran/36:5'&&!document.body.classList.contains('ec-grand')")
    # Une adresse peut désigner ce que l'on veut entendre : la piste est posée, prête, sans rien lancer.
    voix.demandes.clear()
    ouvrir('ecoute/juz/1')
    attendre("location.hash==='#ecoute'")
    affiche('Prêt : Juz 1', '#status')
    assert etat() == 'pause' and not voix.demandes and garde()['file'][garde()['i']] == {'t': 's', 's': 1, 'de': 1, 'a': 7}

    # ---- Fermer et rouvrir : la file, la place et les listes sont là ----
    place = garde()
    p.reload()
    attendre("!!document.querySelector('#ec-scene')")
    assert garde()['file'] == place['file'] and garde()['i'] == place['i'] and len(garde()['listes']) == 1
    assert etat() == 'pause' and not js("!!document.querySelector('#ec-mini>a')"), 'rien ne s’entend, rien ne s’affiche hors de l’écran'
    ouvrir('home')
    assert 'Reprendre l’écoute' in texte('.ec-accueil')
    # La sauvegarde en un seul fichier emporte les listes.
    ouvrir('parametres')
    p.locator('[data-rg-faire="sauver"]').click()
    attendre('!!window.__copie')
    copie = js('window.__copie')
    assert '"Trajet du matin"' in copie, 'la sauvegarde contient la liste gardée'
    # Sur un appareil neuf, le fichier rend la liste à suivre et les listes gardées.
    js("localStorage.removeItem('turath.ecoute.1')")
    p.reload()
    attendre("!!document.querySelector('#rg-fichier')")
    p.set_input_files('#rg-fichier', files=[{'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()}])
    affiche(f"Écoute : 1 liste gardée, {len(place['file'])} pistes à suivre", '#rg-venu')
    p.locator('[data-rg-faire="restaurer"]').click()
    affiche('Tout est restauré.', '#rg-venu')
    assert garde()['file'] == place['file'] and [l['nom'] for l in garde()['listes']] == ['Trajet du matin'], garde()['listes']

    # ---- Fermer le petit lecteur : le son se tait, l'avis s'en va, la liste reste ----
    ouvrir('ecoute')
    attendre("!!document.querySelector('#ec-scene')")
    geste('basculer')
    devient('lecture')
    ouvrir('home')
    attendre("!!document.querySelector('#ec-mini>a')")
    p.locator('#ec-mini [data-ec="taire"]').click()
    attendre("!document.querySelector('#ec-mini>a')&&TurathEcoute.dits.at(-1).etat==='arret'")
    assert js("__sons.every(a=>a.paused)") and len(garde()['file']) == len(place['file'])

    # ---- Tout le Coran dans l'ordre, puis la liste pleine : elle le dit, sans rien couper en silence ----
    ouvrir('ecoute')
    attendre("!!document.querySelector('#ec-scene')")
    n = len(garde()['file'])
    geste('feuille:ajout')
    feuille()
    geste('onglet:juz', '#ec-feuille')
    geste('tout', '#ec-feuille')
    affiche('Ajouté à la suite : tout le Coran', '#status')
    f = garde()['file']
    assert len(f) == n + 114 and f[n] == {'t': 's', 's': 1, 'de': 1, 'a': 7} and f[-1] == {'t': 's', 's': 114, 'de': 1, 'a': 6}
    geste('tout', '#ec-feuille')
    affiche('Ajouté à la suite : tout le Coran', '#status')
    geste('tout', '#ec-feuille')
    affiche(f'La liste est pleine : {300 - n - 228} pistes ajoutées sur 114.', '#status')
    geste('tout', '#ec-feuille')
    affiche('La liste est pleine : 300 pistes au plus.', '#status')
    assert len(garde()['file']) == 300
    geste('fermer', '#ec-feuille')
    feuille(False)
    attendre("document.querySelectorAll('#ec-file li').length===300")
    assert '300 pistes' in texte('.ec-ligne-t')
    tient('liste pleine')

    # ---- Une liste gardée s'ajoute à la suite d'une autre, puis se supprime ----
    geste('modifier')
    geste('feuille:vider')
    feuille()
    geste('vider', '#ec-feuille')
    feuille(False)
    attendre("!!document.querySelector('.ec-une')")
    geste('feuille:liste:0')
    feuille()
    geste('liste-suite:0', '#ec-feuille')
    feuille(False)
    affiche('Ajouté à la suite : Trajet du matin', '#status')
    attendre("document.querySelectorAll('#ec-file li').length===39")
    assert etat() == 'pause' and not js("__sons.some(a=>!a.paused)"), 'ajouter une liste ne lance rien'
    geste('feuille:liste:0')
    feuille()
    geste('oublier:0', '#ec-feuille')
    feuille(False)
    affiche('Liste supprimée : Trajet du matin', '#status')
    attendre("!document.querySelector('.ec-rayon button')")
    assert garde()['listes'] == [] and len(garde()['file']) == 39

    # ---- Écran allumé, le texte suit la voix : une khassaïde calée, puis des sourates dans la lecture du récitant ----
    avant = garde()
    js(CALER, base64.b64encode(silence(20000)).decode())
    suivre = {'v': 1, 'i': 0, 'ou': None, 'voix': 'minshawi', 'repete': 'non', 'veille': True, 'listes': [],
              'file': [{'t': 'o', 'id': 'essai-cale', 'p': 'voix-c'}, {'t': 's', 's': 112}, {'t': 's', 's': 1}, {'t': 's', 's': 2, 'de': 282, 'a': 283}, {'t': 'l', 'id': LIVRE}]}
    js("m=>localStorage.setItem('turath.ecoute.1',JSON.stringify(m))", suivre)
    p.reload()
    attendre("document.querySelector('#ec-titre')?.textContent==='La route du matin'")
    geste('suivre')
    ici = "document.querySelector('.ec-carte.ec-ici')"
    allumes = "document.querySelectorAll('.ec-w.ec-dit-w,.ec-w.ec-ici-w').length"
    attendre(f"location.hash==='#ecoute/grand'&&{ici}?.dataset.k==='0'")
    assert js(f"{ici}.querySelector('h3').textContent") == 'Ouverture' and js(allumes) == 0, 'avant la voix, le premier vers attend, éteint'
    attendre("document.querySelector('.ec-carte.ec-apres')?.dataset.k==='1'")
    temps = lambda: js("Math.max(0,...__sons.filter(a=>a.src.startsWith('blob:')).map(a=>a.currentTime))")
    # Ce qui est écrit tient dans le cadre d'or, sans mot coupé, et le verset suivant s'arrête au-dessus de la ligne d'avancée.
    dans_le_cadre = """(()=>{const q=s=>document.querySelector(s)?.getBoundingClientRect(),h=q('.ec-haute').top,b=q('.ec-basse').top,g=q('.ec-fond').left-1,d=q('.ec-fond').right+1,c=document.querySelector('.ec-carte.ec-ici');
      const l=[...c.querySelectorAll('.ec-w,.ec-m,h3')].map(w=>[w.textContent,w.getBoundingClientRect(),w.clientWidth>0&&w.scrollWidth>w.clientWidth+1&&!w.classList.contains('ec-ici-w')]);
      const s=q('.ec-dit.ec-ici');if(s)l.push(['traduction',s,false]);
      const f=l.map(([n,r,k])=>[n,k?'coupé':r.left<g?'à gauche':r.right>d?'à droite':r.top<h-r.height*.45?'trop haut':r.bottom>b+r.height*.2?'trop bas':'']).filter(x=>x[1]).map(x=>x.join(' '));
      const p=q('.ec-carte.ec-apres');if(p&&document.body.classList.contains('ec-repos')&&p.bottom>q('#ec-avance').top)f.push('le suivant descend trop');
      if(h<q('.ec-tete-s').bottom)f.push('le cadre monte sur le titre');
      return f})()"""
    pose_ = lambda: p.wait_for_timeout(1150)      # le temps qu'un verset prenne sa place

    def cadre(quoi):
        pose_()
        sort = js(dans_le_cadre)
        if sort:
            vue('texte-sort-du-cadre')
        assert sort == [], (quoi, sort)
    cadre('le premier vers')
    geste('basculer')
    devient('lecture')
    attendre(f"{ici}.dataset.k==='0'&&{ici}.querySelector('.ec-w.ec-ici-w')?.textContent==='مشى'")
    attendre(f"{ici}.querySelector('b:last-of-type .ec-w.ec-ici-w')?.textContent==='وفتح'")
    attendre(f"{ici}.dataset.k==='1'&&document.querySelector('.ec-num span').textContent==='2'")
    assert js("document.querySelectorAll('.ec-carte:not([aria-hidden])').length") == 1, 'un seul vers se lit à la fois'
    # Chaque mot s'éclaire à son tour, et le texte reste celui du poème.
    attendre(f"{ici}.querySelectorAll('.ec-w.ec-dit-w').length>=1&&!!{ici}.querySelector('.ec-w.ec-ici-w')")
    assert js(f"{ici}.querySelector('.ec-c-ar').textContent===[...{ici}.querySelectorAll('.ec-w')].map(w=>w.textContent).join(' ')")
    tient('texte d’une khassaïde')
    vue('texte-khassaide')
    # À la main, on passe d'un vers à l'autre : au clavier, ou en glissant le doigt vers le haut ; la voix y va.
    p.locator('#ec-fil').press('ArrowDown')
    attendre(f"{ici}.dataset.k==='2'")
    assert 7 <= temps() < 9, temps()
    cadre('un vers au milieu')
    milieu = js("[innerWidth/2,innerHeight*.45]")
    p.mouse.move(*milieu)
    p.mouse.down()
    p.mouse.move(milieu[0], milieu[1] + 130, steps=4)
    p.mouse.up()
    attendre(f"+{ici}.dataset.k<2")
    # La grandeur des lettres, ce qui s'écrit sous l'arabe, et les trois ambiances.
    geste('basculer')
    devient('pause')
    grandeur = lambda: js(f"parseFloat({ici}.style.getPropertyValue('--f'))")
    avant_t = grandeur()
    geste('feuille:texte')
    feuille()
    tient('réglages du texte', '#ec-feuille')
    geste('vue:t:0', '#ec-feuille')
    petites = grandeur()
    geste('vue:t:3', '#ec-feuille')
    assert petites < avant_t * .9 and grandeur() > avant_t * .97 and garde()['vue']['t'] == 3, (petites, avant_t, grandeur())
    geste('vue:ph:0', '#ec-feuille')
    assert not js("!!document.querySelector('.ec-m')") and garde()['vue'] == {'t': 3, 'ph': False, 'fr': True, 'c': 'e'}
    geste('vue:t:1', '#ec-feuille')
    geste('vue:ph:1', '#ec-feuille')
    fonds = set()
    for c in 'lpe':
        geste('vue:c:' + c, '#ec-feuille')
        fonds.add(js("getComputedStyle(document.querySelector('.ec-fond')).backgroundColor"))
        assert garde()['vue']['c'] == c
    assert len(fonds) == 3, fonds
    geste('fermer', '#ec-feuille')
    feuille(False)
    # Une sourate : la basmala, sans numéro ni traduction, puis chaque verset avec les siens, et sa phonétique, mot pour mot.
    voix.son = silence(1500)
    geste('suivant')
    attendre("['lecture','pause'].includes(document.querySelector('#ec-scene').dataset.etat)")
    if js("document.querySelector('#ec-scene').dataset.etat") != 'lecture':
        geste('basculer')
    devient('lecture')
    numero = "document.querySelector('.ec-num span')?.textContent"
    attendre(f"document.querySelector('#ec-titre').textContent!=='La route du matin'&&!!{ici}")
    assert js(f"{ici}.classList.contains('ec-basmala')&&{numero}===''&&!document.querySelector('.ec-dit.ec-ici')")
    dits = f"""(()=>{{const l={ici},w=[...l.querySelectorAll('.ec-w')],m=[...l.querySelectorAll('.ec-m')],i=w.findIndex(x=>x.classList.contains('ec-ici-w'));
      return {{n:{numero},mots:w.map(x=>x.textContent),lu:m.map(x=>x.textContent).join(' '),ici:i,lit:m.findIndex(x=>x.classList.contains('ec-ici-w')),dits:w.filter(x=>x.classList.contains('ec-dit-w')).length,
       p:i<0?-1:+w[i].style.getPropertyValue('--p'),souffle:document.querySelector('#ec-fil').classList.contains('ec-souffle')}}}})()"""
    attendre(f"{numero}==='1'")
    vus = []
    for _ in range(400):
        o = js(dits)
        if o['n'] != '1':
            break
        vus.append(o)
        p.wait_for_timeout(15)
    vue('texte-mots')
    attendus = MOTS[111][0]
    # Le récitant de l'essai respire après « huwa » : la phonétique s'écrit comme on l'entend, « hû », puis reprend sur « allâhu ».
    assert vus[0]['mots'] == attendus and vus[0]['lu'] == 'qul hû allâhu aḥad', (vus[0], attendus)
    assert all(o['ici'] < 0 or o['dits'] == o['ici'] == o['lit'] for o in vus), 'tout ce qui précède le mot en cours est dit, rien de ce qui le suit, et la phonétique avance avec lui'
    rangs = [o['ici'] for o in vus if o['ici'] >= 0]
    assert rangs == sorted(rangs) and len(set(rangs)) >= 3, rangs
    assert any(o['souffle'] and o['ici'] == 1 and o['p'] == 1 for o in vus), ('il respire après le deuxième mot', vus)
    assert any(0 < o['p'] < 1 for o in vus), 'le mot se remplit pendant qu’il est dit'
    attendre(f"{numero}==='2'&&!!document.querySelector('.ec-dit.ec-ici .ec-sens')?.textContent")
    vue('texte-sourate')
    # La lueur est derrière le mot dit, au repos comme en route.
    geste('basculer')
    devient('pause')
    attendre(f"""(()=>{{const w={ici}.querySelector('.ec-w.ec-ici-w')||[...{ici}.querySelectorAll('.ec-w.ec-dit-w')].pop()||{ici}.querySelector('.ec-w'),l=document.querySelector('.ec-lueur');
      if(!l.classList.contains('ec-la'))return !{ici}.querySelector('.ec-ici-w');const a=w.getBoundingClientRect(),b=l.getBoundingClientRect();return Math.hypot((a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2)<6}})()""")
    cadre('un verset court')
    geste('basculer')
    devient('lecture')
    # Un verset que l'on n'a pas su caler s'éclaire en entier, sans mot en cours.
    attendre(f"{numero}==='3'")
    assert js(f"{ici}.classList.contains('ec-tout')") and js(dits)['ici'] < 0 and not js("!!document.querySelector('.ec-lueur.ec-la')")
    geste('glisser:1')
    attendre(f"{numero}==='4'")
    # La Fâtiha dans les deux lectures : le texte est celui du récitant choisi.
    geste('suivant')
    attendre(f"{numero}==='1'&&{ici}.textContent.includes('bismi')")
    geste('basculer')
    devient('pause')

    def ligne4():
        for n in '234':
            geste('glisser:1')
            attendre(f"{numero}==='{n}'")
        return js(f"{ici}.querySelector('.ec-c-ar').textContent.normalize('NFC')")
    hafs = ligne4()
    js("m=>localStorage.setItem('turath.ecoute.1',JSON.stringify({...JSON.parse(localStorage.getItem('turath.ecoute.1')),ou:null,voix:'w-dosary'}))")
    p.reload()
    attendre(f"!!{ici}&&{numero}==='1'")
    warsh = ligne4()
    assert '\u0670' in hafs.split()[0] and '\u0670' not in warsh.split()[0], ('mâliki en Hafs, maliki en Warsh', hafs, warsh)
    assert not js("!!document.querySelector('.ec-m')"), 'pas de phonétique pour le Warsh'
    tient('texte en Warsh')
    # Un verset d'une page se donne en plusieurs temps : le cadre et la traduction restent, l'arabe avance, et rien ne manque.
    js("m=>localStorage.setItem('turath.ecoute.1',JSON.stringify({...JSON.parse(localStorage.getItem('turath.ecoute.1')),ou:null,i:3,voix:'minshawi'}))")
    p.reload()
    voix.son = silence(14000)
    attendre(f"{numero}==='282'")
    js("""(()=>{const vu=()=>{
      const q=s=>document.querySelector('#ec-fil '+s),c=q('.ec-carte.ec-ici'),s=q('.ec-dit.ec-ici .ec-sens');
      if(!c||q('.ec-num span').textContent!=='282')return;
      __temps[c.dataset.p]=[...c.querySelectorAll('.ec-w')].map(w=>w.textContent);if(s&&!__glisse.includes(s.style.transform))__glisse.push(s.style.transform)};
      window.__temps={};window.__glisse=[];new MutationObserver(vu).observe(document.body,{subtree:true,attributes:true,childList:true});vu()})()""")
    geste('basculer')
    devient('lecture')
    attendre("Object.keys(__temps).length>=3")
    vue('texte-long')
    attendre(f"{numero}==='283'", 25000)
    dits_ = {int(k): v for k, v in js('__temps').items()}
    assert sorted(dits_) == list(range(len(dits_))) and len(dits_) >= 4, sorted(dits_)
    assert [m for k in sorted(dits_) for m in dits_[k]] == MOTS[1][281], 'les temps du verset, mis bout à bout, redonnent tout le verset'
    assert len(js('__glisse')) > 3, ('la traduction se déroule avec la voix', js('__glisse'))
    geste('basculer')
    devient('pause')
    for t in (3, 0, 1):
        geste('feuille:texte')
        feuille()
        geste(f'vue:t:{t}', '#ec-feuille')
        geste('fermer', '#ec-feuille')
        feuille(False)
        cadre(f'un long verset, lettres {t}')
    tient('verset long')
    if entier:
        p.set_viewport_size(dict(width=height, height=width))
        attendre(f"innerWidth==={height}")
        pose_()
        assert tout_tient(), 'couché avec le texte, tout tient'
        cadre('couché')
        tient('texte couché')
        geste('basculer')
        devient('lecture')
        js("document.body.classList.add('ec-repos')")
        pose_()
        vue('texte-couche')
        geste('basculer')
        devient('pause')
        p.set_viewport_size(dict(width=width, height=height))
        attendre(f"innerWidth==={width}")
    # Une récitation jointe à un livre n'a pas de texte calé : la présentation simple, sans rien promettre.
    geste('suivant')
    attendre("!document.querySelector('.ec-texte')&&!!document.querySelector('.ec-plein')")
    affiche('Carnet de route')
    geste('sortir')
    attendre("location.hash==='#ecoute'")
    assert not js("!!document.querySelector('[data-ec=suivre]')"), 'rien à suivre pour ce son'
    voix.son = silence(260)
    js("m=>localStorage.setItem('turath.ecoute.1',JSON.stringify(m))", avant)
    p.reload()
    attendre("document.querySelectorAll('#ec-file li').length===39")

    # ---- Un son retiré de l'appareil : sa piste reste, grisée, et la lecture passe à la suivante ----
    js("""()=>new Promise((ok,non)=>{const r=indexedDB.open('turath-oeuvres-1');r.onsuccess=()=>{const t=r.result.transaction('sons','readwrite');t.objectStore('sons').clear();t.oncomplete=()=>{r.result.close();ok()};t.onabort=()=>non(t.error)};r.onerror=()=>non(r.error)})""")
    rang = next(k for k, x in enumerate(garde()['file']) if x['t'] == 'o')
    p.reload()
    attendre(f"document.querySelectorAll('#ec-file li')[{rang}]?.classList.contains('ec-absent')")
    assert 'Ce son n’est plus sur l’appareil' in texte(f'#ec-file li:nth-child({rang + 1})')
    geste(f'aller:{rang}')
    affiche('Un son n’est plus sur l’appareil : piste passée.', '#status')
    attendre(f"document.querySelector('#ec-rang').textContent==='Piste {rang + 2} / 39'")
    geste('basculer')
    devient('pause')
    tient('son absent')

    if entier:
        # ---- Le dernier son de la liste manque : celui qu'on quitte se tait, comme l'écran le dit ----
        js("""([octets,livre])=>new Promise((ok,non)=>{const r=indexedDB.open('turath-livres-1');r.onsuccess=()=>{const t=r.result.transaction('fichiers','readwrite');
          t.objectStore('fichiers').put({type:'audio/wav',octets:Uint8Array.from(atob(octets),c=>c.charCodeAt(0)).buffer},[livre,'audio',0,0]);t.oncomplete=()=>{r.result.close();ok()};t.onabort=()=>non(t.error)};r.onerror=()=>non(r.error)})""",
           [base64.b64encode(silence(30000)).decode(), LIVRE])
        liste = garde()
        js("([s,l])=>localStorage.setItem('turath.ecoute.1',JSON.stringify({...s,file:[{t:'l',id:l},s.file.find(x=>x.t==='o')],i:0,ou:null}))", [liste, LIVRE])
        p.reload()
        attendre("document.querySelectorAll('#ec-file li').length===2")
        geste('basculer')
        devient('lecture')
        geste('suivant')
        devient('fini')
        assert js("__sons.every(a=>a.paused)"), 'la liste est terminée, et un son continue'

        # ---- Un réseau qui ne répond plus : après trois minutes, la pause est une vraie pause, même quand il revient ----
        js("s=>localStorage.setItem('turath.ecoute.1',JSON.stringify({...s,file:[{t:'s',s:112,de:1,a:4}],i:0,ou:null}))", liste)
        p.clock.install()
        p.reload()
        attendre("document.querySelectorAll('#ec-file li').length===1")
        voix.muet = True
        geste('basculer')
        for _ in range(16):
            p.clock.run_for(15000)
        devient('pause')
        assert voix.retenues, 'aucune demande n’est restée sans réponse'
        voix.muet = False
        for r in voix.retenues:
            try:
                r.fulfill(status=200, headers={'content-type': 'audio/wav', 'cache-control': 'no-store'}, body=voix.son)
            except Exception:
                pass  # une demande que la page a déjà abandonnée
        p.wait_for_timeout(600)
        assert js("__sons.every(a=>a.paused)") and etat() == 'pause', 'le réseau revient : le son repart sans qu’on le demande'

    # ---- Chaque thème reste lisible ----
    ouvrir('ecoute')
    attendre("!!document.querySelector('#ec-scene')")
    for theme in THEMES:
        poser_theme(p, theme)
        tient(theme)
        if entier:
            vue(theme)
        geste('feuille:ajout')
        feuille()
        tient(theme + ' feuille', '#ec-feuille')
        geste('fermer', '#ec-feuille')
        feuille(False)
    assert not erreurs, erreurs
    p.close()
    print(f'PASS Écoute & Trajet {width}x{height}')
