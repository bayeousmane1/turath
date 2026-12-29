// Tawfeex sur la pile jetable : les fichiers passent par le vrai service de fichiers, les lectures par la vraie passerelle, avec et sans compte.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const MO=1048576;
export async function tawfeex({vendeur,lecteur,visiteur,lire,detourner}){
 const nom=(qui,ext='webp')=>`${qui.userId()}/${randomUUID()}.${ext}`,fichier=(taille,type='image/webp')=>new Blob([randomBytes(taille)],{type});
 // La passerelle relit la liste des fonctions quand on la prévient ; le temps qu'elle le fasse, elle ne connaît pas encore celle-ci.
 let vide;for(let i=0;!vide;i++)try{vide=await visiteur.tawfeex('accueil')}catch(e){if(i>30||e.status!==404)throw e;await delay(500)}
 assert.deepEqual([vide.posts,vide.marche.length],[[],0]);

 // Déposer : dans son dossier, un type connu, 8 Mo au plus, et jamais par-dessus un fichier.
 const petite=nom(vendeur),grande=nom(vendeur),voix=nom(vendeur,'webm'),contenu=fichier(30000);
 await vendeur.deposer(petite,contenu);await vendeur.deposer(grande,fichier(7*MO));await vendeur.deposer(voix,fichier(20000,'audio/webm'));
 await assert.rejects(vendeur.deposer(petite,fichier(10)),'un fichier ne se remplace pas');
 await assert.rejects(vendeur.deposer(nom(vendeur),fichier(10,'text/html')),'ni page');
 await assert.rejects(vendeur.deposer(nom(vendeur),fichier(8*MO+1)),'ni fichier trop lourd');
 const chezLui=nom(vendeur).split('/');
 await assert.rejects(detourner(p=>p.replace(lecteur.userId(),chezLui[0]),()=>lecteur.deposer(nom(lecteur),fichier(10))),'ni dans le dossier de quelqu’un');
 assert.equal((await vendeur.tawfeex('moi')).octets,30000+7*MO+20000,'la place comptée est celle des fichiers déposés');
 console.log('PASS real file service: own folder only, known types, 8 MB, never replaced, counted');

 // Publier, puis lire sans compte.
 const photo={t:'i',p:petite,g:grande,w:1200,h:900,c:'#a08040'},onde='0123456789abcdef';
 const {id,et}=await vendeur.tawfeex('publier',{k:'a',t:'Encensoir en laiton',x:'Fait main.',r:'artisanat',e:'neuf',v:'Thiès',px:5000,total:5000,st:2,m:[photo,{t:'v',p:voix,s:4,o:onde}],droits:true});
 assert.equal(et,'published');
 await assert.rejects(vendeur.tawfeex('publier',{k:'p',x:'Une photo jamais déposée',m:[{...photo,p:nom(vendeur)}],droits:true}),'une photo citée existe');
 await assert.rejects(visiteur.tawfeex('aimer',{id,oui:true}),'agir demande un compte');
 const vue=(await visiteur.tawfeex('un',{id})).post;
 assert.deepEqual([vue.t,vue.px,vue.m[0].p,vue.m[1].o],['Encensoir en laiton',5000,petite,onde]);
 assert.deepEqual((await visiteur.tawfeex('marche',{r:'artisanat'})).posts.map(x=>x.id),[id]);
 assert.deepEqual((await visiteur.tawfeex('chercher',{q:'encensoir'})).posts.map(x=>x.id),[id]);
 const r=await lire(visiteur.adresse(petite));
 assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/webp');assert.match(r.headers.get('cache-control')||'',/max-age=31536000, s-maxage=604800/);
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from(await contenu.arrayBuffer()));
 console.log('PASS publication, search and public pictures without an account, kept one year by phones and one week by the network');

 // Répondre avec une photo, réserver ; puis chacun n'efface que ce qui est à soi.
 const sienne=nom(lecteur),sagrande=nom(lecteur);
 for(const n of [sienne,sagrande])await lecteur.deposer(n,fichier(900));
 const rep=await lecteur.tawfeex('repondre',{id,x:'Le même, vu à Tivaouane.',m:[{...photo,p:sienne,g:sagrande}]});
 assert.equal((await visiteur.tawfeex('un',{id})).reponses[0].m[0].p,sienne);
 assert.deepEqual((await vendeur.tawfeex('activite')).avis.map(a=>a.o),['reponse']);
 const commande=(await lecteur.tawfeex('reserver',{id,total:5000})).id;
 assert.equal((await visiteur.tawfeex('un',{id})).post.st,1);
 await lecteur.effacer([petite]);assert.equal((await lire(visiteur.adresse(petite))).status,200,'personne n’efface chez quelqu’un');
 const {effacer}=await lecteur.tawfeex('retirer-reponse',{id:rep.id});
 assert.deepEqual([...effacer].sort(),[sienne,sagrande].sort());await lecteur.effacer(effacer);
 assert.notEqual((await lire(visiteur.adresse(sienne))).status,200);
 // L'annonce retirée garde ses photos tant qu'une réservation est en cours : l'acheteur revoit ce qu'il a réservé. La vente finie, elles partent.
 assert.deepEqual((await vendeur.tawfeex('retirer',{id})).effacer,[]);
 assert.equal((await lecteur.tawfeex('un',{id})).post.m[0].p,petite);assert.deepEqual((await visiteur.tawfeex('un',{id})).post,undefined);
 const fin=await vendeur.tawfeex('commande',{id:commande,faire:'refuser',motif:'Plus disponible'});
 assert.deepEqual([...fin.effacer].sort(),[petite,grande,voix].sort());await vendeur.effacer(fin.effacer);
 for(const n of [petite,grande,voix])assert.notEqual((await lire(visiteur.adresse(n))).status,200,n);
 assert.equal((await vendeur.tawfeex('moi')).octets,0);assert.equal((await vendeur.tawfeex('accueil')).menage,undefined);
 console.log('PASS answer with a picture, reservation, pictures kept until the sale ends, then really removed');
}
