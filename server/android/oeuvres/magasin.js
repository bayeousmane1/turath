const OeuvresMagasin=(()=>{
const C=typeof module==='object'?require('./coeur.js'):OeuvresCoeur,T=typeof module==='object'?require('./texte.js'):OeuvresTexte,O=typeof module==='object'?require('./oreille.js'):OeuvresOreille;
let ouverture;
function base(){
 return ouverture??=new Promise((ok,non)=>{
 const r=indexedDB.open('turath-oeuvres-1',1);
 r.onupgradeneeded=()=>['textes','sons','partiels'].forEach(n=>r.result.createObjectStore(n));
 r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)
 })
}
/* Ce qui n'a pas pu être gardé, dit en clair : l'appareil, lui, parlerait anglais. */
async function agir(n,op,...args){
 const db=await base();
 return new Promise((ok,non)=>{
 const t=db.transaction(n,op.startsWith('get')?'readonly':'readwrite'),r=t.objectStore(n)[op](...args);
 t.oncomplete=()=>ok(r.result);t.onabort=()=>non(dire(t.error))
 })
}
/* partout : aucune autre œuvre n'y entrerait non plus. */
const dire=err=>{
 const dit=err?.name==='QuotaExceededError'?'Il n’y a plus assez de place sur cet appareil.':/\bblob/i.test(err?.message)?'En navigation privée, aucun enregistrement n’est gardé. Ouvre TURÂTH dans un onglet ordinaire.':'';
 return dit?Object.assign(Error(dit),{partout:true}):err
};
const liste=()=>agir('textes','getAll'),fiche=id=>agir('textes','get',id),sauver=x=>agir('textes','put',x,x.f.id);
const son=p=>agir('sons','get',p.sha256),ajouter=async(p,b)=>agir('sons','put',await C.controler(p,b),p.sha256);
/* Une œuvre et les sons qui viennent avec elle, d'un seul bloc : quitter la page au milieu laisse tout, ou rien. sons : [[piste, fichier]], dont l'empreinte vient d'être prise. */
async function poser(x,sons){
 const db=await base();
 return new Promise((ok,non)=>{
 const t=db.transaction(['textes','sons'],'readwrite');
 for(const [p,b] of sons)t.objectStore('sons').put(b.slice(0,b.size,p.type),p.sha256);
 t.objectStore('textes').put(x,x.f.id);
 t.oncomplete=()=>ok(x);t.onabort=()=>non(dire(t.error))
 })
}
/* Ces enregistrements ont quitté une œuvre : ceux dont plus aucune autre ne se sert libèrent leur place. */
async function menage(sons){const utiles=new Set((await liste()).flatMap(o=>o.f.pistes.map(p=>p.sha256)));for(const s of new Set(sons))if(!utiles.has(s))await agir('sons','delete',s)}
const PISTES=16,neuf=f=>({f:C.verifier(f),notes:{},favoris:[],positions:{},voix:'',ouvert:0,place:0});
/* Les voix reçues rejoignent celles d'ici. Pour un même son, les repères les plus complets l'emportent quand ils contiennent les autres ;
   deux calages différents restent côte à côte : rien de ce qui a été calé n'est remplacé en silence. */
const contient=(a,b)=>{const l=new Set(a.map(String));return b.every(r=>l.has(String(r)))};
/* La marque d'un calage déjà reçu pour un son : le même fichier rouvert n'apporte rien, même si l'on a depuis déplacé ou retiré des repères. */
const marque=p=>{let h=2166136261;for(const c of String(p.reperes))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return p.sha256.slice(0,12)+p.reperes.length+'-'+h.toString(36)};
function voix(ici,recues,recu,deja,place){
 const l=ici.map(p=>({...p}));
 for(const q of recues){
 if(deja.has(marque(q))&&l.some(t=>t.sha256===q.sha256))continue;
 const p={...q,reperes:T.deplacer(q.reperes,place)};
 const vide=recu&&!p.reperes.length&&p.nom.includes(' · à caler');  // l'outil la rend sans repère, exprès : elle se range à côté de la voix déjà calée
 if(l.some(t=>t.sha256===p.sha256&&contient(t.reperes,p.reperes)&&!(vide&&t.reperes.length)))continue;
 const t=l.find(t=>t.id===p.id),meme=t?.sha256===p.sha256;
 if(meme&&contient(p.reperes,t.reperes)){t.reperes=p.reperes;if(p.onde)t.onde=p.onde;continue}
 if(meme&&!recu||l.length>=PISTES)continue;
 let k=1,id=p.id;while(l.some(t=>t.id===id))id=p.id.slice(0,76)+'-'+ ++k;
 l.push(k>1?{...p,id,nom:p.nom.slice(0,225)+' (reçue)'}:p)
 }
 return l
}
/* Deux états du même texte, l'un corrigé depuis : quel vers de l'un répond à quel vers de l'autre. Les vers pareils se retrouvent ; entre eux, autant d'un côté
   que de l'autre se répondent dans l'ordre, et sinon les plus ressemblants. Moins de la moitié en commun : ce sont deux textes, et rien n'est rendu. */
const dit=v=>(v[0]+' '+(v[1]||'')).normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').trim();
const lettres=s=>{const l=s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),m=new Set();for(let i=1;i<l.length;i++)m.add(l.slice(i-1,i+1));return m};
/* La plus longue suite de paires, dans l'ordre, qui valent le plus : [[i, j]]. */
function suite(n,k,vaut){
 const t=Array.from({length:n+1},()=>new Float32Array(k+1)),l=[];
 for(let i=n-1;i>=0;i--)for(let j=k-1;j>=0;j--){const w=vaut(i,j);t[i][j]=Math.max(t[i+1][j],t[i][j+1],w?t[i+1][j+1]+w:0)}
 for(let i=0,j=0;i<n&&j<k;){const w=vaut(i,j);if(w&&t[i][j]===Math.fround(t[i+1][j+1]+w)){l.push([i++,j++])}else if(t[i+1][j]>=t[i][j+1])i++;else j++}
 return l
}
function apparier(de,vers){
 const a=de.map(dit),b=vers.map(dit),m=new Map();let d=0,x=a.length,y=b.length;
 while(d<x&&d<y&&a[d]===b[d])m.set(d,d++);
 while(x>d&&y>d&&a[x-1]===b[y-1])m.set(--x,--y);
 const pareils=suite(x-d,y-d,(i,j)=>a[d+i]===b[d+j]?1:0);
 if((m.size+pareils.length)*2<Math.min(a.length,b.length))return null;
 let i=d,j=d;
 for(const [p,q] of [...pareils.map(([p,q])=>[d+p,d+q]),[x,y]]){
 const n=p-i,k=q-j;
 if(n===k)for(let r=0;r<n;r++)m.set(i+r,j+r);
 else if(n&&k&&n*k<=40000){
 const u=a.slice(i,p).map(lettres),v=b.slice(j,q).map(lettres);
 for(const [g,h] of suite(n,k,(g,h)=>{let c=0;for(const s of u[g])if(v[h].has(s))c++;c=2*c/(u[g].size+v[h].size||1);return c>.5?c:0}))m.set(i+g,j+h)
 }
 if(p<x)m.set(p,q);
 i=p+1;j=q+1
 }
 return m
}
/* Ce que le schéma d'une œuvre ne porte pas : sa voie, son recueil, son rang, qui l'a traduite ; et de chaque voix, qui récite (un groupe ou une seule personne),
   d'où elle vient et qui l'a permise. Seulement ce qui est rempli. */
