// Les règles de Tawfeex sans écran : sujets, rayons, nombres, dates, textes dorés, ordre du fil, brouillons. Essais : tawfeex.test.mjs.

// ---- Sujets et rayons : icône et encre ----
export const SUJETS={'Coran':['coran','emeraude'],'Khassaïdes':['note','bordeaux'],'Soufisme':['etoile','violet'],'Mouridiyya':['chapelet','ocre'],'Tijaniyya':['chapelet','nuit'],
 'Qadiriyya':['chapelet','bordeaux'],'Layènes':['chapelet','canard'],'Dahiras':['cercle','emeraude'],'Livres':['livre','ocre'],'Langues':['lettre','nuit'],'Histoire':['histoire','corail'],
 'Manuscrits':['manuscrit','violet'],'Al-Ghazali':['plume','canard'],'Ibn Arabi':['plume','nuit'],'Études':['page','canard'],'Métiers':['services','corail'],'Famille':['famille','bordeaux'],
 'Entraide':['don','emeraude'],'Voyages':['voyage','canard'],'Autre':['points','ocre']};
export const RAYONS={livres:['Livres','livre','bordeaux'],chapelets:['Chapelets','chapelet','emeraude'],tenues:['Tenues','tenue','nuit'],parfums:['Parfums','parfum','violet'],tapis:['Tapis','tapis','canard'],
 calligraphie:['Calligraphie','lettre','ocre'],audio:['Audio','note','nuit'],artisanat:['Artisanat','panier','corail'],gouts:['Saveurs','theiere','emeraude'],cours:['Cours','plume','canard'],
 services:['Services','services','bordeaux'],divers:['Divers','etiquette','ocre']};
export const ETATS={neuf:'Neuf','comme-neuf':'Comme neuf',bon:'Bon état',use:'Usé'};
export const VILLES=['Dakar','Touba','Thiès','Saint-Louis','Kaolack','Tivaouane','Mbour','Rufisque','Ziguinchor','Diourbel','Louga','Tambacounda','Kolda','Fatick','Matam','Kaffrine','Sédhiou','Kédougou','Paris','Marseille','Milan','Madrid','Bruxelles','New York','Montréal'];
// Une page d'encre : huit couleurs, trois décors. 0 : choisie d'après le sujet.
export const ENCRES=['emeraude','nuit','bordeaux','ocre','violet','canard','corail','ivoire'];
export const DECORS=['etoiles','rosace','cadre'];
const somme=s=>{let x=7;for(const c of String(s))x=(x*31+c.codePointAt(0))>>>0;return x};
export function encre(c){
 if(c.k==='a')return (RAYONS[c.r]||RAYONS.divers)[2];
 if(c.f>0)return ENCRES[(c.f-1)%8];
 return c.s&&SUJETS[c.s]?SUJETS[c.s][1]:ENCRES[somme(c.id||c.t||'')%7];
}
export const decor=c=>c.f>0?DECORS[Math.floor((c.f-1)/8)]:c.k==='q'?'rosace':DECORS[somme(c.id||'')%2];
export const fond=(ton,quel)=>ENCRES.indexOf(ton)+1+8*Math.max(0,DECORS.indexOf(quel));

