const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('./core.js');
const data=()=>({title:'Test',arabicTitle:'',author:'',language:'ar',tradition:'',category:'Tests',source:'Fichier',rights:'À vérifier',aliases:'Bamba',passages:C.parse('نُورٌ | Nūr | Lumière\nكِتَابٌ')});
test('Recherche arabe sans diacritiques et tatwil',()=>{assert.equal(C.norm('نُــورٌ'),'نور');assert.equal(C.norm('إِبْرَاهِيم'),'ابراهيم')});
test('Recherche translittération, français et alias',()=>{const w=C.create(data());for(const q of ['nur','lumiere','bamba','نور'])assert(C.matches(w,q));assert(!C.matches(w,'absent'))});
test('Parse trois pistes',()=>{const p=C.parse('نُورٌ | Nūr | Lumière\r\n\nكتاب');assert.equal(p.length,2);assert.equal(p[0].translation,'Lumière')});
test('Original conservé à l’octet',()=>{const bytes=new Uint8Array([0xef,0xbb,0xbf,65,13,10]);const w=C.create(data(),{name:'a.txt',base64:C.encode(bytes)});assert.deepEqual(Uint8Array.from(atob(w.original.base64),c=>c.charCodeAt(0)),bytes);assert.equal(C.decode(bytes),'A\r\n')});
test('Révision et restauration sans écraser original',()=>{const a=C.create(data(),{name:'a.txt',base64:'YQ=='}),b=C.revise(a,{...data(),title:'Corrigé'}),c=C.revise(b,b.history[0]);assert.equal(c.title,'Test');assert.equal(c.revision,3);assert.equal(c.history.length,2);assert.equal(c.original.base64,'YQ==')});
test('Schéma incompatible refusé',()=>assert.throws(()=>C.validate({schemaVersion:2})));test('Doublons refusés',()=>{const s=C.initial();s.works.push(s.works[0]);assert.throws(()=>C.validate(s))});
test('Pas de statut authentifié arbitraire',()=>{const s=C.initial();s.works[0].status='validated';assert.equal(C.validate(s).works[0].status,'unverified')});
test('Identifiants dangereux refusés',()=>{const s=C.initial();s.works[0].id='__proto__';assert.throws(()=>C.validate(s))});
test('Progression bornée',()=>{const s=C.initial();s.progress['demo-ar']={index:999};assert.equal(C.validate(s).progress['demo-ar'].index,2)});
test('Refus original invalide',()=>assert.throws(()=>C.create(data(),{name:'a.txt',base64:'??'})));test('UTF-16 BOM et UTF-8 invalide',()=>{assert.equal(C.decode(new Uint8Array([255,254,65,0])),'A');assert.throws(()=>C.decode(new Uint8Array([255])))});

// Studio V0.2: preserve existing CI command.
require("./studio.test.cjs");
