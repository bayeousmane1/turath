/* Khatm Kamil : repères communs à la page des participants et à l'application.
   r vaut « h » (Hafs, 6236 versets) ou « w » (Warsh, 6214) ; un verset est désigné par son rang dans le Coran. */
const KC=(()=>{'use strict';
const n36=s=>s.split(' ').map(x=>parseInt(x,36));
const cumul=a=>{const o=[1];for(const x of a)o.push(o[o.length-1]+x);return o};
const NOMS='Al-Fatiha|Al-Baqara|Aal-e-Imran|An-Nisa|Al-Maeda|Al-Anaam|Al-Araf|Al-Anfal|At-Taubah|Yunus|Hud|Yusuf|Ar-Rad|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Taha|Al-Anbiya|Al-Hajj|Al-Mumenoon|An-Noor|Al-Furqan|Ash-Shuara|An-Naml|Al-Qasas|Al-Ankaboot|Ar-Room|Luqman|As-Sajda|Al-Ahzab|Saba|Fatir|Ya-Seen|As-Saaffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiya|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujraat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Al-Rahman|Al-Waqia|Al-Hadid|Al-Mujadila|Al-Hashr|Al-Mumtahina|As-Saff|Al-Jumua|Al-Munafiqoon|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haaqqa|Al-Maarij|Nooh|Al-Jinn|Al-Muzzammil|Al-Muddathir|Al-Qiyama|Al-Insan|Al-Mursalat|An-Naba|An-Naziat|Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Burooj|At-Tariq|Al-Ala|Al-Ghashiya|Al-Fajr|Al-Balad|Ash-Shams|Al-Lail|Ad-Dhuha|Al-Inshirah|At-Tin|Al-Alaq|Al-Qadr|Al-Bayyina|Al-Zalzala|Al-Adiyat|Al-Qaria|At-Takathur|Al-Asr|Al-Humaza|Al-Fil|Quraish|Al-Maun|Al-Kauther|Al-Kafiroon|An-Nasr|Al-Masadd|Al-Ikhlas|Al-Falaq|An-Nas'.split('|');
const ARABE='الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الإنفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس'.split('|');
const COMPTE={h:n36('7 7y 5k 4w 3c 4l 5q 23 3l 31 3f 33 17 1g 2r 3k 33 32 2q 3r 34 26 3a 1s 25 6b 2l 2g 1x 1o y u 21 1i 19 2b 52 2g 23 2d 1i 1h 2h 1n 11 z 12 t i 19 1o 1d 1q 1j 26 2o t m o d e b b i c c u 1g 1g 18 s s k 1k 14 v 1e 14 1a 16 t j 10 p m h j q u k f l b 8 8 j 5 8 8 b b 8 3 9 5 4 7 3 6 3 5 4 5 6'),
 w:n36('7 7x 5k 4v 3e 4n 5q 24 3m 31 3d 33 18 1i 2r 3k 32 2x 2r 3q 33 24 3b 1q 25 6a 2n 2g 1x 1n x u 21 1i 1a 2a 52 2e 20 2c 1h 1e 2h 1k 10 y 13 t i 19 1o 1b 1p 1j 25 2r s l o d e b b i c c v 1g 1g 18 u s i 1j 13 v 1e 14 19 16 t j 10 p m h j q w k f l b 8 8 k 5 8 9 b a 8 3 9 5 5 6 3 6 3 5 4 5 6')};
// Lettres écrites par sourate, en dizaines : elles donnent les durées et les parts équilibrées.
const LETTRES=n36('e 1zu 14y 18m xe yv 13h eu ue ku lf jz 9p 9p 7u le i7 i0 aq et dt ej c7 fq am fg d6 g9 bt 9i 5x 4a fq 9u 8u 8e am 8d da dz 99 9n 9v 41 5o 7a 6m 6v 47 45 48 3m 3y 42 4l 4r 6y 5l 5d 4a 2m 23 27 2z 3a 2z 3p 3i 33 2n 2n 32 2d 2u 1v 30 2a 26 25 1j 17 x 22 18 1a p u 12 1m y p v g a g s b 14 g g g c 7 d a 8 b 4 a 8 8 5 7 8');
const DEBUT={h:cumul(COMPTE.h),w:cumul(COMPTE.w)};
const HIZB={h:cumul(n36('29 1v 1p 1e 1c 26 26 1h 1s 1o 1j 1j 22 23 1j 2f 2b 24 1w 1n 1q 2h 26 2k 25 25 45 26 2q 2f 3q 3r 34 26 3u 1s 4n 4s 2g 2b 2x 21 1u 2v 5k 4d 2c 2j 2c 4i 2i 2x 5g 5n 21 1s 5q 69 7o')),
 w:cumul(n36('29 1u 1o 1e 1d 24 28 1h 1q 1p 1h 1n 23 23 1n 2b 2c 24 1x 1o 1q 2h 25 2j 27 26 45 26 2q 2d 3n 3q 33 24 3v 1q 4n 4t 2g 2b 2v 21 1u 2v 5k 4a 2a 2h 28 4f 2i 2x 5d 5o 20 1s 5t 65 7n'))};
const TOTAL={h:6236,w:6214};
// Basmala d'ouverture, reprise telle quelle du texte de chaque riwaya (1:1 pour Hafs, 27:30 pour Warsh).
const BASMALA={h:'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',w:'بِسْمِ ࡴ۬للَّهِ ࡴ۬لرَّحْمَٰنِ ࡴ۬لرَّحِيمِ'};
// Nom d'une part : français (singulier, pluriel), arabe, anglais (singulier, pluriel).
const MODES={manzil:['Manzil','Manzil','المنزل','Manzil','Manzil'],juz:['Juz','Juz','الجزء','Juz','Juz'],hizb:['Hizb','Hizb','الحزب','Hizb','Hizb'],nisf:['Demi-hizb','Demi-hizb','نصف الحزب','Half hizb','Half hizbs'],rub:['Quart','Quarts','الربع','Quarter','Quarters'],
 thumn:['Thumn','Thumn','الثمن','Thumn','Thumn'],sourate:['Sourate','Sourates','السورة','Surah','Surahs'],page:['Page','Pages','الصفحة','Page','Pages'],carte:['Part','Parts','النصيب','Part','Parts']};
const MOTS={fr:[' · début',' · suite',' min',' h'],ar:[' · البداية',' · التتمة',' دقيقة',' س'],en:[' · start',' · rest',' min',' h']};
// Lettres lues par minute : un juz en une vingtaine de minutes, le rythme d'une lecture courante.
const VITESSE=540;
const esc=s=>String(s===undefined||s===null?'':s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const rang=(t,i)=>{let a=0,b=t.length-1;while(a<b){const m=(a+b+1)>>1;if(t[m]<=i)a=m;else b=m-1}return a};
const ref=(r,i)=>{const s=rang(DEBUT[r],i);return[s+1,i-DEBUT[r][s]+1]};
const chiffres=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const poids=(r,a,b)=>{let o=0;for(let s=ref(r,a)[0]-1;s<114&&DEBUT[r][s]<=b;s++)o+=LETTRES[s]*10*(Math.min(b,DEBUT[r][s+1]-1)-Math.max(a,DEBUT[r][s])+1)/COMPTE[r][s];return o};
const duree=(m,l='fr')=>{const w=MOTS[l];m=m<10?Math.max(1,Math.round(m)):Math.round(m/5)*5;return m<60?`~${m}${w[2]}`:`~${Math.floor(m/60)}${w[3]}${m%60?' '+String(m%60).padStart(2,'0'):''}`};
const temps=(r,a,b,l)=>duree(poids(r,a,b)/VITESSE,l);
function portee(r,a,b,l='fr'){
 const[s,v]=ref(r,a),[t,w]=ref(r,b),ar=l==='ar',N=ar?ARABE:NOMS,p=l==='en'?['Surahs ',' to ','Surah ',' complete',', verse ',', verses ']:['Sourates ',' à ','Sourate ',' entière',', verset ',', versets '];
 return{s,v,t,w,noms:s===t?N[s-1]:`${N[s-1]} ${ar?'←':'→'} ${N[t-1]}`,exact:`${s}:${v} → ${t}:${w}`,
  detail:ar?(s===t&&v===w?`${N[s-1]} ${v}`:`${N[s-1]} ${v} ← ${N[t-1]} ${w}`):s!==t?p[0]+s+p[1]+t:v===1&&w===COMPTE[r][s-1]?p[2]+s+p[3]:v===w?p[2]+s+p[4]+v:p[2]+s+p[5]+v+p[1]+w};
}
const fin=(k,d,i)=>(d[i+1]||TOTAL[k.r]+1)-1;
// Une part complète porte le nom de son unité ; un morceau (relais, redécoupage) précise d'où il part.
const unite=(k,n,l='fr')=>MODES[k.m][l==='ar'?2:(l==='en'?3:0)+(n>1?1:0)];
function titre(k,a,b,l='fr'){
 const u=rang(k.s,a);
 return `${unite(k,1,l)} ${u+1}`+(a===k.s[u]&&b===fin(k,k.s,u)?'':MOTS[l][a===k.s[u]?0:1]);
}
const parts=k=>k.rd.flatMap(([n,l,s])=>{const d=l||k.s;return d.map((a,i)=>({n,a,b:fin(k,d,i),st:+s[i],u:rang(k.s,a)}))});
/* Vue d'un tour : une case par unité, même quand elle a été morcelée. */
function tour(k,n){
 const p=parts(k).filter(x=>x.n===n),cases=k.s.map((a,i)=>({u:i,a,b:fin(k,k.s,i),l:[]}));
 for(const x of p)cases[x.u].l.push(x);
 const libre=k.m==='sourate'||k.m==='manzil';let fait=0,total=0,finis=0;
 for(const c of cases){
  const e=c.l.map(x=>x.st),t=poids(k.r,c.a,c.b),d=c.l.reduce((o,x)=>o+(x.st===2?poids(k.r,x.a,x.b):0),0);
  c.st=e.every(x=>x===2)?2:e.every(x=>!x)?0:1;c.part=d/t;c.libre=e.includes(0);c.dem=e.includes(3);if(c.st===2)finis++;
  const w=libre?t:1;fait+=w*c.part;total+=w;
 }
 return{n,p,cases,finis,total:cases.length,pct:finis===cases.length?100:Math.min(99,Math.floor(fait/total*100+1e-6))};
}
// Le serveur n'envoie que ce qui a changé ; l'état complet se reconstruit à partir du précédent.
const fusion=(k,x)=>!x.rd?{...k,...x}:x.s?x:{...x,s:k.s,rd:x.rd.map(([n,l,s])=>[n,l===null?(k.rd.find(y=>y[0]===n)||[0,0])[1]:l,s])};
// Tour affiché : le premier où il reste une part libre, sinon le premier inachevé, sinon le dernier.
const courant=k=>(k.rd.find(x=>x[2].includes('0'))||k.rd.find(x=>/[013]/.test(x[2]))||k.rd[k.rd.length-1])[0];
const fichiers=(r,a,b)=>{const o=[];for(let i=rang(HIZB[r],a);i<=Math.min(59,rang(HIZB[r],b));i++)o.push([`${r}${String(i+1).padStart(2,'0')}`,HIZB[r][i]]);return o};
/* Indicatif du pays d'après le fuseau horaire de l'appareil : une aide à la saisie du téléphone, que chacun peut corriger. */
const VILLES='Dakar221 Banjul220 Nouakchott222 Bamako223 Conakry224 Abidjan225 Ouagadougou226 Niamey227 Lome228 Porto-Novo229 Bissau245 Freetown232 Accra233 Lagos234 Ndjamena235 Douala237 Libreville241 Brazzaville242 Kinshasa243 Casablanca212 El_Aaiun212 Algiers213 Tunis216 Tripoli218 Cairo20 Khartoum249 Comoro269 Djibouti253 Paris33 Brussels32 Zurich41 Luxembourg352 Rome39 Madrid34 Berlin49 London44 Amsterdam31 Lisbon351 Istanbul90 Riyadh966 Dubai971 Qatar974 Kuwait965 New_York1 Chicago1 Denver1 Los_Angeles1 Toronto1 ';
const indicatif=z=>{try{z=z||Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){z=''}const v=String(z).split('/').pop(),i=(' '+VILLES).indexOf(' '+v);return v&&i>=0?(' '+VILLES).slice(i+1+v.length).match(/^\d*/)[0]:''};
/* Texte exact d'une part. charger(nom) rend le contenu d'un fichier de hizb, un verset par ligne. */
async function versets(r,a,b,charger){
 const o={};
 for(const[f,d]of fichiers(r,a,b))(await charger(f)).trimEnd().split('\n').forEach((t,i)=>{if(d+i>=a&&d+i<=b)o[d+i]=t});
 for(let i=a;i<=b;i++)if(!o[i])throw Error('Texte incomplet');
 return o;
}
function lecture(r,a,b,v,l='fr'){
 const w=l==='ar'?['من الآية ','عدد الآيات ','']:l==='en'?['from verse ','',' verses']:['à partir du verset ','',' versets'];let o='';
 for(let i=a;i<=b;i++){
  const[s,n]=ref(r,i);
  if(i===a||n===1)o+=`${i>a?'</p>':''}<h2 class="kl-sourate"><span lang="ar" dir="rtl">سورة ${ARABE[s-1]}</span><small>${l==='ar'?'':NOMS[s-1]+' · '}${n>1?w[0]+n:w[1]+COMPTE[r][s-1]+w[2]}</small></h2>${n===1&&s!==9&&!(s===1&&r==='h')?`<p class="kl-basmala" lang="ar" dir="rtl">${BASMALA[r]}</p>`:''}<p class="kl-texte" lang="ar" dir="rtl">`;
  o+=`<span data-i="${i}">${esc(v[i])}\u00a0<b>۝${chiffres(n)}</b></span> `;
 }
 return o+'</p>';
}
return{NOMS,ARABE,COMPTE,DEBUT,HIZB,TOTAL,BASMALA,MODES,VITESSE,esc,rang,ref,chiffres,poids,duree,temps,portee,unite,titre,parts,tour,fusion,courant,fichiers,versets,lecture,indicatif};
})();
if(typeof module!=='undefined')module.exports=KC;
