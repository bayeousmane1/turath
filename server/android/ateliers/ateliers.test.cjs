/* Heritage workshop cores. Synthetic texts only: no religious attribution is asserted here. */
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
global.Critique=require('./critique-core.js');
const C=global.Critique;
const Tei=require('./tei-core.js');
const Iiif=require('./iiif-core.js');
const K=require('./kit.js');

const A=['ابتداء القول في وصف الصباح','وجاء النور على السهل والوادي','والطير غنى فوق غصن البان','قصيدة السفر في طلب العلم','والختام سلام على السامعين'];
const B=['ابتداءُ القولِ في وصفِ الصباحِ','وجاء النور على السهل والوادي','قصيدة السفر في طلب العلم','والطير غنى فوق غصن البان','والختام تحية على السامعين','بيت زائد في نسخة الشاهد الثاني'];
const W3=['ابتداء القول في وصف الصباح','وجاء النور على الوادي والسهل','والطير غنى فوق غصن البان','قصيدة السفر في طلب العلم'];
const sample=()=>C.collate([{siglum:'A',passages:A},{siglum:'B',passages:B},{siglum:'C',passages:W3}]);

test('normalisation levels keep or drop vowels and alternations',()=>{
  assert.equal(C.norm('القولِ','normal'),'القول');
  assert.equal(C.norm('القولِ','strict'),'القولِ');
  assert.equal(C.norm('مدرسة','loose'),C.norm('مدرسه','loose'));
  assert.notEqual(C.norm('مدرسة','normal'),C.norm('مدرسه','normal'));
  assert.equal(C.norm('أحمد إلى','normal'),'احمد الي');
  assert.deepEqual(C.tokens('Le  chat, noir').map(t=>[t.s,t.at]),[['Le',0],['chat',4],['noir',10]]);
});

test('collation classifies identical, variant, moved, absent and added passages',()=>{
  const col=sample();
  assert.equal(col.schema,'turath-collation-1');
  assert.deepEqual(col.stats[1],{same:3,variant:1,lacuna:0,moved:1,added:1});
  assert.deepEqual(col.stats[2],{same:3,variant:1,lacuna:1,moved:0,added:0});
  const added=col.rows.filter(r=>r.base===null);
  assert.equal(added.length,1);
  assert.equal(added[0].cells[0].w,1);
  // Vowelled copy B agrees with A at the default level.
  assert.equal(col.rows.find(r=>r.base===0).agree,true);
  assert.throws(()=>C.collate([{siglum:'A',passages:A}]),/2 à 6/);
  assert.throws(()=>C.collate(Array.from({length:7},(_,i)=>({siglum:C.sigla(i),passages:A}))),/2 à 6/);
});

test('apparatus lines name inversions, omissions, moves and additions',()=>{
  const lines=C.apparatus(sample()).map(C.line);
  assert.ok(lines.includes('السهل والوادي ] A, B — inv. الوادي والسهل C'),lines.join('\n'));
  assert.ok(lines.includes('§ ] A, C — passage déplacé après le passage 2 B'),lines.join('\n'));
  assert.ok(lines.includes('سلام ] A — تحية B'),lines.join('\n'));
  assert.ok(lines.includes('§ ] A, B — om. le passage C'),lines.join('\n'));
  assert.ok(lines.includes('+ ] passage ajouté B'),lines.join('\n'));
  const parts=C.lineParts(C.apparatus(sample())[0]);
  assert.ok(parts.every(p=>['text','sig','sep','label','mark'].includes(p.t)));
});

test('a single moved word is a transposition and the edited text follows the chosen witness',()=>{
  const col=C.collate([{siglum:'A',passages:['le chat noir dort ici']},{siglum:'B',passages:['le noir chat dort ici']}]);
  const entries=C.apparatus(col);
  const tr=entries.find(e=>e.kind==='tr');
  assert.ok(tr,JSON.stringify(entries));
  assert.match(C.line(tr),/^chat \] A — transp\. chat après noir B$/);
  const out=C.edited(col,entries,{[tr.id]:{pick:0}});
  assert.equal(out.passages[0].text,'le noir chat dort ici');
  assert.deepEqual(out.conflicts,[]);
});

test('editorial choices replace, omit, insert and report overlaps',()=>{
  const col=C.collate([{siglum:'A',passages:['un deux trois quatre']},{siglum:'B',passages:['un deux cinq quatre six']},{siglum:'C',passages:['un trois quatre']}]);
  const E=C.apparatus(col);
  const sub=E.find(e=>e.kind==='sub'),add=E.find(e=>e.kind==='add'),om=E.find(e=>e.kind==='om');
  assert.ok(sub&&add&&om,JSON.stringify(E.map(C.line)));
  let out=C.edited(col,E,{[sub.id]:{pick:0},[add.id]:{pick:0}});
  assert.equal(out.passages[0].text,'un deux cinq quatre six');
  out=C.edited(col,E,{[om.id]:{pick:0}});
  assert.equal(out.passages[0].text,'un trois quatre');
  out=C.edited(col,E,{[sub.id]:{pick:'custom',text:'sept'}});
  assert.equal(out.passages[0].text,'un deux sept quatre');
  // Base kept when no choice: untouched text, not chosen.
  assert.deepEqual(C.edited(col,E,{}).passages[0],{row:'b0',text:'un deux trois quatre',chosen:false});
  const lac=C.collate([{siglum:'A',passages:['un','deux']},{siglum:'B',passages:['un']}]);
  const LE=C.apparatus(lac),vo=LE.find(e=>e.kind==='verse-om');
  assert.equal(C.edited(lac,LE,{[vo.id]:{pick:0}}).passages[1].omitted,true);
});

test('restitution keeps visible characters apart from proposals',()=>{
  const r=C.restitution('والطير [...4] فوق ⟨الغصن⟩ و[النور?] ⟦السهل⟧ [[حذف]] {زيادة}');
  assert.deepEqual(r.counts,{gap:1,unclear:1,supplied:2,del:2});
  assert.equal(r.visible.includes('الغصن'),false);
  assert.equal(r.reading.includes('الغصن'),true);
  assert.equal(r.reading.includes('السهل'),false);
  assert.equal(r.visible.includes('السهل'),true);
  assert.deepEqual(r.errors,[]);
  assert.equal(C.restitution('[...]').segments[0].n,0);
  assert.equal(C.restitution('[…12]').segments[0].n,12);
  assert.match(C.restitution('texte ⟨sans fin').errors[0].msg,/sans fermeture/);
  assert.match(C.restitution('texte ] seul').errors[0].msg,/sans ouverture/);
  assert.match(C.restitution('[a ⟨b⟩?]').errors[0].msg,/imbriqués/);
  const html=C.restitutionHtml('<img src=x onerror=alert(1)> ⟨<b>⟩',K.esc);
  assert.equal(html.includes('<img'),false);
  assert.equal(html.includes('<b>'),false);
  const hits=C.findInLayer(['والطير ⟨الغصن⟩','وجاء النور'],'الغصن','visible');
  assert.equal(hits.length,0);
  assert.equal(C.findInLayer(['والطير ⟨الغصن⟩','وجاء النور'],'الغصن','reading').length,1);
});

