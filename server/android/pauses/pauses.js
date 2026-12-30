/* Le Direct, ligne à ligne : un verset se lit en lignes, coupées aux signes de pause du mushaf.
   Le texte n'est jamais changé : les lignes, remises bout à bout, sont le verset.
   Ce module découpe et situe ; il ne reconnaît rien et ne décide de rien. */
const LivePauses=(()=>{'use strict';
const A=typeof AsrText!=='undefined'?AsrText:require('./asr-text.js');
const G=typeof FragmentGuardIntelligent!=='undefined'?FragmentGuardIntelligent:require('./fragment-guard-intelligent.js');
// Une ligne finit après ۖ ۗ ۘ ۚ. Les trois points ۛ vont par deux (on s'arrête à l'un ou à l'autre) : la ligne finit après le second.
// Jamais après ۙ (« ne t'arrête pas ») ni ۜ (un silence, sans reprendre son souffle).
const FIN=/[\u06d6\u06d7\u06d8\u06da]/,PAIRE='\u06db';
function couper(ar){
  const parts=String(ar).split(/(\s+)/),lignes=[];let cur=[],paires=0,fin=false;
  for(let i=0;i<parts.length;i+=2){
    const t=parts[i];if(!t)continue;
    // Un signe seul (prosternation, quart de hizb) reste sur la ligne qu'il suit : seul un mot ouvre la ligne suivante.
    if(fin&&A.normalizeWord(t)){lignes.push(cur);cur=[];fin=false}
    cur.push(t);
    if(FIN.test(t)||(t.includes(PAIRE)&&++paires%2===0))fin=true;
  }
  if(cur.length)lignes.push(cur);
  return lignes;
}
function make(c){
  const faites=new Map(),pareils=new Map();
  // Les lignes d'un verset : leur texte, et les rangs (de… à…) de leurs mots tels que le suivi les compte.
  function lignes(v){
    let l=faites.get(v.i);if(l)return l;
    const vus=[];
    l=couper(v.ar).map(mots=>{
      let de=-1,a=-1;
      for(const t of mots){
        if(!A.normalizeWord(t))continue;
        // Le rang du mot dans l'écriture du modèle : deux mots qu'elle joint portent le même rang.
        vus.push(t);const k=G.K(vus.join(' ')).length-1;
        if(de<0)de=k;a=k;
      }
      return {texte:mots.join(' '),de,a};
    });
    if(faites.size>400)faites.clear();
    faites.set(v.i,l);return l;
  }
  // Le suivi peut lire le verset dans sa seconde écriture : ses rangs ne valent ici que si elle compte autant de mots.
  function memeCompte(v){
    let m=pareils.get(v.i);
    if(m===undefined){const autre=c.data.searchText&&c.data.searchText[v.i-1];m=!autre||G.K(autre).length===G.K(v.ar).length;if(pareils.size>400)pareils.clear();pareils.set(v.i,m)}
    return m;
  }
  // La ligne où en est la récitation, d'après la position donnée par le suivi ; -1 quand il n'en donne pas pour ce verset.
  function ligne(v,pos){
    if(!v||!pos||pos.key!==v.key||!Number.isInteger(pos.word)||pos.word<0||(pos.variant&&!memeCompte(v)))return -1;
    const l=lignes(v);for(let i=0;i<l.length;i++)if(pos.word>=l[i].de&&pos.word<=l[i].a)return i;
    return -1;
  }
  // Les versets montrés : celui en cours et les trois suivants, puis d'autres de la même sourate tant qu'il reste peu de lignes à lire devant soi.
  function suite(rangs,voulues=7,plus=3){
    const out=rangs.slice();if(!out.length)return out;
    let devant=out.reduce((n,v)=>n+lignes(v).length,-1);
    while(devant<voulues&&plus-->0){const v=c.byId(out[out.length-1].i+1);if(!v||v.s!==out[0].s)break;out.push(v);devant+=lignes(v).length}
    return out;
  }
  return {lignes,ligne,suite};
}
return {couper,make};})();
if(typeof module!=='undefined')module.exports=LivePauses;
