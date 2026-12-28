/* TURÂTH : quand l'application ne peut pas s'ouvrir, elle le dit et montre quoi faire, au lieu de rester sur « Ouverture… ».
   Ce fichier passe avant tout le reste et doit être compris des plus vieux moteurs web : ni const, ni fonction fléchée, ni gabarit. */
(function(){
  'use strict';
  /* En dessous de cette version du moteur web, la page ne s'ouvre pas (avant 98) ou s'affiche abîmée : il lui manque des règles de mise en page
     (:has() avant 105, les hauteurs en dvh avant 108). 109 est la plus ancienne version essayée où tout s'affiche bien. Le même nombre que dans MoteurRegles.java. */
  var PLANCHER=109;
  var ua=navigator.userAgent||'',trouve=/Chrom(?:e|ium)\/(\d+)/.exec(ua),chrome=trouve?+trouve[1]:0;
  var android=/Android/.test(ua),dansAppli=location.hostname==='appassets.androidplatform.net';
  var apple=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&'ontouchend' in document);
  function ios(){
    var v=/ OS (\d+)_(\d+)/.exec(ua)||/Version\/(\d+)\.(\d+)/.exec(ua);
    return v?+v[1]+(+v[2])/100:0;
  }
  function attente(){return document.getElementById('ouverture')}
  function ligne(dans,balise,texte){var x=document.createElement(balise);x.appendChild(document.createTextNode(texte));dans.appendChild(x);return x}
  function liste(dans,pas){var l=document.createElement('ol'),i;for(i=0;i<pas.length;i++)ligne(l,'li',pas[i]);dans.appendChild(l)}
  /* Écrit le message à la place de l'écran. « detail » est la raison technique : elle n'est montrée que si le téléphone n'y est pour rien. */
  function annoncer(detail){
    var main=document.getElementById('main'),b,bouton;
    if(!main)return false;
    b=document.createElement('section');b.className='arret';b.setAttribute('role','alert');
    if(chrome&&chrome<PLANCHER&&dansAppli){
      ligne(b,'h2','Une mise à jour gratuite est nécessaire');
      ligne(b,'p','TURÂTH s’affiche grâce à un composant d’Android, «\u00a0Android System WebView\u00a0». Sur ce téléphone, il est trop ancien pour ouvrir l’application.');
      liste(b,['Ouvre le Play Store.','Cherche «\u00a0Android System WebView\u00a0».','Touche «\u00a0Mettre à jour\u00a0».','Rouvre TURÂTH.']);
      ligne(b,'p','Le téléchargement est assez gros : préfère le Wi-Fi.');
    }else if(apple&&ios()&&ios()<16.04){
      ligne(b,'h2','Ton iPhone a besoin d’une mise à jour');
      ligne(b,'p','TURÂTH demande iOS 16.4 ou plus récent. Ouvre Réglages, Général, puis Mise à jour logicielle.');
    }else if(chrome&&chrome<PLANCHER){
      ligne(b,'h2','Ce navigateur est trop ancien');
      ligne(b,'p',android?'TURÂTH demande un navigateur récent. Mets Chrome à jour dans le Play Store, puis rouvre cette page.':'TURÂTH demande un navigateur récent. Mets-le à jour, puis rouvre cette page.');
    }else{
      ligne(b,'h2','TURÂTH n’a pas pu s’ouvrir');
      ligne(b,'p',dansAppli?'Ferme l’application, puis rouvre-la. Rien de ce que tu as enregistré n’est perdu.':'Recharge la page. Rien de ce que tu as enregistré n’est perdu.');
      bouton=ligne(b,'button','Réessayer');bouton.type='button';bouton.className='t-go';
      bouton.addEventListener('click',function(){location.reload()});
      if(detail)ligne(b,'small','Détail pour l’aide : '+String(detail).slice(0,200));
    }
    while(main.firstChild)main.removeChild(main.firstChild);
    main.appendChild(b);
    return true;
  }
  /* Une erreur alors que l'écran d'attente est encore là : le programme n'a pas démarré. S'il démarre quand même ensuite, il remplace ce message. */
  window.addEventListener('error',function(ev){var m=ev&&ev.message;setTimeout(function(){if(attente())annoncer(m)},0)});
  setTimeout(function(){
    var p=attente();
    if(p)p.appendChild(document.createTextNode(' C’est plus long que prévu. Si rien ne vient, ferme TURÂTH puis rouvre-le.'));
  },20000);
  /* La coque s'en sert aussi quand son propre démarrage échoue. */
  window.TurathGarde=annoncer;
})();
