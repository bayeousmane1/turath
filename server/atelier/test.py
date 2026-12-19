"""Exercise file:// in a fresh offline browser and verify the exported JSON using the Android core."""
from pathlib import Path
import tempfile, json, subprocess, sys
from playwright.sync_api import sync_playwright,expect
entry=Path(sys.argv[1]).resolve().as_uri()
out=Path('atelier-screens')
out.mkdir(exist_ok=True)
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
        assert not errors,errors
        print('PASS offline desktop preparation and import into Android core',width,flush=True)
        page.close()
    browser.close()
