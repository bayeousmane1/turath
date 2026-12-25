function OeuvresCaler({C,M,L,x,t,onde,bouton,lien,carte,barre,brancher,temps,erreur}){
 const r=t.reperes,v=x.f.vers,a=L.audio,historique=[];
 let attendu=0,dernier=L.ms(),delai=6000,niveaux,proposition,oreille=-1,fin=0;
 /* Vérifier à l'oreille : la voix part exactement d'un début de vers et s'arrête seule. On le corrige, ou l'on passe au suivant ; la place est retenue. */
 const debuts=()=>r.flatMap((m,j)=>m[2]===2?[]:[j]);
 function ecouter(){const m=r[debuts()[oreille]];fin=m[0]+1800;L.stop();L.aller(m[0]);return L.jouer()}
 function verifier(){
 const d=debuts(),[ms,i,h]=r[d[oreille]];
 $('#oe-rang').textContent='Début '+(oreille+1)+' sur '+d.length;
 $('#oe-attendu').innerHTML=(i<0?'<p>Refrain ou silence</p>':carte(v[i],i).replace('oe-vers','oe-vers oe-actif'))+`<p class="oe-instant">${temps(ms)},${Math.floor(ms%1000/100)}${i>=0&&!h?' · reprise':''}</p>`
 }
 function reprendre(){
 const i=C.trouver(r,L.ms());attendu=(r.slice(0,i+1).reverse().find(m=>m[1]>=0)?.[1]??-1)+1;dernier=L.ms()
 }
 function synchroniser(){reprendre();dessiner()}
 function dessiner(){
 $('.oe-atelier header small').textContent=x.f.titre+' · '+t.nom;
 $('#oe-page').classList.toggle('oe-oreille',oreille>=0);if(oreille>=0)return verifier();
 $('#oe-ecoute').hidden=!debuts().length;
 $('#oe-rang').textContent=attendu<v.length?'Vers '+(attendu+1)+' sur '+v.length:'Calage terminé';
 $('#oe-total').textContent=r.length+' repère'+(r.length===1?'':'s');
 $('#oe-attendu').innerHTML=attendu<v.length?carte(v[attendu],attendu).replace('oe-vers','oe-vers oe-actif')+(v[attendu+1]?carte(v[attendu+1],attendu+1):''):'<p>Tous les vers sont repérés.</p>';
 $('#oe-attendu .oe-actif')?.insertAdjacentHTML('afterbegin',PatrimoineScenes.coins);
 $('#oe-reperes').innerHTML=r.map(([ms,i,h],j)=>`<div>${bouton('cal-play:'+j,(ms/1000).toFixed(2)+' s · '+(i<0?'Pause':'V'+(i+1)+(h?' / '+h:'')))}${bouton('cal-minus:'+j,'−0,1') }${bouton('cal-plus:'+j,'+0,1') }${bouton('cal-remove:'+j,'×','Retirer')}</div>`).join('');
 $('#oe-aide').innerHTML=proposition?bouton('cal-aide','Début proposé à '+(proposition[1]/1000).toFixed(2)+' s'):''
 }
 function ouvrir(){
 reprendre();
 $('#oe-page').innerHTML=`<div class="oe-atelier"><header class="oe-entete">${lien(x.f.id,'‹ Lire')}<div><h1>Caler le son</h1><small></small></div>${bouton('export','Envoyer','Envoyer cette œuvre')}</header>
 <div class="oe-etape"><strong id="oe-rang"></strong><label><input id="oe-auto" type="checkbox" checked> Aide au calage</label></div><div id="oe-attendu"></div>
 ${bouton('cal-oreille','Vérifier à l’oreille','Vérifier chaque début de vers à l’oreille').replace('<button','<button id="oe-ecoute"')}
 <details><summary>Corriger les repères <span id="oe-total"></span></summary><label>Insérer le vers<input id="oe-ins" type="number" min="1" value="1"></label>${bouton('cal-insert','Insérer ici')}<div id="oe-reperes"></div></details></div>
 ${barre()}`;
 $('.oe-barre').insertAdjacentHTML('beforeend',`<div id="oe-aide"></div><div class="oe-touches">${bouton('cal-half','Second hémistiche') }${bouton('cal-repeat','Encore le même') }${bouton('cal-gap','Refrain ou silence') }${bouton('cal-undo','Annuler')}</div>${bouton('cal-next','Vers suivant')}
 <div class="oe-juge"><p>Si la fin du vers d’avant s’entend, choisis « Plus tard ». Si le début est coupé, « Plus tôt ».</p>${bouton('cal-tot','Plus tôt','Commencer 0,1 seconde plus tôt') }${bouton('cal-encore','Réécouter') }${bouton('cal-tard','Plus tard','Commencer 0,1 seconde plus tard') }${bouton('cal-avant','‹ Précédent') }${bouton('cal-juste','Juste, suivant ›') }${bouton('cal-fini','Terminer')}</div>`);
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
 if(op==='cal-oreille'){const d=debuts(),k=d.findIndex(j=>r[j][0]>(x.verifie?.[t.id]??-1));if(!d.length)return;a.pause();oreille=k<0?d.length-1:k;dessiner();return ecouter()}
 if(oreille>=0){
 const d=debuts();
 if(op==='cal-fini'){a.pause();oreille=-1;return synchroniser()}
 if(op==='cal-tot'||op==='cal-tard'){const j=d[oreille];oreille=-1;await action(op==='cal-tot'?'cal-minus':'cal-plus',j);oreille=debuts().indexOf(j)}
 if(op==='cal-avant')oreille=Math.max(0,oreille-1);
 if(op==='cal-juste'){
 x.verifie={...x.verifie,[t.id]:r[d[oreille]][0]};await M.sauver(x);
 if(++oreille>=d.length){a.pause();oreille=-1;delete x.verifie[t.id];t.nom=t.nom.replace(/ · à (vérifier|caler)/,' · vérifiée');await M.sauver(x);const reste=x.f.pistes.filter(p=>p.nom.includes('à vérifier'));notice(reste.length?'Cette voix est vérifiée. Il reste à vérifier : '+reste.map(p=>p.nom.split(' · ')[0]).join(', ')+'.':'Tous les débuts sont vérifiés. Tu peux envoyer l’œuvre.');return synchroniser()}
 }
 dessiner();return ecouter()
 }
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
 for(const m of r)if(m[1]>=0&&!m[2]&&!r.some(q=>q[1]===m[1]&&q[2]===1))m[2]=1;  // retiré puis remis, un vers garde son début
 // …et ce début est le premier énoncé : une reprise posée juste avant lui (les secondes moitiés mises à part) échange sa marque avec la sienne.
 for(let j=r.length-1;j>=0;j--){const m=r[j],q=r.slice(j+1).find(q=>q[2]!==2);if(m[1]>=0&&!m[2]&&q&&q[1]===m[1]&&q[2]===1){m[2]=1;q[2]=0}}
 try{C.verifier(x.f)}catch{r.length=0;for(const m of avant)r.push(m);return notice('Laisse un écart entre les repères.')}
 historique.push(avant);if(historique.length>12)historique.shift()
 }
 if(['cal-aide','cal-undo','cal-remove'].includes(op))proposition=null;
 const fini=t.nom.includes(' · vérifiée'),fait=x.verifie?.[t.id];
 if(fini||fait!==undefined){  // un repère déjà jugé a bougé : l'oreille repart de lui
 const k=r.findIndex((m,j)=>String(m)!==String(avant[j])),ici=(k<0?r:r.slice(0,k)).filter(m=>m[2]!==2).pop()?.[0]??-1;
 t.nom=t.nom.replace(' · vérifiée',' · à vérifier');if(fini||ici<fait)x.verifie={...x.verifie,[t.id]:ici}
 }
 reprendre();dessiner();await M.sauver(x)
 }
 function surveiller(){if(oreille>=0){if(!a.paused&&L.ms()>=fin)a.pause();return}if(!a.paused&&L.ms()-dernier>delai*2){a.pause();notice('Pause pour retrouver le vers.')}}
 return {ouvrir,action,surveiller,fermer(){a.removeEventListener('play',reprendre);a.removeEventListener('seeked',synchroniser)}}
}
