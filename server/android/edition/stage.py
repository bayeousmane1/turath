"""Direct: a live stage that reads like a broadcast, and a prayer view that fills the screen.

Applied after direct.controls(). Markup only gains presentational hooks: the recognition,
the session log and the review queue are untouched.
"""


def once(s, old, new):
    assert s.count(old) == 1, old[:80]
    return s.replace(old, new)


HELPERS = r"""
function upNext(s,last){
  // Only while listening: the next verses of the same surah, marked as not yet recognised.
  if(!active||!last||quiet)return '';
  const {rows}=prayerWindow(c,s,null);
  if(rows.length<2)return '';
  return '<section class="live-upnext" aria-label="Versets suivants, non reconnus"><small>À suivre · non reconnu</small>'+
    rows.slice(1,4).map(v=>'<div class="live-up"><span class="live-up-key">'+esc(v.key)+'</span><p class="q-ar" dir="rtl" lang="ar">'+esc(v.ar)+'</p>'+
    (v.fr?'<p class="live-fr">'+esc(v.fr)+'</p>':'')+'</div>').join('')+'</section>';
}
function paintDock(s,last){
  const el=$('#live-dock');if(!el)return;
  const v=last&&c.byKey(last.key),sura=v&&c.data.surahs[v.s-1];
  const html=sura?'<b>'+esc(sura.name)+'</b><small>Verset '+esc(v.key)+' · '+s.events.length+' repère'+(s.events.length>1?'s':'')+'</small>':
    '<b>'+(active?'J’écoute…':'Direct')+'</b><small>'+(active?'Récite ou fais jouer une récitation':'Micro inactif')+'</small>';
  replaceMarkup(el,html);
}
let fitSig='';
function fitPrayer(){
  // Largest text that keeps the whole current verse on screen, so it reads from a prayer mat.
  const root=$('.live-shell'),cur=root?.classList.contains('live-prayer')&&root.querySelector('.prayer-current');
  if(!cur){fitSig='';return}
  const bar=root.querySelector('.live-reader-tools'),room=innerHeight-(bar?bar.offsetHeight:0)-28;
  const sig=cur.dataset.prayerKey+'|'+innerWidth+'x'+innerHeight+'|'+languageView+'|'+fontScale+'|'+room;
  if(sig===fitSig&&cur.style.getPropertyValue('--fit'))return;
  fitSig=sig;
  let lo=22,hi=Math.max(40,Math.min(190,innerWidth/3.2));
  for(let k=0;k<11;k++){
    const mid=(lo+hi)/2;cur.style.setProperty('--fit',mid+'px');
    if(cur.scrollHeight<=room&&cur.scrollWidth<=cur.clientWidth+2)lo=mid;else hi=mid;
  }
  cur.style.setProperty('--fit',Math.max(22,Math.floor(lo*fontScale))+'px');
  cur.style.minHeight=room+'px';
}
"""


def stage(s):
    s = once(s, 'function prayerMarkup(s){', HELPERS + 'function prayerMarkup(s){')
    s = once(s, 'paintRaw();paintTrack(s,last);', 'paintRaw();paintTrack(s,last);paintDock(s,last);')
    s = once(s, "(last?card(last):'<p class=\"q-note live-empty\">", "(last?card(last)+upNext(s,last):'<p class=\"q-note live-empty\">")
    s = once(s, '</div><p id="live-current" ', '</div><div id="live-dock" class="live-dock"></div><p id="live-current" ')
    s = once(s, 'meter.value=Math.min(10,Math.max(0,m.level));',
             "meter.value=Math.min(10,Math.max(0,m.level));meter.closest('.live-shell').style.setProperty('--lvl',meter.value/10);")
    s = once(s, 'function paintStatus(){', 'function paintStatus(){requestAnimationFrame(fitPrayer);')
    s = once(s, 'function mounted(){', "function mounted(){addEventListener('resize',fitPrayer);fitSig='';")
    return s
