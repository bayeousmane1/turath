/* Khatm Kamil : le bilan à envoyer, prêt pour WhatsApp. Des faits, dans l'ordre où l'on en a besoin :
   où l'on en est, ce qui reste à prendre, qui lit, qui a lu. Jamais un numéro de téléphone. */
const KamilBilan=(KC=>{'use strict';
const nb=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`,FEM=['sourate','page','carte'];
// 1, 2, 3, 7 donne « 1 à 3, 7 ».
const plages=l=>{const o=[];for(const x of l){const d=o[o.length-1];if(d&&d[1]===x-1)d[1]=x;else o.push([x,x])}return o.map(([a,b])=>a===b?a:b===a+1?`${a}, ${b}`:`${a} à ${b}`).join(', ')};
// Une étoile ou un tiret bas dans un nom casserait la mise en forme ; un nom arabe garde son sens de lecture.
const net=t=>{const x=String(t).replace(/[*_~`]/g,' ').replace(/\s+/g,' ').trim();return/[\u0590-\u08ff]/.test(x)?`\u2068${x}\u2069`:x};
const quand=(d,o)=>{const j=d.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',...o}),h=d.getHours(),m=d.getMinutes();return `${j}, ${h} h${m?' '+String(m).padStart(2,'0'):''}`};
/* Les parts du tour n. Un tour terminé pendant qu'un autre est en cours n'est plus détaillé : il se reconstitue avec le suivi. */
function parts(K,n,qui){
 if(K.rd.some(x=>x[0]===n))return KC.parts(K).filter(x=>x.n===n);
 const l=Object.keys(qui).map(c=>c.split(':').map(Number)).filter(c=>c[0]===n).map(c=>c[1]),d=[...new Set([...K.s,...l])].sort((a,b)=>a-b);
 return d.map((a,i)=>({n,a,b:(d[i+1]||KC.TOTAL[K.r]+1)-1,st:2,u:KC.rang(K.s,a)}));
}
/* Les faits d'un tour : ses parts, ses unités terminées, ses lecteurs, et la vue d'ensemble dont se sert aussi l'image. */
function faits({K,n,qui={}}){
 const l=parts(K,n,qui),total=K.s.length,un=x=>qui[x.n+':'+x.a]||{},unites=K.s.map((a,u)=>({u,a,b:(K.s[u+1]||KC.TOTAL[K.r]+1)-1,l:[]}));for(const x of l)unites[x.u].l.push(x);
 const finies=unites.filter(x=>x.l.every(y=>y.st===2)),plein=finies.length===total;
 return{l,un,unites,finies,plein,total,lecteurs:K.z?K.lec:new Set(l.filter(x=>x.st).map(un).filter(x=>x.no||x.nom).map(x=>x.no||x.nom.toLowerCase())).size,
  T:K.rd.some(x=>x[0]===n)?KC.tour(K,n):{n,p:l,cases:unites.map(x=>({...x,st:2,part:1,libre:false})),finis:total,total,pct:100}};
}
/* o : K l'état du Kamil, n le tour, qui les lecteurs ({ 'tour:verset': { nom, no } }), date, lien (vide : aucun), noms et detail (vrai ou faux). */
function texte(o){
 const{K,n,date=new Date,lien='',noms=true,detail=true}=o,{l,un,unites,finies,plein,total,lecteurs,T}=faits(o),nom=x=>noms&&un(x).nom?net(un(x).nom):'';
 const U=KC.unite(K,1),us=KC.unite(K,2),bas=us.toLowerCase(),e=FEM.includes(K.m)?'e':'',libres=l.filter(x=>!x.st),cours=l.filter(x=>x.st%2);
 const rang=K.g===1&&n===1?'':` n° ${n}${!plein&&K.g>1?' sur '+K.g:''}`,riwaya={h:'Hafs',w:'Warsh'}[K.r];
 const ligne=(x,q)=>`${KC.titre(K,x.a,x.b)} · ${KC.portee(K.r,x.a,x.b).noms}${q?' · '+q:''}`;
 // Beaucoup de parts : des plages (« Pages 1 à 12, 40 ») plutôt qu'une ligne pour chacune.
 const entiere=x=>x.a===K.s[x.u]&&x.b===unites[x.u].b,serie=q=>{const e=q.filter(entiere),m=q.filter(x=>!entiere(x)),k=e.length;return[k?`${k>1?us:U} ${plages(e.map(x=>x.u+1))}`:'',...m.map(x=>KC.titre(K,x.a,x.b))].filter(Boolean).join(', ')};
 const parNom=q=>{const m=new Map,sans=[];for(const x of q){const t=nom(x);if(t)m.set(t,(m.get(t)||[]).concat(x));else sans.push(x)}return[...[...m].map(([t,p])=>`${t} · ${serie(p)}`),...(sans.length?[m.size?`Sans nom · ${serie(sans)}`:serie(sans)]:[])]};
 const bloc=(t,q)=>q.length?`\n\n${t}\n${q.join('\n')}`:'';
 const tete=`*${net(K.t)}*`,jour=quand(date,{year:'numeric'}),compte=nb(lecteurs,'lecteur');
 // Une ligne par unité lue ; un relais donne les lecteurs dans l'ordre.
 const recap=()=>{const q=finies.map(x=>[x,[...new Set(x.l.map(nom).filter(Boolean))]]),nommees=q.some(([,p])=>p.length);return!nommees?[serie(finies)]:total<=60?q.map(([x,p])=>ligne(x,p.join(', puis '))):parNom(finies.flatMap(x=>x.l))};
 if(plein)return `${tete}\n✅ *Kamil${rang} complet* · ${riwaya} · ${jour}\n${total} ${bas} sur ${total}${lecteurs?' · '+compte:''}${K.rd.length===1&&K.k===1&&K.el?' · '+KC.duree(K.el/60).slice(1):''}`
  +(detail&&!K.z&&recap().some(x=>x.includes(' · '))?'\n\n'+recap().join('\n'):'')+'\n\nQu’Allah accepte cette lecture collective.\nTURÂTH · Khatm Kamil';
 const barre='▓'.repeat(Math.round(T.pct/10)).padEnd(10,'░'),ouvert=K.o&&!K.z;
 return `${tete}\n${rang?`Kamil${rang} · `:''}${riwaya} · ${jour}\n${barre} ${T.pct} %\n${finies.length} ${(finies.length>1?us:U).toLowerCase()} terminé${e}${finies.length>1?'s':''} sur ${total}${lecteurs?' · '+compte:''}`
  +(detail?'':`\n${cours.length} en lecture · ${nb(libres.length,'libre')}`)+(K.du&&!K.z?`\nÀ terminer avant ${quand(new Date(K.du*6e4))}`:'')
  +bloc(`⬜ *Encore libres (${libres.length})*`,libres.length?[...(libres.length>12?[serie(libres)]:libres.map(x=>ligne(x))),...(lien&&ouvert?[`Pour ${K.av===2?'demander':'prendre'} une part : ${lien}`]:[])]:[])
  +(detail?bloc(`⏳ *En lecture (${cours.length})*`,cours.length>40?parNom(cours):cours.map(x=>ligne(x,[nom(x),x.st===3?'à confirmer':''].filter(Boolean).join(', '))))+bloc(`✅ *Terminé${e}s (${finies.length})*`,finies.length?recap():[]):'')
  +'\n\nTURÂTH · Khatm Kamil';
}
/* Aperçu à l'écran : le gras de WhatsApp devient du gras, l'adresse reste du texte. */
const apercu=t=>KC.esc(t).replace(/\*([^*\n]+)\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
return{texte,apercu,faits,plages,quand};
})(typeof KC==='undefined'?require('./commun.js'):KC);
if(typeof module!=='undefined')module.exports=KamilBilan;
