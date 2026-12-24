const OeuvresLecteur=(C,M,afficher)=>{
const audio=new Audio();
let x,p,url,raf,b,dernier=-2,action=0;
const ms=()=>Math.round(audio.currentTime*1000);
function garder(){
 if(!p||!audio.readyState)return;
 x.positions[p.id]=ms();M.sauver(x).catch(()=>notice('Position non enregistrée.'))
}
function etat(){
 if(!p)return;
 const i=C.trouver(p.reperes,ms());
 if(i!==dernier){dernier=i;const r=p.reperes[i];if(r&&r[1]>=0)x.place=r[1];afficher(x,r)}
}
function avancer(){
 if(b&&ms()>=b.fin){
 if(C.retour(b,ms())){audio.currentTime=b.debut/1000;if(audio.ended)audio.play()}
 else b=null;
 }
 etat()
}
function suivre(){
 cancelAnimationFrame(raf);
 if(audio.paused||document.hidden)return;
 avancer();raf=requestAnimationFrame(suivre)
}
function aller(t){audio.currentTime=t/1000;dernier=-2;etat();garder()}
function viser(v){
 if(!p)return;
 b=null;const i=C.passage(p.reperes,v,ms());if(i>=0)aller(p.reperes[i][0])
}
function repeter(a,z,n){
 b=C.boucle(p,a,z,ms(),n);
 if(!b)throw Error('Ce passage n’est pas encore calé.');
 aller(b.debut)
}
function fermer(){
 action++;audio.pause();garder();p=x=b=null;dernier=-2;
 audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null
}
async function charger(d,t){
 if(x===d&&p===t)return;
 fermer();const cle=action,blob=await M.son(t);
 if(!blob||cle!==action)return;
 url=URL.createObjectURL(blob);
 await new Promise((ok,non)=>{audio.onloadedmetadata=ok;audio.onerror=()=>non(Error('Ce son est illisible.'));audio.src=url});
 if(cle!==action)return;
 x=d;p=t;aller(x.positions[p.id]||0)
}
async function jouer(){
 if(!p)return;
 if(ms()>=p.duree)aller(0);
 dispatchEvent(new CustomEvent('turath-son',{detail:'oeuvres'}));await audio.play()
}
addEventListener('turath-son',ev=>{if(ev.detail!=='oeuvres')audio.pause()});
audio.addEventListener('play',suivre);
audio.addEventListener('pause',()=>{cancelAnimationFrame(raf);garder()});
audio.addEventListener('ended',()=>{if(b&&C.retour(b,p.duree)){aller(b.debut);jouer()}else b=null});
audio.addEventListener('timeupdate',()=>{if(document.hidden)avancer()});
document.addEventListener('visibilitychange',()=>{garder();suivre()});
addEventListener('pagehide',garder);
return {audio,charger,fermer,jouer,aller,viser,repeter,ms,garder,boucle:()=>b,stop:()=>b=null,courant:()=>x,piste:()=>p}
};
