"""Prépare le dépôt public des livrets : un ZIP par juz, sa couverture, le catalogue que lit l'application et la page d'accueil.

    python3 server/android/mushaf/publier.py <dossier des livrets finis> <dépôt turath-mushaf-warsh>

Les trente couvertures tiennent aussi, en petit, dans un seul fichier : l'étagère de l'application les montre toutes, livret téléchargé ou non.

Seuls les juz présents dans le dossier sont remplacés. Le nom d'un ZIP contient son empreinte : un livret corrigé change de nom, et une
application ne peut pas mélanger un ancien catalogue avec un nouveau fichier. Le catalogue est aussi rangé ici : l'application l'embarque,
pour annoncer les livrets et leur poids sans Internet."""
import hashlib
import io
import json
import sys
import zipfile
from datetime import date
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
AR = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')


def empreinte(b):
    return hashlib.sha256(b).hexdigest()


def livret(f):
    """La fiche d'un livret fini, après contrôle : pages entières, versets qui se suivent."""
    brut = f.read_bytes()
    with zipfile.ZipFile(f) as z:
        assert z.testzip() is None, f
        j = int(f.stem[-2:])
        assert sorted(z.namelist()) == [f'{j:02}.json', f'{j:02}.pages', f'{j:02}.webp'], z.namelist()
        texte, pages, couverture = z.read(f'{j:02}.json'), z.read(f'{j:02}.pages'), z.read(f'{j:02}.webp')
    m = json.loads(texte)
    assert m['juz'] == j and m['sha256'] == empreinte(pages) and sum(p['o'] for p in m['pages']) == len(pages), f
    v = [c for p in m['pages'] for c in p['v']]
    assert v and all(b[4:6] in ([a[4], a[5] + 1], [a[4] + 1, 1]) for a, b in zip(v, v[1:])), f  # aucun verset ne manque
    nom = f'mushaf-warsh-{j:02}-{empreinte(brut)[:8]}.zip'
    return {'juz': j, 'fichier': nom, 'octets': len(brut), 'sha256': empreinte(brut), 'cle': empreinte(texte)[:16],
            'pages': len(m['pages']), 'versets': len(v),
            'h': [f'{v[0][4]}:{v[0][6]}', f'{v[-1][4]}:{v[-1][7]}'], 'w': [f'{v[0][4]}:{v[0][8]}', f'{v[-1][4]}:{v[-1][9]}']}, brut, couverture


def vignette(couverture):
    """La couverture en petit, toujours aux mêmes proportions."""
    im = Image.open(io.BytesIO(couverture)).convert('RGB')
    l, h = min(im.width, im.height * 2 / 3), min(im.height, im.width * 3 / 2)
    x, y = (im.width - l) / 2, (im.height - h) / 2
    b = io.BytesIO()
    im.resize((216, 324), Image.LANCZOS, (x, y, x + l, y + h)).save(b, 'WEBP', quality=40, method=6)
    return b.getvalue()


def planche(dossier, L, avant):
    """Les petites couvertures bout à bout, dans l'ordre des juz. Rien ne change tant qu'aucune couverture ne change."""
    grandes = [(dossier / f'{x["juz"]:02}.webp').read_bytes() for x in L]
    source = empreinte(b''.join(grandes))[:16]
    if avant and avant['source'] == source and (dossier / avant['fichier']).exists():
        return avant
    petites = [vignette(b) for b in grandes]
    tout = b''.join(petites)
    for vieux in dossier.glob('toutes-*.bin'):
        vieux.unlink()
    nom = f'toutes-{empreinte(tout)[:8]}.bin'
    (dossier / nom).write_bytes(tout)
    return {'fichier': nom, 'sha256': empreinte(tout), 'source': source, 'octets': [[x['juz'], len(b)] for x, b in zip(L, petites)]}


def accueil(L):
    """Une page simple, sans script : les trente couvertures, et le fichier de chaque juz."""
    par = {x['juz']: x for x in L}
    mo = lambda o: f'{o / 1e6:.1f}'.replace('.', ',')
    cases = ''.join(
        f'<li><a href="livrets/{par[j]["fichier"]}" download><img src="couvertures/{j:02}.webp" alt="" width="150" height="226" loading="lazy"><b>Juz {j}</b><small>{par[j]["pages"]} pages<br>{mo(par[j]["octets"])} Mo</small></a></li>'
        if j in par else f'<li class="attente"><span lang="ar" dir="rtl">{str(j).translate(AR)}</span><b>Juz {j}</b><small>en préparation</small></li>' for j in range(1, 31))
    nombre = lambda n: f'{n:,}'.replace(',', '\u202f')
    pages, versets = nombre(sum(x['pages'] for x in L)), nombre(sum(x['versets'] for x in L))
    return html_page(f'Le Coran entier : {pages} pages, {versets} versets.' if len(L) == 30 else f'{len(L)} livrets prêts sur 30, {versets} versets.', cases)


