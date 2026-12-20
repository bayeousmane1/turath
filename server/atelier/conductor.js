/* Local reading session. The projection receives a fresh copy of the active passage only.
   The portable run sheet references versions and role numbers, with no passage or staff text. */
const Conductor=(()=>{
 'use strict';
 function plan(works,voices=2,stanza=1,chorus=true){
   if(!Number.isInteger(voices)||voices<1||voices>8||!Number.isInteger(stanza)||stanza<1||stanza>100)throw Error('Répartition invalide.');
   const result=[];
   for(const [w,work] of works.entries()){
     let solo=0;
     if(!Number.isInteger(work.start)||!Number.isInteger(work.end)||work.start<0||work.end>=work.lines.length||work.start>work.end)
       throw Error('Vérifie les bornes du passage.');
     for(let i=work.start;i<=work.end;i++){
       const group=chorus&&work.lines[i].refrain;
       result.push({w,i,voice:group?0:1+Math.floor(solo++/stanza)%voices});
       if(result.length>2500)throw Error('Limite de 2 500 passages par conducteur.');
     }
   }
   if(!result.length)throw Error('Choisis au moins un passage.');
   return result;
 }
 const keys=(works,C)=>Promise.all(works.map(({book})=>C.digest(JSON.stringify([book.digest,book.meta.title,book.meta.folder,book.meta.author,book.meta.edition,book.meta.source]))));
 async function references(works,steps,C){
   const identities=await keys(works,C);
   if(new Set(identities).size!==identities.length)throw Error('Deux éditions identiques. Précise les sources ou les éditions avant de créer le conducteur.');
   return JSON.stringify({schema:'turath-conducteur-v1',editions:identities,steps:steps.map(s=>[s.w,s.i,s.voice])});
 }
 async function restore(raw,works,C){
   const obj=JSON.parse(raw);
   if(obj?.schema!=='turath-conducteur-v1'||!Array.isArray(obj.steps)||!obj.steps.length||obj.steps.length>2500||
     !Array.isArray(obj.editions)||obj.editions.length!==works.length)throw Error('Conducteur invalide ou sélection différente.');
   const identities=await keys(works,C),mapping=obj.editions.map(key=>identities.indexOf(key));
   if(new Set(mapping).size!==works.length||mapping.includes(-1))throw Error('Vérifie les versions, les titres et les sources sélectionnés.');
   return obj.steps.map(tuple=>{
     if(!Array.isArray(tuple)||tuple.length!==3||!tuple.every(Number.isInteger))throw Error('Référence invalide.');
     const [j,i,voice]=tuple,w=mapping[j];
     if(w===undefined||i<0||i>=works[w].lines.length||voice<0||voice>8)throw Error('Passage ou groupe indisponible.');
     return {w,i,voice};
   });
 }
 const role=v=>v?'Voix '+String.fromCharCode(64+v):'Ensemble';
 function install({$,items,node,action,view,setMessage,download,C}){
   let dispose=()=>{};
   $('review').addEventListener('close',()=>{if(!$('review').open)dispose()});
   window.addEventListener('pagehide',()=>dispose());
   $('conduct').onclick=()=>{
     const chosen=items.filter(x=>x.checked);
     if(!chosen.length||chosen.length>40)return setMessage('Choisis de 1 à 40 œuvres.');
     const works=chosen.map(book=>({book,lines:C.passages(book.text,book.mode),start:0,end:book.n-1}));
     const dest=view('Lecture collective');
     let steps=[],at=0,mode='both',hidden=true,clock=null,screen=null,dead=false;
     const listener=new AbortController();
     const on=(t,e,f)=>t.addEventListener(e,f,{signal:listener.signal});
     const panel=node('div','','stack'),config=node('details'),ranges=node('div','','stack');
     const button=(key,title,fn,primary=false)=>{
       const el=action(title,fn);el.id='reg-'+key;if(primary)el.className='primary';return el;
     };
     const field=(title,x)=>{const label=node('label',title);label.append(x);return label};
     const number=(max,v)=>{
       const x=node('input');x.type='number';x.min=1;x.max=max;x.value=v;return x;
     };
     const choice=(key,values,selected)=>{
       const x=node('select');x.id='reg-'+key;
       for(const [k,v] of values)x.add(new Option(v,k));
       x.value=selected;return x;
     };
     const voices=number(8,2),stanza=number(100,1),refrain=node('input');
     refrain.type='checkbox';refrain.checked=true;
     const sing=field('Confier les refrains à l’ensemble',refrain);sing.className='check';
     const conf=node('div','','grid');
     conf.append(field('Nombre de voix',voices),field('Passages par tour',stanza));
     const msg=node('p','','errors');msg.setAttribute('role','status');
     function rangesUI(){
       ranges.replaceChildren();
       for(const [j,w] of works.entries()){
         const line=node('div','','reg-range'),a=number(w.lines.length,w.start+1),b=number(w.lines.length,w.end+1);
         a.oninput=()=>w.start=Number(a.value)-1;b.oninput=()=>w.end=Number(b.value)-1;
         line.append(node('strong',(j+1)+' · '+w.book.meta.title),field('Du n°',a),field('Au n°',b));
         if(j)line.append(action('Monter',()=>{
           [works[j-1],works[j]]=[works[j],works[j-1]];
           // Keep the live schedule on its original work until the user regenerates it.
           steps=steps.map(s=>({...s,w:s.w===j?j-1:s.w===j-1?j:s.w}));rangesUI();
         }));
         ranges.append(line);
       }
     }
     function rebuild(){
       try{
         const next=plan(works,+voices.value,+stanza.value,refrain.checked);
         stop();steps=next;at=0;config.open=false;msg.textContent='';draw();
       }catch(err){msg.textContent=err.message;config.open=true}
     }
     config.append(node('summary','Ordre, extraits et répartition des voix'),conf,sing,ranges,
       button('reset','Recalculer la distribution',()=>{if(!steps.length||confirm('Recalculer et remplacer les attributions manuelles ?'))rebuild()}));
     const start=button('timer','Défilement',()=>{
       if(clock!==null)return stop();
       if(at===steps.length-1)move(0);
       clock=setInterval(()=>{if(at===steps.length-1)return stop();move(at+1,false)},Number(seconds.value)*1000);
       start.textContent='Arrêter le défilement';
     });
     function stop(){clearInterval(clock);clock=null;start.textContent='Défilement'}
     function closeScreen(){
       if(screen&&!screen.closed){try{screen.document.body.replaceChildren();screen.close()}catch{}}
       screen=null;hidden=true;
     }
     dispose=()=>{dead=true;stop();closeScreen();listener.abort();dispose=()=>{}};
     const stage=node('section','','reg-stage'),tag=node('div','','reg-tag'),current=node('div','','reg-current'),ahead=node('div','','reg-ahead');
     stage.append(tag,current,ahead);
     const seek=node('input');seek.type='range';seek.min=1;seek.setAttribute('aria-label','Position dans le conducteur');
     seek.oninput=()=>move(+seek.value-1);
     const next=button('next','Suivant',()=>move(at+1),true),prev=button('prev','Précédent',()=>move(at-1));
     const layers=choice('layers',[['both','Original et traduction'],['text','Original seul'],['parallel','Original et phonétique'],['translation','Traduction seule']],mode);
     const speaker=choice('speaker',Array.from({length:9},(_,i)=>[i,role(i)]),1);
     const seconds=choice('seconds',[3,5,7,10,15,20,30,45,60].map(s=>[s,s+' secondes']),7);
     const black=button('black','Afficher au public',()=>{if(!screen||screen.closed)return project();hidden=!hidden;paint()});
     const cue=s=>role(s.voice)+' · '+works[s.w].book.meta.title+' · n° '+(s.i+1);
     const row=s=>works[s.w].lines[s.i];
     function copyPassage(el,s){
       const r=row(s);
       el.replaceChildren();
       for(const [v,cls] of [[mode==='translation'?null:r.text,'reg-main'],[mode==='parallel'?r.phonetic:null,'reg-small'],
         [mode==='both'||mode==='translation'?r.translation||(mode==='translation'?'Traduction absente':''):null,'reg-small']]){
         if(!v)continue;
         const line=el.ownerDocument.createElement('p');line.className=cls;line.dir='auto';line.textContent=v;
         if(/\p{Script=Arabic}/u.test(v))line.lang='ar';el.append(line);
       }
     }
     function paint(){
       black.textContent=hidden?'Afficher au public':'Masquer la projection';
       if(!screen||screen.closed)return;
       try{
         const doc=screen.document;
         doc.body.replaceChildren();doc.body.style.background=hidden?'#030a09':'#0a302c';
         if(hidden||!steps[at])return;
         const header=doc.createElement('header'),copy=doc.createElement('main');
         header.textContent=cue(steps[at]);header.dir='auto';
         copyPassage(copy,steps[at]);doc.body.append(header,copy);
         doc.body.style.setProperty('--font','6.6vmin');
         for(let n=6.4;n>=2.2&&doc.body.scrollHeight>screen.innerHeight+1;n-=.3)doc.body.style.setProperty('--font',n+'vmin');
         if(doc.body.scrollHeight>screen.innerHeight+1)msg.textContent='Texte long. Fais défiler la projection ou choisis une seule couche.';
       }catch{screen=null;hidden=true;msg.textContent='Projection fermée ou indisponible.'}
     }
     function key(ev){
       if(!steps.length||ev.altKey||ev.metaKey||ev.ctrlKey||/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName))return;
       if(['ArrowRight','PageDown'].includes(ev.key)){ev.preventDefault();move(at+1)}
       if(['ArrowLeft','PageUp'].includes(ev.key)){ev.preventDefault();move(at-1)}
       if(ev.key.toLowerCase()==='b'&&screen&&!screen.closed){ev.preventDefault();hidden=!hidden;paint()}
     }
     function project(){
       closeScreen();
       const w=window.open('about:blank','_blank','popup,width=1080,height=740');
       if(!w){msg.textContent='Autorise une seconde fenêtre pour afficher le texte, puis réessaie.';return}
       screen=w;w.opener=null;
       const doc=w.document;doc.title='TURÂTH · Lecture';doc.documentElement.lang='fr';
       const css=doc.createElement('style');
       css.textContent='*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;justify-content:center;text-align:center;padding:6vh 6vw;overflow-wrap:anywhere;line-height:1.55;color:#fff9eb}header{font:500 2.8vmin system-ui;color:#edcf94;margin-bottom:4vh}p{margin:0;white-space:pre-line}.reg-main{font-family:Georgia,serif;font-size:var(--font)}.reg-small{font:400 calc(.65 * var(--font))/1.55 system-ui;color:#d9ece2;margin-top:3vh}p[lang=ar]{font-family:serif;line-height:1.85}';
       doc.head.append(css);on(w,'keydown',key);on(w,'resize',paint);
       on(w,'pagehide',()=>{if(screen===w){screen=null;hidden=true;black.textContent='Afficher au public'}});
       msg.textContent='Fenêtre masquée. Déplace-la sur le second écran, vérifie les droits et affiche le passage quand tu es prêt.';
       paint();
     }
     function move(i,manual=true){
       if(manual)stop();if(i<0||i>=steps.length)return;
       at=i;if(i===steps.length-1)stop();draw();
     }
     function draw(){
       panel.hidden=!steps.length;if(!steps.length)return;
       const s=steps[at];tag.textContent=(at+1)+' / '+steps.length+' · '+cue(s);copyPassage(current,s);
       speaker.value=s.voice;prev.disabled=!at;next.disabled=at===steps.length-1;
       ahead.textContent=steps[at+1]?'Ensuite · '+cue(steps[at+1]):'Fin de la lecture';
       seek.max=steps.length;seek.value=at+1;
       paint();
     }
     speaker.onchange=()=>{steps[at].voice=+speaker.value;draw()};
     layers.onchange=()=>{mode=layers.value;draw()};
     seconds.onchange=stop;
     const controls=node('div','','row'),settings=node('div','','reg-tools'),projection=node('div','','row');
     controls.append(prev,next,start);settings.append(field('À ce passage',speaker),field('Texte présenté',layers),field('Durée par passage',seconds));
     projection.append(button('project','Ouvrir l’écran public',project),black,button('end','Fermer la projection',()=>{closeScreen();paint()}));
     const tools=node('div','','row');
     function print(){
       stop();const d=node('article');d.id='printcopy';d.append(node('h1','TURÂTH · Conducteur'));
       for(const [i,s] of steps.entries()){
         const part=node('section','','printline');part.append(node('strong',(i+1)+' · '+cue(s)));
         const copy=node('div');copyPassage(copy,s);part.append(copy);d.append(part);
       }
       document.body.append(d);try{window.print()}finally{d.remove()}
     }
     const load=node('input');load.type='file';load.id='reg-load';load.accept='.json';
     load.onchange=async()=>{
       const f=load.files[0];load.value='';if(!f)return;
       stop();
       try{
         if(f.size>256*1024)throw Error('Conducteur trop volumineux.');
         const next=await restore(await f.text(),works,C);if(dead)return;
         hidden=true;steps=next;at=0;config.open=false;msg.textContent='Conducteur restauré.';draw();
       }catch(err){msg.textContent=err.message}
     };
     const save=button('save','Exporter les références',async()=>{
       try{const data=await references(works,steps,C);if(!dead)download('TURATH-Conducteur.json',data)}
       catch(err){msg.textContent=err.message}
     });
     tools.append(button('print','Imprimer le conducteur',print),save);
     panel.append(stage,seek,controls,settings,projection,node('small','La projection démarre masquée. Utilise les flèches ou Page suivante et Page précédente pour avancer. La touche B masque ou réaffiche le passage. Partage uniquement la fenêtre de lecture. Désactive les notifications du système avant la séance.'),tools);
     const upload=field('Rouvrir les références avec les mêmes éditions',load);
     dest.append(config,msg,panel,upload,node('small','Les références enregistrent l’ordre des passages, les numéros de voix et les empreintes des éditions. Les textes et les médias restent séparés. Vérifie les droits avant toute présentation ou impression.'));
     on(window,'keydown',key);
     rangesUI();rebuild();
   };
 }
 return {plan,references,restore,install};
})();
if(typeof module!=='undefined')module.exports=Conductor;