test('two hands: divergences are listed and only arbitrated ones change the text',()=>{
  const a=['وجاء النور على السهل','والطير غنى فوق الغصن','سطر خاص بالأولى'];
  const b=['وجاء الضياء على السهل','والطير غنى فوق الغصن'];
  const list=C.divergences(a,b);
  assert.equal(list.length,2);
  assert.equal(list[0].aText,'النور');
  assert.equal(list[0].bText,'الضياء');
  assert.equal(list[1].op,'line-a');
  let res=C.reconcile(a,list,{});
  assert.equal(res.open.length,2);
  assert.equal(res.text[0],'وجاء النور على السهل');
  res=C.reconcile(a,list,{[list[0].id]:{pick:'b'},[list[1].id]:{pick:'b'}});
  assert.deepEqual(res.open,[]);
  assert.deepEqual(res.text,['وجاء الضياء على السهل','والطير غنى فوق الغصن']);
  res=C.reconcile(a,list,{[list[0].id]:{pick:'c',text:'السنا'}});
  assert.equal(res.text[0],'وجاء السنا على السهل');
});

test('incipit inquiry ranks close beginnings and never returns unrelated texts',()=>{
  const cands=[{title:'Essai 1',text:'قصيدة السفر في طلب العلم والمعرفة\nسطر ثان'},{title:'Essai 2',text:'وجاء النور على السهل والوادي'},{title:'Essai 3',text:'Texte latin sans rapport aucun'}];
  const hits=C.inquire('قصيده السفر في طلب العلوم',cands);
  assert.equal(hits[0].title,'Essai 1');
  assert.ok(hits[0].score>.5);
  assert.equal(hits.some(h=>h.title==='Essai 3'),false);
  assert.throws(()=>C.inquire('ab',cands),/quelques mots/);
});

const TEI_SAMPLE=`<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0"><teiHeader><fileDesc><titleStmt><title>Texte d’essai &amp; test</title><author>Auteur d’essai</author></titleStmt>
<publicationStmt><p>Essai</p></publicationStmt><sourceDesc><bibl>Fichier synthétique</bibl><listWit><witness xml:id="A">Copie A</witness><witness xml:id="B">Copie B</witness></listWit></sourceDesc></fileDesc></teiHeader>
<text xml:lang="ar"><body><lg><l xml:id="v1" n="1">وجاء <app><lem wit="#A">النور</lem><rdg wit="#B">الضياء</rdg></app> على السهل<note type="translation">La lumière vint</note></l>
<l xml:id="v2" n="2">والطير <gap reason="illegible" quantity="4" unit="chars"/> فوق <supplied>الغصن</supplied> <unclear>البان</unclear> <del>زائد</del><note>Marge abîmée &lt;b&gt;</note></l></lg></body></text></TEI>`;

test('TEI import keeps identifiers, apparatus, notes and restitution signs',()=>{
  const w=Tei.importTei(TEI_SAMPLE);
  assert.equal(w.meta.title,'Texte d’essai & test');
  assert.equal(w.meta.author,'Auteur d’essai');
  assert.deepEqual(w.witnesses.map(x=>x.id),['A','B']);
  assert.deepEqual(w.passages.map(p=>p.id),['v1','v2']);
  const [p1,p2]=w.passages;
  assert.equal(p1.apps.length,1);
  assert.deepEqual(p1.apps[0].readings,[{wit:['B'],text:'الضياء'}]);
  assert.equal(p1.text.slice(p1.apps[0].at,p1.apps[0].at+p1.apps[0].len),'النور');
  assert.equal(p1.translation,'La lumière vint');
  assert.match(p2.text,/\[…4\]/);
  assert.match(p2.text,/⟨الغصن⟩/);
  assert.match(p2.text,/\[البان\?\]/);
  assert.match(p2.text,/⟦زائد⟧/);
  assert.equal(p2.notes[0].text,'Marge abîmée <b>');
});

test('TEI export and re-import give the same edition',()=>{
  const w=Tei.importTei(TEI_SAMPLE);
  const xml=Tei.exportTei(w);
  assert.match(xml,/<rdg wit="#B">الضياء<\/rdg>/);
  assert.match(xml,/<gap reason="illegible" quantity="4" unit="chars"\/>/);
  assert.match(xml,/Marge abîmée &lt;b&gt;/);
  assert.equal(xml.includes('<b>'),false);
  const again=Tei.importTei(xml);
  assert.equal(Tei.signature(again),Tei.signature(w));
});

test('TEI reader refuses DTDs, entities, broken trees and other roots',()=>{
  assert.throws(()=>Tei.importTei('<!DOCTYPE TEI [<!ENTITY x SYSTEM "file:///etc/passwd">]><TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><p>&x;</p></body></text></TEI>'),/DTD|DOCTYPE/i);
  assert.throws(()=>Tei.importTei('<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><p>&nbsp;</p></body></text></TEI>'),/entité|entity/i);
  assert.throws(()=>Tei.importTei('<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><p>a</l></body></text></TEI>'),/ligne|balise/i);
  assert.throws(()=>Tei.importTei('<html><body><p>a</p></body></html>'),/TEI/);
  assert.throws(()=>Tei.importTei('<TEI xmlns="http://www.tei-c.org/ns/1.0">'+'<p>'.repeat(300)+'x'+'</p>'.repeat(300)+'</TEI>'),/profond|imbrication|depth/i);
});

test('a collation becomes a TEI edition with witness references',()=>{
  const col=sample(),E=C.apparatus(col);
  const w=Tei.fromCollation(col,E,{title:'Collation d’essai',author:'Attribution à préciser'});
  assert.deepEqual(w.witnesses.map(x=>x.id),['A','B','C']);
  const xml=Tei.exportTei(w);
  assert.match(xml,/<app><lem wit="#A #B">سلام<\/lem><rdg wit="#B">تحية<\/rdg><\/app>|<app><lem wit="#A">سلام<\/lem><rdg wit="#B">تحية<\/rdg><\/app>/);
  assert.match(xml,/passage ajouté|Passage ajouté/);
  assert.doesNotThrow(()=>Tei.importTei(xml));
});

const MANIFEST=n=>JSON.stringify({'@context':'http://iiif.io/api/presentation/3/context.json',id:'https://example.org/iiif/essai/manifest',type:'Manifest',label:{fr:['Manuscrit d’essai'],en:['Test manuscript']},
  items:Array.from({length:n},(_,i)=>({id:'https://example.org/iiif/essai/canvas/f'+(i+1),type:'Canvas',label:{none:['f. '+(i+1)+'r']},width:2000,height:3000,
    items:[{id:'https://example.org/p/'+i,type:'AnnotationPage',items:[{id:'https://example.org/a/'+i,type:'Annotation',motivation:'painting',body:{id:'https://example.org/img/'+i+'.jpg',type:'Image'},target:'https://example.org/iiif/essai/canvas/f'+(i+1)}]}]}))});

test('IIIF manifests: version 3 and 2, folios found by label, suffix or identifier',()=>{
  const m=Iiif.parse(MANIFEST(12));
  assert.equal(m.version,3);
  assert.equal(m.label,'Manuscrit d’essai');
  assert.equal(m.canvases.length,12);
  assert.equal(Iiif.folio(m,'f. 7r').id,'https://example.org/iiif/essai/canvas/f7');
  assert.equal(Iiif.folio(m,'7R')?.id,'https://example.org/iiif/essai/canvas/f7');
  assert.equal(Iiif.folio(m,'f12').label,'f. 12r');
  assert.equal(Iiif.folio(m,'f. 99r'),null);
  const v2=Iiif.parse(JSON.stringify({'@context':'http://iiif.io/api/presentation/2/context.json','@id':'https://example.org/v2/manifest','@type':'sc:Manifest',label:'Essai v2',
    sequences:[{canvases:[{'@id':'https://example.org/v2/c1',label:'1r',width:100,height:200,images:[{resource:{'@id':'https://example.org/v2/i1.jpg'}}]}]}]}));
  assert.equal(v2.version,2);
  assert.equal(v2.canvases[0].label,'1r');
});

