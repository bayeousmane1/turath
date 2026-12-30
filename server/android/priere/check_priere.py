"""Heures de prière dans le navigateur, le samedi 26 décembre 2026 à Dakar : la ville choisie au premier passage, le jour et ses heures, les
rappels confiés à Android, le mois, le Ramadan, les réglages, la mosquée, l'écran mural, les images à partager, la sauvegarde ; ce que la page
comprend d'une heure recopiée, et l'affichage agrandi ; puis Paris, Oslo en juin, Tromsø en décembre, Rabat, et l'édition sans Android, où
l'agenda prend le relais. Android est joué par la page, l'heure est fixée par l'essai.
Les heures attendues sont celles de coeur.js, vérifiées à la seconde par priere.test.cjs ; la mosquée de l'essai est inventée."""
import base64
import json
import re

from controles import THEMES, attendre as patienter, lisible, pose, poser_theme

SAMEDI = '2026-12-26T17:37:00Z'
CLE = 'turath.prieres.1'
JOUR = ['06:16', '07:32', '13:12', '16:24', '18:49', '20:01']
DAKAR = {'nom': 'Dakar', 'cc': 'SN', 'lat': 14.6937, 'lon': -17.4441, 'zone': 'Africa/Dakar', 'src': 'ville'}
MECQUE = {'nom': 'La Mecque', 'cc': 'SA', 'lat': 21.4225, 'lon': 39.8262, 'zone': 'Asia/Riyadh', 'src': 'ville'}
PARIS = {'nom': 'Paris', 'cc': 'FR', 'lat': 48.8566, 'lon': 2.3522, 'zone': 'Europe/Paris', 'src': 'ville'}
# Ce que l'application garde d'une mosquée réglée ; la partie « mosquee » vérifie que c'est bien cela, les suivantes en partent.
MOSQUEE = 'Mosquée du Marché <b>& "Nord"</b>'
REGLEE = {'methode': 'mosquee', 'su': True, 'perso': {'fajr': 17, 'isha': 16, 'apres': 60}, 'ecarts': {'maghrib': 7},
          'mosquee': {'nom': MOSQUEE, 'h': {'dhuhr': {'t': '14:15'}, 'asr': {'p': 15}, 'jumua': {'t': '14:00'}}}}

REFUS = "document.addEventListener('securitypolicyviolation',e=>(window.__refus=window.__refus||[]).push(e.violatedDirective+' '+e.blockedURI));"
# Android joué par la page : ce qu'il permet, ce qui lui est confié, la position qu'il trouve, les images qu'il reçoit.
PONT = """(()=>{
 window.__tel={permis:false,exact:true,silence:false,bride:false,appel:{nom:'Argon',mien:false,muet:false,coupe:false},reveil:{nom:'Alarme',mien:false,muet:false,coupe:false},importer:true,widget:false,widgetPossible:true};
 // Le téléphone se souvient des rappels qu'on lui a confiés : au lancement suivant, il sait encore ce qui va sonner.
 if(Object.keys(JSON.parse(localStorage.getItem('turath.prieres.1')||'{}').cloches||{}).length)__tel.suite={t:Date.parse('2026-12-26T18:49:00Z'),titre:'Maghrib'};
 window.TurathPriere={dits:[],postMessage(s){const o=JSON.parse(s),t=window.__tel;this.dits.push(o);
  if('__avance' in window)t.avance=__avance;
  if(o.op==='permis')t.permis=!window.__refuse;
  if(o.op==='exact')t.exact=true;
  if(o.op==='batterie')t.bride=false;
  if(o.op==='widget')t.widget=true;
  if(o.op==='son')Object.assign(t[o.pour],{nom:'mon-appel.mp3',mien:true,perdu:false});
  if(o.op==='sondefaut')Object.assign(t[o.pour],{nom:'Argon',mien:false,perdu:false});
  if(o.op==='regler'){if(o.p&&[...o.p.sons,...o.p.avance].some(Boolean))t.suite={t:Date.parse('2026-12-26T18:49:00Z'),titre:'Maghrib'};else delete t.suite}
  const r=['essayer','taire','widget','veille'].includes(o.op)?{}:JSON.parse(JSON.stringify(t));
  setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(window.__rate?.[o.op]?{i:o.i,ok:false,e:__rate[o.op]}:{i:o.i,ok:true,...r})}),0)}};
 window.TurathQibla={dits:[],onmessage:null,postMessage(s){const a=JSON.parse(s).action;this.dits.push(a);if(a==='locate'&&!window.__tarde)setTimeout(()=>this.onmessage({data:JSON.stringify(window.__lieu||{event:'denied'})}),0)}};
 window.TurathSave={postMessage:s=>{window.__copie=s}};
 window.__cartes={images:{}};
 window.TurathCartes={onmessage:null,postMessage(s){const o=JSON.parse(s);
  if(o.op==='image'){if(o.n===1)__cartes.images={};__cartes.images[o.n]=o.b}else __cartes[o.op]=o;
  setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify({i:o.i,ok:true})}),5)}};
})();"""
# Chaque texte écrit sur une image à partager, avec la place qu'il prend : une planche par image peinte.
ENCRE = """(()=>{window.__planches=[];
 const L=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'width');
 Object.defineProperty(HTMLCanvasElement.prototype,'width',{...L,set(v){__planches.push({toile:this,l:v,textes:[],sens:{}});L.set.call(this,v)}});
 const E=CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...r){
  const m=this.measureText(t),p=__planches.at(-1);
  if(p?.toile===this.canvas){p.textes.push([t,x-m.actualBoundingBoxLeft,y-m.actualBoundingBoxAscent,x+m.actualBoundingBoxRight,y+m.actualBoundingBoxDescent]);p.sens[t]=this.direction}
  return E.call(this,t,x,y,...r)};
})();"""

# Ce qui dépasse de l'écran, s'il y a lieu.
DEBORDE = """()=>{const l=innerWidth;
 const o=[...document.querySelectorAll('#pr-page *,#pr-boite *,#pr-bandeau *')].filter(e=>{if(e.closest('svg,.pr-vh,.pr-compte,.pr-coins'))return false;const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)});
 if(!o.length&&document.documentElement.scrollWidth<=l+1)return null;
 return o.filter(e=>!o.some(x=>x!==e&&e.contains(x))).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' « '+e.textContent.trim().slice(0,24)+' »')}"""
# Des mots coupés ou posés l'un sur l'autre : le texte d'un élément sort de sa boîte, ou deux textes voisins se touchent.
COUPE = """()=>[...document.querySelectorAll('#pr-page :is(p,strong,small,span,time,h1,h2,b,td,th),#pr-boite :is(p,strong,small,span,time,h2,b)')]
 .filter(e=>!e.closest('.pr-vh,.pr-compte,svg')&&e.offsetParent&&(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='visible'&&e.clientWidth)).slice(0,5).map(e=>e.tagName+'.'+e.className+' « '+e.textContent.trim().slice(0,30)+' »')"""
# Dans un tableau, les mots d'une case ne touchent pas ceux de la voisine, et ceux de l'en-tête, qui a un fond, restent dans leur case.
# Le mot « environ » n'est écrit que pour les lecteurs d'écran : il ne prend pas de place.
SERRE = """([vide])=>[...document.querySelectorAll('.pr-table tr:not(.pr-lunaison)')].flatMap(l=>{
 const c=[...l.children].map(e=>{const r=document.createRange(),q=[],b=e.getBoundingClientRect();
  for(const w=document.createTreeWalker(e,4);w.nextNode();)if(!w.currentNode.parentElement.closest('.pr-vh')){r.selectNodeContents(w.currentNode);q.push(...[...r.getClientRects()].filter(x=>x.width>1))}
  return {t:e.textContent.trim(),g:Math.min(...q.map(x=>x.left)),d:Math.max(...q.map(x=>x.right)),b:e.closest('thead')?[b.left,b.right]:[0,innerWidth]}});
 return c.filter((x,i)=>x.d>x.b[1]+.5||x.g<x.b[0]-.5||c[i+1]&&c[i+1].g-x.d<vide).map(x=>x.t)}).slice(0,6)"""

# Dans une feuille où l'on écrit, aucun mot ne passe sous le champ voisin.
SOUS_LE_CHAMP = """()=>[...document.querySelectorAll('#pr-boite :is(.pr-communs li,.pr-caler label)')].filter(l=>{
 const mots=[...l.querySelectorAll('strong,small')].map(x=>{const r=document.createRange();r.selectNodeContents(x);return r.getBoundingClientRect()});
 return [...l.querySelectorAll('select,input')].some(c=>{const b=c.getBoundingClientRect();return mots.some(m=>Math.min(m.right,b.right)-Math.max(m.left,b.left)>1&&Math.min(m.bottom,b.bottom)-Math.max(m.top,b.top)>1)})}).map(l=>l.textContent.trim().slice(0,30))"""
# Le texte posé sur un ciel peint : sa couleur, contre les pixels qui sont vraiment derrière lui.
SUR_LE_CIEL = """([ou])=>[...document.querySelectorAll(ou)].filter(e=>e.offsetParent&&e.textContent.trim()&&!e.closest('.pr-vh')).map(e=>{
  // « environ », dit aux seuls lecteurs d'écran (pr-vh), n'a pas de place à l'écran : son cadre ne compte pas.
  const r=document.createRange(),clef=q=>[q.left,q.top,q.width,q.height].join(),caches=[...e.querySelectorAll('.pr-vh')].flatMap(v=>{r.selectNodeContents(v);return [...r.getClientRects()].map(clef)});
  r.selectNodeContents(e);const s=getComputedStyle(e),px=parseFloat(s.fontSize);
  return {t:e.textContent.trim().slice(0,24),c:(s.color.match(/[\\d.]+/g)||[]).slice(0,3).map(Number),grand:px>=24||px>=18.6&&+s.fontWeight>=700,
   b:[...r.getClientRects()].filter(q=>!caches.includes(clef(q))).map(q=>[q.left,q.top,q.width,q.height]).filter(q=>q[2]>2&&q[3]>2)}}).filter(x=>x.b.length)"""
PIXELS = """async([b64,l,k])=>{
  const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
  const i=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'image/png'})),t=document.createElement('canvas');
  t.width=i.width;t.height=i.height;const g=t.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);
  return l.map(x=>{const A=lum(x.c),v=[];
   for(const [a,b,w,h] of x.b){const X=Math.max(0,Math.floor(a*k)),Y=Math.max(0,Math.floor(b*k)),W=Math.min(i.width-X,Math.ceil(w*k)),H=Math.min(i.height-Y,Math.ceil(h*k));if(W<1||H<1)continue;
    const d=g.getImageData(X,Y,W,H).data;for(let n=0;n<d.length;n+=12){const B=lum([d[n],d[n+1],d[n+2]]);v.push((Math.max(A,B)+.05)/(Math.min(A,B)+.05))}}
   v.sort((a,b)=>a-b);return [x.t,v.length?+v[Math.floor(v.length*.06)].toFixed(2):99,x.grand]})}"""


