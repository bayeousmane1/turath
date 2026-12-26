/* Le texte d'une œuvre, tel qu'on l'a : collé, tiré d'un fichier, ou des sous-titres d'une récitation. Ce module y reconnaît les vers, leurs deux moitiés,
   la phonétique et les traductions. Rien n'est ajouté ni corrigé, et rien ne se perd sans être dit : ce dont il doute est à relire, par qui connaît le texte.
   Un vers écrit d'une pièce se coupe à ce qui le marque : un signe ; sinon, la virgule de sa phonétique ; sinon le mètre, le même dans tout le poème. */
const OeuvresTexte=(()=>{
'use strict';
const COEUR=typeof OeuvresCoeur==='object'?OeuvresCoeur:require('./coeur.js');
const exige=(ok,m)=>{if(!ok)throw Error(m)};
const INVISIBLES=/[\x00-\x08\x0e-\x1f\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufe0e\ufe0f\ufeff\u20e3]/g;      // et le cadre d'un chiffre-touche
const SEPARE=/\s*(?:[*٭∗⁎＊✱★☆۞]{1,3}|\||\t|…+|\.{3,})\s*/;
const VIRGULE=/\s*[,،;؛/|*…]\s*|\s+[-–—]\s+|\s*\.{3,}\s*/;
const lettres=/\p{L}/u,ARABE='\\u0620-\\u064a\\u066e-\\u06d3\\u0750-\\u077f\\u08a0-\\u08c7\\ufb50-\\ufdfb';      // le wolofal a ses lettres à lui
const UNE_ARABE=RegExp(`[${ARABE}]`),UNE_AUTRE=RegExp(`[^\\P{L}${ARABE}]`,'u'),OUVRE_ARABE=RegExp(`^\\P{L}*[${ARABE}]`,'u'),TOUTES_ARABES=RegExp(`[${ARABE}]`,'g'),compte=(s,re)=>(s.match(re)||[]).length;
/* Les mêmes mots, les mêmes lignes reviennent à chaque essai : ce que l'on en a tiré se garde un moment. */
const retenir=f=>{const m=new Map();return s=>{let r=m.get(s);if(r===undefined){if(m.size>9999)m.clear();m.set(s,r=f(s))}return r}};
/* Une ligne arabe est faite de lettres arabes, ou presque. Une phrase française qui cite un mot n'en est pas une ; un vers qui suit une marque latine (« R/ ») en est une. */
const arabe=retenir(s=>UNE_ARABE.test(s)&&(!UNE_AUTRE.test(s)||compte(s,TOUTES_ARABES)>(OUVRE_ARABE.test(s)?.3:.7)*compte(s,/\p{L}/gu)));
const TIRET=/^\s*[-–—]\s*$/,LONGUE=40;      // un tiret seul tient la place d'une ligne qui manque ; un vers n'a guère plus de quinze mots
const ascii=s=>s.replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)&15);
const milieu=l=>{const t=[...l].sort((a,b)=>a-b);return t.length?t[t.length>>1]:0};
const compter=l=>{const m=new Map();for(const x of l)m.set(x,(m.get(x)||0)+1);return [...m].sort((a,b)=>b[1]-a[1])};
const somme=l=>l.reduce((a,b)=>a+b,0),deux=n=>String(n).padStart(2,'0');
const ENTITES={amp:'&',lt:'<',gt:'>',quot:'"',apos:'\'',nbsp:' ',lrm:'',rlm:'',zwnj:'\u200c',zwj:'\u200d'};
/* Le texte sans ce qui ne se voit pas. Au-delà de trois blancs, ou de neuf tabulations, un de plus ne dit rien de plus. Word écrit une fin de ligne avec \x0b et un saut de page avec \x0c. Quelques lettres-dessins (« ﻻ ») deviennent des lettres ;
   un texte qui n'est fait que d'elles les garde : il vient d'un PDF, et sera refusé. */
const DESSINS=/[\ufe80-\ufefc]/g;
function clair(s){
  s=s.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]{2,6}));/gi,(t,d,h,n)=>d||h?String.fromCodePoint(d?+d:parseInt(h,16)):ENTITES[n.toLowerCase()]??t).replace(/\r\n?|[\x0b\x0c\x85\u2028\u2029]/g,'\n').replace(INVISIBLES,'')
    .replace(/[^\S\n\t]{4,}/g,'   ').replace(/(?:[^\S\n\t]*\t){9,}/g,'\t'.repeat(9));
  return (s.match(DESSINS)||[]).length>.25*(s.match(/[\u0620-\u064a]/g)||[]).length?s:s.replace(DESSINS,c=>c.normalize('NFKC'))
}

/* ---- Les sous-titres (.srt, .vtt) : un vers chacun, et l'instant où il commence ---- */

const HEURE='(?:(\\d{1,3}):)?(\\d{1,2}):(\\d{2})[,.](\\d{1,3})';
const TEMPS=RegExp(`^\\s*${HEURE}\\s*(?:[-–—=]+\\s*>|[→⟶➔➜⇒]|--+)\\s*${HEURE}`);      // un traitement de texte change volontiers « --> » en « → »
const estSousTitres=s=>clair(s).split('\n').some(l=>TEMPS.test(ascii(l)));
/* Le texte d'une ligne sans ses marques de mise en forme : une seule le plus souvent, plusieurs autour d'un <br>. Un long blanc reste une tabulation. */
function nettes(ligne){
  return ligne.split(/<br\s*\/?>|\\N/i).map(s=>s.replace(/<\/?(?:i|b|u|s|c|v|font|span|lang|ruby|rt)\b[^<>]*>|<[\d:.]+>|\{\\[^{}]*\}/g,'').replace(/^[\s♩♪♫♬🎵🎶]+|[\s♩♪♫♬🎵🎶]+$/gu,'').replace(/[^\S\t]{3,}/g,'\t').replace(/\s*\t\s*/g,'\t').replace(/[^\S\t]+/g,' '))
    // Une ligne sans aucune lettre n'est pas du texte. Un tiret, lui, tient la place d'une colonne vide.
    .filter(s=>lettres.test(s)||TIRET.test(s)).flatMap(s=>arabe(s)?ecritures(s):[s.replace(/\t/g,' ')])
}
/* « [موسيقى] », « (applaudissements) » : ce que l'on entend, et non un vers. Entre parenthèses, d'autres mots peuvent être un refrain. */
const BRUIT=/^(?:\[[^[\]]{2,30}\]|\((?:موسيق|تصفيق|musi[ckq]|applau)[^()]{0,25}\))$/i,bruit=s=>BRUIT.test(s)&&enMots(s).length<4;
/* {l:[{debut,fin,lignes,nom}], relire:[[nom, pourquoi]], suit : après lequel de l vient chaque nom}. Un défaut est nommé avec le numéro de sa ligne. */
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
  // Tant de lignes entre crochets, toutes différentes : c'est le texte qui s'écrit ainsi.
  const l=[],relire=[],suit=new Map(),sons=new Map(),encadre=new Set(lignes.filter(s=>/^\s*\[[^[\]]+\]\s*$/.test(s))).size>.2*temps.length+1;let numero=temps[0][0]?lignes[temps[0][0]-1].trim():'';
  temps.forEach(([n,a,b],k)=>{
    const corps=lignes.slice(n+1,temps[k+1]?.[0]),rang=ascii(numero),s=Math.floor(a/1000);
    const nom=`sous-titre ${/^\d+$/.test(rang)?+rang:k+1} (${deux(Math.floor(s/3600))}:${deux(Math.floor(s/60)%60)}:${deux(s%60)})`;
    // La ligne collée au temps suivant est le numéro de ce sous-titre-là ou, dans un .vtt, son nom.
    numero=corps.length&&k+1<temps.length?corps[corps.length-1].trim():'';
    if(/^\d+$/.test(ascii(numero))||vtt&&numero&&!arabe(numero)&&!(corps[corps.length-2]||'').trim())corps.pop();
    let dits=[],vide=false,saute=false;suit.set(nom,l.length-1);
    for(const x of corps){
      if(!x.trim()){vide=dits.length>0;saute=false}
      else if(vtt&&vide&&/^(NOTE|STYLE|REGION)\b/.test(x)||saute)saute=true;
      else{
        const neuves=nettes(x);
        if(vide&&neuves.length){relire.push([nom,`une ligne vide le coupe ; ce qui la suit est gardé avec lui : « ${neuves[0].slice(0,60)} »`]);vide=false}
        dits.push(...neuves)
      }
    }
    const bruits=encadre?[]:dits.filter(bruit),avant=l[l.length-1];dits=dits.filter(s=>!bruits.includes(s));
    for(const s of bruits)sons.set(s,[...sons.get(s)||[],nom]);
    if(dits.length&&avant&&a===avant.debut){       // deux langues réunies dans un même fichier : un seul vers
      exige(!(dits.some(arabe)&&avant.lignes.some(arabe)),`${avant.nom} et ${nom} commencent au même instant : ils ne peuvent pas dire deux vers`);
      avant.lignes.push(...dits)
    }else if(dits.length)l.push({debut:a,fin:b,lignes:dits,nom});
    else if(!bruits.length)relire.push([nom,'sans texte, laissé de côté'])
  });
  for(const [s,noms] of sons)relire.push([noms[0],`${cite(s)} n’est pas un vers, et n’est pas gardé${noms.length>1?` (${noms.length} fois)`:''}`]);
  exige(l.length,'aucun texte dans ces sous-titres');
  return {l,relire,suit}
}

/* ---- Les consonnes, dans les deux écritures ---- */

