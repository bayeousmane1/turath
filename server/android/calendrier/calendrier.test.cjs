/* Calendrier spirituel : les règles, sans navigateur. Les dates d'essai sont celles que la presse sénégalaise a rapportées ;
   les dates personnelles sont inventées. */
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('./coeur.js'),L=require('./lune.cjs');

const J=C.jourIso,I=C.iso;
const le=(a,mo,j,h=12,mi=0)=>new Date(a,mo-1,j,h,mi,0,0).getTime();
const NOEL=J('2026-12-25'),VEILLE=J('2026-12-24');                 // le 24 décembre 2026 est le jour de la maquette
const TOUTES={islam:true,mouride:true,tidiane:true,layene:true,qadiriyya:true};
const tout=(plus={})=>C.net({traditions:TOUTES,...plus});
const ev=(etat,id)=>{const e=C.trouver(etat,id);assert.ok(e,id);return e};
const tenue=(etat,id,an)=>{const o=C.tenue(etat,ev(etat,id),an);assert.ok(o,id+' '+an);return o};
const jours=(etat,id,an)=>{const o=tenue(etat,id,an);return I(o.debut)+(o.fin===o.debut?'':'→'+I(o.fin))};

test('un jour, une date de l’hégire : la table du Sénégal, celle d’Arabie saoudite, et le retour',()=>{
 const e=C.vide();
 assert.deepEqual(C.hegire(J('2026-12-11'),e),{an:1448,mois:7,jour:1,rang:C.rang(1448,7),longueur:30});
 assert.equal(C.hegire(NOEL,e).jour,15);
 assert.equal(C.hegire(NOEL,C.net({ailleurs:true})).jour,16,'hors du Sénégal, on suit le calendrier d’Arabie saoudite');
 assert.equal(I(C.leJour(1448,9,1,e)),'2027-02-09');
 assert.equal(I(C.leJour(1449,2,18,e)),'2027-07-23');
 // Chaque jour de la table revient à lui-même, et chaque mois compte 29 ou 30 jours, dans les deux repères.
 for(const rep of ['sn','uq']){
  const d=C.debuts(null,rep);
  assert.equal(d.length,C.N+1);
  for(let i=0;i<C.N;i++)assert.ok(d[i+1]-d[i]===29||d[i+1]-d[i]===30,rep+' '+i);
  for(let j=d[0];j<d[C.N];j+=1){const h=C.hegire(j,e,rep);assert.equal(C.leJour(h.an,h.mois,h.jour,e,rep),j)}
 }
 // Hors de la table (2018 à 2077) : rien, plutôt qu'une date inventée.
 assert.equal(C.hegire(J('2010-01-01'),e),null);
 assert.equal(C.hegire(J('2090-01-01'),e),null);
 assert.equal(C.leJour(1300,1,1,e),null);
 // Un 30 demandé dans un mois de 29 jours retombe sur le 29.
 const court=[...Array(C.N).keys()].find(i=>i>0&&C.debuts(null,'sn')[i+1]-C.debuts(null,'sn')[i]===29),r=C.R0+court;
 assert.equal(C.leJour(Math.floor(r/12),r%12+1,30,e),C.leJour(Math.floor(r/12),r%12+1,29,e));
});

test('les dates d’essai et les jours : lecture stricte, jour local, lundi en tête',()=>{
 assert.equal(J('2027-02-30'),null);
 assert.equal(J('2027-2-3'),null);
 assert.equal(J(20270203),null);
 assert.equal(C.aujourdhui(le(2026,12,24,0,5)),VEILLE);
 assert.equal(C.aujourdhui(le(2026,12,24,23,55)),VEILLE);
 assert.equal(C.semaineDe(VEILLE),4,'le 24 décembre 2026 est un jeudi');
 assert.equal(C.direJour(VEILLE),'jeudi 24 décembre 2026');
 assert.equal(C.direJour(VEILLE,'court'),'jeudi 24 décembre');
 assert.equal(C.direJour(J('2027-01-01'),'bref'),'ven. 1er janv. 2027');
 assert.equal(C.dateH(1,8,1448),'1er Chaabane 1448');
});

test('le catalogue retrouve les jours réellement célébrés',()=>{
 const e=tout();
 // Grand Magal de Touba : le jour du 18 Safar.
 assert.deepEqual([1441,1442,1443,1444,1446,1447,1448].map(an=>jours(e,'magal',an)),['2019-10-17','2020-10-06','2021-09-26','2022-09-15','2024-08-23','2025-08-13','2026-08-02']);
 // Kazu Rajab : les fidèles se retrouvent la veille du 27 Rajab, la cérémonie officielle a lieu le lendemain.
 assert.deepEqual([1445,1446,1447].map(an=>jours(e,'kazu-rajab',an)),['2024-02-07→2024-02-08','2025-01-27→2025-01-28','2026-01-16→2026-01-17']);
 // Gamou : la nuit qui mène au 12 Rabîʿ al-Awwal.
 assert.deepEqual([1446,1447,1448].map(an=>jours(e,'gamou-tivaouane',an)),['2024-09-15→2024-09-16','2025-09-04→2025-09-05','2026-08-25→2026-08-26']);
 // Tamkharit : la veille au soir du 10 Muharram.
 assert.deepEqual([1444,1447,1448].map(an=>I(tenue(e,'tamkharit',an).debut)),['2022-08-08','2025-07-05','2026-06-25']);
 assert.deepEqual([1442,1444,1445,1446].map(an=>jours(e,'tabaski',an)),['2021-07-21','2023-06-29','2024-06-17','2025-06-07']);
 assert.equal(jours(e,'korite',1447),'2026-03-21');
 assert.equal(jours(e,'ramadan',1447),'2026-02-19');
 // Appel des Layènes : deux jours, la veille et le 1er Chaabane.
 assert.equal(jours(e,'appel',1446),'2025-01-30→2025-01-31');
 assert.equal(jours(e,'appel',1448),'2027-01-09→2027-01-10');
 // Gamou de Ndiassane : une semaine après le Mawlid.
 for(const an of [1446,1447,1448,1449])assert.equal(tenue(e,'ndiassane',an).debut-tenue(e,'gamou',an).debut,7);
});

