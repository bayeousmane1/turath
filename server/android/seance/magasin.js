/* Séance : ce qui reste sur l'appareil. Les fiches de l'organisateur avec leur secret, les séances reçues (lisibles sans réseau),
   le brouillon en cours d'écriture et le jeton de l'appareil. Rien de lourd : tout tient dans le stockage simple du navigateur. */
const SeanceMagasin=(C=>{
'use strict';
const CLE='turath.seance.1',BROUILLON='turath.seance.brouillon.1',MAX_MIENNES=40,MAX_RECUES=12;
let mem=null;
const lu=c=>{try{return JSON.parse(localStorage.getItem(c))}catch{return null}};
const pose=(c,v)=>{try{localStorage.setItem(c,JSON.stringify(v));return true}catch{return false}};
/* Une fiche gardée n'est relue que si elle est encore acceptable : un stockage abîmé ne casse pas l'écran. */
const mienne=x=>{const f=x&&C.fiche(x.f);return f&&C.repere(x.id)&&C.jeton(x.admin)&&(x.c===''||C.code(x.c))?{id:x.id,admin:x.admin,c:x.c,f,cur:typeof x.cur==='string'&&C.rang(f,x.cur)>=0?x.cur:'',v:+x.v||0,vus:+x.vus||0,sale:!!x.sale,maj:+x.maj||0}:null};
const recue=x=>{const f=x&&C.fiche(x.f);return f&&C.code(x.c)?{c:x.c,f,cur:typeof x.cur==='string'&&C.rang(f,x.cur)>=0?x.cur:'',v:+x.v||0,maj:+x.maj||0}:null};
function charger(){
 if(mem)return mem;
 const x=lu(CLE)||{};
 mem={dev:C.jeton(x.dev)?x.dev:'',miennes:(Array.isArray(x.miennes)?x.miennes:[]).map(mienne).filter(Boolean),recues:(Array.isArray(x.recues)?x.recues:[]).map(recue).filter(Boolean)};
 return mem
}
const garder=()=>{if(!pose(CLE,mem))throw Error('Il n’y a plus assez de place sur cet appareil.')};
const recent=(a,b)=>b.maj-a.maj;
const miennes=()=>charger().miennes.slice().sort(recent);
const une=id=>charger().miennes.find(x=>x.id===id)||null;
const parCode=c=>charger().miennes.find(x=>x.c===c)||null;
function sauver(x){
 const m=charger(),propre=mienne({...x,maj:Date.now()});
 if(!propre)throw Error('Cette séance n’a pas pu être enregistrée.');
 if(!m.miennes.some(y=>y.id===propre.id)&&m.miennes.length>=MAX_MIENNES)throw Error('Tu as déjà beaucoup de séances : supprime-en une d’abord.');
 m.miennes=m.miennes.filter(y=>y.id!==propre.id).concat(propre);garder();return propre
}
function oter(id){const m=charger();m.miennes=m.miennes.filter(x=>x.id!==id);garder()}
const recues=()=>charger().recues.slice().sort(recent);
const recu=c=>charger().recues.find(x=>x.c===c)||null;
/* La dernière version reçue d'une séance : elle s'affichera encore sans réseau. */
function noter(E){
 const m=charger(),propre=recue({c:E.c,f:E.f,cur:E.cur,v:E.v,maj:Date.now()});
 if(!propre)return;
 m.recues=[propre].concat(m.recues.filter(x=>x.c!==propre.c)).slice(0,MAX_RECUES);
 try{garder()}catch{}
}
function oublier(c){const m=charger();m.recues=m.recues.filter(x=>x.c!==c);garder()}
/* Le jeton de cet appareil : il ne sert qu'à compter, pour l'organisateur, les appareils qui ont ouvert la fiche. */
function appareil(){const m=charger();if(!m.dev){m.dev=C.secret();try{garder()}catch{}}return m.dev}
/* Le brouillon : ce qui est en train d'être écrit, gardé à chaque frappe. */
const brouillon=()=>{const x=lu(BROUILLON);return x&&typeof x==='object'&&x.f&&typeof x.f==='object'&&Array.isArray(x.f.e)&&typeof x.id==='string'?x:null};
const garderBrouillon=x=>{pose(BROUILLON,x)};
const jeterBrouillon=()=>{try{localStorage.removeItem(BROUILLON)}catch{}};
/* La sauvegarde en un seul fichier garde les séances de l'organisateur avec leur secret : après un changement de téléphone,
   le même lien et le même QR restent modifiables. Les séances reçues se retrouvent avec leur code. */
const garde={
 lire:()=>{const l=miennes();return l.length?{seances:l.map(x=>({id:x.id,admin:x.admin,c:x.c,f:x.f}))}:null},
 dire:d=>{const n=d?.seances?.length||0;return n?n+(n>1?' séances':' séance'):''},
 rendre(d){for(const x of d?.seances||[]){const v=mienne({...x,cur:'',v:0,sale:false});if(v&&!une(v.id)&&!(v.c&&parCode(v.c)))try{sauver(v)}catch{}}}
};
/* Pour les essais : oublier ce qui est en mémoire et relire le stockage. */
const relire=()=>{mem=null};
return{miennes,une,parCode,sauver,oter,recues,recu,noter,oublier,appareil,brouillon,garderBrouillon,jeterBrouillon,garde,relire}
})(SeanceCoeur);
