/* Heures de prière : les conventions. Le lever, le midi, l'Asr et le coucher se calculent partout de la même façon ; ce qui change d'un
   pays ou d'une mosquée à l'autre, c'est de combien de degrés le Soleil doit être sous l'horizon au Fajr et à l'Isha, et les quelques
   minutes de prudence ajoutées. Les valeurs et leurs sources sont dans SOURCES.md. Aucune n'est présentée comme la seule juste :
   la mosquée fait foi, et l'application se règle sur elle. */
const PriereConventions=(()=>{
'use strict';
/* fajr, isha : degrés sous l'horizon. apres : l'Isha tant de minutes après le Maghrib (ramadan : la même, pendant le Ramadan).
   matin, soir : le Soleil est compté levé, ou couché, à tant de degrés sous l'horizon, et non quand le disque le touche.
   marges : minutes ajoutées par l'organisme. proche : il arrondit à la minute la plus proche, et non à la suivante.
   officielle : l'État publie ces horaires, et l'application les retrouve. Les autres sont des usages, ou des propositions. */
const LISTE=[
 {id:'lim',nom:'Ligue islamique mondiale',fajr:18,isha:17,sous:'Repère international, courant en Afrique de l’Ouest'},
 {id:'douze',nom:'France, 12°',fajr:12,isha:12,sous:'Convention de l’ex-UOIF, reprise par beaucoup d’horaires en France'},
 {id:'isna',nom:'Amérique du Nord, 15°',fajr:15,isha:15,sous:'Proposée pour les États-Unis par le Fiqh Council of North America ; suivie aussi par des mosquées d’Europe'},
 {id:'canada',nom:'Canada, 13°',fajr:13,isha:13,sous:'Proposée pour le Canada par le Fiqh Council of North America'},
 {id:'maroc',nom:'Maroc',fajr:19,isha:17,marges:{lever:-3,dhuhr:5,maghrib:4},proche:true,officielle:true,sous:'Ministère des Habous et des Affaires islamiques'},
 {id:'algerie',nom:'Algérie',fajr:18,isha:17,marges:{lever:1,dhuhr:0,maghrib:3},officielle:true,sous:'Ministère des Affaires religieuses et des Wakfs'},
 {id:'tunisie',nom:'Tunisie',fajr:18,isha:18,marges:{dhuhr:7,maghrib:3},proche:true,officielle:true,sous:'Horaires de l’Institut national de la météorologie'},
 {id:'egypte',nom:'Égypte',fajr:19.5,isha:17.5,marges:{dhuhr:0},proche:true,officielle:true,sous:'Autorité générale égyptienne d’arpentage'},
 {id:'oumalqura',nom:'Arabie saoudite',fajr:18.5,apres:90,ramadan:120,marges:{dhuhr:0},proche:true,officielle:true,sous:'Umm al-Qura : Isha 90 min après le Maghrib, 120 en Ramadan'},
 {id:'qatar',nom:'Qatar',fajr:18,apres:90,marges:{fajr:-1,dhuhr:1,asr:1,maghrib:2},proche:true,officielle:true,sous:'Calendrier officiel : Isha 90 min après le Maghrib'},
 {id:'koweit',nom:'Koweït',fajr:18,isha:17.5,marges:{dhuhr:0},proche:true,officielle:true,sous:'Calendrier officiel du centre al-Ojeiri'},
 {id:'emirats',nom:'Émirats arabes unis',fajr:18.2,isha:18.2,marges:{lever:-3,dhuhr:3,asr:1,maghrib:3},proche:true,officielle:true,sous:'Horaires officiels de Dubaï et d’Abou Dhabi'},
 {id:'jordanie',nom:'Jordanie',fajr:18,isha:18,matin:2.15,soir:2.15,marges:{dhuhr:0},proche:true,officielle:true,sous:'Ministère des Wakfs : Maghrib six à sept minutes après le coucher'},
 {id:'diyanet',nom:'Turquie',fajr:18,isha:17,marges:{lever:-7,dhuhr:5,asr:4,maghrib:7},proche:true,officielle:true,sous:'Diyanet, avec ses minutes de prudence'},
 {id:'karachi',nom:'Pakistan, Inde, Bangladesh',fajr:18,isha:18,marges:{dhuhr:0},proche:true,sous:'Université des sciences islamiques de Karachi'},
 {id:'malaisie',nom:'Malaisie',fajr:18,isha:18,marges:{fajr:1,dhuhr:2,asr:1,maghrib:1,isha:1},officielle:true,sous:'JAKIM : Fajr à 18° depuis 2019'},
 {id:'singapour',nom:'Singapour, Brunei',fajr:20,isha:18,marges:{lever:1,dhuhr:1},officielle:true,sous:'Horaires du MUIS et du ministère de Brunei : Fajr à 20°'},
 {id:'indonesie',nom:'Indonésie',fajr:20,isha:18,soir:1,marges:{fajr:2,lever:-2,dhuhr:3,asr:2,maghrib:2,isha:2},officielle:true,sous:'Ministère des Affaires religieuses : Fajr à 20°, deux minutes ajoutées'}];
const PAR_ID=new Map(LISTE.map(c=>[c.id,c]));
/* La convention proposée d'office dans chaque pays ; ailleurs, la Ligue islamique mondiale. */
const PAYS={FR:'douze',US:'isna',CA:'canada',MA:'maroc',EH:'maroc',DZ:'algerie',TN:'tunisie',EG:'egypte',SA:'oumalqura',QA:'qatar',KW:'koweit',AE:'emirats',JO:'jordanie',TR:'diyanet',
 PK:'karachi',IN:'karachi',BD:'karachi',AF:'karachi',MY:'malaisie',SG:'singapour',BN:'singapour',ID:'indonesie'};
/* Là où les mosquées d'une même ville ne suivent pas toutes la même : on demande laquelle, plutôt que de choisir en silence. */
const VARIE=new Set('FR BE CH LU MC IT ES PT AD DE AT NL GB IE SE NO DK FI IS GR CY MT PL CZ HU RO BG HR SI SK US CA AU NZ'.split(' '));
const choix=cc=>[cc==='US'||cc==='CA'?'canada':'douze','isna','lim'];
const duPays=cc=>PAR_ID.get(PAYS[cc]||'lim');
return {LISTE,PAR_ID,PAYS,VARIE,choix,duPays};
})();
if(typeof module==='object')module.exports=PriereConventions;
