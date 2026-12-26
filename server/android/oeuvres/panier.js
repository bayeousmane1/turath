/* Les œuvres qui attendent d'être enregistrées : ce que disent leurs fichiers, et ce qu'on y a écrit à la main, qui ne se perd pas quand un fichier de plus arrive.
   Rien ici ne touche à l'écran ni à l'appareil : ajout.js montre, magasin.js garde.
   Une œuvre : {cle, champs, propose : un titre tiré du nom d'un fichier, ou de la première ligne du texte (ligne), saisis : les champs écrits à la main, vers, parties, relire, touche : ses vers ne bougent plus,
                textes : [{fichier, rang, document, fiches : [une seule], brut}], inconnus, ecarts : [{fichier, n : ses vers qui diffèrent de ceux qu'on garde}], voix,
                deja : l'id de celle qui est sur l'appareil, la : les voix qu'elle y a, plus : les lignes vides qu'elle y remplit, differe : ses vers qui n'y sont pas pareils, part : elle en est quand même une autre,
                recue : les fichiers d'une œuvre reçue, neuves : les voix qu'ils apportent à l'appareil, origine : quand on corrige le texte de l'appareil, ce qu'est devenu chacun de ses vers, vu : on l'a ouverte}.
   Une voix : {nom, propose, devine, style, source, accord, saisis, son : {b, nom, ms, lourd, sha : quand on l'a prise, atelier : trop lourd, mais il le prendra, gros : ce qu'il en garde} ou null, gros : le même, pour une voix qui l'attend déjà, temps ou null, nee : d'un son, sans texte, piste : celle de l'appareil qu'elle montre}. */
