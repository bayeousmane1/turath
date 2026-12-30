"""Le Direct, ligne à ligne : le verset se lit en lignes, coupées aux signes de pause du mushaf, et l'écran est rendu au Coran.

- Chaque verset est coupé après ۖ ۗ ۘ ۚ (et après le second ۛ d'une paire) : une ligne par souffle. Le texte n'est pas touché.
- La ligne en cours est celle du dernier mot que le suivi a retrouvé net dans le verset annoncé : le garde-fou dit seulement où il en est
  (position()), ses décisions ne changent pas. Sans position (écoute continue), le verset entier est la ligne en cours.
- La suite reste « à venir · non reconnu » : assez de versets pour avoir six ou sept lignes devant soi, jamais rien de confirmé d'avance.
- Mode Prière : la ligne en cours en très grand, la suite dessous, plus petite ; la lecture glisse d'une ligne à l'autre.
- Les options de lecture (Mode Prière, Grand écran, langues, taille) quittent l'écran pour la feuille des réglages.
  En mode Prière, deux ronds discrets restent dans le coin : les réglages, et arrêter (puis quitter).

Usage : python3 server/android/pauses/install.py <racine des sources extraites>
À lancer après edition/ et direct/install.py (la scène et la page de garde), avant build.cjs."""
from pathlib import Path
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import fonction, once, propre  # noqa: E402

TRAIT = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
IC = {
    'reglages': 'M12 3l7.500 2.800v5.700c0 4.600-3.200 7.900-7.500 9.500-4.300-1.600-7.500-4.900-7.500-9.500V5.800zM8.800 12.200l2.300 2.300 4.200-4.600',
    'arreter': 'M8 7.500h8a.500.500 0 0 1 .500.500v8a.500.500 0 0 1-.500.500H8a.500.500 0 0 1-.500-.500V8a.500.500 0 0 1 .500-.500z',
    'fermer': 'M6 6l12 12M18 6L6 18',
}
ic = lambda nom: f'<svg {TRAIT}><path d="{IC[nom]}"/></svg>'

# L'ancienne barre, telle que la scène la laisse : elle quitte l'écran.
BARRE = ('<div class="live-reader-tools" aria-label="Options de lecture">${b(\'prayer\',\'Mode Prière\',\'aria-pressed="false" class="prayer-toggle"\')}'
         '${b(\'prayer-stop\',\'Arrêter écoute\',\'class="prayer-stop"\')}${b(\'focus\',\'Grand écran\',\'class="live-focus-toggle" aria-pressed="false"\')}'
         '${b(\'language\',\'Arabe + français\',\'id="live-language"\')}${b(\'smaller\',\'A−\',\'aria-label="Réduire le texte"\')}'
         '${b(\'larger\',\'A+\',\'aria-label="Agrandir le texte"\')}</div>')
# En mode Prière : le repère du verset à gauche, deux ronds à droite. Hors de ce mode, rien de tout cela ne se voit.
COIN = ('<p class="lp-repere" id="lp-repere" hidden></p><div class="lp-coin">'
        "${b('reglages','" + ic('reglages') + "','class=\"dg-rond\" aria-label=\"Réglages et confidentialité\"')}"
        "${b('prayer-stop','" + ic('arreter') + "','class=\"dg-rond prayer-stop\" aria-label=\"Arrêter l’écoute\"')}"
        "${b('prayer','" + ic('fermer') + "','class=\"dg-rond lp-quitter\" aria-label=\"Quitter le mode Prière\"')}</div>")
# Dans la feuille des réglages : deux interrupteurs, les langues, la taille. Une ligne garde son nom : seul son état change.
LIGNES = ("${b('prayer','Mode Prière','aria-pressed=\"false\" class=\"dg-ligne\"')}"
          "${b('focus','Grand écran','aria-pressed=\"false\" class=\"dg-ligne\"')}"
          "${b('language','<span>Langues affichées</span><b id=\"live-language\">Arabe + français</b>','class=\"lp-rang\"')}"
          '<div class="lp-rang"><span>Taille du texte</span><span class="lp-pas">'
          "${b('smaller','A−','aria-label=\"Réduire le texte\"')}${b('larger','A+','aria-label=\"Agrandir le texte\"')}</span></div>")

