/* Le texte d'une œuvre, tel qu'on l'a : collé, tiré d'un fichier, ou des sous-titres d'une récitation. Ce module y reconnaît les vers, leurs deux moitiés,
   la phonétique et les traductions. Rien n'est ajouté ni corrigé, et rien ne se perd sans être dit : ce dont il doute est à relire, par qui connaît le texte.
   Un vers écrit d'une pièce se coupe à ce qui le marque : un signe ; sinon, la virgule de sa phonétique ; sinon le mètre, le même dans tout le poème. */
const OeuvresTexte=(()=>{
'use strict';
const COEUR=typeof OeuvresCoeur==='object'?OeuvresCoeur:require('./coeur.js');
const exige=(ok,m)=>{if(!ok)throw Error(m)};
const INVISIBLES=/[\x00-\x08\x0b\x0c\x0e-\x1f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
const SEPARE=/\s*(?:[*٭∗⁎＊✱★☆۞]{1,3}|\||\t|…+|\.{3,})\s*/;
const VIRGULE=/\s*[,،;؛/|*…]\s*|\s+[-–—]\s+|\s*\.{3,}\s*/;
const lettres=/\p{L}/u,arabe=s=>/^\P{L}*[\u0620-\u064a\u066e-\u06d3\u0750-\u077f\u08a0-\u08c7]/u.test(s);      // l'écriture d'une ligne est celle de sa première lettre ; le wolofal a les siennes
const ascii=s=>s.replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)&15);
const milieu=l=>{const t=[...l].sort((a,b)=>a-b);return t.length?t[t.length>>1]:0};
const compter=l=>{const m=new Map();for(const x of l)m.set(x,(m.get(x)||0)+1);return [...m].sort((a,b)=>b[1]-a[1])};
const somme=l=>l.reduce((a,b)=>a+b,0),deux=n=>String(n).padStart(2,'0');
const ENTITES={amp:'&',lt:'<',gt:'>',quot:'"',apos:'\'',nbsp:' ',lrm:'',rlm:'',zwnj:'\u200c',zwj:'\u200d'};
const clair=s=>s.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]{2,6}));/gi,(t,d,h,n)=>d||h?String.fromCodePoint(d?+d:parseInt(h,16)):ENTITES[n.toLowerCase()]??t).replace(INVISIBLES,'').replace(/\r\n?|[\u2028\u2029]/g,'\n');

/* ---- Les sous-titres (.srt, .vtt) : un vers chacun, et l'instant où il commence ---- */

const HEURE='(?:(\\d{1,3}):)?(\\d{1,2}):(\\d{2})[,.](\\d{1,3})';
const TEMPS=RegExp(`^\\s*${HEURE}\\s*(?:[-–—=]+\\s*>|[→⟶➔➜⇒]|--+)\\s*${HEURE}`);      // un traitement de texte change volontiers « --> » en « → »
const estSousTitres=s=>clair(s).split('\n').some(l=>TEMPS.test(ascii(l)));
/* Le texte d'une ligne sans ses marques de mise en forme : une seule le plus souvent, plusieurs autour d'un <br>. Un long blanc reste une tabulation. */
function nettes(ligne){
  return ligne.split(/<br\s*\/?>|\\N/i).map(s=>s.replace(/<\/?(?:i|b|u|s|c|v|font|span|lang|ruby|rt)\b[^<>]*>|<[\d:.]+>|\{\\[^{}]*\}/g,'').trim().replace(/\s*\t\s*|[^\S\t]{3,}/g,'\t').replace(/[^\S\t]+/g,' '))
    // Une ligne sans aucune lettre n'est pas du texte. Un tiret, lui, tient la place d'une colonne vide.
    .filter(s=>lettres.test(s)||/^[-–—]$/.test(s)).map(s=>arabe(s)?s:s.replace(/\t/g,' '))
}
/* {l:[{debut,fin,lignes,nom}], relire:[[nom, pourquoi]]}. Un défaut est nommé avec le numéro de sa ligne. */
function sousTitres(texte){
  const lignes=clair(texte).split('\n'),vtt=(lignes.find(s=>s.trim())||'').startsWith('WEBVTT'),temps=[];
  lignes.forEach((s,n)=>{
    const m=TEMPS.exec(ascii(s));
    if(m){
      const ms=(h,mn,sec,d)=>((+(h||0)*60+ +mn)*60+ +sec)*1000+ +d.padEnd(3,'0'),a=ms(m[1],m[2],m[3],m[4]),b=ms(m[5],m[6],m[7],m[8]);
      exige(b>a,`ligne ${n+1} : ce sous-titre finit avant de commencer`);
      exige(!temps.length||a>=temps[temps.length-1][1],`ligne ${n+1} : ce sous-titre commence avant celui qui le précède`);
      temps.push([n,a,b])
    }else exige(!s.includes('-->')&&(lettres.test(s)||(ascii(s).match(/\d:\d\d/g)||[]).length<2),`ligne ${n+1} : ce temps ne se lit pas (il s’écrit 00:01:23,456 --> 00:01:27,890)`)
  });
  exige(temps.length,'aucun sous-titre dans ce fichier : il faut un .srt ou un .vtt, avec ses temps (00:01:23,456 --> 00:01:27,890)');
  for(let n=0;n<temps[0][0];n++)exige(vtt||!lettres.test(lignes[n]),`ligne ${n+1} : ce texte vient avant le premier temps et n’est dans aucun sous-titre`);
  const l=[],relire=[];let numero=temps[0][0]?lignes[temps[0][0]-1].trim():'';
  temps.forEach(([n,a,b],k)=>{
    const corps=lignes.slice(n+1,temps[k+1]?.[0]),rang=ascii(numero),s=Math.floor(a/1000);
    const nom=`sous-titre ${/^\d+$/.test(rang)?+rang:k+1} (${deux(Math.floor(s/3600))}:${deux(Math.floor(s/60)%60)}:${deux(s%60)})`;
    // La ligne collée au temps suivant est le numéro de ce sous-titre-là ou, dans un .vtt, son nom.
    numero=corps.length&&k+1<temps.length?corps[corps.length-1].trim():'';
    if(/^\d+$/.test(ascii(numero))||vtt&&numero&&!arabe(numero)&&!(corps[corps.length-2]||'').trim())corps.pop();
    const dits=[];let vide=false,saute=false;
    for(const x of corps){
      if(!x.trim()){vide=dits.length>0;saute=false}
      else if(vtt&&vide&&/^(NOTE|STYLE|REGION)\b/.test(x)||saute)saute=true;
      else{
        const neuves=nettes(x);
        if(vide&&neuves.length){relire.push([nom,`une ligne vide le coupe ; ce qui la suit est gardé avec lui : « ${neuves[0].slice(0,60)} »`]);vide=false}
        dits.push(...neuves)
      }
    }
    const avant=l[l.length-1];
    if(dits.length&&avant&&a===avant.debut){       // deux langues réunies dans un même fichier : un seul vers
      exige(!(dits.some(arabe)&&avant.lignes.some(arabe)),`${avant.nom} et ${nom} commencent au même instant : ils ne peuvent pas dire deux vers`);
      avant.lignes.push(...dits)
    }else if(dits.length)l.push({debut:a,fin:b,lignes:dits,nom});
    else relire.push([nom,'sans texte : laissé de côté'])
  });
  exige(l.length,'aucun texte dans ces sous-titres');
  return {l,relire}
}