test('quand le calcul s’est trompé d’un jour, l’autre jour annoncé était le bon, et un réglage suffit',()=>{
 const e=tout();
 // Tabaski 2026 : calculée le 27 mai « à un jour près », célébrée le 28 (CONACOC).
 let o=tenue(e,'tabaski',1447);
 assert.deepEqual([I(o.debut),o.limite,I(o.autre),o.source],['2026-05-27',true,'2026-05-28','calcul']);
 assert.match(C.origine(o),/à un jour près.*jeudi 28 mai/);
 let r=C.regler(e,C.rang(1447,12),1);
 o=tenue(r,'tabaski',1447);
 assert.deepEqual([I(o.debut),o.limite,o.autre,o.source],['2026-05-28',false,null,'annonce']);
 assert.equal(jours(r,'arafat',1447),'2026-05-27','tout le mois suit');
 assert.equal(C.origine(o),'Date réglée sur l’annonce que tu suis.');
 // Korité 2020 : calculée le 25 mai, célébrée le 24.
 o=tenue(e,'korite',1441);
 assert.deepEqual([I(o.debut),o.limite,I(o.autre)],['2020-05-25',true,'2020-05-24']);
 assert.equal(jours(C.regler(e,C.rang(1441,10),-1),'korite',1441),'2020-05-24');
 // Appel des Layènes 2026 : la date, fixée d'avance par la communauté, était d'un jour plus tôt.
 assert.equal(jours(e,'appel',1447),'2026-01-20→2026-01-21');
 assert.equal(jours(C.regler(e,C.rang(1447,8),-1),'appel',1447),'2026-01-19→2026-01-20');
});

test('régler un mois : les voisins gardent 29 ou 30 jours, le dernier réglage l’emporte',()=>{
 const e=tout(),R=C.rang(1448,9);                                     // Ramadan 1448, calculé du 9 février au 9 mars 2027
 assert.equal(I(C.unMois(R,e).debut),'2027-02-09');
 assert.equal(C.unMois(R,e).limite,true);
 for(const c of [-2,-1,0,1,2]){
  const r=C.regler(e,R,c),d=C.debuts(r.lune.sn,'sn');
  assert.equal(I(C.unMois(R,r).debut),I(J('2027-02-09')+c));
  assert.equal(C.unMois(R,r).regle,c);
  assert.equal(C.unMois(R,r).limite,false,'un mois réglé n’est plus « à un jour près »');
  for(let i=0;i<C.N;i++)assert.ok(d[i+1]-d[i]===29||d[i+1]-d[i]===30,c+' '+i);
  assert.equal(I(tenue(r,'nuit27',1448).fin),I(J('2027-03-07')+c));
 }
 // Un jour plus tard : Chawwâl, qui aurait compté 28 jours de Ramadan, recule d'un jour lui aussi, sans être marqué comme réglé.
 const tard=C.regler(e,R,1);
 assert.equal(jours(tard,'korite',1448),'2027-03-11');
 assert.equal(tenue(tard,'korite',1448).source,'calcul');
 assert.equal(jours(e,'korite',1448),'2027-03-10');
 // Hors des bornes, la valeur est ramenée à deux jours ; null rend le mois au calcul.
 assert.equal(C.regler(e,R,9).lune.sn[R],2);
 assert.deepEqual(C.regler(C.regler(e,R,1),R,null).lune.sn,{});
 assert.deepEqual(C.regler(e,C.R0,1).lune.sn,{},'le tout premier mois de la table ne se règle pas');
 // Deux mois voisins réglés à l'opposé ne tiennent pas ensemble (un mois de 34 jours) : le plus ancien revient au calcul.
 const deux=C.regler(C.regler(e,R,-2),R+1,2);
 assert.deepEqual(deux.lune.sn,{[R+1]:2});
 // Deux réglages qui tiennent ensemble restent tous les deux.
 assert.deepEqual(C.regler(C.regler(e,R,1),R+1,1).lune.sn,{[R]:1,[R+1]:1});
 // Une sauvegarde abîmée ne laisse pas passer un mois impossible.
 const abime=C.net({lune:{sn:{[R]:-2,[R+1]:2,[R+5]:1,'12':1,[R+7]:5,x:1},uq:{[R]:1}}});
 assert.deepEqual(abime.lune,{sn:{[R]:-2,[R+5]:1},uq:{[R]:1}});
 // Chaque repère a ses réglages : régler le mois du Sénégal ne touche pas celui d'Arabie saoudite.
 const a=C.net({traditions:TOUTES,ailleurs:true}),ra=C.regler(a,R,-1);
 assert.deepEqual(ra.lune,{sn:{},uq:{[R]:-1}});
 assert.equal(I(tenue(ra,'ramadan',1448).debut),I(tenue(a,'ramadan',1448).debut-1));
 assert.equal(jours(ra,'kazu-rajab',1448),jours(a,'kazu-rajab',1448));
});

test('« l’annonce est différente » : cinq jours possibles autour du calcul',()=>{
 const e=tout(),o=tenue(e,'ramadan',1448),l=C.annonces(e,o);
 assert.deepEqual(l.map(x=>[x.c,I(x.debut),x.calcul,x.choisi]),[[-2,'2027-02-07',false,false],[-1,'2027-02-08',false,false],[0,'2027-02-09',true,true],[1,'2027-02-10',false,false],[2,'2027-02-11',false,false]]);
 const r=C.regler(e,C.rang(1448,9),-1),l2=C.annonces(r,tenue(r,'ramadan',1448));
 assert.deepEqual(l2.filter(x=>x.choisi).map(x=>x.c),[-1]);
 assert.deepEqual(l2.filter(x=>x.calcul).map(x=>I(x.debut)),['2027-02-09']);
 // Une nuit : les choix portent sur le soir où l'on se retrouve.
 assert.deepEqual(C.annonces(e,tenue(e,'kazu-rajab',1448)).map(x=>I(x.debut)+'→'+I(x.fin))[2],'2027-01-05→2027-01-06');
 // Une date notée en clair n'a rien à régler.
 const p=C.persoPoser(e,{nom:'Date d’essai',date:'2027-04-03'});
 assert.deepEqual(C.annonces(p.etat,C.tenue(p.etat,C.trouver(p.etat,p.id),0)),[]);
});