def heure(minutes):
    return f'{minutes // 60 % 24:02d}:{minutes % 60:02d}'


def dans_le_paquet(h, rang):
    """Les six heures locales du jour « rang » (0 : la veille), relues dans la suite de chiffres confiée au téléphone."""
    sortie = []
    for i in range(6):
        bloc = h[(rang * 6 + i) * 5:(rang * 6 + i + 1) * 5]
        sortie.append(heure(int(bloc[:3], 36) + (int(bloc[3:], 36) - 56) * 15 + 1440))
    return sortie


def check_priere(browser, route, entry, width, height, capture, parties=None):
    """Le contrôle entier, ou seulement les « parties » nommées : chacune part de sa propre page."""
    cadre = dict(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block')
    entier = width == 393
    erreurs, p = [], None

    def ouvrir_page(zone='Africa/Dakar', instant=SAMEDI, pont=True, etat=None):
        q = browser.new_page(timezone_id=zone, **cadre)
        q.on('pageerror', lambda e: erreurs.append(str(e)))
        q.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
        q.route('**/*', route)
        q.set_default_timeout(8000)
        q.clock.set_fixed_time(instant)
        if etat:
            q.add_init_script("if(!localStorage.getItem('__pose')){localStorage.setItem('__pose','1');localStorage.setItem('" + CLE + "'," + json.dumps(json.dumps({'v': 1, **etat})) + ");localStorage.setItem('turath.prieres.vu','1')}")
        q.add_init_script(REFUS + ENCRE + (PONT if pont else ''))
        return q

    js = lambda *a: p.evaluate(*a)
    texte = lambda s, n=0: ' '.join(p.locator(s).nth(n).text_content().split())
    garde = lambda: js(f"JSON.parse(localStorage.getItem('{CLE}')||'null')")
    dits = lambda op=None: [x for x in js('TurathPriere.dits') if op is None or x['op'] == op]
    # Une heure se lit sans le signe des heures estimées, que les essais des nuits claires vérifient à part.
    nue = "t=>t.textContent.replace(/^≈environ /,'')"
    heures = lambda: js(f"[...document.querySelectorAll('#pr-jour .pr-l-heure time')].map({nue})")

    def vue(n):
        js("document.querySelector('#status').textContent=''")
        capture(p, f'pr-{n}-{width}')

    def attendre(condition, delai=6000):
        patienter(p, condition, delai)

    def foyer(op):
        """Le clavier (et le lecteur d'écran) se retrouve sur ce bouton, une fois l'écran repeint ou la feuille refermée."""
        attendre(f"document.activeElement?.dataset.pr==='{op}'")

    def affiche(mots, ou='body', delai=6000):
        attendre(f"(document.querySelector({json.dumps(ou)})?.innerText||'').replace(/\\s+/g,' ').includes({json.dumps(mots)})", delai)

    def geste(k, dans='#pr-page', n=0):
        b = p.locator(f'{dans} [data-pr={json.dumps(k)}]').nth(n)
        b.evaluate("e=>e.scrollIntoView({block:'center'})")
        b.click()

    def toucher(ou, ms):
        """Un vrai appui du doigt, plus ou moins long."""
        doigt = p.context.new_cdp_session(p)
        doigt.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': ou[0], 'y': ou[1]}]})
        p.wait_for_timeout(ms)
        doigt.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        doigt.detach()

    def feuille(titre=None):
        attendre(f"!!document.querySelector('#pr-boite')?.open==={json.dumps(titre is not None)}")
        if titre:
            attendre(f"document.querySelector('#pr-boite h2')?.textContent.replace(/\\s+/g,' ')==={json.dumps(titre)}")
        else:
            pose(p)

    def tient(ou, racine='#pr-page', themes=('ivory',)):
        assert not erreurs, (ou, erreurs)
        assert not js('window.__refus||null'), (ou, js('window.__refus'))
        for theme in themes:
            poser_theme(p, theme)
            lisible(p, racine, (ou, theme, width))
        for lettres in ('', '*{letter-spacing:.04em!important}'):
            if lettres:
                js('r=>document.styleSheets[0].insertRule(r,document.styleSheets[0].cssRules.length)', lettres)
            trop, coupe = js(DEBORDE), js(COUPE) + js(SERRE, [.5 if lettres else 2])
            if lettres:
                js('document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)')
            assert not trop, (ou, width, 'lettres larges' if lettres else '', trop)
            assert not coupe, (ou, width, 'lettres larges' if lettres else '', 'mots coupés', coupe)
        poser_theme(p, 'ivory')
        # Les styles posés le sont par le script (la lueur du bord) ; aucun n'est écrit dans la page.
        assert not js("[...document.querySelectorAll('#pr-page [style],#pr-boite [style]')].filter(e=>!e.matches('.pr-feuille')).length"), (ou, 'un style posé dans la page')

    def sur_le_ciel(ou, selecteur):
        """Le contraste réel du texte sur le ciel peint : 4,5 pour le petit, 3 pour le grand."""
        l = js(SUR_LE_CIEL, [selecteur])
        assert l, ou
        # Les mots s'effacent le temps de la photo, et la barre du mur avec eux : elle ne fait que passer.
        regle = js("()=>{const s=document.styleSheets[0],n=s.cssRules.length;s.insertRule('.pr-mur-b{visibility:hidden!important}',n);return s.insertRule(':is(#pr-page,#pr-bandeau),:is(#pr-page,#pr-bandeau) *{color:transparent!important;text-shadow:none!important}',n)}")
        image = base64.b64encode(p.screenshot()).decode()
        js('n=>{for(let i=0;i<2;i++)document.styleSheets[0].deleteRule(n)}', regle)
        bas = [x for x in js(PIXELS, [image, l, 1]) if x[1] < (3 if x[2] else 4.5)]
        assert not bas, (ou, width, bas)

    def a_l_heure(instant):
        """Le temps passe pendant que l'application est cachée ; elle se remet à l'heure en revenant."""
        p.clock.set_fixed_time(instant)
        js("document.dispatchEvent(new Event('visibilitychange'))")
        p.wait_for_timeout(60)

    def aller(fragment, pret):
        js(f"location.hash={json.dumps('#' + fragment)}")
        attendre(f"location.hash==={json.dumps('#' + fragment)}&&" + pret)

    def depart(**etat):
        """Une page neuve, sur l'écran du jour, avec ces réglages."""
        nonlocal p
        p = ouvrir_page(etat={'lieu': DAKAR, **etat})
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-jour')")
        poser_theme(p, 'ivory')

    def recopier(**affichees):
        """Les heures affichées à la mosquée, recopiées ; ce que la page en dit : pour chacune, ce que c'est, puis pourquoi."""
        geste('caler')
        feuille('Régler sur ma mosquée')
        for cle, h in affichees.items():
            p.fill('#pr-c-' + cle, h)
        p.locator('#pr-boite form button[type=submit]').click()
        feuille('Ce que TURÂTH comprend')
        return js("[...document.querySelectorAll('#pr-boite .pr-lecture li')].map(x=>[x.querySelector('b'),x.querySelector('small')].map(y=>y.textContent.replace(/\\s+/g,' ')))")

    def d_ou():
        """« D'où viennent ces heures ? » : ce qui est dit de chaque prière."""
        geste('comment')
        feuille('D’où viennent ces heures ?')
        l = js("[...document.querySelectorAll('.pr-comment li small')].map(x=>x.textContent.replace(/\\s+/g,' '))")
        geste('fermer', '#pr-boite')
        feuille()
        return l

    def agrandir(taille):
        js("z=>{document.documentElement.classList.toggle('lv-zoom',!!z);if(z)document.documentElement.style.setProperty('--lv-zoom',z);else document.documentElement.style.removeProperty('--lv-zoom')}", taille)
        p.wait_for_timeout(120)

    HEROS = '.pr-ciel :is(h1,.pr-ville span,.pr-s-nom,.pr-s-heure,.pr-s-mois,.pr-s-reste span)'
    jour = lambda: aller('prieres', "!!document.querySelector('#pr-jour')")

    # ---- Premier passage : l'accueil invite, l'écran ne demande que la ville ----
    def premier():
        nonlocal p
        p = ouvrir_page()
        p.goto(entry + '#home')
        attendre("!!document.querySelector('.pr-vierge')")
        poser_theme(p, 'ivory')
        assert not js("!!document.querySelector('#pr-bandeau')") and texte('.pr-vierge strong') == 'Heures de prière'
        p.locator('.pr-vierge').click()
        attendre("location.hash==='#prieres'&&document.querySelectorAll('#pr-proches button').length>3")
        assert texte('.pr-s-nom') == 'Où es-tu ?' and texte('#pr-proches button') == 'Dakar', texte('#pr-proches')
        tient('premier passage', themes=THEMES if entier else ('ivory',))
        sur_le_ciel('premier passage', '.pr-ciel :is(h1,.pr-s-nom,.pr-s-mot)')
        vue('debut')
        js("location.hash='#prieres/mois'")          # sans ville, rien à montrer : on revient à la question
        attendre("location.hash==='#prieres'&&!!document.querySelector('#pr-page .pr-ou')")
        # L'écran s'éteint pendant la recherche : le compte des cinquante secondes s'arrête, reprend au retour, et la page le dit toujours.
        js("""()=>{const s=window.setTimeout,c=window.clearTimeout;let n=1e9;window.__longs={};
         window.setTimeout=(f,d,...a)=>{if(d!==50000)return s(f,d,...a);__longs[++n]=f;return n};window.clearTimeout=k=>{if(__longs[k])delete __longs[k];else c(k)}}""")
        longs = lambda: js('Object.keys(__longs).length')
        js("window.__tarde=true")
        geste('gps')
        affiche('Recherche de ta position…', '#pr-page')
        assert longs() == 1
        js("(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})()")
        assert longs() == 0, 'écran éteint, on ne renonce pas'
        js("delete document.hidden")
        n = len(dits('etat'))
        a_l_heure(SAMEDI)
        attendre(f"TurathPriere.dits.filter(o=>o.op==='etat').length>{n}")
        assert longs() == 1
        affiche('Recherche de ta position…', '#pr-page')
        js("Object.values(__longs)[0]()")
        affiche('Aucun signal ici', '#pr-page')
        js("window.__tarde=false")
        geste('gps')
        affiche('La position est refusée. Choisis ta ville', '#pr-page')
        geste('ville')
        feuille('Ta ville')
        attendre("document.querySelectorAll('#pr-villes li button').length===8")
        assert js("document.activeElement.closest('#pr-boite')&&document.querySelector('#pr-compte').textContent===''"), 'le clavier est dans la feuille'
        p.fill('#pr-cherche', 'z')
        attendre("document.querySelectorAll('#pr-villes li button').length===8")     # une lettre ne suffit pas pour dire « aucune »
        p.fill('#pr-cherche', 'zzqx')
        affiche('Aucune ville de ce nom.', '#pr-villes')
        assert texte('#pr-compte') == 'Aucune ville'
        # Les noms de tous les jours : une orthographe courante, un quartier, deux villages du même nom.
        for tape, trouve, sous in (('mbacke', 'Mbacké', 'Sénégal'), ('yoff', 'Dakar', 'Yoff · Sénégal'), ('medina baye', 'Kaolack', 'Médina Baye · Sénégal')):
            p.fill('#pr-cherche', tape)
            attendre(f"document.querySelector('#pr-villes strong')?.textContent==={json.dumps(trouve)}")
            assert texte('#pr-villes small') == sous, (tape, texte('#pr-villes small'))
        p.fill('#pr-cherche', 'toubacouta')
        attendre("[...document.querySelectorAll('#pr-villes li')].filter(x=>x.querySelector('strong')?.textContent==='Toubacouta').length>1")
        sous = js("[...document.querySelectorAll('#pr-villes li')].filter(x=>x.querySelector('strong')?.textContent==='Toubacouta').map(x=>x.querySelector('small').textContent)")
        assert len(set(sous)) == len(sous) and all('près d' in x or 'vers ' in x for x in sous), sous
        assert texte('#pr-compte').endswith(' villes')
        p.fill('#pr-cherche', 'touba')
        attendre("document.querySelector('#pr-villes strong')?.textContent==='Touba'")
        tient('chercher une ville', '#pr-boite', THEMES if entier else ('ivory',))
        if entier:
            vue('ville')
        geste('choisir:0', '#pr-boite')
        feuille()
        affiche('C’est prêt : Touba.')
        assert garde()['lieu']['cc'] == 'SN' and texte('.pr-ville') == 'Touba, Sénégal'
        # Le GPS répond trop tard : la ville choisie entre-temps reste, et rien ne s'ouvre.
        js("window.__tarde=true")
        geste('ville')
        feuille('Ta ville')
        geste('gps', '#pr-boite')
        attendre("TurathQibla.dits.at(-1)==='locate'")
        p.fill('#pr-cherche', 'thies')
        attendre("document.querySelector('#pr-villes strong')?.textContent==='Thiès'")
        geste('choisir:0', '#pr-boite')
        feuille()
        assert js("TurathQibla.dits.at(-1)") == 'stop', 'le récepteur s’éteint'
        js("TurathQibla.onmessage({data:JSON.stringify({event:'place',lat:48.8566,lon:2.3522,accuracy:900})})")
        p.wait_for_timeout(300)
        assert garde()['lieu']['nom'] == 'Thiès' and not js("document.querySelector('#pr-boite').open"), garde()['lieu']
        js("window.__tarde=false")
        geste('ville')
        feuille('Ta ville')
        p.fill('#pr-cherche', 'dakar')
        attendre("document.querySelector('#pr-villes strong')?.textContent==='Dakar'")
        geste('choisir:0', '#pr-boite')
        feuille()

        # ---- Le jour : la prochaine prière dans le ciel, les heures dans l'ordre, et où l'on en est ----
        attendre("document.querySelector('.pr-ville').textContent.includes('Dakar')")
        assert heures() == JOUR, heures()
        assert js("[...document.querySelectorAll('#pr-jour :is(.pr-l,.pr-l-lever,.pr-l-la)')].map(x=>x.querySelector('.pr-l-nom')?.textContent||x.textContent.replace(/\\s+/g,' ').trim())") == \
            ['Fajr', 'Lever du soleil', 'Dhuhr', 'Asr', '17:37 · Asr en cours', 'Maghrib', 'Isha']
        assert texte('.pr-s-nom') == 'Maghrib Timis' and texte('.pr-s-heure') == '18:49' and texte('.pr-s-reste') == 'dans 1 h 12'
        assert texte('.pr-d-txt strong') == 'Samedi 26 décembre 2026' and texte('.pr-d-txt small') == '16 Rajab 1448'
        # La ligne nomme la convention, et un lecteur d'écran entend en plus ce qu'elle ouvre.
        assert texte('.pr-source') == 'Ligue islamique mondiale · Fajr à 18°, Isha à 17°. D’où viennent ces heures ?' and not js("document.querySelector('.pr-source button').hasAttribute('aria-label')"), texte('.pr-source')
        assert texte('#pr-nuit .pr-reperes') == 'Milieu de la nuit00:33Dernier tiersdès 02:28', texte('#pr-nuit .pr-reperes')
        assert texte('.pr-invite strong') == 'Être prévenu à chaque prière ?' and texte('.pr-acces') == 'Le moisRamadandans 44 ou 45 joursPartager en image', texte('.pr-acces')
        tient('le jour', themes=THEMES if entier else ('ivory',))
        vue('jour')

        # ---- Les rappels : un appui, l'autorisation demandée à ce moment-là, une année confiée au téléphone ----
        js('window.__refuse=true')
        geste('toutes')
        affiche('Les notifications de TURÂTH sont coupées : aucun appel ne sonnera.', '#pr-page')
        attendre("TurathPriere.dits.some(o=>o.op==='permis')")     # l'écran le dit déjà ; la question vient une fois l'année rangée
        ops = [x['op'] for x in dits()]
        assert ops.index('regler') < ops.index('permis'), ops
        paquet = dits('regler')[-1]['p']
        assert paquet['sons'] == ['appel'] * 5 and paquet['lieu'] == 'Dakar' and len(paquet['h']) == 370 * 6 * 5, paquet['sons']
        assert dans_le_paquet(paquet['h'], 1) == JOUR, 'le téléphone sonne aux heures de l’écran'
        assert not js("!!document.querySelector('.pr-invite')")
        if entier:
            tient('notifications coupées')
        assert 'sonnera aux cinq prières' not in texte('#status'), 'une promesse que le téléphone ne tiendra pas'
        js('window.__refuse=false')
        geste('permis')
        attendre("!document.querySelector('.pr-alerte')")
        assert js("[...document.querySelectorAll('.pr-cloche')].map(x=>x.getAttribute('aria-pressed'))") == ['true'] * 5
        # Le clavier garde sa place quand la page se redessine sous lui.
        p.locator('.pr-cloche').first.focus()
        p.keyboard.press('Enter')
        feuille('Rappel : Fajr')
        geste('sonne:fajr:reveil', '#pr-boite')
        attendre("document.querySelector('#pr-boite [data-pr=\"sonne:fajr:reveil\"]').getAttribute('aria-checked')==='true'")
        foyer('sonne:fajr:reveil')
        geste('avant:fajr:10', '#pr-boite')
        attendre("document.querySelector('#pr-boite [data-pr=\"avant:fajr:10\"]').getAttribute('aria-checked')==='true'")
        geste('essayer:reveil', '#pr-boite')
        attendre("TurathPriere.dits.some(o=>o.op==='essayer'&&o.son==='reveil')")
        affiche('L’essai sonne', '#pr-boite .pr-dit')            # dit dans la feuille : l'avis de l'application serait caché derrière
        js("window.__rate={essayer:'permis'}")
        geste('essayer:reveil', '#pr-boite')
        attendre("!document.querySelector('#pr-boite .pr-dit').textContent.startsWith('L’essai')")
        js('window.__rate=null')
        tient('rappel du Fajr', '#pr-boite', THEMES if entier else ('ivory',))
        if entier:
            vue('cloche')
        p.go_back()                                   # le bouton Retour d'Android ferme la feuille, pas l'écran
        feuille()
        foyer('cloche:fajr')
        assert js('location.hash') == '#prieres'
        assert ' '.join(p.locator('.pr-cloche').first.get_attribute('aria-label').split()) == 'Rappel Fajr : allumé, comme un réveil'
        attendre("TurathPriere.dits.filter(o=>o.op==='regler').pop().p.sons[0]==='reveil'")
        paquet = dits('regler')[-1]['p']
        assert paquet['sons'] == ['reveil'] + ['appel'] * 4 and paquet['avance'] == [10, 0, 0, 0, 0]
        # Ce qui empêcherait l'appel de sonner est dit, une chose à la fois.
        for casse, mots, bouton in (("__tel.bride=true", 'Android limite la batterie', 'batterie'), ("__tel.exact=false", 'Android peut retarder l’appel', 'exact')):
            js(casse)
            a_l_heure(SAMEDI)
            affiche(mots, '#pr-page')
            geste(bouton)
            attendre("!document.querySelector('.pr-alerte')")

        # ---- Le temps passe : la prière suivante, la nuit, le lendemain ; le texte reste lisible sur tous les ciels ----
        cieux = [('2026-12-26T05:20:00Z', 'Fajr Fajar', 'dans 56 min'), ('2026-12-26T06:52:00Z', 'Dhuhr Tisbaar', 'dans 6 h 20'), ('2026-12-26T07:34:00Z', 'Dhuhr Tisbaar', 'dans 5 h 38'),
                 ('2026-12-26T13:14:00Z', 'Asr Tàkkusaan', 'dans 3 h 10'), ('2026-12-26T18:41:00Z', 'Maghrib Timis', 'dans 8 min'), ('2026-12-26T18:50:00Z', 'Isha Gee', 'dans 1 h 11'),
                 ('2026-12-26T20:30:00Z', 'Fajr Fajar · demain', 'dans 9 h 47')]
        for instant, nom, reste in cieux:
            a_l_heure(instant)
            attendre(f"document.querySelector('.pr-s-reste')?.innerText.trim()==={json.dumps(reste)}")
            assert texte('.pr-s-nom') == nom, (instant, texte('.pr-s-nom'))
            js('scrollTo(0,0)')
            sur_le_ciel(instant, HEROS)
        assert texte('.pr-l-demain') == 'Demain, Fajr06:17' and js("document.querySelectorAll('.pr-l-passe').length") == 4, (texte('.pr-l-demain'), js("document.querySelectorAll('.pr-l-passe').length"))
        if entier:
            vue('nuit')
        a_l_heure('2026-12-27T02:00:00Z')
        affiche('Dimanche 27 décembre', '#pr-jour')
        assert texte('#pr-nuit h2') == 'Cette nuit' and '02:28' in texte('#pr-nuit')
        a_l_heure(SAMEDI)
        affiche('Samedi 26 décembre', '#pr-jour')

        # ---- Un autre jour, puis retour ----
        geste('demain')
        attendre("document.querySelector('.pr-s-heure').textContent==='27'")
        assert texte('.pr-s-nom') == 'Dimanche' and texte('.pr-s-mois') == 'décembre · 11 h 16 de jour' and heures()[0] == '06:17'
        assert ' '.join(p.locator('#pr-page [data-pr=auj]').get_attribute('aria-label').split()) == 'Dimanche 27 décembre 2026, 17 Rajab 1448. Revenir à aujourd’hui'
        js('scrollTo(0,0)')
        sur_le_ciel('un autre jour', HEROS)
        p.locator('#pr-page [data-pr=auj]').focus()
        p.keyboard.press('Enter')
        attendre("document.querySelector('.pr-s-heure').textContent==='18:49'")
        foyer('demain')
        # Le jour choisi hier est devenu aujourd'hui : l'écran se remet à suivre l'heure.
        geste('demain')
        attendre("document.querySelector('.pr-s-heure').textContent==='27'")
        a_l_heure('2026-12-27T17:37:00Z')
        attendre("document.querySelector('.pr-s-heure').textContent.startsWith('18:')&&document.querySelector('.pr-d-txt strong').textContent.includes('27 décembre')")

    # ---- Le mois : une ligne par jour, celle d'aujourd'hui marquée, les mêmes heures ----
    def tableaux():
        nonlocal p
        depart(cloches={'maghrib': 'appel'})
        aller('prieres/mois', "!!document.querySelector('.pr-table')")
        assert texte('.pr-nav strong') == 'Décembre 2026' and texte('.pr-nav small') == 'Jumâdâ ath-Thâniya – Rajab 1448', texte('.pr-nav small')
        assert js("document.querySelectorAll('.pr-table tbody tr:not(.pr-lunaison)').length") == 31 and js("document.querySelectorAll('.pr-ven').length") == 4
        assert js("[...document.querySelector('tr[aria-current]').children].map(x=>x.textContent.replace(/\\s+/g,' ').trim())") == ['26 16 Sam'] + JOUR
        assert js("document.querySelector('tr[aria-current]').getBoundingClientRect().bottom<innerHeight"), 'la ligne du jour se voit sans chercher'
        tient('le mois', themes=THEMES if entier else ('ivory',))
        vue('mois')
        # Un écran resté ouvert pendant la nuit : la ligne du jour a changé ; et l'on retrouve le mois en cours.
        a_l_heure('2026-12-27T08:00:00Z')
        attendre("document.querySelector('tr[aria-current]').textContent.trim().startsWith('27')")
        geste('mois:1')
        attendre("document.querySelector('.pr-nav strong').textContent==='Janvier 2027'")
        a_l_heure(SAMEDI)
        attendre("document.querySelector('.pr-nav strong').textContent==='Décembre 2026'")

        # ---- Le Ramadan : la fin du repas la minute avant le Fajr, moins la prudence choisie ----
        aller('prieres/ramadan', "!!document.querySelector('.pr-table')")
        assert texte('.pr-tete h1') == 'Ramadan 1448' and texte('.pr-nav strong').startswith('9 février – '), texte('.pr-nav')
        ligne = lambda: js("[...document.querySelector('.pr-table tbody tr:not(.pr-lunaison)').children].map(x=>x.textContent.replace(/\\s+/g,' ').trim())")
        minutes = lambda t: int(t[:2]) * 60 + int(t[3:])
        un = ligne()
        assert un[0] == '1 Mar 9/2' and minutes(un[2]) - minutes(un[1]) == 1 and js("document.querySelectorAll('.pr-table tbody tr').length") in (29, 30), un
        geste('suhur:10')
        attendre("document.querySelector('[data-pr=\"suhur:10\"]').getAttribute('aria-checked')==='true'")
        assert minutes(ligne()[2]) - minutes(ligne()[1]) == 11
        tient('le Ramadan')
        vue('ramadan')

        # ---- Les réglages : la convention, l'Asr, les minutes, les noms ----
        aller('prieres/reglages', "!!document.querySelector('.pr-cloches')")
        affiche('Prochain : Maghrib, aujourd’hui à 18:49', '#pr-page')
        tient('les réglages', themes=THEMES if entier else ('ivory',))
        vue('reglages')
        # Le fichier choisi a disparu du téléphone : Android le signale de lui-même, la page dit ce qui sonne à sa place.
        js("(()=>{__tel.appel.perdu=true;TurathPriere.onmessage({data:JSON.stringify({ok:true,...__tel})})})()")
        affiche('L’appel Le son choisi n’est plus sur le téléphone. À sa place : Argon', '#pr-page')
        tient('un son disparu')
        # Ce qui rendrait un appel muet se lit ici : le silence du téléphone, le volume à zéro, un rappel passé en silencieux.
        etat = lambda x: js("x=>{Object.assign(__tel,x);TurathPriere.onmessage({data:JSON.stringify({ok:true,...__tel})})}", x)
        assert 'ne fera pas de bruit' not in texte('#pr-page') and 'trois mois' not in texte('#pr-page')
        etat({'silence': True, 'dort': True})
        affiche('ou le volume des notifications est à zéro : l’appel ne fera pas de bruit. Le « réveil du Fajr », lui, sonne quand même.', '#pr-page')
        affiche('Ouvre TURÂTH au moins une fois tous les trois mois', '#pr-page')
        tient('un téléphone silencieux')
        geste('cloche:fajr')
        geste('sonne:fajr:reveil', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        etat({'sourd': True, 'reveil': {'nom': 'Alarme', 'coupe': True}})
        affiche('le réveil du Fajr ne fera pas de bruit', '#pr-page')
        affiche('Le « Réveil du Fajr » est coupé, ou rendu silencieux, dans les réglages d’Android.', '.pr-alerte')
        assert 'sonne quand même' not in texte('#pr-page')
        etat({'silence': False, 'sourd': False, 'dort': False, 'reveil': {'nom': 'Alarme', 'coupe': False}})
        geste('cloche:fajr')
        geste('sonne:fajr:', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        geste('son:appel')
        affiche('L’appel mon-appel.mp3', '#pr-page')
        geste('sondefaut:appel')
        affiche('L’appel Argon', '#pr-page')
        assert js("!document.querySelector('[data-pr=\"sondefaut:appel\"]')")
        geste('convention')
        feuille('La convention')
        assert js("document.querySelectorAll('#pr-boite [role=radio]').length") == 19
        # Au Sénégal, aucune autorité ne publie sa règle : la convention est « proposée », pas « celle du pays ».
        assert texte('#pr-boite [role=radio] strong') == 'Proposée ici', texte('#pr-boite [role=radio]')
        tient('la convention', '#pr-boite')
        geste('methode:isna', '#pr-boite')
        attendre("document.querySelector('#pr-boite [data-pr=\"methode:isna\"]').getAttribute('aria-checked')==='true'")
        geste('fermer', '#pr-boite')
        feuille()
        geste('asr:2')
        p.locator('.pr-fin-reglage summary').click()
        geste('ecart:maghrib:1')
        geste('ecart:maghrib:1')
        attendre("[...document.querySelectorAll('.pr-pas output')].some(x=>x.textContent==='+2 min')")
        foyer('ecart:maghrib:1')
        assert js("document.querySelector('.pr-fin-reglage').open")
        geste('noms:wo')
        jour()
        h = heures()
        assert h[1:3] == JOUR[1:3] and h[4] == '18:51' and h[3] > '17:00' and h[0] > JOUR[0] and h[5] < JOUR[5], h
        assert texte('.pr-s-nom') == 'Timis'
        aller('prieres/reglages', "!!document.querySelector('.pr-cloches')")
        geste('ecarts-zero')
        for k in ('asr:1', 'noms:deux'):
            geste(k)
        geste('convention')
        geste('methode:auto', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        # « Faire pareil pour les cinq » dit ce qui sonnera vraiment : le réveil ne vaut que pour le Fajr, et sans rappel les cinq se taisent.
        for cle, choix, bouton, mots, sons in (('fajr', 'reveil', 'Faire pareil pour les cinq prières', 'Le Fajr sonne comme un réveil, les quatre autres avec le son de l’appel.', ['reveil'] + ['appel'] * 4),
                                               ('asr', '', 'Rien non plus pour les quatre autres', 'Les cinq rappels sont coupés.', [''] * 5),
                                               ('isha', 'doux', 'Faire pareil pour les cinq prières', 'Les cinq prières ont le même rappel.', ['doux'] * 5)):
            geste('cloche:' + cle)
            geste(f'sonne:{cle}:{choix}', '#pr-boite')
            attendre(f"document.querySelector('#pr-boite [data-pr=\"partout:{cle}\"]').textContent==={json.dumps(bouton)}")
            geste('partout:' + cle, '#pr-boite')
            feuille()
            affiche(mots)
            attendre(f"JSON.stringify(TurathPriere.dits.filter(o=>o.op==='regler').pop().p.sons)==={json.dumps(json.dumps(sons, separators=(',', ':')))}")
        jour()
        assert heures() == JOUR, heures()

    # ---- Ma mosquée : ses heures recopiées, comprises, puis suivies toute l'année ----
    def mosquee():
        nonlocal p
        depart()
        geste('caler')
        feuille('Régler sur ma mosquée')
        for cle, v in (('fajr', '06:21'), ('dhuhr', '14:15'), ('maghrib', '18:56'), ('isha', '19:56')):
            p.fill(f'#pr-c-{cle}', v)
        p.fill('#pr-c-nom', MOSQUEE)
        tient('recopier les heures', '#pr-boite')
        p.locator('#pr-boite form button[type=submit]').click()
        feuille('Ce que TURÂTH comprend')
        lu = js("[...document.querySelectorAll('.pr-lecture>li')].map(x=>[x.querySelector('strong').textContent.replace(/\\s+/g,' ').trim(),x.querySelector('b').textContent])")
        assert lu == [['Fajr 06:21', 'Le temps commence'], ['Dhuhr 14:15', 'L’heure où l’on prie ensemble'], ['Maghrib 18:56', 'Le temps commence'], ['Isha 19:56', 'Le temps commence']], lu
        assert 'Toujours 60 min après le Maghrib' in texte('.pr-lecture')
        tient('la lecture', '#pr-boite', THEMES if entier else ('ivory',))
        if entier:
            vue('calage')
        if js("document.querySelector('[data-pr=caler-fixe]').getAttribute('aria-checked')") != 'true':
            geste('caler-fixe', '#pr-boite')
        geste('adopter', '#pr-boite')
        feuille()
        h = heures()
        assert [h[0], h[2], h[4], h[5]] == ['06:21', '13:12', '18:56', '19:56'], h
        assert js("document.querySelector('.pr-ma h2').textContent") == MOSQUEE and js("[...document.querySelectorAll('.pr-l-mosquee')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())") == ['mosquée 14:15']
        assert texte('.pr-source').startswith('D’après ta mosquée')
        # Le vendredi a son heure à lui ; le reste de la semaine garde la sienne.
        geste('commun')
        feuille('La prière en commun')
        p.locator('[data-change="commun-sorte:jumua"]').select_option('t')
        attendre("!!document.querySelector('[data-change=\"commun-heure:jumua\"]')")
        p.fill('[data-change="commun-heure:jumua"]', '14:00')
        p.locator('[data-change="commun-heure:jumua"]').dispatch_event('change')
        p.locator('[data-change="commun-sorte:asr"]').select_option('p15')
        attendre(f"JSON.parse(localStorage.getItem('{CLE}')).mosquee.h.asr?.p===15")
        tient('la prière en commun', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        assert js("[...document.querySelectorAll('.pr-l-mosquee')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())") == ['mosquée 14:15', 'mosquée 16:39']
        assert {k: garde()[k] for k in REGLEE} == REGLEE, garde()
        for _ in range(6):
            geste('demain')
        attendre("document.querySelector('.pr-s-nom').textContent==='Vendredi'")
        assert 'vendredi 14:00' in js("[...document.querySelectorAll('.pr-l-mosquee')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())")
        geste('auj')
        attendre("document.querySelector('.pr-s-heure').textContent==='18:56'")
        tient('réglé sur la mosquée', themes=THEMES if entier else ('ivory',))
        vue('mosquee')

        # ---- Essayer une autre convention : le réglage de la mosquée attend, et se reprend d'un geste, d'où que l'on vienne ----
        regle, suivies = garde(), heures()
        for retour in ('convention', 'mosquee'):
            aller('prieres/reglages', "!!document.querySelector('.pr-cloches')")
            geste('convention')
            feuille('La convention')
            coche = lambda k: js(f"document.querySelector('#pr-boite [data-pr=\"methode:{k}\"]').getAttribute('aria-checked')")
            assert texte('#pr-boite [data-pr="methode:mosquee"] strong') == MOSQUEE and coche('mosquee') == 'true'
            geste('methode:isna', '#pr-boite')
            attendre("document.querySelector('#pr-boite [data-pr=\"methode:isna\"]').getAttribute('aria-checked')==='true'")
            assert coche('mosquee') == 'false' and js("document.querySelectorAll('#pr-boite [role=radio]').length") == 20
            if retour == 'convention':
                tient('une autre convention que sa mosquée', '#pr-boite')
                geste('methode:mosquee', '#pr-boite')
                attendre("document.querySelector('#pr-boite [data-pr=\"methode:mosquee\"]').getAttribute('aria-checked')==='true'")
                foyer('methode:mosquee')
                geste('fermer', '#pr-boite')
                feuille()
                jour()
            else:
                geste('fermer', '#pr-boite')
                feuille()
                affiche(f'{MOSQUEE} Tu suis une autre convention en ce moment', '#pr-page')
                jour()
                assert heures() != suivies and texte('.pr-source').startswith('Amérique du Nord'), (heures(), texte('.pr-source'))
                affiche('Tu suis une autre convention en ce moment', '.pr-ma')
                geste('mosquee')
                feuille(MOSQUEE)
                tient('la mosquée que l’on ne suit plus', '#pr-boite')
                geste('reprendre-mosquee', '#pr-boite')
                feuille()
                affiche(f'TURÂTH suit de nouveau {MOSQUEE}.')
            assert garde() == regle and heures() == suivies, (garde(), heures())
        # Un voyage : la mosquée reste chez elle, et l'on dit que ses réglages reviendront ; au retour, ils sont là.
        for ville, dit in (('Touba', 'Touba : Ligue islamique mondiale. Au retour, les réglages de ta mosquée reviendront.'), ('Dakar', 'Dakar : les réglages de ta mosquée sont revenus.')):
            geste('ville')
            feuille('Ta ville')
            p.fill('#pr-cherche', ville.lower())
            attendre(f"document.querySelector('#pr-villes strong')?.textContent==={json.dumps(ville)}")
            geste('choisir:0', '#pr-boite')
            feuille()
            affiche(dit)
        assert {k: garde()[k] for k in regle if k != 'lieu'} == {k: regle[k] for k in regle if k != 'lieu'} and heures() == suivies, (garde(), heures())

        # ---- Une autre ville suivie de loin ----
        geste('ville:pays')
        feuille('Une autre ville')
        p.fill('#pr-cherche', 'new york')
        attendre("document.querySelector('#pr-villes strong')?.textContent.startsWith('New York')")
        geste('choisir:0', '#pr-boite')
        feuille()
        attendre("document.querySelector('#pr-pays')?.textContent.includes('New York')")
        assert 'Il y est 12:37' in texte('#pr-pays'), texte('#pr-pays')
        geste('pays')
        attendre("document.querySelectorAll('#pr-boite .pr-simple li').length===6")
        tient('l’autre ville', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()

        # ---- L'écran de la mosquée : l'horloge, les heures en grand, l'écran gardé allumé puis rendu ----
        # Même si l'on regardait un autre jour : le mur est celui d'aujourd'hui.
        for _ in range(6):
            geste('demain')
        aller('prieres/ecran', "!!document.querySelector('#pr-mur')")
        assert 'Samedi 26 décembre' in texte('#pr-mur header') and 'endredi' not in texte('#pr-mur ol'), texte('#pr-mur')
        attendre("TurathPriere.dits.some(o=>o.op==='veille'&&o.oui===true)")
        assert js("document.querySelector('#pr-montre').textContent") == '17:37:00' and js("document.querySelector('#pr-mur header p').textContent") == MOSQUEE
        assert js("[...document.querySelectorAll('#pr-mur li time')].map(x=>x.textContent)") == [h[0], *h[2:]] and '14:15' in texte('#pr-mur ol')
        MUR = '#pr-mur :is(header p,#pr-montre,#pr-mur-s b,#pr-mur-s span,li strong,li time,li small)'
        sur_le_ciel('l’écran de la mosquée', MUR)
        tient('l’écran de la mosquée')
        vue('ecran')
        p.clock.set_fixed_time('2026-12-26T17:38:09Z')
        attendre("document.querySelector('#pr-montre').textContent==='17:38:09'")
        # La dernière minute se compte en secondes ; et de l'aube à la nuit, tout se lit du fond de la salle.
        for instant, reste in (('2026-12-26T18:55:20Z', '40 s'), ('2026-12-26T07:34:00Z', '5 h 38'), ('2026-12-26T21:10:00Z', '9 h 11')):
            p.clock.set_fixed_time(instant)
            attendre(f"document.querySelector('#pr-mur-s span').textContent==={json.dumps(reste)}")
            sur_le_ciel(instant, MUR)
        attendre("document.body.classList.contains('pr-nu')", 9000)     # les boutons s'effacent, un geste les rappelle
        p.keyboard.press('Tab')
        attendre("!document.body.classList.contains('pr-nu')")
        # Au doigt : le premier toucher rappelle les boutons sans en presser un ; et celui qu'on a pressé ne garde pas la barre à l'écran.
        if js("!!document.querySelector('#pr-mur [data-pr=commun]')"):
            p.locator('#pr-mur [data-pr=commun]').click()
            feuille('La prière en commun')
            # Un nom retouché au clavier, puis Retour : la barre s'efface quand même.
            p.locator('#pr-nom-mosquee').click()
            p.keyboard.type('x')
            p.keyboard.press('Backspace')
            p.go_back()
            feuille()
        ou = js("(()=>{const r=document.querySelector('#pr-mur a.pr-verre').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        attendre("document.body.classList.contains('pr-nu')&&getComputedStyle(document.querySelector('.pr-mur-b')).opacity==='0'", 9000)
        toucher(ou, 450)                              # même un appui qui dure
        attendre("!document.body.classList.contains('pr-nu')")
        p.wait_for_timeout(150)
        assert js('location.hash') == '#prieres/ecran', 'un bouton invisible a été pressé'
        attendre("document.body.classList.contains('pr-nu')", 9000)
        for x in (width / 2, width / 2 + 40):         # la souris qui bouge les rappelle aussi
            p.mouse.move(x, height / 2)
        attendre("!document.body.classList.contains('pr-nu')")
        # Une heure en commun fixée trop tôt pour la saison ne s'affiche pas devant la salle.
        avant = js(f"localStorage.getItem('{CLE}')")
        js(f"(()=>{{const x=JSON.parse(localStorage.getItem('{CLE}'));x.mosquee.h.maghrib={{t:'18:30'}};localStorage.setItem('{CLE}',JSON.stringify(x));dispatchEvent(new StorageEvent('storage',{{key:'{CLE}'}}))}})()")
        p.wait_for_timeout(120)
        assert '18:30' not in texte('#pr-mur ol') and '14:15' in texte('#pr-mur ol'), texte('#pr-mur ol')
        js(f"v=>{{localStorage.setItem('{CLE}',v);dispatchEvent(new StorageEvent('storage',{{key:'{CLE}'}}))}}", avant)
        p.clock.set_fixed_time(SAMEDI)
        p.keyboard.press('Tab')                       # la barre est là : l'appui suivant, lui, compte
        toucher(ou, 80)
        attendre("location.hash==='#prieres'&&!!document.querySelector('#pr-jour')")
        attendre("TurathPriere.dits.filter(o=>o.op==='veille').pop().oui===false")

    # ---- Partager : le jour, le mois et le Ramadan en image, au nom de la mosquée ; aucun mot sur un autre, aucun hors du cadre ----
    def images():
        nonlocal p
        depart(**REGLEE)
        h = heures()

        def image_prete(attendu=None, delai=9000):
            attendre("document.querySelector('.ca-feuille[open] #ca-scene[data-pret]')?.dataset.pret" + (f"==={json.dumps(attendu)}" if attendu else ''), delai)

        def planches(format_):
            """Les textes de la dernière image peinte en grand : dans le cadre, chacun à sa place."""
            l = [x for x in js("__planches.filter(x=>x.textes.length).map(x=>({l:x.l,h:x.toile.height,textes:x.textes}))")]
            assert l, format_
            for q in l:
                for t, a, b, c, d in q['textes']:
                    assert a >= 20 and c <= q['l'] - 20 and b >= 20 and d <= q['h'] - 16, (format_, t, a, b, c, d)
                for i, (t, a, b, c, d) in enumerate(q['textes']):
                    for u, a2, b2, c2, d2 in q['textes'][i + 1:]:
                        assert min(c, c2) - max(a, a2) < 2 or min(d, d2) - max(b, b2) < 2, (format_, 'deux textes se touchent', t, u)
            return l

        def choisir(nom, valeur):
            js("([n,v])=>{const c=document.querySelector(`.ca-feuille input[name=${n}][value=${v}]`);if(!c.checked){__planches=[];c.click()}}", [nom, valeur])

        def fermer_images():
            p.keyboard.press('Escape')
            attendre("!document.querySelector('.ca-feuille').open")
            pose(p)

        geste('partager:jour')
        image_prete()
        assert js("document.querySelector('#ca-champ').value") == MOSQUEE
        for format_ in ('portrait', 'carre', 'statut') if entier else ('statut',):
            choisir('ca-f', format_)
            image_prete()
            attendre(f"(document.querySelector('#ca-scene').dataset.pret||'').startsWith('{format_}/')")
            mots = [t[0] for t in planches(format_)[-1]['textes']]
            assert MOSQUEE in mots and all(x in mots for x in (h[0], h[2], h[3], '18:56', '19:56')), mots
        lisible(p, '.ca-feuille', 'les images')
        vue('image')
        p.fill('#ca-champ', 'Dahira de l’essai')
        js("__planches=[]")
        p.locator('.ca-feuille [data-ca=garder]').click()
        attendre('!!__cartes.garder', 12000)
        recue = base64.b64decode(js('__cartes.images[1]'))
        assert recue[:3] == b'\xff\xd8\xff' and 40_000 < len(recue) < 1_500_000
        assert 'Dahira de l’essai' in [t[0] for q in planches('nom') for t in q['textes']] and garde()['enseigne'] == 'Dahira de l’essai'
        for nom, sens in (('Mosquée النور', 'ltr'), ('مسجد النور Dakar', 'rtl')):
            js("__planches=[]")
            p.fill('#ca-champ', nom)
            attendre(f"__planches.some(x=>{json.dumps(nom)} in x.sens)")
            assert js(f"__planches.findLast(x=>{json.dumps(nom)} in x.sens).sens[{json.dumps(nom)}]") == sens, nom
        p.fill('#ca-champ', '')
        attendre(f"JSON.parse(localStorage.getItem('{CLE}')).enseigne===''")
        fermer_images()
        js('()=>{__planches=[]}')
        geste('partager:jour')
        image_prete()
        assert js("document.querySelector('#ca-champ').value") == '', 'un nom effacé reste effacé'
        mots = [t[0] for t in planches('sans nom')[-1]['textes']]
        assert not any('Marché' in t for t in mots) and any('réglées sur une mosquée de la ville' in t for t in mots), mots[-6:]
        js("()=>{window.TurathKamil={postMessage:s=>{window.__seul=JSON.parse(s).texte}}}")
        p.locator('.ca-feuille [data-ca=texte]').click()
        attendre('!!window.__seul')
        assert 'Marché' not in js('__seul') and js('__seul').endswith('réglées sur une mosquée de la ville'), js('__seul')
        # Le nom effacé, et « Envoyer le texte seul » touché aussitôt : la dernière frappe est comprise.
        geste('partager:jour')
        image_prete()
        p.fill('#ca-champ', 'Dahira du matin')
        attendre(f"JSON.parse(localStorage.getItem('{CLE}')).enseigne==='Dahira du matin'")
        p.fill('#ca-champ', '')
        js("()=>{window.__seul='';document.querySelector('.ca-feuille [data-ca=texte]').click()}")
        attendre('!!window.__seul')
        assert 'Marché' not in js('__seul') and garde()['enseigne'] == '', js('__seul')
        js("()=>{delete window.TurathKamil}")
        geste('partager:jour')
        image_prete()
        if entier:       # l'affichage agrandi : la feuille et tous ses boutons tiennent à l'écran
            agrandir('1.6')
            attendre("(()=>{const r=document.querySelector('.ca-feuille').getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()")
            hors = js("[...document.querySelectorAll('.ca-feuille :is(button,label,input)')].filter(e=>e.offsetParent).filter(e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1||r.top<-1}).map(e=>e.textContent.trim().slice(0,20)||e.name)")
            assert not hors, hors
            vue('image-loupe')
            agrandir(None)
        fermer_images()
        for ou, formats in (('mois', ('feuille', 'statut')), ('ramadan', ('feuille', 'statut'))) if entier else (('mois', ('feuille',)),):
            aller('prieres/' + ou, "!!document.querySelector('.pr-table')")
            js('__planches=[]')
            geste('partager:' + ou)
            for format_ in formats:
                choisir('ca-f', format_)
                image_prete()
                attendre(f"(document.querySelector('#ca-scene').dataset.pret||'').startsWith('{format_}/')")
                l = planches(ou + ' ' + format_)[-(2 if format_ == 'statut' else 1):]
                for q in l:       # ce qui n'est pas sûr se dit sur chaque image, puisqu'elles circulent séparément
                    assert any('croissant' in t[0] for t in q['textes']) == (ou == 'ramadan'), (ou, format_, [t[0] for t in q['textes']][-6:])
                assert len([t for q in l for t in q['textes'] if re.fullmatch(r'\d\d:\d\d', t[0])]) >= 29 * 6
            fermer_images()
        # Une lettre tapée, puis la feuille aussitôt fermée : la carte suivante part au premier appui.
        jour()
        geste('partager:jour')
        image_prete()
        p.locator('#ca-champ').click()
        p.keyboard.type('x')
        p.wait_for_timeout(60)
        fermer_images()
        aller('quran/112:2', "!!document.querySelector('.q-verse.q-current [data-q=partager]')")
        p.locator('.q-verse.q-current [data-q=partager]').click()
        image_prete()
        js('()=>{delete __cartes.envoyer}')
        p.locator('.ca-feuille [data-ca=envoyer]').click()
        attendre('__cartes.envoyer?.nombre===1', 12000)
        if entier:
            # Notée 20:15 en décembre, l'Isha en commun tomberait avant l'heure pendant le Ramadan : le pied de l'image ne la donne pas.
            p.close()
            depart(mosquee={'nom': '', 'h': {'dhuhr': {'t': '14:15'}, 'isha': {'t': '20:15'}}})
            for ou, pied in (('mois', 'Prière en commun : Dhuhr 14:15 · Isha 20:15'), ('ramadan', 'Prière en commun : Dhuhr 14:15')):
                aller('prieres/' + ou, "!!document.querySelector('.pr-table')")
                js('()=>{__planches=[]}')
                geste('partager:' + ou)
                image_prete()
                assert pied in [' '.join(t[0].split()) for t in planches(ou)[-1]['textes']], (ou, [t[0] for t in planches(ou)[-1]['textes']][-6:])
                fermer_images()

    # ---- Ailleurs dans l'application : l'accueil, la recherche, le carnet de douas, le calendrier ----
    def ailleurs():
        nonlocal p
        depart(**REGLEE, cloches={'fajr': 'reveil'})
        h = heures()
        aller('home', "!!document.querySelector('#pr-bandeau')")
        assert 'Maghrib Timis' in texte('#pr-bandeau') and '18:56' in texte('#pr-bandeau') and 'dans 1 h 19' in texte('#pr-bandeau'), texte('#pr-bandeau')
        lisible(p, '#pr-bandeau', 'l’accueil')
        vue('accueil')
        a_l_heure('2026-12-26T18:57:00Z')
        attendre("document.querySelector('#pr-bandeau').textContent.includes('Isha')")
        a_l_heure(SAMEDI)
        # En mode familial, elles font partie des grandes actions proposées ; l'écran de la mosquée reste seul à l'écran.
        js("localStorage.setItem('turath.famille.1',JSON.stringify({on:true,keep:['quran','prieres','qibla']}))")
        aller('famille', "!!document.querySelector('.fam-gate')")
        aller('home', "document.querySelectorAll('.fam-tile').length===3")
        p.locator('.fam-tile[href="#prieres"]').click()
        attendre("document.querySelectorAll('#pr-jour .pr-l').length===5&&document.querySelector('.fam-back').offsetWidth>40")
        aller('prieres/ecran', "!!document.querySelector('#pr-mur')&&!document.querySelector('.fam-back').offsetWidth")
        js("localStorage.removeItem('turath.famille.1')")
        aller('home', "!!document.querySelector('#pr-bandeau')&&!document.querySelector('.fam-tile')")
        aller('douas', "!!document.querySelector('main')?.children.length")
        js("location.hash='#calendrier/evenement/ramadan'")
        attendre("!!document.querySelector('#cl-feuille[open] a[href=\"#prieres/ramadan\"]')")
        p.locator('#cl-feuille a[href="#prieres/ramadan"]').click()
        attendre("location.hash==='#prieres/ramadan'&&document.querySelector('.pr-tete h1')?.textContent==='Ramadan 1448'")
        pose(p)

        # ---- La sauvegarde en un seul fichier, rendue à un téléphone neuf ----
        aller('parametres', "!!document.querySelector('[data-rg-faire=sauver]')")
        p.locator('[data-rg-faire=sauver]').click()
        attendre('!!window.__copie')
        copie = js('__copie')
        copie = json.loads(copie)['contenu'] if copie.lstrip().startswith('{"contenu"') else copie
        avant = garde()
        p.close()
        p = ouvrir_page()
        p.goto(entry + '#parametres')
        attendre("!!document.querySelector('#rg-fichier')")
        p.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': (copie if isinstance(copie, str) else json.dumps(copie)).encode()})
        affiche('Prières : Dakar, Mosquée du Marché')
        p.locator('[data-rg-faire=restaurer]').click()
        affiche('Tout est restauré.')
        assert {k: garde()[k] for k in avant} == avant, garde()
        attendre("TurathPriere.dits.some(o=>o.op==='regler'&&o.p?.sons[0]==='reveil')")     # le téléphone neuf sonnera aussi
        jour()
        assert heures() == h
        # Oublier la mosquée : les heures du pays reviennent, celles de la prière en commun restent.
        geste('mosquee')
        feuille(MOSQUEE)
        assert texte('#pr-boite [data-pr="oublier-mosquee"]') == 'Revenir à la convention : Ligue islamique mondiale'
        geste('oublier-mosquee', '#pr-boite')
        feuille()
        affiche('Convention : Ligue islamique mondiale. Les heures de la prière en commun sont gardées.')
        assert heures() == JOUR and js("document.querySelectorAll('.pr-l-mosquee').length") == 2

        if entier:
            # Une ancienne sauvegarde, où l'on suivait deux ombres : elle ne déplace pas l'Asr de la mosquée relevée ici.
            contenu = copie if isinstance(copie, str) else json.dumps(copie)
            deux = json.dumps({'v': 1, 'lieu': DAKAR, 'asr': 2, 'su': True})
            assert contenu.count(json.dumps(json.dumps(avant, ensure_ascii=False, separators=(',', ':')), ensure_ascii=False)) or 'prieres' in contenu
            p.close()
            p = ouvrir_page(etat={'lieu': DAKAR, 'asr': 2, 'su': True})
            p.goto(entry + '#parametres')
            attendre("!!document.querySelector('[data-rg-faire=sauver]')")
            p.locator('[data-rg-faire=sauver]').click()
            attendre('!!window.__copie')
            vieille = js('__copie')
            vieille = json.loads(vieille)['contenu'] if vieille.lstrip().startswith('{"contenu"') else vieille
            p.close()
            depart(**REGLEE)
            aller('parametres', "!!document.querySelector('#rg-fichier')")
            p.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': (vieille if isinstance(vieille, str) else json.dumps(vieille)).encode()})
            p.locator('[data-rg-faire=restaurer]').click()
            affiche('Tout est restauré.')
            jour()
            assert heures() == h and garde()['asr'] == 1 and garde()['methode'] == 'mosquee', (heures(), garde())

    # ---- Pendant le Ramadan : la fin du repas, puis la rupture ----
    def jeune():
        nonlocal p
        p = ouvrir_page(instant='2027-02-20T18:20:00Z', etat={'lieu': DAKAR, 'pays': None})
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-jeune')")
        assert texte('#pr-jeune h2') == '12 Ramadan' and texte('.pr-bientot').startswith('Rupture dans '), texte('#pr-jeune')
        assert texte('.pr-doute') == 'Début calculé, à un jour près : l’annonce fait foi.' and texte('.pr-d-txt small').endswith(' · à un jour près'), (texte('#pr-jeune'), texte('.pr-d-txt'))
        tient('un jour de Ramadan')
        if entier:
            vue('jeune')
        a_l_heure('2027-02-20T19:40:00Z')
        affiche('13 Ramadan · demain', '#pr-jeune')
        # Le mois réglé sur l'annonce, dans le calendrier : plus rien n'est « à un jour près ».
        js("localStorage.setItem('turath.calendrier.1',JSON.stringify({v:1,lune:{sn:{[1448*12+8]:0},uq:{}}}))")
        p.reload()
        attendre("!!document.querySelector('#pr-jeune')")
        assert not js("document.querySelectorAll('.pr-doute').length") and 'à un jour près' not in texte('#pr-page'), texte('#pr-jeune')
        # Au plus près du zénith, à Dakar, et dans la nuit la plus noire : les mots restent lisibles, et rien ne se chevauche.
        for instant in ('2027-04-28T13:10:00Z', '2027-04-28T23:50:00Z'):
            a_l_heure(instant)
            js('scrollTo(0,0)')
            sur_le_ciel(instant, HEROS)

    # ---- Se régler sur sa mosquée : ce que la page comprend, et ce qu'elle garde ----
    def comprendre():
        nonlocal p
        seule = 'L’heure où l’on prie ensemble'
        # À La Mecque, l'Isha se compte depuis le Maghrib : la même heure qu'ici n'est pas prise pour celle de la prière en commun.
        depart(lieu=MECQUE)
        h, dit = heures(), d_ou()
        assert dit[1] == 'Ici : Le midi solaire', dit
        lu = recopier(fajr=h[0], dhuhr=h[2], asr=h[3], maghrib=h[4], isha=h[5])
        assert [x[0] for x in lu] == ['Le temps commence'] * 5 and lu[4][1] == 'Comptée depuis le Maghrib.' and ' '.join(texte('#pr-boite .pr-lecture .pr-reglage').split()) == 'Toujours 90 min après le Maghrib (120 pendant le Ramadan)', lu
        assert [x[1] for x in lu[1:4]] == ['Comme ici, à la minute près.'] * 3 and not js("document.querySelectorAll('#pr-boite [data-pr^=caler-autre]').length"), lu
        tient('la règle de La Mecque', '#pr-boite')
        geste('adopter', '#pr-boite')
        feuille()
        assert heures() == h and d_ou() == dit, (heures(), h, d_ou(), dit)
        p.close()
        # Le Maghrib recopié est celui de la prière en commun : il est noté à part, et l'Isha reste à son heure.
        depart(lieu=MECQUE)
        lu = recopier(maghrib='18:01', isha=h[5])
        assert lu[0][0] == seule and lu[1] == ['Le temps commence', 'Comptée depuis le Maghrib.'], lu
        geste('adopter', '#pr-boite')
        feuille()
        assert heures() == h and garde()['mosquee']['h'] == {'maghrib': {'t': '18:01'}}, (heures(), garde()['mosquee'])
        p.close()
        # À Paris, 07:13 peut être le Fajr de 14°, ou l'heure où prie ensemble une mosquée à 18° : la page le demande.
        depart(lieu=PARIS, su=True)
        h = heures()
        assert recopier(fajr='07:13') == [['Le temps commence', 'Soleil à 14° sous l’horizon, à la minute près.']]
        assert texte('#pr-boite [data-pr="caler-autre:fajr"]') == 'Non, c’est l’heure où l’on prie ensemble'
        geste('caler-autre:fajr', '#pr-boite')
        attendre(f"document.querySelector('#pr-boite .pr-lecture b').textContent==={json.dumps(seule)}")
        geste('adopter', '#pr-boite')
        feuille()
        assert heures() == h and garde()['mosquee']['h'] == {'fajr': {'t': '07:13'}}, (heures(), garde()['mosquee'])
        p.close()
        # Deux ombres pour soi, une à la mosquée : la phrase le dit, et son choix à soi attend qu'on la quitte.
        depart(asr=2)
        assert heures()[3] == '17:13' and recopier(asr=JOUR[3]) == [['Le temps commence', 'Une ombre, à la minute près.']], heures()
        geste('adopter', '#pr-boite')
        feuille()
        assert heures() == JOUR and garde()['asr'] == 1 and garde()['perso']['ombre'] == 2, (heures(), garde())
        # Le téléphone sonne pendant qu'on tape le nom de la mosquée : au retour, les lettres sont là, et l'on continue.
        aller('prieres/reglages', "!!document.querySelector('.pr-bloc')")
        geste('commun')
        feuille('La prière en commun')
        p.locator('#pr-nom-mosquee').click()
        p.keyboard.type('Mosquée du mar')
        a_l_heure(SAMEDI)
        p.keyboard.type('ché')
        assert js("document.querySelector('#pr-nom-mosquee').value") == 'Mosquée du marché', js("document.querySelector('#pr-nom-mosquee')?.value")
        geste('fermer', '#pr-boite')
        feuille()
        assert garde()['mosquee']['nom'] == 'Mosquée du marché', garde()['mosquee']

    # ---- L'affichage agrandi : le ciel garde ses mots, et les feuilles où l'on écrit tiennent dans l'écran ----
    def agrandi():
        nonlocal p
        depart()
        if width == 360:
            p.set_viewport_size({'width': 320, 'height': 640})      # le plus petit téléphone encore courant
        for taille in ('1.3', '1.5'):
            jour()
            agrandir(taille)
            js('scrollTo(0,0)')
            sur_le_ciel('le ciel agrandi ' + taille, HEROS)
            assert not js(DEBORDE), ('le jour agrandi', taille, js(DEBORDE))
            aller('prieres/reglages', "!!document.querySelector('.pr-bloc')")
            for k, titre in (('caler', 'Régler sur ma mosquée'), ('commun', 'La prière en commun')):
                geste(k)
                feuille(titre)
                if k == 'commun':                                   # une ligne avec sa liste et son heure
                    p.locator('.pr-communs select').first.select_option('t')
                    attendre("!!document.querySelector('.pr-communs input[type=time]')")
                trop, dessous = js(DEBORDE), js(SOUS_LE_CHAMP)
                etroits = js("[...document.querySelectorAll('#pr-boite :is(select,input[type=time])')].map(x=>x.offsetWidth).filter(w=>w<130)")
                assert not trop and not dessous and not etroits and js("(b=>b.scrollWidth-b.clientWidth)(document.querySelector('#pr-boite'))") <= 1, (titre, taille, width, trop, dessous, etroits)
                if taille == '1.5' and entier:
                    vue('agrandi-' + k)
                geste('fermer', '#pr-boite')
                feuille()

    # ---- À Paris, par la position : on montre des heures, on ne parle pas d'angles ----
    def paris():
        nonlocal p
        p = ouvrir_page('Europe/Paris', '2026-12-26T14:05:00Z')
        p.add_init_script("window.__lieu={event:'place',lat:48.8566,lon:2.3522,accuracy:900}")
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-page .pr-ou')")
        # La Qibla a gardé un point trouvé à Thiès, sans pays ni fuseau ; le téléphone, lui, est à l'heure de Paris.
        js("localStorage.setItem('turath.qibla.1',JSON.stringify({place:{lat:14.79,lon:-16.93,label:'Ma position'}}))")
        p.reload()
        affiche('Ici : Ma position', '#pr-page')
        # Le lieu de la Qibla est proposé en premier, à un appui : tant que la personne n'a pas appuyé, rien n'est choisi pour elle.
        assert js("document.querySelector('#pr-page .pr-ou button').dataset.pr") == 'qibla' and not (garde() or {}).get('lieu'), garde()
        geste('qibla')
        attendre("!!document.querySelector('#pr-jour')")
        assert garde()['lieu']['zone'] == 'Africa/Dakar' and garde()['lieu']['cc'] == 'SN' and heures()[2] == '13:10', (garde()['lieu'], heures())
        # Tout près d'une frontière d'heure (Douvres, en face de Calais), l'heure reste celle du téléphone.
        js(f"localStorage.removeItem('{CLE}');localStorage.setItem('turath.qibla.1',JSON.stringify({{place:{{lat:51.128,lon:1.312,label:'Ma position'}}}}))")
        p.reload()
        affiche('Ici : Ma position', '#pr-page')
        geste('qibla')
        attendre(f"!!JSON.parse(localStorage.getItem('{CLE}')||'null')?.lieu")
        assert garde()['lieu']['zone'] == 'Europe/Paris' and garde()['lieu']['cc'] == 'GB', garde()['lieu']
        js(f"localStorage.removeItem('{CLE}');localStorage.removeItem('turath.qibla.1')")
        p.reload()
        attendre("!!document.querySelector('#pr-page .pr-ou')")
        geste('gps')
        feuille('Laquelle est l’heure de ta mosquée ?')
        trois = js("[...document.querySelectorAll('.pr-trois button')].map(x=>[...x.querySelectorAll('time')].map(t=>t.textContent))")
        affiche('selon trois calculs courants', '#pr-boite')
        assert len(trois) == 3 and trois[0][0] > trois[1][0] > trois[2][0] and trois[0][1] < trois[1][1] < trois[2][1], trois
        tient('reconnaître sa mosquée', '#pr-boite')
        if entier:
            vue('paris')
        geste('plus-tard', '#pr-boite')
        feuille()
        affiche('En attendant : ')
        assert garde()['lieu']['nom'] == 'Paris' and garde()['lieu']['zone'] == 'Europe/Paris'
        affiche('Laquelle est la tienne ?', '#pr-jour')          # la question reste à portée, sans s'imposer
        geste('ville:pays')
        feuille('Une ville au pays')
        attendre("document.querySelector('#pr-villes strong')?.textContent==='Dakar'")
        geste('choisir:0', '#pr-boite')
        feuille()
        assert 'Au pays' in texte('#pr-pays') and 'Il y est 14:05' in texte('#pr-pays'), texte('#pr-pays')
        geste('reconnaitre')
        feuille('Laquelle est l’heure de ta mosquée ?')
        geste('suivre:isna', '#pr-boite')
        feuille()
        assert heures()[0] == trois[1][0] and not js("document.querySelector('#pr-jour').textContent.includes('Laquelle est la tienne')")
        tient('Paris')
        vue('paris-jour')
        # En pleine campagne, la position prend le nom de la ville la plus proche, dit comme on le dit.
        js("window.__lieu={event:'place',lat:48.69,lon:.68,accuracy:900}")
        geste('ville')
        feuille('Ta ville')
        geste('gps', '#pr-boite')
        feuille('Laquelle est l’heure de ta mosquée ?')
        geste('plus-tard', '#pr-boite')
        feuille()
        assert garde()['lieu']['nom'] == 'Près d’Évreux' and texte('.pr-ville') == 'Près d’Évreux, France', (garde()['lieu'], texte('.pr-ville'))

    # ---- Oslo en juin : le ciel ne s'assombrit pas, l'heure est estimée et le dit ----
    def oslo():
        nonlocal p
        p = ouvrir_page('Europe/Oslo', '2026-06-21T10:00:00Z', etat={'lieu': {'nom': 'Oslo', 'cc': 'NO', 'lat': 59.9139, 'lon': 10.7522, 'zone': 'Europe/Oslo', 'src': 'ville'}, 'su': True})
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-jour')")
        assert texte('.pr-l', 0).startswith('Fajr') and '≈' in texte('.pr-l', 0) and '≈' in texte('.pr-l', 4) and '≈' not in texte('.pr-l', 1)
        affiche('l’heure est estimée', '#pr-jour')
        tient('Oslo en juin')
        # Le soir, l'Isha est la prochaine : l'heure écrite dans le ciel porte le même signe, sans se décentrer ; l'accueil et le mur aussi.
        a_l_heure('2026-06-21T21:30:00Z')
        attendre("document.querySelector('.pr-s-nom').textContent.startsWith('Isha')")
        place = js("['.pr-s-heure','.pr-s-heure time','.pr-s-heure i'].flatMap(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.right]})")
        assert texte('.pr-s-heure').startswith('≈environ ') and abs(sum(place[:2]) - sum(place[2:4])) < 4 and 8 <= place[4] < place[5] <= place[2], (texte('.pr-s-heure'), place)
        sur_le_ciel('une heure estimée dans le ciel', HEROS)
        vue('estimee')
        aller('prieres/ecran', "!!document.querySelector('#pr-mur')")
        assert [('≈' in x) for x in js("[...document.querySelectorAll('#pr-mur li time')].map(x=>x.textContent)")] == [True, False, False, False, True]
        tient('l’écran de la mosquée en juin')
        aller('home', "!!document.querySelector('#pr-bandeau')")
        assert '≈' in texte('#pr-bandeau')
        a_l_heure('2026-06-21T10:00:00Z')
        aller('prieres/mois', "!!document.querySelector('.pr-est')")
        affiche('En italique', '#pr-page')
        assert js("[...document.querySelectorAll('.pr-table td')].every(x=>x.classList.contains('pr-est')===/^environ \\d\\d:\\d\\d$/.test(x.textContent))"), 'une heure estimée se dit aussi à voix haute'
        # Se régler ces jours-là : l'heure est comprise comme une estimation, et l'on dit quand recommencer.
        aller('prieres', "!!document.querySelector('#pr-jour')")
        h = heures()
        geste('caler')
        feuille('Régler sur ma mosquée')
        p.fill('#pr-c-fajr', h[0])
        p.fill('#pr-c-isha', h[5])
        p.locator('#pr-boite form button[type=submit]').click()
        feuille('Ce que TURÂTH comprend')
        affiche('Heure estimée comme ici, à la minute près', '#pr-boite')
        affiche('Refais ce réglage à partir du ', '#pr-boite')
        assert js("/à partir du \\d+ (août|septembre), il sera plus sûr/.test(document.querySelector('#pr-boite').textContent)"), texte('#pr-boite')
        tient('se régler en juin', '#pr-boite')
        geste('adopter', '#pr-boite')
        feuille()
        assert heures() == h, (heures(), h)

    # ---- Tromsø en décembre : le Soleil ne se lève pas ; les heures sont celles d'un autre parallèle, et la page le dit ----
    def pole():
        nonlocal p
        p = ouvrir_page('Europe/Oslo', '2026-12-26T09:00:00Z', etat={'lieu': {'nom': 'Tromsø', 'cc': 'NO', 'lat': 69.6492, 'lon': 18.9553, 'zone': 'Europe/Oslo', 'src': 'ville'}, 'su': True})
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-jour')")
        affiche('≈ Ces jours-ci, le Soleil ne se lève pas ici : ces heures sont celles du 45ᵉ parallèle.', '#pr-jour')
        assert js("[...document.querySelectorAll('#pr-jour .pr-l-heure time')].every(x=>x.textContent.startsWith('≈'))") and texte('.pr-l-la') == '10:00', texte('.pr-l-la')
        assert '≈' in texte('.pr-s-heure') and texte('#pr-nuit').count('≈') == 2
        tient('la nuit polaire')
        sur_le_ciel('la nuit polaire', HEROS)
        vue('pole')
        geste('demain')
        attendre("document.querySelector('.pr-s-nom').textContent==='Dimanche'")
        assert texte('.pr-s-mois') == 'décembre · le soleil ne se lève pas', texte('.pr-s-mois')
        sur_le_ciel('un autre jour sans soleil', HEROS)
        geste('comment')
        feuille('D’où viennent ces heures ?')
        affiche('Toutes les heures sont alors celles du 45ᵉ parallèle', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        # Se régler ces jours-là : on dit d'où vient l'heure, et quand le Soleil sera revenu.
        geste('auj')
        attendre("document.querySelector('#pr-page [data-pr=auj]').disabled")
        h = heures()
        lu = recopier(fajr=h[0], dhuhr=h[2], isha=h[5])
        assert lu == [['Le temps commence', x] for x in ('Heure du 45ᵉ parallèle, comme ici, à la minute près.', 'Comme ici, à la minute près.', 'Heure du 45ᵉ parallèle, comme ici, à la minute près.')], lu
        affiche('Ces jours-ci, le Soleil ne se lève pas ici : toutes les heures sont celles du 45ᵉ parallèle. Refais ce réglage à partir du 22 janvier, il sera plus sûr.', '#pr-boite')
        tient('se régler sans soleil', '#pr-boite')
        geste('fermer', '#pr-boite')
        feuille()
        aller('prieres/mois', "!!document.querySelector('.pr-est')")
        affiche('le Soleil ne se lève pas, ou ne se couche presque pas, l’heure est celle du 45ᵉ parallèle.', '#pr-page')
        tient('un mois sans soleil')

    # ---- Au Maroc, un téléphone dont les fuseaux ne sont pas à jour : l'heure légale, et la raison de l'écart ----
    def rabat():
        nonlocal p
        for avance in (60, 0):
            p = ouvrir_page('Africa/Casablanca', '2027-01-15T12:00:00Z', etat={'lieu': {'nom': 'Rabat', 'cc': 'MA', 'lat': 34.0209, 'lon': -6.8416, 'zone': 'Africa/Casablanca', 'src': 'ville'}})
            p.add_init_script(f'window.__avance={avance}')
            p.goto(entry + '#prieres')
            attendre("!!document.querySelector('#pr-jour')&&TurathPriere.dits.some(o=>o.op==='etat')")
            assert heures()[2] == '12:42' and texte('.pr-s-reste') == 'dans 42 min', (heures(), texte('.pr-s-reste'))
            if avance:
                affiche('Il est 12:00. Depuis septembre 2026, l’heure légale est GMT', '.pr-alerte')
                tient('Rabat, téléphone en retard')
                p.close()
            else:
                attendre("!document.querySelector('.pr-alerte')")
                # Les minutes que le pays ajoute se lisent dans l'explication, et l'heure légale ne se corrige pas à la main.
                geste('comment')
                feuille('D’où viennent ces heures ?')
                assert js("[...document.querySelectorAll('.pr-comment li small')].map(x=>x.textContent.replace(/\\s+/g,' '))") == ['Ici : Soleil à 19° sous l’horizon', 'Ici : Le midi solaire, et 5 min de plus', 'Ici : L’ombre, en plus de celle de midi, vaut une fois la hauteur', 'Ici : Le disque a disparu, et 4 min de plus', 'Ici : Soleil à 17° sous l’horizon'], texte('.pr-comment ul')
                tient('d’où viennent ces heures', '#pr-boite')
                geste('fermer', '#pr-boite')
                feuille()
                h, dit = heures(), d_ou()
                lu = recopier(dhuhr=h[2], maghrib=h[4])
                assert [x[1] for x in lu] == ['Comme ici, à la minute près.'] * 2, lu
                geste('adopter', '#pr-boite')
                feuille()
                assert heures() == h and d_ou() == dit, (heures(), h, d_ou(), dit)
                aller('prieres/reglages', "!!document.querySelector('.pr-fin-reglage')")
                assert not js("document.querySelectorAll('[data-pr^=horloge]').length")
                geste('convention')
                feuille('La convention')
                assert texte('#pr-boite [role=radio] strong') == 'Celle du pays'

    # ---- Sans Android (navigateur, iPhone) : pas de cloche qui ne sonnerait pas ; l'agenda prend le relais ----
    def web():
        nonlocal p
        p = ouvrir_page(pont=False, etat={'lieu': DAKAR})
        p.goto(entry + '#prieres')
        attendre("!!document.querySelector('#pr-jour')")
        assert not js("document.querySelectorAll('.pr-cloche,.pr-invite').length") and heures() == JOUR
        aller('prieres/reglages', "!!document.querySelector('.pr-bloc')")
        affiche('une page web ne peut pas sonner toute seule', '#pr-page')
        geste('agenda')
        feuille('Dans mon agenda')
        geste('ag-cle:dhuhr', '#pr-boite')
        geste('ag-avant:10', '#pr-boite')
        geste('ag-jours:7', '#pr-boite')
        affiche('Ajouter 26 prières', '#pr-boite')
        tient('dans mon agenda', '#pr-boite')
        with p.expect_download() as d:
            geste('ag-faire', '#pr-boite')
        ics = open(d.value.path(), encoding='utf-8', newline='').read()
        debuts = re.findall(r'DTSTART:(\d{8}T\d{6}Z)', ics)
        # Ce soir et les six jours suivants, sans le Dhuhr ni les heures déjà passées ; chaque alerte dix minutes avant.
        assert debuts[0] == '20261226T184900Z' and len(debuts) == 2 + 6 * 4 and ics.count('TRIGGER:-PT10M') == len(debuts) and 'Dhuhr' not in ics and 'Dakar' not in ics, (len(debuts), debuts[:3])
        assert ics.count('\r\n') == ics.count('\n') and max(len(x.encode()) for x in ics.split('\r\n')) <= 75
        if entier:
            aller('prieres', "!!document.querySelector('#pr-jour')")
            # Le mode basse vision : une page et demie plus grande, rien de coupé, rien hors de l'écran.
            agrandir('1.6')
            aller('prieres/mois', "!!document.querySelector('.pr-table')")
            jour()
            assert not js(DEBORDE), ('basse vision', js(DEBORDE))
            vue('loupe')
            aller('prieres/reglages', "!!document.querySelector('.pr-bloc')")
            assert not js(DEBORDE), ('réglages en basse vision', js(DEBORDE))
            aller('prieres/ecran', "!!document.querySelector('#pr-mur')")
            mur = js("(()=>{const m=document.querySelector('#pr-mur').getBoundingClientRect(),l=[...document.querySelectorAll('#pr-mur :is(header p,#pr-montre,#pr-mur-s,li)')].map(e=>e.getBoundingClientRect());return [m.width,m.height,Math.min(...l.map(r=>r.left)),Math.max(...l.map(r=>r.right)),Math.max(...l.map(r=>r.bottom))]})()")
            assert abs(mur[0] - width) < 2 and abs(mur[1] - height) < 2 and mur[2] >= -1 and mur[3] <= width + 1 and mur[4] <= height + 1, ('le mur en basse vision', mur)
            vue('mur-loupe')

    for nom, partie in (('premier', premier), ('tableaux', tableaux), ('mosquee', mosquee), ('images', images), ('ailleurs', ailleurs),
                        ('jeune', jeune), ('comprendre', comprendre), ('agrandi', agrandi), ('paris', paris), ('oslo', oslo), ('pole', pole), ('rabat', rabat), ('web', web)):
        if parties is None or nom in parties:
            partie()
            assert not erreurs, (nom, erreurs)
            p.close()
