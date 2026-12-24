/* Une récitation, du premier mot au bilan : ce qui se révèle, quand souffler, quel verset est fini, ce qui reste fragile.
 * Aucun écran et aucun son ici : l'interface lui donne ce que le micro a entendu, et l'heure. */
const Seance=(()=>{'use strict';
const O=typeof Oreille!=='undefined'?Oreille:require('./oreille');
const GRAVES=['manque','autre'];
function ouvrir(versets,{lexique,situer,depart=0,souffle=0,apres=0,debut=0}={}){
  const o=O.suivre(versets,{lexique}),N=o.N,montres=new Map(),justes=new Set(),finis=new Set();
  let bouge=debut,voix=debut,lettre=-1,derive=null,ecoutes=0,echos=0;
  if(depart)o.placer(depart);
  const vu=w=>o.W[w]?.dit||montres.has(w)||justes.has(w);
  /* Le prochain mot attendu. */
  function suivant(){let w=Math.max(o.loin+1,depart);while(w<N&&vu(w))w++;return w<N?w:-1}
  function clore(){
    const out=[];
    o.V.forEach((v,iv)=>{if(finis.has(iv)||v.debut<0||v.fin<depart)return;let dits=0;for(let w=v.debut;w<=v.fin;w++)if(vu(w))dits++;
      if((vu(v.fin)||o.loin>v.fin)&&dits>=.5*(v.fin-Math.max(v.debut,depart)+1)){finis.add(iv);out.push(iv)}});
    return out;
  }
  /* m : {id,final,texte,borne,debut,fin,temps}, dans l'horloge du son ; t : l'heure de l'écran, en secondes. */
  function recevoir(m,t){
    /* Ce qui a été dit avant le début de cette séance ne compte pas : seule la fin d'une fenêtre à cheval est gardée. */
    if(apres&&m.debut<apres-.05){
      if(!m.final||!m.temps||m.fin<apres)return null;
      const mots=m.texte.split(' '),k=m.temps.findIndex(x=>m.debut+x>=apres);
      if(k<0||mots.length!==m.temps.length)return null;
      m={...m,texte:mots.slice(k).join(' '),temps:m.temps.slice(k).map(x=>x-m.temps[k]),debut:m.debut+m.temps[k]};
    }
    const r=o.entendre(m);if(!r)return null;
    if(m.texte.trim()){voix=t;ecoutes++}
    if(r.nouveaux.length){bouge=t;lettre=-1;derive=null;echos=0}
    /* La voix est ailleurs dans le Coran : on dit où, sans rien compter comme faute. */
    if(m.final&&!r.nouveaux.length&&!r.formule&&!r.vide){
      const x=situer?.(m.texte);
      if(x&&!versets.some(v=>v.cle===x.cle))derive=x;else if(++echos>2)derive=derive||{cle:''};
    }
    return {...r,finis:clore(),derive};
  }
  /* À appeler souvent : après un silence, la première lettre, puis le mot. */
  function battre(t){
    if(!souffle||t-voix<.9)return null;const w=suivant();if(w<0||o.loin<0&&!depart&&!ecoutes)return null;
    const calme=t-Math.max(bouge,voix);
    if(calme>=souffle&&lettre!==w){lettre=w;return {w,degre:1}}
    if(calme>=souffle+2.5){bouge=voix=t;return {...montrer(w),degre:2}}
    return null;
  }
  /* L'aide demandée : une lettre, puis le mot. */
  function indice(t){const w=suivant();if(w<0)return null;bouge=voix=t;if(lettre!==w){lettre=w;return {w,degre:1}}return {...montrer(w),degre:2}}
  function montrer(w){montres.set(w,(montres.get(w)||0)+1);o.aider(w);lettre=-1;return {w,finis:clore()}}
  function juste(w){justes.add(w);o.W[w].dit=true}
  function bilan(){
    const b=o.bilan(),signes=new Map([...b.signes].filter(([w,x])=>!justes.has(w)&&(w>=depart||x.type!=='manque')));
    /* À la place d'un passage sauté, la voix a dit la fin d'un autre verset : on le nomme. */
    const versetsVus=[],notes=[];
    o.V.forEach((v,iv)=>{
      if(v.debut<0||v.debut>b.loin||v.fin<Math.max(b.debut,depart))return;
      const l=[];for(let w=Math.max(v.debut,depart);w<=v.fin;w++)if(signes.has(w))l.push([w,signes.get(w)]);
      const entier=finis.has(iv)||b.loin>=v.fin,n=v.fin-v.debut+1,graves=l.filter(([,x])=>GRAVES.includes(x.type)).length,aides=l.filter(([,x])=>x.type==='aide').length;
      const note=graves+aides>=Math.max(3,.25*n)?0:graves||aides?1:l.some(([,x])=>x.type==='hesite'||x.type==='repris'&&x.fois>1)||lettre>=v.debut&&lettre<=v.fin?2:3;
      versetsVus.push({iv,cle:versets[iv].cle,signes:l,entier});
      if(entier)notes.push({cle:versets[iv].cle,note,mots:l.filter(([,x])=>x.type!=='flou').map(([w])=>o.W[w].m)});
    });
    /* Les endroits à retravailler : les signes voisins d'un même verset forment un seul endroit. */
    const endroits=[];
    for(const [w,x] of [...signes].filter(([,x])=>x.type!=='flou'&&(x.type!=='repris'||x.fois>1)).sort((a,b)=>a[0]-b[0])){
      const p=endroits.at(-1);if(p&&w-p.b<=2&&o.W[w].v===o.W[p.b].v){p.b=w;if(RANG[x.type]>RANG[p.type]){p.type=x.type;p.entendu=x.entendu}}
      else endroits.push({a:w,b:w,type:x.type,entendu:x.entendu,secondes:x.secondes,v:o.W[w].v});
    }
    return {versets:versetsVus,notes,endroits,signes,loin:b.loin,dits:b.dits,total:b.total};
  }
  return {recevoir,battre,indice,montrer,juste,bilan,suivant,vu,finis,W:o.W,V:o.V,N,versets,passes:()=>o.passes,get loin(){return o.loin},get fini(){return finis.has(o.V.length-1)},get lettre(){return lettre},get ecoutes(){return ecoutes}};
}
const RANG={hesite:1,repris:2,aide:3,autre:4,manque:5};
return {ouvrir,GRAVES};
})();
if(typeof module!=='undefined')module.exports=Seance;
