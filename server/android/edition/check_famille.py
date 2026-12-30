"""Mode familial : trois actions, routes fermées, sortie par une opération."""
from playwright.sync_api import expect

def check_famille(page,entry,width,capture):
    page.goto(entry+'#famille')
    expect(page.get_by_role('heading',name='Mode familial')).to_be_visible()
    for v in ['quran','direct','wirds']:
        page.locator(f'input[value={v}]').check()
    expect(page.locator('input[value=qibla]')).to_be_disabled()
    page.get_by_role('button',name='Activer le mode familial').click()
    expect(page.locator('.fam-tile')).to_have_count(3)
    assert page.locator('.mobile-nav').is_hidden()
    capture(page,f'Famille-{width}')
    page.evaluate("location.hash='#notes'")
    expect(page.locator('.fam-tile')).to_have_count(3)
    assert page.evaluate('location.hash')=='#home'
    page.locator('.fam-tile').nth(2).click()
    expect(page.locator('#wird-space')).to_be_attached()
    page.locator('#wird-space a[href="#home"]').first.click()
    expect(page.locator('.fam-tile')).to_have_count(3)
    page.get_by_role('link',name='Réglages du mode familial').click()
    page.locator('input[name=answer]').fill('1')
    page.get_by_role('button',name='Quitter').click()
    expect(page.locator('.fam-error')).to_have_text('Résultat incorrect.')
    a,b=page.locator('.fam-gate label').inner_text().split('=')[0].split('+')
    page.locator('input[name=answer]').fill(str(int(a)+int(b)))
    page.get_by_role('button',name='Quitter').click()
    expect(page.locator('.daily-hero')).to_be_visible()
    assert page.locator('.fam-tile').count()==0
    print('PASS family mode',width)

# Toutes les rubriques, vues à la plus grande taille : aucune ne doit obliger à pousser l'écran sur le côté.
RUBRIQUES='home quran quran/2 quran/live-intelligent wirds livres oeuvres apprendre studio dollu kamil patrimoine qasaid seance ecoute douas calendrier calendrier/rappels prieres prieres/reglages cercle qibla trouver carnet parametres famille affichage'.split()

# Un mot ou une touche qui sort de l'écran, ou que son cadre coupe sur le côté. Ce qui défile, ce qui finit par « … » et le décor ne comptent pas.
COUPES="""()=>{const trouves=new Set(),dire=(e,ou)=>trouves.add(ou+' : '+e.tagName+'.'+e.className+' « '+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,40)+' »');
 const juger=(e,r,texte)=>{if(!r.width||!r.height)return;
  for(let q=e;q&&q!==document.documentElement;q=q.parentElement){const s=getComputedStyle(q),o=s.overflowX;
   if(s.visibility==='hidden'||s.opacity==='0'||q.getAttribute('aria-hidden')==='true')return;
   if(q!==e||texte){if(o==='auto'||o==='scroll')return;
    if(o==='hidden'||o==='clip'){const b=q.getBoundingClientRect();
     if(b.width<3||s.textOverflow==='ellipsis'||s.webkitLineClamp!=='none'||r.top>=b.bottom-1||r.bottom<=b.top+1)return;
     if(r.right>b.right+1.5||r.left<b.left-1.5)return dire(e,'coupé par '+q.tagName+'.'+q.className)}}
   if(s.position==='fixed')break}
  if(r.right>innerWidth+1.5||r.left<-1.5)dire(e,'hors de l’écran')};
 const ferme='script,style,svg,[hidden],dialog:not([open]),details:not([open])>:not(summary)',mots=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),g=document.createRange();
 while(mots.nextNode()){const n=mots.currentNode,e=n.parentElement;if(n.data.trim()&&e&&!e.closest(ferme)){g.selectNodeContents(n);juger(e,g.getBoundingClientRect(),true)}}
 for(const e of document.querySelectorAll('button,input,select,textarea,a'))if(!e.closest(ferme))juger(e,e.getBoundingClientRect(),false);
 return [...trouves].slice(0,8)}"""