/* ---- Les consonnes, dans les deux écritures ---- */

const table=(a,b)=>Object.fromEntries([...a].map((c,i)=>[c,b[i]]));
const ARABES=table('بتثجحخدذرزسشصضطظعغفقكلمنهة','btCjHxdDrzsSsdtzEGfqklmnhT'),POINTEES=table('ḥṣḍṭẓʿʽ‘`','HPQUVEEEE'),SIMPLES={P:'s',Q:'d',U:'t',V:'z'};
/* Les lettres d'un mot, chacune avec ses signes. La hamza que porte un yâ' ou un wâw n'en fait pas une consonne : NFC les garde ensemble. */
function signees(mot){
  const l=[];
  for(const c of mot.normalize('NFC').replace(/ـ/g,''))if(/\p{M}/u.test(c)){if(l.length)l[l.length-1][1]+=c}else l.push([c,'']);
  return l
}
function consonnesArabes(mot){
  const l=signees(mot);let r='';
  l.forEach(([c,s],i)=>{
    const [d,avant]=l[i-1]||['',''];
    // Un wâw ou un yâ' est une consonne s'il porte une voyelle ou suit un « a » ; sinon, une voyelle longue.
    const k='وي'.includes(c)?(/[\u064b-\u0651]/.test(s)||avant.includes('\u064e')?c==='و'?'w':'y':''):ARABES[c]||'';
    r+=k.repeat(s.includes('\u0651')&&!(d==='ل'&&!avant)?2:1)+(/[\u064b-\u064d]/.test(s)?'n':'')      // après l'article, la lettre solaire n'est pas redite
  });
  return r
}
function consonnesLatines(s){
  s=[...s.toLowerCase().normalize('NFC')].map(c=>POINTEES[c]||c).join('').normalize('NFD').replace(/\p{M}/gu,'');
  for(const [a,b] of [['th','C'],['kh','x'],['dh','D'],['sh','S'],['gh','G']])s=s.replaceAll(a,b);
  return [...s].filter(c=>'btCjHxdDrzsSPQUVEGfqklmnhwy'.includes(c)).map(c=>SIMPLES[c]||c).join('')
}
/* Les consonnes à changer pour passer de l'arabe à la phonétique. Un tâ' marbûṭa se dit t, h ou rien ; une lettre que l'on écrit en deux signes n'est souvent pas redoublée. */
function distance(a,b){
  let p=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){
    const x=a[i-1],prix=x==='T'||'CxDSG'.includes(x)&&a[i-2]===x?0:1,q=[p[0]+prix];
    for(let j=1;j<=b.length;j++)q.push(Math.min(p[j]+prix,q[j-1]+1,p[j-1]+(x===b[j-1]||x==='T'&&'th'.includes(b[j-1])?0:1)));
    p=q
  }return p[b.length]
}
const consonnes=mots=>mots.map(consonnesArabes).join('');
/* [consonnes qui diffèrent, la même chose rapportée à leur nombre]. Une phonétique s'écarte du vers de moins d'un tiers, une traduction de plus de la moitié. */
function ecart(vers,phonetique){
  const a=consonnes(vers.split(/\s+/)),b=consonnesLatines(phonetique),n=distance(a,b);
  return [n,n/Math.max(a.length,b.length,1)]
}
/* Les deux moitiés, d'après la virgule de la phonétique ; null quand elle ne tranche pas. */
function couper(vers,phonetique){
  const l=phonetique.split(VIRGULE).filter(Boolean),mots=vers.split(/\s+/).filter(Boolean);
  if(l.length!==2||mots.length<2)return null;
  const [a,b]=l.map(consonnesLatines),notes=mots.slice(1).map((_,k)=>distance(consonnes(mots.slice(0,k+1)),a)+distance(consonnes(mots.slice(k+1)),b)),k=notes.indexOf(Math.min(...notes));
  return notes.filter(n=>n===notes[k]).length>1||notes[k]>(a.length+b.length)/4?null:[mots.slice(0,k+1).join(' '),mots.slice(k+1).join(' ')]
}

/* ---- Le mètre ---- */

