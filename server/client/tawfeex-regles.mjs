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
// Un prix tapé comme on l'écrit : « 12 500 », « 12.500 », « 12 500,00 F », « ١٢٥٠٠ ». Une virgule ou un point suivi d'un ou deux chiffres à la fin sépare des centimes, qu'on laisse. Rien à lire : null.
export const latins=x=>String(x??'').replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)&15));
export function montant(x){const n=Number(latins(x).replace(/[٫،]/g,',').trim().replace(/\s*(f|fr|francs?|f?\s*cfa|xof)\.?\s*$/i,'').replace(/[.,]\d{0,2}$/,'').replace(/\D/g,''));return n>0?n:null}
// Ce que touche le vendeur et ce que paie l'acheteur, quand ce n'est pas la même chose.
export const deuxPrix=(net,total)=>net>0&&total>net?['Tu touches '+francs(net),'L’acheteur paie '+francs(total)+', dont '+francs(total-net)+' pour TURÂTH']:null;
// À l'écran, « : », « ! », « ? » et « ; » restent collés au mot qui précède, comme dans un livre.
export const typo=t=>String(t??'').replace(/ (?=[:;!?»])/g,fin).replace(/« /g,'«'+fin);
// Le franc CFA a une parité fixe : 1 euro vaut 655,957 francs.
export const euros=px=>{const e=px/655.957;return e<0.5?'':'≈ '+(e<10?e.toFixed(1).replace(/\.0$/,'').replace('.',','):nombre(e))+fin+'€'};
export const pluriel=(n,mot,mots)=>compte(n)+'\u00a0'+(n>1?(mots||mot+'s'):mot);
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
const SALUT=/^(?:(?:as[- ]?)?sal[aâ]m(?:ou|u)?(?:[ -]+(?:al|aley|alay|ʿalay|3alay)\S*)?|bonjour|bonsoir|salut|السلام عليكم)(?:\s+(?:à )?tou(?:s|tes))?\s*[,.!:،]?\s*/iu;
// La première phrase finit par « ? », salutation mise à part, ou le texte commence comme une question sans autre ponctuation. Un « ? » entre guillemets appartient à quelqu'un d'autre.
export function question(texte){
 const t=String(texte||'').trim(),sien=t.replace(/«[^»]*»|“[^”]*”/g,' ').trim().replace(SALUT,'');
 return /^[^.!?؟…\n]*[?؟]/.test(sien)||/[?؟]\s*$/.test(t)||(INTERROGE.test(t)&&t.length>12&&!/[.!…]$/.test(t));
}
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
// ---- Les comptes d'exemple ---- Des personnes inventées, dont les publications montrent à qui arrive ce qu'on peut faire ici. Le serveur leur réserve ces numéros : personne d'autre ne les porte.
export const exemple=id=>/^00000000-0000-4000-8000-0000000000[0-9a-f]{2}$/.test(id||'');
// Ce qu'ils avaient écrit au départ. Ces pages se remettent à neuf d'un geste : leur date ne dirait rien.
export const graine=id=>/^00000000-0000-4000-800[1-6]-[0-9a-f]{12}$/.test(id||'');
export const age=x=>graine(x.id)?'':depuis(x.le);
// Le serveur écrit la mention dans leur nom, pour que rien ne puisse l'oublier. Là où l'écran la montre à part, le nom se lit seul.
export const MENTION=' · Exemple',sansMention=nom=>String(nom||'').replace(/ · Exemple$/,'');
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
 const quoi=exemple(c.a)?{q:'Un exemple de question sur Tawfeex. Et toi, que veux-tu demander ?',a:'Un exemple d’annonce au Marché de Tawfeex. Rien n’est à vendre : c’est pour te donner des idées.'}[c.k]||'Un exemple de page sur Tawfeex, pour te donner des idées.':c.k==='q'?'Une question'+de+' sur Tawfeex. Tu as la réponse ?':c.k==='a'?[c.dn?'À donner':francs(c.px),c.v].filter(Boolean).join(' · ')+'\nÀ voir au Marché de Tawfeex :':(c.m||[]).some(f=>f.t==='v')?'À écouter sur Tawfeex :':'À lire sur Tawfeex :';
 return {texte:[dit,quoi].filter(Boolean).join('\n\n'),lien:base+'?'+adresse(c.id)};
}
// « Oustaz Idrissa Sall » se dit « Oustaz Idrissa », « Serigne Fallou Mbaye » se dit « Serigne Fallou », et un dahira garde son nom entier. « Serigne Mbaye », en deux mots, a Serigne pour prénom.
const GROUPE=/^(dahira|daara|kourel|kurel|association|librairie|imprimerie|mosquée|institut|école|atelier|boutique)$/i,TITRE=/^(oustaz|oustaze|oustaza|oustadh|ustaz|ustadh|imam|dr|pr|docteur|professeur|mr?|mme|mlle)\.?$/i,TITRE_OU_PRENOM=/^(serigne|seri[nñ]|s[eë]ri[nñ]|seydi|sidi|thierno|tierno|cheikh|sokhna|adja|hadja|elhadj|elhadji|el)$/i;
export const prenom=nom=>{
 const m=sansMention(nom).trim().split(/\s+/),el=/^el$/i.test(m[0])?1:0;
 if(GROUPE.test(m[0]))return m.join(' ');
 return m.slice(0,TITRE.test(m[0])?2:TITRE_OU_PRENOM.test(m[0])?1+el+(m.length>2+el?1:0):1).join(' ');
};
export const recherche=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670ʾʿ‘’'`]/g,'').toLowerCase().trim();
// Le mot cherché est aussi le nom d'un sujet ou d'un rayon : « livre » mène aux Livres. Deux lettres ne disent rien.
const racine=x=>recherche(x).replace(/[sx]$/,''),proche=(mot,noms)=>{const q=racine(mot);return q.length<3?undefined:noms.find(([,nom])=>racine(nom)===q)||(q.length<4?undefined:noms.find(([,nom])=>racine(nom).startsWith(q)))};
export const sujetDe=mot=>proche(mot,Object.keys(SUJETS).filter(s=>s!=='Autre').map(s=>[s,s]))?.[0]||'';
export const rayonDe=mot=>proche(mot,Object.entries(RAYONS).map(([r,[nom]])=>[r,nom]))?.[0]||'';

