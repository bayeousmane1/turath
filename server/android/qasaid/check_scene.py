"""Le plein écran et Le Fil, dans la page réellement livrée, avec le jeu d'essai et le site des voix que joue check_qasaid.
Les balayages sont de vrais touchers. La continuité de la voix se mesure : l'instant du son contre la montre, toutes les huit millisecondes."""
import base64
import re

from playwright.sync_api import expect

from controles import THEMES, lisible, poser_theme
from qasaid.check_qasaid import ALEAS, BARQUE, JARDIN, JOUE, Site, ouvrir, patienter

# Le plus long silence depuis le départ : le temps passe et le son n'avance pas. Une pause, ou un autre lecteur de son, compte pour une coupure.
MONTRE = """()=>{clearInterval(window.__m);const a=__sons.at(-1),n=__sons.length;let t=performance.now(),s=a.currentTime,r=0;window.__trou=0;
 window.__m=setInterval(()=>{const u=performance.now(),v=a.currentTime;r=Math.max(0,r+u-t-(v-s)*1000);t=u;s=v;window.__trou=Math.max(__trou,a.paused||__sons.length!==n?1e6:r)},8)}"""
TROU = 'Math.round(clearInterval(window.__m)??window.__trou)'
SANS_COUPURE = 120  # en millisecondes ; un rechargement du son en prend bien plus
# La lumière, à chaque fois qu'elle change : l'instant du son, le vers montré, combien de mots sont allumés, lequel se dit, combien il y en a.
# Et, pour chaque vers, la plus longue attente entre deux images : une machine surchargée en saute, et des mots passent sans qu'on les voie.
LUMIERE = """()=>{const l=window.__mots=[],g=window.__gels={};let av='',h=performance.now(),d=0;cancelAnimationFrame(window.__mf);const f=()=>{
 const z=document.querySelector('.qs-scene .qs-tableau[data-r=ici],.qs-lecture .qs-actif'),u=performance.now(),t=(__sons.at(-1)?.currentTime||0)*1000;if(z){
  const m=[...z.querySelectorAll('.qs-parole')],k=+(z.dataset.k??z.id.slice(4)-1),n=m.filter(x=>x.matches('.qs-lueur')).length,v=m.findIndex(x=>x.matches('.qs-vif')),c=[k,n,v]+'';
  g[k]=Math.max(g[k]||0,u-h);if(c!==av||t<d){av=c;l.push([t,k,n,v,m.length])}}
 h=u;d=t;window.__mf=requestAnimationFrame(f)};f()}"""
ICI_K = "document.querySelector('.qs-tableau[data-r=ici]')?.dataset.k"
# Tout est posé : plus rien ne bouge que le fond, qui vit sans fin.
REPOS = '!document.getAnimations().some(a=>a.playState==="running"&&a.effect.getTiming().iterations!==Infinity)'
# Pendant l'écoute, les mots et les traits du passage changent sans cesse, et le halo respire à chaque mot : c'est le reste qui doit être posé.
POSE = REPOS.replace('"running"', '"running"&&!a.effect.target.closest(".qs-parole,#qs-segs,.qs-halo")')
# Ce que l'appareil fait de l'écran quand la page le lui demande.
VEILLE = "window.TurathKamil={postMessage(s){const x=JSON.parse(s);if(x.op==='ecran')window.__veille=x.veille}};"
# Le Fil tire toujours les mêmes passages, dans le même ordre : son hasard part d'un nombre connu.
GRAINE = "localStorage['turath.qasaid.fil']??=JSON.stringify({v:1,graine:7,tour:0,q:{}});"
# Ce que chaque texte de la scène a derrière lui, texte ôté : un dégradé et des ornements n'ont pas une couleur, mais des milliers. On garde les pires, presque les plus
# clairs et presque les plus sombres, quand le halo est au plus fort.
SANS_TEXTE = """oui=>{const f=window.__sans??=new CSSStyleSheet;f.replaceSync(oui?'#status{display:none!important}#qs-page,#qs-page *{color:transparent!important;transition:none!important}.qs-halo{--h:1!important}':'');
 if(!document.adoptedStyleSheets.includes(f))document.adoptedStyleSheets=[...document.adoptedStyleSheets,f]}"""
TEXTES = """()=>[...document.querySelectorAll('#qs-page *')].filter(e=>!e.closest('svg,[aria-hidden=true],[disabled],[hidden]')).flatMap(e=>[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>[e,n])).map(([e,t])=>{
 const z=document.createRange();z.selectNodeContents(t);const r=z.getBoundingClientRect();let o=1;for(let f=e;f;f=f.parentElement)o*=+getComputedStyle(f).opacity;const n=getComputedStyle(e).color.match(/[\\d.]+/g).map(Number);
 return{nom:(e.className||e.tagName)+' « '+t.textContent.trim().slice(0,24)+' »',c:n.slice(0,3),o:o*(n[3]??1),x:r.left,y:r.top,l:r.width,h:r.height}}).filter(x=>x.o>.02&&x.l>1&&x.y>=0&&x.y+x.h<=innerHeight+1)"""
PALES = """async([png,l,large])=>{const i=new Image;i.src='data:image/png;base64,'+png;await i.decode();const c=document.createElement('canvas'),e=i.width/large;c.width=i.width;c.height=i.height;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);const v=x=>(x/=255)<=.03928?x/12.92:((x+.055)/1.055)**2.4,lum=(a,b,c)=>.2126*v(a)+.7152*v(b)+.0722*v(c),o=[];
 for(const t of l){const d=g.getImageData(Math.max(0,t.x*e),t.y*e,Math.max(1,Math.min(t.l,large-t.x)*e),Math.max(1,t.h*e)).data,p=[];
  for(let k=0;k<d.length;k+=16)p.push([lum(d[k],d[k+1],d[k+2]),k]);p.sort((a,b)=>a[0]-b[0]);
  const r=Math.min(...[.03,.97].map(q=>{const[f,k]=p[Math.floor((p.length-1)*q)],m=j=>t.c[j]*t.o+d[k+j]*(1-t.o),x=lum(m(0),m(1),m(2));return(Math.max(x,f)+.05)/(Math.min(x,f)+.05)}));
  if(r<4.45)o.push(t.nom+' '+r.toFixed(1))}
 return o}"""
# Rien ne sort de l'écran ni ne passe sous les commandes : le vers montré tient entre l'en-tête et le bas ; plus haut que cette place, il commence sous l'en-tête.
# Son numéro reste dans la ligne gravée de l'étoile, un carré et le même carré tourné d'un huitième de tour ; et l'en-tête dit le titre entier.
TIENT = """()=>{const r=x=>x.getBoundingClientRect(),z=document.querySelector('.qs-tableau[data-r=ici]'),t=r(z),h=r(document.querySelector('.qs-haut')).bottom,b=r(document.querySelector('.qs-bord')).top,o=[];
 if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)o.push('la page défile');
 for(const e of z.querySelectorAll('.qs-parole,.qs-sens>*,h2,button,a')){const x=r(e);if(x.left<-1||x.right>innerWidth+1)o.push('« '+e.textContent.trim().slice(0,20)+' » sort de côté')}
 if(t.height<=b-h&&(t.top<h-1||t.bottom>b+1))o.push(`le vers va de ${t.top|0} à ${t.bottom|0}, la place de ${h|0} à ${b|0}`);if(t.top<h-1&&t.height>b-h)o.push('le début du vers est sous l’en-tête');
 const n=z.querySelector('.qs-badge b'),y=n?.parentElement;if(n?.offsetParent){const g=document.createRange();g.selectNodeContents(n);const l=r(g).width/r(y).width*22,f=parseFloat(getComputedStyle(n).fontSize)/y.offsetWidth*44;
  if(l>Math.max(11.4,16-f*.365))o.push(`le numéro ${n.textContent} mord sur l’étoile : ${l.toFixed(1)}`)}
 for(const e of document.querySelectorAll('.qs-haut :is(h1,p)'))if(e.scrollHeight>e.clientHeight+3||e.matches('h1')&&e.scrollWidth>e.clientWidth+1)o.push(`« ${e.textContent} » est coupé`);
 for(const e of document.querySelectorAll('.qs-haut *,.qs-bord *')){const x=r(e);if(x.width&&(x.left<-1||x.right>innerWidth+1||x.bottom>innerHeight+1||x.top<-1)&&!e.closest('svg'))o.push((e.className.baseVal??e.className)+' sort de l’écran')}
 return[...new Set(o)].slice(0,6)}"""
