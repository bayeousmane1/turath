/* L'envoi des récitations à l'atelier, leur retour découpées en versets, puis leur publication : un enregistrement après l'autre, et ce qui est coupé reprend où il en était. Rien ici ne touche à l'écran.
   D : le dépôt des récitations ; G : le magasin de l'appareil ; empreinte(blob, avance) ; change(x, peu) : il a bougé, ou seulement avancé.
   Un envoi : {id, voix, geste, recitant, nom, etape : file, envoi, attente, rendue ou refusee ; octets, sha256, parts ou lien ; pour une photo, apercu : ce qu'elle montre déjà ici ; lot, n, cours, appel, le, fait, total, raison, r : ce que la machine a découpé, juges, absents, sourates}.
   Le lot, chez GitHub, fait foi : un autre appareil, ou celui-ci remis à neuf, y retrouve ce qui est en route. */
function RecitationsEnvoi({D,G,empreinte,change=()=>{},dormir=ms=>new Promise(ok=>setTimeout(ok,ms))}){
const C=RecitationsCoeur,PART=4e6,RAPPEL=6e5,TROP_VIEUX=3*864e5,RYTHME=1000;      // GitHub compte aussi les demandes d'une même minute
const l=new Map();let marche=false,appele=0,aAppeler=false,ligne=null;
const tenir=x=>{if(l.get(x.id)!==x)throw Error('Envoi abandonné.')};
/* Ce qui n'a pas pu se ranger n'est pas arrivé : l'envoi reste tel que l'appareil le garde. */
const noter=async(x,plus={})=>{tenir(x);const avant={...x};Object.assign(x,plus);try{await G.agir('envois','put',x,x.id)}catch(err){for(const k of Object.keys(x))delete x[k];Object.assign(x,avant);throw err}change(x)};
const oublier=async x=>{if(l.get(x.id)!==x)return;l.delete(x.id);await G.agir('envois','delete',x.id);await G.agir('sons','delete',x.id);change(x)};
const charger=async()=>{for(const x of await G.agir('envois','getAll'))l.set(x.id,x)};
const lire=async s=>{const t=await(await D.prendre(s)).text();try{return JSON.parse(t)}catch{throw Error('Ce que l’atelier a rendu est arrivé abîmé : renvoie cet enregistrement.')}};
/* Ce que le dépôt contient, à cet instant : chaque récitant et ses sourates, même incomplètes. */
const enLigne=async neuf=>!neuf&&ligne||(ligne=(await D.etat()).voix);
/* Un envoi en panne n'arrête pas les autres : il dit pourquoi. Sans réseau, sans clé valable ou quand GitHub demande d'attendre, tout s'arrête et rien n'est perdu.
   De même quand c'est l'appareil qui n'a pas pu ranger : l'envoi n'y est pour rien, et il reste tel qu'il était. */
async function chacun(x,f){
 try{return await f()}
 catch(err){
  if(l.get(x.id)!==x)return;
  if(C.appareil(err))throw Object.assign(Error(C.mots(err)),{partout:true});
  if(!err.partout)return void await noter(x,{etape:'refusee',raison:C.mots(err)});
  if(['file','envoi'].includes(x.etape))await noter(x,{etape:'envoi',raison:err.message});
  throw err
 }
}

/* ---- Donner, publier, retirer ---- */

const neuf=(voix,recitant,geste,plus)=>({id:crypto.randomUUID(),voix,recitant,geste,nom:'',etape:'file',lot:0,n:0,cours:false,le:Date.now(),fait:0,total:0,raison:'',sourates:[],absents:[],juges:{},...plus});
async function poser(x,b){if(b)await G.agir('sons','put',b,x.id);l.set(x.id,x);try{await noter(x)}catch(err){l.delete(x.id);throw err}}
/* sources : [{blob, nom}] ou [{lien, nom, sourate}] ; d'un dossier partagé, sourates : celles que l'on y prend, toutes si rien n'est dit. */
async function ajouter(voix,recitant,sources){
 let i=0;for(const {blob,lien,nom,sourate,sourates=sourate?[sourate]:[]} of sources){
  if(blob&&blob.size>C.LOURD)throw Error('« '+nom+' » pèse plus de 400 Mo : partage-le en deux.');
  await poser(neuf(voix,recitant,'couper',{nom,le:Date.now()+i++,...(lien?{lien,sourates}:{octets:blob.size,parts:[]})}),blob)
 }
}
/* Ce que l'oreille a tranché s'écrit aussitôt. */
const juger=(id,cle,place)=>{const x=l.get(id);return noter(x,{juges:{...x.juges,[cle]:place}})};
const absent=(id,k)=>{const x=l.get(id);return noter(x,{absents:[...new Set([...x.absents,k])]})};
const revoir=(id,cles)=>{const x=l.get(id);return noter(x,{juges:Object.fromEntries(Object.entries(x.juges).filter(([k])=>!cles.includes(k)))})};
/* Rend les envois dont une coupe est à refaire ; les autres partent. */
async function publier(ids){
 const mal=[];for(const id of ids){
  const x=l.get(id);if(!x?.r||C.restent(x.r,x).length)continue;
  const {versets,fautes}=C.placer(x.r,x);if(fautes.length){await revoir(id,fautes);mal.push(x);continue}
  await noter(x,{geste:'publier',versets,etape:'file',raison:''})
 }
 return mal
}
const retirer=(voix,recitant,sourates=[])=>poser(neuf(voix,recitant,'retirer',{sourates,nom:sourates.length?'':'Toutes ses sourates'}));
const corriger=(voix,recitant)=>poser(neuf(voix,recitant,'fiche',{nom:'Sa fiche'}));
/* La photo d'une voix, déjà carrée et petite ; sans photo, celle qui est en ligne s'en va. La dernière choisie remplace celle qui attendait. */
async function photo(voix,court,blob,apercu=''){
 for(const y of [...l.values()])if(y.geste==='photo'&&y.voix===voix)await renoncer(y.id);
 return poser(neuf(voix,null,'photo',{nom:'Photo · '+court,octets:blob?.size||0,apercu}),blob)
}
/* Après un refus : la même demande repart, et rien de ce que l'oreille a tranché n'est à refaire. */
async function renvoyer(id){const x=l.get(id);if(x.geste==='couper')Object.assign(x,{r:undefined,juges:{},absents:[],...(x.lien?{}:{parts:[]})});if(x.geste==='photo')x.photo='';return noter(x,{etape:'file',raison:''})}
async function renoncer(id){const x=l.get(id);if(!x)return;if(x.lot)await D.effacer(x.lot);await oublier(x)}

/* ---- Envoyer ---- */

const attendent=()=>[...l.values()].filter(x=>['file','envoi'].includes(x.etape)).sort((a,b)=>a.le-b.le);
async function avancer(){
 if(marche)return;marche=true;
 try{for(let x;(x=attendent()[0]);){await chacun(x,()=>pousser(x));await appeler()}}
 finally{marche=false}
 await appeler(true)
}
/* L'atelier se réveille quand on l'appelle : une fois pour les premiers, puis toutes les trois minutes, et une dernière fois à la fin. */
async function appeler(fin){
 if(fin?!aAppeler:Date.now()-appele<18e4){aAppeler=true;return}
 appele=Date.now();aAppeler=false;await D.appeler();
 for(const x of l.values())if(x.etape==='attente'&&!x.cours)await noter(x,{appel:appele})
}
/* Un enregistrement part par morceaux : ceux qui sont arrivés ne repartent pas, même après une coupure ou un redémarrage. */
async function deposer(x){
 const b=await G.agir('sons','get',x.id);if(!b)throw Error('Cet enregistrement n’est plus sur l’appareil : ajoute-le de nouveau.');
 if(!x.sha256)await noter(x,{sha256:await empreinte(b,k=>{x.fait=k*b.size*.02;change(x,true)})});
 const parts=x.partsLe&&Date.now()-x.partsLe>TROP_VIEUX?[]:x.parts||[];
 for(let i=parts.length*PART;i<b.size;i+=PART){
  const m=b.slice(i,i+PART);parts.push(await D.deposer(m,{avance:k=>{x.fait=i+k*m.size;change(x,true)}}));
  await noter(x,{parts:[...parts],partsLe:Date.now(),fait:i+m.size})
 }
}
async function pousser(x){
 let lot=x.lot?await D.lot(x.lot):null;const avant=lot&&C.demande(lot);
 if(x.lot&&!lot&&x.geste==='publier')throw Error('L’atelier n’a plus cet enregistrement : ajoute-le de nouveau.');
 await noter(x,{etape:'envoi',raison:'',fait:0,total:x.geste==='couper'&&!x.lien?x.octets:0});
 if(x.geste==='couper'&&!x.lien)await deposer(x);
 if(x.geste==='photo'&&x.octets&&!x.photo){const b=await G.agir('sons','get',x.id);if(!b)throw Error('Cette photo n’est plus sur l’appareil : choisis-la de nouveau.');await noter(x,{photo:await D.deposer(b)})}
 tenir(x);
 const n=(avant?.n||0)+1,corps=C.corps({v:1,sorte:'coran',n,geste:x.geste,id:x.voix,...(x.recitant?{recitant:C.fiche(x.recitant)}:{}),le:new Date().toISOString(),envoi:x.id,fichier:x.nom.slice(0,120),
  ...(x.geste==='couper'?{son:x.lien?{lien:x.lien}:{octets:x.octets,sha256:x.sha256,parts:x.parts}}:x.geste==='publier'?{son:x.r.son,versets:x.versets}:x.geste==='photo'?{photo:x.photo||''}:{}),...(x.sourates?.length?{sourates:x.sourates}:{})});
 const titre=((x.recitant?.nom||x.voix)+' · '+(x.nom||x.geste)).slice(0,200);
 lot=lot?await D.ecrire(lot.id,titre,corps):await D.ouvrir(x.voix+'-'+x.id.slice(0,8),titre,corps);
 if(!l.has(x.id))return D.effacer(lot.id);
 await noter(x,{etape:'attente',lot:lot.id,n,cours:false,appel:Date.now(),le:Date.now(),fait:0,total:0});
 await dormir(RYTHME)
}

/* ---- Suivre ---- */

/* Ce que l'atelier a répondu. Rend ce qui vient de finir : [[l'envoi, publiee, rendue ou refusee, ce qu'il n'a pas pu ouvrir]]. */
async function suivre(){
 const dites=[],vus=new Set(),ouverts=new Set([...l.values()].filter(x=>x.lot).map(x=>x.id)),lots=await D.lots();
 for(const lot of lots){
  const d=C.demande(lot);if(!d)continue;vus.add(lot.id);
  let x=[...l.values()].find(x=>x.lot===lot.id);
  if(x&&(['file','envoi'].includes(x.etape)||d.n<x.n))continue;      // une demande est partie depuis : cette réponse est celle d'avant
  if(!x||x.n<d.n){x=reprendre(lot,d,x);await noter(x)}
  if(x.etape!=='attente')continue;
  await chacun(x,async()=>{
   const r=C.reponse(lot,x.n);
   if(r.etat==='publiee'){const rates=x.geste==='couper'&&r.sha?C.ratees((await lire(r.sha)).rates):[];ligne=null;await D.effacer(lot.id);await oublier(x);dites.push([x,'publiee',rates])}
   else if(r.etat==='prete'){const f=C.decoupe(await lire(r.sha));await noter(x,{r:f,sourates:f.sourates,etape:'rendue',cours:false,raison:''});await G.agir('sons','delete',x.id);dites.push([x,'rendue'])}
   else if(r.etat==='refusee'){await noter(x,{etape:'refusee',cours:false,raison:C.net((await lire(r.sha)).raison,600)||'L’atelier a refusé.'});dites.push([x,'refusee'])}
   else if(r.etat==='attente'&&Date.now()-x.appel>RAPPEL){await D.appeler();await noter(x,{appel:Date.now()})}
   else if(x.cours!==(r.etat==='cours'))await noter(x,{cours:r.etat==='cours'})
  })
 }
 for(const x of [...l.values()]){      // un autre appareil a fini, ou y a renoncé. La liste de GitHub tarde parfois à montrer un lot tout neuf : c'est à lui-même qu'on demande s'il existe
  const absent=()=>ouverts.has(x.id)&&l.has(x.id)&&!vus.has(x.lot)&&!['file','envoi'].includes(x.etape);
  if(absent()&&!await D.lot(x.lot)&&absent()){ligne=null;await oublier(x)}
 }
 return dites
}
/* Une demande que l'on ne connaît que par son lot. L'écoute faite ailleurs est à refaire : elle n'est que là-bas. */
function reprendre(lot,d,x){
 const y={...neuf(d.id,d.recitant,d.geste,{}),...x,geste:d.geste,recitant:d.recitant,voix:d.id,nom:C.net(d.fichier,120),sourates:d.sourates,etape:'attente',lot:lot.id,n:d.n,appel:Date.now(),le:Date.parse(d.le)||0,
  ...(d.son?.lien?{lien:d.son.lien}:d.son?{octets:d.son.octets,sha256:d.son.sha256,parts:d.son.parts||[]}:{}),...(d.versets?{versets:d.versets}:{})};
 l.set(y.id,y);return y
}
return {charger,ajouter,juger,absent,revoir,publier,retirer,corriger,photo,renvoyer,renoncer,avancer,suivre,enLigne,attendent,de:id=>l.get(id),tous:()=>[...l.values()]}
}
if(typeof module==='object')module.exports=RecitationsEnvoi;
