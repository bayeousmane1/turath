"""Read the packed commentaries: python3 lire.py 112:1-4 mawardi:900 razi:600 ...  (vowels removed for quick reading)"""
import json,sys,zlib
from functools import lru_cache
from pathlib import Path
HERE=Path(__file__).resolve().parent

@lru_cache(None)
def opened(key):
    data=(HERE/'textes'/f'{key}.tfp').read_bytes()
    cut=data.index(b'\n')
    return json.loads(data[:cut]),data[cut+1:]

@lru_cache(64)
def surah(key,s):
    """Blocks [first verse, last verse, text] of one surah."""
    head,body=opened(key)
    start=sum(head['sizes'][:s-1])
    raw=zlib.decompress(body[start:start+head['sizes'][s-1]],-15)
    table=head['table'];out=[];i=0
    while i<len(raw):
        if raw[i]==255: out.append(chr(int.from_bytes(raw[i+1:i+4],'little')));i+=4
        else: out.append(table[raw[i]]);i+=1
    text=''.join(out)
    return [(int(a),int(b),t) for a,b,t in (p.split('\x01') for p in text.split('\x02'))] if text else []

if __name__=='__main__':
    from pack import MARKS
    ref,*wanted=sys.argv[1:]
    s,span=ref.split(':');a,_,b=span.partition('-');a=int(a);b=int(b or a)
    for w in wanted:
        key,_,limit=w.partition(':');skip,_,limit=limit.rpartition('+')
        for x,y,t in surah(key,int(s)):
            if y>=a and x<=b:
                t=MARKS.sub('',t).replace('\n',' / ');n=int(limit or 800);k=int(skip or 0)
                print(f'[{key} {s}:{x}-{y}] {t[k:k+n]}{" …" if len(t)>k+n else ""}')
