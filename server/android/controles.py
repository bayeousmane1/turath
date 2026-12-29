"""Contrôles communs aux rubriques, pour leurs check_<rubrique>.py : attente, thème, contraste, cibles et débordement."""
THEMES = ('ivory', 'emerald', 'lapis')

CONTRASTE = """([racine,sauf,degrades])=>{
  const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
  const lire=s=>{const n=(s.match(/[\\d.]+/g)||[]).map(Number);return s.startsWith('color(')?[n[0]*255,n[1]*255,n[2]*255,...n.slice(3)]:n};
  const o=[],opaque=c=>c.length===3||c[3]>.95;
  for(const e of document.querySelectorAll(racine+' *')){
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||sauf&&e.closest(sauf)||e.closest('svg,[disabled],[hidden]'))continue;
    const r=e.getBoundingClientRect();if(r.width<2||r.height<2||getComputedStyle(e).visibility==='hidden')continue;
    // Ce qui est derrière le texte, une couche après l'autre, jusqu'à la première qui est pleine.
    let b=[];
    fond:for(let f=e;f;f=f.parentElement){
      const s=getComputedStyle(f);
      for(const couche of [...s.backgroundImage.split(/, (?=[a-z-]+gradient\\()/),s.backgroundColor]){
        if(couche.includes('url(')||!degrades&&couche.includes('gradient(')){b=[];break fond}
        const l=(couche.match(/(?:rgba?|color)\\([^()]*\\)/g)||[]).map(lire);b.push(...l.filter(opaque));
        if(l.length&&l.every(opaque))break fond
      }
    }
    if(!b.length)continue;
    const A=lum(lire(getComputedStyle(e).color).slice(0,3)),k=Math.min(...b.map(c=>lum(c.slice(0,3))).map(B=>(Math.max(A,B)+.05)/(Math.min(A,B)+.05)));
    if(k<4.45)o.push(`${e.tagName}.${e.className} « ${e.textContent.trim().slice(0,24)} » ${k.toFixed(1)}`);
  }return [...new Set(o)].slice(0,8)}"""

CIBLES = """racine=>[...document.querySelectorAll(racine+' button,'+racine+' a,'+racine+' [role=button]')].filter(x=>x.offsetParent&&!x.disabled)
  .map(x=>[x.className+' '+x.textContent.trim().slice(0,30),x.getBoundingClientRect()]).filter(([,r])=>r.height<43.5||r.width<43.5)
  .map(([n,r])=>`${n} ${Math.round(r.width)}×${Math.round(r.height)}`)"""


def attendre(page, condition, delai=6000):
    """Attend qu'une expression soit vraie ; wait_for_function est refusé par la politique de sécurité de la page."""
    for _ in range(delai // 100):
        try:
            if page.evaluate(condition):
                return
        except Exception as e:
            # La page se remplace elle-même pendant la question (nouvelle version, rechargement) : on la repose à la suivante.
            if 'Execution context was destroyed' not in str(e):
                raise
        page.wait_for_timeout(100)
    message = page.evaluate("(document.querySelector('#status')||{}).textContent||''")
    raise AssertionError('Jamais vrai : ' + condition + (' | affiché : ' + message if message else ''))


def entendu(page):
    """À l'oreille, « Juste » n'accepte que le passage que l'on vient d'entendre : l'essai l'écoute donc, comme une personne."""
    page.wait_for_timeout(150)
    attendre(page, """(()=>{const [m,s]=document.querySelector('.oe-instant').textContent.split(':'),t=document.querySelector('#oe-temps');
      return +t.value>=(60*m+parseFloat(s.replace(',','.')))*1000+500||+t.value>=+t.max-100})()""")


def juste(page):
    entendu(page)
    page.locator('.oe-juge [data-oe=cal-juste]').click()


# Une feuille refermée rend son pas d'historique, et ce retour n'est pas immédiat (pasDeFeuille, dans la coque).
# Une personne ne peut rien faire dans cet intervalle, un essai si : avant de poursuivre, il attend que le retour soit arrivé.
POSE = "!!document.querySelector('dialog[open],.ql-apercu')||!['douas','douasLire','ecoute','carte','qasaid','calendrier','priere','oeuvres','atelier','coran','fiche','menu','livres','dollu','seance','studio','qibla','wird'].some(k=>(history.state||{})[k])"


def pose(page):
    attendre(page, POSE)


def ecriture_tardive(page):
    """L'écriture arabe arrive après le texte et change la hauteur de la page. Le moteur de l'iPhone ne garde pas la place de lui-même : la page est mise dans le même cas.
    En attendant, les mots sont plus écartés : la hauteur change ainsi franchement, quelles que soient les polices de la machine d'essai.
    À appeler avant d'ouvrir la page, sans attendre son chargement complet ; rend le geste qui fait arriver l'écriture."""
    retenues = []
    page.route('**/coran.woff2', lambda r: retenues.append(r))
    page.add_init_script("""addEventListener('DOMContentLoaded',()=>{document.body.style.overflowAnchor='none'});
      new MutationObserver((_,o)=>{if(document.documentElement){o.disconnect();document.documentElement.style.wordSpacing='.6em'}}).observe(document,{childList:true})""")

    def arriver():
        for _ in range(60):
            if retenues:
                break
            page.wait_for_timeout(100)
        assert retenues and not page.evaluate("document.fonts.check('1em TC','بسم')"), 'l’écriture est demandée, et n’est pas encore là'
        page.evaluate("document.documentElement.style.wordSpacing=''")
        while retenues:
            retenues.pop().fallback()
        attendre(page, "document.fonts.check('1em TC','بسم')")
        page.wait_for_timeout(300)

    return arriver


def retour(page, feuille):
    """La touche Retour du téléphone referme la feuille ouverte et laisse l'écran où il est ; le pas qu'elle avait pris est rendu."""
    avant = page.evaluate("[location.hash,scrollY]")
    assert page.evaluate("s=>{const d=document.querySelector(s);return !!d&&d.open}", feuille), (feuille, 'la feuille est ouverte')
    page.go_back()
    attendre(page, f"!document.querySelector({feuille!r})?.open")
    pose(page)
    assert page.evaluate("[location.hash,scrollY]") == avant, (feuille, 'on reste sur l’écran', avant, page.evaluate("[location.hash,scrollY]"))


def poser_theme(page, theme):
    """La coque remet le thème choisi à chaque changement d'écran : on le maintient le temps du contrôle."""
    page.evaluate("""t=>{window.__t&&__t.disconnect();const h=document.documentElement,f=()=>{if(h.dataset.theme!==t)h.dataset.theme=t};f();
      window.__t=new MutationObserver(f);__t.observe(h,{attributes:true,attributeFilter:['data-theme']})}""", theme)


def lisible(page, racine, ou, sauf='', degrades=False):
    """Texte contrasté, cibles d'au moins 44 px, aucun débordement. degrades : posé sur un dégradé, le texte se lit devant chacune de ses couleurs."""
    pales = page.evaluate(CONTRASTE, [racine, sauf, degrades])
    assert not pales, (ou, pales)
    petits = page.evaluate(CIBLES, racine)
    assert not petits, (ou, petits)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (ou, 'déborde')
