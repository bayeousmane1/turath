from playwright.sync_api import expect
import io,wave,json

def check_regie(page,entry,width,capture):
    page.goto(entry+'#vertical')
    rg=page.locator('#rg')
    expect(rg).to_be_visible()
    stream=io.BytesIO()
    with wave.open(stream,'wb') as fp:
        fp.setnchannels(1)
        fp.setsampwidth(2)
        fp.setframerate(8000)
        fp.writeframes(b'\0'*8000*12)
    data={'title':'Atelier de lecture','src':'lecture.wav','cues':[
      {'start':0,'end':2,'text':'المكتبة','phonetic':'Al-maktaba','translation':'La bibliothèque'},
      {'startMs':2000,'text':'الكتاب','translation':'Le livre'}]}
    rg.locator('#rg-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    expect(rg.locator('.rg-word')).to_have_text('المكتبة')
    media=rg.locator('audio')
    rg.locator('#rg-audio').set_input_files({'name':'lecture.wav','mimeType':'audio/wav','buffer':stream.getvalue()})
    page.wait_for_function("document.querySelector('#rg audio').readyState>0")
    capture(page,f'Regie-{width}')
    rg.locator('[data-rg=next]').click()
    expect(rg.locator('.rg-word')).to_have_text('الكتاب')
    assert abs(media.evaluate('x=>x.currentTime')-2)<.06
    rg.locator('[data-rg=later]').click()
    expect(rg.locator('.rg-word')).to_have_text('المكتبة')
    rg.locator('[data-rg=play]').click()
    expect(rg.locator('.rg-word')).to_have_text('الكتاب')
    rg.locator('[data-rg=play]').click()
    rg.locator('[data-rg=project]').click()
    expect(rg.locator('.rg-out')).to_be_visible()
    capture(page,f'Projection-{width}')
    rg.locator('.rg-out').click()
    expect(rg.locator('.rg-out')).to_be_hidden()
    for path in ('atlas','discover','regie','quran/about'):
        page.goto(entry+'#'+path)
        expect(page.locator('#rg')).to_have_count(0)
        expect(page.locator('a[target="_blank"],a[href^="http"],a[href^="//"],#atlas-query')).to_have_count(0)
        if path=='atlas':
            expect(page.locator('#atlas-file')).to_have_count(1)
            expect(page.locator('main a[href="#fonds"]').first).to_be_visible()
    page.goto(entry+'#home')
