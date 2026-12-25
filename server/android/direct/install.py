"""La page de garde du Direct : un seul geste (Démarrer), une ligne d'indice, trois modes.
Les sessions et les réglages quittent la page pour deux feuilles ouvertes depuis l'en-tête. La reconnaissance, le journal et les modes ne changent pas.
Usage : python3 server/android/direct/install.py <racine des sources extraites>"""
from pathlib import Path
import sys

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))
from pose import once  # noqa: E402

TRAIT = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
IC = {
    'retour': 'M15 5l-7 7 7 7',
    'sessions': 'M3.500 12a8.500 8.500 0 1 0 2.600-6.100M3 4.500v4h4M12 7.500V12l3 2',
    'reglages': 'M12 3l7.500 2.800v5.700c0 4.600-3.200 7.900-7.500 9.500-4.300-1.600-7.500-4.900-7.500-9.500V5.800zM8.800 12.200l2.300 2.300 4.200-4.600',
    'verrou': 'M7.500 11V8a4.500 4.500 0 0 1 9 0v3M6.500 11h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z',
    'khatm': 'M12 2l2.900 3h4.100v4.100L22 12l-3 2.900V19h-4.100L12 22l-2.900-3H5v-4.100L2 12l3-2.900V5h4.100zM8.500 12l2.500 2.500 4.500-5',
    'priere': 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z',
    'tv': 'M4 5.500h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6.500a1 1 0 0 1 1-1zM8.500 20.500h7M12 17v3.500',
    'fermer': 'M6 6l12 12M18 6L6 18',
}
ic = lambda nom: f'<svg {TRAIT}><path d="{IC[nom]}"/></svg>'


def aura():
    """L'étoile à huit branches, ses cercles et l'onde de part et d'autre du bouton. Dessin seul : rien n'y est mesuré.
    La boîte fait 520 unités ; les cercles lointains en sortent, comme sur un mur dont on ne voit qu'un pan."""
    arcs = [(128, 58, 144), (143, 86, 163), (160, 62, 176)]
    barres = [(178, 30), (190, 48), (202, 28), (214, 40), (226, 20), (238, 28), (250, 12)]
    onde = ''
    for sens in (1, -1):
        for x, h, c in arcs:
            onde += f'<path class="dg-b" d="M{sens * x} {-h}Q{sens * c} 0 {sens * x} {h}"/>'
        for x, h in barres:
            onde += f'<path class="dg-b" d="M{sens * x} {-h}V{h}"/>'
        onde += f'<circle class="dg-pt" cx="{sens * 262}" cy="0" r="3.400"/>'
    eclats = ''.join(f'<circle class="dg-e" cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in
                     [(-178, -168, 2.800), (170, -196, 2.200), (206, 150, 2.600), (-140, 212, 2.200), (-236, 92, 2), (104, -246, 1.800), (244, -78, 2)])
    carre = lambda d, classe='': (f'<rect{classe} x="{-d}" y="{-d}" width="{2 * d}" height="{2 * d}"/>'
                                  f'<rect{classe} x="{-d}" y="{-d}" width="{2 * d}" height="{2 * d}" transform="rotate(45)"/>')
    return ('<svg class="dg-aura" viewBox="-260 -260 520 520" aria-hidden="true"><defs><linearGradient id="dg-or" gradientUnits="userSpaceOnUse" x1="0" y1="-100" x2="0" y2="100">'
            '<stop offset="0" stop-color="#f8e6b4"/><stop offset=".500" stop-color="#dcb96f"/><stop offset="1" stop-color="#ad8334"/></linearGradient>'
            '<radialGradient id="dg-lueur"><stop offset="0" stop-color="#2fa37c" stop-opacity=".550"/><stop offset=".600" stop-color="#1c7a5c" stop-opacity=".200"/><stop offset="1" stop-color="#1c7a5c" stop-opacity="0"/></radialGradient></defs>'
            '<circle class="dg-lueur" r="250" fill="url(#dg-lueur)"/>'
            '<circle class="dg-c1" r="334"/><circle class="dg-c1" r="296"/><circle class="dg-c1 dg-c1b" r="262"/><circle class="dg-c2" r="226"/>'
            f'<g class="dg-etoile">{carre(146)}{carre(134, ' class="dg-fin"')}</g>'
            '<circle class="dg-c3" r="132"/><circle class="dg-c3" r="124"/>'
            f'<g class="dg-onde" fill="none" stroke="url(#dg-or)" stroke-width="4.400" stroke-linecap="round">{onde}</g><g class="dg-eclats">{eclats}</g></svg>')


