"""Explication of a verse, on the packaged pages: a French summary of the commentaries, offline, no outside link."""
from playwright.sync_api import expect

def check_tafsir(page,entry,width,capture):
    asked=[]
    page.on('request',lambda r: asked.append(r.url))
    page.goto(entry+'#quran/112:2')
    page.locator('.q-verse.q-current [data-q=explain]').click()
    sheet=page.locator('#q-modal')
    expect(sheet.locator('.tf-core .tf-lead')).to_be_visible()
    capture(page,f'Explication-{width}')
    fits='e=>e.scrollWidth<=e.clientWidth+1'
    assert sheet.evaluate(fits),'Explication overflows'
    for gone in ('Consulter les exégèses','Rachid Maach','Aucun commentaire local','quran.com','lire le passage','Lire les textes','Al-Mukhtaṣar'):
        expect(sheet).not_to_contain_text(gone)
    assert sheet.locator('a[href^="http"]').count()==0
    # Each opinion is a line of French under its author's name, aligned with the others.
    says=sheet.locator('.tf-says li')
    assert says.count()>=2
    assert says.evaluate_all("l=>l.every(e=>e.querySelector('strong').textContent&&e.querySelector('span').textContent&&!/[\\u0621-\\u064a]/.test(e.textContent))")
    assert len(set(says.evaluate_all("l=>l.map(e=>Math.round(e.querySelector('span').getBoundingClientRect().left))")))==1
    says.first.scroll_into_view_if_needed()
    capture(page,f'Explication-avis-{width}')
    # A related verse, then back.
    sheet.locator('.tf-near button').first.click()
    expect(sheet.locator('.tf-return')).to_contain_text('112:2')
    sheet.locator('.tf-return').click()
    expect(sheet.locator('h2')).to_contain_text('112:2')
    expect(sheet.locator('.tf-return')).to_have_count(0)
    # The longest verse of the Quran and the last one have their summary too, inside the sheet.
    for key in ('2:282','114:6'):
        page.evaluate("document.querySelector('#q-modal').close()")
        page.goto(entry+f'#quran/{key}')
        page.locator('.q-verse.q-current [data-q=explain]').click()
        expect(sheet.locator('h2')).to_contain_text(key)
        expect(sheet.locator('.tf-core .tf-lead')).to_be_visible()
        assert sheet.locator('.tf-says li').count()>=2
        assert sheet.evaluate(fits),f'Explication {key} overflows'
    outside=[u for u in asked if not u.startswith('https://appassets.androidplatform.net/') and not u.startswith(('data:','blob:'))]
    assert not outside,outside
    # Leave the application as it was found: first launch, home page.
    page.evaluate("document.querySelector('#q-modal').close();localStorage.removeItem('turath-quran-private-v1')")
    page.goto('about:blank');page.goto(entry)
    expect(page.locator('.daily-hero')).to_be_visible()
    print(f'PASS explanation {width}',flush=True)
