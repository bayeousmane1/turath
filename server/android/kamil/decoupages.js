/* Khatm Kamil : découpages du Coran. Un découpage est la liste des premiers versets de ses parts,
   donc il couvre tout le Coran, sans trou ni chevauchement, par construction. */
const KamilDecoupages=(KC=>{'use strict';
const MANZIL=[1,5,10,17,26,37,50];
const NATIFS=['manzil','juz','hizb','sourate','nisf','rub','page'];
const cle={h:'hafs',w:'warsh'};
function make(bornes){
 function carte(r,n){
  // Parts équilibrées au nombre de lettres ; chaque coupure tombe entre deux versets.
  const total=KC.TOTAL[r],cible=KC.poids(r,1,total)/n,o=[1];let cumul=0;
  for(let i=1;i<=total&&o.length<n;i++){
   const w=KC.poids(r,i,i),but=cible*o.length,avant=Math.abs(cumul-but),apres=Math.abs(cumul+w-but),reste=total-i;
   if(i>o[o.length-1]&&(avant<=apres||reste<n-o.length))o.push(i);
   cumul+=w;
  }
  while(o.length<n){let i=total;while(o.includes(i))i--;o.push(i);o.sort((a,b)=>a-b)}
  return o;
 }
 function debuts(r,mode,n){
  const b=bornes[cle[r]];
  switch(mode){
   case'manzil':return MANZIL.map(s=>KC.DEBUT[r][s-1]);
   case'sourate':return KC.DEBUT[r].slice(0,114);
   case'hizb':return b.rub.filter((_,i)=>i%4===0);
   case'nisf':return b.rub.filter((_,i)=>i%2===0);
   case'carte':if(!Number.isInteger(n)||n<2||n>1000)throw Error('Nombre de parts invalide');return carte(r,n);
   default:if(!b[mode])throw Error('Découpage indisponible');return b[mode].slice();
  }
 }
 const modes=r=>[...NATIFS,...(bornes[cle[r]].thumn?['thumn']:[]),'carte'];
 /* Pour une assemblée de n lecteurs : le découpage traditionnel qui donne au moins une part à chacun. */
 function conseil(r,n){
  const l=modes(r).filter(m=>!['carte','sourate','manzil'].includes(m)).map(m=>[m,debuts(r,m).length]).sort((a,b)=>a[1]-b[1]);
  return(l.find(x=>x[1]>=n)||l[l.length-1])[0];
 }
 return{debuts,modes,conseil};
}
return{NATIFS,make};
})(typeof KC==='undefined'?require('./commun.js'):KC);
if(typeof module!=='undefined')module.exports=KamilDecoupages;