TETE = ('<header class="live-head"><a class="dg-rond" href="#quran" aria-label="Retour au Coran">' + ic('retour') + '</a>'
        '<span class="dg-nom"><b>TURÂTH</b><i> · </i><b>${intelligent?"DIRECT":"ÉCOUTE"}</b></span><span class="dg-outils">'
        "${b('sessions','" + ic('sessions') + "','class=\"dg-rond\" aria-label=\"Mes sessions\"')}"
        "${b('reglages','" + ic('reglages') + "','class=\"dg-rond\" aria-label=\"Réglages et confidentialité\"')}</span></header>"
        "<h1 class=\"dg-cache\">${intelligent?'Direct intelligent':'Écoute continue'}</h1>")

SOUS = ('<p class="dg-indice" id="dg-indice">' + ic('verrou') + '<span>Touche pour écouter</span></p>'
        "${b('revoir','Revoir la dernière écoute','id=\"dg-revoir\" class=\"dg-lien\" hidden')}"
        '<nav class="dg-modes" aria-label="Modes du Direct"><a class="dg-mode" href="#kamil">' + ic('khatm') + '<span>Khatm</span></a>'
        "${b('mode','" + ic('priere') + "<span>Prière</span>','class=\"dg-mode\" data-mode=\"prayer\" aria-pressed=\"false\" aria-label=\"Mode Prière : le verset en très grand\"')}"
        "${b('mode','" + ic('tv') + "<span>TV</span>','class=\"dg-mode\" data-mode=\"focus\" aria-pressed=\"false\" aria-label=\"Grand écran, pour une télé ou un projecteur\"')}</nav>")

FERMER = "${b('fermer','" + ic('fermer') + "','class=\"dg-rond\" aria-label=\"Fermer\"')}"

LOGIQUE = r"""
/* ── La page de garde ──
   garde : rien n'est écouté ni montré ; on voit le bouton, la ligne d'indice et les trois modes.
   choix : le mode armé pour la prochaine écoute ('', 'prayer' ou 'focus'). lecture : on a demandé à voir les passages. */
const calme=()=>status==='Prêt à écouter'||status.startsWith('Session terminée');
// Pourquoi l'écoute s'est arrêtée : l'application Android le dit déjà en phrases ; les codes d'un navigateur sont traduits.
const RAISONS={'not-allowed':'Le micro n’est pas autorisé pour cette page.','service-not-allowed':'Le service vocal n’est pas autorisé.','audio-capture':'Aucun micro disponible.',
  'network':'Le service vocal ne répond pas.','language-not-supported':'Ce service vocal ne comprend pas l’arabe.'};
const raison=c=>RAISONS[c]||(c.includes(' ')?c:'Micro / reconnaissance : '+c);
const rien=()=>!started||(!!stopped&&!session.snapshot().events.length&&!session.snapshot().unresolved.length);
function gardeSessions(){
  const e=$('#live-sessions [data-live=export]'),c=$('#live-sessions [data-live=clear]');
  if(e)e.hidden=!started;if(c)c.hidden=!history.length;
}
function gardeDire(root){
  const g=root.querySelector('#dg-indice');if(!g)return;
  // Un échec (micro refusé, moteur absent) se lit sur la ligne d'indice ; sinon elle dit le geste, ou le mode armé.
  const avis=!active&&!finishing&&!calme(),
    t=avis?status:choix==='prayer'?'Mode Prière · le verset en très grand':choix==='focus'?'Grand écran · pour une télé ou un projecteur':window.TurathNativeVoice?'Touche pour écouter · Hors ligne':'Touche pour écouter';
  g.classList.toggle('dg-alerte',avis);
  if(g.lastElementChild.textContent!==t)g.lastElementChild.textContent=t;
  root.querySelector('#live-current')?.classList.toggle('dg-alerte',avis);
  for(const x of root.querySelectorAll('[data-live=mode]'))x.setAttribute('aria-pressed',String(choix===x.dataset.mode));
  const r=root.querySelector('#dg-revoir');if(r)r.hidden=!(garde&&!rien());
  const q=root.querySelector('[data-live=quiet]');if(q)q.setAttribute('aria-pressed',String(quiet));
  const sv=root.querySelector('#live-mode'),nm=root.querySelector('#dg-service-nom'),st=sv?.selectedOptions[0]?.textContent||'';
  if(nm&&nm.textContent!==st)nm.textContent=st;
  gardeSessions();
}
/* Les feuilles (sessions, réglages, aide) : le retour d'Android ferme la feuille, pas l'écran. */
function ouvrir(id){
  const d=$('#'+id);if(!d||d.open)return;
  const deja=[...document.querySelectorAll('dialog.dg-feuille[open]')];
  for(const x of deja)x.close();
  d.showModal();d.scrollTop=0;
  const e={...(window.history.state||{}),feuille:id};
  if(deja.length&&window.history.state?.feuille)window.history.replaceState(e,'');else window.history.pushState(e,'');
}
function fermerFeuilles(){for(const d of document.querySelectorAll('dialog.dg-feuille[open]'))d.close()}
window.addEventListener('popstate',fermerFeuilles);
// Un lien suivi depuis une feuille : la feuille se ferme, l'historique rend son entrée, puis on part.
function partir(vers){
  const d=document.querySelector('dialog.dg-feuille[open]');
  if(d&&window.history.state?.feuille){window.addEventListener('popstate',()=>{location.hash=vers},{once:true});d.close()}
  else{fermerFeuilles();location.hash=vers}
}
function gardeMonter(){
  if(!active&&!finishing){garde=true;lecture=false;choix='';prayerMode=false;readingFocus=false;quiet=false;status='Prêt à écouter';phase='idle'}
  // Revenu par « retour » sur l'entrée d'une feuille qui n'existe plus : on rend aussi cette entrée.
  if(window.history.state?.feuille)window.history.back();
  for(const d of document.querySelectorAll('.live-shell dialog.dg-feuille')){
    d.addEventListener('click',e=>{
      if(e.target===d){d.close();return}
      const a=e.target.closest('a[href^="#"]');if(a){e.preventDefault();partir(a.getAttribute('href'))}
    });
    d.addEventListener('close',()=>{if(window.history.state?.feuille===d.id&&!document.querySelector('dialog.dg-feuille[open]'))window.history.back()});
  }
}
"""


