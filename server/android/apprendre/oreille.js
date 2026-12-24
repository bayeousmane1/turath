/* L'oreille de l'Apprentissage : elle suit une récitation dans un passage connu d'avance.
 * Elle reçoit les lettres entendues, fenêtre après fenêtre, et dit quels mots ont été récités, lesquels manquent, où la voix a repris ou hésité.
 * Elle compare des lettres, jamais la prononciation : ni le tajwîd ni les voyelles ne sont jugés. */
const Oreille=(()=>{'use strict';
const T=typeof AsrText!=='undefined'?AsrText:(()=>{try{return require('./asr-text')}catch{return require('../asr-text')}})();
const POIDS={'ا':.3,'ء':.15,'و':.8,'ي':.8,'ه':.9};
const poids=c=>POIDS[c]??1,somme=l=>[...l].reduce((s,c)=>s+poids(c),0),RANG={flou:0,hesite:1,repris:2,aide:3,autre:4,manque:5};
const VOISINS={};
for(const g of ['سصزثش','ثذ','تطد','ذزظضد','قكغ','خحغ','حهع','جش','بم','نمل','لر','اعء','ويا'])for(const a of g)for(const b of g)if(a!==b)VOISINS[a+b]=1;

/* Un texte arabe en mots affichés, chacun avec ses lettres ; un signe de pause isolé reste avec le mot qui le précède. */
function mots(texte){
  const out=[];let avant='';
  for(const brut of String(texte).split(/[\s\u00a0]+/)){
    if(!brut)continue;
    const k=T.normalizeWord(brut);
    if(k){out.push({t:avant+brut,k});avant=''}
    else if(out.length&&!avant&&!/^[۞]/.test(brut))out[out.length-1].t+=' '+brut;
    else avant+=brut+' ';
  }
  return out;
}

/* L'écart entre deux mots : une lettre proche ou avalée par le micro compte peu, une tout autre lettre compte pour une. */
function ecart(a,b){
  let d=[0];for(const c of b)d.push(d.at(-1)+.6*poids(c));
  for(const x of a){const n=[d[0]+.6*poids(x)];for(let j=0;j<b.length;j++)n.push(Math.min(n[j]+.6*poids(b[j]),d[j+1]+.6*poids(x),d[j]+(x===b[j]?0:VOISINS[x+b[j]]?.35:Math.max(poids(x),poids(b[j])))));d=n}
  return d.at(-1);
}
/* En dessous de ACCORD, la voix dit autre chose que ce passage : rien n'est révélé (99 % des erreurs écartées, mesuré sur 990 fenêtres). */
const SEUIL=.58,ACCORD=.3,FORMULES=['اعوذ بالله من الشيطن الرجيم','بسم الله الرحمن الرحيم','صدق الله العظيم','امين'].map(f=>f.replace(/ /g,''));

/* versets : [{cle,mots:[{t,k}]}]. L'oreille ne garde ni son ni transcription au-delà de la séance. */
function suivre(versets,{lexique}={}){
  const L=[],W=[],V=[],debutMot=[],cumul=[0];
  versets.forEach((v,iv)=>v.mots.forEach((m,im)=>{
    const w=W.length;debutMot.push(L.length);
    for(const c of m.k){L.push([c,w,poids(c)]);cumul.push(cumul.at(-1)+poids(c))}
    W.push({v:iv,m:im,k:m.k,p:somme(m.k),couv:0,dit:false,vues:0,aide:0});
  }));
  versets.forEach((v,iv)=>V.push({debut:W.findIndex(w=>w.v===iv),fin:W.length-1-[...W].reverse().findIndex(w=>w.v===iv)}));
  const M=L.length,N=W.length,estDebut=new Uint8Array(M+1);debutMot.forEach(d=>{estDebut[d]=1});estDebut[M]=1;
  const lettre=L.map(x=>x[0]),mot=Int32Array.from([...L.map(x=>x[1]),N]),pl=Float32Array.from([...L.map(x=>x[2]),0]);
  const couv=new Float32Array(M);
  let P=0,fenetre=-1,close=-1,loin=-1,curseur=0,passes=[],muettes=[];

  /* Le chemin le plus vraisemblable des lettres entendues dans le texte : suite, retour en arrière, saut, ou paroles hors du passage. */
  function chemin(H,depart,borne){
    const n=H.length,lo=debutMot[Math.max(0,mot[Math.min(depart,M)]-45)]??0,hiMot=Math.min(N,mot[Math.min(depart,M)]+60),hi=hiMot>=N?M:debutMot[hiMot],m=hi-lo;
    const S=new Float32Array(m+1).fill(-1e9),q=new Float32Array(m+1),type=new Uint8Array((n+1)*(m+1)),de=new Int32Array((n+1)*(m+1)).fill(-1);
    const gs=new Float32Array(n+1).fill(-1e9),gde=new Int32Array(n+1).fill(-1),gpos=new Int32Array(n+1).fill(depart);
    const A=1.1,F=.2,R=.011;
    for(let j=0;j<=m;j++){
      const x=lo+j,d=cumul[x]-cumul[depart];
      if(x===depart)S[j]=0;
      else if(borne==='limit'&&Math.abs(x-depart)<=7)S[j]=-.16*Math.abs(d)-.05;
      else if(estDebut[x])S[j]=d>0?-Math.min(9,A+F*d):-(A+R*-d);
    }
    gs[0]=-.9;
    for(let i=0;i<=n;i++){
      const ligne=i*(m+1);
      if(i){
        const c=H[i-1],p=poids(c);
        for(let j=0;j<=m;j++){
          let v=S[j]-.72*p,t=2;
          if(j){
            const e=lettre[lo+j-1],w=Math.min(p,pl[lo+j-1]),k=S[j-1]+(c===e?w:VOISINS[c+e]?-.35*Math.max(p,pl[lo+j-1]):-.95*Math.max(p,pl[lo+j-1]));
            if(k>=v){v=k;t=1}
          }
          q[j]=v;type[ligne+j]=t;
        }
        let g=gs[i-1],gd=-1,gp=gpos[i-1];
        for(let j=0;j<=m;j++)if(S[j]-1.3>g){g=S[j]-1.3;gd=j;gp=lo+j}
        gs[i]=g-.3*p;gde[i]=gd;gpos[i]=gp;
        S.set(q);
      }
      /* Sauts vers un début de mot, à partir des valeurs avant saut. */
      let av=-1e9,avj=-1;const arr=new Float32Array(m+1),arrj=new Int32Array(m+1);let b=-1e9,bj=-1;
      for(let j=m;j>=0;j--){arr[j]=b;arrj[j]=bj;const s=S[j]-R*cumul[lo+j];if(s>b){b=s;bj=j}}
      for(let j=0;j<=m;j++){
        const s0=S[j];
        if(estDebut[lo+j]&&i<n){
          const f=av-2.1-F*cumul[lo+j],r=arr[j]+R*cumul[lo+j]-2.1;
          if(f>S[j]&&f>=r){S[j]=f;type[ligne+j]=4;de[ligne+j]=avj}
          else if(r>S[j]){S[j]=r;type[ligne+j]=4;de[ligne+j]=arrj[j]}
          const d=cumul[lo+j]-cumul[gpos[i]],g=gs[i]-(d>=0?.2+F*.8*d:.9+R*-d);
          if(g>S[j]){S[j]=g;type[ligne+j]=5;de[ligne+j]=-1}
        }
        const s=s0+F*cumul[lo+j];if(s>av){av=s;avj=j}
      }
      for(let j=1;j<=m;j++){const s=S[j-1]-.62*pl[lo+j-1];if(s>S[j]){S[j]=s;type[ligne+j]=3}}
    }
    let best=gs[n],bj=-1;for(let j=0;j<=m;j++)if(S[j]>best){best=S[j];bj=j}
    /* Retour sur le chemin : pour chaque lettre entendue, sa place dans le texte, ou rien. */
    const place=new Int32Array(n).fill(-1),juste=new Uint8Array(n),sauts=[];let i=n,j=bj,garde=0;
    while(i>0||j>=0){
      if(++garde>40000)break;
      if(j<0){if(i===0)break;const d=gde[i];i--;if(d>=0)j=d;continue}
      const t=type[i*(m+1)+j];
      if(t===1){i--;j--;place[i]=lo+j;juste[i]=H[i]===lettre[lo+j]?2:VOISINS[H[i]+lettre[lo+j]]?1:0}
      else if(t===2)i--;
      else if(t===3)j--;
      else if(t===4){const d=de[i*(m+1)+j];sauts.push([i,lo+d,lo+j]);type[i*(m+1)+j]=0;j=d}
      else if(t===5){sauts.push([i,-1,lo+j]);j=-1}
      else break;
    }
    const total=somme(H);
    return {place,juste,sauts:sauts.reverse(),fin:bj<0?gpos[n]:lo+bj,score:best/Math.max(1,total),dehors:bj<0};
  }
  /* Ce que chaque mot du chemin a reçu, dans l'ordre où la voix l'a dit. */
  function lecture(H,c){
    const suite=[];let cur=null;
    for(let i=0;i<H.length;i++){
      const x=c.place[i];if(x<0)continue;
      const w=mot[x];
      if(!cur||cur.w!==w||x<=cur.x){cur={w,x,g:0,lettres:[],i0:i,i1:i};suite.push(cur)}
      cur.x=x;cur.i1=i;
      if(c.juste[i]){const g=pl[x]*(c.juste[i]===2?1:.55);cur.g+=g;cur.lettres.push([x,g])}
    }
    return suite;
  }
  const part=(w,g)=>g/Math.max(.3,W[w].p);
  const formule=H=>FORMULES.some(f=>{const a=H.slice(0,f.length+2);let n=0,k=0;for(const c of f){const z=a.indexOf(c,k);if(z>=0&&z-k<3){n++;k=z+1}}return n>=f.length*.8});
  function pourvu(w,sup=0){let g=sup;for(let x=debutMot[w];x<M&&mot[x]===w;x++)g+=couv[x];return g/Math.max(.3,W[w].p)}

  /* e : {id,final,texte,borne,debut,fin} ; debut et fin en secondes. Rend les mots nouvellement révélés. */
  function entendre(e){
    if(e.id<=close||e.id<fenetre)return null;
    fenetre=e.id;
    const H=[...T.normalize(e.texte).replace(/ /g,'')],total=somme(H);
    if(e.final)close=e.id;
    if(total<1.2){if(e.final)muettes.push([e.debut,e.fin]);return {nouveaux:[],curseur,vide:true}}
    const c=chemin(H,P,passes.at(-1)?.borne),ailleurs=c.score<ACCORD,lu=ailleurs?[]:lecture(H,c),nouveaux=[];
    const bons=lu.filter(x=>part(x.w,x.g)>=SEUIL);
    let suivi=mot[Math.min(P,M)];
    for(const [r,x] of lu.entries()){
      const w=x.w,ici=part(x.w,x.g);
      let uni=0;for(const [p,g] of x.lettres)uni+=Math.max(0,g-couv[p]);
      const plein=pourvu(w,uni),dernier=r===lu.length-1&&!e.final;
      const apres=lu.slice(r+1).filter(y=>y.w>w&&part(y.w,y.g)>=.7).reduce((s,y)=>s+W[y.w].p,0);
      const saut=w-suivi;
      const seuil=dernier?.78:SEUIL;
      let ok=plein>=seuil&&(ici>0);
      /* Un petit mot, ou un mot après un saut, attend que la suite le confirme. */
      if(ok&&W[w].p<1.7&&saut!==0&&apres<2)ok=false;
      if(ok&&saut>1&&!(apres+W[w].p>=(e.final?4.5:7)))ok=false;
      if(ok){
        W[w].vues++;if(!W[w].dit){W[w].dit=true;nouveaux.push(w)}
        suivi=w+1;
      }
    }
    if(!ailleurs)curseur=Math.min(N-1,mot[Math.min(c.fin,M)]);
    if(e.final){
      if(ailleurs)muettes.push([e.debut,e.fin]);
      for(const x of lu)for(const [p,g] of x.lettres)couv[p]=Math.max(couv[p],g);
      if(!c.dehors&&!ailleurs)P=c.fin;
      const texte=T.words(e.texte),fins=[];let n=0;for(const m of texte){n+=m.length;fins.push(n)}
      /* L'heure de chaque mot du texte : celle du mot entendu où il commence. */
      const heure=i=>{const k=fins.findIndex(f=>i<f),t=e.temps?.[k];return e.debut+(t??(e.fin-e.debut)*i/Math.max(1,H.length))};
      /* Le mot du texte entendu qui répond à lui seul à ce mot du passage. */
      const entier=x=>{const k=fins.findIndex(f=>x.i0<f),a=k?fins[k-1]:0;return k>0&&(k<fins.length-1||e.borne!=='limit')&&x.i1<fins[k]&&!lu.some(y=>y!==x&&y.i0<fins[k]&&y.i1>=a)?texte[k]:''};
      const occ=lu.filter(x=>part(x.w,x.g)>=.34).map(x=>({w:x.w,g:part(x.w,x.g),t:heure(x.i0),i0:x.i0,i1:x.i1,mot:entier(x)}));
      passes.push({id:e.id,borne:e.borne,debut:e.debut,fin:e.fin,occ,H:H.join(''),texte:e.texte,score:c.score,dehors:c.dehors,formule:formule(H.join(''))});
      for(const x of occ)if(x.g>=SEUIL&&x.w>loin&&(W[x.w].dit||pourvu(x.w)>=SEUIL))loin=x.w;
    }
    return {nouveaux,curseur,score:c.score,dehors:c.dehors||ailleurs,poids:total,formule:formule(H.join(''))};
  }
  const entendu=w=>W[w].dit||W[w].aide>0||pourvu(w)>=SEUIL;
  /* Le silence entre deux fenêtres, une fois retirés le calme de fin et l'amorce. */
  const silence=(a,b)=>Math.max(0,b.debut+(b.debut>a.fin+.05?.2:0)-(a.fin-(a.borne==='silence'?.56:a.borne==='souffle'?.3:0)));
  /* Ce qui reste à regarder après la récitation. Rien n'y est affirmé : un mot perdu par le micro est « flou », pas « manqué ». */
  function bilan(){
    /* Deux fenêtres peuvent se recouvrir : un mot entendu deux fois au même instant n'a été dit qu'une fois. */
    const suite=[];passes.forEach((p,k)=>{
      const chevauche=k&&p.debut<passes[k-1].fin-.05;
      for(const o of p.occ){
        const x=chevauche&&o.t<passes[k-1].fin+.4?suite.findIndex(y=>y.k===k-1&&y.w===o.w&&Math.abs(y.t-o.t)<.8):-1;
        if(x>=0){if(o.g>=suite[x].g)suite[x]={...suite[x],g:o.g};continue}
        if(chevauche&&o.t<passes[k-1].fin-.6&&suite.some(y=>y.k===k-1&&y.w>o.w&&y.g>=SEUIL))continue;
        suite.push({...o,k});
      }
    });
    const signes=new Map(),noter=(w,type,plus={})=>{const d=signes.get(w);if(!d||RANG[type]>RANG[d.type])signes.set(w,{type,...plus})};
    if(!suite.length)return {signes,loin,debut:0,dits:0,total:0,rythme:0};
    const premier=Math.min(...suite.filter(o=>o.g>=SEUIL).map(o=>o.w),loin<0?0:loin);
    const pas=[];for(let i=1;i<suite.length;i++){const a=suite[i-1],b=suite[i];if(a.k===b.k&&b.w===a.w+1&&b.t>a.t)pas.push((b.t-a.t)/Math.max(.8,W[a.w].p))}
    pas.sort((a,b)=>a-b);const r=pas.length>3?Math.min(.6,Math.max(.06,pas[pas.length>>1])):.24;
    /* Les trous : du dernier mot entendu avant au premier entendu après, dans l'ordre où la voix les a dits. */
    for(let w=premier;w<=loin;w++){
      if(entendu(w))continue;
      let z=w;while(z<loin&&!entendu(z+1))z++;
      let manque=0;for(let x=w;x<=z;x++)manque+=W[x].p;
      let type='flou',dit='';
      const i=suite.findIndex((o,n)=>o.w<w&&suite[n+1]&&suite[n+1].w>z);
      if(i>=0){
        const a=suite[i],b=suite[i+1],memeFenetre=a.k===b.k;let t=b.t-a.t;
        for(let k=a.k;k<b.k;k++)t-=silence(passes[k],passes[k+1]);
        const libre=t-r*W[a.w].p*1.15,place=libre/Math.max(.2,r*manque);
        dit=memeFenetre?passes[a.k].H.slice(a.i1+1,b.i0):passes[a.k].H.slice(a.i1+1)+passes[b.k].H.slice(0,b.i0);
        const pd=somme(dit);
        /* Une voix captée sans texte entre les deux : ces mots ont peut-être été dits. */
        if(manque<1.25||muettes.some(([x,y])=>y>a.t&&x<b.t))type='flou';
        else if(place<.42&&pd<.5*manque)type='manque';
        else if(lexique&&pd>=2.6){const m=motsConnus(memeFenetre?passes[a.k]:passes[b.k],memeFenetre?a.i1+1:0,b.i0,lexique);if(m&&memeFenetre){type='autre';dit=m}}
        else if(z-w>=5&&place<.7)type='manque';
      }
      for(let x=w;x<=z;x++)noter(x,type,dit?{entendu:dit}:{});
      w=z;
    }
    /* Un mot entendu entier, mais qui est un autre mot du Coran : « رحيم » là où le passage dit « حكيم ». */
    if(lexique){
      const justes=new Set(suite.filter(o=>o.g>=.95||o.mot&&ecart(o.mot,W[o.w].k)<.75).map(o=>o.w));
      for(const o of suite)if(o.mot&&!justes.has(o.w)&&o.w>=premier&&o.w<=loin&&lexique.has(o.mot)&&ecart(o.mot,W[o.w].k)>=.9)noter(o.w,'autre',{entendu:o.mot});
    }
    /* Les arrêts et les retours en arrière. Revenir de quelques mots après un souffle est naturel : seul le nombre de fois compte. */
    const arrets=[],retours=new Map();
    for(let i=1;i<suite.length;i++){
      const a=suite[i-1],b=suite[i],net=a.k===b.k||passes[b.k].debut>passes[b.k-1].fin-.05;
      let t=0;for(let k=a.k;k<b.k;k++)t+=silence(passes[k],passes[k+1]);
      if(net&&b.w<a.w&&a.w-b.w<=25&&a.g>=.8&&b.g>=.8&&W[b.w].p+(suite[i+1]?.w===b.w+1?W[b.w+1].p:0)>=3){const w=Math.min(a.w+1,loin);retours.set(w,(retours.get(w)||0)+1)}
      if(b.k>a.k)arrets.push({w:b.w>a.w?b.w:Math.min(a.w+1,N-1),t,debut:W[b.w].m===0&&b.w>a.w});
    }
    for(const [w,fois] of retours)noter(w,'repris',{fois});
    const habitude=d=>{const l=arrets.filter(x=>x.debut===d).map(x=>x.t).sort((a,b)=>a-b);return l.length>2?l[l.length>>1]:0},calme=[habitude(false),habitude(true)];
    for(const x of arrets)if(x.t>=(x.debut?Math.max(5,2.2*calme[1]):Math.max(2.8,2.2*calme[0])))noter(x.w,'hesite',{secondes:Math.round(x.t*10)/10});
    for(let w=0;w<N;w++)if(W[w].aide)noter(w,'aide');
    let dits=0;for(let w=premier;w<=loin;w++)if(entendu(w))dits++;
    return {signes,loin,debut:premier,dits,total:loin-premier+1,rythme:r};
  }
  /* Les mots entendus qui existent dans le Coran, à la place d'autres : la voix a dit autre chose. */
  function motsConnus(p,a,b,lex){
    const out=[];let n=0;for(const m of T.words(p.texte)){const d=n,f=n+m.length;n=f;if(d>=a-1&&f<=b+1&&m.length>2){if(!lex.has(m))return '';out.push(m)}}
    return out.join(' ');
  }
  function aider(w){if(!W[w])return;W[w].aide++;W[w].dit=true;if(w>loin)loin=w;if(mot[Math.min(P,M)]<=w)P=w+1<N?debutMot[w+1]:M}
  /* Repartir d'un endroit choisi, par exemple après une pause ou un indice. */
  function placer(w){P=debutMot[Math.max(0,Math.min(N-1,w))]??0;curseur=Math.max(0,Math.min(N-1,w))}
  return {entendre,bilan,aider,placer,W,V,N,get passes(){return passes},get loin(){return loin},get curseur(){return curseur},get fini(){return loin>=N-1}};
}
return {mots,suivre,SEUIL};
})();
if(typeof module!=='undefined')module.exports=Oreille;
