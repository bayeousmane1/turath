/* Une sauvegarde, un fichier : favoris, notes et réglages de tous les espaces. Aucun écran ici, seulement le format. */
const Sauvegarde=(()=>{
  'use strict';
  const FORMAT='turath-sauvegarde-1',MAX=16*1024*1024,NOTE=4000;
  const objet=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  async function empreinte(texte){
    const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(texte));
    return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  /* parties : {espace:données}. L'empreinte révèle un fichier coupé ou modifié en route. */
  async function composer(parties,date=new Date()){
    const contenu=JSON.parse(JSON.stringify(parties)),texte=JSON.stringify({schema:FORMAT,date:date.toISOString(),somme:await empreinte(JSON.stringify(contenu)),contenu});
    if(texte.length>MAX)throw Error('Tes livres dépassent 16 Mo de texte : ce fichier serait trop lourd.');
    return texte;
  }
  async function ouvrir(texte){
    if(typeof texte!=='string'||texte.length>MAX)throw Error('Ce fichier est trop lourd pour une sauvegarde TURÂTH.');
    let x;
    try{x=JSON.parse(texte.replace(/^\uFEFF/,''))}catch{throw Error('Ce fichier n’est pas une sauvegarde TURÂTH, ou il est incomplet.')}
    if(objet(x)&&x.schema===FORMAT){
      if(!objet(x.contenu)||x.somme!==await empreinte(JSON.stringify(x.contenu)))throw Error('Ce fichier a été coupé ou modifié. Reprends la sauvegarde d’origine.');
      return {date:Number.isFinite(Date.parse(x.date))?new Date(x.date):null,contenu:x.contenu};
    }
    // Les fichiers des versions d'avant restent lisibles.
    if(objet(x)&&x.schema==='turath-quran-private-v1')return {date:null,contenu:{coran:x}};
    if(objet(x)&&x.schemaVersion===1&&Array.isArray(x.works))return {date:null,contenu:{livres:{ancien:x}}};
    if(objet(x)&&x.schema==='turath-fonds-v1'&&Array.isArray(x.items))return {date:null,contenu:{livres:{fonds:x.items}}};
    throw Error('Ce fichier n’est pas une sauvegarde TURÂTH.');
  }
  /* Restaurer ajoute, sans rien effacer : deux notes différentes sur le même passage sont gardées ensemble. */
  function noter(ici,venue){
    const a=typeof ici==='string'?ici.trim():'',b=typeof venue==='string'?venue.trim().slice(0,NOTE):'';
    if(!b||a.includes(b))return a;
    if(!a||b.includes(a))return b;
    return a.length+b.length+2<=NOTE?a+'\n\n'+b:a;
  }
  const union=(a,b)=>[...new Set([...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])])];
  return {FORMAT,MAX,composer,ouvrir,noter,union,empreinte};
})();
if(typeof module!=='undefined')module.exports=Sauvegarde;
