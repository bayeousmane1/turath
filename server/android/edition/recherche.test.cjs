/* La recherche d'une sourate par son nom : la règle de comparaison d'accueil.js, essayée telle qu'elle part dans l'application,
   sur les vrais noms des 114 sourates (quran-data.json, dans les sources extraites d'où les essais sont lancés). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'accueil.js'),'utf8'),debut=source.indexOf('const Sourates='),fin=source.indexOf('\nlet attente=');
assert(debut>0&&fin>debut,'le bloc Sourates se lit dans accueil.js');
const Sourates=vm.runInNewContext(source.slice(debut,fin)+';Sourates');
const racine=fs.existsSync(path.join(__dirname,'quran-data.json'))?__dirname:process.cwd(),S=JSON.parse(fs.readFileSync(path.join(racine,'quran-data.json'))).surahs;
// La règle tourne dans son propre contexte : sa liste est recopiée ici pour se comparer à une liste d'ici.
const trouve=mots=>[...Sourates.trouver(mots,S).sourates],verset=mots=>Sourates.trouver(mots,S).verset;
const memeCle=(...l)=>{for(const x of l)assert.equal(Sourates.cle(x),Sourates.cle(l[0]),x+' / '+l[0])};

/* Les 114 noms tels qu'on les écrit le plus souvent, puis à la française (ou, ch, e muet), dans l'ordre du Coran. */
const USUELS=`Al-Fatiha, Al-Baqara, Al-Imran, An-Nisa, Al-Ma'ida, Al-An'am, Al-A'raf, Al-Anfal, At-Tawba, Yunus, Hud, Yusuf, Ar-Ra'd, Ibrahim, Al-Hijr, An-Nahl, Al-Isra, Al-Kahf, Maryam,
Ta-Ha, Al-Anbiya, Al-Hajj, Al-Mu'minun, An-Nur, Al-Furqan, Ash-Shu'ara, An-Naml, Al-Qasas, Al-Ankabut, Ar-Rum, Luqman, As-Sajda, Al-Ahzab, Saba, Fatir, Ya-Sin, As-Saffat, Sad, Az-Zumar,
Ghafir, Fussilat, Ash-Shura, Az-Zukhruf, Ad-Dukhan, Al-Jathiya, Al-Ahqaf, Muhammad, Al-Fath, Al-Hujurat, Qaf, Adh-Dhariyat, At-Tur, An-Najm, Al-Qamar, Ar-Rahman, Al-Waqi'a, Al-Hadid,
Al-Mujadala, Al-Hashr, Al-Mumtahana, As-Saff, Al-Jumu'a, Al-Munafiqun, At-Taghabun, At-Talaq, At-Tahrim, Al-Mulk, Al-Qalam, Al-Haqqa, Al-Ma'arij, Nuh, Al-Jinn, Al-Muzzammil,
Al-Muddaththir, Al-Qiyama, Al-Insan, Al-Mursalat, An-Naba, An-Nazi'at, Abasa, At-Takwir, Al-Infitar, Al-Mutaffifin, Al-Inshiqaq, Al-Buruj, At-Tariq, Al-A'la, Al-Ghashiya, Al-Fajr,
Al-Balad, Ash-Shams, Al-Layl, Ad-Duha, Ash-Sharh, At-Tin, Al-Alaq, Al-Qadr, Al-Bayyina, Az-Zalzala, Al-Adiyat, Al-Qari'a, At-Takathur, Al-Asr, Al-Humaza, Al-Fil, Quraysh, Al-Ma'un,
Al-Kawthar, Al-Kafirun, An-Nasr, Al-Masad, Al-Ikhlas, Al-Falaq, An-Nas`.split(/,\s*/);
const FRANCAIS=`Al-Fatiha, Al-Baqara, Al-Imran, An-Nissa, Al-Maïda, Al-An'am, Al-A'raf, Al-Anfal, At-Tawba, Younous, Houd, Youssouf, Ar-Ra'd, Ibrahim, Al-Hijr, An-Nahl, Al-Isra, Al-Kahf, Maryam,
Ta-Ha, Al-Anbiya, Al-Hajj, Al-Mouminoune, An-Nour, Al-Fourqane, Ach-Chouara, An-Naml, Al-Qassas, Al-Ankabout, Ar-Roum, Louqmane, As-Sajda, Al-Ahzab, Saba, Fatir, Ya-Sin, As-Saffat, Sad,
Az-Zoumar, Ghafir, Foussilat, Ach-Choura, Az-Zoukhrouf, Ad-Doukhane, Al-Jathiya, Al-Ahqaf, Mohammed, Al-Fath, Al-Houjourat, Qaf, Adh-Dhariyat, At-Tour, An-Najm, Al-Qamar, Ar-Rahmane,
Al-Waqi'a, Al-Hadid, Al-Moujadala, Al-Hachr, Al-Moumtahana, As-Saff, Al-Joumou'a, Al-Mounafiqoune, At-Taghaboun, At-Talaq, At-Tahrim, Al-Moulk, Al-Qalam, Al-Haqqa, Al-Ma'arij, Nouh,
Al-Jinn, Al-Mouzzammil, Al-Mouddathir, Al-Qiyama, Al-Insane, Al-Moursalate, An-Naba, An-Nazi'ate, Abassa, At-Takwir, Al-Infitar, Al-Moutaffifine, Al-Inchiqaq, Al-Bourouj, At-Tariq,
Al-A'la, Al-Ghachiya, Al-Fajr, Al-Balad, Ach-Chams, Al-Layl, Ad-Douha, Ach-Charh, At-Tine, Al-Alaq, Al-Qadr, Al-Bayyina, Az-Zalzala, Al-Adiyate, Al-Qari'a, At-Takathour, Al-Asr,
Al-Houmaza, Al-Fil, Qouraych, Al-Ma'oun, Al-Kawthar, Al-Kafiroune, An-Nasr, Al-Massad, Al-Ikhlass, Al-Falaq, An-Nass`.split(/,\s*/);