const table=(a,b)=>Object.fromEntries([...a].map((c,i)=>[c,b[i]]));
const ARABES=table('بتثجحخدذرزسشصضطظعغفقكلمنهة','btCjHxdDrzsSsdtzEGfqklmnhT'),POINTEES=table('ḥṣḍṭẓʿʽ‘`','HPQUVEEEE'),SIMPLES={P:'s',Q:'d',U:'t',V:'z'},DEUX={t:'C',k:'x',d:'D',s:'S',c:'S',g:'G'};      // « th », « kh »… : une lettre en deux signes
/* Les lettres d'un mot, chacune avec ses signes. La hamza que porte un yâ' ou un wâw n'en fait pas une consonne : NFC les garde ensemble. */
function signees(mot){
  const l=[];
  for(const c of mot.normalize('NFC').replace(/ـ/g,''))if(/\p{M}/u.test(c)){if(l.length)l[l.length-1][1]+=c}else l.push([c,'']);
  return l
}
const consonnesArabes=retenir(mot=>{
  const l=signees(mot);let r='';
  l.forEach(([c,s],i)=>{
    const [d,avant]=l[i-1]||['',''];
    if(c==='ل'&&!s&&'ال'.includes(d||' ')&&'تثدذرزسشصضطظلن'.includes(l[i+1]?.[0]||' ')){r+='L';return}      // celui de l'article, devant une lettre solaire
    if(c==='ه'&&avant.includes('\u0652')&&'tkds'.includes(r.slice(-1)||' ')){r=r.slice(0,-1)+DEUX[r.slice(-1)];return}      // le « th » de « kânathâ » s'entend comme celui de « thalj »
    // Un wâw ou un yâ' est une consonne s'il porte une voyelle ou suit un « a » ; sinon, une voyelle longue. Sans aucun signe, l'un ou l'autre.
    const k=!'وي'.includes(c)?ARABES[c]||'':/[\u064b-\u0651]/.test(s)||avant.includes('\u064e')?c==='و'?'w':'y':s||avant?'':c==='و'?'W':'Y';
    r+=k.repeat(s.includes('\u0651')&&!(d==='ل'&&!avant)?2:1)+(/[\u064b-\u064d]/.test(s)?'n':'')      // après l'article, la lettre solaire n'est pas redite
  });
  return r
});
function consonnesLatines(s){
  s=[...s.toLowerCase().normalize('NFC')].map(c=>POINTEES[c]||c).join('').normalize('NFD').replace(/\p{M}/gu,'');
  s=s.replace(/([tkdscg])['’ʼʾ-]?h/g,(_,c)=>DEUX[c]).replace(/dj/g,'j');
  return [...s].filter(c=>'btCjHxdDrzsSPQUVEGfqklmnhwy'.includes(c)).map(c=>SIMPLES[c]||c).join('')
}
/* Ce qui s'écrit ainsi, ou ne s'écrit pas : un tâ' marbûṭa, un wâw ou un yâ' sans aucun signe, le l de l'article devant une lettre solaire. */
const LIBRES={T:'th',W:'w',Y:'y',L:'l'};
/* Les consonnes à changer pour passer de l'arabe à la phonétique. La lettre solaire peut être redoublée, avec ou sans le l ; une lettre que l'on écrit en deux signes n'est souvent pas redoublée.
   La rangée d'après, dans le calcul : x, la consonne arabe ; avant, celle qui la précède. */
function rangee(p,x,avant,b){
  const libre=LIBRES[x],prix=libre||x===avant&&'CxDSG'.includes(x)?0:1,q=[p[0]+prix];
  for(let j=1;j<=b.length;j++){
    const y=b[j-1],double=y===b[j-2];
    q.push(Math.min(p[j]+prix,q[j-1]+(double&&avant==='L'?0:1),p[j-1]+(x===y||libre?.includes(y)||x==='L'&&(double||y===b[j])?0:1)))
  }
  return q
}
const depart=b=>Array.from({length:b.length+1},(_,j)=>j),consonnes=mots=>mots.map(consonnesArabes).join('');
/* [les consonnes qui diffèrent ; la même chose rapportée à leur nombre ; celles que la ligne a de trop, avant ou après sa phonétique, s'il y en a plus de trois]. Une phonétique s'écarte du vers de moins de la moitié, une traduction de plus.
   Une ligne qui porte les deux se juge sur sa phonétique seule. Un paragraphe se juge à son début. */
function ecart(vers,phonetique){
  const a=consonnes(vers.slice(0,900).split(/\s+/)).slice(0,300),b=consonnesLatines(phonetique.slice(0,900)).slice(0,300),aller=p=>{for(let i=0;i<a.length;i++)p=rangee(p,a[i],a[i-1],b);return p};
  const n=aller(depart(b))[b.length],poids=a.replace(/[WY]/g,'').length,trop=n>3?n-Math.min(...aller(Array(b.length+1).fill(0))):0;
  return trop>3?[n,(n-trop+1)/Math.max(poids,1),trop]:[n,n/Math.max(poids,b.length,1),0]
}
/* Les deux moitiés, d'après la virgule de la phonétique ; null quand elle ne tranche pas. */
function couper(vers,phonetique){
  const l=phonetique.split(VIRGULE).filter(Boolean),mots=vers.split(/\s+/).filter(Boolean);
  if(l.length!==2||mots.length<2||mots.length>LONGUE)return null;
  // Chaque coupe : les mots d'avant contre la première partie, ceux d'après contre la seconde. L'une se mesure depuis le début, l'autre depuis la fin.
  const [a,b]=l.map(consonnesLatines),c=mots.map(consonnesArabes),s=c.join(''),fin=[...b].reverse().join(''),notes=[];
  let p=depart(a),i=0,d=b.length;for(const m of c.slice(0,-1)){for(const x of m){p=rangee(p,x,s[i-1],a);i++}notes.push(p[a.length])}
  p=depart(b);i=s.length;for(let k=c.length-1;k>0;k--){for(let j=c[k].length;j--;){i--;if(!j)d=rangee(p,s[i],'',fin)[b.length];p=rangee(p,s[i],s[i-1],fin)}notes[k-1]+=d}
  const k=notes.indexOf(Math.min(...notes));
  return notes.filter(n=>n===notes[k]).length>1||notes[k]>(a.length+b.length)/4?null:enDeux(mots,k+1)
}

/* ---- Le mètre ---- */

const nus=retenir(s=>s.normalize('NFD').replace(/[\p{M}ـ]/gu,'').replace(/ٱ/g,'ا').replace(/ى/g,'ي'));
const VOIX={'\u064e':'a','\u0650':'i','\u064f':'u','\u064b':'ac','\u064d':'ic','\u064c':'uc'},HAMZAS='ءأإؤئ';
/* Ce que l'on dit d'un mot, après le son « avant » : [ce que ce son devient, les sons du mot]. c, une consonne ; a i u, une voyelle brève ; A I U, une longue ; o, la fin de « lahu », « humu » ou « anâ », que le mètre allonge ou non. */
const dit=retenir(avant=>retenir(mot=>{
  const l=signees(mot.replace(/[ﷺﷻ]/g,'').normalize('NFKC')).filter(([c])=>lettres.test(c)),nu=l.map(([c])=>c).join('');let s='',reste=avant;
  l.forEach(([c,g],i)=>{
    const [d,suite]=l[i+1]||['',''],fin=(s||reste).slice(-1),voyelle=/[aiuoAIU]/.test(fin),v=[...g].map(k=>VOIX[k]||'').join('')+(g.includes('\u0670')?'A':''),double=g.includes('\u0651');
    if('اٱ'.includes(c)&&!i){                       // l'élan se tait après une voyelle, et abrège celle qui le précède
      if(!voyelle)s+=v||(d==='ل'?'a':l.length>2&&l[2][1].includes('\u064f')?'u':'i');
      else reste=fin.toLowerCase()
    }else if('اٱ'.includes(c)||c==='ى'&&!v){
      if(/[\u064b-\u064d]/.test(l[i-1]?.[1]));      // « كتابًا » : l'alif qui porte le tanwîn ne se dit pas
      else if(s&&!voyelle)s+=v||'A';                // « ـاً » : le signe est parfois écrit sur l'alif ; ou la voyelle n'est pas écrite, mais l'alif la dit
      else if(s&&fin==='a'&&!/[\u0651\u0652]/.test(suite))s=s.slice(0,-1)+'A'
    }else if(c==='آ')s+='cA';
    else if(c==='ل'&&!g&&/\u0651/.test(suite));     // l'article, devant une lettre solaire
    else if('ويى'.includes(c)&&!v&&!double&&s&&fin===(c==='و'?'u':'i'))s=s.slice(0,-1)+fin.toUpperCase();
    else if(c==='ة')s+=v?'c'+v:'';
    else if(HAMZAS.includes(c)||ARABES[c]||'ويى'.includes(c))s+=(double?'cc':'c')+v
  });
  // Des voyelles longues que l'écriture tait, dans quelques mots de tous les jours.
  if(/لله$|^(ال|[وفبلك])?إله|رحم[نٰ]/.test(nu))s=s.replace(/إله/.test(nu)&&!/لله$/.test(nu)?/a(?=c)/:/a(?=c[^c]*$)/,'A');
  else if(/^[وف]?(ه(ذا|ذه|ذان|ؤلاء)|ذلك|لكن)/.test(nu)||/^[وف]?أولئك/.test(nu))s=s.replace(/a(?=c)/,'A');
  if(/^أنا$/.test(nu)||/[^اويى]ه$/.test(nu)&&/[iu]$/.test(s)||/(ه|ك|ت)م$/.test(nu)&&/u$/.test(s))s=s.slice(0,-1)+'o';
  return [reste,s]
}));
function dire(mots){let s='',fin='';for(const mot of mots){const t=dit(fin)(mot).join('');s+=t.slice(0,-1);fin=t.slice(-1)}return s+fin}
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
const lourd=retenir(m=>{const n=nus(m);return [...n].filter(c=>lettres.test(c)).length+(m.match(/[\u064b-\u064d\u0651آ]/g)||[]).length-(/وا$/.test(n)?1:0)}),peser=mots=>somme(mots.map((m,i)=>lourd(m)-(i&&nus(m)[0]==='ا'?1:0)));
const enMots=s=>s.split(/\s+/).filter(m=>lettres.test(m));
/* La consonne de la rime : la dernière, une fois ôtée la voyelle longue qui la suit. Une hamza rime avec une autre, quelle que soit la lettre qui la porte. */
const rime=retenir((mot='')=>nus(mot.normalize('NFC').replace(/[أإؤئآ]/g,'ء')).replace(/[^\p{L}]/gu,'').replace(/ة/g,'ه').replace(/([^اوي])[اوي]$/,'$1').slice(-1));
/* Ces petits mots appellent le suivant : une première moitié ne finit guère sur eux. */
const APPELLE=/^[وف]?(ما|من|في|لا|الي|علي|عن|او|ان|يا|لم|لن|قد|ثم|هل|كي|لو|مع|ام|اذ|اذا|بل|كل|بن|ابن|الا|حتي|غير|عند|بين|هو|هي|ذو|ذا|ذي)$/;
/* Un mot auquel ses voyelles manquent : sa première lettre, ou deux qui se suivent, ne portent rien. Les lettres longues, l'article et la fin du mot s'écrivent souvent sans signe. */
function bancal(mot){
  let l=signees(mot).filter(([c])=>lettres.test(c));
  const article=/^[وف]?(?:[بك]?[اٱ]ل|لل)(?=.)/.exec(l.map(([c])=>c).join(''));if(article)l=l.slice(article[0].length);
  const seule=k=>l[k]&&!l[k][1]&&!'اٱآويىة'.includes(l[k][0])&&!'اويى'.includes(l[k+1]?.[0]||' ');
  return l.length>1&&(seule(0)||l.some((_,k)=>k+2<l.length&&seule(k)&&seule(k+1)))
}
/* Les voyelles sont-elles écrites ? Quelques mots sans les leurs suffisent à fausser la mesure : le texte se mesure alors comme s'il n'en avait aucune. */
function voyelle(vers){
  const un=Math.ceil(vers.length/200),l=vers.filter((_,i)=>i%un===0).flatMap(v=>v.mots),s=l.join(' ');
  return (s.match(/[\u064b-\u0652]/g)||[]).length>=.5*(nus(s).match(/\p{L}/gu)||[]).length&&l.filter(bancal).length<=.03*l.length
}

/* Où finit la première moitié de chaque vers. vers : [{mots, coupe : le nombre de mots de la première moitié s'il est connu}].
   Rend null quand ce n'est pas un poème, sauf si l'on y tient ; sinon, pour chacun, {coupe, cout : son écart au mètre, doute, trop : [syllabes de trop de chaque moitié], autre : la coupe que le mètre préfère de loin}.
   Une ligne redite ne prouve rien de plus : elle se mesure une fois. */
function metre(vers,tenir){
  const cles=vers.map(v=>v.mots.join(' ')+'|'+v.coupe),uns=new Map(vers.map((v,i)=>[cles[i],v])),r=mesurer([...uns.values()],tenir);
  if(!r)return null;
  [...uns.keys()].forEach((k,i)=>uns.set(k,r[i]));return cles.map(k=>uns.get(k))
}
function mesurer(vers,tenir){
  const dits=voyelle(vers),cas=vers.map(({mots,coupe})=>{
    const total=peser(mots),l=[];
    for(let k=1;k<mots.length;k++){
      const a=mots.slice(0,k),b=mots.slice(k),part=peser(a)/total;
      if(k===coupe||part>.3&&part<.7)l.push({k,part,a:dits?syllabes(a):0,b:dits?syllabes(b):0,rime:rime(a[a.length-1])===rime(b[b.length-1])?0:1,suite:APPELLE.test(nus(a[a.length-1]))?1:0,cout:0,trop:[0,0]})
    }return {l,total,mots,coupe}
  }),pleins=cas.filter(c=>c.l.length);
  if(!pleins.length)return null;
  const normal=milieu(pleins.map(c=>c.total)),pareils=ecart=>pleins.filter(c=>Math.abs(c.total/normal-1)<ecart).length/vers.length;
  if(!tenir&&pareils(.25)<.65)return null;      // des phrases, de toutes les longueurs
  // Un vers a seize syllabes au moins, vingt-quatre lettres quand on ne peut les compter : plus court, c'est une litanie, ou une seule moitié.
  if(!tenir&&vers.every(v=>v.coupe===undefined)&&(dits?milieu(pleins.slice(0,60).map(c=>syllabes(c.mots).length))<16:normal<24))return null;
  // La moins chère d'abord ; mais une coupe connue reste la sienne.
  const choisir=()=>{for(const c of pleins){c.l.sort((x,y)=>x.cout-y.cout);c.mieux=c.l[0];c.doute=c.l.length>1&&c.l[1].cout-c.l[0].cout<(dits?.55:1.4);const j=c.l.findIndex(x=>x.k===c.coupe);if(j>=0){c.doute=false;c.l.unshift(...c.l.splice(j,1))}}};
  let rimees=0;
  for(let tour=0;tour<6;tour++){
    if(tour)rimees=somme(pleins.map(c=>1-c.mieux.rime))/pleins.length;
    const bonus=rimees>.55&&pleins.length>3?1:0;                                               // chaque vers rime avec lui-même : un signe de plus
    if(dits&&tour&&pleins.length>3){
      const airs=['a','b'].map(k=>[air(pleins.map(c=>c.l[0][k])),new Map()]);                   // le même rythme revient sans cesse : il ne se mesure qu'une fois
      const mesure=(w,[p,vus])=>{const k=w.join();if(!vus.has(k))vus.set(k,accord(w,p));return vus.get(k)};
      for(const c of pleins)for(const x of c.l){const [m,a]=mesure(x.a,airs[0]),[n,b]=mesure(x.b,airs[1]);x.cout=m+n+bonus*x.rime+.5*x.suite;x.trop=[a,b]}
    }else{
      const r=tour&&pleins.length>2?milieu(pleins.map(c=>c.l[0].part)):.5;      // un vers ou deux ne disent pas où leurs moitiés finissent d'habitude
      for(const c of pleins)for(const x of c.l)x.cout=dits?accord(x.a,x.b)[0]+.3*Math.abs(x.a.length-x.b.length)+.5*x.suite:Math.abs(x.part-r)*c.total+2*bonus*x.rime+2*x.suite
    }
    choisir()
  }
  // Un poème rime : d'un vers à l'autre, ou d'une moitié à l'autre ; sur quelques vers, trois lettres semblables sur cinq sont un hasard. Moins il rime, plus il faut que le mètre soit net ; et sans voyelles, il ne se mesure pas.
  const couts=pleins.map(c=>c.mieux.cout),part=Math.max(rimees,compter(vers.map(v=>rime(v.mots[v.mots.length-1])))[0][1]/vers.length),rimes=part>=(vers.length<8?.75:.6);
  if(!tenir&&(couts.filter(x=>x<=(dits&&!rimes?2.3:3.3)).length<.6*vers.length||vers.length>2&&!rimes&&(!dits||milieu(couts)>(part>.6?2.1:1.3))))return null;
  const sur=dits&&pleins.length>7&&milieu(couts)<1,suivi=pareils(.13)>=.75;      // sans des vers presque tous de même longueur, il n'y a pas de mètre à suivre, ni d'autre coupe à proposer
  return cas.map(({l:[x],mieux,doute,coupe})=>x?{coupe:x.k,cout:x.cout,doute:doute||x.cout>(dits?3.3:4.2)||vers.length<8&&!dits||coupe===undefined&&x.trop[0]*x.trop[1]<0,trop:sur?x.trop:[0,0],autre:suivi&&x.cout-mieux.cout>(dits?1:2.8)?mieux.k:0}:null)      // trop d'un côté et trop peu de l'autre : un mot est peut-être à cheval
}

/* ---- Des lignes aux vers ---- */

/* Le pas de ces nombres s'ils se suivent, de un en un ou de cinq en cinq, même quand la suite reprend au début ; sinon 0. */
function pasDe(l){
  const sauts=l.slice(1).map((n,i)=>n-l[i]),[pas,n]=compter(sauts.filter(x=>x>0))[0]||[0,0];
  return [1,2,5,10].includes(pas)&&n>=.5*sauts.length&&sauts.filter((x,i)=>x===pas||l[i+1]===pas).length>=.7*sauts.length&&(pas===1||l[0]<=pas||l.length>2&&l.every(x=>x%pas===0))?pas:0
}
/* Ces nombres numérotent-ils un texte de « total » lignes ? Ils se suivent, à intervalles réguliers, jusqu'à la fin ; ce qui vient avant le premier est un titre. Deux nombres qui se suivent par hasard font partie du texte, et y restent.
   vus : [[rang de la ligne, nombre]]. Rend leur pas, ou 0. */
function numerotent(vus,total,fin){
  vus=vus.filter((x,i)=>!i||x[1]!==vus[i-1][1]);const pas=pasDe(vus.map(x=>x[1])),premier=pas&&vus[0][1]<=pas;
  if(!pas||vus.length<3&&total>6)return 0;
  const sauts=vus.slice(1).map((x,i)=>x[0]-vus[i][0]),e=milieu(sauts),marge=vus.length>2||premier?Math.max(1,.2*total):0,avant=premier?0:vus[0][0],apres=total-1-vus[vus.length-1][0],[pres,loin]=fin?[apres,avant]:[avant,apres];
  return pres<=(pas>1?e:0)+marge&&loin<e+marge&&sauts.filter(x=>x>=.5*e&&x<=2*e).length>=.7*sauts.length?pas:0
}
/* Un recueil numéroté 1, 2, 3… l'est déjà à l'écran : ses numéros partent, et disent où un vers commence ou finit. */
const TETE=/^\s*(?:(?:[-–—*•]\s*|#)?(?:(?:vers|verset|bayt|البيت|بيت)\s*)?(?:n[°º]\s*)?[[({<﴿﴾]?\s*(\d{1,4})\s*(?:[\])}>﴾﴿°º]\s*[.:\-–،/]?|\s[-–—*]\s|[.:\-–،٫/ـ]+)?|[①-⑳])\s*(?=[^\d\s])/i,FIN=/(?:[-–—*.]\s{0,3})?[[({<﴿﴾۝]?\s{0,3}(\d{1,4})\s{0,3}[\])}>﴾﴿۝\-–—*.]?$/;
/* Une puce n'est pas du texte. Ni une lettre d'ordre (« أ - »), devant chaque vers même s'il tient sur deux ou trois lignes. Ni ce qui décore presque toutes les lignes, au début ou à la fin : un trait, une fleur. Les crochets et les guillemets, eux, restent. */
const PUCE=/^[•·▪●○◦■‣➢➤►]\s*/,LETTRE=RegExp(`^\\(?[${ARABE}]\\s*(?:ـ*\\s*[-–—)*]|ـ+(?=\\s))\\s*`,'u'),DECOR='(?:[^\\p{L}\\p{M}\\p{N}\\s.,;:!?،؛؟…#|()[\\]{}«»‹›"“”﴿﴾\'’‘`´]\\s*){1,9}',DEVANT=RegExp(`^(?:${DECOR}|[${ARABE}]ـ?\\s*[-–—.):/]\\s*)`,'u'),DERRIERE=RegExp(`\\s*${DECOR}$`,'u');
function sansNumeros(l){
  for(const sorte of [true,false]){
    const ici=l.filter(x=>x.s&&arabe(x.s)===sorte);
    for(const [re,part] of [[PUCE,0],[LETTRE,.3],[DEVANT,.8],[DERRIERE,.8]]){const vus=ici.filter(x=>re.test(x.s));if(vus.length>2&&vus.length>part*ici.length)for(const x of vus)x.s=x.s.replace(re,'')}
  }
  // « Strophe 1 », « Strophe 2 » : des lignes que seul leur nombre distingue le gardent, et ce sont des titres ; sauf, en lettres latines, si aucun vers ne suit la dernière : il y en a alors une sous chaque vers. Un titre marqué « # » garde aussi le sien.
  const series=new Map(),gardes=new Set(),bout=l.map(x=>arabe(x.s)).lastIndexOf(true);
  for(const x of l){const m=x.s.length<40&&/^(\D*[^\d\s(])[\s(]*(\d{1,3})\P{L}*$/u.exec(ascii(x.s));if(m&&lettres.test(m[1])&&enMots(m[1]).length<4)series.set(m[1],[...series.get(m[1])||[],[x,+m[2]]])}
  for(const s of series.values())if(s.length>1&&s.every(([,n],i)=>n===1||i&&n===s[i-1][1]+1)){const [x]=s[s.length-1],titre=arabe(x.s)||l.indexOf(x)<bout;for(const [x] of s){x.titre=titre;gardes.add(x)}}
  if(!l.some(x=>!x.titre&&arabe(x.s))){for(const x of l)x.titre=false;gardes.clear()}      // il faut bien qu'il reste des vers
  if(l.some(x=>/\p{N}/u.test(x.s)))for(const sorte of [true,false])for(const re of [TETE,FIN]){
    const ici=l.filter(x=>!gardes.has(x)&&!/^#+\s/.test(x.s)&&arabe(x.s)===sorte),vus=ici.map((x,i)=>[i,re.exec(ascii(x.s))]).filter(([,m])=>m).map(([i,m])=>[i,m[1]?+m[1]:m[0].trim().charCodeAt(0)-9311,m]),pas=numerotent(vus,ici.length,re===FIN);
    // Un nombre étranger à la suite (« 100 oiseaux ») fait partie du texte.
    const voisin=(k,d)=>{const n=vus[k][1];while(vus[k]?.[1]===n)k+=d;return vus[k]?.[1]===n+d*pas};
    if(pas)vus.forEach(([i,,m],k)=>{if(!voisin(k,1)&&!voisin(k,-1))return;const x=ici[i];x.s=(re===TETE?x.s.slice(m[0].length):x.s.slice(0,m.index)).trim();if(pas===1)x.numero=re===TETE?'tete':'fin'})
  }return l
}
/* Les signes au milieu d'une ligne : [le signe, où il commence, où il finit]. Une étoile en vaut une autre, une tabulation vaut une barre, et deux espaces sont un signe. */
const signes=s=>[...s.matchAll(/\s*(\t|(?:\.\s?){3,}|[^\p{L}\p{M}\p{N}\s]+|\s{2,})\s*/gu)].filter(m=>m.index&&m.index+m[0].length<s.length)
  .map(m=>[/^[*٭∗⁎＊✱★☆۞]/.test(m[1])?'*':m[0].includes('\t')?'|':/^\.\s?\.\s?\./.test(m[1])?'…':m[1].trim()[0]||' ',m.index,m.index+m[0].length]);
/* Celui qui sépare les deux moitiés, appris du texte : on le trouve une seule fois, vers le milieu, dans presque chaque ligne. Rend {c : ce signe, place : la part de la ligne qui le précède}. */
function separateur(l){
  const vus=[];
  for(const s of l)if(s.length<600){
    const n=peser([s]),ici=signes(s),fois=new Map(compter(ici.map(x=>x[0])));
    for(const [c,i] of ici){const part=peser([s.slice(0,i)])/n;if(fois.get(c)===1&&part>.3&&part<.7)vus.push([c,part])}
  }
  const [c,n]=compter(vus.map(x=>x[0]))[0]||['',0];
  return n>=(/[،,.؛;:؟!«»"()]/.test(c)?.75:.5)*l.length&&n?{c,place:milieu(vus.filter(x=>x[0]===c).map(x=>x[1]))}:null
}
/* Les deux moitiés d'une ligne : {ar : [avant, après], n : le nombre de signes}, ou null si elle est d'une pièce. L'étoile et la barre ne servent qu'à cela. Un signe appris, loin de sa place, n'est qu'une ponctuation ; là où il manque, un long blanc en tient lieu. */
function partager(s,appris){
  const l=signes(s),francs=l.filter(([c])=>'*|'.includes(c)),place=francs.length?.5:appris.place??.5,n=l.length>20?0:peser([s]);
  const loin=([francs,l.filter(([c])=>c===appris.c),l.filter(([c,a,b])=>appris.place&&c===' '&&b-a>2)].find(x=>x.length)||[]).map(x=>[Math.abs((n?peser([s.slice(0,x[1])])/n:x[1]/s.length)-place),x]).filter(([d])=>francs.length||d<.12).sort((x,y)=>x[0]-y[0]);
  if(!loin.length)return null;
  const [,a,b]=loin[0][1];
  return {ar:[s.slice(0,a).trim(),s.slice(b).trim()],n:loin.length}
}
/* Ce que la première de ces deux lignes fait du vers, d'ordinaire. Une vraie moitié en fait, d'un poème à l'autre, de .45 à .56. */
const premiere=l=>milieu(l.map(([a,b])=>peser(enMots(a))/peser(enMots(a+' '+b)))),bancales=l=>Math.abs(premiere(l)-.5)>.065;
/* Ces paires de lignes sont-elles des vers que la largeur de la page a repliés ? Une page tient au moins vingt-quatre lettres ; la première ligne va au bout de la place, au mot près, sans rien qui la ferme, et elle n'est pas la moitié du vers. Rend 'net' quand le mètre finit cette moitié ailleurs, et tombe bien plus juste, 'vague' quand il faudra demander, '' sinon. */
function replies(l){
  const n=l.map(x=>nus(x[0]).length),large=Math.max(...n);
  if(l.length<3||large<24||l.filter(([a,b],i)=>n[i]+1+nus(b).search(/\s|$/)>.9*large&&!/[.،؛:؟!]$/.test(a)).length<.8*l.length||!bancales(l))return '';
  // Ce qu'il en coûte de finir les moitiés où le mètre le veut, puis au bout des lignes. Soixante vers suffisent à le dire.
  const un=Math.ceil(l.length/60),vers=l.filter((_,i)=>i%un===0).map(p=>({mots:motsDe(p),bout:motsDe([p[0],'']).length})),prix=v=>{const r=metre(v);return r?somme(r.map(x=>x?x.cout:9))/v.length:9},p=prix(vers);
  return p>8?'':voyelle(vers)&&p<2&&prix(vers.map(v=>({...v,coupe:v.bout})))>p+.5?'net':'vague'
}
const PLIS=(quoi,sinon)=>[`${quoi} semblent repliés au bout de la page, et chacun est coupé vers son milieu : vérifie où finit la première moitié. Si chaque ligne en est une, ${sinon}`,'ensemble'];
const TITRE=/^(بسم الله الرحمن الرحيم|الباب|باب|الفصل|فصل|المقدمة|مقدمة|الخاتمة|خاتمة|وقال|قال|تمت|انتهي)( |$)/;
/* Ce qui ouvre ou ferme un texte, « Au nom de Dieu », « Fin », n'est la moitié d'aucun vers. */
const HORS=/^\P{L}*(بسم الله( الرحمن الرحيم)?|(تمت?|انتهي|انتهت)( \S+){0,2})\P{L}*$/u,horsTexte=(s,n=nus(s))=>HORS.test(n)&&peser(enMots(s))<20;
/* Une ligne qui s'annonce comme un titre : elle s'ouvre ainsi, ou finit par deux points. Il n'est sûr que si elle porte un « # », ou si seul son nombre la distingue d'autres : alors x.titre est vrai. */
const annonce=(x,n=nus(x.s))=>x.titre||/[:：]\s*$/.test(x.s)||horsTexte(x.s,n)||TITRE.test(n.trim());
/* La rime confirme-t-elle ces paires ? Celle des secondes moitiés, ou celle des deux moitiés d'un même vers. */
const riment=l=>Math.max(compter(l.map(r=>r[1]))[0][1],l.filter(r=>r[0]===r[1]).length)>=.75*l.length;
/* Ces lignes sont-elles des vers entiers, ou une moitié chacune ? La longueur le dit presque toujours, et sinon la rime : elle revient à chaque ligne, ou une ligne sur deux. */
function parMoities(l,long){
  const m=milieu(long);
  if(m>=30||m<10)return false;                          // une moitié n'a guère moins de sept syllabes : plus court, c'est une litanie
  if(l.length>3&&compter(l.map(x=>nus(enMots(x.s)[0])))[0][1]>=.6*l.length)return false;      // toutes les lignes ouvertes par le même mot : une litanie aussi
  const r=l.map(x=>rime(enMots(x.s).pop())),[R,n]=compter(r)[0];
  if(n>=.8*r.length&&r.length>3)return false;
  const ou=r.flatMap((x,i)=>x===R?[i]:[]),sauts=ou.slice(1).map((x,i)=>x-ou[i]);
  if(n>=.4*r.length&&sauts.filter(x=>x===2).length>=.6*sauts.length&&sauts.length>1)return true;
  const paires=k=>{let a=0,b=0;for(let i=k;i+1<r.length;i+=2){b++;a+=r[i]===r[i+1]}return b?a/b:0};
  if(r.length>5&&Math.max(paires(0),paires(1))>=.7)return true;
  return m<24
}
/* Une ligne vide devant presque toutes ces lignes ? Elle ne sépare alors rien. */
const aerees=l=>l.filter((x,i)=>i&&x.vide).length>=.7*l.length;
/* Chaque ligne arabe a-t-elle ses lignes latines ? Elles peuvent alors être celles d'une moitié, et ne disent plus où finit un vers. */
const chacune=l=>l.filter(x=>x.barre).length+1>.9*l.length;
/* Combien de lignes compte chaque groupe : un titre sûr, une ligne latine, un numéro et une ligne vide, quand il n'y en a pas partout, séparent deux groupes. */
function groupes(l){
  const rares=!aerees(l),barre=!chacune(l),out=[];
  l.forEach((x,i)=>{if(!i||x.titre||l[i-1].titre||barre&&x.barre||x.numero==='tete'||l[i-1].numero==='fin'||rares&&x.vide)out.push(0);if(!x.titre)out[out.length-1]++});
  return out.filter(Boolean)
}
/* Regroupe les lignes en vers et en titres, au moindre prix : une ligne, deux moitiés qui se suivent, ou un titre. « parDeux » : la mise en page réunit déjà les lignes deux par deux. */
function assembler(l,mode,parDeux){                             // un numéro, quand il y en a, ouvre chaque vers ou le ferme
  if(mode==='moities')mode='ligne';                     // une ligne par vers aussi ; chacune se coupera en deux
  const long=l.map(x=>peser(enMots(x.s))),cles=l.map(x=>nus(x.s)),fois=new Map(compter(cles)),r=l.map(x=>rime(enMots(x.s).pop()));
  // Les titres annoncés ne disent rien des vers : ni leur longueur, ni leur rime.
  let corps=l.map((_,i)=>i).filter(i=>!l[i].annonce);if(!corps.length)corps=l.map((_,i)=>i);
  const poids=corps.map(i=>long[i]),seules=corps.filter(i=>!l[i].coupe).map(i=>long[i]),franches=corps.filter(i=>l[i].coupe).map(i=>long[i]),m=milieu(poids),total=corps.length;
  if(mode==='auto'&&!parDeux&&!franches.length&&(m<10||poids.filter(n=>Math.abs(n/m-1)<.35).length<.6*total))mode='ligne';       // de toutes les longueurs, ou si courtes : ce ne sont pas des vers
  // Un refrain, une ligne redite bien plus souvent que ses voisines, ne dit pas non plus comment vont les vers.
  const refrain=i=>fois.get(cles[i])>2&&[i-1,i+1].every(k=>!l[k]||2*fois.get(cles[k])<=fois.get(cles[i])),moities=corps.filter(i=>!l[i].coupe&&!refrain(i));
  const n=l.filter(x=>x.numero).length,suivis=l.filter(x=>x.barre).length+1,barre=!chacune(l)||mode!=='paire'&&!parDeux;
  const paires=mode==='paire'||mode==='auto'&&seules.length>1&&milieu(seules)<30&&(parDeux||(n>1?n<.7*total:suivis>2&&suivis>.4*total?suivis<.7*total:franches.length<.5*total?parMoities(moities.map(i=>l[i]),moities.map(i=>long[i])):milieu(seules)<.7*milieu(franches)));
  // Sauf si c'est une moitié qui revient de vers en vers : un nombre pair de lignes sépare ses passages. Autour d'un refrain seul sur sa ligne, il est impair.
  const rangs=new Map();corps.forEach((i,k)=>{const x=rangs.get(cles[i]);if(x)x.push(k);else rangs.set(cles[i],[k])});
  const demies=new Set([...rangs].filter(([,x])=>x.slice(1).filter((k,j)=>(k-x[j])%2===0).length>.5*(x.length-1)).map(x=>x[0]));
  const seul=i=>refrain(i)&&!(paires&&demies.has(cles[i])&&[l[i-1],l[i+1]].some(x=>x&&!x.coupe));
  const entier=k=>{const v=corps.slice(Math.max(0,k-15),k+16);return milieu(v.map(i=>l[i].coupe||!paires?long[i]:2*long[i]))};      // ce que pèse un vers, d'après ceux qui l'entourent
  const loin=(n,m)=>4*Math.max(0,Math.abs(Math.log(Math.max(n,1)/m))-.16),s=corps.filter(i=>!seul(i)).map(i=>r[i]);
  const R=compter(paires?s:s.filter((_,i)=>i%2))[0]?.[0],suivies=paires&&s.slice(1).filter((x,i)=>x===s[i]).length>=.4*total;
  const saut=aerees(l)?.3:1;      // une ligne vide au milieu d'un vers se paie, sauf s'il y en a partout
  const cout=Array(l.length+1).fill(Infinity),pas=[];cout[0]=0;
  for(let i=0,k=0;i<l.length;i++){
    if(corps[k+1]<=i)k++;
    const M=entier(k),x=l[i],y=l[i+1],aller=(k,prix,sorte)=>{if(cout[i]+prix<cout[i+k]){cout[i+k]=cout[i]+prix;pas[i+k]=[i,sorte]}};
    const hors=x.titre||horsTexte(x.s,cles[i]),bref=long[i]<.7*(paires?M/2:M),titre=x.titre||mode!=='auto'&&x.annonce&&bref?-1:mode==='ligne'?1e3:hors||x.annonce?.25:(mode==='auto'?long[i]<M:bref)?i?1.3:1.1:3;
    const sans=(a,b)=>n>1&&a.numero!=='tete'&&b.numero!=='fin'?.6:0;
    aller(1,(x.coupe||mode==='ligne'?0:titre>.25&&seul(i)?.2:Math.min(x.tiret?.5:9,loin(long[i],M)+(paires?.6:0)))+sans(x,x),'vers');
    if(y&&mode!=='ligne'&&!x.coupe&&!y.coupe&&!hors&&!y.titre&&!horsTexte(y.s,cles[i+1])&&!(barre&&y.barre)&&y.numero!=='tete'&&x.numero!=='fin')aller(2,(y.vide?saut:0)+(seul(i)||seul(i+1)?.6:0)+(mode==='paire'?.3:1)*(loin(long[i],M/2)+loin(long[i+1],M/2))+(mode==='paire'?0:sans(x,y))+((suivies?r[i]===r[i+1]:r[i+1]===R)?0:.45),'paire');
    aller(1,titre,'titre')
  }
  const out=[];for(let i=l.length;i>0;i=pas[i][0])out.unshift([pas[i][1],l.slice(pas[i][0],i)]);
  return out
}

/* ---- Les colonnes ---- */

const FRANCAIS=/(^|[\s'’(«])(le|la|les|l|de|du|des|d|et|est|un|une|que|qui|qu|dans|pour|sur|par|je|il|elle|nous|vous|mon|ma|mes|ton|ta|son|sa|ses|au|aux|ce|ces|cette|en|à|tu|te|si|ne|pas|avec|sans|ils|leur|leurs)(?=[\s'’,.;:!?»)]|$)/gi;
const WOLOF=/(^|\s)(la|ma|sa|ta|ne|de|na|mu|sama|ci|di|ak|moo|mooy|bi|yi|ji|gi|si|wi|ñi|ngir|naa|nga|ñu|ko|bu|yu|ku|ñoo|laa|lay|du|ndax|am|dafa|fi|te|xam|ñépp|yépp)(?=[\s,.;:!?]|$)/gi;
const penche=retenir(s=>compte(s,FRANCAIS)-compte(s,WOLOF));      // vers le français, ou vers le wolof ; les mots des deux langues ne disent rien
const langue=l=>{const w=l.filter(s=>penche(s)<0).length,f=l.filter(s=>penche(s)>=0&&compte(s,FRANCAIS)).length,seuil=.3*l.length;return w>f&&w>seuil?'w':f>w&&f>seuil?'f':''};
const cite=s=>`« ${s.length>60?s.slice(0,59)+'…':s} »`;
/* Où est la phonétique sous l'arabe, dans l'ensemble du texte : [son nombre de lignes : aucune, une, ou deux quand elle est écrite moitié par moitié ; combien de lignes la précèdent]. Cinquante vers suffisent à le dire.
   La colonne d'un tableau se juge aux cases qu'elle remplit ; ailleurs, la phonétique a sa place plus d'une fois sur deux, même si un tiret la garde. */
function phonetiques(u,tableau){
  const avec=u.filter(x=>x.reste.some(Boolean)),un=Math.ceil(avec.length/50),e=avec.filter((_,i)=>i%un===0);
  const loin=([k,j])=>{const la=e.filter(x=>x.reste.length>=j+k),l=la.filter(x=>x.reste[j]).map(x=>ecart(x.ar.join(' '),x.reste.slice(j,j+k).join(' '))[1]);return l.length&&(tableau||la.length>.5*e.length)?milieu(l)+.1*(k-1):1};
  const essais=[[1,0],[2,0],[1,1],[1,2],[2,1],[2,2]].map(x=>[loin(x),x]).filter(([d,[,j]])=>d<(j?.4:.5)).sort((a,b)=>a[0]-b[0]);
  return essais.length?essais[0][1]:[0,0]
}
/* Sans les cases vides de la fin. */
const rogner=l=>{const r=[...l];while(r.length&&!r[r.length-1])r.pop();return r};
/* Dans un tableau, une colonne entière est la phonétique, le français ou le wolof. Ses consonnes ou sa langue le disent ; sinon, sa place dans l'ordre du guide, ou la première qui reste. k et j : ce que rend « phonetiques ». */
function parColonnes(u,noter,k,j){
  const place=k?[j]:[],libres=[0,1,2].filter(c=>(c<j||c>=j+k)&&u.some(x=>x.reste[c])),langues=libres.map(c=>langue(u.map(x=>x.reste[c]).filter(Boolean)));
  ['f','w'].forEach((x,n)=>{const c=libres[langues.indexOf(x)];if(c!==undefined)place[n+1]=c});
  const guide=u.some(x=>x.guide)&&place.every((c,p)=>c===undefined||c===p);
  libres.forEach((c,n)=>{
    if(place.includes(c))return;
    const la=guide&&place[c]===undefined?c:[1,2].find(p=>place[p]===undefined),i=u.findIndex(x=>x.reste[c]),s=cite(u[i].reste[c]);
    if(la===undefined)u.forEach((x,i)=>{if(x.reste[c])noter(i,`${cite(x.reste[c])} n’a pas de colonne et n’est pas gardé`)});
    else{
      place[la]=c;
      if(!la)noter(i,`la colonne de la phonétique ne dit pas la même chose que l’arabe : ${s}`,'ensemble');
      else if(la===2)noter(i,`la seconde traduction n’est pas reconnue comme du wolof : ${s}. Elle est rangée dans la colonne du wolof`,'ensemble')
    }
  });
  return [k?1:0,u.map(x=>rogner([k===2?x.reste.slice(j,j+2).filter(Boolean).join(', '):x.reste[place[0]]||'',x.reste[place[1]]||'',x.reste[place[2]]||'']))]
}
/* Les lignes de chaque vers, chacune dans sa colonne : phonétique, français, wolof. u : [{ar, reste, guide : dans un tableau, ses colonnes suivent-elles l'ordre du guide ? ; fixe : elles y sont déjà}]. */
function ranger(u,noter){
  if(u.some(x=>x.fixe))return [1,u.map(x=>rogner(x.reste))];
  const tableau=u.some(x=>x.guide!==undefined),[k,j]=phonetiques(u,tableau);
  if(tableau)return parColonnes(u,noter,k,j);
  const lignes=compter(u.map(x=>rogner(x.reste).length))[0][0],vide=u.every(x=>!x.reste[0]),loin=(x,...l)=>ecart(x.ar.join(' '),l.join(' '))[1];
  // Là où elle n'est pas à sa place, la phonétique d'un vers se reconnaît à ses consonnes, et passe devant.
  const chercher=(x,r)=>{const e=r.slice(0,6).map(s=>s?loin(x,s):1),p=e.indexOf(Math.min(...e));if(e[p]<.35)r.unshift(...r.splice(p,1));return e[p]<.35};
  let suites=u.map((x,i)=>{
    const r=rogner(x.reste);if(!r.length)return r;
    if(k&&!r[0]&&r.length>lignes&&x.ar.length<2)r.shift();                                               // ce tiret-là tient la place de la seconde moitié
    if(j&&r.length>j)r.unshift(...r.splice(j,k));                                                        // la phonétique, écrite sous la traduction, passe devant
    if(!k)return vide||!r[0]&&r.length>lignes&&(r.length>2||penche(r[1])>=0)||chercher(x,r)?r:['',...r];                 // un tiret de plus que les autres tient déjà sa place
    if(r[0]&&loin(x,...r.slice(0,k))>.5&&!chercher(x,r)&&(r.length<=lignes-k||langue([r[0]]))){noter(i,'sa phonétique manque');return ['',...r]}      // une ligne de moins que les autres, ou une traduction en premier
    if(k===2&&r.length>1&&(r[0]||!r[1]))r.splice(0,2,r.slice(0,2).filter(Boolean).map(s=>s.replace(/^[ ,،;]+|[ ,،;]+$/g,'')).join(', '));
    return r
  });
  // Après elle, chaque colonne va à sa langue ; une langue écrite sur plusieurs lignes n'en fait qu'une. Une colonne que peu de vers remplissent compte si sa langue est nouvelle,
  // sauf quand rien ne sépare les vers (serre) : la ligne de plus est peut-être un titre, un pied de page.
  const pleines=()=>{const c=[];for(let j=1;j<4||suites.filter(r=>r.length>j).length>.5*u.length;j++){const l=suites.map(r=>r[j]).filter(Boolean),x=langue(l);if(l.length>.5*u.length||x&&!u[0].serre&&!c.some(y=>y[1]===x))c.push([j,x])}return c};
  let c=pleines();
  for(let i=c.length-1,k;i>0;i=k-1){
    k=i;while(k&&c[i][1]&&c[k-1][1]===c[i][1]&&c[k-1][0]===c[k][0]-1)k--;
    const a=c[k][0],n=i-k+1;if(n>1)for(const r of suites)if(r.length>a+1)r.splice(a,n,r.slice(a,a+n).filter(Boolean).join(' '))
  }
  c=pleines();
  const fr=(c.find(x=>x[1]==='f')||c.find(x=>!x[1])||[])[0],wo=(c.find(x=>x[1]==='w')||c.find(x=>x[0]!==fr)||[])[0],deuxLangues=fr&&wo;
  if(wo&&c.find(x=>x[0]===wo)[1]!=='w'){const i=suites.findIndex(r=>r[wo]);noter(i,`la seconde traduction n’est pas reconnue comme du wolof : ${cite(suites[i][wo])}. Elle est rangée dans la colonne du wolof`,'ensemble')}
  const usuel=compter(suites.map(r=>r.length))[0][0],seules=[fr,wo].map(c=>c&&u.length>2&&suites.filter(r=>r[c]).length<2);      // un seul vers a cette ligne : elle s'est peut-être égarée là
  suites=suites.map((r,i)=>{
    if(r.length<2)return r;
    const avant=r.length;let f=fr&&r[fr]||'',w=wo&&r[wo]||'';const autres=r.filter((s,j)=>j&&j!==fr&&j!==wo&&s);
    // Une traduction sur les deux : laquelle ? Sa langue le dit ; sinon, à voir.
    if(deuxLangues&&avant<usuel&&!f!==!w&&u[i].reste.length<lignes){
      const s=f||w,l=penche(s);
      if(l)[f,w]=l>0?[s,'']:['',s];else noter(i,`une ligne de moins que les autres sous l’arabe : ${cite(s)} est-elle à sa place ?`)
    }
    const trop=autres.length&&!(f&&w);if(trop){if(f)w=autres.shift();else f=autres.shift()}
    const ici=(trop?[f,w]:[seules[0]&&f,seules[1]&&w]).filter(Boolean);if(ici.length)noter(i,`plus de lignes que les autres sous l’arabe : ${cite(ici.join(' · '))} est-elle à sa place ?`);
    if(autres.length)noter(i,`${cite(autres.join(' · '))} n’a pas de colonne et n’est pas gardé`);
    return rogner([r[0],f,w])
  });
  return [k||suites.some(r=>r[0])?1:0,suites]
}
/* Les cinq colonnes de chaque vers, et ce qui est à relire : [le rang du vers, pourquoi, et parfois quelle sorte ; « ensemble » pour ce qui vaut du texte entier].
   u : [{ar : une ou deux moitiés, reste : les lignes en lettres latines, nom : celui de son sous-titre, entier : à ne pas couper, fixe : ses lignes ont déjà leur colonne, notes : ce qui en est déjà à relire}]. tenir : « jamais » laisse les lignes entières, vrai les coupe toutes, même sans mètre. */
function colonnes(u,tenir){
  const relire=[],noter=(i,...quoi)=>relire.push([i,...quoi]),[k,suites]=ranger(u,noter);
  // Quelques mots qui reviennent sous des vers différents, un mot ou deux chaque fois : est-ce une traduction ?
  const vus=new Map(u.map((x,i)=>[x.ar.join(' '),i])),siennes=[...vus.values()].sort((a,b)=>a-b).filter(i=>suites[i][1]).map(i=>[i,suites[i][1]]),[meme,fois]=compter(siennes.map(x=>x[1].replace(/\P{L}+/gu,' ')))[0]||['',0],[i,s]=siennes.find(x=>x[1].replace(/\P{L}+/gu,' ')===meme)||[];
  if(siennes.length>2){
    if(fois>2&&fois>=.5*vus.size&&enMots(s).length<6)noter(i,`${cite(s)} revient sous ${fois} vers : vérifie que c’est bien leur traduction`,'ensemble');
    else if(milieu(siennes.map(x=>enMots(x[1]).length))<3)noter(i,`la traduction n’a qu’un mot ou deux par vers, comme ${cite(s)} : vérifie que c’en est bien une`,'ensemble');
    else if(langue(siennes.map(x=>x[1]))!=='f')noter(i,`la traduction n’est pas reconnue comme du français : ${cite(s)}. Elle est rangée dans la colonne du français`,'ensemble')
  }
  for(const [i,x] of u.entries())for(const q of x.notes||[])noter(i,...q);
  // Une traduction peut citer en arabe un mot, une formule ; plus long, c'est sans doute un vers qui s'y est égaré.
  const egares=suites.flatMap((r,i)=>{const s=r.find(s=>UNE_ARABE.test(s)&&peser(enMots(s).filter(arabe))>19);return s?[[i,cite(s.slice(s.search(UNE_ARABE)))]]:[]});
  if(egares.length>2)noter(egares[0][0],`de l’arabe est resté dans la traduction ou la phonétique de ${egares.length} vers, comme ${egares[0][1]} : si ce sont des vers, écris chacun sur sa ligne`,'ensemble');
  else for(const [i,s] of egares)noter(i,`de l’arabe est resté dans sa traduction ou sa phonétique : ${s}. Est-ce un vers ?`);
  // Quelques lignes dont la langue contredit celle de leur colonne n'y sont peut-être pas à leur place. Une colonne d'une autre langue est déjà dite, une fois.
  for(const [c,nom,sens] of [[1,'français',1],[2,'wolof',-1]]){
    const la=suites.flatMap((r,i)=>r[c]?[i]:[]),contre=la.filter(i=>sens*penche(suites[i][c])<0);
    if(2*contre.length<=la.length&&(la.length<3||langue(la.map(i=>suites[i][c]))))for(const i of contre)noter(i,`${cite(suites[i][c])} est dans la colonne du ${nom} : est-ce bien sa place ?`)
  }
  // Une phonétique sans points écrit « h » pour ح, et rien pour ع : ce n'est pas une différence.
  const points=suites.some(r=>/[ḥʿʽ‘`]/i.test(r[0]||'')),ecarts=u.map((x,i)=>{const dit=x.ar.join(' ');return k&&suites[i][0]?ecart(points?dit:dit.replace(/ع/g,'ء').replace(/ح/g,'ه'),suites[i][0]):[0,0,0]});
  // Quand elle suit l'arabe lettre à lettre dans presque tout le texte, la moindre différence compte, là où les voyelles sont écrites ; sinon, il en faut beaucoup.
  const dites=suites.flatMap((r,i)=>r[0]?[ecarts[i]]:[]),exacte=dites.filter(e=>!e[0]).length>=.6*dites.length,melees=dites.filter(e=>e[2]).length,partout=melees>2&&melees>.5*dites.length;
  if(partout)noter(0,'la phonétique en dit plus que l’arabe presque partout : vérifie qu’elle ne contient pas aussi la traduction','ensemble');
  const l=u.map((x,i)=>{
    const dit=x.ar.join(' '),r=suites[i],parle=k&&r[0]||'',c=parle?couper(dit,parle):null;let m=x.ar;
    if(m.length===1)m=tenir!=='jamais'&&!x.entier&&c||[m[0],''];
    else if(c&&enMots(c[0]).length!==enMots(m[0]).length)noter(i,`la première moitié finit-elle après « ${m[0].split(' ').pop()} » ? La phonétique la fait finir après « ${c[0].split(' ').pop()} »`);
    const [n,e,trop]=ecarts[i];
    if(trop){if(!partout)noter(i,`la phonétique en dit plus que l’arabe, et contient peut-être aussi la traduction : « ${dit} » et « ${r[0]} »`)}
    else if(e>.5)noter(i,`sa phonétique dit autre chose : « ${dit} » et « ${r[0]} »`);
    else if(n&&(e>.35||exacte&&voyelle([{mots:motsDe(x.ar)}])))noter(i,`l’arabe et la phonétique diffèrent de ${n} consonne${n>1?'s':''} : « ${dit} » et « ${r[0]} »`);
    if(/\p{N}/u.test(dit))noter(i,`un chiffre dans l’arabe : « ${dit} »`);
    if(/\p{Script=Latin}/u.test(dit))noter(i,`des lettres latines dans l’arabe : « ${dit} »`);
    return [m[0],m[1],...r]
  });
  auMetre(l,u,tenir,noter);
  return {l,relire:relire.sort((a,b)=>a[0]-b[0])}
}
/* Coupe les vers restés d'une pièce, puis interroge ceux que le mètre, la longueur ou la rime contredisent. Une prose, une litanie n'ont rien de tout cela : leurs lignes restent entières. */
function auMetre(l,u,tenir,noter){
  const la=l.map((_,i)=>i).filter(i=>arabe(l[i][0]+l[i][1])&&!u[i].entier),mots=l.map(motsDe),poids=mots.map(peser),cles=l.map(nu),fois=new Map(compter(la.map(i=>cles[i]))),jamais=tenir==='jamais';
  const uns=x=>{const m=new Map();for(const i of x)if(!m.has(cles[i]))m.set(cles[i],i);return [...m.values()]},rangs=uns(la),ou=new Map(rangs.map((i,k)=>[cles[i],k])),bout=i=>rime(mots[i][mots[i].length-1]);
  const g=la.filter(i=>mots[i].length>1&&mots[i].length<=LONGUE),r=!jamais&&(tenir||g.length>=.65*la.length)?metre(g.map(i=>({mots:mots[i],coupe:l[i][1]?motsDe([l[i][0],'']).length:undefined})),tenir):null,par=new Map(g.map((i,j)=>[i,r?.[j]]));
  // Un vers pèse à peu près ce que pèsent ceux qui l'entourent, cinq avant et cinq après : le poème peut changer de mètre en chemin. Un refrain, si souvent qu'il revienne, n'y compte qu'une fois.
  const autour=i=>{const k=ou.get(cles[i]),a=rangs.slice(Math.max(0,k-5),k),b=rangs.slice(k+1,k+6);return Math.min(a.length,b.length)>2?[a,b]:[[...a,...b]].filter(x=>x.length>2)};
  const tailles=new Map(rangs.map(i=>{const m=autour(i).map(x=>milieu(x.map(j=>poids[j])));return [cles[i],m.length?[poids[i]/Math.min(...m),poids[i]/Math.max(...m)]:[1,1]]}));
  const faits=rangs.filter(i=>l[i][1]),pese=(r||jamais||faits.length>.5*rangs.length)&&[...tailles.values()].filter(([a,b])=>a>=.7&&b<=1.5).length>=.65*rangs.length,taille=i=>pese?tailles.get(cles[i]):[1,1];
  // Des lignes sans signe entre deux moitiés, quand les autres en ont un, et qui ne riment pas avec elles : ce ne sont peut-être pas des vers.
  const coupees=rangs.filter(i=>u[i].ar.length>1),[R,n]=compter(coupees.map(bout))[0]||['',0],nues=la.filter(i=>!l[i][1]&&taille(i)[0]>=.7),autres=!tenir&&nues.length>2&&nues.length>=.25*la.length&&coupees.length>=.4*rangs.length&&!(n>=.7*coupees.length&&nues.filter(i=>bout(i)===R).length>=.7*nues.length);
  const courts=[],longs=[],restes=[],coupes=[],doutes=[];
  for(const i of la){
    const x=par.get(i),[a,b]=taille(i);
    if(mots[i].length>LONGUE)continue;      // trop longue pour un vers : dite plus bas
    if(a<.7)courts.push(i);
    else if(autres&&!l[i][1])restes.push(i);
    else if(b>1.5)longs.push(i);
    else if(l[i][1]){if(x?.autre)noter(i,`la première moitié finit-elle bien après « ${l[i][0].split(' ').pop()} » ? Le mètre la fait finir après « ${mots[i][x.autre-1]} »`,'coupe')}
    else if(x){l[i].splice(0,2,...enDeux(mots[i],x.coupe));coupes.push(i);if(x.doute||a<.8)doutes.push(i)}
    else restes.push(i);
    if(a>=.7&&!x?.autre)x?.trop.forEach((n,k)=>{if(n)noter(i,`sa ${k?'seconde':'première'} moitié a ${Math.abs(n)} syllabe${Math.abs(n)>1?'s':''} de ${n>0?'plus':'moins'} que les autres : une voyelle ou un mot est-il à revoir ?`,'metre')})
  }
  // Quelques vers sans voyelles se mesurent mal : quand le mètre hésite partout, le dire une fois suffit.
  if(doutes.length>2&&doutes.length===coupes.length)noter(doutes[0],'le mètre hésite partout : vérifie où finit la première moitié de chaque vers','ensemble');
  else for(const i of doutes)noter(i,`la première moitié finit-elle bien après « ${l[i][0].split(' ').pop()} » ? Le mètre hésite`,'coupe');
  // Une ligne bien plus courte n'a pas deux moitiés : redite, c'est un refrain, ou ce qu'un site écrit sous chaque strophe ; seule, il lui manque peut-être des mots. Bien plus longue, elle tient peut-être deux vers.
  const redits=uns(courts).filter(i=>fois.get(cles[i])>2);
  for(const i of redits)if(taille(i)[0]<.6)noter(i,`${cite(mots[i].join(' '))} revient ${fois.get(cles[i])} fois, bien plus court que les autres vers. Si ce n’est pas un refrain, retire-le`,'ensemble');
  for(const [x,quoi,une,elles] of [[uns(courts).filter(i=>!redits.includes(i)),'courte','Est-elle entière','qu’elles sont entières'],[uns(longs),'longue','Tient-elle deux vers','qu’aucune ne tient deux vers']])
    if(x.length>2&&x.length>.2*rangs.length)noter(x[0],`${x.length} lignes sont bien plus ${quoi}s que les autres vers, comme ${cite(mots[x[0]].join(' '))} : vérifie ${elles}`,'ensemble');
    else for(const i of x)noter(i,`cette ligne est bien plus ${quoi} que les autres vers : ${cite(mots[i].join(' '))}. ${une} ?`);
  const trop=la.filter(i=>mots[i].length>LONGUE);
  if(trop.length>2&&trop.length>.5*la.length)noter(trop[0],`${trop.length} lignes ont plus de ${LONGUE} mots : si elles tiennent plusieurs vers, écris chacun sur sa ligne`,'ensemble');
  else for(const i of trop)noter(i,`cette ligne a ${mots[i].length} mots : est-ce un seul vers ?`);
  if(!jamais){
    const n=u[0]?.nom?uns(restes).length:restes.length;      // un sous-titre redit n'est pas un vers de plus
    if(autres&&n>2)noter(restes[0],`${n} lignes n’ont pas de signe entre deux moitiés, comme ${cite(mots[restes[0]].join(' '))}, alors que les autres en ont un. Si ce sont des vers, mets une étoile entre les deux ; si ce sont des explications, retire-les`,'ensemble');
    else if(n===1)noter(restes[0],`où finit la première moitié ? Mets une étoile entre les deux : « ${mots[restes[0]].join(' ')} »`,'coupe');
    else if(n)noter(restes[0],`${n} vers restent d’une pièce${r?'':', car aucun mètre ne s’y reconnaît'}. S’ils ont deux moitiés, mets une étoile entre les deux`,'ensemble')
  }
  if(tenir===true&&rangs.length>3&&milieu(rangs.map(i=>poids[i]))<22)noter(rangs[0],'chaque ligne est courte comme une moitié : si un vers tient sur deux lignes, choisis « Deux lignes par vers »','ensemble');
  // À l'envers, la rime est au début des lignes ; et si ce sont les lettres, l'article est à la fin des mots. Des sous-titres qui défilent, ou repliés, déplacent aussi la rime : c'est alors déjà dit.
  const tous=rangs.flatMap(i=>mots[i].map(nus)),tete=rangs.map(i=>nus(mots[i][0])),finit=tous.filter(m=>/..لا$/.test(m)).length,envers=x=>sonnent(x)&&!domine(rangs.map(bout),.7)&&!rimeSeul(rangs.map(i=>l[i]));
  const quoi=envers(tete)||envers(rangs.filter(i=>l[i][1]).map(i=>l[i][1].split(' ')[0]))?'mots':tous.filter(m=>/^ال/.test(m)).length<=.02*tous.length&&(finit>2&&finit>.1*tous.length||rangs.length>5&&envers(tete.map(m=>[...m].reverse().join(''))))?'lettres':'';
  if(quoi&&!u[0].notes)noter(rangs[0],`les ${quoi} semblent à l’envers, comme dans une copie de PDF : il faut alors un autre fichier, ou retaper ce texte`,'ensemble');
  if(pese)verifier(rangs.filter(i=>taille(i)[0]>=.7&&taille(i)[1]<=1.5).map(i=>({i,v:l[i],mots:mots[i],bout:bout(i),autour:autour(i).flat().map(bout),court:taille(i)[0]<.85})),noter)
}
/* La même chose revient-elle dans la part k de cette liste ? */
const domine=(x,k)=>x.length>0&&compter(x)[0][1]>=k*x.length;
/* Ces mots, presque tous différents, riment-ils entre eux ? */
const sonnent=mots=>mots.length>2&&domine(mots.map(rime),.8)&&new Set(mots).size>=.6*mots.length;
/* Chaque vers rime-t-il avec lui-même, d'une moitié à l'autre ? La rime ne dit alors rien de l'ordre des mots. */
const rimeSeul=l=>l.length>0&&l.every(([a,b])=>b&&rime(enMots(a).pop())===rime(enMots(b).pop()));
/* Des vers bien coupés ont la longueur d'un vers, et la rime au bout de la seconde moitié. l : [{i : son rang, v, mots, bout : sa rime, autour : celle de ses voisins, court : pèse-t-il un peu moins qu'eux ?}], chaque vers une fois. */
function verifier(l,noter){
  for(const [k,x] of l.entries()){
    const [R]=x.autour.length>3&&domine(x.autour,.9)?compter(x.autour)[0]:[x.bout],s=cite(x.mots.join(' '));
    if(x.bout===R)continue;
    if(x.court||!k||k===l.length-1)noter(x.i,`ce vers ne rime pas avec les autres : ${s}. En est-ce bien un ?`);
    else if(x.v[1]&&rime(enMots(x.v[0]).pop())===R)noter(x.i,`la rime est au bout de sa première moitié : ${s}. Les deux sont-elles échangées ?`)
  }
  const coupes=l.filter(x=>x.v[1]),fins=coupes.map(x=>enMots(x.v[0]).pop()||''),n=coupes.length,rimes=coupes.flatMap((x,i)=>[rime(fins[i]),x.bout]),R=rimes[2*n-1],part=l=>l.filter(x=>x===R).length/l.length,dire=quoi=>noter(coupes[0].i,quoi,'ensemble');
  const poids=coupes.flatMap(x=>[0,1].map(k=>peser(enMots(x.v[k])))),moities=coupes.map(x=>x.v);
  // Une seule de ces questions suffit.
  if(n>2&&bancales(moities))dire(`la ${premiere(moities)<.5?'première':'seconde'} moitié est partout bien plus courte que l’autre : vérifie où finit la première`);
  else if(n>1&&milieu(poids)>26)dire('chaque moitié est aussi longue qu’un vers entier : si deux vers sont réunis en un seul, écris chacun sur sa ligne');
  else if(sonnent(fins)&&!domine(coupes.map(x=>x.bout),.7))dire('la même rime revient au bout des premières moitiés, et pas des secondes : vérifie qu’elles sont dans le bon ordre, et non décalées d’une ligne');
  else if(n>3&&part(rimes.slice(n))>.9&&part(rimes.slice(0,n))<.4&&!rimeSeul(moities))dire('toutes les secondes moitiés semblent écrites après toutes les premières, comme deux colonnes copiées l’une après l’autre : vérifie que chaque vers a les siennes')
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
/* {vers : dans l'ordre où ils viennent la première fois ; ordre : le vers que dit chaque sous-titre ; autres : [[vers, texte]], ce qu'une reprise traduit autrement}.
   Ce qui manque au premier passage est pris à ses reprises. */
function ordonner(lus){
  const vers=[],autres=[],places=new Map(),lettresDe=s=>s.toLowerCase().normalize('NFD').replace(/\P{L}/gu,'');
  const ordre=lus.map(v=>{
    const k=nu(v),i=places.get(k);if(i===undefined){places.set(k,vers.length);return vers.push(v)-1}
    const w=vers[i];for(let c=2;c<v.length;c++)if(v[c]){while(w.length<=c)w.push('');if(!w[c])w[c]=v[c];else if(lettresDe(w[c])!==lettresDe(v[c])&&!autres.some(x=>x[0]===i&&x[1]===v[c]))autres.push([i,v[c]])}
    return i
  });
  return {vers,ordre,autres}
}
const bouts=(k,n=5)=>new Set(Array.from({length:Math.max(1,k.length-n+1)},(_,j)=>k.slice(j,j+n)));
/* Les vers qui en redisent un autre à une lettre ou deux près : [[ce vers, le premier]]. Une reprise mal recopiée ferait un vers de trop. */
function presque(vers){
  const ou=new Map(),l=[],cles=vers.map(nu);
  cles.forEach((k,i)=>{
    // Ses suites de lettres les plus rares suffisent à trouver le vers qu'il redit : les autres sont partout.
    const b=bouts(k),vus=[...b].map(x=>ou.get(x)).filter(Boolean).sort((x,y)=>x.length-y.length).slice(0,12);
    for(const [w,n] of compter(vus.flat()).slice(0,3))if(n>.5*vus.length&&proches(cles[w],k)>.93){l.push([i,w]);break}
    for(const x of b)if(ou.has(x))ou.get(x).push(i);else ou.set(x,[i])
  });return l
}
/* Le vers que dit chaque sous-titre, dans un texte qu'on a déjà : le suivant, ou l'un de ceux qui sont déjà dits. À deux ou trois lettres près. */
function situer(lus,vers,noms){
  const cles=vers.map(nu),places=new Map(),ordre=[],perdus=[];let attendu=0;
  cles.forEach((k,i)=>places.set(k,[...places.get(k)||[],i]));
  for(let n=0;n<lus.length&&perdus.length<7;n++){      // le texte d'une autre œuvre : inutile de chercher plus loin
    const v=lus[n],k=nu(v),la=places.get(k);let i=attendu;
    if(la)i=la.includes(attendu)?attendu:[...ordre].reverse().find(j=>la.includes(j))??la[0];     // le même vers peut revenir plus loin dans le texte
    else{
      if(i>=cles.length||proches(k,cles[i])<.95)i=cles.map((c,j)=>[Math.round(1000*proches(k,c)),j===attendu?1:0,-j]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]||b[2]-a[2])[0][2]*-1;
      if(proches(k,cles[i])<.85){perdus.push(`${noms?.[n]??n+1} « ${v[0]} »`);continue}
    }
    ordre.push(i);attendu=Math.max(attendu,i+1)
  }
  exige(!perdus.length,'ces sous-titres ne disent aucun vers du texte : '+perdus.slice(0,6).join(', ')+(perdus.length>6?' et d’autres':''));
  return ordre
}

/* ---- Tout ensemble ---- */

/* Le même mot devant beaucoup de vers, « المنشد : », est le nom de qui récite, et non du texte : il s'en va, et c'est dit. « قال : » fait partie du poème, et « الشرح : » ou « فصل : » dit ce qu'est sa ligne : ils restent. De trois mots et plus, ce peut être une reprise : le demander.
   l : des lignes, {s}. Rend la remarque, ou rien. */
function sansNoms(l){
  const enArabe=s=>arabe(s.split(/[|\t]/)[0]),nom=({s})=>{const m=/^[^:：|\t]{2,40}[:：]\s*(?=\S)/.exec(s);return m&&lettres.test(m[0])&&enArabe(s.slice(m[0].length))?m[0]:''};
  const noms=compter(l.map(nom).filter(Boolean)).filter(([s,n])=>n>1&&!/^[وف]?[اأي]?ق[او]?ل|شرح|معن|^(ال)?(باب|فصل)\P{L}/u.test(nus(s))),fois=somme(noms.map(x=>x[1])),tous=noms.map(x=>x[0]),cites=tous.map(s=>cite(s.trim())).join(', ');
  if(!fois||fois<.3*l.filter(x=>enArabe(x.s)).length)return;
  if(tous.some(s=>enMots(s).length>2))return [`${fois} lignes commencent par ${cites} : si ce n’est pas le texte du poème, retire-le`,'ensemble'];
  for(const x of l){const s=nom(x);if(tous.includes(s))x.s=x.s.slice(s.length)}
  return [`ce qui est écrit devant ${fois} lignes n’en fait pas partie, et n’est pas gardé : ${cites}`,'ensemble']
}
/* Un sous-titre dit un seul vers, en deux moitiés au plus : ce qui n'a pas cette forme est refusé, en le nommant. */
function dires(l){
  const sans=l.filter(s=>!s.lignes.some(arabe)),pdf=sans.some(s=>/[\ufe70-\ufefc]/.test(s.lignes.join('')));
  exige(!sans.length,'rien en arabe : '+sans.slice(0,6).map(s=>`${s.nom} « ${s.lignes[0].slice(0,40)} »`).join(', ')+(sans.length>6?` et ${sans.length-6} autres`:'')
    +(pdf?'. Cet arabe vient d’un PDF, où les lettres sont des dessins : il faut le retaper, ou un autre fichier':'. Ôte du fichier ceux qui ne disent pas un vers, ou écris leur arabe'));
  const ar=l.map(s=>s.lignes.filter(arabe).map(s=>({s}))),notes=[sansNoms(ar.flat())].filter(Boolean);
  const dits=l.map((s,k)=>{
    const a=ar[k].map(x=>x.s),reste=s.lignes.filter(x=>!arabe(x)).map(x=>TIRET.test(x)?'':x);
    const m=a.length===2&&!a.some(x=>SEPARE.test(x))?a:a.join(' ').split(SEPARE).filter(Boolean);
    exige(m.length<=2,`${s.nom} : son arabe est en ${m.length} morceaux au lieu de deux moitiés ; un sous-titre dit un seul vers`);
    exige(a.length===1||m.length===2,`${s.nom} : il a ${a.length} lignes en arabe ; un sous-titre dit un seul vers, en deux moitiés au plus`);
    exige(reste.length<=3+(reste.length>3&&phonetiques([{ar:a,reste}])[0]===2?1:0),`${s.nom} : il a ${reste.length} lignes sous l’arabe ; la phonétique, la traduction française et la wolof en font trois au plus`);
    return {ar:m,reste,nom:s.nom,lignes:m===a?2:1}
  }),paires=dits.filter(x=>x.lignes===2),plis=replies(paires.map(x=>x.ar));
  if(plis){
    for(const x of paires)x.ar=[x.ar.join(' ')];
    const [{ar,reste}]=paires,c=reste.map(s=>couper(ar[0],s)).find(Boolean);
    if(c)notes.push([`la première moitié des vers ne finit pas au bout de la première ligne : le fichier les a repliés. La phonétique la fait finir après « ${c[0].split(' ').pop()} », et ainsi à chaque vers`,'ensemble']);
    else if(plis==='vague')notes.push(PLIS('les sous-titres','mets une étoile entre les deux'))
  }
  // Des lignes qui défilent : la seconde de l'un est la première du suivant.
  if(dits.length>2&&dits.filter((x,i)=>i&&x.ar.length===2&&x.ar[0]===dits[i-1].ar[1]).length>=.5*(dits.length-1))notes.push(['la même ligne revient d’un sous-titre au suivant : les vers sont comptés deux fois, et mal coupés. Il faut un fichier où chaque sous-titre dit un seul vers','ensemble']);
  if(notes.length)dits[0].notes=notes;
  return dits
}
const abreger=s=>s.length>240?s.slice(0,240).replace(/\s+\S*$/,''):s;      // jamais au milieu d'un mot
/* Ce que devient chaque titre lu, {parties, relire}. l : [[le vers qu'il précède, son texte, vrai s'il est écrit comme un titre, le nombre de ses lignes]]. Deux titres du même vers n'en font qu'un ; un titre deviné est à relire ; ce qui vient après le dernier vers n'a pas de place. */
function classer(l,n){
  l=l.filter(x=>x[1]).sort((a,b)=>a[0]-b[0]);
  const relire=l.filter(x=>x[0]>=n&&n).map(x=>[n-1,`${cite(x[1])} vient après le dernier vers et n’est pas gardé${x[3]>1?` (${x[3]} lignes)`:''}`]),parties=[];
  for(const i of new Set(l.map(x=>x[0])))if(i<n){
    const siens=l.filter(x=>x[0]===i),tout=siens.map(x=>x[1]).join(' · '),t=abreger(tout);parties.push([i,t]);
    if(siens.some(x=>!x[2]))relire.push([i,`${cite(t)} est pris pour un titre`,'titre']);
    if(t!==tout)relire.push([i,`le titre qui précède est trop long : sa fin n’est pas gardée, depuis ${cite(tout.slice(t.length).trim())}`])
  }
  return {parties,relire:relire.sort((a,b)=>a[0]-b[0])}
}
const TROP='Plus de cinq colonnes : une seule barre entre deux colonnes. Vois le vers ';
const PDF='Cet arabe vient d’un PDF, où les lettres sont des dessins : il faut un autre fichier (Word, texte, sous-titres), ou le retaper.';
const plein=v=>{while(v.length<5)v.push('');return v};
/* Lit un texte entier : {vers, parties, relire : [[rang du vers, pourquoi, sorte]], temps : {debuts : [[ms, vers]], fin} pour des sous-titres, sinon null}.
   Sortes : « ensemble », ce qui vaut du texte entier ; « titre », un titre deviné ; « coupe », la fin de la première moitié ; « metre », une syllabe de trop ou de moins ; aucune, tout le reste. */
function lire(texte,mode='auto'){
  exige(!/\u0000/.test(texte),'Ce fichier n’est pas un texte lisible.');
  if(estSousTitres(texte))return deSousTitres(texte);
  // Des traits de liaison seuls, ou un cadre vide, entre deux moitiés, valent une étoile.
  const net=clair(texte).replace(/\u00a0/g,' ').replace(/(^|\s)ـ+(?=\s|$)|«\s*»|\(\s*\)|\[\s*\]/g,'$1*');
  exige(net.search(DESSINS)<0,PDF);
  if(!/[\u0621-\u064a]/.test(net))return sansArabe(net,mode);
  const lues=s=>{const l=lignes(s);return [l,sansNoms(l)]},arabes=()=>l.filter(x=>arabe(x.s)).length;
  let [l,note]=lues(enBarres(net)),lu=tableau(l,mode);
  if(!lu){
    // Plus de lignes finissent par de l'arabe qu'il n'y en a de tout arabes, un titre par exemple : l'arabe y passe devant.
    const brutes=net.split('\n'),tournees=brutes.map(retourner);
    if(tournees.filter((s,i)=>s!==brutes[i]).length>arabes())[l,note]=lues(tournees.join('\n'));
    if(!arabes())return sansArabe(net,mode);      // des phrases qui citent un mot arabe se lisent comme un texte sans arabe
    lu=suite(l,mode)
  }
  if(note)lu.relire.unshift([0,...note]);
  return lu
}
/* Des sous-titres : un vers chacun. Un vers redit n'est compté qu'une fois. */
function deSousTitres(texte){
  const {l,relire:a,suit}=sousTitres(texte),{l:lus,relire:b}=colonnes(dires(l)),{vers,ordre,autres}=ordonner(lus),rangs=new Map(l.map((s,i)=>[s.nom,ordre[i]]));
  const relire=[...a.map(([nom,quoi])=>rangs.has(nom)?[rangs.get(nom),quoi]:[ordre[suit.get(nom)]??0,`${nom} : ${quoi}`]),...b.map(([i,...x])=>[ordre[i],...x]),
    ...autres.map(([i,s])=>[i,`ce vers est redit avec un autre texte, qui n’est pas gardé : ${cite(s)}`]),
    ...presque(vers).map(([i,j])=>[i,`presque le même que le vers ${j+1} : si c’est ce vers redit, écris-le pareil ; sinon le texte aurait un vers de trop`])];
  return {vers:vers.map(plein),parties:[],relire:relire.sort((x,y)=>x[0]-y[0]).filter((x,i,l)=>l.findIndex(y=>y[0]===x[0]&&y[1]===x[1])===i),temps:{debuts:l.map((s,i)=>[s.debut,ordre[i]]),fin:l[l.length-1].fin}}
}
/* Un poème écrit en lettres latines. « # » ouvre un titre : un livre de l'application les marque ainsi. Rien n'y dit sûrement où finit un vers : quand il a fallu réunir des lignes, le dire. */
function sansArabe(net,mode){
  const vers=[],parties=[],relire=[];let lues=0;
  net=sansNumeros(net.split('\n').map(s=>({s:SEUL.test(ascii(s))?'':s.trim()}))).map(x=>x.s).join('\n');
  for(const bloc of net.split(/^(?=#+\s)/m)){
    const t=/^#+\s+(.*)/.exec(bloc),s=t?bloc.slice(t[0].length):bloc;
    if(t)parties.push([vers.length,t[1].trim(),true]);
    if(s.trim()){lues+=s.split('\n').filter(x=>x.trim()).length;vers.push(...COEUR.decouper(s,mode==='moities'?'ligne':mode).map(v=>v.map((x,k)=>k&&TIRET.test(x)?'':x)))}
  }
  const k=vers.findIndex(v=>v.length>5),seuls=vers.flatMap((v,i)=>v[1]?[]:[i]),t=classer(parties,vers.length);exige(k<0,TROP+(k+1));
  if(mode==='auto'&&lues>vers.length)relire.push([0,vers.some(v=>v[2])?'sans arabe, chaque groupe de lignes est lu comme un seul vers : ses deux moitiés, la phonétique, le français, le wolof. Si ce sont plusieurs vers, sépare-les par une ligne vide':'sans arabe, les lignes sont réunies deux par deux : vérifie que chaque vers a ses deux moitiés. Sinon, choisis « Un vers par ligne, sans le couper »','ensemble']);
  if(seuls.length>2&&seuls.length<vers.length)relire.push([seuls[0],`${seuls.length} vers n’ont qu’une moitié, comme ${cite(vers[seuls[0]][0])} : ce sont peut-être des traductions, ou des titres`,'ensemble']);
  else if(seuls.length<vers.length)for(const i of seuls)relire.push([i,`ce vers n’a qu’une moitié : ${cite(vers[i][0])}. L’autre manque-t-elle, ou est-ce un titre ?`]);
  return {vers,parties:t.parties,relire:[...relire,...t.relire].sort((a,b)=>a[0]-b[0]),temps:null}
}
/* Ce qu'une messagerie écrit devant chaque message copié : « [26/12 10:10] Modou: », « 26/12/2025, 10:10 - Modou: », « [10:10, 26/12/2025] Modou: », « Modou, [26/12/2025 10:10] ». */
const DATE='\\d{1,4}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?',HORAIRE='\\d{1,2}[:.h]\\d{2}(?:[:.]\\d{2})?(?:\\s*(?:[ap]\\.?\\s?m\\.?|[صم]))?',QUAND=`(?:${DATE}[,،]?\\s+(?:à\\s+)?${HORAIRE}|${HORAIRE}[,،]?\\s+${DATE})`;
const MESSAGE=RegExp(`^\\s*(?:(?:\\[${QUAND}\\]|${QUAND}\\s+[-–])\\s*[^:]{1,60}:|[^\\[\\]:]{1,60}\\[${QUAND}\\])\\s*`,'i');
/* Le nom d'une colonne, d'un bloc ou d'une ligne, « Phonétique », « Traduction française : », « الترجمة », n'est pas du texte. Seuls sur leur ligne, « الصدر » ou « البيت » peuvent être un titre : ils ne sont des noms que devant deux points, ou dans un tableau. */
const ENTETE=/^\P{L}*(?:(?:la|le|les|en|du|de|et|no?|numero|ar|ph|fr|wo|texte|version|vers|traductions?|litterale|poetique|phonetique|transcription|translitt?eration|translation|francaise?|anglaise?|english|wolof|arabe|(?:ب?ال)?(?:نص|عربية?|ترجمة|فرنسية?|ولوفية?|نطق|صدر|عجز|شطر|بيت|رقم|معني|شرح|اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر|حادي|عشر|عشرون)|[صع])(?:\P{L}+|$))+$/iu;
const NOMME=/phon|trans|traduc|francais|anglais|english|wolof|arabe|^\P{L}*(ar|ph|fr|wo)\P{L}*$|نص|ترجمة|نطق/iu,DEMIE=/صدر|عجز|شطر|بيت|^\P{L}*([صع]|ال(اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر))\P{L}*$/u,NOM=/^([^:：]{1,60})[:：][\s*]*/;
const nomme=(s,re=NOMME)=>{s=nus(s);return ENTETE.test(s)&&re.test(s)};
/* Un numéro seul sur sa ligne : « 3 », « (3) », « N° 3 », « Vers 3 », « 3e vers », « III ». */
const SEUL=/^[^\p{L}\d]*(?:(?:vers|verset|bayt|البيت|بيت)[^\p{L}\d]*)?(?:n[°º]\s*)?(\d{1,4})(?:(?:er|ère|e|[eè]me|nd)\s+(?:vers|verset|bayt))?(?:[^\p{L}\d]|ـ)*$/iu,ROMAIN=/^[^\p{L}\d]*(?=[IVXL])(?:XL|L?X{0,3})(?:IX|IV|V?I{0,3})[^\p{L}\d]*$/u;
/* « arabe – phonétique », « arabe (phonétique) » : deux lignes. « (moitié) (moitié) », chacune dans son cadre : une étoile entre les deux. */
const CADRES=/^[([{«"“]([^()[\]{}«»"“”]+)[)\]}»"”]\P{L}{0,9}?[([{«"“]([^()[\]{}«»"“”]+)[)\]}»"”]$/u;
function ecritures(s){
  const c=CADRES.exec(s);if(c)return [`${c[1].trim()} * ${c[2].trim()}`];
  const i=OUVRE_ARABE.test(s)&&!/[|\t]/.test(s)?s.search(/[\u02bc-\u02bf‘’'`]?\p{Script=Latin}/u):-1;
  if(i<0||s.length-i<8||/[\u0620-\u064a]/.test(s.slice(i)))return [s];
  const a=s.slice(0,i).replace(/[\s([{«"–—:=;؛,،/-]{1,20}$/,'');
  return peser(enMots(a))<10?[s]:[a,/[([{«"]/.test(s.slice(a.length,i))?s.slice(i).replace(/\s*[)\]}»"]\s*$/,''):s.slice(i)]
}
/* « phonétique – arabe », « français (arabe) » : l'arabe passe devant, s'il a plus d'un mot ou deux. */
function retourner(s){
  const i=s.search(UNE_ARABE),avant=s.slice(0,i),apres=s.slice(i);
  return i>0&&UNE_AUTRE.test(avant)&&!UNE_AUTRE.test(apres)&&peser(enMots(apres))>9?apres.replace(/\s*[)\]}»"]\s*$/,'')+' – '+avant.replace(/[\s([{«"–—:=;,/-]{1,20}$/,''):s
}
/* Un tableau enregistré en texte (.csv) a des points-virgules ou des virgules entre ses cases, et des guillemets autour de celles qui en contiennent : des barres les remplacent. */
function enBarres(net){
  const l=net.split('\n').filter(s=>s.trim()),ar='[\\u0620-\\u0652]',fr='\\p{Script=Latin}';
  const c=[';',',(?!\\s)'].find(c=>{const re=RegExp(`(?:${ar}"?\\s*(?:${c}\\s*)+"?${fr}|${fr}"?\\s*(?:${c}\\s*)+"?${ar})`,'u');return l.filter(s=>re.test(s)).length>.6*l.length});
  return c?net.replace(RegExp(`(^|${c})[^\\S\\n]*"((?:[^"\\n]|"")*)"[^\\S\\n]*(?=${c}|$)|${c}`,'gm'),(m,avant,s)=>s===undefined?'|':(avant&&'|')+s.replace(/""/g,'"')):net
}
/* Les lignes du texte : {s, vide : rien n'est écrit entre elle et celle d'avant, numero : un vers y commence ou y finit}. Un tiret seul est une ligne sans texte. */
function lignes(net){
  const l=[],seuls=[],lues=net.split('\n'),demies=lues.filter(s=>{const e=NOM.exec(s);return e&&nomme(e[1],DEMIE)}).length>1;let vide=true;
  for(let s of lues){
    const m=MESSAGE.exec(ascii(s));if(m){s=s.slice(m[0].length);vide=true}      // chaque message est un groupe à part
    const e=NOM.exec(s);if(e&&(nomme(e[1])||demies&&nomme(e[1],DEMIE))&&lettres.test(s.slice(e[0].length)))s=s.slice(e[0].length);
    const n=SEUL.exec(ascii(s));
    if(n)seuls.push([l.length,+n[1]]);
    if(TIRET.test(s)){l.push({s:'',vide});vide=false}
    else if(n||!lettres.test(s)||ROMAIN.test(s)||nomme(s)||/[|\t]/.test(s)&&ENTETE.test(nus(s)))vide=true;
    else for(const x of ecritures(s.trim())){l.push({s:x,vide});vide=false}
  }
  // Des numéros seuls disent où chaque vers commence, ou, quand le dernier ferme le texte, où chacun finit. De loin en loin, ce sont des numéros de page.
  if(seuls.length>1&&pasDe(seuls.map(x=>x[1]))===1&&l.length<=8*seuls.length){const fin=seuls[seuls.length-1][0]===l.length;for(const [i] of seuls)if(l[i-fin])l[i-fin].numero=fin?'fin':'tete'}
  // Entre des lignes toutes arabes, tant de tirets seuls ne gardent la place de rien : ils séparent, comme une étoile seule.
  const traits=l.filter(x=>!x.s).length>.25*l.length&&l.every(x=>!x.s||arabe(x.s));
  return sansNumeros(traits?l.filter((x,i)=>{x.vide=x.vide||!l[i-1].s;return x.s}):l)
}
/* Ce que « lire » rend, une fois trouvées les lignes de chaque vers. */
function rendre(u,mode,parties,relire){
  const vus=colonnes(u,mode==='ligne'?'jamais':mode==='moities'),t=classer(parties,u.length);
  return {vers:vus.l.map(plein),parties:t.parties,relire:[...relire,...vus.relire,...t.relire].sort((a,b)=>a[0]-b[0]),temps:null}
}
const BORDS=/^[\s|*٭∗⁎＊✱★☆۞]+|[\s|*٭∗⁎＊✱★☆۞]{1,99}$/g;      // un signe au bord d'une ligne ne sépare rien
/* Des colonnes, séparées par une barre ou une tabulation : une ligne par vers. L'arabe y est où il veut. */
function tableau(l,mode){
  // Les barres qui encadrent le tableau ne séparent rien ; une case sans aucune lettre, un tiret, un numéro, est vide.
  const cadre=l.filter(x=>x.s[0]==='|').length>.5*l.length,rangs=l.map(x=>(cadre?x.s.replace(/^\|/,''):x.s).split(/[|\t]/).map(c=>lettres.test(c)?c.trim():''));
  const texte=c=>arabe(c)&&!ENTETE.test(nus(c)),ou=r=>r.findIndex(texte),la=rangs.filter(r=>ou(r)>=0);      // le nom d'une colonne n'est pas un vers
  if(!la.length||la.filter(r=>r.some(c=>lettres.test(c)&&!arabe(c))).length<.6*la.length)return null;
  // La seconde moitié est dans la colonne arabe qui suit la première, voisine ou non. Mais si la première tient déjà le vers entier, l'autre en dit autre chose : une explication.
  const poids=c=>peser(enMots(c)),suivent=la.map(r=>{const a=ou(r),b=r.findIndex((c,i)=>i>a&&texte(c));return [r[a],r[b]||'',b-a]}).filter(x=>x[1]),[pas,n]=compter(suivent.map(x=>x[2]))[0]||[1,0];
  const etoiles=la.filter(r=>partager(r[ou(r)],{})).length>.5*la.length,[A,B]=[0,1].map(k=>milieu(suivent.map(x=>poids(x[k])))),entiers=n>=.5*la.length&&(etoiles||A>25&&(B<.7*A||B>1.5*A));
  const deux=n>=.5*la.length&&!entiers,vide=la.every(r=>!r[ou(r)+1]),usuel=milieu(la.map(r=>poids(r.filter(texte).join(' '))));
  const u=[],parties=[],relire=[];
  for(const r of rangs){
    const a=ou(r),pleines=r.filter(Boolean),s=pleines.join(' '),marque=/^#/.test(s);
    if(a<0||r.length===1&&(marque||poids(s)<.7*usuel)){if(u.length||pleines.length<2||!pleines.some(c=>NOMME.test(nus(c))||arabe(c)))parties.push([u.length,s.replace(/^#+\s*/,''),marque]);continue}      // les noms des colonnes ne sont pas un titre
    const b=a+pas,moitie=deux&&texte(r[b]||''),ar=r[a].replace(BORDS,''),c=moitie?null:partager(ar,{}),reste=r.filter((c,i)=>i!==a&&(i!==b||!(moitie||deux||vide)));
    if(c?.n>1)relire.push([u.length,`son arabe est en ${c.n+1} morceaux au lieu de deux moitiés`,'coupe']);
    // Une colonne arabe de plus n'est pas une traduction : elle n'a pas de place.
    const autre=reste.find(texte);if(autre&&!relire.some(x=>x[2]==='ensemble'))relire.push([u.length,`une autre colonne est en arabe, à côté des vers : ${cite(autre)}. Elle n’est pas gardée`,'ensemble']);
    u.push({ar:moitie?[ar,r[b]]:c?c.ar:[ar],reste:rogner(autre?reste.map(c=>texte(c)?'':c):reste)})
  }
  // L'ordre du guide : première moitié | seconde moitié | phonétique | français | wolof. Sans lui, une colonne vide ne compte pas.
  const guide=(vide||deux&&pas===1)&&la.every(r=>!ou(r))&&u.some(x=>x.reste.length>1),remplies=new Set(u.flatMap(x=>x.reste.flatMap((s,c)=>s?[c]:[])));
  u.forEach((x,i)=>{x.guide=guide;if(!guide)x.reste=x.reste.filter((_,c)=>remplies.has(c));exige(x.reste.length<4,TROP+(i+1))});
  return rendre(u,mode,parties,relire)
}
/* Rend à chaque vers replié sa seule ligne : c'est le mètre qui dira où finit la première moitié. Ce sont des lignes deux par deux, qui ensemble pèsent chaque fois un vers ; celle qui revient à chaque vers n'en est pas la fin, ni le début. Quand la personne dit elle-même « deux lignes par vers », il faut que le mètre soit net. */
function deplier(l,mode,relire){
  const suites=[],ote=new Set(),seule=x=>arabe(x.s)&&!x.titre&&!/^#/.test(x.s)&&!SEPARE.test(x.s);
  l.forEach((x,i)=>{const y=l[i-1];if(!y||x.vide||x.numero==='tete'||y.numero==='fin'||!seule(x)||!seule(y))suites.push([]);if(seule(x))suites[suites.length-1].push(x)});
  // Dans une suite impaire, un titre, un vers plus court que la page n'ont pas de seconde ligne : une ligne bien plus légère que celle d'avant est la sienne.
  const w=x=>peser(enMots(x.s)),paires=suites.flatMap(s=>{const l=[];for(let i=0;i+1<s.length;i++)if(s.length%2===0||w(s[i+1])<.75*w(s[i]))l.push([s[i],s[++i]]);return l});
  const dits=paires.map(p=>p.map(x=>x.s)),poids=paires.map(([x,y])=>w(x)+w(y)),m=milieu(poids);
  if(m<20||m>64||2*paires.length<.6*l.filter(seule).length||[0,1].some(k=>new Set(dits.map(p=>p[k])).size<.8*paires.length)||poids.filter(n=>Math.abs(n/m-1)<.3).length<.75*paires.length)return l;
  const plis=replies(dits);
  if(!plis||plis==='vague'&&mode==='paire')return l;
  if(plis==='vague')relire.push([0,...PLIS('les vers','choisis « Deux lignes par vers »')]);
  for(const [x,y] of paires){x.s+=' '+y.s;x.numero=x.numero||y.numero;ote.add(y)}
  return l.filter(x=>!ote.has(x))
}
/* Des lignes qui se suivent : les vers, avec dessous la phonétique et les traductions ; ou plusieurs vers d'abord, puis leur phonétique, puis leur traduction. */
function suite(l,mode){
  const arabes=l.filter(x=>arabe(x.s));
  if(arabes.every(x=>/^#/.test(x.s)))for(const x of arabes)x.s=x.s.replace(/^#+\s*/,'');      // un « # » partout ne marque aucun titre
  for(const x of arabes)x.s=x.s.replace(BORDS,'');
  const relire=[];
  if(mode==='auto'||mode==='paire')l=deplier(l,mode,relire);
  const signe=mode==='ligne'?{}:separateur(l.filter(x=>arabe(x.s)).map(x=>x.s))||{c:'…'},A=[],parties=[],marques=[],blocs=[];let barre=false;
  for(const [i,x] of l.entries()){
    const tiret=[l[i-1],l[i+1]].some(y=>y&&!y.s);      // à côté d'un tiret, une moitié de vers peut être seule
    const marque=/^#+\s/.test(x.s);
    if((marque||x.titre)&&!arabe(x.s))marques.push([A.length,x.s.replace(/^#+\s*/,''),marque]);
    else if(arabe(x.s)){if(/^#/.test(x.s))x.titre=true;A.push({...x,annonce:annonce(x),coupe:x.titre?null:partager(x.s,signe),barre,tiret});barre=false;continue}
    else if(blocs.length&&blocs[blocs.length-1].apres===A.length)blocs[blocs.length-1].l.push(x);
    else blocs.push({apres:A.length,l:[x]});
    barre=true
  }
  // Un signe seul sur sa ligne, une case vide : 1, 2, 2… 2, 1 lignes. Il est entre les deux moitiés de chaque vers, sauf si la rime dit que non : la première ligne est alors un titre.
  const finales=A.map(x=>rime(enMots(x.s).pop())),aux=d=>riment(finales.slice(d).flatMap((r,i,l)=>i%2||i+1===l.length?[]:[[r,l[i+1]]])),courtes=milieu(A.filter(x=>!x.coupe).map(x=>peser(enMots(x.s))))<24,cheval=mode==='auto'&&courtes&&A.every(x=>!x.coupe)&&/^1(,2)+,1$/.test(groupes(A).join());
  if(cheval&&(aux(0)||!aux(1)&&!A[0].annonce))A.forEach((x,i)=>{x.vide=i%2===0});
  // Des lignes que la mise en page réunit deux par deux sont des moitiés, sauf si chacune est assez longue pour un vers. Une ligne seule en tête est sans doute un titre : elle ne compte pas.
  const g=groupes(A).filter((n,i,l)=>i||n>1||l.length<3),par=k=>g.length>1&&g.filter(n=>n===k).length>=.7*g.length,parDeux=mode==='auto'&&par(2)&&courtes;
  let faits=assembler(A,mode,parDeux);
  // Des lignes courtes qui, prises deux par deux, n'ont ni rime ni mètre, ou tant de titres : une litanie, une liste. Chacune reste seule. De même des groupes de trois lignes, si la rime ne dit pas le contraire.
  const paires=faits.filter(([t])=>t==='paire').map(x=>x[1]),devines=faits.flatMap(([t,[x]],i)=>t==='titre'&&!x.annonce?[i]:[]),rimees=()=>riment(paires.map(g=>g.map(x=>rime(enMots(x.s).pop()))));let rares=false;
  // Réunies d'après leur seule longueur, deux lignes sont deux moitiés si le mètre veut bien finir la première au bout de la ligne, ou si la rime de plusieurs vers le dit.
  const tiennent=()=>{const r=metre(paires.map(g=>({mots:motsDe(g.map(x=>x.s)),coupe:motsDe([g[0].s]).length})));return r&&(r.filter(x=>x?.autre).length<=.5*r.length||paires.length>2&&rimees())};
  const douteuses=()=>relire.push([0,'les lignes ont été réunies deux par deux, et la rime ne tranche pas : vérifie que chaque vers a ses deux moitiés. Sinon, choisis « Un vers par ligne, sans le couper »','ensemble']);
  if(mode==='auto'&&!parDeux&&(paires.length||devines.length>1)){
    if(devines.length>1&&devines.length>.25*A.length&&(par(3)||compter(devines.slice(1).map((x,i)=>x-devines[i]))[0][1]<.7*devines.length)||paires.length&&(par(3)&&!rimees()||!tiennent()))faits=assembler(A,'ligne');
    else if(paires.length<.3*A.length)rares=true;
    else if(paires.length>1&&g.length<paires.length&&!rimees())douteuses()
  }else if(cheval&&aux(0)===aux(1))douteuses();
  if(faits.every(([t])=>t==='titre'))faits=A.map(x=>{x.s=x.s.replace(/^#+\s*/,'');return ['vers',[x]]});      // il faut bien des vers
  const u=[],fendus=[],serrees=!aerees(A),fin=[0];              // fin[i] : le nombre de vers finis après la ligne i
  let n=0;const dernier=faits.length-1-[...faits].reverse().findIndex(([t])=>t!=='titre');
  faits.forEach(([sorte,g],k)=>{
    const s=g[0].s,marque=/^#/.test(s),seul=sorte==='titre'&&k>dernier&&!marque&&!horsTexte(s);n+=g.length;
    if(sorte==='titre'&&!seul)parties.push([u.length,s.replace(/^#+\s*/,''),marque]);
    else{
      const c=g[0].coupe;u.push({ar:sorte==='paire'?g.map(x=>x.s):c?c.ar:[s],reste:[],entier:seul,vide:g[0].vide});
      if(c?.n>1)relire.push([u.length-1,`son arabe est en ${c.n+1} morceaux au lieu de deux moitiés`,'coupe']);
      if(rares&&sorte==='paire')relire.push([u.length-1,'ses deux moitiés étaient sur deux lignes, plus courtes que les autres : est-ce un seul vers ?']);
      if(serrees&&sorte==='paire'&&g[1].vide)fendus.push(u.length-1);
      if(seul)relire.push([u.length-1,`${cite(s)} ferme le texte comme un titre, et aucun vers ne le suit : est-ce bien un vers ?`])
    }
    fin[n]=u.length
  });
  if(mode==='auto'&&paires.length>2&&dernier===faits.length-2&&faits[0][0]==='titre'&&!faits[0][1][0].annonce&&!faits[dernier+1][1][0].annonce)relire.push([0,'la première ligne et la dernière restent seules : toutes les moitiés sont peut-être décalées d’une ligne','ensemble']);
  if(fendus.length>2)relire.push([fendus[0],`${fendus.length} vers ont une ligne vide entre leurs deux moitiés. Si elle sépare deux strophes, choisis « Un vers par ligne, sans le couper »`,'ensemble']);
  else for(const i of fendus)relire.push([i,'une ligne vide sépare ses deux moitiés : est-ce un seul vers ?']);
  const rang=k=>fin[k]??fin[k+1];      // entre deux moitiés, c'est le vers qu'elles font
  for(const [k,...x] of marques)parties.push([rang(k),...x]);
  // Des lignes sous chaque moitié : celles de la première, puis celles de la seconde, une à une.
  const siens=[];
  for(const b of blocs){const a=siens[siens.length-1];if(a&&fin[a.apres]===undefined&&b.apres===a.apres+1){b.l=[...a.l.flatMap((x,i)=>b.l[i]?[x,b.l[i]]:[x]),...b.l.slice(a.l.length)];siens.pop()}siens.push(b)}
  placer(u,A,siens.map(b=>({...b,rang:rang(b.apres)})),parties,relire);
  const lu=rendre(u,mode,parties,relire),r=lu.relire.find(x=>/^\d+ vers restent/.test(x[1]));
  // Une étoile ne fait rien entre des morceaux de vers.
  if(r&&par(3))r[1]=`${g.length} groupes de trois lignes : si chaque vers tient sur trois lignes, réunis-les en une seule. S’il tient sur deux, choisis « Deux lignes par vers »`;
  else if(r&&courtes)r[1]+='. Si un vers tient sur deux lignes, choisis « Deux lignes par vers » ; sur trois, réunis-les en une seule';
  return lu
}
/* Donne à chaque vers les lignes latines qui sont les siennes. blocs : [{apres : le nombre de lignes arabes avant lui, rang : le nombre de vers avant lui, l : ses lignes}]. */
function placer(u,A,blocs,parties,relire){
  if(!blocs.length)return;
  const n=u.length,nb=b=>b.l.length,titre=(i,l)=>parties.push([i,l.map(x=>x.s).filter(Boolean).join(' '),false,l.length]);
  // Les vers que rien ne coupe font une suite. Entre deux suites, avant la première et après la dernière, des lignes : d par vers d'avant, h par vers d'après. Une ligne qui manque se paie plus qu'une ligne de trop, qui est un titre.
  const bords=[...new Set([0,...blocs.map(b=>b.rang),n])],suites=bords.slice(1).map((r,k)=>[bords[k],r-bords[k]]),trous=bords.map(r=>blocs.filter(b=>b.rang===r).flatMap(b=>b.l)),v=k=>suites[k]?.[1]||0;
  // Quand une ligne vide sépare les vers, celles qui en touchent un sont à lui. Sauf s'il y en a juste une par vers.
  const loin=(i,x)=>u[i]&&x.s?ecart(u[i].ar.join(' '),x.s)[1]:1,siennes=suites.some(([r,v],k)=>v>1&&[[trous[k+1],r+v-1,0],[k?trous[k]:[],r,1]].some(([l,i,h])=>l.length&&u[i+h].vide&&!(h?u[i]:l[0]).vide&&(v<3||l.length%v||loin(i,l[0])<.35)));
  if(n>1&&!siennes&&suites.filter(x=>x[1]>1).length>=.8*suites.length){
    // Dans un trou, une ligne vide d'un seul côté dit à quels vers vont les lignes.
    const cotes=somme(blocs.filter(b=>b.rang&&b.rang<n).map(b=>(b.l[0].vide?1:0)-(A[b.apres].vide?1:0))),prix=(h,d)=>somme(trous.map((l,k)=>{const e=nb({l})-d*v(k-1)-h*v(k);return e<0?-1.5*e:e}))+(h&&cotes<0||d&&cotes>0?.4:0)+.1*h+.01*d;
    const [p,h,d]=[0,1,2,3,4,5,6].flatMap(h=>[0,1,2,3,4,5,6].map(d=>[prix(h,d),h,d])).sort((a,b)=>a[0]-b[0])[0];
    if(h+d&&p<=.4*(h+d)*n+.7){
      const haut=[],bas=[];
      trous.forEach((l,k)=>{
        // Le dernier trou reste entier : ce qui y est de trop sera dit. Quand une ligne manque entre deux suites, la ligne vide les sépare.
        const vide=l.findIndex((x,i)=>i&&x.vide),y=k<suites.length&&h?Math.max(0,l.length-h*v(k)):l.length,x=!k||!d?0:k===suites.length?l.length:Math.min(l.length,d*v(k-1)),a=x>y&&vide>0?vide:Math.min(x,y);
        if(a)bas.push([...suites[k-1],l.slice(0,a)]);
        const z=x>y?a:y;if(z<l.length)haut.push([...suites[k],l.slice(z)]);
        titre(bords[k],l.slice(a,z))
      });
      if(haut.length)alaSuite(u,haut,relire);
      if(bas.length)alaSuite(u,bas,relire);
      if(h&&suites.length<2&&n<5)relire.push([0,`les lignes écrites au-dessus des ${n} vers leur sont données une à une, dans l’ordre : vérifie que c’est bien leur traduction`,'ensemble']);
      return
    }
  }
  // Une ligne par vers (ou deux, ou trois) à la fin du texte, après une ligne vide : elles rejoignent chacune le sien, même s'il a déjà les siennes.
  const bout=blocs[blocs.length-1],ici=bout.rang===n&&n>1?[3,2,1].map(k=>nb(bout)-k*n).find(i=>i>=0&&bout.l[i].vide&&(i||blocs.length<.3*n)):undefined;
  if(ici!==undefined){alaSuite(u,[[0,n,bout.l.splice(ici)]],relire);if(!ici)blocs.pop()}
  if(!blocs.length)return;
  // Vers par vers : le début d'un bloc est au vers d'avant, sa fin au vers d'après. vides : les lignes vides qui le coupent, ou le séparent du vers d'après.
  for(const b of blocs){b.vides=b.l.flatMap((x,i)=>x.vide?[i]:[]);if(!A[b.apres]||A[b.apres].vide)b.vides.push(nb(b))}
  u[0].serre=blocs.some(b=>b.rang&&!b.vides.length);
  const premier=blocs[0],dernier=blocs[blocs.length-1],fin=b=>b.vides[b.vides.length-1]??0,donner=(i,l)=>{for(const x of l)u[i].reste.push(x.s)};
  if(n<2||blocs.length<.3*n){
    // De loin en loin : une ligne isolée est le titre d'une partie, sauf la phonétique du vers qu'elle suit. Au-dessus d'un seul vers aussi, sauf la sienne.
    for(const b of blocs){
      const a=!b.rang||n>1&&nb(b)<2&&(b.rang===n||!b.vides.length)&&loin(b.rang-1,b.l[0])>.35?0:n<2?b.vides[0]||nb(b):b.vides[0]??nb(b),p=n<2&&!b.rang?b.l.findIndex(x=>loin(0,x)<.5):-1,z=p<0?nb(b):Math.min(p,fin(b));
      if(a)donner(b.rang-1,b.l.slice(0,a));titre(b.rang,b.l.slice(a,z));if(z<nb(b))donner(0,b.l.slice(z))
    }return
  }
  // Entre deux vers, d'ordinaire : m lignes, et des lignes vides aux places « plis ». Une seule, toujours là, dit à quel vers vont les lignes ; plusieurs ne disent rien.
  const entre=blocs.filter(b=>b.rang&&b.rang<n),m=compter(entre.map(nb).sort((a,b)=>a-b))[0]?.[0]||0,plis=(compter(entre.filter(b=>nb(b)===m).map(b=>b.vides.join()))[0]||[''])[0].split(',').filter(Boolean).map(Number);
  const clairs=plis.length===1&&entre.filter(b=>b.vides.length).length>=.8*entre.length,seme=plis.length>1,tete=premier.rang?0:nb(premier)-(seme?0:fin(premier)),queue=dernier.rang<n?0:seme?nb(dernier):dernier.vides[0];
  // dessus : combien de lignes sont écrites au-dessus de chaque vers. Sans ligne vide pour le dire, ce sont la phonétique, à ses consonnes, et le compte des lignes qui ouvrent et ferment le texte.
  let dessus=clairs?m-plis[0]:0;
  if(!clairs){
    const pas=Math.ceil(entre.length/50),l=entre.filter(b=>nb(b)===m).filter((_,i)=>i%pas===0);
    const places=Array.from({length:m},(_,i)=>[[i,-1],[i,0]]).flat().filter(([i,d])=>(d?i:m-1-i)<6);
    const [e,i,d]=places.map(([i,d])=>[milieu(l.map(b=>loin(b.rang+d,b.l[i]))),i,d]).sort((a,b)=>a[0]-b[0])[0]||[1];
    const manque=h=>Math.max(0,h-tete)+Math.max(0,m-h-queue);
    // Une ligne de trop au bord est un titre, et un titre est plus court que les lignes de cette place ; on écrit plutôt tout au-dessous, ou tout au-dessus.
    const courtes=premier.l.slice(nb(premier)-Math.min(tete,m)).reverse().map((x,j)=>x.s.length<.7*milieu(l.map(b=>b.l[m-1-j].s.length)));
    const cout=h=>manque(h)+.5*(Math.max(0,tete-h)+Math.max(0,queue-m+h))+(!h?0:h<m?1:.5)+2*entre.filter(b=>b.vides.length===1&&nb(b)-b.vides[0]!==h).length/entre.length
      +somme(courtes.map((c,j)=>c===j>=h?0:c?1:.5));
    const possibles=Array.from({length:Math.min(m,9)+1},(_,h)=>h).filter(h=>e>=.5||(d?i<m-h:i>=m-h)).sort((a,b)=>cout(a)-cout(b)||a-b);dessus=possibles[0];
    if(possibles.some(h=>h!==dessus&&(dessus||cout(h)-cout(0)<=.5||manque(h)<=manque(0)&&manque(0))))relire.push([0,`chaque vers a reçu les lignes écrites juste ${!dessus?'au-dessous':dessus<m?'au-dessus et juste au-dessous':'au-dessus'} de lui. Si elles vont autrement, écris celles d’un même vers l’une sous l’autre, et une ligne vide entre deux vers`,'ensemble'])
  }
  const dessous=m-dessus;
  for(const b of blocs){
    // Avant a, les lignes du vers d'avant ; depuis z, celles du vers d'après ; entre les deux, un titre. Une ligne vide tranche, sauf si le compte y est sans elle.
    const k=nb(b),v=b.vides,bout=b.rang===n,franc=v.length&&(clairs||!plis.length&&(v.length>1||!bout&&k<m));let z=bout?k:Math.max(0,k-dessus);
    if(!bout&&(franc||!b.rang&&!seme))z=Math.max(z,fin(b));
    const a=!b.rang||bout&&dessus&&!dessous?0:franc?v.find(x=>x||!bout):Math.min(z,v.find(x=>x>=dessous)??z);
    if(a<z&&!bout)z=Math.min(z,...b.l.flatMap((x,i)=>i>=a&&(x.s?loin(b.rang,x)<.5:dessus)?[i]:[]));      // sa phonétique n'est pas un titre, ni le tiret qui en tient la place
    const propres=v.filter(x=>!plis.includes(x===k?m:x));
    if(a)donner(b.rang-1,b.l.slice(0,a));
    if(a<z)titre(b.rang,b.l.slice(a,z));
    if(z<k)donner(b.rang,b.l.slice(z));
    for(const [i,l] of [[b.rang-1,b.l.slice(propres[0]??a,a)],[b.rang,b.l.slice(z,propres[propres.length-1]??z)]]){const x=l.find(x=>x.s);if(x)relire.push([i,`une ligne vide sépare ce vers de ${cite(x.s)} : est-ce bien à lui ?`])}
  }
}
/* La phonétique et les traductions de plusieurs vers qui se suivent, écrites après eux ou avant : chaque ligne rejoint le sien. La phonétique le retrouve à ses consonnes, même s'il en manque une ; le reste se compte.
   suites : [[le rang de leur premier vers, leur nombre, leurs lignes]]. Ce qui vaut pour l'une vaut pour toutes. */
function alaSuite(u,suites,relire){
  const noter=(i,...x)=>relire.push([i,...x]),loin=(i,s)=>s?ecart(u[i].ar.join(' '),s)[1]:1,n=somme(suites.map(x=>x[1])),total=somme(suites.map(x=>x[2].length)),un=Math.ceil(n/50);
  // La phonétique vient-elle après d lignes par vers, en une ligne par vers, ou en deux ?
  const quelques=suites.flatMap(([r,v,l])=>Array.from({length:v},(_,i)=>[r,v,l.map(x=>x.s),i])).filter((_,i)=>i%un===0);
  const proche=(d,k)=>milieu(quelques.filter(([,v,l,i])=>k===1?l[d*v+i]:l[d*v+2*i+1]).map(([r,v,l,i])=>k===1?Math.min(...[i-1,i,i+1].filter(j=>j>=0&&j<v).map(j=>loin(r+j,l[d*v+i]))):loin(r+i,l[d*v+2*i]+' '+l[d*v+2*i+1])));
  const essais=[];for(const d of [0,1,2])for(const k of [1,2])if(total>=(d+.8*k)*n)essais.push([proche(d,k)+.05*(k-1),d,k]);
  const [e,d,k]=essais.sort((a,b)=>a[0]-b[0])[0]||[1];
  const restes=suites.map(([r,v,lignes])=>{
    if(e>=.5)return lignes;
    const l=lignes.map(x=>x.s),siennes=Array(v);let m=d*v;
    if(k===2)for(let i=0;i<v;i++,m+=2)siennes[i]=l.slice(m,m+2).filter(Boolean).map(s=>s.replace(/[ ,،;]+$/,'')).join(', ');
    else for(let i=0;m<l.length&&i<v;m++){
      if(!l[m]){siennes[i++]='';continue}      // un tiret : ce vers-là n'a pas la sienne
      let j=i,e=loin(r+i,l[m]);
      if(e>.3)[j,e]=[0,1,2,3].filter(d=>i+d<v).map(d=>[i+d,loin(r+i+d,l[m])+.05*d]).sort((a,b)=>a[1]-b[1])[0];
      if(e>.62)break;
      siennes[j]=l[m];i=j+1
    }
    for(let i=0;i<v;i++){u[r+i].reste.push(siennes[i]||'');if(siennes[i]===undefined)noter(r+i,'sa phonétique manque')}
    return [...lignes.slice(0,d*v),...lignes.slice(m)]
  });
  // Le reste va par autant de lignes que de vers. Ce qui suit une ligne vide et n'y entre pas n'est pas la traduction.
  const pleins=restes.map((l,x)=>{
    const [r,v]=suites[x];let fin=l.length;while(fin&&(fin%v||fin>3*v))fin--;
    if(fin<l.length&&!l[fin].vide)fin=0;
    const m=l.length-fin,s=l.slice(fin).find(x=>x.s)?.s;
    if(s&&m<2)noter(r+v-1,`${cite(s)} vient après tout le reste et n’est pas gardé`);
    else if(s)noter(r+v-1,`${cite(s)} : ${m} lignes pour ${v} vers. Elles ne sont pas gardées, faute de savoir à quel vers va chacune : il en faut une par vers, et un tiret à la place de celle qui manque`,...suites.length>1?[]:['ensemble']);
    return l.slice(0,fin)
  });
  // Deux fois plus de lignes que de vers : deux langues, ou deux blocs qu'une ligne vide sépare ; sinon, une seule traduction en deux lignes par vers.
  const doubles=pleins.map((l,x)=>[l,suites[x][1]]).filter(([l,v])=>l.length>=2*v),[a,b]=[0,1].map(c=>langue(doubles.flatMap(([l,v])=>l.slice(c*v,c*v+v)).map(x=>x.s).filter(Boolean)));
  const memes=doubles.length&&a===b,deux=memes&&doubles.filter(([l,v])=>l[v].vide&&l.slice(1,2*v).filter(x=>x.vide).length===1).length<=.5*doubles.length;
  if(deux)noter(suites[0][0],'la traduction a deux lignes par vers : elles sont réunies deux par deux','ensemble');
  else if(memes&&a)noter(suites[0][0],'deux traductions sont dans la même langue : à chaque vers, elles sont réunies dans la même colonne','ensemble');
  pleins.forEach((l,x)=>{
    const [r,v]=suites[x];let t=l.map(x=>x.s);
    if(deux&&t.length>=2*v)t=[...Array.from({length:v},(_,i)=>t.slice(2*i,2*i+2).filter(Boolean).join(' ')),...t.slice(2*v)];
    t.forEach((s,i)=>u[r+i%v].reste.push(s))
  })
}

/* ---- Corriger ce qui a été lu : les titres, les doutes et les temps suivent leurs vers ---- */

/* De quoi un titre est fait : [{t : un morceau de son texte ; vers, debuts, relire : le vers que c'était, et ce qu'il avait}]. « C'est un vers » rend ainsi tel quel ce dont « C'est un titre » a fait un titre. */
const origines=new WeakMap();
const morceaux=p=>{const m=origines.get(p);return m&&abreger(m.map(x=>x.t).join(' · '))===p[1]?m:[{t:p[1]}]};
/* Pose les titres. l : [[le vers qu'il précède, ses morceaux]]. */
function titrer(o,l){
  const {parties,relire}=classer(l.flatMap(([i,m])=>m.map(x=>[i,x.t,true])),o.vers.length);
  for(const p of parties)origines.set(p,l.filter(x=>x[0]===p[0]).flatMap(x=>x[1]));
  // Une remarque déjà faite ne se redit pas, et celle d'un titre qui n'est plus là s'en va.
  o.parties=parties;o.relire=[...o.relire.filter(r=>r[2]==='titre'?parties.some(p=>p[0]===r[0]):!relire.some(x=>x[0]===r[0]&&x[1]===r[1])),...relire]
}
/* Les temps du texte, et ceux de chaque voix qui attend son enregistrement : des listes neuves, pour que la fiche enregistrée ne bouge pas tant que rien n'est gardé. */
const porteurs=o=>[o,...o.voix||[],...o.attente||[]].filter(x=>x.temps),decaler=(o,f)=>{for(const x of porteurs(o))x.temps={...x.temps,debuts:x.temps.debuts.flatMap(f)}};
/* Donne à chaque vers son nouveau rang : f(l'ancien). plus : des titres à ajouter, à leur nouveau rang. */
function changer(o,f,plus=[]){
  o.relire=o.relire.map(([n,...x])=>[Math.min(f(n),o.vers.length-1),...x]);
  decaler(o,([ms,n])=>[[ms,f(n)]]);
  titrer(o,[...plus,...o.parties.map(p=>[f(p[0]),morceaux(p)])])
}
function inserer(o,i){o.vers.splice(i+1,0,plein([]));changer(o,n=>n>i?n+1:n)}
function retirer(o,i){
  const suivi=i<o.vers.length-1;o.vers.splice(i,1);
  o.relire=o.relire.filter(([n,,s])=>n!==i||s==='ensemble'||s==='titre'&&suivi);      // ce qui vaut du texte entier, ou du titre qui précède, reste
  decaler(o,x=>x[1]===i?[]:[x]);
  changer(o,n=>n>i?n-1:n)
}
function enTitre(o,i){
  const vers=o.vers[i],t=vers.slice(0,2).filter(Boolean).join(' '),p=[i,abreger(t)],n=o.parties.filter(x=>x[0]<=i).length;
  origines.set(p,[{t,vers,debuts:porteurs(o).map(x=>[x,x.temps.debuts.filter(d=>d[1]===i)]),relire:o.relire.filter(([n,,s])=>n===i&&!['ensemble','titre'].includes(s))}]);
  o.parties=[...o.parties.slice(0,n),p,...o.parties.slice(n)];retirer(o,i)
}
/* De plusieurs vers fondus en un titre, le dernier revient ; ce qui le précédait ou le suivait reste un titre. */
function enVers(o,k){
  const p=o.parties[k],i=p[0],m=morceaux(p),j=m.map(x=>!!x.vers).lastIndexOf(true),{vers=plein([p[1]]),debuts=[],relire=[]}=m[j]||{};
  o.parties=o.parties.filter(x=>x!==p);o.vers.splice(i,0,vers);changer(o,n=>n<i?n:n+1,j<0?[]:[[i,m.slice(0,j)],[i+1,m.slice(j+1)]]);
  o.relire.push(...relire.map(([,...x])=>[i,...x]));
  for(const [x,l] of debuts)if(l.length&&x.temps)x.temps={...x.temps,debuts:[...x.temps.debuts,...l.map(([ms])=>[ms,i])].sort((a,b)=>a[0]-b[0])}
}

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
