/* Carnet de douas : les règles et le coffre, sans navigateur. Les textes d'essai sont inventés et sans portée religieuse. */
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./coeur.js'),K=require('./coffre.js');

const le=(a,mo,j,h=12,mi=0)=>new Date(a,mo-1,j,h,mi,0,0).getTime();
const VEN=le(2026,12,25,14),JEU=le(2026,12,24,14);          // un vendredi et un jeudi, à 14 h
/* Un carnet d'essai : cinq intentions écrites dans l'ordre. */
function carnet(){
 let m=C.vide();
 const poser=(d,id,t=JEU)=>{const r=C.ajouter(m,d,t,id);assert.ok(r.m,JSON.stringify(r));m=r.m};
 poser({t:'Texte d’essai numéro un',pour:'parents',moments:['fajr','nuit']},'aaaaaa01');
 poser({t:'Texte d’essai numéro deux',pour:'etudes',moments:['vendredi']},'aaaaaa02');
 poser({t:'Texte d’essai numéro trois',pour:'Mon atelier'},'aaaaaa03');
 poser({t:'Texte d’essai numéro quatre',moments:['nuit']},'aaaaaa04');
 poser({t:'',verset:'94:5',pour:'sante',moments:['fajr']},'aaaaaa05');
 return m;
}

test('un carnet neuf a Fajr, Vendredi et Nuit, sans heure ni rappel',()=>{
 const m=C.vide();
 assert.deepEqual(m.moments.map(x=>x.id),['fajr','vendredi','nuit']);
 assert.deepEqual(m.moments.map(x=>x.jours.length),[7,1,7]);
 assert.deepEqual(m.moments[1].jours,[5]);
 assert.ok(m.moments.every(x=>x.heure===''&&x.rappel===false));
 assert.deepEqual(m.reglages,{discret:true,verrou:1,vu:false});
 assert.deepEqual(m.intentions,[]);
});

test('ce qui est lu est nettoyé, jamais deviné',()=>{
 const m=C.net({intentions:[
  {id:'bbbbbb01',t:'  Une ligne\r\n\r\n\r\n\r\nPuis une autre \t fin\u0007  ',pour:'  Mes   voisins  et bien plus que vingt-huit signes  ',moments:['nuit','inconnu','nuit'],cree:5,etat:'bizarre',merci:'non',quand:9,verset:'2:999',date:'2026-02-30',alerte:'25:00'},
  {id:'bbbbbb01',t:'le même repère une seconde fois'},
  {id:'X',t:'repère refusé'},
  {id:'bbbbbb02',t:'   '},
  {id:'bbbbbb03',t:'',verset:'0:5'},
  {id:'bbbbbb04',t:'a'.repeat(5000),etat:'exaucee',merci:' merci '+'b'.repeat(900),quand:7,date:'2026-03-01',alerte:'07:05'},
  null,'texte',42
 ],moments:[{id:'nuit',nom:'Autre nom',jours:[1],heure:'21:30',rappel:true},{id:'fajr',heure:'5:30',rappel:true},{id:'mabc123',nom:'  Après  le travail ',jours:[9,1,1,3,-1],heure:'18:00'},{id:'trop court',nom:'x'},{id:'mabc124',nom:''}],
 reglages:{discret:false,verrou:7,vu:1},autre:'ignoré'});
 assert.deepEqual(m.intentions.map(i=>i.id),['bbbbbb01','bbbbbb04']);
 const a=m.intentions[0];
 assert.equal(a.t,'Une ligne\n\nPuis une autre fin');
 assert.equal(a.pour,'Mes voisins et bien plus que');
 assert.deepEqual(a.moments,['nuit']);
 assert.equal(a.etat,'cours');
 assert.ok(!('merci' in a)&&!('quand' in a)&&!('verset' in a)&&!('date' in a)&&!('alerte' in a));
 const b=m.intentions[1];
 assert.equal(b.t.length,C.TEXTE);
 assert.equal(b.merci.length,C.MERCI);
 assert.equal(b.quand,7);
 assert.equal(b.date,'2026-03-01');assert.equal(b.alerte,'07:05');
 // Fajr, Vendredi et Nuit gardent leur nom et leurs jours ; seule l'heure choisie est reprise.
 assert.deepEqual(m.moments.map(x=>[x.id,x.nom,x.jours.join(''),x.heure,x.rappel]),[
  ['fajr','Fajr','0123456','',false],['vendredi','Vendredi','5','',false],['nuit','Nuit','0123456','21:30',true],['mabc123','Après le travail','13','18:00',false]]);
 assert.deepEqual(m.reglages,{discret:false,verrou:1,vu:true});
 assert.deepEqual(C.net('n’importe quoi'),C.vide());
 assert.deepEqual(C.net([1,2]),C.vide());
});

