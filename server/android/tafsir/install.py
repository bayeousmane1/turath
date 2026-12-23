"""Put the cross-commentary explanation in the reader, before build.cjs. The commentaries themselves stay here.
Usage: python3 server/android/tafsir/install.py <extracted source root>"""
import json,shutil,sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from compile import NAMES,build,typo
from pack import COMMIT

def once(text,old,new):
    assert text.count(old)==1,old
    return text.replace(old,new)

def quran(s):
    a=s.index("const memo={\n");b=s.index("const topics=[");s=s[:a]+s[b:]
    a=s.index("function explain(i){");b=s.index("function info(){")
    s=s[:a]+"""function explain(i,back=false){const v=vAt(i),c=getCorpus();if(!v)return;QuranStudy.init(c);dialogType='explain';dialogKey=v.key;Tafsir.open(v,{corpus:c,show:showModal,packs:state.packs,back})}
"""+s[b:]
    a=s.index("async function onlineNotes(i){");b=s.index("function reciterModal(){");s=s[:a]+s[b:]
    s=once(s,"else if(a==='online-notes'&&v)await onlineNotes(i);","")
    s=once(s,"else if(a==='explain'&&v)explain(i);","else if(a==='explain'&&v)explain(i,b.dataset.back==='1');")
    s=once(s,"'Explication et sources'","'Explication'")
    return (HERE/'tafsir.js').read_text()+'\n'+s

def sources(s):
    """The published source notice must describe what the application really contains."""
    lines=s.split('\n')
    old=[i for i,l in enumerate(lines) if l.startswith('- Tafsir : liens vers')]
    web=[i for i,l in enumerate(lines) if 'QuranEnc, `french_rashid`' in l]
    assert len(old)==len(web)==1
    lines[old[0]]=("- Tafsir : résumé croisé en français, rédigé à partir de seize commentaires arabes classiques (IIIe/IXe–IXe/XVe siècle). "
        f"Ces commentaires ne sont pas dans l'application ; chaque avis est contrôlé à la compilation dans le texte de https://github.com/spa5k/tafsir_api (révision {COMMIT[:12]}). Aucun savant n'a relu ces résumés. "
        "Un verset dont le résumé n'est pas encore écrit montre le commentaire abrégé contemporain « Al-Mukhtaṣar » en français. Voir docs/TAFSIR.md dans le dépôt.")
    del lines[web[0]]
    return '\n'.join(lines)

def shown(v):
    """What the reader sees: the opinion in French under its author's name. The Arabic wording only serves the check."""
    say=lambda cs: [[NAMES[c[0]],c[1]] for c in cs]
    return {**v,'c':say(v['c']),'q':[[q,say(cs)] for q,cs in v['q']]}

def main():
    root=Path(sys.argv[1]).resolve();out=root/'dist'/'tafsir'
    done,cites=build(root)
    shutil.rmtree(out,ignore_errors=True);out.mkdir(parents=True)
    short=typo(json.loads((HERE/'textes'/'mukhtasar.json').read_text()))
    for s in range(1,115):
        # The abridged commentary only stands in for a verse until its own summary is written.
        x={r.split(':')[1]:shown(v) for r,v in done.items() if r.startswith(f'{s}:')}
        m={str(a):t for a,t in enumerate(short[str(s)],1) if str(a) not in x}
        (out/f'{s}.json').write_text(json.dumps({'m':m,'x':x},ensure_ascii=False,separators=(',',':')))
    for name,change in {
        'quran.js':quran,
        'QURAN-SOURCES.md':sources,
        'style.css':lambda s:s+'\n'+(HERE/'tafsir.css').read_text(),
        # The explanation no longer consults any site: the page may now only reach itself.
        'template.html':lambda s:once(s," https://quranenc.com",""),
        'MainActivity.java':lambda s:once(s,'||("quranenc.com".equals(u.getHost())&&u.getPath().startsWith("/api/v1/"))',''),
    }.items():
        p=root/name;p.write_text(change(p.read_text()))
    size=sum(f.stat().st_size for f in out.iterdir())
    print(f'Installed {len(done)} explained verses ({size/1e6:.1f} MB), {cites} opinions checked in the commentaries.')

if __name__=='__main__': main()
