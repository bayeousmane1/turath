"""Exercise actual decoding and seeking without microphone, network or licensed fixtures."""
from pathlib import Path
import array, io, math, wave, base64
from playwright.sync_api import expect

def wav_bytes(seconds):
    buf=io.BytesIO()
    with wave.open(buf,'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(16000)
        values=array.array('h',(int(8000*math.sin(2*math.pi*(260+int(i/16000)*30)*i/16000)) if .2<(i/16000)%(seconds/3)<seconds/3-.2 else 0 for i in range(16000*seconds)))
        f.writeframes(values.tobytes())
    return buf.getvalue()

def upload(name,mime,data):
    return {'name':name,'mimeType':mime,'buffer':data}

def check_media(page,width,out,desktop=False,folder=None):
    def wait_ready(condition):
        for _ in range(90):
            if page.evaluate(condition):return
            page.wait_for_timeout(80)
        raise AssertionError((condition,page.locator('#mr-notice').inner_text(),page.locator('.mr audio').evaluate('el=>[el.currentTime,el.duration,el.error?.message]')))
    def act(key):return page.locator('.mr [data-m="'+key+'"]')
    def item(i):return page.locator('#mr-items button').nth(i)
    def capture(name):
        page.locator('.mr').evaluate('el=>el.scrollIntoView({block:"start",behavior:"instant"})')
        page.screenshot(path=out/(('Studio-' if desktop else 'Android-')+name+'-'+str(width)+'.png'))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    def credit(name):
        for k,v in [('credit',name),('rights','Essai technique'),('origin','Local')]:
            page.locator('[data-meta='+k+']').fill(v)
    if desktop:
        page.locator('.book .booktools button').last.click()
    else:
        page.locator('#f-root a[href*="fonds/a-"]').click()
    expect(page.locator('#mr-records')).to_be_attached()
    page.locator('#mr-records').set_input_files([upload('A.wav','audio/wav',wav_bytes(6)),upload('B.wav','audio/wav',wav_bytes(9))])
    expect(page.locator('#mr-items button')).to_have_count(2)
    credit('Voix A')
    item(1).click()
    credit('Voix B')
    act('listen').click()
    wait_ready('document.querySelector(".mr audio").readyState>=1')
    assert page.locator('.mr audio').evaluate('el=>el.duration')==6
    capture('Ecoute')
    act('play').click()
    wait_ready('document.querySelector(".mr audio").currentTime>.08')
    act('play').click()
    assert page.locator('.mr audio').evaluate('el=>el.paused')
    act('next').click()
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    page.locator('#mr-voice').select_option('1')
    wait_ready('document.querySelector(".mr audio").duration===9 && document.querySelector(".mr audio").currentTime>2.5')
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    act('sync').click()
    page.locator('#mr-sync details summary').click()
    raw=b'WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nA\n\n00:00:03.000 --> 00:00:06.000\nB\n\n00:00:06.000 --> 00:00:09.000\nC\n'
    page.locator('#mr-captions').set_input_files(upload('time.vtt','text/vtt',raw))
    expect(page.locator('#mr-from')).to_have_value('00:00:03.000')
    expect(page.locator('#mr-kind')).to_contain_text('importé')
    act('later').click()
    expect(page.locator('#mr-from')).to_have_value('00:00:03.100')
    act('undo').click()
    expect(page.locator('#mr-from')).to_have_value('00:00:03.000')
    if not desktop:
        page.evaluate("window.TurathSave={postMessage:s=>window.timing=JSON.parse(s)}")
        act('timing').click()
        assert page.evaluate('window.timing.schema==="turath-time-v1" && !("text" in timing) && timing.cues.length===3')
    else:
        with page.expect_download() as downloaded:act('srt').click()
        assert '00:00:03,000' in downloaded.value.path().read_text()
    act('assets').click()
    png=page.evaluate("""()=>{
     const c=document.createElement('canvas');c.width=640;c.height=340;
     const ctx=c.getContext('2d');ctx.fillStyle='#f3e8c9';ctx.fillRect(0,0,640,340);
     ctx.fillStyle='#12382f';ctx.font='32px serif';
     for(let i=0;i<3;i++)ctx.fillText('Essai technique '+(i+1),90,80+i*90);
     return c.toDataURL('image/png').split(',')[1]}""")
    page.locator('#mr-pages').set_input_files(upload('Folio.png','image/png',base64.b64decode(png)))
    expect(page.locator('#mr-items button')).to_have_count(3)
    credit('Source QA')
    act('page').click()
    wait_ready('document.getElementById("mr-image").width>300')
    act('box').click()
    image=page.locator('#mr-image')
    image.scroll_into_view_if_needed()
    r=image.bounding_box()
    page.mouse.move(r['x']+r['width']*.1,r['y']+r['height']*.36)
    page.mouse.down()
    page.mouse.move(r['x']+r['width']*.8,r['y']+r['height']*.55,steps=4)
    page.mouse.up()
    expect(page.locator('#mr-zones button')).to_contain_text('N° 2')
    capture('Feuillet')
    act('next').click()
    page.locator('#mr-zones button').click()
    expect(page.locator('#mr-num')).to_contain_text('2 / 3')
    act('zoom').click()
    expect(act('zoom')).to_contain_text('Page entière')
    act('save').click()
    expect(page.locator('#mr-state')).not_to_contain_text('attente')
    if desktop:
        act('assets').click()
        page.locator('#mr-consent').check()
        with page.expect_download() as downloaded:act('bundle').click()
        target=Path(folder)/'roundtrip.turath'
        downloaded.value.save_as(target)
        assert target.read_bytes()[:8]==b'TURATH1\n'
        page.locator('#close').click()
        page.locator('#reopen').set_input_files(target)
    else:
        page.reload()
    expect(page.locator('#mr-voice option')).to_have_count(2)
    act('page').click()
    expect(page.locator('#mr-zones button')).to_have_count(1)
    if desktop or width==800:
        act('listen').click()
        wait_ready('document.querySelector(".mr audio").readyState>=1')
        page.locator('#mr-practice summary').click()
        page.locator('#mr-a').fill('1')
        page.locator('#mr-b').fill('1')
        page.locator('#mr-reps').select_option('2')
        page.locator('#mr-rest').select_option('0')
        page.locator('#mr-rate').select_option('2')
        act('loop').click()
        expect(page.locator('#mr-rehearsal')).to_contain_text('Série terminée.',timeout=10000)
        assert page.locator('.mr audio').evaluate('el=>el.paused')
        print('PASS two-pass bounded playback at double speed',width,flush=True)
    if desktop:page.locator('#close').click()
    print('PASS two real WAV files, playback, switch, timestamps, region, export and reopen',width,flush=True)
