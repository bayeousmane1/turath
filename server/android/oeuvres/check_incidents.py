"""Ajouter des œuvres quand tout ne va pas droit : on s'en va pendant que l'appareil travaille, l'application se ferme, la place manque, le clavier couvre l'écran.
Rien de ce qu'on a écrit ne se perd, rien ne double, et l'écran le dit. Une seule taille : c'est la suite des gestes que l'on éprouve ici."""
import json

from controles import pose

from oeuvres.check_ajout import ENFANT, GARDE, Ecran, son, sous_titres, texte, vers

# L'appareil traîne : relire une œuvre, ou l'écrire, prend tant de millisecondes de plus.
TENIR = """ms=>{const P=IDBObjectStore.prototype,vrais=window.__vrais??={get:P.get,put:P.put};window.tenue=false;for(const op of ['get','put'])P[op]=function(...x){const r=vrais[op].apply(this,x);
  if(ms&&this.name==='textes'){const fin=performance.now()+ms,tenir=()=>{window.tenue=true;if(performance.now()<fin)vrais.get.call(this,'').onsuccess=tenir};tenir()}return r}}"""
# Plus de place : l'appareil le dit après coup, une fois l'écriture demandée.
PLEIN = """oui=>{const vrai=window.__put??=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=!oui?vrai:function(...x){const r=vrai.apply(this,x),t=this.transaction;
  r.addEventListener('success',()=>{Object.defineProperty(t,'error',{value:new DOMException('Quota exceeded.','QuotaExceededError'),configurable:true});t.abort()});return r}}"""
# Chaque fichier choisi se lit en tant de millisecondes.
LIRE_LENTEMENT = "ms=>{const vrai=window.__text??=Blob.prototype.text;Blob.prototype.text=async function(){await new Promise(ok=>setTimeout(ok,ms));return vrai.call(this)}}"
# Les titres de la liste, telle que l'appareil la garde pour la prochaine ouverture.
EN_ATTENTE = """()=>new Promise(ok=>{const o=indexedDB.open('turath-oeuvres-1');o.onsuccess=()=>{const r=o.result.transaction('partiels').objectStore('partiels').get('ajout');
  r.onsuccess=()=>{o.result.close();ok((r.result?.lot.oeuvres||[]).map(x=>x.champs.titre))}}})"""
REGLAGES_PLEINS = "()=>{let n=0;for(let t=4194304;t>=1;t>>=1)try{while(true)localStorage.setItem('plein'+n++,'x'.repeat(t))}catch{}}"


def titres(e):
    return sorted(d['f']['titre'] for d in e.p.evaluate(GARDE)[0])


def corriger(e, i, *moities):
    """Un vers se corrige dans sa feuille."""
    e.toucher(f'editer:{i}')
    for k, s in enumerate(moities):
        e.p.fill(f'#oe-champ{k}', s)
    e.toucher(f'valider:{i}')
    pose(e.p)


