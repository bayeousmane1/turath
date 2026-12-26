"""Check the written syntheses and turn them into the files the reader loads.

Every opinion names its commentary and quotes its Arabic wording. The quote must be found, word for word,
in that commentary at that verse (vowels and punctuation aside); otherwise nothing is built.

  ## 112:1            verse
  = sentence          the essential meaning
  text                explanation, one paragraph per line
  * ar | tr | sense   key word
  ? question          a point the commentators discuss
  @razi | view | arabic quote        (or @razi 112:4 | ... when the passage sits at another verse)
  ! source lines before the first question describe the circumstances of revelation:  !tabari | text | quote
  > 2:255 7:180       related verses
"""
import difflib,json,re,sys
from pathlib import Path
from lire import surah
from pack import MARKS,SOURCES

HERE=Path(__file__).resolve().parent
NAMES={'tabari':'Ṭabarî','samarqandi':'Samarqandî','mawardi':'Mâwardî','baghawi':'Baghawî','zamakhshari':'Zamakhsharî','ibnatiyya':'Ibn ʿAṭiyya','ibnjawzi':'Ibn al-Jawzî','razi':'Râzî',
 'qurtubi':'Qurṭubî','baydawi':'Bayḍâwî','nasafi':'Nasafî','ibnjuzayy':'Ibn Juzayy','abuhayyan':'Abû Ḥayyân','ibnkathir':'Ibn Kathîr','thaalibi':'Thaʿâlibî','jalalayn':'Jalâlayn'}
FOLD={'أ':'ا','إ':'ا','آ':'ا','ٱ':'ا','ى':'ي','ی':'ي','ؤ':'و','ئ':'ي','ة':'ه'}

def spots(text):
    """Bare letters of the text and, for each, its place in the original."""
    out=[];at=[];gap=False
    for i,c in enumerate(text):
        if MARKS.match(c): continue
        c=FOLD.get(c,c)
        if '\u0621'<=c<='\u064a':
            if gap and out: out.append(' ');at.append(i)
            out.append(c);at.append(i);gap=False
        else: gap=True
    return ''.join(out),at

_seen={}
def find(key,s,a,quote):
    bare,_=spots(quote)
    if len(bare)<5: return None
    for x,y,t in surah(key,s):
        if x<=a<=y:
            k=(key,s,x)
            if k not in _seen: _seen[k]=spots(t)
            plain,at=_seen[k]
            i=(' '+plain+' ').find(' '+bare+' ')
            if i<0: continue
            end=at[i+len(bare)-1]+1
            while end<len(t) and MARKS.match(t[end]): end+=1
            return re.sub(r'\s+',' ',t[at[i]:end])
    return None

