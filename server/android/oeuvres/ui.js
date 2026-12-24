const Oeuvres=((inscrire)=>{
'use strict';
const C=OeuvresCoeur,M=OeuvresMagasin,S=PatrimoineScenes,P=PatrimoineCoeur.ouvrir(PATRIMOINE_DONNEES);
const L=OeuvresLecteur(C,M,actualiser),audio=L.audio;
let x,t,filtre='',genre='',choix='',catalogue=[],suivi=true,atelier,compteur=0,projet={},images=new Map(),index=0;
const page=()=>'<section id="oe-page" class="t-page oe-zone"></section>';
const bouton=(op,txt,label=txt)=>`<button type="button" data-oe="${e(op)}" aria-label="${e(label)}">${e(txt)}</button>`;
const lien=(id,txt)=>`<a href="#oeuvres${id?'/'+e(id):''}">${e(txt)}</a>`;
const temps=n=>Math.floor(n/60000)+':'+String(Math.floor(n/1000)%60).padStart(2,'0');
const pied=()=>$('#oe-mini')||document.body.appendChild(Object.assign(document.createElement('div'),{id:'oe-mini',className:'oe-zone'}));
function mini(){
 const d=L.courant(),m=pied();
 m.innerHTML=d&&d!==x?lien(d.f.id,d.f.titre+' · Vers '+(d.place+1))+bouton('jouer',audio.paused?'▶':'Ⅱ','Lecture ou pause')+bouton('fermer','×','Fermer'):''
}
function signal(){
 mini();document.querySelectorAll('#oe-page [data-oe="jouer"]').forEach(b=>b.textContent=audio.paused?'▶':'Ⅱ')
}
for(const ev of ['play','pause'])audio.addEventListener(ev,signal);
audio.addEventListener('timeupdate',()=>{
 const r=$('#oe-temps');if(!r)return;
 r.value=L.ms();$('#oe-minute').textContent=temps(L.ms());
 if(atelier)atelier.surveiller()
});
function actualiser(d,r){
 if(d!==x)return mini();
 if(atelier)return;
 const i=r?.[1]??(t?.reperes.length?-1:x.place);
 const ancien=$('.oe-actif');ancien?.classList.remove('oe-actif');$('.oe-or')?.classList.remove('oe-or');
 const v=$('#oe-v'+i);
 if(!v)return;
 v.classList.add('oe-actif');
 if(r?.[2])v.querySelectorAll('b')[r[2]-1]?.classList.add('oe-or');
 if(suivi&&ancien!==v)centrer()
}
function centrer(){requestAnimationFrame(()=>$('.oe-actif')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}))}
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
function accueil(){
 const m=P.par(filtre),l=catalogue.filter(d=>(!m||d.f.maitre===filtre)&&(!genre||genre===d.f.genre)&&(!choix||(choix==='son'?d.f.pistes.length:d.local)));
 const d=l.find(o=>o.ouvert),p=d&&piste(d),pct=p?Math.round(100*(d.positions[p.id]||0)/p.duree):0;
 $('#oe-page').innerHTML=`<header>${S.rosace(32)}<h1>Khassaïdes &amp; Œuvres</h1>${bouton('chercher','⌕','Rechercher') }${bouton('stock','⇩','Hors connexion')}</header>
 ${Livres.onglets('oeuvres')}
 <div class="oe-maitres">${P.maitres.map(a=>`<button data-oe="filtre:${e(a.id)}" aria-pressed="${a===m}"><img alt="" src="${e(image(a))}">${e(a.nom)}</button>`).join('')}</div>
 ${m&&present('patrimoine')?`<a href="#patrimoine/${e(m.id)}">Découvrir sa vie</a>`:''}
 <div class="oe-carte">${S.coins}${S.rosace(188)}
 ${d?`<small>${e(nom(d.f))}</small><h2>${e(d.f.titre)}</h2>${p?`<progress value="${pct}" max="100"></progress>${pct} % écouté · `:''}Vers ${d.place+1}<footer>${d.local?bouton('lire:'+d.f.id,'▶ Écouter et lire'):lien(d.f.id,'Reprendre la lecture')}${d.local?'<small>Hors connexion ✓</small>':''}</footer>`:
 `<small>TA BIBLIOTHÈQUE</small><h2>Lis à ton rythme</h2><p>Ajoute un poème et suis chaque vers en écoutant la voix de ton choix.</p>${lien('ajouter','＋ Ajouter un texte')}`}</div>
 <header><strong>Les œuvres</strong>${bouton('options','Filtrer') }${lien('ajouter','＋ Ajouter')}</header>
 ${l.map(({f,local,voix})=>{
 const t=piste({f,voix});return `<div class="oe-ligne">${S.rosace(34)}<a href="#oeuvres/${e(f.id)}"><strong>${e(f.titre)}</strong><small>${e(t?(t.reperes.length?'Son calé':'Son à caler')+' · '+temps(t.duree)+' · '+t.nom+(local?'':' · Son absent'):f.vers?'Texte seul':'Texte à ajouter')} · ${e(nom(f))}</small></a>${local?bouton('lire:'+f.id,'▶','Écouter'):''}</div>`
 }).join('')||'<p>Aucune œuvre pour ce filtre.</p>'}`;
 $('#oe-page [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})
}
const genres={poeme:'Poème',wird:'Wird',traite:'Traité'};
const options=(l,v)=>Object.entries(l).map(([k,s])=>`<option value="${e(k)}" ${k===v?'selected':''}>${e(s)}</option>`).join('');
async function ajouter(){
 const livres=(await Livres.liste()).filter(f=>f.type==='texte');
 const zone=$('#oe-page');if(!zone)return;
 zone.innerHTML=`${lien('','‹ Œuvres')}<h1>Ajouter une œuvre</h1>
 <label>Fichier d’œuvre TURÂTH<input type="file" id="oe-fichier" accept="application/json,application/zip"></label>
 <label>Mes fichiers<select id="oe-livre">${options({'':'Choisis un livre',...Object.fromEntries(livres.map(f=>[f.id,f.titre]))})}</select></label>
 <label>Colle ton texte<textarea rows="5" id="oe-colle"></textarea></label>
 <select aria-label="Découpage" id="oe-mode">${options({auto:'Reconnaître les hémistiches',ligne:'Un vers par ligne',paire:'Deux lignes par vers'})}</select>
 <p>Sépare les deux moitiés par * ou |. Après deux moitiés, ajoute si besoin | phonétique | français | wolof.</p>
 ${bouton('apercu','Voir et corriger')}<div id="oe-apercu"></div>
 <label>Titre<input id="oe-titre" value="${e(projet.titre)}"></label>
 <label>Maître<input id="oe-maitre" list="oe-noms" value="${e(projet.maitre?nom(projet):'')}"></label><datalist id="oe-noms">${P.maitres.map(m=>`<option value="${e(m.nom)}"></option>`).join('')}</datalist>
 <label>Genre<select id="oe-genre">${options(genres,projet.genre)}</select></label>
 <label>Source obligatoire (édition, page ou personne)<input id="oe-source"></label>${bouton('sauver','Enregistrer')}`;
 $('#oe-livre').onchange=async ev=>{
 const id=ev.target.value;if(!id)return;
 const l=await Livres.texte(id);$('#oe-titre').value=(await Livres.fiche(id)).titre;
 $('#oe-colle').value=l.filter(v=>v[3]!==2).map(([s,p,t])=>[s.replace('\n','|')+(s.includes('\n')?'':'|'),p,t].join('|')).join('\n');apercu()
 };
 $('#oe-colle').oninput=$('#oe-mode').onchange=()=>$('#oe-apercu').innerHTML='';
 $('#oe-fichier').onchange=ev=>recevoir(ev.target.files[0]).catch(erreur)
}
function apercu(){
 const v=C.decouper($('#oe-colle').value,$('#oe-mode').value);
 $('#oe-apercu').innerHTML=`<p>${v.length} vers · Corrige une ligne par vers, en gardant les séparateurs.</p><textarea id="oe-corrige" rows="7">${e(v.map(l=>l.join('|')).join('\n'))}</textarea>`
}
const val=id=>$('#oe-'+id).value.trim();
async function sauver(){
 if(!$('#oe-corrige')){apercu();return}
 if(!val('source')||!val('titre')||!val('maitre'))return notice('Indique le titre, le maître et la source du texte.');
 const f={schema:'turath-oeuvre-1',id:crypto.randomUUID(),titre:val('titre'),arabe:projet.arabe||'',maitre:P.maitres.find(m=>m.nom===val('maitre'))?.id||val('maitre'),genre:val('genre'),statut:'a-relire',source:{texte:val('source')},vers:val('corrige').split('\n').filter(Boolean).map(s=>s.split('|').map(v=>v.trim())),parties:[],pistes:[]};
 await M.sauver(M.neuf(f));projet={};location.hash='oeuvres/'+f.id
}

function barre(){
 return `<div class="oe-barre"><div>${bouton('retour','Revenir au vers écouté').replace('<button','<button hidden id="oe-retour"')}</div>
 <div><small id="oe-minute">${temps(L.ms())}</small><input type="range" min="0" max="${t.duree}" value="${L.ms()}" id="oe-temps" aria-label="Position"><small>${temps(t.duree)}</small></div>
 <div>${bouton('boucle','↻','Répéter') }${bouton('avant','◀','Vers précédent') }${bouton('jouer',audio.paused?'▶':'Ⅱ','Lecture ou pause') }${bouton('apres','▶','Vers suivant')}<select id="oe-vitesse" aria-label="Vitesse">${options(Object.fromEntries((atelier?[.75,1,1.25,1.5]:[.75,1,1.25]).map(n=>[n,n+'×'])),String(audio.playbackRate))}</select></div></div>`
}
function brancher(){
 $('#oe-temps').oninput=ev=>L.aller(+ev.target.value);
 $('#oe-vitesse').onchange=ev=>{audio.preservesPitch=true;audio.playbackRate=+ev.target.value};
 if(t.onde){
 const c=document.createElement('canvas');c.width=256;c.height=44;const g=c.getContext('2d');g.fillStyle='#b88a30';
 Array.from(atob(t.onde),(v,i)=>{const h=v.charCodeAt(0)/6;g.fillRect(i*2,22-h/2,1,h)});
 $('#oe-temps').style.backgroundImage='url('+c.toDataURL()+')'
 }
}
function carte(v,i){
 return `<article class="oe-vers" id="oe-v${i}"><header><small>Vers ${i+1}</small>${bouton('menu:'+i,'…','Options du vers '+(i+1))}</header>
 <button data-oe="vers:${i}" dir="auto"><b>${e(v[0])}</b><b>${e(v[1])}</b></button>
 ${v[2]?`<i>${e(v[2])}</i>`:''}${v[3]?`<p>${e(v[3])}</p>`:''}${v[4]?`<p lang="wo">${e(v[4])}</p>`:''}</article>`
}
function lecture(){
 const f=x.f,local=L.courant()===x;
 $('#oe-page').innerHTML=`<header>${lien('','‹')}<div><h1>${e(f.titre)}</h1><small>${e(nom(f))} · ${e(P.par(f.maitre)?.voie||'Ajouté par toi')}</small></div>${bouton('garde',x.garde?'★':'☆','Garder') }${bouton('taille','Aa','Taille du texte')}</header>
 <div class="oe-outils">${t?`<select id="oe-voix" aria-label="Voix">${options(Object.fromEntries(f.pistes.map(p=>[p.id,p.nom])),t.id)}</select>`:''}
 ${f.vers.some(v=>v[3]||v[4])?bouton('tr','Traduction'):''}${f.vers.some(v=>v[2])?bouton('ph','Phonétique'):''}
 ${bouton('joindre','＋ Son') }${local?lien(f.id+'/caler','Caler le son')+bouton('stock','Hors connexion ✓'):''}${bouton('export','Envoyer cette œuvre')}</div>
 <small>Ajouté par toi · ${e(f.source.texte)}</small>
 <div id="oe-vers">${f.vers.map(carte).join('')}</div>${local?barre():''}`;
 if(t)$('#oe-voix').onchange=async ev=>{x.voix=ev.target.value;await M.sauver(x);route()};
 if(local)brancher();
 const ligne=$('#oe-vers');
 for(const k of ['tr','ph'])ligne.classList.toggle('oe-sans-'+k,localStorage.getItem('oe-'+k)==='0');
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
 actualiser(x,[0,i,0]);suivre(true);return M.sauver(x)
}
async function joindre(b,d,nom){
 if(!b||!nom||b.size>5e7)throw Error('Choisis un son de 50 Mo au plus et donne un nom à la voix.');
 const a=new Audio(),url=URL.createObjectURL(b);
 try{
 await new Promise((ok,non)=>{a.onloadedmetadata=ok;a.onerror=()=>non(Error('Ce son est illisible.'));a.src=url});
 const sha256=await C.sha(b);
 let p=d.f.pistes.find(p=>p.sha256===sha256);
 if(!p){
 p={id:crypto.randomUUID(),nom,sha256,duree:Math.round(a.duration*1000),octets:b.size,type:b.type,reperes:[]};
 C.verifier({...d.f,pistes:[...d.f.pistes,p]});d.f.pistes.push(p)
 }
 await M.ajouter(p,b);d.voix=p.id;L.fermer();await M.sauver(d);route()
 }finally{URL.revokeObjectURL(url)}
}
async function recevoir(b){
 if(!b)return;
 const f=await OeuvresZip.lire(b,C,M);
 await M.sauver(M.reunir(await M.fiche(f.id),M.neuf(f)));location.hash='oeuvres/'+f.id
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
 case 'apercu':return apercu();
 case 'sauver':return sauver();
 case 'lire':lectureDemandee=k;location.hash='oeuvres/'+k;return;
 case 'joindre':dialogue('<label>Nom de la voix<input id="oe-nom" value="Solo"></label><label>Son<input type="file" id="oe-son" accept="audio/*"></label>'+bouton('attacher','Joindre le son'));return;
 case 'attacher':return joindre($('#oe-son').files[0],x,val('nom'));
 case 'export':return dialogue(bouton('sans','Sans le son')+bouton('avec','Avec le son'));
 case 'sans':fin();return download(x.f.id+'.json',JSON.stringify(x.f));
 case 'avec':fin();return download(x.f.id+'.zip',await OeuvresZip.ecrire(x.f,M),'application/zip');
 case 'jouer':return audio.paused?L.jouer():audio.pause();
 case 'fermer':L.fermer();return mini();
 case 'vers':return choisir(i);
 case 'avant':return choisir(x.place-1);
 case 'apres':return choisir(x.place+1);
 case 'menu':return menu(i);
 case 'garde':x.garde=!x.garde;b.textContent=x.garde?'★':'☆';break;
 case 'favori':x.favoris=x.favoris.includes(index)?x.favoris.filter(n=>n!==index):[...x.favoris,index];break;
 case 'note':x.notes[index]=val('note');break;
 case 'copier':case 'envoyer':{const s=x.f.vers[index].filter(Boolean).join('\n');fin();return op==='copier'?navigator.clipboard.writeText(s):partager(s,x.f.titre)}
 case 'tr':case 'ph':localStorage.setItem('oe-'+op,$('#oe-vers').classList.toggle('oe-sans-'+op)?'0':'1');return;
 case 'taille':{const v=$('#oe-vers'),n=parseInt(v.style.fontSize);v.style.fontSize=(n>=36?20:n+4)+'px';localStorage.setItem('oe-taille',parseInt(v.style.fontSize));return}
 case 'retour':return suivre(true);
 case 'boucle':return repetition(x.place);
 case 'ici':return repetition(index);
 case 'fois':L.repeter(+val('a')-1,+val('b')-1,i);fin();suivre(true);return L.jouer();
 case 'suite':L.stop();return fin()
 }
 fin();await M.sauver(x)
}
function erreur(err){notice(err instanceof SyntaxError?'Impossible de lire ce fichier.':err.message||'Cette action a échoué.')}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-oe]');if(b)action(b).catch(erreur)});
let lectureDemandee;
async function ouvrirPage(p,id){
 const cle=++compteur;
 if(atelier){audio.pause();atelier.fermer();atelier=null}
 $('#oe-dialog')?.remove();x=t=null;suivi=true;mini();
 if(p!=='oeuvres')return;
 if(id==='ajouter')return ajouter();
 if(!id){
 const l=await tous(),sons=await M.agir('sons','getAllKeys');
 if(cle!==compteur)return;
 catalogue=l.map(d=>({...d,local:sons.includes(piste(d)?.sha256)}));return accueil()
 }
 const d=L.courant()?.f.id===id?L.courant():await M.fiche(id);
 if(cle!==compteur)return;
 if(!d){
 projet=connus.find(o=>o.f.id===id)?.f||{};
 $('#oe-page').innerHTML=lien('','‹ Œuvres')+`<h1>${e(projet.titre)}</h1><p dir="auto">${e(projet.arabe)}</p><p>${e(projet.texte)}</p>${lien('ajouter','Ajouter le texte')}`;return
 }
 x=d;t=piste(d);x.ouvert=Date.now();
 if(t&&await M.son(t))await L.charger(d,t);
 else if(L.courant())L.fermer();
 if(cle!==compteur)return;
 mini();const v=ecran().suite[1];
 if(v==='caler'&&L.courant()&&OeuvresCaler){
 atelier=OeuvresCaler({C,M,L,x,t,bouton,lien,carte,barre,brancher,temps,erreur});atelier.ouvrir()
 }else{
 lecture();if(v)await choisir(+v-1);
 if(lectureDemandee===id){lectureDemandee=null;await L.jouer()}
 }
 await M.sauver(d)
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
async function ouvrir({titre,arabe,auteur}){
 const d=(await tous()).find(({f})=>(titre&&C.plier(f.titre)===C.plier(titre)||arabe&&f.arabe===arabe)&&(!auteur||C.plier(nom(f))===C.plier(auteur)));
 if(d)location.hash='oeuvres/'+d.f.id;return !!d
}
ajouterRubrique();
function ajouterRubrique(){inscrire('oeuvres',{nom:'Khassaïdes et œuvres',onglet:'patrimoine',page,mount,cherche,carnet,garde:M.garde})}
const fiche=async id=>(await tous()).find(d=>d.f.id===id)?.f;
return {liste:async()=>(await tous()).map(d=>d.f),fiche,vers:async id=>(await fiche(id))?.vers,ouvrir}
})(ajouter);