# Sous l'encoche, ou sous les barres de l'appareil : ni un mot, ni un bouton.
SOUS = """([h,d,b,g])=>[...new Set([...document.querySelectorAll('.qs-haut *,.qs-bord *,.qs-film:not(.qs-sorti) .qs-tableau[data-r=ici] :is(.qs-parole,.qs-sens>*)')].filter(e=>!e.parentElement.closest('svg,[hidden]')).flatMap(e=>{
 const r=e.getBoundingClientRect();return r.width&&r.height&&(r.left<g-1||r.right>innerWidth-d+1||r.top<h-1||r.bottom>innerHeight-b+1)?[(e.className.baseVal??e.className)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round)]:[]}))].slice(0,6)"""
# Sans un regard, ce que l'on entend de l'écran : un nom à chaque bouton, un seul vers à lire, et les voisins, qui ne sont là que pour l'œil, tus.
VOIX_HAUTE = """()=>{const o=[],vu=x=>x.offsetParent&&!x.closest('[aria-hidden=true]');
 for(const b of document.querySelectorAll('#qs-page :is(button,a,input)'))if(vu(b)&&!(b.getAttribute('aria-label')||b.textContent).trim())o.push('sans nom : '+b.outerHTML.slice(0,80));
 if([...document.querySelectorAll('.qs-tableau')].filter(vu).length!==1)o.push('plus d’un vers à lire');
 for(const s of document.querySelectorAll('#qs-page svg'))if(!s.closest('[aria-hidden=true]'))o.push('dessin lu : '+s.outerHTML.slice(0,60));
 for(const a of document.querySelectorAll('.qs-tableau .qs-ar'))if(a.lang!=='ar'||a.dir!=='rtl')o.push('arabe sans sa langue');
 return o.slice(0,6)}"""
# Ce que la page relit de ses mesures pendant qu'une touche fait son effet. Relire juste après avoir écrit oblige à tout recalculer sur-le-champ, et l'image suivante attend.
RELUES = """k=>{const lu=[],rendre=[],guette=(o,n)=>{const d=Object.getOwnPropertyDescriptor(o,n),dit=f=>function(...a){lu.push(n);return f.apply(this,a)};
 Object.defineProperty(o,n,d.get?{...d,get:dit(d.get)}:{...d,value:dit(d.value)});rendre.push(()=>Object.defineProperty(o,n,d))};
 for(const n of ['clientWidth','clientHeight','scrollHeight','getBoundingClientRect'])guette(Element.prototype,n);
 for(const n of ['offsetWidth','offsetHeight','offsetTop','offsetLeft'])guette(HTMLElement.prototype,n);guette(window,'getComputedStyle');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));for(const f of rendre)f();return lu}"""


class Main:
    """La page, et ce qu'une main y fait."""

    def __init__(self, browser, route, width, height, site, avant=''):
        self.page, self.erreurs, self.dehors = ouvrir(browser, route, width, height, site, avant)
        self.large, self.haut, self.site, self.navigateur = width, height, site, browser
        self.js, self.q = self.page.evaluate, self.page.locator('#qs-page')
        self.cdp, self.trous = self.page.context.new_cdp_session(self.page), []

    def geste(self, nom):
        return self.page.locator(f'#qs-page [data-qs="{nom}"]')

    def jusque(self, condition, delai=6000):
        patienter(self.page, condition, delai)

    def ici(self, k, delai=6000):
        """Attend que la scène montre ce vers (compté de zéro), ou « titre », ou « fin »."""
        self.jusque(f"{ICI_K}==='{k}'", delai)

    def passer(self, ms):
        self.page.wait_for_timeout(ms)

    def balayer(self, dy, dx=0, ms=130, tenir=False, de=None):
        """Un doigt qui glisse, au milieu de l'écran, ou parti d'ailleurs (de). tenir : il s'arrête avant de se lever, comme quand on se ravise."""
        x, y, n = *(de or (self.large * .4, self.haut * (.46 if dy < 0 else .3))), 7
        touche = lambda genre, points: self.cdp.send('Input.dispatchTouchEvent', {'type': genre, 'touchPoints': points})
        touche('touchStart', [{'x': x, 'y': y}])
        for i in range(1, n + 1):
            self.passer(ms / n)
            touche('touchMove', [{'x': x + dx * i / n, 'y': y + dy * i / n}])
        if tenir:
            for _ in range(4):
                self.passer(30)
                touche('touchMove', [{'x': x + dx, 'y': y + dy}])
        touche('touchEnd', [])

    def toucher(self, y=.4):
        self.page.touchscreen.tap(self.large * .4, self.haut * y)

    def ligne(self, part=None):
        """Un endroit de la ligne du temps : une part de sa longueur, ou là où se tient son bouton rond."""
        return self.js("""p=>{const c=document.querySelector('#qs-curseur'),r=c.getBoundingClientRect(),b=11*r.width/c.offsetWidth;return[r.left+b+(p??c.value/c.max)*(r.width-2*b),r.top+r.height/2]}""", part)

    def joue(self, oui=True):
        self.jusque(JOUE if oui else '!' + JOUE)

    def aller(self, suite):
        self.js('h=>{location.hash=h}', 'qasaid' + suite)

    def sans_coupure(self, ou):
        self.passer(350)
        trou = self.js(TROU)
        assert trou < SANS_COUPURE, (ou, f'la voix s’est tue {trou} ms', self.large)
        self.trous.append(trou)

    def regarder(self, ou, vue=None):
        """Un écran de la scène : lisible sur son dégradé, à portée du doigt, tenu dans l'écran, et compris de qui ne le voit pas.
        Si la voix récite, elle attend le temps des mesures : un vers qui change au milieu n'aurait plus de place à soi."""
        if vue:
            self.jusque(POSE)
            vue()
        jouait = self.js('!!' + JOUE)
        if jouait:
            self.js("document.querySelector('#qs-page [data-qs=lire]').click()")  # sur une machine lente, les commandes ont pu s'effacer pendant la photo
            self.joue(False)
        self.jusque(REPOS)
        assert not self.js(TIENT), (ou, self.large, self.js(TIENT))
        assert not self.js(VOIX_HAUTE), (ou, self.js(VOIX_HAUTE))
        self.contraste(ou)
        if jouait:
            self.eclaires(ou)
            self.geste('lire').click()
            self.joue()

    def contraste(self, ou):
        """Chaque mot de l'écran se détache de ce qu'il a vraiment derrière lui."""
        lisible(self.page, '#qs-page', (ou, self.large), '.qs-badge')
        textes = self.js(TEXTES)
        self.js(SANS_TEXTE, True)
        png = base64.b64encode(self.page.screenshot(scale='css')).decode()
        self.js(SANS_TEXTE, False)
        feuille = self.navigateur.new_page()  # la page livrée refuse les images venues d'ailleurs : on compte les points dans une feuille à part
        pales = feuille.evaluate(PALES, [png, textes, self.js('innerWidth')])
        feuille.close()
        assert textes and not pales, (ou, self.large, pales)

    def eclaires(self, ou):
        """Chaque mot se lit aussi quand c'est son tour, sur sa propre lueur : un sur deux à la fois, sans attendre que la voix passe par tous."""
        mots = "document.querySelectorAll('.qs-scene .qs-tableau[data-r=ici] .qs-parole')"
        avant = self.js(f'[...{mots}].map(x=>x.className)')
        for reste in (0, 1) if avant else ():
            self.js(f"r=>{mots}.forEach((x,i)=>{{x.classList.add('qs-lueur');x.classList.toggle('qs-vif',i%2===r)}})", reste)
            self.jusque(REPOS)
            self.contraste(ou + ', les mots éclairés')
        self.js(f'l=>{mots}.forEach((x,i)=>x.className=l[i])', avant)

    def relues(self, touche):
        """Cette touche fait son effet sans que la page relise rien : ce qu'elle montre était prêt."""
        self.jusque(POSE)
        lues = self.js(RELUES, touche)
        assert not lues, (touche, self.large, lues)

    def encoche(self, haut=0, droite=0, bas=0, gauche=0):
        """Un appareil à encoche : ce qu'elle et les barres prennent de chaque côté. Rend faux, et le dit, si ce navigateur ne sait pas le simuler."""
        l = {'top': haut, 'right': droite, 'bottom': bas, 'left': gauche}
        try:
            self.cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {**l, **{k + 'Max': v for k, v in l.items()}}})
        except Exception as e:
            print('(ce navigateur ne sait pas simuler une encoche : non vérifiée)', str(e).splitlines()[0][:120], flush=True)
            return False
        self.passer(120)
        self.jusque(POSE)
        return True

    def dessous(self, haut=0, droite=0, bas=0, gauche=0):
        return self.js(SOUS, [haut, droite, bas, gauche])

    def finir(self):
        assert not self.js('window.__refus||[]') and not self.erreurs, (self.js('window.__refus'), self.erreurs)
        assert not self.dehors, self.dehors
        self.page.unroute_all(behavior='ignoreErrors')
        self.page.close()


