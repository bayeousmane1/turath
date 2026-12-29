"""Mes livres et la sauvegarde en un seul fichier, dans la page réellement livrée.
Tous les textes sont inventés pour l'essai : aucun texte religieux."""
import io
import json
import struct
import zipfile
import zlib

from playwright.sync_api import expect

from controles import retour

LIGNES = [
    ('الدرس الأول سفر', 'ad-dars al-awwal safar', 'Première ligne inventée'),
    ('الدرس الثاني نهر', 'ad-dars ath-thani nahr', 'Deuxième ligne inventée'),
    ('الدرس الثالث جبل', 'ad-dars ath-thalith jabal', 'Troisième ligne inventée'),
]
COLLE = 'Carnet de voyage\n\n' + '\n\n'.join('\n'.join(x) for x in LIGNES)


def archive(**fichiers):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for nom, texte in fichiers.items():
            z.writestr(nom.replace('__', '/'), texte)
    return b.getvalue()


def docx():
    w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    p = lambda t, s='': f'<w:p>{s}<w:r><w:t xml:space="preserve">{t}</w:t></w:r></w:p>'
    titre = '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>'
    corps = p('Le jardin', titre) + ''.join(p(f'Paragraphe {i} du document d’essai.') for i in range(1, 160)) + p('La fin', titre) + p('Dernier paragraphe.')
    return archive(**{'word__document.xml': f'<?xml version="1.0"?><w:document {w}><w:body>{corps}</w:body></w:document>'})


def epub():
    """Un petit livre dont une adresse interne est mal écrite (« 50% ») : il s'ouvre quand même."""
    return archive(**{
        'META-INF__container.xml': '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/livre.opf"/></rootfiles></container>',
        'OEBPS__livre.opf': '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Le puits</dc:title><dc:creator>Auteur d’essai</dc:creator></metadata><manifest><item id="p" href="50%.xhtml" media-type="application/xhtml+xml"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="p"/><itemref idref="a"/></spine></package>',
        'OEBPS__a.xhtml': '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body><h1>Chapitre un</h1><p>Le puits est au bout du chemin.</p><p>Son eau est claire.</p><script>document.title="exécuté"</script></body></html>',
    })


def pdf(n=4):
    o = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Count %d /Kids [%s] >>' % (n, b' '.join(b'%d 0 R' % (4 + 2 * i) for i in range(n))), b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    for i in range(n):
        t = b'BT /F1 40 Tf 60 400 Td (Page %d) Tj ET' % (i + 1)
        o += [b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 460] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>' % (5 + 2 * i), b'<< /Length %d >>\nstream\n%s\nendstream' % (len(t), t)]
    b, places = b'%PDF-1.4\n', []
    for i, x in enumerate(o, 1):
        places.append(len(b))
        b += b'%d 0 obj\n%s\nendobj\n' % (i, x)
    x = len(b)
    b += b'xref\n0 %d\n0000000000 65535 f \n' % (len(o) + 1) + b''.join(b'%010d 00000 n \n' % p for p in places)
    return b + b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(o) + 1, x)


def png(l, h, rvb):
    bloc = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + bloc(b'IHDR', struct.pack('>IIBBBBB', l, h, 8, 2, 0, 0, 0)) + bloc(b'IDAT', zlib.compress((b'\0' + bytes(rvb) * l) * h)) + bloc(b'IEND', b'')


def wav(secondes=2):
    d = b'\x80' * 8000 * secondes
    return b'RIFF' + struct.pack('<I', 36 + len(d)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 8000, 8000, 1, 8) + b'data' + struct.pack('<I', len(d)) + d


