/* Des fichiers choisis d'un coup : des textes, des sous-titres, des enregistrements. À quelle œuvre va chacun ? Deux textes des mêmes vers font une seule œuvre ;
   un son rejoint les sous-titres dont il a le nom ou la durée, ou l'œuvre dont il porte exactement le titre. Ce qui reste incertain est rendu comme tel : la page demande. */
const OeuvresLot=(()=>{
'use strict';
const ICI=typeof module==='object',T=ICI?require('./texte.js'):OeuvresTexte,F=ICI?require('./fiche.js'):OeuvresFiche,M=ICI?require('./magasin.js'):OeuvresMagasin;
const STYLE=/(?:^|\s)(k(?:ou|u|o)r+(?:e+|é|è)l+|groupe|ra(?:dj|di|j|z)+i?a+(?:s+|z)|solo)(?=\s|$)/i,BRUIT=/^(?:calibr[eé]e?|cal[eé]e?|finale?|version|v\d+|copie|copy|srt|vtt|mp3|m4a|wav|audio|video|lyrics?|paroles|arabe|phon[eé]tique|traduction|texte|sous-titres|officiel|official|hd|\d{2,3}\s?k(?:bps|b\/s)?|\(\d+\))$/i;
/* « arabe et phonétique » : le mot qui relie deux mots retirés part avec eux. */
const utiles=l=>{const vide=i=>!l[i]||BRUIT.test(l[i]);return l.filter((m,i)=>!vide(i)&&!(/^(?:et|&|\+|avec)$/i.test(m)&&vide(i-1)&&vide(i+1)))};
/* Le nom d'un fichier, lisible : sans son extension, ses traits, son numéro de piste ni les mots qui ne disent rien de l'œuvre. */
const lisible=nom=>utiles(nom.normalize('NFC').replace(/^.*[\\/]/,'').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_+]+|\.(?=\S)/g,' ').replace(/(\S)-(\S)/g,(m,a,b)=>/\d/.test(a+b)?a+' '+b:m).replace(/^\s*(?:piste|track|n°)?\s*\d{1,3}\s*[-–.)]*\s+(?=\p{L})/iu,'')
 .replace(/\bphon tique\b/gi,'phonétique').split(/\s+/)).join(' ').replace(/^[\s–—-]+|[\s–—-]+$/g,'').normalize('NFC');
