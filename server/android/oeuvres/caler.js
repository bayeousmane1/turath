function OeuvresCaler({C,M,L,x,t,onde,bouton,lien,carte,barre,brancher,temps,erreur,revenir,neuf}){
 const O=OeuvresOreille,r=t.reperes,v=x.f.vers,a=L.audio,historique=[];
 let chez='',attendu=0,dernier=L.ms(),delai=6000,niveaux,proposition,oreille=-1,fin=0,entendu=-1,elan=0,file=Promise.resolve(),faite=false;
 /* Vérifier à l'oreille : la voix part exactement d'un début de vers et s'arrête seule. On le corrige, ou l'on passe au suivant ; la place est retenue.
    entendu : le début que l'on vient vraiment d'entendre, le seul que « Juste » accepte. elan : les corrections de suite dans le même sens. faite : la voix est vérifiée, et la suivante est proposée. */
 const tous=()=>r.flatMap((m,j)=>m[2]===2?[]:[j]),ecoute=()=>x.ecoute?.[t.id];
 const noter=e=>{const {[t.id]:_,...reste}=x.ecoute||{};if(e)reste[t.id]=e;if(Object.keys(reste).length)x.ecoute=reste;else delete x.ecoute};
 const debuts=()=>{const l=ecoute()&&new Set(ecoute().l);return l?tous().filter(j=>l.has(r[j][0])):tous()};      // d'une voix que l'atelier a calée : ses doutes, et quelques témoins (oreille.js)
 const reste=()=>new Set(O.reste(ecoute(),r,x.verifie?.[t.id])),minutes=n=>'≈ '+Math.max(1,Math.round(n*3.2/60))+' min';
 const ici=()=>r[debuts()[oreille]]?.[0],ouir=()=>{const d=L.ms()-ici();if(a.ended||d>=400&&d<2500)entendu=ici()};
 function ecouter(){const ms=ici();fin=ms+1800;L.stop();L.aller(ms);return L.jouer}
 /* Agrandi, ou long, le vers à juger passerait sous les boutons : la page monte de ce qu'il faut. On mesure, car les navigateurs n'agrandissent pas tous une marge ; les plus anciens comptent sans l'agrandissement, et y viennent en plusieurs fois. */
 const degager=z=>{for(let k=0;k<4;k++){const u=z.getBoundingClientRect(),b=$('.oe-barre').getBoundingClientRect(),d=Math.min(u.bottom+8-(b.left<u.right?b.top:innerHeight),u.top-8);if(d<1)return;scrollBy({top:d,behavior:'instant'})}};
 function verifier(){
 const d=debuts(),[ms,i,h]=r[d[oreille]],avant=v[r.slice(0,d[oreille]).findLast(m=>m[1]>=0)?.[1]],bout=avant&&(avant[1]||avant[0]).split(/\s+/).slice(-4).join(' ');
 $('#oe-rang').textContent='Début '+(oreille+1)+' sur '+d.length;$('.oe-juge p').hidden=oreille>1;$('#oe-fait').max=d.length;$('#oe-fait').value=oreille;if($('#oe-doute'))$('#oe-doute').hidden=oreille>1;
 $('#oe-attendu').innerHTML=(bout?`<p class="oe-avant" dir="auto">… ${e(bout)}</p>`:'')+(i<0?'<p>Refrain ou silence</p>':carte(v[i],i).replace('oe-vers','oe-vers oe-actif'))+`<p class="oe-instant">${temps(ms)},${Math.floor(ms%1000/100)}${i>=0&&!h?' · reprise':''}</p>`;
  scrollTo(0,0);const z=$('#oe-attendu>.oe-vers');if(z)degager(z)
 }
 function reprendre(){
 const i=C.trouver(r,L.ms());attendu=(r.slice(0,i+1).reverse().find(m=>m[1]>=0)?.[1]??-1)+1;dernier=L.ms()
 }
 function synchroniser(){reprendre();dessiner()}
 function dessiner(){
 $('.oe-atelier header small').textContent=x.f.titre+' · '+t.nom;if(faite)return;
 $('#oe-page').classList.toggle('oe-oreille',oreille>=0);$('.oe-atelier h1').textContent=oreille>=0?'À l’oreille':'Caler le son';if(oreille>=0)return verifier();
 const n=tous().length,k=ecoute()?reste().size:0;
 $('#oe-ecoute').hidden=!n;$('#oe-ecoute').textContent=k?(k>1?`Écouter les ${k} passages à vérifier`:'Écouter le passage à vérifier')+` (${minutes(k)})`:'Vérifier à l’oreille';
 $('#oe-tout').hidden=!k||k===n;$('#oe-tout').textContent=`Tout écouter (${minutes(n)})`;
 $('#oe-rang').textContent=attendu<v.length?'Vers '+(attendu+1)+' sur '+v.length:'Calage terminé';
 $('#oe-total').textContent=r.length+' repère'+(r.length===1?'':'s');
 $('#oe-attendu').innerHTML=attendu<v.length?carte(v[attendu],attendu).replace('oe-vers','oe-vers oe-actif')+(v[attendu+1]?carte(v[attendu+1],attendu+1):''):'<p>Tous les vers sont repérés.</p>';
 $('#oe-attendu .oe-actif')?.insertAdjacentHTML('afterbegin',PatrimoineScenes.coins);
 $('#oe-reperes').innerHTML=r.map(([ms,i,h],j)=>`<div>${bouton('cal-play:'+j,(ms/1000).toFixed(2)+' s · '+(i<0?'Pause':'V'+(i+1)+(h?' / '+h:'')))}${bouton('cal-minus:'+j,'−0,1') }${bouton('cal-plus:'+j,'+0,1') }${bouton('cal-remove:'+j,'×','Retirer')}</div>`).join('');
 $('#oe-aide').innerHTML=proposition?bouton('cal-aide','Début proposé à '+(proposition[1]/1000).toFixed(2)+' s'):''
 }
 function ouvrir(depuis=''){
 chez=depuis;reprendre();
 const doute=x.suivi?.[t.id.replace(/-exact(-\d+)?$/,'')]?.doute;      // ce que l'atelier en a dit (atelier/envoi.js)
 $('#oe-page').innerHTML=`<div class="oe-atelier"><header class="oe-entete">${chez?`<a href="#${chez}">‹ L’atelier</a>`:lien(x.f.id,'‹ Lire')}<div><h1>Caler le son</h1><small></small></div>${chez?'':bouton('export','Envoyer','Envoyer cette œuvre')}${bouton('cal-fini','Terminer')}</header>
 <div class="oe-etape"><strong id="oe-rang" aria-live="polite"></strong><label><input id="oe-auto" type="checkbox" checked> Aide au calage</label></div><progress id="oe-fait" aria-label="Débuts écoutés"></progress>${doute?`<div id="oe-doute" class="oe-alerte"><p>${e(doute[0].toUpperCase()+doute.slice(1))}</p>${lien(x.f.id+'/texte/chants','Changer l’enregistrement')}</div>`:''}<div id="oe-attendu"></div>
 ${bouton('cal-oreille','Vérifier à l’oreille','Vérifier chaque début de vers à l’oreille').replace('<button','<button id="oe-ecoute"')}${bouton('cal-tout','Tout écouter').replace('<button','<button hidden id="oe-tout"')}
 <details><summary>Corriger les repères <span id="oe-total"></span></summary><label>Insérer le vers<input id="oe-ins" type="number" min="1" value="1"></label>${bouton('cal-insert','Insérer ici')}<div id="oe-reperes"></div></details></div>
 ${barre()}`;
 $('.oe-barre').insertAdjacentHTML('beforeend',`<div id="oe-aide"></div><div class="oe-touches">${bouton('cal-half','Seconde moitié') }${bouton('cal-repeat','Encore le même') }${bouton('cal-gap','Refrain ou silence') }${bouton('cal-undo','Annuler')}</div>${bouton('cal-next','Vers suivant')}
 <div class="oe-juge"><p>Si la fin du vers d’avant s’entend, choisis « Plus tard ». Si le début est coupé, « Plus tôt ».</p>${bouton('cal-tot','Plus tôt','Commencer 0,1 seconde plus tôt') }${bouton('cal-encore','Réécouter') }${bouton('cal-tard','Plus tard','Commencer 0,1 seconde plus tard') }${bouton('cal-avant','‹ Précédent') }${bouton('cal-juste','Juste, suivant ›').replace('>Juste, suivant ','>Juste<span>, suivant</span>\u00a0')}</div>`);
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
 /* La voix est vérifiée : la suivante se propose là où est le doigt. */
 function passer(s){
 faite=true;dessiner();$('#oe-rang').textContent='Voix vérifiée';$('#oe-fait').value=$('#oe-fait').max;$('#oe-doute')?.remove();
 $('#oe-attendu').innerHTML=`<div class="oe-carte oe-ensuite">${PatrimoineScenes.coins}<small class="oe-ruban">Au tour de</small><h2 dir="auto">${e(s.nom||'Voix sans nom')}</h2><p><span dir="auto">${e(s.titre)}</span><br>${e(s.reste)}</p></div>`;
 $('.oe-juge').innerHTML=`<button type="button" data-at="ecouter:${e(s.id)}">Écouter</button>`;neuf($('.oe-juge'))
 }
 /* Un geste à la fois, dans l'ordre : deux touchers rapides n'en font pas un de travers. Le son part une fois le geste rangé. */
 function action(op,i){
 const p=file.then(()=>geste(op,i));file=p.catch(()=>{});
 return p.then(jouer=>jouer?.())
 }
 async function geste(op,i,pas){
 if(op==='cal-fini'){a.pause();oreille=-1;return chez||faite?revenir(chez||'atelier'):synchroniser()}
 if(op==='cal-tout'){noter(null);delete x.verifie?.[t.id];await M.sauver(x);op='cal-oreille'}
 if(op==='cal-oreille'){const d=debuts(),l=reste(),k=d.findIndex(j=>l.has(r[j][0]));if(!d.length)return;a.pause();oreille=k<0?d.length-1:k;elan=0;dessiner();return ecouter()}
 if(oreille<0&&['cal-tot','cal-encore','cal-tard','cal-avant','cal-juste'].includes(op))return;      // un toucher de trop, après le dernier passage
 if(oreille>=0&&!pas){
 const d=debuts();ouir();
 if(op==='cal-tot'||op==='cal-tard'){      // un dixième de seconde ; après trois corrections dans le même sens, une demi-seconde
 const j=d[oreille],sens=op==='cal-tot'?-1:1;elan=elan*sens>0?elan+sens:sens;
 await geste(sens<0?'cal-minus':'cal-plus',j,Math.abs(elan)>3?500:100);oreille=debuts().indexOf(j)
 }else if(op!=='cal-encore')elan=0;
 if(op==='cal-avant')oreille=Math.max(0,oreille-1);
 if(op==='cal-juste'){
 const ms=ici(),e=ecoute();
 if(entendu!==ms){notice('Écoute d’abord ce passage.');return a.paused?ecouter():null}
 if(e)e.vus=[...new Set([...e.vus,ms])];else x.verifie={...x.verifie,[t.id]:ms};await M.sauver(x);
 const l=reste(),attend=(j,k)=>k>oreille&&l.has(r[j][0]),suite=!l.size&&e&&O.suivante(e,r);
 if(suite){noter(suite);oreille=0;await M.sauver(x);notice(suite.temoins.length?'Un passage que l’atelier croyait juste ne l’était pas : en voici dix autres.':'L’atelier s’est trompé plus d’une fois : écoute aussi les autres.')}
 else if(l.size){const k=d.findIndex(attend);oreille=k<0?d.findIndex(j=>l.has(r[j][0])):k}      // sauté en revenant en arrière, un début se représente
 else{a.pause();oreille=-1;noter(null);delete x.verifie?.[t.id];t.nom=t.nom.replace(/ · à (vérifier|caler)/,' · vérifiée');await M.sauver(x);
 if(/-exact(-\d+)?$/.test(t.id)&&present('atelier')&&Atelier.pret()){const s=await Atelier.suivante(x.f.id);if(s)return passer(s);notice('Cette voix est vérifiée : elle est prête à publier.');return revenir('atelier')}const reste=x.f.pistes.filter(p=>p.nom.includes('à vérifier'));notice(reste.length?'Cette voix est vérifiée. Il reste à vérifier : '+reste.map(p=>p.nom.split(' · ')[0]).join(', ')+'.':'Tous les débuts sont vérifiés. Tu peux envoyer l’œuvre.');neuf($('.oe-barre'));return synchroniser()}
 }
 dessiner();return ecouter()
 }
 if(op==='cal-recul')return L.aller(Math.max(0,L.ms()-5000));
 if(op==='cal-play'){L.aller(r[i][0]);return L.jouer}
 const avant=r.map(m=>m.slice()),ms=Math.min(t.duree-1,L.ms());
 if(op==='cal-undo'){const h=historique.pop();if(!h)return;r.length=0;for(const m of h)r.push(m)}
 else{
 if(op==='cal-remove')r.splice(i,1);
 else if(op==='cal-minus'||op==='cal-plus'){
 const n=(op==='cal-plus'?1:-1)*(pas||100),h=r[i+1];r[i][0]+=n;
 if(pas&&h?.[2]===2&&h[0]+n<(r[i+2]?.[0]??t.duree))h[0]+=n      // à l'oreille, la seconde moitié suit son début
 }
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
 try{C.verifier(x.f)}catch{r.length=0;for(const m of avant)r.push(m);if(pas>100)return geste(op,i,100);return notice(!pas?'Laisse un écart entre les repères.':'On ne peut pas aller plus loin : '+(op==='cal-plus'?'la suite commence juste après.':i?'le vers d’avant commence juste avant.':'l’enregistrement commence là.'))}
 historique.push(avant);if(historique.length>12)historique.shift()
 }
 if(['cal-aide','cal-undo','cal-remove'].includes(op))proposition=null;
 if(ecoute())noter(O.changer(ecoute(),avant,r));
 const fini=t.nom.includes(' · vérifiée'),fait=x.verifie?.[t.id],k=r.findIndex((m,j)=>String(m)!==String(avant[j])),juge=(k<0?r:r.slice(0,k)).filter(m=>m[2]!==2).pop()?.[0]??-1;
 if(fini||fait!==undefined){  // un repère déjà jugé a bougé : l'oreille le juge de nouveau
 t.nom=t.nom.replace(' · vérifiée',' · à vérifier');if(fini)noter(O.changer({l:[],temoins:[],vus:[]},avant,r));else if(!ecoute()&&juge<fait)x.verifie={...x.verifie,[t.id]:juge}
 }
 if(ecoute()&&!ecoute().l.length){const d=O.debuts(r);noter(d.length?{...ecoute(),l:[juge<0?d[0]:juge]}:null)}      // retiré : celui d'avant dit maintenant ce qu'il disait
 if(!pas){reprendre();dessiner()}await M.sauver(x)
 }
 function surveiller(){if(oreille>=0){ouir();if(!a.paused&&L.ms()>=fin)a.pause();return}if(!a.paused&&L.ms()-dernier>delai*2){a.pause();notice('Pause pour retrouver le vers.')}}
 return {ouvrir,action,surveiller,fermer(){a.removeEventListener('play',reprendre);a.removeEventListener('seeked',synchroniser)}}
}
