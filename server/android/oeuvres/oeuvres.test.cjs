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
test('une source tient en mille caractères',()=>{const x=n=>({...f,source:{texte:'S'.repeat(n)}});a.equal(C.verifier(x(1000)).source.texte.length,1000);for(const n of [0,1001])a.throws(()=>C.verifier(x(n)));a.throws(()=>C.verifier({...f,source:{texte:'  '}}));a.throws(()=>C.verifier({...f,source:{}}))});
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
test('un texte corrigé ici accueille encore les voix, les notes et la sauvegarde d’avant',async()=>{
 const V=['Aube','Brume','Rosée','Midi','Ombre','Soir'],s=(id,h,reperes)=>({...p,id,nom:id,sha256:h.repeat(64),reperes}),tous=n=>Array.from({length:n},(_,i)=>[50+i*100,i,1]);
 const oeuvre=(vers,...pistes)=>M.neuf(C.verifier({...structuredClone(f),parties:[],vers:vers.map(v=>[v,'','','','']),pistes})),voix=x=>x.f.pistes[0].reperes.map(r=>r[1]);
 // Un mot corrigé, un vers inséré, un autre retiré : chaque repère retrouve son vers, et le texte d'ici reste.
 const ici=oeuvre(['Aube','Brume','Rosée fine','Matin','Midi','Soir']),recue=oeuvre(V,s('kurel','a',tous(6)));
 recue.notes={3:'zénith',4:'fraîche'};recue.favoris=[5];recue.place=3;
 const y=M.reunir(ici,recue);
 a.deepEqual(y.f.vers,ici.f.vers);a.deepEqual(y.f.pistes[0].reperes,[[50,0,1],[150,1,1],[250,2,1],[350,4,1],[450,-1,0],[550,5,1]]);
 a.deepEqual([y.notes,y.favoris],[{4:'zénith'},[5]]);
 // Autant de vers des deux côtés, tous corrigés sauf un sur deux : ils se répondent dans l'ordre.
 a.deepEqual(voix(M.reunir(oeuvre(['Aube','Brume !','Rosée','Midi !','Ombre','Soir !']),recue,true)),[0,1,2,3,4,5]);
 // La même voix rendue deux fois n'arrive qu'une.
 const une=M.reunir(ici,recue,true);a.equal(M.reunir(une,recue,true).f.pistes.length,1);
 // Un tout autre texte sous le même nom : refusé, sans rien changer ; et les autres œuvres de la sauvegarde reviennent quand même.
 const autre=oeuvre(['Pluie','Vent','Neige','Grêle','Givre','Dégel']);
 a.throws(()=>M.reunir(ici,autre),/Une autre œuvre porte déjà ce nom/);
 // Ce qui reste à relire et les voix qui attendent leur son font partie de la sauvegarde ; ce qui n'y ressemble pas est laissé de côté.
 const temps={debuts:tous(6).map(r=>r.slice(0,2)),fin:900},d=oeuvre(V);d.relire=[[2,'une voyelle ?','metre'],[4,'et la moitié ?']];
 d.attente=[{nom:'Groupe du matin',style:'kurel',source:'Cassette',accord:'Donné',temps},{nom:'Solo du soir',style:'rajass',source:'',accord:'',temps:null}];
 const rendu=M.reunir(null,JSON.parse(JSON.stringify(d)));a.deepEqual([rendu.relire,rendu.attente],[d.relire,d.attente]);
 for(const faux of [{relire:[[9,'x']],attente:[{temps:{debuts:[[50,9]],fin:900}}]},{relire:'x',attente:[{temps:{debuts:[[50,0],[50,1]],fin:900}}]},{relire:[[0]],attente:[{temps:{debuts:[[950,0]],fin:900}}]},{relire:null,attente:'x'},{attente:[null,7,{nom:4,style:'autre',temps:{debuts:[],fin:9}},{temps:{debuts:[[1,0,3]],fin:-1}}]}]){const z=M.reunir(null,{...oeuvre(V),...faux});a.deepEqual([z.relire,z.attente],[undefined,undefined])}
 // Des temps abîmés n'emportent pas la voix qui les attend, et une œuvre n'a jamais plus de seize voix en attente.
 a.deepEqual(M.reunir(null,{...oeuvre(V),attente:[{nom:' Solo ',style:'fort',autre:1,temps:{debuts:[[9,99]],fin:10}}]}).attente,[{nom:'Solo',style:'',source:'',accord:'',temps:null}]);
 a.equal(M.reunir(null,{...oeuvre(V),attente:Array.from({length:40},(_,i)=>({nom:'Voix '+i}))}).attente.length,16);
 // Les voix qui attendaient dans la sauvegarde reviennent après celles d'ici, une seule fois, et leurs temps retrouvent leurs vers.
 a.deepEqual([M.reunir(oeuvre(V),d).attente,M.reunir({...oeuvre(V),attente:d.attente.slice(1)},d).attente],[d.attente,[d.attente[1],d.attente[0]]]);
 a.deepEqual(M.reunir(M.reunir(oeuvre(V),d),d).attente,d.attente);a.deepEqual(M.reunir(ici,d).attente[0].temps.debuts,[[50,0],[150,1],[250,2],[350,4],[550,5]]);
 // Celle dont l'enregistrement est arrivé depuis n'attend plus : une piste d'ici porte son nom, ou ses instants.
 const venue=(nom,reperes)=>oeuvre(V,{...s('venue','c',reperes),nom});a.deepEqual(M.reunir(venue('Groupe du matin · à vérifier',[]),d).attente,[d.attente[1]]);
 const sans={...oeuvre(V),attente:[{nom:'',style:'',source:'',accord:'',temps}]};a.deepEqual([M.reunir(venue('Solo',tous(6)),sans).attente,M.reunir(venue('Solo',tous(3)),sans).attente],[undefined,sans.attente]);
 // Deux notes du même vers se suivent, et la même sauvegarde rendue deux fois n'y ajoute rien.
 const notee=n=>({...oeuvre(V),notes:{2:n}}),une2=M.reunir(notee('Écrite ici'),notee('Écrite avant'));a.deepEqual([une2.notes,M.reunir(une2,notee('Écrite avant')).notes,M.reunir(notee('Écrite ici'),notee('Écrite ici, puis complétée')).notes],[{2:'Écrite ici\nÉcrite avant'},{2:'Écrite ici\nÉcrite avant'},{2:'Écrite ici, puis complétée'}]);
 // Trois mille vers se répondent en un instant, même quand le premier et le dernier ont changé.
 const long=Array.from({length:3000},(_,i)=>['Ligne '+i]),bouge=structuredClone(long);bouge[0]=['Début'];bouge[2999]=['Fin'];bouge.splice(1500,1);
 const m=M.apparier(long,bouge);a.deepEqual([m.get(0),m.get(1499),m.has(1500),m.get(1501),m.get(2999)],[0,1499,false,1500,2998])
});
test('ce que la fiche sait de plus reste avec l’œuvre, et suit chaque voix',()=>{
 const s=(id,h,reperes=[])=>({...p,id,nom:id,sha256:h.repeat(64),reperes}),avec=(fiche,...pistes)=>({...M.neuf(C.verifier({...structuredClone(f),pistes})),...(fiche?{fiche}:{})});
 const pleine={voie:'Une voie',recueil:'Un recueil',rang:'3',traduction:'Camille Durand',voix:{kurel:{style:'kurel',source:'Cassette',accord:'Donné'}}};
 a.deepEqual(M.reunir(null,JSON.parse(JSON.stringify(avec(pleine,s('kurel','a'))))).fiche,pleine);
 // Seulement ce qui est rempli, et rien d'une voix qui n'est pas là.
 a.equal(M.reunir(null,avec({voie:' ',rang:3,autre:'x',voix:{absente:{style:'kurel'},kurel:{style:'fort',source:''}}},s('kurel','a'))).fiche,undefined);
 for(const faux of ['x',7,null,[1],{voix:'x'},{voix:[{style:'kurel'}]}])a.equal(M.reunir(null,avec(faux,s('kurel','a'))).fiche,undefined);
 a.equal(M.reunir(null,avec({voie:'v'.repeat(3000)},s('kurel','a'))).fiche.voie.length,1000);
 // Une voix rendue sous un autre identifiant garde ce que l'on savait d'elle ; ce qui est écrit ici l'emporte.
 const ici=avec({voie:'La voie d’ici',voix:{kurel:{style:'rajass'}}},s('kurel','c',[[50,0,1]])),y=M.reunir(ici,avec(pleine,s('kurel','a',[[60,0,1]])));
 a.deepEqual(y.fiche,{voie:'La voie d’ici',recueil:'Un recueil',rang:'3',traduction:'Camille Durand',voix:{kurel:{style:'rajass'},'kurel-2':pleine.voix.kurel}})
});
test('le même texte, avec ou sans ses voyelles, est la même œuvre',()=>{
 const nus=[['شمس','قمر'],['ورد','نهر'],['ليل','صبح'],['بحر','جبل']],signes=[['شَمْسٌ','قَمَرٌ'],['وَرْدٌ','نَهْرٌ'],['لَيْلٌ','صُبْحٌ'],['بَحْرٌ','جَبَلٌ']];
 a.deepEqual([...M.apparier(nus,signes)],[[0,0],[1,1],[2,2],[3,3]]);a.equal(M.apparier(nus,[['باب','دار'],['كتاب','قلم'],['ثوب','خبز'],['حجر','طين']]),null);
 // Deux colonnes ou cinq : les mêmes vers. Un signe de plus : ce ne sont plus les mêmes mots.
 a.equal(C.memes(nus,nus.map(v=>[...v,'','',''])),true);a.equal(C.memes(nus,signes),false);a.equal(C.memes(nus,nus.slice(1)),false)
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
