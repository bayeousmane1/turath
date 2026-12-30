/* Écoute & Trajet : les règles et le lecteur, sans navigateur. Le son est joué par un faux élément audio et une fausse horloge. */
const test=require('node:test'),assert=require('node:assert/strict');
require('../recitants/voix-essai.cjs');
const C=require('./coeur.js'),M=require('./moteur.js');

// Le nombre de versets de chaque sourate, tel que le mushaf les compte (6 236 en tout).
const COMPTES=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const H='https://verses.quran.foundation/',W='https://everyayah.com/data/warsh/';

test('les comptes de l’essai sont ceux du mushaf',()=>{
 assert.equal(COMPTES.length,114);
 assert.equal(COMPTES.reduce((a,b)=>a+b),6236);
});

test('une piste est remise au propre, ou refusée',()=>{
 assert.deepEqual(C.piste({t:'s',s:36},COMPTES),{t:'s',s:36,de:1,a:83});
 assert.deepEqual(C.piste({t:'s',s:2,de:1,a:141,autre:1},COMPTES),{t:'s',s:2,de:1,a:141});
 assert.deepEqual(C.piste({t:'s',s:2,de:300,a:2},COMPTES),{t:'s',s:2,de:1,a:2},'une borne folle est remplacée, l’autre gardée');
 assert.deepEqual(C.piste({t:'s',s:2,de:10,a:5},COMPTES),{t:'s',s:2,de:10,a:286});
 assert.deepEqual(C.piste({t:'o',id:'abc-12',p:'voix-1'},COMPTES),{t:'o',id:'abc-12',p:'voix-1'});
 assert.deepEqual(C.piste({t:'l',id:'k9x2ab77'},COMPTES),{t:'l',id:'k9x2ab77'});
 for(const x of [null,1,'s',{},{t:'s'},{t:'s',s:0},{t:'s',s:115},{t:'s',s:'2'},{t:'o',id:'a'},{t:'o',id:'a b',p:'x'},{t:'o',id:'../x',p:'x'},{t:'l',id:''},{t:'l',id:'x'.repeat(81)},{t:'z',id:'a'}])
  assert.equal(C.piste(x,COMPTES),null,JSON.stringify(x));
 assert.equal(C.cle({t:'s',s:2,de:1,a:141}),'s:2:1-141');
 assert.equal(C.cle({t:'o',id:'a',p:'b'}),'o:a:b');
 assert.ok(C.entiere({t:'s',s:36,de:1,a:83},COMPTES)&&!C.entiere({t:'s',s:36,de:2,a:83},COMPTES));
});

test('la basmala ouvre une sourate prise à son début, sauf la Fâtiha et at-Tawba',()=>{
 const dit=x=>C.suite(x).map(v=>(v.b?'b':'')+v.s+':'+v.a).join(' ');
 assert.equal(dit({t:'s',s:112,de:1,a:4}),'b1:1 112:1 112:2 112:3 112:4');
 assert.equal(dit({t:'s',s:1,de:1,a:7}),'1:1 1:2 1:3 1:4 1:5 1:6 1:7','la basmala est le premier verset de la Fâtiha');
 assert.equal(dit({t:'s',s:9,de:1,a:2}),'9:1 9:2','at-Tawba n’en porte pas');
 assert.equal(dit({t:'s',s:2,de:255,a:257}),'2:255 2:256 2:257','un passage pris en cours de sourate commence à son verset');
 assert.deepEqual(C.suite({t:'o',id:'a',p:'b'}),[]);
});

test('des versets qui se suivent deviennent une piste par sourate traversée',()=>{
 assert.deepEqual(C.passages(1,148,COMPTES),[{t:'s',s:1,de:1,a:7},{t:'s',s:2,de:1,a:141}],'le premier juz');
 const dernier=C.passages(5673,6236,COMPTES);
 assert.equal(dernier.length,37);
 assert.deepEqual(dernier[0],{t:'s',s:78,de:1,a:40});
 assert.deepEqual(dernier.at(-1),{t:'s',s:114,de:1,a:6});
 assert.deepEqual(C.passages(8,8,COMPTES),[{t:'s',s:2,de:1,a:1}]);
 const tout=C.passages(1,6236,COMPTES);
 assert.equal(tout.length,114);
 assert.ok(tout.every(x=>C.entiere(x,COMPTES)));
 assert.equal(C.mesure(tout).versets,6236);
});

test('la mémoire ne garde que ce qui est sain',()=>{
 const m=C.memoire({file:[{t:'s',s:36},{t:'x'},{t:'o',id:'a',p:'b'}],i:1,ou:{k:'o:a:b',n:0,ms:42000},voix:'w-dosary',repete:'file',veille:false,
  listes:[{nom:'  Trajet\u202e du   matin ',file:[{t:'s',s:67}]},{nom:'Trajet du matin',file:[{t:'s',s:1}]},{nom:'',file:[{t:'s',s:1}]},{nom:'Vide',file:[]}]},COMPTES);
 assert.deepEqual(m.file,[{t:'s',s:36,de:1,a:83},{t:'o',id:'a',p:'b'}]);
 assert.equal(m.i,1);assert.deepEqual(m.ou,{k:'o:a:b',n:0,ms:42000});
 assert.equal(m.voix,'w-dosary');assert.equal(m.repete,'file');assert.equal(m.veille,false);assert.deepEqual(m.vue,{t:1,ph:true,fr:true,c:'e'});
 assert.deepEqual(C.memoire({vue:{t:3,ph:false,fr:'x',c:'l'}},COMPTES).vue,{t:3,ph:false,fr:true,c:'l'});assert.equal(C.memoire({vue:{c:'autre'}},COMPTES).vue.c,'e');assert.equal(C.memoire({vue:{t:9}},COMPTES).vue.t,1);
 assert.deepEqual(m.listes,[{nom:'Trajet du matin',file:[{t:'s',s:67,de:1,a:30}]}]);
 const n=C.memoire({file:[{t:'s',s:36}],i:7,ou:{k:'s:2:1-286',n:3,ms:0},voix:'constructor',repete:'toujours'},COMPTES);
 assert.equal(n.i,0);assert.equal(n.ou,null,'un repère d’une autre piste est oublié');assert.equal(n.voix,'minshawi');assert.equal(n.repete,'non');assert.equal(n.veille,true);
 for(const x of [null,undefined,3,'x',[]])assert.deepEqual(C.memoire(x,COMPTES),C.vide());
 const longue=C.memoire({file:Array.from({length:400},()=>({t:'s',s:1}))},COMPTES);
 assert.equal(longue.file.length,C.MAX);
});

