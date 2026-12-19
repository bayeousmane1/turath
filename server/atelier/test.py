"""Exercise file:// in a fresh offline browser and verify the exported JSON using the Android core."""
from pathlib import Path
import tempfile, json, subprocess, sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'media'))
from check_browser import check_media
from playwright.sync_api import sync_playwright,expect
entry=Path(sys.argv[1]).resolve().as_uri()
out=Path('atelier-screens')
out.mkdir(exist_ok=True)
def check_assembly(page,width,out,folder):
    from check_browser import wav_bytes
    page.reload()
    root=Path(folder)/'Dossier'
    a=root/'Essais'/'A'
    b=root/'Essais'/'B'
    for d in [a,b]:d.mkdir(exist_ok=True,parents=True)
    (a/'Titre.txt').write_text('un\ndeux\ntrois\n')
    (b/'Titre.txt').write_text('autre texte\n')
    (a/'Titre--A.wav').write_bytes(wav_bytes(6))
    (a/'Titre--B.wav').write_bytes(wav_bytes(9))
    (a/'Titre--A.lrc').write_text('[00:00.00]a\n[00:02.00]b\n[00:04.00]c\n')
    (b/'Orphelin.mp3').write_bytes(b'invalid')
    csv='fichier;crédits;source;droits\nEssais/A/Titre--A.wav;Essai A;Banc de test;Privé\n'
    page.locator('#table').set_input_files(dict(name='droits.csv',mimeType='text/csv',buffer=csv.encode()))
    expect(page.locator('#tableinfo')).to_contain_text('1 notices')
    page.locator('#tree').set_input_files(root)
    expect(page.locator('#detail')).to_contain_text('2 sur 2 médias')
    expect(page.locator('#detail')).to_contain_text('Minutage joint')
    expect(page.locator('#detail')).to_contain_text('Essai A')
    page.locator('#detail summary').first.click()
    for k,v in [('credit','Essai B'),('origin','Local'),('rights','Privé')]:
        page.locator('#batch-audio-'+k).fill(v)
    page.screenshot(path=out/f'Associations-{width}.png')
    page.locator('#attach-selected').click()
    expect(page.locator('#list')).to_contain_text('2 audio · 0 pages')
    expect(page.locator('#err')).to_contain_text('Orphelin.mp3')
    page.locator('#shelf-report').click()
    expect(page.locator('.shelf-dossier')).to_have_count(2)
    page.locator('#shelf-search').fill('Essais B')
    expect(page.locator('.shelf-dossier')).to_have_count(1)
    page.get_by_role('button',name='Voir le dossier',exact=True).click()
    expect(page.locator('.book')).to_have_count(1)
    expect(page.locator('.book')).to_contain_text('Essais · B')
    page.locator('#shelf-reset').click()
    page.locator('#health').select_option('time')
    expect(page.locator('.book')).to_have_count(1)
    expect(page.locator('.book')).to_contain_text('Essais · A')
    expect(page.locator('#shelf-summary')).to_contain_text('Voix · 2')
    page.locator('#shelf-reset').click()
    expect(page.locator('.book')).to_have_count(2)
    page.locator('#shelf-report').click()
    page.screenshot(path=out/f'Fonds-{width}.png')
    page.locator('#close').click()
    print('PASS dashboard, authors, outstanding cue review, filter reset',width,flush=True)
    page.locator('#assemble').click()
    expect(page.locator('#detail')).to_contain_text('2 œuvres · 2 médias inclus')
    page.locator('#detail input[data-type=tracks]').nth(1).uncheck()
    expect(page.locator('#detail')).to_contain_text('1 média inclus · 1 exclus')
    page.locator('#collection-consent').check()
    page.screenshot(path=out/f'Transfert-{width}.png')
    with page.expect_download() as save:
        page.locator('#collection-download').click()
    path=Path(folder)/'Livraison.turath'
    save.value.save_as(path)
    subprocess.run(['node','-e',"""
      const fs=require('node:fs'),assert=require('node:assert/strict');
      const C=global.FondsCore=require('./server/android/edition/fonds-core.js');
      const S=global.Score=require('./server/media/score.js'),M=require('./server/media/edition.js');
      M.receive(new Blob([fs.readFileSync(process.argv[1])])).then(records=>{
        assert.equal(records.length,2);
        const first=records.find(x=>x.item.meta.author==='A');
        assert.equal(first.media.tracks.length,1);
        assert.equal(first.media.tracks[0].credit,'Essai A');
        assert.equal(first.media.tracks[0].cues[0][2],'file');
        assert.equal(records.find(x=>x.item.meta.author==='B').media,null);
      });
    """,str(path)],check=True)
    page.reload()
    page.locator('#reopen').set_input_files(path)
    expect(page.locator('.book')).to_have_count(2)
    expect(page.locator('#list')).to_contain_text('1 audio · 0 pages')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    print('PASS folder, two authors, audio credits and cues, selective transfer, Android decoding and reopen',width,flush=True)