test('le jour de la maquette : Kazu Rajab dans douze jours, puis tout ce qui vient',()=>{
 const e=C.net({traditions:{islam:true,mouride:true,tidiane:true}}),p=C.prochain(e,VEILLE);
 assert.equal(p.ev.id,'kazu-rajab');
 assert.equal(C.dans(p,VEILLE),'Dans 12 jours');
 assert.equal(C.quand(p),'nuit du mardi 5 au mercredi 6 janvier 2027');
 assert.equal(C.quand(p,'court'),'nuit du mardi 5 au mercredi 6 janvier');
 assert.equal(C.quand(p,'bref'),'nuit du mar. 5 au mer. 6 janv. 2027');
 assert.equal(C.dateHegire(p,e),'nuit du 27 Rajab 1448');
 assert.equal(C.dateHegire(p,e,false),'nuit du 27 Rajab');
 assert.equal(C.sure(p),'date calculée');
 assert.equal(C.origine(p),'Date calculée d’après le croissant visible au Sénégal. L’annonce fait foi.');
 const l=C.aVenir(e,VEILLE);
 assert.deepEqual(l.map(o=>o.ev.id),['kazu-rajab','appel','ramadan','nuit27','korite','arafat','tabaski','nouvel-an','tamkharit','magal','gamou-tivaouane','ndiassane','porokhane','ziarra-tivaouane']);
 for(let i=1;i<l.length;i++)if(!l[i].sansDate)assert.ok(l[i].debut>=l[i-1].debut);
 assert.deepEqual(l.filter(o=>o.sansDate).map(o=>o.ev.id),['porokhane','ziarra-tivaouane'],'sans date annoncée : à la fin, sans date inventée');
 assert.equal(C.quand(l[1]),'samedi 9 et dimanche 10 janvier 2027');
 assert.equal(C.dateHegire(l[1],e),'1er Chaabane 1448');
 // Le Ramadan 1448 se joue de peu : la carte le dit, avec l'autre jour possible.
 const ram=l[2];
 assert.deepEqual([I(ram.debut),ram.limite,I(ram.autre),C.sure(ram)],['2027-02-09',true,'2027-02-08','date calculée, à un jour près']);
 // La semaine lunaire : du lundi au dimanche, et le mois entier.
 const s=C.semaine(e,VEILLE);
 assert.equal(s.titre,'Rajab 1448');
 assert.deepEqual(s.jours.map(x=>x.sigle+' '+x.h.jour),['Lun 11','Mar 12','Mer 13','Jeu 14','Ven 15','Sam 16','Dim 17']);
 assert.deepEqual(C.semaine(e,J('2027-01-07')).titre,'Rajab – Chaabane 1448');
 const sem=C.semaine(e,J('2027-01-05'));
 assert.deepEqual(sem.jours.map(x=>x.tenues.map(t=>t.ev.id).join('+')),['','kazu-rajab','kazu-rajab','','','appel','appel']);
});

test('le mois lunaire entier : chaque jour une fois, rangé du lundi au dimanche',()=>{
 const e=tout(),g=C.grille(e,C.rang(1448,7));
 assert.equal(g.titre,'Rajab 1448');
 assert.equal(g.sous,'du 11 décembre 2026 au 9 janvier 2027');
 assert.deepEqual(g.lignes.map(l=>l.map(c=>c?c.h.jour:0)),[[0,0,0,0,1,2,3],[4,5,6,7,8,9,10],[11,12,13,14,15,16,17],[18,19,20,21,22,23,24],[25,26,27,28,29,30,0]]);
 assert.deepEqual(g.lignes[0].filter(Boolean).map(c=>c.g),[11,12,13]);
 assert.deepEqual(g.lignes.flat().filter(c=>c&&c.tenues.length).map(c=>c.h.jour+':'+c.tenues[0].ev.id),['26:kazu-rajab','27:kazu-rajab','30:appel']);
 assert.equal(C.grille(e,C.rang(1448,8)).sous,'du 10 janvier au 8 février 2027');
 assert.equal(C.grille(e,C.rang(1448,9)).sous,'du 9 février au 9 mars 2027');
 for(let r=C.R0+1;r<C.R0+C.N;r++){
  const m=C.grille(e,r),cases=m.lignes.flat().filter(Boolean);
  assert.equal(cases.length,m.mois.longueur);
  assert.deepEqual(cases.map(c=>c.h.jour),[...Array(m.mois.longueur).keys()].map(i=>i+1));
  for(const l of m.lignes)assert.equal(l.length,7);
 }
 assert.equal(C.grille(e,C.R0),null);
 assert.equal(C.grille(e,C.R0+C.N),null);
});

test('les mots : ce soir, demain, aujourd’hui, et les nuits à cheval sur deux mois',()=>{
 const e=tout(),k=tenue(e,'kazu-rajab',1448),a=tenue(e,'appel',1448),m=tenue(e,'magal',1449);
 assert.equal(C.dans(k,k.debut),'Ce soir');
 assert.equal(C.dans(k,k.debut-1),'Demain');
 assert.equal(C.dans(k,k.debut-2),'Dans 2 jours');
 assert.equal(C.dans(k,k.fin),'Aujourd’hui');
 assert.equal(C.dans(a,a.debut),'Aujourd’hui');
 assert.equal(C.dans(m,m.debut),'Aujourd’hui');
 // Une veillée à soi : le jour noté est celui du soir où l'on se retrouve.
 const p=C.persoPoser(e,{nom:'Veillée d’essai',date:'2026-12-31',forme:'nuit'}),o=C.tenue(p.etat,C.trouver(p.etat,p.id),0);
 assert.equal(C.quand(o),'nuit du jeudi 31 décembre au vendredi 1er janvier 2027');
 assert.equal(C.quand(o,'bref'),'nuit du jeu. 31 déc. au ven. 1er janv. 2027');
 assert.equal(C.dateHegire(o,p.etat),'22 Rajab 1448');
 assert.equal(C.origine(o),'Date que tu as notée.');
 assert.equal(C.sure(o),'');
 assert.equal(C.partage(k,e),'Kazu Rajab\nNuit du mardi 5 au mercredi 6 janvier 2027 (nuit du 27 Rajab 1448)\nDate calculée : l’annonce fait foi.\n— TURÂTH');
 assert.equal(C.partage(o,p.etat),'Veillée d’essai\nNuit du jeudi 31 décembre au vendredi 1er janvier 2027 (22 Rajab 1448)\n— TURÂTH');
});