test('IIIF reader refuses insecure, duplicated or foreign documents',()=>{
  assert.throws(()=>Iiif.parse(MANIFEST(2).replace('https://example.org/iiif/essai/manifest','http://example.org/m')),/HTTPS/);
  assert.throws(()=>Iiif.parse(MANIFEST(2).replaceAll('canvas/f2','canvas/f1')),/même identifiant/);
  assert.throws(()=>Iiif.parse('{"type":"Collection"}'),/manifeste/);
  assert.throws(()=>Iiif.parse('not json'),/JSON/);
});

test('IIIF annotations stay inside the page and round-trip without images',()=>{
  const m=Iiif.parse(MANIFEST(3));
  const c=m.canvases[1].id;
  const a=Iiif.annotation(m,{canvas:c,xywh:{x:100,y:200,w:800,h:300},text:'Titre rubriqué',passage:'v1'});
  assert.deepEqual(a.xywh,[100,200,800,300]);
  assert.throws(()=>Iiif.annotation(m,{canvas:c,xywh:{x:1900,y:0,w:200,h:10},text:'trop large'}),/dépasse/);
  assert.throws(()=>Iiif.annotation(m,{canvas:c,xywh:{x:0,y:0,w:0,h:10},text:'vide'}),/invalide/);
  assert.throws(()=>Iiif.annotation(m,{canvas:'https://example.org/autre',text:'x'}),/inconnue/);
  const page=Iiif.exportPage(m,[a]);
  const raw=JSON.stringify(page);
  assert.equal(raw.includes('.jpg'),false);
  assert.equal(page.items[0].target.selector.value,'xywh=100,200,800,300');
  const back=Iiif.importPage(m,raw);
  assert.deepEqual(back.map(x=>[x.canvas,x.xywh,x.text]),[[c,[100,200,800,300],'Titre rubriqué']]);
});

test('kit: file names match the Android allow-list and envelopes carry a SHA-256',async()=>{
  const java=/^TURATH-[A-Za-z0-9._-]{1,96}\.(json|xml|csv|tsv|txt|md|bib|ris|vtt|html)$/;
  for(const base of ['Collation d’essai','../../etc/passwd','قصيدة','a'.repeat(300),'','x..y']){
    const name=K.fileName(base,'xml');
    assert.match(name,java,name);
    assert.equal(name.includes('..'),false,name);
  }
  const env=await K.envelope('Essai','xml','<TEI/>');
  assert.equal(env.schema,'turath-atelier-file-1');
  assert.equal(env.mime,'application/xml');
  assert.equal(env.sha256,crypto.createHash('sha256').update('<TEI/>').digest('hex'));
  await assert.rejects(K.envelope('Essai','exe','x'),/non autorisé/);
  await assert.rejects(K.envelope('Essai','txt',''),/vide/);
  assert.throws(()=>K.text('x'.repeat(11),10,{label:'Titre'}),/dépasse/);
  assert.throws(()=>K.text('',10,{required:true,label:'Titre'}),/obligatoire/);
  assert.equal(K.csv([['a,b','c"d'],['é','']]),'"a,b","c""d"\né,\n');
  assert.equal(K.plural(0,'variante'),'0 variante');
  assert.equal(K.plural(2,'variante'),'2 variantes');
});

const Prov=require('./provenance-core.js');

test('uncertain dates keep their form: circa, interval, open, century, decade, Hijri',()=>{
  const d=s=>{const x=Prov.parseDate(s);return [x.lo,x.hi,x.kind,x.label]};
  assert.deepEqual(d('1907'),[1907,1907,'exact','1907']);
  assert.deepEqual(d('1907 ?'),[1907,1907,'uncertain','1907 ?']);
  assert.deepEqual(d('vers 1907'),[1897,1917,'circa','vers 1907']);
  assert.deepEqual(d('1900/1910'),[1900,1910,'interval','entre 1900 et 1910']);
  assert.deepEqual(d('1900-10'),[1900,1910,'interval','entre 1900 et 1910']);
  assert.deepEqual(d('avant 1900').slice(1),[1900,'before','avant 1900']);
  assert.equal(Prov.parseDate('après 1850').open,'hi');
  assert.deepEqual(d('XIXe siècle'),[1801,1900,'century','XIXe siècle']);
  assert.deepEqual(d('fin du XVIIIe siècle'),[1767,1800,'century','fin du XVIIIe siècle']);
  assert.deepEqual(d('années 1320'),[1320,1329,'decade','années 1320']);
  assert.deepEqual(d('12 mars 1907'),[1907,1907,'exact','12 mars 1907']);
  // 1 Muharram 1325 fell in February 1907 (tabular calendar).
  assert.deepEqual(d('1325 H'),[1907,1908,'hijri','1325 H (1907-1908)']);
  assert.deepEqual(d('١٣٢٥ هـ'),[1907,1908,'hijri','1325 H (1907-1908)']);
  assert.deepEqual(Prov.hijriSpan(1),[622,623]);
  assert.throws(()=>Prov.parseDate('1325 H (1950)'),/ne correspond pas/);
  assert.throws(()=>Prov.parseDate('1910/1900'),/inversé/);
  assert.throws(()=>Prov.parseDate('hier'),/non reconnue/);
  assert.equal(Prov.parseDate(''),null);
});

test('rights simulation lists copies to re-examine by date, territory and support',()=>{
  const a1={id:'r1',data:Prov.authorization({holder:'Ayant droit d’essai',supports:['texte','audio'],territories:'SN, ML',start:'2024-01-01',end:'2026-03-01',proof:'Lettre',copies:['b1','b2']})};
  const a2={id:'r2',data:Prov.authorization({holder:'Éditeur d’essai',supports:['traduction'],territories:'monde',start:'2020-01-01',proof:'Contrat',copies:['b2']})};
  const copies=[{id:'b1',title:'Œuvre A',supports:['texte']},{id:'b2',title:'Œuvre B',supports:['texte','traduction']},{id:'b3',title:'Œuvre C',supports:['texte']}];
  const at=(date,territory)=>Prov.review([a1,a2],copies,{date,territory}).map(x=>[x.copy.id,x.level,x.reasons.join(' / ')]);
  assert.deepEqual(at('2026-01-15','SN'),[['b3','reexaminer','aucune autorisation rattachée'],['b1','bientot','expire dans 45 jours'],['b2','bientot','expire dans 45 jours']]);
  assert.deepEqual(at('2026-06-01','SN'),[['b1','reexaminer','texte : expirée le 2026-03-01'],['b2','reexaminer','texte : expirée le 2026-03-01'],['b3','reexaminer','aucune autorisation rattachée']]);
  assert.deepEqual(at('2025-06-01','FR')[0],['b1','reexaminer','texte : territoire FR non couvert']);
  assert.deepEqual(at('2023-06-01','SN')[0],['b1','reexaminer','texte : commence le 2024-01-01']);
  assert.throws(()=>Prov.authorization({holder:'x',supports:['texte'],territories:'SEN',proof:'p'}),/Code pays/);
  assert.throws(()=>Prov.authorization({holder:'x',supports:['texte'],territories:'SN'}),/preuve/);
  assert.throws(()=>Prov.authorization({holder:'x',supports:['texte'],territories:'SN',proof:'p',start:'2025-01-01',end:'2024-01-01'}),/précède/);
});

