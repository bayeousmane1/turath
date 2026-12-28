"""Read the actual release bundle, never a parallel local web tree."""
import hashlib
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

metadata=Path(__file__).parent/'metadata/fr-FR'
for name,limit in [('title',30),('short_description',80),('full_description',4000)]:
    value=(metadata/(name+'.txt')).read_text().strip()
    assert 0<len(value)<=limit,name
    print(name,len(value),'characters')
    # Google Play déconseille, dans le titre et la description courte, le prix, la promotion, le classement et les appels à installer :
    # une fiche qui en porte peut être écartée des recommandations. Que l'application soit gratuite et sans publicité se dit dans la description longue.
    if name!='full_description':
        for mot in ('gratuit','sans pub','free','promo','solde','meilleur','n°1','numéro 1','nouveau','télécharge','installe'):
            assert mot not in value.lower(),(name,mot)

if len(sys.argv)>2:
    ns='{http://schemas.android.com/apk/res/android}'
    manifest=ET.parse(sys.argv[2]).getroot()
    assert manifest.get('package')=='org.turath.app'
    assert int(manifest.get(ns+'versionCode'))>=90
    assert manifest.find('uses-sdk').get(ns+'targetSdkVersion')=='36'
    application=manifest.find('application')
    assert application.get(ns+'debuggable','false')=='false'
    assert application.get(ns+'allowBackup')=='false'
    assert application.get(ns+'usesCleartextTraffic')=='false'
    print('PASS manifest package, version, API, debug, cleartext, backup')
dest=Path('release-assets')
with ZipFile(sys.argv[1]) as archive:
    assert not any(n.startswith('META-INF/') and n.endswith(('.RSA','.DSA','.EC')) for n in archive.namelist())
    for name in ['www/index.html','www/garde.js','www/donnees.js','community/index.html','community/community-api.mjs',
                 'community/community-ui.mjs','community/community.css','community/community-config.mjs']:
        f=dest/name
        f.parent.mkdir(exist_ok=True,parents=True)
        f.write_bytes(archive.read('base/assets/'+name))
    page=(dest/'www/index.html').read_bytes()
    # Application gratuite et sans publicité : la traduction du sens reste dans le bundle du magasin.
    assert b'const QuranPreview={};' not in (dest/'www/donnees.js').read_bytes()
    for espace in (b'const Livres=',b'const Kamil',b'const Mushaf',b'const Qibla',b'turath-sauvegarde-1'):
        assert espace in page,espace
    assert 'Ateliers du patrimoine'.encode() not in page and b'turath-regie-1' not in page
    assert b'window.open(' not in page and b'target="_blank"' not in page
    print('PASS books, single-file backup, Kamil, mushaf and Qibla in the release bundle')
    client=(dest/'community/community-api.mjs').read_text()
    ui=(dest/'community/community-ui.mjs').read_text()
    assert all(feature in client for feature in ('community_market','community_forum','discardPendingTotp'))
    assert all(feature in ui for feature in ('Annuler les essais inachevés','Confirmer la publication','Publier maintenant','Retenir cette réponse','Écrire au vendeur','chatDrafts.clear()'))
    assert all(s in ui for s in ('gallery=picture(x,id)','if(gallery)box.append(gallery)','bookstore','buyer-price','paintNav','Détails du livre'))
    assert 'SYNTHETIC-DEMO-ONLY' not in ui and 'sb_secret_' not in client
    print('PASS forum, private previews, messaging and pending factor recovery in the release build')
    print('PASS internal navigation and marketplace entry included')
    assert b'turath-wird-1' in page and b'const WirdSpace=' in page
    assert b'data:image/png;base64,iVBORw0KGgo' not in page
    print('PASS private reader present, no embedded personal pages')
    model=archive.read('base/assets/asr/model.int8.onnx')
    assert hashlib.sha256(model).hexdigest()=='88f9df290d57b8890275d79187b77515aeeb12626a42bc76cbd0f8bfcaff00f0'
    print('PASS release layout, model and removal of preview layers')
