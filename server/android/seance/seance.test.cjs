// Essais des règles de la Séance, sans navigateur : node --test seance.test.cjs. Les textes sont inventés.
const test=require('node:test'),assert=require('node:assert/strict'),S=require('./coeur.js');
const etape=(id,t,o={})=>({id,t,h:'',k:'',c:'',...o});
const base=(o={})=>({t:'Veillée du jeudi',g:'Cercle des Jardins',l:'Salle du marché',n:'',d:'2026-12-31',j:-1,h:'21:00',e:[etape('ouverture1','Ouverture'),etape('kamil00001','Khatm Kamil',{k:'k',c:'ABC234'}),etape('dollu00001','Dollu',{k:'d'})],...o});
const adm='A'.repeat(24);

test('une fiche correcte est rendue propre, avec toutes ses clés',()=>{
 const f=S.fiche({t:'  Veillée   du\tjeudi ',e:[{id:'ouverture1',t:' Ouverture '}]});
 assert.deepEqual(f,{t:'Veillée du jeudi',g:'',l:'',n:'',d:'',j:-1,h:'',e:[{id:'ouverture1',t:'Ouverture',h:'',k:'',c:''}]});
 assert.deepEqual(S.fiche(base()),base());
 assert.equal(S.fiche(base({t:'x'.repeat(90)})).t.length,60);
 assert.equal(S.fiche(base({n:'a\u202eb\u0007c'})).n,'a b c');
});
test('les fiches mal formées sont refusées',()=>{
 const refus=[null,[],'x',{},base({t:'A'}),base({t:42}),base({t:'voir https://exemple.fr'}),base({g:'www.exemple.fr/x'}),base({l:'site.fr/plan'}),base({n:'ici : exemple.org/a'}),
  base({d:'2026-02-30'}),base({d:'2025-02-29'}),base({d:'31/12/2026'}),base({d:'2026-12-31',j:4}),base({j:7}),base({j:1.500}),base({j:'4'}),base({h:'24:00'}),base({h:'9:00'}),
  base({e:[]}),base({e:'x'}),base({e:Array.from({length:25},(_,i)=>etape('etape'+String(i).padStart(3,'0'),'Étape'))}),
  base({e:[etape('court','A')]}),base({e:[etape('ouverture1','A'),etape('ouverture1','B')]}),base({e:[etape('ouverture1','')]}),base({e:[etape('ouverture1','a.fr/b')]}),
  base({e:[etape('ouverture1','A',{k:'z'})]}),base({e:[etape('ouverture1','A',{c:'ABC234'})]}),base({e:[etape('ouverture1','A',{k:'k',c:'abc234'})]}),
  base({e:[etape('ouverture1','A',{h:'25:00'})]}),base({e:[etape('ouverture1',7)]}),base({e:[null]})];
 refus.forEach((x,i)=>assert.equal(S.fiche(x),null,'cas '+i));
 assert.ok(S.fiche(base({d:'2028-02-29'})));
 assert.ok(S.fiche(base({d:'',j:4})));
 assert.equal(S.fiche(base({e:Array.from({length:24},(_,i)=>etape('etape'+String(i).padStart(3,'0'),'Étape'))})).e.length,24);
});
test('une fiche neuve est acceptable dès qu’elle a un titre',()=>{
 const f=S.neuve();
 assert.equal(S.fiche(f),null);
 const g=S.fiche({...f,t:'Veillée'});
 assert.deepEqual(g.e.map(x=>x.k),['','k','d','q','']);
 assert.equal(new Set(g.e.map(x=>x.id)).size,5);
});
test('le serveur rejoué : créer, modifier, pointer, et seul l’organisateur écrit',()=>{
 assert.deepEqual(S.serveur.creer({admin:'court',f:base()},'ABCDEF'),{e:'bad'});
 assert.deepEqual(S.serveur.creer({admin:adm,f:base({t:''})},'ABCDEF'),{e:'bad'});
 const R=S.serveur.creer({admin:adm,f:base()},'ABCDEF');
 assert.deepEqual(S.serveur.etat(R,false),{c:'ABCDEF',v:1,cur:'',f:base(),chef:0});
 assert.deepEqual(S.serveur.pointer(R,{admin:'B'.repeat(24),id:'ouverture1'}),{e:'bad'});
 assert.deepEqual(S.serveur.pointer(R,{admin:adm,id:'inconnue01'}),{e:'bad'});
 assert.deepEqual(S.serveur.pointer(R,{admin:adm}),{e:'bad'});
 assert.equal(S.serveur.pointer(R,{admin:adm,id:'kamil00001'}).cur,'kamil00001');
 // Modifier garde l'étape en cours si elle existe toujours, sinon l'oublie.
 let e=S.serveur.poser(R,{admin:adm,f:base({t:'Veillée du vendredi'})});
 assert.deepEqual([e.v,e.cur,e.f.t,e.chef],[3,'kamil00001','Veillée du vendredi',1]);
 e=S.serveur.poser(R,{admin:adm,f:base({e:[etape('ouverture1','Ouverture')]})});
 assert.deepEqual([e.v,e.cur],[4,'']);
 assert.deepEqual(S.serveur.poser(R,{admin:adm,f:base({t:'A'})}),{e:'bad'});
 assert.deepEqual(S.serveur.poser(R,{admin:'B'.repeat(24),f:base()}),{e:'bad'});
 assert.equal(S.serveur.pointer(R,{admin:adm,id:''}).cur,'');
 assert.equal(R.v,5);
});
test('le programme : rang de l’étape en cours, étape suivante, puis plus rien',()=>{
 const f=base();
 assert.equal(S.rang(f,''),-1);assert.equal(S.rang(f,'dollu00001'),2);assert.equal(S.rang(f,'absente001'),-1);
 assert.equal(S.suivante(f,''),'ouverture1');assert.equal(S.suivante(f,'ouverture1'),'kamil00001');assert.equal(S.suivante(f,'dollu00001'),'');
 assert.deepEqual(S.briques(f).map(x=>x.id),['kamil00001','dollu00001']);
});
test('quand : une date, ou la prochaine fois d’un rendez-vous de chaque semaine',()=>{
 const jeudi=new Date(2026,11,24,10).getTime();          // jeudi 24 décembre 2026
 assert.deepEqual(S.quand(base(),jeudi),{sorte:'date',jour:'2026-12-31',aujourdhui:false,passe:false});
 assert.deepEqual(S.quand(base({d:'2026-12-24'}),jeudi),{sorte:'date',jour:'2026-12-24',aujourdhui:true,passe:false});
 assert.equal(S.quand(base({d:'2026-12-23'}),jeudi).passe,true);
 assert.deepEqual(S.quand(base({d:'',j:4}),jeudi),{sorte:'semaine',jour:'2026-12-24',aujourdhui:true,passe:false});
 assert.equal(S.quand(base({d:'',j:5}),jeudi).jour,'2026-12-25');
 assert.equal(S.quand(base({d:'',j:3}),jeudi).jour,'2026-12-30');
 assert.equal(S.quand(base({d:'',j:5}),new Date(2026,11,31,23,59).getTime()).jour,'2027-01-01');
 assert.equal(S.quand(base({d:''}),jeudi),null);
});
test('l’étape en cours s’efface trois jours après la date',()=>{
 const f=base({d:'2026-12-31'}),id=f.e[1].id,le=(j,h,m)=>new Date(2026,11,j,h,m).getTime();
 assert.equal(S.encours(f,id,le(30,20,0)),1);assert.equal(S.encours(f,id,le(31,23,59)),1);
 // Une veillée qui passe minuit, ou une rencontre de plusieurs jours, garde son étape ; ensuite elle est finie, même si personne ne l’a dit.
 assert.equal(S.encours(f,id,le(32,0,30)),1);assert.equal(S.encours(f,id,le(33,15,0)),1);assert.equal(S.encours(f,id,le(34,23,59)),1);
 assert.equal(S.encours(f,id,le(35,0,1)),-1);assert.equal(S.encours(f,id,le(41,20,0)),-1);
 assert.equal(S.encours(f,'',le(31,21,0)),-1);
 // Chaque semaine, ou sans date : rien ne permet de dire qu’elle est finie.
 assert.equal(S.encours(base({d:'',j:4}),id,le(41,20,0)),1);assert.equal(S.encours(base({d:''}),id,le(41,20,0)),1);
});
test('la date en clair',()=>{
 const jeudi=new Date(2026,11,24,10).getTime(),mots={chaque:j=>'Chaque '+j};
 assert.equal(S.direQuand(base(),jeudi,'fr',mots),'Jeudi 31 décembre · 21:00');
 assert.equal(S.direQuand(base({d:'2027-01-07',h:''}),jeudi,'fr',mots),'Jeudi 7 janvier 2027');
 assert.equal(S.direQuand(base({d:'',j:4}),jeudi,'fr',mots),'Chaque jeudi · 21:00');
 assert.equal(S.direQuand(base({d:''}),jeudi,'fr',mots),'21:00');
 assert.equal(S.direQuand(base({d:'',h:''}),jeudi,'fr',mots),'');
 assert.equal(S.direQuand(base(),jeudi,'en',{chaque:j=>'Every '+j}),'Thursday, December 31 · 21:00');
});
test('le rendez-vous pour l’agenda : heure, journée entière, répétition, lignes courtes',()=>{
 const jeudi=new Date(2026,11,24,10).getTime(),adresse='https://exemple.test/s/#ABCDEF';
 let a=S.agenda(base({l:'Salle du marché, porte 2; au fond'}),'ABCDEF',adresse,jeudi);
 const lignes=a.split('\r\n');
 assert.equal(lignes[0],'BEGIN:VCALENDAR');assert.equal(lignes[lignes.length-2],'END:VCALENDAR');assert.equal(lignes[lignes.length-1],'');
 assert.ok(lignes.includes('DTSTART:20261231T210000')&&lignes.includes('DURATION:PT2H')&&lignes.includes('UID:seance-ABCDEF@turath')&&lignes.includes('URL:'+adresse));
 assert.ok(lignes.includes('SUMMARY:Veillée du jeudi · Cercle des Jardins')&&lignes.includes('LOCATION:Salle du marché\\, porte 2\\; au fond'));
 assert.ok(!a.includes('RRULE'));
 a=S.agenda(base({h:''}),'ABCDEF',adresse,jeudi);
 assert.ok(a.includes('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n')&&!a.includes('DURATION'));
 a=S.agenda(base({d:'',j:5}),'ABCDEF',adresse,jeudi);
 assert.ok(a.includes('DTSTART:20261225T210000\r\nDURATION:PT2H\r\nRRULE:FREQ=WEEKLY;BYDAY=FR\r\n'));
 assert.equal(S.agenda(base({d:''}),'ABCDEF',adresse,jeudi),'');
 assert.equal(S.agenda(base(),'abc',adresse,jeudi),'');
 // Un long titre en écriture arabe est replié : aucune ligne ne dépasse 75 octets, et le texte se retrouve entier.
 const long='بستان الصباح على طريق النور وماء الشجرة في سكون السفر الطويل';
 a=S.agenda(base({t:long.slice(0,60),g:long.slice(0,60)}),'ABCDEF',adresse,jeudi);
 for(const l of a.split('\r\n'))assert.ok(Buffer.byteLength(l)<=75,l);
 assert.ok(a.replace(/\r\n /g,'').includes('SUMMARY:'+long.slice(0,60)+' · '+long.slice(0,60)));
});
test('le rendez-vous pour l’agenda d’Android',()=>{
 const jeudi=new Date(2026,11,24,10).getTime();
 assert.deepEqual(S.rendezvous(base(),jeudi),{titre:'Veillée du jeudi · Cercle des Jardins',lieu:'Salle du marché',entier:false,regle:'',debut:new Date(2026,11,31,21).getTime(),fin:new Date(2026,11,31,23).getTime()});
 assert.deepEqual(S.rendezvous(base({h:'',g:''}),jeudi),{titre:'Veillée du jeudi',lieu:'Salle du marché',entier:true,regle:'',debut:Date.UTC(2026,11,31),fin:Date.UTC(2027,0,1)});
 assert.equal(S.rendezvous(base({d:'',j:5}),jeudi).regle,'FREQ=WEEKLY;BYDAY=FR');
 assert.equal(S.rendezvous(base({d:''}),jeudi),null);
});
test('un code tapé ou un lien collé',()=>{
 assert.equal(S.extraire(' abc234 '),'ABC234');
 assert.equal(S.extraire('https://exemple.test/s/#ABC234'),'ABC234');
 assert.equal(S.extraire('https://exemple.test/s/#ABC234/'),'');
 assert.equal(S.extraire('ABCDEFG'),'');assert.equal(S.extraire('ABC1DE'),'');assert.equal(S.extraire(null),'');
});
test('l’invitation pour WhatsApp',()=>{
 const t=S.invitation(base({t:'Veillée *du* jeudi'}),'https://exemple.test/s/#ABCDEF','Jeudi 31 décembre · 21:00');
 assert.equal(t,'*Veillée du jeudi* · Cercle des Jardins\nJeudi 31 décembre · 21:00\nSalle du marché\n\nProgramme, Khatm Kamil, Dollu : un seul lien, sans application.\nhttps://exemple.test/s/#ABCDEF');
 assert.equal(S.invitation({...base({g:'',l:''}),e:[etape('ouverture1','Ouverture')]},'L',''),'*Veillée du jeudi*\n\nProgramme : un seul lien, sans application.\nL');
});
test('codes, jetons et hasard',()=>{
 assert.ok(S.code('ABC234')&&!S.code('ABCDE1')&&!S.code('ABCDEO')&&!S.code('abc234'));
 assert.ok(S.jeton(S.secret())&&S.secret()!==S.secret());
 let g=1;const alea=()=>(g=(g*48271)%2147483647)/2147483647;
 assert.match(S.hasard(8,alea),/^[a-z2-9]{8}$/);assert.ok(S.repere(S.hasard(8)));
});
