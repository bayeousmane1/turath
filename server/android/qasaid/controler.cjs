/* Contrôle un dépôt de voix avec les règles mêmes de l'application : ce qui passe ici est ce qu'elle accepte.
   Les dépôts qui prennent sa suite (-2 à -99) sont contrôlés avec lui quand ils sont rangés à côté ; sinon, leurs voix sont comptées à part.
   Usage : node controler.cjs <dossier du premier dépôt> */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('./coeur.js');
const PREMIER='turath-qasaid-audio';
function controler(racine){
 const lire=f=>fs.readFileSync(path.join(racine,f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),exige=(ok,...m)=>{if(!ok)throw Error(m.join(' '))};
 const la=d=>d===PREMIER?racine:path.join(racine,'..',d),depots=[PREMIER,...Array.from({length:98},(_,i)=>PREMIER+'-'+(i+2))].filter(d=>fs.existsSync(la(d)));
 exige(fs.existsSync(path.join(racine,'catalogue.json')),'pas de catalogue ici : donne le premier dépôt,',PREMIER);
 const cat=C.catalogue(JSON.parse(lire('catalogue.json')));exige(cat,'catalogue refusé par l’application');
 const connus=new Set;let octets=0,morceaux=0,ailleurs=0;
 for(const q of cat.l){
  const b=lire(q.fiche.fichier);exige(b.length===q.fiche.octets&&sha(b)===q.fiche.sha256,'fiche abîmée',q.id);
  const f=C.fiche(JSON.parse(b),q);exige(f,'fiche refusée par l’application',q.id);connus.add(PREMIER+'/'+q.fiche.fichier);
  for(const v of f.voix){
   connus.add(v.depot+'/'+v.fichier);
   if(!depots.includes(v.depot)){ailleurs++;continue}
   const ou=path.join(la(v.depot),v.fichier);exige(fs.existsSync(ou),'voix absente',v.depot+'/'+v.fichier);
   const s=fs.readFileSync(ou),d=C.deplier(v);exige(s.length===v.octets&&sha(s)===v.sha256,'voix abîmée',v.fichier);
   exige(s.subarray(0,C.octetsDe(v.tete)).equals(Buffer.from(v.tete,'base64')),'tête différente',v.fichier);
   for(const m of d.m){
    const x=s.subarray(m.a,m.b);exige(sha(x).slice(0,32)===m.cle,'morceau abîmé',v.fichier,m.i);
    exige(x.readUInt32BE(0)===0x1f43b675&&x.readUInt16BE(8)===0xe784&&x.readUInt32BE(10)===m.debut,'morceau mal coupé',v.fichier,m.i)
   }
   octets+=s.length;morceaux+=d.m.length
  }
 }
 const trop=depots.flatMap(d=>['qasaid','voix'].flatMap(x=>fs.existsSync(path.join(la(d),x))?fs.readdirSync(path.join(la(d),x)).map(n=>`${d}/${x}/${n}`):[])).filter(f=>!connus.has(f));
 exige(!trop.length,'fichiers que rien n’annonce :',trop.join(', '));
 return{qasaid:cat.l.length,voix:cat.l.reduce((n,q)=>n+q.voix.length,0),morceaux,octets,ailleurs}
}
module.exports=controler;
if(require.main===module){const r=controler(process.argv[2]);console.log(`Dépôt contrôlé : ${r.qasaid} qaṣîda(s), ${r.voix} voix, ${r.morceaux} morceaux, ${(r.octets/1e6).toFixed(2)} Mo${r.ailleurs?` ; ${r.ailleurs} voix non contrôlées, leur dépôt n’est pas à côté`:''}`)}
