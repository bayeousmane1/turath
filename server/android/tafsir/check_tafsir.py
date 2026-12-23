"""Explication of a verse, on the packaged pages: synthesis, short commentary, original texts, no outside link."""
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
    for gone in ('Consulter les exégèses','Rachid Maach','Aucun commentaire local','quran.com'):
        expect(sheet).not_to_contain_text(gone)
    assert sheet.locator('a[href^="http"]').count()==0
    assert sheet.locator('.tf-shelf li').count()>=12
    # An opinion opens its own Arabic sentence.
    first=sheet.locator('.tf-cite').first
    quote=first.locator('.tf-quote').inner_text()
    first.click()
    mark=sheet.locator('.tf-ar mark')
    expect(mark.first).to_be_in_viewport()
    assert ' '.join(''.join(mark.all_inner_texts()).split())==quote
    before=sheet.locator('.tf-ar').evaluate('e=>getComputedStyle(e).fontSize')
    # The reading bar sits right under the title, never on it.
    gap=sheet.evaluate("e=>e.querySelector('.tf-bar').getBoundingClientRect().top-e.querySelector('.q-modal-head').getBoundingClientRect().bottom")
    assert -1<=gap<=40,gap
    sheet.get_by_role('button',name='Agrandir le texte').click()
    assert sheet.locator('.tf-ar').evaluate('e=>getComputedStyle(e).fontSize')!=before
    sheet.get_by_role('button',name='Réduire le texte').click()
    assert sheet.evaluate(fits),'Arabic text overflows'
    capture(page,f'Explication-texte-{width}')
    sheet.get_by_role('button',name='‹ Explication').click()
    expect(sheet.locator('.tf-core')).to_be_visible()
    # A related verse, then back.
    sheet.locator('.tf-near button').first.click()
    expect(sheet.locator('.tf-return')).to_contain_text('112:2')
    sheet.locator('.tf-return').click()
    expect(sheet.locator('h2')).to_contain_text('112:2')
    expect(sheet.locator('.tf-return')).to_have_count(0)
    # A verse whose synthesis is not written still has its commentaries, and says so.
    page.evaluate("fetch('tafsir/2.json').then(r=>r.json()).then(p=>{window.__free=p.m.findIndex((_,i)=>!p.x[i+1])+1})")
    page.wait_for_function('window.__free!==undefined')
    free=page.evaluate('window.__free')
    if free:
        page.goto(entry+f'#quran/2:{free}')
        page.locator('.q-verse.q-current [data-q=explain]').click()
        expect(sheet.locator('.tf-short')).to_be_visible()
        expect(sheet.locator('.tf-wait')).to_be_visible()
        sheet.locator('[data-book=tabari]').click()
        expect(sheet.locator('.tf-ar p').first).to_be_visible()
        assert sheet.evaluate(fits)
    outside=[u for u in asked if not u.startswith('https://appassets.androidplatform.net/') and not u.startswith(('data:','blob:'))]
    assert not outside,outside
    # Leave the application as it was found: first launch, home page.
    page.evaluate("document.querySelector('#q-modal').close();localStorage.removeItem('turath-quran-private-v1')")
    page.goto('about:blank');page.goto(entry)
    expect(page.locator('.daily-hero')).to_be_visible()
    print(f'PASS explanation {width}',flush=True)
