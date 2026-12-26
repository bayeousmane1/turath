'use strict';
const test=require('node:test'),a=require('node:assert/strict'),D=require('./duree.js');
const suite=(...l)=>new Blob(l.map(x=>typeof x==='string'?x:Uint8Array.from(x))),n32=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255],petit=n=>n32(n).reverse(),lettres=s=>[...s].map(c=>c.charCodeAt(0));
/* Une trame MP3 de couche III, vide de son : deux octets fixent sa version, son débit et sa cadence ; dit : ce que porte une trame d'annonce. */
const trame=(b1,b2,n,dit='',ou=36,b3=0)=>{const t=new Uint8Array(n);t.set([255,b1,b2,b3]);t.set(lettres(dit),ou);return t};
const A=k=>Array.from({length:k},(_,i)=>trame(251,144|(i%2)<<1,417+i%2));       // MPEG 1, 128 kb/s, 44,1 kHz : une sur deux porte un octet de plus
const ms=(k,t,hz)=>Math.round(k*t/hz*1000),mp3=b=>D.lire(b,'audio/mpeg');

test('les trames d’un MP3 se comptent, quel que soit ce qui les précède',async()=>{
 a.equal(await mp3(new Blob(A(400))),ms(400,1152,44100));
 const image=suite('ID3',[3,0,0,0,0,7,104],new Uint8Array(1000).fill(255));       // une pochette, pleine d'octets qui ressemblent à un début de trame
 a.equal(await mp3(new Blob([image,...A(400),new Uint8Array(128)])),ms(400,1152,44100));
 for(const [dit,ou] of [['Xing',36],['Info',36],['VBRI',36]])a.equal(await mp3(new Blob([trame(251,144,417,dit,ou),...A(50)])),ms(50,1152,44100),dit);
 a.equal(await mp3(new Blob([trame(251,144,417,'Info',21,192),...A(50)])),ms(50,1152,44100));
});
test('les cadences basses, celles des récitations allégées',async()=>{
 for(const [b1,b2,n,t,hz] of [[243,64,104,576,22050],[243,72,144,576,16000],[227,48,156,576,11025],[251,84,192,1152,48000]])a.equal(await mp3(new Blob(Array.from({length:90},()=>trame(b1,b2,n)))),ms(90,t,hz),String(hz));
});
test('un morceau abîmé se saute, et la coupure des morceaux lus ne perd rien',async()=>{
 const bruit=new Uint8Array(3000).map((_,i)=>i%7?i*31&255:255);
 const d=await mp3(new Blob([...A(200),bruit,...A(200)]));a.ok(Math.abs(d-ms(400,1152,44100))<=80,String(d));
 for(const pas of [1000,1001,4170,9999])a.equal(Math.round(await D.mp3(new Blob(A(300)),pas)),ms(300,1152,44100),String(pas));
 a.equal(await mp3(new Blob([bruit])),null);a.equal(await mp3(new Blob([])),null);
});
test('un M4A dit sa durée où que soit sa boîte ; un son que tout appareil ne joue pas est laissé au lecteur',async()=>{
 const boite=(nom,...l)=>{const c=l.flat();return [...n32(c.length+8),...lettres(nom),...c]},vide=n=>Array(n).fill(0);
 const moov=(son,entete)=>boite('moov',boite('mvhd',entete),boite('trak',boite('stsd',vide(4),n32(1),n32(36),lettres(son),vide(40)))),court=[0,0,0,0,...vide(8),...n32(1000),...n32(187400),...vide(80)],long=[1,0,0,0,...vide(16),...n32(48000),...n32(0),...n32(48000*7300),...vide(80)];
 const tete=boite('ftyp',lettres('M4A '),vide(12)),son=boite('mdat',vide(5000)),lire=(...l)=>D.lire(suite(...l),'audio/mp4');
 a.equal(await lire(tete,moov('mp4a',court),son),187400);a.equal(await lire(tete,son,moov('mp4a',court)),187400);a.equal(await lire(tete,son,moov('mp4a',long)),7300000);
 a.equal(await lire(tete,son,moov('alac',court)),null);a.equal(await lire(tete,son),null);a.equal(await lire(tete,son,moov('mp4a',vide(100))),null);
 a.equal(await lire(tete,[0,0,0,0,...lettres('mdat')],vide(50)),null);
});
test('un WAV dit la sienne, même quand sa taille n’a pas été écrite',async()=>{
 const wav=(n,ecrit=n,sorte=1)=>suite('RIFF',petit(36+n),'WAVEfmt ',petit(16),[sorte,0,1,0],petit(8000),petit(16000),[2,0,16,0],'LIST',petit(3),[1,2,3,0],'data',petit(ecrit),new Uint8Array(n)),lire=b=>D.lire(b,'audio/wav');
 a.equal(await lire(wav(48000)),3000);a.equal(await lire(wav(48000,0)),3000);a.equal(await lire(wav(48000,2**32-1)),3000);a.equal(await lire(wav(48000,48000,3)),null);
 a.equal(await D.lire(wav(48000),'audio/ogg'),null);a.equal(await D.lire(wav(48000),''),null);
});
