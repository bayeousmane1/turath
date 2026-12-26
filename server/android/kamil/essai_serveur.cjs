/* Serveur d'essai : docs/k et /api, avec le moteur sans Internet, ou le module SQL si KAMIL_PG est défini.
   /coupe?1 simule une coupure de réseau, /coupe?2 un serveur très demandé qui refuse ce qu'on lui confie, /coupe?0 rétablit tout. */
const http=require('http'),fs=require('fs'),path=require('path'),M=require('./moteur.js'),SITE=path.resolve(__dirname,'../../../docs/k');
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',txt:'text/plain; charset=utf-8',woff2:'font/woff2',jpg:'image/jpeg'};
let coupe='0',sql=null;const local=M.service({});
if(process.env.KAMIL_PG){const{Pool}=require(process.env.KAMIL_PG_MODULE||'pg'),p=new Pool({connectionString:process.env.KAMIL_PG});sql=(a,d)=>p.query('select public.community_kamil($1,$2) r',[a,JSON.stringify(d)]).then(x=>x.rows[0].r)}
http.createServer((q,r)=>{
 const u=new URL(q.url,'http://x');
 if(u.pathname==='/coupe'){coupe=u.search.slice(1);return r.end()}
 if(coupe==='1')return q.socket.destroy();
 if(u.pathname==='/api'){let b='';q.on('data',x=>{b+=x});return q.on('end',async()=>{try{const{p_action:a,p_data:d}=JSON.parse(b);r.setHeader('Content-Type','application/json');r.end(coupe==='2'&&a!=='state'?'{"e":"busy"}':JSON.stringify(await(sql||local)(a,d)))}catch(e){r.statusCode=500;r.end(String(e))}})}
 const f=path.join(SITE,path.normalize(u.pathname==='/'?'/index.html':u.pathname));
 if(!f.startsWith(SITE)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.statusCode=404;return r.end()}
 r.setHeader('Content-Type',TYPES[f.split('.').pop()]||'application/octet-stream');fs.createReadStream(f).pipe(r);
}).listen(+process.argv[2]||8765,'127.0.0.1',()=>console.log('pret'));