test('écrire : un texte ou un verset suffit, le vide est refusé',()=>{
 let m=C.vide();
 assert.deepEqual(C.ajouter(m,{t:'   '},JEU,'cccccc01'),{e:'vide'});
 assert.deepEqual(C.ajouter(m,{t:'x',date:'2026-12-31'},JEU,'pas bon'),{e:'vide'});
 const r=C.ajouter(m,{t:'Un texte',pour:'famille',moments:['fajr','ailleurs'],verset:'2:186',date:'2026-12-31',alerte:'08:15'},JEU,'cccccc01');
 assert.deepEqual(r.m.intentions[0],{id:'cccccc01',t:'Un texte',pour:'famille',moments:['fajr'],cree:JEU,maj:JEU,etat:'cours',verset:'2:186',date:'2026-12-31',alerte:'08:15'});
 assert.equal(m.intentions.length,0,'le carnet d’avant n’est pas touché');
 assert.deepEqual(C.ajouter(r.m,{t:'deux fois le même repère'},JEU,'cccccc01'),{e:'bad'});
 const seul=C.ajouter(m,{verset:'112:1'},JEU,'cccccc02');
 assert.equal(seul.m.intentions[0].t,'');assert.equal(seul.m.intentions[0].verset,'112:1');
 // Une alerte sans date n'a pas de sens : elle n'est pas gardée.
 assert.ok(!('alerte' in C.ajouter(m,{t:'x',alerte:'08:00'},JEU,'cccccc03').m.intentions[0]));
 let plein=m;
 for(let i=0;i<C.MAX;i++)plein=C.ajouter(plein,{t:'n'+i},JEU,'p'+String(i).padStart(6,'0')).m;
 assert.deepEqual(C.ajouter(plein,{t:'une de trop'},JEU,'cccccc09'),{e:'plein'});
 assert.match(C.repere(),/^[a-z0-9]{8}$/);
 assert.notEqual(C.repere(),C.repere());
});

test('corriger, exaucer, ranger, reprendre, enlever',()=>{
 let m=carnet();
 const T=le(2026,12,26,9);
 let r=C.changer(m,'aaaaaa02',{t:'Texte corrigé',moments:['nuit'],pour:''},T);
 assert.equal(r.m.intentions[1].t,'Texte corrigé');
 assert.deepEqual(r.m.intentions[1].moments,['nuit']);
 assert.equal(r.m.intentions[1].cree,JEU);assert.equal(r.m.intentions[1].maj,T);
 assert.deepEqual(C.changer(m,'zzzzzz99',{t:'x'},T),{e:'absent'});
 assert.deepEqual(C.changer(m,'aaaaaa02',{t:''},T),{e:'vide'});
 m=C.exaucer(m,'aaaaaa01',' Un mot à moi ',T).m;
 assert.deepEqual([m.intentions[0].etat,m.intentions[0].quand,m.intentions[0].merci],['exaucee',T,'Un mot à moi']);
 m=C.ranger(m,'aaaaaa03',T+1).m;
 assert.deepEqual([m.intentions[2].etat,m.intentions[2].quand,'merci' in m.intentions[2]],['rangee',T+1,false]);
 assert.deepEqual(C.compter(m),{cours:3,exaucees:1,rangees:1});
 assert.deepEqual(C.enCours(m).map(i=>i.id),['aaaaaa02','aaaaaa04','aaaaaa05']);
 assert.deepEqual(C.passees(m,'exaucee').map(i=>i.id),['aaaaaa01']);
 m=C.reprendre(m,'aaaaaa01',T+2).m;
 assert.deepEqual([m.intentions[0].etat,'quand' in m.intentions[0],'merci' in m.intentions[0]],['cours',false,false]);
 m=C.oter(m,'aaaaaa04');
 assert.deepEqual(m.intentions.map(i=>i.id),['aaaaaa01','aaaaaa02','aaaaaa03','aaaaaa05']);
 // Les exaucées se lisent de la plus récente à la plus ancienne.
 m=C.exaucer(m,'aaaaaa02','',T+10).m;m=C.exaucer(m,'aaaaaa05','',T+20).m;
 assert.deepEqual(C.passees(m,'exaucee').map(i=>i.id),['aaaaaa05','aaaaaa02']);
});

test('lire par moment et par « pour qui »',()=>{
 const m=carnet();
 assert.deepEqual(C.duMoment(m,'fajr').map(i=>i.id),['aaaaaa01','aaaaaa05']);
 assert.deepEqual(C.duMoment(m,'nuit').map(i=>i.id),['aaaaaa01','aaaaaa04']);
 assert.deepEqual(C.duMoment(m,'libre').map(i=>i.id),['aaaaaa03']);
 assert.equal(C.duMoment(m,'toutes').length,5);
 assert.deepEqual(C.parPour(m).map(g=>[g.nom,g.l.length]),[['Mes parents',1],['Santé',1],['Études & examens',1],['Mon atelier',1],['Sans précision',1]]);
 assert.equal(C.nomPour('defunts'),'Mes défunts');assert.equal(C.nomPour('Un nom libre'),'Un nom libre');assert.equal(C.nomPour(''),'');
 assert.equal(C.trouver(m,'aaaaaa03').pour,'Mon atelier');assert.equal(C.trouver(m,'rien'),null);
});

test('changer l’ordre dans une liste',()=>{
 let m=carnet();
 m=C.deplacer(m,'aaaaaa04','-1','nuit');
 assert.deepEqual(C.duMoment(m,'nuit').map(i=>i.id),['aaaaaa04','aaaaaa01']);
 assert.deepEqual(C.duMoment(m,'fajr').map(i=>i.id),['aaaaaa01','aaaaaa05'],'les autres listes gardent leur ordre');
 assert.equal(C.deplacer(m,'aaaaaa04',-1,'nuit'),m,'déjà la première : rien ne bouge');
 m=C.deplacer(m,'aaaaaa04',1,'nuit');
 assert.deepEqual(C.duMoment(m,'nuit').map(i=>i.id),['aaaaaa01','aaaaaa04']);
 assert.equal(C.deplacer(m,'aaaaaa02',1,'nuit'),m,'pas dans cette liste');
});

