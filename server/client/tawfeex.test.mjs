// Les règles de Tawfeex sans écran, et l'envoi des fichiers. node --test server/client/tawfeex.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './tawfeex-regles.mjs';
import * as A from './tawfeex-art.mjs';
import {onde,deposer,sansTrace,envoyer,deposes} from './tawfeex-fichiers.mjs';
import {createCommunityApi} from './community-api.mjs';
const E='\u202f',N='\u00a0',MOI='10000000-0000-4000-8000-000000000001';
const post=(n,plus={})=>({id:`${String(n).padStart(8,'0')}-0000-4000-8000-000000000000`,a:'auteur'+n,k:'p',t:'',x:'Texte '+n,...plus});

test('chaque sujet, chaque rayon et chaque avis a son dessin et son encre',()=>{
 for(const [nom,[ico,ton]] of Object.entries(R.SUJETS)){assert.ok(A.ICONES[ico],nom+' '+ico);assert.ok(R.ENCRES.includes(ton),nom)}
 for(const [r,[nom,ico,ton]] of Object.entries(R.RAYONS)){assert.ok(nom&&A.ICONES[ico],r);assert.ok(R.ENCRES.includes(ton),r)}
 for(const o of ['aime','reponse','replique','utile','choisie','suivi','demande','commande','relecture','inconnu']){const x=R.avis({o,nom:'Essai'});assert.ok(A.ICONES[x.icone],o);assert.ok(R.ENCRES.includes(x.ton),o)}
});
test('vingt-quatre fonds : l’encre et le décor choisis se retrouvent',()=>{
 for(const ton of R.ENCRES)for(const d of R.DECORS){const f=R.fond(ton,d);assert.ok(f>=1&&f<=24);assert.equal(R.encre({k:'p',f}),ton);assert.equal(R.decor({k:'p',f}),d)}
 assert.equal(R.encre({k:'q',s:'Histoire'}),'corail');assert.equal(R.encre({k:'a',r:'livres'}),'bordeaux');assert.equal(R.encre({k:'a',r:'?'}),'ocre');
 assert.equal(R.encre({k:'p',id:'x'}),R.encre({k:'p',id:'x'}));assert.notEqual(R.encre({k:'p',id:'x'}),'ivoire');
});
test('nombres, prix et durées',()=>{
 assert.deepEqual([0,7,999,1000,1540,9949,9950,12600,999499,999500,2.4e6].map(R.compte),['0','7','999','1'+E+'k','1,5'+E+'k','9,9'+E+'k','10'+E+'k','13'+E+'k','999'+E+'k','1'+E+'M','2,4'+E+'M']);
 assert.equal(R.francs(1234567),'1'+E+'234'+E+'567'+E+'F'+E+'CFA');assert.equal(R.prix({dn:true}),'À donner');assert.equal(R.prix({px:7500}),'7'+E+'500'+E+'F'+E+'CFA');
 assert.equal(R.euros(100),'');assert.equal(R.euros(656),'≈ 1'+E+'€');assert.equal(R.euros(4920),'≈ 7,5'+E+'€');assert.equal(R.euros(6559570),'≈ 10'+E+'000'+E+'€');
 assert.equal(R.pluriel(1,'réponse'),'1'+N+'réponse');assert.equal(R.pluriel(0,'réponse'),'0'+N+'réponse');assert.equal(R.pluriel(2,'avis','avis'),'2'+N+'avis');
 assert.equal(R.duree(9),'0:09');assert.equal(R.duree(125.7),'2:05');assert.equal(R.octets(300),'1'+E+'Ko');assert.equal(R.octets(8.25e6),'8,3'+E+'Mo');assert.equal(R.octets(1.5e9),'1,50'+E+'Go');
});
test('un prix se lit comme on l’a écrit, jamais cent fois trop grand',()=>{
 for(const [x,n] of [['5000,50',5000],['5000.5',5000],['5.000',5000],['12 500 F',12500],['12'+E+'500',12500],['1.250.000',1250000],['15 000,00 FCFA',15000],['١٥٠٠',1500],['٥٠٠٠٫٥٠',5000],['۲۵۰۰',2500],['7,5',7]])assert.equal(R.montant(x),n,x);
 for(const x of ['',null,'0','F CFA','gratuit',',50'])assert.equal(R.montant(x),null,String(x));
 assert.deepEqual(R.deuxPrix(10000,10500),['Tu touches 10'+E+'000'+E+'F'+E+'CFA','L’acheteur paie 10'+E+'500'+E+'F'+E+'CFA, dont 500'+E+'F'+E+'CFA pour TURÂTH']);
 for(const [a,b] of [[10000,10000],[0,0],[10000,0]])assert.equal(R.deuxPrix(a,b),null);
});
test('les dates se lisent comme on les dit',()=>{
 const m=new Date(2027,0,10,15,30).getTime(),il=min=>R.depuis((m-min*60000)/1000,m);
 assert.deepEqual([0,5,59,60,200].map(il),['à l’instant','5 min','59 min','1 h','3 h']);
 assert.equal(il(24*60+10),'hier');assert.equal(il(3*1440),'3 j');assert.equal(il(8*1440),'2 janv.');assert.equal(il(20*1440),'21 déc. 2026');
 assert.equal(R.depuis((m+30000)/1000,m),'à l’instant');
});
test('la ponctuation reste collée au mot, sans toucher au reste',()=>{
 assert.equal(R.typo('Où ? « Ici » : oui !'),'Où'+E+'? «'+E+'Ici'+E+'»'+E+': oui'+E+'!');assert.equal(R.typo('12 h 30, rien à changer.'),'12 h 30, rien à changer.');assert.equal(R.typo(null),'');
});
test('le texte doré : une étoile qui ne dore rien reste une étoile',()=>{
 assert.deepEqual(R.dores('Il sent *la menthe*.'),[{v:'Il sent '},{v:'la menthe',or:true},{v:'.'}]);
 for(const t of ['5*3*2','a*b*c','* seul *','**double**','fin*','*pas\nfermé*'])assert.deepEqual(R.dores(t),[{v:t}],t);
 assert.equal(R.nu('*Un* mot et *un autre*'),'Un mot et un autre');assert.deepEqual(R.dores(''),[]);
 let r=R.dorer('Il sent la menthe',11,11);assert.equal(r.texte,'Il sent la *menthe*'.replace('la *menthe*','la *menthe*'));
 r=R.dorer(r.texte,r.a,r.b);assert.equal(r.texte,'Il sent la menthe');
 assert.equal(R.dorer('un deux trois',3,7).texte,'un *deux* trois');assert.equal(R.dorer('un deux trois',7,3).texte,'un *deux* trois');
 assert.equal(R.dorer('mot  mot',4,4).texte,'mot  mot');assert.equal(R.dorer('x\ny',0,3).texte,'x\ny');
});
test('taille, écriture arabe, question',()=>{
 assert.deepEqual([34,72,130,230,231].map(n=>R.taille('a'.repeat(n))),[1,2,3,4,5]);assert.equal(R.taille('*'+'a'.repeat(34)+'*'),1);
 assert.equal(R.arabe('سطر'),true);assert.equal(R.arabe('ligne سطر longue'),false);assert.equal(R.arabe('12 !'),false);
 for(const t of ['Où apprendre la reliure à Dakar','Est-ce loin ?','Comment faire','متى نلتقي؟','quelqu’un connaît un relieur'])assert.equal(R.question(t),t.length>12||/[?؟]$/.test(t),t);
 // Une question suivie d'une phrase, ou d'un salut, reste une question ; celle qu'on cite entre guillemets est à quelqu'un d'autre.
 for(const t of ['Comment teindre un boubou sans abîmer le tissu ? Le mien est en bazin.','Salam ! Qui connaît un bon relieur ?','Bonjour à tous, où trouver du fil ciré ? Merci.'])assert.equal(R.question(t),true,t);
 assert.equal(R.question('« Où vas-tu ? » m’a demandé mon père ce matin.'),false);
 for(const t of ['Où que tu ailles, écris.','Une page.','Quinze mètres de fil','Comment faire…',''])assert.equal(R.question(t),false,t);
});
test('le début devient le titre, et rien ne se perd',()=>{
 assert.deepEqual(R.partager('Court'),{t:'Court',x:''});assert.deepEqual(R.partager('Titre\nLa suite\nencore'),{t:'Titre',x:'La suite\nencore'});
 const long='Une première phrase assez longue. '+'Puis une suite qui continue '.repeat(8),r=R.partager(long);assert.equal(r.t,'Une première phrase assez longue.');assert.equal(r.t+' '+r.x,long.trim());
 const bloc='mot '.repeat(60);assert.deepEqual(R.partager(bloc),{t:'',x:bloc.trim()});
 for(const t of ['Titre\nLa suite',long.trim(),'Court'])assert.equal(R.uni(...Object.values(R.partager(t))),t);
});
test('une adresse partagée tient en vingt-deux signes et revient à sa publication',()=>{
 for(const id of ['00000000-0000-0000-0000-000000000000','ffffffff-ffff-ffff-ffff-ffffffffffff','aabbccdd-1234-4abc-8def-0123456789ab']){const c=R.adresse(id);assert.match(c,/^[\w-]{22}$/);assert.equal(R.lireAdresse(c),id)}
 assert.equal(R.lireAdresse('AABBCCDD-1234-4ABC-8DEF-0123456789AB'),'aabbccdd-1234-4abc-8def-0123456789ab');
 for(const x of ['','nimporte','A'.repeat(21),'A'.repeat(23),'A'.repeat(21)+'B','../../autre-adresse-xx',null])assert.equal(R.lireAdresse(x),'',String(x));
 const i=R.invitation({id:MOI,k:'q',t:'Où *relier* un cahier ?',nom:'Awa'},'https://exemple.invalid/t/');
 assert.equal(i.texte,'Où relier un cahier ?\n\nUne question de Awa sur Tawfeex. Tu as la réponse ?');assert.equal(i.lien,'https://exemple.invalid/t/?'+R.adresse(MOI));
 assert.match(R.invitation({id:MOI,k:'a',t:'Table',px:5000,v:'Dakar'},'').texte,/^Table\n\n5\u202f000\u202fF\u202fCFA · Dakar\nÀ voir au Marché/);
 assert.ok(R.invitation({id:MOI,k:'p',x:'mot '.repeat(200)},'').texte.length<240);
});
test('le mot cherché mène aussi à son sujet et à son rayon',()=>{
 assert.deepEqual(['coran','Livre','khassaides','voyage','ghazali','xy',''].map(R.sujetDe),['Coran','Livres','Khassaïdes','Voyages','','','']);assert.deepEqual(['livres','parfum','cour','zz','divers'].map(R.rayonDe),['livres','parfums','cours','','divers']);
});
test('une alerte garde les choix du Marché, et rien d’autre',()=>{
 const seen='2026-12-20T10:00:00.000Z',x=R.alerte({mode:'books',query:' registre ',topic:'',f:{r:'livres',max:5000,min:-3,v:' Dakar ',e:'inconnu',dn:false,autre:1},seen});
 assert.deepEqual(x,{mode:'books',query:'registre',topic:'',f:{r:'livres',v:'Dakar',max:5000},seen});assert.equal(R.nomAlerte(x),'Marché : « registre » · Livres · jusqu’à 5'+E+'000'+E+'F'+E+'CFA · Dakar');
 assert.equal(R.nomAlerte(R.alerte({mode:'books',query:'',topic:'',f:{dn:true}})),'Marché : à donner');assert.equal(R.bornes(1000,5000),'de 1'+E+'000 à 5'+E+'000'+E+'F'+E+'CFA');
 for(const y of [null,{},{mode:'books',query:'',topic:''},{mode:'toString',query:'x',topic:''},{mode:'feed',query:'x'.repeat(101),topic:''}])assert.equal(R.alerte(y),null);
 assert.ok(R.memeAlerte(x,{...x,seen:'2026-12-25T10:00:00.000Z'}));assert.ok(!R.memeAlerte(x,{...x,query:'autre'}));assert.equal(R.alertes(Array(14).fill(x)).length,10);assert.deepEqual(R.alertes('abîmé'),[]);
});
test('l’ordre du fil : jamais deux annonces de suite, l’épinglé en tête, le déjà lu plus bas, rien de perdu',()=>{
 const l=[post(1),post(2,{k:'a'}),post(3,{k:'a'}),post(4,{a:'auteur1'}),post(5,{ep:true}),post(6),post(7,{k:'a'}),post(8)],r=R.meler(l,{vus:[R.court(l[0].id)]});
 assert.equal(r.length,l.length);assert.deepEqual(new Set(r.map(x=>x.id)),new Set(l.map(x=>x.id)));assert.equal(r[0].id,l[4].id);assert.ok(r.indexOf(l[0])>2);
 for(let i=1;i<r.length;i++)assert.ok(!(r[i].k==='a'&&r[i-1].k==='a'),'deux annonces de suite');
 // Un sujet choisi remonte ; la première publication d'une page suivante tient compte de la dernière affichée.
 assert.equal(R.meler([post(1),post(2),post(3,{s:'Livres'})],{sujets:['Livres']})[0].s,'Livres');assert.equal(R.meler([post(1,{k:'a'}),post(2)],{dernier:post(9,{k:'a'})})[0].k,'p');
 // Quand il n'y a que des annonces, ou qu'un seul auteur, tout reste là.
 assert.equal(R.meler([1,2,3].map(n=>post(n,{k:'a'}))).length,3);assert.equal(R.meler([1,2,3].map(n=>post(n,{a:'un'}))).length,3);assert.deepEqual(R.meler([]),[]);
});
test('un exemple déjà lu laisse la place aux autres, comme une vraie page',()=>{
 const l=[1,2,3,4,5,6,7,8].map(n=>post(0,{id:'00000000-0000-4000-8001-'+String(300+n).padStart(12,'0'),a:'00000000-0000-4000-8000-'+String(n).padStart(12,'0')})),vus=[R.court(l[0].id)];
 assert.equal(new Set(l.map(c=>R.court(c.id))).size,8);assert.ok(R.ordonner(l,{vus}).indexOf(l[0])>3);assert.notEqual(R.cahier(l,{vus})[0],l[0]);
});
test('le cahier du jour a une fin : vingt pages au plus, sans doublon, quatre annonces au plus',()=>{
 const l=Array.from({length:60},(_,i)=>post(i,{k:i%2?'a':'p'})),r=R.cahier([...l,...l]);
 assert.equal(r.length,20);assert.equal(new Set(r.map(x=>x.id)).size,20);assert.ok(r.filter(x=>x.k==='a').length<=4);assert.deepEqual(R.cahier([]),[]);
 const lu=post(1),neuf=post(2);assert.equal(R.cahier([lu,neuf],{vus:[R.court(lu.id)]})[0],neuf);
});
test('les entrées du fil : mes sujets, puis ceux dont on parle, sans répétition',()=>{
 const p=R.portes([{s:'Histoire'},{s:'Pêche'},{s:null}],['Livres']);assert.deepEqual(p.slice(0,3).map(x=>x.s),['Livres','Histoire','Pêche']);assert.equal(p.length,14);
 assert.equal(new Set(p.map(x=>x.s)).size,14);assert.ok(!p.some(x=>x.s==='Autre'));for(const x of p)assert.ok(A.ICONES[x.icone]&&R.ENCRES.includes(x.ton),x.s);
});
test('ce qui reste sur l’appareil : à chacun son brouillon, et tout part à la déconnexion',()=>{
 const d=new Map(),m=R.memoire({get:k=>d.get(k)??null,set:(k,v)=>v===null?d.delete(k):d.set(k,v)});
 m.garder('a',{texte:'Mon texte',b:{k:'q'}});assert.equal(m.brouillon('a').texte,'Mon texte');assert.equal(m.brouillon('b'),null);m.garder('a',{texte:'  '});assert.equal(m.brouillon('a'),null);
 for(let i=0;i<450;i++)m.voir(post(i).id);assert.equal(m.vus().length,400);assert.equal(m.vus()[0],R.court(post(449).id));
 m.chercher('Reliure');m.chercher('  réliure ');assert.deepEqual(m.recherches(),['réliure']);m.oublier('réliure');assert.deepEqual(m.recherches(),[]);
 m.poserAccueil('a',{posts:[post(1)]});assert.equal(m.accueil('a').posts.length,1);assert.equal(m.accueil('b'),null);assert.equal(m.accueil(null).posts.length,1);m.poserAccueil('a',{posts:['x'.repeat(300000)]});assert.equal(m.accueil('a').posts[0].x,'Texte 1');
 m.choisir(['Livres']);m.regler({theme:'nuit',ville:'Dakar',vente:'Touba',texte:9});assert.deepEqual(m.reglages(),{theme:'nuit',texte:0,eco:false,exemples:true,ville:'Dakar',vente:'Touba'});
 m.regler({exemples:false});m.garder('a',{texte:'Mon texte'});m.vider();assert.deepEqual([...d.keys()],['turath.cercle.reglages']);assert.deepEqual(m.reglages(),{theme:'nuit',texte:0,eco:false,exemples:false,ville:'',vente:''});
 // Un contenu abîmé ne bloque rien.
 for(const k of ['vus','sujets','recherches','brouillon','accueil','reglages'])d.set('turath.cercle.'+k,'{');
 assert.deepEqual([m.vus(),m.sujets(),m.recherches(),m.brouillon('a'),m.accueil('a'),m.reglages().theme],[[],[],[],null,null,'auto']);
});
test('téléphone plein pendant l’essai d’un exemple : ce qui n’a pas pu s’écrire reste à chacun',()=>{
 const d=new Map();let chez=false,plein=false;const place=k=>chez?k+'.exemple':k,m=R.memoire({place,get:k=>d.get(place(k))??null,set:(k,v)=>{if(plein&&v!==null)return false;v===null?d.delete(place(k)):d.set(place(k),v);return true}});
 m.garder('a',{texte:'Mon texte'});chez=plein=true;assert.equal(m.brouillon('a'),null);assert.equal(m.garder('ex',{texte:'Celui de l’exemple'}),false);assert.equal(m.brouillon('ex').texte,'Celui de l’exemple');
 chez=plein=false;assert.equal(m.brouillon('a').texte,'Mon texte');assert.equal(m.brouillon('ex'),null);
});
test('une publication en route, une réponse commencée et le code attendu se retrouvent après une fermeture',()=>{
 const d=new Map(),neuve=()=>R.memoire({get:k=>d.get(k)??null,set:(k,v)=>v===null?d.delete(k):d.set(k,v)});let m=neuve();
 m.partir('a',{b:{texte:'Mon texte',cle:'k1'},n:2});m=neuve();assert.equal(m.parti('a').b.cle,'k1');assert.equal(m.parti('a').n,2);assert.equal(m.parti('b'),null);m.partir('b',null);assert.equal(m.parti('a').b.cle,'k1','le texte d’une autre personne du même téléphone reste');m.partir('a',null);assert.equal(m.parti('a'),null);
 m.garder('a',{texte:'Mon texte'});m.garder('b',null);assert.equal(m.brouillon('a').texte,'Mon texte');m.garder('a',null);assert.equal(m.brouillon('a'),null);m.garder('',{texte:'Sans compte'});m.garder('b',null);assert.equal(m.brouillon(''),null,'un texte commencé sans compte est à qui se connecte');
 for(let i=0;i<13;i++)m.tenir('a','p'+i,{x:'Réponse '+i,c:'',cle:'k'+i,n:0});m=neuve();assert.equal(m.reponse('a','p12').x,'Réponse 12');assert.equal(m.reponse('a','p2'),null,'les dix dernières suffisent');assert.equal(m.reponse('b','p12'),null);
 m.tenir('a','p12',null);assert.equal(m.reponse('a','p12'),null);assert.equal(m.reponse('a','p11').cle,'k11');
 m.attendre({mode:'confirm',adresse:'a@example.invalid'});m=neuve();assert.equal(m.etape().adresse,'a@example.invalid');assert.ok(!/mot|pass/i.test(d.get('turath.cercle.etape')));
 d.set('turath.cercle.etape',JSON.stringify({mode:'confirm',adresse:'a@example.invalid',le:Date.now()-37e5}));assert.equal(m.etape(),null,'un code ne vaut qu’une heure');m.attendre({mode:'autre',adresse:'x'});assert.equal(m.etape(),null);
 assert.equal(m.accueilli('a'),false);m.accueillir('a');assert.equal(m.accueilli('a'),true);assert.equal(m.accueilli('b'),false);
});
test('un téléphone plein : on le sait, et ce qui est choisi vaut jusqu’à la fermeture',()=>{
 let plein=true;const d=new Map(),m=R.memoire({get:k=>d.get(k)??null,set:(k,v)=>{if(plein)return false;v===null?d.delete(k):d.set(k,v);return true}});
 assert.equal(m.garder('a',{texte:'Mon texte'}),false);assert.equal(m.brouillon('a').texte,'Mon texte');m.regler({theme:'nuit'});assert.equal(m.reglages().theme,'nuit');assert.equal(d.size,0);
 plein=false;assert.equal(m.garder('a',{texte:'Mon texte, suite'}),true);assert.match(d.get('turath.cercle.brouillon'),/suite/);
});
// ---- Les comptes d'exemple ----
const EX=n=>'00000000-0000-4000-8000-0000000000'+n.toString(16).padStart(2,'0'),GRAINE=n=>'00000000-0000-4000-8001-'+String(n).padStart(12,'0');
test('un compte d’exemple se reconnaît à son numéro, et à rien d’autre',()=>{
 for(const n of [0,1,30,255])assert.equal(R.exemple(EX(n)),true,EX(n));
 for(const id of [MOI,'',null,undefined,EX(1)+'0',EX(1).replace('8000','8001'),'00000000-0000-4000-8000-000000000100','x'+EX(1),EX(1)+'\n'])assert.equal(R.exemple(id),false,String(id));
 assert.equal(R.graine(GRAINE(101)),true);for(const id of [EX(1),MOI,post(1).id,'',null,'00000000-0000-4000-8007-000000000101'])assert.equal(R.graine(id),false,String(id));
 // Leur date ne dirait rien : elle ne s'affiche pas. Ce que l'administration écrit ensuite avec eux a la sienne.
 assert.equal(R.age({id:GRAINE(101),le:Date.now()/1000-90}),'');assert.equal(R.age({id:post(1).id,a:EX(1),le:Date.now()/1000-90}),R.depuis(Date.now()/1000-90));
});
test('la mention « Exemple » se lit à part, sans toucher aux autres noms',()=>{
 assert.equal(R.sansMention('Awa Ndoye · Exemple'),'Awa Ndoye');assert.equal(R.sansMention('Awa Ndoye'),'Awa Ndoye');assert.equal(R.sansMention('Mon Exemple'),'Mon Exemple');assert.equal(R.sansMention(null),'');assert.ok(('Awa'+R.MENTION).endsWith(' · Exemple'));
});
test('les vrais membres passent toujours devant les exemples, dans le fil comme dans le cahier du jour',()=>{
 const vrais=Array.from({length:6},(_,i)=>post(i+1)),faux=Array.from({length:9},(_,i)=>post(i+50,{a:EX(i+1),m:[{t:'i'}],k:i%3?'p':'a'}));
 const f=R.ordonner([...faux,...vrais]);assert.equal(f.length,15);assert.equal(new Set(f.map(c=>c.id)).size,15);assert.ok(f.slice(0,6).every(c=>!R.exemple(c.a)));assert.ok(f.slice(6).every(c=>R.exemple(c.a)));
 for(let i=1;i<f.length;i++)assert.ok(!(f[i].k==='a'&&f[i-1].k==='a')||i>12,'deux annonces de suite à '+i);
 const c=R.cahier([...faux,...vrais],{n:8});assert.equal(c.length,8);assert.ok(c.slice(0,6).every(x=>!R.exemple(x.a)));assert.ok(c.slice(6).every(x=>R.exemple(x.a)));
 assert.equal(R.cahier(faux).length>0,true,'un jour sans membre montre au moins des exemples');
});
test('on s’adresse à chacun par son nom : le titre reste, la mention « Exemple » s’en va, un groupe garde le sien entier',()=>{
 for(const [nom,dit] of [['Awa Ndiaye','Awa'],['Oustaz Idrissa Sall · Exemple','Oustaz Idrissa'],['Imam Souleymane Camara','Imam Souleymane'],['Serigne Fallou Mbaye','Serigne Fallou'],['Serigne Mbaye','Serigne'],
  ['El Hadj Malick Sy','El Hadj Malick'],['El Hadji Diouf','El Hadji'],['Cheikh Tidiane Ba','Cheikh Tidiane'],['Cheikh Ba','Cheikh'],['Sokhna Mbodj · Exemple','Sokhna'],['Dahira du Jeudi · Exemple','Dahira du Jeudi'],
  ['Dr. Aïda Fall','Dr. Aïda'],['M. Diop','M. Diop'],['  Fatou ','Fatou'],['Imam','Imam'],['',''],[null,'']])assert.equal(R.prenom(nom),dit,String(nom));
 assert.equal(R.avis({o:'suivi',a:EX(3),nom:'Imam Souleymane Camara · Exemple'}).titre,'Imam Souleymane Camara');
 assert.equal(R.avis({o:'suivi',a:MOI,nom:'Librairie · Exemple'}).titre,'Librairie · Exemple','le nom d’un vrai membre n’est jamais retouché');
});
test('un exemple partagé dit clairement que c’en est un',()=>{
 const x=(k,plus={})=>R.invitation({id:GRAINE(1),a:EX(3),k,t:'Table basse',x:'Belle',px:5000,v:'Dakar',nom:'Awa · Exemple',...plus},'https://exemple.invalid/t/').texte;
 assert.match(x('a'),/Rien n’est à vendre/);assert.ok(!/F\u202fCFA|Awa/.test(x('a')));assert.match(x('q'),/Un exemple de question/);assert.match(x('p'),/Un exemple de page/);
});
test('l’activité dit à chacun ce qui le regarde, sans deviner qui il est',()=>{
 const x=(et,achat,plus={})=>R.avis({o:'commande',nom:'Khady',et,achat,...plus}),t=(...l)=>x(...l).texte;
 assert.equal(t('requested',false),'souhaite réserver');assert.equal(t('requested',true),'a bien reçu ta demande');assert.match(t('requested',false,{rap:true}),/depuis deux jours/);
 assert.equal(t('delivered',true),'a déclaré la remise. As-tu bien reçu ?');assert.equal(t('completed',true),'t’a remis l’article. Donne ton avis');assert.equal(t('inconnu',true),'a une réservation avec toi');
 assert.equal(x('cancelled',true,{mot:'vendeur',co:'Déjà vendu'}).plus,'« Déjà vendu »');assert.match(x('cancelled',true,{mot:'delai'}).plus,/de nouveau libre/);assert.match(t('accepted',false,{mot:'pas-recu'}),/n’avoir rien reçu/);
 assert.equal(R.avis({o:'aime',nom:'Khady',n:3,k:'a'}).titre,'Khady et 2'+N+'autres');assert.equal(R.avis({o:'aime',nom:'Khady',n:3,k:'a'}).texte,'aiment ton annonce');assert.equal(R.avis({o:'note',nom:'Khady',n:5}).texte,'t’a laissé un avis : 5 sur 5');
 // L'équipe dit sa raison, et ce qu'on peut faire.
 const e=(et,plus={})=>R.avis({o:'relecture',k:'a',su:'post',et,...plus});assert.equal(e('rejected',{co:'Photo floue'}).plus,'« Photo floue »');assert.equal(e('rejected').geste,'Corriger et renvoyer');assert.equal(e('paused').geste,'');assert.equal(e('published').texte,'a relu ton annonce : elle est en ligne');
 assert.match(e('offer',{px:10500,nt:10000}).plus,/^Tu touches 10\u202f000.*L’acheteur paie 10\u202f500/);assert.equal(R.avis({o:'relecture',su:'reponse',et:'rejected'}).texte,'a retiré ta réponse');
 for(const c of [{dn:true},{r:'cours'},{r:'livres'}])assert.ok(R.AMORCES(c).length>=3&&R.AMORCES(c).every(y=>y.endsWith('?')));
});
test('une réservation : à qui de jouer, et les gestes possibles à chaque étape',()=>{
 const s=(et,vd,plus={})=>R.suivi({et,vd,nom:'Khady Fall',toi:true,j:3,...plus}),g=(...l)=>s(...l).gestes.map(x=>x.faire);
 assert.deepEqual(['requested','accepted','delivered','completed','cancelled'].map(e=>s(e,true).etape),[0,1,2,3,-1]);
 assert.deepEqual([g('requested',true),g('requested',false),g('accepted',true),g('accepted',false),g('delivered',true),g('delivered',false),g('completed',true),g('cancelled',false)],[['accepter','refuser'],['annuler'],['remettre','annuler'],['annuler'],['corriger'],['recevoir','pas-recu'],[],[]]);
 assert.match(s('requested',true).texte,/Il reste 3 jours/);assert.match(s('requested',false,{j:1}).texte,/Il reste un jour/);assert.match(s('requested',false,{j:0}).texte,/Dernier jour/);assert.match(s('requested',true,{dn:true}).texte,/aimerait cet article/);
 assert.match(s('accepted',false).texte,/Paie seulement quand tu as l’article en main/);assert.ok(!/Paie/.test(s('accepted',false,{dn:true}).texte));
 // Un refus demande un motif, et l'autre le lit.
 for(const [et,vd] of [['requested',true],['requested',false],['accepted',true],['delivered',false]])assert.ok(s(et,vd).gestes.at(-1).motifs.length>=3);assert.match(s('cancelled',false,{mot:'vendeur',co:'Déjà vendu'}).texte,/« Déjà vendu »/);
 for(const f of ['accepter','refuser','annuler','remettre','recevoir','pas-recu','corriger','?'])assert.ok(R.fait(f,'Khady').length>8);
 assert.equal(R.etal({st:2,dm:1,rv:3}),'1'+N+'demande à accepter · 3 réservés · 2 disponibles');assert.equal(R.etal({st:0}),'Épuisé');assert.equal(R.etal({st:0,rv:1}),'1 réservé');
});
test('les messages : l’heure, le jour, et la publication dont on parle',()=>{
 const m=new Date(2027,0,14,15,30),il=(j,h=9)=>new Date(2027,0,14-j,h,5).toISOString();
 assert.equal(R.quand(il(0),m),'09:05');assert.equal(R.quand(il(1),m),'hier');assert.equal(R.quand(il(3),m),'lundi');assert.equal(R.quand(il(13),m),'1er janv.');assert.match(R.quand(il(20),m),/^25 déc\. 2026$/);assert.equal(R.quand('abîmé',m),'');
 assert.equal(R.jour(il(0),m),'Aujourd’hui');assert.equal(R.jour(il(1),m),'Hier');assert.equal(R.jour(il(4),m),'dimanche 10 janvier');
 const base='https://exemple.invalid/t/',r=R.joindre('Tome 2, page 14',{id:MOI,titre:'Registre  relié'},base);assert.equal(r,'Tome 2, page 14\nÀ propos de « Registre relié »\n'+base+'?'+R.adresse(MOI));
 assert.deepEqual(R.relire(r),{ref:'Tome 2, page 14',titre:'Registre relié',id:MOI});assert.deepEqual(R.relire(R.joindre('',{id:MOI,titre:'Livre'},base)),{ref:'',titre:'Livre',id:MOI});
 // Une version ancienne n'écrit qu'une référence libre : elle se relit telle quelle.
 assert.deepEqual(R.relire('Tome 2\nPage 14'),{ref:'Tome 2\nPage 14',titre:'',id:''});assert.deepEqual(R.relire(null),{ref:'',titre:'',id:''});assert.equal(R.joindre('  '),'');
 assert.equal(R.citee('Regarde '+base+'?'+R.adresse(MOI)+' et dis-moi',base),MOI);for(const x of ['Regarde '+base,base+'?trop-court','https://ailleurs.invalid/?'+R.adresse(MOI)])assert.equal(R.citee(x,base),'',x);
});
test('un émoji ne se coupe jamais en deux, et se compte comme le serveur le compte',()=>{
 assert.equal(R.couper('a😀b',2),'a😀');assert.equal(R.couper('😀'.repeat(200),140),'😀'.repeat(140));assert.equal(R.couper(null,5),'');
 for(const [t,n] of [['👍',1],['❤️',1],['ok',2],[' o k ',2],['',0],[null,0],['\u200b\u2060\ufeff',0],['ⴽ',1],['مرحبا',5]])assert.equal(R.signes(t),n,JSON.stringify(t));
 // Le titre d'une page sans titre est son début : l'émoji du 140e signe reste entier dans le message.
 const m=R.joindre('',{id:MOI,titre:'x'.repeat(139)+'😀 et la suite'});assert.ok(m.includes('x😀 »'),m);assert.doesNotMatch(m,/\p{Surrogate}/u);
});
test('le journal de l’équipe se lit en français',()=>{
 assert.equal(R.operation('wird_catalog:PUBLISH'),'Wird publié, ou remis en brouillon');assert.equal(R.operation('listing_reviews:UPDATE'),'Décision changée sur une annonce de savant');assert.equal(R.operation('fonds.approved'),'Document relu');assert.equal(R.operation('autre_chose:INSERT'),'autre chose INSERT');assert.equal(R.operation(''),'Opération');
});
test('la santé dit quand la formule gratuite ne suffit plus',()=>{
 const s=(base,octets,actifs,limites=[])=>({base,fichiers:{octets},fichiers_max:95e7,actifs_30j:actifs,limites});
 assert.equal(R.quandPayer(s(16e6,1e6,40)).etat,'calme');assert.equal(R.quandPayer(s(16e6,6e8,40)).etat,'suivre');assert.equal(R.quandPayer(s(4.5e8,0,40)).etat,'agir');assert.equal(R.quandPayer(s(0,0,49000)).etat,'agir');
 const l=R.quandPayer(s(0,0,0,[{quoi:'tawfeex-lu',pris:9e8,max:1e9},{quoi:'inconnu',pris:9,max:9}]));assert.equal(l.etat,'agir');assert.match(l.texte,/Lecture de Tawfeex/);assert.equal(R.jauges(s(9e9,0,0))[0].pc,100);
});
test('la santé suit la formule de Supabase et le trafic des photos',()=>{
 const s=x=>({base:16e6,fichiers:{octets:1e6},fichiers_max:95e7,actifs_30j:40,limites:[],trafic:1e9,trafic_max:5e9,formule:'gratuite',...x}),nom=x=>R.jauges(s(x)).map(j=>j.nom);
 const envois='Fil, Dollu, wirds et longues listes, ce mois-ci';assert.ok(nom({}).includes(envois));assert.equal(R.jauges(s({trafic:4.5e9})).find(j=>j.nom===envois).pc,90);assert.match(R.quandPayer(s({trafic:4.5e9})).texte,/formule Pro/);
 const p={limites:[{quoi:'tawfeex-photos',pris:4.4e9,max:5e9}],doigt:true};assert.match(R.quandPayer(s(p)).texte,/chargées.*88.*les photos attendent/);assert.match(R.jauges(s(p)).at(-1).texte,/Go/);
 const pro={base:6e8,actifs_30j:55000,trafic:9e9,trafic_max:25e10,fichiers_max:95e9,formule:'pro'};assert.equal(R.quandPayer(s(pro)).titre,'La formule Pro suffit');assert.match(R.quandPayer(s({...pro,actifs_30j:99000})).texte,/Spend Cap/);
});
test('le poids d’un fichier reçu : une photo selon sa taille, une voix et une vidéo selon leur durée',()=>{
 const f={t:'i',p:'a.webp',g:'b.webp',w:1280,h:960};assert.ok(R.poids(f)>25000&&R.poids(f)<60000);assert.ok(R.poids(f,true)>120000&&R.poids(f,true)<260000);assert.ok(R.poids({...f,p:'a.jpg'})>R.poids(f)*1.4);
 assert.ok(R.poids({t:'i',p:'a.webp',w:200,h:100})<5000);assert.ok(R.poids({t:'v',p:'v.webm',s:60})>250000);assert.equal(R.poids({t:'f',p:'f.mp4',s:90}),8e6);assert.ok(R.poids({p:'x.webp'})>0);
});
test('l’onde d’une voix : quarante-huit hauteurs, toujours acceptées par le serveur',()=>{
 for(const n of [[],[0],[1],[.1,.9,.3],Array.from({length:1500},(_,i)=>Math.abs(Math.sin(i)))])assert.match(onde(n),/^[0-9a-z]{48}$/);
 assert.ok(onde([.1,.1,.9]).endsWith('z'));
});
test('une vidéo part sans le lieu ni l’appareil qui l’a filmée : même taille, même image, même son',()=>{
 const mots=x=>[...x].map(c=>c.charCodeAt(0)),taille=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],boite=(nom,...x)=>{const c=x.flat();return [...taille(c.length+8),...mots(nom),...c]};
 const lieu=boite('\u00a9xyz',mots('+14.6928-017.4467/')),long=[0,0,0,1,...mots('uuid'),0,0,0,0,...taille(16+6),...mots('+14.69')];
 const o=Uint8Array.from([...boite('ftyp',mots('isom')),...boite('moov',boite('mvhd',mots('garde')),boite('trak',boite('tkhd',mots('piste')),boite('mdia',boite('udta',mots('dedans'))),boite('udta',lieu)),boite('udta',lieu),boite('meta',mots('Modele X +14.6928'))),...long,...boite('mdat',mots('udta +14 image et son'))]);
 const avant=o.length,texte=x=>String.fromCharCode(...x),r=texte(sansTrace(o));
 assert.equal(o.length,avant);assert.ok(!r.includes('14.69')&&!r.includes('Modele'));
 for(const x of ['isom','garde','piste','dedans','udta +14 image et son'])assert.ok(r.includes(x),x);
 assert.equal(r.split('free').length-1,4);
 // Un fichier coupé ou une taille fausse n'arrête rien et ne déborde pas.
 for(const x of [[],[0,0],[0,0,0,3,...mots('moov')],[255,255,255,255,...mots('udta')],[0,0,0,0,...mots('meta'),1,2,3]])assert.equal(sansTrace(Uint8Array.from(x)).length,x.length);
 assert.equal(texte(sansTrace(Uint8Array.from([0,0,0,0,...mots('meta'),65,66]))),'\0\0\0\0free\0\0');
});
test('déposer : deux tailles par photo, rien n’est renvoyé quand on réessaie, l’avance finit à un',async()=>{
 const envois=[],api={userId:()=>MOI,deposer:async(n,b)=>{if(envois.length===3)throw Error('coupure');envois.push([n,b.type,b.size])}},b=(t,n)=>new Blob([new Uint8Array(n)],{type:t});
 const pieces=[{t:'i',w:4,h:3,c:'#102030',petite:b('image/webp',10),grande:b('image/webp',90)},{t:'v',s:4,o:'z'.repeat(48),voix:b('audio/webm;codecs=opus',50)},{t:'f',w:4,h:3,s:2,film:b('video/mp4',70),affiche:b('image/jpeg',5)}],v=[];
 await assert.rejects(deposer(api,pieces,x=>v.push(x)),/coupure/);assert.equal(envois.length,3);envois.length=0;
 const l=await deposer(api,pieces,x=>v.push(x));assert.deepEqual(envois.map(x=>x[1]),['video/mp4','image/jpeg']);assert.equal(v.at(-1),1);
 assert.deepEqual(l.map(x=>x.t),['i','v','f']);assert.match(l[0].p,/^10000000-0000-4000-8000-000000000001\/[0-9a-f-]{36}\.webp$/);assert.match(l[1].p,/\.webm$/);assert.match(l[2].a,/\.jpg$/);
 for(const x of l)assert.ok(!Object.values(x).some(y=>typeof y==='string'&&/^(blob|data):/.test(y)),'une adresse de l’appareil ne part jamais');
});
test('arrêter un envoi : rien de plus ne part, et ce qui est déjà arrivé sert au prochain essai',async()=>{
 const envois=[],arret=new AbortController(),api={userId:()=>MOI,deposer:async(n,b,signal)=>{assert.equal(signal,envois.reprise?undefined:arret.signal);envois.push(n);if(envois.length===2)arret.abort()}},b=n=>new Blob([new Uint8Array(n)],{type:'image/webp'});
 const photo=()=>({t:'i',w:4,h:3,c:'#102030',petite:b(10),grande:b(90)}),pieces=[photo(),photo()];
 await assert.rejects(deposer(api,pieces,()=>{},arret.signal),x=>x.name==='AbortError');assert.equal(envois.length,2);const deja=pieces[0].depot.p;envois.reprise=true;
 const l=await deposer(api,pieces);assert.equal(envois.length,4);assert.equal(l[0].p,deja);
});
test('un fichier déjà déposé que le serveur ne trouve plus repart tout seul, une seule fois',async()=>{
 const envois=[],api={userId:()=>MOI,deposer:async n=>{envois.push(n)}},b=n=>new Blob([new Uint8Array(n)],{type:'image/webp'}),manque=()=>Object.assign(Error('refus'),{raison:'medias'});
 const neuve={t:'i',w:4,h:3,c:'#102030',petite:b(10),grande:b(90)},ancienne={t:'i',depuis:true,depot:{t:'i',p:MOI+'/ancienne.webp'}},recus=[];
 const r=await envoyer(api,[neuve,ancienne],()=>{},undefined,async ms=>{recus.push(ms.map(x=>x.p));if(recus.length===1)throw manque();return 'reçu'});
 assert.equal(r,'reçu');assert.equal(envois.length,4);assert.notEqual(recus[0][0],recus[1][0]);assert.equal(recus[0][1],recus[1][1],'une pièce d’origine garde son nom');for(const n of envois)assert.ok(deposes.has(n));
 // Deux refus de suite, un autre refus, ou rien à renvoyer : on le dit, sans boucle.
 let essais=0;await assert.rejects(envoyer(api,[neuve],()=>{},undefined,async()=>{essais++;throw manque()}),x=>x.raison==='medias');assert.equal(essais,2);
 essais=0;await assert.rejects(envoyer(api,[neuve],()=>{},undefined,async()=>{essais++;throw Object.assign(Error('non'),{raison:'limite-jour'})}),x=>x.raison==='limite-jour');assert.equal(essais,1);
 essais=0;await assert.rejects(envoyer(api,[ancienne],()=>{},undefined,async()=>{essais++;throw manque()}));assert.equal(essais,1);
});
test('lire sans compte n’envoie aucun jeton ; une limite atteinte se dit ; un fichier reste chez son membre',async()=>{
 const appels=[];let rendre=()=>({posts:[]});
 const api=createCommunityApi('https://testproject.supabase.co','sb_publishable_fake_test_key',{fetcher:async(u,o)=>{appels.push([o.method,new URL(u).pathname,o.headers,o.body]);const p=new URL(u).pathname;
  return new Response(JSON.stringify(p==='/auth/v1/token'?{access_token:'a',refresh_token:'b',expires_in:3600,user:{id:MOI}}:rendre()),{status:200})}});
 assert.deepEqual(await api.tawfeex('fil',{mode:'recents'}),{posts:[]});assert.equal(appels[0][2].Authorization,undefined);assert.deepEqual(JSON.parse(appels[0][3]),{p_action:'fil',p_data:{mode:'recents'}});
 rendre=()=>({e:'busy'});await assert.rejects(api.tawfeex('fil'),x=>x.code==='busy'&&x.status===429);rendre=()=>({});
 const nom=MOI+'/20000000-0000-4000-8000-000000000002.webp',autre=nom.replace(/^1/,'9'),photo=new Blob(['x'],{type:'image/webp'});
 await assert.rejects(api.deposer(nom,photo));await api.signIn('a@example.invalid','not-real');appels.length=0;
 await api.tawfeex('pouls');assert.equal(appels.at(-1)[2].Authorization,'Bearer a');
 await api.deposer(nom,photo);assert.deepEqual([appels.at(-1)[0],appels.at(-1)[1]],['POST','/storage/v1/object/tawfeex/'+nom]);assert.equal(appels.at(-1)[2]['x-upsert'],'false');
 // Un an sur le téléphone, une semaine dans le réseau : un fichier effacé ne se sert plus longtemps.
 assert.equal(appels.at(-1)[2]['cache-control'],'max-age=31536000, s-maxage=604800');
 for(const n of [autre,MOI+'/../autre.webp',MOI+'/x.webp',nom+'?a=1',nom.replace('webp','html')])await assert.rejects(api.deposer(n,photo),/Fichier invalide/,n);
 assert.equal(await api.effacer([nom,'../x',null]),1);assert.deepEqual(JSON.parse(appels.at(-1)[3]),{prefixes:[nom]});assert.equal(await api.effacer(undefined),0);
 assert.equal(api.adresse(nom),'https://testproject.supabase.co/storage/v1/object/public/tawfeex/'+nom);assert.throws(()=>api.adresse('https://ailleurs.invalid/x.webp'));
});
