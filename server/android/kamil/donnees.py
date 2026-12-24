"""Prépare les données du Khatm Kamil : textes par hizb, bornes des découpages, police coranique.
Usage : python3 -I donnees.py <quran-data.json> <dossier TeX quran 2.61> <quran-meta/dist> <hizbs-warsh-dataset> <police .woff2>
Aucun signe des textes n'est corrigé ni normalisé : seules les balises TeX sont décodées.
Chaque borne est recoupée avec une seconde source ; le moindre écart arrête la génération."""
from pathlib import Path
import hashlib
import json
import re
import sys

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
MANZIL = (1, 5, 10, 17, 26, 37, 50)


def partition(ranges, total):
    assert ranges[0][0] == 1 and ranges[-1][1] == total
    assert all(a <= b and (i == 0 or a == ranges[i - 1][1] + 1) for i, (a, b) in enumerate(ranges))
    return [a for a, _ in ranges]


def warsh_text(tex):
    rows = []
    for line in (tex / 'qurantext-warsh.def').read_text(encoding='utf-8').splitlines():
        if not line.startswith(r'\qt@newcmd'):
            continue
        text, number = re.fullmatch(r'\\qt@newcmd\\[a-zA-Z@]+\{(.*?)\\qt@no\{([^}]+)\}\}', line).groups()
        # « ~ » est l'espace insécable de TeX ; la basmala d'ouverture est affichée à part.
        text = re.sub(r'^\\basmalah\s*', '', text).replace('~', '\u00a0')
        assert not re.search(r'[\\{}<>~\n]', text), text[:80]
        rows.append((text, int(number)))
    return rows


def warsh_tables(tex):
    source = (tex / 'quran-warsh-tables.def').read_text(encoding='utf-8')

    def items(name):
        body = re.search(r'\\def\\qt@warsh@' + name + r'#1\{\\ifcase#1(.*?)\\else', source, re.S)[1]
        return [v.strip() for v in body.split(r'\or')[1:]]
    ranges = {k: [tuple(map(int, v.split('-'))) for v in items(n)] for k, n in
              (('juz', 'getjuzdomain'), ('hizb', 'gethizbdomain'), ('page', 'getpagedomain'))}
    return [int(v) for v in items('getversenum')], ranges


def second_source(folder, riwaya, name):
    source = next(folder.glob(riwaya + 'Lists-*.js')).read_text(encoding='utf-8')
    body = re.search(name + r': \[(.*?)\]', source, re.S)[1]
    return [int(float(v)) for v in re.sub(r'\s', '', body).split(',') if v][1:-1]


def thumn(dataset, starts, text):
    """480 huitièmes de hizb : jeu de données libre recoupé avec les signes ۞ du texte lui-même."""
    source = (dataset / 'data/full_coran/quran_athman.sql').read_text(encoding='utf-8')
    rows = re.findall(r"VALUES \((\d+),(\d+),'(?:[^']|'')*',(\d+),(\d+),", source)
    ranges = [(starts[int(a) - 1] + int(b) - 1, starts[int(c) - 1] + int(d) - 1) for a, b, c, d in rows]
    out = partition(ranges, len(text))
    assert len(out) == 480
    marked = {i + 1 + (not t.startswith('۞')) for i, t in enumerate(text) if '۞' in t}
    assert marked <= set(out) and set(out) - marked <= set(starts), 'signe ۞ sans borne'
    return out


def main():
    corpus, tex, meta, dataset, font = map(Path, sys.argv[1:6])
    hafs = json.loads(corpus.read_text(encoding='utf-8'))
    bounds = {'hafs': dict(counts=[s['count'] for s in hafs['surahs']], juz=partition(hafs['juz'], 6236),
                           rub=partition(hafs['quarters'], 6236), page=partition(hafs['pages'], 6236))}
    rows = warsh_text(tex)
    counts, ranges = warsh_tables(tex)
    assert len(rows) == sum(counts) == 6214
    text, first = [t for t, _ in rows], [1]
    for n in counts:
        assert [r[1] for r in rows[first[-1] - 1:first[-1] - 1 + n]] == list(range(1, n + 1))
        first.append(first[-1] + n)
    bounds['warsh'] = dict(counts=counts, juz=partition(ranges['juz'], 6214), rub=second_source(meta, 'Warsh', 'HizbQuarterList'),
                           page=partition(ranges['page'], 6214), thumn=thumn(dataset, first[:-1], text))
    assert bounds['warsh']['rub'][::4] == partition(ranges['hizb'], 6214)
    assert set(bounds['warsh']['rub']) <= set(bounds['warsh']['thumn'])
    for key, name in (('juz', 'JuzList'), ('page', 'PageList'), ('rub', 'HizbQuarterList')):
        for riwaya in ('Hafs', 'Warsh'):
            assert bounds[riwaya.lower()][key] == second_source(meta, riwaya, name), (riwaya, key)
    for riwaya in ('Hafs', 'Warsh'):
        c, f = bounds[riwaya.lower()]['counts'], [1]
        for n in c:
            f.append(f[-1] + n)
        assert [f[s - 1] for s in MANZIL] == second_source(meta, riwaya, 'ManzilList')
    folder = SITE / 't'
    folder.mkdir(parents=True, exist_ok=True)
    for key, verses, rub in (('h', hafs['text'], bounds['hafs']['rub']), ('w', text, bounds['warsh']['rub'])):
        cuts = rub[::4] + [len(verses) + 1]
        for i in range(60):
            (folder / f'{key}{i + 1:02}.txt').write_text('\n'.join(verses[cuts[i] - 1:cuts[i + 1] - 1]) + '\n', encoding='utf-8')
    (HERE / 'bornes.json').write_text(json.dumps(bounds, separators=(',', ':')) + '\n', encoding='utf-8')
    subset(font, set(''.join(hafs['text'] + text)) | set('٠١٢٣٤٥٦٧٨٩۝ \u00a0\u200f'))
    print('Hafs 6236, Warsh 6214, bornes concordantes ;', sum(f.stat().st_size for f in folder.iterdir()) // 1000, 'ko de textes, police',
          (SITE / 'coran.woff2').stat().st_size // 1000, 'ko')
    for f in (tex / 'qurantext-warsh.def', tex / 'quran-warsh-tables.def', font):
        print(hashlib.sha256(f.read_bytes()).hexdigest(), f.name)


def subset(font, chars):
    from fontTools import subset as tool
    from fontTools.ttLib import TTFont
    f = TTFont(font)
    missing = {c for c in chars if ord(c) not in f.getBestCmap()} - {'\u200f', '\u00a0'}
    assert not missing, [hex(ord(c)) for c in missing]
    options = tool.Options()
    options.layout_features = ['*']
    options.hinting = False
    options.flavor = 'woff2'
    s = tool.Subsetter(options)
    s.populate(text=''.join(chars))
    s.subset(f)
    # Licence OFL : une police modifiée ne garde pas le nom réservé d'origine.
    f['name'].names = []
    for key, value in ((0, 'Copyright (c) 1994-2026, SIL Global (https://www.sil.org/). Sous-ensemble renommé.'), (1, 'Turath Coran'), (2, 'Regular'),
                       (3, 'Turath Coran 1'), (4, 'Turath Coran'), (5, 'Version 1.000'), (6, 'TurathCoran'),
                       (13, 'This Font Software is licensed under the SIL Open Font License, Version 1.1.'), (14, 'https://openfontlicense.org')):
        f['name'].setName(value, key, 3, 1, 0x409)
    f.flavor = 'woff2'
    f.save(SITE / 'coran.woff2')


if __name__ == '__main__':
    main()
