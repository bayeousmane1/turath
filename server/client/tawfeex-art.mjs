// Les dessins de Tawfeex : rosaces, arches, astres, ondes et icônes. Tout se calcule sur l'appareil, rien ne se télécharge.
// Chaque dessin est une petite image SVG autonome, gardée en mémoire après le premier calcul.

// ---- Couleurs ----
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mele=(a,b,t)=>{const A=rgb(a),B=rgb(b);return '#'+A.map((x,i)=>Math.round(x+(B[i]-x)*t).toString(16).padStart(2,'0')).join('')};
const eclaire=([base,clair,sombre],b)=>b>=0?mele(base,clair,b):mele(base,sombre,-b);
export const TONS=['emeraude','nuit','bordeaux','ocre','violet','canard','corail','ivoire'];
const PAL={
 emeraude:{fond:'#06281f',a:['#1f8f6b','#8ff0c4','#0a4a36'],b:['#d9b45f','#fff3c4','#7a5416'],c:['#0f5a43','#2f9f78','#063226'],coeur:['#0f5a43','#05261c']},
 nuit:{fond:'#070f2b',a:['#3566c4','#b9d6ff','#13265f'],b:['#d9b45f','#fff3c4','#7a5416'],c:['#1b3a86','#4f83dd','#0c1d4e'],coeur:['#1b3a86','#08112f']},
 bordeaux:{fond:'#2a0713',a:['#b3324f','#ffb3b8','#5a0f26'],b:['#e0b566','#fff1c6','#83551a'],c:['#7d1b38','#c14a63','#420b1d'],coeur:['#8a1f3e','#2e0815']},
 ocre:{fond:'#3a1c05',a:['#d9822b','#ffd99a','#7d3c0b'],b:['#fbe7b4','#fffdf0','#b8873b'],c:['#a5551a','#e09a48','#5a2a08'],coeur:['#a5551a','#3f1d05']},
 violet:{fond:'#1c0a33',a:['#7d4cc2','#dcc2ff','#37196e'],b:['#e0b566','#fff1c6','#83551a'],c:['#4d2a8c','#8d63d3','#26104f'],coeur:['#56309a','#1d0b38']},
 canard:{fond:'#04252c',a:['#1c93a3','#a5f0f2','#0a4a57'],b:['#f0a35e','#ffe3bf','#93501b'],c:['#0f6472','#37aab8','#063640'],coeur:['#10697a','#052a33']},
 corail:{fond:'#34100c',a:['#e2684a','#ffd0b8','#8a2a18'],b:['#f7dca2','#fffbe6','#ad7c30'],c:['#a83e28','#ea8465','#5e1c10'],coeur:['#b0432b','#3a120c']},
 olive:{fond:'#1d2406',a:['#8d9b2f','#eaf0a0','#47510f'],b:['#e0b566','#fff1c6','#83551a'],c:['#5f6b1b','#a0ae45','#30380a'],coeur:['#66731d','#20270a']}
};
const PALETTES=Object.keys(PAL);
const FOND={emeraude:['#137455','#0a4132','#042419'],nuit:['#2a51a0','#0e2150','#050b23'],bordeaux:['#97304c','#531329','#280713'],ocre:['#c07a24','#7c4510','#3a1d05'],
 violet:['#6a41ab','#321a5e','#150829'],canard:['#13788a','#07414e','#032129'],corail:['#c2573a','#7a2a18','#37100a'],ivoire:['#fffdf6','#f6ecd2','#e2cf9f']};
const OR=['#c9993f','#fff4c9','#6b4711'],LAPIS=['#24489c','#7fa9f5','#0c1c50'],TURQ=['#1c8f93','#9cf0e6','#08444c'],GRENAT=['#9c2743','#ff9fa8','#4a0c20'],VERT=['#15795a','#7fe3b8','#063a2a'];

