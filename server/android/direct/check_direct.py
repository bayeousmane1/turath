"""La page de garde du Direct dans le navigateur : ce qu'elle montre, ses trois modes, ses feuilles, l'écoute et le retour.
Android est joué par la page : le moteur vocal répond « départ » et « fin », et rend le texte qu'on lui souffle."""
from playwright.sync_api import expect

from controles import THEMES, attendre as patienter, lisible, poser_theme

VOIX = """window.__voix=[];window.TurathNativeVoice={postMessage(raw){const m=JSON.parse(raw);__voix.push(m.action);
 if(m.action==='start')queueMicrotask(()=>this.onmessage&&this.onmessage({data:JSON.stringify({event:'start'})}));
 if(m.action==='finish')queueMicrotask(()=>this.onmessage&&this.onmessage({data:JSON.stringify({event:'end'})}))},onmessage:null};
window.souffler=(text,windowId)=>TurathNativeVoice.onmessage({data:JSON.stringify({event:'result',text,final:true,windowId,boundary:'silence'})});
window.casser=error=>TurathNativeVoice.onmessage({data:JSON.stringify({event:'error',error})});"""
# Le passage soufflé au moteur est celui des essais d'origine : il faut un vrai verset pour que la recherche réponde.
PASSAGE = 'لا تاخذه سنه ولا نوم له ما في السموت'
GARDE = ['TURÂTH', '·', 'DIRECT', 'Démarrer', 'Touche pour écouter · Hors ligne', 'Khatm', 'Prière', 'TV']
# Les textes qu'on voit vraiment : ni les feuilles fermées, ni ce qui est réservé aux lecteurs d'écran.
VISIBLE = """()=>{const o=[],w=document.createTreeWalker(document.querySelector('.live-shell'),NodeFilter.SHOW_TEXT);
 for(let n;n=w.nextNode();){const t=n.textContent.trim(),e=n.parentElement;if(!t||e.closest('dialog:not([open]),[hidden],svg'))continue;
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(r.width<3||r.height<3||s.visibility==='hidden')continue;o.push(t)}return o}"""
# Le contraste d'un texte posé sur le fond dégradé, mesuré contre la teinte la plus claire de ce fond.
CONTRASTE = """([sel,fond])=>{const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
 const c=getComputedStyle(document.querySelector(sel)).color.match(/[\\d.]+/g).slice(0,3).map(Number),A=lum(c),B=lum(fond);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)}"""
BOITE = "s=>{const r=document.querySelector(s).getBoundingClientRect();return {g:r.left,d:r.right,h:r.top,b:r.bottom,l:r.width,t:r.height}}"
FONDU = "[...document.querySelectorAll('.dg-aura')].every(e=>e.getAnimations().every(a=>a.animationName!=='dg-entre'||a.playState==='finished'))"
# La garde quand l'interface est agrandie : la liste de ce qui dépasse, se chevauche ou devient trop petit (vide quand tout va bien).
AGRANDI = """()=>{const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return {g:b.left,h:b.top,d:b.right,b:b.bottom,l:b.width,t:b.height}},pb=[],
  nom=document.querySelector('.dg-nom'),n=r('.dg-nom'),o=r('.dg-outils'),dos=r('.live-head>.dg-rond'),m=r('#live-mic'),mot=r('#live-mic-label'),p=r('.dg-modes'),i=r('#dg-indice'),
  barre=document.querySelector('.mobile-nav'),bas=barre&&getComputedStyle(barre).display!=='none'?barre.getBoundingClientRect().top:innerHeight,
  z=Number(getComputedStyle(document.documentElement).getPropertyValue('--lv-zoom')),corps=parseFloat(getComputedStyle(document.querySelector('#live-mic-label')).fontSize)*z;
 if(document.scrollingElement.scrollWidth>innerWidth+1)pb.push('déborde en largeur');
 if(document.scrollingElement.scrollHeight>innerHeight+1)pb.push('défile');
 if(n.l>3&&(n.g<dos.d-1||n.d>o.g+1||nom.scrollWidth>nom.clientWidth+1))pb.push('nom serré');
 if(mot.t>corps*1.700||mot.l>m.l*.860)pb.push('mot du bouton');
 if(Math.abs(m.l-m.t)>1||m.l<100)pb.push('bouton');
 if(p.g<-1||p.d>innerWidth+1||p.b>bas+1)pb.push('modes hors écran');
 if(i.b>p.h+1||m.b>i.h+1)pb.push('chevauchement');
 if([...document.querySelectorAll('.dg-mode span')].some(e=>e.getBoundingClientRect().width<8))pb.push('mode sans mot');
 for(const b of document.querySelectorAll('.live-head .dg-rond,.dg-mode')){const q=b.getBoundingClientRect();if(q.width<43.500||q.height<43.500)pb.push('cible trop petite')}
 return pb}"""


