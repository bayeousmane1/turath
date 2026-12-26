/* Des fichiers choisis d'un coup : à quelle œuvre va chacun. Phrases, noms et durées d'essai. */
const test=require('node:test'),assert=require('node:assert/strict'),L=require('./lot.js'),F=require('./fiche.js');
const QUI=['الْحَارِسُ','الْبَائِعُ','الزَّارِعُ','النَّاسِجُ','التَّاجِرُ','الصَّانِعُ'],FAIT=['يَفْتَحُ الْبَابَ','يَغْسِلُ الثَّوْبَ','يَجْمَعُ الْقَمْحَ','يَحْمِلُ الْمَاءَ','يَكْتُبُ الدَّرْسَ','يَرْسُمُ الْجِسْرَ'],OU=['قُرْبَ النَّهْرِ','تَحْتَ الْجِسْرِ','فَوْقَ الصَّخْرِ','خَلْفَ الْقَصْرِ','عِنْدَ الْفَجْرِ','بَعْدَ الظُّهْرِ'];
const poeme=d=>QUI.map((q,i)=>[`${q} ${FAIT[(i+d)%6]}`,`${FAIT[(i+d+2)%6]} ${OU[(i+2*d)%6]}`]),JARDIN=poeme(0),BARQUE=poeme(3);
const h=ms=>new Date(ms).toISOString().slice(11,23).replace('.',','),srt=(l,pas,suite=l.map((_,i)=>i))=>suite.map((i,k)=>`${k+1}\n${h(k*pas+500)} --> ${h((k+1)*pas)}\n${l[i].join(' * ')}\n`).join('\n');
const texte=(fichier,s)=>({fichier,fiches:F.ouvrir(s)}),son=(fichier,duree=0)=>({fichier,duree}),dit=o=>({titre:o.champs.titre,propose:o.propose,vers:o.vers.length,voix:o.voix.map(v=>[v.nom||v.propose,v.style,v.son,v.temps?.debuts.length||0])});

