/* Un texte collé, un fichier, des sous-titres : ce que « Ajouter une œuvre » et l'outil des voix y reconnaissent. Phrases d'essai, sans rapport avec la religion. */
const test=require('node:test'),a=require('node:assert/strict'),T=require('./texte.js'),C=require('./coeur.js');
const QUI=['الْحَارِسُ','الْبَائِعُ','الزَّارِعُ','النَّاسِجُ','التَّاجِرُ','الصَّانِعُ','الْكَاتِبُ','الرَّاكِبُ'],FAIT=['يَفْتَحُ الْبَابَ','يَكْتُبُ الدَّرْسَ','يَغْسِلُ الثَّوْبَ','يَجْمَعُ الْقَمْحَ','يَحْمِلُ الْبَيْضَ','يَقْطَعُ الْخُبْزَ','يَنْسِجُ الصُّوفَ','يَرْسُمُ الْوَرْدَ'];
const OU=['قُرْبَ النَّهْرِ','تَحْتَ الْجِسْرِ','فَوْقَ الصَّخْرِ','خَلْفَ الْقَصْرِ','عِنْدَ الْفَجْرِ','بَعْدَ الظُّهْرِ','وَسْطَ الْبَحْرِ','قَبْلَ الْعَصْرِ'];
const V=QUI.map((q,i)=>[`${q} ${FAIT[i]}`,`${FAIT[(i+3)%8]} ${OU[i]}`]),nu=s=>s.normalize('NFD').replace(/[\u064b-\u0652]/g,'').normalize('NFC');
const LETTRES=Object.fromEntries('ب b,ت t,ث th,ج j,ح ḥ,خ kh,د d,ذ dh,ر r,ز z,س s,ش sh,ص ṣ,ض ḍ,ط ṭ,ظ ẓ,ع ʿ,غ gh,ف f,ق q,ك k,ل l,م m,ن n,ه h,و w,ي y,ئ ʾ'.split(',').map(x=>x.split(' '))),VOIX={'\u064e':'a','\u0650':'i','\u064f':'u'};
const phonetique=s=>[...s.normalize('NFC').matchAll(/(.)([\u064b-\u0652]*)/gsu)].reduce((r,[,c,v])=>{
  const son=[...v].map(k=>VOIX[k]||'').join('');
  return c===' '?r+' ':c==='ا'?(/a$/.test(r)?r.slice(0,-1)+'ā':r+'a'):c==='و'&&!son&&/u$/.test(r)?r.slice(0,-1)+'ū':r+LETTRES[c].repeat(v.includes('\u0651')&&!/al$/.test(r)?2:1)+son
},'');
const PH=V.map(v=>v.map(phonetique).join(', ')),FR=V.map((_,i)=>`Le travail du matin, ligne ${'abcdefgh'[i]} de la page`),WO=V.map((_,i)=>`Liggéey bi ci suba si, ${'abcdefgh'[i]} la`);
const pleins=(...c)=>V.map((v,i)=>[...v,...Array.from({length:3},(_,k)=>c[k]?.[i]??'')]),lu=(t,mode)=>{const {vers,parties,relire}=T.lire(t,mode);a.ok(relire.every(x=>x[2]!=='ensemble'||!/[.?]$/.test(x[1])),'l’écran y ajoute un point');return {vers,parties,relire}},net=(...c)=>({vers:pleins(...c),parties:[],relire:[]});
const srt=(l,saut=4000)=>l.map((x,i)=>{const h=ms=>new Date(ms).toISOString().slice(11,23).replace('.',',');return `${i+1}\n${h(i*saut+1200)} --> ${h((i+1)*saut+1000)}\n${x}\n`}).join('\n');
const NOM=/^ce qui est écrit devant 8 lignes n’en fait pas partie, et n’est pas gardé : « الْمُنْشِدُ: »$/;
/* D'autres vers inventés, avec leurs voyelles longues ; et leur phonétique, telle qu'on l'entend, puis à la française. */
const M=[['رَأَيْتُ غُلَامًا يَجُرُّ حِمَارًا','وَشَيْخًا يَبِيعُ الْقُمَاشَ نَهَارَا'],['وَفِي السُّوقِ طِفْلٌ يُنَادِي أَخَاهُ','وَيَحْمِلُ خُبْزًا وَيَشْرِي خِيَارَا'],['وَبَيْتٌ صَغِيرٌ عَلَى جَنْبِ نَهْرٍ','تَرَى فَوْقَهُ فِي الْمَسَاءِ الْغُبَارَا'],['وَجَارٌ يُصَلِّحُ دَرَّاجَةً لِي','وَيَضْحَكُ حِينَ يَرَانَا صِغَارَا'],['نَعُودُ إِذَا مَا الْغُرُوبُ أَتَانَا','وَنُغْلِقُ بَابًا وَنُوقِدُ نَارَا']];
const DITES=[['raʾaytu ghulāman yajurru ḥimāran, washaykhan yabīʿu lqumāsha nahārā','wafi s-sūqi ṭiflun yunādī akhāhu, wayaḥmilu khubzan wayashrī khiyārā','wabaytun ṣaghīrun ʿalā janbi nahrin, tarā fawqahu fil masāʾil ghubārā','wajārun yuṣalliḥu darrājatan lī, wayaḍḥaku ḥīna yarānā ṣighārā','naʿūdu idhā mal ghurūbu atānā, wanughliqu bāban wanūqidu nārā'],
  ['ra-aytou ghoulâman yadjourrou himâran, wa chaykhan yabî’ou-l-qoumâcha nahârâ','wa fî-s-soûqi tiflon younâdî akhâhou, wa yahmilou khoubzan wa yachrî khiyârâ','wa baytoun saghîroun ’alâ djanbi nahrin, tarâ fawqahou fî-l-masâ-i-l-ghoubârâ','wa djâroun yousallihou darrâdjatan lî, wa yad-hakou hîna yarânâ sighârâ','na’oûdou idhâ mâ-l-ghouroûbou atânâ, wa noughliqou bâban wa noûqidou nârâ']];
/* Ce vers porte-t-il cette remarque ? */
const dit=(r,i,mots,sorte)=>a.ok(r.relire.some(x=>x[0]===i&&x[2]===sorte&&mots.test(x[1])),`${mots} : ${JSON.stringify(r.relire)}`);