test('contested attributions are juxtaposed and never upgraded to certainty',()=>{
  const op=(by,attribution,degree)=>Prov.opinion({by,attribution,degree,refs:[{text:'Catalogue d’essai',locator:'p. 1'}]});
  assert.equal(Prov.attributionState('Auteur X',[]).code,'non-examinee');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','probable')]).code,'incertaine');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','affirmee')]).code,'incertaine');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','affirmee'),op('B','Auteur X','affirmee')]).code,'concordante');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','affirmee'),op('A','Auteur X','affirmee')]).code,'incertaine');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','probable'),op('B','Auteur Y','possible')]).code,'contestee');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur X','rejetee')]).code,'contestee');
  assert.equal(Prov.attributionState('Auteur X',[op('A','Auteur Y','affirmee'),op('B','Auteur Y','affirmee')]).code,'contestee');
  assert.throws(()=>Prov.opinion({by:'A',attribution:'X',degree:'probable',refs:[]}),/référence/);
  assert.throws(()=>Prov.opinion({by:'',attribution:'X',degree:'probable',refs:[{text:'t'}]}),/signé/);
  const o=op('A','Auteur X','probable');
  assert.notEqual(Prov.canonical(o),Prov.canonical({...o,degree:'affirmee'}));
});

test('provenance chain orders events and flags missing references, gaps and contradictions',()=>{
  const ch=Prov.chain([
    {id:'e1',type:'copie',when:'1325 H',agent:'Copiste d’essai',ref:'Colophon',evidence:'vu'},
    {id:'e2',type:'possession',when:'vers 1950',agent:'Famille d’essai',ref:'',evidence:'temoignage'},
    {id:'e3',type:'don',when:'2019',agent:'Bibliothèque d’essai',ref:'Registre',evidence:'registre'},
    {id:'e4',type:'numerisation',when:'2021-05-02',agent:'',ref:'Lot 7'},
    {id:'e5',type:'possession',when:'1850',agent:'Avant la copie',ref:'Note'},
    {id:'e6',type:'possession',when:'',agent:'Sans date',ref:'Note'}]);
  assert.deepEqual(ch.events.map(e=>e.id),['e5','e1','e2','e3','e4','e6']);
  const msgs=ch.warnings.map(w=>w.msg).join('\n');
  assert.match(msgs,/daté avant la copie/);
  assert.match(msgs,/Possession attestée sans référence/);
  assert.match(msgs,/Numérisation sans opérateur/);
  assert.match(msgs,/sans date/);
  assert.deepEqual(ch.holders.slice(1).map(h=>h.agent),['Copiste d’essai','Famille d’essai','Bibliothèque d’essai']);
});

test('names: Latin and Arabic spellings meet, homonyms stay separate, verification needs proof',()=>{
  assert.equal(Prov.skeleton('Moussa Diop'),Prov.skeleton('موسى جوب'));
  assert.equal(Prov.skeleton('Amadou Bamba'),Prov.skeleton('أحمد بامبا'));
  assert.equal(Prov.skeleton('Assane'),Prov.skeleton('حسن'));
  assert.equal(Prov.nameKey('Serigne Moussa Diop'),'moussa diop');
  const people=[{id:'p1',data:Prov.person({name:'Moussa Diop',variants:[{form:'موسى جوب'}],dates:'1853-1927'})},{id:'p2',data:Prov.person({name:'Moussa Diop',dates:'XXe siècle',distinct:'Copiste homonyme'})},{id:'p3',data:Prov.person({name:'Awa Ndiaye'})}];
  const hits=Prov.nameMatches('Cheikh Moussa Diop',people);
  assert.deepEqual(hits.map(h=>h.person.id),['p1','p2']);
  assert.deepEqual(Prov.nameMatches('موسى جوب',people).map(h=>h.person.id).sort(),['p1','p2']);
  assert.deepEqual(Prov.homonyms(people).map(g=>g.ids.sort()),[['p1','p2']]);
  assert.throws(()=>Prov.person({name:'X',status:'verifiee'}),/référence/);
});

test('places: sensitive places are generalised before any export',()=>{
  const p=Prov.place({name:'Village d’essai',country:'Sénégal',region:'Région d’essai',lat:14.7,lon:-17.4,sensitive:true,mask:'country'});
  const v=Prov.publicPlace(p);
  assert.deepEqual([v.name,v.region,v.country,v.lat,v.lon,v.masked],['Lieu masqué','','Sénégal',null,null,true]);
  assert.equal(Prov.publicPlace({...p,mask:'hidden'}).country,'');
  assert.equal(Prov.publicPlace({...p,sensitive:false}).name,'Village d’essai');
  assert.throws(()=>Prov.place({name:'X',lat:91,lon:0}),/invalides/);
  assert.throws(()=>Prov.place({name:'X',lat:10}),/latitude et la longitude/);
  const proj=Prov.project([{lat:14.7,lon:-17.4},{lat:16,lon:-16.5},{lat:12.5,lon:-12.2}],{w:600,h:300});
  assert.ok(proj.items.every(i=>i.x>0&&i.x<600&&i.y>0&&i.y<300));
  assert.ok(proj.grid.length>2);
});

test('donations: receipt lists pieces, consents and withdrawals',()=>{
  let d=Prov.donation({donor:'Déposant d’essai',receiver:'Fonds d’essai',date:'2026-12-20',uses:['consultation','numerisation','inconnu'],
    items:[{label:'Cahier',type:'manuscrit',qty:1},{label:'Cassette',type:'audio',qty:2,file:{name:'c.wav',size:4,sha256:'a'.repeat(64)}}]});
  d.number='DON-20261220-0001';
  const t=Prov.receiptText(d);
  assert.match(t,/\[x\] Numérisation/);
  assert.match(t,/\[ \] Diffusion publique/);
  assert.match(t,/SHA-256 a{64}/);
  assert.match(t,/PROCÉDURE DE RETRAIT/);
  assert.deepEqual(d.uses,['consultation','numerisation']);
  d=Prov.withdraw(d,{date:'2026-12-21',scope:['2'],reason:'Demande écrite',who:'Gestionnaire'});
  assert.equal(d.status,'partiel');
  d=Prov.withdraw(d,{date:'2026-12-22',scope:'tout',reason:'Demande écrite',who:'Gestionnaire'});
  assert.equal(d.status,'retire');
  assert.match(Prov.receiptText(d),/RETRAITS CONSIGNÉS/);
  assert.throws(()=>Prov.withdraw(d,{date:'2026-12-22',scope:'tout',reason:'',who:'x'}),/motif/);
  assert.throws(()=>Prov.donation({donor:'x',receiver:'y',items:[]}),/au moins une pièce/);
});

test('timeline layout separates overlapping items into rows',()=>{
  const L=Prov.layout([{label:'A',date:Prov.parseDate('XIXe siècle')},{label:'B',date:Prov.parseDate('1850')},{label:'C',date:Prov.parseDate('vers 1950')}],{width:800});
  const rows=Object.fromEntries(L.bars.map(b=>[b.label,b.row]));
  assert.notEqual(rows.A,rows.B);
  assert.ok(L.ticks.length>=4);
  assert.ok(L.bars.every(b=>b.x1>b.x0));
});

