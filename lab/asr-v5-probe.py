"""V5 acoustic probe: measured CPU inference, virtual real-time queue. Development only."""
from collections import deque
from pathlib import Path
import argparse, hashlib, json, os, subprocess, time, urllib.request
import numpy as np
RATE=16000
MODEL_SHA='88f9df290d57b8890275d79187b77515aeeb12626a42bc76cbd0f8bfcaff00f0'
PROFILES={'v4':(.8,.6,12,2),'rapid4':(.48,.32,4.8,2),'rapid6':(.56,.4,6.4,2),'threads4':(.8,.6,12,4)}

def windows(wave,profile):
    first,step,limit,_=profile; first,step,limit=[round(v*RATE) for v in (first,step,limit)]
    pcm=np.clip(np.rint(wave*32768),-32768,32767).astype(np.int16)
    used=[]; pre=deque(maxlen=10); nused=quiet=voiced=wid=0; nextat=first; noise=.002
    for start in range(0,len(pcm),320):
        f=pcm[start:start+320].astype(np.float32)/32768.; t=(start+len(f))/RATE
        rms=float(np.sqrt(np.mean(f.astype(np.float64)**2))); speech=rms>max(.004,min(.025,noise*(3 if not nused else 1.9)))
        if not speech and not nused:
            noise=.97*noise+.03*min(.025,rms);pre.append(f);continue
        if not nused and speech:
            used=list(pre);nused=sum(map(len,used));pre.clear()
        f=f[:max(0,limit-nused)];used.append(f);nused+=len(f)
        if speech: quiet=0;voiced+=1
        else:quiet+=1
        if quiet>=28 or nused>=limit:
            if voiced>=12:yield t,wid,True,'limit' if nused>=limit else 'silence',np.concatenate(used)
            used=[];nused=quiet=voiced=0;nextat=first;wid+=1
        elif nused>=nextat and voiced>=12:
            nextat+=step;yield t,wid,False,'partial',np.concatenate(used)
    if voiced>=12:yield len(pcm)/RATE,wid,True,'stop',np.concatenate(used)

def replay(wave,profile,decode):
    """Virtual arrival times, measured decode costs, queue of four; finals never silently dropped."""
    pending=deque();busy=0.;rows=[];dropped=0;overflow=False
    def run(chunk):
        nonlocal busy
        t,wid,fin,boundary,samples=chunk
        started=max(busy,t);text,dt=decode(samples);busy=started+dt
        rows.append({'at':busy,'audio_end':t,'windowId':wid,'final':fin,'boundary':boundary,'text':text,'decode':dt,'queue':started-t,'audio':len(samples)/RATE})
    for chunk in windows(wave,profile):
        at=chunk[0]
        while pending and busy<=at:run(pending.popleft())
        dropped+=sum(not c[2] for c in pending);pending=deque(c for c in pending if c[2])
        if busy<=at and not pending:run(chunk)
        elif len(pending)<4:pending.append(chunk)
        elif chunk[2]:overflow=True;break
        else:dropped+=1
    while pending and not overflow:run(pending.popleft())
    return rows,dropped,overflow

def clean_audio(path):
    raw=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','s16le','pipe:1'],check=True,capture_output=True,timeout=60).stdout
    return np.frombuffer(raw,'<i2').astype(np.float32)/32768.

def public_sessions(cache):
    # Same public listening endpoints already used by the app. Development only: training overlap unknown.
    groups=[(103,1,3),(112,1,4),(55,1,8),(8,1,4)]
    for reciter in ('Alafasy/mp3','AbdulBaset/Mujawwad/mp3'):
        for sur,a,z in groups:
            parts=[np.zeros(RATE,np.float32)];timeline=[];t=1.
            for aya in range(a,z+1):
                file=cache/(reciter.replace('/','-')+f'-{sur:03d}{aya:03d}.mp3')
                if not file.exists():
                    url=f'https://verses.quran.foundation/{reciter}/{sur:03d}{aya:03d}.mp3'
                    with urllib.request.urlopen(url,timeout=40) as r:data=r.read(8_000_001)
                    assert 0<len(data)<=8_000_000;file.write_bytes(data)
                w=clean_audio(file);assert 0<len(w)<120*RATE
                timeline.append({'key':f'{sur}:{aya}','start':t,'end':t+len(w)/RATE})
                parts.extend([w,np.zeros(8000,np.float32)]);t+=len(w)/RATE+.5
            yield reciter+f':{sur}',np.concatenate(parts),timeline

def degraded(w,seed):
    from scipy.signal import butter,sosfilt
    rng=np.random.default_rng(seed);n=rng.standard_normal(len(w)).astype(np.float32)
    rms=lambda a:float(np.sqrt(np.mean(a.astype(np.float64)**2)))
    if rng.random()<.5:n=sosfilt(butter(3,[100,3800],fs=RATE,btype='bandpass',output='sos'),n).astype(np.float32)
    x=w+n*rms(w)*10**(-5/20)/max(rms(n),1e-8);original=x.copy()
    for delay,gain in ((480,.30),(1168,.19),(2480,.12),(4016,.07)):
        if delay<len(x):x[delay:]+=gain*original[:-delay]
    x=sosfilt(butter(3,[220,3400],fs=RATE,btype='bandpass',output='sos'),x).astype(np.float32)
    return x/max(1.,float(np.max(np.abs(x))))

