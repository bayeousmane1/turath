/* La phonétique d'un verset, tirée de ses seules voyelles : chaque mot écrit donne un mot à lire, pour suivre la voix sans lire l'arabe.
   Les mots se lient comme on les récite : « bismi llâhi r-raḥmâni r-raḥîm ». Là où la voix s'arrête (à la fin du verset, et là où ce récitant respire), le mot prend sa forme d'arrêt.
   Même écriture que dans les explications : â î û pour les voyelles longues, ʿ pour ع, ʾ pour la hamza, ḥ ṣ ḍ ṭ ẓ pour les lettres appuyées.
   C'est une aide pour suivre : elle ne note ni les nasales ni les fusions du tajwîd, et n'apprend pas à lire le mushaf. */
const Phonetique=(()=>{
'use strict';
const SONS={ب:'b',ت:'t',ث:'th',ج:'j',ح:'ḥ',خ:'kh',د:'d',ذ:'dh',ر:'r',ز:'z',س:'s',ش:'sh',ص:'ṣ',ض:'ḍ',ط:'ṭ',ظ:'ẓ',ع:'ʿ',غ:'gh',ف:'f',ق:'q',ك:'k',ل:'l',م:'m',ن:'n',ه:'h',و:'w',ي:'y',ى:'y',ة:'t',ء:'ʾ',أ:'ʾ',إ:'ʾ',ؤ:'ʾ',ئ:'ʾ'};
const VOYELLES={'َ':'a','ُ':'u','ِ':'i'},NOUN={'ً':'a','ٌ':'u','ٍ':'i'},LONGUES={a:'â',i:'î',u:'û'},BREVES={â:'a',î:'i',û:'u'};
const NOMS={ا:'alif',ل:'lâm',م:'mîm',ص:'ṣâd',ر:'râ',ك:'kâf',ه:'hâ',ي:'yâ',ع:'ʿayn',ط:'ṭâ',س:'sîn',ح:'ḥâ',ق:'qâf',ن:'nûn'};
const nu=u=>!u.v&&!u.n&&!u.s&&!u.k;
const PIEDS=/^ٱ(مْشُ|قْضُ|بْنُ|مْضُ|ئْتُ|مْرُؤ|سْمُ)/;            // leur « ou » est de passage : la voix y commence par i
/* Un mot, lettre après lettre : la lettre, sa voyelle, et les signes qui la changent. */
function unites(mot){
 const l=[];
 // Le signe de l'allongement, après une voyelle « a », n'est qu'un alif qui dure ; ailleurs, il porte sa hamza.
 for(const c of mot.replace(/\u064eآ/g,'\u064eا').replace(/آ/g,'ءَا').replace(/ٓ/g,'').normalize('NFC')){
  const d=l[l.length-1];
  if(SONS[c]||c==='ا'||c==='ٱ'||c==='ـ')l.push({c,v:'',n:'',s:0,k:0,d:0,z:0,h:0});
  else if(c==='ۨ')l.push({c:'ن',v:'',n:'',s:0,k:1,d:0,z:0,h:0});
  else if(!d)continue;
  else if(c==='ۥ'||c==='ۦ'||c==='ۧ')l.push({c:c==='ۥ'?'و':'ي',v:'',n:'',s:0,k:0,d:0,z:0,h:0,p:1});
  else if(VOYELLES[c])d.v=VOYELLES[c];
  else if(NOUN[c])d.n=NOUN[c];
  else if(c==='ّ')d.s=1;
  else if(c==='ْ')d.k=1;
  else if(c==='ٰ')d.d=1;
  else if(c==='ٔ')d.h=1;
  else if(c==='۟')d.z=1;
  else if(c==='۠')d.z=2;
  else if(c==='ۜ'&&d.c==='ص')d.c='س';
  else if(c==='۪')d.e=1;
 }
 // Le trait d'union entre deux lettres porte parfois la hamza ou l'alif ; seul, il n'est rien.
 return l.map(u=>u.c==='ـ'&&u.s?{...u,c:'ي'}:u.h&&/[ـىي]/.test(u.c)?{...u,c:'ئ'}:u).filter((u,i,t)=>(u.c!=='ـ'||u.d||u.v||u.n)&&!(u.p&&nu(u)&&t[i-1]?.c==='ي'&&t[i-1].s&&!t[i-1].v.replace('i','')&&t[i+1]?.v));
}
/* début : la voix commence sur ce mot ; fin : elle s'y arrête ; liee : le mot suivant commence par un alif de liaison. */
function mot(brut,debut,fin,liee){
 const u=unites(brut.split(/[\s\u00a0]/)[0]);
 if(!u.length)return'';
 if(u.every(x=>nu(x)&&!x.d)&&u.every(x=>NOMS[x.c])&&!(u.length>1&&u[0].c==='ا'&&u[1].c!=='ل'))return u.map(x=>NOMS[x.c]).join(' ');
 let r='',i=0,article=false;
 // « yâ », l'appel, est collé au mot en arabe ; il se lit à part.
 if(u[0].c==='ي'&&u[0].v==='a'&&u[1]?.c==='ـ'&&u[1].d&&!(u[2]?.c==='ب'&&u[2].v==='i'&&u[3]?.c==='س')){r='yâ ';i=2}
 const long=v=>{r=r.replace(/[aiu]$/,'')+LONGUES[v]},derniere=()=>r[r.length-1]||'';
 for(;i<u.length;i++){
  const x=u[i],av=u[i-1],ap=u[i+1],tete=!r||article||/ $/.test(r);
  if(x.z===1||x.z===2&&!fin)continue;
  if((x.c==='ٱ'||x.c==='ا'&&nu(x)&&!x.d)&&ap&&(x.c==='ٱ'||!av)){
   // L'alif de liaison : muet, sauf quand la voix commence sur lui.
   const l=ap.c==='ل'&&!ap.v,relatif=l&&ap.s&&/^[ذتاٰء]$/.test(u[i+2]?.c||'')||l&&ap.s&&(ap.d||u[i+2]?.d);
   if(ap.c==='ل'&&(l||ap.s)&&!(u[i+2]&&ap.k&&/^(ت)$/.test(u[i+2].c)&&u[i+2].v==='a'&&u[i+3]?.k)){
    const y=u[i+2];
    if(ap.s||y?.c==='ل'&&y.s){
     const k=ap.s?i+1:i+2,z=u[k+1],allah=!ap.s&&z?.c==='ه'&&!z.k&&(!u[k+2]||u[k+2].c==='م'&&u[k+2].s);
     if(allah){r+=(r?'-':debut?'a':'')+'llâh'+z.v;i=k+1;continue}
     if(ap.s&&!(z?.c==='ي'&&z.k&&u[k+2]?.c==='ل')){r+=(r?'-':debut?'a':'')+'ll'+(ap.v||'');i=k;if(ap.d)long('a');continue}
     r+=(r?'-':debut?'a':'')+'l-l'+(u[k].v||'');i=k;if(u[k].d)long('a');continue;
    }
    r+=(r?'-':debut?'a':'')+(y?.s?SONS[y.c]:'l')+'-';
    if(y?.s)y.s=0;
    article=true;i++;continue;
   }
   const v=!PIEDS.test(brut)&&(ap.v||!ap.s&&(u[i+2]||{}).v)==='u'?'u':'i';
   if(SONS[ap.c]==='ʾ'&&ap.k){r+=!r&&debut?LONGUES[v]:'ʾ';i++}      // « lladhi ʾtumina », et « ûtumina » quand la voix commence sur lui
   else if(!r&&debut)r+=v;
   continue;
  }
  // « li-llâhi », « li-l-muttaqîn » : l'alif de l'article ne s'écrit pas après li.
  if(x.c==='ل'&&nu(x)&&av?.c==='ل'&&av.v==='i'&&ap?.s&&/li$/.test(r)){
   if(ap.c==='ل'&&u[i+2]?.c==='ه'&&!u[i+2].k&&!u[i+3]){r+='-llâh'+u[i+2].v;i+=2;continue}
   r+='-'+SONS[ap.c]+'-';ap.s=0;article=true;continue;
  }
  if(x.c==='ل'&&x.s&&av?.c==='ل'&&av.v==='i'&&i===u.length-2-(u[i+2]?1:0)&&ap?.c==='ه'&&!ap.k&&!u[i+2]&&/li$/.test(r)){r+='-llâh'+ap.v;i++;continue}
  if(x.c==='ل'&&x.k&&av?.c==='ل'&&av.v==='i'&&/li$/.test(r)&&ap?.v){r+='-l-';article=true;continue}
  article=false;
  // Les voyelles longues, et les alifs qui ne font que porter.
  if(x.c==='ا'||x.c==='ـ'){
   if(x.n)r+=x.n+(fin&&x.n==='a'?'':'n');
   else if(x.d||av&&(derniere()==='a'))long('a');
   continue;
  }
  const c=x.c,porte=c==='و'||c==='ي'||c==='ى';
  if(porte&&nu(x)&&!x.h){
   if(x.d){long('a');if(av?.e)r=r.replace(/â$/,'ê');continue}
   if(av?.n)continue;
   const v=derniere();
   if(c==='و'&&v==='u'||c!=='و'&&v==='i'){if(!(x.p&&fin&&!ap))long(v);continue}
   if(c==='ى'&&v==='a'){long('a');continue}
   if(c!=='و'&&ap?.s&&(ap.c==='ي'||ap.c==='ى'))continue;
  }
  let s=SONS[c]||'';
  if(s==='ʾ'&&tete)s='';
  if(x.s&&!(av&&nu(av)&&!av.d&&SONS[av.c]&&av.c!==c&&!/[âîûaiu]$/.test(r))&&(r&&!/-$/.test(r)))s+=av&&nu(av)&&av.c===c&&!/[âîûaiu]$/.test(r)?'':s;
  if(c==='ة'&&fin&&!ap){r=r.replace(/([^aâ])$/,'$1a');continue}
  if(c==='ة'&&fin&&ap){r+='';continue}
  if(s==='h'&&/[^aiuâîûê]$/.test(r)&&/[tdskg]$/.test(r))r+='-';      // deux lettres, pas une : « faʿbud-hu »
  r+=s;
  if(x.n)r+=x.n+'n';
  else if(x.v)r+=x.v;
  if(x.d)long(x.v||'a');
 }
 if(fin)r=arret(r,u);
 else if(liee){r=/n$/.test(r)&&u.some((x,k)=>x.n&&k>=u.length-2)?r+'i':r.replace(/[âîû]$/,v=>BREVES[v])}
 return r;
}
/* À l'arrêt, la dernière voyelle brève se tait, le « an » devient « â », et le reste ne change pas. */
function arret(r,u){
 const n=u.slice(-2).reverse().find(x=>x.n);
 if(u.slice(-2).some(x=>x.c==='ة'))return r;
 if(n)return n.n==='a'?r.replace(/an?$/,'â'):r.replace(/[iu]n$/,'');
 return r.replace(/[aiu]$/,'').replace(/([^y])iy$/,'$1î').replace(/([^w])uw$/,'$1û');
}
/* Tout un verset : autant de mots à lire que de mots écrits. haltes : les mots après lesquels la voix s'arrête. */
function verset(mots,haltes){
 const h=new Set(haltes||[]);
 return mots.map((m,i)=>mot(m,!i||h.has(i-1),i===mots.length-1||h.has(i),!!mots[i+1]&&/^[ٱ]/.test(mots[i+1])));
}
return {verset,mot};
})();
if(typeof module!=='undefined')module.exports=Phonetique;