test('ajouter, retirer et déplacer gardent la piste en cours',()=>{
 const p=s=>({t:'s',s,de:1,a:COMPTES[s-1]});
 let m={...C.vide(),file:[p(1),p(2),p(3)],i:1,ou:{k:'s:2:1-286',n:4,ms:0}};
 let r=C.ajouter(m,[p(36),p(67)]);
 assert.deepEqual(r.m.file.map(x=>x.s),[1,2,3,36,67]);assert.equal(r.rang,3);assert.equal(r.pris,2);
 r=C.ajouter(m,[p(36)],'apres');
 assert.deepEqual(r.m.file.map(x=>x.s),[1,2,36,3]);assert.equal(r.rang,2);assert.equal(r.m.i,1);
 assert.equal(C.ajouter(C.vide(),[p(5)],'apres').rang,0,'dans une file vide, « après » veut dire au début');
 const pleine={...C.vide(),file:Array.from({length:C.MAX-1},()=>p(1))};
 assert.equal(C.ajouter(pleine,[p(2),p(3)]).pris,1);
 assert.deepEqual(C.ajouter({...pleine,file:[...pleine.file,p(1)]},[p(2)]),{m:{...pleine,file:[...pleine.file,p(1)]},rang:-1,pris:0});
 assert.equal(C.oter(m,0).i,0,'retirer avant : la piste en cours recule d’un rang');
 assert.deepEqual(C.oter(m,0).ou,m.ou);
 assert.equal(C.oter(m,2).i,1);
 const sans=C.oter(m,1);
 assert.equal(sans.i,1);assert.equal(sans.ou,null,'retirer la piste en cours oublie son repère');assert.deepEqual(sans.file.map(x=>x.s),[1,3]);
 assert.equal(C.oter({...m,i:2},2).i,1);
 assert.equal(C.oter({...C.vide(),file:[p(1)]},0).i,0);
 assert.equal(C.oter(m,9),m);
 assert.equal(C.deplacer(m,1,-1).i,0);assert.equal(C.deplacer(m,0,1).i,0);assert.equal(C.deplacer(m,2,-1).i,2);
 assert.deepEqual(C.deplacer(m,2,-1).file.map(x=>x.s),[1,3,2]);
 assert.equal(C.deplacer(m,0,-1),m);assert.equal(C.deplacer(m,2,1),m);
 assert.deepEqual(C.vider(m).file,[]);assert.equal(C.vider(m).ou,null);
});

test('ce qui vient après dépend de la répétition choisie',()=>{
 const m=(i,repete,n=3)=>({...C.vide(),file:Array.from({length:n},(_,k)=>({t:'s',s:k+1,de:1,a:COMPTES[k]})),i,repete});
 assert.equal(C.apres(m(0,'non')),1);assert.equal(C.apres(m(2,'non')),-1);
 assert.equal(C.apres(m(2,'file')),0);assert.equal(C.apres(m(1,'piste')),1);
 assert.equal(C.apres(C.vide()),-1);
 assert.equal(C.suivante(m(1,'piste')),2,'le bouton suivant ne redit pas la piste');
 assert.equal(C.suivante(m(2,'non')),-1);assert.equal(C.suivante(m(2,'file')),0);assert.equal(C.suivante(m(0,'file',1)),-1);
 assert.equal(C.precedente(m(1,'non'),true),1,'d’abord le début de la piste');
 assert.equal(C.precedente(m(1,'non'),false),0);assert.equal(C.precedente(m(0,'non'),false),0);assert.equal(C.precedente(m(0,'file'),false),2);
});

