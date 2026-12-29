/* Séance : la fiche telle que tout le monde la voit, dessinée une seule fois pour l'application et pour la page des invités.
   Rien ici ne touche au réseau ni à l'appareil : on reçoit l'état, on rend du HTML. Les mots viennent d'un jeu de textes (FR ici, d'autres langues sur la page). */
const SeanceVues=(C=>{'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const TRACES={
 horloge:'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
 lieu:'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
 fleche:'M5 12h14M13 6l6 6-6 6',
 retour:'M19 12H5M11 6l-6 6 6 6',
 coche:'M5 12.500l4.500 4.500L19 7.500',
 agenda:'M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM12 12v5M9.500 14.500h5',
 partager:'M12 15V3M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
 k:'M12 6.500C10 5 7.500 4.500 4 5v13c3.500-.500 6 0 8 1.500 2-1.500 4.500-2 8-1.500V5c-3.500-.500-6 0-8 1.500zM12 6.500V19.500',
 d:'M8 4h9a1 1 0 0 1 1 1v12M6 7h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 11h5M8 14h5',
 q:'M12 4v4M12 8c-3 0-6 2-6 5v1h12v-1c0-3-3-5-6-5zM6 14l-2 6M18 14l2 6M12 14v6',
 qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z',
 plus:'M12 5v14M5 12h14',
 crayon:'M4 20l1-4L16.500 4.500a1.500 1.500 0 0 1 2 0l1 1a1.500 1.500 0 0 1 0 2L8 19zM14.500 6.500l3 3',
 copier:'M9 9h10a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM5 15H4.500A1.500 1.500 0 0 1 3 13.500v-9A1.500 1.500 0 0 1 4.500 3h9A1.500 1.500 0 0 1 15 4.500V5',
 haut:'M6 14l6-6 6 6',bas:'M6 10l6 6 6-6',croix:'M6 6l12 12M18 6L6 18',
 oeil:'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
 corbeille:'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10 11v5M14 11v5'
};
const ic=(n,t)=>`<svg class="sn-ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRACES[n]}"/></svg>`;
/* L'étoile à huit branches, en filigrane de l'en-tête : deux carrés croisés et leur cercle. */
const ETOILE='<svg class="sn-etoile" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.200"><rect x="26" y="26" width="68" height="68"/><rect x="26" y="26" width="68" height="68" transform="rotate(45 60 60)"/><circle cx="60" cy="60" r="27"/><circle cx="60" cy="60" r="48"/></g></svg>';

const FR={langue:'fr',seance:'Séance',moment:'En ce moment',ensuite:'Ensuite',deux:' : ',programme:'Programme',ouvrir:'Ouvrir',bientot:'Bientôt',aujourdhui:'Aujourd’hui',fait:'Terminée',cours:'En cours',
 chaque:j=>'Chaque '+j,
 k:['Khatm Kamil','Prendre une part du Coran et la lire','Ouvrir le Khatm Kamil'],
 d:['Dollu','Lire le Dollu ensemble, page après page','Ouvrir le Dollu'],
 q:['Distribution Qaṣâ’id','Choisir la qaṣîda à réciter','Ouvrir la distribution'],
 attente:'Le lien sera ajouté ici dès qu’il sera prêt.',agenda:'Ajouter à mon agenda',partager:'Partager',passer:t=>'Passer à : '+t};

/* La fiche. E : l'état {c,v,cur,f}. o : {mots, maintenant, ouvrir(sorte,code) → adresse, chef} ; avec chef, le numéro de chaque étape devient un bouton. */
function fiche(E,o){
 const f=E.f,m=o.mots,i=C.encours(f,E.cur,o.maintenant),q=C.quand(f,o.maintenant),dit=C.direQuand(f,o.maintenant,m.langue,m),cours=i>=0?f.e[i]:null,apres=i>=0&&i+1<f.e.length?f.e[i+1]:null;
 const brique=(x,grand)=>!x.k?'':x.c?`<a class="${grand?'sn-or':'sn-ouvrir'}" href="${esc(o.ouvrir(x.k,x.c))}">${grand?ic(x.k,20)+'<span>'+esc(m[x.k][2])+'</span>'+ic('fleche',18):esc(m.ouvrir)}</a>`
  :grand?`<p class="sn-patience">${esc(m.attente)}</p>`:`<span class="sn-attente">${esc(m.bientot)}</span>`;
 const etape=(x,n)=>{
  const etat=i<0?'avenir':n<i?'fait':n===i?'cours':'avenir',signe=etat==='fait'?ic('coche',17):String(n+1),meme=x.k&&x.t.trim().toLowerCase()===m[x.k][0].toLowerCase(),sous=[x.h,x.k?m[x.k][meme?1:0]:'',etat==='cours'?m.cours:''].filter(Boolean);
  return `<li class="sn-e sn-${etat}"${etat==='cours'?' aria-current="step"':''}>${o.chef?`<button type="button" class="sn-pt" data-sn="ici" data-id="${x.id}" aria-label="${esc(m.passer(x.t))}"${etat==='cours'?' aria-pressed="true"':''}>${signe}</button>`:`<span class="sn-pt">${signe}</span>`}
   <div class="sn-corps"><b dir="auto">${esc(x.t)}</b>${sous.length?`<small>${esc(sous.join(' · '))}</small>`:''}</div>${brique(x,false)}</li>`};
 return `<article class="sn-fiche"><header class="sn-heros">${ETOILE}<p class="sn-puce">${esc(m.seance)}${f.g?' · <span dir="auto">'+esc(f.g)+'</span>':''}</p><h1 dir="auto">${esc(f.t)}</h1>
  ${dit||f.l?`<ul class="sn-reperes">${dit?`<li>${ic('horloge',18)}<span>${esc(dit)}</span>${q&&q.aujourdhui?`<em>${esc(m.aujourdhui)}</em>`:''}</li>`:''}${f.l?`<li>${ic('lieu',18)}<span dir="auto">${esc(f.l)}</span></li>`:''}</ul>`:''}
  ${f.n?`<p class="sn-mot" dir="auto">${esc(f.n)}</p>`:''}</header>
  ${cours?`<section class="sn-moment"><p class="sn-etiq"><i></i>${esc(m.moment)}</p><h2 dir="auto">${esc(cours.t)}</h2>${cours.k?`<p class="sn-quoi">${esc(m[cours.k][1])}</p>`:''}${brique(cours,true)}${apres?`<p class="sn-suite">${esc(m.ensuite+m.deux)}<span dir="auto">${esc(apres.t)}</span></p>`:''}</section>`:''}
  <section class="sn-prog"><h2>${esc(m.programme)}</h2><ol class="sn-etapes">${f.e.map(etape).join('')}</ol></section></article>`;
}
/* Les deux gestes de tout le monde : l'agenda (s'il y a une date) et le partage. */
const gestes=(E,o)=>`<div class="sn-gestes">${(C.quand(E.f,o.maintenant)||{passe:true}).passe?'':`<button type="button" class="sn-contour" data-sn="agenda">${ic('agenda',19)}<span>${esc(o.mots.agenda)}</span></button>`}<button type="button" class="sn-contour" data-sn="partager">${ic('partager',19)}<span>${esc(o.mots.partager)}</span></button></div>`;
return{esc,ic,ETOILE,FR,fiche,gestes};
})(SeanceCoeur);
if(typeof module!=='undefined')module.exports=SeanceVues;
