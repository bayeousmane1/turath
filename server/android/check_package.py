"""Static APK/AAB checks. These never sign an upload or simulate a Play approval."""
from pathlib import Path
import json
import re
import sys
import zipfile
from lire_paquet import besoins,code,jni,manifeste_aab,manifeste_apk,segments

# La bibliothèque d'écoute : ce que l'application en garde, et les marques du composant sous licence GPL que portait sa version 1.12.36.
ECOUTE={'libsherpa-onnx-jni.so','libonnxruntime.so'}
GPL=(b'ESPEAK_DATA_PATH',b'phontab',b'Unknown phoneme table')
SYSTEME={'libandroid.so','libc.so','libdl.so','liblog.so','libm.so'}
# La version 2.0.4 cherche cette classe sans la fournir, pour une fonction dont l'application ne se sert pas.
JAMAIS={'com.k2fsa.sherpa.onnx.OfflineDiacritizationModelConfig'}

file=Path(sys.argv[1])
bundle=file.suffix=='.aab'
prefix='base/' if bundle else ''
with zipfile.ZipFile(file) as package:
    names=package.namelist()
    assert package.testzip() is None
    if bundle:
        assert 'base/manifest/AndroidManifest.xml' in names and 'BundleConfig.pb' in names
        assert 'base/dex/classes.dex' in names
        assert not any(n.startswith('META-INF/') and n.endswith(('.RSA','.DSA','.EC')) for n in names)
    html=package.read(prefix+'assets/www/index.html')
    donnees=package.read(prefix+'assets/www/donnees.js')
    # TURÂTH est gratuit et sans publicité : la traduction du sens, réservée à un usage non commercial, est dans toutes les éditions, magasin compris.
    assert b'const QuranPreview={};' not in donnees and b'const QuranPreview={' in donnees
    assert b'Hamidullah' in package.read(prefix+'assets/www/NOTICES.txt')
    # Les textes libres sont à part ; notre code part réduit, avec ses droits.
    assert b'const QuranData=' in donnees and b'const QuranData=' not in html
    assert html.count('/*! TURÂTH © 2026, tous droits réservés'.encode())==2
    assert b'id="voice-level"' in html
    # Les wirds livrés avec l'application : le fichier est dans le paquet, à la date que la page attend.
    livres=json.loads(package.read(prefix+'assets/www/wird/embarque.json'))
    assert livres['voies'] and len(livres['list'])==len(livres['packs'])>=1 and livres['pris'].encode() in html,'wirds livrés'
    assert b'assets/community' not in html
    # Tawfeex : tout ce que l'activité accepte de servir, un seul serveur, et la clé publique seulement.
    servis=set(re.findall(r'"/assets/community/([a-z.-]+)"',(Path(__file__).resolve().parent/'CommunityActivity.java').read_text(encoding='utf-8')))
    poses={n.removeprefix(prefix+'assets/community/') for n in names if n.startswith(prefix+'assets/community/')}
    assert len(servis)==14 and {n for n in poses if '/' not in n}==servis,'fichiers de Tawfeex'
    # Les images et les sons des comptes d'exemple, à l'octet près, et rien d'autre dans leur dossier.
    images={'exemples/'+f.name:f.read_bytes() for f in (Path(__file__).resolve().parents[1]/'client/exemples').glob('*')}
    assert {n for n in poses if '/' in n}==set(images) and all(package.read(prefix+'assets/community/'+n)==o for n,o in images.items()),'images des exemples'
    assert b'connect-src https://fsktclgccjayztlmorwy.supabase.co' in package.read(prefix+'assets/community/index.html')
    reglage=package.read(prefix+'assets/community/community-config.mjs')
    assert b'sb_publishable_' in reglage and b'sb_secret_' not in reglage

    # Une version de diffusion, au nom attendu. La première donnée à essayer portait le numéro 90 : Android n'installe jamais un numéro plus petit par-dessus.
    balises=manifeste_aab(package.read('base/manifest/AndroidManifest.xml')) if bundle else manifeste_apk(package.read('AndroidManifest.xml'))
    racine=balises[0][1]
    application=next(a for nom,a in balises if nom=='application')
    # À côté de l'application en place, « TURÂTH Essai » : un autre identifiant et un autre nom, pour ne jamais la remplacer.
    a_cote=file.name in ('app-acote.apk','TURATH-Essai.apk')
    identite,suite,nom=('org.turath.app.essai','0.9.0-essai','TURÂTH Essai') if a_cote else (
        ('org.turath.app','0.9.0','TURÂTH') if bundle else ('org.turath.app.atelier090','0.9.0-preview','TURÂTH'))
    assert (racine['package'],racine['versionName'],application['label'])==(identite,suite,nom),(racine,application['label'])
    assert int(racine['versionCode'])>=90,racine
    fournisseurs=[a['authorities'] for balise,a in balises if balise=='provider']
    assert fournisseurs and all(f.startswith(identite+'.') for x in fournisseurs for f in x.split(';')),fournisseurs
    # Le retour de Google et de Facebook n'a qu'un destinataire : l'application en place, jamais celle posée à côté.
    assert [a['scheme'] for balise,a in balises if balise=='data' and a.get('scheme')=='org.turath.cercle']==([] if a_cote else ['org.turath.cercle']),'retour de connexion'
    assert application.get('debuggable','false')=='false' and application.get('testOnly','false')=='false','version de mise au point'

    # Le code vient de la réduction (R8) et d'elle seule : la variante debug laisse la marque d'un autre outil, « compilation-mode: debug ».
    dex={n:package.read(n) for n in names if re.fullmatch(prefix+r'(dex/)?classes\d*\.dex',n)}
    marques=[(outil.decode(),json.loads(m)) for d in dex.values() for outil,m in re.findall(rb'~~([A-Z0-9]+)(\{[^}\0]*\})',d)]
    assert any(outil=='R8' and m['backend']=='dex' for outil,m in marques) and all(m['compilation-mode']=='release' for _,m in marques),marques
    # Tout ce que le manifeste nomme est encore dans le code, sous son nom.
    classes={}
    for d in dex.values(): classes.update(code(d))
    composants={a['targetActivity' if nom=='activity-alias' else 'name'] for nom,a in balises if nom in ('activity','activity-alias','service','receiver','provider')}
    assert 'org.turath.app.MainActivity' in composants and composants<=classes.keys(),composants-classes.keys()
    # La page et l'application se parlent par androidx.webkit, qui retrouve le WebView du téléphone par le nom de ces interfaces.
    assert any(re.fullmatch(r'org\.chromium\.support_lib_boundary\.\w+BoundaryInterface',c) for c in classes),"la réduction a renommé ce qui relie la page à l'application"
    natives={jni(c,m) for c,l in classes.items() for m in l}
    assert jni('com.k2fsa.sherpa.onnx.OfflineRecognizer','decode') in natives,"la réduction a retiré ou renommé la bibliothèque d'écoute"

    libs={n:package.read(n) for n in names if n.startswith(prefix+'lib/')}
    abis={n.split('/')[-2] for n in libs}
    assert abis=={'arm64-v8a','armeabi-v7a','x86_64'},abis
    for lib,data in libs.items(): assert not any(m in data for m in GPL),(lib,'composant sous licence GPL')
    for abi in sorted(abis):
        ici={n.split('/')[-1]:d for n,d in libs.items() if n.split('/')[-2]==abi}
        assert ici.keys()==ECOUTE,(abi,sorted(ici))
        # Le code natif et le code Java se retrouvent par leurs noms, dans les deux sens.
        ecoute=ici['libsherpa-onnx-jni.so']
        assert natives<={n.decode() for n in re.findall(rb'Java_\w+',ecoute)},(abi,'méthodes natives introuvables')
        absentes={n.decode().replace('/','.') for n in re.findall(rb'com/k2fsa/sherpa/onnx/[\w$]+',ecoute)}-classes.keys()-JAMAIS
        assert not absentes,(abi,absentes)
    for abi in ('arm64-v8a','x86_64'):
        for lib,data in libs.items():
            if lib.split('/')[-2]!=abi: continue
            loads=[]
            for sorte,place,adresse,_,alignement in segments(data):
                if sorte==1:
                    loads.append(alignement)
                    assert (adresse-place)%16384==0,lib
            assert loads and min(loads)>=16384,(lib,loads)
            assert besoins(data)<=ECOUTE|SYSTEME,(lib,besoins(data))
            print(lib, 'alignment', min(loads))
print('PASS',file.name,racine['package'],racine['versionName'],racine['versionCode'],f": code {sum(map(len,dex.values()))//1024} Kio, bibliothèques natives {sum(map(len,libs.values()))//1024} Kio pour {len(abis)} processeurs ; ELF, assets, release preview layers")