test('les listes gardées',()=>{
 const p=s=>({t:'s',s,de:1,a:COMPTES[s-1]});
 let m={...C.vide(),file:[p(36),p(67)]};
 m=C.garder(m,'  Soir ');
 assert.deepEqual(m.listes.map(l=>l.nom),['Soir']);
 m=C.garder({...m,file:[p(18)]},'Vendredi');
 m=C.garder({...m,file:[p(55)]},'Soir');
 assert.deepEqual(m.listes.map(l=>[l.nom,l.file[0].s]),[['Soir',55],['Vendredi',18]],'un nom repris remplace la liste');
 assert.equal(C.garder(m,''),null);assert.equal(C.garder(C.vide(),'x'),null);
 let plein=m;for(let k=0;k<20;k++)plein=C.garder(plein,'Liste '+k)||plein;
 assert.equal(plein.listes.length,C.LISTES);
 assert.equal(C.garder(plein,'Une de trop'),null);
 assert.ok(C.garder(plein,'Soir'),'remplacer reste possible quand tout est plein');
 const r=C.rouvrir({...m,i:1,ou:{k:'x',n:1,ms:0}},1);
 assert.deepEqual(r.file,[p(18)]);assert.equal(r.i,0);assert.equal(r.ou,null);
 assert.equal(C.rouvrir(m,9),m);
 assert.deepEqual(C.oublier(m,0).listes.map(l=>l.nom),['Vendredi']);
 const recu={file:[{t:'s',s:1}],listes:[{nom:'Soir',file:[{t:'s',s:2}]},{nom:'Route',file:[{t:'s',s:3}]}]};
 const u=C.reunir(m,recu,COMPTES);
 assert.deepEqual(u.listes.map(l=>[l.nom,l.file[0].s]),[['Soir',55],['Vendredi',18],['Route',3]],'la liste d’ici garde son nom');
 assert.deepEqual(u.file,m.file,'la file d’ici reste');
 assert.deepEqual(C.reunir(C.vide(),recu,COMPTES).file,[{t:'s',s:1,de:1,a:7}]);
});

test('le volume baisse pendant la dernière minute seulement',()=>{
 const fin=1e6;
 assert.equal(C.volume(fin-600000,fin),1);assert.equal(C.volume(fin-60000,fin),1);
 assert.equal(C.volume(fin-30000,fin),.25);assert.equal(C.volume(fin,fin),0);assert.equal(C.volume(fin+5000,fin),0);
 assert.equal(C.volume(123,0),1,'sans minuterie, plein volume');
 let avant=1;for(let t=fin-60000;t<=fin;t+=1000){const v=C.volume(t,fin);assert.ok(v<=avant&&v>=0);avant=v}
 assert.equal(C.reste(29.2*60000),'30 min');assert.equal(C.reste(59000),'moins d’une minute');assert.equal(C.reste(0),'');
 assert.equal(C.mn(0),'0:00');assert.equal(C.mn(754000),'12:34');
});

/* ---- Le lecteur ---- */
class FauxAudio{
 constructor(){this.l={};this.src='';this.currentTime=0;this.duration=NaN;this.paused=true;this.ended=false;this._v=1;this.fixe=false;this.poses=[];this.refus=null}
 get volume(){return this._v}set volume(v){if(!this.fixe)this._v=v}
 addEventListener(n,f){(this.l[n]??=[]).push(f)}removeEventListener(n,f){this.l[n]=(this.l[n]||[]).filter(g=>g!==f)}
 dit(n){for(const f of this.l[n]||[])f({type:n})}
 play(){if(this.refus){const e=Error('non');e.name=this.refus;return Promise.reject(e)}this.paused=false;this.ended=false;this.poses.push(this.src);return Promise.resolve()}
 pause(){this.paused=true}
 load(){}removeAttribute(){this.src=''}
 /* Le son arrive et s'entend ; puis il va à son terme. */
 entendre(duree=8){this.duration=duree;this.dit('loadedmetadata');this.dit('playing')}
 finir(){this.currentTime=this.duration;this.ended=true;this.dit('ended')}
}
function banc(opts={}){
 const audio=new FauxAudio,avance=new FauxAudio,avis=[],gardes=[],dits=[],attente=[],cible=new EventTarget;
 let t=1e9,ligne=true,num=0;
 const sons=opts.sons||{},recus=[];
 cible.addEventListener('turath-son',ev=>recus.push(ev.detail));
 const lecteur=M.creer({audio,avance,son:async p=>sons[C.cle(p)]||null,dire:()=>dits.push(lecteur?.etat()),garder:m=>gardes.push(m),avis:a=>avis.push(a),
  horloge:()=>t,plusTard:(f,ms)=>{const id=++num;attente.push({id,f,a:t+ms});return id},annuler:id=>{const k=attente.findIndex(x=>x.id===id);if(k>=0)attente.splice(k,1)},
  cible,enLigne:()=>ligne,lier:b=>'blob:'+b,delier:u=>{banc.rendus.push(u)},silence:opts.silence});
 /* Fait passer le temps : les minuteurs échus se déclenchent dans l'ordre. */
 const passer=ms=>{const fin=t+ms;for(;;){const x=attente.filter(y=>y.a<=fin).sort((a,b)=>a.a-b.a)[0];if(!x)break;attente.splice(attente.indexOf(x),1);t=x.a;x.f()}t=fin};
 return {audio,avance,avis,gardes,dits,recus,lecteur,cible,passer,ligne:v=>{ligne=v},attente,maintenant:()=>t,avancer:ms=>{t+=ms}};
}
banc.rendus=[];
const file=(...l)=>({...C.vide(),file:l.map(x=>C.piste(x,COMPTES))});
const tic=()=>new Promise(r=>setImmediate(r));