LOGIQUE = r"""
/* ── Le Direct, ligne à ligne ──
   Le verset se lit en lignes, coupées aux signes de pause du mushaf (LivePauses). La ligne en cours est celle du dernier mot que le suivi
   a retrouvé net dans le verset annoncé : jamais une estimation au temps écoulé. Sans position, le verset entier est en cours.
   Ce qui est devant reste « à venir · non reconnu » : rien n'y est confirmé, rien n'en entre dans la session. */
let lignesCorpus=null,fil={session:null,key:'',ligne:-1},vuLigne='',fitTaille='',dernierGeste=0;
// Un doigt sur l'écran : pendant quelques secondes, la page ne se replace pas toute seule (on remonte vers un bouton, on lit plus loin).
const geste=()=>{dernierGeste=Date.now()},enMain=()=>Date.now()-dernierGeste<4000;
const LP=()=>lignesCorpus&&lignesCorpus.c===c?lignesCorpus.p:(lignesCorpus={c,p:LivePauses.make(c)}).p;
const sansMouvement=()=>typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROLES={current:'Dernier verset reconnu',stable:'Fragment stable · provisoire',next:'À venir · non reconnu'};
function enCours(s,v){
  if(!v)return -1;
  if(fil.session!==session||fil.key!==v.key)fil={session,key:v.key,ligne:-1};
  const l=LP().ligne(v,s.position);if(l>=0)fil.ligne=l;
  return fil.ligne;
}
function enLignes(v,ici=-1){
  return LP().lignes(v).map((l,i)=>'<span class="lp-l'+(ici<0?'':i<ici?' lp-lu':i===ici?' lp-ici':' lp-suite')+'" data-l="'+i+'">'+esc(l.texte)+'</span>').join(' ');
}
function versetPriere(v){
  return '<article class="live-verse prayer-verse" data-prayer-key="'+esc(v.key)+'"><div class="live-ref"><span>'+esc(c.data.surahs[v.s-1].name)+' · '+esc(v.key)+'</span><small></small></div><p class="q-ar lp-ar" dir="rtl" lang="ar">'+enLignes(v)+'</p>'+(v.fr?'<p class="live-fr">'+esc(v.fr)+'</p><small>Traduction du sens · Hamidullah · non commercial</small>':'')+'</article>';
}
// Le lecteur Prière suit les annonces du moteur, jamais une durée. Les versets déjà à l'écran restent en place : seule leur lumière change.
function peindrePriere(box,s){
  const {rows,anchor,stableNext}=prayerWindow(c,s,preview),repere=$('#lp-repere'),dire=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t};
  if(!anchor){
    replaceMarkup(box,'<p class="live-empty">Récite ou écoute : le premier verset reconnu ouvrira automatiquement la lecture.</p>');
    fitSig=fitTaille='';if(repere)repere.hidden=true;return;
  }
  replaceMarkup(box,'<i class="lp-voile lp-haut" aria-hidden="true"></i><i class="lp-voile lp-bas" aria-hidden="true"></i><p class="prayer-state" id="lp-etat"></p><div class="lp-flot" id="lp-flot"></div><p class="q-note lp-fin" id="lp-fin">Fin de sourate proche · attente de la prochaine reconnaissance.</p>');
  const flot=box.querySelector('#lp-flot'),cur=rows[0],liste=LP().suite(rows),ici=enCours(s,cur);
  const paused=!!s.review||!!s.pending||(intelligent&&!s.tracking);
  dire(box.querySelector('#lp-etat'),!active?'Micro arrêté · dernier repère':paused?'Synchronisation incertaine · dernier repère conservé':'Suivi sur le dernier verset reconnu');
  box.querySelector('#lp-fin').hidden=rows.length>=4;
  flot.classList.toggle('lp-attente',!active||paused);
  if(repere){repere.hidden=false;dire(repere,c.data.surahs[cur.s-1].name+' · '+cur.key)}
  const taille=anchor+'|'+languageView+'|'+fontScale+'|'+innerWidth+'x'+innerHeight,sig=taille+'|'+ici+'|'+liste.length+'|'+active,bouge=sig!==fitSig||!flot.style.getPropertyValue('--fit');
  // Où est, à l'écran, la ligne qui devient la ligne en cours : la lecture y glissera au lieu de sauter.
  const cible=()=>{const a=[...flot.children].find(e=>e.dataset.prayerKey===cur.key);return a&&(ici<0||languageView==='fr'?a:a.querySelector('[data-l="'+ici+'"]'))||null};
  const avant=bouge?cible()?.getBoundingClientRect().top:undefined;
  // Un glissement encore en route fausserait les mesures : il s'arrête là où il est, le suivant repart de cet endroit.
  if(bouge&&typeof flot.getAnimations==='function')for(const a of flot.getAnimations())a.cancel();
  // Le verset qu'on vient de quitter reste au-dessus, éteint, s'il précède juste le nouveau.
  const prec=c.byId(cur.i-1),garde=prec&&prec.s===cur.s&&[...flot.children].some(e=>e.dataset.prayerKey===prec.key&&/prayer-current|lp-passe/.test(e.className))?prec.key:'';
  const voulu=(garde?[garde]:[]).concat(liste.map(v=>v.key));
  if([...flot.children].map(e=>e.dataset.prayerKey).join(' ')!==voulu.join(' ')){
    const la=new Map([...flot.children].map(e=>[e.dataset.prayerKey,e]));
    for(const [k,e] of la)if(!voulu.includes(k))e.remove();
    for(const v of liste){const e=la.get(v.key);if(e)flot.appendChild(e);else flot.insertAdjacentHTML('beforeend',versetPriere(v))}
  }
  for(const e of flot.children){
    const k=e.dataset.prayerKey,role=k===anchor?'current':k===garde?'':k===stableNext?'stable':'next';
    // Au-dessus de la ligne en cours, une seule ligne reste, éteinte : la précédente (la fin du verset d'avant, au début d'un verset).
    const classe=role?'live-verse prayer-verse prayer-'+role+(role==='current'&&ici<0?' lp-entier':''):'live-verse lp-passe'+(ici>0?' lp-loin':'');
    if(e.className!==classe)e.className=classe;
    if(role==='current')e.setAttribute('aria-current','true');else e.removeAttribute('aria-current');
    dire(e.querySelector('.live-ref small'),role?ROLES[role]:'Verset précédent');
    for(const l of e.querySelectorAll('.lp-l')){
      const i=Number(l.dataset.l),etat='lp-l'+(role!=='current'?'':ici<0||i===ici?' lp-ici':i<ici-1?' lp-lu lp-loin':i<ici?' lp-lu':' lp-suite');
      if(l.className!==etat)l.className=etat;
    }
  }
  if(!bouge||(fitSig&&active&&enMain()))return;
  const el=cible(),root=flot.closest('.live-shell'),entier=ici<0||languageView==='fr',large=innerWidth>innerHeight;
  if(!el||!root)return;
  if(taille!==fitTaille||!flot.style.getPropertyValue('--fit')){fitTaille=taille;taillerPriere(flot,el.closest('.live-verse'),entier,large)}
  fitSig=sig;
  // Micro arrêté : on revient en haut, là où le bouton permet de reprendre ; le dernier repère reste dessous.
  if(!active){root.scrollTop=0;return}
  const place=()=>el.getBoundingClientRect().top;
  root.scrollTop=Math.max(0,root.scrollTop+place()-root.getBoundingClientRect().top-innerHeight*(entier?.14:large?.16:.2));
  if(sansMouvement()||typeof flot.animate!=='function')return;
  const d=avant===undefined?NaN:avant-place();
  if(Math.abs(d)>2&&Math.abs(d)<innerHeight*1.5)flot.animate([{transform:'translateY('+d+'px)'},{transform:'none'}],{duration:520,easing:'cubic-bezier(.22,.8,.24,1)'});
  else if(!(Math.abs(d)<=2))flot.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'});
}
// La taille du texte : la même pour tout le verset, pour que la page ne respire pas à chaque ligne. Aussi grande que l'écran le permet
// en gardant la suite sous les yeux (on lit depuis un tapis de prière) ; plus petite seulement si la plus longue ligne du verset l'exige.
function taillerPriere(flot,cur,entier,large){
  const ar=cur.querySelector('.q-ar'),lignes=[...cur.querySelectorAll('.lp-l')],limite=innerHeight*(entier?.78:large?.38:.27);
  const tient=()=>(entier?cur.offsetHeight:Math.max(...lignes.map(l=>l.offsetHeight)))<=limite&&ar.scrollWidth<=ar.clientWidth+2;
  let lo=22,hi=Math.max(24,Math.min(innerWidth/8.6,innerHeight*(large?.11:.2)));
  cur.classList.add('lp-mesure');
  flot.style.setProperty('--fit',hi+'px');
  if(tient())lo=hi;else for(let k=0;k<10;k++){const mid=(lo+hi)/2;flot.style.setProperty('--fit',mid+'px');if(tient())lo=mid;else hi=mid}
  cur.classList.remove('lp-mesure');
  flot.style.setProperty('--fit',Math.max(22,Math.floor(lo*fontScale))+'px');
}
// Écoute ordinaire : si la ligne en cours sort de l'écran (sous le bandeau du micro, ou au-dessus), la page la ramène.
function suivreLigne(box){
  const l=active&&!quiet&&box.querySelector('.live-verse:not(.live-provisional) .lp-ici'),cle=l?fil.key+'/'+fil.ligne:'';
  if(cle===vuLigne||(l&&enMain()))return;
  vuLigne=cle;if(!l)return;
  const r=l.getBoundingClientRect(),bas=($('#live-stage')?.getBoundingClientRect().top||innerHeight)-12;
  if(r.bottom>bas||r.top<72)l.scrollIntoView({block:'center',behavior:sansMouvement()?'instant':'smooth'});
}
"""