def lumiere_juste(mots, vers, fiche, voix, ou):
    """Les mots d'un vers s'allument dans l'ordre, sans jamais s'éteindre, et la seconde moitié commence quand la voix la commence : le seul instant repéré à l'intérieur d'un vers."""
    v = next(v for v in fiche['voix'] if v['id'] == voix)
    debut = next(m[0] for m in v['morceaux'] if m[3] == vers)
    attaque, moitie = (next(t for t, w, k in v['reperes'] if w == vers and k == n) - debut for n in (1, 2))
    l = [(t, n, vif) for t, k, n, vif, _ in mots if k == vers]
    l = l[max((i for i in range(1, len(l)) if l[i][0] < l[i - 1][0]), default=0):]  # réécouté : depuis que le son est reparti
    total, un = (len(' '.join(fiche['vers'][vers][:n]).split()) for n in (2, 1))
    assert l and l[0][1] == 0, (ou, 'un vers commence éteint', l[:3])
    assert [n for _, n, _ in l] == sorted(n for _, n, _ in l), (ou, 'un mot s’est éteint', l)
    assert {vif for *_, vif in l if vif >= 0} == set(range(total)), (ou, 'chaque mot se dit à son tour', l)
    t0 = l[0][0]
    premier, second = (next(t for t, _, vif in l if vif == n) - t0 for n in (0, un))
    assert abs(premier - attaque) < 170 and abs(second - moitie) < 170, (ou, 'allumés trop tôt ou trop tard', premier - attaque, second - moitie)
    # Entre deux repères, le temps se partage : au milieu d'une moitié, on n'est ni au premier mot ni au dernier.
    milieu = [vif for t, _, vif in l if t - t0 < (attaque + moitie) / 2][-1]
    assert 0 < milieu < un, (ou, 'au milieu de la première moitié', milieu, un)


def check_immersive(browser, route, entry, width, height, capture):
    """Du texte à la scène et retour, sans que la voix s'arrête ; la lumière qui suit les mots, la fin, et la partie suivante d'un recueil."""
    site = Site(True)
    m = Main(browser, route, width, height, site, VEILLE)
    page, js, q, geste, jusque, ici = m.page, m.js, m.q, m.geste, m.jusque, m.ici
    vue = lambda n: capture(page, f'Scene-{n}-{width}')
    barque = site.fiches[BARQUE]

    # ---- Les mots s'allument, dans la carte du texte puis dans la scène ----
    page.goto(entry + f'#qasaid/{BARQUE}/2')
    expect(q.locator('.qs-vers')).to_have_count(4)
    js(LUMIERE)
    geste('lire').click()
    jusque("document.querySelector('.qs-actif')?.id==='qs-v3'", 9000)

    def bien_vu(vers, encore):
        """La machine a-t-elle montré toutes les images de ce vers ? Sinon on le réécoute, quatre fois plus lentement, trois fois au plus ; ensuite, il est jugé tel qu'on l'a vu."""
        vite = 1
        for _ in range(3):
            if js(f'__gels[{vers}]') * vite < 150:
                break
            vite = .25
            js(f'__vite({vite})')
            js(LUMIERE)
            encore()
        js('__vite(1)')

    def relire():
        q.locator('#qs-v2 .qs-touche').click()
        jusque("document.querySelector('.qs-actif')?.id==='qs-v2'")
        jusque("document.querySelector('.qs-actif')?.id==='qs-v3'", 40000)

    bien_vu(1, relire)
    lumiere_juste(js('__mots'), 1, barque, 'voix-c', 'texte')
    avant = js('history.length')
    js(MONTRE)
    q.locator('.qs-ouvre').click()
    ici(2)
    m.sans_coupure('du texte à la scène')
    expect(q.locator('#qs-dit')).to_contain_text('Glisse : vers suivant')  # la première fois, la scène dit ses gestes
    assert js('location.hash') == f'#qasaid/{BARQUE}/scene' and js('history.length') == avant + 1
    expect(q.locator('#qs-ou')).to_have_text('Vers 3 / 4')
    expect(page.locator('#qs-mini')).to_be_hidden()
    # ---- Une image après l'autre, la page n'est touchée que quand un mot change : ni mise en page, ni texte refait ----
    ici(3, 9000)
    m.passer(900)
    compte = lambda: {x['name']: x['value'] for x in m.cdp.send('Performance.getMetrics')['metrics']}
    m.cdp.send('Performance.enable')
    # Dans les commandes, l'heure se corrige en place : un texte remplacé ferait recalculer l'allure de toute la page.
    js("""()=>{window.__deja=__mots.length;window.__touches=[];const o=new MutationObserver(l=>__touches.push(l.map(x=>x.type+' '+(x.attributeName||'')+(x.type==='childList'?x.target.id||x.target.className:''))));
     o.observe(document.querySelector('.qs-toile'),{subtree:true,childList:true,characterData:true,attributes:true});o.observe(document.querySelector('.qs-bord'),{subtree:true,childList:true})}""")
    n, heure = compte()['LayoutCount'], js('performance.now()')
    m.passer(1300)
    (touches, passes, duree), faits = js('[__touches,__mots.length-__deja,performance.now()]'), compte()['LayoutCount'] - n
    # Une fois par mot, et rien entre deux. Relevés d'un seul coup : un mot qui change à cet instant même peut n'être pas encore noté.
    assert all(t.startswith('attributes') for l in touches for t in l) and len(touches) <= passes + 1, (passes, touches)
    assert faits <= 3 + (duree - heure) / 250, ('mises en page pendant l’écoute', faits, duree - heure)  # l'heure, quatre fois par seconde
    # Sans qu'on y touche, les commandes s'effacent ; la voix continue, et l'écran reste allumé.
    jusque("document.querySelector('#qs-page').matches('.qs-efface')", 7000)
    assert js('window.__veille') is True
    ici('fin', 9000)

    def revoir():
        page.keyboard.press('ArrowUp')
        ici(3)
        geste('lire').click()
        m.joue()
        ici('fin', 40000)

    bien_vu(3, revoir)
    lumiere_juste(js('__mots'), 3, barque, 'voix-c', 'scène')

    # ---- La fin : la qaṣîda est seule, rien ne s'enchaîne ----
    m.joue(False)
    expect(q.locator('.qs-tableau[data-r=ici]')).to_contain_text('Fin de la qaṣîda')
    expect(geste('marquer')).to_be_disabled()
    m.regarder('fin', lambda: vue('fin'))
    assert js('window.__veille') is False
    m.balayer(180)
    ici(3)
    m.passer(200)
    m.joue(False)  # revenir voir le dernier vers ne le relance pas
    m.balayer(-180)
    ici('fin')
    geste('recommencer').click()
    ici(0)
    m.joue()

    # ---- Retour : le texte, au vers que l'on entend, et la voix n'a pas cessé ----
    m.balayer(-180)
    ici(1)
    m.passer(300)
    js(MONTRE)
    page.go_back()
    jusque("document.querySelector('.qs-lecture .qs-actif')?.id==='qs-v2'")
    m.sans_coupure('de la scène au texte')
    assert js('location.hash') == f'#qasaid/{BARQUE}' and js('history.length') == avant + 1
    trous = m.trous
    m.finir()

    # ---- Dans un recueil, la fin d'une partie n'est pas une fin : la suivante monte, et se dit ----
    site = Site(True)
    site.etendre(0)
    m = Main(browser, route, width, height, site)
    m.page.goto(entry + f'#qasaid/{BARQUE}/scene')
    m.ici(0)
    m.geste('lire').click()
    m.joue()
    m.js("()=>{const c=document.querySelector('#qs-curseur');c.value=c.max-900;for(const n of ['input','change'])c.dispatchEvent(new Event(n,{bubbles:true}))}")
    m.jusque(f"location.hash==='#qasaid/{JARDIN}/scene'", 9000)
    m.joue()
    m.ici('0', 9000)
    expect(m.q.locator('h1')).to_have_text('Le jardin au matin')
    m.page.go_back()  # une seule scène dans l'historique : la partie d'après a pris la place de la première
    m.jusque("!document.querySelector('.qs-scene')")
    m.finir()
    return trous


