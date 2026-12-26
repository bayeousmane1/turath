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

def check_affichage(page,entry,width,capture):
    page.goto(entry+'#affichage')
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
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1"]').check()
    page.locator('input[name=lv-contrast]').uncheck()
    assert not page.evaluate("document.documentElement.classList.contains('lv-zoom')")
    print('PASS low vision display',width)