test('une sourate s’entend verset après verset, basmala en tête, puis la piste suivante part seule',async()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:112},{t:'s',s:1,de:6,a:7}));
 assert.equal(b.lecteur.etat(),'pause');
 b.lecteur.jouer(0);
 assert.equal(b.lecteur.etat(),'attente');assert.deepEqual(b.recus,['ecoute'],'les autres lecteurs sont prévenus');
 assert.equal(b.audio.src,H+'Minshawi/Murattal/mp3/001001.mp3');
 assert.equal(b.lecteur.position().verset.b,true);
 b.audio.entendre();
 assert.equal(b.lecteur.etat(),'lecture');
 assert.equal(b.avance.src,H+'Minshawi/Murattal/mp3/112001.mp3','le verset suivant est demandé d’avance');
 for(const v of ['112001','112002','112003','112004']){b.audio.finir();assert.ok(b.audio.src.endsWith(v+'.mp3'),v);b.audio.entendre()}
 assert.equal(b.lecteur.position().n,4);assert.equal(b.lecteur.position().pas,5);
 assert.equal(b.avance.src,H+'Minshawi/Murattal/mp3/001006.mp3','et le premier de la piste suivante');
 b.audio.finir();
 assert.equal(b.lecteur.position().i,1);assert.ok(b.audio.src.endsWith('001006.mp3'),'un passage pris en cours n’a pas de basmala');
 b.audio.entendre();b.audio.finir();b.audio.entendre();b.audio.finir();
 assert.equal(b.lecteur.etat(),'fini');assert.deepEqual(b.avis,['fin']);
 assert.equal(b.lecteur.memoire.i,0);assert.equal(b.lecteur.memoire.ou,null);
 b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('001001.mp3'),'après la fin, on repart du début');
 assert.equal(b.audio.poses.length,8);
});

test('la répétition : la piste, la file, ou rien',()=>{
 const b=banc();
 b.lecteur.charger({...file({t:'s',s:108},{t:'s',s:103}),repete:'piste'});
 b.lecteur.jouer(0);
 for(let k=0;k<4;k++){b.audio.entendre();b.audio.finir()}
 assert.equal(b.lecteur.position().i,0);assert.ok(b.audio.src.endsWith('001001.mp3'),'la même piste repart, basmala comprise');
 b.lecteur.regler({repete:'file'});
 for(let k=0;k<4;k++){b.audio.entendre();b.audio.finir()}
 assert.equal(b.lecteur.position().i,1);
 for(let k=0;k<4;k++){b.audio.entendre();b.audio.finir()}
 assert.equal(b.lecteur.position().i,0,'la file reprend à son début');
 assert.equal(b.lecteur.etat(),'attente');
});

test('pause, reprise, suivant, précédent, et le pas d’un verset',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36},{t:'s',s:67},{t:'s',s:9}));
 b.lecteur.jouer(0);b.audio.entendre();b.audio.finir();b.audio.entendre();b.audio.finir();b.audio.entendre();
 assert.equal(b.lecteur.position().n,2);
 b.lecteur.pause();
 assert.equal(b.lecteur.etat(),'pause');assert.ok(b.audio.paused);
 assert.deepEqual(b.lecteur.memoire.ou,{k:'s:36:1-83',n:2,ms:0});
 const avant=b.audio.poses.length;
 b.lecteur.reprendre();
 assert.equal(b.audio.poses.length,avant+1);assert.ok(b.audio.src.endsWith('036002.mp3'),'le verset en cours reprend, sans être rechargé');
 b.lecteur.precedent();
 assert.equal(b.lecteur.position().n,0,'précédent : d’abord le début de la sourate');
 b.audio.entendre();b.lecteur.precedent();
 assert.equal(b.lecteur.position().i,0,'au début de la première piste, on y reste');
 assert.ok(b.lecteur.suivant());b.audio.entendre();
 assert.equal(b.lecteur.position().i,1);
 b.lecteur.precedent();assert.equal(b.lecteur.position().i,0,'sur la basmala, précédent passe à la piste d’avant');
 b.lecteur.jouer(2);b.audio.entendre();
 assert.ok(b.audio.src.endsWith('009001.mp3'));
 assert.equal(b.lecteur.suivant(),false,'rien après la dernière piste');
 b.lecteur.glisser(1);b.audio.entendre();
 assert.ok(b.audio.src.endsWith('009002.mp3'));
 b.lecteur.glisser(-1);b.lecteur.glisser(-1);
 assert.ok(b.audio.src.endsWith('009001.mp3'),'pas avant le premier verset');
 b.lecteur.pause();b.lecteur.glisser(1);
 assert.equal(b.lecteur.etat(),'pause','en pause, on se place sans lancer le son');
 assert.equal(b.lecteur.position().n,1);
 b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('009002.mp3'));
});

test('les sons gardés sur l’appareil : lecture, reprise au bon endroit, son disparu',async()=>{
 const b=banc({sons:{'o:jardin:voix-a':'A','l:k9x2ab77':'L'}});
 b.lecteur.charger({...file({t:'o',id:'jardin',p:'voix-a'},{t:'o',id:'parti',p:'x'},{t:'l',id:'k9x2ab77'}),ou:{k:'o:jardin:voix-a',n:0,ms:42000}});
 b.lecteur.reprendre();await tic();
 assert.equal(b.audio.src,'blob:A');
 b.audio.entendre(300);
 assert.equal(b.audio.currentTime,42,'on reprend où l’on s’était arrêté');
 assert.equal(b.lecteur.etat(),'lecture');
 b.audio.currentTime=100;b.lecteur.glisser(1);assert.equal(b.audio.currentTime,115);
 b.lecteur.glisser(-1);b.lecteur.glisser(-1);assert.equal(b.audio.currentTime,85);
 b.audio.currentTime=298;b.lecteur.glisser(1);assert.equal(b.audio.currentTime,299,'jamais au-delà de la fin');
 b.avancer(6000);b.audio.dit('timeupdate');
 assert.equal(b.lecteur.memoire.ou.ms,299000,'la place est notée en cours de route');
 b.audio.finir();await tic();await tic();
 assert.deepEqual(b.avis,['absent'],'un son retiré de l’appareil est passé');
 assert.equal(b.audio.src,'blob:L');assert.equal(b.lecteur.position().i,2);
 assert.ok(banc.rendus.includes('blob:A'),'l’ancien son est rendu à la mémoire');
 b.audio.entendre(60);b.audio.finir();
 assert.equal(b.lecteur.etat(),'fini');
});

