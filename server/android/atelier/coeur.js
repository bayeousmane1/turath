/* L'atelier en ligne, vu de l'application : ce qu'elle lui demande, ce qu'il répond, où en est chaque œuvre et ce qu'il reste à y faire (docs/ATELIER.md).
   Des règles seulement : ni réseau, ni écran, ni appareil. « d » est une œuvre du magasin des œuvres : {f, fiche, attente, ecoute, publie, suivi…}. */
const AtelierCoeur=(()=>{
'use strict';
const ICI=typeof module==='object',C=ICI?require('../oeuvres/coeur.js'):OeuvresCoeur,O=ICI?require('../oeuvres/oreille.js'):OeuvresOreille,{marque,adresse,place}=ICI?require('../oeuvres/fiche.js'):OeuvresFiche;
const VOIX_MAX=5,PART=4e6,LOURD=5e7,STYLES={kurel:'Kurel',rajass:'Rajass'},GESTES=['caler','publier','retirer'];
const net=(s,n=1000)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
/* L'appareil n'a pas pu ranger ou relire ce qu'il garde : rien à reprocher à ce que l'on envoyait. */
const appareil=err=>typeof DOMException==='function'&&err instanceof DOMException;
/* Ce que dit une erreur : les mots de l'application. Une panne que l'on n'attendait pas donne aussi son nom, sans aucune adresse : c'est ce qui permet de la réparer. */
const precis=err=>net(`${err?.name||typeof err}${err?.message?', '+err.message:''}`.replace(/\bhttps?:\/\/\S+/g,'une adresse'),160);
const mots=err=>['Error','Refus'].includes(err?.name)&&err.message||(appareil(err)?`L’appareil n’a pas pu ranger ou relire ce qu’il garde (${precis(err)}). Ferme TURÂTH et rouvre-le ; si l’appareil est presque plein, libère de la place.`:`Cette action a échoué. À transmettre pour la réparer : ${precis(err)}.`);

/* ---- Les voix d'une œuvre ---- */

const ETATS=/(?: · à vérifier| · à caler| · vérifiée| \(reçue\))$/;
/* L'enregistrement de départ d'une piste, et son nom sans marque. L'atelier rend « x-exact » ; l'application ajoute « -2 » et « (reçue) » à une deuxième version. */
function origine({id,nom}){
 for(let m;(m=ETATS.exec(nom));nom=nom.slice(0,m.index))if(m[0].includes('reçue'))id=id.replace(/-\d+$/,'');
 return {id:id.replace(/-exact$/,''),nom}
}
const exacte=p=>/-exact(-\d+)?$/.test(p.id),verifiee=p=>/ · vérifiée(?: \(reçue\))?$/.test(p.nom);
/* Une voix peut être là deux fois : l'enregistrement donné (« depart »), et celui que l'atelier en a fait (« exacte »), où un saut tombe juste. C'est le second qui se publie,
   une fois vérifié. Celles qui attendent encore portent leur rang dans « attente » : leur son n'est pas là, ou il est trop lourd pour l'œuvre, et l'atelier le garde (« gros ») jusqu'à ce qu'il l'ait allégé. */
function voix(d){
 const l=new Map();
 for(const p of d.f.pistes){
  const o=origine(p),v=l.get(o.id)||{cle:o.id,nom:'',style:'',source:'',accord:'',depart:null,exacte:null};
  if(!exacte(p))v.depart=p;else if(!v.exacte||!verifiee(v.exacte)||verifiee(p))v.exacte=p;
  l.set(o.id,v)
 }
 for(const v of l.values())for(const p of [v.exacte,v.depart])if(p){      // ce que l'on dit de la voix calée l'emporte : c'est elle que tous entendront
  v.nom||=origine(p).nom;for(const k of ['style','source','accord'])v[k]||=d.fiche?.voix?.[p.id]?.[k]||''
 }
 return [...l.values(),...(d.attente||[]).map((a,attente)=>({cle:a.gros?.id||'attente-'+attente,nom:a.nom||'',style:a.style||'',source:a.source||'',accord:a.accord||'',exacte:null,attente,
  depart:a.gros?{...a.gros,nom:a.nom||'Voix',reperes:a.temps?[...a.temps.debuts.map(([ms,i])=>[ms,i,1]),[a.temps.fin,-1,0]]:[]}:null}))]
}
/* Ce qui fait qu'une voix est la même : son enregistrement et ses repères ; puis ce que l'on en dit. */
const DITS=['nom','style','source','accord'],signe=p=>marque([p.sha256,p.reperes]),dit=v=>DITS.map(k=>marque(net(v[k]))).join('.');
/* sans-son, a-envoyer, a-ecouter, a-publier, publiee, ou gardee : celle-là reste ici. Publiée depuis un autre appareil, une voix que l'on n'a pas écoutée ici est en ligne quand même. */
function vue(d,v){
 const p=v.exacte||v.depart,la=d.publie?.voix[v.cle],sure=!!v.exacte&&verifiee(v.exacte);
 if(d.suivi?.[v.cle]?.seul)return 'gardee';
 if(p&&la?.signe===signe(p)&&(sure?!la.dit||la.dit===dit(v):!recompte(d)))return 'publiee';
 return !p?'sans-son':!v.exacte?'a-envoyer':sure?'a-publier':'a-ecouter'
}
/* Le texte a gagné ou perdu un vers depuis sa publication : les repères qui sont en ligne n'iraient plus avec. */
const recompte=d=>!!d.publie?.vers&&d.publie.vers!==d.f.vers.length;
/* Les vers qu'une voix calée ne dit pas. */
function tus(d,v){const dits=new Set((v.exacte?.reperes||[]).flatMap(r=>r[2]===2?[]:[r[1]]));return v.exacte?d.f.vers.flatMap((_,i)=>dits.has(i)?[]:[i+1]):[]}

/* ---- Ce que le public lira ---- */

/* Ce que dit l'œuvre d'elle-même et des voix qui partent. ids : l'adresse de chaque voix ; laquelle(v) : la piste envoyée. */
function fiche(d,l,ids,laquelle=v=>v.exacte){
 const f=d.fiche||{},p=f.recueil&&place(f.rang);
 return {maitre:net(d.f.maitre,80),...(f.voie?{voie:net(f.voie,60)}:{}),...(p?{recueil:{id:adresse(f.recueil,undefined,'livre'),titre:net(f.recueil,120),...(p.total?{total:p.total}:{})},rang:p.rang}:{}),
  voix:l.map(v=>({piste:laquelle(v).id,id:ids[v.cle],nom:net(v.nom,80),style:v.style,source:net(v.source,600),accord:net(v.accord,600),...(laquelle(v)===v.exacte&&tus(d,v).length?{partielle:true}:{})}))}
}
/* L'adresse de chaque voix, d'après son nom. Celle d'une voix déjà en ligne ne change plus. la_bas : les voix déjà en ligne à cette adresse ; choisies : celles que l'on a dit de remplacer. */
function nommer(d,l,la_bas=[],choisies={}){
 const r={},prises=new Set([...Object.values(d.publie?.voix||{}),...la_bas].map(v=>v.id));
 for(const v of l){r[v.cle]=d.publie?.voix[v.cle]?.id||choisies[v.cle]||adresse(v.nom,a=>prises.has(a),'voix');prises.add(r[v.cle])}
 return r
}
/* Ce qui est déjà en ligne, et que cette publication toucherait sans que la personne l'ait dit : le texte, quand il ne vient pas d'ici, ou une voix du même nom. [[le doute, la ligne du catalogue, la voix d'ici, celle de là-bas]] */
function doutes(d,l,en_ligne){
 const q=d.publie?en_ligne.get(d.publie.id):[...en_ligne.values()].find(q=>!q.exemple&&q.maitre===d.f.maitre&&C.plier(q.titre)===C.plier(d.f.titre));if(!q)return [];
 return [...(d.publie&&(!d.publie.fiche||d.publie.fiche===q.fiche.sha256)?[]:[['texte',q]]),
  ...l.flatMap(v=>{const w=!d.publie?.voix[v.cle]&&q.voix.find(w=>C.plier(w.nom)===C.plier(v.nom));return w?[['voix',q,v.cle,w]]:[]})]
}
/* Ce qui est en ligne dit-il la même chose que l'œuvre d'ici ? f : sa fiche (docs/QASAID.md) ; q : sa ligne du catalogue. */
function pareils(f,q,d){
 const ici=fiche(d,[],{}),serre=v=>{const l=[...v];while(l.length>2&&!l[l.length-1])l.pop();return l};
 const dits=({titre,arabe,source,parties,vers},...plus)=>JSON.stringify([titre,arabe,source.texte,source.traduction,...plus].map(s=>net(s)).concat(parties||[],vers.map(serre)));
 return dits(f,f.voie,q.recueil,q.rang)===dits({...d.f,source:{traduction:d.fiche?.traduction,...d.f.source}},ici.voie,ici.recueil?.id,ici.rang)
}
/* Le texte et ses renseignements, tels qu'ils sont en ligne ou tels qu'ils y seraient : quand ils diffèrent, il y a une mise à jour à publier. */
const lu=d=>{const {titre,arabe,maitre,source,vers,parties}=d.f,{voie,recueil,rang,traduction}=d.fiche||{};return marque([titre,arabe||'',maitre,source.texte,source.traduction||traduction||'',vers,parties,voie||'',recueil||'',rang||''])};
/* Les voix qui partent pour être publiées : celles qui viennent d'être vérifiées, et toutes si le nombre de vers a changé ; quand seul le texte a changé, celles qui sont en ligne. */
const aPublier=d=>{const l=voix(d),de=k=>l.filter(v=>vue(d,v)===k),neuves=de('a-publier');return neuves.length&&!recompte(d)?neuves:[...neuves,...de('publiee')]};
/* Ce qu'il faut encore dire avant de publier. L'outil le refuserait : autant le demander ici, d'un seul coup. [[le champ, les mots, la voix]] */
const LONG={titre:120,nom:80,source:600,accord:600};
function manques(d,l){
 const r=[],f=d.fiche||{},va=(s,k)=>net(s)&&net(s).length<=LONG[k];
 if(!va(d.f.titre,'titre'))r.push(['titre','un titre plus court']);
 if(!net(d.f.maitre))r.push(['maitre','le cheikh']);
 if(d.f.vers.some(v=>v[3]||v[4])&&!net(d.f.source.traduction||f.traduction))r.push(['traduction','qui a traduit']);
 if(net(f.recueil)&&!place(f.rang))r.push(['rang','sa place dans le recueil']);
 for(const v of l){
  const muets=tus(d,v);
  if(!va(v.nom,'nom')||Object.keys(STYLES).includes(C.plier(v.nom)))r.push(['nom','qui récite',v.cle]);
  if(!STYLES[v.style])r.push(['style','groupe ou solo',v.cle]);
  if(!va(v.source,'source'))r.push(['source','d’où vient la voix',v.cle]);
  if(!va(v.accord,'accord'))r.push(['accord','l’accord pour la diffuser',v.cle]);
  if(muets.length&&d.suivi?.[v.cle]?.tait!==marque(muets))r.push(['tait','les vers que la voix ne dit pas',v.cle,muets])
 }
 return r
}

/* L'œuvre avec ce qu'on vient d'en dire : [[le champ, le texte, la voix]]. Un nom change sur les deux pistes de la voix, et garde sa marque. maitreDe(nom) : l'identifiant d'un maître connu. */
function completer(d,dits,maitreDe=()=>''){
 const f={...d.f,source:{...d.f.source},pistes:d.f.pistes.map(p=>({...p}))},fi={...d.fiche,voix:{...d.fiche?.voix}},attente=d.attente?.map(a=>({...a})),suivi={...d.suivi},l=voix(d);
 for(const [k,brut,cle] of dits){
  const s=net(brut),v=cle&&l.find(v=>v.cle===cle);if(!s||cle&&!v)continue;
  if(k==='maitre')f.maitre=maitreDe(s)||s.slice(0,240);
  else if(k==='titre')f.titre=s;
  else if(k==='tait')suivi[cle]={...suivi[cle],tait:marque(tus(d,v))};
  else if(k==='traduction')f.source.traduction=s;
  else if(!v)fi[k]=s;
  else if(v.attente!==undefined)attente[v.attente][k]=s;
  else for(const p of f.pistes.filter(p=>origine(p).id===cle))if(k==='nom')p.nom=s.slice(0,200)+p.nom.slice(origine(p).nom.length);else fi.voix[p.id]={...fi.voix[p.id],[k]:s}
 }
 return {...d,f:C.verifier(f),fiche:fi,...(attente?{attente}:{}),...(Object.keys(suivi).length?{suivi}:{})}
}

/* Ce qu'un autre appareil a corrigé d'une voix en ligne vaut ici aussi, tant qu'on n'y a pas touché : ses débuts d'un côté, et de l'autre chaque chose que l'on en dit. Remplacée ou retirée là-bas, elle reste ici, pour soi.
   f : la fiche qui est en ligne ; avant : l'œuvre telle qu'elle était, si elle vient d'en prendre le texte. */
function rattraper(d,f,avant=d){
 if(!d.publie||!Array.isArray(f.voix))return d;
 const la={...d.publie.voix},suivi={...d.suivi},dits=[],etaient=voix(avant);
 for(const v of voix(d)){
  const x=la[v.cle],w=x&&f.voix.find(w=>w.id===x.id),u=etaient.find(u=>u.cle===v.cle),p=v.exacte;if(!x||!p&&!v.depart)continue;
  if(!w||Math.abs(w.duree-(p||v.depart).duree)>=1000){delete la[v.cle];suivi[v.cle]={...suivi[v.cle],seul:true};continue}
  const su=(x.dit||'').split('.'),la_avant=dit(u).split('.');dits.push(...DITS.filter((k,i)=>!v[k]||su[i]===la_avant[i]).map(k=>[k,w[k],v.cle]));la[v.cle]={...x,dit:dit(w)};
  if(!p||f.vers.length!==d.f.vers.length)continue;
  if(x.signe===signe(u.exacte)){p.reperes=w.reperes;p.nom=p.nom.replace(' · à vérifier',' · vérifiée');delete d.ecoute?.[p.id];delete d.verifie?.[p.id]}
  la[v.cle].signe=signe({...p,reperes:w.reperes})
 }
 return completer({...d,suivi,publie:{...d.publie,voix:la}},dits)
}

/* ---- Où en est une œuvre ---- */

/* Perdu en route, le même enregistrement peut repartir ; refusé pour ce qu'il est, il ne passera pas mieux. */
const repart=s=>/Renvoyer|renvoie|n’est plus là|abîmé/.test(s),refusee=(d,v)=>{const s=d.suivi?.[v.cle]?.refus;return !!s&&!repart(s)};
/* Une seule chose à faire à la fois. e : ce qui est en route pour elle, {etape, geste}, ou rien. À l'étape « ici », ses voix sont arrivées : c'est l'œuvre elle-même qui dit la suite.
   Corrigée depuis son refus, avec un autre texte ou un autre enregistrement, elle n'est plus à revoir. En ligne, elle ne se renvoie pas pour une voix refusée. */
function etat(d,e){
 const v=voix(d),l=v.map(v=>vue(d,v)),corrigee=()=>e.texte?e.texte!==lu(d):e.geste==='caler'&&!!e.cles&&!v.some(v=>e.cles.includes(v.cle));
 const la=e&&{file:'envoi',envoi:'envoi',attente:e.geste,rendue:'rendue',refusee:l.includes('a-ecouter')||e.etape==='refusee'&&corrigee()?'':'refusee'}[e.etape];if(la)return la;
 return l.includes('a-ecouter')?'a-ecouter':l.includes('a-publier')||d.publie&&d.publie.texte!==lu(d)?'a-publier':v.some((v,i)=>l[i]==='a-envoyer'&&!(d.publie&&refusee(d,v)))?'a-envoyer':l.includes('sans-son')?'sans-son':d.publie?'publiee':'sans-voix'
}
/* Une ligne de la page : ce qu'il faut pour la montrer, sans garder l'œuvre entière en mémoire. */
function resume(d,e){
 const reste=p=>O.reste(d.ecoute?.[p.id],p.reperes,d.verifie?.[p.id]).length;
 return {id:d.f.id,titre:d.f.titre,maitre:d.f.maitre,vers:d.f.vers.length,ouvert:d.ouvert||0,prive:d.prive===true,etat:etat(d,e),publie:d.publie&&{id:d.publie.id,le:d.publie.le,fiche:d.publie.fiche},relire:aRelire(d),
  voix:voix(d).map(v=>{const k=vue(d,v),p=v.exacte;return {cle:v.cle,nom:v.nom,style:v.style,vue:k,parue:d.publie?.voix[v.cle]?.id||'',octets:v.depart?.octets||0,duree:(p||v.depart)?.duree||0,exacte:p?.id,refus:p||k==='gardee'?'':e?.refus?.[v.depart?.id]||d.suivi?.[v.cle]?.refus||'',doute:k==='a-ecouter'&&d.suivi?.[v.cle]?.doute||'',
   ecouter:k==='a-ecouter'?reste(p):0,entendus:p?O.debuts(p.reperes).length-(verifiee(p)?0:O.reste(null,p.reperes,d.verifie?.[p.id]).length):0,partiel:!!p&&d.ecoute?.[p.id]?.l.length<O.debuts(p.reperes).length,gagne:v.depart&&p&&v.depart.sha256!==p.sha256?v.depart.octets:0}})}
}
/* Les vers dont l'application doute encore : « ensemble » dit seulement qu'une page entière est à parcourir. */
const aRelire=d=>(d.relire||[]).filter(r=>r[2]!=='ensemble').length;
/* ---- Ce qui voyage ---- */

const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s),piste=s=>/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
const pese=x=>!!x&&C.entier(x.octets,1,Number.MAX_SAFE_INTEGER)&&hex(x.sha256,64),parts=x=>Array.isArray(x.parts)&&x.parts.every(s=>hex(s,40));
const corps=x=>`Lot envoyé par TURÂTH. Tout se passe dans l’application : il n’y a rien à faire ici.\n\n<!-- turath ${JSON.stringify(x)} -->`;
/* Ce que demande un lot, contrôlé comme le fait l'atelier ; null pour un brouillon qui a une autre origine. */
function demande(lot){
 let x;try{x=JSON.parse(/<!-- turath (\{.*\}) -->/.exec(lot.body||'')[1])}catch{return null}
 const ok=x&&x.v===1&&C.entier(x.n,1,1e9)&&GESTES.includes(x.geste)&&/^[a-z0-9][a-z0-9-]{1,59}$/.test(x.id)&&(x.voix===undefined||Array.isArray(x.voix)&&x.voix.every(piste))
  &&(x.geste==='retirer'||pese(x.contenu)&&hex(x.contenu.sha,40))&&(x.sons===undefined||Object.entries(x.sons).every(([k,s])=>piste(k)&&pese(s)&&parts(s)));
 if(ok&&x.publiees)x.publiees=Object.fromEntries(Object.entries(x.publiees).filter(([,v])=>piste(v?.id)));
 return ok?{voix:[],sons:{},...x}:null
}
/* La réponse de l'atelier à la dernière demande : {etat : attente (il ne l'a pas encore vue), cours, prete, publiee ou refusee ; sha et octets de ce qu'il a écrit}. */
function reponse(lot,n){
 const [etat,a,b]=(lot.assets?.find(f=>f.name===`reponse-${n}.json`)?.label||'attente').split(' ');
 return ['prete','publiee','refusee'].includes(etat)&&hex(a,40)&&+b>0?{etat,sha:a,octets:+b}:{etat:etat==='cours'?etat:'attente'}
}
/* L'œuvre telle qu'elle part. « caler » : les enregistrements donnés, avec les instants déjà connus, des sous-titres ou du doigt ; « publier » : les voix vérifiées.
   Un enregistrement trop lourd pour l'œuvre part quand même : c'est l'atelier qui l'allège. */
function contenu(d,l,geste,ids){
 const pistes=l.map(v=>geste==='caler'?v.depart:{...v.exacte,nom:v.nom+(verifiee(v.exacte)?' · vérifiée':' · à vérifier')}),{traduction}=d.fiche||{},source={...d.f.source};
 if(traduction&&!source.traduction)source.traduction=net(traduction);
 const calages=geste==='caler'?Object.fromEntries(l.flatMap(({depart:p})=>{const r=p.reperes.filter(r=>r[1]>=0&&r[2]!==2),apres=p.reperes.find(q=>q[1]<0&&q[0]>r[r.length-1]?.[0]);
  return r.length?[[p.id,{debuts:r.map(r=>r.slice(0,2)),fin:Math.min(apres?.[0]??p.duree,p.duree)}]]:[]})):{};
 return {v:1,oeuvre:{...C.verifier({...d.f,source,pistes:pistes.filter(p=>p.octets<=LOURD)}),pistes},fiche:fiche(d,l,ids,v=>geste==='caler'?v.depart:v.exacte),calages}
}
/* Une voix rendue par l'atelier, contrôlée avant d'être crue : {piste, parts, bilan, notes} ou {refus}. */
function rendue(x){
 if(!x||typeof x!=='object')return {refus:'l’atelier n’a rien rendu'};
 if(x.refus||!x.piste||!parts(x))return {refus:net(x.refus,600)||'l’atelier n’a rien rendu'};
 const b=x.bilan||{},instants=l=>(Array.isArray(l)?l:[]).filter(ms=>C.entier(ms,0,864e5));
 return {piste:x.piste,parts:x.parts,bilan:{incertain:net(b.incertain,400),ecouter:instants(b.ecouter),faibles:(Array.isArray(b.faibles)?b.faibles:[]).filter(z=>instants(z).length===2)}}
}
return {VOIX_MAX,PART,LOURD,STYLES,LONG,repart,origine,exacte,verifiee,voix,vue,aPublier,signe,dit,recompte,adresse,fiche,nommer,doutes,pareils,lu,manques,etat,corps,demande,reponse,contenu,rendue,completer,rattraper,resume,net,mots,appareil}
})();
if(typeof module==='object')module.exports=AtelierCoeur;
