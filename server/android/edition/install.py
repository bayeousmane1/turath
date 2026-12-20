"""Apply the reader edition after the voice patches, before hashing the inline assets."""
from pathlib import Path
import sys
from direct import controls
from stage import stage
from importlib.util import spec_from_file_location,module_from_spec
src=Path(__file__).parent
root=Path(sys.argv[1]).resolve()

def edit(name, transform):
    path=root/name
    original=path.read_text()
    changed=transform(original)
    assert changed!=original,name
    path.write_text(changed)

def once(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)

def app(s):
    head,rest=s.split("function home(){",1)
    old,tail=rest.split("function library(",1)
    assert "daily-hero" in old
    # Fresh installations open on documented material. Leave saved collections intact.
    head=once(head,'let state=Core.initial(),','let state={...Core.initial(),works:[]},')
    # Native assets are packaged and have no browser service worker.
    tail=once(tail,"if(/^https?:$/.test(location.protocol))","if(!nativeEdition&&/^https?:$/.test(location.protocol))")
    tail=once(tail,"function download(name,data,type){const url=","""function download(name,data,type){
      if(nativeEdition&&window.TurathSave&&type==='application/json'&&typeof data==='string'){
        window.TurathSave.postMessage(data);return;
      }
      const url=""")
    tail=once(tail,"main.innerHTML=p==='quran'?", """main.innerHTML=p==='vertical'?Regie.slot():p==='famille'?Famille.page():p==='affichage'?Affichage.page():p==='home'&&Famille.on()?Famille.home():p==='wirds'?WirdSpace.slot():p==='fonds'||Fonds.following(p,id)?Fonds.render():p==='admin'?Fonds.invite()+admin():p==='patrimoine'?patrimoine(id):p==='revision'?revision(id):p==='trouver'?findPage():p==='quran'?""")
    tail=once(tail,"const p=page||'home';","const p=page||'home';if(Famille.guard(p))return;")
    tail=once(tail,"if(p==='quran')Quran.mounted(id)","if(p==='quran'&&!Fonds.following(p,id))Quran.mounted(id)")
    tail=once(tail,"Facsimile.mounted()}","Facsimile.mounted();salonMount(p,id);Regie.mount(document.getElementById('rg'));Fonds.mounted(p,id);WirdSpace.mount(document.getElementById('wird-space')).catch(err=>{const box=document.getElementById('wird-space');if(box)box.textContent=err.message})}")
    tail=once(tail,"const current=a.dataset.nav===","const current=a.dataset.nav==="+"(p==='quran'&&id==='live-intelligent'?'quran/live-intelligent':")
    tail=once(tail,"?'discover':p);if(current)","?'discover':p));if(current)")
    modules='\n'.join((src/name).read_text() for name in ('famille.js','affichage.js','review.js','review-ui.js','salon.js','fonds-core.js','../../media/score.js','../../media/edition.js','../../media/room.js','../regie/player.js','fonds-store.js','mentor.js','concordance.js','practice-works.js','fonds-ui.js','../wird/engine.js','../wird/library.js','../wird/awrad.js'))
    return (src/'art.js').read_text()+'\n'+head+modules+'\nfunction library('+tail

def quran(s):
    s=once(s,"return {init,render,mounted,beforeRender};", """function reading(){
  let started=false;
  try{started=!!localStorage.getItem(key)}catch{}
  return {current:vKey(state.last),corpus:getCorpus(),started};
}
return {init,render,mounted,beforeRender,reading};""")
    s=once(s,'Lire, comprendre,<br>retrouver.','Le Saint Coran')
    s=once(s,'V4 · suivi contextuel expérimental','Écoute sur cet appareil')
    s=once(s,'<a href="#quran/voice">Identifier</a>','<a href="#revision">Réviser</a><a href="#quran/voice">Identifier</a>')
    return s

def direct(s):
    a=s.index('<section class="live-intro">')
    b=s.index('<div class="live-statusbar">',a)
    s=s[:a]+"""<section class="live-intro">
      <p class="live-eyebrow">${intelligent?'Sur cet appareil':'Recherche continue'}</p>
      <h1>${intelligent?'Direct intelligent':'Écoute continue'}</h1>
      <p>Pour le Coran, compare le passage proposé au texte. <a href="#fonds">Suivre une autre œuvre</a></p>
      <p class="q-note">${intelligent?'Reconnaissance expérimentale. Le bruit peut modifier le résultat. <a href="#quran/live">Mode classique</a>':'<a href="#quran/live-intelligent">Passer au Direct intelligent</a>'}</p>
    </section>"""+s[b:]
    s=once(s,"LIVE · SUIVI INTELLIGENT","TURÂTH · DIRECT")
    s=once(s,"LIVE · RECHERCHE CONTINUE","TURÂTH · ÉCOUTE")
    s=once(s,'<div class="live-orbit">','<div class="t-signal" aria-hidden="true">${Array.from({length:31},()=>"<i></i>").join("")}</div><div class="live-orbit">')
    # Reader controls kept intact.
    return s

edit('app.js',app)
edit('template.html',lambda s:once(s,'<a href="#settings" data-nav="settings">','<a href="#affichage" data-nav="affichage">◐ <span>Affichage</span></a><a href="#famille" data-nav="famille">◍ <span>Mode familial</span></a><a href="#settings" data-nav="settings">'))
edit(next(f.name for f in root.glob('*.js') if '<h1>Mon espace de pratique</h1>' in f.read_text()),lambda s:once(s,'<h1>Mon espace de pratique</h1>', '<h1>Mon espace de pratique</h1><a class="t-go" href="#wirds">Mes wirds</a>'))
edit('quran.js',quran)
edit('live.js',lambda s:stage(controls(direct(s))))
edit('style.css',lambda s:s+'\n'+(src/'edition.css').read_text()+'\n'+(src/'stage.css').read_text()+'\n'+(src/'famille.css').read_text()+'\n'+(src/'fonds.css').read_text()+'\n'+(src/'../../media/room.css').read_text()+'\n'+(src/'../wird/awrad.css').read_text()+'\n'+(src/'../regie/player.css').read_text())
print('Installed app navigation, reading room, guided revision and Direct edition.')

spec=spec_from_file_location("internal",src/"../regie/internal.py")
refs=module_from_spec(spec)
spec.loader.exec_module(refs)
for path in root.glob('*.js'):
    original=path.read_text()
    if any(term in original for term in ('atlas-query','projection.html','target="_blank"')):
        changed=refs.internal(original)
        if changed!=original:path.write_text(changed)
