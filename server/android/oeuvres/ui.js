const Oeuvres=((inscrire)=>{
'use strict';
const C=OeuvresCoeur,M=OeuvresMagasin,S=PatrimoineScenes,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES);
const L=OeuvresLecteur(C,M,actualiser),audio=L.audio;
let x,t,filtre='',genre='',choix='',catalogue=[],suivi=true,atelier,compteur=0,projet={},images=new Map(),index=0;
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
const choisirFichier=(id,types,txt,aide)=>`<label class="oe-choix"><input type="file" id="${id}" accept="${types}"><span>${signe('plus',17)} ${e(txt)}</span><small>${e(aide)}</small></label>`;
const lien=(id,txt)=>`<a href="#oeuvres${id?'/'+e(id):''}">${e(txt)}</a>`;
const temps=n=>Math.floor(n/60000)+':'+String(Math.floor(n/1000)%60).padStart(2,'0');
const ACCOMPAGNE=['oeuvres','livres','patrimoine','home','carnet','trouver','parametres'];
const pied=()=>$('#oe-mini')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'oe-mini',className:'oe-zone'}));
function mini(){
 const d=L.courant(),m=pied();
 /* Le petit lecteur accompagne à l'accueil et dans l'espace Livres. Ailleurs (micro, wird, Coran), le son se tait. */
 if(d&&!ACCOMPAGNE.includes(ecran().p)){if(!audio.paused)audio.pause();m.replaceChildren();return}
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
function dialogue(html){
 $('#oe-dialog')?.remove();const d=document.createElement('dialog');d.className='oe-zone';d.id='oe-dialog';
 d.innerHTML=html+bouton('fin','Fermer');document.body.append(d);d.showModal();return d
}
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
function accueil(){
 const m=P.par(filtre),l=catalogue.filter(d=>(!m||d.f.maitre===filtre)&&(!genre||genre===d.f.genre)&&(!choix||(choix==='son'?d.f.pistes.length:d.local)));
 const d=l.find(o=>o.ouvert),p=d&&piste(d),pct=p?Math.round(100*(d.positions[p.id]||0)/p.duree):0;
 $('#oe-page').innerHTML=`<header class="oe-entete">${S.rosace(32)}<h1>Khassaïdes &amp; Œuvres</h1>${bouton('chercher','⌕','Rechercher') }${bouton('stock','⇩','Hors connexion')}</header>
 ${Livres.onglets('oeuvres')}
 <div class="oe-maitres" aria-label="Filtrer par maître">${P.maitres.map(a=>`<button data-oe="filtre:${e(a.id)}" aria-pressed="${a===m}"><img alt="" src="${e(image(a))}"><span>${e(a.nom)}</span></button>`).join('')}</div>
 ${m&&present('patrimoine')?`<a href="#patrimoine/${e(m.id)}">Découvrir sa vie</a>`:''}
 <div class="oe-carte">${S.coins}<div class="oe-filigrane">${S.rosace(218)}${S.rosace(156)}${S.rosace(98)}</div>
 ${d?`<small class="oe-ruban">${e([P.par(d.f.maitre)?.voie,nom(d.f)].filter(Boolean).join(' · '))}</small><h2>${e(d.f.titre)}</h2>${p?`<progress aria-label="Progression" value="${pct}" max="100"></progress>`:''}<p>${p?pct+' % écouté · ':''}Vers ${d.place+1} sur ${d.f.vers.length}</p><div class="oe-reprendre">${d.local?bouton('lire:'+d.f.id,'Écouter et lire'):lien(d.f.id,'Reprendre la lecture')}${d.local?`<small>${signe('valide',14)} Hors connexion</small>`:''}</div>`:
 `<small class="oe-ruban">Première lecture</small><h2>Ta bibliothèque</h2><p>Ajoute un texte, puis une voix pour suivre le poème vers par vers.</p><a href="#oeuvres/ajouter">${signe('plus',17)} Ajouter une œuvre</a>`}</div>
 <header class="oe-liste"><strong>${filtre?e(m.nom):'Toutes les œuvres'}</strong>${bouton('options',genre||choix?'Filtres actifs':'Filtrer') }${d?lien('ajouter','＋ Ajouter'):''}</header>
 ${l.map(({f,local,voix})=>{
 const t=piste({f,voix});return `<div class="oe-ligne">${etoile}<a href="#oeuvres/${e(f.id)}"><strong>${e(f.titre)}</strong><small>${e(t?(t.reperes.length?'Son calé':'Son à caler')+' · '+temps(t.duree)+' · '+t.nom+(local?'':' · Son absent'):f.vers?'Texte seul':'Texte à ajouter')} · ${e(nom(f))}</small></a>${local?bouton('lire:'+f.id,'▶','Écouter '+f.titre):signe('suite',16)}</div>`
 }).join('')||'<p>Aucune œuvre pour ce filtre.</p>'}`;
 $('#oe-page [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})
}
const genres={poeme:'Poème',wird:'Wird',traite:'Traité'};
const options=(l,v)=>Object.entries(l).map(([k,s])=>`<option value="${e(k)}" ${k===v?'selected':''}>${e(s)}</option>`).join('');
let brouillon=[];
async function ajouter(){
 brouillon=[];
 const livres=(await Livres.liste()).filter(f=>f.type==='texte');
 const zone=$('#oe-page');if(!zone)return;
 zone.innerHTML=`<header class="oe-entete"><a href="#oeuvres" aria-label="Retour aux œuvres">${signe('retour')}</a><h1>Ajouter une œuvre</h1></header>
 <div class="oe-modes">${bouton('mode:0','Coller un texte') }${bouton('mode:1','Mes fichiers') }${bouton('mode:2','Œuvre reçue')}</div>
 <div class="oe-bloc" id="oe-archive" hidden>${choisirFichier('oe-fichier','application/json,application/zip,.json,.zip','Choisir le fichier reçu','Fichier TURÂTH en .json ou .zip')}</div>
 <div class="oe-bloc" id="oe-biblio" hidden><label>Mes fichiers<select id="oe-livre">${options({'':'Choisis un livre',...Object.fromEntries(livres.map(f=>[f.id,f.titre]))})}</select></label>${livres.length?'':'<a href="#livres/ajouter">Ajouter un livre en texte</a>'}</div>
 <div id="oe-saisie"><div class="oe-bloc">
 <label>Colle ton texte<textarea rows="5" id="oe-colle"></textarea></label>
 <select aria-label="Découpage" id="oe-mode">${options({auto:'Reconnaître les hémistiches',ligne:'Un vers par ligne',paire:'Deux lignes par vers'})}</select>
 <p>Sépare les deux moitiés par une étoile. Tu pourras ajouter la phonétique et les traductions dans l’aperçu.</p>
 ${bouton('apercu','Voir et corriger')}</div><div id="oe-apercu"></div>
 <div class="oe-bloc"><h2>À propos du texte</h2>
 <label>Titre<input id="oe-titre" value="${e(projet.titre)}"></label>
 <label>Maître<input id="oe-maitre" list="oe-noms" value="${e(projet.maitre?nom(projet):'')}"></label><datalist id="oe-noms">${P.maitres.map(m=>`<option value="${e(m.nom)}"></option>`).join('')}</datalist>
 <label>Genre<select id="oe-genre">${options(genres,projet.genre)}</select></label>
 <label>Source obligatoire (édition, page ou personne)<input id="oe-source"></label>${bouton('sauver','Enregistrer')}</div></div>`;
 mode(0);
 $('#oe-livre').onchange=async ev=>{
 const id=ev.target.value;if(!id)return;
 const l=await Livres.texte(id);$('#oe-titre').value=(await Livres.fiche(id)).titre;
 $('#oe-colle').value=l.filter(v=>v[3]!==2).map(([s,p,t])=>[s.replace('\n','|')+(s.includes('\n')?'':'|'),p,t].join('|')).join('\n');apercu()
 };
 $('#oe-colle').oninput=$('#oe-mode').onchange=()=>{brouillon=[];$('#oe-apercu').innerHTML=''};
 $('#oe-fichier').onchange=ev=>recevoir(ev.target.files[0]).catch(erreur)
}
function mode(n){
 document.querySelectorAll('.oe-modes button').forEach((b,i)=>b.setAttribute('aria-pressed',n===i));
 $('#oe-biblio').hidden=n!==1;$('#oe-archive').hidden=n!==2;$('#oe-saisie').hidden=n===2
}
function apercu(){
 if(!brouillon.length)brouillon=C.decouper($('#oe-colle').value,$('#oe-mode').value);
 if(!brouillon.length)return notice('Colle d’abord le texte ou choisis un livre.');
 if(brouillon.some(v=>v.length>5)){brouillon=[];return notice('Vérifie les séparateurs. Garde au plus cinq colonnes par vers.')}
 montrer(0);$('#oe-apercu').scrollIntoView({block:'start'})
}
function montrer(debut){
 const l=brouillon.slice(debut,debut+20);
 $('#oe-apercu').innerHTML=`<div class="oe-bloc"><h2>Aperçu · ${brouillon.length} vers</h2><p>Touche un vers pour le corriger.</p>
 ${l.map((v,j)=>`<button class="oe-extrait" data-oe="editer:${j+debut}"><small>${j+debut+1}</small><span dir="auto">${e(v.slice(0,2).filter(Boolean).join(' · '))}${v.slice(2).filter(Boolean).map(s=>`<small>${e(s)}</small>`).join('')}</span>${signe('suite',16)}</button>`).join('')}
 ${debut?bouton('page:'+(debut-20),'Précédents'):''}${debut+20<brouillon.length?bouton('page:'+(debut+20),'Suivants'):''}</div>`
}
function editer(i){
 dialogue(`<h2>Vers ${i+1}</h2>${['Première moitié','Seconde moitié','Phonétique','Français','Wolof'].map((s,k)=>`<label>${s}<input id="oe-champ${k}" maxlength="2400" dir="auto" value="${e(brouillon[i][k])}"></label>`).join('')}${bouton('valider:'+i,'Valider') }${bouton('inserer:'+i,'Insérer après') }${bouton('retirer:'+i,'Retirer')}`)
}
const val=id=>$('#oe-'+id).value.trim();
async function sauver(){
 if(!brouillon.length){apercu();return}
 if(!val('source')||!val('titre')||!val('maitre'))return notice('Indique le titre, le maître et la source du texte.');
 const f={schema:'turath-oeuvre-1',id:crypto.randomUUID(),titre:val('titre'),arabe:projet.arabe||'',maitre:P.maitres.find(m=>m.nom===val('maitre'))?.id||val('maitre'),genre:val('genre'),statut:'a-relire',source:{texte:val('source')},vers:brouillon,parties:[],pistes:[]};
 await M.sauver(M.neuf(f));projet={};location.hash='oeuvres/'+f.id
}

function barre(){
 const vitesses=atelier?[.75,1,1.25,1.5]:[.75,1,1.25];
 if(!vitesses.includes(audio.playbackRate))audio.playbackRate=1;
 return `<section class="oe-barre" aria-label="Lecture">
 ${bouton('retour','Revenir au vers écouté').replace('<button','<button hidden id="oe-retour"')}
 <div class="oe-chronologie"><small id="oe-minute">${temps(L.ms())}</small><div class="oe-piste"><div id="oe-onde"></div><input type="range" min="0" max="${t.duree}" value="${L.ms()}" id="oe-temps" aria-label="Position"></div><small>${temps(t.duree)}</small></div>
 <div class="oe-commandes">${atelier?bouton('cal-recul','−5 s','Reculer de cinq secondes'):bouton('boucle','↻','Répéter') }${bouton('avant','◀','Vers précédent') }${bouton('jouer','▶') }${bouton('apres','▶','Vers suivant')}<select id="oe-vitesse" aria-label="Vitesse">${options(Object.fromEntries(vitesses.map(n=>[n,String(n).replace('.',',')+'×'])),String(audio.playbackRate))}</select></div></section>`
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
 $('#oe-vitesse').onchange=ev=>{audio.preservesPitch=true;audio.playbackRate=+ev.target.value};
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
 ${local?(!t.reperes.length?lien(f.id+'/caler','Caler le son'):bouton('stock','Hors connexion ✓')):t?bouton('joindre','Rattacher le son'):''}${bouton('plus','…','Détails et outils de l’œuvre')}</div></div>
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
 index=i;dialogue(`<h2>Vers ${i+1}</h2>${bouton('favori',x.favoris.includes(i)?'Ne plus garder':'Garder') }${bouton('copier','Copier') }${bouton('envoyer','Envoyer') }${L.courant()===x?bouton('ici','Répéter à partir d’ici'):''}<label>Note<textarea maxlength="5000" id="oe-note">${e(x.notes[i])}</textarea></label>${bouton('note','Enregistrer la note')}`)
}
function choisir(i){
 if(!C.entier(i,0,x.f.vers.length-1))return;
 x.place=i;if(L.courant()===x)L.viser(i);
 actualiser(x,t?.reperes.find(r=>r[1]===i&&r[0]===L.ms())||[0,i,0]);suivre(true);return M.sauver(x)
}
/* Le format se lit dans les premiers octets : le nom que donne l'appareil varie, ou manque. */
async function sorte(b){
 const o=new Uint8Array(await b.slice(0,12).arrayBuffer()),m=String.fromCharCode(...o);
 return m.slice(4,8)==='ftyp'?'audio/mp4':m.startsWith('OggS')?'audio/ogg':m.startsWith('RIFF')?'audio/wav':m.startsWith('fLaC')?'audio/flac':m.startsWith('\x1a\x45\xdf\xa3')?'audio/webm':o[0]===255&&(o[1]&246)===240?'audio/aac':'audio/mpeg'
}
async function joindre(b,d,nom){
 if(!b||!nom||b.size>5e7)throw Error('Choisis un son de 50 Mo au plus et donne un nom à la voix.');
 const a=new Audio(),url=URL.createObjectURL(b);
 try{
 await new Promise((ok,non)=>{a.onloadedmetadata=ok;a.onerror=()=>non(Error('Ce son est illisible.'));a.src=url});
 const sha256=await C.sha(b);
 let p=d.f.pistes.find(p=>p.sha256===sha256);
 if(!p){
 p={id:crypto.randomUUID(),nom,sha256,duree:Math.round(a.duration*1000),octets:b.size,type:await sorte(b),reperes:[]};
 C.verifier({...d.f,pistes:[...d.f.pistes,p]});d.f.pistes.push(p)
 }
 await M.ajouter(p,b);d.voix=p.id;L.fermer();await M.sauver(d);route()
 }finally{URL.revokeObjectURL(url)}
}
async function recevoir(b){
 if(!b)return;
 const f=await OeuvresZip.lire(b,C,M);
 if(L.courant()?.f.id===f.id)L.fermer();  // sinon l'exemplaire tenu par le lecteur effacerait ce qui vient d'arriver
 const ici=await M.fiche(f.id),d=M.reunir(ici,M.neuf(f),true),neuve=d.f.pistes.find(p=>!ici?.f.pistes.some(q=>q.id===p.id));
 if(neuve)d.voix=neuve.id;  // on ouvre la voix qui vient d'arriver : c'est elle qu'il faut vérifier
 await M.sauver(d);location.hash='oeuvres/'+f.id
}
function repetition(i){
 index=i;dialogue(`<h2>Répéter</h2><label>Du vers<input id="oe-a" type="number" min="1" value="${i+1}"></label><label>Au vers<input id="oe-b" type="number" min="1" value="${i+1}"></label>${[3,5,Infinity].map(n=>bouton('fois:'+n,n===Infinity?'Sans fin':'× '+n)).join('')}${bouton('suite','Arrêter la répétition')}`)
}
async function action(b){
 const [op,k]=b.dataset.oe.split(':'),i=+k,fin=()=>$('#oe-dialog')?.remove();
 if(atelier&&op.startsWith('cal-'))return atelier.action(op,i);
 switch(op){
 case 'fin':return fin();
 case 'filtre':filtre=filtre===k?'':k;return accueil();
 case 'options':return dialogue(`<label>Genre<select id="oe-g">${options({'':'Tous',...Object.fromEntries([...new Set(catalogue.map(d=>d.f.genre))].map(g=>[g,genres[g]||g]))},genre)}</select></label><label>Disponibilité<select id="oe-c">${options({'':'Toutes',son:'Avec le son',local:'Sur l’appareil'},choix)}</select></label>${bouton('appliquer','Appliquer')}`);
 case 'appliquer':genre=val('g');choix=val('c');fin();return accueil();
 case 'chercher':dialogue('<label>Recherche<input id="oe-q"></label><div id="oe-resultat"></div>');$('#oe-q').oninput=async()=>{$('#oe-resultat').innerHTML=(await cherche(val('q'))).flatMap(g=>g[1]).join('')};return;
 case 'stock':{
 const l=await M.agir('sons','getAllKeys'),d=await M.liste();
 return dialogue('<h2>Hors connexion</h2>'+ (l.map(h=>{const p=d.flatMap(o=>o.f.pistes).find(v=>v.sha256===h);return p?`<p>${e(p.nom)} · ${(p.octets/1e6).toFixed(2)} Mo ${bouton('oter:'+h,'Enlever')}</p>`:''}).join('')||'Aucun son.'))}
 case 'oter':if(L.piste()?.sha256===k)L.fermer();await M.agir('sons','delete',k);fin();return route();
 case 'mode':return mode(i);
 case 'page':montrer(i);return $('#oe-apercu').scrollIntoView();
 case 'editer':return editer(i);
 case 'valider':case 'inserer':case 'retirer':{
 if(op==='retirer')brouillon.splice(i,1);
 else{
 const v=Array.from({length:5},(_,k)=>val('champ'+k));
 if(!v[0])return $('#oe-champ0').focus();
 brouillon[i]=v;if(op==='inserer')brouillon.splice(i+1,0,['','','','',''])
 }
 fin();montrer(20*Math.floor(Math.min(i,Math.max(0,brouillon.length-1))/20));
 if(op==='inserer')editer(i+1);return
 }
 case 'apercu':return apercu();
 case 'sauver':return sauver();
 case 'lire':lectureDemandee=k;location.hash='oeuvres/'+k;return;
 case 'joindre':dialogue('<label>Nom de la voix<input id="oe-nom" value="Solo"></label>'+choisirFichier('oe-son','audio/*','Choisir l’enregistrement','50 Mo au plus')+bouton('attacher','Joindre le son'));return;
 case 'attacher':return joindre($('#oe-son').files[0],x,val('nom'));
 // L'application Android n'enregistre que le texte et les repères : ils partent sans rien demander.
 case 'export':if(!(nativeEdition&&window.TurathSave))return dialogue(bouton('sans','Sans le son')+bouton('avec','Avec le son'));
 case 'sans':fin();return download(fichier(x.f)+'.json',JSON.stringify(x.f));
 case 'avec':fin();return download(fichier(x.f)+'.zip',await OeuvresZip.ecrire(x.f,M),'application/zip');
 case 'supprimer':{
 if(k!=='oui'){b.dataset.oe='supprimer:oui';b.textContent='Toucher encore pour la supprimer, avec ses notes';return}
 const id=x.f.id,sons=x.f.pistes.map(p=>p.sha256);
 if(L.courant()?.f.id===id)L.fermer();
 await M.agir('textes','delete',id);
 /* Un enregistrement que plus aucune œuvre n'utilise part avec elle. */
 const utiles=new Set((await M.liste()).flatMap(d=>d.f.pistes.map(p=>p.sha256)));
 for(const h of sons)if(!utiles.has(h))await M.agir('sons','delete',h);
 fin();x=t=null;mini();notice('Œuvre supprimée de cet appareil.');location.hash='oeuvres';return
 }
 case 'jouer':return audio.paused?L.jouer():audio.pause();
 case 'fermer':L.fermer();return mini();
 case 'vers':return choisir(i);
 case 'avant':return choisir(x.place-1);
 case 'apres':return choisir(x.place+1);
 case 'menu':return menu(i);
 case 'plus':return dialogue(`<h2>${e(x.f.titre)}</h2><p>Ajouté par toi · ${e(x.f.source.texte)}</p>${present('apprendre')?`<a href="#apprendre/livre/oe_${e(x.f.id)}">Apprendre ce texte</a>`:''}${bouton('joindre','Joindre une voix')}${L.courant()===x?lien(x.f.id+'/caler','Caler le son'):''}${bouton('export','Envoyer cette œuvre')}${bouton('supprimer','Supprimer cette œuvre')}`);
 case 'garde':x.garde=!x.garde;b.setAttribute('aria-pressed',x.garde);break;
 case 'favori':x.favoris=x.favoris.includes(index)?x.favoris.filter(n=>n!==index):[...x.favoris,index];break;
 case 'note':x.notes[index]=val('note');break;
 case 'copier':case 'envoyer':{const s=x.f.vers[index].filter(Boolean).join('\n');fin();return op==='copier'?navigator.clipboard.writeText(s):partager(s,x.f.titre)}
 case 'tr':case 'ph':{const actif=!$('#oe-vers').classList.toggle('oe-sans-'+op);b.setAttribute('aria-pressed',actif);localStorage.setItem('oe-'+op,actif?'1':'0');centrer();return}
 case 'taille':{const v=$('#oe-vers'),n=parseInt(v.style.fontSize);v.style.fontSize=(n>=36?20:n+4)+'px';localStorage.setItem('oe-taille',parseInt(v.style.fontSize));centrer();return}
 case 'retour':return suivre(true);
 case 'boucle':return repetition(x.place);
 case 'ici':return repetition(index);
 case 'fois':L.repeter(+val('a')-1,+val('b')-1,i);fin();suivre(true);return L.jouer();
 case 'suite':L.stop();position();return fin()
 }
 fin();await M.sauver(x)
}
const fichier=f=>'TURATH-'+(C.plier(f.titre).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'oeuvre');
function erreur(err){notice(err instanceof SyntaxError?'Impossible de lire ce fichier.':err.message||'Cette action a échoué.')}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-oe]');if(b)action(b).catch(erreur)});
document.addEventListener('change',ev=>{const z=ev.target.closest?.('.oe-choix');if(z&&ev.target.files?.[0])z.querySelector('small').textContent=ev.target.files[0].name});
let lectureDemandee;
async function ouvrirPage(p,id){
 const cle=++compteur;
 if(atelier){audio.pause();atelier.fermer();atelier=null}
 $('#oe-dialog')?.remove();x=t=null;suivi=true;mini();
 if(p!=='oeuvres')return;
 if(id==='ajouter')return ajouter();
 if(!id){
 if(L.courant())L.garder();
 const l=await tous(),sons=await M.agir('sons','getAllKeys');
 if(cle!==compteur)return;
 catalogue=l.map(o=>{const d=L.courant()?.f.id===o.f.id?L.courant():o;return {...d,local:sons.includes(piste(d)?.sha256)}});return accueil()
 }
 const d=L.courant()?.f.id===id?L.courant():await M.fiche(id);
 if(cle!==compteur)return;
 if(!d){
 projet=connus.find(o=>o.f.id===id)?.f||{};return notice_oeuvre()
 }
 x=d;t=piste(d);x.ouvert=Date.now();
 if(t&&await M.agir('sons','getKey',t.sha256))await L.charger(d,t);
 else if(L.courant())L.fermer();
 if(cle!==compteur)return;
 mini();const v=ecran().suite[1];
 if(v==='caler'&&L.courant()&&OeuvresCaler){
 atelier=OeuvresCaler({C,M,L,x,t,onde,bouton,lien,carte,barre,brancher,temps,erreur});atelier.ouvrir()
 }else{
 lecture();if(v)await choisir(+v-1);
 if(lectureDemandee===id){lectureDemandee=null;await L.jouer()}
 }
 await M.sauver(d)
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
return {liste:async()=>(await tous()).map(d=>d.f),fiche,vers:async id=>(await fiche(id))?.vers,ouvrir,maitre:nom}
})(ajouter);
