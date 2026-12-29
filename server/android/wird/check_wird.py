"""Navigate only synthetic fixtures or the built-in reference outlines."""
from playwright.sync_api import expect
import hashlib,json,base64,re,struct,zlib
from controles import attendre,lisible

def example():
    def block(k,buf):
        return struct.pack('>I',len(buf))+k+buf+struct.pack('>I',zlib.crc32(k+buf))
    png=b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>IIBBBBB',200,280,8,2,0,0,0))
    png+=block(b'IDAT',zlib.compress((b'\0'+b'\xff\xf9\xe5'*200)*280))+block(b'IEND',b'')
    rows=[dict(title='Essai de lecture',group='Essais',source='Banc de test',modes=['pair','combined'],
        pages=['data:image/png;base64,'+base64.b64encode(png).decode()],
        steps=[dict(name='Essai A',n=3,ar='دائرة زرقاء',ph='Essai A',tr='Essai traduit',page=1,top=2400,bottom=5800),
               dict(name='Essai B',n=1,ar='سطر',warn='Vérifier la source.')])]
    send=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
    return send(dict(schema='turath-wird-1',entries=rows,checksum=hashlib.sha256(send(rows)).hexdigest()))

def catalogue():
    """A published catalogue as the Android activity hands it over: synthetic texts only."""
    send=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
    def pack(rows):return dict(schema='turath-wird-1',entries=rows,checksum=hashlib.sha256(send(rows).encode()).hexdigest())
    # As stored by Postgres jsonb: keys sorted by length then name, which breaks the export checksum.
    def jsonb(x):return {k:jsonb(x[k]) for k in sorted(x,key=lambda k:(len(k),k))} if isinstance(x,dict) else [jsonb(v) for v in x] if isinstance(x,list) else x
    step=lambda name,n:dict(name=name,n=n,ar='سطر تجريبي',ph='satr tajribi',tr='Ligne d’essai')
    row=lambda title,group,steps:dict(title=title,group=group,source='Banc de test',modes=['once'],steps=steps)
    a='00000000-0000-4000-8000-00000000000a';b='00000000-0000-4000-8000-00000000000b'
    return send(dict(list=[dict(id=a,voie='Voie Alpha',title='Essai du matin',summary='Deux versions de démonstration.',position=1,versions=2),
                           dict(id=b,voie='Voie Beta',title='Essai du soir',summary='Une version.',position=1,versions=1)],
                     packs=[dict(id=a,pack=jsonb(pack([row('Courte','Voie Alpha',[step('Essai A',3)]),row('Longue','Voie Alpha',[step('Essai A',3),step('Essai B',1)])]))),
                            dict(id=b,pack=jsonb(pack([row('Essai du soir','Voie Beta',[step('Essai C',2)])])))]))

# La lecture d'un passage vue en affichage agrandi : taille de l'arabe, part de l'écran laissée au texte, touches hors de l'écran ou sous une autre (celles que le texte fait défiler ne comptent pas).
LECTURE_AGRANDIE="""e=>{const W=innerWidth,H=innerHeight,f=e.querySelector('.wr-flow').getBoundingClientRect();
 return {arabe:parseFloat(getComputedStyle(e.querySelector('.wr-ar')).fontSize),place:+((f.bottom-f.top)/H).toFixed(2),
  touches:[...e.querySelectorAll('[data-w]')].filter(b=>b.checkVisibility()).map(b=>{const r=b.getBoundingClientRect(),n=b.dataset.w+(b.dataset.v?' '+b.dataset.v:'');
   if(r.left<-1.5||r.right>W+1.5)return n+' hors de l’écran';
   if(b.closest('.wr-flow')&&(r.bottom>f.bottom+1||r.top<f.top-1))return '';
   if(r.top<-1.5||r.bottom>H+1.5)return n+' hors de l’écran';
   const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !t||t===b||b.contains(t)||t.contains(b)?'':n+' sous '+(t.dataset.w||t.className)}).filter(Boolean)}}"""