test('si aucun son n’est là, le lecteur ne tourne pas en rond',async()=>{
 const b=banc();
 b.lecteur.charger({...file({t:'o',id:'a',p:'x'},{t:'o',id:'b',p:'x'}),repete:'file'});
 b.lecteur.jouer(0);
 for(let k=0;k<6;k++)await tic();
 assert.equal(b.lecteur.etat(),'pause');assert.deepEqual(b.avis,['absent','absent']);
});

test('sans réseau, le lecteur attend puis reprend ; trop longtemps, il se met en pause',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);b.audio.entendre();b.audio.finir();
 b.ligne(false);
 b.audio.dit('error');
 assert.equal(b.lecteur.etat(),'attente');
 const tentatives=()=>b.audio.poses.filter(u=>u.endsWith('036001.mp3')).length;
 assert.equal(tentatives(),1);
 b.passer(1500);assert.equal(tentatives(),2);b.audio.dit('error');
 b.passer(2999);assert.equal(tentatives(),2);b.passer(1);assert.equal(tentatives(),3,'les essais s’espacent');
 b.audio.dit('error');
 // Le réseau revient : on n'attend pas la fin du délai.
 b.ligne(true);b.cible.dispatchEvent(new Event('online'));
 assert.equal(tentatives(),4);
 b.audio.entendre();
 assert.equal(b.lecteur.etat(),'lecture');assert.deepEqual(b.avis,[]);
 // Une longue coupure.
 b.audio.finir();b.ligne(false);
 for(let k=0;k<40&&b.lecteur.etat()==='attente';k++){b.audio.dit('error');b.passer(20000)}
 assert.equal(b.lecteur.etat(),'pause');assert.deepEqual(b.avis,['reseau']);
 assert.deepEqual(b.lecteur.memoire.ou,{k:'s:36:1-83',n:2,ms:0},'on reprendra au verset qui manquait');
 b.ligne(true);b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('036002.mp3'));
});

test('un verset introuvable est passé et signalé ; trois de suite arrêtent la lecture',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:2,de:1,a:20}));
 b.lecteur.jouer(0);b.audio.entendre();b.audio.finir();
 // Le réseau répond, mais ce fichier manque : trois essais rapprochés, puis on passe.
 const echec=()=>{b.audio.dit('error');b.passer(3100)};
 echec();echec();b.audio.dit('error');
 assert.deepEqual(b.avis,['verset']);assert.equal(b.lecteur.manque,'2:1');
 assert.ok(b.audio.src.endsWith('002002.mp3'));
 b.audio.entendre();
 assert.equal(b.lecteur.etat(),'lecture');
 b.audio.finir();
 for(let k=0;k<9&&b.lecteur.etat()!=='pause';k++)echec();
 assert.deepEqual(b.avis,['verset','verset','verset','reseau']);
 assert.equal(b.lecteur.etat(),'pause');
});

test('un verset absent de l’enregistrement est passé et dit une fois ; dit avec un autre, il est passé sans un mot',()=>{
 const E='https://everyayah.com/data/',fin=b=>{b.audio.entendre();b.audio.finir()},dit=b=>b.audio.src.replace(E,'');
 // Le verset 1 de la sourate 14 y manque, et chacun des suivants est dans le fichier du précédent.
 let b=banc();b.lecteur.charger({...file({t:'s',s:14}),voix:'essai-ecarts'});b.lecteur.jouer(0);
 assert.equal(dit(b),'essai_ecarts_64kbps/001001.mp3');b.audio.entendre();
 assert.equal(b.avance.src,E+'essai_ecarts_64kbps/014001.mp3','le verset 2 est demandé d’avance');
 b.audio.finir();assert.equal(dit(b),'essai_ecarts_64kbps/014001.mp3');assert.equal(b.lecteur.position().verset.a,2);
 assert.deepEqual(b.avis,['trou']);assert.equal(b.lecteur.manque,'14:1');
 // En revenant en arrière, on va au-delà de lui, et la lecture repart ensuite vers l’avant.
 b.audio.entendre();b.lecteur.glisser(-1);assert.equal(b.lecteur.position().verset.b,true);fin(b);assert.equal(b.lecteur.position().verset.a,2);
 // Douze versets de suite, jusqu’à la fin de la sourate : un seul mot, puis la piste suivante.
 b=banc();b.lecteur.charger({...file({t:'s',s:12,de:98,a:111},{t:'s',s:112}),voix:'w-jazairi'});b.lecteur.jouer(0);fin(b);
 assert.equal(b.lecteur.position().verset.a,99);b.audio.entendre();assert.match(b.avance.src,/\/001001\.mp3$/,'le premier son de la piste suivante est demandé d’avance');
 b.audio.finir();assert.equal(b.lecteur.position().i,1);assert.deepEqual(b.avis,['trou']);
 // Répéter une piste qui n’a rien à faire entendre ne tourne pas en rond ; répéter celle qui a un trou, si.
 b=banc();b.lecteur.charger({...file({t:'s',s:12,de:101,a:104}),voix:'w-jazairi',repete:'piste'});b.lecteur.jouer(0);
 assert.equal(b.lecteur.etat(),'pause');assert.deepEqual(b.avis,['trou']);assert.equal(b.lecteur.manque,'12:101-104');assert.equal(b.audio.poses.length,0);
 b=banc();b.lecteur.charger({...file({t:'s',s:8,de:74,a:75}),voix:'essai-ecarts',repete:'piste'});b.lecteur.jouer(0);
 for(let i=0;i<3;i++){assert.match(b.audio.src,/008074\.mp3$/);fin(b)}
 // Les versets 61 et 62 sont dits d’un trait : après eux vient le 63, sans rien annoncer.
 b=banc();b.lecteur.charger({...file({t:'s',s:18,de:61,a:64}),voix:'essai-ecarts'});b.lecteur.jouer(0);fin(b);
 assert.equal(b.lecteur.position().verset.a,63);assert.match(b.audio.src,/018062\.mp3$/);assert.deepEqual(b.avis,[]);
 // Une sourate que la voix n’a pas : ni basmala ni verset, et on le dit.
 b=banc();b.lecteur.charger({...file({t:'s',s:36},{t:'s',s:112}),voix:'w-baset'});b.lecteur.jouer(0);
 assert.deepEqual(b.avis,['voix']);assert.equal(b.lecteur.position().i,1);
});

