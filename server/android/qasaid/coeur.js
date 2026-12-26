/* Qaṣâ’id des Cheikhs : les règles, sans écran, sans réseau et sans son. Le catalogue et les fiches publiés sont contrôlés champ par champ
   avant d'être crus ; tout ce qui décide (quel vers à cet instant, quel morceau ensuite, quoi télécharger) se calcule ici et s'essaie dans Node.
   Un enregistrement est un seul flux coupé en « morceaux » : l'énoncé d'un vers, une reprise du même vers, ou un passage hors vers (introduction, refrain). */
const QasaidCoeur=(()=>{
'use strict';
const VOIX_MAX=5,STYLES={kurel:{nom:'Kurel',dit:'Groupe',long:'Récitation en groupe'},rajass:{nom:'Rajass',dit:'Solo',long:'Récitation solo'}};
const FOIS=[1,3,5],VITESSES=[.75,.9,1,1.1,1.25];
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const texte=(s,n=240)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(s);
const requis=(s,n)=>texte(s,n)&&!!s.trim();
const libre=(s,n)=>s===undefined||texte(s,n);
const vrai=x=>x===undefined||x===true;
const RESERVES=['cache','essai','cheikh','recueil'];  // des adresses de l'onglet : #qasaid/cache…
const cleQ=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{1,59}$/.test(s)&&!RESERVES.includes(s);
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const liste=(l,min,max)=>Array.isArray(l)&&l.length>=min&&l.length<=max;
const champs=(o,noms)=>!!o&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>noms.includes(k));
const propre=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);  // « constructor » n'est ni un style ni un genre
/* Un objet publié, réduit aux champs que l'on connaît. L'outil qui publie refuse tout champ inconnu ; l'application (souple) le laisse de côté :
   une liste enrichie demain reste lisible par l'application d'aujourd'hui. Rien de ce qui n'est pas connu n'est gardé. */
function connu(o,noms,souple){
 if(!o||typeof o!=='object'||Object.getPrototypeOf(o)!==Object.prototype)return null;
 const k=Object.keys(o);if(k.every(x=>noms.includes(x)))return o;
 return souple?Object.fromEntries(k.filter(x=>noms.includes(x)).map(x=>[x,o[x]])):null
}
/* Ce que cette application sait lire. Un catalogue, un recueil ou une qaṣîda qui demande davantage (« niveau ») attend une application plus récente,
   sans que rien de ce qui est gardé ne s'efface. */
const NIVEAU=1,niveau=x=>x===undefined||entier(x,1,99);
const depot=s=>typeof s==='string'&&/^turath-qasaid-audio(-([2-9]|[1-9]\d))?$/.test(s);  // le premier dépôt de voix, puis -2 à -99
/* Un nom de fichier porte l'empreinte de ce qu'il contient : un ancien catalogue ne peut pas être mêlé à un nouveau fichier. */
const fichier=(s,debut,fin,sha)=>typeof s==='string'&&s===`${debut}-${sha}.${fin}`;