const nus=s=>s.normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي');
const VOIX={'\u064e':'a','\u0650':'i','\u064f':'u','\u064b':'ac','\u064d':'ic','\u064c':'uc'},HAMZAS='ءأإؤئ';
/* Ce que l'on dit d'une moitié de vers : c, une consonne ; a i u, une voyelle brève ; A I U, une longue ; o, la fin de « lahu », « humu » ou « anâ », que le mètre allonge ou non. */
function dire(mots){
  let s='';
  for(const mot of mots){
    const l=signees(mot.replace(/[ﷺﷻ]/g,'').normalize('NFKC')).filter(([c])=>lettres.test(c)),debut=s.length,nu=l.map(([c])=>c).join('');
    l.forEach(([c,g],i)=>{
      const [d,suite]=l[i+1]||['',''],fin=s.slice(-1),dans=s.length>debut,voyelle=/[aiuoAIU]$/.test(s),v=[...g].map(k=>VOIX[k]||'').join('')+(g.includes('\u0670')?'A':''),double=g.includes('\u0651');
      if('اٱ'.includes(c)&&!i){                       // l'élan se tait après une voyelle, et abrège celle qui le précède
        if(!voyelle)s+=v||(d==='ل'?'a':l.length>2&&l[2][1].includes('\u064f')?'u':'i');
        else s=s.slice(0,-1)+fin.toLowerCase()
      }else if('اٱ'.includes(c)||c==='ى'&&!v){
        if(/[\u064b-\u064d]/.test(l[i-1]?.[1]));      // « كتابًا » : l'alif qui porte le tanwîn ne se dit pas
        else if(dans&&!voyelle)s+=v||'A';             // « ـاً » : le signe est parfois écrit sur l'alif ; ou la voyelle n'est pas écrite, mais l'alif la dit
        else if(dans&&fin==='a'&&!/[\u0651\u0652]/.test(suite))s=s.slice(0,-1)+'A'
      }else if(c==='آ')s+='cA';
      else if(c==='ل'&&!g&&/\u0651/.test(suite));     // l'article, devant une lettre solaire
      else if('ويى'.includes(c)&&!v&&!double&&dans&&fin===(c==='و'?'u':'i'))s=s.slice(0,-1)+fin.toUpperCase();
      else if(c==='ة')s+=v?'c'+v:'';
      else if(HAMZAS.includes(c)||ARABES[c]||'ويى'.includes(c))s+=(double?'cc':'c')+v
    });
    // Des voyelles longues que l'écriture tait, dans quelques mots de tous les jours.
    if(/لله$|^(ال|[وفبلك])?إله|رحم[نٰ]/.test(nu))s=s.slice(0,debut)+s.slice(debut).replace(/(لله$)/.test(nu)?/a(?=c[^c]*$)/:/إله/.test(nu)?/a(?=c)/:/a(?=c[^c]*$)/,'A');
    else if(/^[وف]?(ه(ذا|ذه|ذان|ؤلاء)|ذلك|لكن)/.test(nu)||/^[وف]?أولئك/.test(nu))s=s.slice(0,debut)+s.slice(debut).replace(/a(?=c)/,'A');
    if(/^أنا$/.test(nu)||/[^اويى]ه$/.test(nu)&&/[iu]$/.test(s)||/(ه|ك|ت)م$/.test(nu)&&/u$/.test(s))s=s.slice(0,-1)+'o'
  }
  return s
}
/* Les syllabes : 0, brève ; 1, longue ; .5, l'une ou l'autre. La dernière d'une moitié est toujours longue. */
function syllabes(mots){
  const s=dire(mots),out=[];
  for(let i=0;i<s.length;i++)if(s[i]!=='c'){
    let k=i+1;while(s[k]==='c')k++;
    out.push(k>=s.length||/[AIU]/.test(s[i])||k-i>2?1:s[i]==='o'?.5:0)
  }return out
}
/* [ce qu'il en coûte de dire ces syllabes sur cet air, les syllabes de trop ou de moins]. Deux brèves en valent une longue. */
function accord(w,p){
  const n=w.length,m=p.length,c=[],r=[];
  for(let i=0;i<=n;i++){
    c.push([]);r.push([]);
    for(let j=0;j<=m;j++){
      let x=i||j?Infinity:0,y=0;
      const voir=(a,b,prix,d)=>{if(a>=0&&b>=0&&c[a][b]+prix<x){x=c[a][b]+prix;y=r[a][b]+d}};
      if(i&&j)voir(i-1,j-1,w[i-1]===.5?0:Math.max(0,2*Math.abs(w[i-1]-p[j-1])-1),0);
      if(i>1&&j&&w[i-1]<1&&w[i-2]<1)voir(i-2,j-1,.45+(1-p[j-1]),0);
      if(i&&j>1&&w[i-1]>0)voir(i-1,j-2,.45+p[j-1]+p[j-2],0);
      voir(i-1,j,.9,1);voir(i,j-1,.9,-1);
      c[i][j]=x;r[i][j]=y
    }
  }return [c[n][m],r[n][m]]
}
/* L'air commun à ces moitiés : à chaque place, la part des longues. */
function air(l){
  const L=compter(l.map(w=>w.length))[0][0],bons=l.filter(w=>w.length===L);
  return Array.from({length:L},(_,j)=>somme(bons.map(w=>w[j]))/bons.length)
}
/* Ce que pèse un texte dont les voyelles ne sont pas écrites : ses lettres dites, à peu près. */
const peser=mots=>somme(mots.map((m,i)=>{const n=nus(m);return [...n].filter(c=>lettres.test(c)).length+(m.match(/[\u064b-\u064d\u0651آ]/g)||[]).length-(i&&/^ا/.test(n)?1:0)-(/وا$/.test(n)?1:0)}));
const enMots=s=>s.split(/\s+/).filter(m=>lettres.test(m));
/* La consonne de la rime : la dernière, une fois ôtée la voyelle longue qui la suit. */
const rime=mot=>{const s=nus(mot||'').replace(/[^\p{L}]/gu,'').replace(/[أإؤئآ]/g,'ء').replace(/ة/g,'ه').replace(/([^اوي])[اوي]$/,'$1');return s.slice(-1)};
/* Ces petits mots appellent le suivant : une première moitié ne finit guère sur eux. */
const APPELLE=/^[وف]?(ما|من|في|لا|الى|على|عن|او|ان|يا|لم|لن|قد|ثم|هل|كي|لو|مع|ام|اذ|اذا|بل|كل|بن|ابن|الا|حتى|غير|عند|بين|هو|هي|ذو|ذا|ذي)$/;
const voyelle=l=>{const s=l.join(' ');return (s.match(/[\u064b-\u0652]/g)||[]).length>=.5*(nus(s).match(/\p{L}/gu)||[]).length};

/* Où finit la première moitié de chaque vers. vers : [{mots, coupe : le nombre de mots de la première moitié s'il est connu}].
   Rend null quand ce n'est pas un poème, sauf si l'on y tient ; sinon, pour chacun, {coupe, doute, trop : [syllabes de trop de chaque moitié]}. */
function metre(vers,tenir){
  const dits=voyelle(vers.map(v=>v.mots.join(' '))),cas=vers.map(({mots,coupe})=>{
    const total=peser(mots),l=[];
    for(let k=1;k<mots.length;k++){
      const a=mots.slice(0,k),b=mots.slice(k),part=peser(a)/total;
      if(k===coupe||coupe===undefined&&part>.3&&part<.7)l.push({k,part,a:dits?syllabes(a):0,b:dits?syllabes(b):0,rime:rime(a[a.length-1])===rime(b[b.length-1])?0:1,suite:APPELLE.test(nus(a[a.length-1]).replace(/[أإآ]/g,'ا').replace(/ي$/,m=>/^(ف|ك|ذ|ه)ي$/.test(nus(a[a.length-1]))?m:'ى'))?1:0,cout:0,trop:[0,0]})
    }return {l,total}
  }).map(c=>({...c,l:c.l.length?c.l:[]})),pleins=cas.filter(c=>c.l.length);
  if(!pleins.length)return null;
  const normal=milieu(pleins.map(c=>c.total));
  if(!tenir&&pleins.filter(c=>Math.abs(c.total/normal-1)<.25).length<.65*vers.length)return null;      // des phrases, de toutes les longueurs
  const choisir=()=>{for(const c of pleins){c.l.sort((x,y)=>x.cout-y.cout);c.doute=c.l.length>1&&c.l[1].cout-c.l[0].cout<(dits?.55:1.4)}};
  let rimees=0;
  for(let tour=0;tour<6;tour++){
    if(tour)rimees=somme(pleins.map(c=>1-c.l[0].rime))/pleins.length;
    const bonus=rimees>.55&&pleins.length>3?1:0;                                               // chaque vers rime avec lui-même : un signe de plus
    if(dits&&tour&&pleins.length>3){
      const airs=['a','b'].map(k=>[air(pleins.map(c=>c.l[0][k])),new Map()]);                   // le même rythme revient sans cesse : il ne se mesure qu'une fois
      const mesurer=(w,[p,vus])=>{const k=w.join();if(!vus.has(k))vus.set(k,accord(w,p));return vus.get(k)};
      for(const c of pleins)for(const x of c.l){const [m,a]=mesurer(x.a,airs[0]),[n,b]=mesurer(x.b,airs[1]);x.cout=m+n+bonus*x.rime+.5*x.suite;x.trop=[a,b]}
    }else{
      const r=tour?milieu(pleins.map(c=>c.l[0].part)):.5;
      for(const c of pleins)for(const x of c.l)x.cout=dits?accord(x.a,x.b)[0]+.3*Math.abs(x.a.length-x.b.length)+.5*x.suite:Math.abs(x.part-r)*c.total+2*bonus*x.rime+2*x.suite
    }
    choisir()
  }
  // Un poème rime : d'un vers à l'autre, ou d'une moitié à l'autre. Sans rime, il faut que le mètre soit net ; et sans voyelles, il ne se mesure pas.
  const couts=pleins.map(c=>c.l[0].cout),rimes=Math.max(rimees,compter(vers.map(v=>rime(v.mots[v.mots.length-1])))[0][1]/vers.length)>=.6;
  if(!tenir&&(couts.filter(x=>x<=(dits&&!rimes?2.3:3.3)).length<.6*vers.length||vers.length>2&&!rimes&&(!dits||milieu(couts)>1.3)))return null;
  const sur=dits&&pleins.length>7&&milieu(couts)<1;
  return cas.map(c=>c.l.length?{coupe:c.l[0].k,doute:c.doute||c.l[0].cout>(dits?3.3:4.2)||vers.length<3&&!dits,trop:sur?c.l[0].trop:[0,0],cout:c.l[0].cout}:null)
}

