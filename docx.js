/* Bounded ZIP reader, no network, no macro execution. Only document.xml is extracted. */
const Docx=(()=>{
'use strict';
const LIMIT=16*1024*1024, OUTPUT=4*1024*1024;
async function extractEntry(bytes,name='word/document.xml'){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>LIMIT)throw Error('Archive ZIP invalide ou trop grande');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true),guard=(p,n)=>{if(!Number.isSafeInteger(p)||p<0||n<0||p+n>bytes.length)throw Error('Archive tronquée')};
 let end=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break}if(end<0||u16(end+4)||u16(end+6))throw Error('ZIP non pris en charge');
 const count=u16(end+10),len=u32(end+12),start=u32(end+16);guard(start,len);if(count>4096||count!==u16(end+8)||start+len>end)throw Error('Répertoire ZIP invalide');let p=start,entry=null;
 for(let i=0;i<count;i++){guard(p,46);if(u32(p)!==0x02014b50)throw Error('Répertoire ZIP invalide');const n=u16(p+28),x=u16(p+30),c=u16(p+32);guard(p+46,n+x+c);if(p+46+n+x+c>start+len)throw Error('Répertoire ZIP tronqué');const path=new TextDecoder().decode(bytes.subarray(p+46,p+46+n));if(path===name){if(entry)throw Error('Entrée XML dupliquée');entry={flags:u16(p+8),method:u16(p+10),crc:u32(p+16),compressed:u32(p+20),size:u32(p+24),at:u32(p+42)}}p+=46+n+x+c}
 if(!entry)throw Error('Document Word introuvable');const a=entry;if(a.flags&1||![0,8].includes(a.method)||a.size>OUTPUT)throw Error('Document Word chiffré, compressé de façon inconnue ou trop grand');guard(a.at,30);if(u32(a.at)!==0x04034b50||u16(a.at+8)!==a.method||u16(a.at+6)&1)throw Error('En-tête ZIP invalide');const pos=a.at+30+u16(a.at+26)+u16(a.at+28);guard(pos,a.compressed);if(pos+a.compressed>start)throw Error('Données ZIP invalides');let result;
 if(a.method===0)result=bytes.slice(pos,pos+a.compressed);else{if(typeof DecompressionStream==='undefined')throw Error('Navigateur sans décompression ZIP : utiliser un TXT');const reader=new Blob([bytes.subarray(pos,pos+a.compressed)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>OUTPUT||total>a.size)throw Error('Limite de décompression dépassée');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}result=new Uint8Array(total);let off=0;for(const part of parts){result.set(part,off);off+=part.length}}
 if(result.length!==a.size||crc32(result)!==a.crc)throw Error('Intégrité ZIP invalide');return result;
}
function crc32(bytes){let crc=-1;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^-1)>>>0}
function xmlText(xml){if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('DTD et entités refusées');const dom=new DOMParser().parseFromString(xml,'application/xml');if(dom.getElementsByTagName('parsererror').length)throw Error('XML Word invalide');const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',body=dom.getElementsByTagNameNS(ns,'body')[0];if(!body)throw Error('Corps Word introuvable');return [...body.getElementsByTagNameNS(ns,'p')].map(p=>{const out=[];for(const e of p.getElementsByTagName('*')){if(e.namespaceURI!==ns)continue;if(e.localName==='t'&&!e.closest('del'))out.push(e.textContent);if(e.localName==='tab')out.push('\t');if(e.localName==='br')out.push('\n')}return out.join('')}).join('\n')}
async function text(bytes){return xmlText(new TextDecoder('utf-8',{fatal:true}).decode(await extractEntry(bytes)))}
return {extractEntry,crc32,xmlText,text,LIMIT,OUTPUT};})();
if(typeof module!=='undefined')module.exports=Docx;