test('chercher dans le carnet, sans se soucier des accents',()=>{
 let m=carnet();
 m=C.ajouter(m,{t:'Réussir l’épreuve écrite',pour:'etudes'},JEU,'dddddd01').m;
 m=C.ajouter(m,{t:'نص تجريبي أوّل',pour:''},JEU,'dddddd02').m;
 assert.deepEqual(C.chercher(m,'reussir epreuve').map(i=>i.id),['dddddd01']);
 assert.deepEqual(C.chercher(m,'ETUDES').map(i=>i.id),['aaaaaa02','dddddd01']);
 assert.deepEqual(C.chercher(m,'تجريبي اول').map(i=>i.id),['dddddd02']);
 assert.deepEqual(C.chercher(m,'94:5').map(i=>i.id),['aaaaaa05']);
 assert.deepEqual(C.chercher(m,'   '),[]);
 assert.deepEqual(C.chercher(m,'introuvable'),[]);
});

test('les moments : en ajouter, les régler, en retirer',()=>{
 let m=carnet();
 let r=C.momentAjouter(m,{nom:' Jeudi soir ',jours:[4],heure:'21:00',rappel:true},'mjeudi1');
 assert.deepEqual(r.m.moments[3],{id:'mjeudi1',nom:'Jeudi soir',jours:[4],heure:'21:00',rappel:true});
 m=r.m;
 assert.deepEqual(C.momentAjouter(m,{nom:'jeudi  SOIR'},'mjeudi2'),{e:'double'});
 assert.deepEqual(C.momentAjouter(m,{nom:'fajr'},'mjeudi3'),{e:'double'});
 assert.deepEqual(C.momentAjouter(m,{nom:'   '},'mjeudi4'),{e:'vide'});
 // Un rappel sans heure ne peut pas sonner : il n'est pas gardé.
 assert.equal(C.momentAjouter(m,{nom:'Sans heure',rappel:true},'msansh1').m.moments[4].rappel,false);
 // Fajr se règle (heure, rappel) mais garde son nom et ses jours.
 r=C.momentChanger(m,'fajr',{nom:'Autre',jours:[1],heure:'05:40',rappel:true});
 assert.deepEqual(r.m.moments[0],{id:'fajr',nom:'Fajr',jours:[0,1,2,3,4,5,6],heure:'05:40',rappel:true});
 assert.deepEqual(C.momentChanger(m,'mjeudi1',{nom:'Nuit'}),{e:'double'});
 assert.deepEqual(C.momentChanger(m,'absent',{nom:'x'}),{e:'absent'});
 m=C.changer(m,'aaaaaa03',{moments:['mjeudi1','nuit']},JEU).m;
 const sans=C.momentOter(m,'mjeudi1');
 assert.deepEqual(sans.moments.map(x=>x.id),['fajr','vendredi','nuit']);
 assert.deepEqual(C.trouver(sans,'aaaaaa03').moments,['nuit'],'l’intention reste, sans ce moment');
 assert.equal(C.momentOter(m,'fajr'),m,'Fajr, Vendredi et Nuit restent toujours');
 let plein=C.vide();
 for(let i=0;i<20;i++){const x=C.momentAjouter(plein,{nom:'Moment '+i},'mplein'+String(i).padStart(2,'0'));if(x.m)plein=x.m;else assert.deepEqual(x,{e:'plein'})}
 assert.equal(plein.moments.length,C.MOMENTS);
 assert.equal(C.quels([0,1,2,3,4,5,6]),'chaque jour');assert.equal(C.quels([5]),'chaque vendredi');assert.equal(C.quels([1,3,5]),'les lundi, mercredi et vendredi');
});

test('le moment proposé à l’ouverture',()=>{
 let m=carnet();
 assert.equal(C.enCeMoment(m,VEN),'vendredi','un vendredi, le moment propre à ce jour');
 assert.equal(C.enCeMoment(m,JEU),'toutes','un jeudi à 14 h, aucun moment ne se propose');
 assert.equal(C.enCeMoment(m,le(2026,12,24,22,30)),'nuit');
 assert.equal(C.enCeMoment(m,le(2026,12,24,1,0)),'nuit');
 assert.equal(C.enCeMoment(m,le(2026,12,24,5,30)),'fajr');
 assert.equal(C.enCeMoment(m,le(2026,12,24,9,0)),'toutes');
 // Une heure choisie passe avant tout : proche, elle l'emporte même un vendredi.
 m=C.momentChanger(m,'nuit',{heure:'14:20'}).m;
 assert.equal(C.enCeMoment(m,VEN),'nuit');
 assert.equal(C.enCeMoment(m,le(2026,12,25,13,49)),'vendredi','plus d’une demi-heure avant : pas encore');
 assert.equal(C.enCeMoment(m,le(2026,12,25,16,21)),'vendredi','plus de deux heures après : plus maintenant');
 assert.equal(C.enCeMoment(m,le(2026,12,24,23,0)),'toutes','Nuit a désormais son heure : la tranche large ne joue plus');
 // Un moment sans intention ne se propose jamais.
 assert.equal(C.enCeMoment(C.vide(),VEN),'toutes');
 const jour=C.aujourdhui(m,VEN);
 assert.deepEqual(jour.map(x=>[x.mo.id,x.n,x.la]),[['fajr',2,false],['vendredi',1,false],['nuit',2,true]]);
 assert.deepEqual(C.aujourdhui(m,JEU).map(x=>x.mo.id),['fajr','nuit']);
});