def en_partant(e):
    """On s'en va pendant que l'appareil enregistre, ou pendant qu'il lit : chaque œuvre s'enregistre une fois, et le compte est bon."""
    p = e.p
    e.depart()
    e.choisir(('Le verger.txt', texte(31, 3, 'Le verger')))
    p.wait_for_selector('.oe-reconnue')
    p.evaluate(TENIR, 1500)
    e.toucher('sauver')
    e.attendre("window.tenue&&document.querySelector('[data-oe=sauver]').textContent==='Enregistrement…'")
    e.retour()
    assert 'J’enregistre' in e.lire('#oe-cours')
    noms = ['La grange', 'La haie', 'Le lavoir', 'Le portail']
    e.choisir((noms[0] + '.txt', texte(32, 3, noms[0])))
    p.wait_for_selector('.oe-reconnue')
    assert e.lire('#status') == 'Œuvre enregistrée sur cet appareil.' and titres(e) == ['Le verger'], (e.lire('#status'), titres(e))
    e.retour()

    # Quatre à la suite, et un détour par la bibliothèque.
    p.evaluate(TENIR, 0)
    e.choisir(*((n + '.txt', texte(32 + k, 3, n)) for k, n in enumerate(noms) if k))
    e.cartes(4)
    p.evaluate(TENIR, 300)
    e.toucher('tout')
    e.dit('2 sur 4', '#oe-cours')
    e.aller('oeuvres')
    p.wait_for_selector('.oe-ligne')
    e.aller('oeuvres/ajouter')
    e.dit('4 œuvres ajoutées', '.oe-faites')
    assert titres(e) == sorted([*noms, 'Le verger']), titres(e)

    # Un lot se lit ; pendant ce temps, une correction s'enregistre, et on la quitte avant la fin.
    p.evaluate(TENIR, 0)
    p.evaluate(LIRE_LENTEMENT, 700)
    e.choisir(*((f'Porte {n}.txt', texte(36 + n, 3, f'Porte {n}')) for n in range(1, 6)))
    e.aller('oeuvres')
    p.locator('.oe-ligne a', has_text='Le verger').click()
    p.wait_for_selector('#oe-v0')
    page = p.evaluate('location.hash')
    e.aller(page + '/texte')
    p.wait_for_selector('.oe-reconnue')
    corriger(e, 0, ENFANT)
    p.evaluate(TENIR, 700)
    e.toucher('sauver')
    e.attendre('window.tenue')
    e.retour()
    assert 'pas enregistrées' not in e.lire('#status'), e.lire('#status')
    e.attendre(f"document.querySelector('#oe-v0')?.textContent.includes({json.dumps(ENFANT)})")
    assert e.garde('Le verger')['f']['vers'][0][0] == ENFANT
    p.evaluate(TENIR, 0)
    e.aller(page + '/texte')
    p.wait_for_selector('.oe-reconnue')
    assert 'Tes corrections sont là' not in e.lire('#oe-page')
    e.aller('oeuvres/ajouter')
    e.cartes(5)
    vider(e)

    # Une carte ouverte pendant la lecture : le texte entier arrive après son extrait, et l'écran le montre.
    e.choisir(('La cour, extrait.txt', texte(42, 2, 'La cour')), ('Le toit.txt', texte(43, 3, 'Le toit')), ('La cour.txt', texte(42, 5, 'La cour')))
    p.locator('.oe-oeuvre a', has_text='La cour').click()
    p.wait_for_selector('.oe-reconnue')
    assert p.locator('#oe-nombre').text_content() == '2 vers reconnus'
    e.dit('Un de tes fichiers vient de compléter cette œuvre.', '#status')
    assert p.locator('#oe-nombre').text_content() == '5 vers reconnus' and p.locator('.oe-lu').count() == 5
    e.toucher('editer:4')
    assert e.valeurs('champ0 champ1') == list(vers(42, 5)[4])
    e.retour()
    p.evaluate(LIRE_LENTEMENT, 0)
    e.retour()
    e.cartes(2)
    vider(e)


def vider(e):
    e.p.locator('[data-oe=abandon]').dblclick()
    assert e.lire('[data-oe="abandon:oui"]') == 'Toucher encore pour tout retirer de cette liste', 'deux touchers trop rapprochés ont vidé la liste'
    e.toucher('abandon:oui')
    e.p.wait_for_selector('.oe-depart')


