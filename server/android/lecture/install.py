"""Refait la page des versets du Coran : un en-tête épuré, le bandeau de la sourate, des versets aérés avec leur étoile,
un lecteur réduit en bas, et tout le reste rangé dans trois feuilles (la sourate, l'affichage, l'écoute).
Le texte du Coran n'est pas touché : il s'affiche tel qu'il est livré, dans la police coranique déjà embarquée.
Usage : python3 server/android/lecture/install.py <racine des sources extraites>
À lancer en dernier : la page reprend à son compte ce que les autres rubriques ont branché sur l'ancien lecteur
(l'explication, la carte à partager, la note vers le carnet de douas, l'envoi vers Écoute & Trajet)."""
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from pose import fonction, once, propre  # noqa: E402

# Ce que les autres rubriques ont posé dans le lecteur, et que la nouvelle page garde.
ACQUIS = ('data-ec="ecouter:s:${s.id}"', 'ctx.carte?ctx.carte(', 'Tafsir.open(', '#douas/ecrire/${v.key}')


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def gestes(s):
    """Les appuis : choisir un verset, les feuilles, la suite de la lecture, le récitant demandé au premier appui."""
    s = once(s, "const b=ev.target.closest('[data-q]');if(!b)return;",
             "const b=ev.target.closest('[data-q]');if(!b){const e=reader&&!ev.target.closest('a,button,input,select,textarea,label,summary')"
             "&&ev.target.closest('#q-passages .q-verse');if(e&&getSelection().isCollapsed)choisir(Number(e.dataset.i));return}")
    s = once(s, "else if(a==='audio-focus'){audioFocus=!audioFocus;if(audioFocus)state.prefs.mode='chain';paintReader();}",
             "else if(a==='audio-focus'){audioFocus=!audioFocus;if(audioFocus)state.prefs.mode='chain';$('#q-modal')?.close();paintReader();montrer(rangeStart)}")
    s = once(s, "else if(a==='layout'){const layouts=['verse','page','focus'];setPref('layout',layouts[(layouts.indexOf(state.prefs.layout)+1)%3])}",
             "else if(a==='ecoute')ecoute();else if(a==='vitesse')setPref('speed',LC.vitesseSuivante(state.prefs.speed));"
             "else if(a==='pref'){const k=b.dataset.k,x=b.dataset.v;setPref(k,x);if(dialogType==='prefs')prefs();else if(dialogType==='ecoute')ecoute();"
             "document.querySelector(`#q-modal [data-q=pref][data-k=\"${k}\"][data-v=\"${x}\"]`)?.focus()}")
    # « Aller au verset » est désormais un petit formulaire, dans la feuille de la sourate.
    s = once(s, "else if(a==='jump'){const s=sur(vAt(selected)),num=Number($('#q-jump').value);if(!Number.isInteger(num)||num<1||num>s.count)throw Error('Numéro de verset invalide');go(s.start+num-1)}", '')
    s = once(s, "document.addEventListener('submit',ev=>{if(ev.target.id==='q-clips-form'){",
             "document.addEventListener('submit',ev=>{if(ev.target.id==='q-aller'){ev.preventDefault();const s=sur(vAt(selected)),num=Number($('#q-jump').value);"
             "if(!Number.isInteger(num)||num<1||num>s.count){$('#q-aller-dit').textContent=`Cette sourate compte ${s.count} verset${s.count>1?'s':''}.`;return}"
             "$('#q-modal')?.close();go(s.start+num-1)}else if(ev.target.id==='q-clips-form'){")
    # Le bouton du bas porte sa destination : la suite de la sourate, ou la sourate voisine à son premier verset.
    s = once(s, "else if(a==='range-prev')go(rangeStart-1);else if(a==='range-next')go(rangeEnd+1);", "else if(a==='range-prev'||a==='range-next'){fermerFiche();go(i)}")
    # Dans une page de texte, toucher un verset ouvre sa fiche sans quitter la page.
    s = once(s, "else if(a==='page-verse')go(i);", "else if(a==='page-verse')ficher(i);else if(a==='fiche-fermer')fermerFiche();")
    # Sans récitant choisi, le premier appui sur « Écouter » le demande, puis lance le verset voulu.
    s = once(s, "if(!r){reciterModal();return}", "if(!r){aLire=i;reciterModal();return}")
    s = once(s, "else if(a==='select-reciter')reciterModal();", "else if(a==='select-reciter'){aLire=0;reciterModal()}")
    s = once(s, "if(reader){paintReader();if(was)await play(selected)}else location.hash='#quran/'+state.last",
             "if(reader){const suite=aLire;aLire=0;paintReader();if(was||suite)await play(suite||selected)}else location.hash='#quran/'+state.last")
    # Le bouton d'un verset en cours de lecture met en pause, puis reprend.
    s = once(s, "else if(a==='play')await play(i);",
             "else if(a==='play'){if(playing===i&&audio.src){if(audio.paused)await audio.play();else audio.pause();updateAudio()}else await play(i)}")
    return once(s, "else await play(selected)}else if(a==='voice-start')", "else await play(depart())}else if(a==='voice-start')")


