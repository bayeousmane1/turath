"""Mode familial : trois actions, routes fermées, sortie par une opération."""
from playwright.sync_api import expect

def check_famille(page,entry,width,capture):
    page.goto(entry+'#famille')
    expect(page.get_by_role('heading',name='Mode familial')).to_be_visible()
    for v in ['quran','direct','wirds']:
        page.locator(f'input[value={v}]').check()
    expect(page.locator('input[value=learn]')).to_be_disabled()
    page.get_by_role('button',name='Activer le mode familial').click()
    expect(page.locator('.fam-tile')).to_have_count(3)
    assert page.locator('.mobile-nav').is_hidden()
    capture(page,f'Famille-{width}')
    page.evaluate("location.hash='#notes'")
    expect(page.locator('.fam-tile')).to_have_count(3)
    assert page.evaluate('location.hash')=='#home'
    page.locator('.fam-tile').nth(2).click()
    expect(page.locator('#wird-space')).to_be_attached()
    page.locator('#wird-space a[href="#home"]').first.click()
    expect(page.locator('.fam-tile')).to_have_count(3)
    page.get_by_role('link',name='Réglages du mode familial').click()
    page.locator('input[name=answer]').fill('1')
    page.get_by_role('button',name='Quitter').click()
    expect(page.locator('.fam-error')).to_have_text('Résultat incorrect.')
    a,b=page.locator('.fam-gate label').inner_text().split('=')[0].split('+')
    page.locator('input[name=answer]').fill(str(int(a)+int(b)))
    page.get_by_role('button',name='Quitter').click()
    expect(page.locator('.daily-hero')).to_be_visible()
    assert page.locator('.fam-tile').count()==0
    print('PASS family mode',width)

def check_affichage(page,entry,width,capture):
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1.3"]').check()
    page.locator('input[name=lv-contrast]').check()
    page.reload()
    assert page.evaluate("document.documentElement.classList.contains('lv-zoom')&&document.documentElement.classList.contains('lv-contrast')")
    for h in ['home','quran/live-intelligent','wirds']:
        page.evaluate(f"location.hash='#{h}'")
        page.wait_for_timeout(400)
        assert page.evaluate('document.scrollingElement.scrollWidth<=innerWidth+1'),h
    capture(page,f'Affichage-{width}')
    page.goto(entry+'#affichage')
    page.locator('input[name=lv-zoom][value="1"]').check()
    page.locator('input[name=lv-contrast]').uncheck()
    assert not page.evaluate("document.documentElement.classList.contains('lv-zoom')")
    print('PASS low vision display',width)