// ---- Les messages ---- L'heure du jour, puis « hier », le jour de la semaine, enfin la date.
const minuit=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(),ecart=(d,m)=>Math.round((minuit(m)-minuit(d))/864e5),ecrire=(d,o)=>d.toLocaleDateString('fr-FR',o).replace(/(^|\s)1(?=\s)/,'$11er');
export const heure=iso=>new Date(iso).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
export function quand(iso,m=new Date()){
 const d=new Date(iso);if(Number.isNaN(d.getTime()))return '';const n=ecart(d,m);
 return n<=0?heure(iso):n===1?'hier':n<7?ecrire(d,{weekday:'long'}):ecrire(d,{day:'numeric',month:'short',...(d.getFullYear()===m.getFullYear()?{}:{year:'numeric'})});
}
export function jour(iso,m=new Date()){
 const d=new Date(iso),n=ecart(d,m);
 return n<=0?'Aujourd’hui':n===1?'Hier':ecrire(d,{weekday:'long',day:'numeric',month:'long',...(d.getFullYear()===m.getFullYear()?{}:{year:'numeric'})});
}
// La référence d'un message : ce que la personne a écrit, puis la publication dont on parle et son adresse. Elle se relit telle quelle partout, même dans une version ancienne.
export const PROPOS='À propos de « ';
// Couper par signes entiers : un émoji tranché en deux ne s'enregistre pas.
export const couper=(t,n)=>[...String(t||'')].slice(0,n).join('');
// Combien de signes se voient, compté comme le serveur : ni les espaces, ni ce qui ne s'affiche pas.
export const signes=t=>[...String(t||'').replace(/[\s\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180e\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0]/g,'')].length;
export const joindre=(ref,propos,base)=>[String(ref||'').trim(),propos?PROPOS+couper(String(propos.titre||'').replace(/\s+/g,' ').trim(),140)+' »'+(base?'\n'+base+'?'+adresse(propos.id):''):''].filter(Boolean).join('\n').slice(0,1500);
export function relire(reference){
 const l=String(reference||'').split('\n'),lien=/\?([\w-]{21}[AQgw])$/.exec(l.at(-1)||''),id=lien?lireAdresse(lien[1]):'';
 const fin=id?l.slice(0,-1):l,sujet=fin.at(-1)||'';
 if(!sujet.startsWith(PROPOS)||!sujet.endsWith(' »'))return {ref:l.join('\n').trim(),titre:'',id:''};
 return {ref:fin.slice(0,-1).join('\n').trim(),titre:sujet.slice(PROPOS.length,-2).trim(),id};
}
// Une adresse de Tawfeex collée dans un message : la publication s'ouvre ici, sans quitter la conversation.
export function citee(texte,base){
 if(!base)return '';const i=String(texte||'').indexOf(base+'?');if(i<0)return '';
 return lireAdresse(/^[\w-]{22}(?![\w-])/.exec(texte.slice(i+base.length+1))?.[0]||'');
}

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
// Les pages d'exemple ont toutes le même début : leur fin les distingue.
export const court=id=>graine(id)?String(id).slice(-12):String(id||'').slice(0,8);
// Les vrais membres d'abord, toujours ; les exemples ferment la marche, mêlés entre eux de la même façon.
export function ordonner(posts,o={}){
 const vrais=meler(posts.filter(c=>!exemple(c.a)),o);
 return [...vrais,...meler(posts.filter(c=>exemple(c.a)),{...o,dernier:vrais.at(-1)||o.dernier||null})];
}
// Le cahier du jour : vingt pages variées, pas plus. Ce qui a une image, une voix ou un texte court d'abord ; les annonces, une sur six au plus.
export function cahier(posts,{vus=[],n=20}={}){
 const lus=new Set(vus),pris=new Set(),sans=[],note=c=>(c.m?3:0)+(c.k==='p'?2:0)+(c.k==='q'&&c.mr?2:0)+(taille(c.t||c.x)<=3?1:0)-(lus.has(court(c.id))?6:0)-(exemple(c.a)?100:0);
 for(const c of posts)if(!pris.has(c.id)){pris.add(c.id);sans.push(c)}
 let annonces=0;
 const tri=sans.map((c,i)=>({c,v:note(c)-i/8})).sort((a,b)=>b.v-a.v).map(x=>x.c).filter(c=>c.k!=='a'||++annonces<=Math.ceil(n/6)).slice(0,n);
 return ordonner(tri);
}
// Les entrées du haut du fil : les sujets choisis, puis ceux dont on parle, puis les autres.
export function portes(themes=[],choisis=[]){
 const noms=[...choisis,...themes.map(x=>x.s),...Object.keys(SUJETS)].filter(s=>typeof s==='string'&&s&&s!=='Autre');
 return [...new Set(noms)].slice(0,14).map(s=>({s,icone:(SUJETS[s]||['page'])[0],ton:(SUJETS[s]||[0,ENCRES[somme(s)%7]])[1]}));
}