def retouchee(e):
    """Un texte retouché dans une carte, puis « Tout enregistrer » : ce qui est dans le champ est ce qui est gardé. Si des vers y ont été corrigés à la main, la carte attend et le dit."""
    p = e.p
    e.depart()
    e.choisir(('La table.txt', texte(45, 3, 'La table')), ('Le banc.txt', texte(46, 3, 'Le banc')))
    for k, titre in (45, 'La table'), (46, 'Le banc'):
        e.cartes(2)
        p.locator('.oe-oeuvre a', has_text=titre).click()
        p.wait_for_selector('.oe-reconnue')
        if k == 45:
            corriger(e, 0, ENFANT)
        p.locator('#oe-donne summary').click()
        p.fill('#oe-brut', p.input_value('#oe-brut') + '\n' + ' * '.join(vers(k, 4)[3]))
        e.retour()
    e.cartes(2)
    assert 'Son texte retouché est à relire' in e.lire('.oe-oeuvre >> nth=0') and e.lire('#oe-dit') == '1 prête · 1 à compléter', e.lire('#oe-cartes')
    e.toucher('tout')
    p.wait_for_selector('.oe-faites')
    assert [v[:2] for v in e.garde('Le banc')['f']['vers']] == [list(v) for v in vers(46, 4)] and p.locator('.oe-oeuvre').count() == 1
    vider(e)


def revenue(e):
    """L'application se ferme : la liste revient avec ce qu'on y avait écrit, et les corrections commencées aussi. Ce qui efface se touche deux fois."""
    p = e.p
    l = vers(50, 4)
    e.une('Le potier', '\n\n'.join(f'{" * ".join(v)}\nTraduction d’essai numéro {i + 1}.' for i, v in enumerate(l)))
    page = p.evaluate('location.hash')
    e.aller(page + '/texte')
    p.wait_for_selector('.oe-reconnue')
    corriger(e, 1, ENFANT)
    e.retour()
    e.dit('Tes corrections ne sont pas enregistrées', '#status')
    # Deux fichiers du même nom, venus de deux dossiers : celui qui est abîmé reste dit. Et une copie d'une œuvre d'ici, où un vers n'est pas le même.
    bon = sous_titres([' * '.join(v) for v in vers(51, 3)], [0, 1500, 3000], 4500)
    e.depart()
    e.choisir(('Paroles.srt', bon.replace(b'00:00:01,500', b'00:0x:01,500')), ('Paroles.srt', bon),
              ('Le potier, copie.txt', '\n'.join(' * '.join(v) for v in [l[0], (ENFANT, l[1][1]), *l[2:]]).encode()))
    e.cartes(2)
    assert 'Paroles.srt Ligne 6 : ce temps ne se lit pas' in e.lire('#oe-refus'), e.lire('#oe-refus')
    p.locator('.oe-oeuvre a').first.click()
    p.wait_for_selector('.oe-reconnue')
    p.fill('#oe-titre', 'Le perron')
    e.retour()
    e.attendre(f"({EN_ATTENTE})().then(l=>l[0]==='Le perron')")
    e.aller('#oeuvres')
    p.reload()
    p.locator('.oe-reprise').click()
    e.cartes(2)
    assert all(s in e.lire('#oe-cartes') for s in ('Le perron', '1 vers diffère du tien, qui reste')), e.lire('#oe-cartes')

    # La liste abandonnée n'emporte pas les corrections.
    vider(e)
    e.aller(page + '/texte')
    e.dit('Tes corrections sont là, comme tu les avais laissées.')
    e.toucher('repartir')
    assert e.lire('[data-oe="repartir:oui"]') == 'Toucher encore pour effacer tes corrections' and ENFANT in e.lire('#oe-apercu')
    e.toucher('repartir:oui')
    e.attendre("!document.querySelector('[data-oe^=repartir]')")
    assert ENFANT not in e.lire('#oe-apercu') and l[1][0] in e.lire('#oe-apercu')

    # Pris pour un titre, puis de nouveau un vers, avec un autre geste entre les deux : il revient entier.
    e.toucher('editer:2')
    e.toucher('titre:2')
    pose(p)
    corriger(e, 0, ENFANT)
    e.toucher('en-vers:0')
    e.toucher('editer:2')
    assert e.valeurs('champ0 champ1 champ3') == [*l[2], 'Traduction d’essai numéro 3.']
    e.retour()
    e.aller(page)
    p.wait_for_selector('#oe-v0')


