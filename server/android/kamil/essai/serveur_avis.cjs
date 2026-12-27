/* Serveur d'essai de KamilAvisTest : la fonction du Kamil, avec les règles de l'application. « /coupe?1 » coupe le réseau, « /coupe?2 » le rend très demandé. */
const M=require('../moteur.js'),tous={},agir=M.service(tous);let coupe=0;
require('http').createServer((q,r)=>{
 if(q.url.startsWith('/coupe')){coupe=+q.url.slice(-1);return r.end('ok')}
 let b='';q.on('data',x=>b+=x).on('end',()=>{
  if(coupe===1||q.url!=='/rest/v1/rpc/community_kamil'){r.statusCode=503;return r.end()}
  const o=JSON.parse(b);r.setHeader('Content-Type','application/json');r.end(JSON.stringify(coupe===2?{e:'busy'}:agir(o.p_action,o.p_data)));
 });
}).listen(+process.argv[2],'127.0.0.1',()=>console.log('pret'));