const OEUVRE=['voie','recueil','rang','traduction'],dits=(x,noms,n=1000)=>Object.fromEntries(noms.filter(k=>typeof x?.[k]==='string'&&x[k].trim()).map(k=>[k,x[k].trim().slice(0,n)]));
const deVoix=v=>({...(['kurel','rajass'].includes(v?.style)?{style:v.style}:{}),...dits(v,['source','accord'])});
function dossier(x,pistes){
 const voix=Object.fromEntries(pistes.map(p=>[p.id,deVoix(x?.voix?.[p.id])]).filter(([,v])=>Object.keys(v).length)),f={...dits(x,OEUVRE),...(Object.keys(voix).length?{voix}:{})};
 return Object.keys(f).length?f:undefined
}
/* Un enregistrement trop lourd pour une œuvre : l'atelier le garde (atelier/magasin.js) jusqu'à ce qu'il l'ait allégé. */
const deGros=g=>typeof g?.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(g.id)&&/^[0-9a-f]{64}$/.test(g.sha256)&&C.entier(g.octets,1,2**31)&&C.entier(g.duree,1,864e5)&&/^audio\/[a-z0-9.+-]{1,40}$/.test(g.type)?{id:g.id,sha256:g.sha256,octets:g.octets,duree:g.duree,type:g.type}:null;
/* Où l'œuvre est en ligne : {id : son adresse, le, texte : la marque de celui qui s'y lit, fiche : l'empreinte de ce qui s'y lit, vers : leur nombre, voix : {[clé]: {id, signe, dit}}} (atelier/coeur.js). */
const ADRESSE=/^[a-z0-9][a-z0-9-]{1,59}$/;
const adresse=s=>typeof s==='string'&&ADRESSE.test(s),deParue=p=>adresse(p?.id)&&p.voix&&typeof p.voix==='object'?{id:p.id,le:C.entier(p.le,0,Number.MAX_SAFE_INTEGER)?p.le:0,texte:String(p.texte||'').slice(0,20),...(p.fiche?{fiche:String(p.fiche).slice(0,64)}:{}),...(C.entier(p.vers,1,20000)?{vers:p.vers}:{}),
 voix:Object.fromEntries(Object.entries(p.voix).filter(([,v])=>adresse(v?.id)).slice(0,PISTES).map(([k,v])=>[k.slice(0,80),{id:v.id,signe:String(v.signe||'').slice(0,20),...(v.dit?{dit:String(v.dit).slice(0,20)}:{})}]))}:null;
