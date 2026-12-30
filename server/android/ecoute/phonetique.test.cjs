const test=require('node:test'),assert=require('node:assert/strict'),P=require('./phonetique.js');
const lire=(t,haltes)=>P.verset(t.split(' '),haltes).join(' ');

test('un mot écrit donne un mot à lire, et les mots se lient',()=>{
 const l='بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'.split(' ');
 assert.deepEqual(P.verset(l),['bismi','llâhi','r-raḥmâni','r-raḥîm']);
 assert.equal(lire('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ'),'al-ḥamdu li-llâhi rabbi l-ʿâlamîn');
 assert.equal(lire('مَـٰلِكِ يَوْمِ ٱلدِّينِ'),'mâliki yawmi d-dîn');
});

test('à la fin du verset, et là où la voix respire, le mot prend sa forme d’arrêt',()=>{
 const t='قُلْ هُوَ ٱللَّهُ أَحَدٌ';
 assert.equal(lire(t),'qul huwa llâhu aḥad');
 assert.equal(lire(t,[1]),'qul hû allâhu aḥad');      // il s'arrête après « huwa », puis reprend sur le Nom
 assert.equal(lire('وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ'),'walam yakun lahû kufuwan aḥad');
 assert.equal(lire('أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ'),'alam nashraḥ laka ṣadrak');
});

test('les lettres isolées se nomment',()=>{
 assert.equal(lire('الٓمٓ'),'alif lâm mîm');
 assert.equal(lire('كٓهيعٓصٓ'),'kâf hâ yâ ʿayn ṣâd');
 assert.equal(lire('طه'),'ṭâ hâ');
});

test('la hamza qui suit l’alif de liaison s’entend',()=>{
 assert.equal(lire('ٱلَّذِى ٱؤْتُمِنَ أَمَـٰنَتَهُۥ'),'alladhi ʾtumina amânatah');
 assert.equal(lire('ٱئْتُونِى بِهِۦٓ'),'îtûnî bih');
});

test('l’imâla de Hafs, et le pluriel de liaison',()=>{
 assert.match(lire('بِسْمِ ٱللَّهِ مَجْر۪ىٰهَا وَمُرْسَىٰهَآ'),/^bismi llâhi majrêhâ wamursâhâ$/);
 assert.equal(lire('ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ'),'ihdina ṣ-ṣirâṭa l-mustaqîm');
});

test('un verset vide, un signe seul : rien ne casse',()=>{
 assert.deepEqual(P.verset([]),[]);
 assert.equal(P.mot('۞',true,true,false),'');
});
