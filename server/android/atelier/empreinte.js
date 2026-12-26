/* L'empreinte SHA-256 d'un enregistrement de plusieurs heures, prise morceau après morceau : le navigateur ne sait la prendre que d'un seul bloc, et un téléphone n'aurait pas la mémoire. */
const AtelierEmpreinte=(()=>{
'use strict';
const K=[],DEPART=[];
/* Les constantes de la norme : les 32 premiers bits après la virgule des racines, cubiques et carrées, des premiers nombres premiers. */
for(let n=2;K.length<64;n++){
 let premier=true;for(let d=2;d*d<=n&&premier;d++)premier=n%d!==0;
 if(premier){if(DEPART.length<8)DEPART.push(Math.sqrt(n)%1*2**32|0);K.push(Math.cbrt(n)%1*2**32|0)}
}
const w=new Int32Array(64);
function broyer(h,o,fin){
 for(let p=0;p<fin;p+=64){
  for(let i=0,j=p;i<16;i++,j+=4)w[i]=o[j]<<24|o[j+1]<<16|o[j+2]<<8|o[j+3];
  for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+w[i-7]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10)|0}
  let [a,b,c,d,e,f,g,k]=h;
  for(let i=0;i<64;i++){
   const t=k+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+w[i]|0,u=((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c)|0;
   k=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0
  }
  h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=k
 }
}
/* b : le fichier. avance(part) : où l'on en est. */
return async function(b,avance=()=>{},pas=4194304){
 const h=Int32Array.from(DEPART);
 for(let i=0;i<=b.size;i+=pas){
  let o=new Uint8Array(await b.slice(i,i+pas).arrayBuffer());
  if(i+pas>b.size){      // le dernier : un bit à un, des zéros, puis la longueur
   const q=new Uint8Array(Math.ceil((o.length+9)/64)*64),v=new DataView(q.buffer);
   q.set(o);q[o.length]=128;v.setUint32(q.length-8,Math.floor(b.size/2**29));v.setUint32(q.length-4,b.size*8>>>0);o=q
  }
  broyer(h,o,o.length);avance(Math.min(1,(i+pas)/b.size))
 }
 return Array.from(h,x=>(x>>>0).toString(16).padStart(8,'0')).join('')
}
})();
if(typeof module==='object')module.exports=AtelierEmpreinte;
