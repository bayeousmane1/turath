const test=require('node:test'),a=require('node:assert/strict'),C=require('./coeur.js'),T=require('./tranches.js');
const projet=()=>{const p=C.neuf('Le jardin au matin');p.audio={id:'abcdef12',nom:'jardin.wav',type:'audio/wav',octets:9};p.duree=120000;p.feuilles=[{id:'feuille01',nom:'jardin.pdf',type:'application/pdf',octets:5,pages:6,forme:[3,4]}];p.pages=6;return p};

test('passages gardés : sans coupe, une coupe, plusieurs',()=>{
 a.deepEqual(C.segments(10000,0,null,[]),[[0,10000]]);
 a.deepEqual(C.segments(10000,0,10000,[[2000,3000]]),[[0,2000],[3000,10000]]);
 a.deepEqual(C.segments(10000,500,9000,[[6000,7000],[2000,3000]]),[[500,2000],[3000,6000],[7000,9000]]);
});
test('coupes qui se chevauchent, se touchent ou débordent',()=>{
 a.deepEqual(C.segments(10000,0,null,[[2000,4000],[3000,5000],[5000,5500]]),[[0,2000],[5500,10000]]);
 a.deepEqual(C.segments(10000,1000,8000,[[-500,1500],[7500,99999]]),[[1500,7500]]);
 a.deepEqual(C.coupes(10000,[[4000,3000],[1000,1020],['x',2]]),[]);
});
test('cas limites : tout coupé, durée nulle, rognage inversé, miettes écartées',()=>{
 a.deepEqual(C.segments(10000,0,null,[[0,10000]]),[]);
 a.deepEqual(C.segments(0,0,null,[]),[]);
 a.deepEqual(C.segments(10000,8000,2000,[]),[]);
 a.deepEqual(C.segments(10000,0,null,[[30,5000],[5020,9000]]),[[9000,10000]]);
 a.equal(C.longueur(C.segments(10000,0,null,[[2000,3000],[2500,4000]])),8000);
});
test('lecture qui saute les coupes et temps du montage',()=>{
 const s=C.segments(10000,1000,9000,[[3000,5000]]);
 a.deepEqual([0,1000,2999,3000,4999,5000,8999,9000,12000].map(t=>C.suite(s,t)),[1000,1000,2999,5000,5000,5000,8999,null,null]);
 a.deepEqual([1000,2000,4000,5000,9000].map(t=>C.versMontage(s,t)),[0,1000,2000,2000,6000]);
 a.deepEqual([0,1999,2000,5999,7000].map(m=>C.versSource(s,m)),[1000,2999,5000,8999,9000]);
 for(let m=0;m<6000;m+=137)a.equal(C.versMontage(s,C.versSource(s,m)),m);
});
test('annuler et rétablir',()=>{
 const h=C.historique({coupes:[]});
 a.deepEqual(h.peut(),{annuler:false,retablir:false});a.equal(h.annuler(),null);
 a.equal(h.poser({coupes:[[1,2]]}),true);a.equal(h.poser({coupes:[[1,2]]}),false);h.poser({coupes:[[1,2],[3,4]]});
 a.deepEqual(h.annuler(),{coupes:[[1,2]]});a.deepEqual(h.annuler(),{coupes:[]});a.equal(h.annuler(),null);
 a.deepEqual(h.retablir(),{coupes:[[1,2]]});h.poser({coupes:[[9,10]]});
 a.equal(h.retablir(),null);a.deepEqual(h.etat(),{coupes:[[9,10]]});a.deepEqual(h.annuler(),{coupes:[[1,2]]});
 const court=C.historique(0,3);for(let i=1;i<=9;i++)court.poser(i);
 a.deepEqual([court.annuler(),court.annuler(),court.annuler(),court.annuler()],[8,7,6,null]);
 const e=h.etat();e.coupes.push('x');a.deepEqual(h.etat(),{coupes:[[1,2]]});
});
test('zones : page liée, recherche par instant, noms sans doublon',()=>{
 const p=projet();
 const intro=C.poserZone(p,{nom:'Intro',a:0,b:30000,page:1}),refrain=C.poserZone(p,{nom:'Refrain',a:72000,b:108000,page:2,ligne:.4});
 const dedans=C.poserZone(p,{nom:'refrain',a:80000,b:90000,page:99});
 a.equal(dedans.nom,'refrain 2');a.equal(dedans.page,6);
 a.deepEqual(p.zones.map(z=>z.nom),['Intro','Refrain','refrain 2']);
 a.equal(C.zoneA(p.zones,10)?.id,intro.id);a.equal(C.zoneA(p.zones,75000)?.id,refrain.id);a.equal(C.zoneA(p.zones,85000)?.id,dedans.id);
 a.equal(C.zoneA(p.zones,50000),null);a.equal(C.zoneA(p.zones,108000),null);
 a.throws(()=>C.poserZone(p,{nom:'x',a:10,b:100}),/trop court/);
 const meme=C.poserZone(p,{id:refrain.id,nom:'Refrain',a:70000,b:108000,page:3});
 a.equal(meme.id,refrain.id);a.equal(p.zones.length,3);a.equal(C.zone(p,refrain.id).page,3);
 const sansPdf=C.neuf('x');sansPdf.duree=5000;a.equal(C.poserZone(sansPdf,{nom:'a',a:0,b:2000,page:4}).page,0);
});
test('essais numérotés par zone, retours et états',()=>{
 const p=projet(),z=C.poserZone(p,{nom:'Refrain',a:72000,b:108000,page:2}),y=C.poserZone(p,{nom:'Intro',a:0,b:20000,page:1});
 const f=i=>({id:'essai00'+i,nom:'e.webm',type:'audio/webm',octets:1});
 a.deepEqual([C.essai(p,z.id,f(1),36000),C.essai(p,z.id,f(2),35000),C.essai(p,y.id,f(3),9000)].map(v=>v.n),[1,2,1]);
 a.equal(C.dernierEssai(p,z.id).n,2);a.equal(C.dernierEssai(p,'').zone,y.id);
 const r=C.retour(p,f(4),{de:'Djeuwrign Modou',zone:z.id,note:'Attendre le chœur',duree:42000}),r2=C.retour(p,f(5),{zone:y.id,duree:28000});
 a.equal(r.page,2);a.equal(r.etat,'a-retravailler');a.equal(r2.de,'Djeuwrign');
 a.deepEqual(['a-retravailler','en-cours','maitrise'].map(C.etatSuivant),['en-cours','maitrise','a-retravailler']);
 a.equal(C.attente(p),2);r2.etat='maitrise';a.equal(C.attente(p),1);
 a.equal(C.retourDe(p,z.id).id,r.id);a.equal(C.retourDe(p,''),null);
 C.oterZone(p,z.id);a.equal(p.essais[1].zone,'');a.equal(r.zone,'');a.equal(p.zones.length,1);
});
test('légende de l’envoi',()=>{
 const p=projet();p.kourel='Kourel du quartier';const z=C.poserZone(p,{nom:'Refrain',a:72000,b:108000,page:2});
 const v=C.essai(p,z.id,{id:'essai001',nom:'e',type:'audio/webm',octets:1},36000);
 a.equal(C.legende(p,v),'Répétition · Le jardin au matin (Kourel du quartier)\nPassage : Refrain (01:12 – 01:48) · page 2\nEssai n° 1 · 36 s\nEnvoyé depuis TURÂTH');
 a.equal(C.legende(p,null).split('\n').length,2);
 a.equal(C.mmss(108000),'01:48');a.equal(C.duree(252000),'4 min 12');a.equal(C.resume(p),'6 pages · 2 min · 1 zone');
});
test('silences proposés et zones proposées',()=>{
 const n=[...Array(100).fill(200),...Array(100).fill(2),...Array(50).fill(180),...Array(20).fill(1),...Array(230).fill(150)];
 const s=C.silences(n,20);
 a.deepEqual(s,[[2140,3860]]);
 a.deepEqual(C.silences(n,20,{min:300}),[[2140,3860],[5140,5260]]);
 a.deepEqual(C.zonesProposees(10000,[[4200,6000]],1000),[[0,4200],[6000,10000]]);
 a.deepEqual(C.silences([],20),[]);
});
test('onde, extrait, montage avec fondu et fichier WAV',()=>{
 const c=Float32Array.from({length:8000},(_,i)=>i<4000?.5:-1);
 const o=C.niveaux(c,8);a.deepEqual([...o],[128,128,128,128,255,255,255,255]);
 a.deepEqual([...C.lire64(C.ecrire64(o))],[...o]);a.equal(C.lire64('%%').length,0);
 a.deepEqual([...C.extrait(o,8000,3000,5000,2)],[128,255]);
 const [m]=C.monter([c],8000,[[0,250],[750,1000]]);
 a.equal(m.length,4000);a.equal(m[0],0);a.equal(m[1000],.5);a.ok(m[1999]===0&&m[2000]===0);a.equal(m[3000],-1);
 const w=C.wav([m,m],8000),d=new DataView(w.buffer);
 a.equal(w.length,44+4000*4);a.equal(String.fromCharCode(...w.subarray(0,4)),'RIFF');a.equal(d.getUint16(22,true),2);a.equal(d.getUint32(24,true),8000);
 a.equal(d.getInt16(44+1000*4,true),16383);a.equal(d.getInt16(44+3000*4,true),-32768);
});
test('paquet de projet : aller-retour, altération et intrus refusés',()=>{
 const enc=new TextEncoder(),parts=C.zipper([['projet.json',enc.encode('{"a":1}')],['abcdef12.bin',Uint8Array.from([1,2,3,250])]]);
 const o=Uint8Array.from(Buffer.concat(parts)),r=C.dezipper(o);
 a.equal(new TextDecoder().decode(r.get('projet.json')),'{"a":1}');a.deepEqual([...r.get('abcdef12.bin')],[1,2,3,250]);
 const k=o.slice();k[30+'projet.json'.length+2]^=1;a.throws(()=>C.dezipper(k),/abîmé/);
 a.throws(()=>C.dezipper(Uint8Array.from([1,2,3])),/pas un projet/);
 a.throws(()=>C.zipper([['../x',new Uint8Array(1)]]),/refusé/);
});
test('un projet venu d’ailleurs est nettoyé',()=>{
 const p=projet(),z=C.poserZone(p,{nom:'Refrain',a:72000,b:108000,page:2});
 C.essai(p,z.id,{id:'essai001',nom:'e',type:'audio/webm',octets:1},36000);
 const sale=JSON.parse(JSON.stringify(p));
 Object.assign(sale,{titre:'<img src=x onerror=1>'+'a'.repeat(300),coupes:[[5000,9000],[8000,12000],[1,2]],vitesse:7,page:44,fin:999999999,intrus:{a:1},zoneActive:'nimporte'});
 sale.zones.push({id:'../../x',nom:'pirate',a:0,b:9000});sale.retours=[{id:'retour01',zone:'inconnue',etat:'gagné',fichier:{id:'fichier01',nom:'v.opus',type:'text/html',octets:3}},{id:'x'}];
 const q=C.verifier(sale);
 a.equal(q.titre.length,90);a.deepEqual(q.coupes,[[5000,12000]]);a.equal(q.vitesse,1);a.equal(q.page,6);a.equal(q.fin,120000);a.equal(q.intrus,undefined);
 a.equal(q.zones.length,1);a.equal(q.zoneActive,'');a.equal(q.essais.length,1);
 a.deepEqual(q.retours.map(r=>[r.zone,r.etat,r.fichier.type]),[['','a-retravailler','']]);
 a.equal(C.fichiers(q).length,4);
 a.throws(()=>C.verifier({schema:'autre'}),/pas lisible/);a.throws(()=>C.verifier(null),/pas lisible/);
 a.equal(C.fichierNom('Le jardin : au matin !'),'le-jardin-au-matin');
});

