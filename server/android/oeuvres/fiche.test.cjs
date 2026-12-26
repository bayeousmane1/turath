/* La fiche TURÂTH : ce qu'on écrit en tête d'un document, et des vers dont la place est sûre. Les phrases d'essai ne sont tirées d'aucun texte. */
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('./fiche.js'),{maitres}=require('../patrimoine/maitres.json');
const A=['الْحَارِسُ يَفْتَحُ الْبَابَ','يَجْمَعُ الْخَشَبَ قُرْبَ النَّهْرِ'],B=['الْفَلَّاحُ يَزْرَعُ الْقَمْحَ','يَحْمِلُ الْمَاءَ فِي الصَّبَاحِ'],C=['الْوَلَدُ يَكْتُبُ الدَّرْسَ','يَرْسُمُ الْجِسْرَ تَحْتَ الشَّجَرِ'];
const PH=['al-ḥârisu yaftaḥu l-bâba, yajma‘u l-khachaba qurba n-nahri','al-fallâḥu yazra‘u l-qamḥa, yaḥmilu l-mâ’a fi ṣ-ṣabâḥi','al-waladu yaktubu d-darsa, yarsumu l-jisra taḥta ch-chajari'];
const FR=['Le gardien ouvre la porte et ramasse le bois.','Le paysan sème le blé et porte l’eau au matin.','L’enfant écrit sa leçon et dessine le pont.'];
const V=[A,B,C].map((v,i)=>[...v,PH[i],FR[i],'']);