test('les traditions se choisissent une à une ; chaque cloche peut se régler à part',()=>{
 let e=C.vide();
 assert.deepEqual(e.traditions,{islam:true},'au départ, seules les fêtes islamiques');
 assert.equal(C.resume(e),'1 tradition active · Rappel 2 jours avant à 09:00');
 assert.equal(C.pastille(e),'J-2');
 e=C.basculer(C.basculer(e,'mouride'),'tidiane');
 assert.equal(C.resume(e),'3 traditions actives · Rappel 2 jours avant à 09:00');
 assert.equal(C.sonne(e,ev(e,'magal')),true);
 assert.equal(C.sonne(e,ev(e,'appel')),false);
 // Une cloche réglée à part, puis rendue à sa tradition : rien ne reste noté.
 e=C.cloche(e,'appel',true);
 assert.deepEqual(e.cloches,{appel:true});
 assert.equal(C.sonne(e,ev(e,'appel')),true);
 e=C.cloche(e,'magal',false);
 assert.equal(C.sonne(e,ev(e,'magal')),false);
 e=C.cloche(C.cloche(e,'appel',false),'magal',true);
 assert.deepEqual(e.cloches,{});
 assert.equal(C.cloche(e,'inconnu',true),e);
 // Retirer une tradition ne touche pas aux autres.
 e=C.basculer(e,'mouride');
 assert.deepEqual(e.traditions,{islam:true,tidiane:true});
 assert.equal(C.resume(C.net({traditions:{}})),'Aucune tradition active · Rappel 2 jours avant à 09:00');
 // Les délais : plusieurs à la fois, jamais aucun.
 let d=C.delai(C.delai(C.vide(),7),0);
 assert.deepEqual(d.delais,[7,2,0]);
 assert.equal(C.pastille(d),'J-7 · J-2 · J');
 assert.equal(C.resume(d),'1 tradition active · Rappel 7 jours avant, 2 jours avant et le jour même à 09:00');
 d=C.delai(C.delai(d,7),2);
 assert.deepEqual(d.delais,[0]);
 assert.equal(C.pastille(d),'Jour J');
 assert.equal(C.delai(d,0),d,'le dernier délai ne se retire pas');
 assert.equal(C.delai(d,5),d,'un délai inconnu ne change rien');
});

test('la nuit du Mawlid n’est dite qu’une fois',()=>{
 const noms=e=>C.visibles(e,'tous').filter(x=>x.mois===3&&x.jour===12).map(x=>x.id);
 assert.deepEqual(noms(C.net({traditions:{islam:true}})),['gamou']);
 assert.deepEqual(noms(C.net({traditions:{}})),['gamou']);
 assert.deepEqual(noms(C.net({traditions:{islam:true,tidiane:true}})),['gamou-tivaouane']);
 assert.deepEqual(noms(C.net({traditions:{tidiane:true}})),['gamou-tivaouane']);
 assert.deepEqual(noms(C.cloche(C.net({traditions:{islam:true,tidiane:true}}),'gamou-tivaouane',false)),['gamou']);
 // Sous le filtre d'une tradition, chacune montre la sienne.
 assert.deepEqual(C.visibles(tout(),'tidiane').map(x=>x.id),['gamou-tivaouane','ziarra-tivaouane']);
 assert.ok(C.visibles(tout(),'islam').some(x=>x.id==='gamou'));
 assert.deepEqual(C.visibles(tout(),'layene').map(x=>x.id),['appel']);
 assert.deepEqual(C.visibles(tout(),'perso'),[]);
});

test('le prochain temps fort suit les traditions choisies, sans jamais reculer',()=>{
 // Sous « Tous », on met en avant un temps fort dont les rappels sont en route ; sous un filtre, le premier de la tradition.
 assert.equal(C.prochain(C.vide(),VEILLE).ev.id,'ramadan');
 assert.equal(C.prochain(C.net({traditions:{layene:true}}),VEILLE).ev.id,'appel');
 assert.equal(C.prochain(C.net({traditions:{}}),VEILLE).ev.id,'kazu-rajab','rien de choisi : le premier qui vient');
 assert.equal(C.prochain(C.vide(),VEILLE,'mouride').ev.id,'kazu-rajab');
 assert.equal(C.prochain(C.vide(),VEILLE,'qadiriyya').ev.id,'ndiassane');
 assert.equal(C.prochain(C.vide(),VEILLE,'perso'),null);
 // Jour après jour pendant trois ans : le compte à rebours ne passe jamais sous zéro, et une année suit l'autre.
 const e=tout();let avant='';const vus=new Set;
 for(let j=VEILLE;j<VEILLE+1100;j++){
  const p=C.prochain(e,j),l=C.aVenir(e,j).filter(o=>!o.sansDate);
  assert.ok(p&&p.fin>=j,'jour '+I(j));
  assert.ok(p.debut-j<140,'jamais plus de quatre mois et demi sans temps fort');
  for(const o of l)assert.ok(o.fin>=j&&o.debut-j<=385,o.ev.id+' '+I(j));
  assert.equal(l.length,12);
  const cle=p.ev.id+p.an;if(cle!==avant){assert.ok(!vus.has(cle),'une tenue passée ne revient pas : '+cle);vus.add(cle);avant=cle}
 }
 // Le soir de la veille et le jour même, la tenue est encore là ; le lendemain, c'est celle de l'année suivante.
 const k=C.tenue(e,ev(e,'kazu-rajab'),1448);
 assert.equal(C.prochaine(e,ev(e,'kazu-rajab'),k.fin).an,1448);
 assert.equal(C.prochaine(e,ev(e,'kazu-rajab'),k.fin+1).an,1449);
});

