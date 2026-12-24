/* Codes QR sans dépendance : texte en octets, correction M, versions 1 à 9 (180 octets au plus). ISO/IEC 18004. */
const KamilQR=(()=>{'use strict';
const ECC=[0,10,16,26,18,24,16,18,22,22],BLOCS=[0,1,1,1,2,2,4,4,4,5];
const brut=v=>{let r=(16*v+128)*v+64;if(v>1){const a=(v/7|0)+2;r-=(25*a-10)*a-55;if(v>6)r-=36}return r>>3};
const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--)z=(z<<1)^((z>>>7)*0x11d)^(((y>>>i)&1)*x);return z};
function reste(d,n){
 const g=Array(n).fill(0);g[n-1]=1;let r=1;
 for(let i=0;i<n;i++){for(let j=0;j<n;j++){g[j]=mul(g[j],r);if(j+1<n)g[j]^=g[j+1]}r=mul(r,2)}
 const o=Array(n).fill(0);
 for(const b of d){const f=b^o.shift();o.push(0);g.forEach((c,i)=>o[i]^=mul(c,f))}
 return o;
}
function mots(texte){
 const d=[...new TextEncoder().encode(texte)];let v=1;
 while(v<10&&brut(v)-ECC[v]*BLOCS[v]<d.length+2)v++;
 if(v>9)throw Error('Texte trop long pour un code QR');
 const cap=brut(v)-ECC[v]*BLOCS[v],bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push((x>>>i)&1)};
 put(4,4);put(d.length,8);d.forEach(x=>put(x,8));put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
 const o=[];for(let i=0;i<bits.length;i+=8)o.push(parseInt(bits.slice(i,i+8).join(''),2));
 for(let p=0xec;o.length<cap;p^=0xec^0x11)o.push(p);
 const nb=BLOCS[v],court=nb-brut(v)%nb,l=brut(v)/nb|0,blocs=[];
 for(let i=0,k=0;i<nb;i++){const x=o.slice(k,k+l-ECC[v]+(i<court?0:1));k+=x.length;blocs.push([x,reste(x,ECC[v])])}
 const r=[];
 for(let i=0;i<=l-ECC[v];i++)for(const[x]of blocs)if(i<x.length)r.push(x[i]);
 for(let i=0;i<ECC[v];i++)for(const[,e]of blocs)r.push(e[i]);
 return{v,r};
}
function make(texte){
 const{v,r}=mots(texte),n=17+4*v,m=Array.from({length:n},()=>Array(n).fill(0)),f=m.map(l=>l.map(()=>0));
 const set=(x,y,c)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=c?1:0;f[y][x]=1}};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const[x,y]of[[3,3],[n-4,3],[3,n-4]])for(let i=-4;i<5;i++)for(let j=-4;j<5;j++){const d=Math.max(Math.abs(i),Math.abs(j));set(x+i,y+j,d!==2&&d!==4)}
 if(v>1){
  const a=(v/7|0)+2,pas=Math.ceil((v*4+4)/(a*2-2))*2,p=[6];for(let q=n-7;p.length<a;q-=pas)p.splice(1,0,q);
  p.forEach((x,i)=>p.forEach((y,j)=>{if(!(i===0&&j===0||i===0&&j===a-1||i===a-1&&j===0))for(let s=-2;s<3;s++)for(let t=-2;t<3;t++)set(x+s,y+t,Math.max(Math.abs(s),Math.abs(t))!==1)}));
 }
 const format=k=>{
  let e=k;for(let i=0;i<10;i++)e=(e<<1)^((e>>>9)*0x537);
  const b=((k<<10)|e)^0x5412,g=i=>(b>>>i)&1;
  for(let i=0;i<6;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
  for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,1);
 };
 format(0);
 if(v>6){let e=v;for(let i=0;i<12;i++)e=(e<<1)^((e>>>11)*0x1f25);const b=(v<<12)|e;for(let i=0;i<18;i++){const c=(b>>>i)&1,x=n-11+i%3,y=i/3|0;set(x,y,c);set(y,x,c)}}
 let k=0;
 for(let x=n-1;x>0;x-=2){if(x===6)x=5;for(let i=0;i<n;i++)for(let j=0;j<2;j++){const X=x-j,Y=((x+1)&2)===0?n-1-i:i;if(!f[Y][X]&&k<r.length*8){m[Y][X]=(r[k>>>3]>>>(7-(k&7)))&1;k++}}}
 const MASQUES=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>((x/3|0)+(y/2|0))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
 const masque=i=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!f[y][x]&&!MASQUES[i](x,y))m[y][x]^=1};
 let mieux=0,min=1e9;
 for(let i=0;i<8;i++){masque(i);format(i);const p=defauts(m,n);if(p<min){min=p;mieux=i}masque(i)}
 masque(mieux);format(mieux);
 return m;
}
/* Note des défauts de lecture ; le masque retenu est celui qui en a le moins. */
function defauts(m,n){
 let p=0,noir=0;
 const ligne=g=>{for(let a=0;a<n;a++){let s='';for(let b=0;b<n;b++)s+=g(a,b);for(const x of s.match(/0{5,}|1{5,}/g)||[])p+=x.length-2;p+=40*(s.match(/(?=00001011101|10111010000)/g)||[]).length}};
 ligne((a,b)=>m[a][b]);ligne((a,b)=>m[b][a]);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){noir+=m[y][x];if(x&&y){const s=m[y][x]+m[y-1][x]+m[y][x-1]+m[y-1][x-1];if(s===0||s===4)p+=3}}
 return p+Math.max(0,Math.ceil(Math.abs(noir*20-n*n*10)/(n*n))-1)*10;
}
/* Tracé SVG d'un seul tenant ; la marge claire de 4 modules demandée par la norme est comprise. */
function svg(texte,nom='Code QR'){
 const m=make(texte),n=m.length;let d='';
 m.forEach((l,y)=>{for(let x=0;x<n;x++)if(l[x]){let w=1;while(l[x+w])w++;d+=`M${x+4} ${y+4}h${w}v1h-${w}z`;x+=w}});
 return `<svg class="kq" viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n+8}v${n+8}H0z"/><path fill="#06281f" d="${d}"/></svg>`;
}
return{make,svg};
})();
if(typeof module!=='undefined')module.exports=KamilQR;