/* ---- Des lignes aux vers ---- */

/* Ces nombres se suivent-ils, de un en un, ou de cinq en cinq ? */
function enSuite(l){const pas=compter(l.slice(1).map((n,i)=>n-l[i]))[0];return [1,2,5,10].includes(pas[0])&&pas[1]>=.7*(l.length-1)}
/* Un recueil numéroté 1, 2, 3… l'est déjà à l'écran. Les numéros ne partent que s'ils se suivent : un nombre qui fait partie du texte y reste. */
function sansNumeros(l){
  const tete=/^\s*(?:(?:vers|verset|bayt|البيت|بيت)\s*)?[[({﴿]?\s*(\d{1,4})\s*(?:[\])}﴾][.:\-–،/]?|[.:\-–،/]+)?\s*(?=[^\d\s])/i,queue=/\s*[[({﴿۝]?\s*(\d{1,4})\s*[\])}﴾۝]?\s*$/;
  for(const sorte of [true,false])for(const re of [tete,queue]){
    const vus=l.filter(x=>arabe(x.s)===sorte).map(x=>[x,re.exec(ascii(x.s))]).filter(([,m])=>m);
    if(vus.length>1&&enSuite(vus.map(([,m])=>+m[1])))for(const [x,m] of vus){x.s=(re===tete?x.s.slice(m[0].length):x.s.slice(0,m.index)).trim();x.numero=re===tete?'tete':'fin'}
  }return l
}
/* Les signes au milieu d'une ligne : [le signe, où il commence, où il finit]. Une étoile en vaut une autre, une tabulation vaut une barre, et deux espaces sont un signe. */
const signes=s=>[...s.matchAll(/\s*(\t|[^\p{L}\p{M}\p{N}\s]+|\s{2,})\s*/gu)].filter(m=>m.index&&m.index+m[0].length<s.length)
  .map(m=>[/^[*٭∗⁎＊✱★☆۞]/.test(m[1])?'*':m[0].includes('\t')?'|':/^\.{3}/.test(m[1])?'…':m[1].trim()[0]||' ',m.index,m.index+m[0].length]);
