"""Browser recipe for the heritage workshops. Synthetic texts only, no attribution claims.
Called from test_edition.py (check_ateliers) or alone: python3 check_ateliers.py <www dir> <screens dir>."""
from pathlib import Path
import hashlib, json, os, re, sys
from playwright.sync_api import expect

WITNESS_A = """ابتداء القول في وصف الصباح
وجاء النور على السهل والوادي
والطير غنى فوق غصن البان
قصيدة السفر في طلب العلم
والختام سلام على السامعين"""
WITNESS_B = """ابتداءُ القولِ في وصفِ الصباحِ
وجاء النور على السهل والوادي
قصيدة السفر في طلب العلم
والطير غنى فوق غصن البان
والختام تحية على السامعين
بيت زائد في نسخة الشاهد الثاني"""
WITNESS_C = """ابتداء القول في وصف الصباح
وجاء النور على الوادي والسهل
والطير غنى فوق غصن البان
قصيدة السفر في طلب العلم"""
TEI = """<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0"><teiHeader><fileDesc><titleStmt><title>Texte d’essai TEI</title><author>Auteur d’essai</author></titleStmt>
<publicationStmt><p>Essai</p></publicationStmt><sourceDesc><bibl>Fichier synthétique</bibl><listWit><witness xml:id="A">Copie A</witness><witness xml:id="B">Copie B</witness></listWit></sourceDesc></fileDesc></teiHeader>
<text xml:lang="ar"><body><lg><l xml:id="v1" n="1">وجاء <app><lem wit="#A">النور</lem><rdg wit="#B">الضياء</rdg></app> على السهل<note type="translation">La lumière vint sur la plaine</note></l>
<l xml:id="v2" n="2">والطير <gap reason="illegible" quantity="4" unit="chars"/> فوق <supplied>الغصن</supplied><note>Marge abîmée</note></l></lg></body></text></TEI>"""
MANIFEST = {"@context": "http://iiif.io/api/presentation/3/context.json", "id": "https://example.org/iiif/essai/manifest", "type": "Manifest",
            "label": {"fr": ["Manuscrit d’essai"]}, "requiredStatement": {"label": {"fr": ["Attribution"]}, "value": {"fr": ["Collection d’essai"]}},
            "items": [{"id": f"https://example.org/iiif/essai/canvas/f{n}", "type": "Canvas", "label": {"none": [f"f. {n}r"]}, "width": 2000, "height": 3000,
                       "items": [{"id": f"https://example.org/iiif/essai/page/{n}", "type": "AnnotationPage", "items": [{"id": f"https://example.org/iiif/essai/anno/{n}", "type": "Annotation", "motivation": "painting",
                                                                                                                         "body": {"id": f"https://example.org/iiif/essai/img/{n}.jpg", "type": "Image"}, "target": f"https://example.org/iiif/essai/canvas/f{n}"}]}]} for n in range(1, 13)]}


def fill_area(page, name, text):
    page.locator(f'#at-root textarea[name="{name}"]').fill(text)


NAME = re.compile(r'TURATH-[A-Za-z0-9._-]{1,96}\.(json|xml|csv|tsv|txt|md|bib|ris|vtt|html)')
MIME = {'json': 'application/json', 'xml': 'application/xml', 'csv': 'text/csv', 'tsv': 'text/tab-separated-values', 'txt': 'text/plain', 'md': 'text/markdown',
        'bib': 'application/x-bibtex', 'ris': 'application/x-research-info-systems', 'vtt': 'text/vtt', 'html': 'text/html'}