test('un chargement muet finit par compter comme un échec',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);
 b.passer(M.FIGE-1);assert.equal(b.audio.poses.length,1);
 b.passer(1);b.passer(1500);
 assert.equal(b.audio.poses.length,2,'le même verset est redemandé');
 b.audio.entendre();b.passer(60000);
 assert.equal(b.audio.poses.length,2,'une fois le son là, plus rien ne le redemande');
});

test('la minuterie baisse le son, arrête, et fait reprendre là où il a commencé à baisser',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);b.audio.entendre();
 b.lecteur.minuterie(15);
 assert.equal(b.lecteur.dodo.minutes,15);
 const verset=()=>{b.audio.finir();b.audio.entendre()};
 b.avancer(14*60000-1000);b.audio.dit('timeupdate');
 assert.equal(b.audio.volume,1);
 verset();verset();                     // on en est au verset 2 quand le son commence à baisser
 b.avancer(31000);b.audio.dit('timeupdate');
 assert.equal(b.audio.volume,.25);
 verset();verset();
 b.avancer(24000);b.audio.dit('timeupdate');assert.equal(b.audio.volume,.01);
 b.avancer(6000);b.audio.dit('timeupdate');
 assert.equal(b.lecteur.etat(),'pause');assert.ok(b.audio.paused);
 assert.equal(b.audio.volume,1,'le volume est rendu pour la prochaine fois');
 assert.deepEqual(b.avis,['sommeil']);assert.equal(b.lecteur.dodo,null);
 assert.deepEqual(b.lecteur.memoire.ou,{k:'s:36:1-83',n:2,ms:0});
 b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('036002.mp3'),'on reprend au verset où le son a commencé à baisser');
});

test('la baisse traverse de courtes sourates : on reprend dans celle où elle a commencé',async()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:108},{t:'s',s:112},{t:'s',s:114}));
 b.lecteur.jouer(0);b.audio.entendre();
 b.lecteur.minuterie(15);
 const verset=()=>{b.audio.finir();b.audio.entendre()};
 verset();verset();                     // 108:2 s'entend quand le son commence à baisser
 b.avancer(14*60000+5000);b.audio.dit('timeupdate');
 assert.ok(b.audio.volume<1);
 verset();verset();                     // fin de la 108, la basmala de la 112
 verset();verset();
 assert.equal(b.lecteur.position().i,1);assert.ok(b.audio.src.endsWith('112002.mp3'));
 b.avancer(56000);b.audio.dit('timeupdate');
 assert.equal(b.lecteur.etat(),'pause');
 assert.equal(b.lecteur.position().i,0,'on revient à la piste où le son a commencé à baisser');
 assert.deepEqual(b.lecteur.memoire.ou,{k:'s:108:1-3',n:2,ms:0});
 b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('108002.mp3'));
 // Pareil depuis un son de l'appareil : on y retourne, au même instant.
 const c=banc({sons:{'o:jardin:voix-a':'A'}});
 c.lecteur.charger(file({t:'o',id:'jardin',p:'voix-a'},{t:'s',s:112}));
 c.lecteur.jouer(0);await tic();c.audio.entendre(600);
 c.lecteur.minuterie(15);
 c.avancer(14*60000+5000);c.audio.currentTime=590;c.audio.dit('timeupdate');
 c.audio.finir();c.audio.entendre();
 assert.equal(c.lecteur.position().i,1);
 c.avancer(56000);c.audio.dit('timeupdate');
 assert.equal(c.lecteur.position().i,0);
 assert.deepEqual(c.lecteur.memoire.ou,{k:'o:jardin:voix-a',n:0,ms:590000});
 c.lecteur.reprendre();await tic();
 assert.equal(c.audio.src,'blob:A');c.audio.entendre(600);
 assert.equal(c.audio.currentTime,590,'et le son reprend à la seconde où il a commencé à baisser');
 // La liste a changé entre-temps : la piste d'avant n'y est plus, on reste où l'on est.
 const d=banc();
 d.lecteur.charger(file({t:'s',s:108},{t:'s',s:112}));
 d.lecteur.jouer(0);d.audio.entendre();
 d.lecteur.minuterie(15);
 d.avancer(14*60000+5000);d.audio.dit('timeupdate');
 for(let k=0;k<4;k++){d.audio.finir();d.audio.entendre()}
 assert.equal(d.lecteur.position().i,1);
 d.lecteur.ajuster(C.oter(d.lecteur.memoire,0));
 d.avancer(56000);d.audio.dit('timeupdate');
 assert.equal(d.lecteur.etat(),'pause');
 assert.deepEqual(d.lecteur.memoire.ou,{k:'s:112:1-4',n:0,ms:0});
});

