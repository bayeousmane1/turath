"""Exercise actual IndexedDB, local editorial flow and simulated local speech. No real content."""
import json
from playwright.sync_api import expect

def check_fonds(page,entry,width,capture):
    def act(key):return page.locator('#f-root [data-f="'+key+'"]').first
    def select(key,value):page.locator('#f-root [data-f="'+key+'"][data-v="'+value+'"]').click()
    page.goto(entry+'#home')
    page.locator('main .f-access').click()
    expect(page.locator('.f-shelf')).to_have_count(6)
    capture(page,'Fonds-'+str(width))
    select('add','1')
    expect(page.locator('#f-import [name=author]')).to_have_value('El-Hadj Malick Sy')
    page.locator('#f-preset').select_option('3')
    expect(page.locator('#f-import [name=author]')).to_have_value('')
    page.locator('#f-preset').select_option('-1')
    for k,v in dict(folder='Essais',author='Équipe QA',lang='Français').items():
        page.locator('#f-import [name='+k+']').fill(v)
    page.locator('#f-import details summary').first.click()
    for k in ['source','rights','edition']:
        page.locator('#f-import [name='+k+']').fill('Test technique')
    act('template').click()
    expect(page.locator('[data-f=forget]')).to_be_visible()
    capture(page,'Import-'+str(width))
    def doc(name,body):
        return dict(name=name,mimeType='text/plain',buffer=body.encode())
    content='Un deux trois\nBleu vert rouge\nUn deux trois'
    page.locator('#f-files').set_input_files([doc('Essai_A.txt',content),doc('Doublon.txt',content),
        doc('Essai_B.tsv','Texte\tlecture\ttraduction'),doc('inconnu.exe','NA')])
    act('preview').click()
    expect(page.locator('#f-stage')).to_contain_text('2 disponible(s) · 1 doublon(s) · 1 erreur(s)')
    act('save').click()
    expect(page.locator('.f-item')).to_have_count(2)
    page.reload()
    page.locator('#f-query').fill('vert')
    expect(page.locator('.f-item')).to_have_count(0)
    act('scan').click()
    expect(page.locator('.f-item')).to_have_count(1)
    act('c-add').click()
    expect(act('c-add')).to_be_disabled()
    act('lexicon').click()
    expect(page.locator('.fc-entry')).to_have_count(1)
    expect(page.locator('.fc-entry')).to_contain_text('Bleu vert rouge')
    page.reload()
    act('lexicon').click()
    expect(page.locator('.fc-entry')).to_have_count(1)
    act('hit').click()
    expect(page.locator('#f-verse')).to_contain_text('Bleu vert rouge')
    act('mark').click()
    expect(act('mark')).to_have_attribute('aria-pressed','true')
    act('follow').click()
    expect(page.locator('#f-voice')).to_contain_text('inactif')
    page.evaluate("""() => {
      window.commands=[];
      window.TurathNativeVoice={postMessage:s=>commands.push(JSON.parse(s))};
      window.phrase=(id,text)=>TurathNativeVoice.onmessage({data:JSON.stringify({event:'result',windowId:id,text,final:true})});
    }""")
    select('move','-1')
    act('listen').click()
    assert page.evaluate('commands[0].local && commands[0].action==="start"')
    page.evaluate("phrase(1,'bleu vert rouge')")
    expect(page.locator('#f-choices')).to_contain_text('confirmer')
    expect(page.locator('#f-verse')).to_contain_text('Un deux trois')
    page.locator('#f-auto').select_option('exact')
    page.evaluate("phrase(2,'bleu vert rouge')")
    expect(page.locator('#f-verse')).to_contain_text('Bleu vert rouge')
    page.evaluate("phrase(3,'un deux trois')")
    expect(page.locator('#f-verse')).to_contain_text('Bleu vert rouge')
    expect(page.locator('#f-choices')).to_contain_text('Suite')
    act('rewind').click()
    expect(page.locator('#f-verse')).to_contain_text('Un deux trois')
    expect(page.locator('#f-auto')).to_have_value('manual')
    page.locator('#f-auto').select_option('near')
    page.evaluate("phrase(4,'vert rouge un deux')")
    expect(page.locator('#f-verse')).to_contain_text('Passage 1 sur 3')
    act('hold').click()
    page.evaluate("phrase(5,'bleu vert rouge')")
    expect(page.locator('#f-verse')).to_contain_text('Passage 1 sur 3')
    expect(page.locator('#f-choices')).to_contain_text('figé')
    act('hold').click()
    page.evaluate("phrase(6,'trois bleu vert')")
    expect(page.locator('#f-verse')).to_contain_text('Passage 2 sur 3')
    expect(page.locator('#f-choices')).to_contain_text('1 → 2')
    capture(page,'Suivi-'+str(width))
    page.get_by_role('link',name='Fermer le Direct').click()
    expect(page.locator('#f-voice')).to_have_count(0)
    assert page.evaluate("commands.at(-1).action==='stop'")
    expect(act('mark')).to_have_attribute('aria-pressed','true')
    page.locator('#f-root a.t-inline').click()
    select('decide','submitted')
    expect(page.locator('#f-root .f-stamp')).to_contain_text('À relire')
    page.locator('#f-who').fill('Essais')
    page.locator('#f-why').fill('Test de relecture')
    select('decide','reviewed')
    expect(page.locator('#f-root .f-stamp')).to_contain_text('Relu localement')
    page.locator('#f-root a[href*="fonds/m-"]').click()
    page.locator('#f-edit [name=body]').fill(content+'\nDernier passage')
    act('revise').click()
    expect(page.locator('#f-root .f-stamp')).to_contain_text('Brouillon')
    act('carry').click()
    expect(page.locator('#f-diff [data-keep]:checked')).to_have_count(1)
    act('merge').click()
    expect(page.locator('#f-diff')).to_contain_text('Repères copiés')
    act('diff').click()
    expect(page.locator('#f-diff')).to_contain_text('Dernier passage')
    act('restore').click()
    expect(page.locator('#f-root')).to_contain_text('v3 · 3 passages')
    page.evaluate("window.TurathSave={postMessage:s=>window.bundle=JSON.parse(s)}")
    act('export').click()
    page.wait_for_function('window.bundle?.schema==="turath-fonds-v1"')
    pack=page.evaluate('JSON.stringify(bundle)')
    assert 'marks' not in pack and 'Test de relecture' not in pack and len(json.loads(pack)['items'])==1
    page.locator('#f-who').fill('Essais')
    page.locator('#f-why').fill('Retrait QA')
    select('decide','withdrawn')
    page.once('dialog',lambda dialog:dialog.accept())
    act('purge').click()
    expect(page.locator('.f-item')).to_have_count(1)
    act('lexicon').click()
    expect(page.locator('#f-results')).to_contain_text('0 passages')
    select('add','-1')
    page.locator('#f-files').set_input_files(doc('transfert.json',pack))
    act('preview').click()
    act('save').click()
    expect(page.locator('#f-root')).to_contain_text('v1 · 3 passages')
    expect(page.locator('#f-root .f-stamp')).to_contain_text('Brouillon')
    page.locator('#f-root a[href*="fonds/r-"]').click()
    def practice(key):return page.locator('#wp-session [data-p="'+key+'"]')
    practice('add').click()
    practice('due').click()
    practice('hint').click()
    expect(page.locator('#wp-session [role=status]')).to_contain_text('Un deux')
    page.locator('#wp-answer').fill('Un deux quatre')
    practice('reveal').click()
    expect(page.locator('#wp-session')).to_contain_text('Dans la réponse')
    capture(page,'Memoriser-'+str(width))
    practice('known').click()
    practice('home').click()
    page.reload()
    expect(page.locator('#wp-session')).to_contain_text('2 à revoir aujourd’hui')
    page.locator('#f-root a.t-inline').click()
    print('PASS recall, hint, comparison, schedule, safe revision transfer',width,flush=True)
    print('PASS private batch, catalogue, reading, live work, decisions, restore, withdrawal, transfer',width,flush=True)