// ---- Les alertes de recherche ---- Dix au plus, sur l'appareil seulement. « f » : les choix faits au Marché, sans mot parfois.
export const ALERTES={feed:'Publications',questions:'Questions',books:'Marché'};
export const bornes=(min,max)=>min&&max?'de '+nombre(min)+' à '+francs(max):max?'jusqu’à '+francs(max):min?'à partir de '+francs(min):'';
function choixMarche(f){
 const g=f&&typeof f==='object'?f:{},entier=n=>Number.isInteger(n)&&n>0&&n<=2e8,r={};
 if(Object.hasOwn(RAYONS,g.r||''))r.r=g.r;if(Object.hasOwn(ETATS,g.e||''))r.e=g.e;if(typeof g.v==='string'&&g.v.trim())r.v=g.v.trim().slice(0,100);
 if(entier(g.min))r.min=g.min;if(entier(g.max))r.max=g.max;if(g.dn===true)r.dn=true;return r;
}
export function alerte(x){
 if(!x||!Object.hasOwn(ALERTES,x.mode||'')||typeof x.query!=='string'||typeof x.topic!=='string'||x.query.length>100||x.topic.length>60)return null;
 const f=x.mode==='books'?choixMarche(x.f):{},plein=Object.keys(f).length>0,seen=Number.isNaN(Date.parse(x.seen))?new Date().toISOString():x.seen;
 return x.query.trim()||x.topic||plein?{mode:x.mode,query:x.query.trim(),topic:x.topic,...(plein?{f}:{}),seen}:null;
}
export const alertes=l=>(Array.isArray(l)?l:[]).map(alerte).filter(Boolean).slice(0,10);
export const memeAlerte=(a,b)=>nomAlerte(a)===nomAlerte(b);
export function nomAlerte(x){
 const f=x.f||{};
 return ALERTES[x.mode]+' : '+[x.query?'« '+x.query+' »':'',x.topic,f.r?RAYONS[f.r][0]:'',f.e?ETATS[f.e]:'',f.dn?'à donner':bornes(f.min,f.max),f.v].filter(Boolean).join(' · ');
}

