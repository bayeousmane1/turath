"""Pose la liste des récitants : une seule pour Lire, Écoute & Trajet et Apprentissage, et ce que la page et Android laissent passer pour elle.
Les voix connues viennent de voix.json ; celles que TURÂTH publie, du catalogue du dépôt turath-coran-audio (docs/RECITANTS.md).
Usage : python3 server/android/recitants/install.py <racine des sources extraites>
À lancer après lecture/ (la page des versets) et avant build.cjs."""
from pathlib import Path
import json
import re
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import module, once, propre  # noqa: E402

DONNEES = json.loads((HERE / 'voix.json').read_text(encoding='utf-8'))
SITES, VOIX = DONNEES['sites'], DONNEES['voix']
# Quand un dépôt de récitations est plein, le suivant prend un numéro : -2 à -40. Le même motif que dans voix.js.
PREMIER, SUITE = 'turath-coran-audio', '(-([2-9]|[1-3][0-9]|40))?'
DEPOTS = [PREMIER] + [f'{PREMIER}-{n}' for n in range(2, 41)]
assert all(re.fullmatch(PREMIER + SUITE, d) for d in DEPOTS) and not re.fullmatch(PREMIER + SUITE, PREMIER + '-41')


def filtres():
    """Ce qu'Android laisse passer : un verset d'une voix connue ; un verset d'une voix de TURÂTH, l'instant de ses mots, leur catalogue, la photo d'un récitant. Rien d'autre."""
    hote = {k: re.fullmatch(r'https://([a-z0-9.]+)(/.*)', u).groups() for k, u in SITES.items()}
    # Quelques versets viennent d'une autre édition du même récitant (« ecarts » de voix.json) : son dossier compte aussi.
    dossiers = lambda k: dict.fromkeys(d for v in VOIX if v['ou'] == k for d in [v['dossier'], *(x for x in v.get('ecarts', {}).values() if isinstance(x, str) and x not in ('', 'avec'))])
    motifs = {k: '/'.join([hote[k][1].rstrip('/'), '(' + '|'.join(map(re.escape, dossiers(k))) + ')', r'[0-9]{6}\.mp3']) for k in ('qf', 'ea')}
    motifs['turath'] = f'/{PREMIER}(/catalogue\\.json|/photos/[a-z0-9][a-z0-9-]{{0,41}}-[0-9a-f]{{8}}\\.jpg|{SUITE}/[a-z0-9][a-z0-9-]{{0,39}}/([0-9]{{6}}\\.mp3|mots/[0-9]{{3}}\\.txt))'
    for v in VOIX:
        assert re.fullmatch(r'[\w./-]+', v['dossier']) and '..' not in v['dossier'], v
        assert re.fullmatch(motifs[v['ou']], hote[v['ou']][1] + v['dossier'] + '/036001.mp3'), v
    assert all(re.fullmatch(motifs['turath'], '/turath-coran-audio' + x) for x in ('/catalogue.json', '/photos/t-husary-warsh-0a1b2c3d.jpg', '-2/husary-warsh/002286.mp3', '/husary-warsh/mots/002.txt')) and not re.fullmatch(motifs['turath'], '/turath-coran-audio/../x/002286.mp3')
    return [(hote[k][0], motifs[k]) for k in ('qf', 'ea', 'turath')]


def activite(s):
    java = lambda t: json.dumps(t)
    return once(s, '("verses.quran.foundation".equals(u.getHost())&&u.getPath().matches("/(Alafasy/mp3|AbdulBaset/Mujawwad/mp3)/[0-9]{6}\\\\.mp3"))',
                '||'.join(f'({java(h)}.equals(u.getHost())&&u.getQuery()==null&&u.getPath().matches({java(m)}))' for h, m in filtres()))


def politique(s):
    """La page nomme les sites des voix, et chaque dépôt de TURÂTH, un par un."""
    les_siens = ' '.join(SITES['turath'] + d + '/' for d in DEPOTS)
    sites = ' '.join([SITES['qf'][:-1], SITES['ea'], les_siens])
    s = once(s, "img-src 'self' data: blob:;", f"img-src 'self' data: blob: {SITES['turath']}{PREMIER}/photos/;")
    s = once(s, "media-src 'self' blob: https://verses.quran.foundation;", f"media-src 'self' blob: {sites};")
    return once(s, "connect-src 'self' ", f"connect-src 'self' {les_siens} ")


def calage(v):
    return HERE / 'mots' / f"{v['id']}.txt"


