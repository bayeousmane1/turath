/* Khatm Kamil : affiche et billets à imprimer, image du bilan. Des dessins SVG, sans image ni police extérieure. */
const KamilAffiche=((KC,KV,QR)=>{'use strict';
const{esc}=KC;
// Coupe un titre en lignes ; SVG ne le fait pas de lui-même.
function lignes(t,large,max=3){
 const o=[''];
 for(const m of String(t).split(' ')){const d=o.length-1;if(o[d]&&(o[d]+' '+m).length>large&&o.length<max)o.push(m);else o[d]+=(o[d]?' ':'')+m}
 return o;
}
const qr=(lien,x,y,c)=>`<rect x="${x-26}" y="${y-26}" width="${c+52}" height="${c+52}" rx="34" fill="#fff" stroke="#c8973e" stroke-width="5"/><rect x="${x-40}" y="${y-40}" width="${c+80}" height="${c+80}" rx="44" fill="none" stroke="#c8973e" stroke-width="2"/><svg x="${x}" y="${y}" width="${c}" height="${c}" viewBox="0 0 100 100">${QR.svg(lien).replace('<svg ','<svg width="100" height="100" ')}</svg>`;
const coin=(x,y,sx,sy)=>`<g transform="translate(${x} ${y}) scale(${sx*1.7} ${sy*1.7})" fill="none" stroke="#c8973e" stroke-width="1.1"><path d="M3 57V22C3 10 10 3 22 3H57M9 48V24C9 14 14 9 24 9H48M9 24C20 24 24 20 24 9M15 34C28 32 32 28 34 15M3 40C10 40 14 44 15 50M40 3C40 10 44 14 50 15"/><circle cx="17" cy="17" r="2.4" fill="#c8973e" stroke="none"/></g>`;
const texte=(x,y,t,o='')=>`<text x="${x}" y="${y}" text-anchor="middle" ${o}>${t}</text>`;
const LIVRE='font-family="Georgia,\'Noto Serif\',serif" font-weight="700"',SANS='font-family="system-ui,Roboto,\'Noto Sans\',sans-serif"';
/* Affiche au format A4 : 1000 × 1414. o = {titre, sous, lien, adresse, code}. */
function affiche(o){
 // Le bas est fixe ; le QR prend toute la place que le titre laisse.
 const T=lignes(o.titre,o.titre.length>44?28:22),pas=T.length>2?58:70,h=T.length*pas,q=Math.min(560,636-h),y=(438+h+1146-q)/2;
 const e=(n,x,t1,t2)=>`<g transform="translate(${x} 1204)"><circle r="27" fill="#0b4a3b" stroke="#c8973e" stroke-width="2.500"/>${texte(0,10,n,`${LIVRE} font-size="30" fill="#f7dc9b"`)}${texte(0,62,t1,`${SANS} font-size="25" font-weight="700" fill="#12352c"`)}${texte(0,91,t2,`${SANS} font-size="20" fill="#5b4c30"`)}</g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="ka" viewBox="0 0 1000 1414" role="img" aria-label="Affiche : ${esc(o.titre)}"><rect width="1000" height="1414" fill="#fffdf7"/>
<path d="M0 0H1000V300Q500 372 0 300Z" fill="#0b4a3b"/><path d="M0 312Q500 384 1000 312" fill="none" stroke="#c8973e" stroke-width="4"/>
<g fill="none" stroke="#dcb05a" stroke-opacity=".5"><path d="${KV.etoile(16,7,108,500)}" transform="translate(0 -372)" stroke-width="1"/><path d="${KV.etoile(16,5,108,500)}" transform="translate(0 -372)" stroke-width="1.6"/></g>
<path d="${KV.khatam(62,500)}" transform="translate(0 -372)" fill="#062c23" stroke="#dcb05a" stroke-width="3"/>${texte(500,145,'ختم','font-family="\'Noto Naskh Arabic\',\'Scheherazade New\',serif" font-size="44" fill="#f7dc9b"')}
${texte(500,288,'KHATM KAMIL',`${SANS} font-size="33" font-weight="700" letter-spacing="9" fill="#f7dc9b"`)}
${coin(26,1392,1,-1)}${coin(974,1392,-1,-1)}
${T.map((l,i)=>texte(500,424+i*pas,esc(l),`${LIVRE} font-size="${T.length>2?50:60}" fill="#0b4a3b"`)).join('')}
${texte(500,410+h,esc(o.sous),`${SANS} font-size="25" fill="#7a5615"`)}
${qr(o.lien,500-q/2,y,q)}
${e(1,220,'Scannez','avec l’appareil photo')}${e(2,500,'Prenez une part','un seul appui suffit')}${e(3,780,'Lisez, validez','le texte s’ouvre')}
${texte(500,1342,'Sans application, sans compte',`${LIVRE} font-size="29" fill="#0b4a3b"`)}
${texte(500,1381,`${esc(o.adresse)}   ·   code <tspan font-weight="800" letter-spacing="4" fill="#0b4a3b">${o.code}</tspan>`,`${SANS} font-size="22" fill="#5b4c30"`)}</svg>`;
}
/* Billets à découper : un par part libre, avec son propre QR. */
const billets=(k,l,lien)=>`<div class="ka-billets">${l.map(x=>{const p=KC.portee(k.r,x.a,x.b);return `<div class="ka-b"><div class="ka-t"><small>${esc(k.t)}</small><b>${KC.titre(k,x.a,x.b)}</b><span>${p.noms}</span><i>${p.exact} · ${KC.temps(k.r,x.a,x.b)}</i><em>Scannez pour lire et valider</em></div>${QR.svg(lien+'/'+x.a)}</div>`}).join('')}</div>`;
/* Bilan en image, 1080 × 1350. o = {K, T le tour, titre, sous, lecteurs, pied}. Aucun nom : seulement où en est la lecture. */
function bilan(o){
 const{K,T}=o,g=KV.groupes(K,T),n=g.length,plein=T.finis===T.total,L=lignes(o.titre,o.titre.length>40?34:26,2),c=n<=10?n:n<=30?10:n<=60?15:20,pas=920/c,r=Math.min(pas-10,96),rangs=Math.ceil(n/c),h=rangs*(r+10),y=952+(296-h)/2;
 const etat=[T.p.filter(x=>x.st===2).length,T.p.filter(x=>x.st%2).length,T.p.filter(x=>!x.st).length],fem=['sourate','page','carte'].includes(K.m),arc=2*Math.PI*142;
 const compteurs=plein?`${texte(540,884,`${T.total} ${KC.unite(K,2).toLowerCase()} lu${fem?'es':'s'}${o.lecteurs?` par ${o.lecteurs} lecteur${o.lecteurs>1?'s':''}`:''}`,`${LIVRE} font-size="46" fill="#0b4a3b"`)}`
  :[[`terminé${fem?'e':''}s`,etat[0],'#0b4a3b'],['en lecture',etat[1],'#a87527'],['libres',etat[2],'#7b715b']].map(([t,v,f],i)=>texte(240+i*300,864,v,`${LIVRE} font-size="62" fill="${f}"`)+texte(240+i*300,906,t,`${SANS} font-size="27" fill="#5b4c30"`)).join('');
 const cases=g.map((x,i)=>{
  const x0=80+(i%c)*pas+(pas-r)/2,y0=y+Math.floor(i/c)*(r+10),st=x.st===2?2:x.libre?0:1,s=Math.min(r*.42,38);
  return `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${r.toFixed(1)}" height="${r.toFixed(1)}" rx="${(r*.22).toFixed(1)}" fill="${['#fffdf7','#f3dfb0','#0b4a3b'][st]}" stroke="${['#d3c8ab','#c8973e','#0b4a3b'][st]}" stroke-width="2.500"/>${x.st!==2&&x.part>0?`<rect x="${(x0+r*.16).toFixed(1)}" y="${(y0+r*.8).toFixed(1)}" width="${(r*.68*x.part).toFixed(1)}" height="${(r*.09).toFixed(1)}" rx="2" fill="#0b4a3b"/>`:''}${texte((x0+r/2).toFixed(1),(y0+r/2+s*.35).toFixed(1),x.n,`${SANS} font-size="${s.toFixed(1)}" font-weight="700" fill="${['#8a7f66','#6b4a12','#f7dc9b'][st]}"`)}`;
 }).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" class="ka" viewBox="0 0 1080 1350" role="img" aria-label="Bilan : ${esc(o.titre)}, ${T.pct} %"><rect width="1080" height="1350" fill="#fffdf7"/>
<path d="M0 0H1080V506Q540 636 0 506Z" fill="#0b4a3b"/><path d="M0 520Q540 650 1080 520" fill="none" stroke="#c8973e" stroke-width="4"/>
${coin(34,34,1,1)}${coin(1046,34,-1,1)}
${texte(540,92,'KHATM KAMIL',`${SANS} font-size="29" font-weight="700" letter-spacing="8" fill="#dcb05a"`)}
${L.map((l,i)=>texte(540,172+i*62,esc(l),`${LIVRE} font-size="${L.length>1?50:58}" fill="#fffdf7"`)).join('')}
${texte(540,L.length>1?290:236,esc(o.sous),`${SANS} font-size="29" fill="#d9e6dd"`)}
<g fill="none" stroke="#dcb05a"><path d="${KV.etoile(16,7,214,540)}" transform="translate(0 -10)" stroke-width="1" stroke-opacity=".55"/><path d="${KV.etoile(16,5,214,540)}" transform="translate(0 -10)" stroke-width="1.8"/></g>
<circle cx="540" cy="530" r="170" fill="#062c23" stroke="#dcb05a" stroke-width="2.500"/><circle cx="540" cy="530" r="142" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="20"/><circle cx="540" cy="530" r="142" fill="none" stroke="#dcb05a" stroke-width="20"${T.pct?' stroke-linecap="round"':''} stroke-dasharray="${(arc*T.pct/100).toFixed(1)} ${arc.toFixed(1)}" transform="rotate(-90 540 530)"/>
${texte(540,548,`${T.pct}<tspan font-size="42"> %</tspan>`,`${LIVRE} font-size="84" fill="#f7dc9b"`)}${texte(540,596,`${T.finis} / ${T.total}`,`${SANS} font-size="30" fill="#d9e6dd"`)}
${compteurs}
${cases}
${texte(540,1296,esc(o.pied),`${SANS} font-size="26" fill="#5b4c30"`)}</svg>`;
}
return{affiche,billets,bilan,lignes};
})(typeof KC==='undefined'?require('./commun.js'):KC,typeof KV==='undefined'?require('./vues.js'):KV,typeof KamilQR==='undefined'?require('./qr.js'):KamilQR);
if(typeof module!=='undefined')module.exports=KamilAffiche;