def check_conductor(page,width,out,folder):
    page.locator('#conduct').click()
    expect(page.locator('.reg-tag')).to_contain_text('1 / 4')
    page.locator('#reg-speaker').select_option('5')
    expect(page.locator('.reg-tag')).to_contain_text('Voix E')
    with page.expect_download() as save:
        page.locator('#reg-save').click()
    sheet=Path(folder)/'refs.json'
    save.value.save_as(sheet)
    data=json.loads(sheet.read_bytes())
    assert len(data['steps'])==4 and data['steps'][0][2]==5
    assert 'Titre' not in sheet.read_text()
    page.locator('#reg-speaker').select_option('3')
    page.locator('#reg-load').set_input_files(sheet)
    expect(page.locator('.reg-tag')).to_contain_text('Voix E')
    page.screenshot(path=out/f'Conducteur-{width}.png')
    with page.context.expect_page(timeout=8000) as popup:
        page.locator('#reg-project').click()
    stage=popup.value
    expect(stage.locator('body')).to_have_text('')
    assert stage.evaluate('window.opener===null')
    page.locator('#reg-black').click()
    expect(stage.locator('header')).to_contain_text('Voix E')
    assert stage.locator('input,button,form,script,textarea,select').count()==0
    assert 'Banc de test' not in stage.locator('body').inner_text()
    before=stage.locator('body').inner_text()
    stage.keyboard.press('PageDown')
    expect(page.locator('.reg-tag')).to_contain_text('2 / 4')
    assert stage.locator('body').inner_text()!=before
    stage.screenshot(path=out/f'Projection-{width}.png')
    stage.keyboard.press('b')
    expect(stage.locator('body')).to_have_text('')
    stage.keyboard.press('b')
    expect(stage.locator('header')).to_be_visible()
    page.evaluate("window.print=()=>window.printable=document.querySelectorAll('#printcopy .printline').length")
    page.locator('#reg-print').click()
    assert page.evaluate("window.printable===4 && !document.getElementById('printcopy')")
    with stage.expect_event('close',timeout=7000):
        page.locator('#close').click()
    print('PASS private conductor, role override, references, blank projection, keyboard and shutdown',width,flush=True)

def check_volume(page,out,folder):
    import hashlib,time
    page.reload()
    def source(name,t):return dict(name=name,mimeType='text/plain',buffer=t.encode())
    page.locator('#files').set_input_files([source('A.txt','une'),source('B.txt','deux')])
    expect(page.locator('.book')).to_have_count(2)
    page.locator('#resume-import').check()
    page.locator('#files').set_input_files([source('A.txt','une'),source('B.txt','modifié'),source('C.txt','trois')])
    expect(page.locator('.book')).to_have_count(3)
    expect(page.locator('#err')).to_contain_text('texte différent')
    page.reload()
    data=[dict(path=f'QA/{i:05}.txt',meta=dict(folder='Essais',author=f'Groupe {i%40}',title=f'Fiche {i:05}'),
           text=f'Essai {i}',mode='line',checked=True) for i in range(10000)]
    compact=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
    path=Path(folder)/'10000.json'
    path.write_bytes(compact(dict(schema='turath-studio-1',data=data,checksum=hashlib.sha256(compact(data)).hexdigest())))
    started=time.monotonic()
    page.locator('#openwork').set_input_files(path)
    expect(page.locator('#selection')).to_contain_text('10000 sur 10000',timeout=120000)
    assert page.locator('.book').count()==50
    page.locator('#catalog-pages').get_by_role('button',name='Fin',exact=True).click()
    expect(page.locator('.book').last).to_contain_text('Fiche 09999')
    page.locator('#base [name=author]').fill('Lot vérifié')
    page.locator('#apply').click()
    expect(page.locator('#detailtitle')).to_contain_text('10000')
    expect(page.locator('#detail details')).to_have_count(50)
    page.locator('#detail').get_by_role('button',name='Fin',exact=True).click()
    page.locator('#detail summary').last.click()
    expect(page.locator('#detail details').last).to_contain_text('09999.txt')
    page.screenshot(path=out/'Controle-10000.png')
    page.get_by_role('button',name='Confirmer les changements').click()
    expect(page.locator('.book').last).to_contain_text('Lot vérifié')
    page.locator('#undo').click()
    expect(page.locator('.book').last).to_contain_text('Groupe 39')
    page.locator('#catalog-pages').get_by_role('button',name='Début',exact=True).click()
    expect(page.locator('.book').first).to_contain_text('Groupe 0')
    page.locator('#search').fill('09999')
    expect(page.locator('.book')).to_have_count(1)
    page.locator('#only').click()
    expect(page.locator('#selection')).to_contain_text('1 sur 10000')
    print('PASS resume, changed path, 10000 test records, preview, update, undo and isolate selection in',round(time.monotonic()-started,1),'s',flush=True)

