/* Mushaf Warsh dans l'application : les trente livrets imprimés, page par page, avec chaque verset sous le doigt. */
const Mushaf=(()=>{
  const CLE='turath.mushaf.1',L=MushafLivret,{esc,chiffres,NOMS,ARABE}=KC;
  const TEINTES={papier:['Papier','#1d1a14','#0b5c47','#a46a10'],blanc:['Blanc','#000','#0b5c47','#9a6109'],nuit:['Nuit','#efe6d0','#63b99e','#e3b75c']};
  const DESSINS={retour:'M15 5l-7 7 7 7',avance:'M9 5l7 7-7 7',plus:'M12 5v14M5 12h14',signet:'M7 4h10v16l-5-4-5 4z',liste:'M4 6h16M4 12h16M4 18h10',copier:'M9 9h11v11H9zM5 15H4V4h11v1',note:'M4 20l4-1L19 8l-3-3L5 16z',livre:'M12 6c-3-2-6-2-8-1v13c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1zM12 6v13',corbeille:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'};
  const ic=(n,s=22)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${DESSINS[n]}"/></svg>`;
  const bt=(f,x,c='',o='')=>`<button type="button" data-m="${f}" class="${c}" ${o}>${x}</button>`;
  const nom=s=>NOMS[s-1],nb=(n,s,p=s+'s')=>`${n} ${n>1?p:s}`;

  let mem=null,fiches=null,couvertures=new Map,root=null,vue='',livre=null,P=[],V=[],rang=0,zoom=1,mesure=null,choisi=null,apres=null,reveil=0,tour=0,occupe=false,part=null,venu='',main=0;
  const $=s=>root&&root.querySelector(s);
  const garder=()=>{try{localStorage.setItem(CLE,JSON.stringify(mem))}catch{}};
  function charger(){
    if(mem)return;
    let x={};try{x=JSON.parse(localStorage.getItem(CLE))||{}}catch{}
    mem={teinte:TEINTES[x.teinte]?x.teinte:'',pos:x.pos&&typeof x.pos==='object'?x.pos:{},der:Array.isArray(x.der)?x.der:null,signets:Array.isArray(x.signets)?x.signets.filter(Array.isArray):[],vu:!!x.vu};
  }
  const teinte=()=>mem.teinte||(document.documentElement.dataset.theme==='ivory'?'papier':'nuit');
  const fenetre=()=>'q-modal '+(teinte()==='nuit'?'q-night':'q-ivory');
  let dit=0;
  function dire(t){let e=document.getElementById('mu-dit');if(!e){e=document.createElement('p');e.id='mu-dit';e.className='km-dit';e.setAttribute('role','status');document.body.append(e)}e.textContent=t;e.classList.add('on');clearTimeout(dit);dit=setTimeout(()=>e.classList.remove('on'),1600+45*t.length)}

  /* ---- Rangement : une fiche légère par livret, et ses pages à part ---- */
  let base=null;
  const ouvrir=()=>base||(base=new Promise((oui,non)=>{const r=indexedDB.open('turath-mushaf-1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('fiches',{keyPath:'juz'});r.result.createObjectStore('pages')};r.onsuccess=()=>oui(r.result);r.onerror=()=>non(r.error)}).catch(e=>{base=null;throw e}));
  const faire=async(mode,f)=>{const d=await ouvrir();return new Promise((oui,non)=>{const t=d.transaction(['fiches','pages'],mode),r=f(t.objectStore('fiches'),t.objectStore('pages'));t.oncomplete=()=>oui(r&&r.result);t.onabort=t.onerror=()=>non(t.error||Error('Rangement interrompu'))})};
  async function lire(){
    if(fiches)return fiches;
    fiches=new Map;
    try{for(const f of await faire('readonly',a=>a.getAll()))fiches.set(f.juz,f)}catch{}
    return fiches;
  }
  const metas=()=>[...fiches.values()].sort((a,b)=>a.juz-b.juz).map(f=>f.meta);
  function image(j){
    const f=fiches.get(j);if(!f)return'';
    if(!couvertures.has(j))couvertures.set(j,URL.createObjectURL(new Blob([f.couverture],{type:'image/webp'})));
    return couvertures.get(j);
  }
  async function ajouter(fichiers){
    if(occupe||!fichiers.length)return;occupe=true;let n=0;const refus=[],etat=t=>{const e=$('#mu-etat');if(e)e.textContent=t};
    etat('Ouverture…');
    for(const f of fichiers){
      try{for await(const x of L.livrets(f)){
        await faire('readwrite',(a,b)=>{a.put({juz:x.juz,meta:x.meta,couverture:x.couverture,octets:x.pages.byteLength});b.put(x.pages,x.juz)});
        fiches.set(x.juz,{juz:x.juz,meta:x.meta,couverture:x.couverture,octets:x.pages.byteLength});
        if(couvertures.has(x.juz)){URL.revokeObjectURL(couvertures.get(x.juz));couvertures.delete(x.juz)}
        n++;etat(`Juz ${x.juz} ajouté…`);
      }}catch(e){refus.push(`${f.name} : ${e&&e.name==='QuotaExceededError'?'la mémoire de l’appareil est pleine.':e.message}`)}
    }
    occupe=false;navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});
    if(vue==='accueil'){peindreAccueil();if(refus.length)etat(refus.join(' '))}
    if(n)dire(nb(n,'livret ajouté','livrets ajoutés')+'.');
  }

  /* ---- Écran d'entrée ---- */
  const page=()=>'<section class="km mu" id="mushaf-espace" aria-label="Mushaf Warsh"></section>';
  function mount(p){
    if(p!=='mushaf'){venu=location.hash;part=null;if(root)quitter();return}
    charger();quitter();root=document.getElementById('mushaf-espace');if(!root)return;
    const[,a='',b='',c='']=location.hash.slice(1).split('/');
    lire().then(()=>{
      if(!root||!root.isConnected)return;
      if(a==='v'){
        const m=/^(\d{1,3}):(\d{1,3})(w?)$/.exec(b),r=m&&L.chercher(metas(),+m[1],+m[2],m[3]?'w':'h');
        if(!r){dire('Le livret de ce verset n’est pas encore sur cet appareil.');return location.replace('#mushaf')}
        // Une part du Khatm Kamil : son dernier verset est marqué, et la flèche ramène à la part.
        const n=/^(\d{1,3}):(\d{1,3})$/.exec(c),fin=n&&L.chercher(metas(),+n[1],+n[2],m[3]?'w':'h');
        part=n?{fin,retour:/^#kamil\//.test(venu)?venu:'#mushaf'}:null;
        choisi=r[2].slice(4,6);return location.replace(`#mushaf/${r[0]}/${r[1]+1}`);
      }
      const f=fiches.get(+a);
      if(f)return lecture(f,b==='suite'||!b?mem.pos[f.juz]||0:Math.max(0,Math.min(f.meta.pages.length-1,+b-1||0)));
      if(a)return location.replace('#mushaf');
      vue='accueil';part=null;peindreAccueil();
    });
  }
  function quitter(){
    clearTimeout(reveil);tour++;root=null;vue='';livre=null;P=[];V=[];zoom=1;document.body.classList.remove('mu-seul');
    removeEventListener('resize',ajuster);veiller(false);
  }
  const choix=c=>`<label class="mu-choix ${c}">${ic('plus')}<span>Ajouter des livrets</span><input type="file" id="mu-fichiers" accept=".zip,application/zip,application/x-zip-compressed" multiple></label>`;
  function peindreAccueil(){
    const n=fiches.size,d=mem.der&&fiches.get(mem.der[0]),k=d?mem.pos[d.juz]||0:0,poids=[...fiches.values()].reduce((s,f)=>s+f.octets,0);
    const s=d&&sourateDe(d.meta,k);
    root.innerHTML=`<header class="km-t"><a class="km-rond" href="#quran" aria-label="Retour au Coran">${ic('retour',24)}</a><h1>Mushaf Warsh</h1></header>
    ${d?`<section class="k-hero km-une mu-une">${KV.coins()}<div><p class="k-puce">Reprendre</p><h2>${esc(s?nom(s):'Juz '+d.juz)}</h2><p>Juz ${d.juz} · page ${L.numero(d.meta,k)}</p><a class="k-or" href="#mushaf/${d.juz}">Continuer la lecture</a></div><img src="${image(d.juz)}" alt=""></section>`
    :`<section class="k-hero km-une mu-une">${KV.coins()}<div><p class="k-puce">Lecture Warsh</p><h2>Le Coran, page par page</h2><p>${n?'La version imprimée, en trente livrets. Chaque verset s’ouvre d’un appui.':'La version imprimée, en trente livrets, pour ceux qui préfèrent le papier. Ajoutez les fichiers des livrets reçus : ils restent sur cet appareil et se lisent sans Internet.'}</p>${n?`<a class="k-or" href="#mushaf/${metas()[0].juz}">Ouvrir le premier livret</a>`:choix('k-or')}</div>${KV.badge('ورش')}</section>`}
    <p id="mu-etat" class="km-doux" role="status"></p>
    ${n?`<form id="mu-aller" role="search"><input id="mu-q" type="search" autocomplete="off" enterkeyhint="go" placeholder="Sourate, page ou verset 2:255" aria-label="Aller à une sourate, une page ou un verset"></form><div id="mu-trouve" class="km-menu" hidden></div>`:''}
    <h2 class="k-sec">LES TRENTE LIVRETS</h2><ol class="mu-etagere">${Array.from({length:30},(_,i)=>i+1).map(j=>{
      const f=fiches.get(j),k=f&&mem.pos[j];
      return f?`<li><a href="#mushaf/${j}" aria-label="Juz ${j}${k?', page '+L.numero(f.meta,k):''}"><img src="${image(j)}" alt="" loading="lazy">${k?'<i class="mu-ruban"></i>':''}<b>Juz ${j}</b><small>${k?'page '+L.numero(f.meta,k):nb(f.meta.pages.length,'page')}</small></a></li>`:`<li class="mu-absent"><span lang="ar">${chiffres(j)}</span><b>Juz ${j}</b><small>à ajouter</small></li>`}).join('')}</ol>
    ${signets()}
    ${n?`<div class="mu-gestion">${choix('km-contour')}${bt('retirer','Retirer des livrets','km-lien')}<p class="km-doux">${nb(n,'livret')} sur 30 · ${Math.max(1,Math.round(poids/1e6))} Mo sur cet appareil</p></div>`:''}
    <dialog id="mu-feuille" class="km-f"></dialog>`;
  }
  const signets=j=>{
    const l=mem.signets.filter(x=>fiches.has(x[0])&&(!j||x[0]===j));
    return l.length?`<h2 class="k-sec">${j?'MES SIGNETS DANS CE LIVRET':'MES SIGNETS'}</h2><div class="km-menu mu-signets">${l.map(x=>{const m=fiches.get(x[0]).meta,s=sourateDe(m,x[1]);return `<a href="#mushaf/${x[0]}/${x[1]+1}">${ic('signet')}<span><strong>${esc(s?nom(s):'Juz '+x[0])}</strong><small>Juz ${x[0]} · page ${L.numero(m,x[1])}</small></span>${KV.FLECHE}</a>`}).join('')}</div>`:'';
  };
  const sourateDe=(m,k)=>{const z=L.zones(m,k);return z.length?z[0].v[4]:null};
  const plat=t=>t.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').toLowerCase().replace(/^(al|an|ar|as|ash|at|az|ad|adh)[- ]/,'').replace(/[^\p{L}\p{N}:]/gu,'').replace(/[أإآٱ]/g,'ا');
  function trouver(q){
    const M=metas(),o=[],ligne=(h,a,b)=>o.push(`<a href="${h}">${ic('livre')}<span><strong>${esc(a)}</strong><small>${esc(b)}</small></span>${KV.FLECHE}</a>`);
    const manque=j=>o.push(`<p class="km-doux">Le livret du juz ${j} n’est pas encore sur cet appareil.</p>`);
    const c=Quran.reading().corpus,v=/^(\d{1,3})\s*[:.]\s*(\d{1,3})$/.exec(q.trim()),t=plat(q);
    const place=(s,a,titre)=>{const r=L.chercher(M,s,a),i=c.byKey(`${s}:${a}`);if(r)ligne(`#mushaf/v/${s}:${a}`,titre,`Juz ${r[0]} · page ${L.numero(fiches.get(r[0]).meta,r[1])}`);else if(i)manque(c.division('juz',i.i))};
    if(v){if(c.byKey(v[1]+':'+v[2]))place(+v[1],+v[2],`${nom(+v[1])}, verset ${v[2]}`)}
    else if(/^\d+$/.test(t)){
      const n=+t;if(fiches.has(n))ligne('#mushaf/'+n,'Juz '+n,'Ouvrir le livret');else if(n>0&&n<31)manque(n);
      for(const m of M){const k=m.pages.findIndex(p=>p.n===n);if(k>=0&&o.length<8)ligne(`#mushaf/${m.juz}/${k+1}`,'Page '+n,'Juz '+m.juz)}
      if(n>0&&n<115)place(n,1,'Sourate '+nom(n));
    }else if(t)for(let s=1;s<=114&&o.length<8;s++)if(plat(nom(s)).includes(t)||plat(ARABE[s-1]).includes(t))place(s,1,nom(s));
    return o.join('')||(q.trim()?'<p class="km-doux">Aucune sourate, page ou verset de ce nom.</p>':'');
  }

  /* ---- Lecture ---- */
  function lecture(f,k){
    vue='lecture';livre={juz:f.juz,meta:f.meta,data:null};document.body.classList.add('mu-seul');mem.der=[f.juz];
    root.innerHTML=`<div class="mu-l" data-teinte="${teinte()}"><div class="mu-piste" dir="rtl" tabindex="0" aria-label="Pages du livret"></div>
      <div class="mu-haut"><a class="km-rond" href="${part?part.retour:'#mushaf'}" aria-label="${part?'Retour à votre part':'Retour aux livrets'}">${ic('retour',24)}</a><div class="mu-titre" role="status"><b></b><small></small></div>${bt('signet',ic('signet',24),'km-rond','aria-pressed="false" aria-label="Signet sur cette page"')}${bt('sommaire',ic('liste',24),'km-rond','aria-label="Sommaire du livret"')}${part?'<p class="mu-part" role="status"></p>':''}</div>
      <div class="mu-bas"><div class="mu-pas">${bt('tourner:1',ic('retour',24),'km-rond','aria-label="Page suivante"')}<input id="mu-curseur" type="range" dir="rtl" min="0" step="1" aria-label="Page du livret">${bt('tourner:-1',ic('avance',24),'km-rond','aria-label="Page précédente"')}</div><div class="mu-teintes" role="group" aria-label="Couleur de la page">${Object.entries(TEINTES).map(([c,x])=>bt('teinte:'+c,`<i class="mu-t-${c}"></i>${x[0]}`,'',`aria-pressed="${c===teinte()}"`)).join('')}</div></div>
      ${part?`<a class="mu-fini" href="${part.retour}" hidden>Votre part finit ici <b>Terminer</b></a>`:''}
      ${mem.vu?'':`<div class="mu-aide"><p><b>Balayez vers la droite</b> pour tourner la page.</p><p><b>Touchez le numéro d’un verset</b> pour sa traduction et son explication.</p><p><b>Écartez deux doigts</b> pour agrandir.</p>${bt('compris','Commencer à lire','k-or')}</div>`}</div>
      <dialog id="mu-feuille" class="km-f"></dialog><dialog id="q-modal" class="${fenetre()}" aria-labelledby="q-modal-title"></dialog>`;
    const t=++tour;
    batir(k);if(mem.vu)endormir(3200);addEventListener('resize',ajuster);veiller(true);brancher();
    faire('readonly',(a,b)=>b.get(f.juz)).then(d=>{if(t!==tour)return;if(!d)throw Error();livre.data=d;rendre()}).catch(()=>{if(t===tour)dire('Ce livret ne s’ouvre plus. Retirez-le, puis ajoutez-le de nouveau.')});
  }
  /* Une page, ou deux si l'écran est large ; en paysage sur téléphone, la page prend la largeur et défile. */
  function mesurer(){
    const w=innerWidth,h=innerHeight,r=livre.meta.L/livre.meta.H,couche=h<560&&w>h,double=!couche&&w/h>1.12;
    return{w,h,double,l:Math.floor(couche?Math.min(w,900):Math.min(double?w/2:w,h*r)),couche};
  }
  function batir(k){
    const m=livre.meta;mesure=mesurer();P=[];zoom=1;
    V=L.planches(m,mesure.double);const piste=$('.mu-piste');
    piste.innerHTML=V.map(x=>`<div class="mu-vue"><div class="mu-planche${x.length>1?' mu-double':''}">${x.map(q=>`<div class="mu-page" data-p="${q}" role="img" aria-label="${etiquette(q)}"><svg class="mu-eclat" viewBox="0 0 ${m.L} ${m.H}" preserveAspectRatio="none" aria-hidden="true"></svg><canvas></canvas></div>`).join('')}</div></div>`).join('')+`<div class="mu-vue"><div class="mu-fin">${KV.badge(chiffres(m.juz))}<h2>Fin du juz ${m.juz}</h2>${m.juz<30?fiches.has(m.juz+1)?`<img src="${image(m.juz+1)}" alt=""><a class="k-or" href="#mushaf/${m.juz+1}/1">Ouvrir le juz ${m.juz+1}</a>`:`<p>Le livret du juz ${m.juz+1} n’est pas encore sur cet appareil.</p>`:''}<a class="km-contour" href="#mushaf">Tous les livrets</a></div></div>`;
    for(const e of piste.querySelectorAll('.mu-page'))P[+e.dataset.p]=e;
    taille();$('#mu-curseur').max=V.length-1;
    rang=Math.max(0,V.findIndex(x=>x.includes(k)));aller(rang,'instant');arriver(rang,true);
  }
  const taille=()=>{const e=$('.mu-piste');e.style.setProperty('--mu-l',mesure.l*zoom+'px');e.style.setProperty('--mu-r',livre.meta.L+'/'+livre.meta.H)};
  const etiquette=q=>{const m=livre.meta,z=L.zones(m,q),n=L.numero(m,q);if(!z.length)return'Page '+n;const a=z[0].v,b=z.at(-1).v;return a[4]===b[4]?`Page ${n}, ${esc(nom(a[4]))}, versets ${a[5]} à ${b[5]}`:`Page ${n}, de ${esc(nom(a[4]))} ${a[5]} à ${esc(nom(b[4]))} ${b[5]}`};
  const aller=(i,b='smooth')=>{const e=$('.mu-piste');e.scrollTo({left:-i*e.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':b})};
  function arriver(i,premier){
    if(!premier&&i===rang)return;rang=i;const m=livre.meta,x=V[i],k=x?x[0]:m.pages.length-1;
    const n=x&&x.map(q=>L.numero(m,q)),z=x&&x.flatMap(q=>L.zones(m,q)),s=z&&[...new Set(z.map(y=>y.v[4]))];
    $('.mu-titre b').textContent=x?s.length?s.map(nom).slice(0,2).join(' · ')+(s.length>2?'…':''):'Juz '+m.juz:'Fin du livret';
    $('.mu-titre small').textContent=x?`Juz ${m.juz} · page${n.length>1?'s '+n.join(' et '):' '+n[0]}`:'Juz '+m.juz;
    const c=$('#mu-curseur');c.value=i;c.setAttribute('aria-valuetext',x?(n[1]?'Pages ':'Page ')+n.join(' et '):'Fin du livret');
    const a=$('[data-m=signet]');a.setAttribute('aria-pressed',String(!!x&&x.some(marque)));a.disabled=!x;
    borner(m,x);
    if(x){mem.pos[m.juz]=k;garder();history.replaceState(history.state,'',`#mushaf/${m.juz}/${k+1}`)}
    if(choisi&&x&&!x.some(q=>L.zones(m,q).some(y=>memes(y.v))))choisi=null;
    eclairer();rubans();rendre();
  }
  function borner(m,x){
    const e=$('.mu-part');if(!e)return;const f=part.fin,ici=f&&f[0]===m.juz;$('.mu-fini').hidden=!(ici&&x&&x.includes(f[3]));
    e.innerHTML=!f?'La fin de votre part est dans un livret qui n’est pas encore sur cet appareil.':ici&&x&&x.includes(f[3])?`Votre part finit ici, au verset ${f[2][5]}. <a href="${esc(part.retour)}">Terminer</a>`:`Votre part finit ${ici?'':`au juz ${f[0]}, `}page ${L.numero(fiches.get(f[0]).meta,f[3])}, au verset ${f[2][5]}.`;
  }
  const memes=v=>choisi&&v[4]===choisi[0]&&v[5]===choisi[1];
  const marque=q=>mem.signets.some(x=>x[0]===livre.juz&&x[1]===q);
  const rubans=()=>P.forEach((e,q)=>e.classList.toggle('mu-marque',marque(q)));
  function eclairer(){
    for(const[q,e]of P.entries()){
      const s=e.firstChild,z=Math.abs(V.findIndex(x=>x.includes(q))-rang)<2&&choisi?L.zones(livre.meta,q).filter(y=>memes(y.v)):[];
      const h=z.flatMap(y=>y.z).map(r=>`<rect x="${r[0]}" y="${r[1]+8}" width="${r[2]}" height="${r[3]-10}" rx="18"/>`).join('');
      const f=part&&part.fin,b=f&&f[0]===livre.juz&&f[3]===q?`<circle cx="${f[2][0]+f[2][2]/2}" cy="${f[2][1]+f[2][3]/2}" r="${f[2][2]/2+15}"/>`:'';
      if(s.innerHTML!==h+b)s.innerHTML=h+b;
    }
  }

  /* L'encre est rangée seule, sur fond transparent : ici elle prend la couleur choisie, le cadre et les numéros la leur. */
  let suite=Promise.resolve();
  function rendre(){
    if(!livre||!livre.data)return;const t=tour,c=teinte(),l=Math.min(livre.meta.L,Math.round(mesure.l*zoom*Math.min(3,devicePixelRatio||1))),cle=c+l;
    const pres=[rang,rang+1,rang-1].flatMap(i=>V[i]||[]);
    P.forEach((e,q)=>{if(e.dataset.fait&&!pres.includes(q)&&Math.abs(q-(V[rang]||V.at(-1))[0])>4){e.lastChild.width=e.lastChild.height=0;delete e.dataset.fait}});
    suite=suite.then(async()=>{for(const q of pres)if(t===tour&&livre&&cle===teinte()+Math.min(livre.meta.L,Math.round(mesure.l*zoom*Math.min(3,devicePixelRatio||1)))&&P[q]&&P[q].dataset.fait!==cle)await dessiner(q,c,l,cle,t)}).catch(()=>{});
  }
  async function dessiner(q,c,l,cle,t){
    const m=livre.meta,p=m.pages[q],o=m.pages.slice(0,q).reduce((s,x)=>s+x.o,0),e=P[q];
    const im=await createImageBitmap(new Blob([new Uint8Array(livre.data,o,p.o)],{type:'image/webp'}));
    if(t!==tour||!e.isConnected)return im.close();
    const s=l/m.L,h=Math.round(m.H*s),x=document.createElement('canvas'),g=x.getContext('2d');x.width=l;x.height=h;
    g.imageSmoothingQuality='high';g.drawImage(im,0,0,l,h);im.close();
    const[,encre,filet,or]=TEINTES[c];
    g.globalCompositeOperation='source-atop';g.fillStyle=filet;g.fillRect(0,0,l,h);
    g.beginPath();for(let i=0;i<p.b.length;i+=2)g.lineTo(p.b[i]*s,p.b[i+1]*s);g.fillStyle=encre;g.fill();
    g.fillStyle=filet;for(const r of p.t)g.fillRect(r[0]*s,r[1]*s,(r[2]-r[0])*s,(r[3]-r[1])*s);
    g.fillStyle=or;for(const v of p.v){g.beginPath();g.arc((v[0]+v[2]/2)*s,(v[1]+v[3]/2)*s,(v[2]/2+7)*s,0,7);g.fill()}
    for(const r of p.m)g.fillRect(r[0]*s,r[1]*s,r[2]*s,r[3]*s);
    const a=e.lastChild;a.width=l;a.height=h;a.getContext('2d').drawImage(x,0,0);e.dataset.fait=cle;
  }

  /* ---- Gestes ---- */
  let attente=0;
  const ajuster=()=>{clearTimeout(attente);attente=setTimeout(()=>{if(vue!=='lecture')return;const a=mesure,b=mesurer();if(a.w===b.w&&a.h===b.h)return;const x=V[rang];batir(x?x[0]:livre.meta.pages.length-1)},120)};
  const barres=v=>{const e=$('.mu-l');if(!e)return;e.classList.toggle('mu-nu',v===undefined?!e.classList.contains('mu-nu'):!v);clearTimeout(reveil)};
  const endormir=ms=>{clearTimeout(reveil);reveil=setTimeout(()=>{if(vue==='lecture'&&!root.querySelector('dialog[open]')&&!root.contains(document.activeElement&&document.activeElement.closest('.mu-haut,.mu-bas')))barres(false)},ms)};
  const tourner=d=>{const i=Math.max(0,Math.min(V.length,rang+d));if(i!==rang)aller(i)};
  function agrandir(z,x,y){
    z=Math.max(1,Math.min(4,z));if(Math.abs(z-1)<.06)z=1;const f=root.querySelectorAll('.mu-vue')[rang],a=zoom,p=f.firstChild.getBoundingClientRect(),px=x-p.left,py=y-p.top;
    zoom=z;taille();const r=f.firstChild.getBoundingClientRect();
    f.scrollLeft+=r.left+px*z/a-x;f.scrollTop+=r.top+py*z/a-y;
    root.querySelector('.mu-l').classList.toggle('mu-grand',z>1);
    root.querySelectorAll('.mu-vue').forEach((e,i)=>{if(i!==rang){e.scrollLeft=e.scrollWidth;e.scrollTop=0}});
  }
  function brancher(){
    const piste=$('.mu-piste');let clic=0,avant=null,pince=null,vu=0;
    piste.addEventListener('scroll',()=>{const i=Math.round(Math.abs(piste.scrollLeft)/piste.clientWidth);if(i!==rang&&i<=V.length){arriver(i);if(Date.now()-main>900)barres(false)}},{passive:true});
    piste.addEventListener('click',ev=>{
      if(Date.now()-vu<350||ev.target.closest('a,button'))return;
      const e=ev.target.closest('.mu-page'),r=e&&e.getBoundingClientRect(),q=e&&+e.dataset.p,m=livre.meta;
      const z=e&&L.toucher(m,q,(ev.clientX-r.left)/r.width*m.L,(ev.clientY-r.top)/r.height*m.H);
      if(z&&z.cercle){clearTimeout(clic);avant=null;return verset(z.v)}
      if(avant&&Date.now()-avant.t<300&&Math.hypot(ev.clientX-avant.x,ev.clientY-avant.y)<40){clearTimeout(clic);avant=null;agrandir(zoom>1?1:2.2,ev.clientX,ev.clientY);return rendre()}
      avant={t:Date.now(),x:ev.clientX,y:ev.clientY};clearTimeout(clic);
      const bord=zoom===1&&!mesure.couche&&!$('.mu-l').classList.contains('mu-nu')?0:ev.clientX<innerWidth*.13?1:ev.clientX>innerWidth*.87?-1:0;
      clic=setTimeout(()=>{if(vue!=='lecture')return;if(choisi){choisi=null;eclairer()}if(bord&&zoom===1)tourner(bord);else barres()},280);
    });
    // Appui long : le verset sous le doigt, même loin de son numéro.
    piste.addEventListener('contextmenu',ev=>{const e=ev.target.closest('.mu-page');if(!e)return;ev.preventDefault();const r=e.getBoundingClientRect(),m=livre.meta,z=L.toucher(m,+e.dataset.p,(ev.clientX-r.left)/r.width*m.L,(ev.clientY-r.top)/r.height*m.H);if(z){vu=Date.now();verset(z.v)}});
    const ecart=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY),milieu=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2];
    piste.addEventListener('touchstart',ev=>{if(ev.touches.length===2&&V[rang]){pince={d:ecart(ev.touches),z:zoom};ev.preventDefault()}},{passive:false});
    piste.addEventListener('touchmove',ev=>{if(!pince||ev.touches.length!==2)return;ev.preventDefault();agrandir(pince.z*ecart(ev.touches)/pince.d,...milieu(ev.touches));vu=Date.now()},{passive:false});
    const fin=()=>{if(pince){pince=null;rendre()}};piste.addEventListener('touchend',fin);piste.addEventListener('touchcancel',fin);
    piste.addEventListener('wheel',ev=>{if(ev.ctrlKey){ev.preventDefault();agrandir(zoom*Math.exp(-ev.deltaY/300),ev.clientX,ev.clientY);clearTimeout(attente);attente=setTimeout(rendre,120)}},{passive:false});
    $('.mu-l').addEventListener('keydown',ev=>{const d={ArrowLeft:1,PageDown:1,' ':1,ArrowRight:-1,PageUp:-1}[ev.key];if(d&&!/^(INPUT|BUTTON|A)$/.test(ev.target.tagName)){ev.preventDefault();tourner(d)}});
    $('#mu-curseur').addEventListener('input',ev=>{clearTimeout(reveil);aller(+ev.target.value,'instant');arriver(+ev.target.value)});
  }

  /* ---- Feuilles ---- */
  const feuille=h=>{const f=$('#mu-feuille');f.innerHTML=`<div>${h}</div>`;if(!f.open){f.showModal();history.pushState({mushaf:1},'')}f.scrollTop=0};
  const fermer=suite=>{const f=$('#mu-feuille');if(!f||!f.open)return suite&&suite();apres=suite||null;history.back()};
  addEventListener('popstate',()=>{const f=root&&$('#mu-feuille');if(!f||!f.open)return;const q=document.getElementById('q-modal');if(q&&q.open)q.close();f.close();if(vue==='lecture'&&choisi){choisi=null;eclairer()}const s=apres;apres=null;if(s)s()});
  function verset(v){
    choisi=v.slice(4,6);eclairer();const c=Quran.reading().corpus,s=v[4],l=[];for(let a=v[6];a<=v[7];a++){const x=c.byKey(`${s}:${a}`);if(x)l.push(x)}
    if(!l.length)return;
    feuille(`<p class="k-sec">JUZ ${livre.juz}</p><h2>${esc(nom(s))}, verset ${v[5]}</h2><p class="mu-fr">${l.map(x=>esc(x.fr)).join(' ')}</p>
      <div class="mu-actes">${l.map(x=>`<button type="button" data-q="explain" data-i="${x.i}" class="k-or">Explication${l.length>1?' '+x.key:''}</button>`).join('')}<button type="button" data-q="note" data-i="${l[0].i}" class="km-contour">${ic('note',18)} Note</button>${bt(`copier:${s}:${v[8]}:${v[9]}`,ic('copier',18)+' Copier','km-contour')}</div>
      <small>Traduction du sens : Muhammad Hamidullah.${v[6]!==v[5]||v[7]!==v[5]?` Les explications suivent un autre compte des versets : ce passage y porte le numéro ${l.map(x=>x.key).join(' et ')}.`:''}</small>${bt('fermer','Fermer','km-lien')}`);
  }
  async function copier(x){
    const[s,a,b]=x.split(':').map(Number),d=KC.DEBUT.w[s-1]-1;
    const t=await KC.versets('w',d+a,d+b,async f=>{const r=await fetch(`kamil/site/t/${f}.txt`);if(!r.ok)throw Error();return r.text()});
    const texte=Object.values(t).map((y,i)=>`${y} ﴿${chiffres(a+i)}﴾`).join(' ')+`\n[${ARABE[s-1]} : ${a}${b>a?'-'+b:''}، رواية ورش]`;
    try{await navigator.clipboard.writeText(texte)}
    catch{const e=document.createElement('textarea');e.value=texte;$('#mu-feuille').append(e);e.select();const ok=document.execCommand('copy');e.remove();if(!ok)throw Error()}
  }
  const sommaire=()=>{const m=livre.meta;feuille(`<h2>Juz ${m.juz}</h2><div class="km-menu">${L.sourates(m).map(([s,k])=>`<button type="button" data-m="page:${k}"><span lang="ar" class="mu-ar">${esc(ARABE[s-1])}</span><span><strong>${esc(nom(s))}</strong><small>page ${L.numero(m,k)}</small></span></button>`).join('')}</div>${signets(m.juz)}<a class="km-contour" href="#mushaf">Tous les livrets</a>${bt('fermer','Fermer','km-lien')}`)};
  const GESTES={
    tourner:d=>{clearTimeout(reveil);main=Date.now();tourner(+d)},
    teinte(c){mem.teinte=c;garder();$('.mu-l').dataset.teinte=c;document.getElementById('q-modal').className=fenetre();for(const b of root.querySelectorAll('.mu-teintes button'))b.setAttribute('aria-pressed',String(b.dataset.m==='teinte:'+c));rendre()},
    compris(){mem.vu=true;garder();$('.mu-aide').remove();endormir(3200)},
    signet(){const x=V[rang];if(!x)return;const l=x.filter(marque);if(l.length)mem.signets=mem.signets.filter(y=>!(y[0]===livre.juz&&l.includes(y[1])));else mem.signets.unshift([livre.juz,x[0]]);garder();rubans();$('[data-m=signet]').setAttribute('aria-pressed',String(!l.length))},
    sommaire,fermer:()=>fermer(),
    page:k=>fermer(()=>{const i=V.findIndex(x=>x.includes(+k));if(i>=0){aller(i,'instant');arriver(i)}}),
    copier:(...x)=>copier(x.join(':')).then(()=>dire('Verset copié.')).catch(()=>dire('La copie n’a pas marché.')),
    retirer:()=>feuille(`<h2>Retirer des livrets</h2><p>Les pages quittent cet appareil. Vos signets et votre place sont gardés.</p><div class="km-puces">${metas().map(m=>bt('oter:'+m.juz,'Juz '+m.juz)).join('')}</div>${fiches.size>1?bt('oter:0','Retirer tous les livrets','km-contour'):''}${bt('fermer','Fermer','km-lien')}`),
    async oter(j){const l=+j?[+j]:[...fiches.keys()];try{await faire('readwrite',(a,b)=>{for(const x of l){a.delete(x);b.delete(x)}})}catch{return dire('Le livret n’a pas pu être retiré.')}for(const x of l)fiches.delete(x);fermer(()=>{peindreAccueil();dire(l.length>1?'Livrets retirés.':'Livret retiré.')})},
  };
  document.addEventListener('click',ev=>{
    if(!root||!root.contains(ev.target))return;
    const a=ev.target.closest('a[href^="#mushaf"]');
    if(a&&a.closest('dialog')){ev.preventDefault();const h=a.getAttribute('href');return fermer(()=>{location.hash=h})}
    const b=ev.target.closest('[data-m]');if(b){const[f,...x]=b.dataset.m.split(':');GESTES[f](...x)}
  });
  document.addEventListener('change',ev=>{if(ev.target.id==='mu-fichiers'){const l=[...ev.target.files];ev.target.value='';ajouter(l)}});
  document.addEventListener('input',ev=>{if(ev.target.id==='mu-q'){const e=$('#mu-trouve');e.innerHTML=trouver(ev.target.value);e.hidden=!e.innerHTML}});
  document.addEventListener('submit',ev=>{if(ev.target.id!=='mu-aller')return;ev.preventDefault();const a=$('#mu-trouve a');if(a)location.hash=a.getAttribute('href')});
  // L'écran reste allumé pendant la lecture.
  let verrou=null;
  async function veiller(on){
    try{if(window.TurathKamil)window.TurathKamil.postMessage(JSON.stringify({i:0,op:'ecran',veille:on}));else if(on&&navigator.wakeLock&&!document.hidden)verrou=await navigator.wakeLock.request('screen');else if(!on&&verrou){verrou.release();verrou=null}}catch{}
  }
  document.addEventListener('visibilitychange',()=>{if(vue==='lecture'&&!document.hidden)veiller(true)});
  /* Lien vers la page d'un verset, si son livret est là. Compte : 'h' (Koufa) ou 'w' (Médine) ; fin : le dernier verset d'une part à lire. */
  const lien=async(s,a,compte,fin)=>{charger();await lire();return L.chercher(metas(),s,a,compte)?`#mushaf/v/${s}:${a}${compte==='w'?'w':''}${fin?'/'+fin.join(':'):''}`:''};
  return{page,mount,lien,actif:()=>vue};
})();