test('onde agrandie : crans, cadrage du passage, graduations lisibles', ()=>{
 a.equal(C.zoomMax(2504000),313);a.equal(C.zoomMax(20000),3);a.equal(C.zoomMax(3000),1);a.equal(C.zoomMax(9e9),400);
 a.deepEqual([1,2,4,8].map(z=>C.cran(z,1,2504000)),[2,4,8,16]);a.equal(C.cran(256,1,2504000),313);a.equal(C.cran(313,1,2504000),313);
 a.deepEqual([313,8,2,1.400,1].map(z=>C.cran(z,-1,2504000)),[156.500,4,1,1,1]);
 // Un passage de 8 s dans 41 min 44 : il remplit l'écran, centré, sans sortir de l'enregistrement.
 const c=C.cadrer(2504000,87000,95000);a.ok(Math.abs(2504000/c.zoom-10400)<1);a.ok(Math.abs(c.debut+5200-91000)<1);
 a.deepEqual(C.cadrer(2504000,0,2504000),{zoom:1,debut:0});
 a.equal(C.cadrer(2504000,0,4000).debut,0);a.equal(C.cadrer(60000,59000,60000).zoom,8);
 const f=C.cadrer(60000,59000,60000);a.ok(Math.abs(f.debut+60000/f.zoom-60000)<1e-6);
 // Graduations : au moins 76 px entre deux, sur des pas ronds.
 a.equal(C.graduation(8000,800),1000);a.equal(C.graduation(2504000,800),300000);a.equal(C.graduation(60000,360),15000);a.equal(C.graduation(900,800),100);a.equal(C.graduation(9e9,800),600000);
 a.equal(C.crete(Uint8Array.from([1,9,3,7]),4000,1000,3000),9);a.equal(C.crete(Uint8Array.from([1,9,3,7]),4000,3900,3950),7);a.equal(C.crete(new Uint8Array(0),4000,0,1),0);a.equal(C.crete(Uint8Array.from([5]),1000,-50,2000),5);
 a.equal(C.fin10(87449),'01:27,4');a.equal(C.fin10(87450),'01:27,5');a.equal(C.fin10(59960),'01:00,0');a.equal(C.fin10(-5),'00:00,0');
});

