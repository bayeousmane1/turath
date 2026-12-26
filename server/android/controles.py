"""Contrôles communs aux rubriques, pour leurs check_<rubrique>.py : attente, thème, contraste, cibles et débordement."""
THEMES = ('ivory', 'emerald', 'lapis')

CONTRASTE = """([racine,sauf])=>{
  const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
  const lire=s=>{const n=(s.match(/[\\d.]+/g)||[]).map(Number);return s.startsWith('color(')?[n[0]*255,n[1]*255,n[2]*255,...n.slice(3)]:n};
  const o=[];
  for(const e of document.querySelectorAll(racine+' *')){
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||sauf&&e.closest(sauf)||e.closest('svg,[disabled],[hidden]'))continue;
    const r=e.getBoundingClientRect();if(r.width<2||r.height<2||getComputedStyle(e).visibility==='hidden')continue;
    let f=e,b=null;while(f&&!b){const s=getComputedStyle(f);if(s.backgroundImage!=='none')break;const c=lire(s.backgroundColor);if(c.length===3||c[3]>.95)b=c;f=f.parentElement}
    if(!b)continue;
    const A=lum(lire(getComputedStyle(e).color).slice(0,3)),B=lum(b.slice(0,3)),k=(Math.max(A,B)+.05)/(Math.min(A,B)+.05);
    if(k<4.45)o.push(`${e.tagName}.${e.className} « ${e.textContent.trim().slice(0,24)} » ${k.toFixed(1)}`);
  }return [...new Set(o)].slice(0,8)}"""

CIBLES = """racine=>[...document.querySelectorAll(racine+' button,'+racine+' a,'+racine+' [role=button]')].filter(x=>x.offsetParent&&!x.disabled)
  .map(x=>[x.className+' '+x.textContent.trim().slice(0,30),x.getBoundingClientRect()]).filter(([,r])=>r.height<43.5||r.width<43.5)
  .map(([n,r])=>`${n} ${Math.round(r.width)}×${Math.round(r.height)}`)"""


def attendre(page, condition, delai=6000):
    """Attend qu'une expression soit vraie ; wait_for_function est refusé par la politique de sécurité de la page."""
    for _ in range(delai // 100):
        if page.evaluate(condition):
            return
        page.wait_for_timeout(100)
    message = page.evaluate("(document.querySelector('#status')||{}).textContent||''")
    raise AssertionError('Jamais vrai : ' + condition + (' | affiché : ' + message if message else ''))


# Une feuille refermée rend son pas d'historique, et ce retour n'est pas immédiat (pasDeFeuille, dans la coque).
# Une personne ne peut rien faire dans cet intervalle, un essai si : avant de poursuivre, il attend que le retour soit arrivé.
POSE = "!!document.querySelector('dialog[open]')||!['douas','douasLire','ecoute','carte','qasaid','calendrier','priere'].some(k=>(history.state||{})[k])"


def pose(page):
    attendre(page, POSE)


def poser_theme(page, theme):
    """La coque remet le thème choisi à chaque changement d'écran : on le maintient le temps du contrôle."""
    page.evaluate("""t=>{window.__t&&__t.disconnect();const h=document.documentElement,f=()=>{if(h.dataset.theme!==t)h.dataset.theme=t};f();
      window.__t=new MutationObserver(f);__t.observe(h,{attributes:true,attributeFilter:['data-theme']})}""", theme)


def lisible(page, racine, ou, sauf=''):
    """Texte contrasté, cibles d'au moins 44 px, aucun débordement."""
    pales = page.evaluate(CONTRASTE, [racine, sauf])
    assert not pales, (ou, pales)
    petits = page.evaluate(CIBLES, racine)
    assert not petits, (ou, petits)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (ou, 'déborde')