def check_collection(page,entry,width,capture):
    import subprocess
    from pathlib import Path
    from check_browser import wav_bytes
    raw=subprocess.run(['node','-e',"""
      const fs=require('node:fs');
      const C=global.FondsCore=require('./android/edition/fonds-core.js');
      const S=global.Score=require('./media/score.js'),M=require('./media/edition.js');
      (async()=>{
        const work=await C.prepare({title:'Support sonore',author:'Alpha',folder:'Essais'},'un\\ndeux\\ntrois','line');
        const other=await C.prepare({title:'Extrait sans son',author:'Beta',folder:'Documents'},'bleu\\nvert','line');
        const track=await M.mediaFile(new File([fs.readFileSync(0)],'test.wav'),'audio');
        const cues=[[0,2000,'file'],[2000,4000,'file'],[4000,6000,'file']];
        const media={sum:work.sum,tracks:[{...track,duration:6000,peaks:[],cues,credit:'QA',origin:'Test',rights:'Test'}],folios:[]};
        const file=await M.collection([{work,media},{work:other}]);
        process.stdout.write(Buffer.from(await file.arrayBuffer()));
      })();
    """],input=wav_bytes(6),capture_output=True,check=True,cwd=Path(__file__).resolve().parents[1]).stdout
    page.goto(entry+'#fonds/ajout')
    page.locator('#f-files').set_input_files(dict(name='Lot.turath',mimeType='application/octet-stream',buffer=raw))
    page.locator('[data-f=preview]').click()
    expect(page.locator('#f-stage')).to_contain_text('2 disponible(s) · 0 doublon(s) · 0 erreur(s)')
    expect(page.locator('#f-stage')).to_contain_text('1 lecture(s)')
    capture(page,'Collection-'+str(width))
    page.locator('[data-f=save]').click()
    page.locator('#f-query').fill('Support sonore')
    page.get_by_role('link',name='Support sonore',exact=True).click()
    page.locator('#f-root a[href*="fonds/a-"]').click()
    expect(page.locator('#mr-kind')).to_contain_text('Repère importé')
    page.locator('[data-m=next]').click()
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    page.reload()
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    print('PASS mixed multimedia collection, separate authors, saved cue and edition',width,flush=True)
# A mobile file provider may revoke a URI after selection. The database must
    # contain independent bounded byte blocks, not a handle to the picker.
    def blocks():
        return page.evaluate("""() => new Promise((ok,no)=>{
          const open=indexedDB.open('turath-fonds-v1');
          open.onerror=()=>no(open.error);
          open.onsuccess=()=>{
            const db=open.result,tr=db.transaction(['binary','media']);
            const all=tr.objectStore('binary').getAll(),meta=tr.objectStore('media').getAll();
            tr.oncomplete=()=>{
              db.close();
              ok([all.result.length,all.result.every(v=>v instanceof ArrayBuffer&&v.byteLength<=49152),
                meta.result.every(v=>[...v.tracks,...v.folios].every(x=>!x.blob))]);
            };
          }
        })""")
    count,small,independent=blocks()
    assert count>3 and small and independent
    page.locator('#f-root a.t-inline').click()
    page.locator('#f-root a[href*="fonds/m-"]').click()
    page.locator('#f-edit [name=title]').fill('Support sonore corrigé')
    page.locator('[data-f=revise]').click()
    page.locator('[data-f=carry]').click()
    page.locator('#wp-duplicate').check()
    page.locator('[data-f=merge]').click()
    expect(page.locator('#f-diff')).to_contain_text('Repères copiés')
    page.locator('#f-root a[href*="fonds/a-"]').click()
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    assert blocks()==[count,True,True]
    page.locator('[data-m=save]').click()
    expect(page.locator('#mr-notice')).to_contain_text('enregistrée')
    updated=blocks()[0]
    assert updated>count
    page.locator('#f-root a.t-inline').click()
    page.locator('#f-who').fill('Test')
    page.locator('#f-why').fill('Fin de test')
    page.locator('[data-f=decide][data-v=withdrawn]').click()
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('[data-f=purge]').click()
    expect(page.locator('#f-query')).to_be_visible()
    assert blocks()[0]<count
    print('PASS storage blocks, version reuse, independent save and purge',width,flush=True)
