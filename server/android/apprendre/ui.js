/* L'Apprentissage : apprendre un passage, le réciter au micro, y revenir au bon jour. Tout reste sur l'appareil.
 * Le micro compare des lettres : il vérifie les mots, pas le tajwîd ni les voyelles. Rien n'est jamais affiché comme une « faute ». */
const Apprendre=(()=>{'use strict';
const M=Memoire;
const NIVEAUX=[['Écouter','Le récitant lit, tu répètes après lui'],['Lire','Le texte sous les yeux, ta voix le suit'],['À trous','Un mot sur trois est caché'],['À l’aveugle','Tout est caché : ta voix révèle les mots'],['Enchaîner','Tout le passage, d’un seul trait']];
const D=(d,t=20)=>`<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DESSINS={
  lampe:'<path d="M12 3c2.200 2.600 3.400 4.600 3.400 6.400a3.400 3.400 0 0 1-6.800 0C8.600 7.600 9.800 5.600 12 3Z"/><path d="M7 14h10l-1.400 5.500H8.400ZM5.500 21h13"/>',
  voile:'<path d="M3 12s3.400-6 9-6c1.600 0 3 .500 4.200 1.200M21 12s-3.400 6-9 6c-1.600 0-3-.500-4.200-1.200M4 20 20 4"/><circle cx="12" cy="12" r="2.600"/>',
  oeil:'<path d="M3 12s3.400-6 9-6 9 6 9 6-3.400 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.600"/>',
  idee:'<path d="M9 17.500h6M10 20.500h4M12 3.500a5.800 5.800 0 0 0-3.300 10.600c.500.400.800.900.800 1.400h5c0-.500.300-1 .800-1.400A5.800 5.800 0 0 0 12 3.500Z"/>',
  etoile:'<path d="M12 2.500l2.300 4 4.500-1.300-1.300 4.500 4 2.300-4 2.300 1.300 4.500-4.500-1.300-2.300 4-2.300-4-4.500 1.300 1.300-4.500-4-2.300 4-2.300L5.200 5.200l4.500 1.300Z"/><circle cx="12" cy="12" r="2.200"/>'};
const dessin=(n,t)=>D(DESSINS[n],t);
const now=()=>performance.now()/1000,jour=()=>M.jour();
let etat=(()=>{
  let e=M.vide(),neuf=true;
  try{const b=localStorage.getItem(M.CLE);neuf=b===null;if(b)e=M.nettoyer(JSON.parse(b))}catch{}
  if(neuf)try{M.reprendre(e,localStorage.getItem(M.ANCIENNE),localStorage.getItem(M.REPRISE))}catch{}
  return e;
})();
const ecrire=()=>{try{localStorage.setItem(M.CLE,JSON.stringify(etat))}catch{notice('Impossible d’enregistrer sur cet appareil.')}};
const R=()=>etat.reglages,sourate=s=>QuranData.surahs[s-1],corpus=()=>Quran.reading().corpus;

/* Un texte à apprendre vient de « Mes fichiers » ou des Œuvres (repère oe_). On n'apprend que le texte lui-même :
   ni la phonétique, ni la traduction, ni les titres de partie. */
const uneOeuvre=id=>String(id).startsWith('oe_')&&typeof Oeuvres==='object'?String(id).slice(3):'';
const lignesLivre=async id=>{const o=uneOeuvre(id);
  if(o)return (await Oeuvres.vers(o)||[]).map(v=>[v[0],v[1]].filter(Boolean).join(' '));
  return (await Livres.texte(id)||[]).filter(p=>p[3]!==2).flatMap(p=>String(p[0]??p).split('\n'))};
const ficheLivre=async id=>{try{const o=uneOeuvre(id);return o?await Oeuvres.fiche(o):await Livres.fiche(id)}catch{return null}};
/* Les textes et les outils lourds ne sont préparés qu'au premier besoin. */
let textes=null,lex=null,rep=null;
const charger=async f=>{const r=await fetch(`kamil/site/t/${f}.txt`);if(!r.ok)throw Error('Texte absent');return r.text()};
const T=()=>textes||(textes=Textes.ouvrir({corpus:QuranData,coupes:APPRENDRE_COUPES,
  warsh:async s=>{const c=KAMIL_BORNES.warsh.counts,d=c.slice(0,s-1).reduce((a,b)=>a+b,0)+1,v=await KC.versets('w',d,d+c[s-1]-1,charger);return {lignes:Object.keys(v).map(Number).sort((a,b)=>a-b).map(i=>v[i]),basmala:KC.BASMALA.w}},
  livre:id=>lignesLivre(id)}));
const lexique={has:m=>(lex||(lex=new Set(QuranData.text.flatMap(t=>AsrText.words(t))))).has(m)};
const reperage=()=>rep||(rep=Reperage.ouvrir(corpus()));
const situer=t=>{const x=reperage().certain(t);return x&&{cle:corpus().byId(x.v).key}};
async function versets(c){
  if(c.livre)return (await T().texte(c.livre)).slice(c.a-1,c.b);
  try{return (await T().sourate(R().lecture,c.s)).slice(c.a-1,c.b)}
  catch{if(R().lecture==='w')notice('Le texte Warsh n’a pas pu être lu : voici le texte Hafs.');return (await T().sourate('h',c.s)).slice(c.a-1,c.b)}
}
const nomPassage=c=>c.livre?'':`${sourate(c.s).name} ${c.a===c.b?c.a:c.a+'–'+c.b}`;

/* ---------- L'écoute des récitants ---------- */
let son=null;
const maVoix=()=>Recitants.sure(R().lecture==='w'?R().voixW:R().voixH,R().lecture);
function taire(){if(!son)return;clearTimeout(son.t);son.a.onended=son.a.onerror=null;son.a.pause();son=null;peindreSon()}
function ecouter(cle,suite){
  const [s,n]=cle.split(':').map(Number),u=Recitants.adresse(maVoix(),s,n);if(!u){if(s&&n)notice({absent:'Cet enregistrement n’a pas ce verset en entier. Tu peux choisir une autre voix dans les réglages.',avec:'Dans cet enregistrement, ce verset est dit d’un trait avec un autre. Tu peux choisir une autre voix dans les réglages.'}[Recitants.sans(maVoix(),s,n)]||'Cette voix n’a pas encore cette sourate. Tu peux en choisir une autre dans les réglages.');return}
  taire();dispatchEvent(new CustomEvent('turath-son',{detail:'apprendre'}));
  const a=new Audio(u);son={a,reste:R().fois,t:0};a.preload='auto';a.playbackRate=R().vitesse;
  a.onended=()=>{if(!son)return;if(--son.reste>0){son.t=setTimeout(()=>{a.currentTime=0;a.play().catch(()=>{})},R().seul?Math.min(15000,1150*a.duration/a.playbackRate):400);peindreSon()}else{taire();suite?.()}};
  a.onerror=()=>{taire();notice('L’écoute demande Internet. Le reste fonctionne sans connexion.')};
  a.play().catch(()=>{});peindreSon();
}
function peindreSon(){const b=$('[data-ap=ecouter]');if(!b)return;b.setAttribute('aria-pressed',String(!!son));b.innerHTML=`${icon(son?'pause':'play',17)} <span>×${son?son.reste:R().fois}</span>`}
addEventListener('turath-son',ev=>{if(ev.detail!=='apprendre')taire()});

/* ---------- Le micro ---------- */
const pont=()=>window.TurathNativeVoice;
let micro={actif:false,pret:false,fin:0,fil:[]},ses=null,battement=0;
function ouvrirMicro(){
  const b=pont();
  if(!b){notice('L’écoute de la voix se fait dans l’application Android. Ici, touche les mots pour les révéler.');return false}
  taire();
  b.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch{return}recu(m)};
  micro={actif:true,pret:false,fin:0,fil:[]};
  try{b.postMessage(JSON.stringify({action:'start',local:true,suivi:true}))}catch{micro.actif=false;notice('Le micro n’a pas pu démarrer.');return false}
  clearInterval(battement);battement=setInterval(battre,400);peindreMicro();return true;
}
function fermerMicro(net){
  if(micro.actif)try{pont()?.postMessage(JSON.stringify({action:net?'stop':'finish'}))}catch{}
  if(net||!micro.actif){micro.actif=micro.pret=false;clearInterval(battement)}
  peindreMicro();
}
function peindreMicro(){
  const b=$('[data-ap=micro]'),t=$('#ap-micro-etat');if(!b)return;
  b.setAttribute('aria-pressed',String(micro.actif));b.classList.toggle('ap-attend',micro.actif&&!micro.pret);
  if(t)t.textContent=!micro.actif?(pont()?'Réciter au micro':ses?.niveau>=2?'Récite, puis touche le texte pour vérifier':'Le micro s’utilise dans l’application Android'):micro.pret?'Je t’écoute…':'Un instant…';
}
function recu(m){
  if(m.event==='start'){micro.pret=true;if(ses?.seance)ses.debut=now();peindreMicro();return}
  if(m.event==='level'){const b=$('[data-ap=micro]');if(b&&Number.isInteger(m.level))b.dataset.son=Math.min(3,Math.floor(m.level/3));return}
  if(m.event==='error'){micro.actif=micro.pret=false;clearInterval(battement);peindreMicro();notice(m.error||'Le micro n’est pas disponible.');return}
  if(m.event==='end'){micro.actif=micro.pret=false;clearInterval(battement);peindreMicro();if(ses?.attend){ses.attend=false;conclure()}return}
  if(m.event!=='result'||typeof m.text!=='string'||!ses)return;
  const t=now(),fin=Number.isFinite(m.finMs)?m.finMs/1000:t-(m.decodeMs||0)/1000;
  const x={id:m.windowId,final:!!m.final,texte:m.text,borne:m.boundary||'partial',debut:fin-(m.audioMs||0)/1000,fin,temps:Array.isArray(m.temps)&&m.temps.every(Number.isFinite)?m.temps:undefined};
  micro.fin=fin;if(x.final){micro.fil.push(x);if(micro.fil.length>30)micro.fil.shift()}
  entendre(x,t);
}

/* ---------- Une récitation à l'écran ----------
 * ses : {versets, cles, niveau, plein, amorce, tour, seance, base[], conclu}. Sur la carte, un verset à la fois ; en plein écran, tout le passage. */
function seance(apres=0){
  if(!ses.seance){ses.seance=Seance.ouvrir(ses.versets,{lexique,situer:ses.coran?situer:null,souffle:R().souffle,apres,debut:now()});for(let w=0;w<ses.amorce;w++)ses.seance.juste(w)}
  return ses.seance;
}
const cache=(w,m)=>!ses.seance?.vu(w)&&(ses.niveau>=3?w>=ses.amorce:ses.niveau===2&&(m+ses.tour)%3===1);
function texte(){
  let w=0;
  return ses.versets.map((v,iv)=>{
    const n=ses.coran?+v.cle.split(':')[1]:0;ses.base[iv]=w;
    if(!ses.plein&&iv!==ses.iv){w+=v.mots.length;return ''}
    const html=v.mots.map((m,j)=>`<span class="ap-m${cache(w,j)?' ap-cache':''}" data-w="${w++}"><i>${e(m.t)}</i></span>`).join(' ');
    return `<span class="ap-v" data-v="${iv}">${html}${n?` <b class="ap-n">۝${KC.chiffres(n)}</b>`:''}</span>`;
  }).join(' ');
}
function mot(w){return main.querySelector(`.ap-m[data-w="${w}"]`)}
function reveler(w,comment){
  const x=mot(w);if(!x)return;
  delete x.dataset.l;
  if(x.classList.contains('ap-cache')){x.classList.remove('ap-cache');x.classList.add(comment==='aide'?'ap-aide':'ap-vu')}
  else if(comment==='voix')x.classList.add('ap-lu');
  if(ses.plein&&comment!=='silence')x.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function lettre(w){const x=mot(w);if(x&&x.classList.contains('ap-cache'))x.dataset.l=ses.seance.W[w].k[0]||''}
function entendre(x,t){
  if(ses.conclu)return;
  if(ses.libre){if(x.final||AsrText.words(x.texte).length>=7)chercher(x);return}
  const r=seance().recevoir(x,t);if(!r)return;
  for(const w of r.nouveaux)reveler(w,'voix');
  if(r.derive&&r.derive.cle&&ses.coran)ailleurs(r.derive.cle);
  else if(r.nouveaux.length)$('#ap-ailleurs')?.setAttribute('hidden','');
  if(!ses.plein){suivreCarte(x.final);return}
  avancer();
  if(ses.seance.fini)fini();
}
/* Sur la carte : le verset affiché est dit ; on attend la fin de la phrase au micro pour en juger, puis on passe au suivant. */
function suivreCarte(net){
  const s=ses.seance;if(!s||ses.conclu||ses.attend||!s.finis.has(ses.iv))return;
  if(ses.iv>=ses.versets.length-1){fini();return}
  if(!micro.actif){conclure();return}
  if(!ses.ditA)ses.ditA=now();
  if(net||now()-ses.ditA>3.5)passer();
}
function passer(){
  const b=ses.seance.bilan(),iv=ses.iv,c=etat[ses.quoi];
  solder(b);
  if(b.endroits.some(p=>p.v===iv)){conclure();return}
  if(!noterVerset(iv,b))ses.dettes.push(iv);
  ses.iv++;ses.ditA=0;c.i++;ecrire();
  const carte=$('#ap-carte');carte.classList.remove('ap-eclat');void carte.offsetWidth;carte.classList.add('ap-eclat');
  peindreCarte();suivreCarte(false);
}
const haut=()=>ses.niveau>=3?3:2;
function noterVerset(iv,b){const n=b.notes.find(x=>x.cle===ses.versets[iv].cle);if(!n)return false;if(ses.niveau>=2){M.noter(etat,n.cle,Math.min(haut(),n.note),jour(),n.mots);ecrire();rafraichir()}return true}
/* Un verset passé avant que le micro ait fini sa phrase est noté dès que le bilan le connaît. */
function solder(b){ses.dettes=ses.dettes.filter(iv=>!noterVerset(iv,b))}
function battre(){
  if(!ses?.seance||!micro.pret||ses.conclu)return;
  if(ses.ditA){suivreCarte(false);return}
  const r=ses.seance.battre(now());if(!r)return;
  if(r.degre===1)lettre(r.w);else{reveler(r.w,'aide');if(ses.plein){avancer();if(ses.seance.fini)fini()}else suivreCarte(false)}
}
function avancer(){const p=$('#ap-avance');if(p&&ses.plein&&ses.versets.length>1&&!(plan?.passages?.length>1))p.textContent=`${ses.seance.finis.size} / ${ses.versets.length}`}
function ailleurs(cle){
  const z=$('#ap-ailleurs');if(!z)return;const [s,a]=cle.split(':').map(Number);
  z.innerHTML=`<span>Tu sembles réciter <strong>${e(sourate(s).name)} ${a}</strong>.</span><button type="button" data-ap="aller" data-cle="${cle}">Y aller</button>`;z.hidden=false;
}
/* Le dernier verset est dit : on laisse le micro finir sa phrase, puis on conclut. */
function fini(){
  if(ses.conclu||ses.attend)return;
  if(micro.actif){ses.attend=true;fermerMicro(false);setTimeout(()=>{if(ses?.attend){ses.attend=false;conclure()}},2500)}else conclure();
}
/* Ce que la récitation laisse dans la mémoire. Seul ce qui a été dit texte caché compte ; « C'était juste » refait le compte depuis l'état d'avant. */
function enregistrer(){
  if(ses.niveau<2)return;
  const j=jour(),c=ses.conclu;
  if(c.avant){for(const [k,r] of c.avant.versets)if(r)etat.versets[k]=r;else delete etat.versets[k];if(c.avant.jour)etat.jours[j]=c.avant.jour;else delete etat.jours[j]}
  const seul=c.iv===undefined?null:ses.versets[c.iv].cle;
  const notes=(c.soi?ses.versets.map(v=>({cle:v.cle,note:c.note,mots:[]})):c.b.notes).filter(n=>!seul||n.cle===seul);
  c.avant={versets:notes.map(n=>[n.cle,etat.versets[n.cle]&&[...etat.versets[n.cle]]]),jour:etat.jours[j]||0};
  for(const n of notes)M.noter(etat,n.cle,Math.min(haut(),n.note),j,n.mots);
  ecrire();rafraichir();
}
function conclure(){
  if(!ses||ses.conclu)return;
  const s=seance(),b=s.bilan(),soi=!s.ecoutes;
  ses.conclu={b,soi,avant:null,note:-1,iv:ses.plein?undefined:ses.iv};
  if(!soi){if(!ses.plein)solder(b);enregistrer()}
  if(micro.actif)fermerMicro(false);
  peindreVerdict();
}
const ici=()=>{const {b,iv}=ses.conclu;return b.endroits.filter(p=>iv===undefined||p.v===iv)};
function verdict(){
  const {b,soi,note}=ses.conclu;
  if(soi)return note>=0?`<p class="ap-v-titre">C’est noté. ${note===3?'Ce verset reviendra plus tard.':'Ce verset reviendra bientôt.'}</p>`
    :`<p class="ap-v-titre">Compare avec ce que tu as récité.</p><div class="ap-soi">${[[3,'Je le savais'],[2,'Avec une hésitation'],[0,'À revoir']].map(([n,t])=>`<button type="button" data-ap="soi" data-note="${n}">${t}</button>`).join('')}</div>`;
  const la=ici();
  const lignes=la.map((p,k)=>{
    const v=ses.versets[p.v],d=ses.base[p.v],a=Math.max(d,p.a-4),z=Math.min(d+v.mots.length-1,p.b+3);
    let t='';for(let w=a;w<=z;w++)t+=`${w>a?' ':''}<span${w>=p.a&&w<=p.b?' class="ap-ici"':''}>${e(v.mots[w-d].t)}</span>`;
    const quoi=p.type==='autre'&&p.entendu?`J’ai entendu « <bdi lang="ar">${e(p.entendu)}</bdi> »`:p.type==='hesite'?`Un arrêt${p.secondes?' de '+Math.round(p.secondes)+' s':''} avant ce mot`:p.type==='repris'?'Repris plusieurs fois':p.type==='aide'?'Soufflé':'Je n’ai pas entendu ces mots';
    return `<li data-type="${p.type}"><p class="ap-coran" lang="ar" dir="rtl">${a>d?'… ':''}${t}${z<d+v.mots.length-1?' …':''}</p><div><small>${ses.coran?e(v.cle.replace(':',' : '))+' · ':''}${quoi}</small>${Seance.GRAVES.includes(p.type)?`<button type="button" data-ap="juste" data-k="${k}">C’était juste</button>`:''}</div></li>`;
  }).join('');
  const n=la.length,entier=ses.plein?ses.seance.fini:ses.seance.finis.has(ses.iv);
  return `<p class="ap-v-titre">${n?`${n>1?n+' endroits':'Un endroit'} à vérifier`:entier?(ses.niveau<2?'Lu en entier. Cache le texte pour le réciter de mémoire.':(ses.plein?ses.versets.length>1:ses.iv>0)?'Passage récité. Rien à signaler.':'Verset récité.'):'Récitation arrêtée avant la fin.'}</p>
    ${ses.plein&&b.total?`<p class="ap-v-compte">${b.dits} mot${b.dits>1?'s':''} entendu${b.dits>1?'s':''} sur ${b.total}</p>`:''}
    ${n?`<ul class="ap-endroits">${lignes}</ul><p class="ap-note">Le micro vérifie les mots, pas le tajwîd ni les voyelles. En cas de doute, ton maître tranche.</p>`:''}`;
}
function peindreVerdict(){
  const z=$('#ap-verdict');if(!z||!ses?.conclu)return;
  const c=!ses.plein&&etat[ses.quoi],{soi,note,b}=ses.conclu,choisi=!soi||note>=0;
  const or=(a,t,d='')=>`<button type="button" class="ap-or" data-ap="${a}"${d}>${t} ${icon('arrow',15)}</button>`;
  const boutons=!choisi?'':ses.plein
    ?`<button type="button" data-ap="encore">Recommencer</button>${!soi&&ici().length?`<button type="button" data-ap="envoyer">${icon('partager',16)} Envoyer à mon maître</button>`:''}${or('continuer',plan&&plan.k+1<plan.passages.length?'Passage suivant':'Terminer')}`
    :`<button type="button" data-ap="encore">Reprendre ce verset</button>${c.i<c.b?or('pas',ses.coran?'Verset suivant':'Ligne suivante',' data-d="1"'):c.b>c.a&&ses.coran?or('enchainer','Enchaîner tout le passage'):''}`;
  z.innerHTML=verdict()+(boutons?`<div class="ap-suite">${boutons}</div>`:'');z.hidden=false;
  $('#ap-invite')?.setAttribute('hidden','');$('#ap-ailleurs')?.setAttribute('hidden','');
  for(const x of main.querySelectorAll('#ap-texte .ap-cache')){x.classList.remove('ap-cache');x.classList.add('ap-tu');delete x.dataset.l}
  for(const x of main.querySelectorAll('#ap-texte .ap-signe'))x.classList.remove('ap-signe');
  if(!soi)for(const p of ici())for(let w=p.a;w<=p.b;w++)mot(w)?.classList.add('ap-signe');
  if(ses.plein)z.scrollIntoView({block:'nearest'});
}
function rapport(){
  const {b}=ses.conclu,l=[`TURÂTH · Ma récitation${plan?.titre?' · '+plan.titre:''}`,`${b.dits} mots entendus sur ${b.total}.`];
  if(ici().length)l.push('','À vérifier :',...ici().map(p=>{const v=ses.versets[p.v],d=ses.base[p.v];return `• ${v.cle} : ${v.mots.slice(p.a-d,p.b-d+1).map(m=>m.t).join(' ')} (${p.type==='autre'?'un autre mot entendu':p.type==='hesite'?'un arrêt':p.type==='repris'?'repris':p.type==='aide'?'soufflé':'pas entendu'})`}));
  l.push('','Le micro vérifie les mots, pas le tajwîd.');return l.join('\n');
}

/* ---------- La carte : un verset à la fois ---------- */
let tourCarte=0;const tours=new Map(),coins=()=>typeof PatrimoineScenes==='undefined'?'':`<span class="ap-filet" aria-hidden="true">${PatrimoineScenes.coins}</span>`;
const INVITES=['Écoute, puis répète à voix haute.','Lis à voix haute : les mots s’éclairent quand ils sont entendus.','Récite, ou touche un mot caché pour le révéler.','Récite, ou touche pour révéler la suite.'];
function carte(quoi){
  const c=etat[quoi];
  return `<section class="ap-carte" id="ap-carte" data-quoi="${quoi}">${coins()}
    <div class="ap-haut"><span class="ap-pastille" id="ap-ou"></span><button type="button" class="ap-niveau" data-ap="niveaux" aria-expanded="false" aria-controls="ap-niveaux">${dessin(c.niveau>=3?'voile':'oeil',17)} <span>${NIVEAUX[Math.min(3,c.niveau)][0]}</span></button></div>
    <div class="ap-niveaux" id="ap-niveaux" hidden>${NIVEAUX.map(([n,x],i)=>i<4||!c.livre?`<button type="button" data-ap="niveau" data-n="${i}" aria-pressed="${i===Math.min(3,c.niveau)}"><strong>${n}</strong><small>${x}</small></button>`:'').join('')}</div>
    <div class="ap-texte ap-coran" id="ap-texte" lang="ar" dir="rtl"></div>
    <p class="ap-invite" id="ap-invite"></p>
    <div class="ap-ailleurs" id="ap-ailleurs" hidden></div>
    <div class="ap-verdict" id="ap-verdict" hidden></div>
    <div class="ap-commandes">
      <span class="ap-cote">${c.livre?'':`<button type="button" data-ap="ecouter" aria-pressed="false" aria-label="Écouter le récitant">${icon('play',17)} <span>×${R().fois}</span></button>
      <button type="button" data-ap="vitesse" aria-label="Vitesse de l’écoute">${String(R().vitesse).replace('.',',')}×</button>`}</span>
      <button type="button" class="ap-micro" data-ap="micro" aria-pressed="false" aria-label="Réciter au micro">${icon('micro',30)}</button>
      <span class="ap-cote"><button type="button" data-ap="indice">${dessin('idee',17)} <span>Indice</span></button></span>
    </div>
    <p class="ap-micro-etat" id="ap-micro-etat"></p>
    <div class="ap-pas"><button type="button" data-ap="pas" data-d="-1">${icon('back',15)} Précédent</button><button type="button" class="ap-jumeau" data-ap="jumeau" id="ap-jumeau" hidden></button><button type="button" data-ap="pas" data-d="1">Suivant ${icon('arrow',15)}</button></div>
    <div class="ap-compare" id="ap-compare" hidden></div>
  </section>`;
}
async function monterCarte(quoi,apres=0){
  const c=etat[quoi],moi=++tourCarte;if(!c||!$('#ap-carte'))return;
  let l=[],titre='';
  try{l=await versets({...c,a:c.i,b:Math.min(c.b,c.i+19)});if(c.livre)titre=(await ficheLivre(c.livre))?.titre||'Texte'}catch{}
  if(moi!==tourCarte||!$('#ap-carte'))return;
  if(!l.length){$('#ap-texte').innerHTML='';$('#ap-invite').textContent=c.livre?'Ce texte n’est plus dans tes livres.':'Ce verset n’a pas pu être lu.';ses=null;return}
  ses={versets:l,coran:!c.livre,niveau:l[0].arabe===false?Math.min(1,c.niveau):Math.min(3,c.niveau),plein:false,amorce:0,tour:tours.get(l[0].cle)||0,base:[],quoi,titre,iv:0,ditA:0,dettes:[],seance:null,conclu:null};
  $('#ap-carte').classList.remove('ap-eclat');$('#ap-carte').dataset.niveau=ses.niveau;
  if(apres)seance(apres);
  peindreCarte();
}
/* Le verset affiché, ses repères et ses boutons. */
function peindreCarte(){
  const c=etat[ses.quoi],v=ses.versets[ses.iv],moi=tourCarte;
  $('#ap-texte').innerHTML=texte();$('#ap-texte').classList.toggle('ap-latin',v.arabe===false);
  $('#ap-verdict').hidden=true;$('#ap-compare').hidden=true;$('#ap-ailleurs').hidden=true;$('#ap-jumeau').hidden=true;
  const inv=$('#ap-invite');inv.hidden=false;inv.textContent=ses.niveau>=2&&!pont()?'Récite de mémoire, puis touche pour révéler.':INVITES[ses.niveau];
  $('#ap-ou').textContent=c.livre?`${ses.titre} · ligne ${c.i} / ${c.b}`:`${sourate(c.s).name} · verset ${c.i} / ${sourate(c.s).count}`;
  for(const b of main.querySelectorAll('.ap-pas [data-ap=pas]'))b.disabled=+b.dataset.d<0?c.i<=c.a:c.i>=c.b;
  for(const b of main.querySelectorAll('.ap-chips [data-n]')){b.setAttribute('aria-current',String(+b.dataset.n===c.i));if(!c.livre)b.dataset.etat=M.etat(etat.versets[c.s+':'+b.dataset.n],jour())}
  /* La pastille du verset reste visible dans sa rangée, sans faire bouger la page. */
  const ch=main.querySelector('.ap-chips [aria-current=true]'),rg=ch?.parentElement;
  if(ch){const a=ch.getBoundingClientRect(),b=rg.getBoundingClientRect();rg.scrollLeft+=a.left-b.left-(b.width-a.width)/2}
  peindreSon();peindreMicro();
  if(ses.coran)setTimeout(()=>{if(moi!==tourCarte||ses?.versets[ses.iv]!==v)return;const j=reperage().jumeaux(v.cle,1)[0],b=$('#ap-jumeau');if(!b||!j)return;const [s,a]=j.cle.split(':');b.dataset.cle=j.cle;b.textContent=`Proche de ${sourate(+s).name} ${a}`;b.hidden=false},60);
}
/* Deux versets qui se ressemblent, côte à côte : ce qui change est souligné. */
function comparer(autre){
  const z=$('#ap-compare'),moi=ses.versets[ses.iv].cle,c=corpus(),[x,y]=[moi,autre].map(k=>c.byKey(k)),[dx,dy]=reperage().differences(x.ar,y.ar);
  const ligne=(v,d)=>`<p class="ap-coran" lang="ar" dir="rtl">${Oreille.mots(v.ar).map((m,i)=>`<span${d.includes(i)?' class="ap-ici"':''}>${e(m.t)}</span>`).join(' ')}</p><small>${e(sourate(v.s).name)} ${v.a}</small>`;
  z.innerHTML=`<p class="ap-v-titre">Deux versets proches : ce qui change est souligné.</p>${ligne(x,dx)}${ligne(y,dy)}`;z.hidden=!z.hidden;
}

/* ---------- La récitation en plein écran ---------- */
let plan=null;
function lancer(p){plan={k:0,niveau:3,amorce:0,retour:'apprendre',...p};if(ecran().id==='recitation')route();else location.hash='#apprendre/recitation'}
function recitation(){
  if(!plan){queueMicrotask(()=>location.replace('#apprendre'));return ''}
  return `<section class="ap ap-plein"><header class="ap-tete"><a class="ap-carre" href="#${plan.retour}" aria-label="Fermer la récitation">${icon('close',22)}</a><h1 id="ap-titre">${e(plan.titre||'Récitation')}</h1><span class="ap-compte" id="ap-avance"></span></header>
    <div class="ap-scene">${coins()}<div class="ap-texte ap-coran" id="ap-texte" lang="ar" dir="rtl"></div><p class="ap-invite" id="ap-invite"></p>
      <div class="ap-ailleurs" id="ap-ailleurs" hidden></div><div class="ap-verdict" id="ap-verdict" hidden></div></div>
    <div class="ap-bas"><button type="button" data-ap="indice">${dessin('idee',18)} <span>Indice</span></button>
      <button type="button" class="ap-micro" data-ap="micro" aria-pressed="false" aria-label="Réciter au micro">${icon('micro',30)}</button>
      <button type="button" data-ap="fini">${icon('coche',18)} <span>J’ai fini</span></button></div>
    <p class="ap-micro-etat" id="ap-micro-etat"></p></section>`;
}
async function monterPlein(depuis){
  const moi=++tourCarte,p=plan?.passages?.[plan.k];
  if(plan?.libre&&!p){ses={libre:true,plein:true,versets:[],base:[]};$('#ap-invite').textContent=pont()?'Commence à réciter, n’importe où dans le Coran : je retrouve le passage.':'Cette écoute se fait dans l’application Android.';peindreMicro();return}
  if(!p)return;
  let l=[];try{l=await versets(p)}catch{}
  if(moi!==tourCarte||!$('#ap-texte'))return;
  ses={versets:l,coran:!p.livre,niveau:plan.niveau,plein:true,amorce:plan.amorce,tour:0,base:[],seance:null,conclu:null};
  $('#ap-texte').innerHTML=texte();$('#ap-verdict').hidden=true;$('#ap-ailleurs').hidden=true;
  $('#ap-titre').textContent=p.livre?plan.titre:nomPassage(p);
  const inv=$('#ap-invite');inv.hidden=false;inv.textContent=plan.amorce?'Continue à partir de ces mots.':pont()?'Récite : les mots se révèlent au fil de ta voix.':'Récite de mémoire, puis touche pour révéler.';
  avancerPlein();peindreMicro();
  if(depuis!==undefined){const t=now();for(const x of [...micro.fil])if(x.fin>=depuis-.01&&ses&&!ses.conclu)entendre(x,t)}
}
function avancerPlein(){const z=$('#ap-avance');if(z&&plan?.passages)z.textContent=plan.passages.length>1?`${plan.k+1} / ${plan.passages.length}`:ses?.versets.length>1?`0 / ${ses.versets.length}`:''}
/* « Je te suis » : dès que la voix ne peut désigner qu'un seul endroit du Coran, le passage s'ouvre et reprend ce qui vient d'être dit. */
function chercher(x){
  if(AsrText.words(x.texte).length<5)return;
  if(plan.trouve)return;const r=reperage().certain(x.texte);if(!r)return;plan.trouve=true;
  const v=corpus().byId(r.v),S=sourate(v.s);
  plan.passages=[{s:v.s,a:v.a,b:Math.min(S.count,v.a+19)}];plan.k=0;plan.titre=`${S.name} ${v.a}`;
  monterPlein(x.debut);
}

/* ---------- Les pages ---------- */
const pluriel=(n,un,des)=>`${n} ${n>1?des:un}`;
const lampe=()=>{const n=M.regularite(etat,jour());return `<span class="ap-lampe" role="img"${n?'':' hidden'} aria-label="${pluriel(n,'jour d’étude','jours d’étude')} sur les trente derniers">${dessin('lampe',17)} ${n} j</span>`};
/* Après une récitation : le compteur de jours et l'objectif suivent, sans recharger l'écran. */
function rafraichir(){
  const l=$('.ap-lampe'),o=$('.ap-objectif');
  if(l)l.outerHTML=lampe();
  if(o){o.outerHTML=objectif();const j=$('.ap-jauge');if(j)j.style.setProperty('--part',j.dataset.part+'%')}
}
const tete=(titre,retour='home')=>`<header class="ap-tete"><a class="ap-carre" href="#${retour}" aria-label="Retour">${icon('back',22)}</a><h1>${titre}</h1>${lampe()}<a class="ap-carre" href="#apprendre/reglages" aria-label="Réglages de l’apprentissage">${icon('reglages',22)}</a></header>`;
function segments(ici){
  const n=dus().reduce((t,p)=>t+p.cles.length,0);
  return `<nav class="ap-segments" aria-label="Rubriques de l’apprentissage">${[['apprendre','Coran'],['apprendre/khassaides','Khassaïdes'],['apprendre/revisions','Révisions']].map(([h,t])=>`<a href="#${h}"${h===ici?' aria-current="page"':''}>${h===ici?dessin('etoile',15):''}<span>${t}</span>${h.endsWith('revisions')&&n?`<b>${n}</b>`:''}</a>`).join('')}</nav>`;
}
const dus=()=>M.passages(etat,jour(),{seulement:k=>/^\d/.test(k)});
function objectif(){
  const j=jour(),n=etat.jours[j]||0,o=etat.objectif,part=o?Math.min(100,Math.round(100*n/o)):0;
  const jours=M.semaine(etat,j).map((d,i)=>`<li class="${d.plein?'ap-fait':d.n?'ap-demi':''}${d.aujourdhui?' ap-jour':''}"><span>${'LMMJVSD'[i]}</span><i>${d.plein?icon('coche',14):''}</i></li>`).join('');
  return `<section class="ap-objectif">${o?`<div class="ap-o-haut"><p><strong>Objectif du jour</strong> · ${n} / ${pluriel(o,'verset','versets')}</p><b>${part}%</b></div><div class="ap-jauge" data-part="${part}"><i></i></div>`
    :`<div class="ap-o-haut"><p><strong>Cette semaine</strong>${n?' · '+pluriel(n,'verset','versets')+' aujourd’hui':''}</p><a href="#apprendre/reglages">Choisir un objectif</a></div>`}
    <ol class="ap-semaine" aria-label="Les jours d’étude de la semaine">${jours}</ol></section>`;
}
const mode=(action,titre,sous,bouton,or,off)=>`<div class="ap-mode"><span class="ap-rosette">${dessin('etoile',28)}</span><div><strong>${titre}</strong><small>${sous}</small></div><button type="button" data-ap="${action}" class="${or?'ap-or':'ap-doux'}"${off?' disabled':''}>${bouton} ${icon('arrow',15)}</button></div>`;
const rubrique=t=>`<div class="ap-rubrique"><i></i><h2>${t}</h2><i></i></div>`;
const duree=p=>p.cles.reduce((t,k)=>t+1+.55*(corpus().byKey(k)?.ar.split(' ').length||8),0);
function invitation(){
  const v=Quran.reading().current,l=[[1,1,7],[114,1,6],[112,1,4],[67,1,5],[36,1,12],[18,1,10]];
  const choix=(s,a,b,t)=>`<button type="button" data-ap="prendre" data-s="${s}" data-a="${a}" data-b="${b}"><strong>${t||e(sourate(s).name)}</strong><small lang="ar" dir="rtl">${sourate(s).ar}</small><span>${a===b?'verset '+a:`versets ${a} à ${b}`}</span></button>`;
  return `<section class="ap-carte ap-debut">${coins()}<h2>Que veux-tu apprendre ?</h2><p>Choisis un passage court. Tu l’écoutes, tu le lis, puis tu le récites : l’application suit ta voix et te dit ce qui reste à vérifier.</p>
    <div class="ap-choix">${l.map(x=>choix(...x)).join('')}${v&&(v.s>1||v.a>1)?choix(v.s,v.a,Math.min(sourate(v.s).count,v.a+4),'Là où je lis'):''}</div>
    <a class="ap-or" href="#apprendre/choisir">Choisir une sourate ${icon('arrow',15)}</a></section>`;
}
function chips(c){
  const j=jour();let h='';
  for(let n=c.a;n<=c.b;n++){const x=M.etat(etat.versets[c.s+':'+n],j);h+=`<button type="button" data-ap="verset" data-n="${n}" data-etat="${x}" aria-current="${n===c.i}" aria-label="Verset ${n}${x?', '+{fragile:'fragile',cours:'en cours',solide:'solide'}[x]:''}">${n}</button>`}
  return `<section class="ap-passage"><div class="ap-p-haut"><p><strong>Ton passage</strong> · ${e(nomPassage(c))} · ${R().lecture==='w'?'Warsh':'Hafs'}</p><a href="#apprendre/choisir">Changer</a></div><div class="ap-chips">${h}</div>
    <p class="ap-legende"><span data-etat="fragile"></span>fragile <span data-etat="cours"></span>en cours <span data-etat="solide"></span>solide</p></section>`;
}
function coran(){
  const c=etat.cours,r=c?M.eclair(etat,jour(),duree):null,n=r?r.passages.length:0;
  return `<section class="ap">${tete('Apprentissage')}${segments('apprendre')}${objectif()}
    ${c?carte('cours'):invitation()}
    ${c?`${rubrique('Modes rapides')}
    ${mode('enchainer','Récitation à l’aveugle','Tout le passage : les mots se révèlent au fil de ta voix','Lancer',true)}
    ${mode('eclair','Révision éclair · 3 min',n?pluriel(n,'passage à consolider','passages à consolider'):'Rien à revoir pour l’instant','Réviser',false,!n)}
    ${pont()?mode('libre','Je te suis','Récite où tu veux dans le Coran : je retrouve le passage','Écouter',false):''}
    ${chips(c)}`:''}
    <p class="ap-pied">Le micro reste sur l’appareil : aucun son n’est gardé ni envoyé. Il vérifie les mots, pas le tajwîd ni les voyelles.</p></section>`;
}
async function khassaidesListe(){
  const z=$('#ap-livres');if(!z)return;let l=[];
  try{if(typeof Oeuvres==='object')l=(await Oeuvres.liste()).filter(f=>f.vers?.length).map(f=>({id:'oe_'+f.id,titre:f.titre,auteur:Oeuvres.maitre(f),n:f.vers.length,vers:true}))}catch{}
  try{l.push(...(await Livres.liste()).filter(f=>f.type==='texte'))}catch{}
  if(!$('#ap-livres'))return;
  z.innerHTML=l.length?l.map(f=>`<a class="ap-livre" href="#apprendre/livre/${e(f.id)}"><span class="ap-rosette">${dessin('etoile',26)}</span><span><strong>${e(f.titre)}</strong><small>${e(f.auteur||'')}${f.auteur?' · ':''}${f.vers?pluriel(f.n,'vers','vers'):pluriel(f.n||0,'passage','passages')}</small></span>${icon('arrow',17)}</a>`).join('')
    :`<div class="ap-vide">${icon('library',40)}<p><strong>Aucun texte pour l’instant.</strong></p><p>Ajoute une khassida ou un poème en texte : tu pourras l’apprendre ici, vers par vers.</p><a class="ap-or" href="#${present('oeuvres')?'oeuvres':'livres'}/ajouter">Ajouter un texte ${icon('arrow',15)}</a></div>`;
}
function khassaides(){
  const c=etat.khassida;
  return `<section class="ap">${tete('Apprentissage')}${segments('apprendre/khassaides')}
    ${c?carte('khassida')+`<p class="ap-pied">Pour les khassaïdes, le micro est à l’essai : il a été formé sur la récitation du Coran. Toucher les mots marche toujours.</p>`:''}
    ${rubrique('Mes textes')}<div class="ap-livres" id="ap-livres"></div></section>`;
}
function juz(){
  const j=jour(),c=corpus(),t=Array.from({length:30},()=>({fragile:0,cours:0,solide:0}));
  for(const [k,r] of Object.entries(etat.versets)){const v=c.byKey(k),x=v&&M.etat(r,j);if(x)t[c.division('juz',v.i)-1][x]++}
  return `<ol class="ap-juz" aria-label="Ce que tu as appris, juz par juz">${t.map((x,i)=>{const n=x.fragile+x.cours+x.solide,[a,b]=c.data.juz[i];return `<li data-etat="${!n?'':x.fragile>n/3?'fragile':x.solide>=n/2?'solide':'cours'}" data-part="${Math.max(n?14:0,Math.round(100*n/(b-a+1)))}" aria-label="Juz ${i+1} : ${pluriel(n,'verset','versets')}"><i></i><span>${i+1}</span></li>`}).join('')}</ol>`;
}
const ligne=(p,bouton='Réciter')=>`<li><div><strong>${e(sourate(+p.s).name)} ${p.a===p.b?p.a:p.a+'–'+p.b}</strong><small>${pluriel(p.cles.length,'verset','versets')}${p.fragiles?' · '+pluriel(p.fragiles,'mot fragile','mots fragiles'):''}</small></div><a href="#quran/${p.s}:${p.a}" aria-label="Lire ce passage">${icon('quran',19)}</a><button type="button" class="ap-doux" data-ap="reviser" data-p="${p.s}:${p.a}:${p.b}">${bouton}</button></li>`;
function revisions(source){
  const j=jour(),l=dus(),total=Object.keys(etat.versets).filter(k=>/^\d/.test(k)).length,v=M.aVenir(etat,j,7),max=Math.max(1,...v);
  let direct='';
  if(source){
    const c=corpus(),cles=[...new Set(QuranLive.lastKeys(source==='marques'))].filter(k=>c.byKey(k)).sort(M.ordre),e2={versets:Object.fromEntries(cles.map(k=>[k,[1,0,1]]))},g=M.passages(e2,j,{tout:true}).sort((a,b)=>M.ordre(a.cles[0],b.cles[0]));
    direct=rubrique(source==='marques'?'Mes repères du Direct':'Après le Direct')+(g.length?`<ul class="ap-liste">${g.map(p=>ligne(p)).join('')}</ul>`:`<p class="ap-rien">Aucun verset à reprendre : la séance du Direct s’efface à la fermeture de l’application.</p>`);
  }
  return `<section class="ap">${tete('Apprentissage')}${segments('apprendre/revisions')}${direct}
    ${rubrique('Aujourd’hui')}
    ${l.length?`<ul class="ap-liste">${l.slice(0,12).map(p=>ligne(p)).join('')}</ul>${l.length>1?`<button type="button" class="ap-or ap-large" data-ap="tout">Tout réviser, le plus fragile d’abord ${icon('arrow',15)}</button>`:''}`
      :`<p class="ap-rien">${total?'Rien à revoir aujourd’hui. Ce que tu as appris reviendra ici au bon moment.':'Ce que tu apprends reviendra ici, juste avant que tu ne l’oublies.'}</p>`}
    ${total?`${mode('interroge','Interroge-moi','Un verset au hasard parmi ceux que tu connais : tu continues','Commencer',false)}
    ${rubrique('Les sept prochains jours')}<ol class="ap-avenir">${v.map((n,i)=>`<li data-part="${Math.round(100*n/max)}"><b>${n||''}</b><i></i><span>${i?new Intl.DateTimeFormat('fr-FR',{weekday:'narrow'}).format(new Date((j+i)*864e5)):'auj.'}</span></li>`).join('')}</ol>
    ${rubrique('Ma mémoire du Coran')}${juz()}<p class="ap-legende"><span data-etat="fragile"></span>fragile <span data-etat="cours"></span>en cours <span data-etat="solide"></span>solide · ${pluriel(total,'verset suivi','versets suivis')}</p>`:''}
    <details class="ap-deja"><summary>J’ai déjà appris une partie du Coran</summary>
      <form id="ap-deja"><p>Indique ce que tu connais déjà : l’application te le fera réviser peu à peu, sans tout demander le même jour.</p>
        ${formPassage(etat.cours?.s||78,1,0)}
        <label>Vérifier <select id="ap-rythme"><option value="10">10 versets par jour</option><option value="20" selected>20 versets par jour</option><option value="40">40 versets par jour</option></select></label>
        <button type="submit" class="ap-or">Ajouter à mes révisions</button></form></details></section>`;
}
function formPassage(s,a,b){
  const S=sourate(s);
  return `<label>Sourate<select id="ap-sourate">${QuranData.surahs.map(x=>`<option value="${x.id}"${x.id===s?' selected':''}>${x.id}. ${e(x.name)} · ${x.ar}</option>`).join('')}</select></label>
    <div class="ap-duo"><label>Du verset<input id="ap-de" type="number" inputmode="numeric" min="1" max="${S.count}" required value="${a}"></label><label>au verset<input id="ap-a" type="number" inputmode="numeric" min="1" max="${S.count}" required value="${b||S.count}"></label></div>`;
}
function choisir(){
  const c=etat.cours,v=Quran.reading().current,s=c?.s||v.s,S=sourate(s);
  return `<section class="ap">${tete('Choisir un passage','apprendre')}
    <form class="ap-form" id="ap-choisir"><p>Mieux vaut un passage court, bien su, qu’un long passage fragile. Cinq versets suffisent pour commencer.</p>
      ${formPassage(s,c?.a||1,c?.b||Math.min(S.count,5))}
      <fieldset><legend>Lecture</legend><div class="ap-options">${[['h','Hafs','La plus répandue'],['w','Warsh','Maghreb et Afrique de l’Ouest']].map(([k,t,x])=>`<label><input type="radio" name="lecture" value="${k}"${R().lecture===k?' checked':''}><span><strong>${t}</strong><small>${x}</small></span></label>`).join('')}</div></fieldset>
      <button type="submit" class="ap-or">Commencer ${icon('arrow',15)}</button></form></section>`;
}
const REGLES=[
  ['lecture','Lecture',{h:'Hafs',w:'Warsh'},'Le texte affiché et les récitants proposés.'],
  ['voix','Récitant',null,'L’écoute demande Internet ; tout le reste fonctionne sans connexion.'],
  ['fois','Répéter l’écoute',{1:'1 fois',2:'2',3:'3',5:'5',7:'7',10:'10'},''],
  ['vitesse','Vitesse de l’écoute',{0.7:'0,7×',0.85:'0,85×',1:'Normale',1.15:'1,15×'},''],
  ['seul','Silence pour répéter',{1:'Oui',0:'Non'},'Entre deux écoutes, le temps de redire le verset.'],
  ['souffle','Souffler quand je bloque',{0:'Jamais',3:'Après 3 s',5:'Après 5 s',8:'Après 8 s'},'D’abord la première lettre, puis le mot.'],
  ['objectif','Objectif du jour',{0:'Aucun',3:'3 versets',5:'5',10:'10',20:'20'},'Facultatif. Un jour manqué n’efface rien.']];
function reglages(){
  const r=R(),w=r.lecture==='w';
  return `<section class="ap">${tete('Réglages','apprendre')}
    ${REGLES.map(([k,t,o,x])=>{
      if(k==='voix')return `<fieldset class="ap-regle"><legend>${t}</legend><div><button type="button" class="ap-recitant" data-ap="recitant">${RecitantsFeuille.medaillon(maVoix())}<span dir="auto">${e(Recitants.titre(maVoix()))}</span><b>Changer</b></button></div><small>${x}</small></fieldset>`;
      const cle=k,val=k==='objectif'?etat.objectif:r[cle],opts=o;
      return `<fieldset class="ap-regle"><legend>${t}</legend><div>${Object.entries(opts).sort((a,b)=>o&&k!=='lecture'&&k!=='seul'?a[0]-b[0]:0).map(([v,n])=>`<button type="button" data-ap="regler" data-k="${cle}" data-v="${v}" aria-pressed="${String(val)===String(v)}">${e(n)}</button>`).join('')}</div>${x?`<small>${x}</small>`:''}</fieldset>`}).join('')}
    <fieldset class="ap-regle"><legend>Mes données</legend><div><a class="ap-doux" href="#parametres">${icon('garder',16)} Sauvegarder</a><button type="button" data-ap="effacer">Effacer mon apprentissage</button></div><small>Ce que tu as appris est gardé sur cet appareil et dans ta sauvegarde, nulle part ailleurs.</small></fieldset></section>`;
}
function page(id){
  const {suite}=ecran(),vers=h=>{queueMicrotask(()=>location.replace('#'+h));return ''};
  const m=/^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(id||'');
  if(m){const s=+m[1],a=+m[2],S=sourate(s);if(S&&a>=1&&a<=S.count){const b=Math.min(S.count,Math.max(a,+m[3]||a));etat.cours={s,a,b,i:a,niveau:etat.cours?.niveau??1};ecrire()}return vers('apprendre')}
  if(id==='livre'){const l=suite[1];if(l&&/^[\w-]{1,48}$/.test(l)){if(etat.khassida?.livre!==l)etat.khassida={livre:l,a:1,b:1,i:1,niveau:1};ecrire()}return vers('apprendre/khassaides')}
  switch(id){
    case undefined:case '':return coran();
    case 'khassaides':return khassaides();
    case 'revisions':return revisions('');
    case 'direct':case 'marques':return revisions(id);
    case 'choisir':return choisir();
    case 'reglages':return reglages();
    case 'recitation':return recitation();
    default:return vers('apprendre');
  }
}
function quitter(){taire();if(micro.actif)fermerMicro(true);clearInterval(battement);ses=null;tourCarte++}
function mount(p,id){
  quitter();
  if(p!=='apprendre')return;
  for(const x of main.querySelectorAll('.ap [data-part]'))x.style.setProperty('--part',x.dataset.part+'%');
  if(!id)monterCarte('cours');
  else if(id==='khassaides'){khassaidesListe();bornerLivre().then(()=>monterCarte('khassida'))}
  else if(id==='recitation'&&plan){monterPlein().then(()=>{if(plan?.auto&&pont()){plan.auto=false;ouvrirMicro()}})}
  const f=$('#ap-choisir')||$('#ap-deja');
  if(f){
    const s=$('#ap-sourate'),de=$('#ap-de'),a=$('#ap-a');
    s.onchange=()=>{const n=sourate(+s.value).count;de.max=a.max=n;de.value=1;a.value=f.id==='ap-deja'?n:Math.min(n,5);a.setCustomValidity('')};
    de.oninput=a.oninput=()=>a.setCustomValidity('');
    f.onsubmit=ev=>{
      ev.preventDefault();
      if(+de.value>+a.value){a.setCustomValidity('Le dernier verset doit suivre le premier.');a.reportValidity();return}
      const S=+s.value,x=+de.value,y=+a.value;
      if(f.id==='ap-deja'){const n=M.declarer(etat,Array.from({length:y-x+1},(_,i)=>S+':'+(x+i)),jour(),+$('#ap-rythme').value);ecrire();notice(n?`${pluriel(n,'verset ajouté','versets ajoutés')} : les vérifications s’étalent sur ${pluriel(Math.ceil(n/+$('#ap-rythme').value),'jour','jours')}.`:'Ces versets sont déjà suivis.');route();return}
      etat.reglages.lecture=f.elements.lecture.value==='w'?'w':'h';etat.cours={s:S,a:x,b:y,i:x,niveau:etat.cours?.niveau??0};ecrire();location.hash='#apprendre';
    };
  }
}
/* Un texte ajouté : le passage couvre toutes ses lignes. */
async function bornerLivre(){
  const c=etat.khassida;if(!c)return;let n=0;try{n=(await T().texte(c.livre)).length}catch{}
  if(!n){etat.khassida=null;ecrire();if(ecran().id==='khassaides')route();return}
  if(c.b!==n){c.b=n;c.i=Math.min(c.i,n);ecrire()}
}
function reprendre(memeTour){
  if(!ses)return;const micOuvert=micro.actif;
  if(ses.plein){monterPlein();return}
  const cle=ses.versets[ses.iv].cle;if(!memeTour)tours.set(cle,(tours.get(cle)||0)+1);
  monterCarte(ses.quoi,micOuvert?micro.fin:0);
}
main.addEventListener('click',ev=>{
  if(ecran().p!=='apprendre')return;
  const b=ev.target.closest('[data-ap]'),c=ses&&!ses.plein?etat[ses.quoi]:etat.cours;
  if(!b){
    /* Toucher un mot caché le révèle : seul, pour se vérifier ; micro ouvert, c'est une aide. */
    const z=ev.target.closest('#ap-texte');if(!z||!ses||ses.libre||ses.conclu)return;
    const x=(ses.niveau===2&&ev.target.closest('.ap-m.ap-cache'))||z.querySelector('.ap-m.ap-cache');if(!x)return;
    const w=+x.dataset.w;seance().montrer(w);reveler(w,micro.actif?'aide':'silence');
    if(!z.querySelector('.ap-m.ap-cache')){if(!micro.actif)conclure();else if(ses.plein)fini();else suivreCarte(false)}
    return;
  }
  const a=b.dataset.ap;
  switch(a){
    case 'micro':if(micro.actif){if(ses?.seance?.ecoutes&&!ses.conclu){ses.attend=true;fermerMicro(false);setTimeout(()=>{if(ses?.attend){ses.attend=false;conclure()}},2500)}else fermerMicro(false)}else{if(ses?.conclu)reprendre(true);ouvrirMicro()}break;
    case 'fini':if(!ses||ses.libre||ses.conclu)break;if(micro.actif){ses.attend=true;fermerMicro(false);setTimeout(()=>{if(ses?.attend){ses.attend=false;conclure()}},2500)}else conclure();break;
    case 'indice':{
      if(!ses||ses.libre||ses.conclu)break;const x=main.querySelector('#ap-texte .ap-m.ap-cache');
      if(!x){notice(ses.niveau<2?'Rien n’est caché à ce niveau.':'Tout est déjà révélé.');break}
      const w=+x.dataset.w;seance();if(x.dataset.l){ses.seance.montrer(w);reveler(w,'aide');if(!main.querySelector('#ap-texte .ap-m.ap-cache')){if(!micro.actif)conclure();else if(ses.plein)fini();else suivreCarte(false)}}else lettre(w);break;
    }
    case 'ecouter':if(son)taire();else if(ses?.versets[ses.iv||0])ecouter(ses.versets[ses.iv||0].cle);break;
    case 'vitesse':{const l=M.PERMIS.vitesse;etat.reglages.vitesse=l[(l.indexOf(R().vitesse)+1)%l.length];ecrire();b.textContent=String(R().vitesse).replace('.',',')+'×';if(son)son.a.playbackRate=R().vitesse;break}
    case 'niveaux':{const z=$('#ap-niveaux'),o=z.hidden;z.hidden=!o;b.setAttribute('aria-expanded',String(o));break}
    case 'niveau':{const n=+b.dataset.n;if(n===4){enchainer();break}c.niveau=n;ecrire();route();break}
    case 'pas':case 'verset':{const n=a==='pas'?c.i+ +b.dataset.d:+b.dataset.n;if(n<c.a||n>c.b)break;const ouvert=micro.actif;c.i=n;ecrire();monterCarte(ses?.quoi||'cours',ouvert?micro.fin:0);$('#ap-carte')?.scrollIntoView({block:'nearest'});break}
    case 'encore':reprendre();break;
    case 'juste':{const p=ici()[+b.dataset.k];if(!p)break;for(let w=p.a;w<=p.b;w++)ses.seance.juste(w);ses.conclu.b=ses.seance.bilan();enregistrer();peindreVerdict();break}
    case 'soi':ses.conclu.note=+b.dataset.note;enregistrer();peindreVerdict();break;
    case 'envoyer':partager(rapport(),'Ma récitation');break;
    case 'continuer':if(plan&&plan.k+1<plan.passages.length){plan.k++;monterPlein()}else location.hash='#'+(plan?.retour||'apprendre');break;
    case 'enchainer':enchainer();break;
    case 'eclair':{const r=M.eclair(etat,jour(),duree);if(r.passages.length)lancer({titre:'Révision éclair',passages:r.passages.map(p=>({s:+p.s,a:p.a,b:p.b})),auto:true})}break;
    case 'tout':lancer({titre:'Révision',passages:dus().map(p=>({s:+p.s,a:p.a,b:p.b})),retour:'apprendre/revisions',auto:true});break;
    case 'reviser':{const [s,x,y]=b.dataset.p.split(':').map(Number);lancer({titre:'Révision',passages:[{s,a:x,b:y}],retour:'apprendre/revisions',auto:true});break}
    case 'interroge':{
      const l=Object.keys(etat.versets).filter(k=>/^\d/.test(k));if(!l.length)break;
      const [s,x]=l[Math.floor(Math.random()*l.length)].split(':').map(Number);let y=x;while(y-x<2&&etat.versets[s+':'+(y+1)])y++;
      lancer({titre:'Interroge-moi',passages:[{s,a:x,b:y}],amorce:2,retour:'apprendre/revisions',auto:true});break;
    }
    case 'libre':lancer({titre:'Je te suis',libre:true,auto:true});break;
    case 'aller':{const [s,x]=b.dataset.cle.split(':').map(Number),S=sourate(s),fil=micro.fil.slice(-6);
      if(ses?.plein){plan.passages=[{s,a:x,b:Math.min(S.count,x+19)}];plan.k=0;monterPlein(fil[0]?.debut??0)}
      else{etat.cours={s,a:x,b:Math.min(S.count,x+Math.max(0,(c?.b||x)-(c?.a||x))),i:x,niveau:c?.niveau??3};ecrire();route()}break}
    case 'jumeau':comparer(b.dataset.cle);break;
    case 'prendre':etat.cours={s:+b.dataset.s,a:+b.dataset.a,b:+b.dataset.b,i:+b.dataset.a,niveau:0};ecrire();route();break;
    case 'recitant':{const c=etat.cours;RecitantsFeuille.choisir({valeur:maVoix(),lecture:R().lecture,verset:c&&[c.s,c.i],sourate:c?.s,ok:id=>{etat.reglages[R().lecture==='w'?'voixW':'voixH']=id;ecrire();if(ecran().p==='apprendre')route()}});break}
    case 'regler':{const k=b.dataset.k,v=b.dataset.v;if(k==='objectif')etat.objectif=+v;else etat.reglages[k]=M.PERMIS[k].find(x=>String(x)===v)??etat.reglages[k];etat=M.nettoyer(etat);ecrire();textes?.oublier();route();break}
    case 'effacer':if(b.dataset.sur){const r=etat.reglages;etat=M.vide();etat.reglages=r;ecrire();notice('Ton apprentissage est effacé de cet appareil.');route()}else{b.dataset.sur='1';b.textContent='Toucher encore pour tout effacer';b.classList.add('ap-danger')}break;
  }
});
function enchainer(){const c=etat.cours;if(!c){location.hash='#apprendre/choisir';return}lancer({titre:nomPassage(c),passages:[{s:c.s,a:c.a,b:c.b}],auto:true})}

const garde={nom:'apprentissage',
  lire:()=>Object.keys(etat.versets).length||etat.cours||etat.khassida||etat.objectif?etat:null,
  rendre(d){
    const x=M.nettoyer(d);
    for(const [k,r] of Object.entries(x.versets)){const m=etat.versets[k];if(!m||r[1]>m[1])etat.versets[k]=r}
    for(const [j,n] of Object.entries(x.jours))etat.jours[j]=Math.max(etat.jours[j]||0,n);
    etat.cours=etat.cours||x.cours;etat.khassida=etat.khassida||x.khassida;etat.objectif=etat.objectif||x.objectif;ecrire();
  },
  dire(d){const n=Object.keys(M.nettoyer(d).versets).length;return n?`Apprentissage : ${pluriel(n,'verset suivi','versets suivis')}`:'Apprentissage'}};
function accueil(){
  const n=dus().reduce((t,p)=>t+p.cles.length,0),c=etat.cours;if(!n&&!c)return '';
  return `<a class="ap-rappel" href="#apprendre${n?'/revisions':''}"><span class="t-disc">${icon('apprendre',24)}</span><span><small>Apprentissage</small><strong>${n?pluriel(n,'verset à revoir aujourd’hui','versets à revoir aujourd’hui'):`Reprendre ${e(sourate(c.s).name)}, verset ${c.i}`}</strong></span>${icon('arrow',18)}</a>`;
}
function cherche(mots){
  const r=Quran.recherche(mots);
  return [['Apprendre',[...r.sourates.slice(0,2).map(s=>utility(`apprendre/${s.id}:1-${Math.min(s.count,5)}`,'apprendre','Apprendre '+s.name,`Les ${Math.min(s.count,5)} premiers versets`)),...r.versets.slice(0,2).map(v=>utility('apprendre/'+v.key,'apprendre',`Apprendre ${sourate(v.s).name} ${v.a}`,v.fr||''))]]];
}
return {page,mount,garde,accueil,cherche,avant:()=>{},etat:()=>etat,sourate:(lecture,s)=>T().sourate(lecture,s)};
})();
