function OeuvresCaler({C,M,L,x,t,onde,bouton,lien,carte,barre,brancher,temps,erreur}){
 const r=t.reperes,v=x.f.vers,a=L.audio,historique=[];
 let attendu=0,dernier=L.ms(),delai=6000,niveaux,proposition;
 function reprendre(){
 const i=C.trouver(r,L.ms());attendu=(r.slice(0,i+1).reverse().find(m=>m[1]>=0)?.[1]??-1)+1;dernier=L.ms()
 }
 function synchroniser(){reprendre();dessiner()}
 function dessiner(){
 $('#oe-rang').textContent=attendu<v.length?'Vers '+(attendu+1)+' sur '+v.length:'Calage terminé';
 $('#oe-total').textContent=r.length+' repère'+(r.length===1?'':'s');
 $('#oe-attendu').innerHTML=attendu<v.length?carte(v[attendu],attendu).replace('oe-vers','oe-vers oe-actif')+(v[attendu+1]?carte(v[attendu+1],attendu+1):''):'<p>Tous les vers sont repérés.</p>';
 $('#oe-attendu .oe-actif')?.insertAdjacentHTML('afterbegin',PatrimoineScenes.coins);
 $('#oe-reperes').innerHTML=r.map(([ms,i,h],j)=>`<div>${bouton('cal-play:'+j,(ms/1000).toFixed(2)+' s · '+(i<0?'Pause':'V'+(i+1)+(h?' / '+h:'')))}${bouton('cal-minus:'+j,'−0,1') }${bouton('cal-plus:'+j,'+0,1') }${bouton('cal-remove:'+j,'×','Retirer')}</div>`).join('');
 $('#oe-aide').innerHTML=proposition?bouton('cal-aide','Début proposé à '+(proposition[1]/1000).toFixed(2)+' s'):''
 }
 function ouvrir(){
 reprendre();
 $('#oe-page').innerHTML=`<div class="oe-atelier"><header class="oe-entete">${lien(x.f.id,'‹ Lire')}<div><h1>Caler le son</h1><small>${e(x.f.titre)} · ${e(t.nom)}</small></div>${bouton('export','Envoyer','Envoyer cette œuvre')}</header>
 <div class="oe-etape"><strong id="oe-rang"></strong><label><input id="oe-auto" type="checkbox" checked> Aide au calage</label></div><div id="oe-attendu"></div>
 <details><summary>Corriger les repères <span id="oe-total"></span></summary><label>Insérer le vers<input id="oe-ins" type="number" min="1" value="1"></label>${bouton('cal-insert','Insérer ici')}<div id="oe-reperes"></div></details></div>
 ${barre()}`;
 $('.oe-barre').insertAdjacentHTML('beforeend',`<div id="oe-aide"></div><div class="oe-touches">${bouton('cal-half','Second hémistiche') }${bouton('cal-repeat','Encore le même') }${bouton('cal-gap','Refrain ou silence') }${bouton('cal-undo','Annuler')}</div>${bouton('cal-next','Vers suivant')}`);
 brancher();dessiner();a.addEventListener('play',reprendre);a.addEventListener('seeked',synchroniser);
 analyser().catch(()=>{})
 }
 // PCM mono ou stéréo : une mesure toutes les 20 ms, sans décoder la piste entière.
 async function analyser(){
 if(!t.type.includes('wav'))return;
 const b=await M.son(t),d=new DataView(await b.slice(0,44).arrayBuffer());
 if(d.getUint32(36)!==0x64617461||d.getUint16(20,true)!==1)return;
 const bits=d.getUint16(34,true),pas=d.getUint16(32,true),taille=Math.round(d.getUint32(24,true)/50)*pas;
 if(![8,16].includes(bits)||taille<1||taille>32000||b.size/taille>1e6)return;
 const n=[];
 for(let i=44;i<b.size;i+=taille*50){
 const z=new DataView(await b.slice(i,i+taille*50).arrayBuffer());
 for(let j=0;j<z.byteLength;j+=taille){
 let m=0;for(let k=j;k+pas<=Math.min(j+taille,z.byteLength);k+=pas)m=Math.max(m,Math.abs(bits===8?z.getUint8(k)-128:z.getInt16(k,true)/256));n.push(m)
 }}
 niveaux=n;let s='';for(let j=0;j<128;j++){let m=0;for(let k=Math.floor(j*n.length/128);k<(j+1)*n.length/128;k++)m=Math.max(m,n[k]);s+=String.fromCharCode(m*1.98)}
 t.onde=btoa(s);if($('#oe-attendu'))onde();await M.sauver(x)
 }
 async function action(op,i){
 if(op==='cal-recul')return L.aller(Math.max(0,L.ms()-5000));
 if(op==='cal-play'){L.aller(r[i][0]);return L.jouer()}
 const avant=r.map(m=>m.slice()),ms=Math.min(t.duree-1,L.ms());
 if(op==='cal-undo'){const h=historique.pop();if(!h)return;r.length=0;for(const m of h)r.push(m)}
 else{
 if(op==='cal-remove')r.splice(i,1);
 else if(op==='cal-minus'||op==='cal-plus')r[i][0]+=op==='cal-plus'?100:-100;
 else if(op==='cal-aide')proposition[0][0]=proposition[1];
 else{
 const num=op==='cal-insert'?+$('#oe-ins').value-1:op==='cal-gap'?-1:op==='cal-next'?attendu:attendu-1;
 if(!C.entier(num,op==='cal-gap'?-1:0,v.length-1))return notice('Vérifie le numéro du vers.');
 const m=[ms,num,op==='cal-half'?2:op==='cal-next'?1:0];
 r.splice(C.trouver(r,ms)+1,0,m);
 proposition=null;
 if(niveaux&&$('#oe-auto').checked)for(let k=Math.floor(ms/20);k>0&&k*20>ms-550;k--)if(niveaux[k]>5&&niveaux[k-1]<3){proposition=[m,k*20];break}
 if(op==='cal-next'&&ms-dernier>800)delai=ms-dernier
 }
 try{C.verifier(x.f)}catch{r.length=0;for(const m of avant)r.push(m);return notice('Laisse un écart entre les repères.')}
 historique.push(avant);if(historique.length>12)historique.shift()
 }
 if(['cal-aide','cal-undo','cal-remove'].includes(op))proposition=null;
 reprendre();dessiner();await M.sauver(x)
 }
 function surveiller(){if(!a.paused&&L.ms()-dernier>delai*2){a.pause();notice('Pause pour retrouver le vers.')}}
 return {ouvrir,action,surveiller,fermer(){a.removeEventListener('play',reprendre);a.removeEventListener('seeked',synchroniser)}}
}
