"""Integrate the research exchange entry point after the 0.4.5 patches."""
from pathlib import Path
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
def edit(n,old,new):
 p=root/n;s=p.read_text();assert s.count(old)==1,(n,old);p.write_text(s.replace(old,new))
edit('template.html','<a href="#atlas" data-nav="atlas">','<a href="#savants" data-nav="savants">♧ <span>Cercle des savants</span></a><a href="#atlas" data-nav="atlas">')
edit('build.cjs',"'quran.js','app.js'","'quran.js','savants.js','app.js'")
edit('app.js',"main.innerHTML=p==='quran'?", "main.innerHTML=p==='savants'?Savants.render():p==='quran'?")
edit('app.js',"if(p==='facsimile')Facsimile.mounted()", "if(p==='facsimile')Facsimile.mounted();if(p==='savants')Savants.mount()")
(root/'savants.js').write_text('''const Savants=(()=>{
 const key='turath-exchange-url-v1';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function valid(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&(u.pathname==='/'||u.pathname==='')&&u.port===''?u.origin+'/':null}catch{return null}}
 function get(){try{return valid(localStorage.getItem(key))}catch{return null}}
 function render(){const u=get();return `<section class="daily-hero"><div class="daily-copy"><p class="eyebrow">COLLABORATION · العلم والعمل</p><h1>Le cercle des savants.</h1><p>Un espace de recherche, de transmission et de coopération autour des sources.</p>${u?`<a class="button primary" href="${esc(u)}">Ouvrir le cercle sécurisé →</a>`:'<p>Le service connecté n’est pas encore configuré.</p>'}</div></section><div class="stack"><section class="card stack"><h2>Publier, rechercher, collaborer</h2><p>Demandes de sources, études de hadiths, traductions, manuscrits, enseignements et projets éditoriaux.</p><p>Les échanges privés sont hébergés par le service indépendant. Aucun document de votre bibliothèque TURÂTH n’est transféré automatiquement.</p><p>Le cercle s’ouvre dans le navigateur. Les comptes et invitations sont gérés par son administrateur.</p></section><section class="card stack"><h2>Connexion au cercle</h2><p>Renseignez uniquement l’adresse HTTPS communiquée par l’administrateur du service. N’utilisez pas de serveur inconnu.</p><label>Adresse HTTPS<input id="savants-url" type="url" placeholder="https://…" value="${esc(u||'')}"></label><div class="actions"><button id="savants-save" class="primary">Enregistrer</button><button id="savants-clear">Déconnecter l’adresse</button></div><p id="savants-feedback" role="status" class="muted"></p></section></div>`}
 function mount(){const s=document.getElementById('savants-save'),f=document.getElementById('savants-feedback');s.onclick=()=>{const u=valid(document.getElementById('savants-url').value.trim());if(!u){f.textContent='Une adresse HTTPS d’origine est requise, sans identifiant ni chemin.';return}try{localStorage.setItem(key,u);route()}catch{f.textContent='Stockage local indisponible.'}};document.getElementById('savants-clear').onclick=()=>{try{localStorage.removeItem(key);route()}catch{f.textContent='Stockage local indisponible.'}}}
 return {render,mount};})();
''')
p=root/'android-project.py';s=p.read_text();assert s.count("applicationId 'org.turath.app'")==1;s=s.replace("applicationId 'org.turath.app'","applicationId 'org.turath.app.savants'");s=s.replace('android:label="TURÂTH"','android:label="TURÂTH Savants"');p.write_text(s)
print('Cercle des savants: route, menu et package de prévisualisation intégrés.')