def check_gestes(browser, route, entry, width, height, capture):
    """Tout ce que l'on fait dans la scène : du doigt, de la molette, au clavier, et par les boutons."""
    m = Main(browser, route, width, height, Site(True))
    page, js, q, geste, jusque, ici = m.page, m.js, m.q, m.geste, m.jusque, m.ici
    vue = lambda n: capture(page, f'Scene-{n}-{width}')
    k = lambda: js(ICI_K)

    # On y arrive tout droit : la scène s'ouvre au vers où l'on en était, sans rien lancer.
    page.goto(entry + f'#qasaid/{JARDIN}/3')
    expect(q.locator('.qs-vers')).to_have_count(8)
    geste('lire').click()
    m.joue()
    geste('lire').click()
    m.joue(False)
    js("h=>{location.hash=h}", f'qasaid/{JARDIN}/scene')
    page.reload()
    ici(2)
    assert not js(JOUE), 'rien ne se dit sans qu’on le demande'
    m.regarder('en pause', lambda: vue('pause'))

    # ---- Le doigt ----
    m.toucher()
    m.joue()
    js('__vite(.25)')  # un vers dure le temps de ces essais, si lente que soit la machine
    m.balayer(-170)
    ici(3)
    m.joue()  # vers le haut : le vers suivant, qui part aussitôt
    m.balayer(170)
    ici(2)
    m.balayer(170)
    ici(1)
    m.balayer(-38, tenir=True)  # trop court : le vers revient à sa place
    m.passer(500)
    m.balayer(-30, dx=180)  # de côté : rien
    m.passer(300)
    assert k() == '1' and js(JOUE), k()
    m.toucher()
    m.joue(False)
    js('__vite(1)')
    # ---- Le clavier et la molette ----
    page.keyboard.press('ArrowDown')
    ici(2)
    page.keyboard.press('PageUp')
    ici(1)
    m.relues('ArrowDown')
    ici(2)
    m.relues('ArrowUp')
    ici(1)
    page.keyboard.press(' ')
    m.joue()
    page.mouse.move(width * .4, height * .4)
    page.mouse.wheel(0, 120)
    ici(2)
    page.keyboard.press(' ')
    m.joue(False)

    # ---- Les boutons : aller et venir, marquer, partager, répéter, changer de voix, la minuterie ----
    geste('pas:1').click()
    ici(3)
    geste('pas:-1').click()
    ici(2)
    geste('marquer').click()
    expect(geste('marquer')).to_have_attribute('aria-pressed', 'true')
    expect(geste('marquer')).to_contain_text('Marqué')
    assert js(f"JSON.parse(localStorage['turath.qasaid.1']).q['{JARDIN}'].marques") == [2]
    geste('partager').click()
    expect(page.locator('dialog[open]')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('dialog[open]')).to_have_count(0)
    for dit in ('×3', '×5', '×1'):
        geste('fois').click()
        expect(geste('fois')).to_contain_text(dit)
    geste('nuit').click()
    page.locator('dialog.qs-feuille [data-qs="minuterie:30"]').click()
    expect(geste('nuit')).to_contain_text('30 min')
    geste('nuit').click()
    page.locator('dialog.qs-feuille [data-qs="minuterie:0"]').click()
    expect(geste('nuit')).to_contain_text('Minuterie')
    style = 'kurel' if geste('bascule:kurel').count() else 'rajass'
    geste('bascule:' + style).click()
    expect(geste('bascule:' + ('rajass' if style == 'kurel' else 'kurel'))).to_be_visible()
    ici(2)
    geste('lire').click()
    m.joue()
    jusque("document.querySelector('.qs-tableau[data-r=ici] .qs-lueur')")
    # ---- La ligne du temps se déplace au doigt ----
    js("""()=>{const c=document.querySelector('#qs-curseur');c.value=c.max*.4;for(const n of ['input','change'])c.dispatchEvent(new Event(n,{bubbles:true}))}""")
    jusque(f'+{ICI_K}===3')
    m.joue()
    for theme in ('emerald', 'lapis'):
        poser_theme(page, theme)
        m.passer(120)
        m.regarder('en écoute, ' + theme, lambda: vue('ecoute-' + theme))
    # Les commandes effacées reviennent au toucher, là où elles se cachent : la voix ne s'arrête pas, et aucune ne part avec ce toucher, pas même celle qui reparaît sous le doigt.
    commandes = js("""[...document.querySelectorAll('.qs-haut :is(a,button),.qs-bord :is(button:not([disabled],[hidden]),.qs-fine)')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return[b.dataset.qs||b.className,r.left+r.width*(b.matches('.qs-fine')?.8:.5),r.top+r.height/2]})""")
    assert len(commandes) >= 10, commandes
    efface = "document.querySelector('#qs-page').matches('.qs-efface')"
    tout = "[location.hash,document.querySelector('.qs-deux .qs-ici,#qs-qui')?.outerHTML,document.querySelectorAll('dialog[open]').length,[...document.querySelectorAll('.qs-bord [aria-pressed]')].map(b=>b.getAttribute('aria-pressed')).join(),localStorage['turath.qasaid.1'].replace(/\"i\":\\d+|\"loin\":\\d+|\"vers\":\\d+|\"t\":\\d+/g,'')].join('|')"
    js('__vite(.0625)')  # le temps de les toucher toutes, la voix n'avance presque pas
    # Presque : d'une moitié de vers à l'autre, la page note aussitôt où elle en est. Avant chaque toucher, la voix repart donc du début du vers 4 : à cette vitesse, rien ne change avant vingt secondes.
    voix = js(f"JSON.parse(localStorage['turath.qasaid.1']).q['{JARDIN}'].voix")
    debut = next(t for v in m.site.fiches[JARDIN]['voix'] if v['id'] == voix for t, w, n in v['reperes'] if (w, n) == (3, 1))

    def repartir():
        js("""t=>{const c=document.querySelector('#qs-curseur');c.value=t;for(const n of ['input','change'])c.dispatchEvent(new Event(n,{bubbles:true}))}""", debut + 150)
        ici(3)
        m.joue()

    quart = (360, 393, 800, 1280).index(width)  # chacune prend quatre secondes à s'effacer : les quatre tailles se les partagent, sauf les deux qui comptent le plus
    for nom, x, y in [c for i, c in enumerate(commandes) if i % 4 == quart or c[0] in ('lire', 'qs-fine')]:
        repartir()
        jusque(efface, 9000)
        m.passer(520)  # le temps que leur fondu s'achève
        avant, vers, heure = js(tout), k(), js('__sons.at(-1).currentTime')
        page.touchscreen.tap(x, y)
        jusque('!' + efface)
        m.passer(160)
        assert js(JOUE) and js(tout) == avant and k() == vers and 0 <= js('__sons.at(-1).currentTime') - heure < 1, ('une commande est partie avec le toucher qui la ramenait', nom, width, vers, k(), avant, js(tout))
    # ---- Un balayage parti de la ligne du temps reste un balayage ; un toucher bref y mène ; son bouton rond se tire ----
    repartir()
    vers = 3
    eveillees = lambda: page.keyboard.press('Shift')  # les commandes sont là, et pour quatre secondes encore : une machine chargée n'y change rien
    eveillees()
    m.balayer(-170, de=m.ligne(.15 if js("(c=>c.value/c.max>.5)(document.querySelector('#qs-curseur'))") else .85))  # loin du bouton rond
    ici(vers + 1)
    m.balayer(170, de=(m.ligne(.3)[0], m.haut * .5))
    ici(vers)
    eveillees()
    page.touchscreen.tap(*m.ligne(.78))
    jusque("Math.abs(document.querySelector('#qs-curseur').value/document.querySelector('#qs-curseur').max-.78)<.03")
    m.joue()
    eveillees()
    x, y = m.ligne()
    # Tiré lentement, plus longtemps que ne restent les commandes : elles ne s'effacent pas sous le doigt.
    loin = m.ligne(.2)[0] - x
    touche = lambda genre, points: m.cdp.send('Input.dispatchTouchEvent', {'type': genre, 'touchPoints': points})
    touche('touchStart', [{'x': x, 'y': y}])
    for i in range(1, 21):
        touche('touchMove', [{'x': x + loin * i / 20, 'y': y}])
        m.passer(240)
        assert not js(efface), ('les commandes s’effacent sous le doigt', width, i)
    touche('touchEnd', [])
    jusque("Math.abs(document.querySelector('#qs-curseur').value/document.querySelector('#qs-curseur').max-.2)<.06")
    m.joue()
    js('__vite(1)')
    page.keyboard.press('Escape')
    jusque("document.querySelector('.qs-lecture .qs-actif')")
    m.joue()
    m.finir()


