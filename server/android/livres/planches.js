/* Les livres en images : pages d'un PDF ou photos, peintes à la demande. */
const LivresPlanches=(()=>{
  'use strict';
  async function pdf(blob){
    const ici=n=>new URL('./vendor/'+n,location.href.split('#')[0]).href;
    const lib=await import('./vendor/pdf.mjs').catch(()=>{throw Error('Les PDF s’ouvrent dans l’application installée.')});
    lib.GlobalWorkerOptions.workerSrc=ici('pdf.worker.mjs');
    const charge=lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false,useWasm:false,disableFontFace:true,enableXfa:false,cMapUrl:ici('cmaps/'),cMapPacked:true,standardFontDataUrl:ici('standard_fonts/')});
    const doc=await charge.promise.catch(err=>{throw Error(err?.name==='PasswordException'?'Ce PDF est protégé par un mot de passe. Enlève-le, puis ajoute-le.':'Ce PDF est abîmé ou incomplet.')});
    const taches=new Map(),infos=await doc.getMetadata().catch(()=>null),un=(await doc.getPage(1)).getViewport({scale:1}),forme=[un.width,un.height];
    return {n:doc.numPages,titre:String(infos?.info?.Title||'').trim().slice(0,160),auteur:String(infos?.info?.Author||'').trim().slice(0,160),taille:()=>forme,
      async peindre(i,toile,largeur){
        taches.get(i)?.cancel();
        const page=await doc.getPage(i+1),v=page.getViewport({scale:1}),k=Math.min(largeur/v.width,Math.sqrt(14e6/(v.width*v.height))),vue=page.getViewport({scale:k}),neuf=document.createElement('canvas');
        neuf.width=Math.ceil(vue.width);neuf.height=Math.ceil(vue.height);
        const t=page.render({canvasContext:neuf.getContext('2d'),viewport:vue});taches.set(i,t);
        await t.promise;if(taches.get(i)===t)taches.delete(i);
        // L'ancienne image reste jusqu'à ce que la nouvelle soit prête.
        toile.width=neuf.width;toile.height=neuf.height;toile.getContext('2d').drawImage(neuf,0,0);neuf.width=0;page.cleanup();
        return [v.width,v.height];
      },
      arreter(i){taches.get(i)?.cancel();taches.delete(i)},
      fermer(){for(const t of taches.values())t.cancel();charge.destroy().catch(()=>{})}};
  }
  function photos(n,tailles,lire){
    let ferme=false;
    return {n,taille:i=>tailles[i]||[3,4],
      async peindre(i,toile,largeur){
        const b=await lire(i);if(!b||ferme)return null;
        const x=await createImageBitmap(b),k=Math.min(1,largeur/x.width),t=[x.width,x.height];
        if(!ferme){toile.width=Math.round(x.width*k);toile.height=Math.round(x.height*k);toile.getContext('2d').drawImage(x,0,0,toile.width,toile.height)}
        x.close();return t;
      },arreter(){},fermer(){ferme=true}};
  }
  return {pdf,photos};
})();