const cle=nom=>lisible(nom).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
/* « Document (3) », « AUD-20261226-WA0003 », « Rec_0001 », « 12 » : le nom donné par un appareil ne nomme rien. */
const VIDE=/^(?:nouve(?:au|l) |new )?(?:documents?|doc|fichier|file|textes?|untitled|sans titre|scan|image|img|aud|ptt|whatsapp.*|enregistrement|recording|rec|m[ée]mo(?: vocal)?|voice|voix|son|piste|track|audio)?(?: (?:microsoft )?word| sans titre)?(?:[\s\d().:_-]|\bwa\d+)*$/i;
/* « Rajass Untel Xassida » : le genre du texte n'est pas dans le nom de la voix. */
const GENRE=/(?:^|\s)(?:x|kh|q|k)a(?:ss?|ç|c|ṣ)[aiïîí]{1,2}d(?:aa?|es?)?s?(?=\s|$)/gi;
const TIRET=/\s+[-–—]\s+/;
/* « partie 2 », « du soir » : ce qui continue un titre n'est le nom de personne. */
const SUITE=/^(?:part(?:ie)?s?|suite|fin|d[ée]but|tome|vol(?:ume)?|chapitre|\d+|[ivx]+)(?![\p{L}])/iu,LIEN=/^(?:(?:d[eu]s?|l[ea]s?|aux?|à|en|et|sur|sous|pour|par|avec) |[dl]['’])/i;
/* Le même fichier, retéléchargé ou copié : « Le jardin (1).docx ». Un nom d'appareil ne dit rien de tel : « Document (2) » et « Document (3) » sont deux documents. */
const souche=nom=>{const s=nom.replace(/(?:\s*\(\d+\)|\s*[-–]\s*copie|\s+copy)+(?=\.[a-z0-9]{2,5}$|$)/i,'');return VIDE.test(lisible(s))?nom:s};
/* Ce que propose le nom d'un fichier : {titre, voix, style}. Des propositions, à montrer comme telles. connu : le titre de l'œuvre, quand on l'a. */
function nomme(fichier,connu=''){
 const s=lisible(fichier),parts=s.split(TIRET),m=STYLE.exec(s),style=m?F.styleDe(m[1]):'';
 let titre=s,voix='';
 if(parts.length>1){
  const libres=parts.flatMap((p,i)=>SUITE.test(p)?[]:[i]),vaut=i=>connu?F.titres(parts[i],connu):0,sien=libres.reduce((a,b)=>vaut(b)>vaut(a)?b:a,libres[0]);
  let k=parts.findIndex(p=>STYLE.test(p));if(k<0)k=libres.find(i=>i!==sien)??-1;
  voix=parts[k]||'';titre=parts.filter((_,i)=>i!==k).join(' – ')
 }else if(m){titre=s.slice(0,m.index);voix=s.slice(m.index)}
 else if(connu){      // le titre est connu : ce que le nom porte en plus est peut-être la voix
  const l=s.split(' '),n=l.findIndex((_,i)=>F.titres(l.slice(0,i+1).join(' '),connu)>=.95)+1,reste=l.slice(n).join(' ');
  if(n&&!SUITE.test(reste)&&!LIEN.test(reste))voix=reste
 }
 const seule=x=>{const y=x.replace(/^[\s–—-]+|[\s–—-]+$/g,'').trim();return VIDE.test(y)?'':y};
 if(style==='rajass')voix=voix.replace(STYLE,' ');
 voix=voix.replace(GENRE,' ').replace(/\s+/g,' ');
 return {titre:seule(titre),voix:seule(voix),style}
}
/* Les titres que ce nom peut porter : « Untel - Le jardin » en a deux, « AUD-2026… » aucun. */
function titresDe(fichier){
 const s=lisible(fichier),parts=s.split(TIRET);
 return VIDE.test(s)?[]:[nomme(fichier).titre||s,...parts.length>1?parts.flatMap((p,i)=>SUITE.test(p)?[]:[parts.filter((_,j)=>j!==i).join(' ')]).filter(x=>!SUITE.test(x)):[]]
}
const plein=v=>[...v,'','','',''].slice(0,5),cases=t=>t.vers.reduce((n,v)=>n+v.filter(Boolean).length,0);
/* Les consonnes de chaque vers, en liste et en ensemble, gardées : un texte lu se compare à toute la bibliothèque, qui en compte des centaines. */
const VUS=new WeakMap(),consonnes=vers=>{let c=VUS.get(vers);if(!c){const l=vers.map(T.nu);VUS.set(vers,c={l,s:new Set(l)})}return c};
/* Le rang, dans le texte a, de chaque vers du texte b ; null si ce n'est pas la même œuvre. a, b : {titre, ecrit : sa fiche le dit, fichiers, vers}.
   Un vers qui n'a son pareil nulle part suffit à en faire deux textes : on le cherche d'abord seul, car les chercher tous est long. Mais une œuvre du même titre, ou du même fichier,
   dont presque tous les vers sont là, reste la même quand un vers y a été changé, ajouté ou retiré : celui-là n'a pas de rang (undefined). */
function places(a,b){
 const la=consonnes(a.vers),lus=consonnes(b.vers).l,autres=b.vers.filter((v,i)=>!la.s.has(lus[i])),n=b.vers.length-autres.length,t=F.titres(a.titre,b.titre);
 const meme=t>=.95||(a.fichiers||[]).some(f=>(b.fichiers||[]).some(g=>f&&souche(f)===souche(g)));
 if(n<.1*b.vers.length&&!meme)return null;
 try{if(autres.length)T.situer(autres.slice(0,1),a.vers);const p=T.situer(b.vers,a.vers);return a.ecrit&&b.ecrit&&t<.5&&a.vers.length!==b.vers.length?null:p}catch{}      // un extrait qui a son propre titre est une autre œuvre
 const m=meme||n>=.8*Math.max(a.vers.length,b.vers.length)?M.apparier(b.vers,a.vers):null;
 return m&&lus.map((c,i)=>m.get(i)??(la.s.has(c)?la.l.indexOf(c):undefined))
}
/* Combien de vers de ce texte ne sont pas ceux qu'on garde. Des sous-titres coupent et répètent : on n'y compte que ce qui n'a pas de place. */
const ecarts=(vers,t,p)=>p.filter((k,j)=>k===undefined||!t.temps&&T.nu(vers[k])!==T.nu(t.vers[j])).length+(t.temps||t.vers.length<.8*vers.length?0:vers.length-new Set(p.filter(k=>k!==undefined)).size);
/* La première ligne d'un message, sans la salutation qui l'annonce : elle est peut-être le titre. */
const SALUT=/^(?=.*(?:bonjour|bonsoir|salut|sal[aâ]m|voici|envoie|texte))[^:：]*[:：]\s+(?=\S)/i;
const ligne=t=>t.parties.length===1&&!t.parties[0][0]&&!/[\u0621-\u064a]/.test(t.parties[0][1])?t.parties[0][1].replace(SALUT,''):'';
const accordent=(v,w)=>F.memeNom(v.nom||v.propose,w.nom||w.propose)&&!(v.style&&w.style&&v.style!==w.style);
/* Des sous-titres donnent leurs temps à la voix que nomme la fiche : la leur, par son nom ou son fichier, ou la seule qui n'en a pas. */
function marier(voix){
 for(const w of voix.filter(v=>v.temps&&!v.nom&&!v.son&&!v.saisis?.size).sort((a,b)=>!!b.propose-!!a.propose)){
  const sans=voix.filter(v=>!v.temps&&!v.nee&&accordent(v,w)),v=sans.find(v=>v.fichier&&cle(v.fichier)===cle(w.de))||sans.find(v=>F.porte(w.propose,v.nom))||(sans.length===1?sans[0]:null);
  if(v){v.temps=w.temps;v.srt=w.de;v.style||=w.style;voix=voix.filter(v=>v!==w)}
 }
 return voix
}
/* textes : [{fichier, document : le titre que porte le document, fiches : ce que rend OeuvresFiche.ouvrir}] ; sons : [{fichier, duree en ms, 0 si inconnue}] ;
   ici : les œuvres déjà là, [{id, titre, vers}].
   Rend {oeuvres : [{champs, propose : un titre, ligne : il vient de la première ligne, et non du nom du fichier, vers, parties, relire, deja, fichiers, ecarts : [{fichier, n : ses vers qui diffèrent de ceux qu'on garde}],
         voix : [{nom, style, source, accord, propose : un nom, devine : son style est lui aussi tiré du nom d'un fichier, srt : le fichier de ses temps, son : rang du son ou null, temps}]}],
         seuls : ceux que rend placer}. */
function reunir(textes,sons,ici=[]){
 const u=textes.flatMap(x=>x.fiches.filter(f=>f.vers.length).map(f=>{const t={...f,vers:f.vers.map(plein),fichier:x.fichier||'',fichiers:[x.fichier||''],document:x.fiches.length===1?x.document||'':'',ecrit:!!f.champs.titre};t.titre=f.champs.titre||t.document||ligne(t);t.nomme=nomme(t.fichier,t.titre);t.titre||=t.nomme.titre;return t}));
 // Le texte le plus complet d'abord, et entre deux pareils le dernier donné : les autres le rejoignent s'ils disent les mêmes vers.
 const l=[],ordre=[...u.keys()].sort((a,b)=>u[b].ecrit-u[a].ecrit||!!u[a].temps-!!u[b].temps||u[b].vers.length-u[a].vers.length||cases(u[b])-cases(u[a])||u[a].relire.length-u[b].relire.length||b-a);
 for(const i of ordre){
  const t=u[i];let g=null,p=null;
  for(const x of l)if(p=places(x.base,t)){g=x;break}
  if(!g){l.push({base:{...t,champs:{...t.champs},parties:t.parties.map(y=>[...y]),relire:t.relire.map(y=>[...y])},membres:[{i,t,p:t.vers.map((_,j)=>j)}]});continue}
  g.membres.push({i,t,p});g.base.fichiers=[...g.base.fichiers,t.fichier];
  p.forEach((ou,j)=>{
   const a=g.base.vers[ou],b=t.vers[j],coupe=y=>y[0]===ou&&y[2]==='coupe';if(!a)return;
   for(const k of [2,3,4])if(!a[k])a[k]=b[k];
   if(b[1]&&g.base.relire.some(coupe)&&!t.relire.some(y=>y[0]===j&&y[2]==='coupe')&&T.nu(a)===T.nu(b)){a[0]=b[0];a[1]=b[1];g.base.relire=g.base.relire.filter(y=>!coupe(y))}
  });
  for(const [k,v] of Object.entries(t.champs))g.base.champs[k]??=v
 }
 for(const g of l)g.membres.sort((a,b)=>a.i-b.i);
 const oeuvres=l.sort((a,b)=>a.membres[0].i-b.membres[0].i).map(({base:b,membres})=>{
  const dit=f=>membres.map(m=>f(m.t)).find(Boolean)||'',titre=b.champs.titre||dit(t=>t.document),premiere=titre?'':dit(ligne),prise=!b.champs.titre&&!!ligne(b)&&ligne(b)===(titre||premiere);
  const voix=membres.flatMap(({t,p})=>(t.voix.length?t.voix:t.temps?[{}]:[]).map((x,k)=>({nom:x.nom||'',style:x.style||t.nomme.style,source:x.source||'',accord:x.accord||'',fichier:x.fichier||'',propose:x.nom?'':t.nomme.voix,devine:!x.style&&!!t.nomme.style,de:t.fichier,son:null,temps:k?null:M.suivre(t.temps,p)})));
  return {champs:{...b.champs,titre},propose:titre?'':premiere||dit(t=>t.nomme.titre),ligne:!!premiere,vers:b.vers,parties:prise?b.parties.slice(1):b.parties,relire:prise?b.relire.filter(r=>r[0]||r[2]!=='titre'):b.relire,
   deja:ici.find(d=>places({...d,ecrit:true},{vers:b.vers,titre:titre||premiere,ecrit:b.ecrit}))?.id||'',fichiers:[...new Set(membres.map(m=>m.t.fichier))],ecarts:membres.flatMap(({t,p})=>{const n=ecarts(b.vers,t,p);return n?[{fichier:t.fichier,n}]:[]}),voix:marier(voix)}
 });
 return {oeuvres,seuls:placer(oeuvres,sons,ici)}
}
/* Les sons, chacun à la voix qui l'attend : celle qui le nomme, puis celle dont les sous-titres ont son nom ou sa durée ; les autres, à l'œuvre dont ils portent exactement le titre.
   Il en nomme une autre, il irait aussi bien ailleurs, il ressemble seulement : la page demande. attend : les rangs des sons dont elle demande déjà l'œuvre.
   Un son peut porter dit : on vient de dire son œuvre, et ce que son nom a d'inconnu ne l'écarte plus de la voix dont il a la durée.
   Rend [{son, propose : l'id d'une œuvre d'ici, le rang d'une œuvre du lot, ou null}]. */
function placer(oeuvres,sons,ici=[],attend=new Set()){
 const la=[...oeuvres,...ici.filter(d=>!oeuvres.some(o=>o.deja===d.id))],titre=o=>o.champs?o.champs.titre||o.propose:o.titre;      // celle d'ici dont le lot apporte le texte, c'est la même
 const vaut=sons.map(s=>{const l=titresDe(s.fichier);return la.map(o=>l.length&&o.fichiers?.some(f=>f&&cle(f)===cle(s.fichier))?1.1:Math.max(0,...l.map(t=>F.titres(t,titre(o)))))});
 const libres=new Set(sons.keys()),l=[];
 oeuvres.forEach((o,k)=>{for(const v of o.voix)if(v.son===null&&(v.temps||v.nom||v.fichier))sons.forEach((s,i)=>{
  const n=nomme(s.fichier,titre(o)),nom=v.nom||v.propose,du=f=>!!f&&!!cle(f)&&cle(f)===cle(s.fichier),t=vaut[i][k],loin=v.temps&&s.duree?Math.abs(s.duree-v.temps.fin):0;
  let p=du(v.fichier)?9:du(v.srt)||du(v.de)?5:0;
  if(v.temps&&s.duree){
   if(s.duree<=v.temps.debuts[v.temps.debuts.length-1][0])return;      // ces sous-titres continuent après la fin du son
   p+=loin<=Math.max(3000,.01*v.temps.fin)?3:s.duree>v.temps.fin&&loin<=Math.max(30000,.05*v.temps.fin)?1.5:-1
  }
  if(p<5&&(Math.max(0,...vaut[i].filter((_,j)=>j!==k))>Math.max(t,.4)||!accordent(v,{nom:n.voix||(t<.5&&!s.dit?n.titre:''),style:n.style})))return;      // il porte le titre d'une autre œuvre, ou nomme une autre voix
  p+=(t>=.95?2:0)+(nom&&F.porte(lisible(s.fichier),nom)?2:0)+(v.style&&n.style?1:0);
  if(p>=1.5)l.push({p,i,o,v,n,loin})
 })});
 const doute=new Set();
 for(const x of l.sort((a,b)=>b.p-a.p||a.loin-b.loin)){
  if(!libres.has(x.i)||doute.has(x.i)||x.v.son!==null)continue;
  if(l.some(y=>y.i===x.i&&y.v!==x.v&&y.v.son===null&&y.p===x.p&&(y.o!==x.o||y.loin===x.loin))){doute.add(x.i);continue}
  x.v.son=x.i;libres.delete(x.i);
  if(!x.v.style&&x.n.style){x.v.style=x.n.style;x.v.devine=true}
  if(!x.v.nom)x.v.propose||=x.n.voix
 }
 const seuls=[];
 for(const i of libres){
  const m=Math.max(0,...vaut[i]),k=vaut[i].indexOf(m),seule=k===vaut[i].lastIndexOf(m)?la[k]:null,o=m>=.95?seule:m||doute.has(i)||attend.has(i)||oeuvres.length!==1||titresDe(sons[i].fichier).length?null:oeuvres[0];
  if(oeuvres.includes(o)){const n=nomme(sons[i].fichier,titre(o));o.voix.push({nom:'',style:n.style,source:'',accord:'',fichier:'',propose:n.voix,devine:!!n.style,de:'',son:i,temps:null})}
  else seuls.push({son:i,propose:m>=.5&&seule?seule.id??k:null})
 }
 return seuls
}
return {reunir,places,placer,marier,ecarts,nomme,lisible,souche}
})();
if(typeof module==='object')module.exports=OeuvresLot;