SUITE = r"""function upNext(s,last){
  // Seulement pendant l'écoute : la suite de la sourate, ligne à ligne, marquée comme non reconnue.
  if(!active||!last||quiet)return '';
  const rows=LP().suite(prayerWindow(c,s,null).rows);
  if(rows.length<2)return '';
  return '<section class="live-upnext" aria-label="Versets suivants, non reconnus"><small>À suivre · non reconnu</small>'+
    rows.slice(1).map(v=>'<div class="live-up"><span class="live-up-key">'+esc(v.key)+'</span><p class="q-ar lp-ar" dir="rtl" lang="ar">'+enLignes(v)+'</p>'+
    (v.fr?'<p class="live-fr">'+esc(v.fr)+'</p>':'')+'</div>').join('')+'</section>';
}
"""

AJUSTER = r"""function fitPrayer(){
  // Une fenêtre qui change de taille, une police qui arrive : le lecteur Prière se repose, sans rien annoncer de plus.
  const root=$('.live-shell'),box=$('#live-feed');
  if(!root?.classList.contains('live-prayer')||!box||!session){fitSig=fitTaille='';return}
  peindrePriere(box,session.snapshot());
}
"""


# Rien de ce qui est ajouté ici n'ouvre d'adresse ni ne pose de style en ligne.
for _ajout in (COIN, LIGNES, LOGIQUE, SUITE, AJUSTER):
    propre(_ajout)