test('les rappels : deux jours avant à 9 h précises, à l’heure du téléphone',()=>{
 const e=C.net({traditions:{mouride:true}}),t=le(2026,12,24,10,31),l=C.rappels(e,t);
 assert.deepEqual(l[0],{id:'c00',date:'2027-01-03',heure:'09:00',vers:'evenement/kazu-rajab',titre:'Kazu Rajab dans 2 jours',texte:'nuit du mardi 5 au mercredi 6 janvier · date calculée'});
 assert.equal(C.instant(J('2027-01-03'),'09:00'),le(2027,1,3,9,0));
 // Quand le croissant sera difficile à voir, le rappel le dit aussi ; une date réglée sur l'annonce n'a plus besoin de réserve.
 const f=C.vide(),ram=C.rappels(f,t)[0],oram=C.prochaine(f,ev(f,'ramadan'),J('2026-12-24'));
 assert.deepEqual(ram,{id:'c00',date:'2027-02-07',heure:'09:00',vers:'evenement/ramadan',titre:'Début du Ramadan dans 2 jours',texte:'mardi 9 février · date calculée, à un jour près'});
 assert.equal(C.rappels(C.regler(f,C.rang(oram.an,9),-1,oram.repere),t)[0].texte,'lundi 8 février');
 for(const x of C.rappels(tout({delais:[7,2,0]}),t))assert.ok(x.titre.length<=60&&x.texte.length<=90&&x.texte.length>3,JSON.stringify(x));
 assert.deepEqual(l.map(x=>x.date),['2027-01-03','2027-07-21','2027-12-23'],'Kazu Rajab, le Grand Magal, puis le Kazu Rajab suivant');
 // Une minute avant l'heure, le rappel du jour est encore à venir ; à l'heure dite, il est passé.
 assert.equal(C.rappels(e,le(2027,1,3,8,59))[0].date,'2027-01-03');
 assert.equal(C.rappels(e,le(2027,1,3,9,0))[0].date,'2027-07-21');
 // Trois délais : sept jours avant, deux jours avant, et le jour où l'on se retrouve.
 const trois=C.rappels(C.net({traditions:{mouride:true},delais:[7,2,0],heure:'18:30'}),t).slice(0,3);
 assert.deepEqual(trois.map(x=>[x.date,x.heure,x.titre]),[['2026-12-29','18:30','Kazu Rajab dans 7 jours'],['2027-01-03','18:30','Kazu Rajab dans 2 jours'],['2027-01-05','18:30','Kazu Rajab, c’est ce soir']]);
 assert.equal(C.titreRappel(C.tenue(tout(),ev(tout(),'appel'),1448),0),'Appel des Layènes : aujourd’hui et demain');
 assert.equal(C.titreRappel(C.tenue(tout(),ev(tout(),'magal'),1449),0),'Grand Magal de Touba, c’est aujourd’hui');
 // Aucune tradition, aucune cloche : aucun rappel. Une cloche seule suffit.
 assert.deepEqual(C.rappels(C.net({traditions:{}}),t),[]);
 assert.deepEqual(C.rappels(C.cloche(C.net({traditions:{}}),'appel',true),t).map(x=>x.vers),['evenement/appel','evenement/appel']);
 // Une cloche coupée dans une tradition choisie ne sonne pas.
 assert.ok(!C.rappels(C.cloche(e,'kazu-rajab',false),t).some(x=>x.vers==='evenement/kazu-rajab'));
 // Une date réglée sur l'annonce déplace son rappel, et ne se dit plus « calculée ».
 const r=C.rappels(C.regler(e,C.rang(1448,7),1),t)[0];
 assert.deepEqual([r.date,r.texte],['2027-01-04','nuit du mercredi 6 au jeudi 7 janvier']);
});

test('les rappels : deux temps forts le même jour n’en font qu’un, et la liste reste courte et propre',()=>{
 const t=le(2026,12,24,10,31);
 let e=C.net({traditions:{mouride:true}});
 const p=C.persoPoser(e,{nom:'Rencontre d’essai',date:'2027-01-05'});
 e=p.etat;
 const l=C.rappels(e,t);
 assert.deepEqual(l[0],{id:'c00',date:'2027-01-03',heure:'09:00',vers:'',titre:'2 temps forts approchent',texte:'Kazu Rajab · Rencontre d’essai'});
 // Tout allumé, trois délais, quarante dates personnelles : jamais plus de soixante rappels, tous valides pour Android.
 let plein=tout({delais:[7,2,0]});
 for(let i=0;i<45;i++){const x=C.persoPoser(plein,{nom:'Date d’essai '+i,mois:1+i%12,jour:1+i%29});if(x)plein=x.etat}
 assert.equal(plein.perso.length,C.MAX_PERSO);
 const tous=C.rappels(plein,t);
 assert.equal(tous.length,60);
 assert.equal(new Set(tous.map(x=>x.id)).size,60);
 let avant='';
 for(const x of tous){
  assert.match(x.id,/^c[0-9a-z]{2}$/);
  assert.ok(C.jourIso(x.date)!=null&&C.heure(x.heure));
  assert.ok(x.date>avant,'dans l’ordre, un seul par jour');avant=x.date;
  assert.ok(x.titre.length>0&&x.titre.length<=60&&x.texte.length<=90,x.titre);
  assert.match(x.vers,/^(evenement\/[a-z0-9-]{2,24})?$/);
  assert.ok(C.instant(C.jourIso(x.date),x.heure)>t);
 }
 // Sans rien d'allumé au-delà du catalogue, la liste couvre un peu plus d'un an.
 const an=C.rappels(tout(),t);
 assert.ok(C.jourIso(an[an.length-1].date)-C.aujourdhui(t)<=400);
 assert.ok(C.jourIso(an[an.length-1].date)-C.aujourdhui(t)>330);
});