// ---- Nombres, prix, dates ----
const fin='\u202f';
export function compte(n){
 n=Math.max(0,Math.floor(Number(n)||0));
 if(n<1000)return String(n);
 const [v,u]=n<999500?[n/1000,'k']:[n/1e6,'M'];
 return (v<9.95?v.toFixed(1).replace(/\.0$/,'').replace('.',','):String(Math.round(v)))+fin+u;
}
export const nombre=n=>String(Math.round(Number(n)||0)).replace(/\B(?=(\d{3})+$)/g,fin);
export const francs=n=>nombre(n)+fin+'F'+fin+'CFA';
export const prix=c=>c.dn?'À donner':francs(c.px);
// À l'écran, « : », « ! », « ? » et « ; » restent collés au mot qui précède, comme dans un livre.
export const typo=t=>String(t??'').replace(/ (?=[:;!?»])/g,fin).replace(/« /g,'«'+fin);
// Le franc CFA a une parité fixe : 1 euro vaut 655,957 francs.
export const euros=px=>{const e=px/655.957;return e<0.5?'':'≈ '+(e<10?e.toFixed(1).replace(/\.0$/,'').replace('.',','):nombre(e))+fin+'€'};
export const pluriel=(n,mot,mots)=>compte(n)+' '+(n>1?(mots||mot+'s'):mot);
const MOIS=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
export function depuis(s,maintenant=Date.now()){
 const n=Math.floor(maintenant/60000-s/60);
 if(n<1)return 'à l’instant';
 if(n<60)return n+' min';
 if(n<1440)return Math.floor(n/60)+' h';
 const d=new Date(s*1000),a=new Date(maintenant);
 if(n<2880&&(a.getDate()-d.getDate()===1||n<1500))return 'hier';
 if(n<10080)return Math.max(2,Math.round(n/1440))+' j';
 return d.getDate()+' '+MOIS[d.getMonth()]+(d.getFullYear()===a.getFullYear()?'':' '+d.getFullYear());
}
export const duree=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
export const octets=n=>n<1e6?Math.max(1,Math.round(n/1000))+fin+'Ko':n<1e9?(n/1e6).toFixed(n<1e7?1:0).replace('.',',')+fin+'Mo':(n/1e9).toFixed(2).replace('.',',')+fin+'Go';