// ---- Ce qui reste sur l'appareil ---- Une écriture refusée (téléphone plein) ne se perd pas pour autant : elle vaut jusqu'à la fermeture, et l'écran le dit.
export function memoire(store){
 const secours=new Map(),ou=k=>store.place?.(k)||k;   // chaque compte a la sienne, comme sur l'appareil
 const lire=(k,sinon)=>{try{const v=secours.has(ou(k))?secours.get(ou(k)):JSON.parse(store.get(k)||'null');return v===null?sinon:v}catch{return sinon}},liste=k=>{const v=lire(k,[]);return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]};
 const poser=(k,v)=>{const ok=store.set(k,v===null?null:JSON.stringify(v))!==false;if(ok)secours.delete(ou(k));else secours.set(ou(k),v);return ok};
 const V='turath.cercle.vus',S='turath.cercle.sujets',Q='turath.cercle.recherches',B='turath.cercle.brouillon',A='turath.cercle.accueil',R='turath.cercle.reglages',T='turath.cercle.reponses',N='turath.cercle.envoi',E='turath.cercle.etape',O='turath.cercle.bienvenue',G='turath.cercle.recus';
 const objet=k=>{const v=lire(k,null);return v&&typeof v==='object'&&!Array.isArray(v)?v:null},tenues=()=>{const v=lire(T,[]);return Array.isArray(v)?v.filter(x=>x&&typeof x.id==='string'&&typeof x.x==='string'):[]};
 // Effacer son texte n'efface pas celui d'une autre personne du même téléphone. Un texte commencé sans compte est à qui se connecte.
 const ranger=(k,qui,v)=>{const la=objet(k);return !v&&la?.qui&&la.qui!==qui||poser(k,v?{...v,qui,le:Date.now()}:null)};
 return {
  vus:()=>liste(V),voir(id){const k=court(id),v=liste(V);if(v[0]!==k)poser(V,[k,...v.filter(x=>x!==k)].slice(0,400))},
  sujets:()=>liste(S).filter(s=>s.length<=60).slice(0,12),choisir:s=>poser(S,s.slice(0,12)),
  recherches:()=>liste(Q).slice(0,8),chercher(q){q=String(q).trim().slice(0,100);if(q)poser(Q,[q,...liste(Q).filter(x=>recherche(x)!==recherche(q))].slice(0,8))},oublier:q=>poser(Q,q?liste(Q).filter(x=>x!==q):null),
  brouillon(qui){const b=objet(B);return b&&b.qui===qui&&typeof b.texte==='string'?b:null},
  garder:(qui,b)=>ranger(B,qui,b&&(String(b.texte||'').trim()||b.px)?b:null),
  // Une publication en route : si l'application se ferme avant la réponse du serveur, on la retrouve avec la même clé, et elle ne part jamais en double.
  parti(qui){const b=objet(N);return b&&b.qui===qui&&b.b?b:null},partir:(qui,b)=>ranger(N,qui,b),
  // Les dix dernières réponses commencées, chacune sous sa publication.
  reponse:(qui,id)=>tenues().find(x=>x.id===id&&x.qui===qui)||null,
  tenir(qui,id,r){const reste=tenues().filter(x=>x.id!==id||x.qui!==qui);return poser(T,r?[{...r,qui,id},...reste].slice(0,10):reste.length?reste:null)},
  // L'étape où l'on attend un code par e-mail : l'adresse et l'écran, jamais le mot de passe. Un code ne vaut qu'une heure.
  etape(){const e=objet(E);return e&&typeof e.adresse==='string'&&['confirm','verify-login','reset'].includes(e.mode)&&Date.now()-e.le<36e5?e:null},attendre(e){return poser(E,e?{...e,le:Date.now()}:null)},
  // Les fichiers déjà reçus sur cet appareil, en abrégé : le navigateur les garde, ils ne repassent pas par le réseau.
  recus:()=>liste(G),poserRecus:l=>poser(G,l.slice(-1500)),
  accueilli:qui=>lire(O,'')===qui,accueillir:qui=>poser(O,qui),
  // qui vaut null quand la session attend le réseau : la dernière page reçue ici est la sienne.
  accueil(qui){const a=objet(A);return a&&(qui===null||a.qui===qui)&&Date.now()-a.le<5*864e5&&Array.isArray(a.v?.posts)?a.v:null},
  poserAccueil(qui,v){try{const s=JSON.stringify({qui,le:Date.now(),v});if(s.length<260000)store.set(A,s)}catch{}},
  reglages(){const r=objet(R)||{};return {theme:['clair','nuit'].includes(r.theme)?r.theme:'auto',texte:[0,1,2,3].includes(r.texte)?r.texte:0,eco:r.eco===true,exemples:r.exemples!==false,ville:typeof r.ville==='string'?r.ville.slice(0,100):'',vente:typeof r.vente==='string'?r.vente.slice(0,100):''}},
  regler(r){return poser(R,{...this.reglages(),...r})},
  // À la déconnexion, tout ce qui parle de la personne part. L'apparence reste.
  vider(){for(const k of [V,S,Q,B,A,T,N,E,O,G])poser(k,null);poser(R,{...this.reglages(),ville:'',vente:''})}
 };
}

