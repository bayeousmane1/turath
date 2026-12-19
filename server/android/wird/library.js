/* Reference outlines. Each surface identifies its source, its scope and any passages to supply. */
const WirdLibrary=(()=>{
 'use strict';
 const fatiha='بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ';
 const kursi='اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ';
 const fatih='اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ الْفَاتِحِ لِمَا أُغْلِقَ وَالْخَاتِمِ لِمَا سَبَقَ نَاصِرِ الْحَقِّ بِالْحَقِّ وَالْهَادِي إِلَى صِرَاطِكَ الْمُسْتَقِيمِ وَعَلَى آلِهِ حَقَّ قَدْرِهِ وَمِقْدَارِهِ الْعَظِيمِ';
 const tawhid='لَا إِلَٰهَ إِلَّا اللَّهُ',ist='أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',long=ist+' الَّذِي لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ';
 const praise='سُبْحَانَ رَبِّكَ رَبِّ الْعِزَّةِ عَمَّا يَصِفُونَ ۝ وَسَلَامٌ عَلَى الْمُرْسَلِينَ ۝ وَالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ';
 const closing='إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا ۝ صَلَّى اللَّهُ تَعَالَى عَلَيْهِ وَعَلَى آلِهِ وَصَحْبِهِ وَسَلَّمَ تَسْلِيمًا ۝ '+praise;
 const t=(name,n,ar,ph='',note='')=>({name,n,ar,ph,note}),ref=(name,n,note)=>({...t(name,n,'','',note),external:true});
 const protect=t('Demande de protection',1,'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ','Aʿūdhu bi-llāhi mina sh-shayṭāni r-rajīm.');
 const opening=[ref('Intention',1,'Formule ton intention selon la transmission reçue.'),protect,t('Al-Fātiḥa',1,fatiha)];
 const end=[t('Clôture',1,closing),ref('Invocation finale',1,'Poursuis avec l’invocation de fin de ton recueil.')];
 const ti={group:'Tijaniyya · El-Hadj Malick Sy',source:'Cellule Zawiya Tijaniyya · Le Wird ou Lazim',url:'https://zawiya.sn/le-wird-tijane/le-wird-ou-lazim/',info:'Conducteur de pratique. Les séquences sans texte se lisent dans ton recueil. La voie et ses conditions se reçoivent auprès d’une personne habilitée. Les usages peuvent différer selon la transmission.'};
 const qa={group:'Qadiriyya · al-ʿAliyya',source:'Mukhlef Yahia al-ʿAli al-Qadiri · The Daily Litany of Al-Qadiriyyah Order, p. 1–2',url:'https://alkadriaalalia.com/uploads/books/mokhlef/alwrdalkadri.pdf',info:'Cette présentation suit une branche précise. Si ton wird diffère, crée un carnet à partir de ton propre exemplaire.'};
 const weekdays=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
 const archive=[
  {...ti,id:'lazim',title:'Lāzim',modes:['pair'],about:'Trois séries de cent, précédées de l’ouverture. Ici, la prière sur le Prophète est la Ṣalāt al-Fātiḥ.',time:'Après la prière de l’aube et après celle de l’après-midi. Vérifie les limites d’horaire de ta transmission.',
   steps:[...opening,t('Istighfār',100,'أَسْتَغْفِرُ اللَّهَ','Astaghfiru llāh.'),t('Ṣalāt al-Fātiḥ',100,fatih),t('Louange · 37, 180–182',1,praise),t('Tahlīl',100,tawhid,'Lā ilāha illā llāh.'),...end]},
  {...ti,id:'wazifa',title:'Waẓīfa',modes:['pair','once'],about:'Un conducteur pour les séries de 30, 50, 100 et 12. Garde ton exemplaire de la Jawhara à portée de main.',time:'La Cellule Zawiya décrit un rythme matin et soir dans la transmission d’El-Hadj Malick Sy. Le réglage quotidien est aussi disponible.',
   steps:[...opening,t('Istighfār',30,long),t('Ṣalāt al-Fātiḥ',50,fatih),t('Louange · 37, 180–182',1,praise),t('Tahlīl',100,tawhid,'Lā ilāha illā llāh.'),ref('Jawharat al-Kamāl',12,'Lis dans ton exemplaire selon les conditions qui t’ont été transmises. Si elles ne sont pas réunies, demande conseil à ton guide.'),...end]},
  {...ti,id:'hadra',title:'Ḥaḍra du vendredi',modes:['friday'],about:'Le nombre de répétitions du tahlīl dépend du cadre. Choisis le nombre qui t’a été transmis avant de commencer.',time:'Le vendredi, entre la prière de ʿAṣr et le coucher du soleil. La source distingue groupe et pratique individuelle en cas d’empêchement.',choices:true,
   steps:[...opening,t('Istighfār',3,long),t('Ṣalāt al-Fātiḥ',3,fatih),t('Prière et louange',1,closing),{...t('Tahlīl',800,tawhid,'Lā ilāha illā llāh.'),variable:true},protect,t('Al-Fātiḥa',1,fatiha),t('Ṣalāt al-Fātiḥ',3,fatih),...end]},
  {...qa,id:'dailyq',title:'Wird quotidien',modes:['once','pair'],about:'Quatre moments dans cette transmission. Istighfār, tahlīl, prière sur le Prophète et Fātiḥa.',time:'Après le Fajr de préférence dans ce recueil. Une séance peut aussi se répartir sur la journée.',
   steps:[t('Istighfār',100,ist,'Astaghfiru llāha l-ʿaẓīm.'),t('Tahlīl',200,tawhid,'Lā ilāha illā llāh.'),t('Prière sur le Prophète',100,'اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ وَسَلِّمْ بِعَدَدِ عِلْمِكَ'),t('Al-Fātiḥa',100,fatiha)]},
  {...qa,id:'tawhibat',title:'Tawhibāt',modes:['midday'],about:'Trois séries et une invocation finale à lire sur ton support.',time:'Le recueil situe de préférence les Tawhibāt après Zuhr.',
   steps:[t('Istighfār',100,ist,'Astaghfiru llāha l-ʿaẓīm.'),t('Al-Fātiḥa',20,fatiha),t('Āyat al-Kursī · 2, 255',20,kursi),ref('Invocation de dédicace',1,'Lis la dédicace des Tawhibāt dans ton recueil.') ]},
  {id:'ghazali',group:'Al-Ghazali',title:'Les temps du jour et de la nuit',modes:['once'],source:'Iḥyāʾ ʿulūm al-dīn · livre X, section I, division des awrād',url:'https://www.ghazali.org/books/ihya%20Vol1%20Book10%20part%20Two..pdf',about:'Carnet horaire à accompagner de ton livre. Chaque coche indique une période parcourue. Aucun nombre de récitations n’est déduit.',time:'Sept périodes diurnes et quatre nocturnes dans la division retenue ici. Reprends le carnet au moment choisi.',
   steps:['De l’aube au lever du soleil','Du lever du soleil à midi · I','Du lever du soleil à midi · II','De midi à ʿAṣr · I','De midi à ʿAṣr · II','De ʿAṣr au coucher · I','De ʿAṣr au coucher · II','Du coucher au repos · I','Du coucher au repos · II','Seconde partie de la nuit · I','Seconde partie de la nuit · II'].map((name,i)=>ref(name,1,'Retrouve cette période dans le livre X. Coche une fois ta lecture effectuée, puis reviens au moment suivant.'))},
  {id:'ibn',group:'Ibn Arabi',title:'Awrād de la semaine',modes:['week'],source:'Anqa Publishing · Awrād, Prayers for the Week',url:'https://anqa.co.uk/about-ibn-arabi/writings/awrad',about:'Un repère de lecture pour chacun des sept jours et chacune des sept nuits. Utilise ton exemplaire pour le texte.',time:'Choisis la date qui donne son nom à la lecture. Pour la nuit, fie-toi à la convention de ton édition.',steps:[ref('Lecture du recueil',1,'Ouvre la prière correspondante dans ton édition.')]}
 ];
 const groups=['Mouridiyya · Cheikh Ahmadou Bamba','Tijaniyya · El-Hadj Malick Sy','Tijaniyya · Baye Niass','Qadiriyya','Al-Ghazali','Ibn Arabi'];
 function steps(b,day,slot,target){
   if(b.id==='ibn')return [{...b.steps[0],name:(slot==='night'?'Nuit du ':'Jour du ')+weekdays[WirdEngine.local(day).getDay()]}];
   if(b.choices){
     WirdEngine.need([800,1000].includes(target)||(Number.isInteger(target)&&target>=1200&&target<=1600),'Choisis un nombre conforme au cadre sélectionné.');
     return b.steps.map(x=>x.variable?{...x,n:target}:x);
   }
   return b.steps;
 }
 return {archive,steps,groups};
})();
if(typeof module!=='undefined')module.exports=WirdLibrary;
