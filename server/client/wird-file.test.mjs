import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readWirdFile,readText,rhythm,MODEL} from './wird-file.mjs';
const Engine=createRequire(import.meta.url)('../android/wird/engine.js');

test('the model file becomes a carnet the reader app accepts',async()=>{
 const r=await readWirdFile(MODEL,'modele.txt');
 assert.equal(r.voie,'Nom de la voie');assert.equal(r.title,'Nom du wird');assert.equal(r.position,1);
 assert.equal(r.versions,1);assert.equal(r.passages,2);
 const list=await Engine.unpack(JSON.stringify(r.pack));
 assert.equal(list[0].group,'Nom de la voie');assert.deepEqual(list[0].modes,['pair']);
 assert.equal(list[0].steps[0].note,'Note facultative affichée sous ce passage.');
 assert.equal(list[0].steps[0].tr,'Texte d\'essai');assert.equal(list[0].steps[1].tr,undefined);
});

test('versions, spreadsheet tabs and several rhythms',async()=>{
 const raw=['Voie : Voie test','Titre : Essai','Rythme : Une séance ; vendredi',
  '## Version : Courte','Nombre\tIntitulé\tTexte\tPhonétique','2\tAlpha\tألف\talif','## Version : Longue','Rythme : Après Zuhr','5 | Beta | باء | bâ | B','! À vérifier'].join('\n');
 const r=await readWirdFile(raw,'essai.tsv');
 assert.equal(r.versions,2);
 const list=await Engine.unpack(JSON.stringify(r.pack));
 assert.deepEqual(list.map(x=>x.title),['Courte','Longue']);
 assert.deepEqual(list[0].modes,['once','friday']);assert.deepEqual(list[1].modes,['midday']);
 assert.equal(list[1].steps[0].warn,'À vérifier');
});

test('clear errors before anything is published',async()=>{
 await assert.rejects(readWirdFile('Titre : x\n1 | a | b','a.txt'),/Voie manquant/);
 await assert.rejects(readWirdFile('Voie : v\nTitre : x\n0 | a | b','a.txt'),/Ligne 3/);
 await assert.rejects(readWirdFile('Voie : v\nTitre : x\nBonjour','a.txt'),/Ligne 3 · ligne non reconnue/);
 await assert.rejects(readWirdFile('Voie : v\nTitre : x\n> note','a.txt'),/suit toujours un passage/);
 await assert.rejects(readWirdFile('Voie : v\nTitre : x\nRythme : toujours\n1|a|b','a.txt'),/Rythme inconnu/);
 await assert.rejects(readWirdFile('Voie : v\nTitre : x\n1|a|b\u202e','a.txt'),/direction/);
 assert.throws(()=>rhythm('jour et nuit'),/Rythme inconnu/);
});

test('a TURÂTH carnet is kept, and a modified one refused',async()=>{
 const pack=(await readWirdFile(MODEL,'m.txt')).pack;
 const r=await readWirdFile(JSON.stringify(pack),'carnet.json');
 assert.equal(r.voie,'Nom de la voie');assert.deepEqual(r.pack,pack);
 const bad={...pack,entries:[{...pack.entries[0],title:'Autre'}]};
 await assert.rejects(readWirdFile(JSON.stringify(bad),'carnet.json'),/a changé/);
 assert.equal(readText(MODEL).records.length,1);
});