/* ---- Le catalogue public ---- */
const QASAID_MAX=12000,RECUEILS_MAX=2000;
/* Un recueil réunit les parties d'une œuvre longue (« suite ») ou les poèmes d'un même livre (« poemes ») : seuls les mots changent. */
const GENRES={suite:{un:'partie',des:'parties',rang:'Partie',avant:'Partie précédente',apres:'Partie suivante'},poemes:{un:'poème',des:'poèmes',rang:'Poème',avant:'Poème précédent',apres:'Poème suivant'}};
const CHAMPS_Q=['id','maitre','voie','titre','arabe','aussi','vers','une','exemple','recueil','rang','niveau','fiche','voix'],CHAMPS_V=['id','nom','style','origine','duree','octets'];
const CHAMPS_R=['id','titre','arabe','aussi','genre','total','niveau'];
function voixCourte(v){return champs(v,CHAMPS_V)&&cleQ(v.id)&&requis(v.nom,80)&&propre(STYLES,v.style)&&libre(v.origine,80)&&entier(v.duree,1000,6*36e5)&&entier(v.octets,100,1e8)}
/* L'ordre des titres, comme dans un index : sans égard aux accents, aux majuscules ni aux signes, et « 2 » avant « 10 ». Calculé une fois par catalogue. */
const ORDRE=new WeakMap,ordre=x=>ORDRE.get(x)??0,DANS=new WeakMap,recueilDe=q=>q&&DANS.get(q)||null;
/* Les signes des translittérations (ʿ, ʾ…) y passeraient pour des lettres, après le z : le titre se compare sans eux. */
const nu=s=>s.replace(/[ʿʾʼʻˁˀ`´]/g,''),alpha=typeof Intl==='object'?new Intl.Collator('fr',{sensitivity:'base',numeric:true,ignorePunctuation:true}).compare:(a,b)=>a<b?-1:a>b?1:0;
/* Une ligne du catalogue telle qu'on la croit, ou null ; 0 quand elle attend une application plus récente. */
function ligne(o,souple){
 let q=connu(o,CHAMPS_Q,souple);
 if(!q||!cleQ(q.id)||!niveau(q.niveau)||!souple&&q.niveau>NIVEAU)return null;
 if(q.niveau>NIVEAU)return 0;
 if(!requis(q.maitre,80)||!libre(q.voie,60)||!requis(q.titre,120)||!libre(q.arabe,200)||!libre(q.aussi,120)||!entier(q.vers,1,3000)||!vrai(q.une)||!vrai(q.exemple))return null;
 const f=connu(q.fiche,['fichier','octets','sha256'],souple);
 if(!f||!hex(f.sha256,64)||!entier(f.octets,50,4e6)||!fichier(f.fichier,'qasaid/'+q.id,'json',f.sha256.slice(0,8))||!liste(q.voix,1,VOIX_MAX))return null;
 const voix=q.voix.map(v=>connu(v,CHAMPS_V,souple));
 if(!voix.every(v=>v&&voixCourte(v))||new Set(voix.map(v=>v.id)).size!==voix.length)return null;
 if((q.recueil!==undefined||q.rang!==undefined)&&(!cleQ(q.recueil)||!entier(q.rang,1,9999)))return null;
 if(f!==q.fiche||voix.some((v,i)=>v!==q.voix[i]))q={...q,fiche:f,voix};
 return q
}
/* Rend {du, l, par, recueils, cachees, attend}, ou null.
   Un recueil réunit des qaṣâ’id qui se suivent : les parties d'une œuvre longue (« suite ») ou les poèmes d'un recueil (« poemes »), chacune à son rang ;
   « total » dit combien l'œuvre en compte, quand toutes ne sont pas encore publiées.
   Sans « souple » (l'outil qui publie, les contrôles), la moindre surprise refuse tout. Avec (l'application), un catalogue mal formé est refusé en entier
   et l'application garde celui qu'elle connaît ; mais une ligne qu'elle ne sait pas lire est seulement laissée de côté : « cachees » retient son nom,
   pour que ses sons restent sur l'appareil, et « attend » dit qu'une application plus récente en lirait davantage. {du, trop:true} : tout le catalogue l'attend. */
function catalogue(c,souple){
 const t=connu(c,['v','du','niveau','recueils','qasaid'],souple);
 if(!t||t.v!==1||typeof t.du!=='string'||!/^\d{4}-\d\d-\d\d(\.\d\d)?$/.test(t.du)||!niveau(t.niveau)||!souple&&t.niveau>NIVEAU)return null;
 if(t.niveau>NIVEAU)return{du:t.du,trop:true};
 if(!liste(t.qasaid,0,QASAID_MAX)||!liste(t.recueils??[],0,RECUEILS_MAX))return null;
 const par=new Map,recueils=new Map,cachees=new Set;let attend=false;
 for(const o of t.recueils??[]){
  const r=connu(o,CHAMPS_R,souple);
  const bon=r&&cleQ(r.id)&&!recueils.has(r.id)&&niveau(r.niveau)&&!(r.niveau>NIVEAU)&&requis(r.titre,120)&&libre(r.arabe,200)&&libre(r.aussi,120)
   &&(r.genre===undefined||(souple?typeof r.genre==='string':propre(GENRES,r.genre)))&&(r.total===undefined||entier(r.total,1,9999));
  if(!bon){if(!souple)return null;if(r&&niveau(r.niveau)&&r.niveau>NIVEAU)attend=true;continue}
  recueils.set(r.id,{id:r.id,titre:r.titre,arabe:r.arabe,aussi:r.aussi,genre:propre(GENRES,r.genre)?r.genre:'suite',total:r.total,l:[]})  // un genre inconnu se lit comme une suite
 }
 for(const o of t.qasaid){
  const q=ligne(o,souple),r=q&&q.recueil!==undefined?recueils.get(q.recueil):null;
  if(!q||par.has(q.id)||q.recueil!==undefined&&!r){
   if(!souple)return null;
   if(q===0)attend=true;
   const id=o&&typeof o==='object'?o.id:undefined;if(cleQ(id)&&!par.has(id))cachees.add(id);
   continue
  }
  if(r){r.l.push(q);DANS.set(q,r)}
  par.set(q.id,q);cachees.delete(q.id)
 }
 for(const r of [...recueils.values()]){
  // Un recueil annoncé a au moins une qaṣîda, chaque rang n'y sert qu'une fois, il est d'un seul maître, et un recueil d'essai ne se mêle pas aux vrais.
  r.l.sort((a,b)=>a.rang-b.rang);
  const un=r.l[0],mal=(q,i)=>i&&q.rang===r.l[i-1].rang||!q.exemple!==!un.exemple||q.maitre!==un.maitre;
  if(!souple){if(!un||r.l.some(mal)||r.total<r.l.at(-1).rang)return null}
  else{
   const l=r.l.filter((q,i)=>!mal(q,i)),bons=new Set(l);
   for(const q of r.l)if(!bons.has(q)){par.delete(q.id);cachees.add(q.id)}
   r.l=l;if(!l.length){recueils.delete(r.id);continue}
   if(r.total<l.at(-1).rang)r.total=undefined
  }
  r.exemple=!!r.l[0].exemple
 }
 [...par.values(),...recueils.values()].map(x=>[nu(x.titre),x]).sort(([a,x],[b,y])=>alpha(a,b)||(x.id<y.id?-1:1)).forEach(([,x],i)=>ORDRE.set(x,i));
 return{du:t.du,l:[...par.values()].sort((a,b)=>ordre(a)-ordre(b)),par,recueils,cachees,attend}
}
/* La place d'une qaṣîda du catalogue dans son recueil : {r, i (à partir de 0), n, rang (celui que donne la publication), avant, apres, manque}, ou null.
   manque : le rang qui devrait suivre, quand il n'est pas (encore) publié ; 0 si rien ne manque. */
function rangDans(q){
 const r=recueilDe(q);if(!r)return null;
 const i=r.l.indexOf(q),apres=r.l[i+1]||null,k=q.rang+1;return i<0?null:{r,i,n:r.l.length,rang:q.rang,avant:r.l[i-1]||null,apres,manque:(apres?apres.rang!==k:r.total>=k)?k:0}
}
/* Le nom d'une voisine : « Partie suivante » quand elle suit vraiment ; sinon son rang (« Partie 5 »), pour qu'une partie qui manque ne passe pas inaperçue. */
const nomVoisine=(x,sens)=>{const g=GENRES[x.r.genre],q=sens<0?x.avant:x.apres;return q.rang===x.rang+sens?sens<0?g.avant:g.apres:`${g.rang} ${q.rang}`};

/* ---- Une qaṣîda publiée : son texte, sa source, ses voix ---- */
const CHAMPS_F=['schema','id','maitre','voie','titre','arabe','aussi','source','relecteur','exemple','parties','vers','voix'];
const CHAMPS_VF=[...CHAMPS_V,'source','accord','depot','fichier','sha256','tete','reperes','morceaux','onde'];
function voixEntiere(v,id,n){
 if(!champs(v,CHAMPS_VF)||!voixCourte(Object.fromEntries(CHAMPS_V.filter(k=>k in v).map(k=>[k,v[k]]))))return false;
 // Chaque voix garde sa source et l'accord donné : sans eux, elle ne se publie pas et ne se lit pas.
 if(!requis(v.source,600)||!requis(v.accord,600)||!depot(v.depot)||!hex(v.sha256,64)||!fichier(v.fichier,`voix/${id}-${v.id}`,'weba',v.sha256.slice(0,8)))return false;
 if(!texte(v.tete,2000)||!/^[A-Za-z0-9+/]{100,}={0,2}$/.test(v.tete)||!texte(v.onde,256)||!/^[A-Za-z0-9+/]{256}$/.test(v.onde))return false;
 const r=v.reperes,m=v.morceaux;
 if(!liste(r,1,30000)||!r.every((x,i)=>liste(x,3,3)&&entier(x[0],i?r[i-1][0]+1:0,v.duree-1)&&entier(x[1],-1,n-1)&&entier(x[2],0,x[1]<0?0:2)))return false;
 if(!liste(m,1,30000)||!m.every((x,i)=>liste(x,5,5)&&entier(x[0],i?m[i-1][0]+20:0,i?v.duree-1:0)&&x[0]%20===0&&entier(x[1],20,1e7)&&hex(x[2],32)&&entier(x[3],-1,n-1)&&entier(x[4],0,x[3]<0?0:1)))return false;
 if(m.some((x,i)=>x[3]>=0&&!x[4]&&(!i||m[i-1][3]!==x[3])))return false;  // une reprise suit toujours son vers
 return m.some(x=>x[4]===1)&&octetsDe(v.tete)+m.reduce((s,x)=>s+x[1],0)<=v.octets
}
const octetsDe=b64=>b64.length/4*3-(b64.endsWith('==')?2:b64.endsWith('=')?1:0);
/* Rend la fiche si elle est entière et si elle va avec son annonce au catalogue ; sinon null. */
function fiche(o,q,souple){
 let f=connu(o,CHAMPS_F,souple);
 if(!f||f.schema!=='turath-qasida-1'||!cleQ(f.id)||!requis(f.maitre,80)||!libre(f.voie,60)||!requis(f.titre,120)||!libre(f.arabe,200)||!libre(f.aussi,120)||!libre(f.relecteur,200)||!vrai(f.exemple))return null;
 const source=connu(f.source,['texte','traduction','droits'],souple);
 if(!source||!requis(source.texte,1000)||!libre(source.traduction,1000)||!libre(source.droits,1000))return null;
 if(!liste(f.vers,1,3000)||!f.vers.every(v=>liste(v,2,5)&&v.every(s=>texte(s,2400))&&!!v[0].trim()))return null;
 const n=f.vers.length;
 if(!liste(f.parties??[],0,n)||!(f.parties??[]).every((p,i,l)=>liste(p,2,2)&&entier(p[0],i?l[i-1][0]+1:0,n-1)&&requis(p[1],200)))return null;
 if(!liste(f.voix,1,VOIX_MAX))return null;
 const voix=f.voix.map(v=>connu(v,CHAMPS_VF,souple));
 if(!voix.every(v=>v&&voixEntiere(v,f.id,n))||new Set(voix.map(v=>v.id)).size!==voix.length)return null;
 if(q&&(q.id!==f.id||q.vers!==n||!q.exemple!==!f.exemple||q.voix.length!==voix.length||q.voix.some((v,i)=>v.id!==voix[i].id||v.style!==voix[i].style||v.octets!==voix[i].octets)))return null;
 if(source!==f.source||voix.some((v,i)=>v!==f.voix[i]))f={...f,source,voix};
 return f
}
/* Ce que l'on garde d'une fiche pour savoir, sans la relire, ce qui est sur l'appareil : ses voix, les empreintes et les poids de leurs morceaux.
   g : {sha, f}, comme la réserve range une fiche. */
const rayon=g=>({r:1,id:g.f.id,sha:g.sha||'',titre:g.f.titre,exemple:g.f.exemple===true,voix:g.f.voix.map(v=>({id:v.id,nom:v.nom,style:v.style,fichier:v.fichier,cles:v.morceaux.map(m=>m[2]).join(''),poids:v.morceaux.map(m=>m[1])}))});
const rayonLu=r=>!!r&&r.r===1&&cleQ(r.id)&&typeof r.titre==='string'&&Array.isArray(r.voix)&&r.voix.every(v=>v&&cleQ(v.id)&&typeof v.nom==='string'&&typeof v.fichier==='string'&&propre(STYLES,v.style)&&typeof v.cles==='string'&&Array.isArray(v.poids)&&v.poids.every(o=>entier(o,0,1e8))&&v.cles.length===32*v.poids.length);
const clesRayon=v=>v.poids.map((_,i)=>v.cles.slice(32*i,32*i+32));
/* L'état d'une voix d'après son résumé : comme etat(), sans déplier la fiche. */
function etatRayon(v,gardes){
 let n=0,octets=0,poids=0;const total=v.poids.length;
 for(let i=0;i<total;i++){poids+=v.poids[i];if(gardes.has(v.cles.slice(32*i,32*i+32))){n++;octets+=v.poids[i]}}
 return{etat:n===total?'prete':n?'partielle':'absente',n,total,octets,poids,pour:n===total?100:Math.min(99,Math.floor(100*octets/poids))}
}

/* ---- Une voix prête à être lue ---- */
const DEPLIEES=new WeakMap;
function deplier(v){
 if(DEPLIEES.has(v))return DEPLIEES.get(v);
 let place=octetsDe(v.tete);
 const m=v.morceaux.map(([debut,octets,cle,vers,genre],i,l)=>{const x={i,debut,fin:i+1<l.length?l[i+1][0]:v.duree,octets,cle,vers,reprise:vers>=0&&!genre,a:place,b:place+octets,moities:[]};place+=octets;return x});
 for(const [ms,,marque] of v.reperes)if(marque===2){const x=m[dernier(m,ms)];if(x)x.moities.push(ms)}
 const premiers=new Map;for(const x of m)if(x.vers>=0&&!x.reprise&&!premiers.has(x.vers))premiers.set(x.vers,x.i);
 const o={v,id:v.id,nom:v.nom,style:v.style,duree:v.duree,poids:m.reduce((s,x)=>s+x.octets,0),m,premiers,reprises:m.some(x=>x.reprise)};
 DEPLIEES.set(v,o);return o
}
/* Recherche par moitiés : le dernier élément commencé à cet instant, ou -1. */
function dernier(l,ms,lire=x=>x.debut){let a=0,b=l.length;while(a<b){const k=(a+b)>>1;if(lire(l[k])<=ms)a=k+1;else b=k}return a-1}
const morceauA=(d,ms)=>Math.max(0,dernier(d.m,ms));
/* Le vers, sa moitié et sa marque à un instant donné, d'après les repères ; vers -1 avant le premier vers et pendant un refrain. */
function versA(v,ms){const i=dernier(v.reperes,ms,r=>r[0]);if(i<0)return{vers:-1,moitie:1};const[,vers,marque]=v.reperes[i];return{vers,moitie:marque===2?2:1}}
/* Dans un morceau déjà connu : le vers est mis en valeur dès le début du morceau, un souffle avant la voix. */
const moitieA=(x,ms)=>x.moities.length&&x.moities[dernier(x.moities,ms,t=>t)]!==undefined?2:1;
/* L'énoncé d'un vers et les reprises qui le suivent forment un passage. */
function passage(d,i){
 const v=d.m[i].vers;let a=i,b=i;
 while(a>0&&d.m[a].reprise&&d.m[a-1].vers===v)a--;
 while(b+1<d.m.length&&d.m[b+1].reprise&&d.m[b+1].vers===v)b++;
 return[a,b]
}
/* Où commence un vers dans cette voix. Une voix peut ne pas le réciter : on prend alors le premier vers récité qui le suit, sinon le dernier.
   « pres » : quand un vers est dit à plusieurs endroits, celui qui vient à partir de ce morceau. */
function depart(d,vers,pres=0){
 for(const x of d.m)if(x.i>=pres&&x.vers===vers&&!x.reprise)return x.i;
 if(d.premiers.has(vers))return d.premiers.get(vers);
 const l=[...d.premiers.keys()].sort((a,b)=>a-b),v=l.find(k=>k>vers)??l.at(-1);
 return d.premiers.get(v)
}
/* Une autre voix, au même vers. */
function changer(d,i,autre){
 const x=d?.m[i];
 if(!x)return{i:0,vers:autre.m[0].vers,debut:autre.m[0].debut};
 const vers=x.vers>=0?x.vers:d.m.slice(i).find(y=>y.vers>=0)?.vers??d.m.findLast(y=>y.vers>=0).vers;
 if(x.vers<0&&!d.m.slice(0,i).some(y=>y.vers>=0))return{i:0,vers:autre.m[0].vers,debut:autre.m[0].debut};  // encore dans l'introduction
 const j=depart(autre,vers);return{i:j,vers:autre.m[j].vers,debut:autre.m[j].debut}
}
/* La voix w d'une qaṣîda, retrouvée parmi celles (l) de sa voisine dans un recueil : par le nom que l'on voit à l'écran d'abord, puis par son identifiant. */
const memeVoix=(l,w)=>l.find(v=>v.nom===w.nom&&v.style===w.style)||l.find(v=>v.nom===w.nom)||l.find(v=>v.id===w.id&&v.style===w.style);
/* Le morceau d'après. ici : {i, tour} ; regles : {fois: chaque vers dit n fois, boucle: {x, y, fois} d'un morceau à un autre, sans: sauter les reprises}.
   Rend {i, tour}, avec fini:true quand une boucle vient de se terminer, ou null à la fin. */
function suivant(d,ici,regles={}){
 const n=d.m.length,joue=k=>!(regles.sans&&d.m[k].reprise),tour=ici.tour||1;
 let k=ici.i+1;while(k<n&&!joue(k))k++;
 const B=regles.boucle;
 if(B&&ici.i>=B.x&&ici.i<=B.y){
  if(k<=B.y&&k<n)return{i:k,tour};
  if(tour<B.fois)return{i:B.x,tour:tour+1};
  return k<n?{i:k,tour:1,fini:true}:null
 }
 if(regles.fois>1&&d.m[ici.i].vers>=0){
  const[a,b]=passage(d,ici.i);
  if(k<=b&&k<n)return{i:k,tour};
  if(tour<regles.fois)return{i:a,tour:tour+1}
 }
 return k<n?{i:k,tour:1}:null
}
/* La boucle du vers a au vers b, au plus près du morceau écouté ; null si l'un d'eux n'est pas récité dans cet ordre. */
function boucle(d,a,b,fois,pres=0){
 if(!(b>=a)||!d.premiers.has(a)||!d.premiers.has(b))return null;
 const x=passage(d,Math.min(pres,d.m.length-1))[0],debuts=d.m.filter(m=>m.vers===a&&!m.reprise).map(m=>m.i);
 for(const i of [...debuts.filter(i=>i>=x),...debuts].slice(0,debuts.length*2)){
  const j=d.m.find(m=>m.i>=i&&m.vers===b&&!m.reprise)?.i;
  if(j!==undefined)return{x:i,y:passage(d,j)[1],fois,a,b}
 }
 return null
}
/* Le début du vers précédent ou suivant, tel que la voix les enchaîne. */
function voisin(d,i,sens){
 const[a,b]=passage(d,i);
 if(sens>0){for(let k=b+1;k<d.m.length;k++)if(d.m[k].vers>=0&&!d.m[k].reprise)return k;return -1}
 for(let k=a-1;k>=0;k--)if(d.m[k].vers>=0&&!d.m[k].reprise)return k;
 return -1
}

/* ---- Ce qui est gardé sur l'appareil ---- */
/* gardes : l'ensemble des empreintes présentes. */
function etat(d,gardes,enCours=false){
 let n=0,octets=0;for(const x of d.m)if(gardes.has(x.cle)){n++;octets+=x.octets}
 return{etat:n===d.m.length?'prete':enCours?'en-cours':n?'partielle':'absente',n,total:d.m.length,octets,poids:d.poids,pour:n===d.m.length?100:Math.min(99,Math.floor(100*octets/d.poids))}
}
/* Un vers est gardé quand son énoncé et ses reprises le sont, au premier endroit où il est dit. */
function versGarde(d,vers,gardes){
 const i=d.premiers.get(vers);if(i===undefined)return true;
 const[a,b]=passage(d,i);for(let k=a;k<=b;k++)if(!gardes.has(d.m[k].cle))return false;
 return true
}
/* Ce qui manque, en demandes d'octets qui se suivent : peu de demandes, et rien de ce qui est déjà là. */
function lots(d,gardes,max=393216){
 const l=[];let c=null;
 for(const x of d.m){
  if(gardes.has(x.cle)){c=null;continue}
  if(!c||x.b-c.a>max)l.push(c={a:x.a,b:x.b,m:[x]});else{c.b=x.b;c.m.push(x)}
 }
 return l
}
/* Ce qu'il est utile de préparer d'avance : la fin du vers écouté, puis les deux vers suivants. */
function preparer(d,i,vers=2){
 const l=[];let k=passage(d,i)[1];
 for(let j=i+1;j<=k;j++)l.push(j);
 for(let n=0;n<vers&&k+1<d.m.length;){k++;l.push(k);if(d.m[k].vers>=0&&!(d.m[k+1]?.reprise))n++}
 return l
}

/* ---- Chercher et filtrer ---- */
const plier=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـʿʾʼʻˁˀ‘’'`´]/gu,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/œ/g,'oe').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* Le même titre s'écrit de bien des façons (un « j » se lit aussi « dj » ou « di », un « q » aussi « kh ») : on compare alors les seules consonnes, par familles de sons. */
const sons=s=>plier(s).replace(/[^a-z ]/g,'').replace(/d[iy]?(?=[iy]?a)j?|dj/g,m=>m==='d'?'d':'j').replace(/dh/g,'z').replace(/(sh|ch|th|c(?=[ei]))/g,'s').replace(/(kh|gh|q|c|x)/g,'k').replace(/ph/g,'f').replace(/[aeiouyhw ]/g,'').replace(/(.)\1+/g,'$1');
/* Ce que l'on tape, et ce où on le cherche, se plient une seule fois : avec des milliers de titres, une lettre de plus ne coûte qu'une comparaison par ligne. */
const demande=mots=>{const q=plier(mots);return q?{mots:q.split(' '),serre:q.replace(/ /g,''),k:sons(mots)}:null};
const pli=(ou,dits=[])=>{const dit=plier([...ou,...dits].join(' '));return{dit,serre:dit.replace(/ /g,''),sons:[...ou.map(sons),...dits.map(sonsDe)]}};
/* Le nom d'un maître ou d'une voix revient dans des centaines de lignes : ses sons ne se calculent qu'une fois. */
const SONS=new Map,sonsDe=s=>{let k=SONS.get(s);if(k===undefined){if(SONS.size>5000)SONS.clear();SONS.set(s,k=sons(s))}return k};
const repond=(d,c)=>!d||d.mots.every(m=>c.dit.includes(m))||c.serre.includes(d.serre)||d.k.length>=3&&c.sons.some(s=>s.includes(d.k));
const trouve=(mots,...ou)=>{const d=demande(mots);return !d||repond(d,pli(ou))};
const CLES=new WeakMap,PROPRES=new WeakMap,noms=x=>[x.titre,x.arabe||'',x.aussi||''];
function cles(q,n){
 let c=CLES.get(q);
 if(!c||c.n!==n){const r=recueilDe(q);CLES.set(q,c={n,...pli(noms(q),[...(r?noms(r):[]),n,q.voie||'',...q.voix.map(v=>v.nom)])})}
 return c
}
const propres=x=>{let c=PROPRES.get(x);if(!c)PROPRES.set(x,c=pli(noms(x)));return c};  // ses titres seuls, sans le maître ni les voix
/* Préparer d'avance, par petits lots, ce que la recherche lira : la première lettre tapée n'attend pas. Rend le rang où reprendre, ou -1 quand tout est prêt. */
function indexer(l,nom=q=>q.maitre,de=0,n=200){const fin=Math.min(l.length,de+n);for(let i=de;i<fin;i++)cles(l[i],nom(l[i]));return fin<l.length?fin:-1}
/* o : {maitre, style ('tous', 'kurel', 'rajass'), mots, gardees (fonction qui dit si une qaṣîda est écoutable sans Internet), nom (du maître)} */
function filtrer(l,{maitre='',style='tous',mots='',gardees=null,nom=q=>q.maitre}={}){
 const d=demande(mots);
 return l.filter(q=>(!maitre||q.maitre===maitre)&&(style==='tous'||q.voix.some(v=>v.style===style))&&(!gardees||gardees(q))&&(!d||repond(d,cles(q,nom(q)))))  // sans mots, rien à préparer
}
/* Les lignes d'une liste, dans l'ordre des titres, après les mêmes filtres : une par qaṣîda, et une seule pour tout un recueil. Une qaṣîda ne sort de son recueil
   que si les mots cherchés la nomment, elle : chercher le titre du recueil, son maître ou une voix laisse le recueil entier. Quand on ne veut que les siennes
   (gardees : celles que l'on a téléchargées, ou marquées), chacune a sa ligne aussi, à la place de son recueil et dans l'ordre, sauf s'il y est tout entier.
   Rend des {q} (une qaṣîda ; avec r quand elle sort de son recueil) et des {r, l} (un recueil et celles des siennes qui ont passé les filtres, dans leur ordre). */
