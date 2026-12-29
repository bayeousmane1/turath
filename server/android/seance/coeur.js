/* Séance : règles sans écran, pour l'application, la page des invités et les essais.
   Une séance est une fiche que tout le monde ouvre avec un seul lien ou un seul QR : le programme de la soirée et,
   dans l'ordre, le Khatm Kamil, le Dollu et la Distribution Qaṣâ'id qui s'y rattachent par leur code.
   L'organisateur peut la modifier après l'avoir partagée et dire quelle étape est en cours : le lien ne change pas.
   server/sql/community-seance.sql applique les mêmes règles en ligne ; essai/concorde.cjs vérifie que les deux répondent pareil. */
const SeanceCoeur=(()=>{'use strict';
const MAX_ETAPES=24,SORTES=['','k','d','q'],JOURS=['SU','MO','TU','WE','TH','FR','SA'];
const non=e=>({e});
const texte=(s,n)=>[...String(s==null?'':s).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim()].slice(0,n).join('');
const lien=s=>/https?:|www\.|\.[a-z]{2,}\//i.test(s);
const jeton=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{22,64}$/.test(s);
const repere=s=>typeof s==='string'&&/^[a-z0-9]{6,12}$/.test(s);
const code=s=>typeof s==='string'&&/^[A-HJKMNP-Z2-9]{6}$/.test(s);
const heure=s=>typeof s==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s);
function date(s){
 const m=typeof s==='string'&&/^(20[2-9][0-9])-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.exec(s);
 if(!m)return false;
 const mois=+m[2];
 return +m[3]<=(mois===2?(+m[1]%4===0?29:28):[4,6,9,11].indexOf(mois)>=0?30:31);
}
/* Le code d'une séance, tapé tel quel ou pris à la fin d'un lien collé ; '' si rien n'y ressemble. */
const extraire=s=>{const m=/(?:^|[^A-Z0-9])([A-HJKMNP-Z2-9]{6})$/.exec(String(s==null?'':s).trim().toUpperCase());return m?m[1]:''};
const hasard=(n,alea=Math.random)=>Array.from({length:n},()=>'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(alea()*31)]).join('');
function secret(){const b=new Uint8Array(24);crypto.getRandomValues(b);return btoa(String.fromCharCode.apply(null,b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}

/* ── La fiche ──
   t titre, g groupe, l lieu, n mot d'accueil, d date « AAAA-MM-JJ » ou j jour de chaque semaine (0 dimanche … 6 samedi, -1 aucun), h heure « HH:MM »,
   e étapes : {id, t, h, k, c}. k dit ce qui s'ouvre : « k » Khatm Kamil, « d » Dollu, « q » Distribution ; c est son code, vide tant qu'il n'existe pas.
   Un champ absent vaut vide ; un champ d'une autre nature fait refuser la fiche. Aucun lien n'est accepté dans un texte. */
const chaine=v=>v==null?'':typeof v==='string'?v:null;
function fiche(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return null;
 const t=chaine(x.t),g=chaine(x.g),l=chaine(x.l),n=chaine(x.n),d=chaine(x.d),h=chaine(x.h),j=x.j==null?-1:x.j;
 if([t,g,l,n,d,h].indexOf(null)>=0||!Number.isInteger(j)||j<-1||j>6||!Array.isArray(x.e)||x.e.length<1||x.e.length>MAX_ETAPES)return null;
 const f={t:texte(t,60),g:texte(g,60),l:texte(l,80),n:texte(n,240),d,j,h,e:[]};
 if([...f.t].length<2||[f.t,f.g,f.l,f.n].some(lien)||(d&&!date(d))||(h&&!heure(h))||(d&&j!==-1))return null;
 const vus={};
 for(const y of x.e){
  if(!y||typeof y!=='object'||Array.isArray(y))return null;
  const et=chaine(y.t),eh=chaine(y.h),k=chaine(y.k),c=chaine(y.c);
  if([et,eh,k,c].indexOf(null)>=0||!repere(y.id)||vus[y.id]||SORTES.indexOf(k)<0||(eh&&!heure(eh))||(c&&(!code(c)||!k)))return null;
  const titre=texte(et,60);
  if(!titre||lien(titre))return null;
  vus[y.id]=1;f.e.push({id:y.id,t:titre,h:eh,k,c});
 }
 return f;
}
/* Une fiche neuve : les étapes d'une veillée, à garder, renommer ou retirer. */
const neuve=(alea)=>({t:'',g:'',l:'',n:'',d:'',j:-1,h:'',e:[['Ouverture',''],['Khatm Kamil','k'],['Dollu','d'],['Distribution Qaṣâ’id','q'],['Douas de clôture','']].map(([t,k])=>({id:hasard(8,alea),t,h:'',k,c:''}))});

/* ── Ce que fait le serveur, rejoué ici pour les essais ── */
const serveur={
 creer:(d,c)=>{const f=fiche(d&&d.f);return !d||!jeton(d.admin)||!f?non('bad'):{c,admin:d.admin,v:1,cur:'',f}},
 etat:(S,chef)=>({c:S.c,v:S.v,cur:S.cur,f:S.f,chef:chef?1:0}),
 poser(S,d){const f=fiche(d.f);if(d.admin!==S.admin||!f)return non('bad');S.f=f;if(!f.e.some(x=>x.id===S.cur))S.cur='';S.v++;return serveur.etat(S,true)},
 pointer(S,d){if(d.admin!==S.admin||typeof d.id!=='string'||(d.id&&!S.f.e.some(x=>x.id===d.id)))return non('bad');S.cur=d.id;S.v++;return serveur.etat(S,true)}
};

/* ── Le programme ── */
const rang=(f,cur)=>{if(cur)for(let i=0;i<f.e.length;i++)if(f.e[i].id===cur)return i;return -1};
// Après la dernière étape, plus rien n'est en cours : la séance est terminée.
const suivante=(f,cur)=>{const i=rang(f,cur);return i+1<f.e.length?f.e[i+1].id:''};
const briques=f=>f.e.filter(x=>x.k);

/* ── Quand ── */
const p2=n=>('0'+n).slice(-2);
const jourLocal=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const midi=jour=>{const m=jour.split('-');return new Date(+m[0],+m[1]-1,+m[2],12)};
/* La prochaine fois : {sorte:'date'|'semaine', jour:'AAAA-MM-JJ', aujourdhui, passe}, ou null sans date. */
function quand(f,maintenant){
 const auj=jourLocal(maintenant);
 if(f.d)return{sorte:'date',jour:f.d,aujourdhui:f.d===auj,passe:f.d<auj};
 if(f.j>=0){const d=midi(auj),ecart=(f.j-d.getDay()+7)%7;d.setDate(d.getDate()+ecart);return{sorte:'semaine',jour:jourLocal(d),aujourdhui:ecart===0,passe:false}}
 return null;
}
// Une séance datée d'hier ou d'avant n'a plus d'étape en cours ; une veillée qui passe minuit garde la sienne jusqu'à midi.
const encours=(f,cur,t)=>{const q=quand(f,t-432e5);return q&&q.passe?-1:rang(f,cur)};
/* La date en clair, dans la langue demandée. mots.chaque(jour) dit « Chaque jeudi ». */
function direQuand(f,maintenant,langue,mots){
 const q=quand(f,maintenant);
 if(!q)return f.h;
 const d=midi(q.jour),dire=o=>{try{return new Intl.DateTimeFormat(langue,o).format(d)}catch(err){return q.jour}};
 const s=q.sorte==='semaine'?mots.chaque(dire({weekday:'long'}))
  :dire(d.getFullYear()===new Date(maintenant).getFullYear()?{weekday:'long',day:'numeric',month:'long'}:{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return s.charAt(0).toUpperCase()+s.slice(1)+(f.h?' · '+f.h:'');
}

/* ── Le rendez-vous pour l'agenda du téléphone (iCalendar, RFC 5545) ──
   Sans heure : la journée entière. Avec une heure : deux heures par défaut, que chacun ajuste dans son agenda.
   Chaque semaine : une répétition. L'heure est celle du lieu, sans fuseau. */
const octets=c=>{const p=c.codePointAt(0);return p<0x80?1:p<0x800?2:p<0x10000?3:4};
function plier(ligne){
 const o=[];let cours='',n=0;
 for(const c of ligne){const k=octets(c);if(n+k>73){o.push(cours);cours=' ';n=1}cours+=c;n+=k}
 o.push(cours);return o.join('\r\n');
}
function agenda(f,c,adresse,maintenant){
 const q=quand(f,maintenant);if(!q||!code(c))return'';
 const m=q.jour.split('-'),nu=s=>s.replace(/[\\;,]/g,x=>'\\'+x),t=new Date(maintenant);
 const l=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TURATH//Seance//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT','UID:seance-'+c+'@turath',
  'DTSTAMP:'+t.getUTCFullYear()+p2(t.getUTCMonth()+1)+p2(t.getUTCDate())+'T'+p2(t.getUTCHours())+p2(t.getUTCMinutes())+p2(t.getUTCSeconds())+'Z'];
 if(f.h)l.push('DTSTART:'+m.join('')+'T'+f.h.replace(':','')+'00','DURATION:PT2H');
 else{const fin=midi(q.jour);fin.setDate(fin.getDate()+1);l.push('DTSTART;VALUE=DATE:'+m.join(''),'DTEND;VALUE=DATE:'+jourLocal(fin).replace(/-/g,''))}
 if(q.sorte==='semaine')l.push('RRULE:FREQ=WEEKLY;BYDAY='+JOURS[f.j]);
 l.push('SUMMARY:'+nu(f.t+(f.g?' · '+f.g:'')));
 if(f.l)l.push('LOCATION:'+nu(f.l));
 l.push('DESCRIPTION:'+nu(adresse),'URL:'+adresse,'END:VEVENT','END:VCALENDAR');
 return l.map(plier).join('\r\n')+'\r\n';
}
/* Le même rendez-vous pour l'agenda d'Android : début et fin en millisecondes, ou null sans date. */
function rendezvous(f,maintenant){
 const q=quand(f,maintenant);if(!q)return null;
 const m=q.jour.split('-').map(Number),r={titre:f.t+(f.g?' · '+f.g:''),lieu:f.l,entier:!f.h,regle:q.sorte==='semaine'?'FREQ=WEEKLY;BYDAY='+JOURS[f.j]:''};
 if(f.h){const h=f.h.split(':');r.debut=new Date(m[0],m[1]-1,m[2],+h[0],+h[1]).getTime();r.fin=r.debut+7200000}
 else{r.debut=Date.UTC(m[0],m[1]-1,m[2]);r.fin=r.debut+86400000}
 return r;
}

/* ── L'invitation, prête pour WhatsApp : le titre en gras, la date, le lieu, ce qui s'ouvre, et le lien unique.
   mots : les mêmes textes dans une autre langue (la page des invités en a trois) ; sans eux, le français. ── */
const INVITE={programme:'Programme',k:['Khatm Kamil'],d:['Dollu'],q:['Distribution Qaṣâ’id'],virgule:', ',unLien:' : un seul lien, sans application.'};
function invitation(f,adresse,quandDit,mots){
 const m=mots||INVITE,sans=s=>s.replace(/[*_~`]/g,''),l=['*'+sans(f.t)+'*'+(f.g?' · '+sans(f.g):'')];
 if(quandDit)l.push(quandDit);
 if(f.l)l.push(f.l);
 const vus=[];
 for(const x of briques(f))if(vus.indexOf(m[x.k][0])<0)vus.push(m[x.k][0]);
 l.push('',[m.programme].concat(vus).join(m.virgule)+m.unLien,adresse);
 return l.join('\n');
}
return{MAX_ETAPES,texte,lien,jeton,repere,code,heure,date,extraire,hasard,secret,fiche,neuve,serveur,rang,suivante,briques,jourLocal,quand,encours,direQuand,agenda,plier,rendezvous,invitation};
})();
if(typeof module!=='undefined')module.exports=SeanceCoeur;
