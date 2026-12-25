// Essais des règles du Dollu : node --test server/android/dollu/dollu.test.cjs. Textes d'essai inventés, sans contenu religieux.
const test=require('node:test'),assert=require('node:assert/strict'),D=require('./coeur.js');
const admin='A'.repeat(24),dev=n=>String(n).repeat(24);
const dollu=()=>({...D.neuf('Recueil du soir',1),textes:[
 {id:'texteaaa',source:'pdf',ref:'f1',titre:'Premier cahier',pages:12},{id:'textebbb',source:'appli',ref:'oe_x',titre:'Poème des saisons',pages:8},
 {id:'texteccc',source:'photos',ref:'f2',titre:'Feuillets',pages:5},{id:'texteddd',source:'appli',ref:'l1',titre:'Chant du fleuve',pages:3}]});

test('un Dollu mixte se feuillette comme un seul livre',()=>{
 const d=dollu();
 assert.equal(D.total(d),28);
 assert.deepEqual(D.plages(d).map(p=>[p.de,p.a]),[[1,12],[13,20],[21,25],[26,28]]);
 assert.deepEqual([D.resoudre(d,1).locale,D.resoudre(d,12).texte.id,D.resoudre(d,13).texte.id,D.resoudre(d,13).locale],[1,'texteaaa','textebbb',1]);
 assert.deepEqual([D.resoudre(d,6).i,D.resoudre(d,6).locale,D.resoudre(d,28).i,D.resoudre(d,28).locale],[0,6,3,3]);
 assert.equal(D.resoudre(d,0),null);assert.equal(D.resoudre(d,29),null);assert.equal(D.resoudre(d,2.5),null);
 assert.equal(D.globale(d,'texteccc',2),22);assert.equal(D.globale(d,'texteccc',6),0);
});
test('réordonner ou retirer un texte garde la page en cours',()=>{
 let d=dollu();d.page=15; // troisième page du Poème des saisons
 d=D.deplacer(d,1,0);
 assert.deepEqual(d.textes.map(t=>t.id),['textebbb','texteaaa','texteccc','texteddd']);
 assert.equal(d.page,3);assert.equal(D.resoudre(d,d.page).texte.id,'textebbb');
 d=D.oter(d,'texteaaa');assert.equal(D.total(d),16);assert.equal(d.page,3);
 d=D.oter(d,'textebbb');assert.equal(d.page,3);assert.equal(D.oter(D.oter(d,'texteccc'),'texteddd').page,1);
 assert.equal(D.deplacer(d,0,9),d);
});
test('un Dollu relu est contrôlé',()=>{
 const d=dollu();d.plan={actif:true,jours:[5,0,5,9],heures:['20:30','06:00','25:00','06:00'],faits:['2026-12-24','hier']};
 d.partage={code:'MNB3A9',admin,suivre:1,envoye:28};
 const v=D.verifier(JSON.parse(JSON.stringify(d)));
 assert.deepEqual([v.plan.jours,v.plan.heures,v.plan.faits],[[0,5],['06:00','20:30'],['2026-12-24']]);
 assert.equal(v.partage.suivre,true);
 assert.equal(D.verifier({...d,textes:[...d.textes,d.textes[0]]}),null);
 assert.equal(D.verifier({...d,textes:[{...d.textes[0],pages:0}]}),null);
 assert.equal(D.verifier({...d,schema:'autre'}),null);
 assert.equal(D.verifier({...d,partage:{code:'abc',admin}}).partage,null);
});
test('le prochain rappel suit les jours et les heures choisis',()=>{
 const plan={actif:true,jours:[5,0],heures:['20:30','06:00'],faits:[]}; // vendredi et dimanche
 const le=(...a)=>new Date(...a),h=d=>[d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()];
 assert.deepEqual(h(D.prochain(plan,le(2026,11,24,10,31))),[2026,12,25,6,0]);   // jeudi → vendredi 6 h
 assert.deepEqual(h(D.prochain(plan,le(2026,11,25,6,0))),[2026,12,25,20,30]);   // à 6 h pile : le suivant
 assert.deepEqual(h(D.prochain(plan,le(2026,11,25,21,0))),[2026,12,27,6,0]);    // vendredi soir → dimanche
 assert.deepEqual(h(D.prochain(plan,le(2026,11,27,23,0))),[2027,1,1,6,0]);      // dimanche soir → vendredi, l'année suivante
 assert.deepEqual(h(D.prochain({...plan,jours:[4],heures:['10:00']},le(2026,11,24,10,31))),[2026,12,31,10,0]); // le jour même, heure passée
 assert.equal(D.prochain({...plan,actif:false},le(2026,11,24)),null);
 assert.equal(D.prochain({...plan,jours:[]},le(2026,11,24)),null);
});
test('la semaine compte les jours lus, sans série',()=>{
 let plan={actif:true,jours:[5,0],heures:['06:00'],faits:['2026-12-18','2026-12-21','2026-12-25']};
 const jeudi=new Date(2026,11,24,10,31);
 let s=D.semaine(plan,new Date(2026,11,25,22,0));
 assert.deepEqual([s.lus,s.sur,s.jours[0].date,s.jours[6].date],[1,2,'2026-12-21','2026-12-27']); // le lundi lu n'était pas prévu
 assert.equal(s.jours.filter(j=>j.ici).length,1);
 plan=D.marquer(plan,jeudi);assert.equal(D.marquer(plan,jeudi),plan);
 s=D.semaine({...plan,jours:[]},jeudi);assert.deepEqual([s.lus,s.sur],[3,7]);
});
test('suivre le guide, s’en détacher, y revenir',()=>{
 const S=D.suivi;let s=S.creer(4);
 assert.equal(s.etat,'seul');
 s=S.recu(s,6,1,28);assert.deepEqual([s.etat,s.page],['suit',6]);
 s=S.recu(s,7,1,28);assert.deepEqual([s.etat,s.page],['suit',7]);
 s=S.tourner(s,3,28);assert.deepEqual([s.etat,s.page,s.guide],['detache',3,7]);
 s=S.recu(s,8,1,28);assert.deepEqual([s.etat,s.page,s.guide],['detache',3,8]);   // le guide avance, le lecteur reste où il est
 s=S.revenir(s);assert.deepEqual([s.etat,s.page],['suit',8]);
 s=S.tourner(S.tourner(s,9,28),8,28);assert.equal(s.etat,'suit');                // revenu de lui-même sur la page du guide
 s=S.recu(s,8,0,28);assert.deepEqual([s.etat,s.page],['seul',8]);                // le guide coupe le suivi : chacun garde sa page
 assert.equal(S.tourner(s,29,28),s);assert.equal(S.revenir(s),s);
 assert.equal(S.recu(S.creer(2),99,1,28).etat,'seul');
 let e={};e=D.emettre(e,5,1000);assert.deepEqual(e,{page:5,quand:1000});
 assert.equal(D.emettre(e,5,2000),null);assert.equal(D.emettre(e,6,1100),null);assert.deepEqual(D.emettre(e,6,1250),{page:6,quand:1250});
});
const salle=()=>D.salle.creer({admin,k:'q',t:'Partage du cercle',textes:[{id:'texteaaa',t:'Premier cahier',n:12,g:4},{id:'textebbb',t:'Poème des saisons',n:0,g:3}]},1,()=>.5);
test('prises partielles : 2 sur 4, puis 1, puis 1, et rien de plus',()=>{
 const S=salle(),P=D.salle;
 assert.match(S.c,/^[A-HJKMNP-Z2-9]{6}$/);
 assert.equal(P.prendre(S,{dev:dev(1),i:'texteaaa',x:2,nom:'Awa'}).ok,1);
 assert.equal(P.etat(S,dev(2)).textes[0].pris,2);
 assert.equal(P.prendre(S,{dev:dev(2),i:'texteaaa',x:1}).ok,1);
 assert.deepEqual(P.prendre(S,{dev:dev(3),i:'texteaaa',x:2}),{e:'reste',r:1,v:S.v});  // 2 demandées, 1 seule libre : rien n'est pris
 assert.equal(P.prendre(S,{dev:dev(3),i:'texteaaa',x:1}).ok,1);
 assert.deepEqual(P.prendre(S,{dev:dev(4),i:'texteaaa',x:1}),{e:'reste',r:0,v:S.v});
 const E=P.etat(S,dev(1));
 assert.deepEqual([E.textes[0].pris,E.textes[0].g,D.statut(E.textes[0]),D.statut(E.textes[1])],[4,4,'pris','libre']);
 assert.deepEqual(E.textes[0].miens,[{cl:1,x:2,d:0}]);assert.equal(E.textes[0].tous,undefined);
 for(const x of[0,100,1.5,'2'])assert.equal(P.prendre(S,{dev:dev(5),i:'textebbb',x}).e,'bad');
 assert.equal(P.prendre(S,{dev:'court',i:'textebbb',x:1}).e,'bad');assert.equal(P.prendre(S,{dev:dev(5),i:'inconnu1',x:1}).e,'bad');
});
test('avancer, corriger, rendre, terminer',()=>{
 const S=salle(),P=D.salle;
 const a=P.prendre(S,{dev:dev(1),i:'textebbb',x:2,nom:'Awa'}).cl,b=P.prendre(S,{dev:dev(2),i:'textebbb',x:1,nom:'voir www.exemple.fr/x'}).cl;
 assert.equal(P.avancer(S,{dev:dev(2),cl:a,d:1}).e,'bad');                 // la part d'un autre
 assert.equal(P.avancer(S,{dev:dev(1),cl:a,d:1}).ok,1);
 assert.equal(P.avancer(S,{dev:dev(1),cl:a,d:-1}).ok,1);assert.equal(P.avancer(S,{dev:dev(1),cl:a,d:-1}).e,'borne');
 assert.equal(P.avancer(S,{dev:dev(1),cl:a,d:1}).ok,1);
 assert.equal(P.rendre(S,{dev:dev(1),cl:a}).ok,1);                         // 1 récitée sur 2 : la seconde redevient libre
 let E=P.etat(S,dev(1),admin);
 assert.deepEqual([E.textes[1].pris,E.textes[1].fait,E.chef],[2,1,1]);
 assert.deepEqual(E.textes[1].tous,[{cl:a,nom:'Awa',x:1,d:1},{cl:b,nom:'',x:1,d:0}]);  // un nom qui cache un lien est effacé
 assert.equal(P.rendre(S,{dev:dev(1),cl:a}).e,'fini');
 assert.equal(P.rendre(S,{dev:dev(3),cl:b}).e,'bad');assert.equal(P.rendre(S,{admin,cl:b}).ok,1);   // l'organisateur libère une part oubliée
 assert.equal(P.prendre(S,{dev:dev(1),i:'textebbb',x:2}).ok,1);            // s'ajoute à sa part
 assert.deepEqual(P.etat(S,dev(1)).textes[1].miens,[{cl:a,x:3,d:1}]);
 P.avancer(S,{dev:dev(1),cl:a,d:1});P.avancer(S,{dev:dev(1),cl:a,d:1});
 E=P.etat(S,dev(9));assert.equal(D.statut(E.textes[1]),'complet');
 assert.deepEqual(D.bilan(E),{objectif:7,pris:3,fait:3,libres:4,complet:false});
});
test('l’organisateur règle les objectifs et la liste',()=>{
 const S=salle(),P=D.salle;P.prendre(S,{dev:dev(1),i:'texteaaa',x:3});
 assert.deepEqual(P.regler(S,{admin,op:'objectif',i:'texteaaa',g:2}),{e:'reste',r:3});
 assert.equal(P.regler(S,{admin,op:'objectif',i:'texteaaa',g:3}).ok,1);assert.equal(D.statut(P.etat(S,dev(1)).textes[0]),'pris');
 assert.equal(P.regler(S,{admin:dev(1),op:'objectif',i:'texteaaa',g:9}).e,'bad');
 assert.equal(P.regler(S,{admin,op:'ajout',texte:{id:'texteccc',t:'Feuillets',n:5,g:99}}).ok,1);
 assert.equal(P.regler(S,{admin,op:'ajout',texte:{id:'texteccc',t:'Doublon',n:5,g:1}}).e,'bad');
 assert.equal(P.regler(S,{admin,op:'retrait',i:'texteaaa'}).e,'reste');assert.equal(P.regler(S,{admin,op:'retrait',i:'texteccc'}).ok,1);
 assert.equal(D.salle.creer({admin,k:'q',t:'x',textes:[]}).e,'bad');
 assert.equal(D.salle.creer({admin,k:'q',t:'Cercle',textes:[{id:'texteaaa',t:'A',n:0,g:0}]}).e,'bad');
});
test('un Dollu partagé : seul le guide tourne la page',()=>{
 const S=D.salle.creer({admin,k:'d',t:'Recueil du soir',textes:[{id:'texteaaa',t:'Premier cahier',n:12,g:0},{id:'textebbb',t:'Poème',n:8,g:0}]}),P=D.salle;
 assert.equal(P.tourner(S,{admin,page:6,suivre:1}).ok,1);
 assert.deepEqual([P.etat(S,dev(1)).page,P.etat(S,dev(1)).suivre],[6,1]);
 assert.equal(P.tourner(S,{admin:dev(1),page:7}).e,'bad');assert.equal(P.tourner(S,{admin,page:21}).e,'bad');
 assert.equal(P.prendre(S,{dev:dev(1),i:'texteaaa',x:1}).e,'bad');
 assert.equal(D.salle.creer({admin,k:'d',t:'Vide',textes:[{id:'texteaaa',t:'A',n:0,g:0}]}).e,'bad');
});
