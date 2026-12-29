// Les comptes d'exemple sur la pile jetable : l'administration lit leurs accès dans Tawfeex, entre chez l'un, chez l'autre, y agit, puis revient au sien.
// Tout passe par le vrai service de connexion, la vraie vérification en deux étapes et le vrai coffre. Aucun accès n'est écrit dans le journal, même en cas d'échec.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';

const EXEMPLE=/^00000000-0000-4000-8000-0000000000[0-9a-f]{2}$/,ADRESSE=/^[a-z]+@[0-9a-f]{12}\.test$/,CLE=/^([0-9a-f]{4}-){7}[0-9a-f]{4}$/;
// Le code à six chiffres d'une application d'authentification (RFC 6238) : l'essai n'a pas de téléphone.
function code(secret,quand=Date.now()){
 let bits='';for(const c of secret.replace(/=+$/,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0');
 const pas=Buffer.alloc(8);pas.writeBigUInt64BE(BigInt(Math.floor(quand/30000)));
 const h=createHmac('sha1',Buffer.from(bits.match(/.{8}/g).map(x=>parseInt(x,2)))).update(pas).digest();
 return String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1e6).padStart(6,'0');
}
assert.equal(code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',59000),'287082','le premier exemple de la norme');
const refus=mot=>e=>{assert.equal(e.raison||e.status,mot);return true};

export async function exemples({equipe,membre,visiteur,nouveau}){
 // Sans la vérification en deux étapes, personne ne lit les accès : ni un visiteur, ni un membre, ni l'administration.
 for(const qui of [membre,equipe])await assert.rejects(qui.tawfeex('exemples'),refus(403));
 await assert.rejects(visiteur.tawfeex('exemples'));
 const facteur=await equipe.enrollTotp();
 assert.equal((await equipe.verifyTotp(facteur.id,code(facteur.totp.secret))).role,'admin');
 const moi=equipe.userId(),{visibles,cle,comptes}=await equipe.tawfeex('exemples');
 assert.deepEqual([visibles,comptes.length,new Set(comptes.map(c=>c.id)).size],[true,30,30]);
 assert(comptes.every(c=>EXEMPLE.test(c.id)&&ADRESSE.test(c.m)&&!c.nom.includes('Exemple')),'chaque compte a son numéro réservé et une adresse sans messagerie');
 assert(CLE.test(cle),'le mot de passe sort du coffre');
 const acces=n=>{const c=comptes[n-1];return {email:c.m,password:cle}},numero=n=>comptes[n-1].id;
 console.log('PASS example accounts: access read only by the administration, after its second factor');

 // Un visiteur les voit, après les vrais membres ; un membre les lit, les aime, et rien de plus.
 const {id:vraie}=await membre.tawfeex('publier',{k:'p',x:'Une vraie publication, écrite par un vrai membre.',m:[],droits:true});
 const fil=(await visiteur.tawfeex('accueil',{ex:1})).posts;
 assert.equal(fil[0].id,vraie);assert(fil.length>5&&fil.slice(1).every(p=>EXEMPLE.test(p.a)&&p.nom.endsWith(' · Exemple')));
 assert.deepEqual((await visiteur.tawfeex('accueil')).posts.map(p=>p.id),[vraie]);
 const une=fil[1].id;
 await membre.tawfeex('aimer',{id:une,oui:true});
 await assert.rejects(membre.tawfeex('repondre',{id:une,x:'Une réponse à un exemple.'}),refus('exemple'));
 console.log('PASS example accounts: real members first, then examples, readable and likeable only');

 // Entrer chez l'un, y agir comme chez soi ; puis chez l'autre, qui voit ce qui a changé.
 const entrer=async(n,plus)=>{const r=await equipe.passer(acces(n),plus);assert.deepEqual([r.id,equipe.userId()],[numero(n),numero(n)]);assert.equal((await equipe.access()).member,true);return r.avant};
 const retour=await entrer(1);
 await assert.rejects(equipe.tawfeex('exemples'),refus(403));
 await assert.rejects(equipe.tawfeex('aimer',{id:vraie,oui:true}),refus('exemple'));
 const {id:essai,et}=await equipe.tawfeex('publier',{k:'p',x:'Une publication écrite pour essayer.',m:[],droits:true});
 assert.equal(et,'published');
 const profil=await equipe.saveProfile({display_name:'Oustaz Idrissa Sall',bio:'Essai.',languages:['français'],directory_visible:true});
 assert(profil.display_name.startsWith('Oustaz Idrissa Sall'));assert.equal((await visiteur.tawfeex('un',{id:essai})).post.nom,'Oustaz Idrissa Sall · Exemple');
 const demande=(await equipe.tawfeex('commandes',{cote:'ventes'})).commandes.find(c=>c.et==='requested');
 assert.equal(demande.a,numero(12));await equipe.tawfeex('commande',{id:demande.id,faire:'accepter'});
 await entrer(12,{fermer:true});
 assert.equal((await equipe.tawfeex('commandes',{cote:'achats'})).commandes.find(c=>c.id===demande.id).et,'accepted');

 // Revenir : la session d'avant n'a pas bougé, sa vérification en deux étapes non plus.
 const r=await equipe.passer({refresh:retour},{fermer:true});
 assert.deepEqual([r.id,equipe.userId()],[moi,moi]);
 assert.equal((await equipe.tawfeex('exemples')).comptes.length,30);
 console.log('PASS example accounts: entered with the real sign-in, used, left; the administrator keeps the second factor');

 // Masquer, montrer, remettre à neuf ; le mot de passe reste le même, et ouvre aussi un autre téléphone.
 assert.equal((await equipe.tawfeex('exemples',{faire:'masquer'})).visibles,false);
 assert.deepEqual((await visiteur.tawfeex('accueil',{ex:1})).posts.map(p=>p.id),[vraie]);assert.equal((await visiteur.tawfeex('un',{id:une})).absent,true);
 await equipe.tawfeex('exemples',{faire:'montrer'});
 const neuf=await equipe.tawfeex('exemples',{faire:'neuf'});
 assert(neuf.visibles===true&&neuf.cle===cle,'le mot de passe ne change pas');
 assert.equal((await visiteur.tawfeex('un',{id:essai})).absent,true);assert.equal((await visiteur.tawfeex('un',{id:une})).post.j,fil[1].j+1,'le merci d’un vrai membre reste');
 const {email,password}=acces(1);await nouveau.signIn(email,password);
 assert.equal((await nouveau.tawfeex('commandes',{cote:'ventes'})).commandes.filter(c=>c.et==='requested').length,1);
 await assert.rejects(visiteur.signIn(email,password+'0'));
 await Promise.all([nouveau.signOut(),equipe.signOut()]);await membre.tawfeex('retirer',{id:vraie});
 console.log('PASS example accounts: hidden, shown, made new again; same password on another phone');
}