test('deux sous-titres des mêmes vers et leurs deux sons : une œuvre, deux voix, chacune avec son enregistrement',()=>{
 const l=[texte('Le_jardin_au_matin_calibre.srt',srt(JARDIN,5000)),texte('Le_jardin_au_matin_Kourel_du_Soir.srt',srt(JARDIN,7000,[0,0,1,2,3,3,4,5]))],s=[son('Jardin au matin Kourel 1 du Soir.mp3',57200),son('Jardins_au_matin___Rajas_Untel.mp3',31000)];
 const {oeuvres,seuls}=L.reunir(l,s);
 assert.deepEqual(oeuvres.map(dit),[{titre:'',propose:'Le jardin au matin',vers:6,voix:[['Untel','rajass',1,6],['Kourel du Soir','kurel',0,8]]}]);
 assert.deepEqual([seuls,oeuvres[0].voix[1].temps.debuts.map(x=>x[1]),oeuvres[0].fichiers.length],[[],[0,0,1,2,3,3,4,5],2]);
});
test('le texte complet et les sous-titres se complètent, à une lettre près',()=>{
 const complet=`Titre : Le jardin\nCheikh : Jeu d’essai\nSource : Cahier\n\n`+JARDIN.map((v,i)=>`${i+1}\n${v.join(' * ')}\n-\nLigne ${'abcdef'[i]} en français\n`).join('\n'),autre=JARDIN.map(v=>[...v]);autre[2]=[autre[2][0].replace('الْقَمْحَ','الْقَمْحِ'),autre[2][1]];
 const {oeuvres}=L.reunir([texte('voix.srt',srt(autre,5000,[0,1,2,2,3,4,5])),texte('jardin.docx',complet)],[son('voix.m4a',35500)]);
 assert.equal(oeuvres.length,1);
 assert.deepEqual([oeuvres[0].champs,oeuvres[0].vers[2],oeuvres[0].voix[0].son,oeuvres[0].voix[0].temps.debuts.map(x=>x[1])],[{titre:'Le jardin',maitre:'Jeu d’essai',source:'Cahier'},[...JARDIN[2],'','Ligne c en français',''],0,[0,1,2,2,3,4,5]]);
});
test('plusieurs œuvres d’un coup : chaque son va à la sienne, et ce qui est incertain est demandé',()=>{
 const l=[texte('jardin.txt','Titre : Le jardin au matin\n\n'+JARDIN.map(v=>v.join(' * ')).join('\n')),texte('barque.txt','Titre : La barque du pêcheur\nVoix : Groupe du port, Kurel\nSon : piste 7.mp3\n\n'+BARQUE.map(v=>v.join(' * ')).join('\n'))];
 const {oeuvres,seuls}=L.reunir(l,[son('Piste_7.MP3',9e4),son('01 - Le Jardin au Matin - Untel.mp3',8e4),son('enregistrement 12.mp3',7e4)]);
 assert.deepEqual(oeuvres.map(dit),[{titre:'Le jardin au matin',propose:'',vers:6,voix:[['Untel','',1,0]]},{titre:'La barque du pêcheur',propose:'',vers:6,voix:[['Groupe du port','kurel',0,0]]}]);
 assert.deepEqual(seuls,[{son:2,propose:null}]);
});
test('une œuvre déjà là est reconnue, par ses vers ou par le nom d’un son',()=>{
 const ici=[{id:'a',titre:'La barque du pêcheur',vers:BARQUE,voix:[]},{id:'b',titre:'Le jardin au matin',vers:JARDIN,voix:[]}];
 const {oeuvres,seuls}=L.reunir([texte('x.srt',srt(JARDIN,4000))],[son('x.mp3',24200),son('Barque_du_pecheur_Kourel_Untel.mp3',5e4)],ici);
 assert.deepEqual([oeuvres.map(o=>[o.deja,o.voix.map(v=>v.son)]),seuls],[[['b',[0]]],[{son:1,propose:'a'}]]);
 assert.deepEqual(L.reunir([],[son('Le jardin.mp3')],ici).seuls,[{son:0,propose:'b'}]);
 // Son texte est donné de nouveau avec une voix de plus : elle va à lui, il n'y a rien à demander.
 const la=L.reunir([texte('jardin.txt','Titre : Le jardin au matin\n\n'+JARDIN.map(v=>v.join(' * ')).join('\n'))],[son('Le jardin au matin - Groupe du soir.mp3',9e3)],ici);
 assert.deepEqual([la.oeuvres.map(o=>[o.deja,o.voix.map(v=>[v.propose,v.son])]),la.seuls],[[['b',[['Groupe du soir',0]]]],[]]);
});
test('deux titres qui commencent pareil : un son va à celui qu’il porte en entier',()=>{
 const l=[['Le jardin au matin',JARDIN],['Le jardin',BARQUE]].map(([t,v],i)=>texte(i+'.txt',`Titre : ${t}\n\n`+v.map(x=>x.join(' * ')).join('\n')));
 assert.deepEqual(L.reunir(l,[son('Le jardin - Untel.mp3',9e4),son('Le jardin au matin - Untel.mp3',8e4)]).oeuvres.map(o=>o.voix.map(v=>v.son)),[[1],[0]]);
});
test('un son plus court que ses sous-titres n’est pas le leur, et deux textes différents restent deux œuvres',()=>{
 const {oeuvres,seuls}=L.reunir([texte('jardin.srt',srt(JARDIN,5000)),texte('barque.srt',srt(BARQUE,9000))],[son('a.mp3',30100),son('b.mp3',54000),son('c.mp3',12000)]);
 assert.deepEqual([oeuvres.map(o=>o.voix.map(v=>v.son)),seuls],[[[0],[1]],[{son:2,propose:null}]]);
});
test('la page lit les textes un par un, puis place les sons : c’est la même réponse que tout d’un coup',()=>{
 const l=[texte('jardin.txt','Titre : Le jardin au matin\n\n'+JARDIN.map(v=>v.join(' * ')).join('\n')),texte('jardin_Kourel_du_Soir.srt',srt(JARDIN,5000)),texte('barque.srt',srt(BARQUE,9000))];
 const s=[son('Jardin au matin - Rajass Untel.mp3',61000),son('jardin Kourel du Soir.mp3',30200),son('Ouverture.mp3',4000),son('Le puits.mp3',54100)],ici=[{id:'p',titre:'Le puits',vers:poeme(1),voix:[]}];
 const tout=L.reunir(l,s,ici),{oeuvres}=L.reunir(l,[],ici),seuls=L.placer(oeuvres,s,ici);
 assert.deepEqual({oeuvres,seuls},tout);
 // « Jardin au matin - Rajass Untel » dure presque autant que les sous-titres de la barque : son nom dit qu'il n'est pas à elle. « Le puits » non plus, dont l'œuvre est déjà là.
 assert.deepEqual([oeuvres.map(o=>o.voix.map(v=>v.son)),seuls],[[[1,0],[null]],[{son:2,propose:null},{son:3,propose:'p'}]]);
});
test('un titre qui revient n’oblige pas à tout comparer : un vers introuvable suffit',()=>{
 const T=require('./texte.js'),vrai=T.situer;let n=0;
 T.situer=(lus,...x)=>{n+=lus.length;return vrai(lus,...x)};
 try{
  const ici=Array.from({length:40},(_,i)=>({id:'i'+i,titre:'Le jardin',vers:poeme(i%2?1:3)}));
  assert.equal(L.reunir([texte('a.txt','Titre : Le jardin\n\n'+JARDIN.map(v=>v.join(' * ')).join('\n'))],[],ici).oeuvres[0].deja,'');
  assert.equal(n,40);
 }finally{T.situer=vrai}
 // Le même texte, à une lettre près et sans ses deux premiers vers : chaque vers a son rang.
 const autre=JARDIN.slice(2).map(v=>[...v]);autre[1][0]=autre[1][0].slice(0,-2);
 assert.deepEqual([L.places({titre:'',vers:JARDIN},{titre:'',vers:autre}),L.places({titre:'Le jardin',vers:JARDIN},{titre:'Le jardin',vers:BARQUE})],[[2,3,4,5],null]);
});
test('ce que dit le nom d’un fichier',()=>{
 for(const [f,titre,voix,style] of [['01 - Le jardin - Kourel Untel.mp3','Le jardin','Kourel Untel','kurel'],['Le_jardin_au_matin_Rajass_Untel_128kbps.mp3','Le jardin au matin','Untel','rajass'],['Le jardin.srt','Le jardin','',''],['Kourel Untel - Le jardin (1).m4a','Le jardin','Kourel Untel','kurel'],['Le-jardin-final.docx','Le-jardin-final','','']])assert.deepEqual(L.nomme(f),{titre,voix,style},f);
 for(const f of ['12.docx','Document (3).docx','Nouveau document Microsoft Word.docx','AUD-20261226-WA0003.opus','WhatsApp Audio 2026-12-26 at 10.11.12.ogg','Enregistrement 12.m4a','Document sans titre.docx','Rec_0001.wav','REC001.mp3','Nouvel enregistrement 5.m4a','Mémo vocal 3.m4a','Voix 001.m4a'])assert.deepEqual(L.nomme(f),{titre:'',voix:'',style:''},f);
 assert.equal(L.nomme('Le document perdu.docx').titre,'Le document perdu');
 // Un fichier téléchargé : ce qui décrit le document s'en va, et l'accent perdu en route ne laisse pas un bout de mot.
 for(const f of ['Le_jardin______________Rajas_Dominique_Untel_Khassida_Lyrics_Arabe_et_Phon_tique.mp3','Le jardin - Rajass Dominique Untel (paroles, arabe et phonétique).mp3'.replace(/[(),]/g,''),'Le jardin Rajass Dominique Untel arabe & phone\u0301tique.mp3'])assert.deepEqual(L.nomme(f),{titre:'Le jardin',voix:'Dominique Untel',style:'rajass'},f);
 assert.equal(L.lisible('Le jour et la nuit.txt'),'Le jour et la nuit');
 // « Rec » a les consonnes de « barque », moins une : ce n'est pas un titre pour autant.
 assert.deepEqual(L.reunir([{fichier:'a.docx',document:'',fiches:[{champs:{titre:'La barque'},voix:[],inconnus:[],vers:BARQUE,parties:[],relire:[]}]},{fichier:'b.docx',document:'',fiches:[{champs:{titre:'Le jardin'},voix:[],inconnus:[],vers:JARDIN,parties:[],relire:[]}]}],[{fichier:'Rec_0001.wav',duree:3000}]).seuls,[{son:0,propose:null}]);
 // Ni le nom d'une voix : « piste » a les consonnes de « port », à une près. C'est la durée qui dit laquelle attendait ce son.
 const attend=(nom,fin)=>({nom,style:'',fichier:'',de:'',son:null,temps:{debuts:[[200,0]],fin}}),o={champs:{titre:'La barque'},propose:'',voix:[attend('Kourel du port',7700),attend('Untel',12900)]};
 L.placer([o],[son('piste.wav',13000)]);assert.deepEqual(o.voix.map(v=>v.son),[null,0]);
 assert.equal(L.nomme('Le jardin Untel.mp3','Le jardin').voix,'Untel');
});