def download_text(page, click):
    """Exports go through the Android bridge. Check the envelope exactly as ReaderExport.java does."""
    page.evaluate("window.atSaved=null;window.TurathSave={postMessage:s=>{window.atSaved=JSON.parse(s)}}")
    click()
    # Poll from Python: wait_for_function would compile its predicate inside the page, which the strict CSP forbids.
    env = None
    for _ in range(200):
        env = page.evaluate('window.atSaved')
        if env is not None:
            break
        page.wait_for_timeout(50)
    assert env is not None, 'no file reached the Android bridge'
    assert env['schema'] == 'turath-atelier-file-1', env
    m = NAME.fullmatch(env['name'])
    assert m and '..' not in env['name'], env['name']
    assert env['mime'] == MIME[m.group(1)], env
    data = env['text'].encode('utf-8')
    assert 0 < len(data) <= 8 * 1024 * 1024
    assert hashlib.sha256(data).hexdigest() == env['sha256']
    return env['name'], env['text']


def upload(page, act, name, data, mime):
    page.locator(f'#at-root input[data-at-file="{act}"]').set_input_files({'name': name, 'mimeType': mime, 'buffer': data.encode('utf-8')})


def check_hub(page, entry, width, capture):
    page.goto(entry + '#ateliers')
    expect(page.locator('#at-root .at-banner h1')).to_have_text('Établir, documenter, transmettre')
    cards = page.locator('#at-root .at-card')
    assert cards.count() >= 6, cards.count()
    capture(page, f'Ateliers-{width}')
    page.locator('#at-filter').fill('tei')
    expect(page.locator('#at-root .at-card:visible')).to_have_count(1)
    page.locator('#at-filter').fill('')


def check_collation(page, entry, capture):
    page.goto(entry + '#ateliers/collation')
    page.get_by_role('button', name='Nouvelle collation').click()
    page.locator('#at-root input[name="title"]').fill('Essai de collation')
    fill_area(page, 'text0', WITNESS_A)
    fill_area(page, 'text1', WITNESS_B)
    page.get_by_role('button', name='Ajouter un témoin').click()
    fill_area(page, 'text2', WITNESS_C)
    page.get_by_role('button', name='Comparer les témoins').click()
    table = page.locator('#at-root .at-table')
    expect(table).to_be_visible()
    expect(table.locator('.at-chip.moved')).to_have_count(1)
    expect(table.locator('.at-chip.lacuna, .at-chip.warn')).to_have_count(1)
    expect(table.locator('.at-chip.added')).to_have_count(1)
    expect(table.locator('mark.at-w-tr').first).to_be_visible()
    capture(page, 'Ateliers-collation')
    page.get_by_role('tab', name='Apparat critique').click()
    entries = page.locator('#at-root .at-app > li')
    assert entries.count() >= 4, entries.count()
    text = page.locator('#at-root .at-app').inner_text()
    assert all(k in text for k in ('تحية', 'om. le passage', 'inv. الوادي والسهل', 'passage déplacé', 'passage ajouté')), text
    # Choose the reading of B where the ending differs and keep a note.
    target = page.locator('#at-root .at-app > li', has_text='تحية').first
    target.locator('select').select_option(index=1)
    target = page.locator('#at-root .at-app > li', has_text='تحية').first
    target.locator('input[data-entry-note]').fill('Leçon retenue pour essai')
    target.locator('input[data-entry-note]').dispatch_event('change')
    expect(page.locator('#at-root .at-edited')).to_contain_text('تحية')
    capture(page, 'Ateliers-apparat')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('enregistrée')
    name, xml = download_text(page, lambda: page.get_by_role('button', name='Exporter en TEI').click())
    assert name.startswith('TURATH-') and name.endswith('.xml'), name
    assert '<app>' in xml and 'wit="#B"' in xml and 'Leçon retenue pour essai' in xml, xml[:600]
    page.get_by_role('button', name='Mes collations').click()
    expect(page.locator('#at-root .at-item')).to_have_count(1)