def direct(s):
    # La barre des options quitte l'écran ; à sa place, le repère et les deux ronds du mode Prière.
    s = once(s, BARRE, COIN)
    s = once(s, '<h3>Lecture</h3><div class="dg-lignes">', '<h3>Lecture</h3><div class="dg-lignes">' + LIGNES)
    # Les deux interrupteurs gardent leur nom : seul leur état change. La langue s'écrit dans sa ligne.
    s = once(s, "const pb=root.querySelector('.live-reader-tools [data-live=prayer]');if(pb){pb.setAttribute('aria-pressed',String(prayerMode));pb.textContent=prayerMode?'Quitter Prière':'Mode Prière';}",
             "const pb=root.querySelector('#live-reglages [data-live=prayer]');if(pb)pb.setAttribute('aria-pressed',String(prayerMode));")
    s = once(s, "for(const b of root.querySelectorAll('.live-reader-tools [data-live=focus]')){b.setAttribute('aria-pressed',String(readingFocus));b.textContent=readingFocus?'Quitter grand écran':'Grand écran'}",
             "for(const b of root.querySelectorAll('#live-reglages [data-live=focus]'))b.setAttribute('aria-pressed',String(readingFocus));")
    s = once(s, "btn.textContent=languageView==='both'?'Arabe + français':languageView==='fr'?'Français seul':'Arabe seul';paint();break;", 'paint();break;')
    # Choisir un mode depuis la feuille la referme : on voit tout de suite ce qu'on a choisi.
    s = once(s, "case 'prayer':prayerMode=!prayerMode;", "case 'prayer':fermerFeuilles();prayerMode=!prayerMode;")
    s = once(s, "case 'focus':readingFocus=!readingFocus;", "case 'focus':fermerFeuilles();readingFocus=!readingFocus;")

    # Les lignes : dans la carte du verset en cours, dans la suite, et dans le lecteur Prière, qui garde ses versets en place.
    s = fonction(s, 'upNext', SUITE)
    s = fonction(s, 'fitPrayer', AJUSTER)
    s = fonction(s, 'prayerMarkup', '')
    s = once(s, 'function markup(){return `<div class="live-shell">', LOGIQUE + 'function markup(){return `<div class="live-shell">')
    s = once(s, "function card(e,provisional=false){const v=c.byKey(e.key);if(!v)return '';const ar=provisional?markedArabic(v,e):esc(v.ar),arabic=`<p dir=\"rtl\" lang=\"ar\" class=\"q-ar\">${ar}</p>",
             "function card(e,provisional=false,ici=null){const v=c.byKey(e.key);if(!v)return '';const ar=provisional?markedArabic(v,e):ici===null?esc(v.ar):enLignes(v,ici),"
             "arabic=`<p dir=\"rtl\" lang=\"ar\" class=\"q-ar${ici===null?'':' lp-ar'}\">${ar}</p>")
    s = once(s, 'let html=prayerMode?prayerMarkup(s):quiet?', "let html=prayerMode?'':quiet?")
    s = once(s, "function mounted(){addEventListener('resize',fitPrayer);", "function mounted(){addEventListener('resize',fitPrayer);addEventListener('touchstart',geste,{passive:true});addEventListener('wheel',geste,{passive:true});")
    s = once(s, "previewCard()+(last?card(last)+upNext(s,last):", "previewCard()+(last?card(last,false,active?enCours(s,c.byKey(last.key)):-1)+upNext(s,last):")
    s = once(s, "replaceMarkup(box,html);if(prayerMode){const anchor=prayerWindow(c,s,preview).anchor;if(anchor!==prayerAnchor){prayerAnchor=anchor;if(active&&anchor)box.scrollIntoView({block:'start',behavior:'instant'})}}",
             "if(prayerMode)peindrePriere(box,s);else{fitSig=fitTaille='';const r=$('#lp-repere');if(r)r.hidden=true;replaceMarkup(box,html);suivreLigne(box)}")
    assert 'live-reader-tools' not in s and 'prayerMarkup' not in s and s.count('id="live-language"') == 1
    return s


