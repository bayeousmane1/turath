/* Réduit le code et les styles de la page, comme le fait tout site avant sa mise en ligne : plus léger à charger, sans commentaires.
   Les noms de premier niveau restent : les contrôles et les ponts Android les appellent. Rien n'est renommé dans les objets.
     node reduire.cjs js  < entrée > sortie          node reduire.cjs css < entrée > sortie */
const {minify}=require('terser'),esbuild=require('esbuild');
const REGLES={ecma:2022,module:false,toplevel:false,
 compress:{ecma:2022,passes:2,unsafe:false,keep_fargs:true,keep_infinity:true,drop_console:false},
 mangle:{toplevel:false,eval:false,properties:false},
 format:{ecma:2022,ascii_only:false,inline_script:true,comments:/^!|@license|@preserve/}};
const js=async source=>(await minify(source,REGLES)).code;
const css=async source=>esbuild.transformSync(source,{loader:'css',minify:true,charset:'utf8',legalComments:'inline'}).code.trim();
module.exports={js,css};

if(require.main===module)({js,css})[process.argv[2]](require('node:fs').readFileSync(0,'utf8')).then(s=>process.stdout.write(s));
