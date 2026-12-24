/* Patrimoine Soufi : les notices, la recherche et ce que chacun garde. Aucun écran ici. */
const PatrimoineCoeur=(()=>{
  'use strict';
  const CLE='turath.patrimoine.1';
  const REGIONS=[['senegal','Sénégal'],['afrique','Afrique de l’Ouest'],['maghreb','Maghreb'],['orient','Orient']];
  const EPOQUES=[['debuts','Avant l’an 1200'],['siecle18','XVIIIᵉ siècle'],['siecle19','XIXᵉ et XXᵉ siècles']];
  const objet=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  /* « Al-Ghazâlî — Ihyâ’ » et « al ghazali ihya » se retrouvent. */
  const norme=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـʿʾʼ]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/œ/g,'oe').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  /* Les signes doubles ne passent jamais seuls à la ligne. */
  const fin=x=>String(x??'').replace(/ ([;:!?»])/g,'\u00a0$1').replace(/« /g,'«\u00a0');
  const epoque=m=>m.mort<=1200?'debuts':m.mort<=1830?'siecle18':'siecle19';
  const dates=m=>`${m.environ?'v.\u00a0':''}${m.ne}\u00a0–\u00a0${m.mort}`;

  /* ---- Contrôle des notices : une fiche incomplète ne part jamais dans l'application. ---- */
  function verifier(cat){
    const fautes=[],dire=(ou,quoi)=>fautes.push(`${ou} : ${quoi}`),texte=(x,ou,quoi,max=1200)=>{if(typeof x!=='string'||!x.trim()||x!==x.trim()||x.length>max)dire(ou,quoi)};
    if(!objet(cat)||!Array.isArray(cat.maitres)||!objet(cat.lieux)||!objet(cat.voies))return ['catalogue illisible'];
    const ids=new Set,arabe=/^[\p{Script=Arabic}\s]+$/u;
    for(const [id,l] of Object.entries(cat.lieux)){
      if(!/^[a-z][a-z0-9-]*$/.test(id))dire(id,'identifiant de lieu');
      for(const c of ['nom','pays','texte'])texte(l[c],id,c);
      if(!(l.lat>=-60&&l.lat<=75&&l.lng>=-180&&l.lng<=180)||![1,2,3,4].includes(l.rang))dire(id,'position');
    }
    for(const m of cat.maitres){
      const ou=m.id||'sans nom';
      if(!/^[a-z][a-z0-9-]*$/.test(m.id||''))dire(ou,'identifiant');
      if(ids.has(m.id))dire(ou,'identifiant répété');ids.add(m.id);
      for(const c of ['nom','accroche','resume','scene'])texte(m[c],ou,c);
      if(!arabe.test(m.arabe||''))dire(ou,'nom arabe');
      if(!Number.isInteger(m.ne)||!Number.isInteger(m.mort)||m.mort-m.ne<20||m.mort-m.ne>110)dire(ou,'dates');
      if(!REGIONS.some(([r])=>r===m.region))dire(ou,'région');
      if(!cat.voies[m.voie])dire(ou,'voie');
      if(!cat.lieux[m.ville])dire(ou,'ville');
      if(!objet(m.reperes)||['origine','heritage','ecrits'].some(c=>typeof m.reperes[c]!=='string'||!m.reperes[c].trim()||m.reperes[c].length>26))dire(ou,'repères');
      const etapes=Array.isArray(m.etapes)?m.etapes:[];
      if(etapes.length<4)dire(ou,'moins de quatre étapes');
      etapes.forEach((t,i)=>{
        for(const c of ['an','titre','sous'])texte(t[c],`${ou}, étape ${i+1}`,c,90);
        if(!Array.isArray(t.texte)||!t.texte.length)dire(`${ou}, étape ${i+1}`,'texte');else for(const x of t.texte)texte(x,`${ou}, étape ${i+1}`,'paragraphe');
        if(t.lieu!==undefined&&!cat.lieux[t.lieu])dire(`${ou}, étape ${i+1}`,'lieu inconnu');
        if(t.verset!==undefined&&!/^\d{1,3}:\d{1,3}$/.test(t.verset))dire(`${ou}, étape ${i+1}`,'verset');
      });
      if(!Array.isArray(m.transmis)||m.transmis.length<3)dire(ou,'moins de trois enseignements');else for(const t of m.transmis){texte(t.titre,ou,'enseignement');texte(t.texte,ou,'enseignement')}
      if(!Array.isArray(m.oeuvres)||(!m.oeuvres.length&&!m.sansOeuvre))dire(ou,'œuvres');
      for(const o of m.oeuvres||[]){for(const c of ['titre','genre','texte'])texte(o[c],ou,'œuvre');if(!arabe.test(o.arabe||''))dire(ou,`titre arabe de ${o.titre}`)}
      if(!Array.isArray(m.lieux)||!m.lieux.length||m.lieux.some(l=>!cat.lieux[l])||new Set(m.lieux).size!==m.lieux.length||!m.lieux.includes(m.ville))dire(ou,'lieux');
      if(!Array.isArray(m.autour)||m.autour.length<2)dire(ou,'entourage');
      for(const a of m.autour||[]){texte(a.lien,ou,'entourage');if(!a.id===!a.nom)dire(ou,'entourage')}
      if(!Array.isArray(m.sources)||m.sources.length<3||new Set(m.sources).size!==m.sources.length)dire(ou,'moins de trois sources');
    }
    for(const m of cat.maitres)for(const a of m.autour||[])if(a.id&&(!ids.has(a.id)||a.id===m.id))dire(m.id,'renvoi inconnu : '+a.id);
    for(const c of cat.chaines||[]){if(!cat.voies[c.voie])dire('chaîne',c.voie);for(const x of c.maillons)if(x.id?!ids.has(x.id):!x.nom||!x.ou)dire('chaîne '+c.voie,x.id||x.nom)}
    for(const c of cat.chemins||[])if(!cat.voies[c.voie]||c.lieux.length<2||c.lieux.some(l=>!cat.lieux[l]))dire('chemin',c.voie);
    if(cat.maitres.filter(m=>m.une).length!==1)dire('catalogue','un seul portrait à la une');
    return fautes;
  }

  /* ---- Ce que l'on garde et ce que l'on a lu ---- */
  const vide=()=>({v:1,gardes:{},lus:{},dernier:null});
  function nettoyer(x){
    const net=vide(),bon=id=>/^[a-z][a-z0-9-]{1,59}$/.test(id),temps=t=>Number.isFinite(t)&&t>0?t:1;
    if(!objet(x))return net;
    for(const [id,t] of Object.entries(objet(x.gardes)?x.gardes:{}).slice(0,200))if(bon(id))net.gardes[id]=temps(t);
    for(const [id,l] of Object.entries(objet(x.lus)?x.lus:{}).slice(0,200))if(bon(id)&&Array.isArray(l))net.lus[id]=[...new Set(l.filter(i=>Number.isInteger(i)&&i>=0&&i<40))].sort((a,b)=>a-b);
    if(objet(x.dernier)&&bon(x.dernier.id)&&Number.isInteger(x.dernier.etape)&&x.dernier.etape>=0)net.dernier={id:x.dernier.id,etape:x.dernier.etape,ts:temps(x.dernier.ts)};
    return net;
  }
  const garder=(etat,id,ts=Date.now())=>{const gardes={...etat.gardes};if(gardes[id])delete gardes[id];else gardes[id]=ts;return {...etat,gardes}};
  const lire=(etat,id,i,ts=Date.now())=>({...etat,lus:{...etat.lus,[id]:[...new Set([...(etat.lus[id]||[]),i])].sort((a,b)=>a-b)},dernier:{id,etape:i,ts}});
  function avance(etat,m){
    const lus=(etat.lus[m.id]||[]).filter(i=>i<m.etapes.length),suivante=m.etapes.findIndex((_,i)=>!lus.includes(i));
    return {lus:lus.length,total:m.etapes.length,pour100:Math.round(lus.length/m.etapes.length*100),fini:suivante<0,suivante};
  }
  /* Restaurer ajoute : rien de ce qui est déjà là n'est perdu. */
  function reunir(ici,venu){
    const a=nettoyer(ici),b=nettoyer(venu),r=vide();
    r.gardes={...b.gardes,...a.gardes};
    for(const id of new Set([...Object.keys(a.lus),...Object.keys(b.lus)]))r.lus[id]=[...new Set([...(a.lus[id]||[]),...(b.lus[id]||[])])].sort((x,y)=>x-y);
    r.dernier=[a.dernier,b.dernier].filter(Boolean).sort((x,y)=>y.ts-x.ts)[0]||null;
    return r;
  }

  /* ---- Le catalogue prêt à servir ---- */
  function ouvrir(cat){
    const maitres=cat.maitres,par=new Map(maitres.map(m=>[m.id,m])),lieu=id=>cat.lieux[id],region=r=>REGIONS.find(([x])=>x===r)?.[1]||'';
    const foin=new Map(maitres.map(m=>[m.id,norme([m.nom,m.arabe,m.accroche,m.resume,m.voie,region(m.region),...Object.values(m.reperes),...m.lieux.flatMap(l=>[lieu(l).nom,lieu(l).pays]),...m.oeuvres.flatMap(o=>[o.titre,o.arabe,o.genre]),...m.etapes.flatMap(t=>[t.an,t.titre,t.sous]),...m.autour.map(a=>a.nom||'')].join(' '))]));
    const trouve=(m,mots)=>{const t=foin.get(m.id);return norme(mots).split(' ').every(x=>t.includes(x))};
    /* L'Afrique de l'Ouest comprend le Sénégal. */
    const dansRegion=(m,r)=>m.region===r||r==='afrique'&&m.region==='senegal';
    const filtrer=({region:r='',voie='',epoque:p='',gardes=null,mots=''}={})=>maitres.filter(m=>(!r||dansRegion(m,r))&&(!voie||m.voie===voie)&&(!p||epoque(m)===p)&&(!gardes||gardes[m.id])&&(!norme(mots)||trouve(m,mots)));
    const une=()=>maitres.find(m=>m.une);
    /* Un portrait par jour, le même toute la journée ; tous passent avant qu'un nom ne revienne. */
    function duJour(date=new Date()){
      const n=maitres.length,jour=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/864e5);
      let pas=5;const pgcd=(a,b)=>b?pgcd(b,a%b):a;while(pgcd(pas,n)!==1)pas++;
      return maitres[(jour%n)*pas%n];
    }
    /* Où reprendre : l'étape suivante de la dernière vie commencée, si elle n'est pas finie. */
    function reprise(etat){
      const m=etat.dernier&&par.get(etat.dernier.id);if(!m)return null;
      const a=avance(etat,m);return a.fini?null:{maitre:m,etape:a.suivante,...a};
    }
    const presents=id=>maitres.filter(m=>m.lieux.includes(id)||m.etapes.some(t=>t.lieu===id));
    const atlas=()=>Object.entries(cat.lieux).map(([id,l])=>({id,...l,maitres:presents(id)}));
    /* Les étapes d'une vie qui ont un lieu, dans l'ordre. */
    const voyage=m=>m.etapes.map((t,i)=>({i,...t})).filter(t=>t.lieu);
    const lieux=mots=>norme(mots)?Object.entries(cat.lieux).filter(([,l])=>{const t=norme(l.nom+' '+l.pays);return norme(mots).split(' ').every(x=>t.includes(x))}).map(([id,l])=>({id,...l})):[];
    return {maitres,par:id=>par.get(id),lieu,region,voies:cat.voies,chaines:cat.chaines,chemins:cat.chemins,filtrer,une,duJour,reprise,presents,atlas,voyage,lieux};
  }
  return {CLE,REGIONS,EPOQUES,norme,fin,epoque,dates,verifier,vide,nettoyer,garder,lire,avance,reunir,ouvrir};
})();
if(typeof module==='object'&&module.exports)module.exports=PatrimoineCoeur;
