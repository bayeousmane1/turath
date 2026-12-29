"""L'Apprentissage dans la page livrée : choisir un passage, écouter, réciter au micro, se faire souffler, réviser, régler.
Le micro et les récitants sont remplacés par des doublures : les fenêtres du micro viennent de vraies récitations (essais/seances.json)."""
import re
import json
import subprocess
from pathlib import Path

from controles import THEMES, attendre, lisible, poser_theme
from playwright.sync_api import expect

SEANCES = {s['id']: s['fenetres'] for s in json.loads((Path(__file__).parent / 'essais/seances.json').read_text(encoding='utf-8'))}
DOUBLURES = """
window.__voix=[];window.__sons=[];
window.TurathNativeVoice={onmessage:null,postMessage(j){const m=JSON.parse(j);__voix.push(m);
  const dire=o=>setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(o)}),0);
  if(m.action==='start')dire({event:'start'});else if(m.action==='finish')dire({event:'end'})}};
window.__dire=f=>TurathNativeVoice.onmessage({data:JSON.stringify({event:'result',windowId:f[0],boundary:f[1],final:f[1]!=='partial',
  audioMs:Math.round((f[3]-f[2])*1000),decodeMs:0,finMs:Math.round(f[3]*1000),text:f[4],temps:f[5]})});
window.__jouer=(l,pas)=>new Promise(r=>{let i=0;const f=()=>{if(i>=l.length)return r();__dire(l[i++]);setTimeout(f,pas)};f()});
window.Audio=class extends EventTarget{constructor(u){super();if(u)__sons.push(u);this.duration=2;this.playbackRate=1;this.currentTime=0;this.paused=true;this.readyState=0}
  play(){this.t=setTimeout(()=>this.onended&&this.onended(),40);return Promise.resolve()}pause(){clearTimeout(this.t)}load(){}removeAttribute(){}};
"""
MEMOIRE = "JSON.parse(localStorage.getItem('turath.apprendre.1')||'{}')"


