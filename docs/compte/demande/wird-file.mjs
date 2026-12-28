// Reads the file an administrator attaches to publish a wird, and turns it into a TURÂTH carnet.
// Two inputs are accepted: a carnet exported by TURÂTH (turath-wird-1), or the plain text format
// described in docs/WIRDS-FORMAT.md. The reader app checks the carnet again when it receives it.

const RHYTHMS={pair:'Matin et soir',once:'Une séance',friday:'Le vendredi',combined:'En complément · Zuhr, Maghrib, Icha',midday:'Après Zuhr'};
const WORDS=[[/^(pair|matin et soir|matin\s*\/\s*soir)$/,'pair'],[/^(once|une s[ée]ance|quotidien|chaque jour)$/,'once'],[/^(friday|vendredi|le vendredi)$/,'friday'],
 [/^(combined|en compl[ée]ment|zuhr,? maghrib,? (et )?icha)$/,'combined'],[/^(midday|apr[èe]s zuhr|midi)$/,'midday']];
const LIMIT={voie:80,title:120,summary:400,group:110,source:400,about:1250,time:850,info:1800,name:100,text:4400,note:850,warn:620};
const BAD=/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;

const fail=why=>{throw new Error(why)};
function text(v,max,label,empty=true){
 const s=String(v??'').trim();
 if(!empty&&!s)fail(label+' manquant.');
 if(s.length>max)fail(label+' : '+max+' caractères au plus.');
 if(BAD.test(s))fail(label+' : caractère de contrôle ou de direction non admis.');
 return s;
}
const fold=s=>s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'').trim();
export function rhythm(v,line){
 const out=[];
 for(const part of String(v||'').split(/\s*(?:;|\+|\bou\b)\s*/).filter(Boolean)){
  const f=fold(part),hit=WORDS.find(([re])=>re.test(f));
  if(!hit)fail((line?'Ligne '+line+' · ':'')+'Rythme inconnu : « '+part+' ». Utilise : '+Object.values(RHYTHMS).join(' ; ')+'.');
  if(!out.includes(hit[1]))out.push(hit[1]);
 }
 return out.length?out:['once'];
}
const KEYS={voie:'voie',tariqa:'voie','tarîqa':'voie',titre:'title',title:'title',resume:'summary','résumé':'summary',ordre:'position',
 rythme:'modes',source:'source',reference:'source','référence':'source',presentation:'about','présentation':'about',moment:'time',
 transmission:'info',reperes:'info','repères':'info',version:'version'};

