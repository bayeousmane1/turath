"""Non-recording microphone feedback. Session IDs, audio frames and ASR stay unchanged."""
from pathlib import Path

def once(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)

def meter(java):
    path=java/'NativeQuranVoice.java'
    s=path.read_text()
    method=(Path(__file__).parent/'level.java').read_text()
    s=once(s,'    private final class Session {',method+'    private final class Session {')
    s=once(s,'AudioWindow window=new AudioWindow();','AudioWindow window=new AudioWindow();int peak=0,levelSamples=0;')
    s=once(s,'AudioWindow.Chunk chunk=window.push(buf,n);',"""
                    for(int i=0;i<n;i++)peak=Math.max(peak,Math.abs((int)buf[i]));
                    levelSamples+=n;
                    if(levelSamples>=RATE/10){reportLevel(this,peak);peak=0;levelSamples=0;}
                    AudioWindow.Chunk chunk=window.push(buf,n);""")
    path.write_text(s)

def controls(s):
    s=once(s,'return {init,markup,mounted,leave,nativeClass,prayerWindow};',"""
    function lastKeys(){
      return !active&&stopped&&session?session.snapshot().events.map(item=>item.key):[];
    }
    return {init,markup,mounted,leave,nativeClass,prayerWindow,lastKeys};""")
    s=once(s,'replaceMarkup(box,html);if(prayerMode)',"""
      if(!active&&stopped&&!quiet&&!prayerMode&&s.events.length){
        const total=new Set(s.events.map(item=>item.key)).size;
        const plural=total>1?'s':'';
        html='<a class="t-recap" href="#revision/direct"><span><strong>Revoir la séance</strong><small>'+
          total+' verset'+plural+' distinct'+plural+' · sans microphone</small></span><span aria-hidden="true">→</span></a>'+html;
      }
      replaceMarkup(box,html);if(prayerMode)""")
    s=once(s,"function download(log){const url=", """function download(log){
      if(window.TurathSave&&location.origin==='https://appassets.androidplatform.net'){
        if(active)throw Error('Arrête le Direct avant d’exporter tes références.');
        window.TurathSave.postMessage(JSON.stringify(log));return;
      }
      const url=""")
    s=once(s,"Suivi intelligent V4 · correspondance estimée, pas une vérification de récitation","Correspondance proposée · à vérifier")
    s=once(s,'<p id="live-current"',"""<div class="t-meter" hidden>
      <meter id="voice-level" min="0" max="10" value="0" aria-label="Niveau du microphone"></meter>
      <span id="voice-level-label">Microphone</span>
      </div><p id="live-current" """)
    s=once(s,"if(m.event==='start')this.onstart?.();","""if(m.event==='level'&&Number.isInteger(m.level)&&active&&!finishing){
       const meter=$('#voice-level');
       if(meter&&meter.closest('.live-shell')){
        meter.parentElement.hidden=false;
        meter.value=Math.min(10,Math.max(0,m.level));
        const text=meter.value===0?'Silence':meter.value<=3?'Son faible':meter.value===10?'Son très fort':'Son détecté';
        if($('#voice-level-label').textContent!==text)$('#voice-level-label').textContent=text;
       }
       return;
      }
      if(m.event==='start')this.onstart?.();""")
    s=once(s,"const e=$('#live-phase');","""if(!active||finishing){
       const meter=$('#voice-level');
       if(meter){meter.value=0;meter.parentElement.hidden=true}
      }
      const e=$('#live-phase');""")
    s=once(s,'<div class="live-controls">', '<details class="t-adjust"><summary>Options d’écoute et de lecture</summary><div class="live-controls">')
    s=once(s,'</div><details class="live-settings" id="live-mic-settings">','</div></details><details class="live-settings" id="live-mic-settings">')
    s=once(s,'Microphone, confidentialité et diagnostic','Microphone et confidentialité')
    s=once(s,'Tester / importer une transcription déjà obtenue','Analyser une transcription')
    s=once(s,"<a href=\"#quran/${v.key}\">Lire le verset →</a>", """<a href="#quran/${v.key}">Lire le verset</a>${!provisional&&!active?`<a href="#revision/${v.key}">Réviser ce passage</a>`:''}""")
    s=once(s,"function mounted(){if(intelligent)","""function mounted(){
      // Remounting creates an unchecked box. Never carry consent from a previous page.
      privateSave=false;
      showPh=false;translationFirst=true;
      if(intelligent)""")
    return s