function lignes(l,o={}){
 const d=demande(o.mots),nom=o.nom||(q=>q.maitre),groupes=new Map,rangs=[],rang=x=>ordre(o.gardees&&x.r||x.q||x.r);
 for(const q of filtrer(l,o)){
  const r=recueilDe(q);
  if(!r){rangs.push({q});continue}
  let g=groupes.get(r);if(!g){g={r,l:[]};groupes.set(r,g);rangs.push(g)}
  g.l.push(q)
 }
 return rangs.flatMap(x=>{
  if(!x.r)return[x];
  x.l.sort((a,b)=>a.rang-b.rang);
  if(o.gardees&&x.l.length<x.r.l.length)return x.l.map(q=>({q,r:x.r}));
  if(!d)return[x];
  const commun=pli(noms(x.r),[nom(x.l[0]),x.l[0].voie||'']);if(repond(d,commun))return[x];
  const reste=d.mots.filter(m=>!commun.dit.includes(m)),nommee=q=>{const c=propres(q);return repond(d,c)||reste.some(m=>c.dit.includes(m))},autres=x.l.filter(q=>!nommee(q));
  return[...x.l.filter(nommee).map(q=>({q,r:x.r})),...(autres.length?[{r:x.r,l:autres}]:[])]
 }).sort((a,b)=>rang(a)-rang(b)||(a.q?.rang||0)-(b.q?.rang||0))
}
const compter=voix=>({voix:voix.length,kurel:voix.filter(v=>v.style==='kurel').length,rajass:voix.filter(v=>v.style==='rajass').length});
const decompte=(voix,lien=' · ')=>{const c=compter(voix);return[[c.kurel,'Kurel'],[c.rajass,'Rajass']].filter(([n])=>n).map(([n,t])=>`${n} ${t}`).join(lien)};

