const OeuvresCoeur=(()=>{
'use strict';
const entier=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function exige(ok){if(!ok)throw Error('Cette œuvre est incomplète ou abîmée. Vérifie le fichier et sa source.')}
const texte=(s,n=240)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x08\x0b-\x0c\x0e-\x1f]/.test(s);
const requis=s=>texte(s)&&s.trim();
const id=s=>texte(s,80)&&/^[a-z0-9][a-z0-9_-]*$/i.test(s)&&!['ajouter','constructor','prototype'].includes(s);
const liste=(a,n,min=0)=>Array.isArray(a)&&entier(a.length,min,n);
function champs(o,noms){exige(o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>noms.split(' ').includes(k)))}
function verifier(f){
 champs(f,'schema id maitre titre arabe genre source statut relecteur parties vers pistes');
 exige(f.schema==='turath-oeuvre-1'&&id(f.id)&&requis(f.maitre)&&requis(f.titre)&&texte(f.arabe??'')&&['poeme','wird','traite'].includes(f.genre));
 champs(f.source,'texte traduction droits');
 exige(Object.values(f.source).every(s=>texte(s,1000))&&f.source.texte?.trim());
 exige(['relu','a-relire'].includes(f.statut)&&(f.statut!=='relu'||requis(f.relecteur))&&texte(f.relecteur??''));
 exige(liste(f.vers,20000,1)&&f.vers.every(v=>liste(v,5,2)&&v.every(s=>texte(s,2400))&&v[0].trim()));
 const n=f.vers.length-1;
 exige(liste(f.parties,n+1)&&f.parties.every((p,i,a)=>liste(p,2,2)&&entier(p[0],i?a[i-1][0]+1:0,n)&&requis(p[1])));
 exige(liste(f.pistes,16)&&new Set(f.pistes.map(p=>p?.id)).size===f.pistes.length);
 for(const p of f.pistes){
 champs(p,'id nom duree type octets sha256 reperes onde');
 exige(id(p.id)&&requis(p.nom)&&entier(p.duree,1,86400000)&&entier(p.octets,1,50000000)&&['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav','audio/x-wav','audio/aac','audio/flac'].includes(p.type));
 exige(texte(p.sha256,64)&&/^[a-f0-9]{64}$/.test(p.sha256)&&(p.onde===undefined||texte(p.onde,172)&&/^[A-Za-z0-9+/]{171}=$/.test(p.onde)));
 exige(liste(p.reperes,100000)&&p.reperes.every((r,i,a)=>liste(r,3,3)&&entier(r[0],i?a[i-1][0]+1:0,p.duree-1)&&entier(r[1],-1,n)&&entier(r[2],0,r[1]<0?0:2)));
 }
 exige(new TextEncoder().encode(JSON.stringify(f)).length<=8000000);
 return f
}
/* Le même texte, mot pour mot : un vers écrit en deux, trois ou cinq colonnes reste le même vers. */
const memes=(a,b)=>{const plein=l=>JSON.stringify(l.map(v=>[...v,'','',''].slice(0,5)));return a.length===b.length&&plein(a)===plein(b)};
const plier=s=>s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* Une étoile (celle d'un clavier arabe aussi), une barre ou une tabulation sépare toujours. Des points de suspension, en un signe ou en trois points tapés,
   ne séparent qu'entre deux moitiés, dans une ligne qui n'a rien d'autre : ailleurs, ils font partie du texte.
   En tête de ligne, une étoile ou des points ne séparent rien : ils restent dans le texte, au lieu de laisser une première moitié vide. */
function decouper(s,mode='auto'){
 const blocs=s.replace(/\r/g,'').trim().split(/\n[ \t]*\n+/),franc=/(?!^)[*٭∗⁎＊✱★☆۞]{1,3}|\||\t/,sep=/(?!^)[*٭∗⁎＊✱★☆۞]{1,3}|\||\t|(?!^)(?:…+|\.{3,})(?=\s*[^\s.…])/,ar=x=>/\p{Script=Arabic}/u.test(x);
 return blocs.flatMap(b=>{
 const l=b.split('\n').map(x=>x.trim()).filter(Boolean),out=[];
 while(l.length){
 const tete=l.shift();let s=franc.test(tete)?franc:sep;const v=tete.split(s).map(x=>x.trim());
 if(v.length===1){if(mode!=='ligne'&&l.length&&!sep.test(l[0])){v.push(l.shift());s=franc}else v.push('')}
 if(mode==='auto'&&l.length&&l.length<=5-v.length&&!l.some(x=>(ar(v[0])&&!ar(x)?franc:s).test(x))&&(blocs.length>1||ar(v[0])&&!ar(l[0])))v.push(...l.splice(0));
 while(v.length<5)v.push('');
 out.push(v)
 }return out
 })
}
function trouver(r,ms){let a=0,b=r.length;while(a<b){const m=(a+b)>>1;if(r[m][0]<=ms)a=m+1;else b=m}return a-1}
function passage(r,v,ms){
 let premier=-1;
 for(let i=0;i<r.length;i++)if(r[i][1]===v&&(i===0||r[i-1][1]!==v||r[i][2]!==2)){
 if(premier<0)premier=i;if(r[i][0]>=ms)return i
 }return premier
}
function boucle(p,a,b,ms,fois){
 const r=p.reperes;let i=passage(r,a,ms);
 if(i<0||b<a)return null;
 while(i&&r[i-1][1]===a)i--;
 let j=i;while(j<r.length&&r[j][1]!==b)j++;
 if(j===r.length)return null;
 while(j<r.length&&r[j][1]===b)j++;
 return {debut:r[i][0],fin:r[j]?.[0]??p.duree,reste:fois}
}
function retour(b,ms){if(!b||ms<b.fin||b.reste<=1)return false;b.reste--;return true}
/* Un passage de « Mes livres » (vers, phonétique, traduction) écrit comme une ligne à coller. Le vers d'une seule pièce reçoit une barre de plus, pour que
   sa seconde moitié reste vide ; celui que le découpage coupera lui-même (retour à la ligne, tabulation, étoile hors de la tête) n'en reçoit pas :
   la phonétique et la traduction restent dans leurs colonnes. */
const ligneDeLivre=([s,p,t])=>[s.replace('\n','|')+(/\n|\t|(?!^)[*٭∗⁎＊✱★☆۞]/.test(s)?'':'|'),p,t].join('|');
async function sha(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')}
async function controler(p,b){exige(b.size===p.octets&&await sha(b)===p.sha256);return b.slice(0,b.size,p.type)}
return {verifier,memes,plier,decouper,ligneDeLivre,trouver,passage,boucle,retour,sha,controler,exige,entier}
})();
if(typeof module==='object')module.exports=OeuvresCoeur;