def check_direct(browser, route, entry, width, height, capture):
    def ouvrir(voix=True, chemin='quran/live-intelligent', **options):
        p = browser.new_page(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True, **options)
        erreurs = []
        p.on('pageerror', lambda e: erreurs.append(str(e)))
        p.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
        p.route('**/*', route)
        p.set_default_timeout(8000)
        if voix:
            p.add_init_script(VOIX)
        p.goto(entry + '#home')
        expect(p.locator('.daily-hero')).to_be_visible()
        p.evaluate(f"location.hash='#{chemin}'")
        expect(p.locator('#live-mic')).to_be_visible()
        return p, erreurs

    p, erreurs = ouvrir()
    js, coque = p.evaluate, p.locator('.live-shell')
    def vue(n):
        # La garde se pose en fondu : on attend la fin du fondu avant la photo.
        patienter(p, FONDU)
        capture(p, f'dg-{n}-{width}')
    attendre = lambda condition: patienter(p, condition, 8000)
    garde = lambda: expect(coque).to_have_class('live-shell live-garde')
    rendue = lambda: attendre("!(history.state&&history.state.feuille)")  # la feuille fermée a rendu son entrée d'historique
    feuille = lambda nom: p.locator(f'#live-{nom}')
    ici = entry + '#quran/live-intelligent'

    # ── La garde : six mots, un bouton, rien d'autre. ──
    garde()
    assert js(VISIBLE) == GARDE, js(VISIBLE)
    expect(p.locator('.live-intro, .km-direct, .t-adjust, .live-shell>.live-history, .live-shell>.live-settings')).to_have_count(0)
    expect(p.get_by_role('heading', level=1, name='Direct intelligent')).to_have_count(1)  # le titre reste dit aux lecteurs d'écran
    expect(p.locator('#live-current')).to_have_text('Le micro est inactif.')
    assert js("document.querySelector('#live-current').getBoundingClientRect().width<3")
    b_sessions, b_reglages = p.locator('.live-head [data-live=sessions]'), p.locator('.live-head [data-live=reglages]')
    for bouton, nom in ((p.locator('.live-head a.dg-rond'), 'Retour au Coran'), (b_sessions, 'Mes sessions'), (b_reglages, 'Réglages et confidentialité')):
        expect(bouton).to_be_visible()
        expect(bouton).to_have_attribute('aria-label', nom)
    expect(p.locator('.live-head a.dg-rond')).to_have_attribute('href', '#quran')
    expect(p.locator('a.dg-mode')).to_have_attribute('href', '#kamil')

    # Tout tient dans l'écran, sans défilement, le bouton au milieu et dans l'ordre du dessin.
    assert js('document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1'), 'la garde défile'
    b = {n: js(BOITE, s) for n, s in dict(tete='.live-head', micro='#live-mic', indice='#dg-indice', modes='.dg-modes', fond='.q-space', aura='.dg-aura').items()}
    bas = js("(()=>{const n=document.querySelector('.mobile-nav');return n&&getComputedStyle(n).display!=='none'?n.getBoundingClientRect().top:innerHeight})()")
    assert abs((b['micro']['g'] + b['micro']['d']) / 2 - (b['fond']['g'] + b['fond']['d']) / 2) < 1.500, b
    assert abs(b['micro']['l'] - b['micro']['t']) < 1 and b['micro']['l'] >= 140, b['micro']
    assert b['tete']['b'] <= b['micro']['h'] and b['micro']['b'] < b['indice']['h'] and b['indice']['b'] <= b['modes']['h'] and b['modes']['b'] <= bas + .500, (b, bas)
    assert b['fond']['b'] >= bas - 1, ('le fond ne descend pas jusqu’en bas', b['fond'], bas)
    # L'onde reste entière à l'écran : ses deux points d'arrêt se voient de chaque côté.
    points = js("[...document.querySelectorAll('.dg-pt')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right]})")
    assert len(points) == 2 and all(b['fond']['g'] <= g and d <= b['fond']['d'] for g, d in points), (points, b['fond'])
    assert js("document.querySelectorAll('.dg-onde .dg-b').length") == 20 and js("document.querySelectorAll('.dg-etoile rect').length") == 4
    assert js("getComputedStyle(document.querySelector('.dg-etoile')).animationName") == 'dg-tourne'
    assert 'radial-gradient' in js("getComputedStyle(document.querySelector('.q-space')).backgroundImage")
    # Le texte se lit sur la teinte la plus claire du fond ; le mot du bouton, sur l'or moyen du disque.
    for sel in ('.dg-nom', '#dg-indice', '.dg-mode span', 'button.dg-mode span', '.dg-rond'):
        assert js(CONTRASTE, [sel, [18, 92, 70]]) >= 4.500, (sel, js(CONTRASTE, [sel, [18, 92, 70]]))
    assert js(CONTRASTE, ['#live-mic', [226, 188, 112]]) >= 4.500
    lisible(p, '.live-shell', 'garde')
    vue('garde')

    # ── Les trois modes : Khatm ouvre le Kamil, Prière et TV s'arment pour la prochaine écoute. ──
    priere, tv, indice = p.locator('[data-live=mode][data-mode=prayer]'), p.locator('[data-live=mode][data-mode=focus]'), p.locator('#dg-indice')
    etat = lambda a, c: (expect(priere).to_have_attribute('aria-pressed', a), expect(tv).to_have_attribute('aria-pressed', c))
    etat('false', 'false')
    priere.click()
    etat('true', 'false')
    expect(indice).to_have_text('Mode Prière · le verset en très grand')
    garde()
    assert js(CONTRASTE, ['[data-mode=prayer] span', [218, 181, 106]]) >= 4.500  # le mode armé : texte sombre sur or
    vue('arme')
    tv.click()
    etat('false', 'true')
    expect(indice).to_have_text('Grand écran · pour une télé ou un projecteur')
    tv.click()
    etat('false', 'false')
    expect(indice).to_have_text('Touche pour écouter · Hors ligne')
    assert js('document.documentElement.scrollWidth<=innerWidth+1')

    # ── Les feuilles : elles s'ouvrent de l'en-tête et se ferment de quatre façons, sans quitter l'écran. ──
    js("document.querySelector('.live-shell').__meme=1")
    etape = lambda: js('history.length')
    depart = etape()

    def fermee(nom):
        expect(feuille(nom)).to_be_hidden()
        attendre("!(history.state&&history.state.feuille)")
        assert p.url == ici and js("document.querySelector('.live-shell').__meme===1"), (nom, p.url)
        garde()

    b_sessions.click()
    expect(feuille('sessions')).to_be_visible()
    expect(feuille('sessions').get_by_role('heading', name='Mes sessions')).to_be_visible()
    expect(feuille('sessions')).to_contain_text('Aucune session enregistrée.')
    expect(feuille('sessions').locator('[data-live=export], [data-live=clear]')).to_have_count(2)
    for bouton in ('export', 'clear'):  # rien à exporter ni à effacer : les deux boutons attendent
        expect(feuille('sessions').locator(f'[data-live={bouton}]')).to_be_hidden()
    assert js("history.state.feuille") == 'live-sessions'
    lisible(p, '#live-sessions', 'sessions')
    attendre("document.querySelector('#live-sessions').getAnimations().length===0")  # la feuille a fini de monter
    f = js(BOITE, '#live-sessions')
    assert f['g'] >= -1 and f['d'] <= width + 1 and f['b'] <= height + 1 and f['h'] >= 0, f
    vue('sessions')
    feuille('sessions').get_by_label('Fermer').click()  # 1. la croix
    fermee('sessions')

    b_reglages.click()
    reglages = feuille('reglages')
    expect(reglages).to_be_visible()
    expect(reglages.get_by_role('heading', name='Réglages du Direct')).to_be_visible()
    for action, avant in (('lang-order', 'true'), ('phon', 'false'), ('quiet', 'false')):
        ligne = reglages.locator(f'[data-live={action}]')
        nom = ligne.inner_text()
        expect(ligne).to_have_attribute('aria-pressed', avant)
        ligne.click()
        expect(ligne).to_have_attribute('aria-pressed', 'false' if avant == 'true' else 'true')
        ligne.click()
        expect(ligne).to_have_attribute('aria-pressed', avant)
        assert ligne.inner_text() == nom, (action, nom, ligne.inner_text())  # la ligne garde son nom : seul l'interrupteur bouge
    expect(reglages.locator('[data-live=stop], [data-live=settings]')).to_have_count(0)
    expect(reglages.locator('#live-mode option')).to_have_count(1)
    expect(reglages.locator('#live-mode')).to_have_value('local')
    expect(reglages.locator('#live-mode option')).to_have_text('Modèle coranique embarqué · hors ligne')
    expect(reglages.locator('#live-mode')).to_be_hidden()  # un seul service : pas de liste, son nom en clair
    expect(reglages.locator('#dg-service-nom')).to_have_text('Modèle coranique embarqué · hors ligne')
    assert js("(e=>e.scrollWidth<=e.clientWidth+1)(document.querySelector('#dg-service-nom'))")
    expect(reglages.locator('#live-consent')).to_be_hidden()
    for case in ('#live-save', '#live-wake'):
        reglages.locator(case).check()
        expect(reglages.locator(case)).to_be_checked()
        reglages.locator(case).uncheck()
    lisible(p, '#live-reglages', 'réglages')
    vue('reglages')
    p.keyboard.press('Escape')  # 2. la touche Échap
    fermee('reglages')

    b_reglages.click()
    expect(reglages).to_be_visible()
    reglages.get_by_role('button', name='Comment ça marche ?').click()  # une feuille remplace l'autre, sans empiler les retours
    expect(feuille('help')).to_be_visible()
    expect(reglages).to_be_hidden()
    expect(feuille('help')).to_contain_text('Aucun passage non identifié n’est inventé.')
    lisible(p, '#live-help', 'aide')
    p.go_back()  # 3. le retour d'Android
    fermee('help')

    b_sessions.click()
    expect(feuille('sessions')).to_be_visible()
    p.mouse.click(4, 4)  # 4. un appui à côté de la feuille
    fermee('sessions')
    assert etape() == depart + 1, (depart, etape())  # une seule étape d'historique, réutilisée
    assert not erreurs, erreurs

    # ── Une écoute où rien n'est reconnu ne laisse pas d'écran vide : la garde revient. ──
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active')
    expect(p.locator('#live-mic-label')).to_have_text('Arrêter')
    p.locator('#live-mic').click()
    garde()
    expect(indice).to_have_text('Touche pour écouter · Hors ligne')
    expect(indice).to_have_class('dg-indice')
    assert js(VISIBLE) == GARDE, js(VISIBLE)
    # Le micro refusé en mode Prière : la garde revient aussi, et dit pourquoi.
    priere.click()
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active live-prayer')
    js("casser('not-allowed')")
    garde()
    expect(indice).to_have_text('Le micro n’est pas autorisé pour cette page.')
    expect(indice).to_have_class('dg-indice dg-alerte')
    assert js(CONTRASTE, ['#dg-indice', [18, 92, 70]]) >= 4.500
    etat('true', 'false')  # le mode choisi reste armé pour le prochain essai
    vue('refus')
    # L'application Android, elle, dit quoi faire : sa phrase arrive telle quelle sur la ligne.
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active live-prayer')
    js("casser('Autorise le microphone, puis touche de nouveau le bouton.')")
    garde()
    expect(indice).to_have_text('Autorise le microphone, puis touche de nouveau le bouton.')
    assert js('document.documentElement.scrollHeight<=innerHeight+1'), 'la garde défile avec une phrase longue'
    priere.click()
    js("location.hash='#quran';__voix.length=0")
    expect(p.locator('#live-mic')).to_have_count(0)
    js("location.hash='#quran/live-intelligent';0")
    garde()
    expect(indice).to_have_text('Touche pour écouter · Hors ligne')

    # ── Démarrer avec « Prière » armé : l'écoute s'ouvre directement en mode Prière. ──
    priere.click()
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active live-prayer')
    expect(p.locator('#live-phase')).to_contain_text('Écoute active')
    assert js('__voix') == ['start'], js('__voix')
    expect(p.locator('.prayer-current')).to_have_count(0)
    js(f"souffler('{PASSAGE}',1)")
    en_cours = p.locator('.prayer-current')
    expect(en_cours).to_have_attribute('data-prayer-key', '2:255')
    # Le verset se lit en lignes, coupées aux signes de pause du mushaf : le texte n'a pas changé d'un signe.
    expect(en_cours.locator('.lp-l')).to_have_count(9)
    assert js("document.querySelector('.prayer-current .q-ar').textContent===QuranData.text[261]")
    # La ligne en cours est celle du dernier mot retrouvé (« … ما في السموت ») : deux lignes sont passées, six attendent.
    ici = en_cours.locator('.lp-ici')
    expect(ici).to_have_attribute('data-l', '2')
    expect(en_cours.locator('.lp-lu')).to_have_count(2)
    expect(en_cours.locator('.lp-suite')).to_have_count(6)
    # Devant soi : la suite du verset, puis les versets suivants, marqués comme non reconnus ; rien n'y est allumé.
    expect(p.locator('.prayer-next')).to_have_count(3)
    expect(p.locator('.prayer-next .lp-ici, .prayer-next .lp-lu')).to_have_count(0)
    expect(p.locator('.prayer-next .live-ref small').first).to_have_text('À venir · non reconnu')
    patienter(p, "document.querySelector('#lp-flot').getAnimations().length===0")
    cadre = js("""(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),i=r('.prayer-current .lp-ici'),a=r('.prayer-current .lp-lu:not(.lp-loin)'),
      s=r('.prayer-current .lp-suite'),t=e=>parseFloat(getComputedStyle(document.querySelector(e)).fontSize);
      return {haut:i.top/innerHeight,bas:i.bottom/innerHeight,avant:a.bottom<=i.top+1,apres:s.top>=i.bottom-1,grand:t('.prayer-current .lp-ici')/t('.prayer-current .lp-suite'),
        large:document.querySelector('.live-shell').scrollWidth<=innerWidth+1}})()""")
    # Elle se tient dans le haut de l'écran, en plus grand que le reste ; la ligne d'avant au-dessus, la suite dessous.
    assert .1 < cadre['haut'] < .3 and cadre['bas'] < .62 and cadre['avant'] and cadre['apres'] and cadre['grand'] > 1.5 and cadre['large'], cadre
    # La récitation continue : la ligne en cours avance avec les mots retrouvés, sans rien annoncer de plus.
    js("souffler('وما في الارض من ذا الذي يشفع عنده',2)")
    expect(ici).to_have_attribute('data-l', '3')
    expect(en_cours).to_have_attribute('data-prayer-key', '2:255')
    expect(p.locator('#lp-repere')).to_have_text('Al-Baqara · 2:255')
    # L'écran est rendu au texte : plus de barre d'options, deux ronds dans le coin (les réglages, arrêter).
    expect(p.locator('.live-reader-tools')).to_have_count(0)
    coin = p.locator('.lp-coin')
    assert coin.locator('button').evaluate_all("l=>l.filter(b=>b.offsetParent).map(b=>b.dataset.live+' '+b.getAttribute('aria-label'))") == [
        'reglages Réglages et confidentialité', 'prayer-stop Arrêter l’écoute']
    assert js("[...document.querySelectorAll('.lp-coin button')].filter(b=>b.offsetParent).every(b=>{const r=b.getBoundingClientRect();return r.width>=43.5&&r.height>=43.5&&r.right<=innerWidth&&r.top>=0})")
    patienter(p, "document.querySelector('#lp-flot').getAnimations().length===0")
    vue('priere')
    # Les options de lecture sont dans la feuille des réglages : chaque ligne garde son nom, seul son état change.
    coin.locator('[data-live=reglages]').click()
    lecture = feuille('reglages')
    expect(lecture).to_be_visible()
    expect(lecture.locator('[data-live=prayer]')).to_have_attribute('aria-pressed', 'true')
    expect(lecture.locator('[data-live=prayer]')).to_have_text('Mode Prière')
    expect(lecture.locator('[data-live=focus]')).to_have_attribute('aria-pressed', 'false')
    langue = lecture.locator('[data-live=language]')
    for dit, cache in (('Français seul', '.q-ar'), ('Arabe seul', '.live-fr'), ('Arabe + français', '')):
        langue.click()
        expect(lecture.locator('#live-language')).to_have_text(dit)
        if cache:
            expect(en_cours.locator(cache).first).to_be_hidden()
    taille = lambda: js("parseFloat(document.querySelector('#lp-flot').style.getPropertyValue('--fit'))")
    avant = taille()
    lecture.get_by_label('Agrandir le texte').click()
    assert taille() > avant, (avant, taille())
    lecture.get_by_label('Réduire le texte').click()
    assert taille() == avant, (avant, taille())
    lisible(p, '#live-reglages', 'réglages en mode Prière')
    vue('priere-reglages')
    lecture.get_by_label('Fermer').click()
    expect(lecture).to_be_hidden()
    rendue()
    expect(coque).to_have_class('live-shell live-active live-prayer')  # une feuille ouverte puis fermée n'arrête pas l'écoute
    coin.locator('[data-live=prayer-stop]').click()
    expect(p.locator('#live-phase')).to_contain_text('Session terminée')
    # Micro arrêté : le bouton pour reprendre est sous les yeux, le dernier repère reste dessous ; la croix quitte le mode Prière.
    expect(en_cours).to_have_attribute('data-prayer-key', '2:255')
    assert js("document.querySelector('.live-shell').scrollTop") == 0
    quitter = coin.locator('[data-live=prayer]')
    expect(quitter).to_be_visible()
    expect(coin.locator('[data-live=prayer-stop]')).to_be_hidden()
    expect(quitter).to_have_attribute('aria-label', 'Quitter le mode Prière')
    quitter.click()
    expect(coque).to_have_class('live-shell')  # ni garde, ni écoute, ni prière : les passages retrouvés
    expect(feuille('reglages').locator('[data-live=prayer]')).to_have_attribute('aria-pressed', 'false')
    expect(coin).to_be_hidden()
    expect(p.locator('.dg-aura, #dg-indice, .dg-modes')).to_have_count(3)
    for cache in ('.dg-aura', '#dg-indice', '.dg-modes', '.t-signal'):
        expect(p.locator(cache)).to_be_hidden()
    expect(p.locator('.t-recap')).to_be_visible()
    expect(p.locator('.t-recap strong')).to_have_css('color', 'rgb(18, 61, 52)')
    m = js(BOITE, '#live-mic')
    assert 100 <= m['l'] <= 120 and abs(m['l'] - m['t']) < 1, m
    assert js("document.querySelector('#live-current').getBoundingClientRect().width<3")
    lisible(p, '.live-shell', 'après l’écoute')
    js('scrollTo(0,0)')
    vue('apres')

    # ── Revenir : la garde est de retour, avec un seul lien de plus vers la dernière écoute. ──
    js("location.hash='#quran'")
    expect(p.locator('#live-mic')).to_have_count(0)
    js("location.hash='#quran/live-intelligent'")
    garde()
    etat('false', 'false')
    assert js(VISIBLE) == GARDE[:5] + ['Revoir la dernière écoute'] + GARDE[5:], js(VISIBLE)
    assert js('document.documentElement.scrollHeight<=innerHeight+1'), 'la garde défile avec le lien'
    lisible(p, '.live-shell', 'garde au retour')
    vue('retour')
    p.get_by_role('button', name='Revoir la dernière écoute').click()
    expect(coque).to_have_class('live-shell')
    expect(p.locator('.t-recap')).to_be_visible()
    expect(p.locator('.live-verse').first).to_contain_text('2:255')

    # ── Démarrer sans mode : l'écoute ordinaire ; une feuille ouverte pendant l'écoute ne l'arrête pas. ──
    js("location.hash='#quran';0")
    expect(p.locator('#live-mic')).to_have_count(0)
    js("location.hash='#quran/live-intelligent';__voix.length=0")
    garde()
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active')
    expect(p.locator('#live-phase')).to_contain_text('Écoute active')
    js(f"souffler('{PASSAGE}',1)")
    expect(p.locator('.live-verse').first).to_contain_text('2:255')
    b_reglages.click()
    expect(reglages).to_be_visible()
    reglages.locator('[data-live=phon]').click()
    expect(p.locator('.live-feed .q-ph').first).to_be_attached()
    reglages.get_by_label('Fermer').click()
    expect(reglages).to_be_hidden()
    expect(coque).to_have_class('live-shell live-active')
    assert js('__voix') == ['start'], js('__voix')
    # L'écoute ordinaire lit aussi ligne à ligne : la carte du verset en cours, puis la suite, sans barre d'options au-dessus.
    carte = p.locator('#live-feed>.live-verse').first
    expect(carte.locator('.lp-l')).to_have_count(9)
    expect(carte.locator('.lp-ici')).to_have_attribute('data-l', '2')
    assert js("document.querySelector('#live-feed>.live-verse .q-ar').textContent===QuranData.text[261]")
    expect(p.locator('.live-upnext .live-up')).to_have_count(3)
    expect(p.locator('.live-upnext .lp-ici, .live-upnext .lp-lu')).to_have_count(0)
    assert js("[...document.querySelectorAll('.live-upnext .q-ar')].map(e=>e.textContent).join('|')===QuranData.text.slice(262,265).join('|')")
    expect(p.locator('.live-reader-tools, .lp-coin button:visible, #lp-repere:visible')).to_have_count(0)
    vue('ecoute')
    js("casser('network')")  # l'écoute se coupe après un passage : on reste sur les passages, et la raison se lit sous le bouton
    expect(coque).to_have_class('live-shell')
    expect(p.locator('.t-recap')).to_be_visible()
    expect(p.locator('#live-current')).to_have_text('Le service vocal ne répond pas.')
    assert js("document.querySelector('#live-current').getBoundingClientRect().width>60")
    lisible(p, '.live-shell', 'après une coupure')
    b_sessions.click()
    expect(feuille('sessions').get_by_role('button', name='Exporter la dernière session')).to_be_visible()
    expect(feuille('sessions').locator('[data-live=clear]')).to_be_hidden()  # rien n'a été gardé : rien à effacer
    feuille('sessions').get_by_label('Fermer').click()
    expect(feuille('sessions')).to_be_hidden()

    # ── Garder ses sessions : l'interrupteur des réglages, puis la session dans la feuille, qu'on peut retirer. ──
    b_reglages.click()
    reglages.locator('#live-save').check()
    reglages.get_by_label('Fermer').click()
    expect(reglages).to_be_hidden()
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active')
    js(f"souffler('{PASSAGE}',1)")
    expect(p.locator('.live-verse').first).to_contain_text('2:255')
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell')
    b_sessions.click()
    gardees = feuille('sessions').locator('#live-history-list details')
    expect(gardees).to_have_count(1)
    assert gardees.locator('summary').inner_text().endswith(' · 1 passage'), gardees.locator('summary').inner_text()
    expect(feuille('sessions').locator('[data-live=clear]')).to_be_visible()
    gardees.locator('summary').click()
    lisible(p, '#live-sessions', 'sessions gardées')
    vue('sessions-gardees')
    # Un lien suivi depuis la feuille : on part lire le verset, et « retour » ramène droit à la garde, sans entrée morte dans l'historique.
    longueur = js('history.length')
    gardees.get_by_role('link', name='Lire le verset').click()
    attendre("location.hash==='#quran/2:255'")
    expect(p.locator('#live-mic')).to_have_count(0)
    assert js('history.length') == longueur and not js('!!(history.state&&history.state.feuille)'), (js('history.length'), longueur)
    p.go_back()
    garde()
    assert js("location.hash") == '#quran/live-intelligent' and not js('!!(history.state&&history.state.feuille)')
    expect(feuille('sessions')).to_be_hidden()
    b_sessions.click()
    expect(gardees).to_have_count(1)
    gardees.locator('summary').click()
    gardees.locator('[data-live=delete-history]').click()
    expect(gardees).to_have_count(0)
    expect(feuille('sessions').locator('[data-live=clear]')).to_be_hidden()
    feuille('sessions').get_by_label('Fermer').click()
    expect(feuille('sessions')).to_be_hidden()
    rendue()

    # ── « TV » armé : l'écoute s'ouvre en grand écran. ──
    js("location.hash='#quran';0")
    expect(p.locator('#live-mic')).to_have_count(0)
    js("location.hash='#quran/live-intelligent';0")
    garde()
    tv.click()
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-active live-reader-focus')
    grand = feuille('reglages').locator('[data-live=focus]')
    expect(grand).to_have_attribute('aria-pressed', 'true')
    js(f"souffler('{PASSAGE}',1)")
    expect(p.locator('.live-verse').first).to_contain_text('2:255')
    p.locator('#live-mic').click()
    expect(coque).to_have_class('live-shell live-reader-focus')  # les passages restent en grand après l'écoute
    # On en sort par l'interrupteur « Grand écran » des réglages : la feuille se referme sur le choix.
    b_reglages.click()
    expect(grand).to_have_text('Grand écran')
    grand.click()
    expect(feuille('reglages')).to_be_hidden()
    expect(coque).to_have_class('live-shell')
    rendue()

    # ── Les trois thèmes de l'application ne changent pas la garde : le Direct garde sa nuit émeraude. ──
    js("location.hash='#quran';0")
    expect(p.locator('#live-mic')).to_have_count(0)
    js("location.hash='#quran/live-intelligent';0")
    garde()
    for theme in THEMES:
        poser_theme(p, theme)
        p.wait_for_timeout(80)
        assert js(CONTRASTE, ['.dg-nom', [18, 92, 70]]) >= 4.500 and js(CONTRASTE, ['#dg-indice', [18, 92, 70]]) >= 4.500, theme
        lisible(p, '.live-shell', 'garde ' + theme)
        b_reglages.click()
        expect(reglages).to_be_visible()
        lisible(p, '#live-reglages', 'réglages ' + theme)
        reglages.get_by_label('Fermer').click()
        expect(reglages).to_be_hidden()
    assert not erreurs, erreurs
    p.close()

    # ── Sans le moteur de l'application (aperçu dans un navigateur) : la garde le dit sur sa ligne, et reste. ──
    p, erreurs = ouvrir(voix=False)
    expect(p.locator('#dg-indice')).to_have_text('Touche pour écouter')
    p.locator('[data-live=mode][data-mode=prayer]').click()
    p.locator('#live-mic').click()
    expect(p.locator('#dg-indice')).to_have_text('Le Direct écoute dans l’application Android. Ici, tu peux analyser un texte depuis les réglages.')
    expect(p.locator('#dg-indice')).to_have_class('dg-indice dg-alerte')
    expect(p.locator('.live-shell')).to_have_class('live-shell live-garde')  # ni prière ni écoute : rien n'a démarré
    assert p.evaluate(CONTRASTE, ['#dg-indice', [18, 92, 70]]) >= 4.500
    lisible(p, '.live-shell', 'garde sans moteur')
    capture(p, f'dg-sans-moteur-{width}')
    assert not erreurs, erreurs
    p.close()

    # ── L'autre écoute (« Écoute continue ») porte la même garde, avec son choix de service dans les réglages. ──
    p, erreurs = ouvrir(voix=False, chemin='quran/live')
    assert p.evaluate(VISIBLE) == ['TURÂTH', '·', 'ÉCOUTE', 'Démarrer', 'Touche pour écouter', 'Khatm', 'Prière', 'TV'], p.evaluate(VISIBLE)
    p.locator('.live-head [data-live=reglages]').click()
    expect(p.locator('#live-reglages #live-mode option')).to_have_count(2)
    expect(p.locator('#live-reglages #live-mode')).to_be_visible()
    expect(p.locator('#live-reglages #dg-service-nom')).to_be_hidden()
    expect(p.locator('#live-reglages label.dg-seul')).to_have_count(0)
    expect(p.locator('#live-reglages #live-consent')).to_be_visible()
    lisible(p, '#live-reglages', 'réglages de l’écoute continue')
    assert not erreurs, erreurs
    p.close()

    # ── Mouvement réduit : plus aucune animation, le dessin reste. ──
    p, erreurs = ouvrir(reduced_motion='reduce')
    assert p.evaluate("[...document.querySelectorAll('.dg-aura,.dg-aura *')].every(e=>getComputedStyle(e).animationName==='none')")
    expect(p.locator('.dg-aura')).to_be_visible()
    assert not erreurs, erreurs
    p.close()

    # ── Interface agrandie (affichage basse vision) : la garde tient toujours d'un seul tenant, ses trois modes entiers, et ses feuilles dans l'écran. ──
    for taille in ('1.3', '1.5'):
        p, erreurs = ouvrir()
        p.evaluate("location.hash='#affichage'")
        p.locator(f'input[name=lv-zoom][value="{taille}"]').check()
        p.evaluate("location.hash='#quran/live-intelligent'")
        expect(p.locator('.live-shell')).to_have_class('live-shell live-garde')
        patienter(p, FONDU)
        assert p.evaluate("getComputedStyle(document.body).zoom") == taille
        assert not p.evaluate(AGRANDI), (taille, p.evaluate(AGRANDI))
        assert p.evaluate(VISIBLE)[-5:] == GARDE[-5:], p.evaluate(VISIBLE)
        lisible(p, '.live-shell', f'garde agrandie {taille}')
        capture(p, f'dg-agrandi-{taille}-{width}')
        p.locator('.live-head [data-live=reglages]').click()
        expect(p.locator('#live-reglages')).to_be_visible()
        patienter(p, "document.querySelector('#live-reglages').getAnimations().length===0")
        f = p.evaluate(BOITE, '#live-reglages')
        assert f['g'] >= -1 and f['d'] <= width + 1 and f['h'] >= 0 and f['b'] <= height + 1, (taille, f)
        assert p.evaluate("document.querySelector('#live-reglages').scrollWidth<=document.querySelector('#live-reglages').clientWidth+1"), taille
        assert p.evaluate("(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height>10)(document.querySelector('#dg-service-nom'))"), taille  # le nom du service entier
        lisible(p, '#live-reglages', f'réglages agrandis {taille}')
        capture(p, f'dg-agrandi-reglages-{taille}-{width}')
        p.locator('#live-reglages [data-live=fermer]').click()
        expect(p.locator('#live-reglages')).to_be_hidden()
        assert not erreurs, erreurs
        p.close()