/* ---- Ce que l'on retient : où l'on en est, la voix choisie, les réglages ; jamais les sons ---- */
const neuf=()=>({v:1,q:{},regles:{vitesse:1,fois:1}});
const PLACES_MAX=3000;
function memoire(o){
 const m=neuf();if(!o||o.v!==1||typeof o!=='object')return m;
 let l=[];
 for(const [id,x] of Object.entries(o.q||{})){
  if(!cleQ(id)||!x||typeof x!=='object')continue;
  const y={};
  if(cleQ(x.voix))y.voix=x.voix;
  if(entier(x.vers,0,2999))y.vers=x.vers;
  if(entier(x.loin,0,2999))y.loin=x.loin;
  if(entier(x.quand,0,9e15))y.quand=x.quand;
  if(x.garde===true)y.garde=true;
  if(liste(x.marques,1,3000)){const l=[...new Set(x.marques.filter(n=>entier(n,0,2999)))].sort((a,b)=>a-b);if(l.length)y.marques=l}
  if(Object.keys(y).length)l.push([id,y])
 }
 // Au-delà de ce que l'on retient, ce sont les places les plus anciennes qui partent ; un favori ou un vers marqué, seulement quand il ne reste qu'eux.
 if(l.length>PLACES_MAX){
  const prix=y=>(y.garde||y.marques?1e16:0)+(y.quand||0);
  l=l.map((x,i)=>[x,i]).sort((a,b)=>prix(b[0][1])-prix(a[0][1])||a[1]-b[1]).slice(0,PLACES_MAX).sort((a,b)=>a[1]-b[1]).map(x=>x[0])
 }
 for(const [id,y] of l)m.q[id]=y;
 const r=o.regles||{};
 if(VITESSES.includes(r.vitesse))m.regles.vitesse=r.vitesse;
 if(FOIS.includes(r.fois))m.regles.fois=r.fois;
 for(const k of ['sans','simple','phon','trad','wolof','enchaine'])if(typeof r[k]==='boolean')m.regles[k]=r[k];
 if(entier(r.taille,20,44))m.regles.taille=r.taille;
 return m
}
/* Une sauvegarde rejoint ce qui est là : le plus récent l'emporte pour la place, rien de marqué n'est perdu, et un réglage jamais touché ici reprend celui de la
   sauvegarde ; sauf « simple », qui dépend de l'appareil. */