def feuilles(e):
    """Une feuille refermée avant « Valider » : ce qu'on y avait écrit y attend, et la page le dit."""
    p = e.p
    page, l = p.evaluate('location.hash'), vers(50, 4)
    menu = lambda *gestes: [e.toucher(g) for g in gestes]
    menu('menu:0', 'corriger')
    p.fill('#oe-champ0', ENFANT)
    e.retour()
    e.dit('Ce n’est pas encore validé', '#status')
    menu('menu:0')
    p.fill('#oe-note', 'À revoir')
    e.retour()
    menu('menu:0')
    assert p.input_value('#oe-note') == 'À revoir' and 'Pas encore validé.' in e.lire('#oe-dialog')
    menu('corriger')
    assert p.input_value('#oe-champ0') == ENFANT
    e.partout('pas encore validé', '#oe-dialog')
    menu('effacer')
    assert p.input_value('#oe-champ0') == l[0][0] and not p.locator('.oe-ote').count()
    e.retour()
    assert e.garde('Le potier')['f']['vers'][0][0] == l[0][0]

    menu('joindre')
    e.choisir(('piste.wav', son(6)), ou='#oe-son')
    p.wait_for_selector('#oe-nom0')
    p.fill('#oe-nom0', 'Groupe du port')
    p.fill('#oe-de0', 'Un voisin')
    e.choisir(('piste.srt', sous_titres([' * '.join(v) for v in l], [0, 1500, 3000, 4500], 6000)), ou='#oe-srt0')
    e.dit('Calée par ses sous-titres', '#oe-joint')
    e.retour()
    e.dit('Cette voix n’est pas encore jointe', '#status')
    menu('joindre')
    assert e.valeurs('nom0 de0') == ['Groupe du port', 'Un voisin'] and 'Calée par ses sous-titres' in e.lire('#oe-joint')
    menu('attacher')
    e.attendre("!document.querySelector('#oe-dialog')&&!!document.querySelector('#oe-voix')")
    pose(p)
    d = e.garde('Le potier')
    voix = d['f']['pistes'][0]
    assert (voix['nom'], voix['reperes']) == ('Groupe du port · à vérifier', [[1500 * i, i, 1] for i in range(4)]) and d['fiche']['voix'][voix['id']] == {'source': 'Un voisin'}, d

    # « Écris-le pareil » : suivi depuis la lecture, le conseil fait ce qu'il fait pendant l'ajout.
    l = [' * '.join(v) for v in vers(52, 3)]
    e.depart()
    e.choisir(('Le pont neuf - Groupe.srt', sous_titres([*l, l[1].replace('لْ', 'رْ', 1)], [0, 1000, 2000, 3000], 4000)))
    p.wait_for_selector('.oe-reconnue')
    e.remplir('Le pont neuf')
    e.toucher('sauver')
    p.wait_for_selector('#oe-v3')
    menu('menu:3', 'corriger')
    for k, s in enumerate(vers(52, 2)[1]):
        p.fill(f'#oe-champ{k}', s)
    menu('valider:3')
    e.dit('C’est le vers 2, redit : il n’est plus compté deux fois.', '#status')
    d = e.garde('Le pont neuf')
    assert len(d['f']['vers']) == 3 and d['attente'][0]['temps']['debuts'] == [[0, 0], [1000, 1], [2000, 2], [3000, 1]] and 'relire' not in d, d


