/* Les textes à apprendre : le Coran en Hafs ou en Warsh, dans la même numérotation, et les textes ajoutés dans « Livres ». */
const Textes=(()=>{'use strict';
const O=typeof Oreille!=='undefined'?Oreille:require('./oreille');
const CONSONNE=/[بتثجحخدذرزسشصضطظعغفقكلمنهويىئؤةےی]/;
/* Même règle que warsh.py : un signe isolé reste avec le mot qui le précède. */
function decouper(ligne){
  const out=[];for(const b of ligne.split(/[\s\u00a0]+/))if(b){if(CONSONNE.test(b)||/\p{Lo}/u.test(b)&&!b.startsWith('۞'))out.push(b);else if(out.length)out[out.length-1]+=' '+b}return out;
}
/* Les versets de Warsh, regroupés dans la numérotation à 6 236 versets. */
function regrouper(lignes,coupes,basmala){
  const mots=lignes.flatMap(decouper),out=[];let i=0;for(const n of coupes){out.push(mots.slice(i,i+n).join(' '));i+=n}
  if(i!==mots.length)throw Error('Texte Warsh incomplet');
  if(!coupes[0])out[0]=basmala;return out;
}
const versets=(prefixe,l)=>l.map((t,i)=>({cle:prefixe+':'+(i+1),t,mots:O.mots(t)}));
function ouvrir({corpus,coupes,warsh,livre}){
  const memo=new Map(),garder=(k,x)=>{memo.set(k,x);if(memo.size>14)memo.delete(memo.keys().next().value);return x};
  async function sourate(lecture,s){
    const k=lecture+s;if(memo.has(k))return memo.get(k);const S=corpus.surahs[s-1];
    let l;if(lecture==='w'){const w=await warsh(s);l=regrouper(w.lignes,coupes[s-1],w.basmala)}else l=corpus.text.slice(S.start-1,S.start-1+S.count);
    if(l.length!==S.count)throw Error('Sourate incomplète');
    return garder(k,versets(String(s),l));
  }
  /* Un texte ajouté : une ligne à la fois. Une ligne sans lettres arabes s'apprend sans micro. */
  async function texte(id){
    const k='L'+id;if(memo.has(k)&&!k.startsWith('Loe_'))return memo.get(k);      // une œuvre se corrige : on relit son texte
    const l=(await livre(id)||[]).map(x=>String(x).trim()).filter(x=>/\p{L}/u.test(x));
    return garder(k,l.map((t,i)=>{const m=O.mots(t);return {cle:`L${id}:${i+1}`,t,arabe:m.length>0,mots:m.length?m:t.split(/\s+/).map(x=>({t:x,k:''}))}}));
  }
  return {sourate,texte,oublier:()=>memo.clear()};
}
return {ouvrir,regrouper,decouper};
})();
if(typeof module!=='undefined')module.exports=Textes;
