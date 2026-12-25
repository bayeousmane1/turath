const test=require('node:test'),a=require('node:assert/strict'),C=require('./coeur.js'),M=require('./magasin.js');
const r=[[50,0,1],[100,0,2],[150,0,2],[200,0,0],[300,0,0],[400,-1,0],[500,1,1],[600,0,1]];
const p={id:'vent',nom:'Vent',duree:800,type:'audio/wav',octets:1,sha256:'a'.repeat(64),reperes:r};
const f={schema:'turath-oeuvre-1',id:'jardin',maitre:'Jardinier',titre:'Matin',arabe:'',source:{texte:'Carnet'},genre:'poeme',statut:'a-relire',parties:[],vers:[['La brise','ouvre les roses'],['Le vent','ferme la porte']],pistes:[p]};
test('dichotomie',()=>{
 a.equal(C.trouver([],1),-1);a.deepEqual([0,50,128,999].map(t=>C.trouver(r,t)),[-1,0,1,7]);
 a.equal(C.trouver(Array.from({length:5000},(_,i)=>[i]),4988),4988)
});
test('reprises et refrain',()=>{a.equal(C.passage(r,0,101),3);a.equal(C.passage(r,0,790),0);a.equal(r[C.trouver(r,450)][1],-1);a.equal(r[C.trouver(r,170)][2],2)});
test('trois fois puis suite à plusieurs vitesses',()=>{
 for(const vitesse of [.75,1,1.25]){
 const b=C.boucle(p,0,0,170,3);a.equal(b.debut,50);a.equal(b.fin,400);a.deepEqual([1,2,3].map(()=>C.retour(b,Math.ceil(400/vitesse)*vitesse)),[true,true,false])
 }
 a.equal(C.boucle(p,0,1,0,5).fin,600)
});
for(const sep of ['***','*','٭','∗','★','…','...','|','\t','\n'])test('séparation '+JSON.stringify(sep),()=>a.deepEqual(C.decouper('Brise'+sep+'légère')[0].slice(0,2),['Brise','légère']));
test('colonnes et recherche',()=>{a.deepEqual(C.decouper('a|b|c|d|e')[0],['a','b','c','d','e']);a.equal(C.plier('Été رِيح rīḥ'),'ete ريح rih')});
test('les points de suspension ne séparent qu’entre deux moitiés',()=>{
 const l=(s,mode)=>C.decouper(s,mode).map(v=>v.filter(Boolean));
 // Une étoile ou une barre dans la ligne : les points font partie du texte.
 a.deepEqual(l('Brise… légère * sur le pré'),[['Brise… légère','sur le pré']]);
 a.deepEqual(l('Brise | légère | brīz… | Le vent… puis rien'),[['Brise','légère','brīz…','Le vent… puis rien']]);
 // En fin de ligne aussi : la ligne suivante reste la seconde moitié, et rien ne se décale.
 a.deepEqual(l('Le vent se lève\nsur la mer…\nLe soir descend…\nsur le pré','paire'),[['Le vent se lève','sur la mer…'],['Le soir descend…','sur le pré']]);
 a.deepEqual(l('Le soir descend…\nLe vent … se tait','ligne'),[['Le soir descend…'],['Le vent','se tait']]);
 // Sous un vers en arabe, la phonétique et la traduction gardent les leurs.
 a.deepEqual(l('وردة … حديقة\nWarda … ḥadīqa\nUne rose… un jardin'),[['وردة','حديقة','Warda … ḥadīqa','Une rose… un jardin']]);
 a.deepEqual(l('Brise … légère\nVent … du soir\n\nPluie … fine\nNuit … claire'),[['Brise','légère'],['Vent','du soir'],['Pluie','fine'],['Nuit','claire']]);
 // Trois points tapés au clavier valent le signe « … » ; quatre aussi, sans laisser de point derrière eux.
 a.deepEqual(l('Brise ... légère\nVent .... du soir\nPluie …… fine'),[['Brise','légère'],['Vent','du soir'],['Pluie','fine']]);
 a.deepEqual(l('Le soir descend...\nsur le pré','paire'),[['Le soir descend...','sur le pré']]);
 a.deepEqual(l('Brise... légère * sur le pré'),[['Brise... légère','sur le pré']])
});
test('l’étoile d’un clavier arabe sépare comme l’autre',()=>{
 const l=s=>C.decouper(s).map(v=>v.filter(Boolean));
 a.deepEqual(l('وردة ٭ حديقة\nزهرة ٭ بستان\nنجمة ٭ سماء\nموجة ٭ بحر'),[['وردة','حديقة'],['زهرة','بستان'],['نجمة','سماء'],['موجة','بحر']]);
 a.deepEqual(l('Brise ∗ légère\nVent ★ du soir\nPluie ＊ fine'),[['Brise','légère'],['Vent','du soir'],['Pluie','fine']])
});
test('un séparateur en tête de ligne reste dans le texte',()=>{
 const l=(s,mode)=>C.decouper(s,mode).map(v=>v.filter(Boolean));
 // Des points en tête de la seconde ligne : la ligne reste la seconde moitié du vers, comme avant.
 a.deepEqual(l('Le vent se leva sur la plaine\n... et la nuit tomba'),[['Le vent se leva sur la plaine','... et la nuit tomba']]);
 a.deepEqual(l('Le vent se leva sur la plaine\n… et la nuit tomba'),[['Le vent se leva sur la plaine','… et la nuit tomba']]);
 // Un signe en tête d'un vers ne vide pas sa première moitié ; plus loin dans la ligne, il sépare toujours.
 a.deepEqual(l('۞ Brise ٭ légère\n۞ Vent ٭ du soir\n۞ Pluie ٭ fine','ligne'),[['۞ Brise','légère'],['۞ Vent','du soir'],['۞ Pluie','fine']]);
 a.deepEqual(l('★ Brise légère','ligne'),[['★ Brise légère']]);a.deepEqual(l('* Brise | légère','ligne'),[['* Brise','légère']]);
 // Aucun vers n'a de première moitié vide : l'œuvre s'enregistre.
 for(const s of ['Le vent se leva\n... et la nuit tomba','۞ Brise ٭ légère','٭٭٭\nBrise ٭ légère','★ Les saisons ★\nBrise ٭ légère','… puis rien'])
  for(const mode of ['auto','ligne','paire'])a.equal(C.decouper(s,mode).every(v=>v[0].trim()),true,JSON.stringify([s,mode]))
});
test('un livre de « Mes fichiers » garde ses colonnes : vers, phonétique, traduction',()=>{
 const lu=(...l)=>C.decouper(l.map(C.ligneDeLivre).join('\n'));
 // Deux moitiés sur deux lignes, un vers d'une seule pièce, puis des moitiés séparées par un signe que Livres ne coupe pas lui-même.
 a.deepEqual(lu(['وردة\nحديقة','warda ḥadīqa','Une rose, un jardin'],['Brise légère','brīz','Un vent doux'])
  ,[['وردة','حديقة','warda ḥadīqa','Une rose, un jardin',''],['Brise légère','','brīz','Un vent doux','']]);
 for(const sep of ['٭','★','∗','*','۞','\t'])
  a.deepEqual(lu([`وردة ${sep} حديقة`,'warda ḥadīqa','Une rose, un jardin'])[0],['وردة','حديقة','warda ḥadīqa','Une rose, un jardin',''],JSON.stringify(sep));
 // Un signe en tête du vers ne le coupe pas : il reste d'une seule pièce.
 a.deepEqual(lu(['۞ وردة حديقة','warda ḥadīqa','Une rose, un jardin'])[0],['۞ وردة حديقة','','warda ḥadīqa','Une rose, un jardin','']);
 // Sans phonétique ni traduction, rien ne se décale non plus.
 a.deepEqual(lu(['Brise ٭ légère','',''],['Vent du soir','',''])[0].slice(0,2),['Brise','légère'])
});
test('refus',async()=>{for(const changer of [x=>x.id='../',x=>x.source.texte='',x=>x.vers=[],x=>x.vers[0][1]=1,x=>x.statut='relu',x=>x.pistes[0].reperes.reverse(),x=>x.pistes[0].reperes[0][1]=2,x=>x.pistes[0].url='x']){let x=structuredClone(f);changer(x);a.throws(()=>C.verifier(x))}await a.rejects(C.controler(p,new Blob(['x'])))});
test('restauration répétée',()=>{const x=M.neuf(f);x.notes[1]='Rose';x.favoris=[0];x.positions.vent=50;const y=JSON.parse(JSON.stringify(x));a.deepEqual(M.reunir(M.reunir(null,y),y),x)});
test('voix et repères reçus pour une œuvre déjà là',()=>{
 const s=(id,h,reperes,plus)=>({...p,id,nom:id,sha256:h.repeat(64),reperes,...plus}),avec=(...pistes)=>M.neuf(C.verifier({...structuredClone(f),pistes})),noms=x=>x.f.pistes.map(p=>[p.id,p.reperes.length]);
 const long=[[50,0,1],[300,1,1],[600,-1,0]],court=[[50,0,1]],autre=[[70,0,1],[310,1,1]];
 // Une voix que l'appareil n'avait pas est ajoutée, dans les deux sens de lecture.
 a.deepEqual(noms(M.reunir(avec(),avec(s('kurel','a',long)),true)),[['kurel',3]]);
 a.deepEqual(noms(M.reunir(avec(s('solo','b',court)),avec(s('kurel','a',long)),true)),[['solo',1],['kurel',3]]);
 // Même son : la version la plus complète reste, d'où qu'elle vienne.
 a.deepEqual(noms(M.reunir(avec(s('kurel','a',court)),avec(s('kurel','a',long)),true)),[['kurel',3]]);
 a.deepEqual(noms(M.reunir(avec(s('kurel','a',long)),avec(s('kurel','a',court)),true)),[['kurel',3]]);
 // Deux calages différents : l'envoi reçu arrive à côté, une sauvegarde rendue ne double rien.
 const ici=avec(s('kurel','a',long)),deux=M.reunir(ici,avec(s('kurel','a',autre)),true);
 a.deepEqual(noms(deux),[['kurel',3],['kurel-2',2]]);a.equal(deux.f.pistes[1].nom,'kurel (reçue)');
 a.deepEqual(noms(M.reunir(deux,avec(s('kurel','a',autre)),true)),[['kurel',3],['kurel-2',2]]);
 a.deepEqual(noms(M.reunir(ici,avec(s('kurel','a',autre)))),[['kurel',3]]);
 // Un autre son sous le même nom n'est jamais perdu.
 a.deepEqual(noms(M.reunir(ici,avec(s('kurel','c',court)))),[['kurel',3],['kurel-2',1]]);
 // La place et la voix choisie ici restent.
 ici.voix='kurel';ici.positions.kurel=60;ici.place=1;const y=M.reunir(ici,avec(s('solo','b',court)),true);
 a.equal(y.voix,'kurel');a.equal(y.positions.kurel,60);a.equal(y.place,1);a.deepEqual(noms(ici),[['kurel',3]])
});
test('le même envoi rouvert ne ramène pas ce que l’on a corrigé depuis',()=>{
 const s=(id,h,reperes)=>({...p,id,nom:id,sha256:h.repeat(64),reperes}),avec=(...pistes)=>M.neuf(C.verifier({...structuredClone(f),pistes})),noms=x=>x.f.pistes.map(p=>[p.id,p.reperes.length]);
 const envoi=()=>avec(s('kurel','a',[[50,0,1],[300,1,1],[600,-1,0]])),ici=M.reunir(null,envoi(),true);
 ici.f.pistes[0]=s('kurel','a',[[50,0,1],[320,1,1]]);ici.verifie={kurel:50};
 const encore=M.reunir(ici,envoi(),true);
 a.deepEqual(encore.f.pistes[0].reperes,[[50,0,1],[320,1,1]]);a.deepEqual(noms(encore),[['kurel',2]]);
 a.deepEqual(encore.verifie,{kurel:50},'la vérification à l’oreille reprend où elle en était');
 // Un autre calage du même son arrive toujours à côté, même après une sauvegarde rendue sur un autre appareil.
 const autre=avec(s('kurel','a',[[70,0,1],[310,1,1]])),ailleurs=M.reunir(null,JSON.parse(JSON.stringify(encore)));
 a.deepEqual(noms(M.reunir(ailleurs,envoi(),true)),[['kurel',2]]);
 a.deepEqual(noms(M.reunir(ailleurs,autre,true)),[['kurel',2],['kurel-2',2]]);
 // Le son enlevé d'ici, puis reçu de nouveau, revient entier.
 a.deepEqual(noms(M.reunir({...ici,f:{...ici.f,pistes:[]}},envoi(),true)),[['kurel',3]])
});
test('la voix que l’outil rend « à caler » arrive à côté de celle qui est déjà calée',()=>{
 const s=(id,nom,h,reperes)=>({...p,id,nom,sha256:h.repeat(64),reperes}),avec=(...pistes)=>M.neuf(C.verifier({...structuredClone(f),pistes})),noms=x=>x.f.pistes.map(p=>[p.id,p.nom,p.reperes.length]);
 const plein=[[50,0,1],[300,1,1],[600,-1,0]],acaler=()=>avec(s('kurel-exact','Kurel · à caler','a',[]));
 // La proposition de l'outil est déjà là, mal calée ; on lui demande la même voix sans repère, pour la caler au doigt.
 let ici=M.reunir(null,avec(s('kurel-exact','Kurel · à vérifier','a',plein)),true);
 ici=M.reunir(ici,acaler(),true);
 a.deepEqual(noms(ici),[['kurel-exact','Kurel · à vérifier',3],['kurel-exact-2','Kurel · à caler (reçue)',0]]);
 // Le même fichier rouvert n'ajoute rien, même une fois des vers posés au doigt.
 a.deepEqual(noms(M.reunir(ici,acaler(),true)),noms(ici));
 const pose=structuredClone(ici);pose.f.pistes[1].reperes=[[70,0,1],[310,1,1]];
 a.deepEqual(noms(M.reunir(pose,acaler(),true)),noms(pose));
 // Seule la voix marquée par l'outil arrive ainsi : un ancien export d'une voix alors sans repère ne double pas celle que l'on a calée depuis.
 const seule=avec(s('solo','Solo','b',plein));
 a.deepEqual(noms(M.reunir(seule,avec(s('solo','Solo','b',[])),true)),[['solo','Solo',3]]);
 // Et rien n'arrive tant qu'ici aussi la voix est sans repère.
 a.deepEqual(noms(M.reunir(avec(s('kurel-exact','Kurel','a',[])),acaler(),true)),[['kurel-exact','Kurel',0]])
});