with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    browser=pw.chromium.launch()
    for width,height in [(1366,920),(393,852)]:
        page=browser.new_page(viewport={'width':width,'height':height},locale='fr-FR',offline=True,accept_downloads=True)
        page.set_default_timeout(5500)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda msg:print(msg.text[:240]) if msg.type=='error' else None)
        page.on('request',lambda r: errors.append('network') if r.url.startswith(('http:','https:')) else None)
        page.goto(entry)
        expect(page.locator('#preset option')).to_have_count(7)
        page.screenshot(path=out/f'Studio-{width}.png')
        root=Path(folder)/'Lot'
        leaf=root/'Essais'/'Groupe'
        leaf.mkdir(exist_ok=True,parents=True)
        (leaf/'Texte.txt').write_text('un\ndeux\ntrois\n')
        (leaf/'Texte.ph.txt').write_text('A\nB\nC\n')
        (leaf/'Texte.tr.txt').write_text('1\n2\n3\n')
        (leaf/'Autre.txt').write_text('Bleu\nVert')
        (leaf/'Autre.tr.txt').write_text('Décalage')
        table=Path(folder)/'notices.csv'
        table.write_text('fichier;titre;source;édition;droits;crédits;langue\nTexte.txt;Essai;Banc de test;V1;Privé;QA;Français\n')
        page.locator('#table').set_input_files(table)
        expect(page.locator('#tableinfo')).to_contain_text('1 notices')
        page.locator('#tree').set_input_files(root)
        expect(page.locator('.book')).to_have_count(1)
        expect(page.locator('#list')).to_contain_text('Essais · Groupe')
        expect(page.locator('#list')).to_contain_text('3 traductions')
        expect(page.locator('#err')).to_contain_text('Décalage')
        page.get_by_role('button',name='Revoir',exact=True).click()
        expect(page.locator('#body')).to_have_value('un | A | 1\ndeux | B | 2\ntrois | C | 3')
        page.locator('#editfields [name=title]').fill('Essai contrôlé')
        page.locator('#edit button[type=submit]').click()
        expect(page.locator('.book')).to_contain_text('Essai contrôlé')
        page.locator('#consent').check()
        page.locator('#build').click()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        with page.expect_download() as downloaded:
            page.locator('#result button').first.click()
        dest=Path(folder)/'transfer.json'
        downloaded.value.save_as(dest)
        assert json.loads(dest.read_bytes())['items'][0]['meta']['title']=='Essai contrôlé'
        subprocess.run(['node','-e',"""const C=require('./server/android/edition/fonds-core.js');
            C.unpack(require('node:fs').readFileSync(process.argv[1],'utf8')).then(([v])=>{
              if(v.translated!==3||v.count!==3||C.missing(v).length)throw Error('Unexpected import');
            })""",str(dest)],check=True)
        page.screenshot(path=out/f'Lot-{width}.png')
        if width==1366:
            page.locator('#base [name=author]').fill('Autre équipe')
            page.locator('#apply').click()
            page.get_by_role('button',name='Confirmer les changements').click()
            expect(page.locator('.book')).to_contain_text('Autre équipe')
            page.locator('#undo').click()
            expect(page.locator('.book')).to_contain_text('Essais · Groupe')
            page.on('dialog',lambda dialog:dialog.accept())
            for key in ['savework','report']:
                with page.expect_download() as save:
                    page.locator('#'+key).click()
                save.value.save_as(Path(folder)/(key+'.json'))
            page.locator('#empty').click()
            expect(page.locator('.book')).to_have_count(0)
            page.locator('#openwork').set_input_files(Path(folder)/'savework.json')
            expect(page.locator('.book')).to_contain_text('Essai contrôlé')
            page.locator('#baseline').set_input_files(Path(folder)/'report.json')
            expect(page.locator('#detail')).to_contain_text('1 identiques')
            page.locator('#close').click()
            page.locator('#files').set_input_files(dict(name='Deux.txt',mimeType='text/plain',buffer=b'un\nnouveau\ndeux\ntrois'))
            expect(page.locator('.book')).to_have_count(2)
            page.locator('#compare').click()
            expect(page.locator('#detail')).to_contain_text('Seulement à droite')
            page.locator('#close').click()
            page.locator('#booklet').click()
            expect(page.locator('.printline')).to_have_count(7)
            page.evaluate("window.print=()=>window.printable=document.querySelectorAll('#printcopy .printline').length")
            page.get_by_role('button',name='Imprimer le livret').click()
            assert page.evaluate('window.printable===7 && !document.getElementById("printcopy")')
            page.locator('#detail select').select_option('refs')
            expect(page.locator('.paper')).to_contain_text('Références')
            expect(page.locator('.printline')).to_have_count(0)
            page.locator('#close').click()
            print('PASS preview, undo, local session restore, inventory, collation, booklet and bibliography',flush=True)
        if width==393:
            check_media(page,width,out,True,folder)
        check_assembly(page,width,out,folder)
        check_conductor(page,width,out,folder)
        if width==1366:check_volume(page,out,folder)
        assert not errors,errors
        print('PASS offline desktop preparation and import into Android core',width,flush=True)
        page.close()
    browser.close()
