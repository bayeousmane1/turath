const OeuvresDuree=(()=>{
/* La durée d'un enregistrement, lue dans son fichier. Le lecteur de l'appareil la dit aussi, mais il peut tarder ou rester muet devant une longue récitation.
   null : ce fichier ne la dit pas, ou n'est pas de ceux que tout appareil sait jouer ; c'est alors au lecteur de répondre. */
const octets=async(b,de,n)=>new Uint8Array(await b.slice(de,de+n).arrayBuffer()),vue=o=>new DataView(o.buffer),mot=(o,i)=>String.fromCharCode(...o.subarray(i,i+4));
/* L'en-tête d'une trame MP3 : {n : ses octets, t : ses échantillons, hz, mono}. */
const DEBITS=[[8,16,24,32,40,48,56,64,80,96,112,128,144,160],[32,40,48,56,64,80,96,112,128,160,192,224,256,320]],HZ=[11025,12000,8000];
function trame(o,i){
 if(o[i]!==255||(o[i+1]&230)!==226)return null;
 const v=o[i+1]>>3&3,d=o[i+2]>>4,c=o[i+2]>>2&3,un=v===3;      // v : 3, 2 ou 0, pour MPEG 1, 2 et 2.5
 if(v===1||!d||d===15||c===3)return null;
 const hz=HZ[c]<<(v&&v-1),t=un?1152:576;
 return {n:Math.floor(t*125*DEBITS[+un][d-1]/hz)+(o[i+2]>>1&1),t,hz,mono:o[i+3]>>6===3}
}
/* Les trames se comptent une à une : l'annonce du début manque souvent, ou ment. Un passage abîmé se saute, jusqu'à deux trames qui se suivent. */
async function mp3(b,pas=4e6){
 let de=0,hz=0,t=0,suite=false,o;
 while(o=await octets(b,de,10),mot(o,0).startsWith('ID3'))de+=10+(o[6]<<21|o[7]<<14|o[8]<<7|o[9])+(o[5]&16?10:0);
 for(;de+4<=b.size;){
 o=await octets(b,de,pas);let i=0;const bout=de+o.length>=b.size;
 while(i+4<=o.length){
 const f=trame(o,i);
 if(!f||hz&&f.hz!==hz){suite=false;i++;continue}
 if(!suite){
 if(i+f.n+4>o.length&&!bout)break;      // la trame d'après est dans le morceau suivant
 const g=trame(o,i+f.n);if(g?.hz!==f.hz){i++;continue}
 suite=true
 }
 if(!hz){hz=f.hz;const k=i+4+(f.t===1152?f.mono?17:32:f.mono?9:17);if(/Xing|Info/.test(mot(o,k))||mot(o,i+36)==='VBRI'){i+=f.n;continue}}      // la trame d'annonce ne s'entend pas
 t+=f.t;i+=f.n
 }
 de+=Math.max(1,i)
 }
 return t/hz*1000
}
/* MP4, M4A : la boîte « moov », où qu'elle soit. Seul le son AAC se joue partout. */
async function mp4(b){
 for(let i=0,n;i+16<=b.size;i+=n){
 const o=await octets(b,i,16),d=vue(o);n=d.getUint32(0);if(n===1)n=d.getUint32(8)*2**32+d.getUint32(12);
 if(n<8)return null;
 if(mot(o,4)!=='moov')continue;
 const m=await octets(b,i,Math.min(n,3e7)),v=vue(m),ou=s=>{for(let k=8;k+36<m.length;k++)if(m[k]===s.charCodeAt(0)&&mot(m,k)===s)return k},t=ou('mvhd'),e=ou('stsd');
 if(!t||!e||mot(m,e+16)!=='mp4a')return null;
 return m[t+4]?(v.getUint32(t+28)*2**32+v.getUint32(t+32))/v.getUint32(t+24)*1000:v.getUint32(t+20)/v.getUint32(t+16)*1000
 }
}
async function wav(b){
 for(let i=12,debit=0,n;i+8<=b.size;i+=8+n+(n&1)){
 const o=await octets(b,i,20),d=vue(o);n=d.getUint32(4,true);
 if(mot(o,0)==='data')return Math.min(n||Infinity,b.size-i-8)/debit*1000;
 if(mot(o,0)==='fmt '){if(d.getUint16(8,true)!==1)return null;debit=d.getUint32(16,true)}
 }
}
const LIRE={'audio/mpeg':mp3,'audio/mp4':mp4,'audio/wav':wav};
/* type : ce que disent les premiers octets du fichier. */
async function lire(b,type){try{const ms=Math.round(await LIRE[type](b));return ms>0&&ms<864e5?ms:null}catch{return null}}
return {lire,mp3}
})();
if(typeof module==='object')module.exports=OeuvresDuree;