def read(path,counts):
    verses={};v=None;errors=[]
    def cite(line,no):
        where,view,quote=[p.strip() for p in line[1:].split('|')]
        key,_,ref=where.partition(' ')
        if key not in SOURCES: errors.append(f'{path.name}:{no} source inconnue {key}');return None
        if ref and not re.fullmatch(r'\d+:\d+',ref): errors.append(f'{path.name}:{no} renvoi mal écrit {ref}');return None
        s,a=map(int,(ref or v['ref']).split(':'))
        found=find(key,s,a,quote)
        if not found: errors.append(f'{path.name}:{no} citation absente de {key} {s}:{a} : {quote}');return None
        return [key,view,found]+([ref] if ref else [])
    for no,line in enumerate(path.read_text().splitlines(),1):
        line=line.strip().replace("'",'’')
        if not line or line.startswith('//'): continue
        if line.startswith('## '):
            ref=line[3:].strip();s,a=map(int,ref.split(':'))
            if not 1<=a<=counts[s-1] or ref in verses: errors.append(f'{path.name}:{no} verset {ref}')
            v=verses[ref]={'ref':ref,'e':'','t':[],'w':[],'c':[],'q':[],'l':[]}
        elif v is None: errors.append(f'{path.name}:{no} avant tout verset')
        elif line[0]=='=': v['e']=line[1:].strip()
        elif line[0]=='*':
            w=[p.strip() for p in line[1:].split('|')]
            if len(w)!=3: errors.append(f'{path.name}:{no} mot-clé')
            v['w'].append(w)
        elif line[0]=='!':
            c=cite(line,no)
            if c: v['c'].append(c)
        elif line[0]=='?': v['q'].append([line[1:].strip(),[]])
        elif line[0]=='@':
            if not v['q']: v['q'].append(['',[]])
            c=cite(line,no)
            if c: v['q'][-1][1].append(c)
        elif line[0]=='>':
            for r in line[1:].split():
                s,a=map(int,r.split(':'))
                if not (1<=s<=114 and 1<=a<=counts[s-1]): errors.append(f'{path.name}:{no} renvoi {r}')
                v['l'].append(r)
        else: v['t'].append(line)
    for ref,v in verses.items():
        if not v['e'] or not v['t']: errors.append(f'{path.name} {ref} sans essentiel ou sans explication')
        cited={c[0] for c in v['c']}|{c[0] for _,cs in v['q'] for c in cs}
        if len(cited)<2: errors.append(f'{path.name} {ref} : {len(cited)} commentaire(s) cité(s), deux au moins')
        if any(not cs for _,cs in v['q']): errors.append(f'{path.name} {ref} question sans avis')
        del v['ref']
    return verses,errors

LOIN=.8
def mots(t): return re.findall(r"[a-zà-ÿœ]+",t.lower().replace('’',"'"))
def trop_proches(done,app,counts):
    """The essential of a verse is our own wording: it never comes close to a published translation."""
    f=Path(app)/'quran-preview-nc.json'
    if not f.exists(): return []
    publiee=json.loads(f.read_text())['fr'];avant=[0]
    for n in counts: avant.append(avant[-1]+n)
    out=[]
    for ref,v in done.items():
        s,a=map(int,ref.split(':'));e=mots(v['e'])
        if len(e)<6: continue
        r=difflib.SequenceMatcher(None,e,mots(publiee[avant[s-1]+a-1]),autojunk=False).ratio()
        if r>=LOIN: out.append(f'{ref} : essentiel trop proche d’une traduction publiée ({r:.2f})')
    return out

def typo(v):
    """French spacing: the sign never leaves its word at the end of a line. Arabic is left alone."""
    if isinstance(v,dict): return {k:typo(x) for k,x in v.items()}
    if isinstance(v,list): return [typo(x) for x in v]
    if not isinstance(v,str) or re.search('[\u0600-\u06ff]',v): return v
    return re.sub(' (?=[;:!?»])','\u00a0',v).replace('« ','«\u00a0')

def build(app,out=None):
    q=json.loads((Path(app)/'quran-data.json').read_text())
    counts=[s['count'] for s in q['surahs']]
    done={};errors=[];cites=0
    for path in sorted((HERE/'syntheses').glob('*.txt')):
        verses,bad=read(path,counts);errors+=bad
        for ref,v in verses.items():
            if ref in done: errors.append(f'{ref} rédigé deux fois')
            done[ref]=typo(v);cites+=len(v['c'])+sum(len(cs) for _,cs in v['q'])
    errors+=trop_proches(done,app,counts)
    if errors: raise SystemExit('\n'.join(errors)+f'\n{len(errors)} erreur(s)')
    if out:
        out=Path(out);out.mkdir(parents=True,exist_ok=True)
        for s in range(1,115):
            part={r.split(':')[1]:v for r,v in done.items() if r.startswith(f'{s}:')}
            if part: (out/f'{s}.json').write_text(json.dumps(part,ensure_ascii=False,separators=(',',':')))
    return done,cites

if __name__=='__main__':
    done,cites=build(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else None)
    print(f'{len(done)} versets expliqués, {cites} citations retrouvées dans les textes')