/* ---------- Preservation ---------- */
const Pz=require('./preserve-core.js');
const bytesOf=n=>{const u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=(i*31+7)&255;return u};

test('faithful encoding keeps dates, binaries, maps, undefined and long texts',async()=>{
  const m=Pz.memory();
  const buf=bytesOf(1000).buffer;
  const value={d:new Date(Date.UTC(2024,0,2)),ab:buf,again:buf,f:new Float32Array([1.5,-2]),u:undefined,n:NaN,z:-0,big:12345678901234567890n,
    map:new Map([['a',1],[2,{b:true}]]),set:new Set(['x','y']),long:'ن'.repeat(Pz.LONG+5),tag:{$t:'pas un type'},blob:new Blob(['texte d’essai'],{type:'text/plain'}),
    list:[1,'deux',null,{trois:3}]};
  Object.defineProperty(value,'__proto__',{value:{p:1},enumerable:true,writable:true,configurable:true});
  const encoded=await Pz.encode(value,m.sink);
  const back=Pz.decode(JSON.parse(JSON.stringify(encoded)),m.part);
  assert.equal(back.d.getTime(),value.d.getTime());
  assert.deepEqual(new Uint8Array(back.ab),new Uint8Array(buf));
  assert.deepEqual([...back.f],[1.5,-2]);
  assert.ok('u' in back&&back.u===undefined);
  assert.ok(Number.isNaN(back.n)&&Object.is(back.z,-0)&&back.big===value.big);
  assert.deepEqual([...back.map],[['a',1],[2,{b:true}]]);
  assert.deepEqual([...back.set],['x','y']);
  assert.equal(back.long,value.long);
  assert.deepEqual(back.tag,{$t:'pas un type'});
  assert.equal(await back.blob.text(),'texte d’essai');
  assert.deepEqual(back.list,value.list);
  assert.equal(Object.getPrototypeOf(back),Object.prototype,'a "__proto__" key must never change the prototype');
  assert.deepEqual(back.__proto__,{p:1});
  // Same bytes are kept once; the encoded form names parts by content, so two devices agree on it.
  assert.equal([...m.parts.values()].filter(p=>p.kind==='binaire').length,2);
  assert.equal(await Pz.rowHash('k',encoded),await Pz.rowHash('k',await Pz.encode(value,Pz.memory().sink)));
  await assert.rejects(()=>Pz.encode({f(){}}.f,m.sink),/non sauvegardable/);
});

async function smallBackup(key=null,kdf=null){
  const set='essai-'+crypto.randomUUID().slice(0,8);
  const v=Pz.volumes({set,key,budget:200*1024,chunk:48*1024});
  const rows=[];
  for(let i=0;i<300;i++){const value=await Pz.encode({id:i,titre:'Fiche d’essai '+i,corps:'texte '.repeat(60)},v.part);rows.push([i,value]);await v.row('base-essai','fiches',null,value)}
  const big=await Pz.encode({fichier:bytesOf(400*1024).buffer},v.part);
  await v.row('base-essai','fichiers','f1',big);
  const out=await v.finish();
  const texts=await Promise.all(out.volumes.map(x=>x.blob.text()));
  const manifest={inventory:[{db:'base-essai',store:'fiches',count:300,digest:'x'}]};
  const sum=await Pz.summary({set,volumes:out.volumes,manifest,key,kdf});
  return {set,out,texts,sum,rows};
}

test('backup volumes stay bounded, are matched by fingerprint and detect any loss',async()=>{
  const {out,texts,sum}=await smallBackup();
  assert.ok(out.volumes.length>=4,'several volumes expected');
  for(const t of texts)assert.ok(Pz.utf8len(t)<=200*1024+1024,'volume over budget: '+Pz.utf8len(t));
  const s=Pz.readSummary(sum);
  const {manifest,key}=await Pz.manifestOf(s);
  assert.equal(manifest.inventory[0].count,300);
  const shuffled=[...texts].reverse();
  const got=await Pz.openVolumes(s,shuffled,key);
  assert.equal(got.rows.length,301);
  const file=got.rows.find(r=>r[2]==='f1');
  const back=Pz.decode(file[3],got.part);
  assert.deepEqual(new Uint8Array(back.fichier),bytesOf(400*1024));
  await assert.rejects(()=>Pz.openVolumes(s,texts.slice(1),key),/Volume manquant : 1/);
  const altered=texts.map((t,i)=>i===2?t.slice(0,120)+(t[120]==='7'?'8':'7')+t.slice(121):t);
  await assert.rejects(()=>Pz.openVolumes(s,altered,key),/manquant : 3\. 1 fichier/);
  assert.throws(()=>Pz.readSummary('{"schema":"autre"}'),/pas un sommaire/);
});

test('sealed backups need the passphrase and bind each volume to its place',async()=>{
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await Pz.deriveKey('quatre mots pour un essai',salt,10000);
  const {texts,sum}=await smallBackup(key,{iterations:10000,salt:Pz.b64(salt)});
  assert.ok(!texts[0].includes('Fiche d’essai'),'sealed volume must not show its content');
  const s=Pz.readSummary(sum);
  assert.ok(!JSON.stringify(s).includes('inventory'));
  await assert.rejects(()=>Pz.manifestOf(s),/phrase de passe/);
  await assert.rejects(()=>Pz.manifestOf(s,'mauvaise phrase de passe'),/incorrecte/);
  const open=await Pz.manifestOf(s,'quatre mots pour un essai');
  assert.equal(open.manifest.inventory[0].count,300);
  const got=await Pz.openVolumes(s,texts,open.key);
  assert.equal(got.rows.length,301);
  // A volume relabelled with another index fails authentication.
  const v1=JSON.parse(texts[0]),v2=JSON.parse(texts[1]);
  const swapped={...v1,index:2};
  const s2={...s,volumes:s.volumes.map(v=>v.index===2?{...v,sha256:require('node:crypto').createHash('sha256').update(JSON.stringify(swapped)).digest('hex')}:v)};
  await assert.rejects(()=>Pz.openVolumes(s2,[texts[0],JSON.stringify(swapped),...texts.slice(2)],open.key),/incorrecte ou données altérées/);
  assert.ok(v2.sealed==='AES-256-GCM');
});

test('inventories and restore plans never overwrite silently',()=>{
  const cmp=Pz.compareInventories([{db:'a',store:'s',count:2,digest:'x'},{db:'a',store:'t',count:1,digest:'y'}],[{db:'a',store:'s',count:2,digest:'x'},{db:'a',store:'u',count:1,digest:'z'}]);
  assert.deepEqual(cmp.map(c=>c.store+':'+c.state),['s:identique','t:absent de cet appareil','u:absent de la sauvegarde']);
  const p=Pz.plan([{id:'1',hash:'a'},{id:'2',hash:'b'},{id:'3',hash:'c'}],[{id:'1',hash:'a'},{id:'2',hash:'B'},{id:'4',hash:'d'}]);
  assert.deepEqual([p.add.map(r=>r.id),p.same,p.conflict.map(r=>r.id),p.localOnly],[['3'],1,['2'],1]);
  assert.deepEqual(Pz.keyOf({kind:'k',id:'i',a:{b:2}},['kind','id']),['k','i']);
  assert.equal(Pz.keyOf({a:{b:2}},'a.b'),2);
});

