"""Pack the classical Arabic commentaries for offline reading.

Usage: python3 pack.py <checkout of spa5k/tafsir_api> <turath-v041 folder>
The wording is kept as published. Only the modern editors' bracketed footnotes [[...]] and
the printed page marks are left out. Identical text repeated for neighbouring verses is stored once.
"""
import json,re,sys,zlib
from collections import Counter
from multiprocessing import Pool
from pathlib import Path

HERE=Path(__file__).resolve().parent
COMMIT='311a038bf532fa84566ca1bb2cdbeb210da3d5ed'
SOURCES={
 'tabari':'ar-tafsir-al-tabari','samarqandi':'tafsir-al-samarqandi','mawardi':'tafsir-al-mawardi',
 'baghawi':'ar-tafsir-al-baghawi','zamakhshari':'al-kashshaf-al-zamakhshari',
 'ibnatiyya':'al-muharrar-al-wajiz-ibn-atiyyah','ibnjawzi':'tafsir-ibn-al-jawzi','razi':'tafsir-al-razi',
 'qurtubi':'ar-tafseer-al-qurtubi','baydawi':'tafsir-al-baydawi','nasafi':'tafsir-al-nasafi',
 'ibnjuzayy':'tafsir-ibn-juzay','abuhayyan':'al-bahr-al-muhit','ibnkathir':'ar-tafsir-ibn-kathir',
 'thaalibi':'ar-tafsir-al-tha-alibi-527','jalalayn':'ar-tafsir-al-jalalayn'}
NOTE=re.compile(r'[ \t]*\[\[.*?\]\]',re.S)
PAGE=re.compile(r'\(p-[٠-٩0-9/ ]+\)\s*')
SHEET=re.compile(r'^\s*صفحة\s+[٠-٩0-9]+\s*$',re.M)
STAR=re.compile(r'^\s*(?:\*\s*)+$',re.M)
MARKS=re.compile(r'[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640\u200c-\u200f\ufeff]')

def clean(text):
    text=SHEET.sub('',STAR.sub('',PAGE.sub('',NOTE.sub('',text or ''))))
    text=re.sub(r'[ \t]+',' ',text)
    text=re.sub(r' ?\n ?','\n',text)
    text=re.sub(r'\n{2,}','\n',text).strip()
    text=re.sub(r'^[.\s،؛:]+','',text)
    return ''.join(c for c in text if c=='\n' or ord(c)>=32)

def norm(text):
    text=MARKS.sub('',text)
    text=re.sub('[أإآٱ]','ا',text)
    text=re.sub('[ىی]','ي',text).replace('ؤ','و').replace('ئ','ي').replace('ة','ه')
    return re.sub(r'\s+',' ',re.sub(r'[^\u0621-\u064a ]',' ',text)).strip()

def cites(block,verse):
    words=norm(verse).split()
    if len(words)<2: return bool(words) and words[0] in block
    return any(' '.join(words[i:i+2]) in block for i in range(len(words)-1))

def blocks(folder,surah,verses):
    path=folder/f'{surah}.json'
    rows=json.loads(path.read_text()) if path.exists() else []
    rows=rows if isinstance(rows,list) else rows.get('ayahs',[])
    texts={int(r['ayah']):clean(r['text']) for r in rows}
    out=[]
    for a in range(1,len(verses)+1):
        t=texts.get(a,'')
        if not t: continue
        if out and out[-1][2]==t and out[-1][1]==a-1: out[-1][1]=a
        else: out.append([a,a,t])
    # A verse without its own entry is attached to the previous block only when that block quotes it.
    filled=0
    for i,b in enumerate(out):
        stop=out[i+1][0] if i+1<len(out) else len(verses)+1
        n=None
        while b[1]+1<stop:
            n=n or norm(b[2])
            if not cites(n,verses[b[1]]): break
            b[1]+=1;filled+=1
    return out,filled

def build(job):
    key,slug,root,verses=job
    folder=Path(root)/'tafsir'/slug
    streams=[];covered=quoted=filled=0
    for s,vs in enumerate(verses,1):
        bs,f=blocks(folder,s,vs);filled+=f
        for a,b,t in bs:
            n=norm(t)
            for v in range(a,b+1): covered+=1;quoted+=cites(n,vs[v-1])
        streams.append('\x02'.join(f'{a}\x01{b}\x01{t}' for a,b,t in bs))
    table=''.join(c for c,_ in Counter(''.join(streams)).most_common(254))
    index={c:i for i,c in enumerate(table)}
    packed=[]
    for text in streams:
        raw=bytearray()
        for c in text:
            if c in index: raw.append(index[c])
            else: raw.append(255);raw+=ord(c).to_bytes(3,'little')
        z=zlib.compressobj(9,zlib.DEFLATED,-15,9)
        packed.append(z.compress(bytes(raw))+z.flush())
    head=json.dumps({'id':key,'slug':slug,'commit':COMMIT,'table':table,'sizes':[len(p) for p in packed],'verses':covered},ensure_ascii=False)
    data=head.encode()+b'\n'+b''.join(packed)
    (HERE/'textes'/f'{key}.tfp').write_bytes(data)
    return key,covered,quoted,filled,len(data)

def main():
    root,app=sys.argv[1:3]
    q=json.loads((Path(app)/'quran-data.json').read_text())
    verses=[q['searchText'][s['start']-1:s['start']-1+s['count']] for s in q['surahs']]
    assert sum(map(len,verses))==6236
    (HERE/'textes').mkdir(exist_ok=True)
    total=0
    with Pool(4) as pool:
        for key,c,n,f,size in pool.imap_unordered(build,[(k,s,root,verses) for k,s in SOURCES.items()],1):
            total+=size;print(f'{key:12} versets={c:5} citent_le_verset={n/c:.1%} rattaches={f:4} {size/1e6:.1f} Mo')
    print(f'total {total/1e6:.1f} Mo')

if __name__=='__main__': main()