// Plain text: "Clé : valeur" lines, optional "## Version : …" sections, then one passage per line
// "Nombre | Intitulé | Texte arabe | Phonétique | Traduction" (tabs work too, for a spreadsheet export).
export function readText(raw){
 const lines=String(raw).replace(/^\uFEFF/,'').split(/\r?\n/);
 const head={voie:'',title:'',summary:'',position:'',modes:'',source:'',about:'',time:'',info:''};
 const parts=[];let cur=null,last=null;
 const open=name=>{cur={version:name,fields:{},steps:[]};parts.push(cur);last=null};
 lines.forEach((rawLine,i)=>{
  const n=i+1,s=rawLine.trim();
  if(!s||s.startsWith('//'))return;
  const v=/^##\s*(?:version\s*:)?\s*(.*)$/i.exec(s);
  if(v){open(text(v[1],60,'Ligne '+n+' · Nom de version',false));return}
  if(/^#/.test(s))return;
  if(/^[>!]/.test(s)){
   if(!last)fail('Ligne '+n+' · une note (>) ou une vérification (!) suit toujours un passage.');
   const key=s[0]==='>'?'note':'warn',add=s.slice(1).trim();
   last[key]=text((last[key]?last[key]+'\n':'')+add,key==='note'?LIMIT.note:LIMIT.warn,'Ligne '+n+' · '+(key==='note'?'Note':'Vérification'));
   return;
  }
  const cells=s.includes('|')?s.split('|'):s.includes('\t')?rawLine.split('\t'):null;
  if(cells){
   const c=cells.map(x=>x.trim());
   if(/^nombre$/i.test(c[0]))return;
   if(c.length<3||c.length>5||!/^[1-9]\d{0,4}$/.test(c[0])||+c[0]>10000||!c[1]||!(c[2]||c[3]))
    fail('Ligne '+n+' · attendu : Nombre | Intitulé | Texte arabe | Phonétique | Traduction (le nombre va de 1 à 10 000).');
   if(!cur)open('');
   const step={name:text(c[1],LIMIT.name,'Ligne '+n+' · Intitulé',false),n:+c[0],ar:text(c[2],LIMIT.text,'Ligne '+n+' · Texte'),ph:text(c[3],LIMIT.text,'Ligne '+n+' · Phonétique'),note:'',warn:''};
   if(c[4])step.tr=text(c[4],LIMIT.text,'Ligne '+n+' · Traduction');
   cur.steps.push(step);last=step;return;
  }
  const kv=/^([^:]{2,30}?)\s*:\s*(.*)$/.exec(s);
  const key=kv&&KEYS[fold(kv[1])];
  if(!key)fail('Ligne '+n+' · ligne non reconnue. Écris « Clé : valeur », un passage avec des « | », ou « ## Version ».');
  const target=cur&&key!=='voie'&&key!=='title'&&key!=='summary'&&key!=='position'?cur.fields:head;
  if(cur&&target===head)fail('Ligne '+n+' · « '+kv[1]+' » se place en tête du fichier, avant la première version.');
  target[key]=target[key]?target[key]+'\n'+kv[2]:kv[2];
 });
 return build(head,parts);
}

function build(head,parts){
 const voie=text(head.voie,LIMIT.voie,'Voie',false),title=text(head.title,LIMIT.title,'Titre',false);
 const summary=text(head.summary,LIMIT.summary,'Résumé');
 const position=head.position===''?0:+head.position;
 if(!Number.isInteger(position)||position<0||position>999)fail('Ordre : un nombre entre 0 et 999.');
 if(!parts.length)fail('Ajoute au moins un passage : Nombre | Intitulé | Texte arabe | Phonétique | Traduction.');
 if(parts.length>12)fail('Douze versions au plus par wird.');
 const records=parts.map((p,k)=>{
  const f={...head,...p.fields},label=p.version?'Version « '+p.version+' »':'Wird';
  if(!p.steps.length)fail(label+' : aucun passage.');
  if(p.steps.length>200)fail(label+' : 200 passages au plus.');
  return {
   title:text(p.version&&parts.length>1?p.version:title,100,label+' · Titre',false),
   group:text(voie,LIMIT.group,'Voie',false),
   source:text(f.source||'Publié par l’administration TURÂTH',LIMIT.source,label+' · Source',false),
   about:text(f.about||summary,LIMIT.about,label+' · Présentation'),
   time:text(f.time,LIMIT.time,label+' · Moment'),
   info:text(f.info,LIMIT.info,label+' · Transmission'),
   modes:rhythm(f.modes),pages:[],steps:p.steps};
 });
 return {voie,title,summary,position,records};
}

async function sha(s){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function carnet(records){
 const data=JSON.stringify(records);
 if(new Blob([data]).size>8*1024*1024-256)fail('Ce wird dépasse 8 Mio.');
 return {schema:'turath-wird-1',entries:records,checksum:await sha(data)};
}

// Returns {voie,title,summary,position,pack,versions,passages}. JSON carnets keep their own pages.
export async function readWirdFile(raw,name=''){
 if(typeof raw!=='string'||!raw.trim())fail('Le fichier est vide.');
 if(raw.length>8*1024*1024)fail('Le fichier dépasse 8 Mio.');
 let out;
 if(/\.json$/i.test(name)||/^\s*\{/.test(raw)){
  let obj;try{obj=JSON.parse(raw)}catch{fail('Ce fichier JSON est illisible.')}
  if(obj?.schema!=='turath-wird-1'||!Array.isArray(obj.entries)||!obj.entries.length||obj.entries.length>12)fail('Choisis un carnet de wirds TURÂTH (turath-wird-1).');
  if(obj.checksum!==await sha(JSON.stringify(obj.entries)))fail('Ce carnet a changé depuis son export. Exporte-le de nouveau depuis TURÂTH.');
  const e=obj.entries[0]||{};
  out={voie:text(e.group,LIMIT.voie,'Voie',false),title:text(e.title,LIMIT.title,'Titre',false),summary:text(String(e.about||'').slice(0,LIMIT.summary),LIMIT.summary,'Résumé'),position:0,pack:obj};
 }else{
  const r=readText(raw);
  out={voie:r.voie,title:r.title,summary:r.summary,position:r.position,pack:await carnet(r.records)};
 }
 out.versions=out.pack.entries.length;
 out.passages=out.pack.entries.reduce((a,e)=>a+(Array.isArray(e.steps)?e.steps.length:0),0);
 return out;
}

export const MODEL=`# Modèle de fichier TURÂTH · wird
# Les lignes qui commencent par # ou // sont ignorées.
Voie : Nom de la voie
Titre : Nom du wird
Résumé : Une ou deux phrases affichées dans le catalogue.
Ordre : 1
Rythme : Matin et soir
Moment : Indication de moment telle qu'elle figure dans la source.
Source : Recueil, édition, page.

## Version : Version courante
# Nombre | Intitulé | Texte arabe | Phonétique | Traduction
3 | Premier passage | نص تجريبي | nass tajrîbî | Texte d'essai
> Note facultative affichée sous ce passage.
1 | Deuxième passage | نص آخر | nass âkhar |
`;
