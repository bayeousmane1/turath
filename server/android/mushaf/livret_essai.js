/* Livrets dessinés pour les essais : des traits et des numéros, aucun texte coranique. Le même code sert à Node et au navigateur. */
const LivretEssai=(()=>{
const L=800,H=1200,TABLE=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xedb88320:n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=c>>>8^TABLE[(c^x)&255];return~c>>>0};
const joindre=L=>{const o=new Uint8Array(L.reduce((s,x)=>s+x.length,0));let i=0;for(const x of L){o.set(x,i);i+=x.length}return o};
const texte=t=>new TextEncoder().encode(t);
/* fichiers : [nom, octets, octets compressés s'il y en a] */
function zip(fichiers){
  const corps=[],table=[];let pos=0;
  for(const[nom,plein,serre]of fichiers){
    const n=texte(nom),d=serre||plein,t=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
    t.setUint32(0,0x04034b50,true);t.setUint16(8,serre?8:0,true);t.setUint32(14,crc(plein),true);t.setUint32(18,d.length,true);t.setUint32(22,plein.length,true);t.setUint16(26,n.length,true);
    c.setUint32(0,0x02014b50,true);c.setUint16(10,serre?8:0,true);c.setUint32(16,crc(plein),true);c.setUint32(20,d.length,true);c.setUint32(24,plein.length,true);c.setUint16(28,n.length,true);c.setUint32(42,pos,true);
    corps.push(new Uint8Array(t.buffer),n,d);table.push(new Uint8Array(c.buffer),n);pos+=30+n.length+d.length;
  }
  const T=joindre(table),f=new DataView(new ArrayBuffer(22));
  f.setUint32(0,0x06054b50,true);f.setUint16(8,fichiers.length,true);f.setUint16(10,fichiers.length,true);f.setUint32(12,T.length,true);f.setUint32(16,pos,true);
  return joindre([...corps,T,new Uint8Array(f.buffer)]);
}
/* Trois versets par page, aux lignes 2, 6 et 10 (rangs 1, 5 et 9). Une page « titre » porte un bandeau et une basmala après son premier verset.
   Marge large à droite pour les pages paires : ce sont elles qui se lisent à droite. Compte de Médine : un verset de moins par sourate, comme pour les sourates 2 et 3. */
function pages(s,a,n,titre=-1){
  return Array.from({length:n},(_,i)=>{
    const g=i%2?100:40,d=g+660,y=k=>90+93*k,l=[],t=[],v=[];
    for(let k=0;k<11;k++){if(i===titre&&(k===2||k===3))continue;l.push([y(k),y(k)+80,g+20,d-20,i===titre&&k===4?1:0])}
    if(i===titre)t.push([g+20,y(2),d-20,y(3)+80]);
    for(const k of[1,5,9]){
      if(i===titre&&k===5){s++;a=1}
      const w=Math.max(1,a-1);v.push([g+300,y(k)+12,56,56,s,a,a,a,w,w,l.findIndex(x=>x[0]===y(k))]);a++;
    }
    return{n:i+2,o:0,c:[g,60,d,1140],d:[g+20,80,d-20,1120],b:[g+20,80,d-20,80,d-20,1120,g+20,1120],l,t,v,m:i===1?[[g-70,500,50,50]]:[]};
  });
}
async function fabriquer({juz,s,a,n=4,titre=-1},dessin=async p=>texte('page '+p.n),change=m=>m,noms=[`${String(juz).padStart(2,'0')}`]){
  const P=pages(s,a,n,titre),I=[];for(const p of P){const b=await dessin(p);p.o=b.length;I.push(b)}
  const corps=joindre(I),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',corps))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const m=change({v:1,juz,L,H,sha256:h,couverture:'#7a5a1e',pages:P});
  return zip([[noms[0]+'.json',texte(JSON.stringify(m))],[noms[0]+'.pages',corps],[noms[0]+'.webp',await dessin(P[0])]]);
}
/* La fin du mushaf : un numéro mal imprimé, puis deux pages sans verset, après la dernière sourate. */
const fin=m=>{m.pages[0].i=[[1,99]];for(const p of m.pages.slice(2)){p.v=[];p.l=[];p.n=p.n-3}m.a=[[2,'cloture'],[3,'notice']];return m};
/* Dans le navigateur : une vraie image, en noir sur fond transparent. */
async function dessiner(p){
  const c=document.createElement('canvas');c.width=L;c.height=H;const g=c.getContext('2d');g.lineWidth=5;g.textAlign='center';g.textBaseline='middle';
  g.strokeRect(p.c[0]+3,p.c[1]+3,p.c[2]-p.c[0]-6,p.c[3]-p.c[1]-6);
  for(const[y0,,x0,x1]of p.l)for(let x=x0+10,k=0;x<x1-60;x+=70,k++)if(!p.v.some(v=>y0<v[1]&&v[1]<y0+80&&x+58>v[0]&&x<v[0]+v[2]+8))g.fillRect(x,y0+30+k%3*6,52,16);
  for(const t of p.t){g.strokeRect(t[0]+6,t[1]+6,t[2]-t[0]-12,t[3]-t[1]-12);g.font='44px sans-serif';g.fillText('Titre',(t[0]+t[2])/2,(t[1]+t[3])/2)}
  g.font='28px sans-serif';for(const v of p.v){g.beginPath();g.arc(v[0]+28,v[1]+28,25,0,7);g.stroke();g.fillText(v[5],v[0]+28,v[1]+30)}
  for(const m of p.m){g.beginPath();g.arc(m[0]+25,m[1]+25,25,0,7);g.fill()}
  g.fillText(p.n,L/2,36);
  return new Uint8Array(await(await new Promise(o=>c.toBlob(o,'image/webp',1))).arrayBuffer());
}
return{zip,pages,fabriquer,fin,dessiner,texte,L,H};
})();
if(typeof module!=='undefined')module.exports=LivretEssai;
