const test=require('node:test'),a=require('node:assert/strict');
const V=require('./vues.js'),C=require('./coeur.js');
/* Un texte qui chercherait à sortir de sa place : il doit s'afficher tel quel, jamais s'exécuter. */
const P='"><img src=x onerror=alert(1)>\'&<b>',voix=(id,style,nom=P)=>({id,nom,style,origine:P,duree:60000,octets:900000,source:P,accord:P});
const q={id:'essai',maitre:P,voie:P,titre:P,arabe:P,vers:3,voix:[voix('k1','kurel'),voix('k2','kurel'),voix('k3','kurel'),voix('r1','rajass'),voix('r2','rajass')]};
const f={...q,source:{texte:P,traduction:P,droits:P},relecteur:P,vers:[[P,P,P,P,P],['شَمْسٌ','نُورٌ'],['Une seule moitié','']]};
const R={id:'"><i>',titre:P,arabe:P,aussi:P,genre:'suite',total:5,l:[q,q]},CAHIER={id:'cahier',titre:'Cahier',genre:'poemes',l:[q,q,q]};
const etats={neuve:{etat:'non',poids:9e5,octets:0,pour:0,n:0},partielle:{etat:'partielle',poids:9e5,octets:3e5,pour:33,n:2},cours:{etat:'partielle',file:'en-cours',poids:9e5,octets:3e5,pour:33,n:2},coupee:{etat:'partielle',file:'en-cours',coupee:true,poids:9e5,octets:3e5,pour:33,n:2},
 pause:{etat:'partielle',file:'pause',poids:9e5,octets:3e5,pour:33,n:2},arret:{etat:'partielle',file:'arret',erreur:'place',poids:9e5,octets:3e5,pour:33,n:2},prete:{etat:'prete',poids:9e5,octets:9e5,pour:100,n:9}};