test('une seule clé pour toutes les façons d’écrire un même nom',()=>{
  memeCle('yasin','Yassine','yaseen','Ya-Seen','Ya-Sin','YA SIN','Yâ-Sîn','yaasiin');
  memeCle('alfatiha','Al-Fatiha','al fatiha','Al-Fâtiha','al-fatihah','AL FATIHA');
  memeCle('baqara','Bakara','baqarah','Baqqara');
  memeCle('ikhlas','Ikhlass','IKHLAS');
  memeCle('nour','Noor','nur','Nûr');
  memeCle('chams','Shams');memeCle('fadjr','Fajr');memeCle("Al-Ma'ida",'al maïda','Al-Maeda');
  // Deux noms différents gardent deux clés : la ville de Touba n'est pas la sourate At-Tawba, ni Qaf la sourate Al-Kahf.
  assert.notEqual(Sourates.cle('Touba'),Sourates.cle('Tawba'));assert.notEqual(Sourates.cle('Qaf'),Sourates.cle('Kahf'));
});
test('les façons courantes d’écrire un nom trouvent la sourate, sans espace ni tiret',()=>{
  for(const [mots,id] of [['yasin',36],['yassine',36],['yaseen',36],['ya sin',36],['alfatiha',1],['fatiha',1],['baqara',2],['bakara',2],['ikhlas',112],['ikhlass',112],
    ['sourate yassine',36],['Sourate Al-Fatiha',1],['surah al-fatihah',1],['el fatiha',1],['ar-rahmane',55],['arrahman',55],['en-nass',114],['koraich',106],['al moulk',67],['djinn',72]])
    assert.deepEqual(trouve(mots),[id],mots);
});
test('les 114 noms se trouvent tous, écrits à l’usage ou à la française, avec ou sans article, collés ou non, et sans confusion',()=>{
  assert.equal(S.length,114);assert.equal(USUELS.length,114);assert.equal(FRANCAIS.length,114);
  S.forEach(s=>assert.deepEqual(trouve(s.name),[s.id],s.name));
  for(const liste of [USUELS,FRANCAIS])liste.forEach((nom,i)=>{
    for(const ecrit of [nom,nom.toLowerCase(),nom.replace(/^A[a-z]{1,2}-(?=.{3})/,''),nom.replace(/[^\p{L}]/gu,'')])assert.deepEqual(trouve(ecrit),[i+1],ecrit);
  });
});
test('l’autre nom de quelques sourates, que la règle ne peut pas deviner',()=>{
  for(const [mots,id] of [['Duha',93],['ad-douha',93],['Sharh',94],['ach-charh',94],['Inshirah',94],['Kawthar',108],['al kawsar',108],['kaouthar',108],['Lahab',111],['al-lahab',111],['Masad',111],
    ['Hujurat',49],['houjourat',49],['Mohamed',47],['Mouhamed',47],['Muhammad',47],['Mujadala',58],['Mumtahana',60],['Yacine',36],['yacin',36],['sourate yacine',36]])
    assert.deepEqual(trouve(mots),[id],mots);
});
test('le verset du Trône se trouve par son nom',()=>{
  for(const mots of ['ayat al kursi','Ayat al-Kursi','Âyat al-Kursî','ayatul kursi','ayatoul koursiyou','ayat el koursi','kursi','verset du trône','le verset du Trone']){
    assert.equal(verset(mots),'2:255',mots);assert.deepEqual(trouve(mots),[],mots);
  }
  for(const mots of ['yasin','trône','ayat','verset','2:255'])assert.equal(verset(mots),null,mots);
});
test('un nom commencé propose déjà la sourate, à partir de cinq lettres',()=>{
  assert.deepEqual(trouve('fatih'),[1]);assert.deepEqual(trouve('kafirou'),[109]);assert.deepEqual(trouve('ikhla'),[112]);
  assert.deepEqual(trouve('alfa'),[]);assert.deepEqual(trouve('yas'),[]);
  // Tant que le nom n'est pas fini, toutes celles qui commencent ainsi sont proposées.
  assert.deepEqual(trouve('al mum'),[23,60]);assert.deepEqual(trouve('al mumt'),[60]);
});
test('ce qui n’est pas un nom de sourate ne propose aucune sourate',()=>{
  for(const mots of ['','ya','al','patience','lumière','miséricorde','la vache','Touba','Allah','allah','Allahou','bismillah','alhamdoulillah','inchallah','magal','gamou','Moussa','Issa','khassida',
    'Cheikh Ahmadou Bamba','2:255','36','٢:٢٥٥','سورة يس'])
    assert.deepEqual(trouve(mots),[],mots);
});