JS=r'''const fs=require('fs');const Q=require('./quran-core');const c=Q.make(require('./quran-data.json'));
const L=require('./live-assist').make(c),I=require('./live-intelligent').make(c);
const V4=require('./live-intelligent-original').make(c);
const out=[];for(const row of JSON.parse(fs.readFileSync(0,'utf8'))){for(const [name,engine] of [['classic',L],['v4',V4],['v5',I]]){
 const s=engine.session();let times=[];for(const r of row.rows){const meta={windowId:r.windowId,boundary:r.boundary},t=performance.now();if(r.final)s.feed(r.text,Math.round(r.at*1000),meta);else if(r.text.trim())s.interim(r.text,meta,Math.round(r.at*1000));times.push(performance.now()-t)}
 out.push({id:row.id,profile:row.profile,cond:row.cond,engine:name,events:s.snapshot().events,decisionMs:times.reduce((a,b)=>a+b,0)})}}
console.log(JSON.stringify(out));'''

def score(rows,timeline):
    matched={};false=0
    for event in rows:
        t=event['at']/1000
        choices=[(i,x) for i,x in enumerate(timeline) if x['key']==event['key'] and x['start']<=t<=x['end']+3]
        if not choices:false+=1;continue
        i,x=choices[-1];matched.setdefault(i,t-x['start'])
    return {'correct':len(rows)-false,'false':false,'covered':len(matched),'total':len(timeline),'latencies':list(matched.values())}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--manifest',type=Path);ap.add_argument('--output',type=Path,default=Path('RAPPORT-V5-ACOUSTIQUE.json'));ap.add_argument('--self-test',action='store_true');args=ap.parse_args()
    if args.self_test:
        w=np.r_[np.full(35200,.061),np.zeros(8960)].astype(np.float32)
        chunks=list(windows(w,PROFILES['v4']));assert [round(x[0],2) for x in chunks]==[.8,1.4,2.,2.6,2.76] or [round(x[0],2) for x in chunks]==[.8,1.4,2.,2.76]
        rows,d,o=replay(w,PROFILES['v4'],lambda x:('',.02));assert not o and rows[-1]['final'];print('Window and queue smoke OK');return
    import sherpa_onnx
    model=Path('asr-assets/model.int8.onnx');assert hashlib.file_digest(model.open('rb'),'sha256').hexdigest()==MODEL_SHA
    cache=Path('.audio-probe-cache');cache.mkdir(exist_ok=True)
    if args.manifest:
        entries=json.loads(args.manifest.read_text());sessions=[(str(x['id']),clean_audio(args.manifest.parent/x['file']),x['timeline']) for x in entries]
    else:sessions=list(public_sessions(cache))
    assert sessions
    traces=[];stats=[]
    for name,p in PROFILES.items():
        rec=sherpa_onnx.OfflineRecognizer.from_zipformer_ctc(model=str(model),tokens='asr-assets/tokens.txt',num_threads=p[3])
        def decode(w):
            t=time.perf_counter();s=rec.create_stream();s.accept_waveform(RATE,w);rec.decode_stream(s);txt=' '.join(s.result.text.replace('▁',' ').split());return txt,time.perf_counter()-t
        decode(np.zeros(RATE,np.float32))
        for i,(sid,w,timeline) in enumerate(sessions):
            for cond,wave in [('clean',w),('combo',degraded(w,1090+i))]:
                rows,dropped,overflow=replay(wave,p,decode);traces.append({'id':sid,'cond':cond,'profile':name,'rows':rows});stats.append({'id':sid,'cond':cond,'profile':name,'audio_s':len(wave)/RATE,'decode_s':sum(x['decode'] for x in rows),'queue_p95_s':float(np.percentile([x['queue'] for x in rows],95)) if rows else None,'decodes':len(rows),'dropped_partial':dropped,'overflow':overflow});print(name,sid,cond,len(rows),flush=True)
        del rec
    orig=Path('live-intelligent.js').read_text();Path('live-intelligent-original.js').write_text(orig.replace("require('./fragment-guard-intelligent')","require('./guard-v4-original')"))
    output=json.loads(subprocess.run(['node','-e',JS],input=json.dumps(traces,ensure_ascii=False),text=True,capture_output=True,check=True,timeout=600).stdout)
    groups={};tl={sid:t for sid,_,t in sessions}
    for r in output:
        k=(r['profile'],r['cond'],r['engine']);a=groups.setdefault(k,{'correct':0,'false':0,'covered':0,'total':0,'latencies':[],'decisionMs':0})
        sc=score(r['events'],tl[r['id']]);a['decisionMs']+=r['decisionMs']
        for key in ('correct','false','covered','total'):a[key]+=sc[key]
        a['latencies']+=sc['latencies']
    summary=[]
    for (p,cond,e),a in groups.items():
        l=a.pop('latencies');summary.append(dict(profile=p,condition=cond,engine=e,**a,p50_s=float(np.median(l)) if l else None,p95_s=float(np.percentile(l,95)) if l else None))
    result={'scope':'development only; public studio voices may overlap training; no fresh speaker or device validation','model_sha':MODEL_SHA,'profiles':PROFILES,'hardware':os.uname().machine,'sessions':len(sessions),'summary':summary,'runtime':stats}
    args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result['summary'],indent=2))
if __name__=='__main__':main()
