/* Offline commentaries: file format, quotes and passages. No interface here. */
const TafsirCore=(()=>{'use strict';
const MARK=/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640\u200c-\u200f\ufeff]/;
const FOLD={'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ی':'ي','ؤ':'و','ئ':'ي','ة':'ه'};
// By year of death. `trait` tells the reader what to expect from the book, not whether it is right.
const AUTHORS=[
 {id:'tabari',name:'Ṭabarî',full:'Muḥammad ibn Jarîr aṭ-Ṭabarî',h:310,ad:923,book:'Jâmiʿ al-bayân',ar:'جامع البيان',trait:'Rapporte les avis des premières générations avec leurs chaînes, puis tranche.'},
 {id:'samarqandi',name:'Samarqandî',full:'Abû al-Layth as-Samarqandî',h:373,ad:983,book:'Baḥr al-ʿulûm',ar:'بحر العلوم',trait:'Juriste hanafite. Explication brève et récits.'},
 {id:'mawardi',name:'Mâwardî',full:'Abû al-Ḥasan al-Mâwardî',h:450,ad:1058,book:'An-Nukat wa-l-ʿuyûn',ar:'النكت والعيون',trait:'Juriste chaféite. Énumère les avis et nomme leurs auteurs.'},
 {id:'baghawi',name:'Baghawî',full:'Al-Ḥusayn ibn Masʿûd al-Baghawî',h:516,ad:1122,book:'Maʿâlim at-tanzîl',ar:'معالم التنزيل',trait:'Juriste chaféite et traditionniste. Appuie le sens sur les hadiths.'},
 {id:'zamakhshari',name:'Zamakhsharî',full:'Maḥmûd ibn ʿUmar az-Zamakhsharî',h:538,ad:1144,book:'Al-Kashshâf',ar:'الكشاف',trait:'Maître de la langue et de la rhétorique. Hanafite, de théologie muʿtazilite.'},
 {id:'ibnatiyya',name:'Ibn ʿAṭiyya',full:'ʿAbd al-Ḥaqq ibn ʿAṭiyya',h:541,ad:1147,book:'Al-Muḥarrar al-wajîz',ar:'المحرر الوجيز',trait:'Juge malikite d’al-Andalus. Pèse les avis et les lectures.'},
 {id:'ibnjawzi',name:'Ibn al-Jawzî',full:'ʿAbd ar-Raḥmân ibn al-Jawzî',h:597,ad:1201,book:'Zâd al-masîr',ar:'زاد المسير',trait:'Prédicateur hanbalite de Bagdad. Résume et classe les avis.'},
 {id:'razi',name:'Râzî',full:'Fakhr ad-Dîn ar-Râzî',h:606,ad:1210,book:'Mafâtîḥ al-ghayb',ar:'مفاتيح الغيب',trait:'Théologien acharite, chaféite. Pose des questions et discute les réponses.'},
 {id:'qurtubi',name:'Qurṭubî',full:'Muḥammad ibn Aḥmad al-Qurṭubî',h:671,ad:1273,book:'Al-Jâmiʿ li-aḥkâm al-Qurʾân',ar:'الجامع لأحكام القرآن',trait:'Juriste malikite de Cordoue. Tire les règles pratiques.'},
 {id:'baydawi',name:'Bayḍâwî',full:'Nâṣir ad-Dîn al-Bayḍâwî',h:685,ad:1286,book:'Anwâr at-tanzîl',ar:'أنوار التنزيل',trait:'Juge chaféite, acharite. Condensé très étudié.'},
 {id:'nasafi',name:'Nasafî',full:'Abû al-Barakât an-Nasafî',h:710,ad:1310,book:'Madârik at-tanzîl',ar:'مدارك التنزيل',trait:'Hanafite. Texte court sur la langue et le sens.'},
 {id:'ibnjuzayy',name:'Ibn Juzayy',full:'Muḥammad ibn Aḥmad ibn Juzayy',h:741,ad:1340,book:'At-Tashîl',ar:'التسهيل لعلوم التنزيل',trait:'Malikite de Grenade. Va à l’essentiel.'},
 {id:'abuhayyan',name:'Abû Ḥayyân',full:'Abû Ḥayyân al-Gharnâṭî',h:745,ad:1344,book:'Al-Baḥr al-muḥîṭ',ar:'البحر المحيط',trait:'Grammairien de Grenade. Analyse la phrase et les lectures.'},
 {id:'ibnkathir',name:'Ibn Kathîr',full:'Ismâʿîl ibn Kathîr',h:774,ad:1373,book:'Tafsîr al-Qurʾân al-ʿaẓîm',ar:'تفسير القرآن العظيم',trait:'Traditionniste chaféite de Damas. Explique par le Coran, puis par les hadiths.'},
 {id:'thaalibi',name:'Thaʿâlibî',full:'ʿAbd ar-Raḥmân ath-Thaʿâlibî',h:875,ad:1471,book:'Al-Jawâhir al-ḥisân',ar:'الجواهر الحسان',trait:'Savant malikite d’Alger. Reprend Ibn ʿAṭiyya et y ajoute la dimension spirituelle.'},
 {id:'jalalayn',name:'Jalâlayn',full:'Jalâl ad-Dîn al-Maḥallî et Jalâl ad-Dîn as-Suyûṭî',h:911,ad:1505,book:'Tafsîr al-Jalâlayn',ar:'تفسير الجلالين',trait:'Chaféites du Caire. Quelques mots par expression.'}
];
const author=id=>AUTHORS.find(a=>a.id===id);

/* One surah of one commentary: a JSON line [[first verse,last verse,bytes],…], then as many zlib streams.
   Each byte is a rank in the book's own table; 255 announces a code point on three bytes. */
function parts(buffer){
  const all=new Uint8Array(buffer),cut=all.indexOf(10);
  if(cut<0)throw Error('Fichier de commentaire illisible');
  let at=cut+1;
  return JSON.parse(new TextDecoder().decode(all.subarray(0,cut))).map(([from,to,size])=>{const p={from,to,bytes:all.subarray(at,at+size)};at+=size;return p});
}
function text(bytes,table){
  const letters=Array.isArray(table)?table:Array.from(table),out=[];let s='';
  for(let i=0;i<bytes.length;i++){
    if(bytes[i]===255){s+=String.fromCodePoint(bytes[i+1]|bytes[i+2]<<8|bytes[i+3]<<16);i+=3}
    else s+=letters[bytes[i]];
    if(s.length>8192){out.push(s);s=''}
  }
  return out.join('')+s;
}
const blocks=s=>s?s.split('\x02').map(p=>{const [from,to,t]=p.split('\x01');return {from:Number(from),to:Number(to),text:t}}):[];
async function inflate(bytes){
  if(typeof DecompressionStream!=='function')throw Error('Cet appareil doit être mis à jour (Android System WebView) pour lire les commentaires');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
async function passage(buffer,table,verse,open=inflate){
  const p=parts(buffer).find(p=>p.from<=verse&&verse<=p.to);
  return p?blocks(text(await open(p.bytes),table)).find(b=>b.from<=verse&&verse<=b.to)||null:null;
}

// Verses commented by a book: [first, last, first, last, …].
const covers=(list,verse)=>{for(let i=0;i<(list?.length||0);i+=2)if(list[i]<=verse&&verse<=list[i+1])return [list[i],list[i+1]];return null};
function letters(s){
  let out='',gap=false;const at=[];
  for(let i=0;i<s.length;i++){
    if(MARK.test(s[i]))continue;
    const c=FOLD[s[i]]||s[i];
    if(c>='\u0621'&&c<='\u064a'){if(gap&&out){out+=' ';at.push(i)}out+=c;at.push(i);gap=false}else gap=true;
  }
  return {out,at};
}
/* Where a quote stands in the passage, vowels and punctuation aside: [start, end[ or null. */
function locate(passage,quote){
  const p=letters(passage),q=letters(quote).out;
  if(!q)return null;
  const i=(' '+p.out+' ').indexOf(' '+q+' ');
  if(i<0)return null;
  let end=p.at[i+q.length-1]+1;
  while(end<passage.length&&MARK.test(passage[end]))end++;
  return [p.at[i],end];
}
/* In a passage shared by several verses, where this verse begins to be quoted. */
function verseAt(passage,verse){
  const words=letters(verse).out.split(' ').filter(Boolean),re=/﴿([^﴾]*)﴾/g;
  for(const size of words.length===1?[1]:[4,3,2]){
    if(words.length<size)continue;
    const head=words.slice(0,size).join(' ');let m;re.lastIndex=0;
    while((m=re.exec(passage)))if((letters(m[1]).out+' ').startsWith(head+' '))return m.index;
  }
  return -1;
}
/* Paragraphs cut into plain, Quranic and quoted pieces, so the interface never builds HTML from the source. */
function pieces(passage,mark){
  const cuts=[];let m;const re=/﴿[^﴾]*﴾/g;
  while((m=re.exec(passage)))cuts.push([m.index,m.index+m[0].length]);
  const inside=(list,i)=>list.some(([a,b])=>a<=i&&i<b),edges=new Set(cuts.flat());
  if(mark){edges.add(mark[0]);edges.add(mark[1])}
  const out=[];let at=0;
  for(const line of passage.split('\n')){
    const end=at+line.length,stops=[at,...[...edges].filter(e=>e>at&&e<end).sort((a,b)=>a-b),end],row=[];
    for(let i=0;i+1<stops.length;i++)if(stops[i]<stops[i+1])row.push({text:passage.slice(stops[i],stops[i+1]),verse:inside(cuts,stops[i]),mark:!!mark&&mark[0]<=stops[i]&&stops[i]<mark[1]});
    if(row.length)out.push(row);
    at=end+1;
  }
  return out;
}
return {AUTHORS,author,parts,text,blocks,passage,covers,locate,verseAt,pieces,inflate};
})();
if(typeof module!=='undefined')module.exports=TafsirCore;