// ---- Géométrie ---- La lumière vient d'en haut à gauche.
const n2=x=>{const s=String(Math.round(x*100)/100);return s==='-0'?'0':s};
const pol=(r,a)=>{const t=(a-90)*Math.PI/180;return [r*Math.cos(t),r*Math.sin(t)]};
const ligne=p=>'M'+p.map(([x,y])=>n2(x)+' '+n2(y)).join('L');
const poly=p=>ligne(p)+'Z';
const facette=(a,cote)=>Math.cos((a+90*cote+42)*Math.PI/180);
const cercle=(r,x=0,y=0)=>`M${n2(x-r)} ${n2(y)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2*r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2*r)} 0`;
// Les facettes de même couleur ne font qu'un tracé : une rosace pèse deux Ko.
const peindre=faces=>{const m=new Map();for(const [c,d] of faces)m.set(c,(m.get(c)||'')+d);return [...m].map(([c,d])=>`<path fill="${c}" d="${d}"/>`).join('')};
const trait=(d,c,e,plus='')=>`<path fill="none" stroke="${c}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"${plus} d="${d}"/>`;
const tours=(n,dec,fn)=>Array.from({length:n},(_,i)=>fn(360/n*i+dec,i));
function petales(n,r0,r1,r2,r3,pal,{k1=.92,k2=.9,dec=0,bord,ep=.5,force=.8}={}){
 const w=180/n,faces=[];let d='';
 tours(n,dec,a=>{
  const bas=pol(r0,a),haut=pol(r3,a),c=s=>[pol(r1,a+s*k1*w),pol(r2,a+s*k2*w)];
  for(const s of [1,-1])faces.push([eclaire(pal,facette(a,s)*force),poly([bas,...c(s),haut])]);
  d+=poly([bas,...c(1),haut,...c(-1).reverse()]);
 });
 return peindre(faces)+(bord?trait(d,bord,ep):'');
}
const contour=(n,ri,re,dec=0)=>poly(tours(n,dec,a=>[pol(re,a),pol(ri,a+180/n)]).flat());
function etoile(n,ri,re,pal,{dec=0,bord,ep=.5,force=.85}={}){
 const faces=[];
 tours(n,dec,a=>{for(const s of [1,-1])faces.push([eclaire(pal,facette(a,s)*force),poly([[0,0],pol(ri,a+s*180/n),pol(re,a)])])});
 return peindre(faces)+(bord?trait(contour(n,ri,re,dec),bord,ep):'');
}
function lobes(n,r,haut,dec=0){
 const w=180/n;let d='';
 tours(n,dec,(a,i)=>{const A=pol(r,a-w),B=pol(r,a+w),c=Math.hypot(A[0]-B[0],A[1]-B[1])/2,q=n2((c*c+haut*haut)/(2*haut));
  d+=(i?'L':'M')+n2(A[0])+' '+n2(A[1])+`A${q} ${q} 0 0 1 ${n2(B[0])} ${n2(B[1])}`});
 return d+'Z';
}
const perles=(n,r,q,dec=0)=>tours(n,dec,a=>cercle(q,...pol(r,a))).join('');
const rayons=(n,r1,r2,dec=0)=>tours(n,dec,a=>ligne([pol(r1,a),pol(r2,a)])).join('');

