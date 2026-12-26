/* Heures de prière : les images à partager ou à imprimer. Le jour, le mois ou le Ramadan, sous le même ciel que l'écran, au nom de la mosquée
   ou du dahira si l'on veut. Tout est peint sur l'appareil ; la feuille d'envoi est celle des cartes (cartes/ui.js). Les heures arrivent ici
   déjà mises en mots par l'écran : l'image ne calcule rien, elle ne peut donc pas dire autre chose que lui. */
const PriereImage=(()=>{
'use strict';
const D=PriereCiel,{MIN}=PriereCoeur,{signer,arrondi}=CartesDessin;
/* Georgia dessine des chiffres anciens, qui montent et descendent : les heures prennent une police aux chiffres alignés. */
const SERIF="Georgia,'Noto Serif','Times New Roman',serif",CHIFFRES="'Noto Serif','Times New Roman',Times,serif",SANS="system-ui,'Segoe UI',Roboto,sans-serif",ARABE="'Noto Naskh Arabic','Amiri','Scheherazade New',serif";
const IVOIRE='#fff9ea',DOUX='#e6dcc2',OR='#f1d894',ENCRE='#12362b',GRIS='#4d5c55',BRUN='#7d560a';
const JOURS={statut:{nom:'Statut',l:1080,h:1920},portrait:{nom:'Portrait',l:1080,h:1350},carre:{nom:'Carré',l:1080,h:1080}};
const TABLES={feuille:{nom:'Feuille A4',l:1654,h:2339},statut:{nom:'Statut',l:1080,h:1920}};
const STYLES={soir:{nom:'Soir'},ciel:{nom:'Nuit'},aube:{nom:'Aube'},jour:{nom:'Jour'}};

/* ---- Écrire ---- */
/* Une ligne : elle rétrécit pour tenir dans « large » ; en dernier recours seulement, elle s'abrège. Un nom en arabe s'écrit de droite à gauche. */
function ecrit(g,t,x,y,{taille,gras=400,police=SANS,couleur=IVOIRE,cale='center',large=0,ecart=0,penche=false}){
 if(CartesCoeur.ARABE.test(t)){police=ARABE;ecart=0}
 // Le sens est celui de la première lettre, comme à l'écran : « Mosquée النور » reste une ligne française.
 g.direction=/^\P{L}*\p{Script=Arabic}/u.test(t)?'rtl':'ltr';g.textAlign=cale;g.textBaseline='alphabetic';g.fillStyle=couleur;g.globalAlpha=1;
 let s=taille;
 const pose=()=>{g.font=`${penche?'italic ':''}${gras} ${s}px ${police}`;if('letterSpacing' in g)g.letterSpacing=ecart+'px';return g.measureText(t).width};
 let w=pose();
 while(large&&w>large&&s>taille*.55){s-=1;w=pose()}
 while(large&&w>large&&t.length>4){t=t.replace(/…$/,'').slice(0,-1).trimEnd()+'…';w=pose()}
 g.fillText(t,x,y);if('letterSpacing' in g)g.letterSpacing='0px';
 return w;
}
/* Une note trop longue se plie en deux, à l'un de ses points : la coupe la plus égale. */
function plier(g,t,{taille,gras=400},large){
 g.font=`${gras} ${taille}px ${SANS}`;const w=x=>g.measureText(x).width,m=t.split(' · ');
 if(w(t)<=large||m.length<2)return [t];
 return m.slice(1).map((_,i)=>[m.slice(0,i+1).join(' · '),m.slice(i+1).join(' · ')]).reduce((a,b)=>Math.max(...b.map(w))<Math.max(...a.map(w))?b:a);
}
function plaque(g,x,y,l,h,r,fond,o,bord){
 arrondi(g,x,y,l,h,r);g.globalAlpha=o;g.fillStyle=fond;g.fill();
 if(bord){g.globalAlpha=bord;g.lineWidth=2;g.strokeStyle=OR;g.stroke()}
 g.globalAlpha=1;
}
function voile(g,x,y,l,h,haut,bas){
 const d=g.createLinearGradient(0,y,0,y+h);d.addColorStop(0,`rgba(4,23,15,${haut})`);d.addColorStop(1,`rgba(4,23,15,${bas})`);g.fillStyle=d;g.fillRect(x,y,l,h);
}
/* Un dessin de ciel.js, prêt à poser sur la toile. */
const dessin=(svg,l,h)=>new Promise((ok,non)=>{
 const i=new Image;i.onload=()=>ok(i);i.onerror=()=>non(Error('bad'));
 i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ',`<svg width="${l}" height="${h}" `));
});
/* L'heure peinte : un vrai moment de ce jour-là, le Soleil à sa vraie place. */
const instant=({t},style,bas)=>({aube:t.lever-14*MIN,jour:bas?t.lever+80*MIN:t.dhuhr+(t.asr-t.dhuhr)*.4,soir:t.maghrib-(bas?30:48)*MIN,ciel:t.isha+75*MIN})[style];
/* « k » : combien de pixels vaut une unité du dessin ; « eau » : où passe l'horizon, depuis le haut de la bande. */
const ciel=(f,style,l,h,k,eau,prieres)=>dessin(D.scene({p:f.p,midi:f.midi,ms:instant(f,style,!prieres),prieres,suivante:null,cours:!!prieres,pose:true,cadre:[(D.LARGE-l/k)/2,D.EAU-eau/k,l/k,h/k].map(v=>v.toFixed(2)).join(' ')}),l,h);

/* ---- Le jour ---- */
const PLANS={
 statut:{k:1080/393,eau:850,nom:[318,64],date:[380,36],lune:[430,30],haut:1016,bas:1556,source:1600,signe:1642},
 portrait:{k:1080/393,eau:604,nom:[106,58],date:[164,33],lune:[208,28],haut:766,bas:1166,source:1216,signe:1284},
 carre:{k:2.2,eau:438,nom:[84,50],date:[128,27],haut:584,bas:934,source:972,signe:1026}
};
async function leJour(g,F,f,format,style){
 const P=PLANS[format],[fond,...astres]=await Promise.all([ciel(f,style,F.l,F.h,P.k,P.eau,f.prieres.map(q=>({cle:q.cle,nom:q.cle==='lever'?'Lever':q.nom,t:q.t}))),...f.prieres.filter(q=>q.cle!=='lever').map(q=>dessin(D.astre(q.cle),96,96))]);
 const m=F.l/2,nom=f.enseigne||f.ville,[jour,hijri]=f.dates,date=f.enseigne?`${f.ville} · ${jour}`:jour;
 return ()=>{
  g.drawImage(fond,0,0,F.l,F.h);
  voile(g,0,0,F.l,P.eau*.6,.3,0);
  ecrit(g,nom,m,P.nom[0],{taille:P.nom[1],gras:700,police:SERIF,couleur:OR,large:F.l-150});
  ecrit(g,P.lune||!hijri?date:`${date} · ${hijri}`,m,P.date[0],{taille:P.date[1],gras:600,large:F.l-130});
  if(P.lune&&hijri)ecrit(g,hijri,m,P.lune[0],{taille:P.lune[1],gras:500,couleur:OR,large:F.l-130});
  const l=f.prieres.filter(q=>q.cle!=='lever');
  if(format==='statut'){
   const x=60,larg=F.l-120,h=(P.bas-P.haut-32)/5;
   plaque(g,x,P.haut,larg,P.bas-P.haut,44,'#04170f',.66,.32);
   l.forEach((q,i)=>{
    const y=P.haut+16+h*i,c=y+h/2,sous=[q.sous,q.note].filter(Boolean).join(' · '),deux=!!(sous||q.commun);
    if(i){g.globalAlpha=.22;g.fillStyle=OR;g.fillRect(x+118,y,larg-160,1.5);g.globalAlpha=1}
    g.drawImage(astres[i],x+26,c-37,74,74);
    ecrit(g,q.nom,x+126,c+(deux?-1:15),{taille:43,gras:700,police:SERIF,cale:'left',large:330});
    if(sous)ecrit(g,sous,x+126,c+36,{taille:25,couleur:DOUX,cale:'left',large:q.commun?430:560});
    ecrit(g,q.ar,x+640,c+(deux?-1:14),{taille:40,couleur:DOUX,cale:'right'});
    ecrit(g,q.heure,x+larg-34,c+(q.commun?4:20),{taille:q.commun?56:60,gras:700,police:CHIFFRES,cale:'right'});
    if(q.commun)ecrit(g,q.commun,x+larg-34,c+40,{taille:25,gras:600,couleur:OR,cale:'right',large:360});
   });
  }else{
   const petit=format==='carre',e=14,larg=(F.l-2*42-4*e)/5,commun=l.some(q=>q.commun),second=l.some(q=>q.sous),
    pas=petit?[20,68,40,29,42,58,38]:[24,80,50,34,50,70,42],h=pas[0]*2+pas[1]+pas[2]+(second?pas[3]:0)+pas[4]+pas[5]+(commun?pas[6]:0)-6,haut=P.haut+(P.bas-P.haut-h)/2;
   l.forEach((q,i)=>{
    const x=42+i*(larg+e),c=x+larg/2;let y=haut+pas[0];
    plaque(g,x,haut,larg,h,30,'#04170f',.7,.32);
    g.drawImage(astres[i],c-pas[1]/2,y,pas[1],pas[1]);y+=pas[1]+pas[2]-8;
    ecrit(g,q.nom,c,y,{taille:petit?31:35,gras:700,police:SERIF,large:larg-20});
    if(second){y+=pas[3];if(q.sous)ecrit(g,q.sous,c,y,{taille:petit?21:24,couleur:DOUX,large:larg-20})}
    y+=pas[4];ecrit(g,q.ar,c,y,{taille:petit?31:35,couleur:DOUX,large:larg-20});
    y+=pas[5];ecrit(g,q.heure,c,y,{taille:petit?50:56,gras:700,police:CHIFFRES,large:larg-14});
    if(commun){y+=pas[6];if(q.commun)ecrit(g,q.commun,c,y,{taille:petit?20:22,gras:600,couleur:OR,large:larg-14})}
   });
  }
  ecrit(g,f.source,m,P.source,{taille:24,couleur:DOUX,large:F.l-130});
  signer(g,m,P.signe,24,OR);
 };
}

/* ---- Le mois et le Ramadan ---- */
/* Les lignes d'un statut, en deux images : une lunaison annoncée reste avec son premier jour. */
function moities(l){
 const poids=x=>x.lunaison?2:1,total=l.reduce((n,x)=>n+poids(x),0);let n=0,i=0;
 while(n+poids(l[i])<=Math.ceil(total/2)){n+=poids(l[i]);i++}
 return [l.slice(0,i),l.slice(i)];
}
function tableau(g,f,lignes,{x,y,larg,bas,tete,premier,taille,clair}){
 const rangs=lignes.reduce((n,q)=>n+(q.lunaison?2:1),0),h=(bas-y-tete)/rangs,col=(larg-premier)/f.colonnes.length,centre=i=>x+premier+col*(i+.5);
 const encre=clair?ENCRE:IVOIRE,doux=clair?GRIS:DOUX,or=clair?BRUN:OR,filet=clair?'#dccfae':OR;
 const base=c=>c+taille*.35;
 if(clair){g.fillStyle='#f3ecd8';g.fillRect(x,y,larg,tete)}
 f.colonnes.forEach((c,i)=>{
  if(clair){ecrit(g,c.nom,centre(i),y+tete*.42,{taille:taille*.94,gras:700,couleur:encre,large:col-12});ecrit(g,c.ar,centre(i),y+tete*.84,{taille:taille*.98,couleur:doux,large:col-12})}
  else{
   // « Fin du repas » passe sur deux lignes plutôt que de rapetisser.
   const mots=c.nom.split(' '),fin=mots.length>1?mots.pop():'',f={taille:taille*.8,gras:600,couleur:or,large:col-8};
   if(fin){ecrit(g,mots.join(' '),centre(i),y+tete*.44,f);ecrit(g,fin,centre(i),y+tete*.9,f)}
   else ecrit(g,c.nom,centre(i),y+tete*.68,f);
  }
 });
 let yy=y+tete;
 for(const q of lignes){
  if(q.lunaison){
   const c=yy+h/2,w=ecrit(g,q.lunaison,x+larg/2,base(c),{taille:taille*.88,gras:700,couleur:or});
   g.globalAlpha=clair?1:.4;g.fillStyle=filet;g.fillRect(x+18,c,larg/2-w/2-42,1.5);g.fillRect(x+larg/2+w/2+24,c,larg/2-w/2-42,1.5);g.globalAlpha=1;yy+=h;
  }
  const c=yy+h/2;
  if(q.ven){g.globalAlpha=clair?1:.13;g.fillStyle=clair?'#e4efe6':OR;g.fillRect(x+(clair?0:8),yy+1,larg-(clair?0:16),h-1);g.globalAlpha=1}
  g.globalAlpha=clair?1:.16;g.fillStyle=filet;g.fillRect(x+(clair?0:18),yy,larg-(clair?0:36),1.5);g.globalAlpha=1;
  ecrit(g,q.haut,x+premier*.27,base(c),{taille:taille*1.06,gras:700,police:CHIFFRES,couleur:encre,cale:'right'});
  ecrit(g,clair?q.jour:q.sigle+(q.civil?' '+q.civil:''),x+premier*.33,base(c),{taille:taille*.8,gras:q.ven?700:400,couleur:q.ven?encre:doux,cale:'left',large:premier*(q.lune?.42:.62)});
  if(q.lune)ecrit(g,String(q.lune),x+premier*.93,base(c),{taille:taille*.86,gras:700,couleur:or,cale:'right'});
  q.heures.forEach((t,i)=>ecrit(g,t,centre(i),base(c),{taille,gras:f.forts.includes(i)?700:400,police:CHIFFRES,couleur:encre,penche:!!q.estime?.[i],large:col-6}));
  yy+=h;
 }
}
async function laTable(g,F,f,format,style,lignes,rang,n){
 const m=F.l/2;
 if(format==='statut'){
  const eau=692,fond=await ciel(f,style,F.l,F.h,1080/393,eau);
  return ()=>{
   g.drawImage(fond,0,0,F.l,F.h);voile(g,0,0,F.l,560,.62,0);
   ecrit(g,f.enseigne||f.ville,m,300,{taille:36,gras:600,couleur:OR,large:900});
   ecrit(g,f.titre,m,374,{taille:68,gras:700,police:SERIF,large:940});
   ecrit(g,[f.enseigne?f.ville:'',f.sous,`${rang} / ${n}`].filter(Boolean).join(' · '),m,424,{taille:29,couleur:DOUX,large:940});
   const mots={taille:25,gras:600},notes=f.pied.flatMap(t=>plier(g,t,mots,F.l-130)),pied=notes.length*36;
   plaque(g,30,700,F.l-60,884-pied,38,'#04170f',.86,.3);
   tableau(g,f,lignes,{x:36,y:708,larg:F.l-72,bas:1574-pied,tete:54,premier:192,taille:32,clair:false});
   notes.forEach((t,i)=>ecrit(g,t,m,1622-pied+i*36,{...mots,couleur:IVOIRE,large:F.l-130}));
   ecrit(g,f.source,m,1620,{taille:23,couleur:DOUX,large:F.l-130});signer(g,m,1656,22,OR);
  };
 }
 const bande=452,fond=await ciel(f,style,F.l,bande,1.9,bande);
 return ()=>{
  g.fillStyle='#fffdf6';g.fillRect(0,0,F.l,F.h);g.drawImage(fond,0,0,F.l,bande);voile(g,0,0,F.l,bande*.86,.5,0);
  ecrit(g,f.enseigne||f.ville,m,92,{taille:46,gras:600,couleur:OR,large:F.l-220});
  ecrit(g,f.titre,m,190,{taille:92,gras:700,police:SERIF,large:F.l-220});
  ecrit(g,[f.enseigne?f.ville:'',f.sous].filter(Boolean).join(' · '),m,250,{taille:35,couleur:DOUX,large:F.l-220});
  g.fillStyle='#c8a24e';g.fillRect(0,bande,F.l,7);
  const pied=[...f.pied,f.source],bas=F.h-104-pied.length*40;
  tableau(g,f,lignes,{x:76,y:bande+34,larg:F.l-152,bas,tete:106,premier:330,taille:32,clair:true});
  g.fillStyle='#dccfae';g.fillRect(76,bas,F.l-152,2);
  pied.forEach((t,i)=>ecrit(g,t,m,bas+48+i*40,{taille:i<f.pied.length?28:25,gras:i<f.pied.length?600:400,couleur:i<f.pied.length?ENCRE:GRIS,large:F.l-170}));
  signer(g,m,F.h-44,28,BRUN);
 };
}

/* ---- Pour la feuille d'envoi ---- */
/* Tout ce qui se charge est chargé d'abord ; la toile, elle, se peint d'un trait. */
async function peindre(toile,carte,page,style){
 const F=carte.F,g=toile.getContext('2d'),rang=carte.pages.indexOf(page)+1;
 const poser=await (carte.f.quoi==='jour'?leJour(g,F,carte.f,carte.format,style):laTable(g,F,carte.f,carte.format,style,page,rang,carte.pages.length));
 toile.width=F.l;toile.height=F.h;poser();
}
const lire=({f},page)=>f.quoi==='jour'?[f.enseigne||f.ville,...f.dates,...f.prieres.map(q=>[q.nom,q.heure,q.commun].filter(Boolean).join(' '))].filter(Boolean).join('\n')
 :[f.enseigne,`${f.titre}, ${f.ville}`,`Tableau des heures, du ${page[0].jour} ${page[0].haut} au ${page[page.length-1].jour} ${page[page.length-1].haut}`].filter(Boolean).join('\n');
const bout=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
/* « f » : ce que dit l'image (voir fiche, dans ui.js) ; « retenir » : garde le nom écrit en haut pour la prochaine fois. */
function ouvrir(f,{texte='',retenir=v=>v}={}){
 const jour=f.quoi==='jour',formats=jour?JOURS:TABLES,titre='Heures de prière · '+f.ville;
 return Cartes.planches({famille:'prieres-'+(jour?'jour':'table'),formats,styles:STYLES,nom:'image',le:'l’image',fichier:'heures-'+[bout(f.ville),bout(jour?f.dates[0]:f.titre)].filter(Boolean).join('-'),
  champ:{nom:'Nom de la mosquée ou du dahira',valeur:f.enseigne,vide:'Facultatif, écrit en haut',change:v=>{f.enseigne=retenir(v)}},
  composer:format=>({format,F:formats[format],f,pages:jour?[f.prieres]:format==='statut'?moities(f.lignes):[f.lignes]}),
  peindre,lire,legende:()=>`${titre}, ${jour?f.dates[0].toLowerCase():f.titre.replace(/^./,c=>f.quoi==='mois'?c.toLowerCase():c)}`},{texte,titre});
}
return {ouvrir,moities,JOURS,TABLES,STYLES};
})();
