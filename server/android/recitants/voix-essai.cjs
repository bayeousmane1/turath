/* Pour les essais seulement : une voix qui porte les écarts qu'aucune voix connue ne porte plus (une sourate décalée dès son premier verset, un verset dit d'un trait avec un autre,
   un verset absent en fin de passage). Elle s'ajoute à la liste avant que les règles ne la lisent ; l'application ne la reçoit jamais. */
const D=require('./voix.json');
D.voix.push({id:'essai-ecarts',nom:'Voix d’essai',court:'Essai',ar:'تجربة',lecture:'h',maniere:'',ou:'ea',dossier:'essai_ecarts_64kbps',ecarts:{'8:75':'','14:1':'','14:2-50':-1,'18:62':'avec','18:63':-1}});
module.exports=D;