ANCIENS = """async items=>{
  const base=(nom,v,faire)=>new Promise((ok,no)=>{const r=indexedDB.open(nom,v);r.onupgradeneeded=()=>faire(r.result);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const finir=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=()=>no(t.error)});
  let b=await base('turath-library',1,d=>d.createObjectStore('state')),t=b.transaction('state','readwrite');
  t.objectStore('state').put({schemaVersion:1,settings:{theme:'lapis',size:36},favorites:['w1'],progress:{w1:{index:1}},works:[{id:'w1',title:'Texte de la première version',author:'Essai',status:'draft',passages:[{text:'سطر أول',phonetic:'satr awwal',translation:'Première ligne'},{text:'سطر ثان',phonetic:'',translation:'Deuxième ligne'}]},{id:'d',title:'Démonstration',status:'demo',passages:[{text:'x'}]}]},'turath-v1-snapshot');
  await finir(t);b.close();
  b=await base('turath-fonds-v1',2,d=>{d.createObjectStore('books',{keyPath:'id'});for(const n of ['versions','reading','media'])d.createObjectStore(n,{keyPath:['id','rev']});d.createObjectStore('binary')});
  t=b.transaction(['books','versions','reading','media','binary'],'readwrite');
  t.objectStore('books').put({id:'b1',rev:1,status:'reviewed'});
  t.objectStore('versions').put({id:'b1',rev:1,mode:'line',text:'سطر من النهر\\nسطر من الجبل',meta:{title:'Texte du second espace',author:'Essai'}});
  t.objectStore('reading').put({id:'b1',rev:1,at:1,marks:[1],notes:{1:'Note d’avant'}});
  const son=new Uint8Array(60000).fill(128),r='r1';
  t.objectStore('media').put({id:'b1',rev:1,storageRev:r,tracks:[{name:'voix.wav',type:'audio/wav',bytes:son.length}],folios:[]});
  t.objectStore('binary').put(son.slice(0,49152).buffer,['b1',r,0]);t.objectStore('binary').put(son.slice(49152).buffer,['b1',r,1]);
  await finir(t);b.close();
}"""


def attendre(page, condition):
    for _ in range(120):
        if page.evaluate(condition):
            return
        page.wait_for_timeout(50)
    raise AssertionError(condition)