def check_apprendre(browser, route, entry, width, height, capture):
    contexte = browser.new_context(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
    contexte.add_init_script(DOUBLURES)
    page = contexte.new_page()
    page.set_default_timeout(6000)
    erreurs, dehors = [], []
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: dehors.append(r.url) if r.url.startswith('http') and not r.url.startswith('https://appassets.androidplatform.net/') else None)
    page.route('**/*', route)
    carte, texte, etat_micro = page.locator('#ap-carte'), page.locator('#ap-texte'), page.locator('#ap-micro-etat')
    caches = page.locator('#ap-texte .ap-cache')
    jouer = lambda nom, pas=6, de=0, a=1e9: page.evaluate('([l,p])=>__jouer(l,p)', [[f for f in SEANCES[nom] if de < f[3] <= a], pas])

    # Les anciens écrans de révision mènent ici, et rien n'est écrit tant qu'on n'a rien appris.
    page.goto(entry + '#revision')
    attendre(page, "location.hash==='#apprendre/revisions'")
    assert page.evaluate("localStorage.getItem('turath.apprendre.1')") is None
    page.goto(entry + '#apprendre')
    expect(page.locator('.ap h1')).to_have_text('Apprentissage')
    expect(page.locator('.ap-debut h2')).to_have_text('Que veux-tu apprendre ?')
    expect(page.locator('.ap-lampe')).to_be_hidden()
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '.ap', f'accueil {theme} {width}')
    poser_theme(page, 'ivory')
    capture(page, f'Apprendre-debut-{width}')

    # Un passage court, d'un appui : d'abord écouter.
    page.locator('.ap-choix [data-s="67"]').click()
    expect(page.locator('#ap-ou')).to_have_text('Al-Mulk · verset 1 / 30')
    attendre(page, "document.querySelectorAll('#ap-texte .ap-m').length>5")
    n = page.locator('#ap-texte .ap-m').count()
    assert caches.count() == 0
    assert page.locator('.ap-chips button').count() == 5
    page.locator('[data-ap=ecouter]').click()
    assert page.evaluate('__sons') == ['https://verses.quran.foundation/Minshawi/Murattal/mp3/067001.mp3']
    expect(page.locator('[data-ap=ecouter]')).to_have_attribute('aria-pressed', 'true')
    page.locator('[data-ap=ecouter]').click()
    expect(page.locator('[data-ap=ecouter]')).to_have_attribute('aria-pressed', 'false')
    page.locator('[data-ap=vitesse]').click()
    expect(page.locator('[data-ap=vitesse]')).to_have_text('1,15×')
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '.ap', f'carte {theme} {width}')
    poser_theme(page, 'ivory')
    capture(page, f'Apprendre-{width}')

    # À l'aveugle : tout est caché ; toucher révèle, l'indice donne d'abord une lettre.
    page.locator('[data-ap=niveaux]').click()
    page.get_by_role('button', name='À l’aveugle').click()
    attendre(page, f"document.querySelectorAll('#ap-texte .ap-cache').length==={n}")
    expect(page.locator('[data-ap=niveaux]')).to_contain_text('À l’aveugle')
    texte.click()
    assert caches.count() == n - 1
    page.locator('[data-ap=indice]').click()
    assert caches.count() == n - 1 and page.locator('#ap-texte .ap-cache[data-l]').count() == 1
    page.locator('[data-ap=indice]').click()
    assert caches.count() == n - 2 and page.locator('#ap-texte .ap-aide').count() == 1
    capture(page, f'Apprendre-aveugle-{width}')

    # Au micro : les mots se révèlent au fil de la voix, et un verset bien dit enchaîne sur le suivant.
    page.locator('.ap-chips [data-n="1"]').click()
    attendre(page, f"document.querySelectorAll('#ap-texte .ap-cache').length==={n}")
    page.locator('[data-ap=micro]').click()
    expect(etat_micro).to_have_text('Je t’écoute…')
    assert page.evaluate('__voix.at(-1)') == {'action': 'start', 'local': True, 'suivi': True}
    jouer('mulk', 5, 0, 6)
    assert page.locator('#ap-texte .ap-vu').count() >= 4, 'les mots dits se révèlent'
    expect(page.locator('#ap-ou')).to_have_text('Al-Mulk · verset 1 / 30')
    capture(page, f'Apprendre-voix-{width}')
    jouer('mulk', 9, 6)
    expect(page.locator('#ap-ou')).to_have_text('Al-Mulk · verset 5 / 30')
    expect(page.locator('#ap-verdict')).to_contain_text('Passage récité. Rien à signaler.')
    appris = page.evaluate(MEMOIRE)
    assert sorted(appris['versets']) == ['67:1', '67:2', '67:3', '67:4', '67:5'], appris['versets']
    assert sum(appris['jours'].values()) == 5
    assert page.evaluate('__voix.at(-1).action') == 'finish'
    expect(page.locator('.ap-lampe')).to_have_text('1 j')
    capture(page, f'Apprendre-recite-{width}')

    # Récité ailleurs dans le Coran : rien n'est validé, l'endroit est proposé.
    page.locator('.ap-chips [data-n="2"]').click()
    attendre(page, "document.querySelector('#ap-ou').textContent.includes('verset 2 ')")
    page.locator('[data-ap=micro]').click()
    expect(etat_micro).to_have_text('Je t’écoute…')
    jouer('kahf-b', 3)
    expect(page.locator('#ap-ailleurs')).to_contain_text('Tu sembles réciter Al-Kahf')
    assert page.locator('#ap-texte .ap-vu').count() == 0
    lisible(page, '.ap', f'ailleurs {width}')
    page.locator('[data-ap=micro]').click()

    # Tout le passage d'un trait : un verset sauté est signalé, sans le mot « faute », et se corrige.
    page.goto(entry + '#apprendre')
    page.get_by_role('button', name='Lancer').click()
    attendre(page, "location.hash==='#apprendre/recitation'")
    expect(page.locator('#ap-titre')).to_have_text('Al-Mulk 1–5')
    expect(etat_micro).to_have_text('Je t’écoute…')
    jouer('oubli-verset', 4)
    verdict = page.locator('#ap-verdict')
    expect(verdict).to_contain_text('Un endroit à vérifier')
    expect(verdict.locator('.ap-endroits li')).to_have_count(1)
    expect(verdict.locator('.ap-endroits li')).to_contain_text('67 : 3')
    expect(verdict).to_contain_text('Je n’ai pas entendu ces mots')
    assert 'faute' not in page.locator('.ap').inner_text().lower() and 'erreur' not in page.locator('.ap').inner_text().lower()
    assert page.evaluate(MEMOIRE)['versets']['67:3'][0] < page.evaluate(MEMOIRE)['versets']['67:1'][0], 'le verset sauté reviendra plus tôt'
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '.ap', f'verdict {theme} {width}')
    poser_theme(page, 'ivory')
    verdict.scroll_into_view_if_needed()
    capture(page, f'Apprendre-verdict-{width}')
    page.evaluate("window.TurathShare={postMessage:s=>{window.partage=s}}")
    verdict.get_by_role('button', name='C’était juste').click()
    expect(verdict).to_contain_text('Rien à signaler')
    assert page.evaluate(MEMOIRE)['versets']['67:3'][0] >= page.evaluate(MEMOIRE)['versets']['67:1'][0]
    verdict.get_by_role('button', name='Terminer').click()
    attendre(page, "location.hash==='#apprendre'")

    # Les révisions : la carte de la mémoire, ce qui vient, et ce qu'on connaît déjà.
    page.goto(entry + '#apprendre/revisions')
    expect(page.locator('.ap-juz li[data-etat]:not([data-etat=""])')).to_have_count(1)
    expect(page.locator('.ap-legende').last).to_contain_text('5 versets suivis')
    page.locator('.ap-deja summary').click()
    page.locator('#ap-sourate').select_option('78')
    page.locator('#ap-deja button[type=submit]').click()
    expect(page.locator('.ap-liste li').first).to_contain_text('An-Naba')
    assert len(page.evaluate(MEMOIRE)['versets']) == 45
    for theme in THEMES:
        poser_theme(page, theme)
        lisible(page, '.ap', f'révisions {theme} {width}')
    poser_theme(page, 'ivory')
    capture(page, f'Apprendre-revisions-{width}')
    page.locator('.ap-liste [data-ap=reviser]').first.click()
    attendre(page, "location.hash==='#apprendre/recitation'")
    expect(page.locator('#ap-titre')).to_contain_text('An-Naba')
    attendre(page, "document.querySelectorAll('#ap-texte .ap-cache').length>20")
    page.locator('.ap-tete .ap-carre').first.click()
    attendre(page, "location.hash==='#apprendre/revisions'")
    assert page.evaluate('__voix.at(-1).action') == 'stop', 'quitter l’écran coupe le micro'

    # Les réglages : Warsh change le texte et les récitants ; l'objectif est facultatif.
    page.goto(entry + '#apprendre/reglages')
    page.get_by_role('button', name='Warsh', exact=True).click()
    page.get_by_role('button', name='5', exact=True).last.click()
    expect(page.locator('.ap-regle').nth(1)).to_contain_text('Ibrahim ad-Dosary')
    lisible(page, '.ap', f'réglages {width}')
    capture(page, f'Apprendre-reglages-{width}')
    page.goto(entry + '#apprendre/2:3-5')
    attendre(page, "location.hash==='#apprendre'")
    expect(page.locator('#ap-ou')).to_have_text('Al-Baqara · verset 3 / 286')
    expect(page.locator('.ap-objectif')).to_contain_text('Objectif du jour · 5 / 5 versets')
    attendre(page, "document.querySelectorAll('#ap-texte .ap-m').length>0")
    page.locator('[data-ap=ecouter]').click()
    assert page.evaluate('__sons.at(-1)') == 'https://everyayah.com/data/warsh/warsh_ibrahim_aldosary_128kbps/002003.mp3'
    page.locator('[data-ap=ecouter]').click()
    warsh = texte.text_content()
    page.goto(entry + '#apprendre/choisir')
    expect(page.locator('#ap-choisir [name=lecture][value=w]')).to_be_checked()
    lisible(page, '.ap', f'choisir {width}')
    page.locator('#ap-choisir [name=lecture][value=h]').check(force=True)
    page.locator('#ap-de').fill('9')
    page.locator('#ap-a').fill('3')
    page.locator('#ap-choisir button[type=submit]').click()
    assert page.evaluate("document.querySelector('#ap-a').validationMessage") == 'Le dernier verset doit suivre le premier.'
    page.locator('#ap-de').fill('3')
    page.locator('#ap-a').fill('5')
    page.locator('#ap-choisir button[type=submit]').click()
    attendre(page, "location.hash==='#apprendre'")
    attendre(page, "document.querySelectorAll('#ap-texte .ap-m').length>0")
    assert 'يُومِنُونَ' in warsh and 'يُؤْمِنُونَ' in texte.text_content(), 'Hafs et Warsh ne s’écrivent pas pareil'

    # L'accueil, la recherche et la sauvegarde connaissent la rubrique.
    page.goto(entry + '#home')
    expect(page.locator('.ap-rappel')).to_contain_text('à revoir aujourd’hui')
    page.goto(entry + '#parametres')
    page.evaluate("window.TurathSave={postMessage:s=>{window.copie=s}}")
    page.get_by_role('button', name='Sauvegarder').click()
    attendre(page, '!!window.copie')
    copie = page.evaluate('window.copie')
    assert len(json.loads(copie)['contenu']['apprentissage']['versets']) == 45
    page.goto(entry + '#apprendre/reglages')
    page.get_by_role('button', name='Effacer mon apprentissage').click()
    page.get_by_role('button', name='Toucher encore pour tout effacer').click()
    assert page.evaluate(MEMOIRE)['versets'] == {}
    page.goto(entry + '#parametres')
    page.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()})
    expect(page.locator('.rg-venu')).to_contain_text('Apprentissage : 45 versets suivis')
    dit = page.locator('.rg-venu ul').inner_text()
    assert not re.search(r'(?<!\d)0 ', dit), ('la sauvegarde dit ce qu’elle contient, et rien de ce qu’elle ne contient pas', dit)
    # Une rubrique dont une partie est vide ne la cite pas non plus. Les règles de l'application composent elles-mêmes ce fichier.
    autre = subprocess.run(['node', '-e', """const D=require('./douas/coeur.js'),C=require('./calendrier/coeur.js'),un=D.ajouter(D.vide(),{t:'x'},Date.now());
      require('./edition/sauvegarde.js').composer({ecoute:{file:[{t:'s',s:1}],listes:[]},douas:{v:1,carnet:D.exaucer(un.m,un.id,'',Date.now()).m},calendrier:C.basculer(C.vide(),'islam')})
       .then(t=>process.stdout.write(t))"""], cwd=Path(__file__).resolve().parents[1], check=True, capture_output=True).stdout
    page.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': autre})
    expect(page.locator('.rg-venu')).to_contain_text('Écoute')
    dit = page.locator('.rg-venu ul').inner_text()
    assert sorted(dit.split('\n')) == ['Calendrier : tes réglages', 'Carnet de douas : 1 intention exaucée', 'Écoute : 1 piste à suivre'], dit
    page.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': copie.encode()})
    expect(page.locator('.rg-venu')).to_contain_text('Apprentissage : 45 versets suivis')
    page.locator('.rg-venu').get_by_role('button', name='Restaurer').click()
    expect(page.locator('.rg-ok')).to_be_visible()
    assert len(page.evaluate(MEMOIRE)['versets']) == 45

    assert not erreurs, erreurs
    assert not dehors, dehors
    contexte.close()