def bloc(s, debut, fin):
    """Le texte entre deux repères uniques, repères exclus."""
    assert s.count(debut) == 1 and s.count(fin) >= 1, (debut[:60], fin[:60])
    a = s.index(debut) + len(debut)
    return s[a:s.index(fin, a)]


def garde(s):
    # L'en-tête : trois ronds et le nom. Le texte d'introduction s'en va ; le titre reste pour les lecteurs d'écran.
    a, z = s.index('<header class="live-head">'), s.index('<div class="live-statusbar">')
    assert s.count('<header class="live-head">') == 1 and a < s.index('<section class="live-intro">') < z
    s = s[:a] + TETE + s[z:]
    s = once(s, '<div class="live-orbit">', aura() + '<div class="live-orbit">')
    s = once(s, '<div class="live-reader-tools" aria-label="Options de lecture">', SOUS + '<div class="live-reader-tools" aria-label="Options de lecture">')

    # Le bas de page devient deux feuilles : les réglages (lecture, microphone, analyse d'un texte, aide) et les sessions.
    a, z = s.index('<details class="t-adjust">'), s.index('<dialog id="live-help">')
    bas = s[a:z]
    lecture = bloc(bas, '<div class="live-controls">', '</div></details><details class="live-settings" id="live-mic-settings">')
    boutons = {n: "${b('" + n + "','" + t + "'" + (",'" + x + "'" if x else '') + ')}' for n, t, x in
               [('settings', 'Choisir le moteur vocal', ''), ('stop', 'Terminer la session', ''), ('quiet', 'Mode discret', ''),
                ('phon', 'Phonétique', 'aria-pressed="false"'), ('lang-order', 'Français en premier', 'aria-pressed="true"')]}
    assert lecture == ''.join(boutons.values()), lecture
    lecture = ("${b('lang-order','Français en premier','aria-pressed=\"true\" class=\"dg-ligne\"')}"
               "${b('phon','Phonétique','aria-pressed=\"false\" class=\"dg-ligne\"')}"
               "${b('quiet','Mode discret','aria-pressed=\"false\" class=\"dg-ligne\"')}")
    micro = bloc(bas, '<summary>Microphone et confidentialité</summary>', '</details><details class="live-settings"><summary>Analyser une transcription</summary>')
    micro = once(micro, '<label>Service vocal<select id="live-mode">', '<label class="dg-service${intelligent?" dg-seul":""}">Service vocal<select id="live-mode">')
    # Un seul service possible : son nom s'écrit en clair, sur autant de lignes qu'il faut (une liste à un choix le couperait).
    micro = once(micro, "'<option value=\"remote\">Service distant du système / navigateur</option>'}</select></label>",
                 "'<option value=\"remote\">Service distant du système / navigateur</option>'}</select><span id=\"dg-service-nom\"></span></label>")
    micro = once(micro, 'Conserver les références de la session sur cet appareil (facultatif)', 'Garder les références de mes sessions sur cet appareil')
    micro = once(micro, 'Maintenir l’écran allumé (si pris en charge)', 'Garder l’écran allumé pendant l’écoute')
    micro = once(micro, 'Afficher les mots transcrits par le moteur (éphémères)', 'Afficher les mots entendus (jamais conservés)')
    analyse = bloc(bas, '<summary>Analyser une transcription</summary>', '</details><section class="live-history">')
    sessions = bloc(bas, '<section class="live-history"><h2>Mes sessions</h2>', '</section>')
    assert bas.endswith('</section>') and all(x.count('<details') == x.count('</details>') for x in (lecture, micro, analyse, sessions))
    feuilles = ('<dialog id="live-reglages" class="dg-feuille" aria-labelledby="dg-t-reglages"><div class="dg-f-tete"><h2 id="dg-t-reglages">Réglages du Direct</h2>' + FERMER + '</div>'
                '<h3>Lecture</h3><div class="dg-lignes">' + lecture + '</div>'
                '<h3>Microphone et confidentialité</h3><div class="live-settings" id="live-mic-settings">' + micro + '</div>'
                '<details class="live-settings dg-avance"><summary>Analyser une transcription</summary>' + analyse + '</details>'
                "${b('help','Comment ça marche ?','class=\"dg-lien\"')}</dialog>"
                '<dialog id="live-sessions" class="dg-feuille" aria-labelledby="dg-t-sessions"><div class="dg-f-tete"><h2 id="dg-t-sessions">Mes sessions</h2>' + FERMER + '</div>'
                '<section class="live-history">' + sessions + '</section></dialog>')
    s = s[:a] + feuilles + s[z:]
    s = once(s, '<dialog id="live-help"><h2>Comment utiliser l’écoute ?</h2>',
             '<dialog id="live-help" class="dg-feuille" aria-labelledby="dg-t-aide"><div class="dg-f-tete"><h2 id="dg-t-aide">Comment ça marche ?</h2>' + FERMER + '</div>')
    s = once(s, "${b('close-help','Fermer')}</dialog>", '</dialog>')

    # L'état : la garde, le mode armé, et ce que la page en montre.
    s = once(s, 'prayerMode=false,prayerAnchor=null;', "prayerMode=false,prayerAnchor=null,garde=true,choix='',lecture=false;")
    s = once(s, 'function paintStatus(){', LOGIQUE + 'function paintStatus(){')
    s = once(s, "const root=$('.live-shell');if(root){", ("const root=$('.live-shell');if(root){"
             # La garde tombe dès qu'on écoute ; elle revient seule quand l'écoute s'achève sans rien à montrer.
             "if(active||finishing){garde=false;lecture=false}else if(!garde&&!lecture&&rien())garde=true;"
             "if(garde){prayerMode=false;readingFocus=false}root.classList.toggle('live-garde',garde);gardeDire(root);"))
    # Les boutons de mode de la garde gardent leur dessin : seuls ceux de la barre de lecture changent de texte.
    s = once(s, "const pb=root.querySelector('[data-live=prayer]');", "const pb=root.querySelector('.live-reader-tools [data-live=prayer]');")
    s = once(s, "root.querySelectorAll('[data-live=focus]')", "root.querySelectorAll('.live-reader-tools [data-live=focus]')")
    s = once(s, ":'Le micro est inactif.';", ":calme()?'Le micro est inactif.':status;")
    s = once(s, "endedReason='Micro / reconnaissance : '+code;stop()", "endedReason=raison(code);stop()")
    s = once(s, "setStatus('Le direct intelligent nécessite le modèle natif de l’APK Android ASR. Le test textuel reste disponible.')",
             "setStatus('Le Direct écoute dans l’application Android. Ici, tu peux analyser un texte depuis les réglages.')")
    # Une session gardée : sa date courte et son nombre de passages, sans le nom technique de sa source.
    s = once(s, "${new Date(h.started).toLocaleString('fr-FR')} · ${h.events.length} passage(s) · ${esc(h.source)}",
             "${new Date(h.started).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})} · ${h.events.length} passage${h.events.length>1?'s':''}${h.source==='texte'?' · texte analysé':''}")
    s = once(s, "function paintHistory(){", "function paintHistory(){gardeSessions();")
    s = once(s, "function mounted(){addEventListener('resize',fitPrayer);fitSig='';", "function mounted(){addEventListener('resize',fitPrayer);fitSig='';gardeMonter();")

    s = once(s, "case 'quiet':quiet=!quiet;btn.textContent=quiet?'Afficher les passages':'Mode discret';paint();break;", "case 'quiet':quiet=!quiet;paint();break;")
    s = once(s, "btn.setAttribute('aria-pressed',String(translationFirst));btn.textContent=translationFirst?'Français en premier':'Arabe en premier';", "btn.setAttribute('aria-pressed',String(translationFirst));")

    # Les gestes. Démarrer depuis la garde applique le mode armé ; analyser un texte quitte la garde et referme la feuille.
    s = once(s, 'try{switch(btn.dataset.live){', """try{if(['manual','demo','import-asr','revoir'].includes(btn.dataset.live)){garde=false;lecture=true;fermerFeuilles()}
      switch(btn.dataset.live){
      case 'mode':choix=choix===btn.dataset.mode?'':btn.dataset.mode;paintStatus();break;
      case 'sessions':ouvrir('live-sessions');break;
      case 'reglages':ouvrir('live-reglages');break;
      case 'fermer':fermerFeuilles();break;
      case 'revoir':paint();break;""")
    # Le mode armé est posé juste avant le départ : si l'écoute ne part pas, la garde le retire d'elle-même.
    s = once(s, "case 'toggle':await start();break;",
             "case 'toggle':if(garde&&!active){prayerMode=choix==='prayer';readingFocus=choix==='focus';prayerAnchor=null;quiet=false}await start();break;")
    s = once(s, "case 'settings':{const d=$('#live-mic-settings');d.open=true;d.scrollIntoView({block:'center'});break;}", "case 'settings':ouvrir('live-reglages');$('#live-mode').focus();break;")
    s = once(s, "case 'help':$('#live-help').showModal();break;case 'close-help':$('#live-help').close();break;", "case 'help':ouvrir('live-help');break;")
    s = once(s, "setStatus(e.message+' Aucun son transmis.','idle');$('#live-mic-settings').open=true;", "setStatus(e.message+' Aucun son transmis.','idle');ouvrir('live-reglages');")
    s = once(s, "begin();$('#live-mic-settings').open=false;", 'begin();fermerFeuilles();')
    assert 'live-intro' not in s and 'km-direct' not in s and s.count('live-mic-settings') == 1
    return s


def essai_priere(s):
    """L'essai d'origine du lecteur Prière, sur les deux moteurs : on y entre désormais en armant « Prière » avant de démarrer.
    Le reste de l'essai ne change pas : les versets suivis, la langue, l'arrêt, la sortie du mode."""
    return once(s, "   page.locator('[data-live=prayer]').click()\n   expect(page.locator('.live-prayer')).to_be_visible()\n   page.locator('#live-mic').click()\n",
                "   page.locator('[data-live=mode][data-mode=prayer]').click()\n   expect(page.locator('[data-live=mode][data-mode=prayer]')).to_have_attribute('aria-pressed','true')\n"
                "   page.locator('#live-mic').click()\n   expect(page.locator('.live-prayer')).to_be_visible()\n")


def main():
    racine = Path(sys.argv[1]).resolve()
    for nom, change in {'live.js': garde, 'browser_prayer.py': essai_priere, 'style.css': lambda s: s + '\n' + (ICI / 'garde.css').read_text(encoding='utf-8')}.items():
        chemin = racine / nom
        chemin.write_text(change(chemin.read_text(encoding='utf-8')), encoding='utf-8')
    print('Page de garde du Direct posée.')


if __name__ == '__main__':
    main()
