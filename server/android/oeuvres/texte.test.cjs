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
const pleins=(...c)=>V.map((v,i)=>[...v,...Array.from({length:3},(_,k)=>c[k]?.[i]??'')]),lu=(t,mode)=>{const {vers,parties,relire}=T.lire(t,mode);return {vers,parties,relire}},net=(...c)=>({vers:pleins(...c),parties:[],relire:[]});
const srt=(l,saut=4000)=>l.map((x,i)=>{const h=ms=>new Date(ms).toISOString().slice(11,23).replace('.',',');return `${i+1}\n${h(i*saut+1200)} --> ${h((i+1)*saut+1000)}\n${x}\n`}).join('\n');

test('un vers par ligne, sans aucun signe : les deux moitiés se trouvent au mètre',()=>{
  a.deepEqual(lu(V.map(v=>v.join(' ')).join('\n')),net());
  const sans=lu(V.map(v=>nu(v.join(' '))).join('\n'));
  a.deepEqual(sans.vers.map(v=>v.slice(0,2)),V.map(v=>v.map(nu)));
  a.ok(sans.relire.every(x=>x[2]==='coupe'))
});
test('tous les signes entre deux moitiés, et deux lignes par vers',()=>{
  for(const s of [' * ','*',' ** ',' ٭ ',' ۞ ',' … ',' ... ',' .... ',' | ','\t','   ','، ',' - ',' / ',' ـــــ ',' // ','\n',' *\n'])a.deepEqual(lu(V.map(v=>v.join(s)).join('\n')),net(),JSON.stringify(s));
  a.deepEqual(lu(V.map(v=>v.join('\n')).join('\n\n')),net());a.deepEqual(lu(V.flat().join('\n\n')),net(),'une ligne vide entre toutes');
  a.deepEqual(lu(V.map(v=>'۞ '+v.join(' ٭ ')+' ۞').join('\n')),net(),'une étoile au bord de la ligne n’est pas du texte');
  a.deepEqual(lu(V.map(v=>`${v[0]} (${v[0].split(' ')[0]}) * ${v[1]}`).slice(0,1).join('\n')).vers[0][0],`${V[0][0]} (${V[0][0].split(' ')[0]})`)
});
test('les numéros partent quand ils se suivent, et seulement alors',()=>{
  const ar=n=>String(n).replace(/\d/g,c=>'٠١٢٣٤٥٦٧٨٩'[c]);
  for(const [t,j] of [[i=>`${i}. `,' '],[i=>`(${i}) `,' * '],[i=>`${ar(i)}- `,'\n'],[i=>`﴿${ar(i)}﴾ `,' '],[i=>`${i}\n`,'\n']])a.deepEqual(lu(V.map((v,i)=>t(i+1)+v.join(j)).join('\n')),net(),t(1)+JSON.stringify(j));
  for(const j of [' ','\n'])for(const t of [i=>` ﴿${ar(i)}﴾`,i=>` (${i})`,i=>`\n${i}`])a.deepEqual(lu(V.map((v,i)=>v.join(j)+t(i+1)).join('\n')),net(),t(1)+JSON.stringify(j));
  a.deepEqual(lu(V.map((v,i)=>`${i+1}. ${v.join(' ')}\n${i+1}. ${PH[i]}`).join('\n')),net(PH));
  const [r]=[lu(V.map((v,i)=>v[0]+(i===3?' 7':'')+' * '+v[1]).join('\n'))];
  a.equal(r.vers[3][0],V[3][0]+' 7');a.match(r.relire[0][1],/un chiffre dans l’arabe/)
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
  // Un vers d'une pièce que le mètre ne sait pas couper se coupe à la virgule de sa phonétique.
  a.deepEqual(lu(`${V[0].join(' ')}\n${PH[0]}`).vers[0],[...V[0],PH[0],'','']);
  // Un livre de « Mes fichiers » rend ses passages ainsi.
  a.deepEqual(lu(V.map((v,i)=>C.ligneDeLivre([v.join('\n'),PH[i],FR[i]])).join('\n')),net(PH,FR));a.deepEqual(lu(V.map(v=>C.ligneDeLivre([v.join(' '),'',''])).join('\n')),net())
});
test('les titres sont mis à part, et dits',()=>{
  const l=V.map(v=>v.join('\n')),r=lu(['المقدمة',l[0],l[1],'الفصل الأول',...l.slice(2)].join('\n'));
  a.deepEqual([r.vers,r.parties,r.relire.map(x=>[x[0],x[2]])],[pleins(),[[0,'المقدمة'],[2,'الفصل الأول']],[[0,'titre'],[2,'titre']]]);
  const w=lu(['# Le matin',...l.slice(0,4),'# Le soir',...l.slice(4)].join('\n'));a.deepEqual([w.vers,w.parties],[pleins(),[[0,'Le matin'],[4,'Le soir']]])
});
test('une prose, une liste de mots gardent leurs lignes entières',()=>{
  const prose=['خَرَجَ الْحَارِسُ مِنَ الْبَيْتِ','ثُمَّ مَشَى إِلَى السُّوقِ الْكَبِيرِ وَاشْتَرَى خُبْزًا وَتُفَّاحًا لِأَهْلِهِ','وَكَانَ الْمَطَرُ يَنْزِلُ','فَجَلَسَ تَحْتَ شَجَرَةٍ وَانْتَظَرَ طَوِيلًا حَتَّى سَكَنَتِ الرِّيحُ وَظَهَرَتِ الشَّمْسُ فَوْقَ الْجَبَلِ','ثُمَّ رَجَعَ'];
  for(const f of [x=>x,nu]){const r=lu(prose.map(f).join('\n'));a.deepEqual(r.vers.map(v=>v.slice(0,2)),prose.map(x=>[f(x),'']));a.equal(r.relire.length,1);a.match(r.relire[0][1],/mets une étoile entre les deux/i)}
  const liste=['وَرْدٌ','خُبْزٌ','نَهْرٌ','جَبَلٌ','بَيْتٌ وَبَابٌ','كِتَابٌ'];a.deepEqual(lu(liste.join('\n')).vers.map(v=>v[0]),liste)
});
test('la mise en page se choisit aussi',()=>{
  const l=V.flat();
  a.deepEqual(lu(l.join('\n'),'paire').vers,pleins());a.deepEqual(lu(l.slice(0,3).join('\n'),'ligne').vers.map(v=>v.filter(Boolean).join(' ')),l.slice(0,3));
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
test('des sous-titres : le texte, les temps et les reprises',()=>{
  const dits=[0,1,1,2,3,4,0,5,6,7],r=T.lire(srt(dits.map(i=>V[i].join(' ')+'\n'+PH[i])));
  a.deepEqual([r.vers,r.relire],[pleins(PH),[]]);
  a.deepEqual(r.temps,{debuts:dits.map((v,i)=>[i*4000+1200,v]),fin:41000});
  a.deepEqual(T.reperes(r.temps,60000).slice(0,4),[[1200,0,1],[5200,1,1],[9200,1,0],[13200,2,1]]);
  a.throws(()=>T.reperes(r.temps,37000),/continuent après la fin de l’enregistrement/);
  // La même récitation par une autre voix : ses sous-titres retrouvent les vers du texte que l'on a, dans l'ordre où elle les dit.
  a.deepEqual(T.tempsDe(srt([V[2],V[3],V[2]].map(v=>v.join('\n'))),r.vers).debuts.map(x=>x[1]),[2,3,2]);
  a.throws(()=>T.tempsDe(srt(['الشَّمْسُ تَطْلُعُ خَلْفَ التَّلِّ']),r.vers),/ne disent aucun vers du texte/);
  a.ok(T.estSousTitres('WEBVTT\n\n00:01.000 --> 00:02.000\nx'));a.ok(!T.estSousTitres(V.flat().join('\n')))
});
test('un texte sans arabe se lit comme avant, et ses titres sont mis à part',()=>{
  for(const t of ['Brise * légère\nVent du soir','a|b|c|d|e','Le soir descend…\nsur le pré'])for(const m of ['auto','ligne','paire'])a.deepEqual(T.lire(t,m),{vers:C.decouper(t,m),parties:[],relire:[],temps:null});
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
  const place=new Map([[0,0],[1,2],[3,3]]);      // un vers inséré après le premier, le troisième retiré
  a.deepEqual(T.deplacer([[0,0,1],[10,0,2],[20,1,1],[30,2,1],[35,2,2],[40,-1,0],[50,3,1],[60,1,0]],place),[[0,0,1],[10,0,2],[20,2,1],[30,-1,0],[40,-1,0],[50,3,1],[60,2,0]]);
  x=o();T.enTitre(x,7);a.deepEqual([x.vers.length,x.parties],[7,[[0,'Un'],[3,'Deux']]],'un titre que ne suit aucun vers n’en est pas un')
});
