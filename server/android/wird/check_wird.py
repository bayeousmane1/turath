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

def check_wird(page,entry,width,capture):
    root=page.locator('#wird-space')
    q=root.locator
    def click(a,v=None):
        q('[data-w="'+a+'"]'+('' if v is None else '[data-v="'+v+'"]')).first.click()
    def photo(key):
        capture(page,'Wird-'+key+'-'+str(width))
        assert root.evaluate("e=>[e,e.querySelector('.wr-body'),e.querySelector('.wr-flow')].filter(Boolean).every(x=>x.scrollWidth<=x.clientWidth+2)")
    page.locator('.w-access').click()
    expect(q('[data-w="choose"]')).to_have_count(3)
    photo('Choix')
    if width in (360,1280):
        click('choose','read')
        expect(q('#wr-import')).to_have_count(1)
        photo('Carnets')
        click('info','dailyq')
        click('use','once')
        expect(q('[data-w="tab"][data-v="log"]')).to_have_count(0)
        click('begin','daily')
        expect(q('.wr-ring')).to_be_visible()
        click('count')
        photo('Chapelet')
        expect(q('.wr-count strong')).to_have_text('1')
        click('counter','number')
        expect(q('.wr-hit .wr-count strong')).to_have_text('1')
        click('counter','beads')
        click('leave')
        page.reload()
        click('begin','daily')
        expect(q('.wr-count strong')).to_have_text('0')
        click('leave')
        return
    click('choose','device')
    q('#wr-import').set_input_files({'name':'QA.json','mimeType':'application/json','buffer':example()})
    click('install')
    photo('Journee')
    click('settings');click('toggle','skip');click('back','home')
    click('begin','am')
    photo('Preparation')
    click('prep','3')
    photo('Passage')
    click('count');click('count');click('minus')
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
    click('ack');click('count');click('next')
    expect(q('[data-w="finish"]')).to_be_visible()
    click('finish');click('tab','home')
    expect(q('.wr-session.complete')).to_have_count(1)
    click('begin','pm');click('prep','3')
    expect(q('.wr-count strong')).to_have_text('0')
    click('night');click('focus')
    photo('Nuit')
    click('leave');click('tab','log');click('view','past')
    expect(q('[data-w=history]')).to_have_count(1)
    click('tab','edit')
    for k,v in [('title','Essai privé'),('group','Test'),('source','Avec accord'),('lines','3 | Texte | Tester | test')]:
        q('#wr-'+k).fill(v)
    click('draft');click('install')
    expect(q('h1')).to_have_text('Essai privé')
    print('PASS wird import, restart, source, zoom, correction, warning, separate slots and composer',width,flush=True)
