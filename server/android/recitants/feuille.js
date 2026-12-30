/* Choisir une voix : la même feuille pour Lire, Écoute & Trajet et Apprentissage. Un verset de chacune s'entend avant de la prendre.
   medaillon(id, {nom, ar, photo}) : la photo du récitant ; sans elle, ou si elle n'arrive pas, son nom calligraphié sur une rosace. Le second argument sert à qui n'est pas encore dans la liste.
   choisir({valeur, lecture : une seule lecture, verset : [sourate, verset] à faire entendre, locales : les récitations de l'appareil, pied, ok(id)}). */
const RecitantsFeuille=(()=>{
'use strict';
const R=Recitants,S=n=>QuranData.surahs[n-1];
const trait=d=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SIGNES={jouer:'<path d="M8.5 5.5v13l10.5-6.5z"/>',pause:'<path d="M8.5 5.5v13M15.5 5.5v13"/>',coche:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',croix:'<path d="M6 6l12 12M18 6L6 18"/>',loupe:'<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>'};
const signe=n=>trait(SIGNES[n]),plier=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const EXEMPLE=[112,1],BEAUCOUP=10;
let boite=null,pasF=null,o=null,filtre='h',mots='',son=null,dite='';

/* ---- Le médaillon ---- */
/* Le nom tient dans le rond, sur une ligne ou deux : on mesure ce qu'il occupe. Chaque personne garde sa teinte. */
const TEINTES=6,plume=document.createElement('canvas').getContext('2d'),large=s=>{plume.font='100px TC,"Noto Naskh Arabic",serif';return plume.measureText(s).width/100||1};
const teinte=s=>[...s].reduce((n,c)=>(n*31+c.codePointAt(0))%9973,7)%TEINTES;
function calligraphie(v){
 if(!v.ar){const m=(v.court||v.nom).replace(/^(?:al|an|ar|as|ash|at|ad|az)[-\s]/i,'').split(/[\s-]+/).filter(m=>/\p{L}/u.test(m));return `<text class="rc-la" x="50" y="63" font-size="37">${e(m.slice(0,2).map(m=>m.match(/\p{L}/u)[0].toUpperCase()).join(''))}</text>`}
 const m=v.ar.split(' '),l=m.length>2?[m[0],m.slice(1).join(' ')]:m,w=Math.max(...l.map(large)),t=l.length>1?Math.min(28,72/w):Math.min(34,82/w);
 return l.map((s,i)=>`<text x="50" y="${(50+t*(l.length>1?[-.28,.67][i]:.2)).toFixed(1)}" font-size="${t.toFixed(1)}">${e(s)}</text>`).join('')
}
function medaillon(id,plus){
 const v={nom:'',ar:'',...R.de(id),...plus},u=plus?.photo??R.photo(id);
 return `<span class="rc-med" data-teinte="${teinte(v.nom)}" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false">${calligraphie(v)}</svg>${u?`<img src="${e(u)}" alt="" decoding="async" loading="lazy">`:''}</span>`
}
document.addEventListener('error',ev=>{if(ev.target.matches?.('.rc-med img'))ev.target.remove()},true);

/* ---- Entendre un verset ---- */
function taire(){if(!son)return;const x=son;son=null;x.a.onended=x.a.onerror=x.a.onplaying=null;x.a.pause();x.a.removeAttribute('src');marquer()}
/* Le verset que l'on a sous les yeux ; sinon le début d'une sourate courte, ou de la première que cette voix possède. */
function extrait(v){
 const l=[o?.verset||EXEMPLE,EXEMPLE,[v.sourates?.[0]||1,1]];
 return l.find(([s,n])=>R.adresse(v.id,s,n))||null
}
function essayer(id){
 if(son?.id===id)return taire();
 const v=R.de(id),x=v&&extrait(v);taire();if(!x)return;
 dispatchEvent(new CustomEvent('turath-son',{detail:'recitants'}));
 const a=new Audio(R.adresse(id,...x));son={id,a};dite=`${S(x[0]).name} ${x[1]}`;
 a.onended=taire;a.onerror=()=>{taire();notice('Le son n’est pas arrivé. Il faut Internet pour écouter.')};
 a.play().catch(err=>{if(err?.name!=='AbortError'&&son?.a===a)a.onerror()});marquer()
}
function marquer(){
 for(const b of document.querySelectorAll('[data-rc^="essai:"]')){
  const joue=son?.id===b.dataset.rc.slice(6);if((b.getAttribute('aria-pressed')==='true')===joue)continue;
  b.setAttribute('aria-pressed',String(joue));b.querySelector('i').innerHTML=signe(joue?'pause':'jouer')
 }
}
addEventListener('turath-son',ev=>{if(ev.detail!=='recitants')taire()});

/* ---- Les rangées ---- */
/* Le titre du groupe dit déjà la lecture et la manière : dessous, ce qu'il ne dit pas. */
const sous=v=>v.local?v.sous:[v.turath&&R.MANIERES[v.maniere],R.manque(v)].filter(Boolean).join(' · ');
function rangee(v,valeur){
 const ici=v.id===valeur,absente=!v.local&&o?.sourate&&!R.a(v.id,o.sourate);
 return `<li class="rc-voix${ici?' rc-ici':''}"><button type="button" class="rc-prendre" data-rc="prendre:${e(v.id)}" aria-pressed="${ici}">${medaillon(v.id,v.local?{nom:v.nom}:{})}<span><strong dir="auto">${e(v.nom)}</strong>${sous(v)?`<small>${e(sous(v))}${absente?`<em>Pas encore ${e(S(o.sourate).name)}</em>`:''}</small>`:''}</span>${ici?signe('coche'):''}</button>
  ${v.local?'':`<button type="button" class="rc-essai" data-rc="essai:${e(v.id)}" aria-pressed="false" aria-label="Entendre ${e(v.nom)}"><i>${signe('jouer')}</i></button>`}</li>`
}
/* Les voix de TURÂTH d'abord, puis les autres par manière de réciter. */
function groupes(lecture,cherche=''){
 const q=plier(cherche),l=R.toutes(lecture).filter(v=>!q||plier(v.nom+' '+v.court+' '+sous(v)).includes(q));
 return [['Ajoutées par TURÂTH',l.filter(v=>v.turath)],...Object.entries(R.MANIERES).map(([k,t])=>[t,l.filter(v=>!v.turath&&v.maniere===k)])].filter(([,x])=>x.length)
}
const liste=(l,valeur)=>l.map(([t,x])=>`<h3>${e(t)}</h3><ul class="rc-liste">${x.map(v=>rangee(v,valeur)).join('')}</ul>`).join('');

/* ---- La feuille ---- */
function feuille(){
 if(boite)return boite;
 const d=boite=document.createElement('dialog');d.id='rc-feuille';d.className='rc-feuille';d.setAttribute('aria-label','Choisir une voix');document.body.append(d);
 d.addEventListener('click',ev=>{const r=d.getBoundingClientRect();if(ev.target===d&&(ev.clientY<r.top||ev.clientX<r.left||ev.clientX>r.right||ev.clientY>r.bottom))fermer()});
 d.addEventListener('close',()=>{taire();o=null;mots='';d.replaceChildren();pasF.rendre()});
 d.addEventListener('input',ev=>{if(ev.target.id==='rc-mots'){mots=ev.target.value;garnir()}});
 pasF=pasDeFeuille('recitants',d);return d
}
const fermer=()=>{if(boite?.open)boite.close()};
function garnir(){
 const z=$('#rc-dedans');if(!z||!o)return;
 const l=groupes(filtre,mots),ici=(o.locales||[]).map(v=>({...v,local:true})).filter(v=>!mots||plier(v.nom).includes(plier(mots)));
 z.innerHTML=(ici.length?`<h3>Sur cet appareil</h3><ul class="rc-liste">${ici.map(v=>rangee(v,o.valeur)).join('')}</ul>`:'')+(liste(l,o.valeur)||(ici.length?'':`<p class="rc-rien">Aucune voix ne répond à « ${e(mots)} ».</p>`));marquer()
}
function peindre(){
 const d=feuille(),lectures=o.lecture?'':`<div class="rc-lectures" role="group" aria-label="Lecture">${Object.entries(R.LECTURES).map(([k,t])=>`<button type="button" data-rc="lecture:${k}" aria-pressed="${k===filtre}">${t}<small>${R.toutes(k).length}</small></button>`).join('')}</div>`;
 d.innerHTML=`<div class="rc-tete"><div class="rc-titre"><h2>${o.lecture?'Voix · '+R.LECTURES[o.lecture]:'Choisir une voix'}</h2><button type="button" class="rc-fin" data-rc="fermer" aria-label="Fermer">${signe('croix')}</button></div>${lectures}
  ${R.toutes(filtre).length>BEAUCOUP?`<label class="rc-champ">${signe('loupe')}<input id="rc-mots" type="search" autocomplete="off" placeholder="Chercher un récitant" aria-label="Chercher un récitant" value="${e(mots)}"></label>`:''}</div>
  <div id="rc-dedans"></div><p class="rc-aide">Les voix s’écoutent avec Internet, un verset après l’autre. Elles viennent de Quran Foundation, d’EveryAyah ou du site de TURÂTH ; le son n’est pas gardé sur l’appareil.</p>${o.pied||''}`;
 garnir()
}
function choisir(options){
 const d=feuille();o={...options};filtre=o.lecture||R.de(o.valeur)?.lecture||'h';mots='';peindre();
 if(!d.open){d.showModal();pasF.prendre()}
 d.scrollTop=0;const ici=d.querySelector('.rc-ici');if(ici&&ici.offsetTop>d.clientHeight*.7)ici.scrollIntoView({block:'center'});
 R.actualiser()
}
addEventListener('turath-recitants',()=>{if(boite?.open&&o){const y=boite.scrollTop,tape=document.activeElement?.id==='rc-mots';tape?garnir():peindre();boite.scrollTop=y}});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-rc]');if(!b)return;
 const [op,...r]=b.dataset.rc.split(':'),arg=r.join(':');
 if(op==='fermer')return fermer();
 if(op==='essai')return essayer(arg);
 if(op==='lecture'){filtre=arg;taire();peindre();boite.querySelector(`[data-rc="lecture:${arg}"]`)?.focus();return}
 if(op==='prendre'){const f=o?.ok;fermer();f?f(arg):dispatchEvent(new CustomEvent('turath-voix',{detail:arg}))}
});
return {choisir,fermer,medaillon,liste:(lecture,valeur)=>liste(groupes(lecture),valeur),taire,get dite(){return dite}};
})();
