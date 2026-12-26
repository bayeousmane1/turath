/* Les œuvres qui attendent d'être enregistrées : ce que disent les fichiers, ce qu'on y a écrit, et ce qui part sur l'appareil. Phrases, noms et durées d'essai. */
const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const K=require('./panier.js'),F=require('./fiche.js'),T=require('./texte.js'),M=require('./magasin.js');
const JARDIN=[['الْوَلَدُ يَفْتَحُ الْبَابَ','يَكْتُبُ الدَّرْسَ'],['الْفَلَّاحُ يَزْرَعُ الْقَمْحَ','يَجْمَعُ الْخَشَبَ'],['النَّجَّارُ يَحْمِلُ السَّلَّةَ','يَرْسُمُ الْجِسْرَ'],['الْحَارِسُ يَغْسِلُ الثَّوْبَ','يَقْرَأُ الْكِتَابَ']];
const PORT=[['الْبَائِعُ يَحْمِلُ الْمَاءَ','تَحْتَ الْجِسْرِ'],['الصَّانِعُ يَرْسُمُ الْبَابَ','عِنْدَ الْفَجْرِ'],['التَّاجِرُ يَفْتَحُ السُّوقَ','بَعْدَ الظُّهْرِ']];
const h=ms=>new Date(ms).toISOString().slice(11,23).replace('.',','),srt=(l,pas,suite=l.map((_,i)=>i))=>suite.map((i,k)=>`${k+1}\n${h(k*pas+500)} --> ${h((k+1)*pas)}\n${l[i].join(' * ')}\n`).join('\n');
const lignes=l=>l.map(v=>v.join(' * ')).join('\n'),lire=(lot,fichier,s)=>F.ouvrir(s).map((f,rang)=>K.ranger(lot,{fichier,rang,document:'',brut:s,fiches:[f]}));
const son=(nom,ms,octets=1000)=>({b:{size:octets},nom,ms,lourd:octets>5e7}),dit=o=>({titre:K.valeur(o,'titre'),vers:o.vers.length,voix:o.voix.map(v=>[K.nomme(v),v.son?.nom||null,v.temps?.debuts.length||0])});
const faire=async(s,nom,temps)=>{const sha=createHash('sha256').update(s.nom).digest('hex');return {id:'v'+sha.slice(0,8),nom:temps?nom+' · à vérifier':nom,sha256:sha,duree:s.ms,octets:1000,type:'audio/wav',reperes:temps?T.reperes(temps,s.ms):[]}};
const rempli=(lot,o)=>{Object.assign(o.champs,{titre:'Le jardin',maitre:'Camille',source:'Cahier'});for(const k of ['titre','maitre','source'])o.saisis.add(k);return o};
const base={id:'neuve',quand:7,faire,maitres:[{id:'m-1',nom:'Camille du Pont'}]};