/* Celui qui sépare les deux moitiés, appris du texte : on le trouve une seule fois, vers le milieu, dans presque chaque ligne. */
function separateur(l){
  const vus=[];
  for(const s of l){
    const n=peser([s]),ici=signes(s),fois=new Map(compter(ici.map(x=>x[0])));
    for(const [c,i] of ici){const part=peser([s.slice(0,i)])/n;if(fois.get(c)===1&&part>.3&&part<.7)vus.push(c)}
  }
  const [c,n]=compter(vus)[0]||['',0];
  return n>=(/[،,.؛;:؟!«»"()]/.test(c)?.75:.5)*l.length?c:''
}
/* Les deux moitiés d'une ligne : [avant, après, le nombre de signes], ou null si elle est d'une pièce. */
function partager(s,signe){
  const l=signes(s).filter(([c])=>c==='*'||c==='|'||c===signe||!signe&&c==='…');
  if(!l.length)return null;
  const n=peser([s])/2,loin=([,i])=>Math.abs(peser([s.slice(0,i)])-n),[,a,b]=l.sort((x,y)=>loin(x)-loin(y))[0];
  return [s.slice(0,a).trim(),s.slice(b).trim(),l.length]
}
const TITRE=/^(بسم الله الرحمن الرحيم|الباب|باب|الفصل|فصل|المقدمة|مقدمة|الخاتمة|خاتمة|وقال|قال|تمت|انتهي)( |$)/;
/* Ces lignes sont-elles des vers entiers, ou une moitié chacune ? La longueur le dit presque toujours, et sinon la rime : elle revient à chaque ligne, ou une ligne sur deux. */
function parMoities(l,long){
  const m=milieu(long);
  if(m>=30||m<10)return false;                          // une moitié n'a guère moins de sept syllabes : plus court, c'est une litanie
  const r=l.map(x=>rime(enMots(x.s).pop())),[R,n]=compter(r)[0];
  if(n>=.8*r.length&&r.length>3)return false;
  const ou=r.flatMap((x,i)=>x===R?[i]:[]),sauts=ou.slice(1).map((x,i)=>x-ou[i]);
  if(n>=.4*r.length&&sauts.filter(x=>x===2).length>=.6*sauts.length&&sauts.length>1)return true;
  const paires=k=>{let a=0,b=0;for(let i=k;i+1<r.length;i+=2){b++;a+=r[i]===r[i+1]}return b?a/b:0};
  if(r.length>5&&Math.max(paires(0),paires(1))>=.7)return true;
  return m<24
}
/* Regroupe les lignes en vers et en titres, au moindre prix : une ligne, deux moitiés qui se suivent, ou un titre. */
function assembler(l,mode){                             // un numéro, quand il y en a, ouvre chaque vers ou le ferme
  if(mode==='moities')mode='ligne';                     // une ligne par vers aussi ; chacune se coupera en deux
  const long=l.map(x=>peser(enMots(x.s))),seules=long.filter((_,i)=>!l[i].coupe),franches=long.filter((_,i)=>l[i].coupe);
  const m=milieu(long);if(mode==='auto'&&!franches.length&&(m<10||long.filter(n=>Math.abs(n/m-1)<.35).length<.6*l.length))mode='ligne';       // de toutes les longueurs, ou si courtes : ce ne sont pas des vers
  const libres=l.filter(x=>!x.coupe),n=l.filter(x=>x.numero).length,suivis=l.filter(x=>x.barre).length+1,paires=mode==='paire'||mode==='auto'&&seules.length>1&&(n>1?n<.7*l.length:suivis>2&&suivis>.4*l.length?suivis<.7*l.length:franches.length<.5*l.length?parMoities(libres,seules):milieu(seules)<.7*milieu(franches));
  const entier=i=>{const v=[];for(let k=Math.max(0,i-15);k<Math.min(l.length,i+16);k++)v.push(l[k].coupe?long[k]:paires?2*long[k]:long[k]);return milieu(v)};
  const loin=(n,m)=>4*Math.max(0,Math.abs(Math.log(Math.max(n,1)/m))-.16),r=l.map(x=>rime(enMots(x.s).pop()));
  const seconde=r.filter((_,i)=>i%2),R=compter(paires?r:seconde)[0]?.[0],suivies=paires&&r.slice(1).filter((x,i)=>x===r[i]).length>=.4*r.length;
  const cout=Array(l.length+1).fill(Infinity),pas=[];cout[0]=0;
  for(let i=0;i<l.length;i++){
    const M=entier(i),x=l[i],y=l[i+1],aller=(k,prix,sorte)=>{if(cout[i]+prix<cout[i+k]){cout[i+k]=cout[i]+prix;pas[i+k]=[i,sorte]}};
    const titre=/^#/.test(x.s)?-1:mode==='auto'?TITRE.test(nus(x.s).trim())||/[:：]\s*$/.test(x.s)?.25:long[i]<M?1.3:3:1e3;
    const sans=(a,b)=>n>1&&a.numero!=='tete'&&b.numero!=='fin'?.6:0;
    aller(1,(x.coupe||mode==='ligne'?0:loin(long[i],M)+(paires?.6:0))+sans(x,x),'vers');
    if(y&&mode!=='ligne'&&!x.coupe&&!y.coupe&&!y.barre&&y.numero!=='tete'&&x.numero!=='fin')aller(2,mode==='paire'?0:sans(x,y)+loin(long[i],M/2)+loin(long[i+1],M/2)+(y.vide?.3:0)+((suivies?r[i]===r[i+1]:r[i+1]===R)?0:.45),'paire');
    aller(1,titre,'titre')
  }
  const out=[];for(let i=l.length;i>0;i=pas[i][0])out.unshift([pas[i][1],l.slice(pas[i][0],i)]);
  return out
}

/* ---- Les colonnes ---- */

const FRANCAIS=/(^|[\s'’(«])(le|la|les|l|de|du|des|d|et|est|un|une|que|qui|qu|dans|pour|sur|par|je|il|elle|nous|vous|mon|ma|mes|ton|ta|son|sa|ses|au|aux|ce|en|à)(?=[\s'’,.;:!?»)]|$)/gi;
const WOLOF=/(^|\s)(ci|di|ak|moo|mooy|bi|yi|ji|gi|si|wi|ñi|ngir|naa|nga|ñu|ko|bu|yu|ku|ñoo|laa|lay|du|ndax|am|dafa|fi|te|xam|ñépp|yépp)(?=[\s,.;:!?]|$)/gi;
const mots=(l,re)=>somme(l.map(s=>(s.match(re)||[]).length));
/* Combien de lignes sous l'arabe en sont la phonétique, dans l'ensemble du texte : aucune, une, ou deux quand elle est écrite moitié par moitié. */
function phonetiques(u){
  const loin=[.5];
  for(const k of [1,2]){
    const e=u.filter(x=>x.reste.length>=k).map(x=>ecart(x.ar.join(' '),x.reste.slice(0,k).join(' '))[1]);
    if(2*e.length>u.filter(x=>x.reste.length).length)loin[k]=milieu(e)+.1*(k-1)
  }
  return [0,1,2].reduce((a,k)=>loin[k]<loin[a]?k:a,0)
}
/* Les cinq colonnes de chaque vers, et ce qui est à relire : [le rang du vers, pourquoi, et parfois quelle sorte ; « ensemble » pour ce qui vaut du texte entier]. u : [{ar : une ou deux moitiés, reste : les lignes en lettres latines, nom : celui de son sous-titre}]. */
function colonnes(u,tenir){
  const k=phonetiques(u),relire=[],noter=(i,quoi)=>relire.push([i,quoi]);
  const ecarts=u.map(x=>k&&x.reste.length>=k?ecart(x.ar.join(' '),x.reste.slice(0,k).join(' ')):[0,0]),usuel=milieu(ecarts.map(e=>e[1])),lignes=compter(u.map(x=>x.reste.length))[0][0];
  const suites=u.map((x,i)=>{
    if(x.reste.length>lignes&&!x.fixe)noter(i,`plus de lignes que les autres sous l’arabe : « ${x.reste[x.reste.length-1].slice(0,60)} » est-elle à sa place ?`);
    return x.fixe?x.reste:k===2&&x.reste.length>1?[x.reste.slice(0,2).filter(Boolean).map(s=>s.replace(/^[ ,،;]+|[ ,،;]+$/g,'')).join(', '),...x.reste.slice(2)]:!k&&x.reste.length?['',...x.reste]:x.reste
  });
  // Deux traductions : la wolof à sa place, même écrite avant la française ; seule, elle y va aussi.
  const un=suites.map(r=>r[1]).filter(Boolean),de=suites.map(r=>r[2]).filter(Boolean),wolof=l=>mots(l,WOLOF)>Math.max(.4*l.length,mots(l,FRANCAIS));
  if(!u.some(x=>x.fixe)&&wolof(un)&&!wolof(de))for(const r of suites)if(r.length>1){const [a,b='']=[r[1],r[2]];r[1]=b;r[2]=a}
  const l=u.map((x,i)=>{
    const dit=x.ar.join(' '),r=suites[i],parle=k?r[0]:'',c=parle?couper(dit,parle):null;let m=x.ar;
    if(m.length===1)m=c||[m[0],''];
    else if(c&&enMots(c[0]).length!==enMots(m[0]).length)noter(i,`la première moitié finit-elle après « ${m[0].split(' ').pop()} » ? La phonétique la fait finir après « ${c[0].split(' ').pop()} »`);
    const [n,e]=ecarts[i];
    if(e>.5)noter(i,`sa phonétique dit autre chose : « ${dit} » et « ${r[0]} »`);
    else if(n&&e>2.5*usuel)noter(i,`l’arabe et la phonétique diffèrent de ${n} consonne${n>1?'s':''} : « ${dit} » et « ${r[0]} »`);
    if(/\p{N}/u.test(dit))noter(i,`un chiffre dans l’arabe : « ${dit} »`);
    return [m[0],m[1],...r]
  });
  return {l,relire:[...relire,...auMetre(l,tenir)].sort((a,b)=>a[0]-b[0])}
}
/* Coupe les vers restés d'une pièce, et interroge ceux que le mètre contredit. Une prose, une litanie n'en ont pas : leurs lignes restent entières. */
function auMetre(l,tenir){
  const relire=[],restes=[],mots=l.map(motsDe),faits=l.map(v=>v[1]?motsDe([v[0],'']).length:undefined);
  const g=l.map((_,i)=>i).filter(i=>arabe(l[i][0])&&mots[i].length>1),r=tenir||g.length>=.65*l.filter(v=>arabe(v[0])).length?metre(g.map(i=>({mots:mots[i],coupe:faits[i]})),tenir):null;
  g.forEach((i,j)=>{
    const x=r?.[j];
    if(!l[i][1]&&x){
      l[i].splice(0,2,...enDeux(mots[i],x.coupe));
      if(x.doute)relire.push([i,`la première moitié finit-elle bien après « ${mots[i][x.coupe-1]} » ? Le mètre hésite`,'coupe'])
    }else if(!l[i][1])restes.push(i);
    x?.trop.forEach((n,k)=>{if(n)relire.push([i,`sa ${k?'seconde':'première'} moitié a ${Math.abs(n)} syllabe${Math.abs(n)>1?'s':''} de ${n>0?'plus':'moins'} que les autres : une voyelle ou un mot est-il à revoir ?`,'metre'])})
  });
  if(restes.length===1)relire.push([restes[0],`où finit la première moitié ? Mets une étoile entre les deux : « ${mots[restes[0]].join(' ')} »`,'coupe']);
  else if(restes.length)relire.push([restes[0],`${restes.length} vers restent d’une pièce, car aucun mètre ne s’y reconnaît. S’ils ont deux moitiés, mets une étoile entre les deux`,'ensemble']);
  return relire
}
const motsDe=v=>v.slice(0,2).join(' ').split(/\s+/).filter(Boolean),enDeux=(mots,k)=>[mots.slice(0,k).join(' '),mots.slice(k).join(' ')];

/* ---- L'ordre où les vers sont dits ---- */

/* Un vers sans ses voyelles, ses hamzas ni ses espaces : ce qui reste le même d'une copie à l'autre, et d'un clavier à l'autre. */
const nu=v=>[...(v[0]+v[1]).normalize('NFD')].filter(c=>lettres.test(c)&&c!=='ء'&&c!=='ـ').join('').replace(/[ىی]/g,'ي').replace(/[ةہ]/g,'ه').replace(/ٱ/g,'ا').replace(/ک/g,'ك');
/* La part de deux suites de lettres qui se répond, dans l'ordre. */
function proches(a,b){
  const blocs=(a,b)=>{
    let p=[],n=0,x=0,y=0;
    for(let i=0;i<a.length;i++){const q=[];for(let j=0;j<b.length;j++)if(a[i]===b[j]&&(q[j]=(p[j-1]||0)+1)>n){n=q[j];x=i-n+1;y=j-n+1}p=q}
    return n?n+blocs(a.slice(0,x),b.slice(0,y))+blocs(a.slice(x+n),b.slice(y+n)):0
  };
  return a===b?1:2*blocs(a,b)/(a.length+b.length)
}
/* {vers : dans l'ordre où ils viennent la première fois ; ordre : le vers que dit chaque sous-titre}. */
function ordonner(lus){
  const vers=[],places=new Map(),ordre=lus.map(v=>{const k=nu(v);if(!places.has(k)){places.set(k,vers.length);vers.push(v)}return places.get(k)});
  return {vers,ordre}
}
const bouts=(k,n=5)=>new Set(Array.from({length:Math.max(1,k.length-n+1)},(_,j)=>k.slice(j,j+n)));
/* Les vers qui en redisent un autre à une lettre ou deux près : [[ce vers, le premier]]. Une reprise mal recopiée ferait un vers de trop. */
function presque(vers){
  const ou=new Map(),l=[],cles=vers.map(nu);
  cles.forEach((k,i)=>{
    const b=bouts(k);
    for(const [w,n] of compter([...b].flatMap(x=>ou.get(x)||[])).slice(0,3))if(n>.4*b.size&&proches(cles[w],k)>.93){l.push([i,w]);break}
    for(const x of b)ou.set(x,[...ou.get(x)||[],i])
  });return l
}
/* Le vers que dit chaque sous-titre, dans un texte qu'on a déjà : le suivant, ou l'un de ceux qui sont déjà dits. À deux ou trois lettres près. */
function situer(lus,vers,noms){
  const cles=vers.map(nu),places=new Map(),ordre=[],perdus=[];let attendu=0;
  cles.forEach((k,i)=>places.set(k,[...places.get(k)||[],i]));
  lus.forEach((v,n)=>{
    const k=nu(v),la=places.get(k);let i=attendu;
    if(la)i=la.includes(attendu)?attendu:[...ordre].reverse().find(j=>la.includes(j))??la[0];     // le même vers peut revenir plus loin dans le texte
    else{
      if(i>=cles.length||proches(k,cles[i])<.95)i=cles.map((c,j)=>[Math.round(1000*proches(k,c)),j===attendu?1:0,-j]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]||b[2]-a[2])[0][2]*-1;
      if(proches(k,cles[i])<.85){perdus.push(`${noms?.[n]??n+1} « ${v[0]} »`);return}
    }
    ordre.push(i);attendu=Math.max(attendu,i+1)
  });
  exige(!perdus.length,'ces sous-titres ne disent aucun vers du texte : '+perdus.slice(0,6).join(', ')+(perdus.length>6?` et ${perdus.length-6} autres`:''));
  return ordre
}

