"""La Séance dans le navigateur : préparer la fiche, la partager, rattacher le Kamil et le Dollu, dire l'étape en cours, ouvrir une séance reçue.
Android et le serveur sont joués par la page, avec les règles mêmes de coeur.js (dont check_sql.sh prouve qu'elles répondent comme le serveur).
Les noms de la séance, du groupe et du lieu sont inventés : aucun texte religieux n'entre dans cet essai."""
import json
import os
from pathlib import Path

from controles import THEMES, attendre as patienter, lisible, poser_theme, retour
from kamil.check_kamil import PONT as PONT_KAMIL  # le serveur du Khatm Kamil, joué dans la page : le détour de la fiche y crée un vrai Kamil

SITE = 'https://bayeousmane1.github.io/turath/'
AUTRE = 'x' * 24  # le secret d'un autre organisateur, pour jouer une séance reçue


def attendre(page, condition, delai=6000):
    patienter(page, condition, delai)
    return True


# L'application Android et le serveur, joués par la page.
COEUR = 'window.__Coeur=(()=>{' + (Path(__file__).parent / 'coeur.js').read_text(encoding='utf-8') + ';return SeanceCoeur})();'
PONT = """window.__ops=[];
// Le serveur joué garde ses salles d'un rechargement à l'autre, comme un vrai : elles vivent dans la session de l'onglet.
window.__srv=JSON.parse(sessionStorage.getItem('sn.essai')||'null')||{salles:{},par:{},vus:{},codes:['SNA234','SNB345','SNC456','SND567','SNE678','SNF789'],panne:false};
addEventListener('pagehide',()=>sessionStorage.setItem('sn.essai',JSON.stringify(__srv)));
window.__serveur=(a,d)=>{const Q=__Coeur.serveur,M=__srv,n=c=>(M.vus[c]||[]).length;
 if(a==='new'){if(M.par[d.admin])return{...Q.etat(M.salles[M.par[d.admin]],true),vus:n(M.par[d.admin])};
  const s=Q.creer(d,M.codes[0]);if(s.e)return s;M.salles[M.codes.shift()]=s;M.par[d.admin]=s.c;return{...Q.etat(s,true),vus:0}}
 const S=M.salles[d.c];if(!S)return{e:'gone'};
 const chef=d.admin===S.admin;
 if(a==='get'){if(!chef&&d.dev){const l=M.vus[d.c]=M.vus[d.c]||[];if(!l.includes(d.dev))l.push(d.dev)}
  return d.v===S.v?(chef?{v:S.v,vus:n(d.c)}:{v:S.v}):chef?{...Q.etat(S,true),vus:n(d.c)}:Q.etat(S,false)}
 if(a==='set'||a==='cur'){const r=a==='set'?Q.poser(S,d):Q.pointer(S,d);return r.e?r:{...r,vus:n(d.c)}}
 if(a==='close'){if(!chef)return{e:'bad'};delete M.salles[d.c];delete M.par[S.admin];return{ok:1}}
 return{e:'bad'}};
window.TurathSeance={onmessage:null,postMessage(s){const o=JSON.parse(s),r={i:o.i,ok:true};__ops.push(o.op);
 if(o.op==='rpc'){const q=JSON.parse(o.b);if(__srv.panne){r.ok=false;r.e='reseau'}else r.r=JSON.stringify(__serveur(q.p_action,q.p_data))}
 else if(o.op==='partager')window.__partage=o.texte;
 else if(o.op==='copier')window.__copie=o.texte;
 else if(o.op==='ecran')window.__veille=o.veille;
 else if(o.op==='agenda'){window.__agenda=o;if(window.__sansAgenda){r.ok=false;r.e='appli'}}
 setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(r)}),5)}};"""

# Un Kamil dans la mémoire de l'application, avec ce qu'elle y range vraiment : son réseau (« web » ou « local ») et son état.
KAMIL = "(c,t,net)=>({c,net,le:1,K:{t,r:'h',m:'juz',s:[1,3000],rd:[[1,0,'00']],o:1,g:1,v:1,l:1}})"

# Ce qui dépasse de l'écran, s'il y a lieu : les éléments les plus profonds dont le bord droit sort.
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#sn *,#sn-dialogue *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>l+1&&!e.closest('.sn-etoile')});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""


