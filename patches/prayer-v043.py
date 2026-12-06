from pathlib import Path
def rep(name,old,new):
    p=Path(name); s=p.read_text(encoding="utf-8")
    assert s.count(old)==1,(name,old,s.count(old))
    p.write_text(s.replace(old,new),encoding="utf-8")
rep("live.js","languageView='both',fontScale=1;","languageView='both',fontScale=1,prayerMode=false,prayerAnchor=null;")
rep("live.js","function markup(){","""// The reader follows engine events, never an elapsed-time estimate.
function prayerWindow(c,s,p){
 const last=s.events.at(-1),v=last&&c.byKey(last.key);
 if(!v)return {rows:[],anchor:null,stableNext:null};
 const rows=[v];for(let j=1;j<=3;j++){const next=c.byId(v.i+j);if(!next||next.s!==v.s)break;rows.push(next)}
 const stableNext=p?.stable&&!p.approximate&&!s.review&&rows[1]?.key===p.key?p.key:null;
 return {rows,anchor:v.key,stableNext};
}
function prayerMarkup(s){
 const {rows,anchor,stableNext}=prayerWindow(c,s,preview);
 if(!anchor)return '<p class="live-empty">Récite ou écoute : le premier verset reconnu ouvrira automatiquement la lecture.</p>';
 const paused=!!s.review||!!s.pending||(intelligent&&!s.tracking);
 return '<p class="prayer-state">'+(!active?'Micro arrêté · dernier repère':paused?'Synchronisation incertaine · dernier repère conservé':'Suivi sur le dernier verset reconnu')+'</p>'+
 rows.map((v,i)=>'<article class="live-verse prayer-verse '+(i===0?'prayer-current':v.key===stableNext?'prayer-stable':'prayer-next')+'" data-prayer-key="'+esc(v.key)+'" '+(i===0?'aria-current="true"':'')+'><div class="live-ref"><span>'+esc(c.data.surahs[v.s-1].name)+' · '+esc(v.key)+'</span><small>'+(i===0?'Dernier verset reconnu':v.key===stableNext?'Fragment stable · provisoire':'À venir · non reconnu')+'</small></div><p class="q-ar" dir="rtl" lang="ar">'+esc(v.ar)+'</p>'+(v.fr?'<p class="live-fr">'+esc(v.fr)+'</p><small>Traduction du sens · Hamidullah · non commercial</small>':'')+'</article>').join('')+
 (rows.length<4?'<p class="q-note">Fin de sourate proche · attente de la prochaine reconnaissance.</p>':'');
}
function markup(){""")
rep("live.js", 'aria-label="Options de lecture">', 'aria-label="Options de lecture">'+chr(36)+"""{b('prayer','Mode Prière','aria-pressed="false" class="prayer-toggle"')}"""+chr(36)+"""{b('prayer-stop','Arrêter écoute','class="prayer-stop"')}""")
rep("live.js","root.classList.toggle('live-active',active);","""root.classList.toggle('live-active',active);root.classList.toggle('live-prayer',prayerMode);const pb=root.querySelector('[data-live=prayer]');if(pb){pb.setAttribute('aria-pressed',String(prayerMode));pb.textContent=prayerMode?'Quitter Prière':'Mode Prière';}""")
rep("live.js","let html=quiet?","let html=prayerMode?prayerMarkup(s):quiet?")
rep("live.js","if(!quiet&&(s.pending||s.ignored))","if(!prayerMode&&!quiet&&(s.pending||s.ignored))")
rep("live.js","replaceMarkup(box,html);const r=","""replaceMarkup(box,html);if(prayerMode){const anchor=prayerWindow(c,s,preview).anchor;if(anchor!==prayerAnchor){prayerAnchor=anchor;if(active&&anchor)box.scrollIntoView({block:'start',behavior:'instant'})}}const r=""")
rep("live.js","if($('#live-wake')?.checked&&navigator.wakeLock)","if(!wake&&(prayerMode||$('#live-wake')?.checked)&&navigator.wakeLock)")
rep("live.js","if(g!==generation||!active)await w.release();","if(g!==generation||!active||wake||(!prayerMode&&!$('#live-wake')?.checked))await w.release();")
rep("live.js","case 'stop':finishListening()","case 'prayer-stop':case 'stop':finishListening()")
rep("live.js","case 'focus':readingFocus","""case 'prayer':prayerMode=!prayerMode;prayerAnchor=null;quiet=false;if(prayerMode){readingFocus=false;if(active)requestWake(generation)}else if(!$('#live-wake')?.checked)releaseWake();paint();break;case 'focus':readingFocus""")
rep("live.js","e.target.checked&&active?requestWake(generation):releaseWake()","(e.target.checked||prayerMode)&&active?requestWake(generation):releaseWake()")
rep("live.js","quiet=false;readingFocus=false}","quiet=false;readingFocus=false;prayerMode=false;prayerAnchor=null}")
rep("live.js","return {init,markup,mounted,leave,nativeClass};","return {init,markup,mounted,leave,nativeClass,prayerWindow};")
# Android WebView may not implement the web wake lock; keep screen awake for native live sessions.
rep("NativeQuranVoice.java","session=new Session(reply);session.start();","session=new Session(reply);web.setKeepScreenOn(true);session.start();")
rep("NativeQuranVoice.java","public void stop(){Session s=session;session=null;","public void stop(){web.setKeepScreenOn(false);Session s=session;session=null;")
rep("NativeQuranVoice.java","session=null;s.cancel();","session=null;web.setKeepScreenOn(false);s.cancel();")
p=Path("style.css")
with p.open("a",encoding="utf-8") as f:f.write("""
/* Prayer reader: keep the current reference and look-ahead in canonical order. */
.live-prayer .live-intro,.live-prayer .live-history,.live-prayer>.live-settings,.live-prayer .live-controls{display:none}
.live-prayer .live-stage{min-height:110px!important;gap:8px}
.live-prayer .live-reader-tools{position:sticky;top:0;z-index:5;background:var(--q-bg,#17221c);padding:8px;border-radius:12px}
.live-shell .prayer-stop{display:none}.live-prayer.live-active .prayer-stop{display:inline-block}
.live-prayer .prayer-toggle{background:#1d6448;color:#fff}
.live-prayer .live-feed{scroll-margin-top:85px}
.live-prayer .prayer-state{font-size:.84rem;margin:4px 0;color:var(--q-ink,#e8eee8)}
.live-prayer .prayer-current{border:2px solid #79cba2;background:#398c6133}
.live-prayer .prayer-next{border-style:solid;background:#71957c0b}
.live-prayer .prayer-stable{border:2px dashed #d9bf83}
.live-prayer .prayer-verse .q-ar{font-size:clamp(1.7rem,calc(5.2vw * var(--live-scale,1)),4rem);line-height:1.9}
.live-prayer .prayer-verse .live-fr{font-size:clamp(.95rem,calc(1.15rem * var(--live-scale,1)),2rem)}
""")
Path("live-prayer.test.cjs").write_text("""const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={document:{addEventListener(){}},window:{addEventListener(){}}};
vm.runInNewContext(fs.readFileSync('live.js','utf8')+';globalThis.p=QuranLive.prayerWindow;',ctx);
const Q=require('./quran-core'),c=Q.make(require('./quran-data.json'));
const windowFor=(keys,extra={},p=null)=>ctx.p(c,{events:keys.map(key=>({key})),...extra},p);
const keys=w=>Array.from(w.rows,v=>v.key);
test('Prayer waits for first confirmed reference and displays following three',()=>{a.deepEqual(keys(windowFor([],{}, {key:'8:1',stable:true})),[]);a.deepEqual(keys(windowFor(['8:1'])),['8:1','8:2','8:3','8:4'])});
test('Prayer follows confirmation, repetitions, backward jumps and surah changes',()=>{for(const k of ['8:2','8:2','8:1','103:1'])a.equal(windowFor(['8:1',k]).anchor,k);a.deepEqual(keys(windowFor(['103:2'])),['103:2','103:3']);a.deepEqual(keys(windowFor(['114:6'])),['114:6'])});
test('Prayer does not advance on uncertain or stale previews',()=>{let w=windowFor(['8:1'],{pending:'x'},{key:'8:2',approximate:true,stable:true});a.equal(w.anchor,'8:1');a.equal(w.stableNext,null);a.equal(windowFor(['8:1'],{}, {key:'8:2',stable:true}).stableNext,'8:2');a.equal(windowFor(['8:1'],{review:{}},{key:'8:2',stable:true}).stableNext,null);a.equal(windowFor(['8:1'],{}, {key:'8:5',stable:true}).stableNext,null)});
""",encoding="utf-8")