// ---- L'activité, en phrases ----
export function avis(x){
 const nom=(exemple(x.a)?sansMention(x.nom):x.nom)||'Un membre',autres=n=>n>1?nom+' et '+pluriel(n-1,'autre'):nom,de={q:'ta question',a:'ton annonce'}[x.k]||'ta publication',equipe='L’équipe de Tawfeex';
 switch(x.o){
  case 'aime':return {icone:'coeur',ton:'bordeaux',titre:autres(x.n||1),texte:(x.n>1?'aiment ':'aime ')+de};
  case 'reponse':return {icone:'repondre',ton:'emeraude',titre:nom,texte:x.k==='q'?'a répondu à ta question':'a commenté '+de,plus:x.n>1?pluriel(x.n,'réponse')+' en tout':''};
  case 'replique':return {icone:'repondre',ton:'canard',titre:nom,texte:'a réagi à une réponse que tu suis'};
  case 'utile':return {icone:'etoile',ton:'ocre',titre:autres(x.n||1),texte:(x.n>1?'trouvent':'trouve')+' ta réponse utile'};
  case 'choisie':return {icone:'coche',ton:'ocre',titre:nom,texte:'a retenu ta réponse',or:true};
  case 'suivi':return {icone:'suivre',ton:'violet',titre:autres(x.n||1),texte:x.n>1?'te suivent':'te suit'};
  case 'demande':return {icone:'question',ton:'nuit',titre:nom,texte:'te demande de répondre'};
  case 'note':return {icone:'etoile',ton:'ocre',titre:nom,texte:'t’a laissé un avis'+(x.n?' : '+x.n+' sur 5':''),or:x.n===5};
  case 'commande':{
   const a=x.achat,co=x.co?'« '+x.co+' »':'',r=(texte,plus='',ton='ocre')=>({icone:'marche',ton,titre:nom,texte,plus,commande:true});
   if(x.et==='requested')return a?r('a bien reçu ta demande'):x.rap?r('attend ta réponse depuis deux jours','Accepte ou refuse avant qu’elle ne s’annule.'):r('souhaite réserver');
   if(x.et==='accepted')return x.mot==='pas-recu'?a?r('sait que tu n’as rien reçu'):r('dit n’avoir rien reçu',co,'corail'):x.mot==='corrige'?a?r('a corrigé : l’article n’est pas encore remis'):r('sait que la remise n’est pas faite'):a?r('a accepté ta réservation'):r('a une réservation acceptée');
   if(x.et==='delivered')return a?x.rap?r('attend ta confirmation','As-tu bien reçu l’article ?'):r('a déclaré la remise. As-tu bien reçu ?'):r('doit confirmer la remise');
   if(x.et==='completed')return a?r('t’a remis l’article. Donne ton avis'):r('a confirmé la remise');
   if(x.et==='cancelled')return x.mot==='delai'?a?r('n’a pas répondu à temps','Ta demande s’est annulée : l’article est de nouveau libre.','canard'):r('n’a pas eu de réponse à temps','La demande s’est annulée : ton article est de nouveau libre.','canard')
    :x.mot==='vendeur'?a?r('n’a pas donné suite à ta demande',co,'canard'):r('sait que tu as annulé'):x.mot==='acheteur'?a?r('sait que tu as annulé'):r('a annulé sa demande',co||'Ton article est de nouveau libre.','canard'):r('n’a plus de réservation avec toi','','canard');
   return r('a une réservation avec toi');
  }
  case 'relecture':{
   const quoi={reponse:'ta réponse',replique:'ta réaction'}[x.su]||de,co=x.co?'« '+x.co+' »':'',r=(texte,plus,ton,geste='')=>({icone:'bouclier',ton,titre:equipe,texte,plus,geste});
   if(x.et==='offer')return r('propose un autre prix pour '+de,x.px?[...(deuxPrix(x.nt,x.px)||['Prix affiché : '+francs(x.px)])].join('. ')+'.':'','ocre','Voir le prix proposé');
   if(x.et==='rejected')return x.su==='post'?r('n’a pas mis en ligne '+quoi,co,'corail','Corriger et renvoyer'):r('a retiré '+quoi,co,'corail');
   if(x.et==='paused')return x.su==='post'?r('a suspendu '+quoi,co,'corail',co?'Corriger et renvoyer':''):r('relit '+quoi+', elle ne se voit plus pour l’instant',co,'corail');
   if(x.et==='pending')return r('relit '+quoi+' avant de la mettre en ligne','','canard');
   return r('a relu '+quoi+' : elle est en ligne',co,'emeraude');
  }
 }
 return {icone:'cloche',ton:'emeraude',titre:nom,texte:''};
}
export const SITUATIONS={pending:'En relecture',offer:'Prix à confirmer',published:'En ligne',withdrawn:'Retirée',paused:'Suspendue',rejected:'Refusée',requested:'Demandée',accepted:'Acceptée',cancelled:'Annulée',delivered:'Remise à confirmer',completed:'Remise confirmée'};

