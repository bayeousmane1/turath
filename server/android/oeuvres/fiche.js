/* La fiche TURÂTH : le même format pour tous les documents, dans Word, un message ou un fichier de texte. En haut, une ligne par renseignement
   (« Titre : … », « Cheikh : … ») ; puis un bloc par vers : son numéro, ses deux moitiés séparées par une étoile, la phonétique, le français, le wolof.
   Un document peut en porter plusieurs : chaque « Titre : » en ouvre une, et ce qui est écrit avant le premier vaut pour toutes. Rien ne passe d'une fiche à la suivante.
   Ce module lit et écrit l'en-tête ; texte.js reconnaît les vers, en-tête ou pas. */
const OeuvresFiche=(()=>{
'use strict';
const T=typeof OeuvresTexte==='object'?OeuvresTexte:require('./texte.js');
const arabe=s=>/[\u0621-\u064a]/.test(s);
const nu=s=>s.normalize('NFKD').replace(/[\p{M}ـ]/gu,'').replace(/[أإآٱ]/g,'ا').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* Ce que la fiche sait dire, dans son ordre : la clé, le nom écrit, les autres façons de l'écrire. */
const OEUVRE=[
 ['titre','Titre','titre de la qasida|nom de la qasida|qasida|qacida|khassida|khassaide|xassida|title'],
 ['arabe','Titre arabe','titre en arabe|nom arabe|العنوان|عنوان القصيدة|القصيدة'],
 ['maitre','Cheikh','maitre|auteur|autrice|poete|serigne|author|الشيخ|المؤلف|الشاعر|الناظم'],
 ['voie','Voie','tariqa|confrerie|الطريقة'],
 ['genre','Genre','type'],
 ['recueil','Recueil','diwan|الديوان|ديوان'],
 ['rang','Rang','rang dans le recueil|place dans le recueil|numero dans le recueil'],
 ['source','Source du texte','source|reference|edition|المصدر'],
 ['traduction','Source de la traduction','source des traductions|traducteur|traductrice|traduit par|traduction de']];
const VOIX=[
 ['nom','Voix','recitant|recitante|recite par|chante par|recitation|القارئ|المنشد'],
 ['fichier','Son','fichier|fichier du son|audio|enregistrement'],
 ['source','Source de la voix','source du son|source de l enregistrement|source de l audio'],
 ['accord','Accord','autorisation|permission|droits|droit de diffusion|accord de diffusion']];
const NOMS=new Map([...OEUVRE.map(x=>['oeuvre',x]),...VOIX.map(x=>['voix',x])].flatMap(([ou,[cle,nom,autres]])=>[nom,...autres.split('|')].map(s=>[nu(s),[ou,cle]])));
NOMS.set('kurel',['voix','nom','kurel']).set('kourel',['voix','nom','kurel']).set('rajass',['voix','nom','rajass']);
/* « Titre : Le jardin » → {ou, cle, valeur} ; null quand la ligne ne nomme rien de connu. Un numéro peut suivre le nom : « Voix 2 : … ». */
function champ(ligne){
 const m=/^[\s•*-]*([^:：]{2,40}?)\s*(?:n\s*[°o]\s*)?\d{0,2}\s*[:：]\s*(.*?)\s*$/u.exec(ligne),x=m&&NOMS.get(nu(m[1]));
 return x?{ou:x[0],cle:x[1],style:x[2],valeur:m[2].replace(/^[-–—_….]+$/,'')}:null
}
const KUREL=/k(?:ou|u|o)r+(?:e+|é|è)l+|\bgroupe\b|\bch(?:œ|oe)ur\b/i,RAJASS=/\bra(?:dj|di|j|z)+i?a+(?:s+|z)\b|\bsolo\b|\bseule?\b/i;
const styleDe=s=>{const k=KUREL.test(s),r=RAJASS.test(s);return k===r?'':k?'kurel':'rajass'};
/* « Kourel Untel, Kurel » : le nom, puis son style, après une virgule, un tiret ou entre parenthèses. Sans style écrit, le nom le dit parfois. */
function voixDe(s){
 const m=/^(.*?)\s*(?:[,،;–—(]|\s-)\s*([^,،;()–—]{4,24}?)\s*\)?\s*$/.exec(s),q=m&&m[1].trim()&&/^(?:en\s+)?(?:k(?:ou|u|o)r+(?:e+|é|è)l+|groupe|ch(?:œ|oe)ur|ra(?:dj|di|j|z)+i?a+(?:s+|z)|solo|seule?)$/i.test(m[2].trim());
 return q?{nom:m[1].trim(),style:styleDe(m[2])}:{nom:s.trim(),style:styleDe(s)}
}
const BLOC=['1','première moitié * seconde moitié','phonétique','français','wolof'];
const PARTAGES=['maitre','voie','genre','recueil','source','traduction'];      // ce qui, écrit en tête d'un document, vaut pour toutes ses fiches
const neuve=(de={})=>({champs:Object.fromEntries(PARTAGES.filter(k=>de[k]).map(k=>[k,de[k]])),voix:[],corps:[],inconnus:[]});
function poser(f,c,ligne){
 if(!c.valeur)return;
 const v=f.voix[f.voix.length-1],deja=f.champs[c.cle]&&!f.herite?.has(c.cle);
 if(c.ou==='voix'||c.cle==='source'&&deja&&v&&!v.source){       // une seconde « Source », sous une voix, est celle de la voix
  if(c.cle==='nom')f.voix.push({...voixDe(c.valeur),...(c.style?{style:c.style}:{})});
  else if(!v||v[c.cle])f.voix.push({nom:'',style:'',[c.cle]:c.valeur});
  else v[c.cle]=c.valeur
 }else if(!deja){f.champs[c.cle]=c.valeur;f.herite?.delete(c.cle)}
 else if(f.champs[c.cle]!==c.valeur)f.inconnus.push(ligne.trim())
}
/* Un message garde les marques de son application : « [12/12/2026 21:03] Camille : » en tête d'une ligne, un titre entre deux étoiles. Rien de cela n'est du texte. */
const ENVOI=/^[[(]?\d{1,4}[/.-]\d{1,2}(?:[/.-]\d{2,4})?,?\s+(?:à\s+)?\d{1,2}[:h]\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?[\])]?\s*(?:[-–]\s*)?[^:\n]{1,40}:[ \t]?/i,GRAS=/(^|[\s(:])([*_~]{1,3})(\S(?:[^*_~]*\S)?)\2(?=$|[\s),.;:!?])/g;
const propre=s=>s.split('\n').map(l=>l.replace(ENVOI,'')).map(l=>arabe(l)?l:l.replace(GRAS,'$1$3')).join('\n');
/* Les fiches d'un document : [{champs, voix : [{nom, style, fichier, source, accord}], corps : le texte sans son en-tête, inconnus : [ligne]}].
   Un document sans aucun de ces noms rend une seule fiche, vide, avec le texte tel quel. */
function lire(texte){
 texte=propre(T.clair(texte));
 const lignes=texte.split('\n'),l=[neuve()];let f=l[0],tete=true,su=false,tous=null;
 lignes.forEach((s,i)=>{
  const c=champ(s);
  if(c&&c.ou==='oeuvre'&&c.cle==='titre'&&c.valeur){
   tous??={...f.champs};
   if(!tete||f.champs.titre){f=neuve(tous);f.herite=new Set(Object.keys(f.champs));l.push(f);tete=su=true}
  }
  if(tete){
   if(!s.trim())return;
   if(c){su=true;return poser(f,c,s)}
   // Dans l'en-tête, « Éditeur : … » n'a pas de place dans la fiche : la ligne est rendue, pour être montrée.
   if(su&&/^\s*\p{Script=Latin}[^:：]{1,30}\s*[:：]\s*\S/u.test(s)&&!arabe(s)&&(champ(lignes[i+1]||'')||!(lignes[i+1]||'').trim()))return f.inconnus.push(s.trim());
   tete=false
  }
  f.corps.push(s)
 });
 for(const g of l){
  // Au pied du texte aussi, après une ligne vide : « Source : … », « Traduit par : … ».
  let k=g.corps.length;
  while(k>0&&(!g.corps[k-1].trim()||champ(g.corps[k-1])?.valeur))k--;
  while(k<g.corps.length&&g.corps[k].trim())k++;
  for(const s of g.corps.splice(k)){const c=champ(s);if(c){su=true;poser(g,c,s)}}
  delete g.herite;g.corps=g.corps.filter(s=>!BLOC.includes(s.trim())||s.trim()===BLOC[0]).join('\n').replace(/^(?:\s*\n)+/,'')      // les lignes du modèle laissées telles quelles
 }
 if(!su)return [{champs:{},voix:[],corps:texte,inconnus:[]}];
 // Ce qui précède le premier « Titre : » sans être un texte : un intitulé, une formule. Rendu, pour être montré.
 if(l.length>1&&!l[0].champs.titre){const s=l[0].corps.split('\n').filter(x=>x.trim());if(s.length<3||!arabe(l[0].corps)){l[1].inconnus.unshift(...l[0].inconnus,...s.map(x=>x.trim()));l.shift()}}
 return l
}
/* Des blocs numérotés de un en un, avec leur vers en premier et l'étoile entre ses moitiés : la place de chaque ligne est sûre, il n'y a rien à deviner.
   Rend null dès qu'il en va autrement : texte.js cherche alors. */
const ETOILE=/\s*[*٭∗⁎＊✱★☆۞]{1,3}\s*/;
function parBlocs(corps,prose){
 if(T.estSousTitres(corps))return null;
 const blocs=[],parties=[],relire=[];let titre='',n=null;
 for(const brut of corps.split('\n')){
  const s=brut.replace(/[\u00a0\t ]+/g,' ').trim(),k=/^[[({﴿]?(\d{1,5})[\])}﴾.:–-]*$/.exec(s.replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)&15)),b=blocs[blocs.length-1];
  if(!s)continue;
  if(k&&(n===null||+k[1]===n+1)){n=+k[1];if(b&&!b.length)blocs.pop();if(titre)parties.push([blocs.length,titre]);titre='';blocs.push([])}
  else if(/^#+\s*\S/.test(s))titre+=(titre?' · ':'')+s.replace(/^#+\s*/,'');
  else if(!b||titre)return null;
  else b.push(/^[-–—]$/.test(s)?'':s)
 }
 if(blocs.length&&!blocs[blocs.length-1].length)blocs.pop();
 if(!blocs.length||titre)return null;
 const enArabe=blocs.some(b=>arabe(b[0])),u=[];
 for(const b of blocs){
  let k=0;while(k<b.length&&(enArabe?arabe(b[k]):!k))k++;
  const m=b.slice(0,k).join(' ').split(ETOILE),deux=k===2&&m.length===1;
  if(!k||k>2||m.length>2||k===2&&!deux||b.length-k>3)return null;
  u.push({ar:deux?b.slice(0,2):m.length>1&&!m[1]?[m[0]]:m,reste:b.slice(k),dit:deux||m.length>1})
 }
 if(prose&&!u.some(x=>x.dit))for(const x of u)x.dit=true;      // la prose n'a pas de moitiés
 if(u.filter(x=>x.dit).length<.6*u.length)return null;
 if(u.some(x=>x.reste.length===3||x.reste.includes('')))for(const x of u)x.fixe=true;
 const {l,relire:r}=T.colonnes(u);
 u.forEach((x,i)=>{if(x.dit&&x.ar.length===1)l[i].splice(0,2,x.ar[0],'')});
 for(const x of r)if(!(x[2]==='coupe'&&u[x[0]].dit)&&!(x[2]==='ensemble'&&u.every(y=>y.dit)))relire.push(x);
 return {vers:l.map(v=>[...v,'','',''].slice(0,5)),parties,relire,temps:null}
}
/* Les fiches d'un document, avec leurs vers : [{champs, voix, inconnus, vers, parties, relire, temps}]. mode : la mise en page, quand on l'a choisie.
   Parmi plusieurs, celle qui ne se lit pas dit pourquoi, dans erreur : elle n'empêche pas les autres. */
function ouvrir(texte,mode='auto'){
 const rien={vers:[],parties:[],relire:[],temps:null},l=lire(texte);
 return l.map(({corps,...f})=>{
  if(!/\p{L}/u.test(corps))return {...f,...rien};       // une œuvre dont on n'a encore que le titre
  const prose=f.champs.genre&&genreDe(f.champs.genre)==='traite';
  try{return {...f,...(mode==='auto'&&parBlocs(corps,prose)||T.lire(corps,mode==='auto'&&prose?'ligne':mode))}}
  catch(err){if(l.length<2)throw err;return {...f,...rien,erreur:err.message}}
 })
}
const nomStyle={kurel:'Kurel',rajass:'Rajass'};
const enTete=(champs,voix,vides)=>[
 ...OEUVRE.filter(([k])=>champs[k]||vides&&!['voie','genre'].includes(k)).map(([k,nom])=>`${nom} : ${champs[k]||''}`.trimEnd()),
 ...voix.flatMap(v=>VOIX.filter(([k])=>v[k]||vides&&k!=='fichier').map(([k,nom])=>`${nom} : ${k==='nom'?[v.nom,nomStyle[v.style]].filter(Boolean).join(', '):v[k]||''}`.trimEnd()))];
const deux=(n,c=2)=>String(n).padStart(c,'0'),heure=ms=>`${deux(Math.floor(ms/36e5))}:${deux(Math.floor(ms/6e4)%60)}:${deux(Math.floor(ms/1000)%60)},${deux(ms%1000,3)}`;
/* Le texte d'une œuvre au format de la fiche. Un tiret tient la place d'une ligne qui manque avant une autre ; une étoile à la fin dit que le vers n'a pas de seconde moitié. */
function ecrire({champs={},voix=[],vers,parties=[]}){
 const titres=new Map(parties),net=s=>String(s||'').replace(/\s+/g,' ').trim(),entiers=genreDe(champs.genre)==='traite'&&!vers.some(v=>net(v[1]));
 return [...enTete(champs,voix),'',...vers.flatMap((v,i)=>{
  const bas=[2,3,4].map(k=>net(v[k]));while(bas.length&&!bas[bas.length-1])bas.pop();
  return [...titres.has(i)?['# '+net(titres.get(i)),'']:[],String(i+1),(net(v[0])+(entiers?'':' * '+net(v[1]))).trim(),...bas.map(s=>s||'-'),'']
 })].join('\n').trimEnd()+'\n'
}
/* La fiche à remplir. */
const modele=()=>[...enTete({},[{}],true),'',...BLOC,'','2',...BLOC.slice(1),''].join('\n');
/* Ce que l'on donne à qui prépare les documents. */
const consigne=()=>`Mets ce document au format de la fiche TURÂTH. Recopie seulement ce qu’il contient : n’ajoute rien, ne corrige rien, ne devine rien.

1. En haut, une ligne par renseignement. Ce qui n’est pas dans le document reste vide.
${enTete({},[{}],true).join('\n')}

2. Une ligne vide, puis un bloc par vers, avec une ligne vide entre deux blocs :
- le numéro du vers ;
- son temps, si le document en a un, écrit ainsi : ${heure(1200)} --> ${heure(6400)} ;
- le vers en arabe, lettre pour lettre, avec ses voyelles, et une étoile (*) entre ses deux moitiés ;
- sa phonétique ;
- sa traduction en français ;
- sa traduction en wolof.

3. Un tiret seul (-) tient la place d’une ligne qui manque avant une autre. N’écris jamais une phonétique ou une traduction qui n’est pas dans le document.
4. Un vers redit garde exactement la même écriture.
5. Un titre de partie s’écrit seul sur sa ligne, après un dièse : # Titre de la partie
6. Une voix est « Kurel » quand un groupe récite, « Rajass » quand c’est une seule personne. S’il y a plusieurs voix, recommence les lignes « Voix », « Source de la voix » et « Accord » pour chacune.
7. Rends tout le texte, du premier au dernier vers, sans résumé ni commentaire.`;

/* ---- Les noms ---- */

/* Un même nom s'écrit de bien des façons : « Ahmadou », « Ahmadu », « Axmadu ». On compare les consonnes des mots, sans les titres d'honneur. */
const HONNEUR=new Set('cheikh cheikhouna cheikhna shaykh sheikh seexunaa seex serigne serign serin sidi sidy seydi seydina seydou sokhna mame el al ad an ar as at az hadj hadji ahj imam baye l de du des la le les et'.split(' '));
const os=m=>nu(m).replace(/(..)un$/,'$1u').replace(/ch|sh|ç/g,'s').replace(/kh|x|q|c(?![hei])/g,'k').replace(/dj/g,'j').replace(/ph/g,'f').replace(/([^aeiou])\1+/g,'$1').replace(/[aeiouywh\s]/g,'');
const ossature=s=>nu(s).split(' ').filter(m=>m&&!HONNEUR.has(m)).map(os).filter(Boolean);
function presque(a,b){
 if(a===b)return 1;
 const n=Math.max(a.length,b.length);if(n<3||Math.abs(a.length-b.length)>1)return 0;
 let p=Array.from({length:b.length+1},(_,j)=>j);
 for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q.push(Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1])));p=q}
 return p[b.length]<2?1-1/n:0
}
/* La part des mots du nom le plus court que l'autre porte aussi : de 0 à 1. */
function semblables(a,b){
 let x=ossature(a),y=ossature(b);if(x.length>y.length)[x,y]=[y,x];
 if(!x.length)return 0;
 const reste=[...y];let somme=0;
 for(const m of x){const n=reste.map(r=>presque(m,r)),k=n.indexOf(Math.max(...n));if(n[k]>0){somme+=n[k];reste.splice(k,1)}}
 return somme/x.length
}
/* Les mots d'un titre ou d'un nom, une fois ôté ce qui change d'une main à l'autre : les petits mots, « II » ou « 02 » pour 2, « ou » pour « u », une lettre doublée, le s du pluriel. */
const ROMAINS={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12},chiffre=m=>/^\d+$/.test(m);
/* Gardé par texte : cinquante sons se comparent à des centaines de titres. */
const retenir=f=>{const m=new Map();return s=>{if(!m.has(s)){if(m.size>9999)m.clear();m.set(s,f(s))}return m.get(s)}};
const mots=retenir(s=>{
 const l=nu(s||'').split(' ').filter(Boolean),dits=l.filter(m=>!HONNEUR.has(m));
 return (dits.length?dits:l).map(m=>ROMAINS[m]?String(ROMAINS[m]):chiffre(m)?String(+m):m.replace(/ou/g,'u').replace(/(\D)\1+/g,'$1').replace(/(...)s$/,'$1'))
}),ossu=retenir(os);
/* Le même mot, à ses voyelles près ; assez : ce qu'il faut des consonnes, 1 pour toutes. */
const voisins=(m,r,assez)=>m===r||ossu(m).length>2&&presque(ossu(m),ossu(r))>=assez;
/* Deux titres : 1 pour le même, .95 quand seules ses voyelles changent. Au-dessous ils se ressemblent, et c'est à la personne de dire. Deux numéros différents en font deux œuvres. */
function titres(a,b){
 const x=mots(a),y=mots(b),n=[x,y].map(l=>l.filter(chiffre).join()),p=[x,y].map(l=>l.map(ossu).join(''));
 if(!x.length||!y.length||n[0]&&n[1]&&n[0]!==n[1])return 0;
 if(x.join('')===y.join(''))return 1;
 if(p[0]===p[1]&&p[0].length>4&&n[0]===n[1])return .95;
 const [court,long]=x.length>y.length?[y,x]:[x,y],communs=assez=>{const reste=[...long];return court.filter(m=>{const k=reste.findIndex(r=>voisins(m,r,assez));return k>=0&&reste.splice(k,1)}).length};
 return Math.max(Math.min(.9,communs(.6)/long.length),communs(2)===court.length?.6:0)
}
/* Deux noms de voix : rien ne dit que ce sont deux voix. « Kourel du quai » et « Groupe du quai » vont ensemble, « Kourel A » et « Kourel B » non. */
const nommes=s=>mots(s).filter(m=>!styleDe(m)),memeNom=(a,b)=>{const [x,y]=[nommes(a),nommes(b)].sort((p,q)=>p.length-q.length);return x.every(m=>y.some(r=>voisins(m,r,1)))};
/* Le nom de cette voix est écrit là. */
const porte=(s,nom)=>{const l=mots(s),n=nommes(nom);return n.length>0&&n.every(m=>l.some(r=>voisins(m,r,1)))};
const SURNOMS={'cheikh-ahmadou-bamba':['Serigne Touba','Khadim Rassoul','Khadimou Rassoul'],'el-hadj-malick-sy':['Maodo'],'cheikh-ibrahim-niass':['Baye Niass','Baye']};
/* Le maître que désigne un nom écrit librement : son identifiant, ou '' quand rien ne le dit sûrement. maitres : [{id, nom, arabe}] */
function maitreDe(s,maitres){
 const dit=nu(s||'');if(!dit)return '';
 for(const m of maitres)if([m.id,m.nom,m.arabe||'',...SURNOMS[m.id]||[]].some(n=>nu(n)===dit))return m.id;
 if(arabe(s)){const sans=t=>nu(t).split(' ').map(m=>m.replace(/^ال/,'')).filter(m=>m!=='شيخ'&&m!=='بن').join(' '),l=maitres.filter(m=>sans(m.arabe||'')&&(sans(m.arabe).startsWith(sans(s))||sans(s).startsWith(sans(m.arabe))));return l.length===1?l[0].id:''}
 const l=maitres.map(m=>[semblables(s,m.nom),m.id]).filter(([n])=>n>=.85).sort((a,b)=>b[0]-a[0]);
 return l.length===1||l.length>1&&l[0][0]>l[1][0]+.1?l[0][1]:''
}
const GENRES=[['wird',/wird|zikr|dhikr|\bdou?a/i],['traite',/trait|prose|livre/i]];
const genreDe=s=>GENRES.find(([,m])=>m.test(s||''))?.[0]||'poeme';

