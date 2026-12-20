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
    page.wait_for_function('window.atSaved!==null')
    env = page.evaluate('window.atSaved')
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
    expect(page.locator('#at-root .at-msg')).to_contain_text('1 variantes')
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


def check_ateliers(page, entry, width, capture, full=None):
    check_hub(page, entry, width, capture)
    if full is None:
        full = width == 800
    if not full:
        return
    for step in (check_collation, check_restitution, check_tei, check_two_hands, check_incipit, check_iiif):
        step(page, entry, capture)
        print('PASS', step.__name__, flush=True)
    for name, step in EXTRA:
        step(page, entry, capture)
        print('PASS', name, flush=True)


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