test('la minuterie s’arrête même si le son est figé, et s’annule',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);b.audio.entendre();
 b.lecteur.minuterie(30);b.lecteur.minuterie(0);
 b.passer(31*60000);
 assert.equal(b.lecteur.etat(),'lecture','annulée, elle n’arrête rien');
 b.lecteur.minuterie(15);
 b.passer(15*60000+300);
 assert.equal(b.lecteur.etat(),'pause','sans aucun signe du lecteur, l’heure suffit');
});

test('« à la fin de la piste » : la piste va à son terme, et la suivante attend',()=>{
 const b=banc({sons:{'o:a:x':'A','o:b:x':'B'}});
 b.lecteur.charger(file({t:'s',s:108},{t:'s',s:103}));
 b.lecteur.jouer(0);b.audio.entendre();
 b.lecteur.minuterie('piste');
 for(let k=0;k<3;k++){b.audio.finir();b.audio.entendre()}
 b.audio.finir();
 assert.equal(b.lecteur.etat(),'pause');assert.deepEqual(b.avis,['sommeil']);
 assert.equal(b.lecteur.position().i,1,'la suivante est prête');assert.equal(b.lecteur.position().n,0);
 b.lecteur.reprendre();
 assert.ok(b.audio.src.endsWith('001001.mp3'));
});

test('sur iPhone le volume ne se règle pas : le son s’arrête à l’heure, sans baisse',()=>{
 const audio=new FauxAudio;audio.fixe=true;
 const l=M.creer({audio,son:async()=>null,horloge:()=>0,plusTard:()=>0,annuler:()=>{},cible:new EventTarget});
 assert.equal(l.peutBaisser,false);
 assert.equal(banc().lecteur.peutBaisser,true);
});

test('le lecteur cède la place à un autre son, et suit ce que fait le système',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);b.audio.entendre();
 b.cible.dispatchEvent(new CustomEvent('turath-son',{detail:'qasaid'}));
 assert.equal(b.lecteur.etat(),'pause');assert.equal(b.lecteur.cede,true);assert.ok(b.audio.paused);
 b.lecteur.reprendre();
 assert.equal(b.lecteur.cede,false);assert.equal(b.recus.at(-1),'ecoute');
 b.audio.entendre();
 // Un appel : le système met en pause, puis rend le son.
 b.audio.paused=true;b.audio.dit('pause');
 assert.equal(b.lecteur.etat(),'pause');
 b.audio.paused=false;b.audio.dit('play');
 assert.equal(b.lecteur.etat(),'lecture');
 // Sans geste, le navigateur refuse : on attend l'appui.
 const c=banc();c.audio.refus='NotAllowedError';
 c.lecteur.charger(file({t:'s',s:36}));c.lecteur.jouer(0);
 return tic().then(()=>{assert.equal(c.lecteur.etat(),'pause');assert.deepEqual(c.avis,['geste'])});
});

test('changer de voix reprend le verset en cours dans la nouvelle voix',()=>{
 const b=banc();
 b.lecteur.charger(file({t:'s',s:36}));
 b.lecteur.jouer(0);b.audio.entendre();b.audio.finir();b.audio.entendre();
 b.lecteur.regler({voix:'w-dosary'});
 assert.equal(b.audio.src,W+'warsh_ibrahim_aldosary_128kbps/036001.mp3');
 assert.equal(b.lecteur.memoire.voix,'w-dosary');
 b.audio.entendre();b.lecteur.pause();
 b.lecteur.regler({voix:'afasy'});
 assert.equal(b.lecteur.etat(),'pause');
 b.lecteur.reprendre();
 assert.equal(b.audio.src,H+'Alafasy/mp3/036001.mp3');
});

test('le texte suit la voix : le vers, sa moitié, un vers redit, un silence',()=>{
 const r=[[300,0,1],[1300,0,2],[2300,1,0],[4300,-1,0],[5300,0,1],[6300,0,2]];
 assert.deepEqual(C.lieu(r,0),{l:-1,m:0,part:0});
 assert.deepEqual(C.lieu(r,300),{l:0,m:1,part:0});
 assert.deepEqual(C.lieu(r,1300),{l:0,m:2,part:.5},'la seconde moitié continue le même passage');
 assert.deepEqual(C.lieu(r,3300),{l:1,m:0,part:.5});
 assert.equal(C.lieu(r,4500).l,-1);
 assert.deepEqual(C.lieu(r,7300,9300),{l:0,m:2,part:.5},'le dernier passage va jusqu’au bout du son');
 assert.deepEqual(C.lieu([],500),{l:-1,m:0,part:0});
 assert.deepEqual(['ا'.repeat(27),'ا'.repeat(28),'ا'.repeat(70),'ا'.repeat(71),'ا'.repeat(200),'ا'.repeat(361)].map(C.corpsDe),['c','g','g','m','p','x']);
 assert.equal(C.corpsDe('اَ'.repeat(70)),'g','les voyelles ne rapetissent pas un verset court');
});

