/* Mes livres : tout ce qui se calcule sans écran. Mise en passages d'un texte, recherche, réunion de deux carnets.
   Un passage : [texte, phonétique, traduction, genre]. Genre : 0 courant, 1 refrain, 2 titre de partie. Un vers garde ses deux
   hémistiches séparés par un retour à la ligne. */
const LivresCoeur=(()=>{
  'use strict';
  const MAX_PASSAGES=40000,MAX_SIGNES=12e6,LONG=2400,MODES={colonnes:'Colonnes : texte, phonétique, traduction',blocs:'Un vers, puis sa phonétique ou sa traduction',lignes:'Une ligne par passage',paragraphes:'Un paragraphe par passage'};
  const nb=(s,re)=>(s.match(re)||[]).length;
  const arabe=s=>{const a=nb(s,/[\u0620-\u064a\u0671-\u06d3]/g);return a>0&&a>=nb(s,/[a-zà-ÿœ]/gi)};
  const plier=s=>String(s??'').normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const MOTS=/(^|[\s'’])(le|la|les|de|du|des|et|est|un|une|que|qui|dans|pour|sur|par|je|il|ton|ta|the|of|and|to|in|is)(?=[\s'’,.;]|$)/i;
  const traduit=l=>l.filter(x=>MOTS.test(x)).length>=l.length*.35;
  // Les deux moitiés d'un vers : « … *** … », « … ❊ … », une tabulation ou un grand blanc entre deux textes arabes.
  const vers=s=>{const m=s.split(/\s*(?:\*{1,5}|[❊❋✻✽۞•]|\.{3,}|…{1,3}|={2,}|-{2,}|\t+| {4,})\s*/).map(x=>x.trim()).filter(Boolean);return m.length===2&&m.every(arabe)?m.join('\n'):s.replace(/\s*\t+\s*/g,' ').trim()};
  const genre=s=>/^#{1,4}\s+\S/.test(s)?[s.replace(/^#+\s+/,''),2]:/^R\s*:\s*\S/i.test(s)?[s.replace(/^R\s*:\s*/i,''),1]:[s,0];
  const passage=(texte,ph='',tr='')=>{const [t,g]=genre(texte.trim());return [g===2?t:vers(t),ph.trim(),tr.trim(),g]};
  const colonne=l=>l.split(/\s*\|\s*|\t+/).map(x=>x.trim());

  function deviner(lignes,blocs){
    const n=lignes.length;
    if(n>1&&lignes.filter(l=>{const c=colonne(l).filter(Boolean);return c.length>1&&c.length<5&&!c.every(arabe)}).length>=n*.6)return 'colonnes';
    // Une ligne arabe suivie d'une ou deux lignes en lettres latines, encore et encore.
    let vus=0,suivis=0;
    for(let i=0;i<n;i++)if(arabe(lignes[i])){vus++;let k=0;while(i+k+1<n&&!arabe(lignes[i+k+1])&&!/^#/.test(lignes[i+k+1]))k++;if(k===1||k===2)suivis++}
    if(vus>1&&suivis>=vus*.7)return 'blocs';
    // Une prose coupée à la largeur d'une page se recolle ; des vers, jamais.
    const internes=blocs.flatMap(b=>b.slice(0,-1)),large=Math.max(0,...internes.map(l=>l.length));
    if(internes.length>3&&large>=48&&large<=110&&internes.filter(l=>l.length>=large*.72).length>=internes.length*.7)return 'paragraphes';
    return 'lignes';
  }
  function couper(p){
    if(p[0].length<=LONG||p[1]||p[2])return [p];
    const out=[];let reste=p[0];
    while(reste.length>LONG){
      const zone=reste.slice(0,1500),k=Math.max(...['. ','؟ ','! ','? ','۔ ','؛ '].map(x=>zone.lastIndexOf(x))),fin=k>500?k+1:zone.lastIndexOf(' ')>500?zone.lastIndexOf(' '):1500;
      out.push([reste.slice(0,fin).trim(),'','',p[3]]);reste=reste.slice(fin).trim();
    }
    if(reste)out.push([reste,'','',p[3]]);
    return out;
  }
  /* Un recueil numéroté 1, 2, 3… dans le fichier l'est déjà à l'écran : le numéro écrit deux fois disparaît. */
  function sansNumeros(l){
    const re=/^[([]?\s*([0-9٠-٩]{1,5})\s*[)\].:\-–،]*\s+/,vrais=l.filter(p=>p[3]!==2);
    let bon=0;
    vrais.forEach((p,i)=>{const m=re.exec(p[0]);if(m&&Number(m[1].replace(/[٠-٩]/g,c=>c.charCodeAt(0)-0x660))===i+1)bon++});
    if(vrais.length<4||bon<vrais.length*.8)return l;
    return l.map(p=>p[3]===2?p:[p[0].replace(re,'')||p[0],p[1],p[2],p[3]]);
  }
  function decouper(texte,mode='auto'){
    if(typeof texte!=='string'||texte.length>MAX_SIGNES)throw Error('Ce texte est trop long pour un seul livre.');
    if(/\u0000/.test(texte))throw Error('Ce fichier n’est pas un texte lisible.');
    const net=texte.replace(/^\uFEFF/,'').replace(/\r\n?|\u2028|\u2029/g,'\n').replace(/[\u0001-\u0008\u000b-\u001f]/g,'').normalize('NFC');
    const blocs=net.split(/\n[ \t\u00a0]*\n+/).map(b=>b.split('\n').map(l=>l.replace(/\u00a0/g,' ').trimEnd()).filter(l=>l.trim())).filter(b=>b.length),lignes=blocs.flat();
    if(!lignes.length)throw Error('Aucun texte à lire ici.');
    if(!MODES[mode])mode=deviner(lignes,blocs);
    let l=[];
    if(mode==='colonnes'){
      const rangs=lignes.map(x=>/^#/.test(x.trim())?[x.trim()]:colonne(x)),seules=rangs.filter(c=>c.filter(x=>x&&!arabe(x)).length===1&&c.some(arabe)).map(c=>c.find(x=>x&&!arabe(x))),fr=seules.length&&traduit(seules);
      l=rangs.map(c=>{
        const a=c.filter(x=>x&&arabe(x)),b=c.filter(x=>x&&!arabe(x));
        if(!a.length)return c.length>2?passage(c[0],c[1],c.slice(2).join(' ')):passage(c[0],'',c[1]||'');
        return passage(a.join('\n'),b.length>1||!fr?b[0]||'':'',b.length>1?b.slice(1).join(' '):fr?b[0]||'':'');
      });
    }else if(mode==='blocs'){
      const g=[];
      for(const x of lignes)if(arabe(x)||/^#/.test(x)||!g.length||g[g.length-1].length>2||!arabe(g[g.length-1][0]))g.push([x]);else g[g.length-1].push(x);
      const seules=g.filter(x=>x.length===2).map(x=>x[1]),fr=seules.length&&traduit(seules);
      // Une ligne seule en lettres latines, au milieu de vers arabes, est un titre et non un vers.
      l=g.map(([a,b='',c=''])=>c||!b?passage(!b&&!arabe(a)&&a.length<90&&!/^#/.test(a)?'# '+a:a,b,c):fr?passage(a,'',b):passage(a,b,''));
    }else if(mode==='paragraphes')l=blocs.map(b=>passage(b.join(' ').replace(/(\p{L})[-\u00ad] (?=\p{Ll})/gu,'$1')));
    else l=lignes.map(x=>passage(x));
    l=sansNumeros(l.filter(p=>p[0])).flatMap(couper);
    if(!l.length)throw Error('Aucun texte à lire ici.');
    if(l.length>MAX_PASSAGES)throw Error(`Ce texte compte plus de ${MAX_PASSAGES.toLocaleString('fr-FR')} passages. Partage-le en deux livres.`);
    return {mode,passages:l};
  }
  /* Ce que contient un livre, en une ligne. */
  function resume(l){
    const v=l.filter(p=>p[3]!==2),ar=v.filter(p=>arabe(p[0])).length>v.length/2,plus=[v.some(p=>p[1])&&'phonétique',v.some(p=>p[2])&&'traduction'].filter(Boolean);
    return `${v.length.toLocaleString('fr-FR')} passage${v.length>1?'s':''}${ar?' · arabe':''}${plus.length?(ar?', ':' · ')+plus.join(' et '):''}`;
  }
  function titreDe(nom,l){
    const t=String(nom||'').replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[_+]+/g,' ').replace(/\s*\(\d+\)$/,'').replace(/\s+/g,' ').trim();
    if(t&&!/^(img|image|doc|document|scan|fichier|file|whatsapp|pdf|untitled|sans titre|wa)?[\s\-_.]*[\d\s\-_.a-f]*$/i.test(t))return (t[0].toLocaleUpperCase('fr')+t.slice(1)).slice(0,120);
    const p=(l||[]).find(x=>x[3]===2)||(l||[])[0];
    return p?p[0].split('\n')[0].slice(0,80):'';
  }
  /* Rang des passages qui contiennent tous les mots, sans tenir compte des voyelles, des accents ni des majuscules. */
  function chercher(l,mots,max=60){
    const m=plier(mots).split(' ').filter(Boolean),out=[];
    if(m.length)for(let i=0;i<l.length&&out.length<max;i++){const t=plier(l[i][0]+' '+l[i][1]+' '+l[i][2]);if(m.every(x=>t.includes(x)))out.push(i)}
    return out;
  }
  const teinte=s=>{let h=7;for(const c of plier(s))h=(h*31+c.codePointAt(0))%9973;return h%6};
  /* Deux livres sont le même si leurs titres se répondent : même titre, ou l'un entier dans l'autre. */
  function memeTitre(a,b){
    const x=plier(a),y=plier(b),dans=(p,g)=>(' '+g+' ').includes(' '+p+' ');
    return !!x&&!!y&&(x===y||(Math.min(x.length,y.length)>=6&&(dans(x,y)||dans(y,x))));
  }
  const entier=(v,max)=>Number.isInteger(v)&&v>=0&&v<max;
  /* Ce qu'une sauvegarde apporte ne remplace jamais ce qui est déjà écrit ici. */
  function reunir(ici,venu,n,noter){
    const signets=[...new Set([...(ici.signets||[]),...(Array.isArray(venu.signets)?venu.signets:[])].filter(i=>entier(i,n)))].sort((a,b)=>a-b),notes={...(ici.notes||{})};
    for(const [i,t] of Object.entries(venu.notes&&typeof venu.notes==='object'?venu.notes:{}))if(entier(Number(i),n)){const x=noter(notes[i],t);if(x)notes[i]=x}
    return {...ici,signets,notes,favori:!!(ici.favori||venu.favori),place:ici.place||(entier(venu.place,n)?venu.place:0)};
  }
  return {MODES,arabe,plier,decouper,resume,titreDe,chercher,teinte,memeTitre,reunir};
})();
if(typeof module!=='undefined')module.exports=LivresCoeur;