test('la fiche remplie comme le modèle : chaque renseignement à sa place, chaque ligne à son vers',()=>{
 const [f,...reste]=F.ouvrir(`FICHE\n\nTitre : Le village\nTitre arabe : الْقَرْيَةُ\nCheikh : Jeu d’essai\nRecueil :\nSource du texte : Cahier d’essai, page 3\nTraduit par : Untel\nÉditeur : Personne\nVoix : Kourel du matin, Kurel\nSource de la voix : Enregistré pour l’essai\nAccord : Oui\nVoix 2 : Untel (solo)\nSource : Un autre soir\n\n1\n${A.join(' * ')}\n${PH[0]}\n${FR[0]}\n\n2.\n${B.join('\n')}\n-\n${FR[1]}\n\n# Le soir\n\n٣\n${C.join(' ۞ ')}\n${PH[2]}\n`);
 assert.equal(reste.length,0);
 assert.deepEqual(f.champs,{titre:'Le village',arabe:'الْقَرْيَةُ',maitre:'Jeu d’essai',source:'Cahier d’essai, page 3',traduction:'Untel'});
 assert.deepEqual(f.voix,[{nom:'Kourel du matin',style:'kurel',source:'Enregistré pour l’essai',accord:'Oui'},{nom:'Untel',style:'rajass',source:'Un autre soir'}]);
 assert.deepEqual(f.inconnus,['FICHE','Éditeur : Personne']);
 assert.deepEqual(f.vers,[V[0],[...B,'',FR[1],''],[...C,PH[2],'','']]);
 assert.deepEqual(f.parties,[[2,'Le soir']]);
});
test('plusieurs œuvres dans un document : ce qui est écrit avant la première vaut pour toutes',()=>{
 const l=F.ouvrir(`Cheikh : Jeu d’essai\nSource : Cahier\n\nTitre : Un\n\n${A.join(' * ')}\n${B.join(' * ')}\n${C.join(' * ')}\n\nTitre : Deux\nSource : Un autre cahier\n${C.join(' * ')}\n${A.join(' * ')}\n${B.join(' * ')}`);
 assert.deepEqual(l.map(f=>[f.champs,f.vers.length]),[[{maitre:'Jeu d’essai',source:'Cahier',titre:'Un'},3],[{maitre:'Jeu d’essai',source:'Un autre cahier',titre:'Deux'},3]]);
});
test('un document sans en-tête reste tel quel, et un pied de page se lit aussi',()=>{
 const s=V.map(v=>v.slice(0,2).join(' * ')+'\n'+v[3]).join('\n\n');
 assert.deepEqual(F.lire(s),[{champs:{},voix:[],corps:s,inconnus:[]}]);
 const [f]=F.lire(s+'\n\nSource : Cahier\nTraduit par : Untel\n');
 assert.deepEqual([f.champs,f.corps.trim()],[{source:'Cahier',traduction:'Untel'},s]);
 assert.deepEqual(F.ouvrir(s)[0].vers,V.map(v=>[v[0],v[1],'',v[3],'']));
});
test('des sous-titres peuvent porter une fiche',()=>{
 const [f]=F.ouvrir(`Titre : Le village\nVoix : Untel, Rajass\n\n1\n00:00:01,000 --> 00:00:04,000\n${A.join(' ')}\n${PH[0]}\n\n2\n00:00:04,000 --> 00:00:08,000\n${B.join(' ')}\n${PH[1]}\n`);
 assert.deepEqual([f.champs.titre,f.voix[0].style,f.vers.map(v=>v.slice(0,3)),f.temps.debuts],['Le village','rajass',V.slice(0,2).map(v=>v.slice(0,3)),[[1000,0],[4000,1]]]);
});
test('ce que l’application écrit, elle le relit exactement',()=>{
 const l=[V,V.map(v=>[v[0],v[1],'','',v[3]]),V.map((v,i)=>i===1?[v[0],'','',v[3],'']:v),[[A[0],'','','','']],V.map(v=>[v[0],'','',v[3],''])];
 for(const vers of l)for(const parties of [[],[[0,'Le matin']]])for(const genre of ['Poème','Traité']){
  const [f]=F.ouvrir(F.ecrire({champs:{titre:'Le village',genre},voix:[{nom:'Untel',style:'kurel',accord:'Oui'}],vers,parties}));
  assert.deepEqual([f.vers,f.parties,f.voix,f.champs],[vers,parties,[{nom:'Untel',style:'kurel',accord:'Oui'}],{titre:'Le village',genre}]);
 }
});
test('le modèle laissé vide ne donne aucun vers, et la consigne montre les mêmes noms',()=>{
 assert.deepEqual([F.lire(F.modele())[0].champs,F.lire(F.modele())[0].corps.trim()],[{},'1\n\n2']);
 assert.deepEqual(F.ouvrir(F.modele()).map(f=>f.vers),[[]]);
 for(const s of F.modele().split('\n').filter(s=>s.endsWith(':')))assert(F.champ(s)&&F.consigne().includes(s),s);
});
test('un nom écrit autrement retrouve son maître, et un inconnu n’en trouve aucun',()=>{
 const dit=s=>F.maitreDe(s,maitres);
 for(const s of ['Cheikh Ahmadou Bamba','Serigne Ahmadu Bamba Mbacké','Serigne Touba','الشيخ أحمد بمبا','cheikh-ahmadou-bamba'])assert.equal(dit(s),'cheikh-ahmadou-bamba',s);
 for(const s of ['El Hadji Malick Sy','Seydi El-Hadj Malick Sy'])assert.equal(dit(s),'el-hadj-malick-sy',s);
 assert.equal(dit('Baye Niass'),'cheikh-ibrahim-niass');
 for(const s of ['','Cheikh','Untel','Mouhamadou Bamba','Babacar Sy','Ibrahim Untel'])assert.equal(dit(s),'',s);
 assert(F.semblables('Jardinun Safihun','Jardinou Safih')>.8&&F.semblables('Le jardin au matin','La barque du pêcheur')<.4);
});
test('l’adresse d’une qaṣîda, d’une voix ou d’un recueil',()=>{
 assert.equal(F.adresse('Le Jardin d’Été — 2ᵉ partie'),'le-jardin-dete-2e-partie');
 assert.equal(F.adresse('Qaṣâ’id du cœur'),'qasaid-du-coeur');
 assert.match(F.adresse('الحديقة'),/^qasida-[a-z0-9]+$/);
 assert.equal(F.adresse('الحديقة'),F.adresse('الْحَدِيقَة'));
 assert.match(F.adresse('Cache'),/^qasida-/);
 assert.equal(F.adresse('Le port',a=>['le-port','le-port-2'].includes(a)),'le-port-3');
 for(const s of ['x'.repeat(300),'—','a','Recueil','é è','-- à --'])assert.match(F.adresse(s),/^[a-z0-9][a-z0-9-]{1,59}$/,s);
});
test('la place dans un recueil',()=>{
 assert.deepEqual([F.place('3'),F.place('3/12'),F.place('Partie 3 sur 12')],[{rang:3},{rang:3,total:12},{rang:3,total:12}]);
 for(const s of ['','deuxième','0','12/3','1 2 3'])assert.equal(F.place(s),null,s);
});
test('d’une fiche à la suivante, rien ne passe ; et une fiche qui ne se lit pas n’empêche pas les autres',()=>{
 const l=[A,B,C].map(v=>v.join(' * ')).join('\n'),champs=s=>F.lire(s).map(f=>f.champs);
 assert.deepEqual(champs(`Titre : Un\nCheikh : Camille\nSource : Cahier\nRecueil : Les heures\n\n${l}\n\nTitre : Deux\n\n${l}`),[{titre:'Un',maitre:'Camille',source:'Cahier',recueil:'Les heures'},{titre:'Deux'}]);
 assert.deepEqual(champs(`Cheikh : Camille\n\nTitre : Un\n\n${l}\n\nTitre : Deux\nCheikh : Maxime\n\n${l}\n\nTitre : Trois\n\n${l}`).map(c=>c.maitre),['Camille','Maxime','Camille']);
 const faute=`1\n00:00:01,000 --> 00:00:04,000\n${A.join(' * ')}\n\n2\n00:0x:04,000 --> 00:00:08,000\n${B.join(' * ')}\n`,lues=F.ouvrir(`Titre : Un\n\n${l}\n\nTitre : Deux\n\n${faute}\nTitre : Trois\n\n${l}`);
 assert.deepEqual(lues.map(f=>[f.champs.titre,f.vers.length,!!f.erreur]),[['Un',3,false],['Deux',0,true],['Trois',3,false]]);
 assert.throws(()=>F.ouvrir(`Titre : Deux\n\n${faute}`),e=>e.message===lues[1].erreur);
});
test('deux titres, deux noms : les mêmes, voisins, ou différents',()=>{
 const t=(a,b)=>{assert.equal(F.titres(a,b),F.titres(b,a));return F.titres(a,b)};
 for(const [a,b] of [['Le jardin au matin','Jardins_au_matin'],['Le jardin II','jardin 02'],['La Barque du pêcheur','barque du pecheur'],['Le groupe','Le grupe']])assert(t(a,b)>=.95,a);
 for(const [a,b] of [['Le jardin','Le jardin 2'],['Le jardin','Le jardin du matin'],['Le port','Le pont']])assert(t(a,b)>=.5&&t(a,b)<.95,a+' '+b);
 for(const [a,b] of [['Le jardin 1','Le jardin 2'],['La route','La rate'],['Le jardin partie 2','Le port'],['','Le jardin']])assert(t(a,b)<.5,a+' '+b);
 for(const [a,b,meme] of [['Kourel du quai','Groupe du quai',true],['Moustapha','Mustafa',true],['','Maxime',true],['Kourel A','Kourel B',false],['Maxime','Dominique',false]])assert.equal(F.memeNom(a,b),meme,a+' '+b);
 assert.deepEqual([F.porte('Le jardin - Kourel A','Kourel A'),F.porte('piste 3','Kourel du port'),F.porte('Le jardin','Kurel')],[true,false,false]);
});