test('un vers par ligne, sans aucun signe : les deux moitiés se trouvent au mètre',()=>{
  a.deepEqual(lu(V.map(v=>v.join(' ')).join('\n')),net());
  const sans=lu(V.map(v=>nu(v.join(' '))).join('\n'));
  a.deepEqual(sans.vers.map(v=>v.slice(0,2)),V.map(v=>v.map(nu)));
  a.ok(sans.relire.every(x=>x[2]==='coupe'));
  const peu=lu(V.slice(0,4).map(v=>nu(v.join(' '))).join('\n'));dit(peu,0,/hésite partout/,'ensemble');a.equal(peu.relire.length,1)
});
test('tous les signes entre deux moitiés, et deux lignes par vers',()=>{
  for(const s of [' * ','*',' ** ',' ٭ ',' ۞ ',' … ',' ... ',' .... ',' | ','\t','   ','، ',' - ',' / ',' ـــــ ',' // ','\n',' *\n','\n*\n','\n|\n','\n-\n','\n\n'])a.deepEqual(lu(V.map(v=>v.join(s)).join('\n')),net(),JSON.stringify(s));
  a.deepEqual(lu(V.map(v=>v.join('\n')).join('\n\n')),net());a.deepEqual(lu(V.flat().join('\n\n')),net(),'une ligne vide entre toutes');
  a.deepEqual(lu(V.slice(0,2).map(v=>v.join('\n')).join('\n\n')),{...net(),vers:pleins().slice(0,2)},'deux vers seulement');
  a.deepEqual(lu(V.map(v=>'۞ '+v.join(' ٭ ')+' ۞').join('\n')),net(),'une étoile au bord de la ligne n’est pas du texte');
  a.deepEqual(lu(V.map(v=>`${v[0]} (${v[0].split(' ')[0]}) * ${v[1]}`).slice(0,1).join('\n')).vers[0][0],`${V[0][0]} (${V[0][0].split(' ')[0]})`)
});
test('les numéros partent quand ils se suivent, et seulement alors',()=>{
  const ar=n=>String(n).replace(/\d/g,c=>'٠١٢٣٤٥٦٧٨٩'[c]);
  for(const [t,j] of [[i=>`${i}. `,' '],[i=>`(${i}) `,' * '],[i=>`${ar(i)}- `,'\n'],[i=>`﴿${ar(i)}﴾ `,' '],[i=>`${i}\n`,'\n'],
    [i=>`${ar(i)}ـ `,' '],[i=>`${i}\ufe0f\u20e3 `,' * '],[i=>`﴾${ar(i)}﴿ `,'\n'],[i=>`- ${i} - `,' '],[i=>`Vers ${i}\n`,' '],[i=>`N° ${i}\n`,' * ']])a.deepEqual(lu(V.map((v,i)=>t(i+1)+v.join(j)).join('\n')),net(),t(1)+JSON.stringify(j));
  for(const j of [' ','\n'])for(const t of [i=>` ﴿${ar(i)}﴾`,i=>` (${i})`,i=>` .${i}`,i=>`\n${i}`])a.deepEqual(lu(V.map((v,i)=>v.join(j)+t(i+1)).join('\n')),net(),t(1)+JSON.stringify(j));
  a.deepEqual(lu(V.map((v,i)=>`${i+1}. ${v.join(' ')}\n${i+1}. ${PH[i]}`).join('\n')),net(PH));
  const [r]=[lu(V.map((v,i)=>v[0]+(i===3?' 7':'')+' * '+v[1]).join('\n'))];
  a.equal(r.vers[3][0],V[3][0]+' 7');a.match(r.relire[0][1],/un chiffre dans l’arabe/);
  const n={1:'25 ',5:'26 '},w=lu(V.map((v,i)=>(n[i]||'')+v.join(' * ')).join('\n'));
  for(const i of [1,5]){a.equal(w.vers[i][0],n[i]+V[i][0],'deux nombres du texte qui se suivent par hasard');dit(w,i,/un chiffre/)}
});
test('la phonétique et les traductions, dessous, dessus, à la suite ou en colonnes',()=>{
  const avec=(j,...c)=>V.map((v,i)=>[v.join(j),...c.map(x=>x[i])]);
  for(const j of [' ',' * ','\n'])for(const s of ['\n','\n\n']){
    a.deepEqual(lu(avec(j,PH).map(x=>x.join('\n')).join(s)),net(PH));
    a.deepEqual(lu(avec(j,PH,FR,WO).map(x=>x.join('\n')).join(s)),net(PH,FR,WO));
    a.deepEqual(lu(avec(j,PH,WO,FR).map(x=>x.join('\n')).join(s)),net(PH,FR,WO),'le wolof écrit avant le français');
    a.deepEqual(lu(avec(j,FR).map(x=>x.join('\n')).join(s)),net(null,FR),'une traduction seule');
    a.deepEqual(lu(avec(j,WO).map(x=>x.join('\n')).join(s)),net(null,null,WO),'le wolof seul')
  }
  a.deepEqual(lu(V.map((v,i)=>[PH[i],v.join(' ')].join('\n')).join('\n\n')),net(PH),'la phonétique au-dessus de l’arabe');
  a.deepEqual(lu([V.map(v=>v.join(' ')),PH,FR].map(x=>x.join('\n')).join('\n\n')),net(PH,FR),'tout l’arabe, puis toute la phonétique, puis toute la traduction');
  for(const s of ['|',' | ','\t']){
    a.deepEqual(lu(V.map((v,i)=>[...v,PH[i],FR[i],WO[i]].join(s)).join('\n')),net(PH,FR,WO));
    a.deepEqual(lu(V.map((v,i)=>[v.join(' '),PH[i],FR[i]].join(s)).join('\n')),net(PH,FR));
    a.deepEqual(lu(V.map((v,i)=>[PH[i],v.join(' ')].join(s)).join('\n')),net(PH));
    a.deepEqual(lu('Arabe'+s+'Phonétique\n'+V.map((v,i)=>[v.join(' '),PH[i]].join(s)).join('\n')),net(PH),'les noms des colonnes ne sont pas un vers')
  }
  const chacune=V.map((v,i)=>v.flatMap((h,k)=>[h,PH[i].split(', ')[k]]).join('\n'));
  a.deepEqual(lu(chacune.join('\n\n')),net(PH),'la phonétique sous chaque moitié');a.deepEqual(lu(chacune.join('\n'),'paire'),net(PH));dit(lu(chacune.join('\n')),0,/choisis « Deux lignes par vers »/,'ensemble');
  // Un vers d'une pièce que le mètre ne sait pas couper se coupe à la virgule de sa phonétique.
  a.deepEqual(lu(`${V[0].join(' ')}\n${PH[0]}`).vers[0],[...V[0],PH[0],'','']);
  // Un livre de « Mes fichiers » rend ses passages ainsi.
  a.deepEqual(lu(V.map((v,i)=>C.ligneDeLivre([v.join('\n'),PH[i],FR[i]])).join('\n')),net(PH,FR));a.deepEqual(lu(V.map(v=>C.ligneDeLivre([v.join(' '),'',''])).join('\n')),net())
});
test('une phonétique juste ne reçoit aucune remarque, de quelque façon qu’on l’écrive',()=>{
  for(const f of [x=>x,nu])for(const P of DITES)for(const n of [1,2,3,5]){
    const l=M.slice(0,n),avec=k=>l.map((v,i)=>f(v.join(' * '))+'\n'+P[i]+(k?` ${k} ${FR[i]}`:'')).join('\n\n');
    a.deepEqual(lu(avec()),{vers:l.map((v,i)=>[...v.map(f),P[i],'','']),parties:[],relire:[]});
    // Avec la traduction au bout de la même ligne, elle en dit trop : cela se voit même pour un seul vers.
    for(const k of ['—','/']){const r=lu(avec(k));dit(r,0,n>2?/^la phonétique en dit plus que l’arabe presque partout/:/^la phonétique en dit plus que l’arabe, et contient peut-être aussi la traduction : /,n>2?'ensemble':undefined);a.equal(r.relire.length,n>2?1:n)}
  }
  // Une lettre change : cela se voit là où l'arabe a ses voyelles. Sans elles, une lettre redoublée ou un « n » final ne sont pas des fautes.
  for(const P of DITES){
    const r=lu(M.map((v,i)=>v.join(' * ')+'\n'+(i===2?P[i].replace('t','f'):P[i])).join('\n\n'));dit(r,2,/^l’arabe et la phonétique diffèrent de 1 consonne :/);a.equal(r.relire.length,1);
    a.deepEqual(lu([...M,...V].map((v,i)=>nu(v.join(' * '))+'\n'+[...P,...PH][i]).join('\n\n')).relire,[])
  }
});
test('les titres sont mis à part, et dits',()=>{
  const l=V.map(v=>v.join('\n')),r=lu(['المقدمة',l[0],l[1],'الفصل الأول',...l.slice(2)].join('\n'));
  a.deepEqual([r.vers,r.parties,r.relire.map(x=>[x[0],x[2]])],[pleins(),[[0,'المقدمة'],[2,'الفصل الأول']],[[0,'titre'],[2,'titre']]]);
  const w=lu(['# Le matin',...l.slice(0,4),'# Le soir',...l.slice(4)].join('\n'));a.deepEqual([w.vers,w.parties],[pleins(),[[0,'Le matin'],[4,'Le soir']]]);
  // Le nombre d'un titre en fait partie, et une partie peut n'avoir que deux vers.
  for(const f of [i=>`Strophe ${i}`,i=>`المقطع ${'٠١٢٣٤'[i]}`,i=>`# ${i}. Partie ${'abcd'[i-1]}`])for(const j of [' * ','\n']){
    const r=lu([1,2,3,4].flatMap(k=>[f(k),...l.slice(2*k-2,2*k).map(x=>x.replace('\n',j))]).join('\n'));
    a.deepEqual([r.vers,r.parties],[pleins(),[1,2,3,4].map(k=>[2*k-2,f(k).replace('# ','')])])
  }
  // Sous chaque vers, des lignes que seul leur nombre distingue ne sont pas des titres : rien ne suit la dernière. Elles gardent aussi le leur.
  const sous=V.map((_,i)=>`Traduction d’essai numéro ${i+1}.`);
  for(const j of ['\n','\n\n']){const r=lu(V.map((v,i)=>v.join(' * ')+'\n'+sous[i]).join(j));a.deepEqual([r.vers,r.parties],[pleins([],sous),[]])}
});
test('une prose, une liste de mots gardent leurs lignes entières',()=>{
  const prose=['خَرَجَ الْحَارِسُ مِنَ الْبَيْتِ','ثُمَّ مَشَى إِلَى السُّوقِ الْكَبِيرِ وَاشْتَرَى خُبْزًا وَتُفَّاحًا لِأَهْلِهِ','وَكَانَ الْمَطَرُ يَنْزِلُ','فَجَلَسَ تَحْتَ شَجَرَةٍ وَانْتَظَرَ طَوِيلًا حَتَّى سَكَنَتِ الرِّيحُ وَظَهَرَتِ الشَّمْسُ فَوْقَ الْجَبَلِ','ثُمَّ رَجَعَ'];
  const courte=['كَانَ الْوَلَدُ فِي الْبَيْتِ يَقْرَأُ الْكِتَابَ','ثُمَّ خَرَجَ إِلَى السُّوقِ','وَرَجَعَ بَعْدَ الظُّهْرِ وَهُوَ يَحْمِلُ السَّلَّةَ'];      // le mètre voudrait finir la première moitié ailleurs qu'au bout de la ligne
  for(const [l,f] of [[prose,x=>x],[prose,nu],[courte,x=>x],[courte,nu]]){const r=lu(l.map(f).join('\n'));a.deepEqual(r.vers.map(v=>v.slice(0,2)),l.map(x=>[f(x),'']));a.equal(r.relire.length,1);a.match(r.relire[0][1],/mets une étoile entre les deux/i)}
  const liste=['وَرْدٌ','خُبْزٌ','نَهْرٌ','جَبَلٌ','بَيْتٌ وَبَابٌ','كِتَابٌ'];a.deepEqual(lu(liste.join('\n')).vers.map(v=>v[0]),liste)
});
test('la mise en page se choisit aussi',()=>{
  const l=V.flat();
  a.deepEqual(lu(l.join('\n'),'paire').vers,pleins());
  for(const c of [l,V.map(v=>v.join(' ')),V.map(v=>v.join('، '))])a.deepEqual(lu(c.join('\n'),'ligne'),{vers:c.map(s=>[s,'','','','']),parties:[],relire:[]},'sans le couper');
  const [x,y]=['خَرَجَ الْحَارِسُ مِنَ الْبَيْتِ ثُمَّ عَادَ','وَجَلَسَ النَّاسِجُ عِنْدَ الْبَابِ وَحْدَهُ يَنْتَظِرُ الْمَطَرَ'];
  a.ok(lu([x,y].join('\n'),'moities').vers.every(v=>v[1]))
});
test('ce qui semble faux est à relire, et rien n’est corrigé',()=>{
  const l=pleins(PH).map(v=>v.slice(0,3)),dire=(change,mots)=>{const m=l.map(v=>[...v]);change(m);const r=lu(m.map(v=>v[0]+' * '+v[1]+'\n'+v[2]).join('\n\n'));a.deepEqual(r.vers.map(v=>v.slice(0,3)),m);a.equal(r.relire.length,1,JSON.stringify(r.relire));a.match(r.relire[0][1],mots);return r.relire[0][0]};
  a.equal(dire(m=>m[4][2]=m[4][2].replace('yaḥmilu','yaḥbilu'),/diffèrent de 1 consonne/),4);
  a.equal(dire(m=>m[2][2]=PH[6],/sa phonétique dit autre chose/),2);
  a.equal(dire(m=>{m[5][1]=m[5][1].replace('يَ','');m[5][2]=PH[5].replace(', y',', ')},/sa seconde moitié a \d syllabes? de moins/),5);
  a.match(lu(V.map((v,i)=>v.join(' * ')+(i===1?' * '+V[0][0]:'')).join('\n')).relire[0][1],/3 morceaux au lieu de deux moitiés/)
});
test('ce qui n’a pas de place est cité, à son vers',()=>{
  const e=V.map(v=>v.join(' * ')),dessous=(...c)=>V.map((v,i)=>[e[i],...c.map(x=>x[i])].join('\n')).join('\n\n');
  let r=lu([...e,'الْفَصْلُ الثَّانِي'].join('\n'));a.deepEqual([r.vers[8][0],r.parties],['الْفَصْلُ الثَّانِي',[]]);dit(r,8,/ferme le texte comme un titre/);
  r=lu([...e,'تَمَّ الْكِتَابُ'].join('\n'));a.deepEqual([r.vers,r.parties],[pleins(),[]]);dit(r,7,/^« تَمَّ الْكِتَابُ » vient après le dernier vers/);
  r=lu([...V.map(v=>v.join('\n')),V[0][0]].join('\n\n'));a.deepEqual(r.vers[8].slice(0,2),[V[0][0],'']);dit(r,8,/est-ce bien un vers/);
  r=lu(e.join('\n')+'\n\nCopié au bord du fleuve');a.deepEqual(r.vers,pleins());dit(r,7,/« Copié au bord du fleuve »/);
  r=lu(dessous(PH,FR,WO,FR.map(s=>'Note : '+s.toLowerCase())));a.deepEqual(r.vers.map(v=>v[2]),PH);a.equal(r.relire.filter(x=>!x[2]).length,8);
  // Une ligne égarée sous un seul vers n'est pas sa traduction, et ne se range pas sans le dire ; deux vers traduits, si.
  for(const i of [0,3,7]){r=lu(V.map((v,j)=>[e[j],PH[j],...(j===i?['une ligne de plus']:[])].join('\n')).join('\n\n'));a.deepEqual(r.vers,pleins(PH,V.map((_,j)=>j===i?'une ligne de plus':'')));a.equal(r.relire.length,1);dit(r,i,/^plus de lignes que les autres sous l’arabe : « une ligne de plus » est-elle à sa place/)}
  a.deepEqual(lu(V.map((v,j)=>[e[j],PH[j],...(j<2?[FR[j]]:[])].join('\n')).join('\n\n')),net(PH,FR.map((x,j)=>j<2?x:'')));
  r=lu('Un titre '+'bien trop long '.repeat(20)+'\n'+e.join('\n'));a.ok(r.parties[0][1].length<=240);dit(r,0,/trop long : sa fin n’est pas gardée, depuis « /);
  r=lu([...e,'',...FR.slice(0,6)].join('\n'));a.deepEqual(r.vers,pleins());dit(r,7,/6 lignes pour 8 vers/,'ensemble');
  r=lu([...V.map((v,i)=>[...v,FR[i]].join(' | ')).slice(0,3),V[3].join(' '),V[4].join(' | ')+' | '+FR[4]].join('\n'));a.deepEqual(r.vers.map(v=>v[3]),[...FR.slice(0,3),'',FR[4]])
});
test('un tiret seul tient la place d’une ligne qui manque, partout',()=>{
  const sans=(c,...l)=>c.map((x,i)=>l.includes(i)?'-':x),vides=(c,...l)=>c.map((x,i)=>l.includes(i)?'':x);
  const [p,f,w]=[[PH,2],[FR,2,5],[WO,0]].map(([c,...l])=>[sans(c,...l),vides(c,...l)]),attendu=net(p[1],f[1],w[1]),col=[p[0],f[0],w[0]];
  for(const [nom,t] of [['dessous',V.map((v,i)=>[v.join(' * '),...col.map(c=>c[i])].join('\n')).join('\n\n')],['à la suite',[V.map(v=>v.join(' * ')),...col].map(x=>x.join('\n')).join('\n\n')],['en colonnes',V.map((v,i)=>[...v,...col.map(c=>c[i])].join(' | ')).join('\n')]])a.deepEqual(lu(t),attendu,nom);
  a.deepEqual(T.lire(srt(V.map((v,i)=>[v.join(' '),...col.map(c=>c[i])].join('\n')))).vers,attendu.vers,'dans des sous-titres');
  const l=V.flat();l[5]='-';const r=lu(l.join('\n'));a.deepEqual(r.vers.map(v=>v.slice(0,2)),V.map((v,i)=>i===2?[v[0],'']:v));dit(r,2,/bien plus courte/)
});
test('chaque traduction va à son vers, où qu’elle soit écrite',()=>{
  const e=V.map(v=>v.join(' ')),b=(...l)=>l.map(x=>x.join('\n')).join('\n\n'),deux=s=>s.replace(', ',',\n');
  const o=lu('Le fleuve\n\n'+V.map((v,i)=>e[i]+(i<7?'\n'+FR[i]:'')).join('\n\n'));a.deepEqual([o.vers,o.parties],[pleins(null,[...FR.slice(0,7),'']),[[0,'Le fleuve']]],'le dernier vers sans traduction');
  a.deepEqual(lu(V.map((v,i)=>FR[i]+'\n'+e[i]).join('\n\n')),net(null,FR),'au-dessus');
  dit(lu(V.map((v,i)=>FR[i]+'\n'+e[i]).join('\n')),0,/lignes écrites juste au-dessus de lui/,'ensemble');
  for(const l of [(v,i)=>[FR[i],e[i],PH[i]],(v,i)=>[PH[i],e[i],FR[i]]]){a.deepEqual(lu(V.map(l).map(x=>x.join('\n')).join('\n\n')),net(PH,FR));const r=lu(V.flatMap(l).join('\n'));a.deepEqual(r.vers,pleins(PH,FR));dit(r,0,/juste au-dessus et juste au-dessous/,'ensemble')}
  const t=lu([0,2,4,6].map(i=>(i===4?'Le soir\n':'')+[i,i+1].map(j=>e[j]+'\n'+FR[j]).join('\n')).join('\n\n'));a.deepEqual([t.vers,t.parties],[pleins(null,FR),[[4,'Le soir']]],'un titre collé au vers qu’il ouvre');
  let d=lu(V.map((v,i)=>e[i]+(i===3?'\n\n':'\n')+FR[i]).join('\n'));a.deepEqual(d.vers,pleins(null,FR));dit(d,3,/une ligne vide sépare ce vers de « Le travail/);
  d=lu(V.map((v,i)=>[e[i],PH[i],...i===3?[WO[i],FR[i]]:[FR[i],WO[i]]].join('\n')).join('\n\n'));dit(d,3,/^« Liggéey.*» est dans la colonne du français : est-ce bien sa place/);
  a.deepEqual(lu(V.map((v,i)=>[e[i],FR[i],PH[i]].join('\n')).join('\n\n')),net(PH,FR),'la phonétique sous la traduction');
  a.deepEqual(lu(V.map((v,i)=>[e[i],PH[i],deux(FR[i]),WO[i]].join('\n')).join('\n\n')),net(PH,FR,WO),'le français sur deux lignes');
  a.deepEqual(lu(b(e,['Phonétique :',...PH],['Traduction',...FR])),net(PH,FR),'un nom devant chaque bloc');a.deepEqual(lu(b(PH,e,FR)),net(PH,FR),'la phonétique d’abord');
  const r=lu(b(e,FR.map(deux)));a.deepEqual(r.vers,pleins(null,FR));dit(r,0,/deux lignes par vers/,'ensemble');
  a.deepEqual(lu([0,2,4,6].map(i=>[...e.slice(i,i+2),...FR.slice(i,i+2)].join('\n')).join('\n\n')),net(null,FR),'strophe par strophe')
});
test('un tableau garde ses colonnes, dans tous les ordres',()=>{
  const lignes=(f,g=x=>x.join(' | '))=>V.map((v,i)=>g(f(v,i))).join('\n');
  a.deepEqual(lu(lignes((v,i)=>[...v,'',FR[i],WO[i]],x=>`| ${x.join(' | ')} |`)),net(null,FR,WO),'encadré, une colonne vide');
  a.deepEqual(lu(lignes((v,i)=>[...v,PH[i],i%3?FR[i]:'',WO[i]],x=>x.join('\t'))),net(PH,FR.map((s,i)=>i%3?s:''),WO),'des cases vides');
  for(const [f,t] of [[(v,i)=>[WO[i],FR[i],PH[i],v.join(' ')],net(PH,FR,WO)],[(v,i)=>[i+1,v.join(' * '),FR[i],PH[i]],net(PH,FR)],[(v,i)=>[...v,FR[i],WO[i]],net(null,FR,WO)]])a.deepEqual(lu(lignes(f)),t);
  a.deepEqual(lu('Moitié 1 | Moitié 2 | Phonétique\n'+lignes((v,i)=>[...v,PH[i]])),net(PH));a.deepEqual(lu('Poème traduit du wolof\n'+lignes((v,i)=>[...v,PH[i]])).parties,[[0,'Poème traduit du wolof']])
});
test('ce qui vient de Word, d’une messagerie, d’un autre clavier',()=>{
  a.deepEqual(lu(V.map(v=>v.join('\x0b')).join('\x0c')),net(),'fins de ligne de Word');
  a.deepEqual(lu(V.map((v,i)=>`[26/12 10:${10+i}] Voisin: ${v.join('\n')}`).join('\n')),net());a.deepEqual(lu(V.map((v,i)=>`26/12/2025, 10:${10+i} - Voisin: ${v.join(' ')}\n${PH[i]}`).join('\n')),net(PH));
  for(const f of [(s,p)=>`${s} – ${p}`,(s,p)=>`${s} (${p})`])a.deepEqual(lu(V.map((v,i)=>f(v.join(' '),PH[i])).join('\n')),net(PH),'la phonétique au bout de la ligne');
  for(const f of [(s,k)=>'• '+s,(s,k)=>['Arabe','Phonétique','Traduction française'][k]+' : '+s])a.deepEqual(lu(V.map((v,i)=>[v.join(' '),PH[i],FR[i]].map(f).join('\n')).join('\n')),net(PH,FR),'une puce ou un nom devant chaque ligne');
  for(const s of [' - ',') ','ـ ',' ـ '])a.deepEqual(lu(V.map((v,i)=>'أبجدهوزح'[i]+s+v.join('\n')).join('\n')),net(),'une lettre d’ordre devant chaque vers'+s);
  const long=(l,i,s)=>l[i]+s+l[(i+1)%8],E=V.map(v=>v.join(' '));      // un vers long, où quelques mots de français font peu d'écart
  for(const t of [V.map((v,i)=>`${E[i]}\n${PH[i]} (${FR[i]})`),V.map((v,i)=>`${long(E,i,' * ')}\n${long(PH,i,', ').replace(/, (?=y)/g,' ')} — ${FR[i]}`)])dit(lu(t.join('\n')),0,/ne contient pas aussi la traduction/,'ensemble');
  a.equal(lu('\ufefb يَفْتَحُ الْبَابَ * '+V[0][1]).vers[0][0],'لا يَفْتَحُ الْبَابَ')
});
test('un refrain, une litanie, un mot de travers : ne rien couper ni réunir à tort sans le dire',()=>{
  const R='يَا نَهْرُ يَا نَهْرُ يَا نَهْرَ الْقَرْيَةِ',entieres=(l,mots)=>{const r=lu(l.join('\n'));a.deepEqual(r.vers.map(v=>v.slice(0,2)),l.map(s=>[s,'']));dit(r,0,mots,'ensemble');a.equal(r.relire.length,1)};
  for(const j of ['\n','\n\n'])for(const t of [[],[R]])a.deepEqual(lu([...t,...V.flatMap(v=>[v.join('\n'),R])].join(j)),{vers:[...t.map(s=>[s,'','','','']),...pleins().flatMap(v=>[v,[R,'','','','']])],parties:[],relire:[]});
  for(const n of [1,2,3]){const l=V.map((v,i)=>i%n?v:[v[0],V[0][1]]);a.deepEqual(lu(l.flat().join('\n')),{...net(),vers:l.map(v=>[...v,'','',''])},'une seconde moitié qui revient')}
  for(const f of [x=>x,nu])entieres(QUI.map((q,i)=>f(`هَذَا ${q} ${OU[i]}`)),/^8 vers restent d’une pièce/);
  // Quelques mots sans leurs voyelles ne faussent pas la mesure ; un signe trop près du bord ne coupe rien ; deux moitiés collées sont à revoir.
  const troue=lu(V.map((v,i)=>v.join(' ').split(' ').map((m,k)=>k===i%7?nu(m):m).join(' ')).join('\n'));a.deepEqual(troue.vers.map(v=>v.slice(0,2).map(nu)),V.map(v=>v.map(nu)));a.ok(troue.relire.every(x=>x[2]==='coupe'));
  const s=V.map((v,i)=>i===3?v.join(' ').replace(' ','، '):v.join('، '));a.deepEqual(lu(s.join('\n')).vers[3].slice(0,2),[V[3][0].replace(' ','، '),V[3][1]]);
  dit(lu(V.map((v,i)=>v.join(i===4?'':' ')).join('\n')),4,/finit-elle bien après/,'coupe');
  // Une ligne vide çà et là au milieu d'un vers, un saut de page : le vers reste entier, et c'est dit.
  for(const [vides,rang,mots,sorte] of [[[7],3,/^une ligne vide sépare ses deux moitiés/],[[3,7,13],1,/^3 vers ont une ligne vide/,'ensemble']]){const r=lu(V.flat().map((s,i)=>s+(vides.includes(i+1)?'\n':'')).join('\n'));a.deepEqual([r.vers,r.relire.length],[pleins(),1]);dit(r,rang,mots,sorte)}
  const trois=lu(V.map(v=>v.join(' ').replace(/^(\S+ \S+) (\S+ \S+) /,'$1\n$2\n')).join('\n\n'));dit(trois,0,/^8 groupes de trois lignes/,'ensemble')
});
test('un titre et un seul vers, des titres seuls : tout se lit',()=>{
  const r=lu(['قَصِيدَةُ النَّهْرِ',...V[0],FR[0]].join('\n'));a.deepEqual([r.vers,r.parties],[[[...V[0],'',FR[0],'']],[[0,'قَصِيدَةُ النَّهْرِ']]]);dit(r,0,/est pris pour un titre/,'titre');
  for(const t of ['تَمَّتْ','بَابُ النَّهْرِ','قَالَ:','# النَّهْرُ'])for(const m of ['auto','ligne','moities','paire'])a.equal(lu(t,m).vers.length,1,t+m)
});
test('la mise en page choisie garde les titres, et une ligne trop courte',()=>{
  const chapitres=l=>['بَابُ النَّهْرِ',...l.slice(0,l.length/2),'بَابُ الْقَرْيَةِ',...l.slice(l.length/2)].join('\n'),e=V.map(v=>v.join(' '));
  for(const [l,m,vers] of [[V.flat(),'paire',pleins()],[e,'moities',pleins()],[e,'ligne',e.map(s=>[s,'','','',''])]])a.deepEqual(lu(chapitres(l),m),{vers,parties:[[0,'بَابُ النَّهْرِ'],[4,'بَابُ الْقَرْيَةِ']],relire:[[0,'« بَابُ النَّهْرِ » est pris pour un titre','titre'],[4,'« بَابُ الْقَرْيَةِ » est pris pour un titre','titre']]},m);
  const r=lu(e.map((s,i)=>i===3?V[3][0]:s).join('\n'),'moities');a.deepEqual(r.vers.map(v=>v.slice(0,2)),V.map((v,i)=>i===3?[v[0],'']:v));dit(r,3,/bien plus courte que les autres vers/);a.equal(r.relire.length,1)
});
test('un vers replié par la largeur de la page se réunit, puis se coupe au mètre',()=>{
  const plier=(s,n)=>s.split(' ').reduce((l,m)=>nu(l[l.length-1]+' '+m).length>n?[...l,m]:[...l.slice(0,-1),l[l.length-1]+' '+m],['']).join('\n').trim(),formes=(l,f)=>[l.join('\n'),l.join('\n\n'),srt(l)].forEach(t=>f(lu(t),t.slice(0,30)));
  for(const n of [36,40])formes(M.map(v=>plier(v.join(' '),n)),(r,t)=>a.deepEqual(r,{vers:M.map(v=>[...v,'','','']),parties:[],relire:[]},n+t));
  // Tous bâtis de même, ou sans voyelles : le mètre ne dit pas si la première ligne est une moitié. La page le demande.
  for(const n of [29,31])for(const f of [s=>s,nu])formes(V.map(v=>plier(f(v.join(' ')),n)),(r,t)=>{a.deepEqual(r.vers.map(v=>v.slice(0,2)),V.map(v=>v.map(f)),n+t);dit(r,0,/semblent repliés au bout de la page/,'ensemble');a.equal(r.relire.filter(x=>x[2]==='ensemble').length,1)});
  // Deux moitiés inégales que la personne a écrites restent les siennes.
  const I=V.map((v,i)=>[v[0],'وَ'+v[1]+' '+OU[(i+3)%8]]);for(const f of [s=>s,nu])for(const t of [I.map(v=>f(v.join(' * '))).join('\n'),I.map(v=>f(v.join('\n'))).join('\n\n'),srt(I.map(v=>f(v.join('\n'))))]){const r=lu(t);a.deepEqual(r.vers.map(v=>v.slice(0,2)),I.map(v=>v.map(f)),t);dit(r,0,/^la première moitié est partout bien plus courte que l’autre/,'ensemble');a.equal(r.relire.length,1)}
  a.deepEqual(lu(V.map(v=>plier(nu(v.join(' ')),31)).join('\n'),'paire').vers.map(v=>v.slice(0,2)),V.map(v=>plier(nu(v.join(' ')),31).split('\n')),'« Deux lignes par vers » veut dire deux lignes');
  const s=lu(srt(V.map((v,i)=>plier(v.join(' '),31)+'\n'+PH[i])));a.deepEqual(s.vers,pleins(PH));dit(s,0,/le fichier les a repliés. La phonétique la fait finir après « الْبَابَ »/,'ensemble');a.equal(s.relire.length,1);
  // Une prose n'est pas faite de vers repliés.
  const prose=['خَرَجَ الْحَارِسُ مِنَ الْبَيْتِ وَمَشَى','إِلَى السُّوقِ الْكَبِيرِ','وَاشْتَرَى خُبْزًا وَتُفَّاحًا وَسَمَكًا','ثُمَّ جَلَسَ تَحْتَ شَجَرَةٍ','وَانْتَظَرَ حَتَّى سَكَنَتِ الرِّيحُ','وَعَادَ إِلَى الْبَيْتِ'];a.deepEqual(lu(prose.join('\n')).vers.map(v=>v[0]),prose)
});
test('ce qui est écrit au-dessus de chaque strophe, ou en blocs, va à son vers',()=>{
  const e=V.map(v=>v.join(' * ')),strophes=(f,s=[0,2,4,6])=>s.map(i=>f(i,i+2).join('\n')).join('\n\n'),b=(...l)=>l.map(x=>x.join('\n')).join('\n\n'),EN=V.map((_,i)=>`The morning work, line ${'abcdefgh'[i]} of the page`);
  a.deepEqual(lu(strophes((i,j)=>[...FR.slice(i,j),...e.slice(i,j)])),net(null,FR));a.deepEqual(lu(strophes((i,j)=>[...PH.slice(i,j),...e.slice(i,j)])),net(PH));a.deepEqual(lu(strophes((i,j)=>[...PH.slice(i,j),...e.slice(i,j),...FR.slice(i,j)])),net(PH,FR));
  a.deepEqual(lu(b(FR,e)),net(null,FR));dit(lu(b(FR.slice(0,4),e.slice(0,4))),0,/^les lignes écrites au-dessus des 4 vers leur sont données une à une/,'ensemble');
  a.deepEqual(lu(b(e.slice(0,2),FR.slice(0,2))),{...net(),vers:pleins(null,FR).slice(0,2)});a.deepEqual(lu(b(V.flatMap((_,i)=>[e[i],PH[i]]),FR)),net(PH,FR),'la phonétique sous chaque vers, puis tout le français');
  let r=lu(b(e,FR,EN));a.deepEqual(r.vers,pleins(null,FR,EN));dit(r,0,/^la seconde traduction n’est pas reconnue comme du wolof/,'ensemble');a.equal(r.relire.length,1);
  r=lu(b(e,FR,[...FR].reverse()));a.deepEqual(r.vers.map(v=>v[3]),FR.map((s,i)=>s+' '+FR[7-i]));dit(r,0,/^deux traductions sont dans la même langue/,'ensemble')
});
test('ce qui n’est pas le poème ni sa traduction est ôté, ou dit',()=>{
  const e=V.map(v=>v.join(' * ')),sous=f=>lu(e.map((s,i)=>s+'\n'+f(i)).join('\n')),sur=f=>lu(e.map((s,i)=>f(i)+'\n'+s).join('\n')),R=['I','II','III','IV','V','VI','VII','VIII'];
  for(const r of [sur(i=>`${i+1}${i?'e':'er'} vers`),sur(i=>R[i]),sur(i=>`Voisin, [26/12/2025 10:${10+i}]`),lu(e.map((s,i)=>`[10:${10+i}, 26/12/2025] Voisin: ${s}`).join('\n')),lu(V.map((v,i)=>`الصدر: ${v[0]}\nالعجز: ${v[1]}`).join('\n')),lu(V.map((v,i)=>`البيت ${['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن'][i]}: ${e[i]}`).join('\n')),lu(V.map(v=>`[${v[0]}] [${v[1]}]`).join('\n'))])a.deepEqual(r,net());
  for(const j of [' ',' * ','\n']){const r=lu(V.map((v,i)=>`${i+1}. الْمُنْشِدُ: ${v.join(j)}`).join('\n'));a.deepEqual(r.vers,pleins());dit(r,0,NOM,'ensemble')}
  for(const [s,re] of [['قَالَ: '],['سَلَامٌ عَلَى النَّهْرِ: ',/^8 lignes commencent par « سَلَامٌ عَلَى النَّهْرِ: » : si ce n’est pas le texte du poème/]]){const r=lu(V.map(v=>s+v.join(' * ')).join('\n'));a.equal(r.vers[0][0],s+V[0][0]);if(re)dit(r,0,re,'ensemble')}
  let r=sous(()=>'Copier');a.deepEqual(r.vers,pleins(null,V.map(()=>'Copier')));dit(r,0,/^« Copier » revient sous 8 vers/,'ensemble');const phrase=V.map(()=>'Le marchand dessine le pont, puis il écrit la leçon');a.deepEqual(sous(i=>phrase[i]),net(null,phrase),'une phrase entière est une traduction');
  dit(sous(i=>`mot ${'abcdefgh'[i]}`),0,/n’a qu’un mot ou deux par vers/,'ensemble');dit(sous(i=>`The morning work, line ${'abcdefgh'[i]} of the page`),0,/^la traduction n’est pas reconnue comme du français/,'ensemble');
  // Une explication sous chaque vers à étoile n'est pas un vers de plus, qu'il faudrait couper.
  const note='يُرِيدُ أَنَّ أَهْلَ الْقَرْيَةِ يَعْمَلُونَ مِنَ الصُّبْحِ إِلَى الْمَسَاءِ';r=sous(()=>note);a.deepEqual(r.vers.filter((_,i)=>i%2).map(v=>v.slice(0,2)),V.map(()=>[note,'']));dit(r,1,/^8 lignes n’ont pas de signe entre deux moitiés/,'ensemble');
  // Ce qu'un site ou un livre redit à chaque strophe.
  for(const s of ['نَسْخٌ','دَفْتَرُ حِكَايَاتِ الْقَرْيَةِ']){const r=lu([0,2,4,6].flatMap(i=>[...e.slice(i,i+2),s]).join('\n'));a.equal(r.vers.length,12);a.deepEqual([r.relire.length,r.parties],[1,[]]);dit(r,2,/revient 4 fois, bien plus court que les autres vers. Si ce n’est pas un refrain, retire-le$/,'ensemble')}
});
test('un vers qui n’a pas la longueur, la rime ou le mètre des autres est à relire',()=>{
  const e=V.map(v=>v.join(' * ')),un=(t,i,mots,sorte)=>{const r=lu(t);a.equal(r.relire.length,1,JSON.stringify(r.relire));dit(r,i,mots,sorte);return r.vers.map(v=>v.slice(0,2))};
  un([e[0],e[1]+' '+V[2].join(' '),...e.slice(3)].join('\n'),1,/bien plus longue que les autres vers : .*Tient-elle deux vers \?$/);
  const deux=[0,2,4,6].map(i=>[V[i].join(' '),V[i+1].join(' ')]);for(const t of [deux.map(x=>x.join(' // ')).join('\n'),deux.map(x=>x.join('\t')).join('\n'),srt(deux.map(x=>x.join('\n')))])a.deepEqual(un(t,0,/^chaque moitié est aussi longue qu’un vers entier/,'ensemble'),deux);
  const [titre,pied]=[['حِكَايَةُ الْقَرْيَةِ','نَظْمُ رَجُلٍ مَجْهُولٍ'],['مَنْقُولٌ مِنَ الشَّبَكَةِ','مُشَارَكَةُ الصَّفْحَةِ']];
  dit(lu([...titre,...V.flat()].join('\n')),0,/ne rime pas avec les autres/);dit(lu([...V.flat(),...pied].join('\n')),8,/ne rime pas avec les autres/);
  a.deepEqual(un(V.map(v=>v[1]+'\t'+v[0]).join('\n'),0,/^la même rime revient au bout des premières moitiés/,'ensemble'),V.map(v=>[v[1],v[0]]),'rien n’est retourné');
  dit(lu(V.map((v,i)=>i===3?`${v[1]} * ${v[0]}`:v.join(' * ')).join('\n')),3,/la rime est au bout de sa première moitié/);
  // Un signe, ou la virgule de la phonétique, que le mètre contredit.
  un(V.map((v,i)=>i===2?v.join(' ').replace(' ','* '):v.join(' ')).join('\n'),2,/Le mètre la fait finir après « الثَّوْبَ »/,'coupe');
  un(V.map((v,i)=>v.join(' ')+'\n'+(i===1?PH[1].replace(',','').replace('yaḥmilu','yaḥmilu,'):PH[i])).join('\n'),1,/Le mètre la fait finir après « الدَّرْسَ »/,'coupe');
  // Un seul vers le dit aussi, même sans ses voyelles.
  for(const f of [x=>x,nu]){un(f(V[0].join(' ')).replace(' ',' * '),0,/finit-elle bien après « /,'coupe');a.deepEqual(lu(f(V[0].join(' * '))).relire,[])}
});
test('peu de vers, une hamza, un titre au-dessus : rien de cela n’est suspect',()=>{
  const seul=(...l)=>l.map(([q,k])=>[`${q} ${FAIT[k]}`,`${FAIT[(k+3)%8]} قُرْبَ ${FAIT[k].split(' ')[1].slice(0,-1)}\u0650`]);      // chaque vers y rime avec lui-même
  for(const f of [x=>x,nu]){
    for(const l of [seul(['الْحَارِسُ',0],['الْفَارِسُ',3],['النَّاسُ',4]),seul([QUI[0],3],[QUI[1],4],[QUI[2],0],[QUI[3],2]),V.map((v,i)=>[v[0],v[1].replace(/\S+$/,i===7?'الرَّائِي':'الْمَاءِ')])])a.deepEqual(lu(l.map(v=>f(v.join(' * '))).join('\n')),{vers:l.map(v=>[...v.map(f),'','','']),parties:[],relire:[]});
    const l=[0,1].map(i=>[`${QUI[i]} ${OU[i]}`,`${FAIT[i]} ${OU[i+1]}`].map(f)),r=lu([f('حِكَايَةُ الْقَرْيَةِ'),'',...l.flatMap((v,i)=>[...v,FR[i]])].join('\n'));a.deepEqual([r.vers,r.parties,r.relire.map(x=>x[2])],[l.map((v,i)=>[...v,'',FR[i],'']),[[0,f('حِكَايَةُ الْقَرْيَةِ')]],['titre']])
  }
});
test('une copie de PDF en désordre se voit',()=>{
  const l=V.map(v=>v.map(nu)),voit=(f,mots)=>dit(lu(l.map(f).join('\n')),0,mots,'ensemble');
  voit(v=>v.join(' * ').split(' ').reverse().join(' '),/^les mots semblent à l’envers/);voit(v=>[...v.join(' * ')].reverse().join(''),/^les lettres semblent à l’envers/);
  dit(lu([0,1].flatMap(k=>V.map(v=>v[k])).join('\n')),0,/^toutes les secondes moitiés semblent écrites après toutes les premières/,'ensemble');
  // Trois vers suffisent ; et quelques premières moitiés peuvent rimer entre elles par hasard.
  dit(lu(V.slice(0,3).map(v=>v.join('   ').split(' ').reverse().join(' ')).join('\n')),0,/^les mots semblent à l’envers/,'ensemble');
  dit(lu([...[3,0,2,0,2,0].map((k,i)=>`${QUI[i]} ${FAIT[k]}`),...V.slice(0,6).map(v=>v[1])].join('\n')),0,/^toutes les secondes moitiés semblent/,'ensemble')
});
test('un tableau : la seconde moitié où elle est, une explication en arabe, un fichier .csv',()=>{
  const lignes=(f,s=' | ')=>V.map((v,i)=>f(v,i).join(s)).join('\n'),p=PH.map(x=>x.split(', '));
  a.deepEqual(lu(lignes((v,i)=>[v[0],FR[i],v[1]])),net(null,FR));a.deepEqual(lu(lignes((v,i)=>[v[0],p[i][0],v[1],p[i][1]])),net(PH));
  a.deepEqual(lu('الصدر | العجز | الترجمة\n'+lignes((v,i)=>[...v,FR[i]])),net(null,FR));a.deepEqual(lu('الصدر | العجز\n'+lignes(v=>v)),net());
  let r=lu(lignes((v,i)=>[v.join(' * '),'أَيْ '+OU[i],FR[i]],'\t'));a.deepEqual(r.vers,pleins(null,FR));dit(r,0,/^une autre colonne est en arabe, à côté des vers : « أَيْ .*Elle n’est pas gardée$/,'ensemble');
  dit(lu(lignes((v,i)=>[...v,PH[i],FR[i],'The morning work of the page'])),0,/^la seconde traduction n’est pas reconnue/,'ensemble');
  const c=(f,s)=>V.map((v,i)=>[...v,PH[i],FR[i]].map(f).join(s)).join('\n');for(const t of [c(x=>`"${x}"`,','),c(x=>`"${x}"`,';'),c(x=>/,/.test(x)?`"${x}"`:x,','),c(x=>x,';')])a.deepEqual(lu(t),net(PH,FR),t.slice(0,60));
  // L'arabe au bout de la ligne, après sa traduction ; et là où il y reste, c'est dit.
  for(const f of [(s,p)=>`${p} – ${s}`,(s,p)=>`${p} (${s})`]){
    const t=V.map((v,i)=>f(v.join(' '),FR[i])).join('\n');a.deepEqual(lu(t),net(null,FR));a.deepEqual(lu('حِكَايَةُ النَّهْرِ\n'+t),{...net(null,FR),parties:[[0,'حِكَايَةُ النَّهْرِ']],relire:[[0,'« حِكَايَةُ النَّهْرِ » est pris pour un titre','titre']]})
  }
  dit(lu(V.map((v,i)=>i%2?`${FR[i]} – ${v.join(' ')}`:v.join(' ')+'\n'+FR[i]).join('\n')),0,/^de l’arabe est resté dans la traduction ou la phonétique de 4 vers, comme « الْبَائِعُ /,'ensemble')
});
test('aucune ligne ne fige la page',()=>{
  const t=performance.now(),mille=Array.from({length:300},(_,i)=>V[i%8].join(' '));
  for(const s of [mille.join(' '),nu(mille.join(' ')),mille.join(' * '),V[0].join(' ')+'\t'.repeat(3000)+'3 '+V[1].join(' '),V[0].join('\t'.repeat(20000)),V[0].join(' * ')+'\n'+(FR[0]+'\n').repeat(3000)])T.lire(s);
  a.ok(performance.now()-t<5000)
});
test('des sous-titres : le texte, les temps et les reprises',()=>{
  const dits=[0,1,1,2,3,4,0,5,6,7],r=T.lire(srt(dits.map(i=>V[i].join(' ')+'\n'+PH[i])));
  a.deepEqual([r.vers,r.relire],[pleins(PH),[]]);
  a.deepEqual(r.temps,{debuts:dits.map((v,i)=>[i*4000+1200,v]),fin:41000});
  a.deepEqual(T.reperes(r.temps,60000).slice(0,4),[[1200,0,1],[5200,1,1],[9200,1,0],[13200,2,1]]);
  a.throws(()=>T.reperes(r.temps,37000),/continuent après la fin de l’enregistrement/);
  // La même récitation par une autre voix : ses sous-titres retrouvent les vers du texte que l'on a, dans l'ordre où elle les dit.
  a.deepEqual(T.tempsDe(srt([V[2],V[3],V[2]].map(v=>v.join('\n'))),r.vers).debuts.map(x=>x[1]),[2,3,2]);
  a.throws(()=>T.tempsDe(srt(['الشَّمْسُ تَطْلُعُ خَلْفَ التَّلِّ']),r.vers),/ne disent aucun vers du texte/);
  // Ce qui manque au premier passage est pris à ses reprises ; ce qu'elles disent autrement, et un sous-titre sans texte, sont dits.
  const e=lu(srt([V[0].join(' '),V[1].join(' '),V[0].join(' ')+'\n'+FR[0],V[0].join(' ')+'\n'+FR[1],'♪']));a.deepEqual(e.vers.map(v=>v[3]),[FR[0],'']);
  dit(e,0,/redit avec un autre texte, qui n’est pas gardé/);dit(e,0,/^sous-titre 5 \(00:00:17\) : sans texte/);
  // Ce que l'on entend, le nom de qui récite, des lignes qui défilent. Un refrain entre parenthèses, lui, est du texte.
  const m=lu(srt(['[مُوسِيقَى]',...V.map(v=>'الْمُنْشِدُ: '+v.join('\n')+' ♪'),'[مُوسِيقَى]']));a.deepEqual(m.vers,pleins());dit(m,0,/^sous-titre 1 .* « \[مُوسِيقَى\] » n’est pas un vers, et n’est pas gardé \(2 fois\)$/);dit(m,0,NOM,'ensemble');
  a.equal(lu(srt(V.flatMap(v=>[v.join('\n'),'(يَا نَهْرُ)']))).vers[1][0],'(يَا نَهْرُ)');a.deepEqual(lu(srt(V.map(v=>`[${v[0]}]\n[${v[1]}]`))).vers.map(v=>v.slice(0,2)),V.map(v=>v.map(s=>`[${s}]`)));
  a.deepEqual(lu(srt(V.map(v=>`الصَّدْرُ: ${v[0]}\nالْعَجُزُ: ${v[1]}`))).vers,pleins());
  dit(lu(srt(V.flat().slice(1).map((s,i)=>V.flat()[i]+'\n'+s))),0,/^la même ligne revient d’un sous-titre au suivant/,'ensemble');
  a.ok(T.estSousTitres('WEBVTT\n\n00:01.000 --> 00:02.000\nx'));a.ok(!T.estSousTitres(V.flat().join('\n')))
});
test('un texte sans arabe se lit comme avant : ses titres sont mis à part, et ce qu’il a fallu deviner est dit',()=>{
  const seule=[1,/n’a qu’une moitié : « Vent du soir »/];
  for(const [t,...quoi] of [['Brise * légère\nVent du soir',seule,seule,seule],['a|b|c|d|e'],['Le soir descend…\nsur le pré',[0,/réunies deux par deux/,'ensemble']]])['auto','ligne','paire'].forEach((m,k)=>{
    const r=T.lire(t,m);a.deepEqual({...r,relire:[]},{vers:C.decouper(t,m),parties:[],relire:[],temps:null});a.equal(r.relire.length,quoi[k]?1:0);if(quoi[k])dit(r,...quoi[k])
  });
  const p=PH.map(x=>x.split(', '));dit(lu([0,2,4,6].map(i=>[...p[i],...p[i+1]].join('\n')).join('\n\n')),0,/chaque groupe de lignes est lu comme un seul vers/,'ensemble');
  dit(lu(p.map((x,i)=>x.join(' * ')+'\n'+FR[i]).join('\n')),1,/^8 vers n’ont qu’une moitié, comme « Le travail/,'ensemble');
  const r=lu('# Le matin\nBrise * légère\n# Le soir\nVent * calme\nLune * claire');a.deepEqual([r.vers.map(v=>v[0]),r.parties],[['Brise','Vent','Lune'],[[0,'Le matin'],[1,'Le soir']]])
});
test('les refus disent pourquoi',()=>{
  a.throws(()=>T.lire('PK\u0000\u0001'),/n’est pas un texte lisible/);a.throws(()=>T.lire(V.map(v=>v.join('|')+'|a|b|c|d').join('\n')),/cinq colonnes/);
  a.throws(()=>T.lire('\ufe8d\ufedf\ufeee\ufedf\ufeaa \ufef3\ufed4\ufe98\ufea2 ا'),/vient d’un PDF/);a.deepEqual(T.lire('').vers,[])
});
test('corriger : les titres, les doutes et les temps suivent leurs vers',()=>{
  const o=()=>({vers:pleins(),parties:[[0,'Un'],[3,'Deux']],relire:[[2,'x'],[3,'y'],[5,'z']],temps:{debuts:[[0,0],[10,3],[20,3],[30,5]],fin:40}});
  let x=o();T.inserer(x,2);a.deepEqual([x.vers.length,x.vers[3],x.parties,x.relire,x.temps.debuts],[9,['','','','',''],[[0,'Un'],[4,'Deux']],[[2,'x'],[4,'y'],[6,'z']],[[0,0],[10,4],[20,4],[30,6]]]);
  x=o();T.retirer(x,3);a.deepEqual([x.vers.length,x.vers[3][0],x.parties,x.relire,x.temps.debuts],[7,V[4][0],[[0,'Un'],[3,'Deux']],[[2,'x'],[4,'z']],[[0,0],[30,4]]]);
  x=o();T.enTitre(x,3);a.deepEqual([x.vers.length,x.parties],[7,[[0,'Un'],[3,'Deux · '+V[3].join(' ')]]]);
  x=o();T.enVers(x,1);a.deepEqual([x.vers.length,x.vers[3],x.vers[4][0],x.parties,x.relire,x.temps.debuts],[9,['Deux','','','',''],V[3][0],[[0,'Un']],[[2,'x'],[4,'y'],[6,'z']],[[0,0],[10,4],[20,4],[30,6]]]);
  // « C'est un titre », puis « C'est un vers » : tout revient, et le vers est le même tableau, auquel tient son repère.
  x=o();x.vers[3]=[...V[3],PH[3],FR[3],WO[3]];const avant=structuredClone(x),v=x.vers[3];T.enTitre(x,3);T.enTitre(x,3);T.enVers(x,1);T.enVers(x,1);x.relire.sort((a,b)=>a[0]-b[0]);a.deepEqual(x,avant);a.equal(x.vers[3],v);
  const place=new Map([[0,0],[1,2],[3,3]]);      // un vers inséré après le premier, le troisième retiré
  a.deepEqual(T.deplacer([[0,0,1],[10,0,2],[20,1,1],[30,2,1],[35,2,2],[40,-1,0],[50,3,1],[60,1,0]],place),[[0,0,1],[10,0,2],[20,2,1],[30,-1,0],[40,-1,0],[50,3,1],[60,2,0]]);
  x=o();T.enTitre(x,7);a.deepEqual([x.vers.length,x.parties],[7,[[0,'Un'],[3,'Deux']]],'un titre que ne suit aucun vers n’en est pas un');
  x=o();T.enTitre(x,2);a.deepEqual(x.parties,[[0,'Un'],[2,V[2].join(' ')+' · Deux']],'il se lit avant le titre du vers suivant');
  // Chaque voix qui attend son enregistrement a les siens ; et la fiche enregistrée, d'où tout vient, ne bouge pas tant que rien n'est gardé.
  const garde={debuts:[[5,0],[15,3],[25,4]],fin:30},parties=[[0,'Un'],[3,'Deux']],voix=()=>[{nom:'a',temps:garde},{nom:'b',temps:null},{nom:'c',temps:{debuts:[[7,2],[9,3]],fin:12}}];
  for(const cle of ['voix','attente']){
    x={...o(),parties,[cle]:voix()};T.inserer(x,2);a.deepEqual(x[cle].map(v=>v.temps?.debuts),[[[5,0],[15,4],[25,5]],undefined,[[7,2],[9,4]]]);
    T.retirer(x,4);a.deepEqual(x[cle].map(v=>v.temps?.debuts),[[[5,0],[25,4]],undefined,[[7,2]]]);a.equal(x[cle][0].temps.fin,30);
    x={...o(),parties,[cle]:voix()};T.enTitre(x,1);T.enVers(x,2);T.enVers(x,0)
  }
  a.deepEqual([garde,parties],[{debuts:[[5,0],[15,3],[25,4]],fin:30},[[0,'Un'],[3,'Deux']]])
});
test('une ligne dont la colonne est déjà dite n’en change pas, quelle que soit sa langue',()=>{
  for(const c of [[PH,FR,WO],[[],[],FR],[[],WO,FR],[[],[],[]]]){
    const u=V.map((v,i)=>({ar:v,reste:c.map(x=>x[i]||''),fixe:true}));
    a.deepEqual(T.colonnes(u).l.map(v=>[...v,'','',''].slice(0,5)),V.map((v,i)=>[...v,...c.map(x=>x[i]||'')]))
  }
});
