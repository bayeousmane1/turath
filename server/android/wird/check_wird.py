"""Navigate only synthetic fixtures or the built-in reference outlines."""
from playwright.sync_api import expect
import hashlib,json,base64,struct,zlib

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

def check_wird(page,entry,width,capture):
    root=page.locator('#wird-space')
    q=root.locator
    def click(a,v=None):
        q('[data-w="'+a+'"]'+('' if v is None else '[data-v="'+v+'"]')).first.click()
    def photo(key):
        capture(page,'Wird-'+key+'-'+str(width))
        assert root.evaluate("e=>[e,e.querySelector('.wr-body'),e.querySelector('.wr-flow')].filter(Boolean).every(x=>x.scrollWidth<=x.clientWidth+2)")
    page.goto(entry+'#home')
    page.locator('.t-short a[href="#wirds"]').click()
    # No gate: the catalogue opens first, tracking stays an option.
    expect(q('[data-w="choose"]')).to_have_count(0)
    if width in (360,1280):
        expect(q('#wr-import')).to_have_count(1)
        photo('Carnets')
        page.evaluate('raw=>turathWirdCatalog(raw)',catalogue())
        expect(q('.wr-voie')).to_have_count(2)
        expect(q('.wr-wcard')).to_have_count(2)
        expect(q('[data-w="catalog"]')).to_have_text('Mettre à jour')
        photo('Catalogue')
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
        click('resume')
        expect(q('.wr-count strong')).to_have_text('3')
        click('next')
        click('finish')
        expect(q('.wr-finale.is')).to_be_visible()
        photo('Fin')
        click('tab','shelf')
        expect(q('.wr-resume')).to_have_count(0)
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
    click('count')
    expect(q('.wr-count strong')).to_have_text('2')
    click('mat')
    expect(q('.wr-mat')).to_have_count(0)
    click('minus')
    expect(q('.wr-count strong')).to_have_text('1')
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
    click('tab','edit')
    for k,v in [('title','Essai privé'),('group','Test'),('source','Avec accord'),('lines','3 | Texte | Tester | test')]:
        q('#wr-'+k).fill(v)
    click('draft');click('install')
    expect(q('h1')).to_have_text('Essai privé')
    print('PASS wird import, restart, source, zoom, correction, warning, separate slots and composer',width,flush=True)