/* ---- Tout ensemble ---- */

/* Un sous-titre dit un seul vers, en deux moitiés au plus : ce qui n'a pas cette forme est refusé, en le nommant. */
function dires(l){
  const sans=l.filter(s=>!s.lignes.some(arabe)),pdf=sans.some(s=>/[\ufe70-\ufefc]/.test(s.lignes.join('')));
  exige(!sans.length,'rien en arabe : '+sans.slice(0,6).map(s=>`${s.nom} « ${s.lignes[0].slice(0,40)} »`).join(', ')+(sans.length>6?` et ${sans.length-6} autres`:'')
    +(pdf?'. Cet arabe vient d’un PDF, où les lettres sont des dessins : il faut le retaper, ou un autre fichier':'. Ôte du fichier ceux qui ne disent pas un vers, ou écris leur arabe'));
  return l.map(s=>{
    const a=s.lignes.filter(arabe),reste=s.lignes.filter(x=>!arabe(x)).map(x=>/^[-–—]$/.test(x)?'':x);
    const m=a.length===2&&!a.some(x=>SEPARE.test(x))?a:a.join(' ').split(SEPARE).filter(Boolean);
    exige(m.length<=2,`${s.nom} : son arabe est en ${m.length} morceaux au lieu de deux moitiés ; un sous-titre dit un seul vers`);
    exige(a.length===1||m.length===2,`${s.nom} : il a ${a.length} lignes en arabe ; un sous-titre dit un seul vers, en deux moitiés au plus`);
    exige(reste.length<=3+(reste.length>3&&phonetiques([{ar:a,reste}])===2?1:0),`${s.nom} : il a ${reste.length} lignes sous l’arabe ; la phonétique, la traduction française et la wolof en font trois au plus`);
    return {ar:m,reste,nom:s.nom}
  })
}
/* Les titres, chacun avant son vers : deux qui se suivent n'en font qu'un, et celui que ne suit aucun vers n'en est pas un. */
function titres(l,n){
  const out=[];
  for(const [i,t] of l.sort((a,b)=>a[0]-b[0]))if(i<n){const d=out[out.length-1];if(d?.[0]===i)d[1]=(d[1]+' · '+t).slice(0,240);else out.push([i,t.slice(0,240)])}
  return out
}
const TROP='Plus de cinq colonnes : une seule barre entre deux colonnes. Vois le vers ';
const plein=v=>{while(v.length<5)v.push('');return v};
/* Lit un texte entier : {vers, parties, relire : [[rang du vers, pourquoi]], temps : {debuts : [[ms, vers]], fin} pour des sous-titres, sinon null}. */
function lire(texte,mode='auto'){
  exige(!/\u0000/.test(texte),'Ce fichier n’est pas un texte lisible.');
  if(estSousTitres(texte)){
    const {l,relire:a}=sousTitres(texte),{l:lus,relire:b}=colonnes(dires(l)),{vers,ordre}=ordonner(lus),rang=nom=>ordre[l.findIndex(s=>s.nom===nom)]??0;
    const c=presque(vers).map(([i,j])=>[i,`presque le même que le vers ${j+1} : si c’est ce vers redit, écris-le pareil ; sinon le texte aurait un vers de trop`]);
    return {vers:vers.map(plein),parties:[],relire:[...a.map(([nom,quoi])=>[rang(nom),quoi]),...b.map(([i,...x])=>[ordre[i],...x]),...c].sort((x,y)=>x[0]-y[0]),temps:{debuts:l.map((s,i)=>[s.debut,ordre[i]]),fin:l[l.length-1].fin}}
  }
  const net=clair(texte).replace(/\u00a0/g,' ').replace(/(^|\s)ـ+(?=\s|$)/g,'$1*');      // des traits de liaison seuls, entre deux moitiés, valent une étoile
  if(!/[\u0621-\u064a]/.test(net)){
    const vers=[],parties=[];
    for(const bloc of net.split(/^(?=#+\s)/m)){       // « # » ouvre un titre : un livre de l'application les marque ainsi
      const t=/^#+\s+(.*)/.exec(bloc),s=t?bloc.slice(t[0].length):bloc;
      if(t)parties.push([vers.length,t[1].trim()]);
      if(s.trim())vers.push(...COEUR.decouper(s,mode==='moities'?'ligne':mode))
    }
    const k=vers.findIndex(v=>v.length>5);exige(k<0,TROP+(k+1));
    return {vers,parties:titres(parties,vers.length),relire:[],temps:null}
  }
  exige(!((net.match(/[\ufe70-\ufefc]/g)||[]).length>.2*net.length),'Cet arabe vient d’un PDF, où les lettres sont des dessins : il faut un autre fichier (Word, texte, sous-titres), ou le retaper.');
  let l=[],vide=true;const seuls=[];
  for(const s of net.split('\n')){
    if(!lettres.test(s)){vide=true;const n=/^\D*(\d{1,4})\D*$/.exec(ascii(s));if(n)seuls.push([l.length,+n[1]]);continue}
    l.push({s:s.trim(),vide});vide=false
  }
  // Des numéros seuls sur leur ligne disent où chaque vers commence, ou, quand le dernier ferme le texte, où chacun finit.
  if(seuls.length>1&&enSuite(seuls.map(x=>x[1]))){const fin=seuls[seuls.length-1][0]===l.length;for(const [i] of seuls)if(l[i-fin])l[i-fin].numero=fin?'fin':'tete'}
  l=sansNumeros(l).filter(x=>lettres.test(x.s));
  const rangs=tableau(l);
  if(rangs)return rangs;
  for(const x of l)if(arabe(x.s))x.s=x.s.replace(/^[\s|*٭∗⁎＊✱★☆۞]+|[\s|*٭∗⁎＊✱★☆۞]+$/g,'');      // un signe au bord d'une ligne ne sépare rien
  return suite(l,mode)
}
/* Des colonnes, séparées par une barre ou une tabulation : une ligne par vers. L'arabe y est où il veut ; après lui, la phonétique, le français et le wolof, dans cet ordre ou reconnus à leur langue. */
function tableau(l){
  const rangs=l.map(x=>x.s.split(/\s*(?:\||\t)\s*|(?!^)\s*[*٭∗⁎＊✱★☆۞]{1,3}\s*/)),deja=l.filter((x,i)=>arabe(x.s)||rangs[i].some(arabe)).length;
  if(rangs.filter((r,i)=>/[|\t]/.test(l[i].s)&&r.some(arabe)&&r.some(x=>x&&!arabe(x)&&lettres.test(x))).length<.6*deja)return null;
  const u=[],parties=[];
  for(const r of rangs){
    const a=r.map((x,i)=>arabe(x)?i:-1).filter(i=>i>=0);
    if(!a.length||r.length===1){if(u.length||!/arabe|phon|traduction|fran[cç]ais/i.test(r.join(' ')))parties.push([u.length,r.filter(Boolean).join(' ').replace(/^#+\s*/,'')]);continue}
    exige(r.length<=5||r.filter(Boolean).length<=5,TROP+(u.length+1));
    const ici=a[0]===0&&(a.includes(1)||r[1]==='');       // l'ordre du guide : première moitié | seconde moitié | phonétique | français | wolof
    u.push({ar:a.slice(0,2).map(i=>r[i]),reste:ici?r.slice(2):r.filter((x,i)=>!a.slice(0,2).includes(i)&&(x||i>a[0])),fixe:ici&&r.length>3})
  }
  exige(u.length,'Aucun vers reconnu dans ce texte.');
  if(u.some(x=>x.fixe))for(const x of u)x.fixe=true;
  const {l:lus,relire}=colonnes(u);
  return {vers:lus.map(v=>plein(v).slice(0,5)),parties:titres(parties,u.length),relire,temps:null}
}
/* Des lignes qui se suivent : les vers, avec dessous la phonétique et les traductions ; ou tout l'arabe d'abord, puis toute la phonétique, puis toute la traduction. */
function suite(l,mode){
  const signe=separateur(l.filter(x=>arabe(x.s)).map(x=>x.s)),A=[],autres=[],marques=[];let barre=false;
  for(const x of l){
    if(/^#+\s/.test(x.s)&&!arabe(x.s)){marques.push([A.length,x.s.replace(/^#+\s*/,'')]);barre=true;continue}
    if(!arabe(x.s)){autres.push({s:x.s,apres:A.length,vide:x.vide});barre=true;continue}
    const c=/^#/.test(x.s)?null:partager(x.s,signe);
    A.push({...x,coupe:c,barre});barre=false
  }
  let lignes=assembler(A,mode);
  // Des lignes courtes qui, prises deux par deux, n'ont ni rime ni mètre : une litanie, une liste. Chacune reste seule.
  const deux=lignes.filter(([t])=>t==='paire').map(([,g])=>({mots:motsDe(g.map(x=>x.s)),coupe:motsDe([g[0].s]).length}));
  if(mode==='auto'&&deux.length&&!metre(deux))lignes=assembler(A,'ligne');
  const u=[],parties=[],relire=[],fin=[];              // fin[i] : le nombre de vers finis après la ligne i
  let n=0;
  for(const [sorte,g] of lignes){
    n+=g.length;
    if(sorte==='titre')parties.push([u.length,g[0].s.replace(/^#+\s*/,'')]);
    else{const c=g[0].coupe;u.push({ar:sorte==='paire'?g.map(x=>x.s):c?c.slice(0,2):[g[0].s],reste:[]});if(c?.[2]>1)relire.push([u.length-1,`son arabe est en ${c[2]+1} morceaux au lieu de deux moitiés`,'coupe'])}
    fin[n]=u.length
  }
  exige(u.length,'Aucun vers reconnu dans ce texte.');
  const blocs=[];for(const x of autres)if(blocs.length&&blocs[blocs.length-1][0].apres===x.apres)blocs[blocs.length-1].push(x);else blocs.push([x]);
  const rang=k=>fin.slice(0,k+1).filter(x=>x!==undefined).pop()??0;
  // Au-dessus de l'arabe plutôt qu'au-dessous : rien ne suit le dernier vers, et la phonétique, s'il y en a une, est celle du vers d'après.
  const dessus=blocs.length>.8*u.length&&!rang(blocs[0][0].apres)&&blocs[blocs.length-1][0].apres<A.length,mieux=d=>milieu(blocs.map(b=>u[rang(b[0].apres)+d]).map((x,i)=>x?ecart(x.ar.join(' '),blocs[i][0].s)[1]:1));
  if(dessus&&mieux(0)<=mieux(-1))for(const b of blocs)for(const x of b)x.vers=rang(x.apres);
  for(const [k,t] of marques)parties.push([rang(k),t]);
  const grand=blocs.length&&blocs[blocs.length-1],aLaFin=u.length>2&&grand.length>=.8*u.length&&blocs.length<=Math.max(2,.2*u.length);
  if(aLaFin)relire.push(...alaSuite(u,grand.map(x=>x.s)));
  for(const b of aLaFin?blocs.slice(0,-1):blocs){
    const i=rang(b[0].apres);
    if(b[0].vers!==undefined)u[b[0].vers].reste.push(...b.map(x=>x.s));
    else if(!b[0].apres||!i)parties.push([0,b.map(x=>x.s).join(' ')]);
    else if(aLaFin||blocs.length<.3*u.length&&b.length===1)parties.push([i,b[0].s]);      // une ligne isolée, de loin en loin : le titre d'une partie
    else u[i-1].reste.push(...b.map(x=>x.s))
  }
  const vus=colonnes(u,mode==='moities');
  for(const [i,t] of parties)relire.push([Math.min(i,u.length-1),`« ${t.slice(0,60)} » est pris pour un titre`,'titre']);
  return {vers:vus.l.map(v=>plein(v).slice(0,5)),parties:titres(parties,u.length),relire:[...relire,...vus.relire].sort((a,b)=>a[0]-b[0]),temps:null}
}
/* La phonétique, puis les traductions, écrites après tout l'arabe : chaque ligne rejoint son vers. La phonétique le retrouve à ses consonnes, même s'il en manque une. */
function alaSuite(u,l){
  const n=u.length,relire=[],loin=(i,s)=>ecart(u[i].ar.join(' '),s)[1];
  const phonetique=milieu(l.slice(0,n).map((s,i)=>Math.min(...[-1,0,1].filter(d=>u[i+d]).map(d=>loin(i+d,s)))))<.5;
  let reste=l;
  if(phonetique){
    let i=0,k=0;
    for(;k<l.length&&i<n;k++){
      const [j,e]=[0,1,2,3].filter(d=>i+d<n).map(d=>[i+d,loin(i+d,l[k])+.05*d]).sort((a,b)=>a[1]-b[1])[0];
      if(e>.62)break;
      u[j].reste=[l[k]];i=j+1
    }
    reste=l.slice(k);u.forEach((x,i)=>{if(!x.reste.length){x.reste=[''];relire.push([i,'sa phonétique manque'])}})
  }
  for(let k=0;k<reste.length&&k<2*n;k+=n){
    const m=reste.slice(k,k+n);
    if(m.length===n)m.forEach((s,i)=>u[i].reste.push(s));
    else relire.push([0,`${m.length} lignes à la fin du texte pour ${n} vers : la traduction n’a pas été rangée, faute de savoir à quel vers va chaque ligne`,'ensemble'])
  }
  return relire
}

/* ---- Corriger ce qui a été lu : les titres, les doutes et les temps suivent leurs vers ---- */

function inserer(o,i){
  const plus=n=>n>i?n+1:n;
  o.vers.splice(i+1,0,plein([]));o.parties=o.parties.map(([n,t])=>[plus(n),t]);o.relire=o.relire.map(([n,...x])=>[plus(n),...x]);
  if(o.temps)o.temps.debuts=o.temps.debuts.map(([ms,n])=>[ms,plus(n)])
}
function retirer(o,i){
  const moins=n=>n>i?n-1:n;
  o.vers.splice(i,1);o.parties=titres(o.parties.map(([n,t])=>[moins(n),t]),o.vers.length);o.relire=o.relire.filter(x=>x[0]!==i).map(([n,...x])=>[moins(n),...x]);
  if(o.temps)o.temps.debuts=o.temps.debuts.filter(x=>x[1]!==i).map(([ms,n])=>[ms,moins(n)])
}
function enTitre(o,i){const t=o.vers[i].slice(0,2).filter(Boolean).join(' ');retirer(o,i);o.parties=titres([...o.parties,[i,t]],o.vers.length)}
function enVers(o,k){const [[i,t]]=o.parties.splice(k,1);inserer(o,i-1);o.vers[i]=plein([t])}

/* ---- Les temps des sous-titres, pour une voix ---- */

/* Ceux d'une autre voix, pour un texte qu'on a déjà : chaque sous-titre retrouve son vers. */
function tempsDe(texte,vers){
  const {l}=sousTitres(texte),ordre=situer(colonnes(dires(l)).l,vers,l.map(s=>s.nom));
  return {debuts:l.map((s,i)=>[s.debut,ordre[i]]),fin:l[l.length-1].fin}
}
/* Les repères qu'ils donnent : [instant, vers, 1 pour son premier passage, 0 pour une reprise]. */
function reperes({debuts},duree){
  const dits=new Set();
  exige(debuts.length&&debuts[debuts.length-1][0]<duree,'Ces sous-titres continuent après la fin de l’enregistrement : ce ne sont pas les siens.');
  return debuts.map(([ms,i])=>{const r=[ms,i,dits.has(i)?0:1];dits.add(i);return r})
}
/* Les repères d'une voix, une fois des vers ajoutés, retirés ou déplacés. place : le nouveau rang de chaque ancien vers. Ce que disait un vers retiré n'est plus d'aucun vers. */
function deplacer(r,place){
  return r.flatMap(([ms,i,k])=>i<0?[[ms,i,k]]:place.has(i)?[[ms,place.get(i),k]]:k===2?[]:[[ms,-1,0]])
}
return {lire,clair,nu,estSousTitres,sousTitres,dires,colonnes,couper,ecart,ordonner,presque,situer,metre,syllabes,arabe,motsDe,enDeux,inserer,retirer,enTitre,enVers,tempsDe,reperes,deplacer}
})();
if(typeof module==='object')module.exports=OeuvresTexte;