def garde_fou(s):
    """Le garde-fou dit où il en est dans le verset annoncé : le rang du dernier mot retrouvé net. Aucune décision ne change."""
    s = once(s, "if(v!==track.verse){track.verse=v;out.push(emit({type:'advance',key:keyOf(index,v),at,word:s.V.pos[s.pos-1]}))}}",
             "if(v!==track.verse){track.verse=v;track.word=s.V.pos[s.pos-1];out.push(emit({type:'advance',key:keyOf(index,v),at,word:s.V.pos[s.pos-1]}))}}")
    s = once(s, 'track.prevClean=s.clean?s.pos:-1;', 'track.prevClean=s.clean?s.pos:-1;if(s.clean&&s.V.verse[s.pos]===track.verse)track.word=s.V.pos[s.pos];')
    s = once(s, 'track={variant:lastTrack.variant,states:new Map([[found.end,0]]),verse:V.verse[found.end],lastPos:found.end,prevClean:found.end};',
             'track={variant:lastTrack.variant,states:new Map([[found.end,0]]),verse:V.verse[found.end],lastPos:found.end,prevClean:found.end,word:V.pos[found.end]};')
    s = once(s, 'track={variant:ex.variant,states:new Map([[ex.end,0]]),verse:ex.lastVerse,lastPos:ex.end,prevClean:ex.end};',
             'track={variant:ex.variant,states:new Map([[ex.end,0]]),verse:ex.lastVerse,lastPos:ex.end,prevClean:ex.end,word:ex.lastWord};')
    return once(s, 'return {feed,reset,events:()=>events.slice()};',
                '// Où en est le suivi : le verset annoncé et, dans ce verset, le rang du dernier mot retrouvé net. Lecture seule.\n'
                '  const position=()=>track?{key:keyOf(index,track.verse),word:track.word,variant:track.variant}:null;\n'
                '  return {feed,reset,events:()=>events.slice(),position};')


