/* Khatm Kamil : dessins communs à la page des participants et à l'application (anneau, étoiles, grille, écran TV). */
const KV=(KC=>{'use strict';
const pt=(c,r,t)=>`${(c+r*Math.cos(t)).toFixed(1)} ${(c+r*Math.sin(t)).toFixed(1)}`;
// Polygone étoilé {n/k} d'un seul trait, et khatam : l'étoile à huit branches des deux carrés croisés.
const etoile=(n,k,r,c)=>{let d='M';for(let i=0,j=0;i<n;i++,j=(j+k)%n)d+=(i?'L':'')+pt(c,r,(j/n*2-.5)*Math.PI);return d+'z'};
const khatam=(r,c)=>{let d='M';for(let i=0;i<16;i++)d+=(i?'L':'')+pt(c,i%2?r*.765:r,(i/8-.5)*Math.PI);return d+'z'};
const badge=(n,c='')=>`<svg class="kb ${c}" viewBox="0 0 48 48" aria-hidden="true"><path d="${khatam(23,24)}"/><path d="${khatam(19,24)}"/><text x="24" y="24.5"${String(n).length>2?' class="kb-p"':''}>${n}</text></svg>`;
/* Rosace de progression. L'arc suit l'attribut stroke-dasharray, sur une longueur ramenée à 100. */
const anneau=(p,sous='')=>`<svg class="kr" viewBox="0 0 200 200" role="img" aria-label="${p} %"><defs><linearGradient id="kr-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdeec2"/><stop offset=".5" stop-color="#dcb05a"/><stop offset="1" stop-color="#a87527"/></linearGradient></defs>
<g fill="none" stroke="url(#kr-or)"><path d="${etoile(16,7,98,100)}" stroke-width=".7" opacity=".55"/><path d="${etoile(16,5,98,100)}" stroke-width="1.1"/><circle cx="100" cy="100" r="98" stroke-width="3" stroke-dasharray=".1 7.69" stroke-linecap="round"/><circle cx="100" cy="100" r="79" stroke-width="1.2"/></g>
<circle cx="100" cy="100" r="77" fill="#062c23"/><circle cx="100" cy="100" r="67" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="10"/><circle class="kr-arc" cx="100" cy="100" r="67" fill="none" stroke="url(#kr-or)" stroke-width="10"${p?' stroke-linecap="round"':''} pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 100 100)"/><circle cx="100" cy="100" r="57" fill="none" stroke="#dcb05a" stroke-opacity=".5"/>
<text x="100" y="${sous?96:102}" class="kr-pct">${p}<tspan class="kr-s"> %</tspan></text>${sous?`<text x="100" y="124" class="kr-sous">${sous}</text>`:''}</svg>`;
const coins=()=>['a','b','c','d'].map(c=>`<svg class="kc kc-${c}" viewBox="0 0 60 60" aria-hidden="true"><path d="M3 57V22C3 10 10 3 22 3H57M9 48V24C9 14 14 9 24 9H48M9 24C20 24 24 20 24 9M15 34C28 32 32 28 34 15M3 40C10 40 14 44 15 50M40 3C40 10 44 14 50 15"/><circle cx="17" cy="17" r="2.6"/><circle cx="51" cy="16" r="1.7"/><circle cx="16" cy="51" r="1.7"/></svg>`).join('');
/* Au-delà de 120 parts, une case par juz, remplie à mesure de la lecture. */
function groupes(k,t){
 if(t.cases.length<=120)return t.cases.map(c=>({n:c.u+1,st:c.st,part:c.part,libre:c.libre,dem:c.dem,a:c.a,l:[c]}));
 const j=KC.HIZB[k.r].filter((_,i)=>i%2===0).slice(0,30),g=j.map((a,i)=>({n:i+1,a,l:[]}));
 for(const c of t.cases)g[KC.rang(j,c.a)].l.push(c);
 return g.filter(x=>x.l.length).map(x=>{const p=x.l.reduce((o,c)=>o+c.part,0)/x.l.length;return{...x,part:p,libre:x.l.some(c=>c.libre),dem:x.l.some(c=>c.dem),st:x.l.every(c=>c.st===2)?2:x.l.every(c=>c.st===0)?0:1}});
}
const COCHE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L19 7"/></svg>';
function grille(k,t,o={}){
 const g=groupes(k,t),nom=t.cases.length>120?'Juz':KC.unite(k,1,o.l),e=o.etats||['libre','en lecture','terminé','demandé'];
 return `<div class="kg kg-${g.length>60?'l':g.length>30?'m':g.length<10?'s kg-u':'s'}">${g.map(x=>`<button type="button" class="kg-c kg-${x.st===2?2:x.libre?x.part||x.st?3:0:1}${x.dem?' kg-d':''}" data-kg="${x.a}" aria-label="${nom} ${x.n}, ${e[x.st===2?2:x.libre?0:x.dem&&e[3]?3:1]}">${x.st===2?COCHE:`<span>${x.n}</span>${x.part>0?`<svg class="kg-j" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><path d="M0 3h${Math.round(x.part*100)}"/></svg>`:x.libre?'':'<i></i>'}`}</button>`).join('')}</div>`;
}
/* Écran TV ou projecteur : QR géant, progression et vue d'ensemble. o.t traduit, o.qr est le SVG du code.
   o.arret, un paragraphe tout prêt, prend la place de la fin estimée quand le réseau est perdu. */
function tele(k,t,o){
 const T=o.t,n=e=>t.p.filter(x=>(x.st===3?1:x.st)===e).length,fini=t.finis===t.total&&(k.z||k.g&&k.k>=k.g),c=(v,x,q)=>`<div class="kt-n${q}"><dd>${v}</dd><dt>${x}</dt></div>`;
 return `<div class="kt${fini?' kt-fini':''}">${coins()}<header><p class="k-puce">${T('kamil')} ${t.n} · ${T(k.r==='h'?'hafs':'warsh')}</p><h1 dir="auto">${KC.esc(k.t)}</h1><span class="k-direct${o.off?' k-off':''}"><i></i>${o.off?T('hors'):T('direct')+(k.n?' · '+k.n:'')}</span></header>
<section class="kt-qr${o.wifi?' kt-2':''}">${fini?`${badge('✓','grand')}<h2>${T('complet')}</h2>${k.lec?`<p>${T('lecteurs',k.lec)} · ${KC.duree(k.el/60,o.l).slice(1)}</p>`:''}`:`${o.wifi||''}<div class="kt-p"><h2>${o.titre||T(KC.parts(k).some(x=>!x.st)?'tele':'regarder')}</h2><div class="k-qr">${o.qr}</div></div><p>${T('scanner')}</p><p class="kt-l">${T('ou')} <bdi dir="ltr">${o.lien}</bdi></p><p class="k-code" dir="ltr">${k.c}</p>`}</section>
<section class="kt-et">${anneau(t.pct,`${t.finis} / ${t.total}`)}<dl>${T('etats').map((x,i)=>c(n(i),x,i)).join('')}</dl>${o.arret||(o.fin?`<p class="kt-f">${T('fin')} <b>${o.fin}</b></p>`:'')}</section>
<section class="kt-g">${grille(k,t,{l:o.l,etats:[T('libre'),T('encours'),T('termine')]})}</section>${k.note?`<p class="kt-m" dir="auto">${KC.esc(k.note)}</p>`:''}</div>`;
}
const FLECHE='<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
/* Carte d'une part ; les noms de sourates et les durées ne se coupent pas en fin de ligne. */
function carte(k,x,o){
 const p=KC.portee(k.r,x.a,x.b,o.l),lie=s=>s.split(' ').map(y=>`<span>${y}</span>`).join(' ');
 return `<li><button type="button" class="k-carte" data-f="${o.f}" data-n="${x.n}" data-a="${x.a}" data-b="${x.b}">${badge(x.u+1)}<span class="k-ct"><b>${KC.titre(k,x.a,x.b,o.l)}<i> · </i><bdi>${lie(p.noms)}</bdi></b><small>${o.info||p.detail} · <span>${KC.temps(k.r,x.a,x.b,o.l)}</span></small></span><span class="k-prendre">${o.mot} ${FLECHE}</span></button></li>`;
}
return{etoile,khatam,badge,anneau,coins,grille,groupes,tele,carte,COCHE,FLECHE};
})(typeof KC==='undefined'?require('./commun.js'):KC);
if(typeof module!=='undefined')module.exports=KV;