test('les dates annoncées chaque année : aucune date inventée, celle que la personne note',()=>{
 let e=tout();
 const sans=()=>C.aVenir(e,VEILLE).filter(o=>o.sansDate).map(o=>o.ev.id);
 assert.deepEqual(sans(),['porokhane','ziarra-tivaouane']);
 assert.equal(C.tenue(e,ev(e,'porokhane'),1448),null);
 e=C.annoncer(e,'porokhane','2027-03-04');
 assert.deepEqual(sans(),['ziarra-tivaouane']);
 const o=C.prochaine(e,ev(e,'porokhane'),VEILLE);
 assert.deepEqual([I(o.debut),o.source,C.sure(o),C.origine(o)],['2027-03-04','annonce','date annoncée','Date annoncée, que tu as notée.']);
 assert.ok(C.rappels(C.net({...e,traditions:{mouride:true}}),le(2026,12,24)).some(x=>x.vers==='evenement/porokhane'&&x.date==='2027-03-02'&&!/calculée/.test(x.texte)));
 // Une fois passée, elle redevient « à annoncer » ; une date fausse ou sur un temps fort à date fixe est refusée.
 assert.equal(C.prochaine(e,ev(e,'porokhane'),J('2027-03-05')),null);
 assert.deepEqual(C.aVenir(e,J('2027-03-05')).filter(x=>x.sansDate).map(x=>x.ev.id),['porokhane','ziarra-tivaouane']);
 assert.deepEqual(C.annoncer(e,'porokhane','2027-02-31').dates,{});
 assert.deepEqual(C.annoncer(e,'porokhane','').dates,{});
 assert.deepEqual(C.annoncer(C.vide(),'magal','2027-07-22').dates,{});
});

test('mes dates : chaque année à une date de l’hégire, ou un jour précis',()=>{
 let e=C.vide();
 const a=C.persoPoser(e,{nom:'  Rencontre   annuelle d’essai ',lieu:'Lieu d’essai',mois:8,jour:15,forme:'nuit'});
 e=a.etat;
 assert.match(a.id,/^p[a-z0-9]{2,23}$/);
 assert.deepEqual(C.trouver(e,a.id),{id:a.id,tr:'perso',nom:'Rencontre annuelle d’essai',forme:'nuit',lieu:'Lieu d’essai',mois:8,jour:15});
 const o=C.prochaine(e,C.trouver(e,a.id),VEILLE);
 assert.deepEqual([I(o.debut),I(o.fin),o.an,C.dateHegire(o,e)],['2027-01-23','2027-01-24',1448,'nuit du 15 Chaabane 1448']);
 assert.equal(C.prochaine(e,C.trouver(e,a.id),J('2027-01-25')).an,1449,'elle revient l’année suivante');
 assert.equal(C.sonne(e,C.trouver(e,a.id)),true,'une date à soi sonne, sauf si on coupe sa cloche');
 // La modifier garde son repère ; l'ôter retire aussi sa cloche.
 const b=C.persoPoser(e,{id:a.id,nom:'Autre nom d’essai',date:'2027-05-01'});
 assert.equal(b.id,a.id);
 assert.deepEqual(b.etat.perso,[{id:a.id,tr:'perso',nom:'Autre nom d’essai',forme:'jour',lieu:'',date:'2027-05-01'}]);
 const coupe=C.cloche(b.etat,a.id,false);
 assert.deepEqual(coupe.cloches,{[a.id]:false});
 assert.deepEqual(C.persoOter(coupe,a.id),C.vide());
 // Sous « Mes dates » et sous « Tous ».
 assert.deepEqual(C.aVenir(b.etat,VEILLE,'perso').map(x=>x.ev.id),[a.id]);
 assert.ok(C.aVenir(b.etat,VEILLE).some(x=>x.ev.id===a.id));
 assert.equal(C.prochaine(b.etat,C.trouver(b.etat,a.id),J('2027-05-02')),null,'un jour précis ne revient pas');
 // Ce qui n'a pas de nom ou pas de vraie date n'entre pas.
 for(const x of [{nom:'',date:'2027-05-01'},{nom:'Essai',date:'2027-13-01'},{nom:'Essai',mois:13,jour:1},{nom:'Essai',mois:2,jour:31},{nom:'Essai'},{nom:'\u202e\u0007',date:'2027-05-01'}])assert.equal(C.persoPoser(C.vide(),x),null,JSON.stringify(x));
 assert.equal(C.persoPoser(C.vide(),{nom:'x'.repeat(200),date:'2027-05-01'}).etat.perso[0].nom.length,C.NOM);
});

test('hors du Sénégal : les fêtes suivent le calendrier d’Arabie saoudite, les confréries restent à la date du pays',()=>{
 const ici=tout(),a=tout({ailleurs:true});
 const k=tenue(a,'korite',1448);
 assert.deepEqual([I(k.debut),k.repere,I(k.pays.debut),k.limite],['2027-03-09','uq','2027-03-10',false]);
 assert.equal(C.origine(k),'Date du calendrier d’Arabie saoudite. L’annonce de ta mosquée fait foi. Au Sénégal : mercredi 10 mars 2027.');
 assert.equal(C.sure(k),'date calculée');
 for(const id of ['magal','kazu-rajab','gamou-tivaouane','appel','ndiassane'])assert.equal(jours(a,id,1448),jours(ici,id,1448),id);
 assert.equal(C.semaine(a,VEILLE).jours[3].h.jour,15);
 assert.equal(C.semaine(ici,VEILLE).jours[3].h.jour,14);
 // Une date à soi suit le calendrier que l'on a sous les yeux.
 const p=C.persoPoser(a,{nom:'Date d’essai',mois:8,jour:15});
 assert.equal(I(C.tenue(p.etat,C.trouver(p.etat,p.id),1448).fin),I(C.leJour(1448,8,15,a,'uq')));
 // Le Sénégal n'est jamais en avance sur l'Arabie saoudite, et rarement à plus d'un jour.
 let ecarts=[0,0,0];
 for(let an=1441;an<=1499;an++)for(const id of ['ramadan','korite','tabaski']){const n=tenue(ici,id,an).debut-tenue(a,id,an).debut;assert.ok(n>=0&&n<=2,id+an);ecarts[n]++}
 assert.ok(ecarts[1]>ecarts[0]&&ecarts[2]<5,ecarts.join(' '));
});