def adaptateur(s):
    s = once(s, "pending='',tracking=null,lastWindow=null,closed=false;", "pending='',tracking=null,position=null,lastWindow=null,closed=false;")
    s = once(s, "function reset(){guard=G.session(ix);tracking=null;", "function reset(){guard=G.session(ix);tracking=null;position=null;")
    s = once(s, 'tracking=r.tracking;latestGroup=[];', 'tracking=r.tracking;position=guard.position();latestGroup=[];')
    return once(s, 'pending,tracking,review:null,ignored:0,unresolved:[]}', 'pending,tracking,position,review:null,ignored:0,unresolved:[]}')


def essai_priere(s):
    """L'essai d'origine du lecteur Prière : les options sont dans la feuille des réglages, l'arrêt et la sortie dans le coin.
    Les versets suivis, la langue, l'arrêt et la sortie du mode restent contrôlés ; les lignes le sont en plus."""
    s = once(s, "   expect(page.locator('.prayer-next')).to_have_count(3)\n",
             "   expect(page.locator('.prayer-next')).to_have_count(3)\n"
             "   expect(page.locator('.prayer-current .lp-l')).to_have_count(9)\n"
             "   assert page.locator('.prayer-current .q-ar').evaluate('e=>e.textContent===QuranData.text[261]')\n"
             "   if route=='live-intelligent':\n"
             "    expect(page.locator('.prayer-current .lp-ici')).to_have_attribute('data-l','2')\n"
             "    expect(page.locator('.prayer-current .lp-lu')).to_have_count(2)\n"
             "    expect(page.locator('.prayer-current .lp-suite')).to_have_count(6)\n"
             "   else:\n"
             "    expect(page.locator('.prayer-current.lp-entier .lp-ici')).to_have_count(9)\n"
             "   expect(page.locator('.prayer-next .lp-ici, .prayer-next .lp-lu')).to_have_count(0)\n")
    s = once(s, "==['2:2','2:3','2:4','2:5']\n", "==['2:2','2:3','2:4','2:5','2:6','2:7']\n")
    s = once(s, "   page.locator('[data-live=language]').click()\n   expect(page.locator('.prayer-current .q-ar')).to_be_hidden()\n   page.locator('[data-live=language]').click()\n   expect(page.locator('.prayer-current .q-ar')).to_be_visible()\n   page.locator('[data-live=prayer-stop]').click()\n",
             "   expect(page.locator('.live-reader-tools')).to_have_count(0)\n   page.locator('.lp-coin [data-live=reglages]').click()\n"
             "   expect(page.locator('#live-reglages [data-live=prayer]')).to_have_attribute('aria-pressed','true')\n"
             "   page.locator('#live-reglages [data-live=language]').click()\n   expect(page.locator('.prayer-current .q-ar')).to_be_hidden()\n"
             "   page.locator('#live-reglages [data-live=language]').click()\n   expect(page.locator('.prayer-current .q-ar')).to_be_visible()\n"
             "   page.locator('#live-reglages [data-live=fermer]').click()\n   expect(page.locator('#live-reglages')).to_be_hidden()\n"
             "   page.locator('.lp-coin [data-live=prayer-stop]').click()\n")
    return once(s, "   page.locator('[data-live=prayer]').click()\n   expect(page.locator('.live-prayer')).to_have_count(0)\n",
                "   page.locator('.lp-coin [data-live=prayer]').click()\n   expect(page.locator('.live-prayer')).to_have_count(0)\n")


def main():
    racine = Path(sys.argv[1]).resolve()
    (racine / 'live-pauses.js').write_text(propre((ICI / 'pauses.js').read_text(encoding='utf-8')), encoding='utf-8')
    for nom, change in {
        'live.js': direct, 'fragment-guard-intelligent.js': garde_fou, 'live-intelligent.js': adaptateur, 'browser_prayer.py': essai_priere,
        'build.cjs': lambda s: once(s, "'live-intelligent.js','live.js'", "'live-intelligent.js','live-pauses.js','live.js'"),
        'style.css': lambda s: s + '\n' + (ICI / 'pauses.css').read_text(encoding='utf-8'),
    }.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Direct ligne à ligne posé.')


if __name__ == '__main__':
    main()