// ---- Textes ---- Un passage entre deux étoiles est doré : « Il sent encore *la menthe*. » Une étoile collée à un chiffre ou à une lettre reste une étoile.
export function dores(texte){
 texte=String(texte||'');
 const morceaux=[];let i=0;
 for(const m of texte.matchAll(/(^|[^\p{L}\p{N}*])\*([^\s*](?:[^*\n]{0,158}[^\s*])?)\*(?![\p{L}\p{N}*])/gu)){
  const debut=m.index+m[1].length;
  if(debut>i)morceaux.push({v:texte.slice(i,debut)});
  morceaux.push({v:m[2],or:true});i=m.index+m[0].length;
 }
 if(i<texte.length)morceaux.push({v:texte.slice(i)});
 return morceaux;
}
export const nu=texte=>dores(texte).map(m=>m.v).join('');
// Dorer les mots choisis, ou celui sous le curseur ; recommencer enlève l'or.
export function dorer(texte,a,b){
 if(a>b)[a,b]=[b,a];
 const lettre=c=>c!==undefined&&/[\p{L}\p{M}\p{N}'’\ud800-\udfff-]/u.test(c);
 while(a<b&&/\s/.test(texte[a]))a++;while(b>a&&/\s/.test(texte[b-1]))b--;
 while(lettre(texte[a-1]))a--;while(lettre(texte[b]))b++;
 if(a===b)return {texte,a,b};
 if(texte[a-1]==='*'&&texte[b]==='*')return {texte:texte.slice(0,a-1)+texte.slice(a,b)+texte.slice(b+1),a:a-1,b:b-1};
 const choix=texte.slice(a,b);
 if(choix.includes('*')){const net=choix.replace(/\*/g,'');return {texte:texte.slice(0,a)+net+texte.slice(b),a,b:a+net.length}}
 if(choix.includes('\n')||choix.length>160)return {texte,a,b};
 return {texte:texte.slice(0,a)+'*'+choix+'*'+texte.slice(b),a:a+1,b:b+1};
}
// Plus le texte est court, plus il est grand.
export const taille=texte=>{const n=Array.from(nu(texte)).length;return n<=34?1:n<=72?2:n<=130?3:n<=230?4:5};
export const arabe=texte=>{const l=String(texte||'').match(/\p{L}/gu)||[];return l.length>0&&l.filter(c=>/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/.test(c)).length>l.length/2};
const INTERROGE=/^(?:qui|que|qu['’]|quoi|quand|quel(?:le)?s?|où|comment|pourquoi|combien|est-ce|peut-on|existe-t-il|y a-t-il|faut-il|dois-je|puis-je|quelqu['’]un|هل|كيف|ما|من|متى|أين|لماذا)(?=[\s'’]|$)/iu;
// La phrase finit par « ? », ou commence comme une question sans autre ponctuation.
export const question=texte=>{const t=String(texte||'').trim();return /[?؟]\s*$/.test(t)||(INTERROGE.test(t)&&t.length>12&&!/[.!…]$/.test(t))};
// Le premier passage devient le titre, le reste le texte : on écrit d'un seul tenant, sans remplir deux cases.
export function partager(texte,max=140){
 const t=String(texte||'').replace(/\r/g,'').trim();
 const ligne=t.indexOf('\n');
 if(ligne>0&&ligne<=max)return {t:t.slice(0,ligne).trim(),x:t.slice(ligne+1).trim()};
 if(t.length<=max)return {t,x:''};
 const tete=t.slice(0,max+1),m=[...tete.matchAll(/[.!?؟…](?=\s)/g)].map(x=>x.index+1).filter(i=>i>=12).pop();
 if(m)return {t:t.slice(0,m).trim(),x:t.slice(m).trim()};
 return {t:'',x:t};
}
export const uni=(t,x)=>t&&x?t+(/[.!?؟…]$/.test(t)&&!x.includes('\n')&&(t+x).length>140?' ':'\n')+x:t||x||'';
// ---- Partager ---- L'adresse d'une publication tient en 22 signes : elle reste entière dans un message.
export const adresse=id=>btoa(String.fromCharCode(...String(id).replace(/-/g,'').match(/../g).map(x=>parseInt(x,16)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function lireAdresse(s){
 s=String(s||'');
 if(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s))return s.toLowerCase();
 if(!/^[\w-]{21}[AQgw]$/.test(s))return '';
 const x=Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'=='),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
 return [x.slice(0,8),x.slice(8,12),x.slice(12,16),x.slice(16,20),x.slice(20)].join('-');
}
// Le message proposé : la publication en quelques mots, ce que c'est, puis son adresse.
export function invitation(c,base){
 const bref=(s,n)=>{s=nu(s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s};
 const titre=bref(c.t,140),dit=[titre,c.k!=='a'&&titre.length<90?bref(c.x,titre?120:180):''].filter(Boolean).join('\n'),de=c.nom?' de '+c.nom:'';
 const quoi=c.k==='q'?'Une question'+de+' sur Tawfeex. Tu as la réponse ?':c.k==='a'?[c.dn?'À donner':francs(c.px),c.v].filter(Boolean).join(' · ')+'\nÀ voir au Marché de Tawfeex :':(c.m||[]).some(f=>f.t==='v')?'À écouter sur Tawfeex :':'À lire sur Tawfeex :';
 return {texte:[dit,quoi].filter(Boolean).join('\n\n'),lien:base+'?'+adresse(c.id)};
}
export const prenom=nom=>String(nom||'').trim().split(/\s+/)[0]||'';
export const recherche=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670ʾʿ‘’'`]/g,'').toLowerCase().trim();

// ---- L'ordre d'une page du fil ----
// Ce que le serveur classe reste en gros dans son ordre. Une publication déjà lue descend, un sujet choisi monte un peu ; jamais deux annonces de suite, ni deux fois le même auteur quand on peut l'éviter.
export function meler(posts,{vus=[],sujets=[],dernier=null}={}){
 const lus=new Set(vus),choisis=new Set(sujets);
 const reste=posts.map((c,i)=>({c,n:c.ep?-1000+i:i+(lus.has(court(c.id))?7:0)-(choisis.has(c.s)?3:0)})).sort((a,b)=>a.n-b.n).map(x=>x.c),sortie=[];
 while(reste.length){
  const p=sortie.at(-1)||dernier;
  let i=reste[0].ep?0:reste.findIndex(c=>!p||(c.a!==p.a&&!(c.k==='a'&&p.k==='a')));
  if(i<0)i=reste.findIndex(c=>!(c.k==='a'&&p.k==='a'));
  sortie.push(...reste.splice(Math.max(0,i),1));
 }
 return sortie;
}
export const court=id=>String(id||'').slice(0,8);
// Le cahier du jour : vingt pages variées, pas plus. Ce qui a une image, une voix ou un texte court d'abord ; les annonces, une sur six au plus.
export function cahier(posts,{vus=[],n=20}={}){
 const lus=new Set(vus),pris=new Set(),sans=[],note=c=>(c.m?3:0)+(c.k==='p'?2:0)+(c.k==='q'&&c.mr?2:0)+(taille(c.t||c.x)<=3?1:0)-(lus.has(court(c.id))?6:0);
 for(const c of posts)if(!pris.has(c.id)){pris.add(c.id);sans.push(c)}
 let annonces=0;
 const tri=sans.map((c,i)=>({c,v:note(c)-i/8})).sort((a,b)=>b.v-a.v).map(x=>x.c).filter(c=>c.k!=='a'||++annonces<=Math.ceil(n/6)).slice(0,n);
 return meler(tri);
}
// Les entrées du haut du fil : les sujets choisis, puis ceux dont on parle, puis les autres.
export function portes(themes=[],choisis=[]){
 const noms=[...choisis,...themes.map(x=>x.s),...Object.keys(SUJETS)].filter(s=>typeof s==='string'&&s&&s!=='Autre');
 return [...new Set(noms)].slice(0,14).map(s=>({s,icone:(SUJETS[s]||['page'])[0],ton:(SUJETS[s]||[0,ENCRES[somme(s)%7]])[1]}));
}

// ---- Ce qui reste sur l'appareil ----
export function memoire(store){
 const lire=(k,sinon)=>{try{const v=JSON.parse(store.get(k)||'null');return v===null?sinon:v}catch{return sinon}},liste=k=>{const v=lire(k,[]);return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]};
 const poser=(k,v)=>store.set(k,v===null?null:JSON.stringify(v));
 const V='turath.cercle.vus',S='turath.cercle.sujets',Q='turath.cercle.recherches',B='turath.cercle.brouillon',A='turath.cercle.accueil',R='turath.cercle.reglages';
 return {
  vus:()=>liste(V),voir(id){const k=court(id),v=liste(V);if(v[0]!==k)poser(V,[k,...v.filter(x=>x!==k)].slice(0,400))},
  sujets:()=>liste(S).filter(s=>s.length<=60).slice(0,12),choisir:s=>poser(S,s.slice(0,12)),
  recherches:()=>liste(Q).slice(0,8),chercher(q){q=String(q).trim().slice(0,100);if(q)poser(Q,[q,...liste(Q).filter(x=>recherche(x)!==recherche(q))].slice(0,8))},oublier:q=>poser(Q,q?liste(Q).filter(x=>x!==q):null),
  brouillon(qui){const b=lire(B,null);return b&&b.qui===qui&&typeof b.texte==='string'?b:null},
  garder(qui,b){poser(B,b&&(String(b.texte||'').trim()||b.px)?{...b,qui,le:Date.now()}:null)},
  // qui vaut null quand la session attend le réseau : la dernière page reçue ici est la sienne.
  accueil(qui){const a=lire(A,null);return a&&(qui===null||a.qui===qui)&&Date.now()-a.le<5*864e5&&Array.isArray(a.v?.posts)?a.v:null},
  poserAccueil(qui,v){try{const s=JSON.stringify({qui,le:Date.now(),v});if(s.length<260000)store.set(A,s)}catch{}},
  reglages(){const r=lire(R,{});return {theme:['clair','nuit'].includes(r.theme)?r.theme:'auto',texte:[0,1,2,3].includes(r.texte)?r.texte:0,eco:r.eco===true,ville:typeof r.ville==='string'?r.ville.slice(0,100):''}},
  regler(r){poser(R,{...this.reglages(),...r})},
  // À la déconnexion, tout ce qui parle de la personne part. L'apparence reste.
  vider(){for(const k of [V,S,Q,B,A])store.set(k,null);poser(R,{...this.reglages(),ville:''})}
 };
}

// ---- L'activité, en phrases ----
export function avis(x){
 const nom=x.nom||'Un membre',autres=n=>n>1?nom+' et '+pluriel(n-1,'autre'):nom,de={q:'ta question',a:'ton annonce'}[x.k]||'ta publication';
 switch(x.o){
  case 'aime':return {icone:'coeur',ton:'bordeaux',titre:autres(x.n||1),texte:(x.n>1?'aiment ':'aime ')+de};
  case 'reponse':return {icone:'repondre',ton:'emeraude',titre:nom,texte:x.k==='q'?'a répondu à ta question':'a commenté '+de,plus:x.n>1?pluriel(x.n,'réponse')+' en tout':''};
  case 'replique':return {icone:'repondre',ton:'canard',titre:nom,texte:'a réagi à une réponse que tu suis'};
  case 'utile':return {icone:'etoile',ton:'ocre',titre:autres(x.n||1),texte:(x.n>1?'trouvent':'trouve')+' ta réponse utile'};
  case 'choisie':return {icone:'coche',ton:'ocre',titre:nom,texte:'a retenu ta réponse',or:true};
  case 'suivi':return {icone:'suivre',ton:'violet',titre:autres(x.n||1),texte:x.n>1?'te suivent':'te suit'};
  case 'demande':return {icone:'question',ton:'nuit',titre:nom,texte:'te demande de répondre'};
  case 'commande':{
   const t={requested:x.achat?'Ta demande est envoyée':'souhaite réserver',accepted:x.achat?'a accepté ta réservation':'Réservation acceptée',delivered:x.achat?'a déclaré la remise. As-tu bien reçu ?':'Remise déclarée',completed:x.achat?'Remise confirmée. Donne ton avis':'a confirmé la remise',cancelled:'La réservation est annulée'}[x.et]||'Réservation';
   return {icone:'marche',ton:'ocre',titre:nom,texte:t,commande:true};
  }
  case 'relecture':return {icone:'bouclier',ton:x.et==='paused'?'corail':'emeraude',titre:'L’équipe de Tawfeex',texte:x.et==='paused'?'relit ta publication, elle est suspendue':x.et==='published'?'a relu ta publication':'a relu un de tes textes',plus:x.co||''};
 }
 return {icone:'cloche',ton:'emeraude',titre:nom,texte:''};
}
export const SITUATIONS={pending:'En relecture',offer:'Prix à confirmer',published:'En ligne',withdrawn:'Retirée',paused:'Suspendue',rejected:'Refusée',requested:'Demandée',accepted:'Acceptée',cancelled:'Annulée',delivered:'Remise à confirmer',completed:'Remise confirmée'};
// Messages tout prêts sous une annonce.
export const AMORCES=c=>c.dn?['Est-ce encore disponible ?','Où peut-on se retrouver ?','Peux-tu me montrer une autre photo ?']:c.r==='cours'||c.r==='services'?['Es-tu disponible cette semaine ?','Comment ça se passe ?','Dans quel quartier ?']:['Est-ce encore disponible ?','Le prix est-il ferme ?','Où peut-on se retrouver ?','Peux-tu me montrer une autre photo ?'];

// ---- La santé du serveur ---- Ce que la formule gratuite permet, et le moment où il faudra payer.
const LIMITES={'tawfeex-lu':'Lecture de Tawfeex, ce mois-ci','wirds-lu':'Lecture des wirds, ce mois-ci','dollu-lu':'Lecture des Dollu, ce mois-ci','dollu-ecrit':'Pages des Dollu','kamil-new':'Kamils créés aujourd’hui','kamil-parts':'Parts de Kamil gardées','dollu-new':'Dollu créés aujourd’hui','seance-new':'Séances créées aujourd’hui','lignes':'Fiches gardées','appareils':'Appareils inscrits'};
export function jauges(s){
 const j=(nom,pris,max,ecrit=nombre)=>({nom,pc:Math.min(100,Math.round(100*pris/max)),texte:ecrit(pris)+' sur '+ecrit(max)});
 const r=[j('Place dans la base',s.base,5e8,octets),j('Photos, voix et vidéos',s.fichiers.octets,s.fichiers_max,octets),j('Comptes actifs ce mois-ci',s.actifs_30j,50000)];
 for(const l of s.limites||[])if(LIMITES[l.quoi]&&l.max>0)r.push(j(LIMITES[l.quoi],Number(l.pris),Number(l.max),/-lu$|-ecrit$/.test(l.quoi)?octets:nombre));
 for(const x of r)x.etat=x.pc>=85?'agir':x.pc>=60?'suivre':'calme';
 return r;
}
export function quandPayer(s){
 const r=jauges(s),pire=r.reduce((a,b)=>b.pc>a.pc?b:a);
 if(pire.etat==='agir')return {etat:'agir',titre:'Il est temps d’agrandir',texte:pire.nom+' : '+pire.pc+fin+'% utilisés. Une formule payante de Supabase donne plus de place. Sinon, Tawfeex attend au lieu de facturer.'};
 if(pire.etat==='suivre')return {etat:'suivre',titre:'À surveiller',texte:pire.nom+' : '+pire.pc+fin+'% utilisés. Reviens voir cette page chaque semaine.'};
 return {etat:'calme',titre:'La formule gratuite suffit',texte:'Rien n’approche de sa limite. Le plus rempli : '+pire.nom.toLowerCase()+', '+pire.pc+fin+'%.'};
}