/* Les mêmes cas que DouasReglesTest.java : les deux côtés doivent tomber sur le même instant. */
const PROCHAINS=[
 [{jours:[0,1,2,3,4,5,6],heure:'05:40'},[2026,12,25,14,0],[2026,12,26,5,40]],
 [{jours:[0,1,2,3,4,5,6],heure:'18:00'},[2026,12,25,14,0],[2026,12,25,18,0]],
 [{jours:[0,1,2,3,4,5,6],heure:'14:00'},[2026,12,25,14,0],[2026,12,26,14,0]],
 [{jours:[5],heure:'13:00'},[2026,12,25,14,0],[2027,1,1,13,0]],
 [{jours:[5],heure:'15:00'},[2026,12,25,14,0],[2026,12,25,15,0]],
 [{jours:[1,4],heure:'21:00'},[2026,12,25,14,0],[2026,12,28,21,0]],
 [{jours:[0,1,2,3,4,5,6],heure:'07:00'},[2027,3,27,8,0],[2027,3,28,7,0]],       // la nuit du passage à l'heure d'été
 [{jours:[0],heure:'07:00'},[2027,10,30,8,0],[2027,10,31,7,0]]                    // et celle du retour à l'heure d'hiver
];
test('le prochain rappel d’un moment',()=>{
 for(const [mo,de,vers] of PROCHAINS)assert.equal(C.prochain({...mo,rappel:true},le(...de)),le(...vers),JSON.stringify(mo)+' depuis '+de);
 assert.equal(C.prochain({jours:[5],heure:'13:00',rappel:false},VEN),0);
 assert.equal(C.prochain({jours:[5],heure:'',rappel:true},VEN),0);
 assert.equal(C.prochain({jours:[],heure:'13:00',rappel:true},VEN),0);
 assert.equal(C.prochain(null,VEN),0);
 assert.equal(new Date(le(2027,3,28,7,0)).getHours(),7);
});

test('une date qui compte',()=>{
 assert.ok(C.date('2026-12-31'));assert.ok(C.date('2028-02-29'));
 for(const d of ['2027-02-29','2026-13-01','2026-00-10','2026-1-5','26-01-05','1999-01-01','2026-12-32','',null,20261231])assert.ok(!C.date(d),String(d));
 assert.equal(C.jour(le(2026,12,25,23,59)),'2026-12-25');assert.equal(C.jour(le(2027,1,1,0,0)),'2027-01-01');
 assert.equal(C.ecart('2026-12-25',VEN),0);assert.equal(C.ecart('2026-12-26',le(2026,12,25,23,59)),1);assert.equal(C.ecart('2026-12-24',VEN),-1);
 assert.equal(C.ecart('2027-03-29',le(2027,3,27,12)),2,'par-dessus le changement d’heure');
 assert.equal(C.ecart('2027-12-25',VEN),365);
 assert.equal(C.quand('2026-12-25',VEN),'aujourd’hui');assert.equal(C.quand('2026-12-26',VEN),'demain');
 assert.equal(C.quand('2027-01-08',VEN),'dans 14 jours');assert.equal(C.quand('2026-12-31',le(2026,12,1)),'le 31 décembre');
 assert.equal(C.quand('2027-01-09',VEN),'le 9 janvier 2027');assert.equal(C.quand('2027-02-01',le(2027,1,2)),'le 1er février');
 assert.equal(C.quand('2026-12-20',VEN),'c’était le 20 décembre');
 let m=carnet();
 m=C.changer(m,'aaaaaa02',{date:'2026-12-25',alerte:'18:30'},JEU).m;
 m=C.changer(m,'aaaaaa03',{date:'2026-12-20',alerte:'09:00'},JEU).m;
 m=C.changer(m,'aaaaaa04',{date:'2027-01-12'},JEU).m;
 assert.deepEqual(C.duJour(m,VEN).map(i=>i.id),['aaaaaa02']);
 assert.deepEqual(C.dateDerriere(m,VEN).map(i=>i.id),['aaaaaa03']);
 assert.deepEqual(C.duJour(m,JEU),[]);
 // Enlever la date enlève l'alerte avec elle.
 const sans=C.changer(m,'aaaaaa02',{date:''},JEU).m.intentions[1];
 assert.ok(!('date' in sans)&&!('alerte' in sans));
 // Une intention exaucée ou rangée ne compte plus pour le jour.
 assert.deepEqual(C.duJour(C.exaucer(m,'aaaaaa02','',VEN).m,VEN),[]);
});