def lecture(s):
    """Pendant la lecture d'un son : le verset courant suit sans refaire la page, et sans message à chaque verset."""
    a = s.index("else{document.querySelectorAll('.q-verse.q-current').forEach(e=>e.classList.remove('q-current'));$('#q-v-'+i)?.classList.add('q-current');const meta=$('.q-meta');")
    fin = "const jump=$('#q-jump');if(jump)jump.value=v.a}"
    b = s.index(fin, a) + len(fin)
    assert s.count(fin) == 1 and b - a < 520, b - a
    s = s[:a] + 'else marquer(i);lu=0;' + s[b:]
    # Une page de texte n'est pas refaite à chaque verset : le verset lu s'y éclaire, et le suivi le garde à l'écran.
    s = once(s, "||state.prefs.layout==='focus'||state.prefs.layout==='page')paintReader();else marquer(i);", "||state.prefs.layout==='focus')paintReader();else marquer(i);")
    s = once(s, "if(state.prefs.follow)$('#q-v-'+i)?.scrollIntoView({block:'center',behavior:'smooth'});", "if(state.prefs.follow)montrer(i,glisse());")
    s = once(s, "audioMessage('Lecture · '+reciterName());}catch(err)", "const dit=$('#q-audio-message');if(dit)dit.textContent='Lecture · '+reciterName();}catch(err)")
    # La raison du navigateur est en anglais, et ne dit pas quoi faire.
    s = once(s, "audioMessage('Audio indisponible : '+err.message)", "audioMessage(err instanceof DOMException?'Le son n’est pas arrivé. Il faut Internet pour écouter : réessaie quand la connexion revient.':'Audio indisponible : '+err.message)")
    # Le petit lecteur dit aussi quand il attend le son.
    s = once(s, "['timeupdate','durationchange','pause','play','loadedmetadata']", "['timeupdate','durationchange','pause','play','loadedmetadata','waiting','playing']")
    s = once(s, "function audioMessage(m){const el=$('#q-audio-message');if(el)el.textContent=m;n(m)}",
             "function audioMessage(m){for(const el of document.querySelectorAll('#q-audio-message,#q-ecoute-dit'))el.textContent=m;n(m)}")
    s = once(s, "if(scroll)$('#q-v-'+i)?.scrollIntoView({block:'center',behavior:'instant'})}", 'if(scroll)montrer(i)}')
    s = once(s, 'box.innerHTML=readerMarkup();updateAudio()}', 'lu=0;box.innerHTML=readerMarkup();updateAudio()}')
    s = once(s, "requestAnimationFrame(()=>$('#q-v-'+selected)?.scrollIntoView({block:'center',behavior:'instant'}));}", 'requestAnimationFrame(()=>placer(selected));}')
    s = once(s, "const time=t=>Number.isFinite(t)?`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`:'0:00';\n", '')
    # Sans réglage choisi, la sourate se poursuit seule d'un verset au suivant.
    s = once(s, "repeat:1,mode:'verse',follow:true", "repeat:1,mode:'chain',follow:true")
    # L'ancienne page enregistrait « S'arrêter » d'office, dès la première sourate ouverte : rien ne le distingue d'un choix voulu.
    # Les réglages gardés par cette ancienne page passent donc une fois à « Enchaîner » ; le choix fait ensuite reste le sien.
    s = once(s, "prefs:{v:2,theme:'auto',", "prefs:{v:3,theme:'auto',")
    s = once(s, "if(p.v!==2&&state.prefs.theme==='night')state.prefs.theme='auto';",
             "if(!(p.v>=2)&&state.prefs.theme==='night')state.prefs.theme='auto';if(!(p.v>=3)&&state.prefs.mode==='verse')state.prefs.mode='chain';")
    # L'application tutoie : la feuille « Note privée » aussi.
    s = once(s, '<label>Votre note<textarea id="q-note-input"', '<label>Ta note<textarea id="q-note-input"')
    # Ce qui s'écrit dans la note se garde de soi-même : fermer la feuille ne perd rien. Un champ vidé n'efface rien : « Enregistrer » le fait.
    s = once(s, "const t=ev.target;if(t.id==='q-search'){",
             "const t=ev.target;if(t.id==='q-note-input'){const avant=t.defaultValue.trim(),v=t.value.trim()||avant;noteEcrite=v!==avant;if(v)state.notes[dialogKey]=v;else delete state.notes[dialogKey];clearTimeout(notePrevue);notePrevue=setTimeout(save,400)}else if(t.id==='q-search'){")
    s = once(s, "if(a==='save-note'){", "if(a==='save-note'){noteEcrite=false;clearTimeout(notePrevue);")
    s = once(s, "document.addEventListener('submit',ev=>{", "document.addEventListener('close',ev=>{if(ev.target.id==='q-modal'&&noteEcrite){noteEcrite=false;clearTimeout(notePrevue);if(save())n('Note gardée.')}},true);document.addEventListener('submit',ev=>{")
    # Le défilement fait avancer le repère de lecture, seulement quand c'est la personne qui fait défiler.
    s = once(s, "document.addEventListener('click',click);",
             "document.addEventListener('click',click);for(const e of ['wheel','touchmove','keydown'])addEventListener(e,()=>{gesteRecent=performance.now()},{passive:true,capture:true});"
             "document.addEventListener('scroll',()=>{if(reader&&!suiviPrevu&&performance.now()-gesteRecent<1400){gesteRecent=performance.now();suiviPrevu=requestAnimationFrame(suivre)}},{passive:true,capture:true});"
             # Au clavier, entrer dans un verset le choisit : « Explication » et « Note » deviennent atteignables.
             "document.addEventListener('focusin',ev=>{const e=reader&&ev.target.matches?.(':focus-visible')&&ev.target.closest('#q-passages .q-verse');if(e)choisir(Number(e.dataset.i))});")
    return once(s, "reader=false;dialogType=''}", "reader=false;dialogType='';aLire=0;lu=0;fiche=false;clearTimeout(gardePrevue)}")