test('sealed bundles round-trip exactly and refuse a wrong key',async()=>{
  const m=Pz.memory();
  const rows=[['books','id1',await Pz.encode({id:'id1',titre:'Essai'},m.sink)],['originals','id1',await Pz.encode({bytes:bytesOf(5000).buffer},m.sink)]];
  const k1=await Pz.deriveKey('une phrase de passe assez longue',new Uint8Array(16),10000);
  const k2=await Pz.deriveKey('une autre phrase de passe longue',new Uint8Array(16),10000);
  const box=await Pz.sealBundle(k1,'id1',rows,m.parts);
  assert.ok(!box.data.includes('Essai'));
  const back=await Pz.openBundle(k1,'id1',box);
  assert.deepEqual(new Uint8Array(Pz.decode(back.rows[1][2],back.part).bytes),bytesOf(5000));
  await assert.rejects(()=>Pz.openBundle(k2,'id1',box),/incorrecte/);
  await assert.rejects(()=>Pz.openBundle(k1,'id2',box),/incorrecte/);
  assert.equal(Pz.strength('court').ok,false);
  assert.equal(Pz.strength('aaaaaaaaaaaaaaaaaaaaaaa').ok,false);
  assert.equal(Pz.strength('cheval agrafe lune tisane').ok,true);
  assert.equal(Pz.strength('Kx9!vT2#qL7p').ok,true);
});

test('signed packages identify their issuer and reject any alteration',async()=>{
  const me=await Pz.identity('Émetteur d’essai','phrase de passe de l’émetteur',10000);
  assert.match(me.fingerprint,/^([0-9A-F]{4} ){7}[0-9A-F]{4}$/);
  assert.ok(!JSON.stringify(me).includes('"d"'),'no clear private key');
  await assert.rejects(()=>Pz.unlock(me,'mauvaise phrase'),/incorrecte/);
  const priv=await Pz.unlock(me,'phrase de passe de l’émetteur');
  const items=[{id:'item-0001-essai',meta:{title:'Texte d’essai',author:'Auteur d’essai'},mode:'line',text:'ligne un\nligne deux'}];
  const file=await Pz.makePackage(me,priv,{title:'Collection d’essai',seq:3,items,withdrawals:[{id:'item-0000-essai',reason:'Erreur de transcription signalée'}]});
  const trusted=[{fingerprint:me.fingerprint,status:'confiance'}];
  const ok=await Pz.checkPackage(file,trusted);
  assert.equal(ok.valid,true);assert.equal(ok.trusted,true);assert.equal(ok.status,'confiance');
  const unknown=await Pz.checkPackage(file,[]);
  assert.equal(unknown.valid,true);assert.equal(unknown.trusted,false);assert.equal(unknown.status,'inconnu');
  const revoked=await Pz.checkPackage(file,[{fingerprint:me.fingerprint,status:'revoque'}]);
  assert.equal(revoked.trusted,false);assert.equal(revoked.status,'revoque');
  const tampered=file.replace('ligne deux','ligne modifiée');
  const bad=await Pz.checkPackage(tampered,trusted);
  assert.equal(bad.valid,false);assert.match(bad.reason,/Signature invalide/);
  // An impostor with the same name has another fingerprint.
  const other=await Pz.identity('Émetteur d’essai','autre phrase de passe longue',10000);
  const fake=await Pz.makePackage(other,await Pz.unlock(other,'autre phrase de passe longue'),{title:'Copie',seq:4,items});
  const f=await Pz.checkPackage(fake,trusted);
  assert.equal(f.valid,true);assert.equal(f.trusted,false);assert.notEqual(f.fingerprint,me.fingerprint);
  // Cards carry the public key only, and their fingerprint is checked.
  const c=await Pz.readCard(JSON.parse(JSON.stringify(Pz.card(me))));
  assert.equal(c.fingerprint,me.fingerprint);
  await assert.rejects(()=>Pz.readCard({...Pz.card(me),fingerprint:other.fingerprint}),/incohérente/);
});

test('withdrawals reconcile and an older package cannot bring a withdrawn work back',()=>{
  const reg={lastSeq:5,items:{a:{sha256:'1',bookId:'b1'},b:{sha256:'2',bookId:'b2'},c:{sha256:'3',bookId:'b3',withdrawn:true}}};
  const p={seq:6,items:[{id:'a',sha256:'1'},{id:'b',sha256:'9'},{id:'d',sha256:'4'}],withdrawals:[{id:'a',reason:'r'},{id:'z',reason:'inconnu'}]};
  const r=Pz.reconcile(p,reg);
  assert.deepEqual([r.add.map(x=>x.id),r.update.map(x=>x.item.id),r.same.length,r.withdraw.map(x=>x.id),r.stale],[['d'],['b'],0,['a'],false]);
  const old=Pz.reconcile({seq:4,items:[{id:'c',sha256:'3'}],withdrawals:[]},reg);
  assert.equal(old.stale,true);assert.deepEqual(old.blocked.map(x=>x.id),['c']);
  const again=Pz.reconcile({seq:7,items:[{id:'c',sha256:'3'}],withdrawals:[]},reg);
  assert.deepEqual(again.update.map(x=>x.item.id),['c'],'a newer package may publish it again');
});

test('three-way merge keeps both variants of a real conflict',()=>{
  const base={titre:'Essai',notes:'a',lieux:[{id:1,nom:'Un'},{id:2,nom:'Deux'}],compte:1};
  const mine={titre:'Essai révisé',notes:'a',lieux:[{id:1,nom:'Un'},{id:2,nom:'Deux bis'},{id:3,nom:'Trois'}],compte:2};
  const theirs={titre:'Essai',notes:'b',lieux:[{id:1,nom:'Un'},{id:4,nom:'Quatre'}],compte:3};
  const m=Pz.merge(base,mine,theirs);
  assert.equal(m.value.titre,'Essai révisé');
  assert.equal(m.value.notes,'b');
  assert.deepEqual(m.value.lieux.map(l=>l.id),[1,2,3,4]);
  assert.deepEqual(m.conflicts.map(c=>c.path).sort(),['compte','lieux[2]']);
  const del=m.conflicts.find(c=>c.path==='lieux[2]');
  assert.equal(del.deleted,'theirs');
  const cc=m.conflicts.find(c=>c.path==='compte');
  assert.deepEqual([cc.base,cc.mine,cc.theirs],[1,2,3]);
  assert.equal(Pz.setAt(m.value,cc.at,cc.theirs).compte,3);
  assert.deepEqual(Pz.setAt(m.value,del.at,undefined).lieux.map(l=>l.id),[1,3,4]);
  // Without a common ancestor nothing present on one side is dropped.
  const n=Pz.merge(undefined,{a:1,b:2},{a:1,c:3});
  assert.deepEqual([n.value,n.conflicts.length],[{a:1,b:2,c:3},0]);
  assert.equal(Pz.merge(undefined,{a:1},{a:2}).conflicts.length,1);
});