# Les petits mots sous le compte (« Touche pour compter ») : de combien de pixels ils sortent du cercle intérieur du compteur, là où passent l'arc et les perles.
MOTS_DU_COMPTE="""b=>{const r=b.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,rayon=r.width*.34;
 return [...b.querySelectorAll('.wr-center small')].filter(e=>e.textContent.trim()).map(e=>{const g=document.createRange();g.selectNodeContents(e);
  return [e.textContent.trim(),Math.round(Math.max(...[...g.getClientRects()].flatMap(c=>[[c.left,c.top],[c.right,c.top],[c.left,c.bottom],[c.right,c.bottom]]).map(([x,y])=>Math.hypot(x-cx,y-cy)))-rayon)]}).filter(m=>m[1]>2)}"""

def check_wird(page,entry,width,capture):
    root=page.locator('#wird-space')
    q=root.locator
    def click(a,v=None):
        q('[data-w="'+a+'"]'+('' if v is None else '[data-v="'+v+'"]')).first.click()
    def photo(key):
        capture(page,'Wird-'+key+'-'+str(width))
        assert root.evaluate("e=>[e,e.querySelector('.wr-body'),e.querySelector('.wr-flow')].filter(Boolean).every(x=>x.scrollWidth<=x.clientWidth+2)")
    def creer(theme):
        """L'onglet « Créer » : un nom, des passages en cartes, un rythme ; rien d'autre n'est exigé. Textes d'essai seulement."""
        oui=lambda d:d.accept()
        click('tab','edit')
        expect(q('[data-w="tab"][data-v="edit"]')).to_have_text('Créer')
        expect(q('[data-w="tab"][data-v="edit"]')).to_have_class('wr-b is')
        assert 'telier' not in root.inner_text()
        expect(q('.wr-creer h1')).to_have_text('Ton wird, passage par passage')
        expect(q('#wr-title')).to_have_value('')
        expect(q('.wr-pas')).to_have_count(1)
        expect(q('[data-w="pas-retire"],[data-w="pas-haut"],[data-w="pas-bas"]')).to_have_count(0)  # un seul passage : rien à retirer ni à déplacer
        expect(q('[data-w="pas-vide"]')).to_be_hidden()
        assert q('.wr-origine').evaluate('e=>!e.open') and q('.wr-plusieurs').evaluate('e=>!e.open')
        # Rien ne part sans nom ni texte : le message dit ce qui manque, et le curseur va dans le champ en cause.
        click('draft');expect(q('.wr-error')).to_have_text('Donne un nom à ton wird.');expect(q('#wr-title')).to_be_focused()
        q('#wr-title').fill('Essai privé')
        click('draft');expect(q('.wr-error')).to_have_text('Écris le texte d’au moins un passage.');expect(q('.wr-pas-ar').first).to_be_focused()
        q('.wr-pas-ar').first.fill('Tester')
        expect(q('.wr-error')).to_have_text('Écris le texte d’au moins un passage.')
        # Le nombre de répétitions : deux boutons, jamais sous 1 ; un champ vidé repart de 1.
        click('pas-moins','0');expect(q('.wr-pas-n').first).to_have_value('1')
        expect(q('.wr-error')).to_be_empty()
        click('pas-plus','0');click('pas-plus','0');expect(q('.wr-pas-n').first).to_have_value('3')
        q('.wr-pas-n').first.fill('');click('pas-plus','0');expect(q('.wr-pas-n').first).to_have_value('1')
        q('.wr-pas-n').first.fill('10000');click('pas-plus','0');expect(q('.wr-pas-n').first).to_have_value('10000')
        q('.wr-pas-n').first.fill('20000');click('draft')
        expect(q('.wr-error')).to_have_text('Passage 1 : le nombre de répétitions va de 1 à 10 000.');expect(q('.wr-pas-n').first).to_be_focused()
        q('.wr-pas-n').first.fill('3')
        # Un deuxième passage, qu'on monte puis qu'on redescend : le texte et le nombre suivent leur carte.
        click('pas-ajoute')
        expect(q('.wr-pas')).to_have_count(2)
        expect(q('.wr-pas-ar').nth(1)).to_be_focused()
        expect(q('[data-w="pas-vide"]')).to_be_visible()
        # Une carte qui n'a qu'une traduction est signalée, pas écartée en silence ; une carte vide, elle, ne compte pas.
        q('.wr-pas-plus summary').nth(1).click();q('.wr-pas-tr').nth(1).fill('Sans texte')
        click('draft');expect(q('.wr-error')).to_have_text('Passage 2 : écris le texte à lire.');expect(q('.wr-pas-ar').nth(1)).to_be_focused()
        q('.wr-pas-tr').nth(1).fill('')
        q('.wr-pas-ph').nth(1).fill('Second essai')  # la phonétique seule suffit : tout le monde n'écrit pas l'arabe
        click('pas-haut','1')
        expect(q('.wr-pas-ph').first).to_have_value('Second essai');expect(q('.wr-pas-n').nth(1)).to_have_value('3')
        expect(q('[data-w="pas-bas"]').first).to_be_focused()
        click('pas-bas','0')
        expect(q('.wr-pas-ar').first).to_have_value('Tester');expect(q('.wr-pas-n').first).to_have_value('3')
        # Plusieurs lignes collées d'un tableau deviennent des cartes, barres verticales ou tabulations.
        q('.wr-plusieurs summary').click()
        q('#wr-lines').fill('2 | Intitulé | Encore | encore | Essai traduit\n1\tSuite\tFin')
        click('pas-colle')
        expect(q('.wr-pas')).to_have_count(4)
        expect(q('.wr-pas-nom').nth(2)).to_have_value('Intitulé');expect(q('.wr-pas-tr').nth(2)).to_have_value('Essai traduit')
        expect(q('.wr-pas-ar').nth(3)).to_have_value('Fin')
        assert q('.wr-pas-plus').nth(2).evaluate('e=>e.open') and q('.wr-pas-plus').first.evaluate('e=>!e.open')
        page.once('dialog',oui)
        click('pas-retire','3')
        expect(q('.wr-pas')).to_have_count(3)
        # Une ligne mal formée est refusée, avec son numéro, et rien n'est ajouté.
        q('.wr-plusieurs summary').click()
        q('#wr-lines').fill('zéro | Sans nombre | Texte')
        click('pas-colle')
        expect(q('.wr-error')).to_contain_text('Ligne 1')
        expect(q('.wr-pas')).to_have_count(3)
        q('#wr-lines').fill('')
        q('.wr-plusieurs summary').click()
        # Le rythme en pastilles : un seul choisi à la fois.
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Matin et soir')
        click('rythme','once')
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_count(1)
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Une séance')
        # Chaque bouton se touche du doigt, et l'en-tête garde son titre à côté du médaillon.
        petits=q('.wr-body').evaluate("e=>[...e.querySelectorAll('button,summary,.wr-file')].filter(b=>b.checkVisibility()).map(b=>{const r=b.getBoundingClientRect();return [b.dataset.w||b.textContent.trim().slice(0,20),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[1]<43.5||x[2]<43.5)")
        assert not petits,petits
        assert q('.wr-creer').evaluate("e=>{const t=e.querySelector('h1').getBoundingClientRect(),m=e.querySelector('.wr-plume').getBoundingClientRect();return t.right<=m.left&&m.width>=60&&Math.abs(m.width-m.height)<1}")
        q('.wr-body').evaluate('e=>e.scrollTop=0')
        photo('Creer-'+theme)
        q('.wr-body').evaluate('e=>e.scrollTop=e.scrollHeight')
        photo('Creer-bas-'+theme)
        # En affichage agrandi, l'écran tient toujours : rien ne dépasse en largeur, chaque bouton reste entier, le brouillon est là.
        page.evaluate("location.hash='#affichage'");page.locator('input[name=lv-zoom][value="1.5"]').check()
        page.evaluate("location.hash='#wirds'");click('tab','edit')
        expect(q('.wr-pas')).to_have_count(3)
        assert page.evaluate("getComputedStyle(document.body).zoom")=='1.5'
        assert q('.wr-body').evaluate("e=>e.scrollWidth<=e.clientWidth+1&&[...e.querySelectorAll('*')].every(x=>!x.checkVisibility()||x.getBoundingClientRect().right<=e.getBoundingClientRect().right+1)")
        assert q('.wr-top').evaluate("e=>{const b=[...e.children].filter(x=>x.checkVisibility()).map(x=>x.getBoundingClientRect());return b.every((r,i)=>!i||r.left>=b[i-1].right-1)}")  # la barre du haut ne se chevauche pas
        petits=q('.wr-body').evaluate("e=>[...e.querySelectorAll('button,summary,.wr-file')].filter(b=>b.checkVisibility()).map(b=>{const r=b.getBoundingClientRect();return [b.dataset.w||b.textContent.trim().slice(0,20),Math.round(r.width),Math.round(r.height)]}).filter(x=>x[1]<43.5||x[2]<43.5)")
        assert not petits,petits
        photo('Creer-agrandi-'+theme)
        page.evaluate("location.hash='#affichage'");page.locator('input[name=lv-zoom][value="1"]').check()
        page.evaluate("location.hash='#wirds'")
        # Changer d'onglet ne perd pas ce qui est écrit ; quitter l'écran et y revenir non plus.
        click('tab','shelf');click('tab','edit')
        expect(q('#wr-title')).to_have_value('Essai privé');expect(q('.wr-pas')).to_have_count(3)
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Une séance')
        q('.wr-pas-ph').nth(1).fill('Second essai, relu')
        attendre(page,"(localStorage.getItem('turath.awrad.brouillon.1')||'').includes('relu')")
        page.reload()
        click('tab','edit')
        expect(q('#wr-title')).to_have_value('Essai privé');expect(q('.wr-pas')).to_have_count(3)
        expect(q('.wr-pas-ph').nth(1)).to_have_value('Second essai, relu');expect(q('.wr-pas-ar').nth(1)).to_have_value('');expect(q('.wr-pas-n').first).to_have_value('3')
        expect(q('.wr-pas-tr').nth(2)).to_have_value('Essai traduit')
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Une séance')
        expect(q('[data-w="pas-vide"]')).to_be_visible()
        # L'aperçu avant d'enregistrer, déplié : sans intitulé, un passage porte son numéro ; sans origine, le wird est rangé dans « Mes carnets ».
        click('draft')
        expect(q('h2')).to_have_text('Vérifier mon wird')
        expect(q('.wr-block.wr-copy p').first).to_have_text('Mes carnets · 3 passages · Une séance')
        expect(q('.wr-block.wr-copy small').first).to_have_text('Saisi sur cet appareil')
        assert q('.wr-block.wr-copy details').first.evaluate('e=>e.open')
        expect(q('.wr-inspect')).to_have_count(3)
        expect(q('.wr-inspect b').nth(0)).to_have_text('1. Passage 1 · × 3')
        expect(q('.wr-inspect b').nth(1)).to_have_text('2. Passage 2 · × 1');expect(q('.wr-inspect').nth(1)).to_contain_text('Second essai, relu')
        expect(q('.wr-inspect b').nth(2)).to_have_text('3. Intitulé · × 2')
        expect(q('.wr-inspect').nth(2)).to_contain_text('Essai traduit')
        photo('Creer-apercu-'+theme)
        # « Modifier » ramène à l'écran, intact.
        click('back','edit')
        expect(q('#wr-title')).to_have_value('Essai privé');expect(q('.wr-pas')).to_have_count(3)
        click('draft');click('install')
        expect(q('h1')).to_have_text('Essai privé')
        # Le wird enregistré, le brouillon est oublié : « Créer » repart d'une page blanche.
        assert page.evaluate("localStorage.getItem('turath.awrad.brouillon.1')") is None
        if not q('[data-w="tab"][data-v="edit"]').count():
            click('back','shelf')  # en lecture seule, le wird enregistré s'ouvre sur sa fiche
        click('tab','edit')
        expect(q('#wr-title')).to_have_value('');expect(q('.wr-pas')).to_have_count(1);expect(q('.wr-pas-ar')).to_have_value('')
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Matin et soir')
        # La copie pour modifier reprend tout le texte, traduction comprise, et dit ce qu'elle ne reprend pas.
        click('tab','shelf')
        q('.wr-voie.own .wr-wcard',has_text='Essai privé').first.click()
        if q('[data-w="prep"][data-v="3"]').count():
            click('prep','3')  # avec le suivi, une préparation précède le texte
        expect(q('.wr-ring,.wr-count').first).to_be_visible()
        click('about')
        expect(q('h1')).to_have_text('Essai privé')
        expect(q('[data-w="copy"]')).to_have_text('Dupliquer pour le modifier')
        click('copy')
        expect(q('#wr-title')).to_have_value('Essai privé · copie')
        expect(q('.wr-pas')).to_have_count(3)
        expect(q('.wr-pas-tr').nth(2)).to_have_value('Essai traduit');expect(q('.wr-pas-nom').nth(2)).to_have_value('Intitulé')
        expect(q('.wr-pas-ph').nth(1)).to_have_value('Second essai, relu');expect(q('.wr-pas-ar').nth(1)).to_have_value('')  # le passage en phonétique seule est recopié
        expect(q('.wr-pas-nom').nth(0)).to_have_value('')  # un intitulé qui n'était que le numéro n'est pas recopié
        assert q('.wr-pas-plus').first.evaluate('e=>!e.open') and q('.wr-pas-plus').nth(2).evaluate('e=>e.open')
        expect(q('.wr-note')).to_contain_text('Copie du texte seul')
        assert q('.wr-origine').evaluate('e=>e.open')
        expect(q('#wr-group')).to_have_value('Mes carnets');expect(q('#wr-source')).to_have_value('Saisi sur cet appareil')
        expect(q('.wr-rythmes [aria-pressed="true"]')).to_have_text('Une séance')
        photo('Creer-copie-'+theme)
        # « Effacer ce brouillon » demande confirmation, puis rend une page blanche.
        page.once('dialog',lambda d:d.dismiss())
        click('pas-vide')
        expect(q('#wr-title')).to_have_value('Essai privé · copie')
        page.once('dialog',oui)
        click('pas-vide')
        expect(q('#wr-title')).to_have_value('');expect(q('.wr-pas')).to_have_count(1);expect(q('.wr-note')).to_have_count(0)
        expect(q('[data-w="pas-vide"]')).to_be_hidden()
        assert page.evaluate("localStorage.getItem('turath.awrad.brouillon.1')") is None

    page.goto(entry+'#home')
    page.locator('.t-short a[href="#wirds"]').click()
    # No gate: the catalogue opens first, tracking stays an option.
    expect(q('[data-w="choose"]')).to_have_count(0)
    if width in (360,1280):
        expect(q('#wr-import')).to_have_count(1)
        # Les voies livrées avec l'application sont là sans réseau ni réception, dans leur ordre ; le catalogue reste proposé pour les autres.
        livre=page.evaluate("fetch('wird/embarque.json').then(r=>r.json()).then(x=>({voies:x.voies,wirds:x.list.length}))")
        expect(q('.wr-voie h2')).to_have_text(livre['voies'])
        expect(q('.wr-wcard')).to_have_count(livre['wirds'])
        expect(q('[data-w="catalog"]')).to_have_text('Recevoir le catalogue')
        expect(q('.wr-cat-note')).to_have_text('Ces voies sont déjà dans l’application. Le catalogue en ajoute d’autres.')
        # À la première ouverture, les wirds prennent la clarté choisie pour toute l'application.
        assert 'night' not in root.get_attribute('class').split()
        page.evaluate("[localStorage.removeItem('turath.awrad.local.1'),localStorage.setItem('turath.reglages.1',JSON.stringify({theme:'emerald'}))]")
        page.reload()
        expect(root).to_have_class(re.compile(r'\bnight\b'))
        page.evaluate("[localStorage.removeItem('turath.awrad.local.1'),localStorage.removeItem('turath.reglages.1')]")
        page.reload()
        expect(root).not_to_have_class(re.compile(r'\bnight\b'))
        # Revenir sur l'onglet ne les pose pas une seconde fois.
        page.evaluate("location.hash='#home'")
        page.locator('.t-short a[href="#wirds"]').click()
        expect(q('.wr-wcard')).to_have_count(livre['wirds'])
        photo('Carnets')
        # Le catalogue reçu fait foi : il remplace ce qui était livré, et la note s'en va.
        page.evaluate('raw=>turathWirdCatalog(raw)',catalogue())
        expect(q('.wr-voie')).to_have_count(2)
        expect(q('.wr-cat-note')).to_have_count(0)
        expect(q('.wr-wcard')).to_have_count(2)
        expect(q('[data-w="catalog"]')).to_have_text('Mettre à jour')
        photo('Catalogue')
        # Le site ou le serveur manque : ce qui est déjà là reste, et l'écran dit ce qu'il en est.
        recu=json.loads(catalogue());envoi=lambda **x:json.dumps(dict(dict(list=None,packs=[],copie=None),**x))
        plus_tard=[dict(m,changed='2999-01-01T00:00:00+00:00') for m in recu['list']]
        for raw,mots in ((None,'Catalogue indisponible pour l’instant. Vérifie la connexion, ou réessaie plus tard.'),
                         (envoi(),'Catalogue indisponible pour l’instant. Vérifie la connexion, ou réessaie plus tard.'),
                         (envoi(list=plus_tard),'2 wirds n’ont pas pu être reçus. Réessaie plus tard.'),
                         (envoi(copie=dict(recu,pris='2026-01-01T00:00:00Z')),'Rien de nouveau pour l’instant. Réessaie plus tard.')):
            page.evaluate('raw=>turathWirdCatalog(raw)',raw)
            expect(q('.wr-error')).to_have_text(mots)
            expect(q('.wr-wcard')).to_have_count(2)
        # Une copie du site plus récente que la dernière réception suffit : elle met à jour, et dit de quand elle est.
        page.evaluate('raw=>turathWirdCatalog(raw)',envoi(copie=dict(pris='2999-06-10T12:00:00Z',list=recu['list'][1:],packs=recu['packs'][1:])))
        expect(q('.wr-error')).to_have_text('Catalogue à jour au 10 juin · 1 wird.')
        expect(q('.wr-wcard')).to_have_count(1)
        # Un wird illisible ne chasse pas celui de l'appareil.
        page.evaluate('raw=>turathWirdCatalog(raw)',json.dumps(dict(recu,packs=[recu['packs'][0],dict(id=recu['list'][1]['id'],pack=dict(schema='turath-wird-1',entries=[{}]))])))
        expect(q('.wr-error')).to_have_text('Catalogue à jour · 2 wirds · 1 ignoré(s).')
        expect(q('.wr-wcard')).to_have_count(2)
        page.evaluate('raw=>turathWirdCatalog(raw)',catalogue())
        expect(q('.wr-error')).to_have_text('Catalogue à jour · 2 wirds.')
        click('voie','Voie Beta')
        expect(q('.wr-wcard')).to_have_count(1)
        click('voie','')
        # One tap on a card opens the text, ready to count.
        q('.wr-wcard').first.click()
        expect(q('.wr-ring')).to_be_visible()
        expect(q('[data-w="tab"][data-v="log"]')).to_have_count(0)
        click('count')
        photo('Chapelet')
        expect(q('.wr-count strong')).to_have_text('1')
        # La place se garde à chaque compte : le bouton Retour du téléphone, ou l'application fermée, ne la perdent pas.
        # De la lecture, Retour ramène à la liste, comme la flèche de l'écran ; de la liste, il quitte les wirds.
        page.go_back()
        expect(q('.wr-wcard')).to_have_count(2)
        expect(q('.wr-resume')).to_be_visible()
        page.go_back()
        page.locator('.t-short a[href="#wirds"]').click()
        click('resume')
        expect(q('.wr-count strong')).to_have_text('1')
        page.reload()
        click('resume')
        expect(q('.wr-count strong')).to_have_text('1')
        click('count');click('count')
        expect(q('[data-w="finish"]')).to_be_visible()
        click('list');click('return')
        click('about')
        expect(q('.wr-tabs button')).to_have_count(2)
        expect(q('[data-w="use"]')).to_have_count(0)
        photo('Fiche')
        click('return')
        expect(q('.wr-ring')).to_be_visible()
        click('leave')
        expect(q('.wr-wcard')).to_have_count(2)
        # An open session is kept as a bookmark, even without tracking.
        page.reload()
        expect(q('.wr-resume')).to_be_visible()
        photo('Reprendre')
        # La flèche de « Reprendre » est au milieu de son anneau.
        ecart=q('.wr-resume-ring').evaluate("e=>{const c=x=>{const r=x.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]},a=c(e.querySelector('svg')),b=c([...e.querySelectorAll('svg')].pop());return Math.hypot(a[0]-b[0],a[1]-b[1])}")
        assert ecart<4,ecart
        click('resume')
        expect(q('.wr-count strong')).to_have_text('3')
        click('next')
        click('finish')
        expect(q('.wr-finale.is')).to_be_visible()
        photo('Fin')
        click('tab','shelf')
        expect(q('.wr-resume')).to_have_count(0)
        creer('jour')
        print('PASS wird catalogue, reading without tracking, resume and composer',width,flush=True)
        return
    click('settings');click('choose-open');click('choose','device')
    q('#wr-import').set_input_files({'name':'QA.json','mimeType':'application/json','buffer':example()})
    click('install')
    photo('Journee')
    click('settings');click('counter','number');expect(q('[data-w="counter"][data-v="number"].is')).to_have_count(1);click('counter','beads');click('toggle','skip');click('toggle','volume');click('back','home')
    click('begin','am')
    photo('Preparation')
    click('prep','3')
    photo('Passage')
    click('count');click('count');click('minus')
    expect(q('.wr-count strong')).to_have_text('1')
    assert page.evaluate('turathVolumeKey(true)')
    expect(q('.wr-count strong')).to_have_text('1')
    assert page.evaluate('turathVolumeKey(false)')
    expect(q('.wr-count strong')).to_have_text('2')
    click('minus')
    click('mat')
    expect(q('.wr-mat')).to_be_visible()
    assert q('.wr-mat').evaluate("e=>{const r=e.getBoundingClientRect();return r.top<=0&&r.height>=innerHeight-1&&r.width>=innerWidth-1}")
    assert q('.wr-mat .wr-flow').evaluate("e=>e.scrollHeight<=e.clientHeight+1")
    assert q('.wr-mat .wr-ar').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=30")
    capture(page,'Wird-PleinEcran-'+str(width))
    # Le plein écran est sombre, même quand le reste est clair : son texte s'y lit.
    assert 'night' not in root.get_attribute('class').split()
    lisible(page,'#wird-space .wr-mat','wird en plein écran, thème clair',degrades=True)
    # Téléphone couché : tous les gestes restent à l'écran.
    taille=page.viewport_size
    page.set_viewport_size({'width':740,'height':360})
    page.wait_for_timeout(200)
    dehors=q('.wr-mat').evaluate("e=>[...e.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>[b.getAttribute('aria-label')||b.textContent.trim(),b.getBoundingClientRect()]).filter(([,r])=>r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1).map(([n,r])=>n+' '+[r.left,r.top,r.right,r.bottom].map(Math.round))")
    assert not dehors,('téléphone couché, gestes hors de l’écran',dehors)
    page.set_viewport_size(taille)
    click('count')
    expect(q('.wr-count strong')).to_have_text('2')
    click('mat')
    expect(q('.wr-mat')).to_have_count(0)
    click('minus')
    expect(q('.wr-count strong')).to_have_text('1')
    # En affichage agrandi, la lecture reste entière : l'arabe garde au moins sa taille de l'écran normal, le texte a sa place au-dessus du compteur, aucune touche n'est hors de l'écran ni sous une autre.
    normal=q('.wr-ar').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)")
    for z in ('1.3','1.5'):
        page.evaluate("location.hash='#affichage'");page.locator(f'input[name=lv-zoom][value="{z}"]').check()
        page.evaluate("location.hash='#wirds'");click('begin','am')
        expect(q('.wr-count strong')).to_have_text('1')
        page.wait_for_timeout(300)
        vu=q('.wr-reader').evaluate(LECTURE_AGRANDIE)
        assert vu['arabe']*float(z)>=normal-.5 and vu['place']>=.3 and not vu['touches'],(z,width,normal,vu)
        # Le compteur a rapetissé : ses petits mots restent dans le cercle au lieu de passer sur les perles, même avec les lettres plus étroites d'un téléphone.
        page.evaluate("document.styleSheets[0].insertRule('#wird-space .wr-center small{letter-spacing:-.07em!important}',document.styleSheets[0].cssRules.length)")
        mots=q('.wr-bead-hit').evaluate(MOTS_DU_COMPTE)
        page.evaluate("document.styleSheets[0].deleteRule(document.styleSheets[0].cssRules.length-1)")
        assert not mots,('mots du compteur',z,width,mots)
    page.evaluate("location.hash='#affichage'");page.locator('input[name=lv-zoom][value="1"]').check()
    page.evaluate("location.hash='#wirds'")
    page.reload()
    click('begin','am')
    expect(q('.wr-count strong')).to_have_text('1')
    click('layer','tr')
    expect(q('.wr-tr')).to_have_text('Essai traduit')
    expect(q('.wr-ar')).to_have_count(0)
    click('layer','src')
    expect(q('.wr-folio img')).to_have_js_property('complete',True)
    click('page')
    click('zoom','50')
    expect(q('.wr-mark')).to_be_visible()
    click('return')
    click('layer','both')
    click('correct')
    q('#wr-adjust').fill('3')
    click('apply')
    expect(q('.wr-ring circle.ok')).to_have_count(3)
    click('next')
    expect(q('[data-w="count"]')).to_be_disabled()
    click('ack');click('count')
    expect(q('[data-w="finish"]')).to_be_visible()
    click('finish');click('tab','home')
    expect(q('.wr-session.complete')).to_have_count(1)
    click('begin','pm');click('prep','3')
    expect(q('.wr-count strong')).to_have_text('0')
    click('night')
    photo('Nuit')
    click('leave');click('tab','log');click('view','past')
    expect(q('[data-w=history]')).to_have_count(1)
    creer('nuit')
    print('PASS wird import, restart, source, zoom, correction, warning, separate slots and composer',width,flush=True)