def html_page(dit, cases):
    return f'''<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="description" content="Le Coran selon la lecture de Warsh, page par page, en trente livrets à télécharger gratuitement.">
<title>Mushaf Warsh · TURÂTH</title>
<style>
:root{{color-scheme:light}}*{{box-sizing:border-box}}
body{{margin:0;background:#fbf6e9;color:#1d2a25;font:17px/1.55 system-ui,sans-serif}}
main{{max-width:1040px;margin:auto;padding:20px}}
header{{background:radial-gradient(120% 140% at 90% 0,#12745a,#0b4a3a 55%,#083428);color:#fdf6e3;border:2px solid #c99a3f;border-radius:26px;padding:34px 30px}}
header p{{margin:0;max-width:56ch}}h1{{font:700 clamp(30px,6vw,46px)/1.15 Georgia,serif;margin:8px 0 12px}}
.ar{{font:400 clamp(24px,5vw,34px)/1.6 "Amiri","Scheherazade New","Noto Naskh Arabic",serif;color:#f1d796}}
h2{{font:700 22px/1.3 Georgia,serif;color:#0b5c47;margin:34px 0 12px}}
ol.et{{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(102px,1fr));gap:22px 16px}}
.et li{{text-align:center}}.et a{{color:inherit;text-decoration:none;display:block;border-radius:12px}}
.et img{{width:100%;height:auto;aspect-ratio:150/226;object-fit:cover;border-radius:5px 9px 9px 5px;box-shadow:0 10px 20px #0b34281f,0 2px 5px #0b34282e;display:block}}
.et a:hover img{{transform:translateY(-3px)}}.et a:focus-visible{{outline:3px solid #b07c22;outline-offset:4px}}
.et b{{display:block;margin-top:10px;font:700 18px Georgia,serif;color:#123c32}}.et small{{color:#5d5a4b}}
.attente span{{display:grid;place-items:center;aspect-ratio:150/226;border:1.5px dashed #c9a24a;border-radius:9px;font-size:38px;color:#8a6420}}
.pas{{padding-left:22px}}.pas li{{margin:6px 0}}footer{{margin:40px 0 20px;color:#5d5a4b;font-size:15px}}
@media(prefers-reduced-motion:no-preference){{.et img{{transition:transform .2s}}}}
</style></head><body><main>
<header><p class="ar" lang="ar" dir="rtl">القرآن الكريم برواية ورش</p><h1>Le Coran, page par page</h1>
<p>Un mushaf Warsh imprimé en trente livrets, à lire dans l'application TURÂTH, même sans Internet. Gratuit.</p></header>
<h2>Dans l'application</h2>
<ol class="pas"><li>Ouvrez TURÂTH, puis <b>Coran</b> et <b>Mushaf Warsh</b>.</li><li>Touchez la couverture du juz à lire : il se télécharge, puis se lit même sans Internet.</li></ol>
<h2>Les trente livrets</h2>
<p>{dit} Un appui télécharge le fichier, à ajouter ensuite dans l'application avec « Ajouter un fichier de livret ».</p>
<ol class="et">{cases}</ol>
<footer><p>Édition imprimée « <span lang="ar" dir="rtl">طبع على نفقة الهادي التجاني المحمدي</span> ». Les pages sont redressées et nettoyées ; aucune lettre n'est redessinée ni complétée. Elles gardent les rares défauts du livre imprimé.</p></footer>
</main></body></html>
'''


def main():
    source, depot = Path(sys.argv[1]), Path(sys.argv[2])
    assert (depot / '.git').is_dir(), 'dépôt introuvable'
    for d in ('livrets', 'couvertures'):
        (depot / d).mkdir(exist_ok=True)
    f = depot / 'catalogue.json'
    avant = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {'livrets': []}
    L = {x['juz']: x for x in avant['livrets']}
    for z in sorted(source.glob('mushaf-warsh-[0-3][0-9].zip')):
        fiche, brut, couverture = livret(z)
        for vieux in (depot / 'livrets').glob(f'mushaf-warsh-{fiche["juz"]:02}-*.zip'):
            vieux.unlink()
        (depot / 'livrets' / fiche['fichier']).write_bytes(brut)
        (depot / 'couvertures' / f'{fiche["juz"]:02}.webp').write_bytes(couverture)
        L[fiche['juz']] = fiche
    L = [L[j] for j in sorted(L)]
    for a, b in zip(L, L[1:]):  # les livrets se suivent sans trou
        if b['juz'] == a['juz'] + 1:
            (s, v), (t, w) = (map(int, x.split(':')) for x in (a['h'][1], b['h'][0]))
            assert (s == t and w == v + 1) or (t == s + 1 and w == 1), (a, b)
    assert all((depot / 'livrets' / x['fichier']).stat().st_size == x['octets'] for x in L)
    assert len(list((depot / 'livrets').iterdir())) == len(L)
    # La date ne change qu'avec les livrets : l'application garde toujours le catalogue le plus récent.
    couvertures = planche(depot / 'couvertures', L, avant.get('couvertures'))
    du = avant['du'] if avant['livrets'] == L and avant.get('couvertures') == couvertures else date.today().isoformat()
    court = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    texte = f'{{"v":1,"du":"{du}","couvertures":{court(couvertures)},"livrets":[\n' + ',\n'.join(map(court, L)) + '\n]}\n'
    f.write_text(texte, encoding='utf-8')
    (HERE / 'catalogue.json').write_text(texte, encoding='utf-8')
    (depot / 'index.html').write_text(accueil(L), encoding='utf-8')
    (depot / '.nojekyll').write_text('')
    print(len(L), 'livrets,', sum(x['versets'] for x in L), 'versets,', round(sum(x['octets'] for x in L) / 1e6, 1), 'Mo')


if __name__ == '__main__':
    main()