test('ce qui part vers les rappels ne contient jamais une intention',()=>{
 let m=carnet();
 m=C.momentChanger(m,'fajr',{heure:'05:40',rappel:true}).m;
 m=C.momentChanger(m,'vendredi',{heure:'13:00',rappel:true}).m;
 m=C.momentChanger(m,'nuit',{heure:'22:00',rappel:false}).m;
 m=C.changer(m,'aaaaaa02',{date:'2026-12-25',alerte:'18:30'},JEU).m;
 m=C.changer(m,'aaaaaa03',{date:'2026-12-25',alerte:'09:00'},JEU).m;      // déjà passée à 14 h
 m=C.changer(m,'aaaaaa04',{date:'2027-01-12'},JEU).m;                      // une date sans alerte
 const discrets=C.rappels(m,VEN);
 assert.deepEqual(discrets,[
  {id:'fajr',vers:'moment/fajr',titre:'TURÂTH',texte:C.PHRASE,jours:[0,1,2,3,4,5,6],heures:['05:40']},
  {id:'vendredi',vers:'moment/vendredi',titre:'TURÂTH',texte:C.PHRASE,jours:[5],heures:['13:00']},
  {id:'jaaaaaa02',vers:'jour',titre:'TURÂTH',texte:C.PHRASE,date:'2026-12-25',heures:['18:30']}]);
 const nommes=C.rappels({...m,reglages:{...m.reglages,discret:false}},VEN);
 assert.deepEqual(nommes.map(r=>r.titre),['Carnet de douas · Fajr','Carnet de douas · Vendredi','Carnet de douas · une date que tu as notée']);
 for(const r of [...discrets,...nommes])for(const i of m.intentions)if(i.t)assert.ok(!JSON.stringify(r).includes(i.t.slice(0,12)));
 assert.equal(C.instant('2026-12-25','18:30'),le(2026,12,25,18,30));
 assert.deepEqual(C.rappels(C.vide(),VEN),[]);
});