# Une feuille ouverte en affichage agrandi : elle tient dans la fenêtre avec son titre et « Fermer » ; aucune touche ne sort sur le côté, ne reste hors de portée ou ne porte un texte plus large qu'elle.
FEUILLE="""sel=>{const f=document.querySelector(sel);if(!f||!f.open)return ['feuille fermée : '+sel];
 const W=innerWidth,H=innerHeight,m=1.5,dit=[],R=e=>e.getBoundingClientRect(),ou=r=>' x'+Math.round(r.left)+'..'+Math.round(r.right)+' y'+Math.round(r.top)+'..'+Math.round(r.bottom),
  nom=e=>e.tagName+'.'+e.className+' « '+(e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,30)+' »',dehors=r=>r.left<-m||r.top<-m||r.right>W+m||r.bottom>H+m,
  vu=e=>{const s=getComputedStyle(e);return e.checkVisibility()&&s.visibility!=='hidden'&&s.opacity!=='0'&&R(e).width>1&&R(e).height>1},
  pousse=(q,sens)=>{const o=getComputedStyle(q)['overflow'+sens];return (o==='auto'||o==='scroll')&&(sens==='X'?q.scrollWidth>q.clientWidth+1:q.scrollHeight>q.clientHeight+1)},
  defile=(e,sens)=>{for(let q=e.parentElement;q&&q!==f.parentElement;q=q.parentElement)if(pousse(q,sens)&&(sens==='Y'||q.clientHeight<=120))return true;return false};
 const r=R(f);if(dehors(r))dit.push('la feuille sort de la fenêtre :'+ou(r));
 // Une bande de touches qui défile de côté tient en une rangée ; un cadre haut qui se pousse de côté est un contenu trop large.
 for(const q of [f,...f.querySelectorAll('*')])if(q.clientHeight>120&&pousse(q,'X'))dit.push('se pousse sur le côté : '+nom(q).slice(0,50)+' '+q.scrollWidth+'/'+q.clientWidth);
 for(const e of [f.querySelector('h1,h2,h3'),f.querySelector('button[aria-label=Fermer]')])if(e&&vu(e)&&dehors(R(e)))dit.push('hors de la fenêtre : '+nom(e)+ou(R(e)));
 for(const e of f.querySelectorAll('button,a[href],input,select,textarea'))if(vu(e)){const b=R(e);
  if((b.left<Math.max(0,r.left)-m||b.right>Math.min(W,r.right)+m)&&!defile(e,'X'))dit.push('sort sur le côté : '+nom(e)+ou(b));
  if((b.top<Math.max(0,r.top)-m||b.bottom>Math.min(H,r.bottom)+m)&&!defile(e,'Y'))dit.push('hors de portée : '+nom(e)+ou(b));
  if(e.matches('button')&&getComputedStyle(e).overflowX==='visible'&&e.scrollWidth>e.clientWidth+1)dit.push('texte plus large que sa touche : '+nom(e))}
 return dit.slice(0,8)}"""