// ---- Une réservation ---- À qui de jouer, ce qui se passe ensuite, et les gestes possibles. « vd » : je vends.
export const REFUS={vendeur:['Déjà vendu','Je ne le vends plus','Trop loin pour moi'],acheteur:['J’ai changé d’avis','J’ai trouvé ailleurs','Trop loin pour moi']};
export function suivi(x){
 const v=!!x.vd,nom=prenom(x.nom)||(v?'L’acheteur':'Le vendeur'),toi=!!x.toi,delai=n=>n>1?'Il reste '+n+' jours':n===1?'Il reste un jour':'Dernier jour',don=!!x.dn;
 const geste=(faire,label,phrase,plus={})=>({faire,label,phrase,...plus}),r=(etape,titre,texte,...gestes)=>({etape,toi,titre,texte,gestes});
 const annuler=geste('annuler','Annuler','L’exemplaire redevient disponible. '+nom+' verra ton motif.',{motifs:REFUS[v?'vendeur':'acheteur'],grave:true,contour:true});
 switch(x.et){
  case 'requested':return v?r(0,'Accepte ou refuse',nom+(don?' aimerait cet article. ':' souhaite l’acheter. ')+delai(x.j)+' pour répondre ; ensuite, la demande s’annule et l’article redevient libre.',
    geste('accepter','Accepter','Tu confirmes que l’article est disponible et mis de côté. Vous convenez ensuite du lieu et du moment par message.'),geste('refuser','Refuser','L’exemplaire redevient disponible. '+nom+' verra ton motif.',{motifs:REFUS.vendeur,grave:true,contour:true}))
   :r(0,'En attente de la réponse de '+nom,delai(x.j)+'. Sans réponse, ta demande s’annule toute seule.',annuler);
  case 'accepted':return v?r(1,x.mot==='pas-recu'?nom+' n’a rien reçu':'Remets l’article',x.mot==='pas-recu'?'Entendez-vous par message, puis déclare la remise quand c’est vraiment fait.':'Convenez du lieu et du moment par message. Déclare la remise une fois l’article donné.',
    geste('remettre','C’est remis',nom+' devra confirmer que l’article est bien arrivé.'),annuler)
   :r(1,x.mot==='corrige'?'Pas encore remis, finalement':x.mot==='pas-recu'?nom+' sait que tu n’as rien reçu':'Acceptée : convenez de la remise',(don?'Écris à '+nom+' pour choisir le lieu et le moment.':'Écris à '+nom+' pour choisir le lieu et le moment. Paie seulement quand tu as l’article en main.'),annuler);
  case 'delivered':return v?r(2,'En attente de '+nom,(x.rap?'Un rappel est parti. ':'')+nom+' doit confirmer que l’article est arrivé.',geste('corriger','Pas encore remis','La réservation revient à l’étape d’avant : l’article reste mis de côté.',{contour:true}))
   :r(2,'As-tu bien reçu l’article ?',nom+' a déclaré la remise.',geste('recevoir','Oui, je l’ai','Confirme seulement si tu as l’article en main.'),geste('pas-recu','Je n’ai rien reçu',nom+' le saura et devra te répondre.',{motifs:['Rendez-vous manqué','Le colis n’est pas arrivé','Ce n’est pas le bon article'],contour:true}));
  case 'completed':return r(3,v?'Vente confirmée':'Article reçu',v?nom+' a confirmé la remise.':x.av?'Ton avis aide les prochains acheteurs.':'Ton avis aidera les prochains acheteurs.');
 }
 const co=x.co?' « '+x.co+' »':'';
 return r(-1,'Annulée',x.mot==='delai'?(v?'Restée sans réponse de ta part : ton article est de nouveau libre.':nom+' n’a pas répondu à temps.'):x.mot===(v?'vendeur':'acheteur')?'Tu as annulé.'+co:x.mot?nom+(v?' a annulé.':' n’a pas donné suite.')+co:'Cette réservation n’a plus cours.');
}
// Ce que l'on dit une fois le geste fait.
export function fait(faire,nom){
 return {accepter:'Réservation acceptée. Convenez de la remise par message.',refuser:'Demande refusée. L’article est de nouveau libre.',annuler:'Réservation annulée.',remettre:'C’est noté. '+nom+' doit maintenant confirmer.',
  recevoir:'Merci. Ton avis aidera les prochains acheteurs.','pas-recu':nom+' va le savoir. Écrivez-vous pour comprendre.',corriger:'C’est corrigé : l’article n’est pas encore remis.'}[faire]||'C’est noté.';
}
// Pour le vendeur : ce qui l'attend, ce qui est promis, ce qui reste.
export function etal(c){
 return [c.dm?pluriel(c.dm,'demande')+' à accepter':'',c.rv?c.rv+(c.rv>1?' réservés':' réservé'):'',c.st?c.st+(c.st>1?' disponibles':' disponible'):c.dm||c.rv?'':'Épuisé'].filter(Boolean).join(' · ');
}
// Messages tout prêts sous une annonce.
export const AMORCES=c=>c.dn?['Est-ce encore disponible ?','Où peut-on se retrouver ?','Peux-tu me montrer une autre photo ?']:c.r==='cours'||c.r==='services'?['Es-tu disponible cette semaine ?','Comment ça se passe ?','Dans quel quartier ?']:['Est-ce encore disponible ?','Le prix est-il ferme ?','Où peut-on se retrouver ?','Peux-tu me montrer une autre photo ?'];

