// Les règles de Tawfeex sans écran, et l'envoi des fichiers. node --test server/client/tawfeex.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './tawfeex-regles.mjs';
import * as A from './tawfeex-art.mjs';
import {onde,deposer,sansTrace} from './tawfeex-fichiers.mjs';
import {createCommunityApi} from './community-api.mjs';
const E='\u202f',MOI='10000000-0000-4000-8000-000000000001';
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
 assert.equal(R.pluriel(1,'réponse'),'1 réponse');assert.equal(R.pluriel(0,'réponse'),'0 réponse');assert.equal(R.pluriel(2,'avis','avis'),'2 avis');
 assert.equal(R.duree(9),'0:09');assert.equal(R.duree(125.7),'2:05');assert.equal(R.octets(300),'1'+E+'Ko');assert.equal(R.octets(8.25e6),'8,3'+E+'Mo');assert.equal(R.octets(1.5e9),'1,50'+E+'Go');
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
test('l’ordre du fil : jamais deux annonces de suite, l’épinglé en tête, le déjà lu plus bas, rien de perdu',()=>{
 const l=[post(1),post(2,{k:'a'}),post(3,{k:'a'}),post(4,{a:'auteur1'}),post(5,{ep:true}),post(6),post(7,{k:'a'}),post(8)],r=R.meler(l,{vus:[R.court(l[0].id)]});
 assert.equal(r.length,l.length);assert.deepEqual(new Set(r.map(x=>x.id)),new Set(l.map(x=>x.id)));assert.equal(r[0].id,l[4].id);assert.ok(r.indexOf(l[0])>2);
 for(let i=1;i<r.length;i++)assert.ok(!(r[i].k==='a'&&r[i-1].k==='a'),'deux annonces de suite');
 // Un sujet choisi remonte ; la première publication d'une page suivante tient compte de la dernière affichée.
 assert.equal(R.meler([post(1),post(2),post(3,{s:'Livres'})],{sujets:['Livres']})[0].s,'Livres');assert.equal(R.meler([post(1,{k:'a'}),post(2)],{dernier:post(9,{k:'a'})})[0].k,'p');
 // Quand il n'y a que des annonces, ou qu'un seul auteur, tout reste là.
 assert.equal(R.meler([1,2,3].map(n=>post(n,{k:'a'}))).length,3);assert.equal(R.meler([1,2,3].map(n=>post(n,{a:'un'}))).length,3);assert.deepEqual(R.meler([]),[]);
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
 m.choisir(['Livres']);m.regler({theme:'nuit',ville:'Dakar',texte:9});assert.deepEqual(m.reglages(),{theme:'nuit',texte:0,eco:false,ville:'Dakar'});
 m.garder('a',{texte:'Mon texte'});m.vider();assert.deepEqual([...d.keys()],['turath.cercle.reglages']);assert.deepEqual(m.reglages(),{theme:'nuit',texte:0,eco:false,ville:''});
 // Un contenu abîmé ne bloque rien.
 for(const k of ['vus','sujets','recherches','brouillon','accueil','reglages'])d.set('turath.cercle.'+k,'{');
 assert.deepEqual([m.vus(),m.sujets(),m.recherches(),m.brouillon('a'),m.accueil('a'),m.reglages().theme],[[],[],[],null,null,'auto']);
});
test('les réservations disent à chacun ce qui le regarde',()=>{
 const t=(et,achat)=>R.avis({o:'commande',nom:'Khady',et,achat}).texte;
 assert.equal(t('requested',false),'souhaite réserver');assert.equal(t('requested',true),'Ta demande est envoyée');assert.equal(t('delivered',true),'a déclaré la remise. As-tu bien reçu ?');assert.equal(t('inconnu',true),'Réservation');
 assert.equal(R.avis({o:'aime',nom:'Khady',n:3,k:'a'}).titre,'Khady et 2 autres');assert.equal(R.avis({o:'aime',nom:'Khady',n:3,k:'a'}).texte,'aiment ton annonce');
 for(const c of [{dn:true},{r:'cours'},{r:'livres'}])assert.ok(R.AMORCES(c).length>=3&&R.AMORCES(c).every(x=>x.endsWith('?')));
});
test('la santé dit quand la formule gratuite ne suffit plus',()=>{
 const s=(base,octets,actifs,limites=[])=>({base,fichiers:{octets},fichiers_max:95e7,actifs_30j:actifs,limites});
 assert.equal(R.quandPayer(s(16e6,1e6,40)).etat,'calme');assert.equal(R.quandPayer(s(16e6,6e8,40)).etat,'suivre');assert.equal(R.quandPayer(s(4.5e8,0,40)).etat,'agir');assert.equal(R.quandPayer(s(0,0,49000)).etat,'agir');
 const l=R.quandPayer(s(0,0,0,[{quoi:'tawfeex-lu',pris:9e8,max:1e9},{quoi:'inconnu',pris:9,max:9}]));assert.equal(l.etat,'agir');assert.match(l.texte,/Lecture de Tawfeex/);assert.equal(R.jauges(s(9e9,0,0))[0].pc,100);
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
 for(const n of [autre,MOI+'/../autre.webp',MOI+'/x.webp',nom+'?a=1',nom.replace('webp','html')])await assert.rejects(api.deposer(n,photo),/Fichier invalide/,n);
 assert.equal(await api.effacer([nom,'../x',null]),1);assert.deepEqual(JSON.parse(appels.at(-1)[3]),{prefixes:[nom]});assert.equal(await api.effacer(undefined),0);
 assert.equal(api.adresse(nom),'https://testproject.supabase.co/storage/v1/object/public/tawfeex/'+nom);assert.throws(()=>api.adresse('https://ailleurs.invalid/x.webp'));
});