def check_feuilles(page,entry,width):
    """Les feuilles principales, ouvertes à chaque taille agrandie : la feuille et ses touches restent dans la fenêtre, et « Fermer » répond."""
    def feuille(quoi,sel,ouvrir,z,pret=None):
        ouvrir()
        page.wait_for_function("s=>document.querySelector(s)?.open",arg=sel)
        if pret:page.locator(pret).first.wait_for()
        page.wait_for_timeout(420)                          # la feuille a fini de monter
        mal=page.evaluate(FEUILLE,sel)+page.evaluate(COUPES)
        assert not mal,(quoi,'agrandi',z,width,mal)
        page.locator(sel).locator('button[aria-label=Fermer]').first.click()
        page.wait_for_function("s=>!document.querySelector(s)?.open",arg=sel)
    toucher=lambda sel:lambda:page.locator(sel).first.click()
    def recitant():
        page.locator('.ql-outils [data-q=ecoute]').click()
        page.locator('#q-modal [data-q=select-reciter]').click()
    for z in ('1.15','1.3','1.5'):
        page.goto(entry+'#affichage')
        page.locator(f'input[name=lv-zoom][value="{z}"]').check()
        page.evaluate("location.hash='#quran/1:2'")
        page.locator('.q-verse.q-current').wait_for()
        feuille('explication d’un verset','#q-modal',toucher('.q-verse.q-current [data-q=explain]'),z,'.tf-core')
        feuille('Aa','#q-modal',toucher('.ql-outils [data-q=prefs]'),z)
        feuille('écoute','#q-modal',toucher('.ql-outils [data-q=ecoute]'),z)
        feuille('fiche de la sourate','#q-modal',toucher('.q-reader-title'),z)
        feuille('choix du récitant','#q-modal',recitant,z,'#q-modal [data-q=choose-reciter]')
        feuille('note','#q-modal',toucher('.q-verse.q-current [data-q=note]'),z)
        page.evaluate("location.hash='#qibla'")
        feuille('ville de la Qibla','.qb-sheet',lambda:page.locator('.qb').get_by_role('button',name='Choisir une ville').click(),z)
        page.evaluate("location.hash='#prieres'")
        feuille('ville des heures de prière','#pr-boite',toucher('#pr-page [data-pr=ville]'),z)
        page.evaluate("location.hash='#ecoute'")
        feuille('sourates à écouter','.ec-feuille',toucher('[data-ec="feuille:ajout:sourates"]'),z,'#ec-rangs .ec-r-nom')
        page.evaluate("location.hash='#douas'")
        page.locator('#do-page [data-do=commencer],#do-page [data-do=ecrire]').first.wait_for()
        if page.locator('#do-page [data-do=commencer]').count():page.locator('#do-page [data-do=commencer]').click()
        if not page.locator('#do-page .do-carte').count():
            page.locator('#do-page [data-do=ecrire]').first.click()
            page.locator('#do-t').fill('Une intention pour l’essai')
            page.locator('#do-feuille button[type=submit]').click()
            page.wait_for_function("!document.querySelector('#do-feuille')?.open")
        feuille('une doua ouverte','#do-feuille',toucher('#do-page .do-carte'),z)
        feuille('recueillement','#do-lire',toucher('#do-page [data-do=recueillir]'),z)

# Un texte à qui il manque de la place, en largeur ou en lignes (il finirait par « … »), et un nom coupé au milieu d'un mot.
TRONQUES="""sel=>[...document.querySelectorAll(sel)].filter(e=>e.checkVisibility()&&(e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+4)).map(e=>e.textContent.trim().slice(0,30)+' '+e.scrollWidth+'/'+e.clientWidth+' '+e.scrollHeight+'/'+e.clientHeight).slice(0,4)"""
# Les résultats d'une recherche prennent la même rangée, avec la traduction d'un verset entier pour petite ligne : celles qui montrent plus de quatre lignes.
LONGUES="""()=>[...document.querySelectorAll('#q-catalog .q-row small')].map(e=>{const g=document.createRange(),b=e.getBoundingClientRect();g.selectNodeContents(e);
 return [e.textContent.trim().slice(0,24),new Set([...g.getClientRects()].filter(r=>r.width>1&&r.top<b.bottom-1).map(r=>Math.round(r.top))).size]}).filter(x=>x[1]>4)"""
BRISES="""sel=>{const lignes=e=>{const g=document.createRange();g.selectNodeContents(e);return new Set([...g.getClientRects()].map(r=>Math.round(r.top))).size};
 return [...document.querySelectorAll(sel)].filter(e=>{const n=lignes(e);e.style.overflowWrap='normal';const m=lignes(e),d=e.scrollWidth>e.clientWidth+1;e.removeAttribute('style');return n!==m||d}).map(e=>e.textContent.trim()).slice(0,6)}"""
# L'en-tête et le lecteur réduit du Coran : où finit l'en-tête, le nom de la sourate entre la flèche et les deux outils, « Verset … » avant la pastille de vitesse.
BARRES="""()=>{const R=s=>document.querySelector(s).getBoundingClientRect(),n=R('.ql .q-reader-title strong'),v=R('#q-playing-label'),p=R('.ql-pastille');
 return {tete:R('.ql .q-reader-head').bottom,titre:[R('.q-reader-head .q-back').right,n.left,n.right,R('.ql-outils').left].map(Math.round),verset:[v.right,p.left].map(Math.round)}}"""