const pages={
 hero:V.hero({q,voie:P,place:1},''),neuve:V.hero({q,voie:P,place:-1,prete:true},''),carte:V.carte({q,nom:P,etat:'prete',joue:'lecture'}),carte2:V.carte({q}),
 maitres:V.maitres([{id:'"><i>',nom:P,n:0},{id:'cheikh',nom:P,n:2}],'cheikh'),puces:V.puces('tous',{tous:P,kurel:P,rajass:P}),vers:f.vers.map((v,i)=>V.vers(v,i,3)).join(''),active:V.teteActive(0,'',P)+V.piedActif(0,true),
 bascule:V.bascule(f,f.voix[0]),poche:V.poche(f,etats.cours)+V.poche(f,etats.prete),console:V.console({duree:60000},{},''),entete:V.entete('#"><i>',P,P,'',''),provenance:V.provenance(f),
 sections:Object.values(etats).map(x=>V.sections(f,'tous',()=>x,'k1',true,'')).join(''),bas:Object.values(etats).map(x=>V.basVoix(f.voix[0],x)).join(''),garde:V.garde({q,v:f.voix[3],octets:5e5,etat:'partielle',pour:55}),
 // Un recueil et ses parties : leurs titres viennent du site, eux aussi.
 recueil:V.recueil({r:R,l:[q],nom:P,prete:true,vers:q})+V.recueil({r:R,l:R.l,vers:q,joue:'lecture'}),partie:V.carte({q,rang:3,ou:P,dans:P,nom:P,aimee:true}),dans:V.hero({q,voie:P,place:-1,dans:P},''),
 fil:V.fil({r:R,rang:3},P),voisines:V.voisines({r:R,rang:3,avant:{...q,rang:2},apres:{...q,rang:4}}),encore:V.encore(3)+V.encore(1)
};
test('aucun texte reçu ne devient du code',()=>{
 const balise=/<\/?[a-z][a-zA-Z0-9]*(?:\s+[a-zA-Z-]+(?:="[^"<>]*")?)*\s*\/?>/g;
 for(const [nom,h] of Object.entries(pages)){
  a.ok(!h.replace(balise,'').includes('<'),nom+' : une balise ne vient pas de nos modèles');
  // Une fois retiré ce que contiennent les attributs, il ne reste que nos balises : aucune image, aucun « on… », aucun style en ligne.
  a.ok(!/<img|<script|\son[a-z]+=|\sstyle=/i.test((h.match(balise)||[]).join('').replace(/"[^"]*"/g,'""')),nom);
  a.ok(!/undefined|NaN|\[object/.test(h),nom+' : valeur manquante affichée')
 }
 a.ok(pages.hero.includes('&quot;&gt;&lt;img'))
});
test('ce que disent les écrans',()=>{
 a.ok(pages.carte.includes('5 voix · 3 Kurel · 2 Rajass'));a.ok(pages.carte.includes('Hors-ligne'));a.ok(!pages.carte2.includes('Hors-ligne'));
 a.ok(pages.hero.includes('Vers 2 / 3 · Reprendre'));a.ok(pages.neuve.includes('3 vers · Commencer'));a.ok(!pages.neuve.includes('<progress'));
 a.equal((pages.vers.match(/lang="ar" dir="rtl"/g)||[]).length,1);a.equal((pages.vers.match(/class="qs-seul"/g)||[]).length,1);
 // Une qaṣîda qui n'a qu'un style ne propose pas l'autre ; ses voix sont comptées juste.
 const seul={...f,voix:[voix('k1','kurel','Un')]};a.ok(!V.bascule(seul,seul.voix[0]).includes('bascule:rajass'));a.ok(V.bascule(f,f.voix[0]).includes('bascule:rajass'));
 a.ok(V.bascule(f,f.voix[0]).includes('<em>Kurel<i> · 5 voix</i><i> en tout</i></em>'));a.ok(!V.bascule(seul,seul.voix[0]).includes('en tout'));
 a.deepEqual(V.NOMS_VOIX(C.compter(f.voix)),{tous:'Tous (5)',kurel:'Kurel · Groupe (3)',rajass:'Rajass · Solo (2)'});a.deepEqual(V.NOMS_VOIX(C.compter(seul.voix)),{tous:'Tous (1)',kurel:'Kurel · Groupe (1)'});
 const dit=x=>V.etatVoix({...f.voix[0],origine:undefined},x).replace(/\u00a0|\u202f/g,' ');
 a.equal(dit(etats.neuve),'Vers par vers · 1 min · 0,9 Mo');a.equal(dit(etats.partielle),'Vers par vers · 1 min · 0,9 Mo · 33 % gardés');a.equal(dit(etats.cours),'Vers par vers · 1 min · téléchargement 33 %');
 a.equal(dit(etats.pause),'Vers par vers · 1 min · en pause à 33 %');a.equal(dit(etats.arret),'Vers par vers · 1 min · plus de place sur l’appareil · 33 %');a.equal(dit(etats.prete),'Vers par vers · 1 min · 100 % hors-ligne ✓');
 a.ok(V.etatVoix(f.voix[0],etats.neuve,true).startsWith('En lecture · '));
 // Toucher une voix la choisit ; toucher celle qui est choisie l'écoute, ou la met en pause.
 const carte=(choisie,joue)=>V.voix({...f.voix[0],nom:'Un'},etats.partielle,choisie,joue,'').match(/data-qs="([^"]+)"[^>]*aria-label="([^"]+)"/).slice(1);
 a.deepEqual(carte(false,false),['voix:k1','Choisir Kurel, Un']);a.deepEqual(carte(true,false),['battre','Voix choisie : Kurel, Un. Écouter']);a.deepEqual(carte(true,true),['battre','Voix choisie : Kurel, Un. Mettre en pause']);
 // Un lecteur d'écran n'est interrompu que par une coupure, pas par chaque mot affiché au-dessus de l'onde.
 a.deepEqual([...pages.console.matchAll(/id="([a-z-]+)" role="status"/g)].map(x=>x[1]),['qs-annonce']);
 a.equal([.75,.9,1,1.1,1.25].map(V.vitesse).join(' '),'0,75× 0,9× 1,0× 1,1× 1,25×')
});
test('un recueil dit combien de ses parties sont publiées, et le lecteur où l’on est',()=>{
 const sous=h=>h.match(/<small>([^<]*)<\/small>/)[1],texte=h=>h.replace(/<[^>]*>/g,'');
 // Publiées sur le total annoncé ; sans total, leur seul nombre ; quand un filtre n'en retient que quelques-unes, « tant sur tant ».
 a.equal(sous(V.recueil({r:R,l:R.l,vers:q})),'2 parties sur 5');a.equal(sous(V.recueil({r:R,l:[q],vers:q})),'1 sur 2 parties');
 a.equal(sous(V.recueil({r:CAHIER,l:CAHIER.l,vers:q})),'3 poèmes');a.equal(sous(V.recueil({r:{...R,total:2},l:R.l,vers:q})),'2 parties');
 a.equal(texte(V.fil({r:{...R,titre:'Les saisons'},rang:3})),'Les saisonsPartie 3 / 5');a.equal(texte(V.fil({r:CAHIER,rang:2},'Un maître')),'Un maîtreCahierPoème 2');
 a.ok(V.fil({r:CAHIER,rang:2}).includes('href="#qasaid/recueil/cahier"'));
 // Les voisines : la précédente à gauche, la suivante à droite ; rien quand la partie est seule.
 const un={...q,id:'un',titre:'Un',rang:1},deux={...q,id:'deux',titre:'Deux',rang:3},v=V.voisines({r:CAHIER,rang:2,avant:un,apres:deux});
 a.deepEqual([...v.matchAll(/data-qs="([^"]+)"/g)].map(x=>x[1]),['partie:un','partie:deux']);a.equal(texte(v),'Poème précédentUnPoème suivantDeux');
 a.equal(texte(V.voisines({r:R,rang:2,apres:deux})),'Partie suivanteDeux');a.equal(V.voisines({r:R,rang:1}),'');
 // Une partie qui manque entre les deux se voit : la voisine dit son rang.
 a.equal(texte(V.voisines({r:R,rang:1,apres:deux})),'Partie 3Deux');a.equal(texte(V.voisines({r:CAHIER,rang:5,avant:deux})),'Poème 3Deux');
 a.equal(texte(V.encore(3)).trim(),'Afficher la suite Encore 3 lignes');a.equal(texte(V.encore(1)).trim(),'Afficher la suite Encore une ligne');
 // Dans la page de son recueil, une partie porte son numéro et dit ses vers ; sortie par une recherche, elle dit d'où elle vient.
 const c=V.carte({q:{...q,titre:'Un'},rang:3,ou:'Vers 2 / 3',dans:'Les saisons · partie 3 / 5'});
 // Un favori porte son signet, dit à la voix ; les autres, rien.
 a.ok(V.carte({q,aimee:true}).includes('aria-label="Dans tes favoris"'));a.ok(!V.carte({q}).includes('qs-aimee'));
 a.ok(c.includes('>03<'));a.ok(c.includes('<small class="qs-dans">Les saisons · partie 3 / 5</small>'));a.ok(c.includes('<small>3 vers · 3 Kurel · 2 Rajass</small>'));a.ok(c.includes('<small class="qs-etape">Vers 2 / 3</small>'))
});
test('les médaillons sont des ornements, toujours les mêmes pour un maître',()=>{
 for(const id of ['cheikh-ahmadou-bamba','un-maitre-inconnu','"><i>']){const m=V.medaillon(id);a.equal(m,V.medaillon(id));a.ok(!/<image|href=|<i>/.test(m))}
 a.notEqual(V.medaillon('cheikh-ahmadou-bamba'),V.medaillon('el-hadj-malick-sy'))
});
