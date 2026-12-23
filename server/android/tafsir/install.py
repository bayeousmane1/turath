"""Put the cross-commentary explanation in the reader and its texts beside it, before build.cjs.
Usage: python3 server/android/tafsir/install.py <extracted source root>"""
import json,re,shutil,sys,zlib
from multiprocessing import Pool
from pathlib import Path

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from compile import build,typo
from pack import COMMIT,SOURCES
GROUP=48_000   # decompressed bytes read to show one passage

def once(text,old,new):
    assert text.count(old)==1,old
    return text.replace(old,new)

def split(job):
    """One commentary -> 114 files, each a short index and independent zlib streams."""
    key,out=job
    data=(HERE/'textes'/f'{key}.tfp').read_bytes();cut=data.index(b'\n');head=json.loads(data[:cut]);at=cut+1
    folder=Path(out)/key;folder.mkdir()
    table=head['table']
    code=lambda c: bytes([table.index(c)]) if c in table else b'\xff'+ord(c).to_bytes(3,'little')
    block,field=code('\x02'),code('\x01')
    # Escapes are matched first: their three bytes may hold any value.
    tokens=re.compile(b'(?:'+re.escape(block)+b')|(?:'+re.escape(field)+b')|\xff[\\s\\S]{3}')
    digits={table.index(d):d for d in '0123456789' if d in table}
    def number(b):
        n='';i=0
        while i<len(b):
            if b[i]==255: n+=chr(int.from_bytes(b[i+1:i+4],'little'));i+=4
            else: n+=digits[b[i]];i+=1
        return int(n)
    spans=[]
    for s,size in enumerate(head['sizes'],1):
        raw=zlib.decompress(data[at:at+size],-15);at+=size
        rows=[];start=0;fields=[]
        for m in tokens.finditer(raw):
            if m.group()==field: fields.append(m.start())
            elif m.group()==block: rows.append((start,m.start(),fields));start=m.end();fields=[]
        if raw: rows.append((start,len(raw),fields))
        index=[];streams=[];group=[];cover=[]
        def flush():
            if not group: return
            z=zlib.compress(raw[group[0][2]:group[-1][3]],9)
            index.append([group[0][0],group[-1][1],len(z)]);streams.append(z);group.clear()
        for a,b,f in rows:
            x=number(raw[a:f[0]]);y=number(raw[f[0]+len(field):f[1]]);cover+=[x,y]
            if group and b-group[0][2]>GROUP: flush()
            group.append((x,y,a,b))
        flush()
        if streams: (folder/f'{s}.bin').write_bytes(json.dumps(index,separators=(',',':')).encode()+b'\n'+b''.join(streams))
        spans.append(cover)
    return key,table,spans,head['verses']

def quran(s):
    a=s.index("const memo={\n");b=s.index("const topics=[");s=s[:a]+s[b:]
    a=s.index("function explain(i){");b=s.index("function info(){")
    s=s[:a]+"""function explain(i,back=false){const v=vAt(i),c=getCorpus();if(!v)return;QuranStudy.init(c);dialogType='explain';dialogKey=v.key;Tafsir.open(v,{corpus:c,show:showModal,packs:state.packs,back})}
"""+s[b:]
    a=s.index("async function onlineNotes(i){");b=s.index("function reciterModal(){");s=s[:a]+s[b:]
    s=once(s,"else if(a==='online-notes'&&v)await onlineNotes(i);","")
    s=once(s,"else if(a==='explain'&&v)explain(i);","else if(a==='explain'&&v)explain(i,b.dataset.back==='1');")
    s=once(s,"'Explication et sources'","'Explication'")
    return (HERE/'tafsir-core.js').read_text()+'\n'+(HERE/'tafsir.js').read_text()+'\n'+s

def sources(s):
    """The published source notice must describe what the application really contains."""
    lines=s.split('\n')
    old=[i for i,l in enumerate(lines) if l.startswith('- Tafsir : liens vers')]
    web=[i for i,l in enumerate(lines) if 'QuranEnc, `french_rashid`' in l]
    assert len(old)==len(web)==1
    lines[old[0]]=("- Tafsir : seize commentaires arabes classiques (IIIe/IXe–IXe/XVe siècle), lus hors connexion, et le commentaire abrégé contemporain « Al-Mukhtaṣar » en français. "
        f"Textes repris de https://github.com/spa5k/tafsir_api (révision {COMMIT[:12]}), notes des éditeurs modernes retirées. Aucun lien vers un site externe. "
        "Les explications croisées sont rédigées à partir des commentaires cités ; chaque citation arabe est retrouvée mot pour mot dans le commentaire cité, mais aucun savant n'a relu ces explications. Voir docs/TAFSIR.md dans le dépôt.")
    del lines[web[0]]
    return '\n'.join(lines)

def main():
    root=Path(sys.argv[1]).resolve();out=root/'dist'/'tafsir'
    done,cites=build(root)
    shutil.rmtree(out,ignore_errors=True);out.mkdir(parents=True)
    short=typo(json.loads((HERE/'textes'/'mukhtasar.json').read_text()))
    with Pool(4) as pool: books={k:(t,sp,n) for k,t,sp,n in pool.imap_unordered(split,[(k,str(out)) for k in SOURCES],1)}
    for s in range(1,115):
        page={'m':short[str(s)],'b':{k:books[k][1][s-1] for k in SOURCES},'x':{r.split(':')[1]:v for r,v in done.items() if r.startswith(f'{s}:')}}
        (out/f'{s}.json').write_text(json.dumps(page,ensure_ascii=False,separators=(',',':')))
    (out/'livres.json').write_text(json.dumps({'tables':{k:books[k][0] for k in SOURCES},'verses':{k:books[k][2] for k in SOURCES},'written':len(done)},ensure_ascii=False,separators=(',',':')))
    for name,change in {
        'quran.js':quran,
        'QURAN-SOURCES.md':sources,
        'style.css':lambda s:s+'\n'+(HERE/'tafsir.css').read_text(),
        # The explanation no longer consults any site: the page may now only reach itself.
        'template.html':lambda s:once(s," https://quranenc.com",""),
        'MainActivity.java':lambda s:once(s,'||("quranenc.com".equals(u.getHost())&&u.getPath().startsWith("/api/v1/"))',''),
    }.items():
        p=root/name;p.write_text(change(p.read_text()))
    size=sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    print(f'Installed {len(books)} commentaries ({size/1e6:.1f} MB), {len(done)} verses explained, {cites} quotes checked.')

if __name__=='__main__': main()
