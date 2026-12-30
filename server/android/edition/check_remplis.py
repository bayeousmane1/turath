"""Les écrans remplis, en affichage agrandi. À la taille d'un petit téléphone, la recette les ouvre tous, avec leurs livres, leurs séances et leurs essais :
chacun est mesuré au passage, à « Très grand » et à « Maximum ». Un mot coupé en son milieu, un mot qui dépasse de sa case, une touche hors de l'écran : autant de défauts.
L'agrandissement est posé puis retiré dans le même instant : les autres contrôles ne voient rien."""
import os
import subprocess
from pathlib import Path

# Ne comptent pas : ce qui est caché, une adresse à recopier, le titre imprimé sur la couverture d'un livre, les épingles d'une carte que l'on déplace,
# et les pages des qaṣâ'id, qui se mesurent et se rangent d'elles-mêmes une fois agrandies (voir qasaid/check_qasaid.py).
SONDE = r"""(()=>{
 if(window.__remplis)return;window.__remplis=1;
 const CACHE='script,style,svg,[hidden],dialog:not([open]),details:not([open])>:not(summary),[aria-hidden=true],.dg-nom,.sn-lien,.dl-lien,.km-codes,.kt-l,.lr-couv,.turath-qasida';
 const vu=e=>e.checkVisibility()&&!e.closest(CACHE),nom=e=>e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0]+' « '+(e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,40)+' »';
 // La case d'un mot : le premier parent qui n'est pas une simple portion de ligne. Une ligne qui défile, ou qui finit par « … », dit elle-même qu'elle continue.
 function boite(e){while(e&&/^(inline|contents)$/.test(getComputedStyle(e).display))e=e.parentElement;if(!e)return 0;const s=getComputedStyle(e);return s.textOverflow==='ellipsis'||/auto|scroll/.test(s.overflowX)?{left:-1e5,right:1e5}:e.getBoundingClientRect()}
 function mots(racine){const l=new Set(),m=document.createTreeWalker(racine,NodeFilter.SHOW_TEXT),g=document.createRange();
  while(m.nextNode()){const n=m.currentNode,e=n.parentElement;let b=0;if(!e||!n.data.trim()||!vu(e)||e.offsetWidth<3)continue;
   for(const x of n.data.matchAll(/[\p{L}\p{M}\p{N}’']{2,}/gu)){const jeton=n.data.slice(0,x.index).match(/\S*$/)[0]+n.data.slice(x.index).match(/^\S*/)[0];if(x[0].length>24||/\w[./#]\w*[/#]|\.[a-z][a-z0-9]{1,3}$/i.test(jeton))continue;
    g.setStart(n,x.index);g.setEnd(n,x.index+x[0].length);
    const r=[...g.getClientRects()].filter(r=>r.width>0&&r.height>0);
    if(r.some(a=>Math.abs(a.top+a.bottom-r[0].top-r[0].bottom)>Math.max(a.height,r[0].height)))l.add('« '+x[0]+' » coupé dans '+nom(e));
    else if(r.length&&(b=b||boite(e))&&(r[0].right>b.right+2||r[0].left<b.left-2))l.add('« '+x[0]+' » dépasse de '+nom(e))}}
  return l}
 function dehors(racine){const l=new Set(),dans=r=>r.right<=innerWidth+1.5&&r.left>=-1.5;
  for(const e of racine.querySelectorAll('button:not(.pt-epingle),a[href],input,select,textarea,h1,h2,h3,p,strong,small')){if(!vu(e))continue;
   const r=e.getBoundingClientRect();if(r.width<2||r.height<2||r.bottom<0||dans(r))continue;
   // Dans une bande qui défile, on y vient du doigt ; ce qu'une case rogne, lui, ne se lit plus.
   let q=e.parentElement;while(q&&q!==document.body&&!(/auto|scroll/.test(getComputedStyle(q).overflowX)&&dans(q.getBoundingClientRect())))q=q.parentElement;
   if(!q||q===document.body)l.add(nom(e)+' sort de l’écran')}
  return l}
 const faits=new Set();let prevu=0,large=0;
 function mesurer(){
  const h=document.documentElement;if(!document.body||h.classList.contains('lv-zoom'))return;
  large=large||innerWidth;if(large>500)return;
  // Un contrôle rétrécit la fenêtre ou écarte les lettres un instant : on attend qu'il ait fini, et que les polices soient là.
  if(innerWidth!==large||getComputedStyle(document.body).letterSpacing!=='normal'||document.fonts.status!=='loaded'){clearTimeout(prevu);prevu=setTimeout(mesurer,45);return}
  const d=[...document.querySelectorAll('dialog[open]')].pop(),racine=d||document.querySelector('#main');if(!racine?.innerText)return;
  const cle=location.hash+(d?' '+(d.id||d.className):'')+' '+Math.round(racine.innerText.length/160);if(faits.has(cle))return;faits.add(cle);
  const y=scrollY,avant=h.style.getPropertyValue('--lv-zoom');
  // Un code de partage est tiré au sort : on mesure le plus large de tous, et non celui du jour.
  const codes=[...racine.querySelectorAll('.dl-code,.sn-code,.k-code')].map(e=>e.firstChild).filter(n=>n?.data).map(n=>[n,n.data]);for(const [n] of codes)n.data='WMWWMW';
  for(const z of [1.5,1.3]){
   h.style.setProperty('--lv-zoom',String(z));h.classList.add('lv-zoom');
   const l=[...mots(racine),...dehors(racine)];
   h.classList.remove('lv-zoom');
   for(const x of l.slice(0,6))console.log('AGRANDI ×'+z+' '+location.hash+(d?' (feuille)':'')+' : '+x);
  }
  for(const [n,d] of codes)n.data=d;
  if(avant)h.style.setProperty('--lv-zoom',avant);else h.style.removeProperty('--lv-zoom');
  if(scrollY!==y)scrollTo(0,y);
 }
 new MutationObserver(()=>{clearTimeout(prevu);prevu=setTimeout(mesurer,45)}).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});
 const ouvrir=HTMLDialogElement.prototype.showModal;
 HTMLDialogElement.prototype.showModal=function(){const r=ouvrir.apply(this,arguments);setTimeout(mesurer);return r};
})()"""


def polices():
    """La recette écrit avec les polices d'un téléphone Android : la largeur d'un mot, donc ce contrôle, ne dépend plus de la machine qui l'exécute."""
    os.environ.setdefault('FONTCONFIG_FILE', str(Path(__file__).resolve().parent / 'polices-essai.conf'))
    for demandee, attendue in ((r'system\-ui', 'Roboto'), ('serif', 'Noto Serif'), ('Noto Naskh Arabic', 'Noto Naskh Arabic')):
        trouvee = subprocess.run(['fc-match', '-f', '%{family}', demandee], capture_output=True, text=True).stdout
        assert trouvee.startswith(attendue), (demandee, trouvee, 'installer fonts-roboto-unhinted et fonts-noto-core')


def surveiller(navigateur):
    """Mesure tous les écrans que ce navigateur ouvrira ; rend la liste des défauts, qui se remplit au fil de la recette."""
    defauts, page, contexte = [], navigateur.new_page, navigateur.new_context

    def noter(m):
        if m.text.startswith('AGRANDI') and m.text not in defauts:
            defauts.append(m.text)
            print(m.text, flush=True)

    def suivre(ouvrir):
        def fait(**options):
            x = ouvrir(**options)
            x.add_init_script(SONDE)
            x.on('console', noter)
            return x
        return fait
    navigateur.new_page, navigateur.new_context = suivre(page), suivre(contexte)
    return defauts