function reunir(a,b){
 const m=memoire(a),n=memoire(b);
 for(const [id,x] of Object.entries(n.q)){
  const y=m.q[id]||{},recent=(x.quand||0)>(y.quand||0),z={...(recent?y:x),...(recent?x:y)};
  if(x.loin!==undefined||y.loin!==undefined)z.loin=Math.max(x.loin??0,y.loin??0);
  if(x.garde||y.garde)z.garde=true;
  const l=[...new Set([...(x.marques||[]),...(y.marques||[])])].sort((p,q)=>p-q);if(l.length)z.marques=l;
  m.q[id]=z
 }
 const zero=neuf().regles;
 for(const k of ['vitesse','fois','sans','phon','trad','wolof','taille','enchaine'])if(m.regles[k]===zero[k]&&n.regles[k]!==undefined)m.regles[k]=n.regles[k];
 return Object.keys(m.q).length>PLACES_MAX?memoire(m):m
}
const avancee=(vers,n)=>Math.round(100*(vers+1)/n);

/* ---- Dire les choses ---- */
const temps=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600);return (h?h+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0')};
const minutes=ms=>ms<6e4?Math.round(ms/1000)+'\u00a0s':Math.round(ms/6e4)+'\u00a0min';
const mo=o=>o<1e5?Math.max(1,Math.round(o/1e3))+'\u00a0ko':(o<9.95e6?(o/1e6).toFixed(1).replace('.',','):Math.round(o/1e6))+'\u00a0Mo';
return{VOIX_MAX,STYLES,FOIS,VITESSES,GENRES,NIVEAU,PLACES_MAX,catalogue,recueilDe,rangDans,nomVoisine,lignes,indexer,fiche,rayon,rayonLu,clesRayon,etatRayon,deplier,dernier,morceauA,versA,moitieA,passage,depart,changer,memeVoix,suivant,boucle,voisin,etat,versGarde,lots,preparer,plier,sons,trouve,filtrer,compter,decompte,neuf,memoire,reunir,avancee,temps,minutes,mo,octetsDe}
})();
if(typeof module==='object')module.exports=QasaidCoeur;
