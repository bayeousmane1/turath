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


PASS = 'cheval agrafe lune tisane'
BACKUP = {}


def files_of(texts):
    return [{'name': n, 'mimeType': 'application/json', 'buffer': t.encode('utf-8')} for n, t in texts]


# The application keeps its modules private. Tests read the stored state through IndexedDB itself,
# one short transaction per call, without opening a database the application did not create.
ASK = """const ask = (name, store, mode, act) => new Promise((ok, fail) => {
  const o = indexedDB.open(name);
  o.onerror = () => fail(o.error);
  o.onsuccess = () => { const d = o.result, t = d.transaction(store, mode), r = act(t.objectStore(store));
    t.oncomplete = () => { d.close(); ok(r && 'result' in r ? r.result : undefined) };
    t.onabort = () => { d.close(); fail(t.error) } } });"""


def idb(page, body, arg=None):
    return page.evaluate('async (arg) => { ' + ASK + '\n' + body + ' }', arg)


def record(page, kind, rid):
    return idb(page, "return (await ask('turath-ateliers-v1', 'records', 'readonly', s => s.get(arg))) || null", [kind, rid])


def check_backup(page, entry, capture):
    page.goto(entry + '#ateliers/sauvegarde')
    form = page.locator('#at-bk')
    expect(form.locator('input[name="db"][value="turath-fonds-v1"]')).to_be_checked()
    form.locator('input[name="seal"]').check()
    form.locator('input[name="pass"]').fill(PASS)
    form.locator('input[name="pass2"]').fill(PASS + ' x')
    page.get_by_role('button', name='Préparer la sauvegarde').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('diffèrent')
    form.locator('input[name="pass2"]').fill(PASS)
    page.get_by_role('button', name='Préparer la sauvegarde').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Sauvegarde prête', timeout=30000)
    items = page.locator('#at-root .at-review li')
    name, summary = download_text(page, lambda: items.filter(has_text='Sommaire').get_by_role('button', name='Enregistrer').click())
    assert name.endswith('-sommaire.json'), name
    info = json.loads(summary)
    assert info['schema'] == 'turath-backup-1' and info['sealed']['cipher'] == 'AES-256-GCM' and 'inventory' not in summary, summary[:300]
    files = [(name, summary)]
    count = len(info['volumes'])
    for i in range(1, count + 1):
        row = items.filter(has_text=f'Volume {i} sur {count}')
        vname, text = download_text(page, lambda: row.get_by_role('button', name='Enregistrer').click())
        # A sealed volume holds at most 4 MiB of rows, then grows by a third in Base64: far below the 8 MiB Android export.
        assert f'-volume-{i:02d}-sur-{count:02d}' in vname, vname
        assert len(text.encode()) <= 4 * 1024 * 1024 * 4 / 3 + 4096, (vname, len(text.encode()))
        assert 'Texte d’essai TEI' not in text, 'a sealed volume must not show its content'
        expect(row.locator('.at-chip')).to_have_text('Enregistré')
        files.append((vname, text))
    capture(page, 'Ateliers-sauvegarde')
    BACKUP['files'] = files
    # Simulate the loss of one object record, then bring it back from the sealed backup.
    lost = idb(page, """const l = await ask('turath-ateliers-v1', 'records', 'readonly', s => s.index('kind').getAll('objet'));
        await ask('turath-ateliers-v1', 'records', 'readwrite', s => s.delete(['objet', l[0].id])); return l[0].id""")
    page.locator('#at-bk-files').set_input_files(files_of(files))
    expect(page.locator('#at-bk-restore .at-chip')).to_have_text('Complète')
    page.locator('#at-bk-restore input[name="bkpass"]').fill('phrase de passe fausse')
    page.get_by_role('button', name='Comparer les inventaires').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('incorrecte', timeout=20000)
    page.locator('#at-bk-restore input[name="bkpass"]').fill(PASS)
    page.get_by_role('button', name='Comparer les inventaires').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('différences', timeout=20000)
    expect(page.locator('#at-bk-compare tr[data-store="turath-ateliers-v1/records"]')).to_contain_text('différent')
    page.locator('#at-bk-restore input[name="bkpass"]').fill(PASS)
    page.get_by_role('button', name='Préparer la restauration').click()
    plan = page.locator('#at-bk-plan tr[data-store="turath-ateliers-v1/records"]')
    expect(plan.locator('td').nth(2)).to_have_text('1', timeout=20000)
    page.get_by_role('button', name='Restaurer la sélection').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('fiche restaurée', timeout=20000)
    expect(page.locator('#at-bk-compare tr[data-store="turath-ateliers-v1/records"]')).to_contain_text('identique')
    assert record(page, 'objet', lost), 'the lost record must be back'
    capture(page, 'Ateliers-restauration')