test('des réglages abîmés redeviennent sains ; restaurer ajoute sans rien effacer',()=>{
 assert.deepEqual(C.net(null),C.vide());
 assert.deepEqual(C.net('x'),C.vide());
 assert.deepEqual(C.net({traditions:{islam:1,mouride:true,inconnue:true},delais:[2,2,9,'x'],heure:'25:00',cloches:{magal:'oui',appel:false,rien:true},ailleurs:'oui',dates:{magal:'2027-01-01',porokhane:'x'},perso:'non',filtre:'autre',lune:'x'}),
  {...C.vide(),traditions:{mouride:true},cloches:{appel:false}});
 assert.deepEqual(C.net({delais:[]}).delais,[2],'il reste toujours un délai');
 assert.deepEqual(C.net({delais:[0,7]}).delais,[7,0]);
 assert.equal(C.net({heure:'06:45'}).heure,'06:45');
 assert.equal(C.net({filtre:'perso'}).filtre,'perso');
 assert.equal(C.change(C.vide()),false);
 assert.equal(C.change(C.net({filtre:'mouride'})),false,'regarder une tradition n’est pas un réglage à sauvegarder');
 assert.equal(C.change(C.basculer(C.vide(),'mouride')),true);
 // Deux fois la même date personnelle n'en font qu'une ; au-delà de quarante, les suivantes sont laissées.
 const p={id:'pessai',nom:'Date d’essai',date:'2027-05-01'};
 assert.equal(C.net({perso:[p,p,{...p,id:'autre'},{...p,id:'Pmaj'}]}).perso.length,1);
 assert.equal(C.net({perso:[...Array(60).keys()].map(i=>({...p,id:'p'+i}))}).perso.length,C.MAX_PERSO);
 // Restaurer : ce que l'appareil a réglé reste, ce que la sauvegarde apporte s'ajoute.
 const ici=C.net({traditions:{islam:true,layene:true},delais:[0],heure:'07:00',cloches:{magal:true},perso:[p],lune:{sn:{[C.rang(1448,9)]:1}},dates:{porokhane:'2027-03-04'}});
 const recu=C.net({traditions:{mouride:true},delais:[7],heure:'20:00',cloches:{magal:false,appel:false},ailleurs:true,perso:[{...p,nom:'Autre'},{...p,id:'pautre'}],lune:{sn:{[C.rang(1448,9)]:-1,[C.rang(1448,12)]:1},uq:{[C.rang(1449,1)]:1}},dates:{porokhane:'2027-01-01','ziarra-tivaouane':'2027-02-02'}});
 const u=C.reunir(ici,recu);
 assert.deepEqual(u.traditions,{islam:true,mouride:true,layene:true});
 assert.deepEqual(u.delais,[7,0]);
 assert.equal(u.heure,'07:00');
 assert.deepEqual(u.cloches,{magal:true,appel:false});
 assert.equal(u.ailleurs,true);
 assert.deepEqual(u.perso.map(x=>[x.id,x.nom]),[['pessai','Date d’essai'],['pautre','Date d’essai']]);
 assert.deepEqual(u.lune,{sn:{[C.rang(1448,9)]:1,[C.rang(1448,12)]:1},uq:{[C.rang(1449,1)]:1}});
 assert.deepEqual(u.dates,{porokhane:'2027-03-04','ziarra-tivaouane':'2027-02-02'});
 assert.deepEqual(C.reunir(ici,null),ici);
 // Sur un appareil où rien n'est réglé, la sauvegarde revient telle quelle : une tradition retirée ne revient pas d'elle-même.
 assert.deepEqual(C.reunir(null,recu),recu);
 assert.deepEqual(C.reunir(C.net({filtre:'mouride'}),recu),{...recu,filtre:'mouride'});
 assert.deepEqual(C.reunir(C.vide(),C.net({traditions:{}})).traditions,{});
});

test('le fichier d’agenda : une journée entière par temps fort, une alarme par délai',()=>{
 const e=C.net({traditions:{mouride:true},delais:[7,2,0]}),t=le(2026,12,24,10,31),f=C.agenda(e,t,'kazu-rajab');
 assert.ok(f.endsWith('END:VCALENDAR\r\n'));
 const l=f.split('\r\n');
 assert.deepEqual(l.slice(0,5),['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TURATH//Calendrier//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH']);
 assert.ok(l.includes('UID:calendrier-kazu-rajab-1448@turath'));
 assert.ok(l.includes('DTSTART;VALUE=DATE:20270105'));
 assert.ok(l.includes('DTEND;VALUE=DATE:20270107'),'la fin est exclue : le 5 et le 6');
 assert.ok(l.includes('SUMMARY:Kazu Rajab'));
 assert.ok(l.includes('DESCRIPTION:Nuit du 27 Rajab 1448. Date calculée : l’annonce fait foi.'));
 assert.deepEqual(l.filter(x=>x.startsWith('TRIGGER:')),['TRIGGER:-P6DT15H','TRIGGER:-P1DT15H','TRIGGER:PT9H']);
 assert.deepEqual(l.filter(x=>x.startsWith('DESCRIPTION:Kazu')),['DESCRIPTION:Kazu Rajab dans 7 jours','DESCRIPTION:Kazu Rajab dans 2 jours','DESCRIPTION:Kazu Rajab\\, c’est ce soir']);
 assert.match(l.find(x=>x.startsWith('DTSTAMP:')),/^DTSTAMP:\d{8}T\d{6}Z$/);
 for(const x of l)assert.ok(Buffer.byteLength(x)<=75,x);
 // Tout l'agenda : les temps forts dont la cloche est en route, sur un an.
 const tout1=C.agenda(e,t);
 assert.deepEqual(tout1.split('\r\n').filter(x=>x.startsWith('SUMMARY:')),['SUMMARY:Kazu Rajab','SUMMARY:Grand Magal de Touba']);
 assert.equal(C.agenda(C.net({traditions:{}}),t),'');
 assert.equal(C.agenda(e,t,'porokhane'),'','sans date annoncée, rien à mettre dans l’agenda');
 // Un temps fort demandé par son nom s'exporte même cloche coupée ; les longues lignes sont pliées.
 const long=C.agenda(C.net({traditions:{}}),t,'gamou-tivaouane');
 assert.ok(long.includes('SUMMARY:Gamou de Tivaouane et de Médina Baye'));
 const p=C.persoPoser(C.vide(),{nom:'Nom d’essai, avec ; des signes \\ à protéger et assez long pour être plié',date:'2027-01-05'});
 const plie=C.agenda(p.etat,t,p.id).split('\r\n');
 for(const x of plie)assert.ok(Buffer.byteLength(x)<=75,x);
 assert.ok(plie.join('\n').replace(/\n /g,'').includes('SUMMARY:Nom d’essai\\, avec \\; des signes \\\\ à protéger'));
 // Le déclic d'une alarme : à l'heure choisie, tant de jours avant minuit du jour où l'on se retrouve.
 assert.deepEqual([[0,'09:00'],[0,'00:00'],[1,'00:00'],[2,'09:30'],[7,'09:00'],[2,'23:59'],[0,'18:05']].map(([d,h])=>C.declic(d,h)),['PT9H','PT0M','-P1D','-P1DT14H30M','-P6DT15H','-P1DT1M','PT18H5M']);
});

