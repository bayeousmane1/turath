/* Offline litanies. A stamp is a civil day chosen by the reader, never a religious ruling. */
const WirdEngine=(()=>{
 'use strict';
 const need=(ok,why='Fichier de wird invalide.')=>{if(!ok)throw Error(why)};
 const pad=n=>String(n).padStart(2,'0');
 const iso=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 const local=s=>new Date(s+'T12:00:00');
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(local(s))===s;
 function add(s,n){need(date(s));const d=local(s);d.setDate(d.getDate()+n);return iso(d)}
 const monday=s=>add(s,-((local(s).getDay()+6)%7));
 const slotNames={am:'Matin',pm:'Soir',daily:'Journée',noon:'Après Zuhr',sunset:'Après Maghrib',isha:'Après Icha',fri:'Vendredi',day:'Jour',night:'Nuit'};
 const modes={pair:'Matin et soir',once:'Une séance',friday:'Le vendredi',combined:'En complément · Zuhr, Maghrib, Icha',week:'Jour et nuit',midday:'Après Zuhr'};
 const slots=(mode,s)=>mode==='friday'?(local(s).getDay()===5?['fri']:[]):mode==='week'?['day','night']:mode==='pair'?['am','pm']:mode==='combined'?['noon','sunset','isha']:mode==='midday'?['noon']:['daily'];
 const key=(id,day,slot)=>[id,day,slot].join(':');
 const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
 const str=(s,n,empty=false)=>typeof s==='string'&&s.length<=n&&(empty||s.trim())&&!/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s);
 function safe(s,n,empty=false){need(str(s,n,empty),'Vérifie les champs vides, les caractères et les longueurs.');return s.trim()}
 function readEntry(v){
   need(v&&typeof v==='object'&&!Array.isArray(v));
   const b={title:safe(v.title,100),group:safe(v.group,110),source:safe(v.source,400),about:safe(v.about??'',1250,true),time:safe(v.time??'',850,true),info:safe(v.info??'',1800,true)};
   need(Array.isArray(v.modes)&&int(v.modes.length,1,6)&&new Set(v.modes).size===v.modes.length&&v.modes.every(m=>typeof m==='string'&&Object.hasOwn(modes,m)&&m!=='week'),'Rythme inconnu.');
   b.modes=v.modes.slice();
   b.pages=v.pages??[];
   need(Array.isArray(b.pages)&&b.pages.length<=24,'Trop de pages.');
   for(const p of b.pages){
     need(typeof p==='string'&&p.length<=2200000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(p),'Seuls les feuillets PNG intégrés sont admis.');
     const h=atob(p.slice(22,54)),u=i=>h.charCodeAt(i)*16777216+h.charCodeAt(i+1)*65536+h.charCodeAt(i+2)*256+h.charCodeAt(i+3);
     need(h.slice(12,16)==='IHDR'&&int(u(16),1,2600)&&int(u(20),1,3400),'Dimensions du feuillet non prises en charge.');
   }
   need(Array.isArray(v.steps)&&int(v.steps.length,1,200),'De 1 à 200 passages par wird.');
   b.steps=v.steps.map((x,i)=>{
     need(x&&int(x.n,1,10000),'Nombre invalide au passage '+(i+1)+'.');
     const t={name:safe(x.name,100),ar:safe(x.ar??'',4400,true),ph:safe(x.ph??'',4400,true),note:safe(x.note??'',850,true),warn:safe(x.warn??'',620,true),n:x.n};
     // Optional translation. Absent when empty so that earlier editions keep their identifier.
     if(x.tr!==undefined&&x.tr!==''){t.tr=safe(x.tr,4400)}
     if(x.page!==undefined){
       need(int(x.page,1,b.pages.length)&&int(x.top,0,9999)&&int(x.bottom,x.top+1,10000),'Zone de page invalide.');
       Object.assign(t,{page:x.page,top:x.top,bottom:x.bottom});
     }
     need(t.ar||t.ph||t.page,'Le passage '+(i+1)+' est vide.');
     return t;
   });
   return b;
 }
 async function digest(text){
   need(globalThis.crypto?.subtle,'Ouvre le lecteur sur un appareil permettant les contrôles d’intégrité.');
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
 }
 async function pack(records){
   const entries=records.map(readEntry);
   need(int(entries.length,1,12));
   const data=JSON.stringify(entries);
   need(new Blob([data]).size<8*1024*1024-256,'Réduis le carnet à moins de 8 Mio.');
   return {schema:'turath-wird-1',entries,checksum:await digest(data)};
 }
 async function unpack(raw){
   need(typeof raw==='string'&&raw.length<=8*1024*1024,'Fichier trop volumineux.');
   let obj;try{obj=JSON.parse(raw)}catch{throw Error('Choisis un carnet de wirds JSON exporté par TURÂTH.')}
   need(obj?.schema==='turath-wird-1'&&Array.isArray(obj.entries)&&int(obj.entries.length,1,12),'Choisis un carnet de wirds TURÂTH.');
   need(obj.checksum===await digest(JSON.stringify(obj.entries)),'Ce carnet a changé depuis son export. Vérifie le fichier source.');
   const list=await Promise.all(obj.entries.map(async r=>{
     const b=readEntry(r);
     return {...b,id:'p-'+(await digest(JSON.stringify(b))).slice(0,32),private:true};
   }));
   need(new Set(list.map(b=>b.id)).size===list.length,'La même version apparaît deux fois.');
   return list;
 }
 function parse(lines){
   const rows=lines.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   need(int(rows.length,1,200),'Ajoute entre 1 et 200 lignes.');
   return rows.map((s,i)=>{
     const p=s.split('|').map(v=>v.trim());
     need(p.length>=3&&p.length<=5&&/^[1-9]\d{0,4}$/.test(p[0])&&+p[0]<=10000&&p[1]&&(p[2]||p[3]),'Ligne '+(i+1)+' · nombre | intitulé | texte | phonétique facultative | traduction facultative');
     const r={name:p[1],n:+p[0],ar:p[2],ph:p[3]||''};if(p[4])r.tr=p[4];return r;
   });
 }
 function create(steps){return {at:0,counts:steps.map(()=>0),seen:[],done:0,changed:0}}
 function check(s,steps){
   return !!s&&int(s.at,0,steps.length-1)&&Array.isArray(s.counts)&&s.counts.length===steps.length&&s.counts.every((n,i)=>int(n,0,steps[i].n))&&Array.isArray(s.seen)&&s.seen.every(i=>int(i,0,steps.length-1))&&int(s.done,0,8640000000000000)&&(!s.done||s.counts.every((n,i)=>steps[i].n===n));
 }
 function summary(s,steps){
   const done=s.counts.reduce((x,v,i)=>x+Number(v===steps[i].n),0);
   return {done,all:done===steps.length,total:steps.length,count:s.counts.reduce((x,v)=>x+v,0),target:steps.reduce((x,v)=>x+v.n,0),first:steps.findIndex((v,i)=>s.counts[i]<v.n)};
 }
 function change(prev,steps,action,value,now=Date.now()){
   need(check(prev,steps),'La séance ne correspond plus à cette édition.');
   const s={...prev,counts:prev.counts.slice(),seen:prev.seen.slice(),changed:now},i=s.at,t=steps[i];
   need(!s.done||action==='reopen','Cette séance est déjà terminée.');
   if(action==='ack'){if(!s.seen.includes(i))s.seen.push(i)}
   else if(action==='goto'){need(int(value,0,steps.length-1));s.at=value}
   else if(action==='reopen')s.done=0;
   else if(action==='next'){need(s.counts[i]===t.n,'Termine ce passage.');s.at=i+1<steps.length?i+1:i}
   else if(action==='finish'){
     need(summary(s,steps).all&&steps.every((v,j)=>!v.warn||s.seen.includes(j)),'Vérifie tous les passages avant de terminer.');
     s.done=now;
   }else{
     need(!t.warn||s.seen.includes(i),'Lis la note sur la source avant de compter.');
     if(action==='inc')s.counts[i]=Math.min(t.n,s.counts[i]+1);
     else if(action==='dec')s.counts[i]=Math.max(0,s.counts[i]-1);
     else if(action==='adjust'){need(int(value,0,t.n),'Choisis un nombre de 0 à '+t.n+'.');s.counts[i]=value}
     else throw Error('Commande inconnue.');
   }
   return s;
 }
 function days(id,profiles,history,start,end){
   need(date(start)&&date(end)&&start<=end&&add(start,370)>=end);
   const p=profiles[id]||[];
   const out=[];
   for(let d=start;d<=end;d=add(d,1)){
     const setting=p.filter(x=>x.since<=d).at(-1);
     const items=setting?slots(setting.mode,d):[];
     for(const slot of items){
       const k=key(id,d,slot);
       out.push({day:d,slot,k,entry:history[k]});
     }
   }
   return out;
 }
 /* L'instantané embarqué face à ce que l'appareil garde : les wirds à poser (leur fiche du catalogue et, sur l'appareil, les versions qu'ils remplacent) et les livres à retirer.
    pris : date de l'instantané ; recu : dernière réception en ligne (0 : jamais). Après une réception plus récente, le catalogue en ligne fait foi : rien ne bouge.
    Sinon un wird absent est posé, un wird corrigé depuis remplace l'ancien, et un wird embarqué que l'instantané ne publie plus s'en va. */
 function embarque(pris,list,stored,recu){
   const poser=[],retirer=[];
   if(recu>=pris)return {poser,retirer};
   const ids=new Set(list.map(m=>m.id));
   for(const m of list){
     const la=stored.filter(b=>b.catalog===m.id);
     if(la.length&&!(Date.parse(la[0].changed)<Date.parse(m.changed)))continue;
     poser.push({meta:m,remplace:la.map(b=>b.id)});
   }
   retirer.push(...stored.filter(b=>b.embarque&&b.catalog&&!ids.has(b.catalog)).map(b=>b.id));
   return {poser,retirer};
 }
 /* Ce que rend « Recevoir le catalogue », face à ce que l'appareil garde.
    copie : le catalogue entier que sert le site, tel que publié à la date « pris » (null s'il n'a pas répondu) ;
    list : ce que le serveur publie maintenant (null s'il n'a pas répondu) ; packs : les carnets qu'il a donnés, ceux que la copie n'a pas ou n'a plus à jour.
    Rend les wirds à poser (fiche, carnet, versions qu'ils remplacent), les livres à retirer, et combien de wirds publiés n'ont pas pu être reçus.
    null : ni l'un ni l'autre n'a répondu. */
 function recevoir({list,packs,copie},stored,recu){
   const quand=t=>Date.parse(t)||0,fiches=l=>Array.isArray(l)?l.filter(m=>m&&typeof m.id==='string'):null;
   const carnet=(l,id)=>Array.isArray(l)?l.find(p=>p&&p.id===id)?.pack:undefined,ici=id=>stored.filter(b=>b.catalog===id);
   const publies=fiches(list),pris=quand(copie?.pris),site=pris?fiches(copie.list):null;
   if(!publies&&!site)return null;
   const poser=[],retirer=[];let manque=0;
   const pose=(meta,pack)=>poser.push({meta,pack,remplace:ici(meta.id).map(b=>b.id)});
   if(publies)for(const m of publies){
     const vu=site?.find(c=>c.id===m.id),la=ici(m.id),pack=carnet(packs,m.id)||(vu?.changed===m.changed?carnet(copie.packs,m.id):undefined);
     if(pack){pose(m,pack);continue}
     if(la.length&&m.changed&&la[0].changed===m.changed)continue;
     // La version publiée n'a pas pu être reçue : le plus récent de ce que l'on a reste, l'appareil ou la copie du site.
     manque++;
     const hier=vu&&carnet(copie.packs,m.id);
     if(hier&&!(la.length&&quand(la[0].changed)>=quand(vu.changed)))pose(vu,hier);
   }else{
     // Le site seul : sa copie ne vaut que si elle a été prise après la dernière réception.
     if(recu>=pris)return {poser,retirer,manque};
     for(const m of site){const la=ici(m.id),pack=carnet(copie.packs,m.id);if(pack&&!(la.length&&quand(la[0].changed)>quand(m.changed)))pose(m,pack)}
   }
   // Le serveur dit ce qui est publié. Sans lui, un wird absent de la copie a été retiré, sauf s'il a été publié après elle.
   const la=new Set((publies||site).map(m=>m.id));
   for(const b of stored)if(!la.has(b.catalog)&&(publies||!(quand(b.changed)>pris)))retirer.push(b.id);
   return {poser,retirer,manque};
 }
 return {need,iso,local,date,add,monday,slotNames,modes,slots,key,pack,unpack,parse,readEntry,create,summary,change,check,days,digest,embarque,recevoir};
})();
if(typeof module!=='undefined')module.exports=WirdEngine;