// ---- La santé du serveur ---- Ce que la formule gratuite permet, et le moment où il faudra payer.
const LIMITES={'tawfeex-lu':'Lecture de Tawfeex, ce mois-ci','tawfeex-photos':'Photos, voix et vidéos chargées, ce mois-ci','wirds-lu':'Lecture des wirds, ce mois-ci','dollu-lu':'Lecture des Dollu, ce mois-ci','etats-lu':'Longues listes, aujourd’hui','dollu-ecrit':'Pages des Dollu','kamil-new':'Kamils créés aujourd’hui','kamil-parts':'Parts de Kamil gardées','dollu-new':'Dollu créés aujourd’hui','seance-new':'Séances créées aujourd’hui','lignes':'Fiches gardées','appareils':'Appareils inscrits'};
export function jauges(s){
 const j=(nom,pris,max,ecrit=nombre)=>({nom,pc:Math.min(100,Math.round(100*pris/max)),texte:ecrit(pris)+' sur '+ecrit(max)});
 const pro=s.formule==='pro',r=[j('Place dans la base',s.base,pro?8e9:5e8,octets),j('Photos, voix et vidéos',s.fichiers.octets,s.fichiers_max,octets),j('Comptes actifs ce mois-ci',s.actifs_30j,pro?100000:50000)];
 if(s.trafic_max>0)r.push(j('Fil, Dollu, wirds et longues listes, ce mois-ci',Number(s.trafic),Number(s.trafic_max),octets));
 for(const l of s.limites||[])if(LIMITES[l.quoi]&&l.max>0)r.push(j(LIMITES[l.quoi],Number(l.pris),Number(l.max),/-lu$|-ecrit$|-photos$/.test(l.quoi)?octets:nombre));
 for(const x of r)x.etat=x.pc>=85?'agir':x.pc>=60?'suivre':'calme';
 return r;
}
// Ce qu'un fichier pèse sur le réseau, d'après ses dimensions ou sa durée : le navigateur ne dit pas le poids de ce qui vient d'un autre site.
export function poids(f,grand=false){
 if(f.t==='v')return Math.round((f.s||1)*5300);
 if(f.t==='f')return Math.round(Math.min(8e6,Math.max(1e6,(f.s||1)*3e5)));
 const cote=grand?1280:560,w=f.w||cote,h=f.h||cote,r=Math.min(1,cote/Math.max(w,h));
 return Math.round(w*h*r*r*(grand?.14:.16)*(/\.jpg$/.test((grand?f.g:f.p)||'')?1.5:1))+700;
}
export function quandPayer(s){
 const r=jauges(s),pire=r.reduce((a,b)=>b.pc>a.pc?b:a),pro=s.formule==='pro',plein=pire.nom+' : '+pire.pc+fin+'% utilisés. '+(s.doigt?'Pour tout le monde, les photos attendent qu’on les touche. ':'');
 if(pire.etat==='agir')return {etat:'agir',titre:'Il est temps d’agrandir',texte:plein+(pro?'Au-delà, Supabase facture l’excédent, ou s’arrête si son « Spend Cap » est resté en place.':'Prends la formule Pro dans Supabase, puis dis-le plus bas : toutes les limites se relèvent d’un geste.')};
 if(pire.etat==='suivre')return {etat:'suivre',titre:'À surveiller',texte:pire.nom+' : '+pire.pc+fin+'% utilisés. Reviens voir cette page chaque semaine.'};
 return {etat:'calme',titre:pro?'La formule Pro suffit':'La formule gratuite suffit',texte:'Rien n’approche de sa limite. Le plus rempli : '+pire.nom.toLowerCase()+', '+pire.pc+fin+'%.'};
}

