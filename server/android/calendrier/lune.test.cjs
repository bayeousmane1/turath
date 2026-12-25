/* Calendrier spirituel : l'outil qui calcule les mois est-il juste ? Trois preuves, et la table embarquée doit en sortir telle quelle. */
'use strict';
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path');
const L=require('./lune.cjs');

const bits=h=>[...h].flatMap(c=>[...parseInt(c,16).toString(2).padStart(4,'0')].map(Number));

test('à chaque nouvelle lune calculée, la Lune et le Soleil ont la même longitude',()=>{
  let pire=0;
  for(let k=150;k<1000;k+=3){
    const t=L.nouvelleLune(k);
    pire=Math.max(pire,Math.abs(((L.lune(t).l-L.soleil(t).l+540)%360)-180));
  }
  // 0,02° : la Lune le parcourt en deux minutes et demie.
  assert.ok(pire<.02,`écart de ${pire.toFixed(4)}°`);
});

/* Le calendrier officiel d'Arabie saoudite, de mouharram 1423 (15 mars 2002) à la fin de 1500 : la longueur de ses 936 mois,
   d'après les tables de R. H. van Gent (Université d'Utrecht), telles que les reprend la bibliothèque libre hijridate (licence MIT). */
const OFFICIEL={jour:L.jour('2002-03-15'),mois:'a95b4ab5a56d2b693b49b6556a9754b6a56caad555b29b92ba95d4ada55aaab595749764baa5b52b6a56d2ae9572a75535a95d49ba4dd26d535aaaad4b6a57527a95b4ab5536c9ae4b6a96b4ada55d25d92dc96d4ad6556d2b693749b64d72ab54b6a5752b6956b2ad94dc95d4aea56caad5556c97'};

test('la règle du calendrier Umm al-Qura, appliquée à La Mecque, redonne le calendrier officiel',()=>{
  const l=bits(OFFICIEL.mois),ecarts=[];
  let d=OFFICIEL.jour;
  for(let r=L.rang(1423,1),i=0;r<=L.rang(1500,12);r++,i++){
    const c=L.ummAlQura(r);
    if(c!==d)ecarts.push({r,calcul:c,officiel:d});
    d+=29+l[i];
  }
  // Sur 936 mois, trois seulement diffèrent, et chacun se joue à moins de deux minutes le soir décisif.
  assert.ok(ecarts.length<=3,`${ecarts.length} mois diffèrent`);
  for(const {r,calcul,officiel} of ecarts){
    assert.equal(Math.abs(calcul-officiel),1);
    const veille=Math.min(calcul,officiel)-1,soir=L.coucherSoleil(veille,L.MECQUE),conjonction=L.nouvelleLune(L.lunaison(r));
    const minutes=Math.abs(soir-conjonction)*1440,hauteur=Math.abs(L.bordLune(soir,L.MECQUE));
    // Soit la conjonction tombe au coucher du Soleil, soit la Lune se couche avec lui (0,03° : sept secondes).
    assert.ok(minutes<2||hauteur<.03,`${L.iso(officiel)} : ${minutes.toFixed(1)} min, ${hauteur.toFixed(3)}°`);
  }
});

test('les débuts de mois annoncés au Sénégal sont retrouvés, à un jour près au pire',()=>{
  const a=L.rang(1440,1),c=L.chaine(a,L.rang(1449,12));
  let justes=0;
  for(const [an,m,annonce,fait] of L.ANNONCES){
    const {jour,q}=c[L.rang(an,m)-a],ecart=jour-L.jour(annonce);
    assert.ok(Math.abs(ecart)<=1,`${fait} : ${L.iso(jour)} au lieu de ${annonce}`);
    if(!ecart)justes++;
    // Une fête fixée d'avance par une communauté mise à part, un écart ne vient que d'un croissant à la limite.
    else if(!/Appel des Layènes/.test(fait))assert.ok(q>L.BAS&&q<L.HAUT,`${fait} : q = ${q.toFixed(3)}`);
  }
  assert.ok(justes>=25,`${justes} sur ${L.ANNONCES.length}`);
  assert.equal(L.ANNONCES.length,28);
});

test('le seuil choisi est au milieu du palier qui retrouve le plus d’annonces',()=>{
  const a=L.rang(1440,1),b=L.rang(1449,12);
  const justes=s=>{const d=L.debuts(a,b,s);return L.ANNONCES.filter(([an,m,x])=>L.iso(d[L.rang(an,m)-a])===x).length};
  const ici=justes(L.SEUIL);
  for(const s of [-.014,.216,.8])assert.ok(justes(s)<ici,`le seuil ${s} ferait aussi bien`);
  for(const s of [.35,.4,.5,.55,.6])assert.equal(justes(s),ici);
});

test('la table embarquée est bien celle que l’outil écrit',()=>{
  assert.equal(fs.readFileSync(path.join(__dirname,'mois.js'),'utf8'),L.fichier());
  const M=require('./mois.js'),n=(L.A-L.DE+1)*12;
  for(const t of [M.sn,M.uq])assert.ok(bits(t.mois).length>=n);
  assert.equal(M.sn.limite.length,M.sn.mois.length);
  // Deux repères connus : Rajab 1448 annoncé au Sénégal pour le 11 décembre 2026 ; ramadan 1445 en Arabie saoudite, le 11 mars 2024.
  const debut=(t,an,m)=>{let d=t.jour;const l=bits(t.mois);for(let i=0;i<L.rang(an,m)-L.rang(M.an,1);i++)d+=29+l[i];return L.iso(d)};
  assert.equal(debut(M.sn,1448,7),'2026-12-11');
  assert.equal(debut(M.uq,1445,9),'2024-03-11');
  // Le Sénégal n'est jamais en avance sur le calcul saoudien, et rarement à plus d'un jour.
  let d=M.sn.jour,u=M.uq.jour,deux=0;
  const ls=bits(M.sn.mois),lu=bits(M.uq.mois);
  for(let i=0;i<n;i++){assert.ok(d-u>=0&&d-u<=2);if(d-u===2)deux++;d+=29+ls[i];u+=29+lu[i]}
  assert.ok(deux<n/50);
});