test('A et B posés au curseur', ()=>{
 const p={duree:120000,a:10000,b:30000};
 a.deepEqual(C.poserIci(p,'a',15400.600),{a:15401,b:30000});
 a.deepEqual(C.poserIci(p,'b',42000),{a:10000,b:42000});
 a.deepEqual(C.poserIci(p,'b',10100),{e:'ordre'});a.deepEqual(C.poserIci(p,'b',4000),{e:'ordre'});a.deepEqual(C.poserIci(p,'b',10300),{a:10000,b:10300});
 // A posé après B : le passage repart de là, avec la même longueur, sans dépasser la fin.
 a.deepEqual(C.poserIci(p,'a',50000),{a:50000,b:70000});a.deepEqual(C.poserIci(p,'a',110000),{a:110000,b:120000});a.deepEqual(C.poserIci(p,'a',119900),{a:119700,b:120000});
 a.deepEqual(C.poserIci(p,'a',-5),{a:0,b:30000});a.deepEqual(C.poserIci(p,'b',9e9),{a:10000,b:120000});
 a.deepEqual(C.poserIci(p,'a',29700),{a:29700,b:30000});
});

test('la ligne suit la voix entre les passages liés à une page', ()=>{
 const z=[{id:'c',a:60000,b:80000,page:2,ligne:.200},{id:'a',a:0,b:20000,page:1,ligne:.200},{id:'b',a:20000,b:60000,page:1,ligne:.600},{id:'x',a:30000,b:35000,page:0}];
 a.equal(C.suivreVoix(z,-1),null);a.equal(C.suivreVoix([],5000),null);a.equal(C.suivreVoix([{a:0,b:9,page:0}],5),null);
 a.deepEqual(C.suivreVoix(z,0),{page:1,ligne:.200});
 const m=C.suivreVoix(z,10000);a.equal(m.page,1);a.ok(Math.abs(m.ligne-.400)<1e-9);
 // De la page 1 (ligne 0,6) à la page 2 (ligne 0,2) : la ligne franchit le bas de la page.
 const q=C.suivreVoix(z,40000);a.equal(q.page,1);a.ok(Math.abs(q.ligne-.900)<1e-9);
 const r=C.suivreVoix(z,55000);a.equal(r.page,2);a.ok(Math.abs(r.ligne-.125)<1e-9);
 a.deepEqual(C.suivreVoix(z,999999),{page:2,ligne:.200});
 // Un passage suivant plus haut dans le texte, ou après un très long silence : la ligne attend.
 a.deepEqual(C.suivreVoix([{a:0,b:5,page:3,ligne:.500},{a:10000,b:20000,page:1,ligne:.100}],5000),{page:3,ligne:.500});
 a.deepEqual(C.suivreVoix([{a:0,b:5,page:1,ligne:.500},{a:700000,b:800000,page:2,ligne:.100}],350000),{page:1,ligne:.500});
 a.deepEqual(C.suivreVoix([{a:0,b:5,page:2}],3,.450),{page:2,ligne:.450});
 const n=C.neuf('x');a.equal(n.vue,0);a.equal(C.verifier({...n,pages:0,vue:7}).vue,0);
});