test('les textes arrivent un par un : ce qu’on a écrit entre-temps reste, et le même fichier remplace l’ancien',()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin_Groupe_du_soir.srt',srt(JARDIN,5000));
 assert.deepEqual([dit(o),K.manque(o,lot.commun).map(x=>x[1])],[{titre:'jardin',vers:4,voix:[['Groupe du soir',null,4]]},['le cheikh','la source']]);
 o.champs.titre='Le petit jardin';o.saisis.add('titre');Object.assign(o.voix[0],{source:'Enregistré au port'}).saisis.add('source');
 assert.equal(lire(lot,'jardin.txt','Titre : Le jardin\nCheikh : Camille\nSource : Cahier\n\n'+JARDIN.map(v=>v.join(' * ')+'\nUne phrase en français.').join('\n\n'))[0],o);
 assert.deepEqual([lot.oeuvres.length,o.champs.titre,o.champs.maitre,o.voix[0].source,o.vers[1][3],K.manque(o,lot.commun)],[1,'Le petit jardin','Camille','Enregistré au port','Une phrase en français.',[]]);
 lire(lot,'port.txt',lignes(PORT));lire(lot,'port.txt',lignes(PORT));
 assert.deepEqual(lot.oeuvres.map(o=>[o.cle,o.textes.length]),[['1',2],['2',1]]);
 // Un texte qui ne partage que quelques vers avec l'œuvre reste une œuvre à part : rien ne disparaît.
 const plus=K.neuf();lire(plus,'a.txt','Titre : Le jardin\n\n'+lignes(JARDIN.slice(0,2)));lire(plus,'b.txt',lignes([...JARDIN,...PORT]));
 assert.deepEqual(plus.oeuvres.map(o=>o.vers.length),[2,7]);
});
test('des vers corrigés à la main ne bougent plus : un fichier de plus n’y ajoute que ses voix et ce qui manque',()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin.txt',lignes(JARDIN));
 o.touche=true;T.retirer(o,0);o.vers[0][3]='Le paysan sème le blé.';const v=o.vers[0];
 const [q]=lire(lot,'jardin.srt',srt(JARDIN.slice(1),4000));
 assert.deepEqual([q===o,o.vers[0]===v,o.vers.length,o.voix[0].temps.debuts.map(x=>x[1])],[true,true,3,[0,1,2]]);
 lire(lot,'traduit.txt',JARDIN.slice(1).map(v=>v.join(' * ')+'\nUne phrase en français.').join('\n\n'));
 assert.deepEqual([lot.oeuvres.length,o.vers.map(v=>v[3])],[1,['Le paysan sème le blé.','Une phrase en français.','Une phrase en français.']]);
 assert.equal(lire(lot,'port.txt',lignes(PORT))[0]===o,false);
});
test('un son choisi à la main ne bouge pas ; les autres se replacent quand un texte arrive',()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin.srt',srt(JARDIN,5000)),a=son('jardin.mp3',20400),b=son('Port - Groupe du quai.mp3',9000);
 // Le nom du second porte un titre, et ce n'est pas celui du jardin : il attend, puis rejoint son texte.
 lot.sons.push(a,b);K.placer(lot,[]);
 assert.deepEqual([dit(o).voix,lot.seuls],[[['','jardin.mp3',4]],[{son:b,propose:null}]]);
 const [p]=lire(lot,'port.txt','Titre : Port\n\n'+lignes(PORT));K.placer(lot,[]);
 assert.deepEqual([dit(o).voix,dit(p).voix,lot.seuls],[[['','jardin.mp3',4]],[['Groupe du quai','Port - Groupe du quai.mp3',0]],[]]);
 p.voix[0].saisis.add('son');lire(lot,'quai.txt','Titre : Port, Groupe du quai\n\n'+lignes(PORT.slice(0,2).reverse()));K.placer(lot,[]);
 assert.equal(p.voix[0].son,b);
 // Une œuvre s'en va avec ses sons ; on peut se raviser.
 const rendre=K.oter(lot,o);assert.deepEqual([lot.oeuvres.includes(o),lot.sons],[false,[b]]);
 rendre();assert.deepEqual([lot.oeuvres[0]===o,lot.sons.length],[true,2]);
});
test('un son dont on dit l’œuvre va à la voix qui l’attendait, ou en ouvre une',()=>{
 const d={f:{id:'ici',titre:'Le port',maitre:'Camille',genre:'poeme',source:{texte:'Cahier'},vers:PORT,parties:[],pistes:[]},attente:[{nom:'Groupe du quai',style:'kurel',source:'',accord:'',temps:{debuts:[[500,0],[4000,1],[8000,2]],fin:12000}}]};
 const lot=K.neuf(),a=son('enregistrement 7.mp3',12300),b=son('enregistrement 8.mp3',50000);lot.sons.push(a,b);K.placer(lot,[{id:'ici',titre:'Le port',vers:PORT,voix:[]}]);
 assert.deepEqual(lot.seuls.map(x=>x.propose),[null,null]);
 const o=K.depuis(lot,d);K.confier(lot,o,a);assert.equal(K.depuis(lot,d),o);K.confier(lot,o,b);
 assert.deepEqual([dit(o).voix,lot.seuls,K.manque(o,lot.commun)],[[['Groupe du quai','enregistrement 7.mp3',3],['','enregistrement 8.mp3',0]],[],[['voix','le nom de la voix']]]);
 K.placer(lot,[]);assert.equal(o.voix.length,2);
 // Il porte le titre d'une œuvre de l'appareil : la page demande si c'est elle, et ne l'y range pas en silence.
 const autre=K.neuf(),c=son('Le port - Dominique.mp3',20000),ici=[{id:'ici',titre:'Le port',vers:PORT,voix:[]}];autre.sons.push(c);K.placer(autre,ici);
 assert.deepEqual([autre.seuls,ici[0].voix],[[{son:c,propose:'ici'}],[]])
});
test('ce qui manque se dit en clair ; ce qui vaut pour toutes remplit les vides',()=>{
 const lot=K.neuf(),[o]=lire(lot,'12.txt',lignes(PORT));
 assert.deepEqual(K.manque(o,lot.commun).map(x=>x[0]),['titre','maitre','source']);
 assert.equal(K.suite(K.manque(o,lot.commun).map(x=>x[1])),'le titre, le cheikh et la source');
 lot.commun.maitre='Camille';o.champs.source='Carnet';lot.commun.source='Cahier';
 assert.deepEqual([K.manque(o,lot.commun).map(x=>x[0]),K.valeur(o,'maitre',lot.commun),K.valeur(o,'source',lot.commun)],[['titre'],'Camille','Carnet']);
 o.vers[1][0]=' ';assert.equal(K.manque(o,lot.commun)[1][1],'la première moitié du vers 2');
 assert.equal(K.connaitre(lot,{titre:'Le quai',arabe:'الرصيف',maitre:'Camille du Pont'}),o);
 assert.deepEqual([o.champs.titre,o.champs.arabe,o.champs.maitre],['Le quai','الرصيف','Camille du Pont']);
});
test('une œuvre nouvelle part entière : ses voix, celles qui attendent leur son, et ce que le document dit de plus',async()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin.txt',`Titre : Le jardin\nCheikh : Camille du pont\nVoie : École du port\nSource : Cahier\nVoix : Groupe du soir, Kurel\nSource de la voix : Quai\nVoix : Dominique, Rajass\nAccord : Oui, par lettre\nVoix : Trop lourd\n\n`+lignes(JARDIN));
 o.voix[0].temps={debuts:[[500,0],[5000,1],[9000,2],[12000,3]],fin:15000};o.voix[1].temps={debuts:[[500,0],[7000,3]],fin:9000};o.voix[2].temps={debuts:[[100,0]],fin:900};
 o.voix[0].son=son('soir.mp3',15200);o.voix[1].son=son('court.mp3',6000);o.voix[2].son=son('lourd.mp3',9e5,6e7);
 o.relire=[[1,'à revoir'],[0,'pour tout le texte','ensemble']];
 assert.match(K.refuse(o.voix[1]),/ne sont pas les siens/);
 const {d,sons}=await K.composer(o,{...base,commun:lot.commun});
 assert.deepEqual([d.f.id,d.f.maitre,d.f.genre,d.ouvert,d.relire],['neuve','m-1','poeme',7,[[1,'à revoir']]]);
 // Un son plus court que ses sous-titres n'est pas le leur : il est gardé, sans repère, et leurs temps attendent le bon.
 assert.deepEqual([d.f.pistes.map(p=>[p.nom,p.reperes.length]),d.voix===d.f.pistes[0].id,sons.map(([p,b])=>[p.nom,b.size])],[[['Groupe du soir · à vérifier',4],['Dominique',0]],true,[['Groupe du soir · à vérifier',1000],['Dominique',1000]]]);
 assert.deepEqual(d.attente.map(v=>[v.nom,v.style,v.accord,v.temps.debuts.length]),[['Dominique','rajass','Oui, par lettre',2],['Trop lourd','','',1]]);
 assert.deepEqual(d.fiche,{voie:'École du port',voix:{[d.f.pistes[0].id]:{style:'kurel',source:'Quai'},[d.f.pistes[1].id]:{style:'rajass',accord:'Oui, par lettre'}}});
 o.vers[0][0]='ا'.repeat(2401);await assert.rejects(K.composer(o,{...base,commun:lot.commun}),/Le vers 1 est trop long/);
});
test('une œuvre déjà là garde son texte : les voix la rejoignent, chacune une seule fois, et l’attente s’achève',async()=>{
 const premier=await faire(son('solo.mp3',30000),'Solo'),vers=JARDIN.map(v=>[...v,'','','']);vers[0][3]='L’enfant ouvre la porte.';
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'a-relire',source:{texte:'Cahier'},vers,parties:[],pistes:[premier]}),
  attente:[{nom:'Groupe du soir',style:'',source:'',accord:'',temps:null},{nom:'Dominique',style:'rajass',source:'',accord:'',temps:null}],fiche:{voix:{[premier.id]:{source:'Quai'}}}};
 const lot=K.neuf(),[o]=lire(lot,'autre.srt',srt(JARDIN.slice(1),4000));o.deja='ici';o.champs.recueil='Second cahier';
 Object.assign(o.voix[0],{nom:'Groupe du soir',son:son('soir.mp3',12100)});o.voix.push(K.voix({nom:'Solo',style:'rajass',son:son('solo.mp3',30000),temps:{debuts:[[100,0],[9000,2]],fin:29000}}));
 assert.deepEqual(K.manque(o,lot.commun),[]);
 const {d,sons}=await K.composer(o,{...base,commun:lot.commun,ici});
 assert.deepEqual([d.f.vers,d.f.source,d.f.pistes.map(p=>p.nom),sons.length],[vers,{texte:'Cahier'},['Solo · à vérifier','Groupe du soir · à vérifier'],2]);
 assert.deepEqual([d.f.pistes[1].reperes.map(r=>r[1]),d.f.pistes[0].reperes.map(r=>r[1]),d.voix===d.f.pistes[1].id],[[1,2,3],[1,3],true]);
 assert.deepEqual([d.attente.map(v=>v.nom),d.fiche],[['Dominique'],{recueil:'Second cahier',voix:{[premier.id]:{style:'rajass',source:'Quai'}}}]);
 assert.deepEqual([ici.f.pistes.length,ici.attente.length,ici.f.pistes[0].reperes],[1,2,[]],'la fiche d’ici ne bouge pas tant que rien n’est gardé');
});
test('un enregistrement de plus de cinquante mégaoctets attend l’atelier avec sa voix : rien ne se perd, rien ne se double',async()=>{
 const g={id:'gros1',sha256:'c'.repeat(64),octets:6e7,duree:20000,type:'audio/wav'},lourd=(plus={},nom='jardin_Groupe.wav')=>({...son(nom,20000,6e7),...plus}),grosDe=d=>d.attente.map(v=>[v.nom,v.temps?.debuts.length||0,v.gros?.id||'']);
 const lot=K.neuf(),[o]=lire(lot,'jardin.srt',srt(JARDIN,5000));rempli(lot,o);Object.assign(o.voix[0],{nom:'Groupe',style:'kurel',son:lourd({atelier:true,gros:g})});
 const {d,sons}=await K.composer(o,{...base,commun:lot.commun});
 assert.deepEqual([d.f.pistes,sons,d.attente.map(v=>[v.nom,v.style,v.temps.debuts.length,v.gros])],[[],[],[['Groupe','kurel',4,g]]]);
 // Sans atelier, elle attend un enregistrement plus léger, avec ses temps.
 o.voix[0].son=lourd();assert.deepEqual(grosDe((await K.composer(o,{...base,commun:lot.commun})).d),[['Groupe',4,'']]);
 // Des temps qui ne sont pas ceux de cet enregistrement en attendent un autre ; lui part à l'atelier sans eux.
 o.voix[0].son=lourd({atelier:true,gros:{...g,duree:9000},ms:9000});assert.deepEqual(grosDe((await K.composer(o,{...base,commun:lot.commun})).d),[['Groupe',4,''],['Groupe',0,'gros1']]);
 // On corrige le texte : le son confié reste à sa voix.
 const y=K.reprendre(d);y.vers[0][3]='L’enfant ouvre la porte.';
 const r=await K.composer(y,{...base,ici:d});
 assert.deepEqual([r.d.f.vers[0][3],r.d.attente.map(v=>v.gros)],['L’enfant ouvre la porte.',[g]]);
 // Le même fichier choisi de nouveau, même sous un autre nom : il n'attend pas deux fois. Un autre enregistrement du même groupe attend à côté.
 const encore=K.neuf(),[q]=lire(encore,'jardin.srt',srt(JARDIN,5000));Object.assign(q,{deja:'neuve',la:d.attente});Object.assign(q.voix[0],{nom:'Autre nom',son:lourd({atelier:true,gros:{...g,id:'gros2'}})});
 assert.deepEqual([K.dejaLa(q,q.voix[0]),K.apporte(q,q.voix[0])],[d.attente[0],false]);
 assert.deepEqual(grosDe((await K.composer(q,{...base,commun:encore.commun,ici:d})).d),[['Autre nom',4,'gros1']]);
 Object.assign(q.voix[0],{nom:'Groupe',temps:null,son:lourd({atelier:true,b:{size:7e7},gros:{...g,id:'gros3',sha256:'e'.repeat(64),octets:7e7}},'soir.wav')});assert.equal(K.apporte(q,q.voix[0]),true);
 assert.deepEqual(grosDe((await K.composer(q,{...base,commun:encore.commun,ici:d})).d),[['Groupe',4,'gros1'],['Groupe',0,'gros3']]);
 // Un enregistrement plus léger arrive : c'est lui que l'on garde, et l'atelier n'a plus rien à alléger.
 q.voix[0].son=son('leger.mp3',20000);const s=await K.composer(q,{...base,commun:encore.commun,ici:d});assert.deepEqual([s.d.f.pistes.map(p=>[p.nom,p.reperes.length]),s.d.attente],[[['Groupe · à vérifier',4]],undefined]);
 // Revenue de l'atelier, allégée : l'enregistrement d'origine est reconnu à son nom et à sa durée.
 assert.equal(K.dejaLa({deja:'neuve',la:[{id:'gros1-exact',nom:'Groupe · à vérifier',sha256:'d'.repeat(64),octets:9e4,duree:20040,reperes:[]}]},K.voix({nom:'Groupe',son:lourd()})).id,'gros1-exact');
});
test('la fiche d’une œuvre qui revient nomme ses voix sans leur enregistrement : aucune ne se dédouble',async()=>{
 const solo=await faire(son('solo.mp3',30000),'Solo'),groupe=await faire(son('soir.mp3',21000),'Groupe du soir',{debuts:[[100,0],[5000,1]],fin:20000});
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'a-relire',source:{texte:'Cahier'},vers:JARDIN,parties:[],pistes:[solo,groupe]}),fiche:{voix:{[groupe.id]:{style:'kurel'}}}};
 const lot=K.neuf(),[o]=lire(lot,'TURATH-le-jardin.txt','Titre : Le jardin\nCheikh : camille\nSource : Cahier\nVoix : Solo, Rajass\nVoix : Groupe du soir\nSource de la voix : Quai\nVoix : Dominique\n\n'+lignes(JARDIN));Object.assign(o,{deja:'ici',la:ici.f.pistes});
 assert.deepEqual(o.voix.map(v=>[K.dejaLa(o,v)?.id||'',K.apporte(o,v)]),[[solo.id,false],[groupe.id,false],['',true]]);
 o.voix[0].temps={debuts:[[500,0],[9000,1],[16000,2],[22000,3]],fin:29000};assert.equal(K.apporte(o,o.voix[0]),true);
 const {d,sons}=await K.composer(o,{...base,commun:lot.commun,ici});
 // La seule voix que l'appareil n'a pas attend son enregistrement ; des sous-titres calent celle qui ne l'était pas, sans toucher à celle qui l'est.
 assert.deepEqual([d.f.pistes.map(p=>[p.nom,p.reperes.length]),sons,d.attente.map(v=>v.nom)],[[['Solo · à vérifier',4],['Groupe du soir · à vérifier',2]],[],['Dominique']]);
 assert.deepEqual([d.fiche,solo.reperes],[{voix:{[solo.id]:{style:'rajass'},[groupe.id]:{style:'kurel',source:'Quai'}}},[]]);
 // Le même enregistrement choisi de nouveau, sans nom : il n'y a rien à demander, et rien ne s'ajoute.
 o.voix=[K.voix({nee:true,son:son('AUD-1.mp3',21000)})];assert.deepEqual([K.dejaLa(o,o.voix[0]).id,K.apporte(o,o.voix[0]),K.manque(o,lot.commun)],[groupe.id,false,[]]);
 o.voix[0].son=son('AUD-2.mp3',21000,999);assert.deepEqual([K.dejaLa(o,o.voix[0]),K.manque(o,lot.commun)],[null,[['voix','le nom de la voix']]]);
 // Le même poids et la même durée ne suffisent pas, quand on a pris son empreinte.
 o.voix[0].son={...son('AUD-3.mp3',21000),sha:'autre'};assert.equal(K.dejaLa(o,o.voix[0]),null);o.voix[0].son.sha=groupe.sha256;assert.equal(K.dejaLa(o,o.voix[0]).id,groupe.id);
});
test('un texte corrigé : repères, notes et vers gardés suivent leurs vers, et une voix renommée garde son état',async()=>{
 const p=await faire(son('solo.mp3',30000),'Solo',{debuts:[[100,0],[5000,1],[9000,2],[15000,3]],fin:29000});
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'relu',relecteur:'Dominique',source:{texte:'Cahier',traduction:'Main'},vers:JARDIN,parties:[],pistes:[p]}),notes:{2:'À revoir'},favoris:[1,3],place:3,attente:[{nom:'Groupe',style:'',source:'',accord:'',temps:{debuts:[[1,1],[2,3]],fin:9}}]};
 const o=K.reprendre(ici);
 assert.deepEqual(o.voix.map(v=>[v.nom,!!v.piste]),[['Solo',true],['Groupe',false]]);
 const pareil=await K.composer(o,{...base,ici});assert.deepEqual([pareil.d.f.statut,pareil.d.f.source,pareil.d.fiche],['relu',{texte:'Cahier',traduction:'Main'},undefined]);
 T.retirer(o,1);T.inserer(o,2);o.vers[3].splice(0,5,...PORT[0],'','','');
 Object.assign(o.voix[0],{nom:'Voix seule',style:'rajass'});o.champs.traduction='Autre main';
 const {d}=await K.composer(o,{...base,ici});
 assert.deepEqual([d.f.vers.length,d.f.statut,d.f.source.traduction,d.f.pistes[0].nom,d.f.pistes[0].reperes],[4,'a-relire','Autre main','Voix seule · à vérifier',[[100,0,1],[5000,-1,0],[9000,1,1],[15000,2,1]]]);
 assert.deepEqual([d.notes,d.favoris,d.place,d.attente[0].temps.debuts,d.fiche],[{1:'À revoir'},[2],2,[[2,2]],{voix:{[p.id]:{style:'rajass'}}}]);
 assert.deepEqual([ici.f.vers,ici.attente[0].temps.debuts],[JARDIN,[[1,1],[2,3]]]);
});
test('le même texte redonné après une correction : la dernière version l’emporte, et l’on sait combien de vers changent',()=>{
 const change=JARDIN.map((v,i)=>i===2?['النَّجَّارُ يَبِيعُ الْكُرْسِيَّ','يَرْسُمُ الْجِسْرَ']:v),texte=l=>'Titre : Le jardin\n\n'+lignes(l);
 for(const nom of ['jardin.txt','jardin (1).txt']){const lot=K.neuf(),[o]=lire(lot,'jardin.txt',texte(JARDIN));lire(lot,nom,texte(change));assert.deepEqual([lot.oeuvres.length,o.vers[2][0],o.textes.length,o.ecarts],[1,change[2][0],1,[]],nom)}
 // Sous un autre nom, c'est peut-être un autre texte : le dernier est gardé, et la différence se dit.
 const lot=K.neuf(),[o]=lire(lot,'jardin.txt',texte(JARDIN));lire(lot,'relu.txt',texte(change));assert.deepEqual([o.vers[2][0],o.ecarts],[change[2][0],[{fichier:'jardin.txt',n:1}]]);
 // Un vers retiré, ou ajouté : la même œuvre, et ses sous-titres la suivent.
 lire(lot,'jardin.srt',srt(JARDIN,5000));lire(lot,'relu.txt',texte(change.slice(0,3)));assert.deepEqual([lot.oeuvres.length,o.vers.map(v=>v[0]),o.ecarts],[1,JARDIN.map(v=>v[0]),[{fichier:'relu.txt',n:1}]],'le texte le plus complet reste, et ce qui diffère se dit');
 // Des vers corrigés à la main ne bougent pas, et la page sait que ce fichier dit autre chose.
 o.touche=true;lire(lot,'encore.txt',texte(JARDIN.map((v,i)=>i?v:['الْوَلَدُ يَكْسِرُ الْبَابَ','يَكْتُبُ الدَّرْسَ'])));assert.deepEqual([lot.oeuvres.length,o.vers[0][0],o.ecarts.at(-1)],[1,JARDIN[0][0],{fichier:'encore.txt',n:1}]);
 // Un extrait qui porte son propre titre est une autre œuvre ; le même texte sous un autre titre aussi, s'il est plus long.
 const deux=K.neuf();lire(deux,'jardin.txt',texte(JARDIN));lire(deux,'extrait.txt','Titre : La menuiserie\n\n'+lignes(JARDIN.slice(1,3)));assert.deepEqual(deux.oeuvres.map(o=>K.valeur(o,'titre')),['Le jardin','La menuiserie'])
});
test('les temps donnés à la main suivent leurs vers quand le texte change',()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin.txt',lignes(JARDIN.slice(1)));
 o.voix.push(K.voix({nom:'Solo',temps:{debuts:[[500,0],[5000,1],[9000,2]],fin:12000},saisis:new Set(['nom','temps','son'])}));
 lire(lot,'jardin.txt',lignes(JARDIN));assert.deepEqual([o.vers.length,o.voix[0].temps.debuts],[4,[[500,1],[5000,2],[9000,3]]]);
 // Un vers qui s'en va emporte le sien ; les autres restent en face des leurs.
 lire(lot,'jardin.txt',lignes([JARDIN[0],JARDIN[1],JARDIN[3]]));assert.deepEqual(o.voix[0].temps,{debuts:[[500,1],[9000,2]],fin:12000})
});
test('un son qui attend son œuvre l’attend toujours quand une autre arrive, et une voix nommée à la main garde le sien',()=>{
 const lot=K.neuf(),aud=son('AUD-20261226-WA0003.mp3',9000);lot.sons.push(aud);K.placer(lot,[]);assert.deepEqual(lot.seuls,[{son:aud,propose:null}]);
 const [o]=lire(lot,'jardin.txt','Titre : Le jardin\n\n'+lignes(JARDIN));K.placer(lot,[]);assert.deepEqual([o.voix.length,lot.seuls.length],[0,1],'on ne sait toujours pas de quelle œuvre il est');
 // Donné avec son texte, il est de cette œuvre ; nommé, il y reste quand d'autres fichiers arrivent.
 const autre=K.neuf(),b=son('AUD-20261226-WA0004.mp3',9000);const [q]=lire(autre,'jardin.txt','Titre : Le jardin\n\n'+lignes(JARDIN));autre.sons.push(b);K.placer(autre,[]);
 assert.deepEqual([q.voix.length,q.voix[0].son],[1,b]);q.voix[0].nom='Groupe du soir';q.voix[0].saisis.add('nom');
 lire(autre,'port.txt','Titre : Le port\n\n'+lignes(PORT));K.placer(autre,[]);assert.deepEqual([dit(q).voix,autre.seuls],[[['Groupe du soir',b.nom,0]],[]]);
 // Ses sous-titres arrivent après lui : une seule voix, avec le nom qu'on a écrit.
 lire(autre,'jardin.srt',srt(JARDIN,2200));K.placer(autre,[]);assert.deepEqual(dit(q).voix,[['Groupe du soir',b.nom,4]])
});
test('un son dont on dit l’œuvre entre toujours : il va à la voix qu’il nomme ou dont il a la durée, jamais à celle d’un autre',()=>{
 const d={f:{id:'ici',titre:'Le port',maitre:'Camille',genre:'poeme',source:{texte:'Cahier'},vers:PORT,parties:[],pistes:[]},attente:[{nom:'Groupe du quai',style:'kurel',source:'',accord:'',temps:{debuts:[[500,0],[4000,1],[8000,2]],fin:12000}}]};
 for(const [nom,ms,attendu] of [['Le port - Dominique.mp3',12100,[['Groupe du quai',null,3],['Dominique','Le port - Dominique.mp3',0]]],['Le verger.mp3',12100,[['Groupe du quai','Le verger.mp3',3]]],['Le verger.mp3',45000,[['Groupe du quai',null,3],['','Le verger.mp3',0]]],['Groupe du quai.mp3',12100,[['Groupe du quai','Groupe du quai.mp3',3]]]]){
  const lot=K.neuf(),s=son(nom,ms);lot.sons.push(s);const o=K.confier(lot,K.depuis(lot,d),s);assert.deepEqual(dit(o).voix,attendu,nom)
 }
});
test('ce qui ne tient pas dans un renseignement se montre, et la dix-septième voix se dit',async()=>{
 const long='Le jardin '.repeat(40).trim(),lot=K.neuf(),[o]=lire(lot,'jardin.txt',`Titre : ${long}\nCheikh : Camille\nSource : Cahier\n\n`+lignes(JARDIN));
 assert.deepEqual([o.champs.titre.length,o.inconnus],[240,['…'+long.slice(240)]]);
 for(let i=0;i<17;i++)o.voix.push(K.voix({nom:'Voix '+i,son:son('voix'+i+'.mp3',9000)}));
 await assert.rejects(K.composer(o,{...base,commun:lot.commun}),/seize voix/);
 o.voix.pop();assert.equal((await K.composer(o,{...base,commun:lot.commun})).d.f.pistes.length,16);
 for(const v of o.voix)v.son=null;o.voix.push(K.voix({nom:'Une de plus'}));await assert.rejects(K.composer(o,{...base,commun:lot.commun}),/seize voix/)
});
test('la fiche d’une œuvre qui revient complétée : les lignes vides se remplissent, les temps de la voix en attente restent',async()=>{
 const temps={debuts:[[500,0],[4000,1],[8000,2],[12000,3]],fin:15000},vers=JARDIN.map(v=>[...v,'','','']);vers[0][3]='L’enfant ouvre la porte.';
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'relu',relecteur:'Dominique',source:{texte:'Cahier'},vers,parties:[],pistes:[]}),attente:[{nom:'Groupe du soir',style:'kurel',source:'Cassette',accord:'',temps}]};
 const corps=JARDIN.map((v,i)=>`${i+1}\n${v.join(' * ')}\n-\n${['L’enfant ouvre le portail.','Le paysan sème le blé.','','Le gardien lave son habit.'][i]||'-'}`).join('\n\n'),la={id:'ici',titre:'Le jardin',vers,voix:ici.attente};
 const lot=K.neuf(),[o]=lire(lot,'TURATH-le-jardin.txt','Titre : Le jardin\nCheikh : Camille\nSource : Cahier\nVoix : Groupe du soir, Kurel\nAccord : Oui, par lettre\n\n'+corps);
 K.rejoindre(o,la);assert.deepEqual([o.deja,o.plus,o.differe,K.complete(o)],['ici',2,0,true]);
 const {d}=await K.composer(o,{...base,commun:lot.commun,ici});
 assert.deepEqual([d.f.vers.map(v=>v[3]),d.f.vers.map(v=>v.slice(0,2)),d.f.statut],[['L’enfant ouvre la porte.','Le paysan sème le blé.','','Le gardien lave son habit.'],JARDIN,'a-relire']);
 assert.deepEqual(d.attente,[{nom:'Groupe du soir',style:'kurel',source:'Cassette',accord:'Oui, par lettre',temps}]);assert.deepEqual(ici.f.vers,vers,'rien ne bouge avant d’être gardé');
 // Son enregistrement arrive avec elle : il est calé par les temps qui l'attendaient ici.
 o.voix[0].son=son('soir.mp3',15100);const r=await K.composer(o,{...base,commun:lot.commun,ici});assert.deepEqual([r.d.f.pistes.map(p=>[p.nom,p.reperes.length]),r.d.attente],[[['Groupe du soir · à vérifier',4]],undefined]);
 // Elle revient telle quelle : il n'y a rien à garder. Corrigée ailleurs : la page le sait, et le texte d'ici ne change pas.
 const encore=K.neuf(),[q]=lire(encore,'jardin.txt','Titre : Le jardin\n\n'+lignes(JARDIN));K.rejoindre(q,la);assert.deepEqual([q.deja,q.plus,q.differe,K.complete(q)],['ici',0,0,false]);
 const [w]=lire(K.neuf(),'jardin.txt','Titre : Le jardin\n\n'+lignes(JARDIN.map((v,i)=>i?v:['الْوَلَدُ يَكْسِرُ الْبَابَ','يَكْتُبُ الدَّرْسَ'])));K.rejoindre(w,la);assert.deepEqual([w.deja,w.differe],['ici',1])
});
test('un son trop lourd n’ajoute rien à une œuvre déjà là, sauf les temps qui l’attendent',()=>{
 const o=lire(K.neuf(),'jardin.txt',lignes(JARDIN))[0],v=K.voix({nom:'Solo',son:son('solo.mp3',9e5,6e7)});o.voix.push(v);o.deja='ici';assert.deepEqual([K.apporte(o,v),K.complete(o)],[false,false]);
 v.temps={debuts:[[500,0]],fin:9e5};assert.deepEqual([K.apporte(o,v),K.complete(o)],[true,true])
});
test('une œuvre reçue et ses autres fichiers font une seule œuvre, et la même archive deux fois n’en fait qu’une',async()=>{
 const p=await faire(son('solo.mp3',30000),'Solo'),f={schema:'turath-oeuvre-1',id:'recue',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'a-relire',source:{texte:'Cahier'},vers:JARDIN,parties:[],pistes:[p]};
 const lot=K.neuf(),a=new Blob(['a']),b=new Blob(['b']),o=K.recevoir(lot,a,f,'Camille');assert.equal(K.recevoir(lot,b,f,'Camille'),o);
 assert.deepEqual([lot.oeuvres.length,o.recue,o.la.length,o.deja],[1,[a,b],1,'recue']);
 const s=son('Le jardin - Groupe du soir.mp3',21000);lire(lot,'Le jardin - Groupe du soir.srt',srt(JARDIN,5000));lot.sons.push(s);K.placer(lot,[]);
 assert.deepEqual([lot.oeuvres.length,dit(o).voix,o.voix.map(v=>K.apporte(o,v))],[1,[['Groupe du soir',s.nom,4]],[true]])
});
test('deux vers d’ici qui n’en font plus qu’un gardent leurs notes et leurs temps',async()=>{
 const p=await faire(son('solo.mp3',30000),'Solo',{debuts:[[100,0],[5000,1],[9000,2],[15000,3]],fin:29000}),vers=[JARDIN[0],JARDIN[1],['الْوَلَدُ يَفْتَحُ الْبَابَ','يَكْتُبُ دَرْسَهُ'],JARDIN[3]];
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'a-relire',source:{texte:'Cahier'},vers,parties:[],pistes:[p]}),notes:{0:'Une',2:'Deux'},favoris:[2],place:2};
 const o=K.reprendre(ici);for(const [i,v] of o.origine.entries())if(v===o.vers[2])o.origine[i]=o.vers[0];T.retirer(o,2);
 const {d}=await K.composer(o,{...base,ici});assert.deepEqual([d.f.vers.length,d.notes,d.favoris,d.place,d.f.pistes[0].reperes],[3,{0:'Une\nDeux'},[0],0,[[100,0,1],[5000,1,1],[9000,0,1],[15000,2,1]]])
});
test('deux poèmes du même titre : chaque son va à celui dont il a le nom de fichier ; sans cela, la page demande',()=>{
 for(const [a,b,attendu] of [['jardin.txt','jardin 2.txt',[['jardin.wav'],['jardin 2.wav'],0]],['a1.txt','b1.txt',[[],[],2]]]){
  const lot=K.neuf(),[x]=lire(lot,a,'Titre : Le jardin\n\n'+lignes(JARDIN)),[y]=lire(lot,b,'Titre : Le jardin\n\n'+lignes(PORT));
  lot.sons.push(son('jardin.wav',9000),son('jardin 2.wav',9500));K.placer(lot,[]);assert.deepEqual([...[x,y].map(o=>o.voix.map(v=>v.son.nom)),lot.seuls.length],attendu,a)
 }
});
test('corriger, partir, revenir : les temps des voix en attente suivent les vers corrigés, avec les voix arrivées depuis',async()=>{
 const temps={debuts:[[500,0],[4000,1],[8000,2],[12000,3]],fin:15000},attente=[{nom:'Groupe',style:'',source:'',accord:'',temps}];
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'relu',relecteur:'Dominique',source:{texte:'Cahier'},vers:JARDIN,parties:[],pistes:[]}),attente};
 for(const [geste,rangs] of [[o=>T.retirer(o,1),[0,1,2]],[o=>{T.inserer(o,1);o.vers[2].splice(0,5,...PORT[0],'','','')},[0,1,3,4]]]){
  const o=K.reprendre(ici);geste(o);
  const plus={...ici,attente:[...attente,{...attente[0],nom:'Solo'}]};K.rafraichir(o,plus);
  assert.deepEqual(o.voix.map(v=>[v.nom,v.temps.debuts.map(x=>x[1])]),[['Groupe',rangs],['Solo',rangs]]);
  // Une fois encore : rien ne glisse. Et ce qui part est ce que l'on voit.
  K.rafraichir(o,plus);const {d}=await K.composer(o,{...base,ici:plus});assert.deepEqual(d.attente.map(v=>v.temps.debuts.map(x=>x[1])),[rangs,rangs])
 }
});
test('ce qui valait pour toutes reste à celles qui attendent encore, et ne passe pas aux suivantes',()=>{
 const lot=K.neuf(),[a]=lire(lot,'12.txt',lignes(JARDIN));Object.assign(lot.commun,{maitre:'Camille',source:'Cahier'});a.champs.source='Carnet';
 K.repandre(lot);const [b]=lire(lot,'port.txt',lignes(PORT));
 assert.deepEqual([a,b].map(o=>['maitre','source'].map(k=>K.valeur(o,k,lot.commun))),[['Camille','Carnet'],['','']]);
 lire(lot,'12.txt',lignes(JARDIN));assert.equal(a.champs.maitre,'Camille','un fichier relu ne l’efface pas')
});
test('l’application se ferme : la liste revient, et chaque enregistrement choisi de nouveau retrouve sa voix',()=>{
 const lot=K.neuf(),[o]=lire(lot,'jardin.srt',srt(JARDIN,5000)),[p]=lire(lot,'port.txt','Titre : Le port\n\n'+lignes(PORT)),sons=[son('AUD-1.mp3',20400),son('AUD-2.mp3',9000),son('AUD-3.mp3',7000)];
 lot.sons.push(...sons);K.placer(lot,[]);assert.deepEqual([o.voix[0].son,lot.seuls.map(x=>x.son)],[sons[0],sons.slice(1)]);
 K.confier(lot,p,sons[1]);p.voix[0].nom='Dominique';p.voix[0].saisis.add('nom');p.champs.source='Cahier';p.saisis.add('source');lot.commun.maitre='Camille';
 T.enTitre(p,1);p.touche=true;K.recevoir(lot,{name:'recue.zip'},{id:'recue',titre:'Le quai',vers:PORT.slice(1),parties:[],pistes:[]},'Camille');
 const la=structuredClone(K.retenir(lot));
 assert.deepEqual([la.oeuvres.map(o=>K.valeur(o,'titre')),la.commun.maitre,la.oeuvres[1].champs.source,la.oeuvres[1].parties,la.perdus,la.sons],[['jardin','Le port'],'Camille','Cahier',[[1,PORT[1].join(' ')]],[...sons.map(s=>s.nom),'recue.zip'],[]]);
 // Une seconde fermeture ne perd rien de plus ; l'ordre dans lequel on les redonne ne change rien.
 const [x,y]=la.oeuvres;assert.deepEqual(structuredClone(K.retenir(la)),la);
 la.sons.push(...[...sons].reverse());K.placer(la,[]);
 assert.deepEqual([x.voix.map(v=>v.son),y.voix.map(v=>[v.nom,v.son]),la.seuls.map(x=>x.son)],[[sons[0]],[['Dominique',sons[1]]],[sons[2]]]);
 assert.deepEqual([lot.oeuvres.length,o.voix[0].son],[3,sons[0]],'garder ne change rien à la liste ouverte')
});
test('une voix que l’atelier a calée n’a qu’une ligne : la corriger vaut aussi pour l’enregistrement donné',async()=>{
 const donne=await faire(son('solo.mp3',30000),'Solo',{debuts:[[100,0],[5000,1],[9000,2],[15000,3]],fin:29000}),calee={...donne,id:donne.id+'-exact',sha256:'e'.repeat(64),nom:'Solo · vérifiée'};
 const ici={...M.neuf({schema:'turath-oeuvre-1',id:'ici',titre:'Le jardin',maitre:'camille',genre:'poeme',statut:'relu',relecteur:'Dominique',source:{texte:'Cahier'},vers:JARDIN,parties:[],pistes:[donne,calee]}),fiche:{voix:{[donne.id]:{style:'rajass',accord:'Elle-même'}}}},o=K.reprendre(ici);
 assert.deepEqual(o.voix.map(v=>[v.nom,v.style,v.accord]),[['Solo','rajass','Elle-même']]);
 o.voix[0].nom='Voix du jardin';
 const {d}=await K.composer(o,{...base,ici});
 assert.deepEqual([d.f.pistes.map(p=>p.nom),d.fiche.voix[calee.id]],[['Voix du jardin · à vérifier','Voix du jardin · vérifiée'],{style:'rajass',accord:'Elle-même'}]);
});
