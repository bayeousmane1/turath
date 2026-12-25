/* Serveur d'essai de la page des invités : docs/d et /api, avec les règles de coeur.js (les mêmes réponses que le serveur, voir check_sql.sh).
   /coupe?1 simule une coupure de réseau, /coupe?0 la rétablit. */
const http=require('http'),fs=require('fs'),path=require('path'),D=require('../coeur.js'),Q=D.salle,SITE=path.resolve(__dirname,'../../../../docs/d');
const salles={},pages={},par={},vus={};let coupe=false;
function api(a,d){
 if(a==='new'){if(par[d.admin])return{c:par[d.admin]};const s=Q.creer(d);if(s.e)return s;salles[s.c]=s;par[d.admin]=s.c;return{c:s.c}}
 const S=salles[d.c];if(!S)return{e:'gone'};
 if(a==='get'){if(d.dev)(vus[d.c]=vus[d.c]||new Set()).add(d.dev);const e=Q.etat(S,d.dev,d.admin),la=(vus[d.c]||new Set()).size;return d.v===e.v?{v:e.v,la}:{...e,la}}
 if(a==='page')return pages[d.c+':'+d.i+':'+d.n]||{e:'attente'};
 if(a==='put'){if(d.admin!==S.admin)return{e:'bad'};pages[d.c+':'+d.i+':'+d.n]={k:d.k,b:d.b};return{ok:1,o:d.b.length}}
 if(a==='close'){if(d.admin!==S.admin)return{e:'bad'};delete salles[d.c];return{ok:1}}
 return a==='take'?Q.prendre(S,d):a==='step'?Q.avancer(S,d):a==='drop'?Q.rendre(S,d):a==='rule'?Q.regler(S,d):a==='turn'?Q.tourner(S,d):{e:'bad'};
}
http.createServer((q,r)=>{
 const u=new URL(q.url,'http://x');
 if(u.pathname==='/coupe'){coupe=u.search==='?1';return r.end()}
 if(coupe)return q.socket.destroy();
 if(u.pathname==='/api'){let b='';q.on('data',x=>{b+=x});return q.on('end',()=>{try{const{p_action:a,p_data:d}=JSON.parse(b);r.setHeader('Content-Type','application/json');r.end(JSON.stringify(api(a,d)))}catch(e){r.statusCode=500;r.end(String(e))}})}
 if(u.pathname!=='/'){r.statusCode=404;return r.end()}
 r.setHeader('Content-Type','text/html; charset=utf-8');fs.createReadStream(path.join(SITE,'index.html')).pipe(r);
}).listen(+process.argv[2]||8771,'127.0.0.1',()=>console.log('pret'));