def liste():
    code = propre((HERE / 'voix.js').read_text(encoding='utf-8')).split("\nif(typeof module===")[0]
    voix = [{**v, **({'mots': 1} if calage(v).is_file() else {})} for v in VOIX]
    return once(code, '/*@@VOIX@@*/{}', json.dumps({**DONNEES, 'voix': voix}, ensure_ascii=False, separators=(',', ':'))) + '\n'


def coran(s):
    """Dans Lire : les voix de la liste commune. « baset » y désignait la récitation Mujawwad : le choix de chacun est gardé."""
    s = once(s, 'prefs:{v:3,', 'prefs:{v:4,')
    s = once(s, "reciter:['',...Q.reciters.map(r=>r.id)],", '')
    s = once(s, "if(typeof p.reciter==='string'&&/^local-[a-f0-9-]{20,50}$/.test(p.reciter))state.prefs.reciter=p.reciter;",
             "const r=p.reciter==='baset'&&!(p.v>=4)?'baset-m':p.reciter;if(Recitants.gardable(r)||typeof r==='string'&&/^local-[a-f0-9-]{20,50}$/.test(r))state.prefs.reciter=r;")
    s = once(s, "return Q.reciters.find(r=>r.id===state.prefs.reciter)?.name||localVoices", "return Recitants.titre(state.prefs.reciter)||localVoices")
    s = once(s, "let src;if(Q.reciters.some(x=>x.id===r)){src=Q.audioUrl(r,v)}else{",
             "let src;if(!r.startsWith('local-')){src=Recitants.adresse(Recitants.sure(r),v.s,v.a);if(!src)throw Error({absent:'cet enregistrement n’a pas ce verset en entier',avec:'dans cet enregistrement, ce verset est dit d’un trait avec un autre'}[Recitants.sans(Recitants.sure(r),v.s,v.a)]||'cette voix n’a pas encore '+sur(v).name+'. Tu peux en choisir une autre.')}else{")
    s = once(s, "if(p.mode==='chain'&&v.a<sur(v).count){play(i+1);return}",
             "if(p.mode==='chain'){let k=i+1;while(vAt(k)?.s===v.s&&Recitants.sans(Recitants.sure(p.reciter),v.s,vAt(k).a))k++;if(vAt(k)?.s===v.s){play(k);return}}")
    s = once(s, "if(id==='collection'||reader)refreshLocal()", "if(id==='collection'){voixEnLigne();Recitants.actualiser()}if(id==='collection'||reader)refreshLocal()")
    a = s.index("else if(a==='choose-reciter'){") + len("else if(a==='choose-reciter')")
    fin = "else location.hash='#quran/'+state.last}"
    b = s.index(fin, a) + len(fin)
    assert b - a < 520 and s[a:b].count('else if(a===') == 0, s[a:b]
    s = s[:a] + 'await prendreVoix(b.dataset.reciter);' + s[b:]
    return once(s, "document.addEventListener('click',click);", "document.addEventListener('click',click);addEventListener('turath-voix',ev=>prendreVoix(ev.detail));"
                "addEventListener('turath-recitants',()=>{if(location.hash==='#quran/collection')voixEnLigne()});")


def calages(ou):
    """À quel instant chaque mot est dit, pour chaque voix : un fichier par voix, une ligne par sourate, un verset entre deux espaces."""
    ou.mkdir(parents=True, exist_ok=True)
    for v in VOIX:
        f = calage(v)
        if f.is_file():
            t = f.read_text(encoding='ascii')
            assert t.count('\n') == 113 and re.fullmatch(r'[!-~ \n]+', t), f
            (ou / f.name).write_text(t, encoding='ascii')


def main():
    root = Path(sys.argv[1]).resolve()
    calages(root / 'dist/mots')
    (root / 'recitants.js').write_text(liste(), encoding='utf-8')
    for nom, change in {
        'app.js': lambda s: once(module(s, (HERE / 'feuille.js').read_text(encoding='utf-8')), 'Quran.init({route,', 'Quran.init({voix:RecitantsFeuille,ecouter:Ecoute.voix,route,'),
        'quran.js': coran,
        'MainActivity.java': activite,
        'template.html': politique,
        'build.cjs': lambda s: once(s, "'quran-core.js',", "'recitants.js','quran-core.js',"),
        'style.css': lambda s: s + '\n' + (HERE / 'recitants.css').read_text(encoding='utf-8'),
    }.items():
        p = root / nom
        p.write_text(change(p.read_text(encoding='utf-8')), encoding='utf-8')
    print(f'Récitants : {len(VOIX)} voix connues, une seule liste, et le catalogue de TURÂTH.')


if __name__ == '__main__':
    main()
