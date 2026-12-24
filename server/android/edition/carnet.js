/* Favoris et notes : tout ce que l'on a gardé, de tous les espaces, au même endroit. */
const Carnet=(()=>{
  const page=()=>`<section class="t-page"><h1>Favoris et notes</h1>
    <p class="t-lead">Tout ce que tu as gardé, au même endroit. Rien ne quitte ton appareil.</p>
    <div id="cn-liste"></div>
    <a class="cn-garde" href="#parametres">${icon('garder',22)}<span><strong>Sauvegarder mes favoris et notes</strong><small>Un seul fichier, à garder où tu veux</small></span>${icon('arrow',17)}</a></section>`;
  /* Chaque espace rend [{titre,lignes:[{lien,titre,sous,ar,image}]}]. */
  async function remplir(){
    const boite=$('#cn-liste');if(!boite)return;
    const parts=(await Promise.all(tous('carnet').map(f=>f()))).flat().filter(x=>x.lignes.length);
    if(!boite.isConnected)return;
    boite.innerHTML=parts.map(x=>`<section class="cn-part"><h2>${e(x.titre)} <span>${x.lignes.length}</span></h2>${x.lignes.map(l=>`<a href="${e(adresse(l.lien))}"><span class="t-disc">${icon(l.image||'saved',19)}</span><span><strong>${e(l.titre)}</strong>${l.sous?`<small>${e(l.sous)}</small>`:''}</span>${l.ar?`<span class="cn-ar" lang="ar" dir="rtl">${e(l.ar)}</span>`:icon('arrow',16)}</a>`).join('')}</section>`).join('')||
      `<div class="cn-vide">${icon('saved',44)}<p><strong>Rien pour l’instant.</strong></p><p>Dans le Coran, dans tes livres et chez les grands maîtres, touche ${icon('saved',17)} pour garder, ${icon('notes',17)} pour écrire une note.</p>${discreetLink('quran','Ouvrir le Coran')}</div>`;
  }
  return {page,mount(p){if(p==='carnet')remplir()}};
})();
ajouter('carnet',{page:Carnet.page,mount:Carnet.mount,onglet:'patrimoine'});