test('synchronisation plans classify records by version vector',()=>{
  assert.equal(Pz.vvCompare({a:1},{a:2}),'before');
  assert.equal(Pz.vvCompare({a:2,b:1},{a:1,b:1}),'after');
  assert.equal(Pz.vvCompare({a:2},{b:1}),'concurrent');
  assert.deepEqual(Pz.vvMax({a:2,b:1},{b:3,c:1}),{a:2,b:3,c:1});
  const local=[{kind:'x',id:'1',vv:{dA:1},data:{v:1}},{kind:'x',id:'2',vv:{dA:2},data:{v:2}},{kind:'x',id:'3',vv:{dA:1},data:{t:'a',n:1}},{kind:'x',id:'4',vv:{dA:3},data:{v:4}},{kind:'x',id:'6',vv:{dA:1},data:{v:6}}];
  const inc={records:[{kind:'x',id:'1',vv:{dA:1,dB:1},data:{v:10}},{kind:'x',id:'2',vv:{dA:1},data:{v:1}},{kind:'x',id:'3',vv:{dA:1,dB:1},data:{t:'a',n:2}},{kind:'x',id:'5',vv:{dB:1},data:{}},{kind:'x',id:'6',vv:{dA:1},data:{v:6}}]};
  local[2].vv={dA:2};local[2].data={t:'b',n:1};
  const bases=new Map([['x\u00003',{vv:{dA:1},data:{t:'a',n:1}}]]);
  const plan=Pz.syncPlan(inc,local,bases);
  assert.deepEqual(plan.map(p=>p.state),['avance','en-retard','conflit','nouveau','identique']);
  const c=plan[2];
  assert.equal(c.withBase,true);
  assert.deepEqual([c.merged,c.conflicts.length],[{t:'b',n:2},0]);
  const f=Pz.syncFile('d0123456789ab',[{kind:'x',id:'1',vv:{},data:{}},{kind:'identite',id:'k',vv:{},data:{}},{kind:'blob',id:'b',vv:{},data:{}}]);
  assert.equal(f.count,1,'private keys and internal records never travel');
  const named=Pz.readSync(Pz.syncFile('d0123456789ab',[{kind:'x',id:'1',vv:{},data:{}}],null,'  Tablette   du bureau  ').text);
  assert.equal(named.label,'Tablette du bureau','the device name is trimmed and travels with the records');
  assert.equal(Pz.readSync(f.text).label,'','an unnamed device stays unnamed');
  assert.throws(()=>Pz.readSync(JSON.stringify({schema:'turath-sync-1',device:'d0123456789ab',records:[{kind:'identite',id:'k',vv:{},data:{}}]})),/invalide/);
});

test('schedules and synthetic capacity catalogue are deterministic',()=>{
  assert.deepEqual(Pz.due({every:7,last:0},7*86400000),{due:true,next:7*86400000});
  assert.equal(Pz.due({every:30,last:Date.now()}).due,false);
  const a=Pz.synth(1000,3),b=Pz.synth(1000,3);
  assert.deepEqual(a[999],b[999]);
  assert.match(a[5].title,/^Œuvre d’essai 000005 /);
  const s=Pz.stats([5,1,3,2,4]);
  assert.deepEqual([s.n,s.p50,s.max,s.mean],[5,3,5,3]);
});

// ---- Oral archives ----
const Or=require('./oral-core.js');
// Synthetic PCM: a 440 Hz tone with quiet gaps at known places. No speech, no content.
function wav({seconds=180,rate=8000,gaps=[[58,62],[118,122]],channels=1}={}){
  const n=seconds*rate,data=Buffer.alloc(n*2*channels);
  for(let i=0;i<n;i++){
    const t=i/rate,quiet=gaps.some(([a,b])=>t>=a&&t<b);
    const v=quiet?Math.sin(2*Math.PI*50*t)*0.002:Math.sin(2*Math.PI*440*t)*0.4*(0.6+0.4*Math.sin(2*Math.PI*0.5*t));
    for(let c=0;c<channels;c++)data.writeInt16LE(Math.round(v*32767),(i*channels+c)*2);
  }
  const h=Buffer.alloc(44);
  h.write('RIFF',0);h.writeUInt32LE(36+data.length,4);h.write('WAVE',8);h.write('fmt ',12);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(channels,22);
  h.writeUInt32LE(rate,24);h.writeUInt32LE(rate*2*channels,28);h.writeUInt16LE(2*channels,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40);
  return new Uint8Array(Buffer.concat([h,data]));
}

test('time notation reads and writes the forms people type',()=>{
  assert.equal(Or.clock(3723.5,{ms:true}),'1:02:03.500');
  assert.equal(Or.clock(65),'1:05');
  assert.deepEqual(['1:02:03,5','62:03','75','0:07.25','1:99','abc',''].map(Or.parseTime),[3723.5,3723,75,7.25,null,null,null]);
  assert.equal(Or.vttTime(3723.5),'01:02:03.500');
});

test('consent history decides listening and sharing, and a withdrawal needs a reason',()=>{
  const p=Or.person({name:'Participant d’essai A',alias:'Voix 1',roles:['enseignant'],languages:['wo','fr']});
  assert.equal(Or.consentOf(p).status,'attente');
  assert.ok(Or.allows(p,'ecoute'),'pending consent still lets the archivist work');
  assert.ok(!Or.allows(p,'communaute'));
  assert.throws(()=>Or.consentEntry({status:'accorde',scopes:[],form:'ecrit'}),/usage/);
  assert.throws(()=>Or.consentEntry({status:'accorde',scopes:['ecoute']}),/recueilli/);
  p.consents.push(Or.consentEntry({status:'accorde',scopes:['ecoute','communaute','autre'],form:'ecrit'},{now:new Date('2026-01-01')}));
  assert.deepEqual(Or.consentOf(p).scopes,['ecoute','communaute']);
  assert.ok(Or.allows(p,'communaute')&&!Or.allows(p,'publication'));
  assert.throws(()=>Or.consentEntry({status:'retire',form:'oral'}),/motif/);
  p.consents.push(Or.consentEntry({status:'retire',form:'oral',reason:'Demande de la personne'}));
  assert.ok(!Or.allows(p,'ecoute'));
  assert.equal(p.consents.length,2,'history is kept');
  assert.equal(Or.displayName(p,'communaute'),'Voix 1');
  assert.equal(Or.displayName({name:'Nom civil'},'publication',3),'Intervenant 3');
});