// ---- Un long enregistrement, lu tranche par tranche. Les sons sont fabriqués ici, bloc par bloc : seule leur charpente compte.
const joindre=(...l)=>Uint8Array.from(l.flatMap(x=>[...x])),lettres=t=>[...t].map(c=>c.charCodeAt(0));
const blocMp3=k=>joindre([255,251,0x90,0x64],Array(413).fill(k%200)); // 128 kbit/s, 44,1 kHz : 417 octets, 1 152 échantillons
const blocAac=k=>joindre([255,241,0x50,0x80,(100>>3)&255,((100&7)<<5)|31,252],Array(93).fill(k%200)); // 44,1 kHz, 100 octets, 1 024 échantillons
const vrac=(n,f)=>joindre(...Array.from({length:n},(_,k)=>f(k)));
/** Les tranches couvrent tout, dans l'ordre, sans trou ni redite, et chacune décode un peu plus que ce qu'elle donne. */
function couvre(s,taux,secondes){
 const l=T.tranches(s,taux,secondes),fin=Math.round(s.duree/1000*taux);
 a.equal(l[0].de,0);a.ok(Math.abs(l.at(-1).a-fin)<=1,`${l.at(-1).a} / ${fin}`);
 l.forEach((x,i)=>{a.ok(x.a>x.de&&x.d<=x.de&&x.f>=x.a);if(i){a.equal(x.de,l[i-1].a);a.ok(x.d<x.de,'un peu d’élan avant chaque raccord')}});
 return l
}
test('MP3 : étiquette, fiche de tête et octets abîmés ne trompent pas le découpage',()=>{
 const sec=1152/44100*1000,nu=T.lire(vrac(9000,blocMp3));
 a.equal(nu.n,9000);a.ok(Math.abs(nu.duree-9000*sec)<1);
 const l=couvre(nu,32000,60);a.equal(l.length,4);
 // Chaque tranche est une suite de blocs entiers.
 a.equal(l[1].octets().length%417,0);a.deepEqual([...l[1].octets().slice(0,4)],[255,251,0x90,0x64]);
 const id3=joindre(lettres('ID3'),[4,0,0,0,0,3,0],Array(384).fill(255));
 const fiche=blocMp3(0);fiche.set(joindre(lettres('Info'),[0,0,0,0],lettres('LAME3.100'),Array(12).fill(0),[0x24,0x00,0x00]),36);
 const s=T.lire(joindre(id3,fiche,vrac(9000,blocMp3)));
 a.equal(s.n,9000,'la fiche ne s’entend pas');a.equal(s.saut,576+529);
 const troue=vrac(9000,blocMp3);troue.fill(7,417*4000,417*4000+300);
 a.ok(Math.abs(T.lire(troue).n-8999)<=1);
});
test('AAC, WAV et vocal WhatsApp se découpent aussi',()=>{
 const x=T.lire(vrac(9000,blocAac));a.equal(x.n,9000);a.ok(Math.abs(x.duree-9000*1024/44.1)<1);couvre(x,8000,60);
 const v=T.lire(C.wav([new Float32Array(16000*200).fill(.25)],16000));
 a.equal(Math.round(v.duree),200000);const lw=couvre(v,8000,60);a.equal(lw.length,4);
 a.deepEqual(lettres('RIFF'),[...lw[2].octets().slice(0,4)]);
 // Une page OGG : en-tête de 27 octets, une table, puis les données ; elle dit l'heure de sa fin.
 const page=(g,corps)=>{const t=[];let n=corps.length;while(n>=255){t.push(255);n-=255}t.push(n);const h=new Uint8Array(27),d=new DataView(h.buffer);h.set(lettres('OggS'));d.setBigInt64(6,BigInt(g),true);d.setUint32(14,77,true);h[26]=t.length;return joindre(h,t,corps)};
 const tete=joindre(lettres('OpusHead'),[1,1],[312&255,312>>8],[128,187,0,0],[0,0],[0]);
 const vocal=joindre(page(0,tete),page(0,lettres('OpusTags')),vrac(400,k=>page(48000*(k+1),Array(300).fill(k%200))));
 const y=T.lire(vocal);a.equal(y.n,400);a.equal(y.saut,312);a.ok(Math.abs(y.duree-(400000-312/48))<1);
 const ly=couvre(y,32000,60);a.deepEqual([...ly[3].octets().slice(28,36)],lettres('OpusHead'),'les pages de tête repartent avec chaque tranche');
});
test('un fichier qui ne se découpe pas est rendu au décodage entier',()=>{
 for(const o of [new Uint8Array(0),new Uint8Array(5000),Uint8Array.from(lettres('OggS')),Uint8Array.from(lettres('RIFF....WAVE')),vrac(20,blocMp3),joindre([0,0,0,24],lettres('ftypM4A '),Array(400).fill(0))])a.equal(T.lire(o),null);
});
test('le montage d’un long son se remplit morceau par morceau, comme d’un seul coup',()=>{
 const taux=8000,son=Float32Array.from({length:taux*30},(_,i)=>Math.sin(i/9)*.5),segs=[[500,7000],[9000,9400],[12000,29000]];
 const entier=C.wav(C.monter([son],taux,segs),taux),m=C.monteur(segs,taux,son.length);
 for(let i=0;i<son.length;i+=7001){const b=Math.min(son.length,i+7001);if(m.utile(i,b))m.poser(son.subarray(i,b),i)}
 a.equal(Buffer.compare(Buffer.from(m.fin()),Buffer.from(entier)),0);
});
test('un niveau par vingtième de seconde, même pour deux heures de son',()=>{
 const n=new Uint8Array(360000).fill(90);for(let i=0;i<n.length;i+=500)n.fill(0,i,i+60);
 a.ok(C.silences(n,20).length>100);
});
test('un paquet de soixante pages et de dizaines de vocaux s’envoie et se relit',()=>{
 const paquet=n=>joindre(...C.zipper(Array.from({length:n},(_,i)=>[`f${i}.bin`,Uint8Array.of(i&255)])));
 a.equal(C.dezipper(paquet(140)).size,140);a.throws(()=>C.dezipper(paquet(301)),/trop de fichiers/);
});
