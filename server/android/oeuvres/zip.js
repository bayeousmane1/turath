const OeuvresZip=(()=>{
const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i});
async function crc(b){
 let n=-1;for await(const bloc of b.stream())for(const v of bloc)n=table[(n^v)&255]^(n>>>8);return ~n
}
async function ecrire(f,M){
 const fichiers=[['oeuvre.json',new Blob([JSON.stringify(f)])]],corps=[],index=[];
 for(const p of f.pistes){const b=await M.son(p);if(b)fichiers.push([p.id+'.audio',b])}
 let pos=0;
 for(const [nom,b] of fichiers){
 const a=new Uint8Array(30),d=new DataView(a.buffer);
 d.setUint32(0,0x04034b50,true);a[4]=20;d.setUint32(14,await crc(b),true);
 for(const i of [18,22])d.setUint32(i,b.size,true);
 a[26]=nom.length;corps.push(a,nom,b);
 const c=new Uint8Array(46);c.set([80,75,1,2,20,0]);c.set(a.slice(4),6);
 new DataView(c.buffer).setUint32(42,pos,true);index.push(c,nom);pos+=30+nom.length+b.size
 }
 const fin=new Uint8Array(22),d=new DataView(fin.buffer);fin.set([80,75,5,6]);fin[8]=fin[10]=fichiers.length;
 d.setUint32(12,new Blob(index).size,true);d.setUint32(16,pos,true);return new Blob([...corps,...index,fin])
}
/* L'œuvre d'un fichier, et ses enregistrements, dont l'empreinte est vérifiée : {f, sons : [[piste, fichier]]}. Rien n'est gardé ici. */
async function lire(b,C){
 if(await b.slice(0,2).text()!=='PK'){C.exige(b.size<=8e6);return {f:C.verifier(JSON.parse(await b.text())),sons:[]}}
 const l=await MushafLivret.zip(b),j=l.find(o=>o.nom==='oeuvre.json');
 C.exige(l.length<=17&&j&&j.taille<=8e6&&new Set(l.map(o=>o.nom)).size===l.length&&l.every(o=>!o.mode&&o.plein===o.taille));
 const f=C.verifier(JSON.parse(await (await MushafLivret.extraire(b,j)).text()));
 const sons=[];
 for(const o of l)if(o!==j){
 const p=f.pistes.find(p=>p.id+'.audio'===o.nom);C.exige(p&&o.taille===p.octets);
 sons.push([p,await C.controler(p,await MushafLivret.extraire(b,o))])
 }
 return {f,sons}
}
return {lire,ecrire}
})();