def coran(s):
    for acquis in ACQUIS:
        assert acquis in s, f'la page des versets se pose après les autres rubriques : {acquis}'
    aides, *neuves = [x.strip() for x in re.split(r'^//---$', propre(lire('lecteur.js')), flags=re.M)]
    aides = aides.split('*/', 1)[1].strip()
    assert len(neuves) == 7, len(neuves)
    s = once(s, '\nfunction verseCard(', '\n' + aides + '\nfunction verseCard(')
    for neuve in neuves:
        s = fonction(s, re.match(r'function (\w+)\(', neuve).group(1), neuve)
    s = lecture(gestes(s))
    # Plus rien ne doit parler de l'ancienne barre d'outils.
    for ancien in ('q-reader-tools', 'q-sourcebar">Tanzil', "button('layout'", "button('jump'", 'q-player-head', "toLocaleString('ar-EG')"):
        assert ancien not in s, ancien
    return propre(lire('coeur.js')).split('\nif(typeof module===')[0] + '\n' + s


def main():
    root = Path(sys.argv[1]).resolve()
    for nom, change in {'quran.js': coran, 'style.css': lambda s: s + '\n' + lire('lecture.css')}.items():
        path = root / nom
        path.write_text(change(path.read_text(encoding='utf-8')), encoding='utf-8')
    print('Installed the verse page (same text, same sources, no address added).')


if __name__ == '__main__':
    main()
