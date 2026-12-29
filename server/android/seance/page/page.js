/* Séance : la page des invités. Un lien ou un QR Code, et tout le programme s'ouvre : ni application, ni compte.
   Elle ne garde sur l'appareil qu'un repère tiré au hasard (pour compter les appareils, sans rien savoir d'eux), la langue choisie,
   et la dernière version de la fiche, pour la relire sans réseau. */
(function(){'use strict';
var C=SeanceCoeur,V=SeanceVues,T=SeanceLangues,LOCAL=location.hostname==='127.0.0.1',API=LOCAL?'/api':'__API__',CLE='__CLE__';
var app=document.getElementById('app'),zoneAvis=document.getElementById('avis'),zoneLangues=document.getElementById('pg-langues');
var code='',etat=null,frais=false,panne=false,minuteur=0,minuteurAvis=0,L;
function garde(k,v){try{if(v===undefined)return localStorage.getItem('seance.'+k)||'';if(v===null)localStorage.removeItem('seance.'+k);else localStorage.setItem('seance.'+k,v)}catch(e){}return''}
function appareil(){var d=garde('dev');if(!C.jeton(d)){d=C.secret();garde('dev',d)}return d}
function avis(m){clearTimeout(minuteurAvis);zoneAvis.innerHTML='<p>'+V.esc(m)+'</p>';minuteurAvis=setTimeout(function(){zoneAvis.innerHTML=''},4200)}
function appel(action,d){
 return fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:CLE},body:JSON.stringify({p_action:action,p_data:d})})
  .then(function(r){if(!r.ok)throw Error('http');return r.json()}).catch(function(){return{e:'reseau'}})
}
/* La langue : celle qui a été choisie ici, sinon celle du téléphone si c'est l'arabe ou l'anglais, sinon le français. */
function langue(){var g=garde('lang'),n=(navigator.language||'').slice(0,2);return T[g]?g:n==='ar'||n==='en'?n:'fr'}
function parler(l){
 L=T[l];document.documentElement.lang=L.langue;document.documentElement.dir=L.sens;
 zoneLangues.innerHTML=['fr','en','ar'].map(function(k){return'<button type="button" data-l="'+k+'" lang="'+k+'" aria-label="'+T[k].nom+'" aria-pressed="'+(k===l)+'">'+T[k].sigle+'</button>'}).join('');
}
var adresse=function(c){return location.href.split('#')[0]+'#'+c};
/* Le Kamil a sa page, le Dollu et la distribution la leur, juste à côté de celle-ci. */
var ouvrirBrique=function(k,c){return'../'+(k==='k'?'k':'d')+'/#'+c};
function titre(t){document.title=t;document.getElementById('pg-quoi').textContent=L.seance}
function peindre(){
 var o={mots:L,maintenant:Date.now(),ouvrir:ouvrirBrique,chef:false};
 titre(etat.f.t);
 app.innerHTML=(panne?'<p class="pg-alerte" role="status">'+V.esc(L.ancienne)+'</p>':'')+V.fiche(etat,o)+V.gestes(etat,o)+'<p class="pg-pied">'+V.esc(L.pied)+'</p>';
}
function message(t,p,bouton,geste){
 titre(L.seance);
 app.innerHTML='<div class="pg-rien"><h2>'+V.esc(t)+'</h2><p>'+V.esc(p)+'</p>'+(bouton?'<button type="button" class="sn-contour" data-sn="'+geste+'">'+V.esc(bouton)+'</button>':'')+'</div>';
}
function entree(texte){
 clearTimeout(minuteur);code='';etat=null;titre(L.seance);
 app.innerHTML='<div class="pg-entree"><h2>'+V.esc(L.entreeT)+'</h2><p>'+V.esc(texte||L.entreeP)+'</p>'
  +'<form><input name="c" maxlength="160" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" aria-label="'+V.esc(L.codeL)+'" required><button class="sn-or"><span>'+V.esc(L.ouvrir)+'</span>'+V.ic('fleche',18)+'</button></form></div>';
}
function montrer(){if(etat)peindre();else if(panne)message(L.panneT,L.panneP,L.reessayer,'reessayer');else app.innerHTML='<p class="pg-attend">'+V.esc(L.ouverture)+'</p>'}
/* La fiche est redemandée de temps en temps tant que la page est regardée : plus souvent le jour de la séance et quand une étape est en cours. */
function proche(){var q=etat&&C.quand(etat.f,Date.now());return !!etat&&(C.encours(etat.f,etat.cur,Date.now())>=0||!!(q&&q.aujourdhui))}
function suivre(){
 var c=code,d={c:c,dev:appareil()};
 clearTimeout(minuteur);if(!c)return;
 if(frais&&etat)d.v=etat.v;
 appel('get',d).then(function(r){
  if(c!==code)return;
  if(r.e==='gone'){garde('fiche.'+c,null);etat=null;message(L.disparueT,L.disparueP,L.autre,'autre');return}
  if(r.e){if(!panne){panne=true;montrer()}}
  else{
   var f=r.f&&C.fiche(r.f),etait=panne;panne=false;
   if(f){etat={c:c,v:r.v,cur:C.rang(f,r.cur)>=0?r.cur:'',f:f};frais=true;garde('fiche.'+c,JSON.stringify(etat));peindre()}
   else if(etait)montrer();
  }
  if(!document.hidden)minuteur=setTimeout(suivre,panne?8000:proche()?12000:30000);
 });
}
function ouvrir(){
 var brut=location.hash.slice(1),c,vu=null,f;try{brut=decodeURIComponent(brut)}catch(e){}c=brut.toUpperCase();
 clearTimeout(minuteur);etat=null;frais=false;panne=false;
 if(!brut){entree();return}
 if(!C.code(c)){entree(L.incomplet);return}
 code=c;
 try{vu=JSON.parse(garde('fiche.'+c))}catch(e){}
 f=vu&&C.fiche(vu.f);
 if(f)etat={c:c,v:+vu.v||0,cur:C.rang(f,vu.cur)>=0?vu.cur:'',f:f};
 montrer();suivre();
}
function copier(t){
 function fait(){avis(L.copie)}
 function ancien(){var z=document.createElement('textarea');z.value=t;z.setAttribute('readonly','');z.className='pg-cache';document.body.appendChild(z);z.select();try{document.execCommand('copy');fait()}catch(e){}document.body.removeChild(z)}
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(fait,ancien);else ancien();
}
var GESTES={
 partager:function(){
  var t=C.invitation(etat.f,adresse(code),C.direQuand(etat.f,Date.now(),L.langue,L),L);
  if(navigator.share)navigator.share({title:etat.f.t,text:t}).catch(function(){});else copier(adresse(code));
 },
 agenda:function(){
  var t=C.agenda(etat.f,code,adresse(code),Date.now()),a=document.createElement('a');if(!t)return;
  a.href=window.URL&&URL.createObjectURL?URL.createObjectURL(new Blob([t],{type:'text/calendar'})):'data:text/calendar;charset=utf-8,'+encodeURIComponent(t);
  a.download='seance.ics';a.className='pg-cache';document.body.appendChild(a);a.click();document.body.removeChild(a);
 },
 reessayer:function(){panne=false;montrer();suivre()},
 autre:function(){if(location.hash)location.hash='';else entree()}
};
document.addEventListener('click',function(e){
 var b=e.target.closest('[data-sn],[data-l]');if(!b)return;
 if(b.getAttribute('data-l')){garde('lang',b.getAttribute('data-l'));parler(b.getAttribute('data-l'));if(code)montrer();else entree();return}
 if(GESTES[b.getAttribute('data-sn')]&&(etat||!/partager|agenda/.test(b.getAttribute('data-sn'))))GESTES[b.getAttribute('data-sn')]();
});
document.addEventListener('submit',function(e){
 e.preventDefault();var c=C.extraire(e.target.c.value);
 if(!c){avis(L.forme);return}
 if(location.hash.slice(1)===c)ouvrir();else location.hash=c;
});
window.addEventListener('hashchange',ouvrir);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&code)suivre()});
window.addEventListener('online',function(){if(code)suivre()});
parler(langue());ouvrir();
/* Après une première visite, la page se rouvre même sans réseau. */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
})();