test('segments, overlaps, masks and exports respect each person',()=>{
  const ok={name:'Participant A',alias:'Voix A',consents:[{status:'accorde',scopes:['ecoute','communaute']}]};
  const gone={name:'Participant B',consents:[{status:'retire',scopes:[]}]};
  const wait={name:'Participant C',consents:[]};
  const people=new Map([['a',ok],['b',gone],['c',wait]]);
  const segs=[
    Or.segment({id:'1',start:'0:05',end:'0:20',speaker:'a',lang:'wo',text:'Phrase d’essai <un>'},180),
    Or.segment({id:'2',start:'0:18',end:'0:30',speaker:'b',lang:'fr',text:'Texte retiré'},180),
    Or.segment({id:'3',start:'0:30',end:'0:40',speaker:'c',lang:'ar',text:'Texte en attente'},180),
    Or.segment({id:'4',start:'0:35',end:'0:45',speaker:'c',lang:'ar',text:'Recouvrement'},180),
  ];
  assert.throws(()=>Or.segment({start:'0:10',end:'0:05'},180),/suivre/);
  assert.throws(()=>Or.segment({start:'2:59',end:'3:20'},180),/dépasse/);
  const ov=Or.overlaps(segs);
  assert.deepEqual(ov.map(o=>[o.a,o.b,o.same]),[['1','2',false],['3','4',true]]);
  assert.deepEqual(Or.masks(segs,people),[{start:18,end:30}]);
  assert.equal(Or.skip(20,Or.masks(segs,people)),30);
  assert.equal(Or.skip(31,Or.masks(segs,people)),null);
  assert.deepEqual(Or.visible(segs,people,'ecoute').map(s=>s.id),['1','3','4']);
  assert.deepEqual(Or.visible(segs,people,'communaute').map(s=>s.id),['1']);
  const vtt=Or.exportVtt({title:'Leçon d’essai'},segs,people,'communaute');
  assert.match(vtt,/^WEBVTT/);
  assert.match(vtt,/<v Voix A><lang wo>Phrase d’essai &lt;un&gt;<\/lang><\/v>/);
  assert.ok(!vtt.includes('Texte retiré')&&!vtt.includes('Texte en attente')&&!vtt.includes('Participant'),'no withdrawn or pending text and no civil name in a shared file');
  const md=Or.exportMarkdown({title:'Leçon',duration:180},segs,people,'ecoute',[{id:'x',start:0,title:'Ouverture'},{id:'y',start:32,title:'Suite'}]);
  assert.match(md,/## Ouverture \(0:00\)[\s\S]*Participant A[\s\S]*## Suite \(0:32\)[\s\S]*Recouvrement/);
  assert.ok(!md.includes('Texte retiré'));
  const cov=Or.coverage(segs,people);
  assert.deepEqual(cov.languages.map(l=>[l.lang,l.seconds]),[['wo',15],['ar',15],['fr',12]]);
  assert.equal(cov.covered,40);
});

test('chapters partition the recording and snap to pauses',()=>{
  const list=Or.proposeChapters(3600,600,[{at:610,length:2},{at:1150,length:1},{at:1330,length:3}]);
  assert.deepEqual(list.map(c=>[c.start,c.source]),[[0,'debut'],[610,'pause'],[1150,'pause'],[1800,'duree'],[2400,'duree'],[3000,'duree']]);
  assert.throws(()=>Or.proposeChapters(0,600),/Durée/);
  const ch=[{id:'a',start:0},{id:'b',start:600}];
  assert.equal(Or.splitAt(ch,300,1200),300);
  assert.throws(()=>Or.splitAt(ch,602,1200),/limite/);
  assert.equal(Or.moveStart(ch,'b',650,1200),650);
  assert.throws(()=>Or.moveStart(ch,'a',10,1200),/premier/);
  assert.deepEqual(Or.chapterRanges(ch,1200).map(c=>[c.start,c.end]),[[0,600],[600,1200]]);
  assert.match(Or.exportChaptersVtt({title:'Séance',duration:1200},[{id:'a',start:0,title:'Début'},{id:'b',start:600}]),/00:10:00\.000 --> 00:20:00\.000\nChapitre 2/);
});

test('WAV files are read slice by slice and their pauses found',()=>{
  const bytes=wav();
  const info=Or.wavInfo(bytes.subarray(0,4096));
  assert.deepEqual([info.format,info.channels,info.rate,info.bits,info.offset,Math.round(info.duration)],[1,1,8000,16,44,180]);
  assert.equal(Or.wavInfo(new Uint8Array(64)),null);
  const frames=800,win=frames*info.align,levels=[];
  for(let at=0;at<info.bytes;at+=win*37)levels.push(...Or.rms(bytes.subarray(info.offset+at,info.offset+Math.min(info.bytes,at+win*37)),info,frames,2));
  assert.equal(levels.length,1800);
  const found=Or.pauses(levels,0.1);
  assert.deepEqual(found.map(p=>Math.round(p.at)),[60,120]);
  assert.ok(found.every(p=>p.length>=3.5));
  const stereo=wav({seconds:4,gaps:[],channels:2});
  assert.equal(Or.wavInfo(stereo).channels,2);
  assert.ok(Or.rms(stereo.subarray(44),Or.wavInfo(stereo),8000).every(x=>x>0.1));
  assert.deepEqual(Or.pauses(new Array(50).fill(0.3),0.1),[],'a steady signal has no pause');
});

test('treatments are versions with undo and redo; blind tests are scored honestly',()=>{
  assert.equal(Or.describe({}),'Aucun traitement');
  assert.equal(Or.describe({highpass:'80',hum:'50',harmonics:'3',lowpass:'6000',gain:'3'}),'Passe-haut 80 Hz · réjection 50 Hz et 2 harmoniques · passe-bas 6 kHz · gain +3 dB');
  assert.deepEqual(Or.treatment({highpass:'75',compress:'énorme'}),Or.NEUTRAL,'values outside the allowed lists are ignored');
  assert.throws(()=>Or.pushVersion(null,{}),/rien/);
  let h=Or.pushVersion(null,{highpass:80});
  h=Or.pushVersion(h,{highpass:80,hum:50});
  assert.throws(()=>Or.pushVersion(h,{highpass:80,hum:50}),/déjà/);
  assert.equal(h.current,2);
  h=Or.undo(h);assert.deepEqual([h.current,h.versions.length,Or.active(h).hum],[1,2,0]);
  h=Or.undo(Or.undo(h));assert.equal(h.current,0);assert.deepEqual(Or.active(h),Or.NEUTRAL);
  h=Or.redo(h);assert.equal(Or.active(h).highpass,80);
  assert.equal(Or.chance(8,8),1/256);
  assert.ok(Math.abs(Or.chance(7,8)-9/256)<1e-12);
  assert.equal(Or.chance(0,8),1);
  assert.match(Or.verdict(8,8).text,/perçue/);
  assert.match(Or.verdict(5,8).text,/Pas de différence/);
  assert.match(Or.verdict(3,4).text,/Trop peu/);
  const order=Or.abxOrder(1000,(()=>{let s=7;return ()=>(s=(s*48271)%2147483647)/2147483647})());
  const a=order.filter(x=>x==='A').length;
  assert.ok(a>430&&a<570,'both answers are drawn');
});

test('field inventory states consents, restrictions and equipment',()=>{
  assert.equal(Or.nextCode(['T-2026-001','T-2026-002'],2026),'T-2026-003');
  assert.throws(()=>Or.fieldItem({title:'',code:'T-1'}),/titre/);
  assert.throws(()=>Or.fieldItem({title:'Essai',code:'T 1'}),/Cote/);
  const item=Or.fieldItem({title:'Collecte d’essai',code:'T-2026-001',date:'2026-02-01',languages:['wo','xx'],participants:['a','b'],embargo:'2099-01-01',community:true});
  assert.deepEqual(item.languages,['wo']);
  const people=new Map([['a',{consents:[{status:'accorde',scopes:['ecoute']}]}],['b',{consents:[]}]]);
  const s=Or.fieldStatus(item,people,new Date('2026-03-01'));
  assert.deepEqual([s.consent,s.missing,s.restricted,s.embargo],['incomplet',1,true,'2099-01-01']);
  people.set('b',{consents:[{status:'retire'}]});
  assert.equal(Or.fieldStatus(item,people).consent,'retrait');
  assert.equal(Or.fieldStatus({...item,participants:[]},people).consent,'aucun');
  assert.throws(()=>Or.loan({item:'Enregistreur',owner:'Association',due:'demain'}),/AAAA/);
  const l=Or.loan({item:'Enregistreur',owner:'Association d’essai',due:'2026-03-03'});
  assert.deepEqual(['2026-02-01','2026-03-02','2026-03-10'].map(d=>Or.loanState(l,new Date(d+'T12:00:00Z'))),['en-cours','bientot','en-retard']);
  assert.equal(Or.loanState({...l,returned:'2026-03-04'},new Date('2026-04-01')),'rendu');
});