test('le fichier d’agenda d’un moment : discret, répété, lisible par un téléphone',()=>{
 let m=carnet();
 assert.equal(C.agenda(m,'fajr',VEN),'','sans heure, pas de fichier');
 m=C.momentChanger(m,'fajr',{heure:'05:40'}).m;
 m=C.momentChanger(m,'vendredi',{heure:'13:00'}).m;
 m=C.momentAjouter(m,{nom:'Lundi; et jeudi, le soir',jours:[1,4],heure:'21:00'},'mlundi1').m;
 const f=C.agenda(m,'fajr',VEN),l=f.split('\r\n');
 assert.equal(l[0],'BEGIN:VCALENDAR');assert.equal(l.at(-2),'END:VCALENDAR');assert.equal(l.at(-1),'');
 assert.ok(l.includes('RRULE:FREQ=DAILY'));
 assert.ok(l.includes('DTSTART:20261225T054000'),'la première fois est le premier jour du moment, heure locale');
 assert.ok(l.includes('SUMMARY:TURÂTH'));assert.ok(l.includes('UID:douas-fajr@turath'));
 assert.ok(l.includes('BEGIN:VALARM')&&l.includes('TRIGGER:PT0M')&&l.includes('ACTION:DISPLAY'));
 assert.match(f,/DTSTAMP:\d{8}T\d{6}Z\r\n/);
 assert.ok(!/[^\r]\n/.test(f),'chaque ligne finit par CR LF');
 const v=C.agenda(m,'vendredi',le(2026,12,26,10));
 assert.ok(v.includes('RRULE:FREQ=WEEKLY;BYDAY=FR\r\n'));assert.ok(v.includes('DTSTART:20270101T130000\r\n'));
 const nomme=C.agenda({...m,reglages:{...m.reglages,discret:false}},'mlundi1',VEN);
 assert.ok(nomme.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,TH\r\n'));assert.ok(nomme.includes('DTSTART:20261228T210000\r\n'));
 assert.ok(nomme.includes('SUMMARY:Carnet de douas · Lundi\\; et jeudi\\, le soir\r\n'),'les signes réservés sont protégés');
 for(const x of [f,v,nomme]){
  for(const ligne of x.split('\r\n'))assert.ok(Buffer.byteLength(ligne)<=75,ligne);
  for(const i of m.intentions)if(i.t)assert.ok(!x.includes(i.t));
 }
 assert.equal(C.agenda(m,'absent',VEN),'');
 // Une ligne trop longue est pliée sans couper un caractère en deux.
 const long=C.momentAjouter(C.vide(),{nom:'é'.repeat(28),heure:'08:00'},'mlong01').m;
 const plie=C.agenda({...long,reglages:{...long.reglages,discret:false}},'mlong01',VEN);
 assert.ok(plie.includes('\r\n '),'la ligne est pliée');
 assert.ok(plie.replace(/\r\n /g,'').includes('SUMMARY:Carnet de douas · '+'é'.repeat(28)+'\r\n'));
 for(const ligne of plie.split('\r\n'))assert.ok(Buffer.byteLength(ligne)<=75);
});

test('le fichier d’agenda d’une date : une seule fois',()=>{
 let m=carnet();
 m=C.changer(m,'aaaaaa02',{date:'2027-01-12',alerte:'08:15'},JEU).m;
 const f=C.agendaDate(m,'aaaaaa02',VEN);
 assert.ok(f.includes('DTSTART:20270112T081500\r\n'));assert.ok(!f.includes('RRULE'));
 assert.ok(f.includes('UID:douas-jaaaaaa02@turath\r\n'));assert.ok(f.includes('SUMMARY:TURÂTH\r\n'));
 assert.ok(!f.includes('Texte d’essai'));
 assert.equal(C.agendaDate(m,'aaaaaa01',VEN),'','sans date, pas de fichier');
 assert.equal(C.agendaDate(C.changer(m,'aaaaaa02',{alerte:''},JEU).m,'aaaaaa02',VEN),'','sans heure non plus');
});

test('restaurer ajoute sans rien effacer',()=>{
 const ici=carnet(),T=le(2026,12,27,9);
 let venue=carnet();
 venue=C.changer(venue,'aaaaaa01',{t:'Version plus récente'},T).m;
 venue=C.oter(venue,'aaaaaa02');
 venue=C.ajouter(venue,{t:'Écrite sur l’autre appareil',moments:['mautre1']},T,'eeeeee01').m;
 venue=C.momentAjouter(venue,{nom:'Autre appareil',jours:[2],heure:'12:00',rappel:true},'mautre1').m;
 venue=C.changer(venue,'eeeeee01',{moments:['mautre1']},T).m;
 venue=C.momentChanger(venue,'fajr',{heure:'05:15',rappel:true}).m;
 let local=C.momentChanger(ici,'nuit',{heure:'22:00'}).m;
 local=C.changer(local,'aaaaaa03',{t:'Corrigée ici, après la sauvegarde'},T+5).m;
 venue=C.changer(venue,'aaaaaa03',{t:'Version de la sauvegarde, plus ancienne'},T+1).m;
 const r=C.reunir(local,{...venue,reglages:{discret:false,verrou:5,vu:true}});
 assert.deepEqual(r.intentions.map(i=>i.id),['aaaaaa01','aaaaaa02','aaaaaa03','aaaaaa04','aaaaaa05','eeeeee01']);
 assert.equal(C.trouver(r,'aaaaaa01').t,'Version plus récente');
 assert.equal(C.trouver(r,'aaaaaa02').t,'Texte d’essai numéro deux','ce qui manque dans la sauvegarde reste ici');
 assert.equal(C.trouver(r,'aaaaaa03').t,'Corrigée ici, après la sauvegarde');
 assert.deepEqual(C.trouver(r,'eeeeee01').moments,['mautre1']);
 assert.deepEqual(r.moments.map(x=>[x.id,x.heure,x.rappel]),[['fajr','05:15',true],['vendredi','',false],['nuit','22:00',false],['mautre1','12:00',true]]);
 assert.deepEqual(r.reglages,local.reglages,'les réglages de cet appareil restent');
 assert.deepEqual(C.reunir(local,null),C.net(local));
 assert.equal(C.reunir(null,venue).intentions.length,venue.intentions.length);
 // Restaurer deux fois le même fichier ne double rien.
 assert.deepEqual(C.reunir(r,venue),r);
 // Une heure déjà choisie ici n'est pas remplacée par celle de la sauvegarde.
 assert.equal(C.reunir(C.momentChanger(ici,'fajr',{heure:'06:00'}).m,venue).moments[0].heure,'06:00');
 assert.equal(C.resume(r),'6 intentions');assert.equal(C.resume(C.exaucer(r,'aaaaaa01','',T).m),'5 intentions, 1 exaucée');
 // Rien n'est cité qui n'y soit pas.
 const une=C.ajouter(C.vide(),{t:'x'},T);assert.equal(C.resume(C.exaucer(une.m,une.id,'',T).m),'1 intention exaucée');assert.equal(C.resume(null),'');
});

test('après des codes faux, la porte fait attendre',()=>{
 assert.deepEqual([0,1,4,5,6,7,8,9,30].map(C.patience),[0,0,0,30000,60000,120000,240000,300000,300000]);
});

/* ---- Le coffre ---- */
function rangement(){const m=new Map;return {m,lire:k=>m.has(k)?m.get(k):null,ecrire:(k,v)=>{m.set(k,v)},oter:k=>{m.delete(k)}}}

test('le coffre : le bon code ouvre, un autre non, et rien ne se lit sans lui',async()=>{
 const m=carnet(),s=await K.serrure('un code long'),c=await K.sceller(s,m);
 assert.ok(K.valable(c));assert.equal(c.tours,K.TOURS);
 assert.ok(!JSON.stringify(c).includes('essai'));
 assert.deepEqual((await K.ouvrir(c,'un code long')).carnet,m);
 await assert.rejects(K.ouvrir(c,'un code lonG'),/code/);
 await assert.rejects(K.ouvrir(c,''),/code/);
 // Deux écritures du même carnet avec la même clé ne donnent jamais le même chiffré.
 const c2=await K.sceller(s,m);
 assert.notEqual(c.iv,c2.iv);assert.notEqual(c.x,c2.x);
 // Un seul signe changé, et le coffre ne s'ouvre plus.
 const abime={...c,x:(c.x[0]==='A'?'B':'A')+c.x.slice(1)};assert.notEqual(abime.x,c.x);
 await assert.rejects(K.ouvrir(abime,'un code long'),/code/);
 // Le même code saisi avec des chiffres « pleine largeur » est le même code.
 const chiffres=await K.serrure('１２３４５６');
 assert.equal((await K.ouvrir(await K.sceller(chiffres,m),'123456')).carnet.intentions.length,5);
});

test('un coffre lu dans un fichier est vérifié avant tout calcul',async()=>{
 const c=await K.sceller(await K.serrure('123456'),C.vide());
 for(const faux of [null,'x',{...c,v:2},{...c,tours:99999},{...c,tours:5e8},{...c,tours:250000.5},{...c,sel:'court'},{...c,iv:c.iv+'AAAA'},{...c,x:'pas du base64 !'},{...c,x:undefined}])assert.ok(!K.valable(faux),JSON.stringify(faux));
 const debut=Date.now();
 await assert.rejects(K.ouvrir({...c,tours:5e8},'123456'),/code/);
 assert.ok(Date.now()-debut<500,'refusé sans calculer');
 for(const [code,ok] of [['123',false],['1234',true],['a'.repeat(64),true],['a'.repeat(65),false],[1234,false],[null,false]])assert.equal(K.bon(code),ok,String(code));
 await assert.rejects(K.serrure('abc'),/code/);
});

test('la porte : sans code, le carnet se lit ; avec un code, il faut le donner',async()=>{
 const r=rangement();let t=1000;
 const P=K.porte(r,()=>t);
 assert.equal(P.etat(),'neuf');assert.equal(P.aCode(),false);assert.equal(P.pourFichier(),null);
 assert.deepEqual(P.lire(),C.vide());
 assert.equal(await P.enregistrer(carnet()),true);
 assert.equal(P.etat(),'ouvert');
 assert.ok(r.m.get(K.CLE).includes('Texte d’essai numéro un'),'sans code, le carnet est gardé tel quel');
 assert.equal(P.refermer(),false,'sans code, rien à refermer');
 assert.equal(await P.poserCode('abc'),false,'un code trop court est refusé');
 assert.equal(await P.poserCode('246810'),true);
 assert.ok(P.aCode());
 assert.ok(!r.m.get(K.CLE).includes('essai')&&!r.m.get(K.CLE).includes('parents'),'avec un code, plus rien ne se lit dans le stockage');
 assert.equal(P.lire().intentions.length,5,'il reste ouvert tant qu’on ne le referme pas');
 assert.equal(P.refermer(),true);
 assert.equal(P.etat(),'ferme');assert.equal(P.lire(),null);
 // Une autre ouverture de l'application repart fermée.
 const Q=K.porte(r,()=>t);
 assert.equal(Q.etat(),'ferme');assert.equal(Q.lire(),null);
 assert.deepEqual(await Q.deverrouiller('000000'),{ok:false,attends:0});
 assert.deepEqual(await Q.deverrouiller('246810'),{ok:true});
 assert.equal(Q.lire().intentions.length,5);
 // Écrire carnet ouvert garde le chiffrement.
 await Q.enregistrer(C.ajouter(Q.lire(),{t:'Une sixième, secrète'},t,'ffffff01').m);
 assert.ok(!r.m.get(K.CLE).includes('secrète'));
 Q.refermer();await Q.deverrouiller('246810');
 assert.equal(Q.lire().intentions.length,6);
 // Changer de code : l'ancien n'ouvre plus.
 assert.equal(await Q.poserCode('une phrase à moi'),true);
 Q.refermer();
 assert.equal((await Q.deverrouiller('246810')).ok,false);
 assert.equal((await Q.deverrouiller('une phrase à moi')).ok,true);
 // Enlever le code : le carnet redevient lisible sans rien demander.
 assert.equal(await Q.oterCode(),true);
 assert.ok(r.m.get(K.CLE).includes('Une sixième, secrète'));
 assert.equal(K.porte(r).etat(),'ouvert');
 Q.effacer();
 assert.equal(r.m.size,0);assert.equal(K.porte(r).etat(),'neuf');
});

test('la porte : cinq codes faux, puis il faut attendre',async()=>{
 const r=rangement();let t=5000;
 const P=K.porte(r,()=>t);
 await P.enregistrer(carnet());await P.poserCode('135790');P.refermer();
 for(let i=1;i<=4;i++)assert.deepEqual(await P.deverrouiller('faux'+i),{ok:false,attends:0},'essai '+i);
 assert.deepEqual(await P.deverrouiller('faux5'),{ok:false,attends:30000});
 assert.equal(P.patience(),30000);
 t+=10000;
 assert.deepEqual(await P.deverrouiller('135790'),{ok:false,attends:20000},'pendant l’attente, même le bon code attend');
 // Fermer et rouvrir l'application ne remet pas le compteur à zéro.
 const Q=K.porte(r,()=>t);
 assert.equal(Q.patience(),20000);
 t+=20000;
 assert.deepEqual(await Q.deverrouiller('encore faux'),{ok:false,attends:60000});
 t+=60000;
 assert.deepEqual(await Q.deverrouiller('135790'),{ok:true});
 assert.equal(Q.patience(),0);assert.equal(r.m.has(K.ESSAIS),false,'le bon code efface le compteur');
});

test('la porte : les écritures se suivent, la dernière reste',async()=>{
 const r=rangement(),P=K.porte(r);
 await P.poserCode('112233');
 let m=P.lire();
 const attentes=[];
 for(let i=0;i<6;i++){m=C.ajouter(m,{t:'ligne '+i},1000+i,'gggggg0'+i).m;attentes.push(P.enregistrer(m))}
 assert.deepEqual(await Promise.all(attentes),[true,true,true,true,true,true]);
 P.refermer();await P.deverrouiller('112233');
 assert.deepEqual(P.lire().intentions.map(i=>i.t),['ligne 0','ligne 1','ligne 2','ligne 3','ligne 4','ligne 5']);
 // Un stockage plein : l'écriture le dit, et la suivante est tout de même tentée.
 const plein=rangement();let refuse=true;const ecrire=plein.ecrire;
 plein.ecrire=(k,v)=>{if(refuse)throw Error('plein');ecrire(k,v)};
 const R=K.porte(plein);
 assert.equal(await R.enregistrer(carnet()),false);
 refuse=false;
 assert.equal(await R.enregistrer(carnet()),true);
});

test('la sauvegarde : un carnet lisible rejoint un carnet ouvert',async()=>{
 const P=K.porte(rangement());
 await P.enregistrer(C.ajouter(C.vide(),{t:'Déjà ici'},1,'hhhhhh01').m);
 const fichier={v:1,carnet:carnet()};
 assert.equal(P.dire(fichier),'Carnet de douas : 5 intentions');
 assert.equal(await P.recevoir(fichier),'ajoute');
 assert.deepEqual(P.lire().intentions.map(i=>i.id),['hhhhhh01','aaaaaa01','aaaaaa02','aaaaaa03','aaaaaa04','aaaaaa05']);
 assert.equal(P.attente(),null);
 assert.deepEqual(P.pourFichier().carnet.intentions.length,6);
 for(const faux of [null,{},{v:2,carnet:{}},{v:1},{v:1,carnet:[1]},{v:1,coffre:{v:1}}]){await assert.rejects(P.recevoir(faux),/format/);assert.equal(P.dire(faux),'')}
 // Un carnet où seul un moment a été réglé mérite aussi d'être sauvegardé ; un carnet vide, non.
 const Q=K.porte(rangement());
 await Q.enregistrer(C.vide());assert.equal(Q.pourFichier(),null);
 await Q.enregistrer(C.momentChanger(C.vide(),'fajr',{heure:'05:40'}).m);assert.equal(Q.pourFichier().carnet.moments[0].heure,'05:40');
});

test('la sauvegarde : carnet fermé, elle attend que la porte s’ouvre',async()=>{
 const r=rangement(),P=K.porte(r);
 await P.enregistrer(C.ajouter(C.vide(),{t:'Déjà ici'},1,'hhhhhh01').m);await P.poserCode('445566');
 const fichier=P.pourFichier();
 assert.ok(fichier.coffre&&!fichier.carnet,'un carnet fermé part fermé');
 assert.equal(P.dire(fichier),'Carnet de douas : fermé par un code');
 P.refermer();
 assert.equal(await P.recevoir({v:1,carnet:carnet()}),'attend');
 assert.deepEqual(P.attente(),{chiffre:false});
 assert.equal(await P.reprendre(),'ferme');
 await P.deverrouiller('445566');
 assert.equal(await P.reprendre('445566'),'ajoute');
 assert.equal(P.lire().intentions.length,6);assert.equal(P.attente(),null);
 assert.ok(!r.m.get(K.CLE).includes('essai'),'le carnet reste chiffré après l’ajout');
 assert.equal(await P.reprendre(),'rien');
});

test('la sauvegarde fermée par un code : elle attend ce code, puis le carnet le garde',async()=>{
 // L'ancien téléphone : un carnet fermé par un code.
 const ancien=K.porte(rangement());
 await ancien.enregistrer(carnet());await ancien.poserCode('ma phrase secrète');
 const fichier=ancien.pourFichier();
 // Le nouveau téléphone : un carnet sans code, avec déjà une intention.
 const r=rangement(),P=K.porte(r);
 await P.enregistrer(C.ajouter(C.vide(),{t:'Écrite sur le nouveau'},1,'iiiiii01').m);
 assert.equal(await P.recevoir(fichier),'attend');
 assert.deepEqual(P.attente(),{chiffre:true});
 assert.equal(await P.reprendre(),'code');
 assert.equal(await P.reprendre('mauvais code'),'code');
 assert.equal(P.lire().intentions.length,1,'rien n’a bougé tant que le code manque');
 assert.equal(await P.reprendre('ma phrase secrète'),'ajoute-code');
 assert.equal(P.lire().intentions.length,6);
 assert.ok(P.aCode(),'le carnet reprend la protection de la sauvegarde');
 assert.ok(!r.m.get(K.CLE).includes('essai')&&!r.m.get(K.CLE).includes('nouveau'));
 P.refermer();
 assert.equal((await P.deverrouiller('ma phrase secrète')).ok,true);
 // Un carnet déjà fermé par un autre code garde le sien.
 const s=rangement(),Q=K.porte(s);
 await Q.enregistrer(C.vide());await Q.poserCode('998877');
 await Q.recevoir(fichier);
 assert.equal(await Q.reprendre('998877'),'code','le code du carnet n’est pas celui de la sauvegarde');
 assert.equal(await Q.reprendre('ma phrase secrète'),'ajoute');
 Q.refermer();
 assert.equal((await Q.deverrouiller('ma phrase secrète')).ok,false);
 assert.equal((await Q.deverrouiller('998877')).ok,true);
 assert.equal(Q.lire().intentions.length,5);
 // On peut aussi renoncer à une sauvegarde dont on n'a plus le code.
 await Q.recevoir(fichier);Q.laisser();assert.equal(Q.attente(),null);
});