// ---- Le journal de l'administration, en phrases ----
const JOURNAL={'community_members:UPDATE':'Accès d’un membre changé','community_invites:ISSUE':'Invitation créée','community_invites:REVOKE':'Invitation révoquée','community_invites:CLAIM':'Invitation utilisée',
 'wird_catalog:SAVE':'Wird enregistré','wird_catalog:PUBLISH':'Wird publié, ou remis en brouillon','wird_catalog:REMOVE':'Wird supprimé','staff_roles:INSERT':'Rôle donné dans l’équipe','staff_roles:UPDATE':'Rôle changé dans l’équipe','staff_roles:DELETE':'Rôle retiré dans l’équipe',
 'fonds.submitted':'Document déposé','review.assigned':'Relecture confiée','review.revoked':'Relecture reprise'};
const DECISIONS={scholar_reviews:'un profil de savant',listing_reviews:'une annonce de savant',report_reviews:'un signalement'},FAITS={INSERT:'Décision prise sur ',UPDATE:'Décision changée sur ',DELETE:'Décision effacée sur '};
export function operation(action){
 const nom=String(action||''),[table,quoi]=nom.split(':');
 return JOURNAL[nom]||(DECISIONS[table]&&FAITS[quoi]?FAITS[quoi]+DECISIONS[table]:nom.startsWith('fonds.')?'Document relu':nom.replace(/[_:.]+/g,' ').trim()||'Opération');
}