Path("browser_prayer.py").write_text("""from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
root=Path(__file__).parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'dist')))
Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(args=['--no-sandbox'])
  for route in ['live','live-intelligent']:
   page=browser.new_page(viewport={'width':800,'height':1180})
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/')
   expect(page.locator('.daily-hero')).to_be_visible()
   page.evaluate('''() => {window.TurathNativeVoice={postMessage(raw){let m=JSON.parse(raw);if(m.action==='start')queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({event:'start'})}));if(m.action==='finish')queueMicrotask(()=>this.onmessage?.({data:JSON.stringify({event:'end'})}));},onmessage:null};window.nativeEmit=(text,final,windowId)=>window.TurathNativeVoice.onmessage?.({data:JSON.stringify({event:'result',text,final,windowId,boundary:'silence'})});}''')
   page.evaluate('(route)=>location.hash="#quran/"+route',route)
   expect(page.locator('#live-mic')).to_be_visible()
   page.locator('[data-live=prayer]').click()
   expect(page.locator('.live-prayer')).to_be_visible()
   page.locator('#live-mic').click()
   expect(page.locator('#live-phase')).to_contain_text('Écoute active')
   expect(page.locator('.prayer-current')).to_have_count(0)
   page.evaluate("() => window.nativeEmit('لا تاخذه سنه ولا نوم له ما في السموت',true,1)")
   expect(page.locator('.prayer-current')).to_have_attribute('data-prayer-key','2:255')
   expect(page.locator('.prayer-next')).to_have_count(3)
   assert page.locator('.prayer-verse').evaluate_all("(els)=>els.map(x=>x.dataset.prayerKey)")==['2:255','2:256','2:257','2:258']
   page.evaluate("() => window.nativeEmit('ذلك الكتب لا ريب فيه هدي للمتقين',true,2)")
   expect(page.locator('.prayer-current')).to_have_attribute('data-prayer-key','2:2')
   assert page.locator('.prayer-verse').evaluate_all('(els)=>els.map(x=>x.dataset.prayerKey)')==['2:2','2:3','2:4','2:5']
   page.evaluate("() => window.nativeEmit('لا تاخذه سنه ولا نوم له ما في السموت',true,1)")
   expect(page.locator('.prayer-current')).to_have_attribute('data-prayer-key','2:2')
   page.locator('[data-live=language]').click()
   expect(page.locator('.prayer-current .q-ar')).to_be_hidden()
   page.locator('[data-live=language]').click()
   expect(page.locator('.prayer-current .q-ar')).to_be_visible()
   page.locator('[data-live=prayer-stop]').click()
   expect(page.locator('#live-phase')).to_contain_text('Session terminée')
   expect(page.locator('.prayer-current')).to_have_attribute('data-prayer-key','2:2')
   page.locator('[data-live=prayer]').click()
   expect(page.locator('.live-prayer')).to_have_count(0)
   assert not errors,errors
   print('PASS simulated Android prayer reader:',route,flush=True)
   page.close()
  browser.close()
finally:server.shutdown()
""",encoding="utf-8")