/* Une œuvre et ses vers, écrits comme dans une fiche. */
const fiche=(titre,v,voix='',f=titre+'.docx')=>texte(f,`Titre : ${titre}\n${voix}\n`+v.map(x=>x.join(' * ')).join('\n')),AUTRE='مَعَ الْأَصْدِقَاءِ بَعْدَ الْمَطَرِ';
const range=(titres,noms,ici)=>{const {oeuvres,seuls}=L.reunir(titres.map((t,i)=>fiche(t,poeme(i),'',i+'.docx')),noms.map(n=>son(n,9e4)),ici);return [oeuvres.map(o=>o.voix.map(v=>noms[v.son])),seuls.map(x=>[noms[x.son],x.propose])]};
test('des titres voisins gardent chacun leur enregistrement, et ce qui ressemble seulement est demandé',()=>{
 const chacun=(...l)=>assert.deepEqual(range(l,l.map(t=>t+'.mp3').reverse()),[l.map(t=>[t+'.mp3']),[]],l.join(', '));
 chacun('La route','La rate');chacun('Le jardin I','Le jardin II','Le jardin III');chacun('Leçon 1','Leçon 2','Leçon 10');chacun('Le sel','La salle','Le soleil');chacun('Le port','Le port de pêche');
 assert.deepEqual(range(['Le jardin 2','La route'],['Le jardin II - Untel.mp3','Jardins 02.mp3','La Rouute.mp3']),[[['Le jardin II - Untel.mp3','Jardins 02.mp3'],['La Rouute.mp3']],[]]);
 // Aussi bien l'un que l'autre : rien n'est proposé. Un mot de plus, une suite, un mot qui ressemble : la page propose, et demande.
 assert.deepEqual(range(['Le port de pêche','Le port de plaisance'],['Le port - Groupe du soir.mp3']),[[[],[]],[['Le port - Groupe du soir.mp3',null]]]);
 assert.deepEqual(range(['Le port','Le jardin'],['Le jardin partie 2.mp3','Le jardin - Partie 2.mp3','Le jardin du matin.mp3','Le pont.mp3','La rive.mp3']),[[[],[]],[['Le jardin partie 2.mp3',1],['Le jardin - Partie 2.mp3',1],['Le jardin du matin.mp3',1],['Le pont.mp3',0],['La rive.mp3',null]]]);
 assert.deepEqual(range(['Le puits'],['Le jardin partie 2.mp3'],[{id:'j',titre:'Le jardin',vers:BARQUE}]),[[[]],[['Le jardin partie 2.mp3','j']]]);
 // Deux œuvres du même titre : le nom de leur fichier les départage.
 const l=[fiche('Le jardin',JARDIN,'','Jardin de Camille.docx'),fiche('Le jardin',BARQUE,'','Jardin de Maxime.docx')],{oeuvres,seuls}=L.reunir(l,[son('Jardin de Maxime.mp3',9e4),son('Le jardin.mp3',8e4)]);
 assert.deepEqual([oeuvres.map(o=>o.voix.map(v=>v.son)),seuls],[[[],[0]],[{son:1,propose:null}]]);
});
test('un son sans nom va à la seule œuvre, une fois ; il ne part pas chez la suivante, et un son qui nomme autre chose non plus',()=>{
 const o=()=>L.reunir([fiche('Le jardin',JARDIN)],[]).oeuvres,s=[son('AUD-20260101-WA0007.opus',5000),son('Le moulin.mp3',5000)];
 assert.deepEqual(L.placer(o(),s),[{son:1,propose:null}]);
 assert.deepEqual(L.placer(o(),s,[],new Set([0])).map(x=>x.son),[0,1]);
});
test('un enregistrement qui nomme une autre voix n’en prend ni le nom ni les temps',()=>{
 const voix=(l,s)=>L.reunir(l,s).oeuvres.map(o=>o.voix.map(v=>[v.nom||v.propose,v.style,v.son,!!v.temps]));
 for(const ms of [30500,9e4])assert.deepEqual(voix([fiche('Le jardin',JARDIN),texte('Le jardin - Maxime.srt',srt(JARDIN,5000))],[son('Le jardin - Dominique.mp3',ms)]),[[['Maxime','',null,true],['Dominique','',0,false]]]);
 assert.deepEqual(voix([fiche('Le jardin',JARDIN,'Voix : Maxime, Rajass')],[son('Le jardin - Dominique.mp3',9e4)]),[[['Maxime','rajass',null,false],['Dominique','',0,false]]]);
 // La même voix, écrite autrement ; ou un nom de fichier qui ne la nomme pas : c'est la sienne.
 assert.deepEqual(voix([fiche('Le jardin',JARDIN,'Voix : Moustapha Untel')],[son('Le jardin - Mustafa Untel.mp3',9e4)]),[[['Moustapha Untel','',0,false]]]);
 assert.deepEqual(voix([fiche('Le jardin',JARDIN,'Voix : Maxime, Rajass')],[son('Le jardin.mp3',9e4)]),[[['Maxime','rajass',0,false]]]);
});
test('sans nom, deux sous-titres de durées voisines : la page demande à laquelle des deux œuvres va le son',()=>{
 const l=[texte('Le jardin.srt',srt(JARDIN,5000)),texte('Le port.srt',srt(BARQUE,5200))],s=[son('AUD-20260101-WA0007.opus',30400)];
 assert.deepEqual([L.reunir(l,s).oeuvres.map(o=>o.voix.map(v=>v.son)),L.reunir(l,s).seuls],[[[null],[null]],[{son:0,propose:null}]]);
 assert.deepEqual(L.reunir([l[0],texte('Le port.srt',srt(BARQUE,9000))],s).oeuvres.map(o=>o.voix.map(v=>v.son)),[[0],[null]]);
});
test('la fiche nomme sa voix, le son et ses sous-titres arrivent avec : une seule voix, avec son nom, son enregistrement et ses temps',()=>{
 const voix=(dites,fichiers)=>L.reunir([fiche('Le jardin',JARDIN,dites),...fichiers.map(([f,pas])=>texte(f+'.srt',srt(JARDIN,pas)))],fichiers.map(([f,pas])=>son(f+'.mp3',6*pas+100))).oeuvres.map(o=>o.voix.map(v=>[v.nom,v.style,v.son,v.temps?.fin]));
 assert.deepEqual(voix('Voix : Kourel A, Kurel',[['Le jardin - Kourel A',5000]]),[[['Kourel A','kurel',0,30000]]]);
 assert.deepEqual(voix('Voix : Groupe du quai, Kurel\nSon : jardin.mp3',[['jardin',5000]]),[[['Groupe du quai','kurel',0,30000]]]);
 assert.deepEqual(voix('Voix : Groupe du quai, Kurel',[['jardin',5000]]),[[['Groupe du quai','kurel',0,30000]]]);
 assert.deepEqual(voix('Voix : Kourel A, Kurel\nVoix : Maxime, Rajass',[['Le jardin - Maxime',7000],['Le jardin - Kourel A',5000]]),[[['Kourel A','kurel',1,30000],['Maxime','rajass',0,42000]]]);
});
test('deux versions du même texte : la dernière donnée l’emporte, et la page sait combien de vers diffèrent',()=>{
 const change=(i,v)=>JARDIN.map((x,j)=>j===i?v:x),lu=(...l)=>L.reunir(l,[]).oeuvres.map(o=>[o.vers.length,o.vers[1][1],o.ecarts]);
 const neuf=change(1,[JARDIN[1][0],AUTRE]);
 assert.deepEqual(lu(fiche('Le jardin',JARDIN),fiche('Le jardin',neuf,'','Le jardin (1).docx')),[[6,AUTRE,[{fichier:'Le jardin.docx',n:1}]]]);
 // Un vers de moins : c'est la même œuvre, et le texte le plus long est gardé. Les temps des sous-titres suivent les vers qui restent.
 assert.deepEqual(lu(fiche('Le jardin',JARDIN.filter((_,i)=>i!==3)),fiche('Le jardin',JARDIN,'','cahier.docx')),[[6,JARDIN[1][1],[{fichier:'Le jardin.docx',n:1}]]]);
 const {oeuvres:[o]}=L.reunir([fiche('Le jardin',neuf),texte('Le jardin.srt',srt(JARDIN,5000,[0,1,2,3,1,4,5]))],[]);
 assert.deepEqual([o.vers[1][1],o.voix[0].temps.debuts.map(x=>x[1]),o.ecarts],[AUTRE,[0,1,2,3,1,4,5],[]]);
 assert.deepEqual(L.places({titre:'Le jardin',ecrit:true,vers:JARDIN},{titre:'Le jardin',ecrit:true,vers:[JARDIN[0],[AUTRE,''],...JARDIN.slice(1)]}),[0,undefined,1,2,3,4,5]);
});
test('un extrait qui porte son propre titre reste une œuvre ; sans titre, il rejoint le texte entier',()=>{
 const n=(...l)=>L.reunir(l,[]).oeuvres.map(o=>[o.champs.titre,o.vers.length]);
 assert.deepEqual(n(fiche('Le jardin',JARDIN),fiche('La clôture',JARDIN.slice(1,4))),[['Le jardin',6],['La clôture',3]]);
 assert.deepEqual(n(fiche('Le jardin',JARDIN),texte('extrait.txt',JARDIN.slice(1,4).map(v=>v.join(' * ')).join('\n'))),[['Le jardin',6]]);
 assert.equal(L.reunir([fiche('La clôture',JARDIN.slice(1,4))],[],[{id:'j',titre:'Le jardin',vers:JARDIN}]).oeuvres[0].deja,'');
 // Les mêmes vers, tous, sous un autre titre : c'est la même.
 assert.equal(L.reunir([fiche('Le jardin, copie',JARDIN)],[],[{id:'j',titre:'La clôture',vers:JARDIN}]).oeuvres[0].deja,'j');
});
test('un message collé : ses marques s’en vont, et sa première ligne n’est qu’une proposition',()=>{
 const l=JARDIN.map(v=>v.join(' * ')),lu=s=>{const [o,...reste]=L.reunir([texte('texte 1',s)],[]).oeuvres;assert.equal(reste.length,0);return [o.champs.titre,o.propose,o.ligne,o.vers.length,o.vers[0][0]===JARDIN[0][0],o.parties.length,o.relire.filter(r=>!r[0]).length]};
 const attendu=['','Le marché du matin',true,6,true,0,0];
 assert.deepEqual(lu('Le marché du matin\n\n'+l.join('\n')),attendu);
 assert.deepEqual(lu('*Le marché du matin*\n\n'+l.join('\n')),attendu);
 assert.deepEqual(lu('Bonjour, voici le texte dont je t’ai parlé :\n\nLe marché du matin\n\n'+l.join('\n')),attendu);
 assert.deepEqual(lu('[12/12/2026 21:03] Camille: Le marché du matin\n'+l.map((s,i)=>`[12/12/2026, 21:0${i}:15] Camille Untel : ${s}`).join('\n')),attendu);
 assert.deepEqual(lu('12/12/2026 à 21:03 - Camille : '+l.join('\n')),['','',false,6,true,0,0]);
 assert.deepEqual(lu('*Titre* : _Le marché du matin_\n\n'+l.join('\n')),['Le marché du matin','',false,6,true,0,0]);
});