# Les deux petits textes de l'écran « Affichage » : contraste avec le fond (4,5 au moins) et taille des explications (14 px au moins).
PALES="""()=>{const rvb=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number),lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b},
  fond=e=>{for(let q=e;q;q=q.parentElement){const c=getComputedStyle(q).backgroundColor;if(!/, 0\\)$|transparent/.test(c))return rvb(c)}return [255,255,255]};
 return [...document.querySelectorAll('.lv-page .fam-eyebrow,.lv-toggle small')].map(e=>{let o=1;for(let q=e;q;q=q.parentElement)o*=+getComputedStyle(q).opacity;
  const f=fond(e),c=rvb(getComputedStyle(e).color).map((v,i)=>v*o+f[i]*(1-o)),a=lum(c),b=lum(f),t=parseFloat(getComputedStyle(e).fontSize);
  return [e.textContent.trim().slice(0,24),+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2),t,e.matches('small')]}).filter(x=>x[1]<4.5||x[3]&&x[2]<14)}"""

def check_coran_agrandi(page,entry,width):
    """Le Coran en affichage agrandi : la liste des sourates se lit en entier, l'en-tête et le lecteur réduit restent lisibles et laissent sa place au texte."""
    tetes={}
    for z in ('1.15','1.5'):
        page.goto(entry+'#affichage')
        page.locator(f'input[name=lv-zoom][value="{z}"]').check()
        page.evaluate("location.hash='#quran'")
        page.locator('.q-row').first.wait_for()
        mal=page.evaluate(TRONQUES,'.q-row small')+page.evaluate(BRISES,'.q-row strong,.q-row .q-row-ar')
        assert not mal,('liste des sourates',z,width,mal)
        # Une recherche ramène des versets entiers : la rangée d'un résultat reste courte, sa traduction finit par « … » après quatre lignes.
        page.locator('#q-search').fill('dette')
        page.locator('#q-catalog h2+.q-row').first.wait_for()
        mal=page.evaluate(LONGUES)
        page.locator('#q-search').fill('')
        assert not mal,('résultats d’une recherche',z,width,mal)
        page.evaluate("location.hash='#quran/2:255'")
        page.locator('.q-verse.q-current').wait_for()
        page.wait_for_timeout(300)
        b=page.evaluate(BARRES)
        tetes[z]=b['tete']
        assert b['titre'][0]<=b['titre'][1]+1 and b['titre'][2]<=b['titre'][3]+1,('nom de la sourate sous une touche',z,width,b)
        assert b['verset'][0]<=b['verset'][1]+1,('« Verset » sous la pastille',z,width,b)
        mal=page.evaluate(TRONQUES,'.ql .ql-suite b')
        assert not mal,('« Versets … à … »',z,width,mal)
    # Le plus petit téléphone, au plus grand : les titres et les deux touches du verset gardent des mots entiers.
    taille=page.viewport_size
    page.set_viewport_size({'width':min(taille['width'],320),'height':taille['height']})
    for h,sel in (('quran/2:255','.q-verse.q-current .q-verse-actions button'),('quran','.q-hero h1'),('calendrier','.cl-tete h1'),('prieres','.pr-tete h1')):
        page.evaluate(f"location.hash='#{h}'")
        page.locator(sel).first.wait_for()
        mal=page.evaluate(BRISES,sel)
        assert not mal,('mot coupé',h,width,mal)
    page.set_viewport_size(taille)
    # Sur un téléphone, l'en-tête ne grossit pas au-delà de « Grand » : la place va au texte.
    assert width>700 or tetes['1.5']<=tetes['1.15']*1.15,('en-tête agrandi',width,tetes)
    page.evaluate("location.hash='#quran/63:1'")
    page.locator('.ql-bandeau h1').wait_for()
    mal=page.evaluate(BRISES,'.ql .ql-bandeau h1')
    assert not mal,('bandeau de la sourate',width,mal)
    # À taille normale, la petite ligne d'une sourate (« La vache · Médinoise · 286 v. ») se lit en entier, à la taille de cet écran comme sur le téléphone le plus étroit.
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1"]').check()
    page.evaluate("location.hash='#quran'")
    page.locator('.q-row').first.wait_for()
    mal=page.evaluate(TRONQUES,'.q-row small')
    assert not mal,('liste des sourates',width,mal)
    # Une sourate trouvée par son nom se lit en entier aussi ; un verset trouvé garde une seule ligne de traduction.
    page.locator('#q-search').fill('la')
    page.locator('#q-catalog h2~h2~.q-row').first.wait_for()
    mal=page.evaluate(TRONQUES,'.q-row:has(~h2) small')
    lignes=page.evaluate("Math.max(...[...document.querySelectorAll('#q-catalog h2~h2~.q-row small')].map(e=>Math.round(e.clientHeight/parseFloat(getComputedStyle(e).lineHeight))))")
    page.locator('#q-search').fill('')
    assert not mal and lignes==1,('sourates et versets trouvés',width,mal,lignes)
    page.evaluate("location.hash='#dollu'")
    page.locator('.dl-tete h1').wait_for()
    mal=page.evaluate(TRONQUES,'.dl-tete h1')
    assert not mal,('titre de Mes Dollu',width,mal)
    page.evaluate("location.hash='#quran'")
    page.locator('.q-row').first.wait_for()
    taille=page.viewport_size
    page.set_viewport_size({'width':320,'height':640})
    page.wait_for_timeout(150)
    mal=page.evaluate(TRONQUES,'.q-row small')
    page.set_viewport_size(taille)
    assert not mal,('liste des sourates à 320',mal)