// ---- Images ----
const DEGRADES='<linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".3" stop-color="#e9cc82"/><stop offset=".55" stop-color="#b98a34"/><stop offset=".78" stop-color="#f0d897"/><stop offset="1" stop-color="#9a7120"/></linearGradient>';
export const uri=svg=>'data:image/svg+xml,'+encodeURIComponent(svg).replace(/%20/g,' ').replace(/%3D/g,'=').replace(/%3A/g,':').replace(/%2F/g,'/').replace(/%2C/g,',');
const dessin=(boite,corps,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${boite}"><defs>${DEGRADES}${defs}</defs>${corps}</svg>`;
const memoire=new Map();
const garde=(cle,fn)=>{let v=memoire.get(cle);if(v===undefined){v=uri(fn());if(memoire.size>600)memoire.clear();memoire.set(cle,v)}return v};
// Le même identifiant donne toujours le même nombre : la rosace d'un membre ne change jamais.
export function hasard(texte){let x=2166136261;for(const c of String(texte)){x^=c.codePointAt(0);x=Math.imul(x,16777619)}x^=x>>>15;x=Math.imul(x,2246822507);x^=x>>>13;return x>>>0}
export const initiale=nom=>{const l=Array.from(String(nom||'').replace(/^[^\p{L}\p{N}]+/u,''))[0]||'✦';return l.toLocaleUpperCase('fr')};
const echappe=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// L'emblème d'un membre : une rosace à lui, avec son initiale.
export function embleme(id,nom,grand=false){
 const lettre=initiale(nom);
 return garde('e'+(grand?1:0)+lettre+id,()=>{
  const x=hasard(id),pal=PALETTES[x%8],n=[8,10,12,14,16][(x>>>3)%5],forme=(x>>>7)%3,dec=((x>>>10)%2)*90/n,q=PAL[pal],or='#f3dfa6';
  const texte=(y,t)=>`<text y="${y}" font-size="${t}" font-family="Georgia,'Noto Serif',serif" font-weight="700" text-anchor="middle" fill="#fff3cf">${echappe(lettre)}</text>`;
  let o=`<circle r="50" fill="url(#or)"/><circle r="48" fill="${q.fond}"/>`;
  if(!grand){
   if(forme===0)o+=etoile(n,30,47.2,q.b,{dec:dec+180/n})+petales(n,22,34,40,47.4,q.a,{k1:.98,k2:.62,dec,bord:or,ep:.7});
   else if(forme===1)o+=petales(n,20,31,43,46.8,q.a,{k1:.96,k2:.96,dec,bord:or,ep:.7})+etoile(n,27,37,q.b,{dec:dec+180/n});
   else o+=etoile(n,31,47.2,q.a,{dec,bord:or,ep:.6})+etoile(n,27,38.5,q.b,{dec:dec+180/n});
   o+='<circle r="28.4" fill="url(#or)"/><circle r="26.4" fill="url(#coeur)"/>'+texte(11.6,34);
  }else{
   o+=`<path fill="${or}" opacity=".9" d="${perles(2*n,45.4,.62,dec+90/n)}"/>`+trait(lobes(2*n,42.6,2.2,dec),or,.35,' stroke-opacity=".55"');
   if(forme===0)o+=etoile(n,33,42.4,q.c,{dec:dec+180/n,bord:or,ep:.3})+petales(n,20,31.5,37,42.6,q.a,{k1:.97,k2:.6,dec,bord:or,ep:.42})+etoile(n,21,31,q.b,{dec:dec+180/n,bord:'#fff6d8',ep:.2});
   else if(forme===1)o+=petales(n,19,30,39.5,42.6,q.a,{k1:.96,k2:.95,dec,bord:or,ep:.42})+etoile(n,25,34,q.b,{dec:dec+180/n,bord:'#fff6d8',ep:.2})+etoile(n,21,28,q.c,{dec,bord:or,ep:.25});
   else o+=etoile(n,31,42.8,q.a,{dec,bord:or,ep:.4})+etoile(n,27,36.5,q.b,{dec:dec+180/n,bord:'#fff6d8',ep:.2})+etoile(n,22,30,q.c,{dec,bord:or,ep:.25});
   o+='<circle r="21.4" fill="url(#or)"/><circle r="20.3" fill="url(#coeur)"/>'+trait(cercle(18.7),or,.3,' stroke-opacity=".7"')+texte(8.6,25);
  }
  return dessin('-50 -50 100 100',o,`<radialGradient id="coeur" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${q.coeur[0]}"/><stop offset="1" stop-color="${q.coeur[1]}"/></radialGradient>`);
 });
}
// L'astre : la grande rosace enluminée des pages à défiler, une par encre.
const ASTRES={emeraude:[OR,VERT,LAPIS],nuit:[OR,LAPIS,TURQ],bordeaux:[OR,GRENAT,TURQ],ocre:[VERT,OR,GRENAT],violet:[OR,['#6a3fb0','#d9bdff','#2c1458'],TURQ],canard:[OR,TURQ,GRENAT],corail:[LAPIS,OR,GRENAT],ivoire:[OR,LAPIS,VERT]};
export const astre=ton=>garde('s'+ton,()=>{
 const [un,deux,trois]=ASTRES[ton]||ASTRES.nuit,n=16,or='#f3dfa6';
 return dessin('-100 -100 200 200',
  trait(rayons(2*n,83,96)+rayons(2*n,83,90,90/n),'#e9cc82',.32,' opacity=".85"')+`<path fill="${or}" d="${perles(2*n,96.6,.85)}${perles(2*n,90.6,.5,90/n)}"/>`
  +trait(lobes(2*n,79.5,4.6),or,.5,' opacity=".9"')+`<path fill="#e9cc82" fill-opacity=".14" stroke="${or}" stroke-width=".3" stroke-opacity=".7" d="${lobes(2*n,77.4,3.6)}"/>`
  +etoile(n,61,78,deux,{dec:180/n,bord:or,ep:.35})+petales(n,37,57,67,79,un,{k1:.98,k2:.66,bord:'#fff3c9',ep:.4,force:.92})+etoile(n,38,57.5,trois,{dec:180/n,bord:or,ep:.35})
  +petales(n,17,31,36,43.5,deux,{k1:.97,k2:.72,bord:or,ep:.35})+etoile(n,17,29,un,{dec:180/n,bord:'#fff3c9',ep:.25,force:.9})
  +'<circle r="16.6" fill="url(#or)"/><circle r="15.7" fill="#0a1735"/>'+etoile(8,9.6,14.6,un,{bord:'#fff3c9',ep:.25,force:.92})+'<circle r="3.4" fill="#0a1735"/><circle r="2" fill="#fff3c9"/>');
});
// Le même au trait, posé en filigrane.
export const filigrane=(encre='#f3dfa6')=>garde('t'+encre,()=>{
 const n=16,w=180/n;let d=lobes(2*n,79.5,4.6)+lobes(2*n,77.4,3.6)+contour(n,61,78,w)+contour(n,38,57.5,w)+contour(n,17,29,w)+cercle(16.6)+cercle(81.8)+rayons(2*n,83,96)+rayons(2*n,83,90,90/n);
 tours(n,0,a=>{d+=poly([pol(37,a),pol(57,a+.98*w),pol(67,a+.66*w),pol(79,a),pol(67,a-.66*w),pol(57,a-.98*w)])+poly([pol(17,a),pol(31,a+.97*w),pol(36,a+.72*w),pol(43.5,a),pol(36,a-.72*w),pol(31,a-.97*w)])});
 return dessin('-100 -100 200 200',trait(d,encre,.55)+`<path fill="${encre}" d="${perles(2*n,96.6,.8)}${perles(2*n,90.6,.5,90/n)}"/>`);
});
// Une arche : la porte d'un sujet ou d'un rayon du Marché.
const ARC='M1.5 63V29.5C1.5 17 17.5 13.5 29 1.5C40.5 13.5 56.5 17 56.5 29.5V63A2.5 2.5 0 0 1 54 65.5H4A2.5 2.5 0 0 1 1.5 63Z',ARC2='M5 62V30.5C5 20 18.5 16.5 29 6.2C39.5 16.5 53 20 53 30.5V62Z';
export const arche=(ton,icone,choisie=false)=>garde('a'+ton+icone+(choisie?1:0),()=>{
 const [a,b,c]=FOND[ton]||FOND.emeraude,clair=ton==='ivoire',encre=choisie||clair?'#12382b':'#f8e9bd';
 const signe=icone==='astre'?`<g transform="translate(29 39) scale(.2)">${etoile(16,61,78,LAPIS,{dec:11.25})}${petales(16,37,57,67,79,OR,{k1:.98,k2:.66,force:.92})}${etoile(16,38,57.5,GRENAT,{dec:11.25})}<circle r="30" fill="url(#or)"/><circle r="17" fill="#0a1735"/></g>`
  :icone?`<svg x="${choisie?14:16}" y="${choisie?24:26}" width="${choisie?30:26}" height="${choisie?30:26}" viewBox="0 0 24 24">${trait(ICONES[icone]||ICONES.etoile,encre,1.7)}</svg>`:'';
 return dessin('0 0 58 67',choisie?`<path fill="url(#or)" stroke="#8a6416" stroke-width=".8" d="${ARC}"/>${trait(ARC2,'#6b4711',.9,' stroke-opacity=".55"')}${signe}`
  :`<path fill="url(#fond)" stroke="#d9b45f" stroke-width="1.1" d="${ARC}"/>${trait(ARC2,clair?'#8a6416':'#f3dfa6',.8,' stroke-opacity=".4"')}${signe}`,
  `<linearGradient id="fond" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`);
});
// Le cachet de la réponse retenue, le sceau du savant vérifié, le bouton Publier.
export const cachet=()=>garde('cachet',()=>dessin('-26 -26 52 52',`<path fill="url(#or)" stroke="#7a5416" stroke-width=".7" d="${contour(12,20.5,25)}"/><circle r="17" fill="#0d4a37" stroke="#fff3c9"/>${trait('M-7.5 .5L-2.2 5.8L7.8 -5.2','#f8e4ae',3.4)}`));
export const sceau=()=>garde('sceau',()=>dessin('-12 -12 24 24',`<path fill="url(#or)" stroke="#7a5416" stroke-width=".6" d="${contour(8,8.3,11.4)}"/>${trait('M-4.2 .3L-1.2 3.3L4.6 -3.1','#12382b',2.2)}`));
export const bouton=()=>garde('bouton',()=>dessin('-33 -33 66 66',`<circle r="32" fill="url(#or)"/><circle r="30.5" fill="#0d4a37"/>${etoile(12,24.5,30,OR,{bord:'#fff3c9',ep:.4})}<circle r="22.5" fill="url(#or)"/><circle r="21" fill="url(#disque)"/><svg x="-12" y="-12" width="24" height="24" viewBox="0 0 24 24">${trait(ICONES.calame,'#3c2a06',1.7)}</svg>`,
 '<radialGradient id="disque" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff8dc"/><stop offset=".45" stop-color="#ecd08a"/><stop offset="1" stop-color="#c1933c"/></radialGradient>'));
// La marque de TURÂTH, à huit branches.
export const marque=(encre='#f3dfa6')=>garde('marque'+encre,()=>dessin('-25 -25 50 50',tours(8,0,a=>`<g transform="rotate(${a})">${trait('M0-23 7-10 0 1-7-10Z M0-18 3-10 0-5-3-10Z',encre,1.25)}</g>`).join('')+`<circle r="4" fill="${encre}"/>`));
// Un coin de cadre, pour les pages écrites.
export const coin=()=>garde('coin',()=>{let d='';for(const a of [101.25,123.75,146.25,168.75])d+=poly([pol(12,a),pol(25,a+10.6),pol(31,a+7),pol(37.5,a),pol(31,a-7),pol(25,a-10.6)]);for(const r of [12,40.5,43])d+=`M${r} 0A${r} ${r} 0 0 1 0 ${r}`;return dessin('0 0 44 44',trait(d,'#f3dfa6',.9))});
// L'objet d'une annonce sans photo : l'icône de son rayon, en grand, gravée d'or.
export const gravure=(ton,icone)=>garde('g'+ton+icone,()=>{
 const [a,b,c]=FOND[ton]||FOND.ocre;
 return dessin('0 0 200 200',`<rect width="200" height="200" fill="url(#fond)"/><g transform="translate(100 100)" opacity=".34">${trait(lobes(24,74,5)+lobes(24,70,4)+contour(12,52,68,15)+contour(12,34,50),'#f3dfa6',.8)}</g><circle cx="100" cy="100" r="35" fill="${c}" stroke="#d9b45f"/>`
  +`<svg x="74" y="74" width="52" height="52" viewBox="0 0 24 24">${trait(ICONES[icone]||ICONES.etiquette,'#f3dfa6',1.3)}</svg>`,
  `<radialGradient id="fond" cx=".2" cy="0" r="1.2"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`);
});
// L'onde d'une voix : autour de l'emblème, ou en ligne. o : une hauteur par signe, de 0 à z.
export const hauteurs=(o,n)=>{const h=Array.from(String(o||''),c=>parseInt(c,36)/35).filter(x=>x>=0);if(!h.length)return Array(n).fill(.3);
 return Array.from({length:n},(_,i)=>{const x=i*(h.length-1)/Math.max(1,n-1),a=Math.floor(x);return Math.max(.08,h[a]+((h[a+1]??h[a])-h[a])*(x-a))})};
export const ondeRonde=(o,encre)=>garde('r'+encre+o,()=>dessin('-84 -84 168 168',trait(cercle(48.5),encre,.8,' stroke-opacity=".35"')+trait(hauteurs(o,72).map((x,i)=>ligne([pol(52,5*i),pol(54+26*x,5*i)])).join(''),encre,2.5)));
export const ondeDroite=(o,encre)=>garde('d'+encre+o,()=>dessin('0 0 230 30',trait(hauteurs(o,46).map((x,i)=>{const q=Math.max(1.5,x*13.5);return `M${5*i+2.5} ${n2(15-q)}V${n2(15+q)}`}).join(''),encre,2.6)).replace('<svg ','<svg preserveAspectRatio="none" '));

// ---- Icônes au trait, grille de 24 ----
export const ICONES={
 retour:'M14.5 5.5 8 12l6.5 6.5',recherche:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',cloche:'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 2H4.2zM10 21.5h4M12 2.8V5',
 coeur:'M12 20.3C7 16.3 3.2 13 3.2 8.9c0-2.7 2.1-4.7 4.6-4.7 1.7 0 3.300.9 4.2 2.500.9-1.6 2.5-2.5 4.2-2.5 2.5 0 4.6 2 4.6 4.7 0 4.1-3.8 7.4-8.8 11.4z',
 repondre:'M5.5 4.5h13a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-6.8L7 20.7V17H5.5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2zM8 9h8M8 12.5h5',garder:'M6.5 3.5h11a1 1 0 0 1 1 1v16L12 16l-6.5 4.5v-16a1 1 0 0 1 1-1z',
 partager:'M13 5.2 20.8 12 13 18.8V15C8.5 14.8 5.5 16.2 3.2 19.3 3.9 13.7 7 9.6 13 9z',envoyer:'M20.5 3.5 3 10.3l7 3 3.2 7.2zM10 13.3 20.5 3.5',lecture:'M8 5.2v13.6L18.8 12z',pause:'M8.5 5.5v13M15.5 5.5v13',arret:'M6.5 6.5h11v11h-11z',
 micro:'M9 5.5a3 3 0 0 1 6 0V11a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7',photo:'M4 7.5h3.5L9.3 5h5.4l1.8 2.5H20v12H4zM15.8 13.3a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0Z',
 dorer:'M3.5 19.5 9 5.5l5.5 14M5.3 15h7.4M18.2 3.5l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z',calame:'M4.5 19.5l2.2-6L17.2 3l3.8 3.8L10.5 17.3zM6.7 13.5l3.8 3.8M4.5 19.5l3.4-3.4',
 fil:'M5 9h14v11.5H5zM7 6h10M9 3h6M8.5 13h7M8.5 16.5h4',marche:'M4 9.5 5.7 4h12.6L20 9.5M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0M5.7 12.5v8h12.6v-8M10 20.5V16h4v4.5',
 messages:'M3.5 6h17v12.5h-17zM3.8 6.5 12 13l8.2-6.5',lieu:'M12 21.3c4.5-4.8 6.8-8.5 6.8-11.5a6.8 6.8 0 0 0-13.6 0c0 3 2.3 6.7 6.8 11.5zM14.4 9.8a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0z',
 coche:'M5 12.8l4.7 4.7L19 7',reglages:'M3.5 7.5H12m5 0h3.5M3.5 16.5H7m5 0h8.5M17 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM12 16.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',bas:'M6.5 9.5 12 15l5.5-5.5',droite:'M9.5 5.5 16 12l-6.5 6.5',
 fermer:'M6 6l12 12M18 6 6 18',plus:'M12 5v14M5 12h14',livre:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14M5 9.5h3m8 0h3M5 13h3m8 0h3',
 chapelet:'M16.7 4.9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM10.3 4.9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM20 8.9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM7 8.9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM18.7 13a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM8.3 13a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM13.5 15.2a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM12 16.7v1.3M12 18l-1.8 4M12 18v4M12 18l1.8 4',
 tenue:'M9 3.8c1 1.7 5 1.7 6 0l5 3 2 6.7-3.7 1.1-.9-2.600.4 8.7H6.2l.4-8.7-.9 2.6L2 13.5l2-6.7zM12 5.2v5.5M10.3 7.5h3.4',parfum:'M9.5 8.5V6.2h5v2.3M10.5 6.2V3h3v3.2M8 8.5h8l2.8 3.7v8.3H5.2v-8.3zM8.7 13.5h6.6M12 13.5v3.5',panier:'M4 10h16l-1.5 9.5h-13zM8 10l3-6m5 6-3-6M9 13.5v3m6-3v3',
 lettre:'M16.5 9.5c0-2.5-1.3-4.5-3-4.5s-3.2 1.9-3.2 4 1.3 3.3 3 3.3 3.2-1 3.2-2.8Zm0 0c.6 5.5-3.7 9.3-11 9.3',services:'M14.6 5.3a4.2 4.2 0 0 0-5.3 5.3L3.8 16.1a2.5 2.5 0 0 0 0 3.5l.6.6a2.5 2.5 0 0 0 3.5 0l5.5-5.5a4.2 4.2 0 0 0 5.3-5.3l-2.6 2.6-3.3-.6-.8-3.4z',
 tout:'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',cercle:'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 20v-1a6 6 0 0 1 12 0v1zM5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19v-2q0-2 3-3m17 5v-2q0-2-3-3',
 tapis:'M5 3h14v18H5zM8 7.5 12 5l4 2.5V18H8zM5 1.5V3m4.7-1.5V3m4.6-1.5V3M19 1.5V3M5 21v1.5M9.7 21v1.5m4.6-1.5v1.5M19 21v1.5M12 9.5v5',note:'M9 17.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 0V5l11-2v12.5M20 15.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 8.5l11-2',
 voyage:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 16l2-6 6-2-2 6z',theiere:'M7 9.5h9l1.5 7.5c.3 2-1 3.5-3 3.5h-6c-2 0-3.3-1.5-3-3.5zM8 9.5C8 7 9.5 6 11.5 6S15 7 15 9.5M11.5 6V4M16.6 12c2-.3 2.9-1.5 3.9-3.5M6.3 12C4 11 2.5 12.2 3 14.2c.4 1.5 1.7 2.3 2.9 2.2',
 plume:'M20 4C11 4 6.5 9 5.5 17.5M20 4c0 8-4.5 12-12 12M4 20.5l1.5-3M9.5 11.5h6',page:'M6 3.5h12v17H6zM9.3 8h5.4M9.3 12h5.4M9.3 16h3',question:'M8.5 8.8c0-2.3 1.5-3.8 3.7-3.8s3.8 1.4 3.8 3.5c0 3-3.7 3-3.7 6M12.2 18.8v.2',
 etiquette:'M3.8 12.8V4.5h8.3l8.4 8.4-8.2 8.2zM9.3 8.8a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0Z',don:'M4 11.5h16V21H4zM3 7.5h18v4H3zM12 7.5V21M12 7.5C9 7.5 7 6.5 7 4.8 7 3.5 8 2.8 9 2.8c2 0 3 2.2 3 4.7Zm0 0c3 0 5-1 5-2.7 0-1.3-1-2-2-2-2 0-3 2.2-3 4.7Z',
 monde:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM2.8 12h18.4M12 2.5c3 2.8 4.3 6 4.3 9.5S15 18.7 12 21.5C9 18.7 7.7 15.5 7.7 12S9 5.3 12 2.5z',cadenas:'M6 11h12v9.5H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5v2.5',
 defiler:'M7 10.5 12 5.5l5 5M7 13.5l5 5 5-5',source:'M6 3.5h9l4 4v13H6zM14.5 3.8V8H19M9.3 12.5h5.8M9.3 16h4',suivre:'M10 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4ZM3 20.5v-1a7 7 0 0 1 11.5-5.3M18.5 14v6M15.5 17h6',
 personne:'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c0-9 15-9 15 0',famille:'M12 20.5C5 15.5 3 12.5 3 9.5L12 3l9 6.5c0 3-2 6-9 11zM9 13.5l3-2.5 3 2.5',coran:'M4 19.5V6.5L12 4l8 2.5v13L12 17zM12 4v13M7 9.5l2.5-.8M7 13l2.5-.8M14.5 8.7l2.500.8M14.5 12.2l2.500.8',
 etoile:'M12 2.4L14.3 6.4L18.8 5.2L17.6 9.7L21.6 12L17.6 14.3L18.8 18.8L14.3 17.6L12 21.6L9.7 17.6L5.2 18.8L6.4 14.3L2.4 12L6.4 9.7L5.2 5.2L9.7 6.4z',histoire:'M12 7v5l3.5 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4v4h4',manuscrit:'M6 3.5h10.5a2.5 2.5 0 0 1 2.5 2.5v12.5a2 2 0 0 1-4 0V17H4v1.5a2 2 0 0 0 2 2h11M6 3.5a2 2 0 0 0-2 2V8h2zM9 8h6.5M9 11.5h6.5',
 points:'M5.6 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0M12.7 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0M19.8 12a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0',oeil:'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',modifier:'M4.5 19.5l1-4L16.7 4.3l3 3L8.5 18.5zM14.5 6.5l3 3',corbeille:'M4.5 7h15M9 7V4h6v3M6.5 7l1 13.5h9l1-13.5M10 10.5v6.5m4-6.5V17',drapeau:'M5.5 21V4M5.5 4.5c5-2.5 8 2.5 13 0v9c-5 2.5-8-2.5-13 0',interdit:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM6 6l12 12',
 comparer:'M8 4 4 8l4 4M4 8h12M16 12l4 4-4 4M20 16H8',lune:'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',soleil:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
 archive:'M3.5 4.5h17v4.3h-17zM5.2 8.8v11h13.6v-11M9.5 12.5h5',sante:'M3 12.5h4l2.5-6.5 4 12 2.5-7 1.3 1.5H21',bouclier:'M12 3l8 3v6c0 5-3.5 7.7-8 9-4.5-1.3-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',economie:'M4 15a8 8 0 1 1 16 0M12 15l3.5-4.5M7 19h10',liste:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',image:'M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 5M15.5 8.8h.01',lien:'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 1 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1-1',quitter:'M14 4.5H4.5v15H14M10.5 12H21M17 8l4 4-4 4',horloge:'M12 7v5l3.3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',telephone:'M7 2.5h10v19H7zM11 18.5h2'
};
export const ETOILE='M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z';