/* Ce que l'atelier retient de chaque voix : {[clé]: {seul : elle reste ici, tait : la marque des vers qu'elle ne dit pas, et c'est voulu, doute et refus : ce qu'il en a dit}}. */
const deSuivi=s=>Object.fromEntries(Object.entries(s||{}).slice(0,2*PISTES).map(([k,v])=>[k.slice(0,80),{...(v?.seul===true?{seul:true}:{}),...dits(v,['tait','doute','refus'])}]).filter(([,v])=>Object.keys(v).length));
/* Les voix dont l'enregistrement n'est pas encore là : [{nom, style, source, accord, temps : ceux de leurs sous-titres, ou null, gros}]. n : le nombre de vers. */
const attentes=(l,n)=>(Array.isArray(l)?l:[]).flatMap(v=>{
 const t=v?.temps,tenus=Array.isArray(t?.debuts)&&t.debuts.length&&C.entier(t.fin,0,864e5)&&t.debuts.every((r,j,l)=>Array.isArray(r)&&C.entier(r[0],0,t.fin)&&(!j||r[0]>l[j-1][0])&&C.entier(r[1],0,n-1)),w={...dits(v,['nom'],240),...deVoix(v)},gros=deGros(v?.gros);
 return tenus||gros||Object.keys(w).length?[{nom:'',style:'',source:'',accord:'',...w,temps:tenus?{debuts:t.debuts.map(r=>r.slice(0,2)),fin:t.fin}:null,...(gros?{gros}:{})}]:[]
}).slice(0,PISTES);
/* Les temps d'une voix, une fois ses vers à leur nouveau rang. Ce qu'elle dit d'un vers qui n'est plus là n'est d'aucun vers. */
const suivre=(temps,p)=>{const debuts=(temps?.debuts||[]).flatMap(([ms,i])=>p[i]===undefined?[]:[[ms,p[i]]]);return debuts.length?{...temps,debuts}:null};
/* La même voix en attente : son nom, ou les mêmes instants. */
const pareilles=(a,v)=>!!a.nom&&C.plier(a.nom)===C.plier(v.nom||v.propose||'')||!!a.temps&&!!v.temps&&a.temps.fin===v.temps.fin&&a.temps.debuts.every(([ms],k)=>v.temps.debuts[k]?.[0]===ms);
/* L'enregistrement d'une voix qui attendait est arrivé depuis : une piste porte son nom, ou ses instants. */
const arrivee=(v,pistes)=>pistes.some(p=>v.nom?(C.plier(p.nom)+' ').startsWith(C.plier(v.nom)+' '):v.temps?.debuts.every(([ms])=>p.reperes.some(r=>r[0]===ms)));
/* Deux notes du même vers se suivent ; celle qui contient l'autre suffit. */
const deuxNotes=(v,w='')=>v.includes(w)?v:w.includes(v)?w:(v+'\n'+w).length>5000?v:v+'\n'+w;
/* a : l'œuvre d'ici ; x : celle qui arrive. Son texte ne remplace jamais celui d'ici : ses voix, ses notes et ses vers gardés rejoignent les vers qui leur répondent. */
function reunir(a,x,recu){
 const b=neuf(x.f),place=apparier(x.f.vers,(a||x).f.vers);
 if(!place)throw Error('Une autre œuvre porte déjà ce nom. Ton texte est conservé.');
 const deja=new Set([...(a?.recus||[]),...(!recu&&x.recus||[])]);
 if(a)b.f={...a.f,pistes:voix(a.f.pistes,x.f.pistes,recu,new Set(a.recus),place)};
 const n=b.f.vers.length-1,ok=i=>C.entier(i,0,n);
 if(recu)for(const p of x.f.pistes)deja.add(marque(p));
 if(deja.size)b.recus=[...deja].slice(-200);
 for(const d of [x,a].filter(Boolean)){
 const ou=i=>d===x&&C.entier(i,0,x.f.vers.length-1)?place.get(i):i;
 for(const [k,v] of Object.entries(d.notes||{}))if(ok(ou(+k))&&String(+k)===k&&typeof v==='string'&&v.length<=5000)b.notes[ou(+k)]=deuxNotes(v,b.notes[ou(+k)]);
 for(const i of d.favoris||[])if(ok(ou(i))&&!b.favoris.includes(ou(i)))b.favoris.push(ou(i));
 for(const p of b.f.pistes)if(C.entier(d.positions?.[p.id],0,p.duree))b.positions[p.id]=d.positions[p.id];
 if(b.f.pistes.some(p=>p.id===d.voix))b.voix=d.voix;
 if(ok(ou(d.place)))b.place=ou(d.place);
 if(Number.isSafeInteger(d.ouvert))b.ouvert=d.ouvert;
 if(d.garde===true)b.garde=true;
 }
 for(const p of b.f.pistes){      // la place de la vérification à l'oreille, et ce qu'il en reste à entendre
 const d=a?.f.pistes.some(q=>q.id===p.id)?a:x,ms=d.verifie?.[p.id],reste=O.lire(d.ecoute?.[p.id],p.reperes);
 if(C.entier(ms,0,p.duree))b.verifie={...b.verifie,[p.id]:ms};if(reste)b.ecoute={...b.ecoute,[p.id]:reste}
 }
 const parue=deParue(a?.publie||x.publie);if(parue)b.publie=parue;if((a||x).prive===true)b.prive=true;
 const {relire}=a||x,siennes=attentes(x.attente,x.f.vers.length).map(v=>({...v,gros:null,...(a?{temps:suivre(v.temps,x.f.vers.map((_,i)=>place.get(i)))}:{})})),ici=attentes(a?.attente,n+1);      // le son trop lourd d'un autre appareil n'est pas ici
 const l=attentes([...ici,...siennes.filter(v=>!a||!ici.some(w=>pareilles(w,v))&&!arrivee(v,b.f.pistes))],n+1);if(l.length)b.attente=l;
 const suivi=deSuivi((a||x).suivi);if(Object.keys(suivi).length)b.suivi=suivi;
 // Une voix venue d'ailleurs a pu changer d'identifiant en arrivant : son enregistrement la fait reconnaître.
 const sait=p=>a?.fiche?.voix?.[p.id]||x.fiche?.voix?.[x.f.pistes.find(q=>q.id===p.id||q.sha256===p.sha256)?.id];
 const su=dossier({...x.fiche,...dits(a?.fiche,OEUVRE),voix:Object.fromEntries(b.f.pistes.map(p=>[p.id,sait(p)]))},b.f.pistes);if(su)b.fiche=su;
 if(Array.isArray(relire)){const l=relire.filter(r=>Array.isArray(r)&&ok(r[0])&&typeof r[1]==='string').map(([i,...r])=>[i,...r.slice(0,2).map(s=>String(s).slice(0,600))]);if(l.length)b.relire=l}
 C.verifier(b.f);return b
}
const garde={lire:async()=>({oeuvres:await liste()}),dire:d=>{const n=d?.oeuvres?.length||0;return n?n+(n>1?' œuvres':' œuvre')+' sans les sons':''},
/* Une œuvre refusée n'empêche pas les autres de revenir. Rend ce qu'il faut en dire : les textes d'ici qui n'ont pas changé, tous nommés. */
async rendre(d){
 const siens=[];let refus;
 for(const x of d?.oeuvres||[])try{
 C.verifier(x.f);const ici=await fiche(x.f.id);await sauver(reunir(ici,x));
 if(ici&&!C.memes(ici.f.vers,x.f.vers))siens.push('« '+ici.f.titre+' »')
 }catch(err){refus??=err}
 const dit=siens.length?new Intl.ListFormat('fr').format(siens)+(siens.length>1?' : tes textes diffèrent de ceux de la sauvegarde. Les tiens sont conservés.':' : ton texte diffère de celui de la sauvegarde. Le tien est conservé.'):'';
 if(refus)throw refus.name==='Error'&&dit?Error(refus.message+' '+dit):refus;
 return dit
 }};
return {PISTES,agir,dire,liste,fiche,sauver,neuf,son,ajouter,poser,menage,marque,apparier,dossier,attentes,reunir,garde,suivre,pareilles}
})();
if(typeof module==='object')module.exports=OeuvresMagasin;