# Une touche qu'une autre couvre, ou qui sort de l'écran : son milieu et les deux bouts de son texte doivent répondre au doigt.
COUVERTES="""sel=>[...document.querySelectorAll(sel)].filter(b=>b.checkVisibility()).filter(b=>{const r=b.getBoundingClientRect();
 return [.15,.5,.85].some(k=>{const t=document.elementFromPoint(r.left+r.width*k,r.top+r.height/2);return !t||!b.contains(t)})})
 .map(b=>{const r=b.getBoundingClientRect();return (b.getAttribute('aria-label')||b.textContent).trim().slice(0,30)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round)})"""

# Un verset sur le plus petit téléphone : ses deux touches sur une même ligne, sous le texte ; dans la barre du bas et le lecteur réduit, aucun mot n'en touche un autre.
SERRES="""()=>{const R=e=>e.getBoundingClientRect(),dit=[],v=document.querySelector('.q-verse.q-current'),b=[...v.querySelectorAll('.q-verse-actions button')].map(R),g=document.createRange();
 g.selectNodeContents(v.querySelector('.q-fr'));const bas=Math.max(...[...g.getClientRects()].map(r=>r.bottom));
 if(b.some(r=>Math.abs(r.top-b[0].top)>1))dit.push('touches sur deux lignes');
 if(b.some(r=>r.top<bas-6))dit.push('touches sur le texte : '+Math.round(b[0].top)+' / '+Math.round(bas));
 const m=[...document.querySelectorAll('.mobile-nav span')].filter(e=>e.checkVisibility()).map(R);
 for(let i=1;i<m.length;i++)if(m[i].left<m[i-1].right-.5)dit.push('barre du bas : mots '+i+' et '+(i+1)+' se touchent');
 const l=document.querySelector('#q-playing-label');g.selectNodeContents(l);const t=R(g),q=[...document.querySelectorAll('.q-player button')].filter(e=>e.checkVisibility()).map(R).filter(r=>r.left>t.left);
 if(q.some(r=>r.left<t.right-1))dit.push('« Verset » sous une touche : '+Math.round(t.right)+' / '+q.map(r=>Math.round(r.left)));
 return dit}"""