def check_seance(browser, route, entry, width, height, capture):
    p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', timezone_id='Africa/Dakar', service_workers='block')
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
    if os.environ.get('SN_BAVARD'):
        p.on('console', lambda m: print('console', m.type, m.text[:300]))
    p.route('**/*', route)
    p.set_default_timeout(8000)
    p.add_init_script(COEUR + PONT + PONT_KAMIL)
    vue = lambda n: capture(p, f'sn-{n}-{width}')
    texte = lambda s: ' '.join(p.locator(s).first.text_content().split())
    js = p.evaluate
    garde = lambda: js("JSON.parse(localStorage.getItem('turath.seance.1'))")

    def geste(k, dans='#sn,#sn-dialogue', n=0):
        b = p.locator(f':is({dans}) :is([data-do="{k}"],[data-sn="{k}"])').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def avis(mots):
        assert attendre(p, f"document.body.innerText.includes({json.dumps(mots)})"), (mots, texte('body')[-300:])

    def tient(ou):
        assert not erreurs, (ou, erreurs)
        # Deux fois : telles quelles, puis avec des lettres plus larges, comme sur un appareil dont la police est moins étroite.
        for lettres in ('', '*{letter-spacing:.05em!important}'):
            if lettres:
                js('r=>document.styleSheets[0].insertRule(r,document.styleSheets[0].cssRules.length)', lettres)
            trop = js(DEBORDE)
            if lettres:
                js('document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)')
            assert not trop, ('déborde', ou, 'lettres larges' if lettres else '', trop)

    def themes(ou, racine='#sn'):
        for theme in THEMES:
            poser_theme(p, theme)
            lisible(p, racine, (theme, ou, width))
        poser_theme(p, THEMES[0])

    def aller(h, pret):
        js('h=>{location.hash=h}', h)
        assert attendre(p, pret), h

    # ── L'accueil : rien encore, une invitation à préparer la première séance, et une entrée dans le menu ──
    p.goto(entry + '#seance')
    assert attendre(p, "!!document.querySelector('#sn .sn-une')")
    assert js("[...document.querySelectorAll('#main-nav a')].some(a=>a.getAttribute('href')==='#seance'&&a.textContent.includes('Séance'))"), 'menu'
    assert not p.locator('#sn-miennes,#sn-recues').count()
    assert js("document.body.dataset.space") == 'seance'
    tient('accueil')
    themes('accueil')
    vue('accueil')
    # Un code mal formé est dit tout de suite.
    p.fill('#sn .sn-ouvre input', 'abc')
    p.locator('#sn .sn-ouvre button').click()
    avis('Ce code n’a pas la bonne forme')

    # ── Préparer : le formulaire refuse ce qui manque, en disant quoi ──
    p.locator('#sn .sn-une .sn-or').click()
    assert attendre(p, "location.hash==='#seance/nouvelle'&&!!document.querySelector('.sn-forme')")
    assert p.locator('.sn-pa').count() == 5 and js("[...document.querySelectorAll('.sn-pa select')].map(s=>s.value).join()") == ',k,d,q,'
    enregistrer = lambda: p.locator('.sn-forme > button.sn-or').click()
    faute = lambda mots: attendre(p, f"!document.querySelector('#sn-faute').hidden&&document.querySelector('#sn-faute').textContent.includes({json.dumps(mots)})")
    enregistrer()
    assert faute('Donne un nom à la séance') and js("document.activeElement.name") == 't'
    p.fill('.sn-forme [name=t]', 'Veillée d’essai')
    p.fill('.sn-forme [name=g]', 'Cercle des Jardins')
    p.fill('.sn-forme [name=l]', 'Salle du marché')
    enregistrer()
    assert faute('Choisis la date')
    geste('quand', n=1)
    assert p.locator('.sn-jour').count() == 7 and not p.locator('.sn-forme [name=d]').count()
    enregistrer()
    assert faute('Choisis le jour de la semaine')
    p.locator('.sn-jour[aria-label=jeudi]').click()
    assert p.locator('.sn-jour[aria-pressed=true]').count() == 1
    p.fill('.sn-forme [name=h]', '21:00')
    p.fill('.sn-forme [name=n]', 'Bienvenue à tous, portes ouvertes dès 20 h 30.')
    # Le programme : renommer, retirer, ajouter, déplacer, donner une heure.
    noms = lambda: js("[...document.querySelectorAll('.sn-pa-t')].map(i=>i.value)")
    p.locator('.sn-pa-t').first.fill('Accueil des invités')
    p.locator('.sn-pa [data-do="pas-retire"]').last.click()
    assert p.locator('.sn-pa').count() == 4
    geste('pas-ajoute')
    assert p.locator('.sn-pa').count() == 5 and js("document.activeElement.classList.contains('sn-pa-t')&&document.activeElement.value===''")
    enregistrer()
    assert faute('Donne un nom à l’étape 5')
    p.locator('.sn-pa-t').last.fill('Clôture')
    p.locator('.sn-pa [data-do="pas-haut"]').last.click()
    assert noms()[3:] == ['Clôture', 'Distribution Qaṣâ’id'], noms()
    assert js("document.activeElement.closest('.sn-pa').querySelector('.sn-pa-t').value") == 'Clôture', 'le bouton suit son étape'
    p.locator('.sn-pa').nth(3).locator('[data-do="pas-bas"]').click()
    assert noms()[3:] == ['Distribution Qaṣâ’id', 'Clôture'], noms()
    assert p.locator('.sn-pa').last.locator('[data-do="pas-bas"]').is_disabled() and p.locator('.sn-pa').first.locator('[data-do="pas-haut"]').is_disabled()
    p.locator('.sn-pa').nth(1).locator('input[type=time]').fill('21:15')
    p.locator('.sn-pa-t').last.fill('Suite sur exemple.org/soir')
    enregistrer()
    assert faute('Pas de lien dans les textes')
    p.locator('.sn-pa-t').last.fill('Clôture')
    tient('formulaire')
    themes('formulaire')
    vue('formulaire')
    # Ce qui est écrit survit à un rechargement, puis « tout effacer » repart de zéro.
    p.reload()
    assert attendre(p, "!!document.querySelector('.sn-forme')")
    assert p.input_value('.sn-forme [name=t]') == 'Veillée d’essai' and p.input_value('.sn-forme [name=h]') == '21:00'
    assert noms() == ['Accueil des invités', 'Khatm Kamil', 'Dollu', 'Distribution Qaṣâ’id', 'Clôture'], noms()
    assert p.locator('.sn-jour[aria-pressed=true]').get_attribute('aria-label') == 'jeudi'
    assert js("localStorage.getItem('turath.seance.1')") is None, 'rien n’est enregistré avant le bouton'
    enregistrer()

    # ── Ma séance, avant le partage : la fiche comme tous la verront, sans numéros à toucher ──
    assert attendre(p, "/^#seance\\/[a-z0-9]{10}$/.test(location.hash)&&!!document.querySelector('#sn .sn-fiche')")
    ident = js('location.hash.slice(8)')
    assert js("localStorage.getItem('turath.seance.brouillon.1')") is None
    assert texte('.sn-heros h1') == 'Veillée d’essai' and 'Cercle des Jardins' in texte('.sn-puce')
    assert 'Chaque jeudi · 21:00' in texte('.sn-reperes') and 'Salle du marché' in texte('.sn-reperes'), texte('.sn-reperes')
    assert 'Bienvenue à tous' in texte('.sn-mot')
    assert p.locator('.sn-e').count() == 5 and not p.locator('button.sn-pt').count() and not p.locator('.sn-moment').count()
    assert '21:15 · Prendre une part du Coran et la lire' in texte('.sn-e:nth-child(2) small')
    assert p.locator('.sn-avis').count() == 1 and not p.locator('#sn-regie,#sn-inviter').count()
    assert p.locator('#sn-liens .sn-lie.sn-vide').count() == 3 and p.locator('.sn-attente').count() == 3
    assert texte('.sn-avis .sn-avant').startswith('3 étapes n’ouvrent encore rien : les invités y liront « Bientôt ».'), texte('.sn-avis')
    assert js("__ops.length") == 0, 'rien ne part tant que la séance n’est pas partagée'
    tient('avant partage')
    themes('avant partage')
    vue('avant-partage')

    # ── Partager : un code, un lien, un QR ──
    # Le lien est créé, mais la réponse se perd ; l'heure et le lieu sont corrigés avant de réessayer : ce sont eux que les invités doivent lire.
    def corriger(heure, lieu):
        aller(f'#seance/{ident}/modifier', "!!document.querySelector('.sn-forme')")
        p.fill('.sn-forme [name=h]', heure)
        p.fill('.sn-forme [name=l]', lieu)
        enregistrer()
        assert attendre(p, f"location.hash==='#seance/{ident}'&&!!document.querySelector('[data-do=publier]')")
    corriger('20:15', 'Ancien lieu')
    js("(()=>{const f=__serveur;window.__serveur=(a,d)=>{const r=f(a,d);if(a!=='new')return r;window.__serveur=f;return{e:'reseau'}}})()")
    geste('publier')
    assert attendre(p, "Object.keys(__srv.salles).length===1&&!document.querySelector('[data-do=publier]').disabled")
    assert not p.locator('#sn-dialogue .sn-qr').count() and garde()['miennes'][0]['c'] == ''
    corriger('21:00', 'Salle du marché')
    geste('publier')
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-qr svg')")
    assert attendre(p, "__srv.salles.SNA234.f.h==='21:00'&&__srv.salles.SNA234.f.l==='Salle du marché'"), js('__srv.salles.SNA234.f')
    assert attendre(p, "!JSON.parse(localStorage.getItem('turath.seance.1')).miennes[0].sale")
    code = texte('#sn-dialogue .sn-code')
    assert code == 'SNA234' and texte('#sn-dialogue .sn-lien') == 'bayeousmane1.github.io/turath/s/#SNA234'
    assert js("Object.keys(__srv.salles).join()") == 'SNA234' and garde()['miennes'][0]['c'] == code
    lisible(p, '#sn-dialogue', ('feuille de partage', width))
    tient('feuille de partage')
    vue('partage')
    geste('partager', dans='#sn-dialogue')
    assert attendre(p, "!!window.__partage")
    invitation = js('__partage')
    assert invitation.startswith('*Veillée d’essai* · Cercle des Jardins\nChaque jeudi · 21:00\nSalle du marché\n') and invitation.endswith(SITE + 's/#SNA234'), invitation
    assert 'Programme, Khatm Kamil, Dollu, Distribution Qaṣâ’id : un seul lien' in invitation
    geste('copier', dans='#sn-dialogue')
    assert attendre(p, f"window.__copie==={json.dumps(SITE + 's/#SNA234')}")
    geste('fermer', dans='#sn-dialogue')
    assert not p.locator('.sn-avis').count() and p.locator('#sn-regie,#sn-inviter').count() == 2 and p.locator('button.sn-pt').count() == 5

    # ── Rattacher : un Kamil de cet appareil se choisit dans la liste, le reste par son code ou son lien ──
    # Deux Kamils tels que l'application les garde : l'un en ligne, l'autre lancé sans Internet, sur le Wi-Fi de l'appareil.
    js("localStorage.setItem('turath.kamil.essai',localStorage.getItem('turath.kamil.1')||'');localStorage.setItem('turath.kamil.1',JSON.stringify({liste:[(" + KAMIL + ")('KAM234','Kamil d’essai','web'),(" + KAMIL + ")('KAM999','Kamil sans Internet','local')]}))")
    aller('#seance', "!!document.querySelector('#sn-miennes .sn-carte')")
    assert 'Veillée d’essai' in texte('#sn-miennes .sn-carte') and 'Chaque jeudi · 21:00 · Cercle des Jardins' in texte('#sn-miennes .sn-carte')
    p.locator('#sn-miennes .sn-carte').click()
    assert attendre(p, "!!document.querySelector('#sn-liens')")
    geste('rattacher')
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-choix')")
    assert texte('#sn-dialogue h2') == 'Rattacher un Khatm Kamil' and p.locator('#sn-dialogue .sn-choix button').count() == 1, 'seuls les Kamils en ligne sont proposés'
    assert 'Kamil d’essai' in texte('#sn-dialogue .sn-choix') and 'sans Internet' not in texte('#sn-dialogue .sn-choix'), 'un Kamil lancé sans Internet ne s’ouvrirait pas par le lien'
    lisible(p, '#sn-dialogue', ('rattacher', width))
    tient('rattacher')
    # En affichage agrandi, le code passe sous le nom : « Kamil d'essai » reste d'un seul tenant.
    rangs = p.evaluate("""()=>{const h=document.documentElement;h.classList.add('lv-zoom');h.style.setProperty('--lv-zoom','1.5');
        const g=document.createRange();g.selectNodeContents(document.querySelector('#sn-dialogue .sn-choix button span'));
        const n=new Set([...g.getClientRects()].map(r=>Math.round(r.top))).size;h.classList.remove('lv-zoom');h.style.removeProperty('--lv-zoom');return n}""")
    assert rangs == 1, ('nom d’un Kamil, agrandi', width, rangs)
    vue('rattacher')
    geste('choisir', dans='#sn-dialogue')
    avis('C’est rattaché')
    assert attendre(p, "__srv.salles.SNA234.f.e[1].c==='KAM234'")
    assert 'Kamil d’essai · KAM234' in texte('#sn-liens .sn-lie') and p.locator('#sn-liens .sn-vide').count() == 2
    assert p.locator('.sn-e:nth-child(2) a.sn-ouvrir').get_attribute('href') == '#kamil/KAM234', 'son propre Kamil s’ouvre dans l’application'
    # Le Dollu par un lien collé ; un lien de Kamil ou de séance n'y est pas accepté.
    geste('rattacher', n=1)
    assert attendre(p, "!!document.querySelector('#sn-dialogue form[data-form=code]')") and 'Aucun de tes Dollu n’est partagé' in texte('#sn-dialogue')
    coller = lambda t: (p.fill('#sn-dialogue form[data-form=code] input', t), p.locator('#sn-dialogue form[data-form=code] button').click())
    coller(SITE + 'k/#KAM234')
    avis('C’est le lien d’un Khatm Kamil')
    coller(SITE + 's/#SNA234')
    avis('C’est le lien d’une séance')
    coller('dol')
    avis('Ce code n’a pas la bonne forme')
    coller(SITE + 'd/#DUV345')
    assert attendre(p, "__srv.salles.SNA234.f.e[2].c==='DUV345'") and not p.locator('#sn-dialogue').count()
    assert p.locator('.sn-e:nth-child(3) a.sn-ouvrir').get_attribute('href') == '#dollu/salle/DUV345'
    # La distribution par son code tapé à la main, puis détachée, puis remise.
    geste('rattacher', n=2)
    assert attendre(p, "!!document.querySelector('#sn-dialogue form[data-form=code]')")
    coller('dst456')
    assert attendre(p, "__srv.salles.SNA234.f.e[3].c==='DST456'")
    geste('rattacher', n=2)
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-rouge')")
    geste('choisir', dans='#sn-dialogue .sn-rouge,#sn-dialogue')
    avis('Cette étape n’ouvre plus rien')
    assert attendre(p, "__srv.salles.SNA234.f.e[3].c===''") and p.locator('#sn-liens .sn-vide').count() == 1
    geste('rattacher', n=2)
    assert attendre(p, "!!document.querySelector('#sn-dialogue form[data-form=code]')")
    coller('DST456')
    assert attendre(p, "__srv.salles.SNA234.f.e[3].c==='DST456'") and not p.locator('#sn-liens .sn-vide').count() and not p.locator('.sn-attente').count()
    # Le détour : la feuille mène à la création du Kamil ; au retour, celui qui vient de naître se rattache tout seul.
    repere = lambda: js("JSON.parse(sessionStorage.getItem('turath.seance.retour'))")
    ajouter = lambda *codes: js("l=>{const k=JSON.parse(localStorage.getItem('turath.kamil.1'));k.liste.push(...l.map(c=>(" + KAMIL + ")(c,'Kamil '+c,'web')));localStorage.setItem('turath.kamil.1',JSON.stringify(k))}", list(codes))
    kamil = lambda: js("__srv.salles.SNA234.f.e[1].c")

    def partir():
        aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
        geste('rattacher')
        assert attendre(p, "!!document.querySelector('#sn-dialogue [data-do=partir]')")
        geste('partir', dans='#sn-dialogue')
        assert attendre(p, "location.hash==='#kamil/nouveau'&&!document.querySelector('#sn-dialogue')")

    geste('rattacher')
    assert attendre(p, "!!document.querySelector('#sn-dialogue [data-do=partir]')")
    assert 'Créer le Kamil de cette séance' in texte('#sn-dialogue [data-do=partir]') and texte('#sn-dialogue .sn-promesse') == 'Il se rattachera tout seul, et tu reviendras ici.'
    assert js("(()=>{const r=document.querySelector('#sn-dialogue [data-do=partir]').getBoundingClientRect();return r.height>=44})()"), 'le bouton du détour se touche sans viser'
    lisible(p, '#sn-dialogue', ('détour', width))
    tient('détour')
    retour(p, '#sn-dialogue')
    assert repere() is None, 'ouvrir la feuille ne laisse aucun repère'
    partir()
    r = repere()
    assert r['id'] == ident and r['k'] == 'k' and r['avant'] == ['KAM234'] and r['n'] == 'Veillée d’essai', r
    # Revenir sans avoir rien créé : rien ne change, et le repère s'efface.
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    assert 'Kamil d’essai · KAM234' in texte('#sn-liens .sn-lie') and kamil() == 'KAM234' and repere() is None
    ajouter('KAM567')
    aller('#seance', "!!document.querySelector('#sn-miennes')")
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    assert kamil() == 'KAM234', 'sans détour, un nouveau Kamil ne se rattache pas de lui-même'
    # Revenir après en avoir créé un : il est rattaché, la fiche en ligne aussi.
    partir()
    ajouter('KAM678')
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    avis('« Kamil KAM678 » est rattaché à l’étape « Khatm Kamil ».')
    assert attendre(p, "__srv.salles.SNA234.f.e[1].c==='KAM678'") and 'Kamil KAM678 · KAM678' in texte('#sn-liens .sn-lie') and repere() is None
    assert not p.locator('#sn-dialogue').count() and not p.locator('.sn-alerte').count()
    # Deux nouveaux d'un coup : rien n'est choisi à la place de la personne, la feuille les propose.
    partir()
    ajouter('KAM789', 'KAM89A')
    aller('#seance/' + ident, "!!document.querySelector('#sn-dialogue .sn-choix')")
    assert p.locator('#sn-dialogue .sn-choix button').count() == 5 and kamil() == 'KAM678' and repere() is None
    p.locator('#sn-dialogue .sn-choix button[data-c=KAM234]').click()
    avis('C’est rattaché')
    assert attendre(p, "__srv.salles.SNA234.f.e[1].c==='KAM234'")
    # Un repère trop ancien ne rattache plus rien.
    partir()
    js("(()=>{const r=JSON.parse(sessionStorage.getItem('turath.seance.retour'));r.t-=31*60000;sessionStorage.setItem('turath.seance.retour',JSON.stringify(r))})()")
    ajouter('KAM9AB')
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    assert kamil() == 'KAM234' and not p.locator('#sn-dialogue').count()
    js("sessionStorage.removeItem('turath.seance.retour')")
    # Le détour en entier, sans rien simuler : le formulaire du Kamil dit pour quelle séance il sera créé et porte son nom ;
    # sans Internet il ne promet rien ; créé en ligne, il ramène sur la fiche, où il est rattaché, sans écran de plus derrière soi.
    partir()
    assert attendre(p, "!!document.querySelector('#km-seance .km-seance')")
    assert texte('#km-seance') == 'Ce Kamil sera rattaché à votre séance « Veillée d’essai ». Vous y reviendrez dès qu’il sera créé.', texte('#km-seance')
    assert texte('.km [data-k=creer]') == 'Créer et revenir à la séance' and p.locator('#km-titre').input_value() == 'Veillée d’essai'
    assert js("document.querySelector('.km-nouveau').firstElementChild.id") == 'km-seance'
    lisible(p, '#km-seance', ('détour, formulaire du Kamil', width))
    tient('détour-kamil')
    vue('detour-kamil')
    p.locator('.km [data-k="net:local"]').click()
    assert texte('#km-seance').startswith('Un Kamil sans Internet ne peut pas être rattaché à votre séance « Veillée d’essai ».') and texte('.km [data-k=creer]') == 'Créer et afficher le QR Code'
    p.locator('.km [data-k="net:web"]').click()
    assert texte('.km [data-k=creer]') == 'Créer et revenir à la séance'
    pas = js('history.length')
    p.locator('.km [data-k=creer]').click()
    assert attendre(p, "location.hash==='#seance/" + ident + "'&&!!document.querySelector('#sn-liens')"), js('location.hash')
    avis('« Veillée d’essai » est rattaché à l’étape « Khatm Kamil ».')
    cree = js("Object.keys(__km.tous)")
    assert len(cree) == 1 and attendre(p, "__srv.salles.SNA234.f.e[1].c===Object.keys(__km.tous)[0]") and f'Veillée d’essai · {cree[0]}' in texte('#sn-liens .sn-lie'), cree
    assert js('history.length') == pas and repere() is None, 'le retour ne laisse aucun écran de plus derrière soi'
    # Sans repère, le formulaire du Kamil est celui de toujours.
    aller('#kamil/nouveau', "!!document.querySelector('.km [data-k=creer]')")
    assert not p.locator('#km-seance').count() and texte('.km [data-k=creer]') == 'Créer et afficher le QR Code' and p.locator('#km-titre').input_value() == ''
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    geste('rattacher')
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-choix')")
    p.locator('#sn-dialogue .sn-choix button[data-c=KAM234]').click()
    avis('C’est rattaché')
    assert attendre(p, "__srv.salles.SNA234.f.e[1].c==='KAM234'")

    # Le Kamil n'est plus sur cet appareil : la fiche mène alors à la page des participants.
    js("const v=localStorage.getItem('turath.kamil.essai');v?localStorage.setItem('turath.kamil.1',v):localStorage.removeItem('turath.kamil.1');localStorage.removeItem('turath.kamil.essai')")
    aller('#seance', "!!document.querySelector('#sn-miennes')")
    p.locator('#sn-miennes .sn-carte').click()
    assert attendre(p, "!!document.querySelector('#sn-liens')")
    assert p.locator('.sn-e:nth-child(2) a.sn-ouvrir').get_attribute('href') == SITE + 'k/#KAM234'

    # ── En direct : commencer, passer à la suite, sauter à une étape, plus rien, terminer ──
    en_cours = lambda: js("__srv.salles.SNA234.cur&&__srv.salles.SNA234.f.e.find(x=>x.id===__srv.salles.SNA234.cur).t")
    assert 'Commencer : Accueil des invités' in texte('#sn-regie .sn-or')
    geste('ici', dans='#sn-regie')
    avis('En ce moment : Accueil des invités')
    assert attendre(p, "!!document.querySelector('.sn-moment')") and en_cours() == 'Accueil des invités'
    assert texte('.sn-moment h2') == 'Accueil des invités' and 'Ensuite : Khatm Kamil' in texte('.sn-suite') and not p.locator('.sn-moment .sn-or').count()
    assert p.locator('.sn-e.sn-cours').count() == 1 and p.locator('.sn-e[aria-current=step] button[aria-pressed=true]').count() == 1
    assert 'Passer à : Khatm Kamil' in texte('#sn-regie .sn-or')
    geste('ici', dans='#sn-regie')
    assert attendre(p, "document.querySelector('.sn-moment h2').textContent==='Khatm Kamil'") and en_cours() == 'Khatm Kamil'
    assert p.locator('.sn-moment a.sn-or').get_attribute('href') == SITE + 'k/#KAM234' and 'Ouvrir le Khatm Kamil' in texte('.sn-moment a.sn-or')
    assert p.locator('.sn-e.sn-fait').count() == 1 and 'En cours' in texte('.sn-e.sn-cours small')
    tient('en direct')
    themes('en direct')
    vue('en-direct')
    # Un numéro du programme mène tout droit à son étape.
    p.locator('.sn-e:nth-child(4) button.sn-pt').click()
    assert attendre(p, "document.querySelector('.sn-moment h2').textContent==='Distribution Qaṣâ’id'") and en_cours() == 'Distribution Qaṣâ’id'
    assert p.locator('.sn-moment a.sn-or').get_attribute('href') == '#dollu/salle/DST456' and p.locator('.sn-e.sn-fait').count() == 3
    geste('ici', dans='#sn-regie', n=1)
    avis('Plus rien n’est en cours')
    assert attendre(p, "!document.querySelector('.sn-moment')") and not en_cours()
    p.locator('.sn-e:nth-child(5) button.sn-pt').click()
    assert attendre(p, "!!document.querySelector('.sn-moment')") and 'Terminer la séance' in texte('#sn-regie .sn-or') and not p.locator('.sn-suite').count()
    geste('ici', dans='#sn-regie')
    assert attendre(p, "!document.querySelector('.sn-moment')") and not en_cours()

    # ── Sans réseau : le changement attend, puis part au retour de la connexion ──
    geste('ici', dans='#sn-regie')
    assert attendre(p, "!!document.querySelector('.sn-moment')")
    js('__srv.panne=true')
    geste('ici', dans='#sn-regie')
    avis('Pas de connexion')
    assert attendre(p, "document.querySelector('.sn-moment h2').textContent==='Accueil des invités'"), 'l’étape affichée reste celle du serveur'
    geste('rattacher', n=2)
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-rouge')")
    geste('choisir', dans='#sn-dialogue .sn-rouge,#sn-dialogue')
    assert attendre(p, "!!document.querySelector('#sn .sn-alerte')") and 'ne sont pas encore envoyés' in texte('#sn .sn-alerte')
    assert js("__srv.salles.SNA234.f.e[3].c") == 'DST456' and garde()['miennes'][0]['sale'] is True
    tient('en attente')
    js('__srv.panne=false')
    geste('renvoyer')
    assert attendre(p, "!document.querySelector('#sn .sn-alerte')&&__srv.salles.SNA234.f.e[3].c===''")
    assert garde()['miennes'][0]['sale'] is False and en_cours() == 'Accueil des invités', 'l’étape en cours survit à une modification'

    # ── Inviter, et l'agenda du téléphone ──
    geste('copier', dans='#sn-inviter')
    avis('Lien copié')
    js('window.__partage=""')
    geste('partager', dans='#sn-inviter')
    assert attendre(p, f"window.__partage.endsWith({json.dumps(SITE + 's/#SNA234')})"), js('__partage')
    geste('agenda')
    assert attendre(p, "!!window.__agenda")
    rdv = js('__agenda')
    assert rdv['titre'] == 'Veillée d’essai · Cercle des Jardins' and rdv['lieu'] == 'Salle du marché' and rdv['c'] == 'SNA234', rdv
    assert rdv['regle'] == 'FREQ=WEEKLY;BYDAY=TH' and rdv['entier'] is False and rdv['fin'] - rdv['debut'] == 7200000, rdv
    assert js("d=>{const x=new Date(d);return x.getDay()===4&&x.getHours()===21&&x.getMinutes()===0}", rdv['debut']), 'un jeudi à 21 h, heure du lieu'
    js('window.__sansAgenda=true')
    geste('agenda')
    avis('Aucun agenda n’est installé')
    js('window.__sansAgenda=false')

    # ── Le QR Code en grand, pour l'entrée : l'écran reste allumé, puis s'éteint de nouveau en partant ──
    p.locator('.sn-tete a[href$="/qr"]').click()
    assert attendre(p, "!!document.querySelector('.sn-qr-page .sn-qr svg')&&document.body.classList.contains('sn-seul')&&window.__veille===true")
    assert texte('.sn-qr-page h1') == 'Veillée d’essai' and texte('.sn-qr-page .sn-code') == 'SNA234'
    assert js("getComputedStyle(document.querySelector('.mobile-nav')).display") == 'none'
    assert js("(()=>{const r=document.querySelector('.sn-qr-page .sn-qr').getBoundingClientRect();return r.width>=Math.min(innerWidth-80,240)&&r.bottom<=innerHeight+1})()"), 'le QR tient à l’écran'
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '.sn-qr-page', (theme, 'grand QR', width))
    poser_theme(p, THEMES[0])
    tient('grand QR')
    vue('qr')
    p.locator('.sn-qr-retour').click()
    assert attendre(p, "!document.body.classList.contains('sn-seul')&&window.__veille===false&&!!document.querySelector('#sn-regie')")

    # ── Modifier après le partage : le lien ne change pas, les rattachements et l'étape en cours restent ──
    p.locator(f'#sn a[href="#seance/{ident}/modifier"]').click()
    assert attendre(p, "!!document.querySelector('.sn-forme')") and texte('.sn-tete h1') == 'Modifier la séance'
    assert p.input_value('.sn-forme [name=t]') == 'Veillée d’essai' and p.locator('.sn-pastille[aria-pressed=true]').get_attribute('data-k') == 'semaine'
    p.fill('.sn-forme [name=t]', 'Veillée du jeudi soir')
    # Une étape qui change de nature perd le code de l'ancienne ; les autres gardent le leur.
    p.locator('.sn-pa').nth(2).locator('select').select_option('')
    enregistrer()
    avis('Changements enregistrés')
    assert attendre(p, "__srv.salles.SNA234.f.t==='Veillée du jeudi soir'&&!document.querySelector('#sn .sn-alerte')")
    serveur = js('__srv.salles.SNA234')
    assert [x['c'] for x in serveur['f']['e']] == ['', 'KAM234', '', '', ''] and [x['k'] for x in serveur['f']['e']] == ['', 'k', '', 'q', ''], serveur['f']['e']
    assert en_cours() == 'Accueil des invités' and texte('.sn-heros h1') == 'Veillée du jeudi soir' and texte('#sn-inviter .sn-code') == 'SNA234'
    # L'invitation suit la fiche : le Dollu, retiré du programme, n'y est plus annoncé.
    js('window.__partage=""')
    geste('partager', dans='#sn-inviter')
    assert attendre(p, "window.__partage.includes('Programme, Khatm Kamil, Distribution Qaṣâ’id : un seul lien')"), js('__partage')
    # « Annuler mes changements » rend la fiche telle qu'elle était.
    p.locator(f'#sn a[href="#seance/{ident}/modifier"]').click()
    assert attendre(p, "!!document.querySelector('.sn-forme')")
    p.fill('.sn-forme [name=t]', 'Autre nom')
    geste('vider')
    assert attendre(p, "document.querySelector('.sn-forme [name=t]').value==='Veillée du jeudi soir'")
    assert js("localStorage.getItem('turath.seance.brouillon.1')") is None

    # ── L'accueil de l'application montre la séance en cours ; la recherche la retrouve ──
    aller('#home', "!!document.querySelector('.sn-raccourci')")
    assert 'Veillée du jeudi soir' in texte('.sn-raccourci') and 'En ce moment : Accueil des invités' in texte('.sn-raccourci')
    assert p.locator('.sn-raccourci').get_attribute('href') == '#seance/' + ident
    # Elle garde ses distances avec la carte qui la suit.
    ecart = js("(()=>{const c=document.querySelector('.sn-raccourci'),b=c.getBoundingClientRect().bottom;const s=[...document.querySelectorAll('#home *,main *')].filter(x=>!c.contains(x)&&!x.contains(c)&&x.getClientRects().length).map(x=>x.getBoundingClientRect().top).filter(y=>y>=b-1);return Math.min(...s)-b})()")
    assert ecart >= 8, ('la carte de la séance touche la suivante', ecart)
    for theme in THEMES:
        poser_theme(p, theme)
        lisible(p, '.sn-raccourci', (theme, 'accueil de l’application', width))
    poser_theme(p, THEMES[0])
    capture(p, f'sn-maison-{width}')
    # Une étape lancée puis oubliée ne reste pas « en ce moment » : treize heures après le dernier geste, l'accueil et la liste n'en parlent plus.
    vieillir = "h=>{const m=JSON.parse(localStorage.getItem('turath.seance.1'));for(const x of m.miennes)x.maj-=h*36e5;localStorage.setItem('turath.seance.1',JSON.stringify(m))}"
    for heures, encore in ((11, True), (2, False)):
        js(vieillir, heures)
        p.reload()
        p.wait_for_selector('.daily-hero')
        assert ('En ce moment' in p.locator('#main').inner_text()) == encore, (heures, encore)
    aller('#seance', "!!document.querySelector('#sn-miennes .sn-carte')")
    assert 'En ce moment' not in texte('#sn-miennes')
    js(vieillir, -13)
    p.reload()
    aller('#trouver', "!!document.querySelector('#t-query')")
    p.fill('#t-query', 'jardins')
    assert attendre(p, f"!!document.querySelector('#t-out a[href=\"#seance/{ident}\"]')"), texte('#t-out')

    # ── Une séance reçue : la même fiche sans les outils de l'organisateur, suivie en direct, gardée pour le hors-connexion ──
    js("""admin=>{const C=__Coeur,f=C.fiche({t:'Soirée des voisins',g:'Rue des Tilleuls',l:'Cour de l’école',n:'',d:C.jourLocal(Date.now()),j:-1,h:'20:00',
      e:[{id:'ouverture1',t:'Mot d’accueil',h:'',k:'',c:''},{id:'kamil00001',t:'Khatm Kamil',h:'',k:'k',c:'KAM777'},{id:'dollu00001',t:'Dollu',h:'',k:'d',c:''}]});
      __srv.salles.SNZ999=C.serveur.creer({admin,f},'SNZ999');__srv.par[admin]='SNZ999'}""", AUTRE)
    aller('#seance', "!!document.querySelector('#sn .sn-ouvre')")
    p.fill('#sn .sn-ouvre input', SITE + 's/#snz999')
    p.locator('#sn .sn-ouvre button').click()
    assert attendre(p, "location.hash==='#seance/voir/SNZ999'&&!!document.querySelector('#sn .sn-fiche')")
    assert texte('.sn-heros h1') == 'Soirée des voisins' and 'Aujourd’hui' in texte('.sn-reperes em') and '· 20:00' in texte('.sn-reperes')
    assert not p.locator('button.sn-pt,#sn-regie,#sn-liens,#sn-inviter').count() and p.locator('.sn-gestes button').count() == 2
    assert p.locator('.sn-e:nth-child(2) a.sn-ouvrir').get_attribute('href') == SITE + 'k/#KAM777' and p.locator('.sn-attente').count() == 1
    assert js("__srv.vus.SNZ999.length") == 1 and garde()['recues'][0]['c'] == 'SNZ999'
    tient('reçue')
    themes('reçue')
    vue('recue')
    # L'organisateur lance le Kamil : l'étape s'affiche ici dès le retour sur l'écran.
    js("admin=>__Coeur.serveur.pointer(__srv.salles.SNZ999,{admin,id:'kamil00001'})", AUTRE)
    js("document.dispatchEvent(new Event('visibilitychange'))")
    assert attendre(p, "!!document.querySelector('.sn-moment a.sn-or')") and texte('.sn-moment h2') == 'Khatm Kamil'
    js('window.__agenda=null')
    geste('agenda')
    assert attendre(p, "!!window.__agenda")
    rdv = js('__agenda')
    assert rdv['regle'] == '' and rdv['c'] == 'SNZ999' and rdv['fin'] - rdv['debut'] == 7200000 and rdv['titre'] == 'Soirée des voisins · Rue des Tilleuls', rdv
    js('window.__partage=""')
    geste('partager')
    assert attendre(p, f"window.__partage.endsWith({json.dumps(SITE + 's/#SNZ999')})")
    # Sans réseau, la dernière version reçue s'affiche encore, et le dit.
    js('__srv.panne=true')
    p.reload()
    assert attendre(p, "!!document.querySelector('#sn .sn-alerte')&&!!document.querySelector('.sn-moment')")
    assert 'dernière version reçue' in texte('#sn .sn-alerte') and texte('.sn-heros h1') == 'Soirée des voisins'
    tient('reçue sans réseau')
    aller('#seance', "!!document.querySelector('#sn-recues .sn-carte')")
    assert 'En ce moment : Khatm Kamil' in texte('#sn-recues .sn-carte') and p.locator('#sn-miennes .sn-carte').count() == 1
    tient('accueil rempli')
    themes('accueil rempli')
    vue('accueil-rempli')
    # Son propre code mène à sa propre séance, avec ses outils.
    js('__srv.panne=false')
    p.fill('#sn .sn-ouvre input', 'SNA234')
    p.locator('#sn .sn-ouvre button').click()
    assert attendre(p, f"location.hash==='#seance/{ident}'&&!!document.querySelector('#sn-regie')")
    # La séance reçue a été supprimée par son organisateur : c'est dit, et elle quitte la liste.
    js("delete __srv.salles.SNZ999")
    aller('#seance/voir/SNZ999', "!!document.querySelector('#sn .sn-rien')")
    assert 'Cette séance n’existe plus' in texte('#sn .sn-rien') and garde()['recues'] == []
    lisible(p, '#sn', ('séance disparue', width))
    # Un code inconnu, sans réseau : on le dit, et « Réessayer » reprend.
    js('__srv.panne=true')
    aller('#seance/voir/SNB345', "!!document.querySelector('#sn .sn-rien')")
    assert 'Pas encore de réponse' in texte('#sn .sn-rien')
    js("__srv.panne=false;__srv.salles.SNB345=__Coeur.serveur.creer({admin:'y'.repeat(24),f:__Coeur.fiche({t:'Répétition du samedi',e:[{id:'ouverture1',t:'Accueil'}]})},'SNB345')")
    geste('reessayer')
    assert attendre(p, "!!document.querySelector('#sn .sn-fiche')") and texte('.sn-heros h1') == 'Répétition du samedi'
    assert not p.locator('.sn-gestes [data-sn=agenda]').count(), 'sans date, pas d’agenda'
    geste('oublier')
    avis('Elle n’est plus dans tes séances reçues')
    assert attendre(p, "location.hash==='#seance'") and garde()['recues'] == []

    # ── En affichage agrandi, rien ne dépasse et chaque bouton reste entier ──
    aller('#affichage', "!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1.5"]').check()
    aller('#seance/' + ident, "!!document.querySelector('#sn-regie')")
    assert js("getComputedStyle(document.body).zoom") == '1.5'
    tient('agrandi')
    lisible(p, '#sn', ('agrandi', width))
    vue('agrandi')
    aller(f'#seance/{ident}/modifier', "!!document.querySelector('.sn-forme')")
    tient('formulaire agrandi')
    lisible(p, '#sn', ('formulaire agrandi', width))
    geste('rattacher') if False else None
    aller('#seance/' + ident, "!!document.querySelector('#sn-liens')")
    geste('rattacher')
    assert attendre(p, "!!document.querySelector('#sn-dialogue')")
    assert js("(()=>{const r=document.querySelector('#sn-dialogue').getBoundingClientRect(),z=+getComputedStyle(document.body).zoom||1;return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()"), 'la feuille tient à l’écran agrandi'
    geste('fermer', dans='#sn-dialogue')
    aller('#affichage', "!!document.querySelector('input[name=lv-zoom]')")
    p.locator('input[name=lv-zoom][value="1"]').check()

    # ── Supprimer : sans réseau la fiche en ligne reste, et on le dit ; avec, tout s'efface ──
    aller('#seance/' + ident, "!!document.querySelector('#sn-regie')")
    geste('supprimer')
    assert attendre(p, "!!document.querySelector('#sn-dialogue .sn-danger')") and 'ne marcheront plus' in texte('#sn-dialogue')
    lisible(p, '#sn-dialogue', ('supprimer', width))
    js('__srv.panne=true')
    geste('supprimer-oui', dans='#sn-dialogue')
    avis('la fiche en ligne ne peut pas être effacée maintenant')
    assert len(garde()['miennes']) == 1
    js('__srv.panne=false')
    geste('supprimer-oui', dans='#sn-dialogue')
    avis('La séance est supprimée')
    assert attendre(p, "location.hash==='#seance'&&!document.querySelector('#sn-miennes')")
    assert garde()['miennes'] == [] and js("Object.keys(__srv.salles).join()") == 'SNB345'
    aller('#home', "!!document.querySelector('.t-home')")
    assert not p.locator('.sn-raccourci').count(), 'plus de séance, plus de carte sur l’accueil'
    assert not erreurs, erreurs
    p.close()