test('un appui sur le texte : un verset de la sourate, un instant du son',async()=>{
 const b=banc({sons:{'o:a:x':'A'}});
 b.lecteur.charger(file({t:'s',s:112},{t:'o',id:'a',p:'x'}));
 b.lecteur.viser(3);
 assert.ok(b.audio.src.endsWith('112003.mp3'));assert.equal(b.lecteur.position().n,3);
 b.lecteur.viser(9);
 assert.equal(b.lecteur.position().n,3,'au-delà de la sourate, rien ne bouge');
 b.lecteur.jouer(1);await tic();b.audio.entendre(30);
 b.lecteur.viser(12000);
 assert.equal(b.audio.currentTime,12);assert.equal(b.lecteur.memoire.ou.ms,12000);
 b.lecteur.pause();b.lecteur.viser(4000);
 assert.equal(b.audio.currentTime,4);assert.notEqual(b.lecteur.etat(),'pause','un appui fait repartir la voix');
});

test('la file change sous le lecteur : il continue sa piste, ou prend la nouvelle',()=>{
 const b=banc();
 let m=file({t:'s',s:36},{t:'s',s:67},{t:'s',s:18});
 b.lecteur.charger(m);b.lecteur.jouer(1);b.audio.entendre();
 const poses=b.audio.poses.length;
 b.lecteur.ajuster(C.oter(b.lecteur.memoire,0));
 assert.equal(b.lecteur.position().i,0);assert.equal(b.audio.poses.length,poses,'retirer une autre piste ne coupe pas le son');
 b.lecteur.ajuster(C.ajouter(b.lecteur.memoire,[C.piste({t:'s',s:1},COMPTES)],'apres').m);
 assert.equal(b.audio.poses.length,poses);
 b.lecteur.ajuster(C.oter(b.lecteur.memoire,0));
 assert.equal(b.lecteur.position().piste.s,1,'retirer la piste en cours fait partir la suivante');
 assert.ok(b.audio.src.endsWith('001001.mp3'));
 b.lecteur.pause();
 b.lecteur.ajuster(C.vider(b.lecteur.memoire));
 assert.equal(b.lecteur.etat(),'vide');assert.equal(b.lecteur.position(),null);
});

test('le geste ouvre le son sur iPhone avant la lecture d’un son gardé',async()=>{
 const b=banc({sons:{'o:a:x':'A'},silence:()=>'blob:silence'});
 b.lecteur.charger(file({t:'o',id:'a',p:'x'}));
 b.lecteur.amorcer();
 assert.equal(b.audio.src,'blob:silence');
 b.audio.dit('playing');b.audio.dit('ended');
 assert.equal(b.lecteur.etat(),'pause','le silence n’est pas une piste');
 b.lecteur.reprendre();await tic();
 assert.equal(b.audio.src,'blob:A');
 b.audio.entendre(30);b.lecteur.pause();
 b.lecteur.amorcer();
 assert.equal(b.audio.src,'blob:A','une fois ouvert, le silence ne remplace plus rien');
});

test('mot à mot : la courte chaîne redevient des instants, avec les souffles et les reprises',()=>{
 assert.deepEqual(C.suiteDe('!%*{+'),[[0,0],[160,1],[520,2],[920,-1]].map((x,i)=>i===3?[920,-1]:x));
 // Un souffle entre le deuxième et le troisième mot, puis une reprise au deuxième.
 const t='#+{-0|!"33%';
 assert.deepEqual(C.suiteDe(t),[[80,0],[480,1],[960,-2],[1560,2],[2280,1],[3000,2],[3160,-1]]);
 assert.equal(C.combien(C.suiteDe(t)),3);
 // Un mot très long tient en deux caractères ; une chaîne vide ou abîmée ne donne rien.
 assert.deepEqual(C.suiteDe('!q!!'),[[0,0],[3200,1],[3200,-1]]);
 for(const x of ['','!','!é!','q'])assert.deepEqual(C.suiteDe(x),[],x);
});

test('mot à mot : où en est la voix',()=>{
 const s=C.suiteDe('#+{-0|!"33%'),dit=ms=>{const o=C.motA(s,ms);return [o.m,+o.part.toFixed(2),!!o.tait,!!o.fini]};
 assert.deepEqual(dit(0),[-1,0,true,false],'avant la voix');
 assert.deepEqual(dit(80),[0,0,false,false]);
 assert.deepEqual(dit(280),[0,.5,false,false]);
 assert.deepEqual(dit(1200),[1,1,true,false],'il respire : le mot qu’il vient de dire reste plein');
 assert.deepEqual(dit(1560),[2,0,false,false]);
 assert.deepEqual(dit(2300),[1,.03,false,false],'il reprend : la lumière revient avec lui');
 assert.deepEqual(dit(9999),[3,0,true,true],'tout est dit');
 assert.deepEqual(C.motA([],5),{m:-1,part:0,tait:true});
});

test('mot à mot : une khassaïde calée par moitiés partage son temps entre ses mots, au rythme de cette voix',()=>{
 const mots=['سار','الركب','في','الصباح'],p=C.partage(mots,1000,5000,0,3);
 assert.deepEqual(p.map(x=>x[1]),[3,4,5,6,-1]);
 assert.equal(p[0][0],1000);
 assert.ok(p.every((x,i)=>!i||x[0]>p[i-1][0])&&p[4][0]<5000,JSON.stringify(p));
 assert.ok(p[2][0]-p[1][0]>p[3][0]-p[2][0],'un mot long dure plus qu’un court');
 // Le chant s'arrête bien avant le repère suivant : la lumière suit le rythme habituel, pas le silence.
 const r=[[0,0,1],[2000,0,2],[4000,1,1],[6000,1,2],[20000,-1,0]],pas=C.rythme(r,()=>20);
 assert.equal(pas,100);
 assert.equal(C.partage(mots,6000,20000,pas)[4][0],6000+Math.round(mots.reduce((n,m)=>n+C.lettres(m),0)*100*1.7));
 assert.equal(C.rythme([],()=>1),0);
});
