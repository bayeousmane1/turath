const Oeuvres=((inscrire)=>{
'use strict';
const C=OeuvresCoeur,T=OeuvresTexte,M=OeuvresMagasin,S=PatrimoineScenes,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES);
const L=OeuvresLecteur(C,M,actualiser),audio=L.audio;
let x,t,filtre='',genre='',choix='',catalogue=[],suivi=true,atelier,compteur=0,projet={},images=new Map(),index=0;
const maj=s=>s?s[0].toUpperCase()+s.slice(1):'';
const page=()=>'<section id="oe-page" class="t-page oe-zone"></section>';
const dessins={
 chercher:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 stock:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 avant:'M5 5v14 M19 5 8 12l11 7z',apres:'M19 5v14M5 5l11 7-11 7z',
 jouer:'M7 4l12 8-12 8z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 boucle:'M3 11V9a3 3 0 0 1 3-3h14m-4-4 4 4-4 4m5 3v2a3 3 0 0 1-3 3H4m4-4-4 4 4 4',
 fermer:'M5 5l14 14M19 5 5 19',garde:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
 options:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',
 son:'M3 10v4m3-8v12m3-15v18m3-14v10m3-12v14m3-11v8m3-6v4',
 retour:'M15 5l-7 7 7 7',plus:'M4 12h16M12 4v16',valide:'M4 12l5 5L20 6',
 suite:'M9 5l7 7-7 7',outil:'M4 12h.2M12 12h.2M20 12h.2'
};
function signe(n,size=20){
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['jouer','pause','avant','apres'].includes(n)?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${n==='outil'?3.5:1.75}"><path d="${dessins[n]}"/></svg>`
}
const bouton=(op,txt,label=txt)=>{
 const cle=op.split(':')[0],dessin=({chercher:'chercher',stock:txt==='⇩'?'stock':'valide',garde:'garde',avant:'avant',apres:'apres',boucle:'boucle',jouer:audio.paused?'jouer':'pause',fermer:'fermer',lire:'jouer',menu:'outil',options:'options',plus:'outil'})[cle];
 const titre=op==='jouer'?(audio.paused?'Écouter':'Pause'):label;
 const texte=!dessin?txt:cle==='lire'&&txt.length>2?'Écouter et lire':cle==='options'?txt:cle==='stock'&&txt.length>1?'Hors connexion':'';
 return `<button type="button" data-oe="${e(op)}" aria-label="${e(titre)}">${dessin?signe(dessin):''}${e(texte)}</button>`
};
const lien=(id,txt)=>`<a href="#oeuvres${id?'/'+e(id):''}">${e(txt)}</a>`;
const fois=n=>String(n).replace('.',',')+'×',temps=n=>{const s=Math.floor(n/1000),h=Math.floor(s/3600),d=x=>String(x).padStart(2,'0');return (h?h+':'+d(Math.floor(s/60)%60):Math.floor(s/60))+':'+d(s%60)};
const ACCOMPAGNE=['oeuvres','livres','patrimoine','home','carnet','trouver','parametres'];
const pied=()=>$('#oe-mini')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'oe-mini',className:'oe-zone'}));
/* On ajoute des œuvres, ou l'on en corrige le texte : on y écoute d'autres voix, et le bas de l'écran est pris. */
const enTravail=()=>{const {p,suite}=ecran();return p==='oeuvres'&&(suite[0]==='ajouter'||suite[1]==='texte')};
function mini(){
 const d=L.courant(),m=pied();
 /* Le petit lecteur accompagne à l'accueil et dans l'espace Livres. Ailleurs (micro, wird, Coran), le son se tait. */
 if(d&&(!ACCOMPAGNE.includes(ecran().p)||enTravail())){if(!audio.paused)audio.pause();m.replaceChildren();return}
 if(!d||d===x){m.replaceChildren();return}
 m.innerHTML=`<a href="#oeuvres/${e(d.f.id)}">${signe('son',26)}<span>${e(d.f.titre)}</span><small>Vers ${d.place+1}</small></a>${bouton('jouer','▶')}${bouton('fermer','×','Fermer')}`
}
function signal(){
 mini();document.querySelectorAll('#oe-page [data-oe="jouer"]').forEach(b=>{b.innerHTML=signe(audio.paused?'jouer':'pause',24);b.setAttribute('aria-label',audio.paused?'Écouter':'Pause')})
}
for(const ev of ['play','pause'])audio.addEventListener(ev,signal);
audio.addEventListener('timeupdate',()=>{
 position();
 if(atelier)atelier.surveiller()
});
function actualiser(d,r){
 if(d!==x){
 const vers=$('#oe-mini small');if(vers)vers.textContent='Vers '+(d.place+1);return
 }
 if(atelier)return;
 const i=r?.[1]??(t?.reperes.length?-1:x.place);
 const ancien=$('.oe-actif'),v=$('#oe-v'+i);$('.oe-or')?.classList.remove('oe-or');
 if(ancien!==v){ancien?.classList.remove('oe-actif');ancien?.querySelector('.pt-coins')?.remove()}
 if(!v)return;
 if(ancien!==v){v.classList.add('oe-actif');v.insertAdjacentHTML('afterbegin',S.coins)}
 if(r?.[2])v.querySelectorAll('b')[r[2]-1]?.classList.add('oe-or');
 if(suivi&&ancien!==v)centrer()
}
function centrer(){
 requestAnimationFrame(()=>{
 const v=$('#oe-vers .oe-actif');if(!v||!suivi)return;
 const haut=$('.oe-fixe').getBoundingClientRect().bottom,bas=$('.oe-barre')?.getBoundingClientRect().top||innerHeight-72;
 const rect=v.getBoundingClientRect(),delta=rect.top-haut-Math.max(0,(bas-haut-rect.height)/2);
 window.scrollBy({top:delta,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 })
}
function suivre(ok){suivi=ok;const b=$('#oe-retour');if(b)b.hidden=ok;if(ok)centrer()}
for(const ev of ['wheel','touchmove','keydown'])addEventListener(ev,a=>{
 if(ev==='keydown'&&!['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].includes(a.key))return;
 if($('#oe-vers')&&L.courant()===x&&!a.target.closest?.('.oe-barre,dialog'))suivre(false)
},{passive:true});
/* Une seule feuille pour toute la rubrique : le bouton Retour la referme, et un contenu en remplace un autre sans la fermer. */
const boite=Object.assign(document.createElement('dialog'),{id:'oe-dialog',className:'oe-zone',tabIndex:-1}),pas=pasDeFeuille('oeuvres',boite);
let prise=false,sujet='';
/* Ce qu'on écrit dans une feuille sans le valider attend qu'on la rouvre : {son sujet : [[champ, texte]]}. */
const laisses=new Map(),ecrits=()=>[...boite.querySelectorAll('input:not([type=file]),textarea')].filter(c=>c.id&&c.value!==c.defaultValue);
function laisser(){
 const l=sujet?ecrits().map(c=>[c.id,c.value]):[];if(l.length)laisses.set(sujet,l);else laisses.delete(sujet);
 sujet='';return l.length
}
boite.addEventListener('close',()=>{
 if(boite.open)return;
 if(laisser())notice('Ce n’est pas encore validé\u00a0: rouvre cette feuille, tu y retrouveras ce que tu as écrit.');
 prise=false;boite.remove();boite.replaceChildren();ajout.fermee();pas.rendre()
});
/* cle : ce que l'on y corrige, si ce qu'on y écrit doit être retrouvé. */
function dialogue(html,cle=''){
 laisser();boite.innerHTML=html+bouton('fin','Fermer');boite.setAttribute('aria-label',boite.querySelector('h2,label').firstChild.textContent);
 if(!boite.open){document.body.append(boite);boite.showModal()}
 if(!prise){prise=true;pas.prendre()}
 sujet=cle;
 for(const [id,s] of laisses.get(cle)||[]){const c=$('#'+id),pli=c.closest('details');c.value=s;if(pli)pli.open=true}
 if(cle&&ecrits().length)boite.querySelector('h2').insertAdjacentHTML('afterend',`<p class="oe-remarque oe-ote"><span>Pas encore validé.</span>${bouton('effacer','L’effacer')}</p>`);
 boite.scrollTop=0;(boite.querySelector('[autofocus]')||boite).focus();return boite
}
/* Ce qui vient d'apparaître sous le doigt attend un instant avant de répondre : un second toucher, parti trop vite, ne décide de rien. */
const neuf=z=>{z.classList.add('oe-neuf');clearTimeout(z.neuf);z.neuf=setTimeout(()=>z.classList.remove('oe-neuf'),600)};
/* Rend la main une fois le pas d'historique rendu : la feuille d'une autre rubrique peut alors s'ouvrir, sans que ce retour la referme. */
const fermer=()=>new Promise(ok=>{boite.open&&history.state?.oeuvres?addEventListener('popstate',ok,{once:true}):ok();boite.close()});
/* C'est fait : la feuille se ferme, et rien n'y attend plus. */
const clore=()=>{if(boite.open)laisses.delete(sujet);sujet='';return fermer()};
/* Sous une feuille ouverte, l'avis de la page ne se verrait pas : il s'écrit dedans. */
function dire(m){
 if(!boite.open)return notice(m);
 boite.querySelector('.oe-alerte')?.remove();boite.querySelector('[data-oe=fin]').insertAdjacentHTML('beforebegin',`<p class="oe-alerte" role="alert">${e(m)}</p>`);
 boite.querySelector('.oe-alerte').scrollIntoView({block:'nearest'})
}
const erreur=err=>dire(err instanceof SyntaxError?'Impossible de lire ce fichier.':maj(err.message)||'Cette action a échoué.');
const nom=f=>P.par(f.maitre)?.nom||f.maitre;
const connus=P.maitres.flatMap(m=>m.oeuvres.map((o,i)=>({f:{...o,id:'notice-'+m.id+'-'+i,maitre:m.id,pistes:[]}})));
function associe(a,b){return a.maitre===b.maitre&&C.plier(a.titre)===C.plier(b.titre)}
async function tous(){
 const l=(await M.liste()).sort((a,b)=>b.ouvert-a.ouvert);
 return [...l,...connus.filter(o=>!l.some(d=>associe(d.f,o.f)))]
}
const piste=d=>d.f.pistes.find(p=>p.id===d.voix)||d.f.pistes[0];
function image(m){
 if(!images.has(m.id))images.set(m.id,URL.createObjectURL(new Blob([S.scene(m.scene)],{type:'image/svg+xml'})));
 return images.get(m.id)
}
const etoile=`<svg class="oe-etoile" aria-hidden="true" viewBox="0 0 44 44"><path d="M22 1l6 6h9v9l6 6-6 6v9h-9l-6 6-6-6H7v-9l-6-6 6-6V7h9Z" fill="#074530" stroke="#d7ae5d" stroke-width="2"/><path d="M12 22h1m2-4v8m3-11v14m4-17v20m4-16v12m3-9v6m3-3h1" fill="none" stroke="#f1cc7d" stroke-width="1.5" stroke-linecap="round"/></svg>`;
/* La clé de l'atelier est sur cet appareil : on peut y publier pour tous. */
const publie=()=>present('atelier')&&Atelier.pret();
function accueil(){
 const m=P.par(filtre),l=catalogue.filter(d=>(!m||d.f.maitre===filtre)&&(!genre||genre===d.f.genre)&&(!choix||(choix==='son'?d.f.pistes.length:d.local)));
 const d=l.find(o=>o.ouvert),p=d&&piste(d),pct=p?Math.round(100*(d.positions[p.id]||0)/p.duree):0;
 $('#oe-page').innerHTML=`<header class="oe-entete">${S.rosace(32)}<h1>Khassaïdes &amp; Œuvres</h1>${bouton('chercher','⌕','Rechercher') }${bouton('stock','⇩','Hors connexion')}</header>
 ${Livres.onglets('oeuvres')}
 <div class="oe-maitres" aria-label="Filtrer par maître">${P.maitres.map(a=>`<button data-oe="filtre:${e(a.id)}" aria-pressed="${a===m}"><img alt="" src="${e(image(a))}"><span>${e(a.nom)}</span></button>`).join('')}</div>
 ${m&&present('patrimoine')?`<a href="#patrimoine/${e(m.id)}">Découvrir sa vie</a>`:''}
 ${ajout.attente()}${publie()?`<a class="oe-reprise" href="#atelier">${signe('son')}<span><strong>L’atelier</strong><small>${e(Atelier.attend()||'Publier pour tous')}</small></span>${signe('suite',16)}</a>`:''}<div class="oe-carte">${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div>
 ${d?`<small class="oe-ruban">${e([P.par(d.f.maitre)?.voie,nom(d.f)].filter(Boolean).join(' · '))}</small><h2>${e(d.f.titre)}</h2>${p?`<progress aria-label="Progression" value="${pct}" max="100"></progress>`:''}<p>${p?pct+' % écouté · ':''}Vers ${d.place+1} sur ${d.f.vers.length}</p><div class="oe-reprendre">${d.local?bouton('lire:'+d.f.id,'Écouter et lire'):lien(d.f.id,'Reprendre la lecture')}${d.local?`<small>${signe('valide',14)} Hors connexion</small>`:''}</div>`:
 `<small class="oe-ruban">Première lecture</small><h2>Ta bibliothèque</h2><p>Ajoute un texte, puis une voix pour suivre le poème vers par vers.</p><a href="#oeuvres/ajouter">${signe('plus',17)} Ajouter une œuvre</a>`}</div>
 <header class="oe-liste"><strong>${filtre?e(m.nom):'Toutes les œuvres'}</strong>${bouton('options',genre||choix?'Filtres actifs':'Filtrer') }${d?lien('ajouter','＋ Ajouter'):''}</header>
 ${l.map(({f,local,voix})=>{
 const t=piste({f,voix});return `<div class="oe-ligne">${etoile}<a href="#oeuvres/${e(f.id)}"><strong>${e(f.titre)}</strong><small>${e(t?(t.reperes.length?'Son calé':'Son à caler')+' · '+temps(t.duree)+' · '+t.nom+(local?'':' · Son absent'):f.vers?'Texte seul':'Texte à ajouter')} · ${e(nom(f))}</small></a>${local?bouton('lire:'+f.id,'▶','Écouter '+f.titre):signe('suite',16)}</div>`
 }).join('')||'<p>Aucune œuvre pour ce filtre.</p>'}
 ${present('atelier')&&!publie()?`<p class="oe-atelier-lien">${discreetLink('atelier','L’atelier : publier pour tous')}</p>`:''}`;
 $('#oe-page [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})
}
const genres={poeme:'Poème',wird:'Wird',traite:'Traité'};
const options=(l,v)=>Object.entries(l).map(([k,s])=>`<option value="${e(k)}" ${k===v?'selected':''}>${e(s)}</option>`).join('');
const val=id=>$('#oe-'+id).value.trim();

function barre(){
 const vitesses=atelier?[.75,1,1.25,1.5]:[.75,1,1.25];
 if(!vitesses.includes(audio.playbackRate))audio.playbackRate=1;
 return `<section class="oe-barre" aria-label="Lecture">
 ${bouton('retour','Revenir au vers écouté').replace('<button','<button hidden id="oe-retour"')}
 <div class="oe-chronologie"><small id="oe-minute">${temps(L.ms())}</small><div class="oe-piste"><div id="oe-onde"></div><input type="range" min="0" max="${t.duree}" value="${L.ms()}" id="oe-temps" aria-label="Position"></div><small>${temps(t.duree)}</small></div>
 <div class="oe-commandes">${atelier?bouton('cal-recul','−5 s','Reculer de cinq secondes'):bouton('boucle','↻','Répéter') }${bouton('avant','◀','Vers précédent') }${bouton('jouer','▶') }${bouton('apres','▶','Vers suivant')}<label class="oe-vite"><b>${fois(audio.playbackRate)}</b><select id="oe-vitesse" aria-label="Vitesse">${options(Object.fromEntries(vitesses.map(n=>[n,fois(n)])),String(audio.playbackRate))}</select></label></div></section>`
}
function onde(){
 const zone=$('#oe-onde');
 if(!zone||!t?.onde)return;
 const niveaux=Array.from(atob(t.onde),v=>v.charCodeAt(0)),max=Math.max(1,...niveaux);
 zone.innerHTML=niveaux.map(()=>'<i></i>').join('');
 niveaux.forEach((v,i)=>zone.children[i].style.height=(7+v/max*92)+'%')
}
function position(){
 const r=$('#oe-temps');if(!r||!t)return;
 r.value=L.ms();const label=temps(L.ms());
 if($('#oe-minute').textContent!==label)$('#oe-minute').textContent=label;
 r.setAttribute('aria-valuetext',label);r.parentElement.style.setProperty('--oe-avance',100*L.ms()/t.duree+'%');
 const b=$('.oe-commandes [data-oe="boucle"]'),boucle=L.boucle();
 if(b){
 const n=boucle?(boucle.reste===Infinity?'∞':'×'+boucle.reste):'';
 if(b.dataset.reste!==n){b.dataset.reste=n;b.setAttribute('aria-pressed',String(!!n));b.innerHTML=signe('boucle',18)+e(n)}
 }
}
function brancher(){
 $('#oe-temps').oninput=ev=>{L.stop();L.aller(+ev.target.value);position()};
 $('#oe-vitesse').onchange=ev=>{audio.preservesPitch=true;audio.playbackRate=+ev.target.value;ev.target.previousElementSibling.textContent=fois(+ev.target.value)};
 onde();position();signal()
}
function carte(v,i){
 const ar=/\p{Script=Arabic}/u.test(v[0]);
 const titre=`<b>${e(v[0])}</b>${v[1]?`<b>${e(v[1])}</b>`:''}`;
 const texte=atelier?`<div class="oe-texte" dir="auto">${titre}</div>`:`<button class="oe-texte" data-oe="vers:${i}" dir="auto">${titre}</button>`;
 return `<article class="oe-vers" id="oe-v${i}"${ar?' lang="ar"':''}><header lang="fr"><small>Vers ${i+1}</small>${atelier?'':bouton('menu:'+i,'…','Options du vers '+(i+1))}</header>
 ${texte}
 ${v[2]?`<i lang="fr">${e(v[2])}</i>`:''}${v[3]?`<p lang="fr">${e(v[3])}</p>`:''}${v[4]?`<p lang="wo">${e(v[4])}</p>`:''}</article>`
}
function lecture(){
 const f=x.f,local=L.courant()===x;
 const parties=new Map(f.parties);
 $('#oe-page').innerHTML=`<div class="oe-fixe"><header class="oe-entete"><a href="#oeuvres" aria-label="Retour aux œuvres">${signe('retour')}</a><div><h1>${e(f.titre)}</h1><small>${e([nom(f),P.par(f.maitre)?.voie].filter(Boolean).join(' · '))}</small></div>${bouton('garde','☆','Garder') }${bouton('taille','Aa','Taille du texte')}</header>
 <div class="oe-outils">${t?`<select id="oe-voix" aria-label="Voix">${options(Object.fromEntries(f.pistes.map(p=>[p.id,p.nom])),t.id)}</select>`:bouton('joindre','＋ Son','Joindre un son')}
 ${f.vers.some(v=>v[3]||v[4])?bouton('tr','Traduction'):''}${f.vers.some(v=>v[2])?bouton('ph','Phonétique'):''}
 ${local?(!t.reperes.length?lien(f.id+'/caler','Caler').replace('<a','<a aria-label="Caler le son"'):bouton('stock','Hors connexion ✓')):t?bouton('joindre','Rattacher le son'):''}${aRelire(x)?lien(f.id+'/texte','À relire'):''}${bouton('plus','…','Détails et outils de l’œuvre')}</div></div>
 <div id="oe-vers">${f.vers.map((v,i)=>(parties.has(i)?`<h2>${e(parties.get(i))}</h2>`:'')+carte(v,i)).join('')}</div>${local?barre():''}`;
 $('#oe-page [data-oe="garde"]').setAttribute('aria-pressed',!!x.garde);
 if(t)$('#oe-voix').onchange=async ev=>{x.voix=ev.target.value;await M.sauver(x);route()};
 if(local)brancher();
 const ligne=$('#oe-vers');
 for(const k of ['tr','ph']){
 const visible=localStorage.getItem('oe-'+k)!=='0';
 ligne.classList.toggle('oe-sans-'+k,!visible);
 $('#oe-page [data-oe="'+k+'"]')?.setAttribute('aria-pressed',visible)
 }
 ligne.style.fontSize=(Number(localStorage.getItem('oe-taille'))||24)+'px';
 let appui;
 ligne.onpointerdown=ev=>{const b=ev.target.closest('[data-oe^="vers:"]');if(b)appui=setTimeout(()=>menu(+b.dataset.oe.split(':')[1]),600)};
 ligne.onpointermove=ligne.onpointerup=ligne.onpointercancel=()=>clearTimeout(appui);
 actualiser(x,local?t.reperes[C.trouver(t.reperes,L.ms())]:[0,x.place,0]);
 if(!x.place&&audio.paused)scrollTo(0,0)
}
function menu(i){
 index=i;dialogue(`<h2>Vers ${i+1}</h2>${bouton('favori',x.favoris.includes(i)?'Ne plus garder':'Garder') }${bouton('corriger','Corriger ce vers') }${bouton('copier','Copier') }${bouton('envoyer','Envoyer') }${L.courant()===x?bouton('ici','Répéter à partir d’ici'):''}<label>Note<textarea maxlength="5000" id="oe-note">${e(x.notes[i])}</textarea></label>${bouton('note','Enregistrer la note')}`,['note',x.f.id,i].join('\n'))
}
function choisir(i){
 if(!C.entier(i,0,x.f.vers.length-1))return;
 x.place=i;if(L.courant()===x)L.viser(i);
 actualiser(x,t?.reperes.find(r=>r[1]===i&&r[0]===L.ms())||[0,i,0]);suivre(true);return M.sauver(x)
}
/* Le format se lit dans les premiers octets : le nom que donne l'appareil varie, ou manque. '' : ce n'est pas un son. */
async function sorte(b){
 const o=new Uint8Array(await b.slice(0,12).arrayBuffer()),m=String.fromCharCode(...o);
 return m.slice(4,8)==='ftyp'?/^(?:hei|hev|mif|msf|avi)/.test(m.slice(8))?'':'audio/mp4':m.startsWith('OggS')?'audio/ogg':/^RIFF.{4}WAVE/s.test(m)?'audio/wav':m.startsWith('fLaC')?'audio/flac':m.startsWith('\x1a\x45\xdf\xa3')?'audio/webm'
 :o[0]===255&&(o[1]&246)===240?'audio/aac':m.startsWith('ID3')||o[0]===255&&(o[1]&224)===224&&o[1]!==254?'audio/mpeg':''
}
/* Sa durée, lue dans le fichier, ou demandée au lecteur : un enregistrement fait dans un navigateur ne la dit qu'une fois parcouru jusqu'au bout. */
async function duree(b){
 const lue=await OeuvresDuree.lire(b,await sorte(b));if(lue)return lue;
 const a=new Audio(),url=URL.createObjectURL(b),non=Error('Ce son est illisible. Donne-le en MP3, M4A, OGG ou WAV.');let delai;
 try{
 await new Promise((ok,ko)=>{
 a.onerror=()=>ko(non);delai=setTimeout(()=>ko(non),20000);
 a.onloadedmetadata=()=>{if(a.duration!==Infinity)return ok();a.ondurationchange=()=>{if(a.duration!==Infinity)ok()};a.currentTime=1e7};a.src=url
 });
 const ms=Math.round(a.duration*1000);if(!(ms>0))throw non;return ms
 }finally{clearTimeout(delai);a.onerror=null;a.removeAttribute('src');URL.revokeObjectURL(url)}
}
/* La piste d'un enregistrement. Des sous-titres lui donnent un premier calage : leurs temps, à vérifier à l'oreille. */
const faire=async({b,ms,sha},nom,instants)=>({id:crypto.randomUUID(),nom:instants?nom+' · à vérifier':nom,sha256:sha||await C.sha(b),duree:ms,octets:b.size,type:await sorte(b)||'audio/mpeg',reperes:instants?T.reperes(instants,ms):[]});
/* Une œuvre reçue : elle entre dans la bibliothèque, ou ses voix rejoignent celle qui y est déjà. Rend {id, quoi : neuve ; voix, si celle d'ici y gagne ; la, si elle avait déjà tout, differe : son texte n'est pas celui d'ici, qui reste}. */
async function recevoir(b){
 const {f,sons}=await OeuvresZip.lire(b,C);liberer(f.id);  // l'exemplaire tenu par le lecteur effacerait ce qui vient d'arriver
 const ici=await M.fiche(f.id),d=M.reunir(ici,M.neuf(f),true),neuve=d.f.pistes.find(p=>!ici?.f.pistes.some(q=>q.id===p.id));
 if(neuve)d.voix=neuve.id;  // on ouvre la voix qui vient d'arriver : c'est elle qu'il faut vérifier
 await M.poser(d,sons.filter(([p])=>d.f.pistes.some(q=>q.sha256===p.sha256)));
 return {id:f.id,quoi:!ici?'neuve':JSON.stringify(ici.f.pistes)===JSON.stringify(d.f.pistes)?'la':'voix',differe:!!ici&&!C.memes(ici.f.vers,f.vers)}
}
const liberer=id=>{if(L.courant()?.f.id===id)L.fermer()};
/* L'appareil a changé pendant qu'on regardait ailleurs : l'écran qui le montrait se redessine, là où l'on en est. id : une œuvre ; sinon l'accueil. */
async function revoir(id=''){
 const {p,suite}=ecran(),y=scrollY;if(p!=='oeuvres'||(suite[0]||'')!==id||['texte','caler'].includes(suite[1]))return;
 if(boite.open)return boite.addEventListener('close',()=>revoir(id).catch(erreur),{once:true});      // pas sous une feuille ouverte
 await ouvrirPage(p,id);scrollTo(0,y)
}
/* Change l'œuvre ouverte, et la garde. Si l'appareil refuse, elle redevient ce qu'elle était. */
async function changer(d,plus){
 const avant=Object.fromEntries(Object.keys(plus).map(k=>[k,d[k]]));
 try{await M.sauver(Object.assign(d,plus))}catch(err){Object.assign(d,avant);throw err}
}
/* Un réglage de confort : l'appareil est peut-être plein, et rien ne s'arrête pour cela. */
const retiens=(k,v)=>{try{localStorage.setItem('oe-'+k,v)}catch{}};
function repetition(i){
 index=i;dialogue(`<h2>Répéter</h2><label>Du vers<input id="oe-a" type="number" min="1" value="${i+1}"></label><label>Au vers<input id="oe-b" type="number" min="1" value="${i+1}"></label>${[3,5,Infinity].map(n=>bouton('fois:'+n,n===Infinity?'Sans fin':'× '+n)).join('')}${bouton('suite','Arrêter la répétition')}`)
}
async function action(b){
 const [op,k]=b.dataset.oe.split(':'),i=+k,fin=fermer;
 if(atelier&&op.startsWith('cal-'))return atelier.action(op,i);
 const geste=ajout.geste(op);if(geste)return geste(k,b);
 switch(op){
 case 'fin':return fin();
 case 'effacer':for(const c of ecrits()){c.value=c.defaultValue;c.dispatchEvent(new Event('input'))}b.parentElement.remove();return boite.focus();
 case 'filtre':filtre=filtre===k?'':k;return accueil();
 case 'options':return dialogue(`<h2>Filtrer</h2><label>Genre<select id="oe-g">${options({'':'Tous',...Object.fromEntries([...new Set(catalogue.map(d=>d.f.genre))].map(g=>[g,genres[g]||g]))},genre)}</select></label><label>Disponibilité<select id="oe-c">${options({'':'Toutes',son:'Avec le son',local:'Sur l’appareil'},choix)}</select></label>${bouton('appliquer','Appliquer')}`);
 case 'appliquer':genre=val('g');choix=val('c');fin();return accueil();
 case 'chercher':dialogue('<label>Recherche<input id="oe-q" autofocus></label><div id="oe-resultat"></div>');$('#oe-q').oninput=async()=>{$('#oe-resultat').innerHTML=(await cherche(val('q'))).flatMap(g=>g[1]).join('')};return;
 case 'stock':{
 const l=await M.agir('sons','getAllKeys'),d=await M.liste();
 return dialogue('<h2>Hors connexion</h2>'+ (l.map(h=>{const p=d.flatMap(o=>o.f.pistes).find(v=>v.sha256===h);return p?`<p>${e(p.nom)} · ${(p.octets/1e6).toFixed(2)} Mo ${bouton('oter:'+h,'Enlever')}</p>`:''}).join('')||'Aucun son.'))}
 case 'oter':if(L.piste()?.sha256===k)L.fermer();await M.agir('sons','delete',k);fin();return route();
 case 'lire':lectureDemandee=k;location.hash='oeuvres/'+k;return;
 case 'joindre':return ajout.joindre(x);
 case 'corriger':return corriger(index);
 case 'export':return dialogue(`<h2>Envoyer cette œuvre</h2>${[['sans','Sans le son','Pour un autre appareil : ses vers, ses titres et les repères de ses voix.'],...surAndroid()?[]:[['avec','Avec le son','La même chose, avec les enregistrements.']],['fiche','Sa fiche (texte)','Pour la relire ou la compléter dans Word. Elle dit aussi son recueil, et d’où viennent ses voix.']].map(([op,t,s])=>`<button type="button" class="oe-rang" data-oe="${op}"><strong>${t}</strong><small>${s}</small></button>`).join('')}`);
 case 'sans':fin();return download(fichier(x.f)+'.json',JSON.stringify(x.f));
 case 'avec':fin();return download(fichier(x.f)+'.zip',await OeuvresZip.ecrire(x.f,M),'application/zip');
 case 'fiche':{
 const nomF=fichier(x.f)+'.txt',texte=OeuvresFiche.ecrire({champs:{...OeuvresPanier.champs(x),maitre:nom(x.f),genre:genres[x.f.genre]},voix:OeuvresPanier.toutes(x),vers:x.f.vers,parties:x.f.parties});
 fin();return surAndroid()?download(nomF,JSON.stringify({schema:'turath-fiche-1',nom:nomF,texte})):download(nomF,texte,'text/plain')
 }
 case 'supprimer':{
 const id=x.f.id;
 if(k!=='oui'){
 dialogue(`<h2>Supprimer « ${e(x.f.titre)} » ?</h2><p>Son texte, ses voix et tes notes quittent cet appareil.</p>${publie()&&x.publie?`<p class="oe-alerte">Elle reste en ligne chez tout le monde. Si tu veux l’enlever aussi, <a href="#atelier/${e(id)}">retire-la d’abord de la publication</a>.</p>`:''}${bouton('supprimer:oui','Supprimer de cet appareil')}`);return neuf(boite)
 }
 liberer(id);await M.agir('textes','delete',id);await M.menage(x.f.pistes.map(p=>p.sha256));if(publie())Atelier.renoncer(id).catch(()=>{});      // l’envoi en cours s’arrête de son côté
 fin();x=t=null;mini();notice('Œuvre supprimée de cet appareil.');location.hash='oeuvres';return
 }
 case 'jouer':return audio.paused?L.jouer():audio.pause();
 case 'fermer':L.fermer();return mini();
 case 'vers':return choisir(i);
 case 'avant':return choisir(x.place-1);
 case 'apres':return choisir(x.place+1);
 case 'menu':return menu(i);
 case 'plus':return dialogue(`<h2>${e(x.f.titre)}</h2><p>Ajouté par toi · ${e(x.f.source.texte)}</p>${publie()?`<a href="#atelier/${e(x.f.id)}">${x.publie?'En ligne : mettre à jour, ou retirer':'Publier pour tous'}</a>`:''}${present('apprendre')?`<a href="#apprendre/livre/oe_${e(x.f.id)}">Apprendre ce texte</a>`:''}${lien(x.f.id+'/texte','Corriger le texte')}${bouton('joindre','Joindre une voix')}${L.courant()===x?lien(x.f.id+'/caler','Caler le son'):''}${bouton('export','Envoyer cette œuvre')}${bouton('supprimer','Supprimer cette œuvre')}`);
 case 'garde':await changer(x,{garde:!x.garde});return b.setAttribute('aria-pressed',x.garde);
 case 'favori':await changer(x,{favoris:x.favoris.includes(index)?x.favoris.filter(n=>n!==index):[...x.favoris,index]});return fin();
 case 'note':await changer(x,{notes:{...x.notes,[index]:val('note')}});return clore();
 case 'copier':case 'envoyer':{const s=x.f.vers[index].filter(Boolean).join('\n');fin();return op==='copier'?navigator.clipboard.writeText(s):partager(s,x.f.titre)}
 case 'tr':case 'ph':{const actif=!$('#oe-vers').classList.toggle('oe-sans-'+op);b.setAttribute('aria-pressed',actif);retiens(op,actif?'1':'0');centrer();return}
 case 'taille':{const v=$('#oe-vers'),n=parseInt(v.style.fontSize);v.style.fontSize=(n>=36?20:n+4)+'px';retiens('taille',parseInt(v.style.fontSize));centrer();return}
 case 'retour':return suivre(true);
 case 'boucle':return repetition(x.place);
 case 'ici':return repetition(index);
 case 'fois':L.repeter(+val('a')-1,+val('b')-1,i);fin();suivre(true);return L.jouer();
 case 'suite':L.stop();position();return fin()
 }
}
/* Un seul vers, depuis la lecture. La feuille ne se ferme qu'une fois le vers gardé. Un texte retouché est de nouveau à relire. */
function corriger(i){
 const d=x;
 relire.seul(i,{neuf(){const o=OeuvresPanier.reprendre(d);o.champs.maitre=nom(d.f);return o},async seul(o,redit){
 if(redit!==undefined)return fondre(d,o,redit);
 const v=o.vers[i],f=C.memes([v],[d.f.vers[i]])?d.f:{...d.f,statut:'a-relire',vers:d.f.vers.map((w,k)=>k===i?v:w)};
 await changer(d,{f,relire:o.relire.length?o.relire:undefined});ajout.suivre(d,i);clore();
 const c=$('#oe-v'+i);if(d!==x||!c)return route();
 const la=c.classList.contains('oe-actif');c.outerHTML=carte(v,i);if(la)actualiser(d,[0,i,0]);
 if(!aRelire(d))$('.oe-outils a[href$="/texte"]')?.remove()
 }})
}
/* Ce vers n'était qu'une reprise d'un autre, écrite autrement : il n'en reste qu'un, et chaque voix y revient. */
async function fondre(d,o,i){
 const reprise=o.origine.lastIndexOf(o.vers[i]);liberer(d.f.id);
 const r=await OeuvresPanier.composer(o,{ici:d,faire,maitres:P.maitres});r.d.place=i;await M.poser(r.d,r.sons);
 ajout.suivre(r.d,i,reprise);clore();notice(`C’est le vers ${i+1}, redit : il n’est plus compté deux fois.`);return route()
}
const aRelire=d=>(d.relire||[]).some(r=>r[2]!=='ensemble');
/* Revenir à un écran : d'un pas en arrière si l'on en vient, et il retrouve sa place ; sinon il s'ouvre à celle de celui-ci. */
let venu='',la='',rang=0;
const SUITES=[/^#oeuvres\/ajouter\/\d/,/^#oeuvres\/.+\/caler$/];      // d'une œuvre du lot à la suivante, d'une voix écoutée à la suivante : on vient toujours du même endroit
function arriver(){
 const n=history.state?.pas||0;
 if(n>rang){if(!SUITES.some(k=>k.test(la)&&k.test(location.hash)))venu=la}else if(location.hash!==la)venu='';
 rang=Math.max(rang,n);la=location.hash
}
const revenir=cible=>venu==='#'+cible?history.back():location.replace('#'+cible);
const surAndroid=()=>nativeEdition&&!!window.TurathSave;
const relire=OeuvresRelire({signe,bouton,dialogue,clore,dire,val});
const ajout=OeuvresAjout({C,M,T,P,genres,signe,bouton,options,dialogue,clore,dire,erreur,maj,nom,image,val,temps,sorte,duree,faire,recevoir,liberer,revoir,retiens,revenir,relire,neuf});
const fichier=f=>'TURATH-'+(C.plier(f.titre).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'oeuvre');
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-oe]');if(b)action(b).catch(erreur)});
let lectureDemandee;
async function ouvrirPage(p,id){
 const cle=++compteur;
 if(atelier){audio.pause();atelier.fermer();atelier=null}
 boite.close();arriver();ajout.quitter();x=t=null;suivi=true;mini();
 if(p!=='oeuvres')return;
 await ajout.pret(id);if(cle!==compteur)return;
 if(id==='ajouter')return ajout.ouvrir(ecran().suite[1]);
 if(!id){
 ajout.oublier();if(L.courant())L.garder();
 const l=await tous(),sons=await M.agir('sons','getAllKeys');
 if(cle!==compteur)return;
 catalogue=l.map(o=>{const d=L.courant()?.f.id===o.f.id?L.courant():o;return {...d,local:sons.includes(piste(d)?.sha256)}});return accueil()
 }
 const d=L.courant()?.f.id===id?L.courant():await M.fiche(id);
 if(cle!==compteur)return;
 if(!d){
 projet=connus.find(o=>o.f.id===id)?.f||{};ajout.annoncer(projet);return notice_oeuvre()
 }
 x=d;t=piste(d);const v=ecran().suite[1];
 if(v==='texte'){ajout.corriger(d);return viser(ecran().suite[2])}
 x.ouvert=Date.now();M.sauver(x).catch(()=>{});      // appareil plein : l'œuvre s'ouvre quand même
 if(t&&await M.agir('sons','getKey',t.sha256))await L.charger(d,t).catch(erreur);      // un son illisible n'empêche pas de lire
 else if(L.courant())L.fermer();
 if(cle!==compteur)return;
 mini();
 if(v==='caler'&&L.courant()&&OeuvresCaler){
 atelier=OeuvresCaler({C,M,L,x,t,onde,bouton,lien,carte,barre,brancher,temps,erreur,revenir,neuf});
 if(aEcouter===id){aEcouter='';atelier.ouvrir('atelier');atelier.action('cal-oreille').catch(()=>{})}else atelier.ouvrir()      // si l'appareil refuse de jouer seul, « Réécouter » est sous le doigt
 }else{
 lecture();if(v)await choisir(+v-1);
 if(lectureDemandee===id){lectureDemandee=null;await L.jouer()}
 }
}
/* L'atelier mène devant ce qui est à corriger : un champ, ou les voix. */
function viser(quoi){
 const z=quoi&&document.getElementById('oe-'+quoi);if(!z)return;
 const pli=z.closest('details');if(pli)pli.open=true;
 z.scrollIntoView({block:'center'});z.focus({preventScroll:true})
}
function notice_oeuvre(){
 const f=projet,m=P.par(f.maitre),tete=`<header class="oe-entete"><a href="#oeuvres" aria-label="Retour aux œuvres">${signe('retour')}</a><h1>${e(f.titre||'Œuvre introuvable')}</h1></header>`;
 if(!f.titre){$('#oe-page').innerHTML=tete+`<div class="oe-bloc"><p>Cette œuvre n’est plus sur cet appareil. Si tu l’avais sauvegardée, restaure ton fichier depuis les Paramètres.</p>${lien('','Voir toutes les œuvres')}</div>`;return}
 $('#oe-page').innerHTML=tete+`<div class="oe-carte oe-fiche">${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div>
 <small class="oe-ruban">${e([m?.voie,m?.nom].filter(Boolean).join(' · ')||'Œuvre')}</small><h2>${e(f.titre)}</h2>${f.arabe?`<p class="oe-titre-ar" lang="ar" dir="rtl">${e(f.arabe)}</p>`:''}
 <p>${e(f.texte||'')}</p><a href="#oeuvres/ajouter">${signe('plus',17)} Ajouter le texte</a></div>
 <div class="oe-bloc"><h2>Le texte n’est pas fourni</h2><p>TURÂTH présente cette œuvre sans en reproduire le texte. Ajoute ta propre copie, collée, prise dans tes fichiers ou reçue d’un proche, en indiquant d’où elle vient : édition, page ou personne.</p>
 ${m&&present('patrimoine')?`<a href="#patrimoine/${e(m.id)}">${signe('suite',16)} Découvrir la vie de ${e(m.nom)}</a>`:''}</div>`;
 scrollTo(0,0)
}
function mount(p,id){ouvrirPage(p,id).catch(erreur)}
async function cherche(mots){
 const q=C.plier(mots),a=[],b=[];
 if(q)for(const {f} of await tous()){
 if(C.plier([f.titre,f.arabe,nom(f)].join(' ')).includes(q))a.push(utility('oeuvres/'+f.id,'library',f.titre,nom(f)));
 f.vers?.forEach((v,i)=>{if(b.length<20&&C.plier(v.join(' ')).includes(q))b.push(utility('oeuvres/'+f.id+'/'+(i+1),'notes',v[0],f.titre))})
 }return [['Œuvres',a],['Dans les œuvres',b]]
}
async function carnet(){
 const lignes=[];
 for(const d of await M.liste()){
 const lien='oeuvres/'+d.f.id;
 if(d.garde)lignes.push({lien,titre:d.f.titre,sous:nom(d.f),image:'saved'});
 for(const i of new Set([...d.favoris,...Object.keys(d.notes).map(Number)]))if(d.notes[i]||d.favoris.includes(i))lignes.push({lien:lien+'/'+(i+1),titre:d.notes[i]||d.f.vers[i][0],sous:d.f.titre,image:'notes'})
 }return [{titre:'Œuvres',lignes}]
}
async function ouvrir({titre,arabe,auteur,texte}){
 const d=(await tous()).find(({f})=>(!texte||f.vers?.length)&&(titre&&C.plier(f.titre)===C.plier(titre)||arabe&&f.arabe===arabe)&&(!auteur||C.plier(nom(f))===C.plier(auteur)));
 if(d)location.hash='oeuvres/'+d.f.id;return !!d
}
ajouterRubrique();
function ajouterRubrique(){inscrire('oeuvres',{nom:'Khassaïdes et œuvres',onglet:'patrimoine',page,mount,cherche,carnet,garde:{...M.garde,rendre:async d=>{if(L.courant())L.fermer();return M.garde.rendre(d)}}})}
const fiche=async id=>(await tous()).find(d=>d.f.id===id)?.f;
/* L'atelier retouche des œuvres pendant qu'on fait autre chose. Celle que l'on lit ou que l'on écoute attend ; une simple pause ne la retient pas. */
function libre(id){
 if(x?.f.id===id)return false;
 if(L.courant()?.f.id!==id)return true;
 if(!audio.paused)return false;
 L.garder();L.fermer();mini();return true
}
/* Depuis l'atelier, ou après une autre voix, on arrive l'oreille déjà tendue : le premier passage à juger se joue. */
let aEcouter='';
function ecouter(id){aEcouter=id;const h='#oeuvres/'+id+'/caler';if(location.hash===h)route();else if(atelier)location.replace(h);else location.hash=h}
return {libre,liberer,ecouter,neuf,image,signe,poser:ajout.poser,prendre:ajout.prendre,sorte,duree,temps,liste:async()=>(await tous()).map(d=>d.f),fiche,vers:async id=>(await fiche(id))?.vers,ouvrir,maitre:nom}
})(ajouter);
