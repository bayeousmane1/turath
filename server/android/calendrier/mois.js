/* Calendrier spirituel : le premier jour de chaque mois de l'hégire, de 1440 à 1500.
   Écrit par lune.cjs : ne pas le retoucher à la main.
     sn  comme on le fixe au Sénégal, d'après la visibilité du croissant à Dakar le soir du 29
     uq  le calendrier d'Arabie saoudite (Umm al-Qura), d'après sa règle de calcul
   « jour » compte depuis le 1er janvier 1970 ; chaque chiffre de « mois » donne quatre mois à la suite (1 : trente jours,
   0 : vingt-neuf) ; « limite » marque de la même façon les mois dont le début s'est joué sur un croissant difficile à voir.
   Ce sont des dates calculées : l'annonce fait foi. */
const CalendrierMois={"an":1440,"sn":{"jour":17785,"mois":"bd45d92daa5b52b6a5752b695b4ab6936c9764b6a56d4ada55d29da2dd15d4ada95b4ab693b49b64d729754b6a5752b6956aaad94dca5d4ada55d2ad555aaab54baa5b52b695752b69574ab6536a96d4ada95d45da2dca6d52d6a57","limite":"a225252a295292ac94c0264124884d52ca8494a8b54aa8944b225752329124835514880c52ea9654a4a545084a04900c50caa4a52a292149324922535084a545086a26d02c9442a45124894d4ac014a4ab24b0251129295202a4944"},"uq":{"jour":17785,"mois":"5d4ada55aaab5957497a4baa5b52b6a56d2ae9572a75535a95d49ba4dd26d535aaaad4b6a57527a95b4ab5536c9ae4b6a96b4ada55d25d92dc96d4ad6556d2b693749b64db2ab54b6a5752b6956b2ad94dc95d4aea56caad5556c97"}};
if(typeof module==='object')module.exports=CalendrierMois;