def work_value(page, sel, title):
    return page.locator(sel + ' option', has_text=title).first.get_attribute('value')


def books(page):
    return idb(page, "return (await ask('turath-fonds-v1', 'books', 'readonly', s => s.getAll())).map(b => [b.meta.title, b.status])")


def check_vault(page, entry, capture):
    page.goto(entry + '#ateliers/coffre')
    page.locator('#at-vault-new input[name="pass"]').fill(PASS)
    page.locator('#at-vault-new input[name="pass2"]').fill(PASS)
    page.get_by_role('button', name='Créer le coffre').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Coffre créé')
    seal = page.locator('#at-seal')
    seal.locator('select[name="work"]').select_option(work_value(page, '#at-seal select[name="work"]', 'Texte d’essai TEI'))
    seal.locator('input[name="label"]').fill('Dossier d’essai')
    seal.locator('input[name="pass"]').fill('mauvaise phrase de passe')
    page.get_by_role('button', name='Chiffrer, vérifier puis retirer des fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('incorrecte')
    seal.locator('input[name="pass"]').fill(PASS)
    page.get_by_role('button', name='Chiffrer, vérifier puis retirer des fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Œuvre scellée')
    assert not any(t == 'Texte d’essai TEI' for t, _ in books(page))
    expect(page.locator('#at-sealed')).to_contain_text('Dossier d’essai')
    page.locator('#at-sealed input[name="vpass"]').fill(PASS)
    page.get_by_role('button', name='Tester la récupération').click()
    expect(page.locator('#at-vault-test')).to_contain_text('1 dossier déchiffré et vérifié')
    capture(page, 'Ateliers-coffre')
    name, vault = download_text(page, lambda: page.get_by_role('button', name='Exporter le coffre (JSON chiffré)').click())
    assert 'turath-coffre-export-1' in vault and 'Texte d’essai TEI' not in vault
    name, kit = download_text(page, lambda: page.get_by_role('button', name='Exporter l’outil de récupération (HTML)').click())
    assert 'Récupération du coffre TURÂTH' in kit and name.endswith('.html')
    assert "default-src 'none'" in kit and "connect-src 'none'" in kit, 'the recovery page must pin its code and reach no network'
    # The standalone recovery page decrypts the export without the application.
    other = page.context.browser.new_page()
    other.route('https://recuperation.test/', lambda r: r.fulfill(body=kit, content_type='text/html; charset=utf-8'))
    other.goto('https://recuperation.test/')
    other.locator('#file').set_input_files({'name': 'coffre.json', 'mimeType': 'application/json', 'buffer': vault.encode('utf-8')})
    other.locator('#pass').fill(PASS)
    other.locator('#go').click()
    expect(other.locator('#out a', has_text='texte-')).to_have_count(1, timeout=20000)
    other.close()
    page.locator('#at-sealed input[name="vpass"]').fill(PASS)
    page.get_by_role('button', name='Rouvrir dans les fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('réintégrée')
    assert any(t == 'Texte d’essai TEI' for t, _ in books(page))


def check_packages(page, entry, capture):
    page.goto(entry + '#ateliers/paquets')
    page.locator('#at-id input[name="name"]').fill('Émetteur d’essai')
    page.locator('#at-id input[name="pass"]').fill(PASS)
    page.locator('#at-id input[name="pass2"]').fill(PASS)
    page.get_by_role('button', name='Créer les clés').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Clés créées', timeout=20000)
    fingerprint = page.locator('#at-root .at-dl code').inner_text()
    assert re.fullmatch(r'([0-9A-F]{4} ){7}[0-9A-F]{4}', fingerprint), fingerprint
    name, card = download_text(page, lambda: page.get_by_role('button', name='Exporter ma carte d’émetteur').click())
    assert '"d"' not in card and json.loads(card)['fingerprint'] == fingerprint

    def compose(title, work=None, withdraw=None):
        form = page.locator('#at-pkg')
        form.locator('input[name="title"]').fill(title)
        if work:
            form.locator('label.at-check', has_text=work).locator('input[name="w"]').check()
        if withdraw:
            form.locator('label.at-check', has_text=withdraw).locator('input[name="wd"]').check()
            form.locator('input[name="reason"]').fill('Erreur de transcription d’essai')
        form.locator('input[name="pass"]').fill(PASS)
        text = download_text(page, lambda: page.get_by_role('button', name='Signer et enregistrer le paquet').click())[1]
        expect(page.locator('#at-root .at-msg')).to_contain_text('signé')
        return text

    def receive(text):
        upload(page, 'pkg', 'paquet.json', text, 'application/json')

    first = compose('Collection d’essai', work='Texte d’essai TEI')
    receive(first)
    expect(page.locator('#at-recv')).to_contain_text('Signature valide')
    expect(page.locator('#at-recv')).to_contain_text('reconnu')
    capture(page, 'Ateliers-paquets')
    page.get_by_role('button', name='Intégrer dans les fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('déjà présente rattachée')
    receive(first.replace('Texte d’essai TEI', 'Texte d’essai TEX'))
    expect(page.locator('#at-recv')).to_contain_text('Signature refusée')
    second = compose('Retrait d’essai', withdraw='Texte d’essai TEI')
    receive(second)
    expect(page.locator('#at-recv')).to_contain_text('Retraits à appliquer')
    page.get_by_role('button', name='Intégrer dans les fonds').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('1 retrait appliqué')
    assert ('Texte d’essai TEI', 'withdrawn') in [tuple(x) for x in books(page)]
    page.locator('#at-trust li', has_text='Émetteur d’essai').get_by_role('button', name='Révoquer').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Émetteur révoqué')
    receive(first)
    expect(page.locator('#at-recv')).to_contain_text('révoqué')
    expect(page.locator('#at-recv')).to_contain_text('Rien n’a été intégré')
    upload(page, 'card-in', 'carte.json', card, 'application/json')
    expect(page.locator('#at-card-check')).to_contain_text(fingerprint)
    page.get_by_role('button', name='Reconnaître cet émetteur').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Coche la case')
    page.locator('#at-card-check input[name="compared"]').check()
    page.get_by_role('button', name='Reconnaître cet émetteur').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Émetteur reconnu')


def check_merge(page, entry, capture):
    page.goto(entry + '#ateliers/fusion')
    name, sent = download_text(page, lambda: page.get_by_role('button', name='Préparer l’envoi').click())
    data = json.loads(sent)
    place = next(r for r in data['records'] if r['kind'] == 'lieu' and r['title'] == 'Bibliothèque d’essai')
    other = 'd' + 'f' * 12
    theirs = dict(place, data=dict(place['data'], note='Note de l’autre appareil'), vv=dict(place['vv'], **{other: 1}), by=other)
    fresh = dict(place, id='essai-nouveau-0001', title='Lieu venu d’ailleurs', data=dict(place['data'], name='Lieu venu d’ailleurs'), vv={other: 1}, by=other)
    incoming = json.dumps({'schema': 'turath-sync-1', 'device': other, 'created': '2026-12-20T10:00:00Z', 'records': [theirs, fresh]})
    # Meanwhile the same place is edited on this device, through the atlas form.
    page.goto(entry + '#ateliers/atlas')
    page.locator('#at-root .at-item', has_text='Bibliothèque d’essai').get_by_role('button', name='Modifier').click()
    form = page.locator('#at-place')
    form.locator('[name="region"]').fill('Région modifiée ici')
    form.locator('[name="note"]').fill('Note de cet appareil')
    page.get_by_role('button', name='Enregistrer le lieu').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Lieu enregistré')
    page.goto(entry + '#ateliers/fusion')
    upload(page, 'sync', 'synchro.json', incoming, 'application/json')
    expect(page.locator('#at-sync-in .at-chip', has_text='Conflit')).to_have_count(1)
    expect(page.locator('#at-sync-in .at-chip', has_text='Nouvelle')).to_have_count(1)
    expect(page.locator('#at-sync-in')).to_contain_text('Fusion à trois voies')
    capture(page, 'Ateliers-fusion')
    page.locator('#at-sync-plan input[type="radio"][value="theirs"]').first.check()
    page.get_by_role('button', name='Appliquer la fusion').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('1 variante conservée')
    merged = record(page, 'lieu', place['id'])['data']
    assert merged['note'] == 'Note de l’autre appareil' and merged['region'] == 'Région modifiée ici', merged
    assert record(page, 'lieu', 'essai-nouveau-0001'), 'the new place must be added'
    expect(page.locator('#at-root .at-review li', has_text='reçue de')).to_have_count(1)
    page.get_by_role('button', name='Clore la comparaison').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Comparaison close')


def check_integrity(page, entry, capture):
    page.goto(entry + '#ateliers/integrite')
    page.get_by_role('button', name='Contrôler maintenant').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Aucune anomalie', timeout=30000)
    title = page.evaluate("""async () => new Promise((ok, fail) => { const r = indexedDB.open('turath-fonds-v1');
        r.onsuccess = () => { const d = r.result, t = d.transaction('versions', 'readwrite'), s = t.objectStore('versions'), c = s.openCursor();
          c.onsuccess = () => { const v = c.result.value; v.text = v.text + '\\nligne ajoutée hors application'; c.result.update(v); t.oncomplete = () => { d.close(); ok(v.meta.title) } } };
        r.onerror = () => fail(r.error) })""")
    page.get_by_role('button', name='Contrôler maintenant').click()
    issue = page.locator('#at-root .at-review li.at-bad', has_text=title)
    expect(issue).to_contain_text('altéré', timeout=30000)
    capture(page, 'Ateliers-integrite')
    issue.get_by_role('button', name='Restaurer une copie saine').click()
    page.locator('#at-int-files').set_input_files(files_of(BACKUP['files']))
    expect(page.locator('#at-int-fix .at-chip')).to_have_text('Complète')
    page.locator('#at-int-fix input[name="bkpass"]').fill(PASS)
    page.get_by_role('button', name='Vérifier et restaurer cet élément').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Copie saine vérifiée et restaurée', timeout=30000)
    expect(page.locator('#at-root p.at-ok')).to_contain_text('Aucune anomalie')
    page.locator('#at-int-plan select[name="every"]').select_option('7')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Contrôle programmé')


def check_capacity(page, entry, capture):
    page.goto(entry + '#ateliers/capacite')
    page.locator('#at-cap select[name="n"]').select_option('10000')
    page.get_by_role('button', name='Lancer l’essai').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Essai terminé', timeout=120000)
    expect(page.locator('#at-root .at-dl')).to_contain_text('Recherche actuelle des fonds')
    capture(page, 'Ateliers-capacite')
    name, body = download_text(page, lambda: page.get_by_role('button', name='Publier le dernier rapport (JSON)').click())
    report = json.loads(body)
    assert report['schema'] == 'turath-capacite-1' and report['n'] == 10000 and report['storage']['writeMs'] > 0, body[:400]
    assert not page.evaluate("async () => (await indexedDB.databases()).some(d => d.name === 'turath-capacite-essai')")


def check_drill(page, entry, capture):
    page.goto(entry + '#ateliers/reprise')
    page.get_by_role('button', name='Lancer l’exercice').click()
    expect(page.locator('#at-root .at-msg')).to_contain_text('Exercice réussi', timeout=60000)
    expect(page.locator('#at-root .at-review li.at-bad')).to_have_count(0)
    expect(page.locator('#at-root .at-review')).to_contain_text('Œuvres retirées restées retirées')
    capture(page, 'Ateliers-reprise')
    name, md = download_text(page, lambda: page.get_by_role('button', name='Exporter le rapport (Markdown)').click())
    assert 'Réussi · Inventaires identiques' in md, md
    assert not page.evaluate("async () => (await indexedDB.databases()).some(d => d.name.startsWith('turath-reprise-'))")


def synth_wav(seconds=180, rate=8000, gaps=((58, 62), (118, 122))):
    """A tone with two quiet gaps at known places: no speech, no content."""
    import array, math
    pcm = array.array('h')
    for i in range(seconds * rate):
        t = i / rate
        quiet = any(a <= t < b for a, b in gaps)
        v = math.sin(2 * math.pi * 50 * t) * 0.002 if quiet else math.sin(2 * math.pi * 440 * t) * 0.4 * (0.6 + 0.4 * math.sin(math.pi * t))
        pcm.append(int(round(v * 32767)))
    data = pcm.tobytes()
    import struct
    head = b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(data))
    return head + data


ORAL = {}


def msg(page):
    return page.locator('#at-root .at-msg')


def audio_time(page, t=None):
    if t is not None:
        page.evaluate('t => { document.querySelector("#at-audio").currentTime = t }', t)
    return page.evaluate('document.querySelector("#at-audio").currentTime')


def wait_audio(page):
    for _ in range(200):
        if page.evaluate('(() => { const a = document.querySelector("#at-audio"); return !!a && a.readyState >= 1 && a.duration > 0 })()'):
            return
        page.wait_for_timeout(50)
    raise AssertionError('the recording never became playable')


def check_field(page, entry, capture):
    page.goto(entry + '#ateliers/terrain')
    form = page.locator('#at-person-form')
    form.locator('input[name="name"]').fill('Participant d’essai A')
    form.locator('input[name="alias"]').fill('Voix A')
    form.locator('input[name="contact"]').fill('contact-essai@example.invalid')
    form.locator('input[name="roles"][value="enseignant"]').check()
    form.locator('input[name="plang"][value="wo"]').check()
    form.locator('select[name="status"]').select_option('accorde')
    form.locator('input[name="scopes"][value="ecoute"]').check()
    form.locator('input[name="scopes"][value="communaute"]').check()
    page.get_by_role('button', name='Enregistrer l’intervenant').click()
    expect(msg(page)).to_contain_text('recueilli')
    form.locator('select[name="form"]').select_option('ecrit')
    page.get_by_role('button', name='Enregistrer l’intervenant').click()
    expect(msg(page)).to_contain_text('consentement : accordé')
    form.locator('input[name="name"]').fill('Participant d’essai B')
    page.get_by_role('button', name='Enregistrer l’intervenant').click()
    expect(msg(page)).to_contain_text('consentement : en attente')
    field = page.locator('#at-field')
    expect(field.locator('input[name="code"]')).to_have_value(re.compile(r'T-\d{4}-001'))
    field.locator('input[name="title"]').fill('Collecte d’essai')
    field.locator('input[name="languages"][value="wo"]').check()
    field.locator('input[name="languages"][value="fr"]').check()
    field.locator('label.at-check', has_text='Participant d’essai A').locator('input').check()
    field.locator('label.at-check', has_text='Participant d’essai B').locator('input').check()
    field.locator('input[name="community"]').check()
    page.locator('#at-field input[data-at-file="pick"]').set_input_files({'name': 'collecte-essai.wav', 'mimeType': 'audio/wav', 'buffer': synth_wav()})
    expect(msg(page)).to_contain_text('Fichier prêt')
    expect(page.locator('#at-field')).to_contain_text('collecte-essai.wav')
    page.get_by_role('button', name='Enregistrer', exact=True).click()
    expect(msg(page)).to_contain_text('avec son fichier audio', timeout=30000)
    item = page.locator('#at-inventory .at-item', has_text='Collecte d’essai')
    expect(item).to_contain_text('3:00')
    expect(item).to_contain_text('1 accord en attente')
    expect(item).to_contain_text('Communauté d’origine')
    ORAL['id'] = item.get_attribute('data-rec')
    loans = page.locator('#at-loan-form')
    loans.locator('input[name="item"]').fill('Enregistreur d’essai')
    loans.locator('input[name="owner"]').fill('Association d’essai')
    loans.locator('input[name="due"]').fill('2026-01-05')
    page.get_by_role('button', name='Ajouter le matériel').click()
    expect(page.locator('#at-loans li', has_text='Enregistreur d’essai')).to_contain_text('En retard')
    expect(page.locator('#at-root .at-panel').first).to_contain_text('1 en retard')
    capture(page, 'Ateliers-terrain')
    page.locator('#at-loans li', has_text='Enregistreur d’essai').get_by_role('button', name='Marquer rendu').click()
    expect(page.locator('#at-loans li', has_text='Enregistreur d’essai')).to_contain_text('Rendu')
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter l’inventaire (CSV)').click())
    assert 'Collecte d’essai' in body and 'example.invalid' not in body and 'Participant d’essai' not in body, body
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter l’inventaire (JSON)').click())
    data = json.loads(body)
    assert data['items'][0]['file']['size'] > 2_000_000 and 'example.invalid' not in body, body[:300]


def check_lesson(page, entry, capture):
    page.goto(entry + '#ateliers/terrain')
    page.locator('#at-inventory .at-item', has_text='Collecte d’essai').get_by_role('button', name='Segmenter').click()
    expect(page).to_have_url(re.compile('#ateliers/lecon\\.'))
    wait_audio(page)
    seg = page.locator('#at-seg')

    def add(start, end, who, lang, text=''):
        if start is not None:
            seg.locator('input[name="start"]').fill(start)
        seg.locator('input[name="end"]').fill(end)
        seg.locator('select[name="speaker"]').select_option(label=who)
        seg.locator('select[name="lang"]').select_option(lang)
        if text:
            seg.locator('textarea[name="text"]').fill(text)
        page.get_by_role('button', name='Ajouter le segment').click()
        expect(msg(page)).to_contain_text('Segment ajouté')

    add('0:05', '0:20', 'Participant d’essai A', 'wo', 'Phrase d’essai un')
    expect(seg.locator('input[name="start"]')).to_have_value('0:20.000')
    add(None, '0:35', 'Participant d’essai B', 'fr', 'Phrase d’essai deux')
    add('0:30', '0:40', 'Participant d’essai A', 'wo', 'Phrase d’essai trois')
    audio_time(page, 50)
    page.get_by_role('button', name='Début = position de lecture').click()
    expect(seg.locator('input[name="start"]')).to_have_value('0:50.000')
    add(None, '0:55', 'Participant d’essai A', 'ar', 'Phrase d’essai quatre')
    expect(page.locator('#at-segs li')).to_have_count(4)
    expect(page.locator('#at-segs')).to_contain_text('Deux voix en même temps de 0:30.000 à 0:35.000')
    expect(page.locator('#at-root')).to_contain_text('Wolof · 0:25')
    # Filtering the list must keep the segment being typed.
    seg.locator('input[name="end"]').fill('1:10')
    seg.locator('textarea[name="text"]').fill('Brouillon d’essai')
    page.locator('#at-seg-filter select[name="fl"]').select_option('wo')
    expect(page.locator('#at-segs li')).to_have_count(2)
    expect(seg.locator('input[name="end"]')).to_have_value('1:10')
    expect(seg.locator('textarea[name="text"]')).to_have_value('Brouillon d’essai')
    page.locator('#at-seg-filter select[name="fl"]').select_option('')
    expect(page.locator('#at-segs li')).to_have_count(4)
    capture(page, 'Ateliers-lecon')
    name, vtt = download_text(page, lambda: page.get_by_role('button', name='Sous-titres (WebVTT)').click())
    assert name.endswith('-communaute.vtt') and '<v Voix A><lang wo>Phrase d’essai un</lang></v>' in vtt, vtt
    assert 'Phrase d’essai deux' not in vtt and 'Participant' not in vtt, 'pending consent and civil names stay out of a shared file'
    page.locator('#at-consents li', has_text='Participant d’essai A').get_by_role('button', name='Retirer son témoignage').click()
    page.get_by_role('button', name='Confirmer le retrait').click()
    expect(msg(page)).to_contain_text('motif')
    page.locator('#at-decision input[name="reason"]').fill('Demande d’essai')
    page.get_by_role('button', name='Confirmer le retrait').click()
    expect(msg(page)).to_contain_text('3 segments masqués')
    expect(page.locator('#at-segs li.at-masked')).to_have_count(3)
    expect(page.locator('#at-segs')).not_to_contain_text('Phrase d’essai un')
    expect(page.locator('#at-segs').get_by_role('button', name='Supprimer')).to_have_count(1)
    audio_time(page, 6)
    for _ in range(60):
        if audio_time(page) >= 19.9:
            break
        page.wait_for_timeout(50)
    assert audio_time(page) >= 19.9, 'a withdrawn voice must be skipped'
    capture(page, 'Ateliers-retrait')
    page.locator('#at-export select[name="scope"]').select_option('ecoute')
    name, md = download_text(page, lambda: page.get_by_role('button', name='Transcription (Markdown)').click())
    assert 'Phrase d’essai deux' in md and 'Phrase d’essai un' not in md and 'Phrase d’essai quatre' not in md, md
    page.locator('#at-export select[name="scope"]').select_option('publication')
    page.get_by_role('button', name='Tableau (CSV)').click()
    expect(msg(page)).to_contain_text('réservé à la communauté')


def check_chapters(page, entry, capture):
    page.goto(entry + '#ateliers/chapitres.' + ORAL['id'])
    wait_audio(page)
    page.locator('#at-propose select[name="every"]').select_option('60')
    page.get_by_role('button', name='Proposer').click()
    expect(page.locator('#at-propose')).to_contain_text('3 chapitres proposés · 2 limites calées sur une pause', timeout=30000)
    expect(page.locator('#at-propose')).to_contain_text('1:00 · pause')
    page.get_by_role('button', name='Adopter ce découpage').click()
    expect(msg(page)).to_contain_text('3 chapitres créés')
    audio_time(page, 90)
    page.get_by_role('button', name='Nouveau chapitre à la position de lecture').click()
    expect(msg(page)).to_contain_text('Nouveau chapitre à 1:30')
    expect(page.locator('#at-chapters li')).to_have_count(4)
    page.locator('#at-chapters li').first.get_by_role('button', name='Modifier').click()
    edit = page.locator('#at-chap-edit')
    edit.locator('input[name="title"]').fill('Ouverture d’essai')
    edit.locator('input[name="checked"]').check()
    page.get_by_role('button', name='Enregistrer le chapitre').click()
    expect(page.locator('#at-chapters li').first).to_contain_text('Vérifié')
    capture(page, 'Ateliers-chapitres')
    page.locator('#at-chapters li', has_text='1:00 → 1:30').get_by_role('button', name='Fusionner avec le suivant').click()
    expect(page.locator('#at-chapters li')).to_have_count(3)
    name, vtt = download_text(page, lambda: page.get_by_role('button', name='Chapitres (WebVTT)').click())
    assert 'Ouverture d’essai' in vtt and '00:01:00.000 --> 00:02:00.000' in vtt, vtt


def check_listening(page, entry, capture):
    page.goto(entry + '#ateliers/ecoute.' + ORAL['id'])
    wait_audio(page)
    treat = page.locator('#at-treat')
    treat.locator('select[name="highpass"]').select_option('80')
    treat.locator('select[name="hum"]').select_option('50')
    page.get_by_role('button', name='Enregistrer comme version').click()
    expect(msg(page)).to_contain_text('Version 1 enregistrée')
    page.locator('#at-treat select[name="lowpass"]').select_option('6000')
    page.get_by_role('button', name='Enregistrer comme version').click()
    expect(msg(page)).to_contain_text('Version 2 enregistrée')
    page.get_by_role('button', name='Annuler le dernier traitement').click()
    expect(msg(page)).to_contain_text('Retour à la version 1')
    expect(page.locator('#at-versions li')).to_have_count(3)
    expect(page.locator('#at-versions li.at-current')).to_contain_text('Version 1')
    page.get_by_role('button', name='Rétablir').click()
    expect(page.locator('#at-versions li.at-current')).to_contain_text('Version 2')
    # Switching what is heard keeps a setting being chosen.
    treat.locator('select[name="compress"]').select_option('leger')
    page.get_by_role('button', name='Version traitée').click()
    expect(page.get_by_role('button', name='Version traitée')).to_have_attribute('aria-pressed', 'true')
    expect(treat.locator('select[name="compress"]')).to_have_value('leger')
    treat.locator('select[name="compress"]').select_option('non')
    page.locator('#at-abx-form select[name="len"]').select_option('10')
    page.get_by_role('button', name='Commencer le test').click()
    for i in range(8):
        expect(page.locator('#at-abx')).to_contain_text(f'Essai {i + 1} sur 8')
        if i == 0:
            # A blind test cannot be spoiled by the direct A/B switch.
            expect(page.locator('#at-monitor button')).to_have_count(0)
            capture(page, 'Ateliers-ecoute')
        page.get_by_role('button', name='Écouter X').click()
        page.get_by_role('button', name='X est A').click()
    expect(page.locator('#at-abx')).to_contain_text('bonnes réponses sur 8')
    expect(page.get_by_role('button', name='Original')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#at-abx summary')).to_contain_text('1 test enregistré')
    name, body = download_text(page, lambda: page.get_by_role('button', name='Exporter les réglages (JSON)').click())
    data = json.loads(body)
    assert data['schema'] == 'turath-traitements-1' and len(data['versions']) == 2 and data['current'] == 2, body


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
EXTRA = [('check_field', check_field), ('check_lesson', check_lesson), ('check_chapters', check_chapters), ('check_listening', check_listening),
         ('check_backup', check_backup), ('check_vault', check_vault), ('check_packages', check_packages), ('check_merge', check_merge),
         ('check_integrity', check_integrity), ('check_capacity', check_capacity), ('check_drill', check_drill)]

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
