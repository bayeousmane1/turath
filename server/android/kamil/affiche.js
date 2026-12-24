/* Khatm Kamil : affiche et billets à imprimer. Un seul dessin SVG, sans image ni police extérieure. */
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
return{affiche,billets,lignes};
})(typeof KC==='undefined'?require('./commun.js'):KC,typeof KV==='undefined'?require('./vues.js'):KV,typeof KamilQR==='undefined'?require('./qr.js'):KamilQR);
if(typeof module!=='undefined')module.exports=KamilAffiche;
