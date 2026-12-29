"""Un long enregistrement, lu une minute à la fois : l'onde et le son nettoyé sont ceux d'un décodage d'un seul coup, sans jamais tenir tout le son en mémoire.
Chaque format est un vrai fichier de six minutes, une note dont la force monte et descend ; un raccord mal posé s'y verrait aussitôt."""
import base64
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

ICI = Path(__file__).parent
DUREE = 372
# L'AAC peut remplacer un souffle par un bruit tiré au hasard à chaque décodage : sans lui, deux décodages se comparent au plus juste.
AAC = ['-c:a', 'aac', '-aac_pns', '0', '-b:a', '128k']
FORMATS = {
    'chant.mp3': ('audio/mpeg', ['-ac', '2', '-c:a', 'libmp3lame', '-b:a', '64k']),
    'chant-48.mp3': ('audio/mpeg', ['-ar', '48000', '-c:a', 'libmp3lame', '-q:a', '6']),
    'chant.m4a': ('audio/mp4; codecs="mp4a.40.2"', AAC),
    'chant.aac': ('audio/mp4; codecs="mp4a.40.2"', [*AAC, '-f', 'adts']),
    'vocal.ogg': ('audio/ogg; codecs=opus', ['-c:a', 'libopus', '-b:a', '16k']),
    'chant.wav': ('audio/wav', ['-ar', '16000']),
}
# Trois passages gardés, dont un qui traverse plusieurs tranches et un tout petit.
SEGS = [[1000, 59990], [60010, 200000], [300000, 300500]]

ESSAI = """async ([texte,type,segs])=>{
 const o=Uint8Array.from(atob(texte),c=>c.charCodeAt(0)),b=new Blob([o],{type}),C=StudioCoeur,P=BaseAudioContext.prototype,vrai=P.decodeAudioData;
 if(!new Audio().canPlayType(type))return {illisible:true,duree:StudioTranches.lire(o)?.duree};
 let long=0,nb=0;P.decodeAudioData=function(x){return vrai.call(this,x).then(r=>{nb++;long=Math.max(long,r.duration);return r})};
 const pas=[],a=await StudioSon.analyser(b,C.POINTS,f=>pas.push(f)),onde=long,morceaux=nb;long=0;
 const w=new Int16Array((await (await StudioSon.rendre(b,segs)).arrayBuffer()).slice(44)),rendu=long;P.decodeAudioData=vrai;
 // Le même travail, d'un seul coup.
 const entier=async taux=>{const d=await new OfflineAudioContext(1,1,taux).decodeAudioData(o.slice().buffer),k=d.numberOfChannels,m=new Float32Array(d.length);
  for(let c=0;c<k;c++){const x=d.getChannelData(c);for(let i=0;i<m.length;i++)m[i]+=x[i]/k}return m};
 const m8=await entier(8000),n=C.niveaux(m8,a.niveaux.length);let loin=0;n.forEach((v,i)=>{if(Math.abs(v-a.niveaux[i])>6)loin++});
 const m=await entier(32000),ref=C.monter([m],32000,segs)[0];let e=0,r=0;for(let i=0;i<Math.min(ref.length,w.length);i++){e+=(w[i]/32767-ref[i])**2;r+=ref[i]**2}
 // Aux raccords, la note reste lisse : sa courbure ne dépasse pas celle d'ailleurs. (Loin des coupes voulues, qui ont leur fondu.)
 const courbe=k=>Math.abs(w[k+1]-2*w[k]+w[k-1]),debut=(segs[0][1]-segs[0][0])*32,de=segs[1][0]*32;let fond=0,raccord=0;
 for(let k=200;k<debut-200;k++)fond=Math.max(fond,courbe(k));
 for(const t of StudioTranches.tranches(StudioTranches.lire(o),32000).slice(1)){const k=t.de-de+debut;if(t.de>de+400&&t.de<segs[1][1]*32-400)for(let i=k-40;i<k+40;i++)raccord=Math.max(raccord,courbe(i))}
 return {duree:a.duree,onde,rendu,morceaux,avance:pas.at(-1),niveaux:a.niveaux.length,loin:loin/n.length,taille:[w.length,ref.length],bruit:10*Math.log10(e/r),lisse:raccord/fond}}"""


def check_tranches(browser):
    ffmpeg = shutil.which('ffmpeg')
    assert ffmpeg, 'ffmpeg manque : il fabrique les longs sons de cet essai'
    p = browser.new_page()
    erreurs = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.goto('about:blank')
    for nom in ('coeur.js', 'tranches.js', 'son.js'):
        p.add_script_tag(content=(ICI / nom).read_text(encoding='utf-8'))
    with tempfile.TemporaryDirectory() as d:
        note = f"aevalsrc='(0.35+0.2*sin(2*PI*t/7))*sin(2*PI*311*t)':s=44100:d={DUREE}"
        for nom, (type_, reglages) in FORMATS.items():
            f = Path(d, nom)
            subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', note, *reglages, str(f)], check=True)
            r = p.evaluate(ESSAI, [base64.b64encode(f.read_bytes()).decode(), type_, SEGS])
            assert abs(r['duree'] - DUREE * 1000) < 60, (nom, r)
            if r.get('illisible'):
                print('  ', nom, 'découpé ; ce navigateur ne lit pas ce format')
                continue
            assert max(r['onde'], r['rendu']) < 80 and r['morceaux'] == 7 and r['avance'] == 1, (nom, 'trop de son décodé d’un coup', r)
            assert r['niveaux'] == math.ceil(r['duree'] / 20) and r['loin'] < .01, (nom, 'onde', r)
            # À -30 dB, cette note serait décalée d'un demi-échantillon : on ne peut pas tomber plus juste.
            assert r['taille'][0] == r['taille'][1] and r['bruit'] < -30 and r['lisse'] < 1.2, (nom, 'son nettoyé', r)
            print('  ', nom, f"{r['onde']:.0f} s au plus à la fois ; écart {r['bruit']:.0f} dB, raccords {r['lisse']:.2f}")
    assert not erreurs, erreurs
    p.close()
    print('PASS longs enregistrements lus par tranches', flush=True)


if __name__ == '__main__':
    import os
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        check_tranches(b)
        b.close()