def check_touches_agrandies(page,entry,width):
    """En affichage agrandi, aucune touche n'en couvre une autre : la récitation de mémoire, et la fiche d'un verset dans la page de texte."""
    for z in ('1.15','1.3','1.5'):
        page.goto(entry+'#affichage')
        page.locator(f'input[name=lv-zoom][value="{z}"]').check()
        page.evaluate("location.hash='#apprendre'")
        page.locator('.ap-choix [data-s="67"],.ap-chips').first.wait_for()
        if page.locator('.ap-choix').count():page.locator('.ap-choix [data-s="67"]').click()
        page.get_by_role('button',name='Lancer').click()
        page.locator('.ap-bas .ap-micro').wait_for()
        page.wait_for_timeout(500)
        mal=page.evaluate(COUVERTES,'.ap-bas button')
        assert not mal,('récitation : touches couvertes',z,width,mal)
        page.evaluate("location.hash='#quran/67:1'")
        page.locator('.ql-outils [data-q=prefs]').click()
        page.locator('#q-modal [data-q=pref][data-k=layout][data-v=page]').click()
        page.locator('#q-modal [data-q=close].q-primary').click()
        page.locator('.q-page-text [data-q=page-verse]').nth(2).click()
        page.locator('.ql.ql-apercu .q-verse.q-current [data-q=fiche-fermer]').wait_for()
        page.wait_for_timeout(500)
        mal=page.evaluate(COUVERTES,'.q-verse.q-current .q-verse-gestes button')
        assert not mal,('fiche du verset : touches hors de portée',z,width,mal)
        page.locator('.q-verse.q-current [data-q=fiche-fermer]').click()
        page.wait_for_function("!document.querySelector('.ql').classList.contains('ql-apercu')")
    # Le plus petit téléphone, au plus grand puis à taille normale : le micro ne mord pas sur les mots.
    taille=page.viewport_size
    page.set_viewport_size({'width':min(taille['width'],320),'height':taille['height']})
    for z in ('1.5','1'):
        page.goto(entry+'#affichage')
        page.locator(f'input[name=lv-zoom][value="{z}"]').check()
        page.evaluate("location.hash='#apprendre'")
        page.get_by_role('button',name='Lancer').click()
        page.locator('.ap-bas .ap-micro').wait_for()
        page.wait_for_timeout(500)
        mal=page.evaluate(COUVERTES,'.ap-bas button')
        assert not mal,('récitation : touches couvertes',z,320,mal)
        # Un verset : « Explication » et « Note » côte à côte, sans passer sur le texte ; les six mots de la barre du bas et « Verset … » sans se toucher.
        page.evaluate("location.hash='#quran/2:255'")
        page.locator('.ql-outils [data-q=prefs]').click()
        page.locator('#q-modal [data-q=pref][data-k=layout][data-v=verse]').click()
        page.locator('#q-modal [data-q=close].q-primary').click()
        page.locator('.q-verse.q-current .q-verse-actions').wait_for()
        page.wait_for_timeout(300)
        mal=page.evaluate(SERRES)
        assert not mal,('verset et barres',z,320,mal)
        # Les préférences des wirds : des mots entiers, et les deux façons de compter dans leur cadre.
        page.evaluate("location.hash='#wirds'")
        page.locator('#wird-space [aria-label="Réglages des wirds"]').first.click()
        page.locator('#wird-space .wr-switch').first.scroll_into_view_if_needed()
        mal=page.evaluate(BRISES,'#wird-space .wr-block .wr-flex b')+page.evaluate(COUVERTES,'#wird-space .wr-switch button')+page.evaluate(COUPES)
        assert not mal,('préférences des wirds',z,320,mal)
    page.set_viewport_size(taille)

# Les mots d'une page dont les lettres se répartissent sur plusieurs lignes (un mot caché à l'écran ne compte pas).
MOTS="""()=>{const vus=[],m=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),g=document.createRange();
 while(m.nextNode()){const n=m.currentNode,e=n.parentElement;if(!e||!e.checkVisibility()||e.closest('script,style,svg,dialog:not([open]),[aria-hidden=true]')||e.closest('.dg-nom,.qb-live')?.offsetWidth<3)continue;
  for(const x of n.data.matchAll(/[\\p{L}\\p{N}’']{3,}/gu)){g.setStart(n,x.index);g.setEnd(n,x.index+x[0].length);
   if(new Set([...g.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>Math.round(r.top))).size>1)vus.push(x[0])}}
 return [...new Set(vus)].slice(0,8)}"""

