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
 // La lecture immersive et Le Fil.
 scene:V.scene({coins:'',retour:'#"><i>',ou:P,titre:P,sous:'',droite:'',bas:V.bordLecture({duree:60000})+V.bordFil()}),tableau:f.vers.map((v,i)=>V.tableau(v,i)).join(''),
 ouverture:V.ouverture(q,P,P)+V.ouverture({...q,arabe:undefined},P,''),cloture:V.cloture(q,null)+V.cloture(q,{id:'"><i>',dit:P,titre:P}),outils:V.outil('marquer','garde',P,P)+V.echangeur('voix:"><i>','kurel',P,true)+V.echangeur('voix:r1','rajass',P,false),
 immersion:V.teteActive(0,'',P,'#"><i>'),qui:V.quiFil(q,P,f.voix[3])+V.quiFil(q,P,null),porte:V.porteFil(true)+V.porteFil(false),vide:V.videFil(P,P),segments:V.segments(4),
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
test('la scène garde son texte, ses commandes et leurs noms',()=>{
 const texte=h=>h.replace(/<[^>]*>/g,''),noms=h=>[...h.matchAll(/<(?:button|a)[^>]*aria-label="([^"]+)"/g)].map(x=>x[1]);
 // Un vers garde son texte tel quel une fois partagé en mots ; sans rien pour l'accompagner, pas d'ornement sous lui.
 a.equal(texte(V.tableau(['شَمْسٌ عَلَى الْبَابِ','نُورٌ','Chamsun','Un soleil'],4).replace(/<\/(?:b|p)>/g,' ')).replace(/\s+/g,' ').trim(),'05 شَمْسٌ عَلَى الْبَابِ نُورٌ Chamsun Un soleil');
 a.equal((V.tableau(['شَمْسٌ عَلَى الْبَابِ','نُورٌ'],0).match(/class="qs-parole"/g)||[]).length,4);a.ok(!V.tableau(['شَمْسٌ','نُورٌ'],0).includes('qs-fleuron'));
 // Au-delà de quatre-vingt-dix-neuf, le numéro s'écrit plus petit : il reste dans l'étoile (check_scene.py le mesure).
 a.deepEqual([1,99,100,999,1000].map(n=>V.badge(n).match(/<b.*<\/b>/)[0]),['<b>01</b>','<b>99</b>','<b class="qs-cent">100</b>','<b class="qs-cent">999</b>','<b class="qs-mille">1000</b>']);
 // Tout ce que font les gestes a son bouton, avec un nom.
 a.deepEqual(noms(V.bordFil()).slice(-4),['Passage précédent','Écouter','Passage suivant','Suivre en entier']);
 for(const op of ['pas:-1','lire','pas:1'])for(const h of [V.bordFil(),V.bordLecture({duree:60000})])a.equal(h.split(`data-qs="${op}"`).length,2,op);
 // Le jeu d'essai se dit dès l'entrée du Fil ; ce qui est publié, non.
 a.ok(V.porteFil(true).includes('essai'));a.ok(!V.porteFil(false).includes('ssai')&&V.porteFil(false).includes('D’un passage à l’autre'));a.equal((V.segments(3).match(/<b>/g)||[]).length,3);
 a.ok(V.cloture(q,null).includes('href="#qasaid/fil"'));a.ok(!V.cloture(q,null).includes('partie:'))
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
test('la phonétique : ses deux moitiés se séparent près du milieu, un mot à trait d’union reste entier, et rien ne s’échappe',()=>{
 const d=V.enDeux;
 a.deepEqual(d('Ach-chamsu tuchriqu fi ṣ-ṣabâḥ, wa n-nûru yamla’u l-bustân'),['Ach-chamsu tuchriqu fi ṣ-ṣabâḥ,','wa n-nûru yamla’u l-bustân']);
 a.deepEqual(d('Un, deux, trois quatre cinq, six sept, huit'),['Un, deux, trois quatre cinq,','six sept, huit']);
 a.deepEqual(d('nûrun fi l-bayti * wa ẓillun fi d-dâr'),['nûrun fi l-bayti *','wa ẓillun fi d-dâr']);
 for(const s of ['nûrun fi l-bayti wa ẓillun','Oui, wa ẓillun ṭawîlun fi d-dâri l-kabîrati jiddan','','nûrun,'])a.deepEqual(d(s),[s]);
 const p=V.tableau(['شَمْسٌ','نُورٌ','Yâ l-mâ’u l’\'ab-<i>, wa "n-nûru"','x'],0).match(/<p class="qs-phon">.*?<\/p>/)[0];
 a.equal(p,'<p class="qs-phon"><b>Yâ <span>l-mâ’u</span> <span>l’&#39;ab-&lt;i&gt;</span>,</b> <b>wa <span>&quot;n-nûru&quot;</span></b></p>');
 a.ok(V.vers(['شَمْسٌ','نُورٌ','fi ṣ-ṣabâḥ, wa'],0,1).includes('<p class="qs-phon">fi <span>ṣ-ṣabâḥ</span>, wa</p>'));
 a.ok(!V.vers(['شَمْسٌ','','un-mot-beaucoup-trop-long-pour-une-ligne'],0,1).includes('<span>un-mot'));
 a.ok(V.ensuite('<b>','« & »').includes('&lt;b&gt;')&&!V.ensuite('<b>','x').includes('<b>'));
 a.ok(V.quiFil({maitre:'x',titre:'Un titre court'},'x',null).includes('<h2>')&&V.quiFil({maitre:'x',titre:'Un titre qui ne tient pas sur une ligne'},'x',null).includes('<h2 class="qs-etire">'))
});
test('sur l’accueil de l’application, la carte rend le vers où l’on en est, ou ouvre Le Fil',()=>{
 const x={id:'le-port',titre:'Le <b>port</b>',maitre:'"><i>',nom:'Essai & cie',n:12,v:4,ar:['الباب مفتوح','والبحر هادئ'],joue:false},h=V.invitation(x,'');
 a.ok(h.includes('Le &lt;b&gt;port&lt;/b&gt;')&&h.includes('Essai &amp; cie')&&!/<b>port|<i>|style=/.test(h));
 a.match(h,/lang="ar" dir="rtl"><b>الباب مفتوح<\/b>/);a.match(h,/max="12" value="5"/);a.ok(h.includes('Vers 5 / 12'));
 a.match(h,/data-qs="plonger:le-port"[^>]*>.*Reprendre/);a.match(V.invitation({...x,v:11},''),/Recommencer/);a.match(V.invitation({...x,joue:true},''),/Suivre en grand/);
 a.ok(!V.invitation({...x,ar:[]},'').includes('qs-inv-vers'));a.match(V.invitation({...x,ar:['Un vers en français']},''),/dir="auto"><b>Un vers/);
 const neuve=V.invitation({combien:3,maitres:['cheikh-ahmadou-bamba','"><i>']},'');
 a.match(neuve,/3 qaṣâ’id à écouter et à suivre/);a.match(neuve,/href="#qasaid\/fil" data-qs="fil"/);a.ok(!/<i>|plonger/.test(neuve));
 a.match(V.invitation({combien:1,maitres:[]},''),/Une qaṣîda à écouter/);
 // Ce qui a paru depuis la dernière visite se dit au bas de la carte, commencée ou non.
 a.ok(![h,neuve].some(t=>t.includes('qs-parues')));a.match(V.invitation({...x,neuves:1},''),/data-qs="parues"[^>]*><span>Une nouvelle qaṣîda</);a.match(V.invitation({combien:9,maitres:[],neuves:3},''),/<span>3 nouvelles qaṣâ’id</)
});
