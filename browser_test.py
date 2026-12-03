from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from time import monotonic
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import os, json, io, wave, struct, math

def wait_until(page, expression, description, timeout=10000):
    """Poll from Python; no in-page eval() and no CSP bypass."""
    deadline=monotonic()+timeout/1000
    while True:
        if page.evaluate(expression):
            return
        if monotonic() >= deadline:
            raise AssertionError(f'Délai dépassé : {description}')
        page.wait_for_timeout(100)

ROOT=Path(__file__).parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'dist')))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else ({'executable_path':'/usr/bin/chromium'} if Path('/usr/bin/chromium').exists() else {})),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1280,'height':800},accept_downloads=True)
    page=context.new_page(); errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'Content Security Policy' in msg.text else None)
    page.on('dialog',lambda dialog:dialog.accept())
    page.goto(url);page.get_by_role('heading',name='Le patrimoine, en héritage.').wait_for();print('PASS accueil web',flush=True)
    page.screenshot(path=str(ROOT/'preview.png'))
    page.get_by_role('link',name='Bibliothèque',exact=False).first.click();page.locator('#search').fill('الحديقة');assert page.locator('#result-count').inner_text()=='1 document(s)';print('PASS recherche arabe',flush=True)
    page.get_by_role('link',name='Lire',exact=True).click();page.locator('.arabic').wait_for();assert page.locator('.arabic').get_attribute('dir')=='rtl';page.get_by_role('checkbox',name='Traduction').uncheck();page.locator('.translation').wait_for(state='detached');page.get_by_role('button',name='Suivant →').click();page.get_by_text('PASSAGE 2 / 3').wait_for();page.get_by_role('button',name='♡ Favori').click();page.get_by_role('button',name='♥ Retirer').wait_for();page.reload();page.get_by_text('PASSAGE 2 / 3').wait_for();assert page.get_by_role('button',name='♥ Retirer').is_visible();assert not page.locator('.translation').count();print('PASS lecteur, réglages, favoris et reprise persistants',flush=True)
    page.get_by_role('link',name='Atelier local').click();raw='نُورٌ | Nūr | Lumière\n<script>alert(1)</script>'.encode();page.locator('#import-txt').set_input_files([{'name':'essai.txt','mimeType':'text/plain','buffer':raw},{'name':'second.txt','mimeType':'text/plain','buffer':b'Bonjour'}]);page.get_by_role('button',name='Importer les fichiers').click();page.get_by_role('heading',name='essai',exact=True).wait_for();page.get_by_role('heading',name='second',exact=True).wait_for();row=page.locator('.admin-row').filter(has=page.get_by_role('heading',name='essai',exact=True));row.get_by_role('link',name='Modifier').click();page.locator('[name=title]').fill('essai corrigé');page.get_by_role('button',name='Enregistrer la fiche').click();page.get_by_role('heading',name='essai corrigé').wait_for();row=page.locator('.admin-row').filter(has=page.get_by_role('heading',name='essai corrigé'));row.get_by_role('link',name='Modifier').click();page.get_by_role('heading',name='Historique (1)').wait_for();
    with page.expect_download() as info: page.get_by_role('button',name='Télécharger l’original').click()
    assert Path(info.value.path()).read_bytes()==raw;page.get_by_role('button',name='Restaurer',exact=True).click();page.get_by_role('heading',name='Historique (2)').wait_for();assert page.locator('[name=title]').input_value()=='essai';print('PASS import multiple, version, restauration et original exact',flush=True)
    page.get_by_role('link',name='Bibliothèque',exact=False).first.click();page.locator('#search').fill('essai');page.get_by_role('link',name='Lire',exact=True).click();page.get_by_role('button',name='Suivant →').click();page.get_by_text('<script>alert(1)</script>',exact=True).wait_for();assert page.locator('script').count()==1;print('PASS contenu hostile affiché en texte',flush=True)
    page.get_by_role('link',name='Préférences').click();
    with page.expect_download() as info: page.get_by_role('button',name='Exporter la collection').click()
    backup=Path(info.value.path()).read_bytes();assert len(json.loads(backup)['works'])==4
    page.locator('#restore-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"schemaVersion":999}'});page.get_by_role('button',name='Restaurer la sauvegarde').click();page.get_by_text('Restauration refusée',exact=False).wait_for();page.locator('#restore-file').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':backup});page.get_by_role('button',name='Restaurer la sauvegarde').click();page.get_by_text('Enregistré sur cet appareil.',exact=True).wait_for();print('PASS export, validation et restauration JSON',flush=True)
    page.locator('[data-nav=audio]').click()
    buf=io.BytesIO()
    with wave.open(buf,'wb') as wav:
        wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(8000);wav.writeframes(b''.join(struct.pack('<h',int(2000*math.sin(2*math.pi*220*i/8000))) for i in range(8000*5)))
    form=page.locator('#media-import');form.locator('[name=file]').set_input_files({'name':'test.wav','mimeType':'audio/wav','buffer':buf.getvalue()});form.locator('[name=title]').fill('Audio technique');form.locator('[name=source]').fill('Test généré');form.locator('[name=rights]').fill('Test');form.locator('[name=workId]').select_option('demo-ar');form.get_by_role('button',name='Conserver sur cet appareil').click();page.get_by_role('heading',name='Audio technique',exact=True).wait_for();page.get_by_role('button',name='Écouter',exact=True).click();wait_until(page, '() => Number.isFinite(document.querySelector("#studio-audio")?.duration) && document.querySelector("#studio-audio").duration > 4', 'métadonnées audio');page.evaluate('document.querySelector("#studio-audio").pause()');page.locator('[data-nav=karaoke]').click()
    cues={'cues':[{'start':0,'end':2,'index':0,'words':[0,.4,.8,1.2]},{'start':2,'end':4,'index':1,'words':[2,2.4,2.8,3.2]}]}
    page.locator('#timed-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(cues).encode()});page.get_by_role('button',name='Importer les repères').click();page.locator('.cue-row').nth(1).wait_for();page.get_by_role('button',name='Enregistrer les repères').click();page.get_by_text('Repères enregistrés localement.',exact=False).wait_for();page.evaluate('document.querySelector("#studio-audio").currentTime=2.7');expect(page.locator('.kara-ar .lit')).to_have_count(2, timeout=10000);page.screenshot(path=str(ROOT/'preview-karaoke.png'));print('PASS audio, import, sauvegarde et horloge réelle des mots',flush=True)
    page.locator('[data-nav=practice]').click();form=page.locator('#practice-form');form.locator('[name=title]').fill('Session test');form.locator('[name=steps]').fill('Texte personnel | 2\nAutre texte');form.get_by_role('button',name='Créer la session').click();page.locator('.count-pad').wait_for();page.locator('.count-pad').click();expect(page.locator('.count-pad span')).to_have_text('1', timeout=10000);page.locator('.count-pad').click();page.get_by_text('Autre texte',exact=True).wait_for();page.reload();page.get_by_role('button',name='Ouvrir',exact=True).click();page.get_by_text('Autre texte',exact=True).wait_for();page.screenshot(path=str(ROOT/'preview-practice.png'));print('PASS session personnelle et reprise',flush=True)
    page.locator('[data-nav=archives]').click();form=page.locator('#archive-form');form.locator('[name=file]').set_input_files(ROOT/'icon-192.png');form.locator('[name=title]').fill('Image test');form.locator('[name=source]').fill('Test');form.locator('[name=rights]').fill('Test');form.get_by_role('button',name='Conserver l’original').click();page.get_by_role('button',name='Ouvrir',exact=True).click();page.locator('#doc-view img').wait_for();expect(page.locator('#doc-view img')).to_have_js_property('naturalWidth', 192, timeout=10000);print('PASS import image et aperçu',flush=True)
    page.get_by_role('link',name='Préférences').click()
    wait_until(page, '() => !!navigator.serviceWorker.controller', 'activation du service worker');context.set_offline(True);page.reload();page.get_by_role('heading',name='Préférences').wait_for();page.get_by_role('link',name='Bibliothèque',exact=False).first.click();page.get_by_role('heading',name='essai',exact=True).wait_for();print('PASS rechargement hors connexion avec données',flush=True);context.set_offline(False)
    page.set_viewport_size({'width':360,'height':800});page.goto(url+'#home');page.get_by_role('heading',name='Le patrimoine, en héritage.').wait_for();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');page.screenshot(path=str(ROOT/'preview-mobile.png'));print('PASS largeur 360 px sans débordement horizontal',flush=True)
    assert not errors,errors;print('PASS aucune erreur JS ou CSP observée',flush=True)
    context.close();c=browser.new_context();f=c.new_page();f.goto((ROOT/'dist/index.html').as_uri());f.get_by_role('heading',name='Le patrimoine, en héritage.').wait_for();print('PASS HTML autonome file:// Chromium',flush=True);browser.close()
server.shutdown()
