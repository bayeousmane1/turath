/* L'envoi d'une œuvre à l'atelier, le retour de ses voix calées, puis leur publication : une œuvre après l'autre, et ce qui est coupé reprend où il en était. Rien ici ne touche à l'écran.
   D : le dépôt des voix ; M : le magasin des œuvres ; G : celui de l'atelier ; libre(id) : cette œuvre n'est ni ouverte ni écoutée, elle peut changer ; change(id, peu) : elle a bougé, ou seulement avancé.
   Ce qui est en route, par œuvre : {id, geste, cles : ses voix, etape, lot, n, adresse, avant : l'empreinte de ce qui était en ligne, fait, total, raison, refus…}. Les étapes : file (son tour vient), envoi, attente (de l'atelier),
   rendue (ses voix sont prêtes, il reste à les recevoir), ici (elles sont là : le lot attend la publication), refusee (juge : par l'atelier, et non arrêtée en route). Remplacée ou abandonnée, une demande sort de « l », et ce qui courait pour elle s'arrête. */
function AtelierEnvoi({D,M,G,libre,change}){
const A=AtelierCoeur,C=OeuvresCoeur,O=OeuvresOreille,RAPPEL=6e5,FRAIS=3*864e5,ABIME='Ce que l’atelier a rendu est arrivé abîmé : renvoie cette œuvre.';
const l=new Map();let ailleurs=[],marche=false,appele=0,aAppeler=false,enLigne=null,lu=0;
const tenir=e=>{if(l.get(e.id)!==e)throw Error('Envoi abandonné.')};
const noter=async(e,x={})=>{tenir(e);Object.assign(e,x);await G.agir('envois','put',e,e.id);change(e.id)};
const oublier=async e=>{if(l.get(e.id)!==e)return;l.delete(e.id);await G.agir('envois','delete',e.id);change(e.id)};
const charger=async()=>{for(const e of await G.agir('envois','getAll'))l.set(e.id,e)};
const lire=async s=>{const t=await(await D.prendre(s)).text();try{return JSON.parse(t)}catch{throw Error(ABIME)}};
const son=async p=>await M.son(p)||await G.agir('gros','get',p.sha256);
/* Ce qui est en ligne : relu au bout de cinq minutes, ou tout de suite si l'on va écrire par-dessus. */
async function publiees(age=3e5){if(!enLigne||Date.now()-lu>age){const {qasaid,recueils=[]}=await D.catalogue();enLigne=new Map(qasaid.map(q=>[q.id,{...q,livre:recueils.find(r=>r.id===q.recueil)}]));lu=Date.now()}return enLigne}
const vider=async(id,lots)=>{for(const lot of lots||await D.lots())if(A.demande(lot)?.oeuvre===id)await D.effacer(lot.id)};
/* Une œuvre en panne n'arrête pas les autres : elle dit pourquoi. Sans réseau, sans clé valable ou sans place, tout s'arrête et rien n'est perdu. */
async function chacune(e,f){
 try{return await f()}
 catch(err){
  if(l.get(e.id)!==e)return;
  if(A.appareil(err))throw Object.assign(Error(A.mots(err)),{partout:true});      // l'appareil n'a pas pu ranger : l'œuvre n'y est pour rien
  if(!err.partout)return void await noter(e,{etape:'refusee',raison:A.mots(err),juge:false});
  if(['file','envoi'].includes(e.etape))await noter(e,{etape:'envoi',raison:err.message});
  throw err
 }
}

/* ---- Envoyer ---- */

/* cles : ses voix ; pour « retirer », celles de là-bas, ou rien pour la qaṣîda entière. plus : ce que l'on a répondu devant ce qui est déjà en ligne, {vu : l'empreinte de ce que l'on a vu,
   rejoint : l'adresse de celle qui est la même, remplace : {[voix d'ici]: celle de là-bas}} ; {adresse} de ce que l'on retire ; ou {refait} : ses voix sont déjà calées, et tout est à refaire. */
async function demander(id,geste,cles=[],plus={}){
 const e={lot:0,n:0,...l.get(id),vu:'',rejoint:'',remplace:{},refait:false,autre:false,...plus,id,geste,cles,arret:false,etape:'file',fait:0,total:0,raison:'',refus:{},rendues:{},le:Date.now()};
 l.set(id,e);await noter(e)
}
const attendent=()=>[...l.values()].filter(e=>e.etape==='file'||e.etape==='envoi').sort((a,b)=>a.le-b.le);
async function avancer(){
 if(marche)return;marche=true;
 try{for(let e;(e=attendent()[0]);){await chacune(e,()=>pousser(e));await appeler()}}
 finally{marche=false}
 await appeler(true)
}
/* L'atelier se réveille quand on l'appelle : une fois pour les premières œuvres, puis toutes les trois minutes, et une dernière fois à la fin. */
async function appeler(fin){
 if(fin?!aAppeler:Date.now()-appele<18e4){aAppeler=true;return}
 appele=Date.now();aAppeler=false;await D.appeler();
 for(const e of l.values())if(e.etape==='attente'&&!e.cours)await noter(e,{appel:appele})
}
/* Un enregistrement part par morceaux : ceux qui sont arrivés ne repartent pas, même après une coupure ou un redémarrage. */
async function deposer(e,p){
 const b=await son(p);if(!b)throw Error('L’enregistrement de « '+A.origine(p).nom+' » n’est plus sur cet appareil : joins-le de nouveau.');
 const su=await G.agir('sons','get',p.sha256),parts=su&&su.part===A.PART&&Date.now()-su.le<FRAIS?su.parts:[],debut=e.fait;
 for(let i=parts.length*A.PART;i<b.size;i+=A.PART){
  const m=b.slice(i,i+A.PART),ou=debut+i;
  parts.push(await D.deposer(m,{avance:k=>{e.fait=ou+k*m.size;change(e.id,true)}}));
  await G.agir('sons','put',{part:A.PART,parts,le:Date.now()},p.sha256);tenir(e);e.fait=ou+m.size;change(e.id,true)
 }
 e.fait=debut+b.size;return parts
}
async function pousser(e){
 if(e.arret)return arreter(e);
 const d=await M.fiche(e.id),publier=e.geste==='publier',retirer=e.geste==='retirer';if(!d&&!retirer)return oublier(e);
 let v=retirer?[]:A.voix(d).filter(v=>e.cles.includes(v.cle));const piste=v=>publier?v.exacte:v.depart;
 if(!retirer&&(v.length!==e.cles.length||!v.every(piste)))throw Error('Cette œuvre a changé depuis : recommence.');
 if(publier&&!A.recompte(d))v=v.filter(w=>A.vue(d,w)!=='publiee');      // déjà en ligne telle quelle, une voix y reste : son enregistrement peut avoir quitté l'appareil
 if(publier&&!v.every(w=>A.verifiee(w.exacte)))return e.lot?noter(e,{etape:'ici',raison:''}):oublier(e);      // un début a bougé depuis : il reste à l'écouter
 let lot=e.lot?await D.lot(e.lot):null;if(!lot)lot=(await D.lots()).find(x=>A.demande(x)?.oeuvre===e.id)||null;      // une réponse perdue en route n'ouvre pas un second lot
 const la=new Set((lot?.assets||[]).map(f=>f.name)),partent=v.map(piste).filter(p=>!la.has('son-'+p.sha256.slice(0,24))),sons={};
 await noter(e,{etape:'envoi',raison:'',lot:lot?.id||0,fait:0,total:partent.reduce((n,p)=>n+p.octets,0)});
 for(const p of v.map(piste))if(partent.includes(p))sons[p.id]={octets:p.octets,sha256:p.sha256,parts:await deposer(e,p)};else if(!publier)sons[p.id]={octets:p.octets,sha256:p.sha256,parts:[]};
 const la_bas=await publiees(e.geste==='caler'?undefined:0),adresse=retirer&&e.adresse||d?.publie?.id||e.rejoint||A.adresse(d.f.titre,a=>la_bas.has(a)||[...l.values()].some(w=>w!==e&&w.adresse===a)),q=la_bas.get(adresse);
 if(publier)await concorder(e,d,v,la_bas);
 const ids=A.nommer(d||{},v,q?.voix,e.remplace),x={v:1,n:(lot&&A.demande(lot)?.n||0)+1,geste:e.geste,id:adresse,oeuvre:e.id,le:new Date().toISOString(),avant:q?.fiche.sha256||''};
 if(retirer){
  x.voix=q?.voix.every(w=>e.cles.includes(w.id))?[]:e.cles;      // sa dernière voix : elle part tout entière
  if(!q?.voix.some(w=>!x.voix.length||x.voix.includes(w.id))){e.voix=x.voix;return fini(e)}      // un autre appareil l'a déjà fait
 }else{
  const b=new Blob([JSON.stringify(A.contenu(d,v,e.geste,ids))]);
  Object.assign(x,{voix:v.map(v=>piste(v).id),contenu:{sha:await D.deposer(b),octets:b.size,sha256:await C.sha(b)},sons,
   ...(publier?{texte:A.lu(d),publiees:Object.fromEntries(v.map(v=>[v.cle,{id:ids[v.cle],signe:A.signe(v.exacte),dit:A.dit(v)}]))}:{})})
 }
 tenir(e);
 const titre=(d?.f.titre||q.titre).slice(0,200);
 lot=lot?await D.ecrire(lot.id,titre,A.corps(x)):await D.ouvrir(adresse,titre,A.corps(x));
 if(!l.has(e.id))return D.effacer(lot.id);      // on y a renoncé pendant qu'il s'ouvrait
 await noter(e,{etape:'attente',fait:0,total:0,titre,lot:lot.id,n:x.n,adresse,avant:x.avant,contenu:x.contenu?.sha,voix:x.voix,cours:false,appel:Date.now(),le:Date.now(),texte:x.texte||'',publiees:x.publiees||{}})
}
/* Rien de ce qui est en ligne ne se remplace, et rien ne s'y remet, sans que la personne l'ait dit. */
async function concorder(e,d,v,la_bas){
 if(d.publie&&!la_bas.has(d.publie.id)){
  const {publie,...reste}=d;if(libre(e.id))await M.sauver(reste);
  throw Error('Elle a été retirée depuis un autre appareil. Pour la remettre en ligne, publie-la de nouveau.')
 }
 const [doute]=A.doutes(d,v,la_bas);if(doute&&doute[1].fiche.sha256!==e.vu)throw Error('Ce qui est en ligne a changé, ou porte déjà ce titre : il reste une question avant de publier.')
}

/* ---- Suivre ---- */

/* Ce que l'atelier a répondu. Le lot, chez GitHub, fait foi : un autre appareil, ou celui-ci remis à neuf, y retrouve ce qui est en route. Rend ce qui vient de finir : [[la demande, publiee, retiree, arretee ou ailleurs]]. */
async function suivre(){
 const vus=new Set(),autres=[],dites=[],avant=new Map([...l.values()].map(e=>[e.id,e.n])),lots=await D.lots();lu=0;
 const finir=async e=>{if(await fini(e,lots))dites.push([e,e.geste==='retirer'?'retiree':'publiee'])};
 for(const lot of lots){
  const x=A.demande(lot);if(!x?.oeuvre||vus.has(x.oeuvre))continue;vus.add(x.oeuvre);
  let e=l.get(x.oeuvre);
  if(e&&(['file','envoi'].includes(e.etape)||x.n<e.n))continue;      // une demande est partie depuis : cette réponse est celle d'avant
  if(!e||e.n<x.n){
   if(!e&&!await M.fiche(x.oeuvre)){if(x.geste==='caler')autres.push({lot:lot.id,titre:lot.name,x});continue}
   e=reprendre(lot,x);e.autre=true
  }
  if(e.etape==='attente')await chacune(e,async()=>{
   const r=A.reponse(lot,x.n);
   if(r.etat==='publiee')await finir(e);
   else if(r.sha)await conclure(e,r);
   else if(r.etat==='attente'&&Date.now()-e.appel>RAPPEL){await D.appeler();await noter(e,{appel:Date.now()})}
   else if(e.cours!==(r.etat==='cours'))await noter(e,{cours:r.etat==='cours'})
  })
 }
 ailleurs=autres;
 for(const e of [...l.values()])if(e.lot&&!vus.has(e.id)&&avant.get(e.id)===e.n&&!['file','envoi','refusee'].includes(e.etape))await chacune(e,async()=>{      // le lot n'est plus là : un autre appareil a fini, ou y a renoncé. Ce qui est en ligne le dit
  if(await D.lot(e.lot))return;      // la liste de GitHub tarde parfois à montrer un lot tout neuf
  const q=(await publiees()).get(e.adresse),neuve=!!q&&q.fiche.sha256!==e.avant;
  if(e.geste==='retirer'?!q?.voix.some(w=>!e.voix.length||e.voix.includes(w.id)):e.geste==='publier'&&neuve)return finir(e);
  if(e.geste==='caler'&&neuve&&await rejoindre(e,q))dites.push([e,'ailleurs']);else if(e.etape!=='ici')dites.push([e,'arretee']);
  await oublier(e)
 });
 return dites
}
/* Une demande que l'on ne connaît que par son lot. Ce qu'elle a publié, c'est lui qui le dit : l'œuvre d'ici a pu changer. */
function reprendre(lot,x){
 const e={...l.get(x.oeuvre),id:x.oeuvre,geste:x.geste,cles:x.voix.map(id=>id.replace(/-exact(-\d+)?$/,'')),arret:false,refait:false,etape:'attente',titre:lot.name,lot:lot.id,n:x.n,adresse:x.id,avant:x.avant,contenu:x.contenu?.sha,voix:x.voix,fait:0,total:0,raison:'',refus:{},rendues:{},
  texte:x.texte||'',publiees:x.publiees||{},appel:Date.now(),le:Date.parse(x.le)||0};
 l.set(e.id,e);return e
}
/* Publiée depuis un autre appareil, avec les voix que l'on a ici : plus rien n'est à écouter. */
async function rejoindre(e,q){
 const d=await M.fiche(e.id);if(!d||!libre(e.id)||q.vers!==d.f.vers.length)return false;
 const voix=Object.fromEntries(A.voix(d).flatMap(v=>{const p=v.exacte||v.depart,w=p&&q.voix.find(w=>C.plier(w.nom)===C.plier(v.nom)&&Math.abs(w.duree-p.duree)<1000);return w?[[v.cle,{id:w.id,signe:A.signe(p),dit:A.dit(v)}]]:[]}));
 if(!Object.keys(voix).length)return false;
 d.publie={id:q.id,le:Date.now(),texte:A.lu(d),fiche:'autre',vers:q.vers,voix};await M.sauver(d);return true
}
/* Le texte qui est en ligne prend la place de celui d'ici : les voix, les notes et l'écoute suivent leurs vers. f : sa fiche ; q : sa ligne du catalogue. */
async function adopter(id,f,q){
 const ici=await M.fiche(id),{publie,fiche,...d}=ici,{suivi,attente,prive}=d,total=q.livre?.total;
 const r=M.reunir({f:{...d.f,titre:f.titre,arabe:f.arabe||'',maitre:f.maitre,source:f.source,vers:f.vers,parties:f.parties||[],pistes:[]},suivi,attente,prive,fiche:{voie:f.voie,recueil:q.livre?.titre,rang:q.rang&&q.rang+(total?'/'+total:'')}},{...d,fiche:{voix:fiche?.voix}});
 r.publie={le:Date.now(),voix:{},...publie,id:q.id,texte:A.lu(r),fiche:q.fiche.sha256,vers:q.vers};await M.sauver(A.rattraper(r,f,ici));change(id)
}
async function conclure(e,r){
 const x=await lire(r.sha);
 if(e.geste!=='caler')return noter(e,{etape:'refusee',raison:A.net(x.raison,600)||'L’atelier a refusé.',juge:true});
 const refus={},rendues={};
 for(const id of e.voix){const v=A.rendue(x.voix?.[id]);if(v.refus)refus[id]=v.refus;else rendues[id]=v}
 const n=Object.keys(rendues).length;
 if(Object.values(refus).some(s=>/n’est plus là|arrivé abîmé/.test(s))){      // ce que l'on croyait arrivé repartira
  const d=await M.fiche(e.id);for(const v of d?A.voix(d):[])if(refus[v.depart?.id])await G.agir('sons','delete',v.depart.sha256)
 }
 return noter(e,{etape:n?'rendue':'refusee',rendues,refus,raison:n?'':[...new Set(Object.values(refus))].join(' '),juge:true})
}
/* Les voix calées arrivent : chacune se range à côté de l'enregistrement donné. Rend vrai quand elles sont toutes là. */
const recevoir=e=>chacune(e,async()=>{
 const c=await lire(e.contenu);
 await noter(e,{fait:0,total:Object.values(e.rendues).reduce((n,v)=>n+v.piste.octets,0)});
 for(const [id,v] of Object.entries(e.rendues)){
  const m=[];for(const s of v.parts){const b=await D.prendre(s);tenir(e);m.push(b);e.fait+=b.size;change(e.id,true)}
  const b=await C.controler(v.piste,new Blob(m)).catch(()=>{throw Error(ABIME)});
  if(!libre(e.id)){await noter(e,{fait:0,total:0});return false}      // on la lit ou on l'écoute : elle attendra
  const ici=await M.fiche(e.id);if(!ici){await oublier(e);return false}
  const [d,lourde,quitte]=accueillir(ici,c,v,id,e);await M.poser(d,[[v.piste,b]]);
  if(lourde)await G.agir('gros','delete',lourde.gros.sha256);if(quitte)await M.menage([quitte.sha256]);
  delete e.rendues[id];await noter(e)
 }
 await noter(e,{etape:'ici',fait:0,total:0});return true
});
/* Avec ce qu'il faut en écouter d'abord et ce que l'atelier en a dit. Le texte a pu être corrigé entre-temps : les repères suivent leurs vers. Ce que l'on dit d'elle ici l'emporte sur ce qui était parti.
   Rend l'œuvre, la voix trop lourde qui attendait, et l'enregistrement qui lui laisse sa place dans une œuvre pleine. */
function accueillir(ici,c,v,id,{refus,refait}){
 const p=v.piste,cle=A.origine(p).id,voix=A.voix(ici),de=voix.find(w=>w.cle===cle),lourde=(ici.attente||[]).find(a=>a.gros?.id===cle);
 if(!refait&&ici.recus?.includes(M.marque(p))&&ici.f.pistes.some(q=>q.sha256===p.sha256))return [ici];      // déjà reçue, et peut-être déjà écoutée : il n'y manquait que le son
 const autres=ici.f.pistes.filter(q=>q.id!==p.id),quitte=autres.length>=M.PISTES&&autres.find(q=>q.id===de?.depart?.id);
 const d=M.reunir({...ici,f:{...ici.f,pistes:autres.filter(q=>q!==quitte)},attente:(ici.attente||[]).filter(a=>a!==lourde)},M.neuf({...c.oeuvre,id:ici.f.id,pistes:[p]}),true),rangee=d.f.pistes.find(q=>q.sha256===p.sha256);
 if(!rangee)throw Error('Cette œuvre a déjà '+M.PISTES+' enregistrements : enlèves-en, puis renvoie celui-ci.');
 rangee.nom=(A.net(de?.nom,200)||A.origine(rangee).nom)+rangee.nom.slice(A.origine(rangee).nom.length);
 const fiche=M.dossier({...d.fiche,voix:{...d.fiche?.voix,[rangee.id]:de||c.fiche.voix.find(w=>w.piste===id)}},d.f.pistes),e=O.choisir(rangee.reperes,v.bilan);if(fiche)d.fiche=fiche;
 d.verifie={...d.verifie};delete d.verifie[rangee.id];d.ecoute={...d.ecoute};delete d.ecoute[rangee.id];if(e)d.ecoute[rangee.id]=e;
 d.suivi={...d.suivi,[cle]:{seul:d.suivi?.[cle]?.seul,doute:v.bilan.incertain}};for(const w of voix)if(refus[w.depart?.id])d.suivi[w.cle]={...d.suivi[w.cle],refus:refus[w.depart.id]};
 d.voix=rangee.id;return [d,lourde,quitte]
}
/* Un lot commencé sur un autre appareil : son texte vient ici, et ses voix suivront. */
async function continuer(a){
 const c=await lire(a.x.contenu.sha),f=c.fiche,d=M.neuf({...c.oeuvre,pistes:[]});
 const su=M.dossier({voie:f.voie,recueil:f.recueil?.titre,rang:f.rang&&String(f.rang)+(f.recueil?.total?'/'+f.recueil.total:'')},[]);if(su)d.fiche=su;
 d.ouvert=Date.now();await M.sauver(d);reprendre({id:a.lot,name:a.titre},a.x)
}
/* C'est en ligne, ou c'est retiré : l'œuvre s'en souvient, et ses lots s'effacent. Ce que l'on a retiré ne se propose plus de lui-même. Un autre appareil l'a fait (autre) : un texte que l'on ne connaît pas (su)
   n'est pas cru celui d'ici, ni une voix que l'on a autrement (telles) : ce qui n'a pas bougé ici suivra (accorder), ou la question se posera. */
async function fini(e,lots){
 if(!libre(e.id))return false;
 const d=await M.fiche(e.id),q=(await publiees()).get(e.adresse),retirer=e.geste==='retirer';
 if(d){
  const p=d.publie,voix={...p?.voix},suivi={...d.suivi},garder=k=>{delete voix[k];suivi[k]={...suivi[k],seul:true}};
  const su=retirer?p?.fiche===e.avant:!e.autre||[A.lu(d),p?.texte].includes(e.texte);let telles=true;
  if(retirer)for(const [k,v] of Object.entries(voix)){if(e.voix?.includes(v.id))garder(k)}
  else for(const [k,v] of Object.entries(e.publiees)){
   for(const [autre,w] of Object.entries(voix))if(autre!==k&&w.id===v.id)garder(autre);
   const w=e.autre&&A.voix(d).find(w=>w.cle===k),q=w&&(w.exacte||w.depart),ici=q&&{id:v.id,signe:A.signe(q),dit:A.dit(w)};
   if(!ici||ici.signe===v.signe&&ici.dit===v.dit)voix[k]=v;else{telles=false;voix[k]||=A.verifiee(q)?v:ici}
  }
  if(Object.keys(suivi).length)d.suivi=suivi;
  if(retirer&&(!e.voix?.length||!Object.keys(voix).length)){delete d.publie;d.prive=true}
  else d.publie={...(p&&(retirer||!su)?p:{id:e.adresse,le:Date.now(),texte:e.texte}),...(su||!p?{fiche:!su?'autre':telles?q?.fiche.sha256:'avant',vers:q?.vers}:{}),voix};
  await M.sauver(d)
 }
 await vider(e.id,lots);await oublier(e);return true
}
/* Renoncer à ce qui est en route : plus rien ne part, ce qui est chez GitHub s'efface (sans réseau, dès qu'il revient), et ce qui est sur l'appareil y reste. Rend « fait », « attend », ou « tard » : l'atelier avait fini. */
async function renoncer(id){
 let e=l.get(id);if(!e)return (await M.fiche(id))?.publie?'tard':'fait';      // il a fini pendant qu'on répondait
 if(!e.lot&&e.etape==='file'){await oublier(e);return 'fait'}
 e={...e,arret:true,etape:'envoi',raison:''};l.set(id,e);await noter(e);
 return arreter(e).catch(err=>{if(!err.partout)throw err;return 'attend'})
}
async function arreter(e){
 const lots=await D.lots(),lot=lots.find(x=>A.demande(x)?.oeuvre===e.id),x=lot&&A.demande(lot);tenir(e);
 if(x&&A.reponse(lot,x.n).etat==='publiee'){lu=0;await fini(reprendre(lot,x),lots);return 'tard'}
 await vider(e.id,lots);await oublier(e);return 'fait'
}
/* Ce qu'un autre appareil a fait de ce qui est en ligne. Retirée, une œuvre ne s'y remet pas toute seule : elle reste ici, pour soi. Corrigée, elle prend son nouveau texte, si celui d'ici n'a pas bougé ou s'il dit déjà la même chose, et ses voix avec lui.
   paru : [{id, publie}]. Rend les titres de celles qui ont été retirées. */
async function accorder(paru){
 const la_bas=await publiees(),parties=[];
 for(const {id,publie} of paru){
  const q=la_bas.get(publie.id);if(l.has(id)||!libre(id)||Date.now()-publie.le<6e4||q&&[undefined,q.fiche.sha256].includes(publie.fiche))continue;
  const d=await M.fiche(id);if(d?.publie?.id!==publie.id)continue;
  if(!q){delete d.publie;d.prive=true;await M.sauver(d);change(id);parties.push(d.f.titre);continue}
  const inconnu=publie.fiche==='autre',f=(inconnu||A.lu(d)===d.publie.texte)&&q.vers===d.f.vers.length&&await D.fiche(q).catch(()=>null);
  if(f&&libre(id)&&M.apparier(d.f.vers,f.vers)&&(!inconnu||A.pareils(f,q,d)))await adopter(id,f,q)
 }
 return parties
}
return {charger,demander,avancer,suivre,recevoir,continuer,adopter,renoncer,accorder,publiees,attendent,de:id=>l.get(id),tous:()=>[...l.values()],ailleurs:()=>ailleurs,enLigne:()=>enLigne}
}
if(typeof module==='object')module.exports=AtelierEnvoi;
