"""Static APK/AAB checks. These never sign an upload or simulate a Play approval."""
from pathlib import Path
import struct
import sys
import zipfile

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
    assert (b'const QuranPreview={};' in donnees)==bundle
    assert (b'Hamidullah' in package.read(prefix+'assets/www/NOTICES.txt'))!=bundle
    # Les textes libres sont à part ; notre code part réduit, avec ses droits.
    assert b'const QuranData=' in donnees and b'const QuranData=' not in html
    assert html.count('/*! TURÂTH © 2026, tous droits réservés'.encode())==2
    assert b'id="voice-level"' in html
    assert b'assets/community' not in html
    assert b'Le Cercle des savants' in package.read(prefix+'assets/community/community-ui.mjs')
    assert b'sb_publishable_' in package.read(prefix+'assets/community/community-config.mjs')
    for abi in ('arm64-v8a','x86_64'):
        libs=[n for n in names if n.startswith(prefix+'lib/'+abi+'/') and n.endswith('.so')]
        assert libs and any(n.endswith('/libsherpa-onnx-jni.so') for n in libs)
        for lib in libs:
            data=package.read(lib)
            assert data.startswith(b'\x7fELF\x02\x01'),lib
            off=struct.unpack_from('<Q',data,32)[0]
            size,count=struct.unpack_from('<HH',data,54)
            loads=[]
            for pos in range(off,off+count*size,size):
                kind,flags,start,addr,_,_,_,alignment=struct.unpack_from('<IIQQQQQQ',data,pos)
                if kind==1:
                    loads.append(alignment)
                    assert (addr-start)%16384==0,lib
            assert loads and min(loads)>=16384,(lib,loads)
            print(lib, 'alignment', min(loads))
print('PASS',file.name,'ELF, assets, release preview layers')