/* ---- En ligne ---- */

const RESERVES=['cache','essai','cheikh','recueil'];      // des adresses de l'onglet Qaṣâ’id : aucune qaṣîda ne les prend
/* Une petite empreinte : elle dit seulement si quelque chose a changé depuis. */
const marque=x=>{let h=2166136261;for(const c of JSON.stringify(x))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h.toString(36)};
/* L'adresse d'une qaṣîda, d'une voix ou d'un recueil : des lettres sans accent, des chiffres et des tirets. Un nom tout en arabe n'en laisse aucune : il en reçoit une, toujours la même.
   prise(adresse) : dit si une autre la porte déjà. */
function adresse(nom,prise=()=>false,debut='qasida'){
 const s=nom.normalize('NFKD').toLowerCase().replace(/\p{M}|[ʿʾʼ’'‘`ʻ]/gu,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,'-').replace(/^-+/,'').slice(0,54).replace(/-+$/,'');
 const a=s.length<2||RESERVES.includes(s)?debut+'-'+marque(nu(nom)):s;let k=1;
 while(prise(k>1?a+'-'+k:a))k++;
 return k>1?a+'-'+k:a
}
/* Le rang dans un recueil : « 3 », « 3/12 », « Partie 3 sur 12 » → {rang, total}. */
function place(s){
 const m=/^\D{0,24}(\d{1,4})(?:\s*(?:\/|sur|de)\s*(\d{1,4}))?\D{0,24}$/.exec(String(s||'').replace(/\s+/g,' ').trim()),rang=+m?.[1],total=+m?.[2];
 return rang>0&&!(total<rang)?{rang,...(total?{total}:{})}:null
}
return {lire,ouvrir,ecrire,modele,consigne,champ,voixDe,styleDe,semblables,titres,memeNom,porte,maitreDe,genreDe,heure,marque,adresse,place}
})();
if(typeof module==='object')module.exports=OeuvresFiche;