def check_livres(browser, route, entry, width, height, capture):
    def ouvrir(hash_, avant=None):
        page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True)
        page.set_default_timeout(6000)
        page.on('pageerror', lambda e: erreurs.append(str(e)))
        page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' else None)
        page.route('**/*', route)
        if avant:
            # La première visite n'a rien trouvé à reprendre ; on pose ensuite les bases d'une ancienne version.
            page.goto(entry + '#affichage')
            attendre(page, "localStorage.getItem('turath.livres.repris')")
            page.evaluate('localStorage.clear()')
            page.evaluate(ANCIENS, None)
        page.goto('about:blank')
        page.goto(entry + hash_)
        return page

    erreurs = []
    page = ouvrir('#livres')
    fichier = lambda sel, nom, mime, octets: page.locator(sel).set_input_files({'name': nom, 'mimeType': mime, 'buffer': octets})
    feuille = page.locator('#lr-feuille')

    # Coller un texte : l'arabe, la phonétique et la traduction sont reconnus seuls.
    expect(page.get_by_role('heading', name='Tes khassaïdes, tes livres, à portée de main')).to_be_visible()
    capture(page, f'Livres-vide-{width}')
    page.get_by_role('button', name='Coller un texte').click()
    page.locator('#lr-coller textarea').fill(COLLE)
    page.get_by_role('button', name='Continuer').click()
    expect(page.locator('#lr-fiche [name=titre]')).to_have_value('Carnet de voyage')
    # La première ligne, seule en français, est le titre et non un vers.
    expect(page.locator('#lr-apercu .lr-titre')).to_have_text('Carnet de voyage')
    expect(page.locator('#lr-resume')).to_contain_text('3 passages')
    page.locator('#lr-fiche [name=auteur]').fill('Auteur d’essai')
    capture(page, f'Livres-apercu-{width}')
    page.get_by_role('button', name='Ajouter à mes livres').click()
    lignes = page.locator('#lr-corps .lr-ar')
    expect(lignes).to_have_count(3)
    expect(lignes.nth(1).locator('.lr-ph')).to_have_text(LIGNES[1][1])
    expect(lignes.nth(1).locator('.lr-tr')).to_have_text(LIGNES[1][2])
    assert page.locator('.mobile-nav').is_hidden(), 'la lecture prend tout l’écran'
    # Le numéro d'un passage est petit à l'œil, pas au doigt : quarante-quatre points répondent, en hauteur comme en largeur.
    bords = lignes.nth(1).locator('.lr-num').evaluate("""b=>{b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
        return [[x,y-21],[x,y+21],[x-21,y],[x+21,y]].map(p=>b.contains(document.elementFromPoint(...p)))}""")
    assert bords == [True] * 4, ('numéro d’un passage', width, bords)
    # Signet, note, réglages du texte, recherche sans voyelles.
    lignes.nth(1).locator('.lr-x').click()
    feuille.get_by_role('button', name='Signet').click()
    expect(page.locator('.lr-marque')).to_have_count(1)
    lignes.nth(2).locator('.lr-x').click()
    feuille.get_by_role('button', name='Note').click()
    page.locator('#lr-note textarea').fill('À relire <b>demain</b>')
    page.locator('#lr-note').get_by_role('button', name='Garder').click()
    expect(page.locator('.lr-note')).to_have_text('À relire <b>demain</b>')
    # Une note commencée se garde quand la feuille se ferme sans « Garder ». Un champ vidé n'efface rien : « Effacer la note » le fait.
    premiere = page.locator('.lr-note').first
    for mots, quitter in (('Commencée puis quittée', lambda: retour(page, '#lr-feuille')), ('', lambda: page.keyboard.press('Escape'))):
        lignes.nth(0).locator('.lr-x').click()
        feuille.get_by_role('button', name='Ma note' if not mots else 'Note').click()
        page.locator('#lr-note textarea').fill(mots)
        quitter()  # la touche Retour du téléphone, ou Échap
        expect(feuille).to_be_hidden()
        expect(page.locator('.lr-note')).to_have_count(2)
        expect(premiere).to_have_text('Commencée puis quittée')
        if mots:
            expect(page.locator('#status')).to_have_text('Note gardée.')
            page.reload()
            expect(premiere).to_have_text('Commencée puis quittée')
    lignes.nth(0).locator('.lr-x').click()
    feuille.get_by_role('button', name='Ma note').click()
    feuille.get_by_role('button', name='Effacer la note').click()
    expect(page.locator('.lr-note')).to_have_text('À relire <b>demain</b>')
    page.get_by_role('button', name='Taille du texte').click()
    feuille.get_by_label('Traduction').uncheck()
    expect(page.locator('#lr-corps .lr-tr')).to_have_count(0)
    feuille.get_by_label('Traduction').check()
    feuille.get_by_role('button', name='Fermer').click()
    page.get_by_role('button', name='Chercher dans ce livre').click()
    page.locator('#lr-mots').fill('نهر')
    retour(page, '#lr-feuille')
    page.get_by_role('button', name='Chercher dans ce livre').click()
    page.locator('#lr-mots').fill('نهر')
    feuille.locator('.lr-ligne').click()
    expect(page.locator('.lr-eclat')).to_contain_text(LIGNES[1][0])
    # Une récitation à soi, jointe au livre.
    page.get_by_role('button', name='Ce livre', exact=True).click()
    feuille.get_by_role('button', name='Titre, récitation').click()
    page.locator('#lr-son').set_input_files({'name': 'voix.wav', 'mimeType': 'audio/wav', 'buffer': wav()})
    page.locator('.lr-jouer').click()
    expect(page.locator('.lr-jouer')).to_have_attribute('aria-label', 'Pause')
    page.locator('.lr-vitesse').click()
    expect(page.locator('.lr-vitesse')).to_have_text('1,25×')
    capture(page, f'Livres-lecture-{width}')

    def ajouter(nom, mime, octets, titre, sel='#lr-fichier'):
        page.goto(entry + '#livres/ajouter')
        fichier(sel, nom, mime, octets)
        champ = page.locator('#lr-fiche [name=titre]')
        expect(champ).to_be_visible(timeout=15000)
        if titre[0]:
            expect(champ).to_have_value(titre[0])
        champ.fill(titre[-1])
        page.get_by_role('button', name='Ajouter à mes livres').click()
        expect(page.locator('.lr-barre strong')).to_have_text(titre[-1])

    # Word : un long document se remplit par blocs, garde sa place et son sommaire.
    ajouter('le_jardin.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx(), ['Le jardin'])
    expect(page.locator('h2.lr-titre').first).to_have_text('Le jardin')
    assert page.locator('.lr-bloc').count() == 5 and page.locator('.lr-plein').count() < 5
    page.get_by_role('button', name='Ce livre', exact=True).click()
    feuille.locator('.lr-ligne', has_text='La fin').click()
    expect(page.locator('h2.lr-titre', has_text='La fin')).to_be_in_viewport()
    page.wait_for_timeout(1100)
    livre = page.evaluate('location.hash')
    page.goto(entry + '#livres')
    expect(page.locator('.lr-reprise, .lr-etagere').first).to_be_visible()
    page.goto(entry + livre)
    expect(page.locator('h2.lr-titre', has_text='La fin')).to_be_in_viewport()
    # Quitter un livre pendant qu'il s'ouvre : il se referme sans un mot, et surtout sans phrase technique.
    page.goto(entry + '#livres')
    expect(page.locator('.lr-reprise, .lr-etagere').first).to_be_visible()
    page.evaluate("""h => new Promise(fini => {
        document.querySelector('#status').textContent = '';
        addEventListener('hashchange', () => { location.hash = '#livres'; setTimeout(fini, 700) }, {once: true});
        location.hash = h })""", livre)
    expect(page.locator('.lr-reprise, .lr-etagere').first).to_be_visible()
    assert page.locator('#status').text_content() == '', page.locator('#status').text_content()
    # EPUB : titre et auteur du livre, aucun script exécuté.
    ajouter('livre.epub', 'application/epub+zip', epub(), ['Le puits'])
    expect(page.locator('#lr-corps')).to_contain_text('Son eau est claire.')
    assert page.title() != 'exécuté'
    # Retour avant « Ajouter à mes livres » : le texte collé attend dans son champ. « Annuler » dans ce champ le retire.
    page.goto(entry + '#livres')
    page.locator('.lr-ajouter').click()
    collage = page.locator('#lr-choix').get_by_role('button', name='Coller un texte')
    champ = page.locator('#lr-coller textarea')
    collage.click()
    champ.fill('Un puits au bord du chemin\nIl garde son eau claire')
    page.get_by_role('button', name='Continuer').click()
    expect(page.locator('#lr-fiche')).to_be_visible()
    page.go_back()
    page.locator('.lr-ajouter').click()
    collage.click()
    expect(champ).to_have_value('Un puits au bord du chemin\nIl garde son eau claire')
    page.get_by_role('button', name='Annuler').click()
    collage.click()
    expect(champ).to_have_value('')
    # Texte simple et page déjà présente.
    page.goto(entry + '#livres')
    page.goto(entry + '#livres/ajouter')
    page.locator('#lr-choix').get_by_role('button', name='Coller un texte').click()
    page.locator('#lr-coller textarea').fill(COLLE)
    page.get_by_role('button', name='Continuer').click()
    expect(page.locator('#lr-projet')).to_contain_text('déjà sur ton étagère')
    # Un fichier abîmé ou étranger est refusé avec une phrase claire.
    page.goto(entry + '#livres')
    page.goto(entry + '#livres/ajouter')
    fichier('#lr-fichier', 'faux.docx', 'application/octet-stream', b'PK\x03\x04' + b'\0' * 80)
    expect(page.locator('.lr-erreur')).to_be_visible()
    # PDF et photos : les vraies pages, un signet et une note sur la page 3.
    ajouter('manuel.pdf', 'application/pdf', pdf(), ['Manuel', 'Manuel d’essai'])
    expect(page.locator('.lr-page')).to_have_count(4)
    expect(page.locator('.lr-page canvas[data-l]').first).to_be_attached()
    page.wait_for_selector('.lr-page canvas[width]:not([width="0"])')
    page.get_by_role('button', name='Page 3, signet et note').click()
    feuille.get_by_role('button', name='Note').click()
    page.locator('#lr-note textarea').fill('Page importante')
    page.locator('#lr-note').get_by_role('button', name='Garder').click()
    capture(page, f'Livres-pdf-{width}')
    page.goto(entry + '#livres/ajouter')
    page.locator('#lr-photos').set_input_files([{'name': f'page{i}.png', 'mimeType': 'image/png', 'buffer': png(60, 90, c)} for i, c in ((2, (200, 120, 40)), (10, (40, 120, 200)), (1, (40, 160, 90)))])
    page.locator('#lr-fiche [name=titre]').fill('Livret photographié')
    page.get_by_role('button', name='Ajouter à mes livres').click()
    expect(page.locator('.lr-page')).to_have_count(3)
    # Étagère, favori, recherche générale, carnet.
    page.goto(entry + '#livres')
    expect(page.locator('ul.lr-etagere li')).to_have_count(5)
    capture(page, f'Livres-{width}')
    page.goto(entry + '#trouver/tout')
    page.locator('#t-query').fill('puits')
    expect(page.locator('#t-out')).to_contain_text('Le puits')
    page.goto(entry + '#quran/2:255')
    page.locator('#q-v-262 [data-q=bookmark]').click()
    expect(page.locator('#q-v-262 [data-q=bookmark]')).to_have_attribute('aria-pressed', 'true')
    page.goto(entry + '#carnet')
    carnet = page.locator('.cn-part')
    expect(carnet.first).to_be_visible()
    for t in ('Al-Baqara 255', 'À relire <b>demain</b>', 'Page importante'):
        expect(page.locator('main')).to_contain_text(t)
    capture(page, f'Carnet-{width}')

    # Une sauvegarde, un fichier.
    page.goto(entry + '#parametres')
    page.evaluate("window.TurathSave={postMessage:s=>{window.copie=s}}")
    page.get_by_role('button', name='Sauvegarder').click()
    attendre(page, '!!window.copie')
    # La date n'est notée qu'une fois le fichier vraiment écrit par Android.
    expect(page.locator('#rg-date')).to_contain_text('Aucune sauvegarde')
    page.evaluate("window.TurathSave.onmessage({data:'enregistre'})")
    expect(page.locator('#rg-date')).to_contain_text('Dernière sauvegarde')
    capture(page, f'Parametres-{width}')
    copie = page.evaluate('window.copie')
    contenu = json.loads(copie)['contenu']
    assert len(contenu['livres']['livres']) == 5 and '2:255' in contenu['coran']['saved']
    assert 'kamil' not in copie.lower(), 'les clés d’organisateur ne voyagent jamais dans la sauvegarde'
    page.close()

    # Sur un appareil vide, tout revient ; un fichier modifié est refusé.
    page = ouvrir('#parametres')
    feuille = page.locator('#lr-feuille')
    choisir = lambda t: page.locator('#rg-fichier').set_input_files({'name': 'TURATH-sauvegarde.json', 'mimeType': 'application/json', 'buffer': t.encode()})
    choisir(copie.replace('Page importante', 'Page changée'))
    expect(page.locator('.rg-erreur')).to_contain_text('coupé ou modifié')
    choisir(copie)
    expect(page.locator('.rg-venu')).to_contain_text('3 livres en texte')
    capture(page, f'Restaurer-{width}')
    page.locator('.rg-venu').get_by_role('button', name='Restaurer').click()
    expect(page.locator('.rg-ok')).to_be_visible()
    page.goto(entry + '#carnet')
    for t in ('Al-Baqara 255', 'À relire <b>demain</b>', 'Page importante'):
        expect(page.locator('main')).to_contain_text(t)
    page.goto(entry + '#livres')
    expect(page.locator('ul.lr-etagere li')).to_have_count(5)
    # Le PDF attend son fichier, avec ses notes.
    page.locator('ul.lr-etagere a', has_text='Manuel d’essai').click()
    expect(page.locator('main')).to_contain_text('Tes signets et tes notes sont là')
    page.locator('#lr-rendre').set_input_files({'name': 'autre.pdf', 'mimeType': 'application/pdf', 'buffer': pdf(2)})
    expect(page.locator('#lr-dire')).to_contain_text('Ce n’est pas le même livre')
    page.locator('#lr-rendre').set_input_files({'name': 'manuel.pdf', 'mimeType': 'application/pdf', 'buffer': pdf()})
    expect(page.locator('.lr-page')).to_have_count(4)
    page.get_by_role('button', name='Page 3, signet et note').click()
    feuille.get_by_role('button', name='Ma note').click()
    expect(page.locator('#lr-note textarea')).to_have_value('Page importante')
    feuille.get_by_role('button', name='Fermer').click()
    # Restaurer deux fois ne double rien.
    page.goto(entry + '#parametres')
    choisir(copie)
    page.locator('.rg-venu').get_by_role('button', name='Restaurer').click()
    expect(page.locator('.rg-ok')).to_be_visible()
    page.goto(entry + '#livres')
    expect(page.locator('ul.lr-etagere li')).to_have_count(5)
    # Supprimer demande une confirmation.
    page.locator('ul.lr-etagere a', has_text='Le puits').click()
    page.get_by_role('button', name='Ce livre', exact=True).click()
    feuille.get_by_role('button', name='Titre, récitation').click()
    feuille.get_by_role('button', name='Supprimer ce livre').click()
    feuille.locator('.lr-sur').get_by_role('button', name='Supprimer').click()
    expect(page.locator('ul.lr-etagere li')).to_have_count(4)
    # L'étagère n'est là qu'une fois : Retour mène à l'écran d'avant, jamais au livre supprimé.
    page.go_back()
    page.wait_for_timeout(400)
    assert page.evaluate('location.hash') == '#parametres', page.evaluate('location.hash')
    # Un livre ouvert d'ailleurs que de l'étagère : elle prend sa place, et Retour mène là d'où l'on venait.
    page.goto(entry + '#livres')
    autre = page.locator('ul.lr-etagere a').last.get_attribute('href')
    page.goto(entry + '#home')
    page.goto(entry + autre)
    page.get_by_role('button', name='Ce livre', exact=True).click()
    feuille.get_by_role('button', name='Titre, récitation').click()
    feuille.get_by_role('button', name='Supprimer ce livre').click()
    feuille.locator('.lr-sur').get_by_role('button', name='Supprimer').click()
    expect(page.locator('ul.lr-etagere li')).to_have_count(3)
    page.go_back()
    page.wait_for_timeout(400)
    assert page.evaluate('location.hash') == '#home', page.evaluate('location.hash')
    # Un livre ouvert de l'étagère, quitté un moment puis retrouvé : l'étagère est toujours juste derrière lui, une seule fois.
    page.goto(entry + '#parametres')
    page.goto(entry + '#livres')
    page.locator('ul.lr-etagere a').last.click()
    page.get_by_role('button', name='Ce livre', exact=True).wait_for()
    page.goto(entry + '#affichage')
    page.locator('.lv-page').wait_for()
    page.go_back()
    page.get_by_role('button', name='Ce livre', exact=True).click()
    feuille.get_by_role('button', name='Titre, récitation').click()
    feuille.get_by_role('button', name='Supprimer ce livre').click()
    feuille.locator('.lr-sur').get_by_role('button', name='Supprimer').click()
    expect(page.locator('ul.lr-etagere li')).to_have_count(2)
    page.go_back()
    page.wait_for_timeout(400)
    assert page.evaluate('location.hash') == '#parametres', page.evaluate('location.hash')
    page.close()

    # Les textes des versions précédentes rejoignent l'étagère, avec leurs notes, leur son et les réglages.
    page = ouvrir('#livres', avant=True)
    expect(page.locator('ul.lr-etagere li')).to_have_count(2)
    expect(page.locator('main')).not_to_contain_text('Démonstration')
    assert page.evaluate('document.documentElement.dataset.theme') == 'lapis'
    page.locator('ul.lr-etagere a', has_text='Texte du second espace').click()
    expect(page.locator('.lr-note')).to_have_text('Note d’avant')
    expect(page.locator('.lr-son')).to_be_visible()
    page.close()
    assert not erreurs, erreurs
    print('PASS livres, carnet, sauvegarde et reprise', width, flush=True)