const OeuvresPanier=(()=>{
'use strict';
const ICI=typeof module==='object',C=ICI?require('./coeur.js'):OeuvresCoeur,T=ICI?require('./texte.js'):OeuvresTexte,F=ICI?require('./fiche.js'):OeuvresFiche,L=ICI?require('./lot.js'):OeuvresLot,M=ICI?require('./magasin.js'):OeuvresMagasin;
const CHAMPS=['titre','arabe','maitre','voie','genre','recueil','rang','source','traduction'],LONGS=['source','traduction'],SEIZE=16;
const net=(s,n=240)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n),range=(k,s)=>net(s,LONGS.includes(k)?1000:240);
const neuf=()=>({oeuvres:[],sons:[],seuls:[],refus:[],commun:{maitre:'',genre:'',source:''},faits:[],perdus:[],no:0});
const voix=v=>({nom:'',propose:'',devine:false,style:'',source:'',accord:'',fichier:'',de:'',srt:'',son:null,temps:null,saisis:new Set(),...v}),plein=v=>[...v,'','',''].slice(0,5);
function oeuvre(lot,x){
 const o={cle:String(++lot.no),champs:Object.fromEntries(CHAMPS.map(k=>[k,''])),propose:'',ligne:false,saisis:new Set(),vers:[],parties:[],relire:[],textes:[],inconnus:[],ecarts:[],voix:[],deja:'',la:[],plus:0,differe:0,part:false,touche:false,vu:false,...x};
 lot.oeuvres.push(o);return o
}

/* Ce qui fait reconnaître une œuvre. Une copie de ses vers, s'ils ont été corrigés : on ne les compare pas à ce qu'ils étaient. */
const dite=o=>({titre:valeur(o,'titre'),ecrit:!!o.champs.titre,fichiers:o.textes.map(t=>t.fichier),vers:o.touche?[...o.vers]:o.vers});
/* Les voix que disent les textes, avec ce qu'on a déjà écrit ou choisi pour chacune : la première d'un fichier reste la première de ce fichier. Une voix dont on a écrit quelque chose
   garde l'enregistrement qu'on lui voyait. place : le nouveau rang de chaque vers, pour les temps donnés à la main. */
function accorder(avant,lues,place){
 const rangs=l=>{const n=new Map();return l.map(v=>{if(v.nee)return '';n.set(v.de,(n.get(v.de)||0)+1);return v.de+'\n'+n.get(v.de)})},cles=rangs(avant),vues=new Set();
 if(place)for(const v of avant)if(v.saisis.has('temps'))v.temps=M.suivre(v.temps,place);
 const l=rangs(lues).map((c,i)=>{const k=cles.indexOf(c),a=avant[k],v=voix({...lues[i],saisis:new Set(a?.saisis)});vues.add(k);for(const s of v.saisis)v[s]=a[s];if(v.saisis.size)v.son=a.son;if(a)v.fichier=v.saisis.has('son')&&a.fichier||v.fichier||a.fichier;return v});
 return [...l,...avant.filter((v,k)=>!vues.has(k)&&v.saisis.size)]
}
/* L'œuvre telle que la disent ses textes. Un renseignement trop long n'est pas coupé en silence : ce qui n'a pas tenu se montre. */
function refaire(o,r=L.reunir(o.textes,[]).oeuvres[0]){
 const p=M.apparier(o.vers,r.vers);
 for(const k of CHAMPS)if(!o.saisis.has(k))o.champs[k]=k==='genre'?r.champs.genre?F.genreDe(r.champs.genre):'':range(k,r.champs[k]);
 return Object.assign(o,{propose:o.saisis.has('titre')?'':net(r.propose),ligne:r.ligne,ecarts:r.ecarts,voix:accorder(o.voix,r.voix,o.vers.map((_,i)=>p?.get(i))),vers:r.vers,parties:r.parties,relire:r.relire,
  inconnus:[...o.textes.flatMap(t=>t.fiches[0].inconnus),...CHAMPS.map(k=>net(r.champs[k],1e5).slice(range(k,r.champs[k]).length)).filter(Boolean).map(s=>'…'+s)]})
}
/* Les lignes vides se remplissent, et rien d'autre ne change. Rend combien. */
const remplir=(vers,lus,p)=>lus.reduce((n,v,j)=>{const w=vers[p[j]];if(w)for(const k of [2,3,4])if(!w[k]?.trim()&&v[k]?.trim()){w[k]=v[k];n++}return n},0);
/* Une nouvelle version du même fichier. Deux sous-titres du même nom qui ne finissent pas ensemble sont ceux de deux voix. */
const remplace=(y,t)=>{const [a,b]=[y,t].map(x=>x.fiches[0].temps?.fin);return y.rang===t.rang&&L.souche(y.fichier)===L.souche(t.fichier)&&(!a||!b||Math.abs(a-b)<=Math.max(3000,.01*a))};
/* Un texte de plus : il rejoint l'œuvre qui dit les mêmes vers, ou il en ouvre une. Le même fichier choisi de nouveau remplace l'ancien.
   Des vers corrigés à la main, reçus ou déjà sur l'appareil, ne bougent plus : le texte n'y ajoute que ses voix, et ce qui manquait. */
function ranger(lot,t){
 const x=L.reunir([t],[]).oeuvres[0],lui={titre:x.champs.titre||x.propose,ecrit:!!t.fiches[0].champs.titre,fichiers:[t.fichier],vers:x.vers};
 for(const o of lot.oeuvres){
  const p=L.places(dite(o),lui);
  if(!p&&(o.touche||!L.places(lui,dite(o))))continue;
  const textes=[...o.textes.filter(y=>!remplace(y,t)),t];
  if(!o.touche){const l=L.reunir(textes,[]).oeuvres;if(l.length>1)continue;o.textes=textes;return refaire(o,l[0])}
  const n=L.ecarts(o.vers,{vers:x.vers,temps:t.fiches[0].temps},p),sien=v=>!v.nee&&v.de===t.fichier;
  o.textes=textes;o.ecarts=[...o.ecarts.filter(y=>y.fichier!==t.fichier),...n?[{fichier:t.fichier,n}]:[]];remplir(o.vers,x.vers,p);
  for(const k of CHAMPS)if(!o.saisis.has(k)&&k!=='genre')o.champs[k]||=range(k,x.champs[k]);
  o.voix=L.marier([...o.voix.filter(v=>!sien(v)),...accorder(o.voix.filter(sien),x.voix.map(v=>({...v,temps:M.suivre(v.temps,p)})))]);return o
 }
 return refaire(oeuvre(lot,{textes:[t]}),x)
}
/* Une œuvre reçue garde le texte qu'on lui a donné. La même, dans un second fichier, la complète. d : celle de l'appareil qui porte déjà son identifiant. */
function recevoir(lot,b,f,maitre,d){
 let o=lot.oeuvres.find(o=>o.recue&&o.deja===f.id);
 if(!o){
  const p=d&&L.places(d,{titre:f.titre,vers:f.vers});
  o=oeuvre(lot,{recue:[],neuves:[],deja:f.id,la:[...d?.voix||[]],differe:p?L.ecarts(d.vers,{vers:f.vers},p):0,vers:f.vers.map(plein),parties:f.parties,touche:true})
 }
 const neuves=f.pistes.filter(p=>!o.la.some(q=>q.sha256===p.sha256));
 Object.assign(o.champs,{titre:f.titre,maitre});o.recue.push(b);o.la.push(...neuves);o.neuves.push(...neuves);return o
}
/* Elle est déjà sur l'appareil : d, {id, vers, voix}. Son texte n'y change pas : seules ses lignes vides se remplissent. */
function rejoindre(o,d){
 const p=d&&L.places({...d,ecrit:true},dite(o));if(!p)return Object.assign(o,{deja:'',la:[],plus:0,differe:0});
 return Object.assign(o,{deja:d.id,la:d.voix,plus:remplir(d.vers.map(plein),o.vers,p),differe:L.ecarts(d.vers,{vers:o.vers,temps:o.textes.every(t=>t.fiches[0].temps)},p)})
}
/* Les sons, chacun à sa voix. Ceux que l'on a choisis ou nommés à la main ne bougent pas ; les autres se replacent, maintenant qu'il y a d'autres textes. ici : [{id, titre}] */
function placer(lot,ici){
 const l=lot.oeuvres,attend=lot.seuls.map(x=>x.son);
 for(const o of l){o.fichiers=o.textes.map(t=>t.fichier);if(!o.touche)refaire(o);o.voix=o.voix.filter(v=>{if(o.touche||v.saisis.size)return true;v.son=null;return !v.nee})}
 // Des sous-titres arrivés après un son placé à la main sont peut-être les siens : la voix garde ce qu'on en a écrit.
 for(const o of l)for(const w of o.voix.filter(v=>v.nee&&v.son&&!v.temps)){
  const sans=o.voix.filter(v=>v.temps&&!v.son&&F.memeNom(nomme(v),nomme(w)));L.placer([{...o,voix:[...sans]}],[{fichier:w.son.nom,duree:w.son.ms}]);
  const v=sans.find(v=>v.son===0);if(!v)continue;
  for(const k of w.saisis)v[k]=w[k];v.saisis=new Set([...v.saisis,...w.saisis,'son']);v.son=w.son;o.voix=o.voix.filter(v=>v!==w)
 }
 const tenus=new Set(l.flatMap(o=>o.voix.map(v=>v.son))),libres=lot.sons.filter(s=>!tenus.has(s));
 const seuls=L.placer(l,libres.map(s=>({fichier:s.nom,duree:s.ms})),ici,new Set(libres.flatMap((s,i)=>attend.includes(s)?[i]:[])));
 for(const o of l)o.voix=o.voix.map(v=>v.saisis?Object.assign(v,typeof v.son==='number'?{son:libres[v.son]}:{}):voix({...v,son:libres[v.son],nee:true}));
 lot.seuls=seuls.map(({son,propose:q})=>({son:libres[son],propose:typeof q==='number'?l[q]:q}));return lot
}
/* Un son dont on vient de dire l'œuvre : il va à la voix qui l'attendait, ou il en ouvre une. */
function confier(lot,o,son){
 L.placer([o],[{fichier:son.nom,duree:son.ms,dit:true}]);o.voix=o.voix.filter(v=>v.saisis);
 let v=o.voix.find(v=>v.son===0);if(!v){const n=L.nomme(son.nom,valeur(o,'titre'));o.voix.push(v=voix({propose:n.voix,style:n.style,devine:!!n.style,nee:true}))}
 v.son=son;v.saisis.add('son');lot.seuls=lot.seuls.filter(x=>x.son!==son);return o
}
/* Une œuvre s'en va, avec ses sons : on y a renoncé, ou elle est enregistrée. */
function oter(lot,o){
 const siens=new Set(o.voix.map(v=>v.son)),rang=lot.oeuvres.indexOf(o),sons=lot.sons.filter(s=>siens.has(s));
 lot.oeuvres.splice(rang,1);lot.sons=lot.sons.filter(s=>!siens.has(s));
 return ()=>{lot.oeuvres.splice(rang,0,o);lot.sons.push(...sons)}      // pour se raviser
}
/* Ce qui valait pour toutes vaut encore pour celles qui restent, et ne vaudra pas en cachette pour les suivantes. */
function repandre(lot){
 for(const o of lot.oeuvres)if(!rejoint(o))for(const [k,s] of Object.entries(lot.commun))if(s.trim()&&!o.champs[k].trim()){o.champs[k]=s;o.saisis.add(k)}
 lot.commun=neuf().commun
}
/* Ce qui se garde d'une liste, au cas où l'application se ferme : tout, sauf les enregistrements, trop lourds. Chaque voix retient le nom du sien, pour le reconnaître quand on le redonne ;
   perdus : les fichiers à choisir de nouveau. */
const sansSon=o=>({...o,avant:null,perdue:null,refus:'',titres:o.titres&&new Map([...o.titres].map(([t,x])=>[t,{...x,siens:[]}])),voix:o.voix.map(v=>({...v,son:null,fichier:v.son?.nom||v.fichier}))});
const retenir=lot=>({...neuf(),no:lot.no,commun:{...lot.commun},oeuvres:lot.oeuvres.filter(o=>!o.recue).map(sansSon),perdus:[...new Set([...lot.perdus,...lot.sons.map(s=>s.nom),...lot.oeuvres.flatMap(o=>o.recue?[...o.recue.map(b=>b.name),...o.textes.map(t=>t.fichier)]:[])])]});
/* Celle de l'appareil : ce qu'on en sait, et les voix qui y attendent leur enregistrement. */
const champsDe=d=>({titre:d.f.titre,arabe:d.f.arabe||'',maitre:d.f.maitre,genre:d.f.genre,source:d.f.source.texte,voie:d.fiche?.voie||'',recueil:d.fiche?.recueil||'',rang:d.fiche?.rang||'',traduction:d.f.source.traduction||d.fiche?.traduction||''});
const attendues=d=>(d.attente||[]).map(v=>voix({...v,de:'attente '+(v.nom||v.temps?.fin||'')}));
/* Un son la rejoint : son texte ne change pas. */
const depuis=(lot,d)=>lot.oeuvres.find(o=>o.deja===d.f.id&&!o.part)||oeuvre(lot,{champs:champsDe(d),vers:d.f.vers.map(plein),parties:d.f.parties,deja:d.f.id,la:[...d.f.pistes,...d.attente||[]],touche:true,voix:attendues(d)});
/* On en corrige le texte : ses voix sont là, avec celles qui attendent. */
function reprendre(d){const vers=d.f.vers.map(plein);return oeuvre(neuf(),{cle:d.f.id,champs:champsDe(d),vers,origine:[...vers],parties:d.f.parties,relire:d.relire||[],voix:toutes(d)})}
/* On y revient, et l'appareil a peut-être reçu d'autres voix depuis : leurs temps suivent les vers tels qu'on les a corrigés. */
const rafraichir=(o,d)=>{const p=o.origine.map(v=>{const n=o.vers.indexOf(v);return n<0?undefined:n});o.voix=accorder(o.voix,toutes(d).map(v=>({...v,temps:M.suivre(v.temps,p)})))};
/* Une voix que l'atelier a calée n'a qu'une ligne : sa dernière version, et ce qu'on y corrige vaut aussi pour l'enregistrement donné. */
const souche=p=>p.id.replace(/-exact(-\d+)?$/,''),derniere=(p,k,l)=>!l.slice(k+1).some(q=>souche(q)===souche(p));
const toutes=d=>[...d.f.pistes.filter(derniere).map(p=>voix({nom:sansEtat(p.nom),...d.fiche?.voix?.[souche(p)],...d.fiche?.voix?.[p.id],de:'piste '+souche(p),piste:p})),...attendues(d)];
/* Ce que l'on savait de l'œuvre avant ses fichiers va à la seule qu'on a lue, ou à celle dont le titre ressemble. Ce que dit son document l'emporte. */
function connaitre(lot,su){
 const l=lot.oeuvres.filter(o=>!rejoint(o)),o=l.length===1?l[0]:l.find(o=>F.titres(valeur(o,'titre'),su.titre)>=.95);
 if(o)for(const k of ['titre','arabe','maitre'])if(su[k]&&!o.champs[k]){o.champs[k]=su[k];o.saisis.add(k);if(k==='titre')o.propose=''}
 return o
}

/* ---- Ce qui manque ---- */

const STYLES={kurel:'Kurel',rajass:'Rajass'};
const ETAT=/ · (?:à vérifier|à caler|vérifiée)(?= |$)/g,sansEtat=s=>s.replace(ETAT,'');
const valeur=(o,k,commun={})=>(o.champs[k]||(k==='titre'?o.propose:'')||commun[k]||'').trim();
const nomme=v=>(v.nom||v.propose||STYLES[v.style]||'').trim();
const rejoint=o=>!!o.deja&&!o.part;
/* Pourquoi les temps d'une voix ne vont pas à ce son ; '' s'ils lui vont. */
function refuse(v){if(!v.son||!v.temps)return '';try{T.reperes(v.temps,v.son.ms);return ''}catch(err){return err.message}}
/* Un enregistrement que rien ne gardera : trop lourd pour l'appareil, et personne ici ne publie. */
const perdu=s=>!!s?.lourd&&!s.atelier&&!s.gros;
const calee=p=>/-exact(-\d+)?$/.test(p.id||'');      // rendue par l'atelier : l'enregistrement d'origine a pu quitter l'appareil
/* La voix de l'appareil que celle-ci répète : le même enregistrement ou, sans enregistrement, le même nom, car une fiche qui revient nomme ses voix sans les redonner. */
const connue=(v,la)=>la.find(p=>v.son?(v.son.sha?p.sha256===v.son.sha:(p.gros||p).octets===v.son.b.size&&(p.gros||p).duree===v.son.ms)||calee(p)&&Math.abs(p.duree-v.son.ms)<1500&&C.plier(sansEtat(p.nom))===C.plier(nomme(v)):nomme(v)&&C.plier(sansEtat(p.nom))===C.plier(nomme(v)))||null;
const dejaLa=(o,v)=>rejoint(o)?connue(v,o.la):null;
/* Ce qu'une voix ajoute à l'œuvre qu'elle rejoint : elle-même, ou les temps qui manquaient. Un son trop lourd n'ajoute rien. */
const apporte=(o,v)=>{const p=dejaLa(o,v);return !(perdu(v.son)&&!v.temps)&&(!p||!!v.temps&&!p.temps&&!p.reperes?.length)};
const complete=o=>o.plus>0||!!o.neuves?.length||o.voix.some(v=>apporte(o,v));
const creux=o=>o.vers.findIndex(v=>!v[0].trim());
/* Ce qu'il faut encore dire avant d'enregistrer : [[la clé, les mots]]. */
function manque(o,commun){
 const n=o.voix.filter(v=>v.son&&!nomme(v)&&!dejaLa(o,v)).length,l=rejoint(o)?[]:[['titre','le titre'],['maitre','le cheikh'],['source','la source']].filter(([k])=>!valeur(o,k,commun)),vide=rejoint(o)?-1:creux(o);
 if(vide>=0)l.push(['vers',`la première moitié du vers ${vide+1}`]);
 if(n)l.push(['voix',n>1?`le nom de ${n} voix`:'le nom de la voix']);
 return l
}
const suite=l=>new Intl.ListFormat('fr').format(l);

/* ---- Ce qui s'enregistre ---- */

/* {d, sons : [[piste, fichier]]}. ici : l'œuvre de l'appareil, que ses voix rejoignent, ou dont on corrige le texte quand l'œuvre a une origine.
   faire(son, nom, temps) : la piste d'un enregistrement. id : celui d'une œuvre nouvelle. */
async function composer(o,{commun={},ici,faire,maitres,id,quand=0}){
 const dit=k=>range(k,valeur(o,k,commun)),sons=[],infos={},attente=[],ecrit=dit('maitre'),long=o.vers.findIndex(v=>v.some(s=>s.length>2400)),corrige=!!ici&&!!o.origine;
 if(long>=0&&(!ici||corrige))throw Error(`Le vers ${long+1} est trop long : coupe-le en deux.`);
 const f={titre:dit('titre'),arabe:dit('arabe'),maitre:F.maitreDe(ecrit,maitres)||ecrit,genre:valeur(o,'genre',commun)||'poeme'},fiche={voie:dit('voie'),recueil:dit('recueil'),rang:dit('rang'),traduction:dit('traduction')};
 const texte={vers:o.vers.map(v=>[...v]),parties:o.parties.map(([n,s])=>[n,net(s)])},suivie=temps=>M.suivre(temps,ou);let d,ou=o.vers.map((_,i)=>i);
 if(corrige){
  const place=new Map(o.origine.flatMap((v,i)=>{const n=o.vers.indexOf(v);return n<0?[]:[[i,n]]})),notes={},source={...ici.f.source,texte:dit('source')};
  for(const [i,s] of Object.entries(ici.notes))if(place.has(+i)){const n=place.get(+i);notes[n]=notes[n]?notes[n]+'\n'+s:s}
  if('traduction'in source){source.traduction=fiche.traduction;fiche.traduction=''}      // elle est déjà dans l'œuvre : on l'y corrige
  d={...ici,f:{...ici.f,...f,source,...texte,pistes:ici.f.pistes.map(p=>({...p,reperes:T.deplacer(p.reperes,place)}))},
   favoris:[...new Set(ici.favoris.flatMap(i=>place.has(i)?[place.get(i)]:[]))],notes,place:place.get(ici.place)??0};
  if(!C.memes(d.f.vers,ici.f.vers))d.f.statut='a-relire';
  delete d.relire
 }else if(ici){
  const vers=ici.f.vers.map(plein);d={...ici,f:{...ici.f,pistes:ici.f.pistes.map(p=>({...p}))}};
  ou=C.memes(texte.vers,vers)?ou:L.places({titre:f.titre,vers:ici.f.vers},{titre:f.titre,vers:o.vers})||[];Object.assign(fiche,ici.fiche,{voix:undefined});
  if(remplir(vers,o.vers,ou))Object.assign(d.f,{vers,statut:'a-relire'});
  d.f.arabe||=f.arabe;if(ici.f.source.traduction)fiche.traduction=''
 }else{
  d=M.neuf({schema:'turath-oeuvre-1',id,statut:'a-relire',...f,source:{texte:dit('source')},...texte,pistes:[]});d.ouvert=quand
 }
 if(!ici||corrige){const l=o.relire.filter(r=>r[2]!=='ensemble');if(l.length)d.relire=l}
 const restent=corrige||!ici?[]:[...ici.attente||[]];      // celles qui attendent sur l'appareil : ce qu'on en savait vaut toujours
 for(const v of o.voix){
  const nom=net(v.nom||v.propose,200),meme=a=>!!a.gros&&a.gros.sha256===v.son?.gros?.sha256,k=v.piste?-1:[meme,a=>M.pareilles(a,v)&&!(a.gros&&v.son?.gros)].map(f=>restent.findIndex(f)).find(k=>k>=0)??-1,su=k<0?{}:restent.splice(k,1)[0],temps=suivie(v.temps)||su.temps||null;
  const dire={style:v.style||su.style||'',source:net(v.source||su.source,1000),accord:net(v.accord||su.accord,1000)};
  if(v.piste){for(const p of d.f.pistes)if(souche(p)===souche(v.piste)){if(nom&&nom!==sansEtat(p.nom))p.nom=nom+(p.nom.match(ETAT)?.[0]||'');infos[p.id]=dire}continue}
  const la=ici&&!corrige&&!v.son&&!v.gros&&!su.gros&&connue(v,d.f.pistes),sus=id=>Object.fromEntries(Object.entries(dire).map(([k,s])=>[k,s||d.fiche?.voix?.[id]?.[k]||'']));
  if(la){      // son enregistrement est là : ses sous-titres la calent, si elle ne l'est pas encore
   if(temps&&!la.reperes.length&&!refuse({temps,son:{ms:la.duree}})){la.reperes=T.reperes(temps,la.duree);la.nom=sansEtat(la.nom)+' · à vérifier'}
   infos[la.id]=sus(la.id);continue
  }
  // Des temps qui ne sont pas ceux de ce son attendent le bon ; le son, lui, est gardé.
  const garde=v.son&&!v.son.lourd,gros=garde?null:(meme(su)?su.gros:v.son?.gros)||v.gros||su.gros||null,pas=!!(garde||gros)&&!!refuse({temps,son:garde?v.son:{ms:gros.duree}}),attend=plus=>attente.push({nom:nom||su.nom||'',...dire,...plus});
  if((!garde||pas)&&(nom||temps||dire.source||dire.accord||dire.style))attend({temps,...(gros&&!pas?{gros}:{})});
  if(gros&&pas)attend({temps:null,gros});
  if(!garde)continue;
  const p=await faire(v.son,nomme(v),pas?null:temps),deja=d.f.pistes.find(q=>q.sha256===p.sha256),q=deja||p;
  if(deja){if(!deja.reperes.length&&p.reperes.length){deja.reperes=p.reperes;deja.nom=p.nom}}
  else if(d.f.pistes.length>=SEIZE)throw Error('Une œuvre garde seize voix au plus.');
  else{d.f.pistes.push(p);if(!sons.length)d.voix=p.id}
  infos[q.id]=sus(q.id);sons.push([q,v.son.b])
 }
 attente.unshift(...restent);if(attente.length>SEIZE)throw Error('Une œuvre garde seize voix au plus.');
 delete d.attente;const l=M.attentes(attente,d.f.vers.length);if(l.length)d.attente=l;
 const su=M.dossier({...fiche,voix:{...ici?.fiche?.voix,...infos}},d.f.pistes);delete d.fiche;if(su)d.fiche=su;
 C.verifier(d.f);return {d,sons}
}
return {champs:champsDe,neuf,voix,dite,refaire,ranger,recevoir,rejoindre,placer,confier,oter,repandre,sansSon,retenir,depuis,reprendre,rafraichir,toutes,connaitre,valeur,nomme,rejoint,refuse,dejaLa,apporte,complete,manque,suite,composer,sansEtat,STYLES,SEIZE}
})();
if(typeof module==='object')module.exports=OeuvresPanier;