test('sur l’accueil : ce qui arrive dans les deux jours, pour les cloches en route',()=>{
 const e=C.net({traditions:{mouride:true,layene:true}}),k=J('2027-01-05');
 assert.deepEqual(C.proches(e,k-3),[]);
 assert.deepEqual(C.proches(e,k-2).map(o=>o.ev.id),['kazu-rajab']);
 assert.deepEqual(C.proches(e,k).map(o=>o.ev.id),['kazu-rajab']);
 assert.deepEqual(C.proches(e,k+2).map(o=>o.ev.id),['appel']);
 assert.deepEqual(C.proches(e,k+1).map(o=>o.ev.id),['kazu-rajab'],'le jour de la cérémonie, il est encore là');
 assert.deepEqual(C.proches(C.net({traditions:{}}),k),[]);
});

test('le catalogue : des repères propres, des faits sans consigne',()=>{
 const ids=C.EVENEMENTS.map(x=>x.id);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(C.TRADITIONS.map(t=>t.id),['islam','mouride','tidiane','layene','qadiriyya']);
 for(const x of C.EVENEMENTS){
  assert.match(x.id,/^[a-z0-9-]{2,24}$/);
  assert.ok(C.tradition(x.tr)&&x.tr!=='perso',x.id);
  assert.ok(C.FORMES.includes(x.forme),x.id);
  assert.ok(x.nom&&x.nom.length<=44&&x.sous&&x.note,x.id);
  assert.ok(!x.outil||C.OUTILS[x.outil],x.id);
  assert.ok(x.mois?x.mois>=1&&x.mois<=12&&x.jour>=1&&x.jour<=30:!x.jour,x.id);
  // Un repère dit ce qui est, jamais ce qu'il faudrait faire.
  assert.doesNotMatch(x.note+' '+x.sous,/il faut|tu dois|on doit|obligatoire|recommandé|méritoire|récompense|péché/i,x.id);
  assert.ok((C.titreRappel({ev:x},7)).length<=60,x.id);
 }
 assert.deepEqual(C.EVENEMENTS.filter(x=>!x.mois).map(x=>x.id),['porokhane','ziarra-tivaouane'],'les seuls sans règle de date vérifiée');
 assert.deepEqual(C.EVENEMENTS.filter(x=>x.remplace).map(x=>[x.id,x.remplace]),[['gamou-tivaouane','gamou']]);
 for(const o of Object.values(C.OUTILS))assert.doesNotMatch(o.nom+o.sous,/il faut|tu dois/i);
 assert.equal(C.MOIS.length,12);
 // Chaque temps fort à date fixe a lieu une fois par année lunaire, d'un bout à l'autre de la table.
 const e=tout();
 for(const x of C.EVENEMENTS.filter(x=>x.mois))for(let an=1441;an<=1499;an++){
  const o=C.tenue(e,x,an),h=C.hegire(o.fin,e);
  assert.deepEqual([h.an,h.mois],[an,x.mois],x.id+an);
  assert.ok(h.jour===x.jour||(x.jour===30&&h.jour===29));
  assert.equal(o.fin-o.debut,x.forme==='jour'?0:1);
 }
});

test('la Lune dessinée suit la vraie : nouvelle à chaque conjonction calculée, pleine au milieu',()=>{
  let pire=0;
  for(let k=222;k<=952;k++){
    const f=C.phase(L.nouvelleLune(k)*864e5),e=Math.min(f,1-f);
    pire=Math.max(pire,e);
  }
  // La lunaison moyenne s'écarte de la vraie de quatorze heures au plus : deux centièmes de tour.
  assert.ok(pire<.025,`écart de ${pire.toFixed(4)} tour`);
  // Le soir du 24 décembre 2026 (14 Rajab), la Lune est pleine ; huit jours plus tôt, c'est le premier quartier.
  const f=C.phase(Date.UTC(2026,11,24,19));
  assert.ok(f>.47&&f<.56,`pleine lune : ${f.toFixed(3)}`);
  const q=C.phase(Date.UTC(2026,11,16,19));
  assert.ok(q>.2&&q<.3,`premier quartier : ${q.toFixed(3)}`);
  assert.ok(C.phase(0)>=0&&C.phase(0)<1&&C.phase(-1e13)>=0&&C.phase(-1e13)<1);
});

test('les années suivantes d’un temps fort, pour préparer un voyage',()=>{
  const e=tout(),j0=J('2026-12-24'),o=C.prochaine(e,ev(e,'magal'),j0),l=C.suivantes(e,o);
  assert.equal(I(o.debut),'2027-07-23');
  assert.deepEqual(l.map(x=>x.an),[1450,1451]);
  // Dix-huit Safar : onze jours plus tôt chaque année, à un jour près.
  l.reduce((avant,x)=>{const d=avant.debut-x.debut;assert.ok(d===-354||d===-355||d===-353,`écart ${d}`);return x},o);
  assert.equal(C.suivantes(e,o,3).length,3);
  // Une date annoncée chaque année, ou notée une seule fois, n'a pas de suite connue.
  const p=C.persoPoser(e,{nom:'Ziarra de la famille',date:'2027-03-06',forme:'jour'});
  assert.deepEqual(C.suivantes(p.etat,C.prochaine(p.etat,C.trouver(p.etat,p.id),j0)),[]);
  assert.deepEqual(C.suivantes(e,null),[]);
  // Une date à soi qui revient chaque année lunaire en a une.
  const r=C.persoPoser(e,{nom:'Gamou du dahira',mois:5,jour:10,forme:'nuit'}),or=C.prochaine(r.etat,C.trouver(r.etat,r.id),j0);
  assert.equal(C.suivantes(r.etat,or).length,2);
  // En fin de table, la suite s'arrête sans erreur.
  const fin=C.prochaine(e,ev(e,'magal'),J('2076-06-01'));
  assert.ok(C.suivantes(e,fin,5).length<5);
});