def check_affichage(page,entry,width,capture):
    page.goto(entry+'#affichage')
    page.locator('.lv-toggle small').first.wait_for()
    pales=page.evaluate(PALES)
    assert not pales,('textes pâles',width,pales)
    page.locator('input[name=lv-zoom][value="1.3"]').check()
    page.locator('input[name=lv-contrast]').check()
    page.reload()
    assert page.evaluate("document.documentElement.classList.contains('lv-zoom')&&document.documentElement.classList.contains('lv-contrast')")
    for h in ['home','quran/live-intelligent','wirds']:
        page.evaluate(f"location.hash='#{h}'")
        page.wait_for_timeout(400)
        assert page.evaluate('document.scrollingElement.scrollWidth<=innerWidth+1'),h
    capture(page,f'Affichage-{width}')
    page.clock.set_fixed_time('2026-12-30T10:00:00Z')      # le portrait du jour au nom le plus long : le résultat ne dépend pas du jour de la recette
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1.5"]').check()
    for h in RUBRIQUES:
        page.evaluate(f"location.hash='#{h}'")
        page.wait_for_timeout(260)
        assert page.evaluate('document.scrollingElement.scrollWidth<=innerWidth+1'),(h,'agrandi',page.evaluate('document.scrollingElement.scrollWidth'),width)
        assert not page.evaluate(COUPES),(h,'agrandi',width,page.evaluate(COUPES))
        assert not page.evaluate(MOTS),(h,'mots coupés, agrandi',width,page.evaluate(MOTS))
    # Un message long garde sa marge des deux côtés, au lieu de toucher le bord de l'écran.
    bords=page.evaluate("""(()=>{const s=document.querySelector('#status'),avant=s.textContent;s.textContent='« Matlabu Shifâ » ajouté : 3 pages, à la suite des autres textes de ce Dollu.';
      const r=s.getBoundingClientRect();s.textContent=avant;return [r.width,r.left,innerWidth-r.right]})()""")
    assert bords[0]>120 and min(bords[1:])>=8,('message agrandi',width,bords)
    check_feuilles(page,entry,width)
    check_coran_agrandi(page,entry,width)
    check_touches_agrandies(page,entry,width)
    page.evaluate("localStorage.removeItem('turath.apprendre.1')")      # le passage commencé pour l'essai : la suite de la recette part sans apprentissage en cours
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1"]').check()
    page.locator('input[name=lv-contrast]').uncheck()
    assert not page.evaluate("document.documentElement.classList.contains('lv-zoom')")
    # Un téléphone réglé en grands caractères multiplie chaque taille de lettres, et la page le mesure en s'ouvrant : elle prend alors le rangement
    # de l'affichage agrandi, sans rien agrandir elle-même. Un réglage à peine plus grand ne change rien.
    page.add_init_script("""try{const fois=Number(sessionStorage.getItem('essai.texte')),vrai=getComputedStyle;
      if(fois)window.getComputedStyle=(e,p)=>e.style?.fontSize==='100px'?{fontSize:100*fois+'px'}:vrai(e,p)}catch{}""")
    for fois,grand in ((1.3,True),(1.15,False)):
        page.evaluate(f"sessionStorage.setItem('essai.texte','{fois}')")
        page.reload()
        vu=page.evaluate("(()=>{const h=document.documentElement;return [h.classList.contains('lv-zoom'),h.style.getPropertyValue('--lv-zoom'),h.style.getPropertyValue('--lv-texte')]})()")
        assert vu==[grand,'1',str(fois)],('grands caractères du téléphone',fois,vu)
    page.evaluate("sessionStorage.removeItem('essai.texte')")
    page.reload()
    assert not page.evaluate("document.documentElement.classList.contains('lv-zoom')||!!document.documentElement.style.getPropertyValue('--lv-texte')")
    print('PASS low vision display',width)