def check_restitution(page, entry, capture):
    page.goto(entry + '#ateliers/restitution')
    page.locator('#at-root input[name="title"]').fill('Folio 3 recto')
    fill_area(page, 'text', 'والطير [...4] فوق ⟨الغصن⟩\nوجاء [النور?] على ⟦السهل⟧ الوادي')
    stats = page.locator('#at-root #at-preview .at-stats')
    expect(stats).to_contain_text('1')
    page.locator('#at-root input[name="q"]').fill('الغصن')
    expect(page.locator('#at-root #at-hits')).to_contain_text('0 ligne trouvée')
    page.locator('#at-root select[name="layer"]').select_option('reading')
    expect(page.locator('#at-root #at-hits')).to_contain_text('1 ligne trouvée')
    capture(page, 'Ateliers-restitution')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Folio enregistré')
    name, xml = download_text(page, lambda: page.get_by_role('button', name='Exporter en TEI').click())
    assert '<gap reason="illegible" quantity="4" unit="chars"/>' in xml and '<supplied' in xml and '<unclear>' in xml and '<del>' in xml, xml


def check_tei(page, entry, capture):
    page.goto(entry + '#ateliers/tei')
    upload(page, 'import', 'essai.xml', TEI, 'application/xml')
    expect(page.locator('#at-root .at-passages > li')).to_have_count(2)
    expect(page.locator('#at-root .at-msg')).to_contain_text('2 passages importés, 1 variante, 1 note')
    capture(page, 'Ateliers-tei')
    name, xml = download_text(page, lambda: page.get_by_role('button', name='Réexporter en TEI').click())
    assert 'xml:id="v1"' in xml and 'xml:id="v2"' in xml and '<rdg wit="#B">الضياء</rdg>' in xml and 'Marge abîmée' in xml, xml
    page.get_by_role('button', name='Verser dans les fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('versée dans les fonds')


def check_two_hands(page, entry, capture):
    page.goto(entry + '#ateliers/deux-mains')
    page.get_by_role('button', name='Nouveau folio').click()
    page.locator('#at-root input[name="title"]').fill('MS essai f. 2')
    page.locator('#at-root input[name="who"]').fill('Main A')
    fill_area(page, 'text', 'وجاء النور على السهل\nوالطير غنى فوق الغصن')
    page.get_by_role('button', name='Enregistrer cette main').click()
    expect(page.locator('#at-root textarea[name="text"]')).to_have_value('')
    page.locator('#at-root input[name="who"]').fill('Main B')
    fill_area(page, 'text', 'وجاء الضياء على السهل\nوالطير غنى فوق الغصن')
    page.get_by_role('button', name='Enregistrer cette main').click()
    expect(page.locator('#at-root .at-div > li')).to_have_count(1)
    page.locator('#at-root input[name="arbiter"]').fill('Arbitre')
    page.get_by_role('button', name='Garder B').click()
    expect(page.locator('#at-root .at-edited')).to_contain_text('الضياء')
    capture(page, 'Ateliers-deux-mains')
    page.get_by_role('button', name='Enregistrer l’arbitrage').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('intactes')


def check_incipit(page, entry, capture):
    page.goto(entry + '#ateliers/incipit')
    page.locator('#at-tem input[name="title"]').fill('Poème d’essai sans titre')
    page.locator('#at-tem input[name="author"]').fill('Attribution notée par la source')
    page.locator('#at-tem input[name="source"]').fill('Fonds d’essai, f. 9')
    page.locator('#at-tem textarea[name="incipit"]').fill('قصيدة السفر في طلب العلم والمعرفة')
    page.get_by_role('button', name='Ajouter le témoin').click()
    expect(page.locator('#at-tem .at-item')).to_have_count(1)
    page.locator('#at-inc textarea[name="q"]').fill('قصيده السفر في طلب العلوم')
    page.get_by_role('button', name='Rapprocher').click()
    expect(page.locator('#at-found .at-hitcard').first).to_contain_text('Poème d’essai sans titre')
    expect(page.locator('#at-found')).to_contain_text('Attribution dans la fiche')
    capture(page, 'Ateliers-incipit')


def check_iiif(page, entry, capture):
    page.goto(entry + '#ateliers/iiif')
    upload(page, 'man', 'manifest.json', json.dumps(MANIFEST), 'application/json')
    expect(page.locator('#at-root .at-folios button')).to_have_count(12)
    page.locator('#at-root input[name="folio"]').fill('7r')
    page.get_by_role('button', name='Retrouver').click()
    expect(page.locator('#at-root .at-canvas h3')).to_have_text('f. 7r')
    for k, v in zip('xywh', ('100', '200', '800', '300')):
        page.locator(f'#at-anno input[name="{k}"]').fill(v)
    page.locator('#at-anno2 textarea[name="text"]').fill('Titre rubriqué en rouge')
    page.locator('#at-anno2 input[name="passage"]').fill('v1')
    page.get_by_role('button', name='Ajouter l’annotation').click()
    expect(page.locator('#at-root .at-zone i')).to_have_count(1)
    capture(page, 'Ateliers-iiif')
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter les annotations (W3C)').click())
    data = json.loads(body)
    assert data['type'] == 'AnnotationPage' and data['items'][0]['target']['selector']['value'] == 'xywh=100,200,800,300', data
    assert 'img' not in body, 'images must never be embedded'


def check_atlas(page, entry, capture):
    page.goto(entry + '#ateliers/atlas')
    for name, lat, lon, sensitive in (('Bibliothèque d’essai', '14.69', '-17.44', False), ('Village sensible d’essai', '15.2', '-16.1', True)):
        page.get_by_role('button', name='Nouveau lieu').click()
        form = page.locator('#at-place')
        form.locator('input[name="name"]').fill(name)
        form.locator('input[name="country"]').fill('Pays d’essai')
        form.locator('input[name="region"]').fill('Région d’essai')
        form.locator('input[name="lat"]').fill(lat)
        form.locator('input[name="lon"]').fill(lon)
        if sensitive:
            form.locator('input[name="sensitive"]').check()
            form.locator('select[name="mask"]').select_option('country')
        page.get_by_role('button', name='Enregistrer le lieu').click()
        expect(page.locator('#at-root .at-msg')).to_contain_text('Lieu enregistré')
    expect(page.locator('#at-root .at-map .at-pt')).to_have_count(2)
    capture(page, 'Ateliers-atlas')
    page.locator('#at-shared').check()
    expect(page.locator('#at-root .at-map .at-pt')).to_have_count(1)
    expect(page.locator('#at-root .at-item', has_text='Lieu masqué')).to_have_count(1)
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter les lieux partageables (GeoJSON)').click())
    data = json.loads(body)
    assert len(data['features']) == 1 and data['turath']['masked'] == 1 and 'Village sensible' not in body, body


def check_names(page, entry, capture):
    page.goto(entry + '#ateliers/noms')
    form = page.locator('#at-person')
    form.locator('input[name="name"]').fill('Moussa Diop')
    form.locator('textarea[name="variants"]').fill('موسى جوب | Registre d’essai\nMusa Joob | Catalogue d’essai')
    form.locator('input[name="dates"]').fill('1853-1927')
    page.get_by_role('button', name='Enregistrer la fiche').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Fiche enregistrée')
    page.get_by_role('button', name='Nouvelle fiche').click()
    form = page.locator('#at-person')
    form.locator('input[name="name"]').fill('Moussa Diop')
    form.locator('input[name="dates"]').fill('XXe siècle')
    page.get_by_role('button', name='Enregistrer la fiche').click()
    expect(page.locator('#at-conflict')).to_contain_text('Homonymie possible')
    page.locator('#at-person textarea[name="distinct"]').fill('Copiste homonyme d’une autre région')
    page.get_by_role('button', name='Enregistrer la fiche').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('séparée de 1 homonyme')
    expect(page.locator('#at-root .at-juxta .at-opinion')).to_have_count(2)
    page.locator('#at-nsearch input[name="q"]').fill('موسى جوب')
    page.get_by_role('button', name='Chercher', exact=True).click()
    expect(page.locator('#at-nfound li')).to_have_count(2)
    capture(page, 'Ateliers-noms')
    # Verified status requires a reference and a verifier.
    page.get_by_role('button', name='Nouvelle fiche').click()
    page.locator('#at-person input[name="name"]').fill('Awa Ndiaye')
    page.locator('#at-person select[name="status"]').select_option('verifiee')
    page.get_by_role('button', name='Enregistrer la fiche').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('référence')


def check_chain(page, entry, capture):
    page.goto(entry + '#ateliers/provenance')
    page.locator('#at-obj input[name="title"]').fill('Manuscrit d’essai')
    page.locator('#at-obj input[name="shelf"]').fill('MS-ESSAI-01')
    page.get_by_role('button', name='Créer l’objet').click()
    events = [('copie', '1325 H', 'Copiste d’essai', '', 'Colophon f. 40v', 'vu'),
              ('possession', 'vers 1950', 'Famille d’essai', 'Village sensible d’essai', '', 'temoignage'),
              ('don', '2019', 'Bibliothèque d’essai', 'Bibliothèque d’essai', 'Registre n° 4', 'registre'),
              ('numerisation', '2021-05-02', 'Atelier d’essai', '', 'Lot 7', 'registre')]
    for kind, when, agent, place, ref, evidence in events:
        form = page.locator('#at-ev')
        form.locator('select[name="type"]').select_option(kind)
        form.locator('input[name="when"]').fill(when)
        form.locator('input[name="agent"]').fill(agent)
        if place:
            form.locator('select[name="place"]').select_option(label=place)
        form.locator('input[name="ref"]').fill(ref)
        form.locator('select[name="evidence"]').select_option(evidence)
        page.get_by_role('button', name='Ajouter', exact=True).click()
        expect(page.locator('#at-root .at-msg')).to_contain_text('Événement ajouté')
    expect(page.locator('#at-root .at-chain li')).to_have_count(3)
    expect(page.locator('#at-root .at-warn')).to_contain_text('sans référence vérifiable')
    page.locator('#at-ev input[name="when"]').fill('XIXe siècle')
    expect(page.locator('#at-when-out')).to_contain_text('XIXe siècle (1801–1900)')
    capture(page, 'Ateliers-provenance')
    name, xml = download_text(page, lambda: page.get_by_role('button', name='Exporter l’historique (TEI msDesc)').click())
    assert '<history>' in xml and 'notBefore="1907" notAfter="1908"' in xml and '<placeName>Bibliothèque d’essai</placeName>' in xml, xml
    assert 'Village sensible' not in xml and 'Lieu masqué' in xml, xml


def check_frise(page, entry, capture):
    page.goto(entry + '#ateliers/frise')
    for label, when, kind in (('Édition lithographiée d’essai', 'vers 1930', 'edition'), ('Copie d’essai', 'XIXe siècle', 'copie'), ('Enregistrement d’essai', 'après 1970', 'enregistrement')):
        form = page.locator('#at-mile')
        form.locator('input[name="label"]').fill(label)
        form.locator('select[name="kind"]').select_option(kind)
        form.locator('input[name="when"]').fill(when)
        page.get_by_role('button', name='Ajouter à la frise').click()
        expect(page.locator('#at-root .at-msg')).to_contain_text('Jalon ajouté')
    expect(page.locator('#at-root .at-frise')).to_be_visible()
    assert page.locator('#at-root .at-frise .at-fuzzy').count() >= 2
    assert page.locator('#at-root .at-frise .at-open').count() >= 1
    capture(page, 'Ateliers-frise')
    page.locator('#at-mile input[name="label"]').fill('Date fautive')
    page.locator('#at-mile input[name="when"]').fill('hier')
    page.get_by_role('button', name='Ajouter à la frise').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Date non reconnue')
    name, html = download_text(page, lambda: page.get_by_role('button', name='Exporter la frise (HTML)').click())
    assert name.endswith('.html') and '<svg' in html and 'vers 1930' in html, html[:300]


def check_rights(page, entry, capture):
    page.goto(entry + '#ateliers/droits')
    form = page.locator('#at-right')
    form.locator('input[name="holder"]').fill('Ayant droit d’essai')
    form.locator('input[name="territories"]').fill('SN, ML')
    form.locator('input[name="start"]').fill('2024-01-01')
    form.locator('input[name="end"]').fill('2026-03-01')
    form.locator('textarea[name="proof"]').fill('Lettre d’autorisation d’essai du 2 janvier 2024')
    form.locator('label.at-check', has_text='Texte d’essai TEI').locator('input').check()
    # The TEI edition carries a translation: without this support it must be flagged at once.
    page.get_by_role('button', name='Enregistrer l’autorisation').click()
    page.get_by_role('button', name='Simuler').click()
    expect(page.locator('#at-sim-out li.at-bad', has_text='Texte d’essai TEI').first).to_contain_text('traduction : aucune autorisation pour ce support')
    page.get_by_role('button', name='Modifier').first.click()
    page.locator('#at-right input[name="supports"][value="traduction"]').check()
    page.get_by_role('button', name='Enregistrer l’autorisation').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Autorisation enregistrée')
    sim = page.locator('#at-sim')
    sim.locator('input[name="date"]').fill('2026-01-15')
    page.get_by_role('button', name='Simuler').click()
    expect(page.locator('#at-sim-out li.at-soon', has_text='Texte d’essai TEI').first).to_contain_text('expire dans 45 jours')
    sim.locator('input[name="date"]').fill('2026-06-01')
    page.get_by_role('button', name='Simuler').click()
    expect(page.locator('#at-sim-out li.at-bad', has_text='Texte d’essai TEI').first).to_contain_text('expirée le 2026-03-01')
    capture(page, 'Ateliers-droits')
    name, csv = download_text(page, lambda: page.get_by_role('button', name='Exporter la liste (CSV)').click())
    assert name.endswith('.csv') and 'expirée le 2026-03-01' in csv, csv


def check_attributions(page, entry, capture):
    page.goto(entry + '#ateliers/attributions')
    page.locator('#at-pick select[name="work"]').select_option(index=1)
    page.get_by_role('button', name='Ouvrir le dossier').click()
    declared = page.locator('#at-root .at-dl dd').first.inner_text()
    for by, attribution, degree, ref in (('Chercheur A', None, 'probable', 'Catalogue d’essai | p. 12'), ('Chercheuse B', 'Autre auteur d’essai', 'possible', 'Registre d’essai | f. 3')):
        form = page.locator('#at-op')
        form.locator('input[name="by"]').fill(by)
        if attribution:
            form.locator('input[name="attribution"]').fill(attribution)
        form.locator('select[name="degree"]').select_option(degree)
        form.locator('textarea[name="refs"]').fill(ref)
        page.get_by_role('button', name='Signer et ajouter').click()
        expect(page.locator('#at-root .at-msg')).to_contain_text('Avis signé')
    expect(page.locator('#at-root .at-opinion')).to_have_count(2)
    expect(page.locator('#at-root .at-dl')).to_contain_text('Attribution contestée')
    expect(page.locator('#at-root .at-opinion .at-ok')).to_have_count(2)
    assert page.locator('#at-root .at-dl dd').first.inner_text() == declared
    capture(page, 'Ateliers-attributions')
    page.locator('#at-op input[name="by"]').fill('Sans référence')
    page.get_by_role('button', name='Signer et ajouter').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('référence')
    name, md = download_text(page, lambda: page.get_by_role('button', name='Exporter le dossier (Markdown)').click())
    assert 'Aucune attribution n’est certifiée' in md and 'Chercheuse B' in md, md


def check_donations(page, entry, capture):
    page.goto(entry + '#ateliers/dons')
    page.get_by_role('button', name='Nouveau don').click()
    form = page.locator('#at-don')
    form.locator('input[name="donor"]').fill('Déposant d’essai')
    form.locator('input[name="contact"]').fill('contact privé d’essai')
    form.locator('input[name="receiver"]').fill('Fonds d’essai')
    form.locator('input[name="label0"]').fill('Cahier d’essai')
    page.get_by_role('button', name='Ajouter une pièce').click()
    form.locator('input[name="label1"]').fill('Cassette d’essai')
    form.locator('select[name="type1"]').select_option('audio')
    form.locator('input[name="qty1"]').fill('2')
    upload(page, 'file1', 'cassette.txt', 'contenu d’essai', 'text/plain')
    expect(page.locator('#at-fsum1')).to_contain_text('SHA-256')
    form.locator('input[name="uses"][value="numerisation"]').check()
    page.get_by_role('button', name='Établir le reçu').click()
    receipt = page.locator('#at-root .at-receipt')
    expect(receipt).to_contain_text('DON-')
    expect(receipt).to_contain_text('[x] Numérisation')
    expect(receipt).to_contain_text(hashlib.sha256('contenu d’essai'.encode()).hexdigest())
    page.locator('#at-wd input[name="scope"][value="2"]').check()
    page.locator('#at-wd input[name="who"]').fill('Gestionnaire d’essai')
    page.locator('#at-wd input[name="reason"]').fill('Demande écrite')
    page.get_by_role('button', name='Consigner le retrait').click()
    expect(page.locator('#at-root .at-receipt')).to_contain_text('RETRAITS CONSIGNÉS')
    expect(page.locator('#at-root .at-chip', has_text='Retrait partiel')).to_have_count(1)
    capture(page, 'Ateliers-dons')
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter (JSON)').click())
    assert 'contact privé' not in body and 'receiptSha256' in body, body
    name, html = download_text(page, lambda: page.get_by_role('button', name='Exporter le reçu imprimable (HTML)').click())
    assert 'Reçu de don documentaire' in html and name.endswith('.html')


def check_ateliers(page, entry, width, capture, full=None):
    check_hub(page, entry, width, capture)
    if full is None:
        full = width == 800
    if not full:
        return
    for step in STEPS:
        step(page, entry, capture)
        print('PASS', step.__name__, flush=True)
    for name, step in EXTRA:
        step(page, entry, capture)
        print('PASS', name, flush=True)


STEPS = (check_collation, check_restitution, check_tei, check_two_hands, check_incipit, check_iiif,
         check_atlas, check_names, check_chain, check_frise, check_rights, check_attributions, check_donations)
# Later workshop groups append their own checks here.
EXTRA = []

if __name__ == '__main__':
    from urllib.parse import urlparse
    from playwright.sync_api import sync_playwright
    www = Path(sys.argv[1]).resolve()
    out = Path(sys.argv[2]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    entry = 'https://appassets.androidplatform.net/assets/www/index.html'

    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == 'appassets.androidplatform.net' and u.path.startswith('/assets/www/'):
            f = (www / u.path[len('/assets/www/'):]).resolve()
            if f.is_relative_to(www) and f.is_file():
                return r.fulfill(path=f)
        return r.abort()

    def capture(page, key):
        page.evaluate('document.fonts.ready')
        page.screenshot(path=out / (key + '.png'), full_page=False)
        sizes = page.evaluate('({width:innerWidth,content:document.documentElement.scrollWidth})')
        assert sizes['content'] <= sizes['width'] + 1, (key, sizes)
        print(key, sizes, flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for width, height in [(800, 1220), (1280, 800), (360, 760)]:
            page = browser.new_page(viewport={'width': width, 'height': height}, locale='fr-FR', service_workers='block', has_touch=True, accept_downloads=True)
            page.set_default_timeout(8000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('dialog', lambda d: d.accept())
            page.route('**/*', route)
            page.goto(entry)
            check_ateliers(page, entry, width, capture)
            assert not errors, errors
            page.close()
        print('PASS: heritage workshops')
