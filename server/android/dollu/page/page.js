/* Dollu : la page des invités. Un lien ou un QR, et le partage s'ouvre : ni application, ni compte.
   Elle ne garde sur l'appareil qu'un repère tiré au hasard (pour retrouver ses parts), le prénom s'il est donné, et le mode nuit. */
(function(){'use strict';
var D=DolluCoeur,LOCAL=location.hostname==='127.0.0.1',API=LOCAL?'/api':'__API__',CLE='__CLE__';
var app=document.getElementById('app'),zoneAvis=document.getElementById('avis'),vue=null,minuteur=0,verrou=null;
function garde(k,v){try{if(v===undefined)return localStorage.getItem('dollu.'+k)||'';localStorage.setItem('dollu.'+k,v)}catch(e){}return''}
function appareil(){var d=garde('dev');if(!D.jeton(d)){d=D.secret();garde('dev',d)}return d}
function avis(m){clearTimeout(minuteur);zoneAvis.innerHTML='<p>'+DolluVues.esc(m)+'</p>';minuteur=setTimeout(function(){zoneAvis.innerHTML=''},4200)}
function appel(action,d){
 return fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:CLE},body:JSON.stringify({p_action:action,p_data:d})})
  .then(function(r){if(!r.ok)throw Error('http');return r.json()}).catch(function(){return{e:'reseau'}})
}
/* L'écran reste allumé pendant qu'on suit un Dollu, si le navigateur le permet. */
function eveil(){if(!navigator.wakeLock||verrou||document.hidden)return;navigator.wakeLock.request('screen').then(function(v){verrou=v;v.addEventListener('release',function(){verrou=null})}).catch(function(){})}
function sommeil(){if(verrou){verrou.release().catch(function(){});verrou=null}}
function fermer(){if(vue){vue.fermer();vue=null}sommeil()}
function entree(message){
 fermer();document.title='Dollu partagé';document.getElementById('pg-quoi').textContent='Dollu partagé';
 app.innerHTML='<div class="pg-entree"><h2>Ouvrir un partage</h2><p>'+DolluVues.esc(message||'Écrivez le code de 6 signes reçu avec le lien ou le QR.')+'</p>'
  +'<form><input name="c" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code du partage" required><button class="dl-or">Ouvrir '+DolluVues.ic('fleche',17)+'</button></form></div>';
 app.querySelector('form').addEventListener('submit',function(e){
  e.preventDefault();var c=String(e.target.c.value).toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!D.code(c)){avis('Ce code n’a pas la bonne forme : 6 lettres ou chiffres.');return}
  location.hash=c;
 });
}
function ouvrir(){
 var c=location.hash.slice(1);try{c=decodeURIComponent(c)}catch(e){}c=c.toUpperCase();
 if(!c){entree();return}
 if(!D.code(c)){entree('Ce lien est incomplet. Écrivez le code de 6 signes.');return}
 fermer();app.innerHTML='';
 vue=DolluInvite.ouvrir(app,{code:c,dev:appareil(),appel:appel,nom:function(){return garde('nom')},poserNom:function(n){garde('nom',n)},avis:avis,
  nuit:function(){return garde('nuit')==='1'},surNuit:function(n){garde('nuit',n?'1':'0')},
  quitter:function(){if(location.hash)location.hash='';else entree()},
  surEtat:function(E){document.title=E.t;document.getElementById('pg-quoi').textContent=E.k==='d'?'Dollu partagé':'Distribution Qaṣâ’id';if(E.k==='d')eveil()}});
}
window.addEventListener('hashchange',ouvrir);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&vue&&vue.enLecture())eveil()});
ouvrir();
})();
