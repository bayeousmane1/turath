/* Serveur d'essai de la page des invités : docs/s et /api, avec les règles de coeur.js (les mêmes réponses que le serveur, voir check_sql.sh).
   /coupe?1 simule une coupure de réseau, /coupe?0 la rétablit. /k/ et /d/ tiennent lieu des pages du Kamil et du Dollu. */
const http=require('http'),fs=require('fs'),path=require('path'),C=require('../coeur.js'),Q=C.serveur,SITE=path.resolve(__dirname,'../../../../docs/s');
const salles={},par={},vus={};let coupe=false,n=0;
const CODES=['SNA234','SNB345','SNC456','SND567','SNE678','SNF789','SNG892','SNH923','SNJ234','SNK345'];
function api(a,d){
 const la=c=>(vus[c]||new Set()).size;
 if(a==='new'){if(par[d.admin])return{...Q.etat(salles[par[d.admin]],true),vus:la(par[d.admin])};const s=Q.creer(d,CODES[n]);if(s.e)return s;n++;salles[s.c]=s;par[d.admin]=s.c;return{...Q.etat(s,true),vus:0}}
 const S=salles[d.c];if(!S)return{e:'gone'};
 const chef=d.admin===S.admin;
 if(a==='get'){if(!chef&&d.dev)(vus[d.c]=vus[d.c]||new Set()).add(d.dev);return d.v===S.v?(chef?{v:S.v,vus:la(d.c)}:{v:S.v}):chef?{...Q.etat(S,true),vus:la(d.c)}:Q.etat(S,false)}
 if(a==='set'||a==='cur'){const r=a==='set'?Q.poser(S,d):Q.pointer(S,d);return r.e?r:{...r,vus:la(d.c)}}
 if(a==='close'){if(!chef)return{e:'bad'};delete salles[d.c];delete par[S.admin];return{ok:1}}
 return{e:'bad'};
}
http.createServer((q,r)=>{
 const u=new URL(q.url,'http://x');
 if(u.pathname==='/coupe'){coupe=u.search==='?1';return r.end()}
 if(coupe)return q.socket.destroy();
 if(u.pathname==='/api'){let b='';q.on('data',x=>{b+=x});return q.on('end',()=>{try{const{p_action:a,p_data:d}=JSON.parse(b);r.setHeader('Content-Type','application/json');r.end(JSON.stringify(api(a,d)))}catch(e){r.statusCode=500;r.end(String(e))}})}
 r.setHeader('Content-Type','text/html; charset=utf-8');
 if(u.pathname==='/k/'||u.pathname==='/d/')return r.end('<!DOCTYPE html><title>page voisine</title><p id="voisine">'+u.pathname+'</p>');
 if(u.pathname==='/s/sw.js'){r.setHeader('Content-Type','text/javascript');return fs.createReadStream(path.join(SITE,'sw.js')).pipe(r)}
 if(u.pathname!=='/s/'){r.statusCode=404;return r.end()}
 fs.createReadStream(path.join(SITE,'index.html')).pipe(r);
}).listen(+process.argv[2]||8773,'127.0.0.1',()=>console.log('pret'));