CENT = 150  # combien de vers précèdent alors ceux que la voix dit


def longueurs(site):
    """Des vers de toutes les tailles, faits de ceux du jeu d'essai : deux moitiés de soixante signes, deux mots en tout, une seule moitié, et une langue de plus.
    Cent cinquante autres viennent avant, que la voix ne dit pas : c'est le numéro 151 que la scène montre d'abord. Et la voix a un long nom."""
    f = site.fiches[JARDIN]
    v = f['vers']
    a, b = v[0], v[1]
    v[0] = [' '.join(a[:2]), ' '.join(b[:2]), f'{a[2]}, {b[2]}', f'{a[3]} {b[3]}', f'{a[3]} {b[3]}']
    v[1] = [v[2][0].split()[0], v[2][1].split()[0], 'Wa r-rîḥu, wa n-naḥlu', 'Et le vent, et les abeilles.']
    v[2] = [' '.join(a[:2]), '', a[2], a[3]]
    f['vers'] = [v[3 + k % 5][:4] for k in range(CENT)] + v
    f['parties'] = [[k + CENT * (k > 0), nom] for k, nom in f.get('parties', [])]
    for x in f['voix']:
        x['reperes'] = [[t, w + CENT * (w >= 0), k] for t, w, k in x['reperes']]
        x['morceaux'] = [[*y[:3], y[3] + CENT * (y[3] >= 0), y[4]] for y in x['morceaux']]
        x['nom'] += ' des jardiniers du fleuve'

    def change(catalogue):
        ligne = next(x for x in catalogue['qasaid'] if x['id'] == JARDIN)
        ligne['vers'] = len(f['vers'])
        for x, y in zip(ligne['voix'], f['voix']):
            x['nom'] = y['nom']
        site.fichiers.pop(ligne['fiche']['fichier'])
        site.annoncer(ligne)
    site.republier(change)


