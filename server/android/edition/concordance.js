/* Private concordance. Save only deliberately picked references, never search history. */
const Concordance=(()=>{
 'use strict';
 const layers={text:'Original',phonetic:'Phonétique',translation:'Traduction'};
 function matcher(value,layer,method,C){
   const q=C.norm(value);
   if(!q)throw Error('Indique quelques mots à retrouver.');
   const search=layer==='any'?Object.keys(layers):[layer],words=q.split(' ');
   if(!search.every(k=>Object.hasOwn(layers,k))||!['contains','exact','words'].includes(method))throw Error('Filtre incorrect.');
   return row=>search.filter(k=>{
     const x=' '+C.norm(row[k])+' ';
     return method==='exact'?x.includes(' '+q+' '):method==='words'?words.every(w=>x.includes(' '+w+' ')):words.every(w=>x.includes(w));
   });
 }
 function create({C,DB,e,btn,link,routeOf,row,root,active,open}){
   const limit=16;
   let groups=[],index=0,total=0,mode='query',term='',filters=null,serial=0;
   const point=(b,i)=>b.id+'@'+i;
   async function search(books,q,layer,method){
     term=q.trim();const find=matcher(q,layer,method,C);
     filters={layer,method};groups=[];total=index=0;mode='query';
     let excluded=0;
     for(const [j,b] of books.entries()){
       if(!active())return;
       if(b.status==='withdrawn'){excluded++;continue}
       root.textContent='Recherche · '+(j+1)+' / '+books.length+' · '+total+' passages';
       const v=await DB.get('versions',[b.id,b.rev]);
       if(!active())return;
       if(!v)continue;
       const ids=[],lines=C.passages(v.text,v.mode);
       for(let i=0;i<lines.length;i++){
         if(find(lines[i]).length)ids.push(i);
         if(i&&i%1200===0){await new Promise(r=>setTimeout(r,0));if(!active())return}
       }
       if(ids.length){groups.push({b,ids,first:total});total+=ids.length}
     }
     if(!active())return;
     if(!total&&excluded===books.length&&excluded)throw Error('Les dossiers retirés sont exclus de la recherche.');
     return display();
   }
   async function saved(books,filter=''){
     const entries=await DB.all('glossary');
     if(!active())return;
     groups=[];index=total=0;mode='lexicon';term=filter;
     const keys=new Map(),list=[];
     for(const item of entries){
       const b=books.find(v=>v.id===item.id&&v.status!=='withdrawn');
       if(!b)continue;
       for(const entry of item.picks){
         if(filter&&!C.hits(entry.q,filter))continue;
         list.push({b,rev:item.rev,entry});
         keys.set(C.norm(entry.q),entry.q);
       }
     }
     list.sort((a,b)=>a.entry.q.localeCompare(b.entry.q,'fr')||a.b.meta.title.localeCompare(b.b.meta.title,'fr'));
     for(const {b,rev,entry} of list)groups.push({b,rev,ids:[entry.i],first:total++,entry});
     filters={keys};
     return display();
   }
   async function display(){
     const id=++serial;
     if(!active())return;
     const lex=mode==='lexicon',items=[];
     const prev=()=>active()&&id===serial;
     const title=lex?'Mon lexique':'Dans les textes';
     const actions=(index?btn('c-page','Précédent',-limit):'')+(index+limit<total?btn('c-page','Suivant',limit):'');
     for(const {b,ids,first,entry,rev=b.rev} of groups){
       if(first>=index+limit)break;
       if(first+ids.length<=index)continue;
       const v=await DB.get('versions',[b.id,rev]);
       if(!prev())return;
       if(!v)continue;
       const lines=C.passages(v.text,v.mode);
       for(const i of ids.slice(Math.max(index-first,0),index+limit-first)){
         const p=lines[i],q=entry?.q||term,stale=rev!==b.rev;
         const matched=matcher(q,entry?.layer||filters.layer,entry?.method||filters.method,C)(p);
         const target=point(b,i);
         const text=Object.entries(layers).map(([k,label])=>p[k]?
           `<div class="fc-layer ${matched.includes(k)?'fc-found':''}"><small>${label}</small><div dir="auto">${e(p[k])}</div></div>`:'').join('');
         const controls=stale?link(routeOf('d',b.id),'Voir la version actuelle'):
           btn('hit','Passage '+(i+1),target,true)+btn('c-audio','Écouter',target)+
           (lex?link(routeOf('r',b.id),'Réviser'):btn('c-add','Lexique et révision',target));
         const del=lex?btn('c-delete','Retirer du lexique',entry.uid):'';
         items.push(`<article class="f-item fc-entry">
           <div><small>${e(b.meta.folder)} · ${e(b.meta.author)} · v${rev} · n° ${i+1}</small>
           <h3 dir="auto">${e(v.meta.title)}</h3>
           ${lex?'<strong dir="auto">'+e(q)+'</strong>':''}
           ${stale?'<p>Exemple conservé dans une ancienne version.</p>':''}${text}
           <small>${e([v.meta.source,v.meta.edition].filter(Boolean).join(' · ')||'Référence à documenter')}</small></div>
           ${row(controls+del)}</article>`);
       }
     }
     if(!prev())return;
     root.innerHTML=`<section class="f-panel"><strong>${title}</strong>
       <p>${lex?filters.keys.size+' expressions · ':groups.length+' œuvres · '}${total} passages${total?' · '+(index+1)+' à '+Math.min(index+limit,total):''}</p>
       ${lex?'<small>Exemples privés. Retirer un exemple garde son calendrier de révision.</small>':'<small>« Lexique et révision » conserve l’expression et ajoute ce passage au programme.</small>'}
       ${row(btn('c-close','Catalogue')+(lex&&term?btn('c-all','Tout le lexique'):'')+actions)}
       <p id="fc-feedback" role="status"></p></section>`+items.join('')+(items.length>4?row(actions):'');
   }
   async function act(cmd,value,books,element){
     if(!active())return;
     if(cmd==='c-page'){
       index=Math.max(0,index+Number(value));await display();if(active())root.scrollIntoView({block:'start'});return;
     }
     if(cmd==='c-all')return saved(books);
     if(cmd==='c-delete'){
       const group=groups.find(g=>g.entry?.uid===value);
       if(!group)return;
       await DB.glossary(group.b,group.rev,group.entry,null);
       return saved(books,term);
     }
     const [book,pos]=value.split('@'),i=Number(pos),b=books.find(x=>x.id===book);
     if(!b||i<0||i>=b.count||!Number.isInteger(i))throw Error('Référence indisponible.');
     if(cmd==='c-audio')return open(b,i);
     if(cmd==='c-add'){
       const entry={i,q:term,uid:crypto.randomUUID(),...filters};
       await DB.glossary(b,b.rev,entry,ReviewPlan.day());
       if(active()&&element){element.textContent='Au lexique · à réviser';element.disabled=true}
     }
   }
   return {act,search,saved};
 }
 return {matcher,create};
})();
if(typeof module!=='undefined')module.exports=Concordance;