def pleine(e):
    """Plus de place : l'écran le dit en clair, là où l'on est ; rien n'est changé à moitié, et ce qu'on avait écrit attend. Des réglages pleins, eux, n'empêchent rien."""
    p = e.p
    manque = 'Il n’y a plus assez de place sur cet appareil.'
    e.toucher('menu:0')
    e.toucher('corriger')
    p.fill('#oe-champ0', ENFANT)
    p.evaluate(PLEIN, True)
    e.toucher('valider:0')
    e.dit(manque, '#oe-dialog .oe-alerte')
    assert p.input_value('#oe-champ0') == ENFANT and e.garde('Le pont neuf')['f']['vers'][0][0] == vers(52, 1)[0][0]
    p.evaluate(PLEIN, False)
    e.toucher('valider:0')
    e.attendre(f"!document.querySelector('#oe-dialog')&&document.querySelector('#oe-v0').textContent.includes({json.dumps(ENFANT)})")
    pose(p)
    p.evaluate(PLEIN, True)
    e.depart()
    f = dict(schema='turath-oeuvre-1', id='essai-marche', maitre='Camille', titre='La marche', arabe='', genre='poeme', source=dict(texte='Un proche'), statut='relu', relecteur='Dominique',
             parties=[], vers=[[*v, '', ''] for v in vers(53, 3)], pistes=[])
    e.choisir(('La marche.json', json.dumps(f).encode()))
    e.dit(manque, '#oe-refus')
    e.choisir(('Le seuil.txt', texte(54, 3, 'Le seuil')))
    p.wait_for_selector('.oe-reconnue')
    e.toucher('sauver')
    e.dit(manque, '#status')
    assert not {'La marche', 'Le seuil'} & set(titres(e)) and e.lire('[data-oe=sauver]') == 'Enregistrer'
    p.evaluate(PLEIN, False)
    p.evaluate(REGLAGES_PLEINS)
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')
    assert 'Œuvre enregistrée sur cet appareil.' in e.lire('#status') and titres(e).count('Le seuil') == 1, e.lire('#status')
    p.evaluate("()=>{for(const k of Object.keys(localStorage))if(k.startsWith('plein'))localStorage.removeItem(k)}")


def clavier(e):
    """Le clavier prend trois cents points d'écran : le champ que l'on remplit reste entier, au-dessus de la barre, et la touche du clavier mène au suivant qui est vide."""
    p = e.p
    # Deux œuvres écartées : ce qu'on avait écrit pour toutes s'en va avec elles, et n'ira pas à la suivante.
    e.depart()
    e.choisir(('Le gué.txt', texte(57, 3)), ('Le talus.txt', texte(58, 3)))
    e.cartes(2)
    p.fill('#oe-tous-maitre', 'Dominique')
    for _ in range(2):
        p.locator('[data-oe^="ecarter:"]').first.click()
    e.coller('\n'.join(' * '.join(v) for v in vers(56, 4)))
    assert e.lire('[data-oe=sauver]') == 'Compléter'
    e.toucher('sauver')
    avant = p.viewport_size
    p.set_viewport_size(dict(width=avant['width'], height=avant['height'] - 300))
    for k, s in dict(titre='Le chemin', maitre='Camille', source='Un cahier').items():
        e.attendre(f"""document.activeElement.id==='oe-{k}'&&(({{x,y,width,bottom}})=>[y+3,bottom-3].every(h=>document.elementFromPoint(x+width/2,h)===document.activeElement))(document.activeElement.getBoundingClientRect())""", 3000)
        p.keyboard.insert_text(s)
        p.keyboard.press('Enter')
    assert p.evaluate('document.activeElement===document.body') and e.lire('#oe-dit') == 'Tout y est.' and e.lire('[data-oe=sauver]') == 'Enregistrer'
    p.set_viewport_size(avant)
    e.toucher('sauver')
    p.wait_for_selector('#oe-v0')