def check_mesures(browser, route, entry, width, height, capture):
    """Un vers très long, très court, sans seconde moitié : chacun tient, grand et entier, l'écran debout, couché, puis agrandi."""
    site = Site(True)
    longueurs(site)
    m = Main(browser, route, width, height, site)
    page, js, ici = m.page, m.js, m.ici
    lettres = "[...document.querySelectorAll('.qs-tableau[data-r=ici] .qs-ar')].map(x=>x.getBoundingClientRect().height&&parseFloat(getComputedStyle(x).fontSize)*(p=>p.getBoundingClientRect().width/p.offsetWidth)(document.querySelector('#qs-page')))[0]"

    def parcourir(ou):
        for k in range(3):
            if k:
                page.keyboard.press('ArrowDown')
            ici(CENT + k)
            m.jusque(REPOS)
            m.passer(60)
            m.jusque(REPOS)
            assert not js(TIENT), (ou, width, k, js(TIENT))
            assert js(lettres) >= 20, (ou, width, k, 'arabe trop petit', js(lettres))
        for _ in range(2):
            page.keyboard.press('ArrowUp')
        ici(CENT)
        m.passer(60)
        m.jusque(REPOS)

    page.goto(entry + f'#qasaid/{JARDIN}/scene')
    ici('titre')  # cette voix commence par une introduction : la page d'ouverture, puis le premier vers
    m.jusque(REPOS)
    assert not js(TIENT), ('ouverture', width, js(TIENT))
    page.keyboard.press('ArrowDown')
    ici(CENT)
    expect(m.q.locator('#qs-ou')).to_have_text(f'Vers {CENT + 1} / {CENT + 8}')
    parcourir('debout')
    capture(page, f'Scene-long-{width}')
    # L'appareil tourne pendant que la scène est ouverte : tout se remesure, sans y revenir.
    page.set_viewport_size({'width': height, 'height': width} if width < 700 else {'width': width, 'height': height // 2 + 40})
    m.passer(300)
    parcourir('couché')
    capture(page, f'Scene-couche-{width}')
    # Une encoche à gauche, une barre en bas, puis l'écran relevé, l'encoche en haut : le vers et les boutons se tiennent entre elles.
    for marges in ({'droite': 47, 'bas': 21, 'gauche': 47}, {'haut': 59, 'bas': 34}) if width == 360 else ():
        if 'haut' in marges:
            page.set_viewport_size({'width': width, 'height': height})
        if not m.encoche(**marges):
            break
        for k in range(3):
            assert not js(TIENT) and not m.dessous(**marges), ('encoche', width, marges, k, js(TIENT), m.dessous(**marges))
            page.keyboard.press('ArrowDown' if k < 2 else 'PageUp')
            m.jusque(f'{ICI_K}!=={str(CENT + k)!r}')
            m.jusque(REPOS)
        page.keyboard.press('ArrowUp')
        ici(CENT)
        m.jusque(REPOS)
        m.encoche()
    page.set_viewport_size({'width': width, 'height': height})
    for zoom in (1.3, 1.5):
        js('z=>localStorage.setItem("turath.affichage.1",JSON.stringify({zoom:z}))', zoom)
        page.reload()
        ici(CENT)
        m.passer(200)
        parcourir(f'agrandi {zoom}')
    lisible(page, '#qs-page', ('agrandi', width), '.qs-badge')
    capture(page, f'Scene-agrandie-{width}')
    js("localStorage.removeItem('turath.affichage.1')")

    # ---- Moins de mouvement : les mots s'allument toujours, tout le reste est posé, et les commandes restent ----
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    ici(CENT)
    m.geste('lire').click()
    m.joue()
    js('__vite(.25)')
    page.keyboard.press('ArrowDown')
    ici(CENT + 1)
    page.keyboard.press('ArrowDown')
    ici(CENT + 2)
    js('__vite(1)')
    m.jusque("document.querySelectorAll('.qs-tableau[data-r=ici] .qs-lueur').length>2", 9000)
    bougent = js("document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getKeyframes().some(k=>k.transform||k.translate||k.rotate||k.scale)).map(a=>a.effect.target.className)")
    assert not bougent, ('moins de mouvement', bougent)
    ici(CENT + 3, 9000)
    m.passer(700)
    assert not js("document.querySelector('#qs-page').matches('.qs-efface')"), 'les commandes restent'
    m.finir()


OU_FIL = "[document.querySelector('#qs-fil-qui h2')?.textContent||'',document.querySelector('#qs-ou')?.textContent||''].join(' · ')"


class Fil(Main):
    """La même main, dans Le Fil."""

    def passage(self):
        """La qaṣîda, sa voix, et de quel vers à quel vers va le passage montré (comptés de zéro)."""
        self.jusque("/^Vers/.test(document.querySelector('#qs-ou')?.textContent||'')")
        titre, ou, voix = self.js("['#qs-fil-qui h2','#qs-ou','.qs-fil-voix'].map(x=>document.querySelector(x).textContent)")
        q = next(q for q, f in self.site.fiches.items() if f['titre'] == titre)
        a, b, n = (int(x) for x in re.fullmatch(r'Vers (\d+)(?: à (\d+))? / (\d+)', ou).groups(default='0'))
        assert n == len(self.site.fiches[q]['vers']) and self.js("document.querySelectorAll('#qs-segs i').length") == max(b, a) - a + 1, (ou, q)
        return q, next(v['id'] for v in self.site.fiches[q]['voix'] if voix.endswith(v['nom'])), a - 1, max(a, b) - 1

    def change(self, geste=None, delai=6000):
        """Fait ce geste, ou rien, et attend un autre passage ; rend ce qu'il est."""
        avant = self.js(OU_FIL)
        if geste:
            geste()
        self.jusque(f'{OU_FIL}!=={avant!r}', delai)
        return self.passage()

    def suivant(self, dy=-190):
        """D'un balayage : le passage d'après, ou celui d'avant."""
        return self.change(lambda: self.balayer(dy))

    def calme(self):
        """Attend que la page n'ait plus rien à demander ; rend les demandes de son faites jusque-là."""
        n = -1
        while n != len(self.site.demandes):
            n = len(self.site.demandes)
            self.passer(600)
        return list(self.site.voix())

    def deja_la(self, q, voix, vers, demandes):
        """Ce vers avait-il été demandé au site des voix, dans ces demandes ?"""
        fichier, l = self.site.morceaux(q, voix)
        a, b = next((a, b) for a, b, v, _ in l if v == vers)
        return any(n == fichier and p and p[0] <= a and b <= p[1] for n, p in demandes)


def check_fil(browser, route, entry, width, height, capture):
    """Le Fil : l'entrée, les passages qui s'enchaînent, ce que l'on en fait, et la qaṣîda entière sans que la voix s'arrête."""
    site = Site(True)
    m = Fil(browser, route, width, height, site, GRAINE + ALEAS)
    page, js, q, geste, jusque = m.page, m.js, m.q, m.geste, m.jusque
    vue = lambda n: capture(page, f'Fil-{n}-{width}')
    annonce = "document.querySelector('#qs-annonce').textContent"
    place = f"(q=>JSON.stringify([q.i,q.vers,q.loin,q.voix]))(JSON.parse(localStorage['turath.qasaid.1']).q['{JARDIN}'])"

    # On suivait une qaṣîda, jusqu'à son vers 6 : rien de ce que dira le Fil ne doit déplacer cette place.
    page.goto(entry + f'#qasaid/{JARDIN}/6')
    expect(q.locator('.qs-vers')).to_have_count(8)
    geste('lire').click()
    m.joue()
    geste('lire').click()
    m.joue(False)
    m.aller('')
    porte, reprise = q.locator('.qs-porte'), q.locator('.qs-une-ou')
    expect(porte).to_contain_text('Le Fil')
    expect(reprise).to_have_text('Vers 6 / 8 · Reprendre')
    suivie = js(place)
    # L'entrée est en haut, et la carte de reprise reste à l'écran, avec son bouton.
    bas = js("Math.min(innerHeight,...[...document.querySelectorAll('nav')].map(n=>n.getBoundingClientRect()).filter(r=>r.top>innerHeight/2&&r.height).map(r=>r.top))")
    e, b = porte.bounding_box(), q.locator('.qs-une .qs-or').bounding_box()
    assert e['y'] + e['height'] < b['y'] and b['y'] + b['height'] <= bas and min(e['width'], e['height']) >= 44, ('entrée', width, e, b, bas)
    lisible(page, '#qs-page', ('accueil avec Le Fil', width))
    vue('entree')

    # ---- On entre : la voix part, et la suite se prépare avant qu'on la demande ----
    pas = js('history.length')
    porte.click()
    jusque("location.hash==='#qasaid/fil'")
    m.joue()
    jusque("document.querySelector('.qs-tableau[data-r=ici] .qs-lueur')", 9000)
    assert js('history.length') == pas + 1
    expect(q.locator('#qs-dit')).to_contain_text('Glisse vers le haut')
    suite = [m.passage()]
    vue('passage')
    for _ in range(4):
        jusque("document.querySelectorAll('.qs-film').length===2", 9000)  # le suivant est là, prêt à monter
        avant = m.calme()
        # Sous le dernier vers du passage, son titre et son maître s'annoncent, sans se dire au lecteur d'écran.
        js('__vite(3)')
        jusque(f"+{ICI_K}==={suite[-1][3]}", 12000)
        js('__vite(.0625)')
        jusque(POSE)
        # La toute première fois, le geste à faire a pris cette place.
        annonce_suite = js("(x=>x&&[x.dataset.k,x.textContent,x.getAttribute('aria-hidden'),+getComputedStyle(x).opacity,document.querySelector('.qs-bord').getBoundingClientRect().top-x.getBoundingClientRect().bottom])(document.querySelector('.qs-tableau[data-r=apres]'))")
        js('__vite(1)')
        suite.append(m.suivant())
        titre = site.fiches[suite[-1][0]]['titre']
        assert annonce_suite and annonce_suite[0] == 'ensuite:' + suite[-1][0] and titre in annonce_suite[1] and annonce_suite[2] == 'true', (suite, annonce_suite)
        # Une fois le geste appris, elle se voit entière au-dessus du bandeau, ou pas du tout s'il n'y a pas la place ; aux deux tailles debout les plus courantes, il y a la place.
        assert annonce_suite[3] == (.75 if len(suite) > 2 and annonce_suite[4] > 32 else 0) and (annonce_suite[4] > 32 or width not in (393, 800)), (width, len(suite), annonce_suite)
        m.joue()
        dite, voix, a, _ = suite[-1]
        assert m.deja_la(dite, voix, a, avant), ('le passage suivant n’était pas prêt', suite[-1])
        assert dite != suite[-2][0], ('deux fois de suite la même qaṣîda', suite)
    assert len({x for x in suite if x[0] == JARDIN}) == 2, ('un passage déjà entendu avant celui qui ne l’était pas', suite)
    assert site.fiches[suite[-1][0]]['titre'] in js(annonce) and 'Vers' in js(annonce), js(annonce)
    expect(q.locator('#qs-dit')).to_be_empty()  # le geste est appris
    assert m.suivant(190) == suite[-2], 'vers le bas, le passage d’avant'
    m.joue()
    assert m.suivant() == suite[-1]

    # ---- Il avance tout seul, après une respiration, et rien ne parle par-dessus la récitation ; en pause, il attend ----
    m.joue()
    seul = m.change(lambda: js('__vite(5)'), delai=9000)
    assert seul[0] != suite[-1][0] and js(annonce) == '', (seul, js(annonce))
    m.joue()
    js('__vite(1)')
    # Un doigt posé retient la page : le passage suivant attend qu'il se lève, et un balayage n'en saute pas un.
    m.joue()
    js("()=>{const a=__sons.at(-1);window.__finie=false;a.addEventListener('ended',()=>{window.__finie=true},{once:true});window.__souffle=2500}")  # le temps d'y poser le doigt, si lente que soit la machine
    js('__vite(5)')
    jusque('window.__finie', 12000)
    touche = lambda genre, points: m.cdp.send('Input.dispatchTouchEvent', {'type': genre, 'touchPoints': points})
    touche('touchStart', [{'x': width * .4, 'y': height * .4}])
    js('__vite(1)')
    m.passer(3100)
    assert m.passage() == seul, ('le Fil a avancé sous le doigt', seul, m.passage())
    seul = m.change(lambda: touche('touchEnd', []), delai=4000)
    js('()=>{window.__souffle=0}')
    m.joue()  # posé si longtemps, il ne compte pas pour un toucher : rien n'est mis en pause
    # En pause, l'or passe au bouton qui fait écouter.
    dore = "(b=>getComputedStyle(b).backgroundImage.includes('gradient'))"
    assert not js(f"{dore}(document.querySelector('.qs-bord .qs-lire>i'))") and js(f"{dore}(document.querySelector('.qs-bord .qs-or'))")
    m.toucher()
    m.joue(False)
    assert js(f"{dore}(document.querySelector('.qs-bord .qs-lire>i'))") and not js(f"{dore}(document.querySelector('.qs-bord .qs-or'))")
    m.passer(1500)
    assert m.passage() == seul
    page.keyboard.press(' ')
    m.joue()

    # ---- Ce que l'on fait du passage : le garder, marquer son vers, le partager, changer de voix ----
    while (p := m.passage())[0] != JARDIN or p[3] == 7:  # le premier passage du jardin : la qaṣîda continue après lui
        m.suivant()
    m.joue()
    js('__vite(.125)')  # tout ce qui suit se fait sur ce passage : il dure le temps qu'il faut, si lente que soit la machine
    choisi = m.passage()
    retenu = f"JSON.parse(localStorage['turath.qasaid.1']).q['{JARDIN}']"
    geste('garder').click()
    expect(geste('garder')).to_have_attribute('aria-pressed', 'true')
    geste('marquer').click()
    expect(geste('marquer')).to_have_attribute('aria-pressed', 'true')
    assert js(f'{retenu}.garde') and js(f'{retenu}.marques').pop() in range(choisi[2], choisi[3] + 1)
    geste('partager').click()
    expect(page.locator('dialog[open]')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('dialog[open]')).to_have_count(0)
    vers, style = js(ICI_K), next(v['style'] for v in site.fiches[JARDIN]['voix'] if v['id'] == choisi[1])
    geste('bascule:' + ('rajass' if style == 'kurel' else 'kurel')).click()
    expect(geste('bascule:' + style)).to_be_visible()
    m.joue()
    autre = m.passage()
    # Son nom est à l'écran : rien ne se pose sur le vers pour le redire, et le lecteur d'écran l'entend.
    nom = next(v['nom'] for v in site.fiches[JARDIN]['voix'] if v['id'] == autre[1])
    assert nom in js(annonce) and nom not in js("document.querySelector('#status').textContent"), (nom, js(annonce))
    assert js(ICI_K) == vers and autre[0] == JARDIN and autre[1] != choisi[1] and autre[2] <= int(vers) <= autre[3], (choisi, autre)
    # ---- L'écran verrouillé, et la minuterie, qui continue d'un passage à l'autre ----
    dire = lambda c: js('c=>TurathQasaid.dire(c)', c)
    dire('pause')
    m.joue(False)
    dire('lire')
    m.joue()
    geste('reglages').click()
    page.locator('dialog.qs-feuille [data-qs="minuterie:30"]').click()
    page.keyboard.press('Escape')
    expect(q.locator('#qs-dit')).to_contain_text('arrêt dans 30 min', ignore_case=True)
    suivi = m.change(lambda: dire('apres'))
    m.joue()
    expect(q.locator('#qs-dit')).to_contain_text('arrêt dans 30 min', ignore_case=True)
    assert m.change(lambda: dire('avant'))[0] == JARDIN and suivi[0] != JARDIN
    m.joue()
    for theme in ('emerald', 'lapis'):
        poser_theme(page, theme)
        m.passer(120)
        m.regarder('Le Fil, ' + theme, lambda: vue(theme))
    # L'appareil tourne pendant que l'on écoute, puis revient : le même vers, à sa nouvelle taille.
    page.set_viewport_size({'width': height, 'height': width} if width < 700 else {'width': width, 'height': height // 2 + 40})
    m.passer(300)
    m.regarder('Le Fil, couché', lambda: vue('couche'))
    marges = {'droite': 47, 'bas': 21, 'gauche': 47}
    if width < 700 and m.encoche(**marges):
        assert not js(TIENT) and not m.dessous(**marges), ('Le Fil, encoche', width, js(TIENT), m.dessous(**marges))
        # Faute de place, le nom de la voix peut se couper ; le titre et le maître, non.
        coupes = js("[...document.querySelectorAll('.qs-fil-qui :is(h2,p:not(.qs-fil-voix))')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)")
        assert not coupes and js("document.querySelector('.qs-fil-voix').clientWidth") > 90, ('Le Fil, encoche', width, 'noms coupés', coupes)
        m.encoche()
    page.set_viewport_size({'width': width, 'height': height})
    m.passer(300)
    m.jusque(POSE)
    assert not js(TIENT) and m.passage() == autre, ('Le Fil, relevé', width, js(TIENT))

    # ---- À l'accueil, le petit lecteur garde le passage, et « Reprendre » n'a pas bougé ----
    js('__vite(1)')  # un silence se mesure à la vitesse normale : le temps qui passe, moins le son qui avance
    js(MONTRE)
    page.go_back()
    expect(page.locator('#qs-mini')).to_contain_text('Le Fil')
    m.sans_coupure('du Fil à l’accueil')
    expect(reprise).to_have_text('Vers 6 / 8 · Reprendre')
    assert js(place) == suivie, ('la place suivie a bougé', suivie, js(place))
    vue('petit-lecteur')
    js(MONTRE)
    page.locator('#qs-mini a').click()
    jusque("document.querySelector('.qs-filant .qs-tableau[data-r=ici] .qs-lueur')")
    m.sans_coupure('de l’accueil au Fil')
    assert m.passage() == autre

    # ---- « Suivre en entier » : le texte s'ouvre au vers en cours ; la voix ne s'arrête ni là, ni à la fin du passage, ni au retour ----
    fin = autre[3]
    js(MONTRE)
    geste('entier').click()
    jusque("document.querySelector('.qs-lecture .qs-actif')")
    assert js('location.hash') == f'#qasaid/{JARDIN}' and int(js("document.querySelector('.qs-actif').dataset.v")) <= fin
    m.sans_coupure('du Fil au texte')
    js(MONTRE)
    js('__vite(4)')
    jusque(f"+document.querySelector('.qs-actif').dataset.v>{fin}", 9000)
    js('__vite(1)')
    m.sans_coupure('après la fin du passage')
    js(MONTRE)
    page.go_back()
    jusque("document.querySelector('.qs-filant .qs-tableau[data-r=ici] .qs-lueur')")
    m.sans_coupure('du texte au Fil')
    dite, _, a, b = m.passage()
    assert dite == JARDIN and a <= int(js(ICI_K)) <= b

    # ---- Sans réseau : seulement ce qui est gardé, sans une demande de plus, même en rouvrant l'application ----
    js('__vite(.0625)')  # la voix n'avance presque plus : d'elle-même, elle ne demande pas le vers d'après
    m.calme()
    gardes = list(site.voix())
    site.coupe = True
    js("()=>{sessionStorage.horsligne=1;dispatchEvent(new Event('offline'))}")
    deja = len(site.demandes)
    vus = []
    for _ in range(3):
        vus.append(m.suivant())
        m.joue()
        dite, voix, a, b = vus[-1]
        assert all(m.deja_la(dite, voix, v, gardes) for v in range(a, b + 1)), ('un passage qui n’est pas gardé', vus[-1])
    expect(q.locator('#qs-fil-sous')).to_have_text('Sans Internet : ce qui est gardé')
    assert len(site.demandes) == deja and vus[0] != vus[1] != vus[2], (vus, site.demandes[deja:])
    page.reload()
    dite, voix, a, b = m.passage()
    assert not js(JOUE) and all(m.deja_la(dite, voix, v, gardes) for v in range(a, b + 1))
    geste('lire').click()
    m.joue()
    # Le texte agrandi : tout y est encore, à portée du doigt.
    js("localStorage['turath.affichage.1']='{\"zoom\":1.5}'")
    page.reload()
    m.passage()
    m.regarder('Le Fil, agrandi', lambda: vue('agrandi'))
    trous = m.trous
    m.finir()
    return trous


def check_sans_reseau(browser, route, entry, width, height, capture):
    """Pas de réseau, et rien de gardé : Le Fil et la lecture immersive le disent, chacun dans sa scène, et s'ouvrent d'eux-mêmes quand il revient."""
    for demande in (True, False):
        site = Site(True)
        m = Fil(browser, route, width, height, site, GRAINE + ALEAS)
        m.page.goto(entry + '#qasaid')
        expect(m.q.locator('.qs-porte')).to_be_visible()
        site.coupe = True
        m.js("()=>{sessionStorage.horsligne=1;dispatchEvent(new Event('offline'))}")
        m.q.locator('.qs-porte').click() if demande else m.aller('/fil')
        expect(m.q.locator('.qs-tableau[data-r=ici]')).to_contain_text('Sans Internet, rien n’est encore gardé ici.')
        if demande:
            m.regarder('rien de gardé', lambda: capture(m.page, f'Fil-rien-{width}'))
        # Le réseau revient : on n'a rien à toucher. Mais arrivé par l'adresse, sans avoir rien demandé, on ne l'entend pas parler tout seul.
        site.coupe = False
        m.js("()=>{sessionStorage.removeItem('horsligne');dispatchEvent(new Event('online'))}")
        m.passage()
        m.passer(600)
        m.joue(demande)
        if not demande:
            m.toucher()
            m.joue()
        m.finir()

    # La lecture immersive d'une qaṣîda jamais ouverte, sans réseau : la scène le dit, au milieu de son ciel, et s'ouvre d'elle-même quand il revient.
    site = Site(True)
    m = Fil(browser, route, width, height, site, ALEAS)
    m.page.goto(entry + '#qasaid')
    expect(m.q.locator('.qs-porte')).to_be_visible()
    site.coupe = True
    m.js("()=>{sessionStorage.horsligne=1;dispatchEvent(new Event('offline'))}")
    m.aller(f'/{BARQUE}/scene')
    manque = lambda: expect(m.page.locator('.qs-scene>.qs-rien')).to_contain_text('Il faut Internet pour ouvrir cette qaṣîda la première fois.')
    manque()
    for theme in THEMES:
        poser_theme(m.page, theme)
        m.jusque(REPOS)
        m.contraste('jamais ouverte, ' + theme)
        capture(m.page, f'Scene-sans-reseau-{theme}-{width}')
    dessus, dessous, titre = m.js("""()=>{const r=x=>x.getBoundingClientRect(),l=[...document.querySelector('.qs-rien').children],t=r(document.querySelector('.qs-haut>div'));
     return[r(l[0]).top-r(document.querySelector('.qs-haut')).bottom,innerHeight-r(l.at(-1)).bottom,(t.left+t.right-innerWidth)/2]}""")
    assert min(dessus, dessous) > 80 and abs(dessus - dessous) < 70 and abs(titre) < 3, (dessus, dessous, titre)
    m.geste('encore').click()
    manque()
    site.coupe = False
    m.js("()=>{sessionStorage.removeItem('horsligne');dispatchEvent(new Event('online'))}")
    m.ici(0)
    assert not m.js(TIENT), m.js(TIENT)
    m.finir()


def check_fil_rare(browser, route, entry, width, height, capture):
    """Le Fil quand il n'y a presque rien : une seule qaṣîda, aucune, ou seulement le jeu d'essai, qui le dit."""
    # Une seule qaṣîda : ses passages, l'un après l'autre, jamais deux fois le même de suite. Le suivant est prêt avant qu'on le demande, jusqu'à la taille de ses lettres.
    site = Site(True)
    site.republier(lambda c: c.update(qasaid=[x for x in c['qasaid'] if x['id'] == JARDIN]))
    m = Fil(browser, route, width, height, site, GRAINE)
    m.page.goto(entry + '#qasaid')
    m.q.locator('.qs-porte').click()
    l = [m.passage()]
    m.joue()
    m.jusque("document.querySelectorAll('.qs-film').length===2")
    l += [m.change(lambda: m.relues('ArrowDown'))] + [m.suivant() for _ in range(3)]
    assert {x[0] for x in l} == {JARDIN} and all(a[2:] != b[2:] for a, b in zip(l, l[1:])), l
    m.joue()
    m.finir()

    # Aucune : pas d'entrée.
    site = Site(True)
    site.republier(lambda c: c.update(qasaid=[]))
    m = Fil(browser, route, width, height, site)
    m.page.goto(entry + '#qasaid')
    expect(m.q.locator('.qs-maitres')).to_be_visible()
    m.passer(400)
    expect(m.q.locator('.qs-porte')).to_have_count(0)
    m.finir()

    # Rien d'autre que le jeu d'essai : il se dit tel, à l'entrée et dans le Fil.
    m = Fil(browser, route, width, height, Site(False), GRAINE)
    m.page.goto(entry + '#qasaid')
    expect(m.q.locator('.qs-porte')).to_contain_text('Passages d’essai')
    m.q.locator('.qs-porte').click()
    m.passage()
    expect(m.q.locator('#qs-fil-sous')).to_have_text('Textes et sons d’essai')
    m.finir()


def check_fil_entre(browser, route, entry, width, height, capture):
    """Entre deux passages, et quand on le quitte : une autre voix demandée pendant la respiration, l'écran éteint, le petit lecteur que l'on ferme, une qaṣîda que l'on ouvre."""
    m = Fil(browser, route, width, height, Site(True), GRAINE + ALEAS)
    muet = '(()=>{const a=__sons.at(-1);return a.paused||a.ended})()'
    porte = m.q.locator('.qs-porte')
    m.page.goto(entry + '#qasaid')
    porte.click()
    m.joue()
    dit = m.passage()

    # On vient d'entendre un passage, on en veut une autre voix : c'est lui qui se redit, et le suivant attend son tour.
    m.js('()=>{window.__souffle=2500;__vite(5)}')  # le temps de la demander, si lente que soit la machine
    m.jusque(f'{JOUE}&&{muet}', 12000)
    m.js('()=>{window.__souffle=0;__vite(1)}')
    m.q.locator('#qs-outils [data-qs^="bascule:"]').click()
    m.joue()
    redit = m.passage()
    assert redit[0] == dit[0] and redit[1] != dit[1] and redit[2] == dit[2], (dit, redit)
    m.passer(3100)
    assert m.passage() == redit and not m.js(muet), ('le Fil est parti au suivant', m.passage())

    # Écran éteint, l'appareil retient les minuteurs et ne les rend qu'au réveil : le suivant part quand même, sans respirer.
    m.js("""()=>{const s=setTimeout,c=clearTimeout,l=new Map;let n=0;window.setTimeout=(f,ms=0,...a)=>ms<300?s(f,ms,...a):(l.set(--n,()=>f(...a)),n);window.clearTimeout=x=>l.delete(x)||c(x);
     for(const[k,v]of[['hidden',true],['visibilityState','hidden']])Object.defineProperty(document,k,{configurable:true,get:()=>v});
     window.__rallumer=()=>{window.setTimeout=s;window.clearTimeout=c;delete document.hidden;delete document.visibilityState;for(const f of l.values())f()}}""")
    suivi = m.change(lambda: m.js('__vite(5)'), delai=15000)
    m.joue()
    m.js('()=>{__vite(1);__rallumer()}')
    assert suivi[0] != redit[0] and not m.js(muet), suivi
    m.jusque(POSE)
    assert not m.js(TIENT), ('à l’écran rallumé', m.js(TIENT))

    # Le petit lecteur fermé, la voix se tait ; rouvert, le Fil repart avec un passage que l'on n'a pas entendu.
    m.page.go_back()
    m.page.locator('#qs-mini a').wait_for()
    m.page.locator('#qs-mini button').last.click()
    m.jusque(muet)
    expect(m.page.locator('#qs-mini a')).to_have_count(0)
    porte.click()
    m.joue()
    assert m.passage()[0] != suivi[0], (suivi, m.passage())

    # Pendant qu'il récite, on va ailleurs : une autre qaṣîda, puis celle du passage, puis la lecture immersive d'une autre. Tout s'ouvre, et le Fil se tait.
    for autre, suite in ((True, ''), (False, ''), (True, '/scene')):
        q = m.passage()[0]
        q = next(x for x in (JARDIN, BARQUE) if (x != q) == autre)
        m.page.go_back()
        m.page.locator('#qs-mini a').wait_for()
        m.jusque('!' + muet)  # à l'accueil, il récite toujours ; il respire peut-être entre deux passages
        if suite:
            m.aller(f'/{q}{suite}')
            m.jusque(ICI_K)
        else:
            m.q.locator(f'a[href="#qasaid/{q}"]').first.click()
            expect(m.q.locator('.qs-vers')).to_have_count(len(m.site.fiches[q]['vers']))
        expect(m.q.locator('h1')).to_have_text(m.site.fiches[q]['titre'])
        m.jusque(muet)
        expect(m.page.locator('#qs-mini a')).to_have_count(0)
        m.page.goto(entry + '#qasaid')
        porte.click()
        m.joue()
    m.finir()


def check_scene(browser, route, entry, width, height, capture):
    trous = check_immersive(browser, route, entry, width, height, capture)
    check_gestes(browser, route, entry, width, height, capture)
    check_mesures(browser, route, entry, width, height, capture)
    trous += check_fil(browser, route, entry, width, height, capture)
    # Ce qui ne tient pas à la taille de l'écran ne se joue qu'une fois.
    for taille, partie in ((393, check_sans_reseau), (360, check_fil_entre), (800, check_fil_rare)):
        if width == taille:
            partie(browser, route, entry, width, height, capture)
    print(f'PASS lecture immersive et Fil {width} (d’un écran à l’autre, la voix ne s’est pas tue plus de {max(trous)} ms)', flush=True)
