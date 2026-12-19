/* Inventory counters are derived from the selection. They do not certify rights or authorship. */
const Steward=(()=>{
 const key=book=>JSON.stringify([book.meta.folder||'',book.meta.author||'']);
 const mediaFlags={print:'Pièces à compléter',audio:'Avec enregistrement',silent:'Sans enregistrement',time:'Minutages estimés',page:'Feuillets sans zone',tr:'Traduction incomplète',ph:'Phonétique incomplète'};
 function audit(book,media,issues=[]){
   const tracks=media?.tracks||[],folios=media?.folios||[];
   const assets=[...tracks,...folios].map(x=>{
     const auto=x.cues?.reduce((a,c)=>a+Number(c[2]==='estimate'||c[2]==='silence'),0)||0;
     return {fichier:x.name,type:x.cues?'lecture':'feuillet',octets:x.blob.size,empreinte:x.digest,
       credit:x.credit,source:x.origin,date:x.date,droits:x.rights,
       incomplet:!(x.credit.trim()&&x.origin.trim()&&x.rights.trim()),reperes_estimes:auto,
       duree_ms:x.duration||null,zones:x.regions?.length??null};
   });
   const incomplete=assets.filter(x=>x.incomplet).length;
   const estimated=assets.reduce((n,x)=>n+x.reperes_estimes,0);
   const loose=assets.filter(x=>x.zones===0).length;
   const flags={print:!!issues.length||!!incomplete,audio:!!tracks.length,silent:!tracks.length,time:estimated>0,
     page:loose>0,tr:book.tr<book.n,ph:book.ph<book.n};
   return {assets,incomplete,estimated,loose,flags};
 }
 function index(items,attachments,problems){
   const groups=new Map(),reports=new Map();
   for(const x of items){
     const id=key(x);
     if(!groups.has(id))groups.set(id,{id,folder:x.meta.folder||'Fonds à préciser',author:x.meta.author||'Attribution à préciser',books:0,issues:0,voices:0,estimated:0,loose:0});
     const g=groups.get(id),report=audit(x,attachments.get(x),problems(x));
     g.books++;g.issues+=Number(report.flags.print);
     g.voices+=report.assets.filter(v=>v.type==='lecture').length;
     g.estimated+=report.estimated;g.loose+=report.loose;
     reports.set(x,report);
   }
   const list=Array.from(groups.values()).sort((a,b)=>a.folder.localeCompare(b.folder,'fr')||a.author.localeCompare(b.author,'fr'));
   return {groups:list,reports};
 }
 function connect({items,attachments,problems,$,node,action,view,paged,refresh}){
   let data;
   const field=$('health'),summary=$('shelf-summary'),shelf=$('steward');
   for(const [k,v] of Object.entries(mediaFlags))field.add(new Option(v,k));
   function rebuild(){
     data=index(items,attachments,problems);
     shelf.hidden=!items.length;
     const opts=document.createDocumentFragment(),orig=$('shelf-filter').value;
     opts.append(new Option('Tous les auteurs et fonds',''));
     for(const g of data.groups)opts.append(new Option(g.folder+' · '+g.author+' ('+g.books+')',g.id));
     const select=$('shelf-filter');select.replaceChildren(opts);
     if(data.groups.some(g=>g.id===orig))select.value=orig;
     const scope=data.groups.filter(g=>!select.value||g.id===select.value);
     const sum=k=>scope.reduce((n,g)=>n+g[k],0);
     summary.textContent='Œuvres · '+sum('books')+'    /    Fiches incomplètes · '+sum('issues')+'    /    Voix · '+sum('voices')+
       '    /    Repères estimés · '+sum('estimated')+'    /    Pages sans zone · '+sum('loose');
   }
   const matches=x=>(!$('shelf-filter').value||$('shelf-filter').value===key(x))&&(!field.value||data.reports.get(x)?.flags[field.value]);
   function choose(id,filter=''){
     $('shelf-filter').value=id;field.value=filter;$('attention').checked=false;$('search').value='';
     $('review').close();refresh();shelf.scrollIntoView({block:'start'});
   }
   function reset(){$('shelf-filter').value='';field.value=''}
   field.onchange=$('shelf-filter').onchange=refresh;
   $('shelf-reset').onclick=()=>choose('');
   $('shelf-report').onclick=()=>{
     const dest=view('Suivi par fonds et par auteur'),input=node('input'),body=node('div');
     input.placeholder='Fonds ou auteur';input.type='search';input.setAttribute('aria-label','Rechercher un auteur');input.id='shelf-search';
     const draw=()=>{
       const groups=data.groups.filter(g=>FondsCore.hits(g.folder+' '+g.author,input.value));
       body.replaceChildren(node('small',groups.length+' dossiers'));
       paged(body,groups,g=>{
         const card=node('section','','shelf-dossier'),controls=node('div','','row');
         card.append(node('small',g.folder),node('h3',g.author),
           node('p','Œuvres · '+g.books+'    /    Enregistrements · '+g.voices));
         controls.append(action('Voir le dossier',()=>choose(g.id)));
         if(g.issues)controls.append(action('À compléter ('+g.issues+')',()=>choose(g.id,'print')));
         if(g.estimated)controls.append(action('Calage à vérifier ('+g.estimated+')',()=>choose(g.id,'time')));
         if(g.loose)controls.append(action('Pages à relier ('+g.loose+')',()=>choose(g.id,'page')));
         card.append(controls);return card;
       });
     };
     dest.append(node('p','Vérifie les mentions, le minutage et les zones à relier. Un dossier complet reste à relire.'),input,body);
     input.oninput=draw;draw();
   };
   return {rebuild,matches,reset,read:x=>data.reports.get(x)};
 }
 return {index,audit,connect};
})();
if(typeof module!=='undefined')module.exports=Steward;