def sons_seuls(e):
    """Des enregistrements dont le nom ne dit pas l'œuvre se rangent à la suite, sans quitter la feuille. Même nom et même poids, ils restent deux ; et celui qu'on n'a pas rangé attend encore après le lot."""
    p = e.p
    e.depart()
    e.choisir(('Le seau.txt', texte(61, 3)), ('La corde.txt', texte(62, 3)), ('audio.wav', son(4, 5)), ('audio.wav', son(4, 6)), ('Le seau vert - Rajass Camille.wav', son(5, 7)))
    e.cartes(2)
    p.fill('#oe-tous-maitre', 'Dominique')
    p.fill('#oe-tous-source', 'Jeu d’essai')
    assert p.locator('.oe-seul').count() == 3 and 'Peut-être « Le seau »' in e.lire('#oe-seuls') and e.lire('#oe-dit') == '2 prêtes', e.lire('#oe-seuls')
    p.locator('.oe-seul', has_text='audio.wav').first.locator('[data-oe^="chez:"]').click()
    for rang, titre, style in (1, 'Le seau', 'kurel'), (2, 'La corde', 'rajass'):
        e.dit(f'À quelle œuvre ? · {rang} sur 3', '#oe-dialog h2')
        e.partout('un son à ranger', '#oe-dialog')
        e.toucher('recite:' + style)
        p.locator('#oe-qui-liste button', has_text=titre).click()
    e.dit('3 sur 3', '#oe-dialog h2')
    e.retour()
    assert p.locator('.oe-seul').count() == 1 and e.lire('#oe-dit') == '2 prêtes', e.lire('#oe-page')
    e.toucher('tout')
    e.dit('2 œuvres ajoutées', '.oe-faites')
    a, b = e.garde('Le seau'), e.garde('La corde')
    assert [d['f']['pistes'][0]['nom'] for d in (a, b)] == ['Kurel', 'Rajass'] and a['f']['pistes'][0]['sha256'] != b['f']['pistes'][0]['sha256'], (a['f'], b['f'])

    # L'œuvre suivante ne prend ni l'enregistrement qui attend, ni ce qui valait pour les précédentes.
    e.choisir(('Le clou.txt', texte(63, 3)))
    e.cartes(1)
    assert p.locator('.oe-seul').count() == 1 and '1 voix' not in e.lire('#oe-cartes') and 'Il manque le cheikh et la source' in e.lire('#oe-cartes'), e.lire('#oe-page')
    e.toucher('ecarter:' + p.locator('[data-oe^="ecarter:"]').get_attribute('data-oe').split(':')[1])
    # « Oui, c'est elle » : elle est déjà gardée, et c'est seulement sa nouvelle voix qui entre.
    p.locator('[data-oe^="oui:"]').click()
    e.cartes(1)
    assert 'Déjà sur ton appareil : sa voix la rejoindra' in e.lire('#oe-cartes'), e.lire('#oe-cartes')
    e.toucher('tout')
    e.dit('1 œuvre complétée', '.oe-faites')
    assert [t['nom'] for t in e.garde('Le seau')['f']['pistes']] == ['Kurel', 'Camille']


def son_illisible(e):
    """Un enregistrement que cet appareil ne sait pas lire : le texte de l'œuvre s'ouvre quand même, et la page le dit."""
    p = e.p
    p.evaluate("""()=>new Promise((ok,non)=>{const r=indexedDB.open('turath-oeuvres-1');r.onerror=()=>non(r.error);r.onsuccess=()=>{
      const t=r.result.transaction('sons','readwrite'),s=t.objectStore('sons'),k=s.getAllKeys();k.onsuccess=()=>k.result.forEach(x=>s.put(new Blob(['illisible'],{type:'audio/wav'}),x));
      t.oncomplete=()=>{r.result.close();ok()};t.onabort=()=>non(t.error)}})""")
    e.aller('oeuvres')
    p.locator('.oe-ligne a', has_text='La corde').click()
    p.wait_for_selector('#oe-v0')
    assert p.locator('#oe-v2').count() == 1 and e.lire('#oe-v0'), e.lire('#oe-page')
    e.dit('Ce son est illisible.', '#status')


def check_incidents(browser, route, entry, width, height, capture):
    e = Ecran(browser, route, entry, width, height, capture)
    e.p.goto(entry + '#oeuvres/ajouter')
    for scene in en_partant, retouchee, revenue, feuilles, pleine, clavier, sons_seuls, son_illisible:
        scene(e)
    assert not e.erreurs, e.erreurs
    e.p.close()
