"""Pose l'édition de lecture : la coque, l'accueil, les livres, les wirds, les réglages, puis retouche le Coran et le Direct.
Usage : python3 server/android/edition/install.py <racine des sources extraites>
À lancer après les correctifs de voix, et avant les autres installeurs."""
from pathlib import Path
import json
import re
import shutil
import sys

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from direct import controls  # noqa: E402
from epure import epurer  # noqa: E402
from pose import MARQUE, fonction, module, once  # noqa: E402
from stage import stage  # noqa: E402

LIVRES = [f'../livres/{n}.js' for n in ('coeur', 'formats', 'magasin', 'planches', 'ui')]
WIRDS = [f'../wird/{n}.js' for n in ('engine', 'library', 'awrad')]
MODULES = ['famille.js', 'affichage.js', 'sauvegarde.js', 'reglages.js', 'accueil.js', 'carnet.js', *LIVRES, *WIRDS, 'wirds.js']
# Les seules adresses écrites dans ces modules : celle de l'application elle-même, sur Android, et la page « Confidentialité » du site.
PERMIS = {'../wird/awrad.js': ('https://appassets.androidplatform.net',), 'reglages.js': ('https://bayeousmane1.github.io/turath/confidentialite/',)}
STYLES = ['edition.css', 'stage.css', 'famille.css', '../livres/livres.css', '../wird/awrad.css']
# Les outils d'atelier de la première version ne font plus partie de l'application.
RETIRES = '''core storage studio-core learn-core practice-core heritage-core backup-core media-store demo-media learn-demo studio learn heritage research-core
research scan-reader pdf-reader atlas-core atlas facsimile study-core study-library docx epub'''.split()
ESSAIS_RETIRES = 'core studio learn practice heritage research atlas facsimile'.split()


def lire(nom):
    return (HERE / nom).read_text(encoding='utf-8')


def quran(s):
    nav, home, about, collection, info, voice, api = [x.strip() for x in lire('coran.js').split('//---')]
    for nom, neuve in (('nav', nav), ('home', home), ('about', about), ('collection', collection), ('info', info), ('voice', voice), ('saved', ''), ('study', '')):
        s = fonction(s, nom, neuve)
    s = once(s, "else if(a==='info')info();", "else if(a==='info')info();else if(a==='mentions')await mentions();")
    s = once(s, 'return {init,render,mounted,beforeRender};', api)
    s = once(s, "if(id==='saved')return saved();if(id==='study'){QuranStudy.init(getCorpus());return study()}if(id==='about'){QuranStudy.init(getCorpus());return about()}", "if(id==='about')return about();")
    s = once(s, "if(id==='study')QuranStudy.mounted();", '')
    # Dans l'application, la case du service vocal du navigateur n'est pas dessinée : la chercher arrêtait l'écran avant sa phrase d'accueil.
    s = once(s, "$('#q-remote-consent').disabled=true;$('#q-remote-consent').closest('label').hidden=true;", '')
    # Appareil plein : une note qui n'a pas pu être gardée n'est plus annoncée « enregistrée », et la raison est dite simplement.
    s = once(s, "save();$('#q-modal')?.close();n('Note privée enregistrée.')", "const garde=save();$('#q-modal')?.close();if(garde)n('Note privée enregistrée.')")
    s = once(s, "n('Stockage Coran indisponible : les changements ne seront pas conservés.')",
             "n(saveError?'Tes réglages du Coran sont illisibles : ce changement ne sera pas gardé. Fais une sauvegarde dans les Paramètres.':'L’appareil manque de place : ce changement n’a pas pu être gardé.')")
    # L'export et l'import du carnet passent par la sauvegarde unique des Paramètres.
    a, b = s.index("else if(a==='export-private')"), s.index("else if(a==='remove-voice')")
    s = s[:a] + s[b:]
    s = fonction(s, 'download', '')
    # Repères et adresses de l'ancienne étude : l'explication des versets les remplace (tafsir/install.py).
    a, b = s.index('const memo={'), s.index('const anchor=')
    s = s[:a] + s[b:]
    s = re.sub(r'const external=[^\n]+\n', '', s, count=1)
    # Par défaut, le Coran prend l'ambiance de l'application ; un choix propre au Coran reste possible.
    s = once(s, "prefs:{theme:'night',", "prefs:{v:2,theme:'auto',")
    s = once(s, "theme:['night','ivory','emerald','lapis'],layout:", "theme:['auto','night','ivory','emerald','lapis'],layout:")
    s = once(s, "if(typeof p.reciter==='string'&&/^local-", "if(p.v!==2&&state.prefs.theme==='night')state.prefs.theme='auto';if(typeof p.reciter==='string'&&/^local-")
    s = once(s, "[['night','Nuit'],['ivory','Ivoire']", "[['auto','Comme l’application'],['night','Nuit'],['ivory','Ivoire']")
    assert s.count('q-${esc(state.prefs.theme)}') == 2
    s = s.replace('q-${esc(state.prefs.theme)}', 'q-${ambiance()}')
    for avant in ("'q-space q-'+state.prefs.theme", "'q-modal q-'+state.prefs.theme", "'q-space q-'+p.theme", "'q-modal q-'+p.theme"):
        s = once(s, avant, avant.rsplit('+', 1)[0] + '+ambiance()')
    # Retour referme la feuille ouverte au lieu de quitter l'écran : elle prend un pas d'historique, sous lequel l'adresse du verset attend.
    s = once(s, 'if(!d.open)d.showModal()}', "if(!d.open){d.showModal();if(pasF&&$('#quran-space'))pasF.prendre()}}")
    # Au retour sur une page quittée pendant qu'une feuille ou la fiche d'un verset était là, la lecture reprend au verset atteint (coran.js).
    s = once(s, 'function render(id){getCorpus();reader=', 'function render(id){getCorpus();id=repris(id);reader=')
    ecrit = "history.replaceState(null,'','#quran/'+v.key);"
    assert s.count(ecrit) == 2, s.count(ecrit)
    s = s.replace(ecrit, 'adresser(null);')
    return messages(gestes(s))


def gestes(s):
    """Le lecteur : de vrais dessins, un seul geste pour garder un verset, un autre pour l'envoyer."""
    # Un seul son à la fois : celui qui commence prévient les autres espaces.
    s = once(s, "const studio=$('#studio-audio');if(studio&&!studio.paused)studio.pause();", "dispatchEvent(new CustomEvent('turath-son',{detail:'coran'}));")
    s = once(s, "document.addEventListener('play',ev=>{if(ev.target.id==='studio-audio'&&playing)stopAudio()},true);", "addEventListener('turath-son',ev=>{if(ev.detail!=='coran'&&playing)stopAudio()});")
    s = once(s, "button('play','▶ Écouter',", "button('play',pic('play',16)+' Écouter',")
    s = once(s, "state.saved.includes(v.key)?'▣':'▢'", "pic('saved')")
    s = once(s, 'aria-label="Signet ${v.key}"', 'aria-label="Garder le verset ${v.key}"')
    a, b = s.index("${button('like',"), s.index("${button('note',")
    s = s[:a] + s[b:]
    s = once(s, "button('note','✎',", "button('note',pic('notes'),")
    s = once(s, "${button('explain','❖ Explication',", "${button('partager',pic('partager'),`data-i=\"${v.i}\" aria-label=\"Envoyer le verset ${v.key}\"`)}${button('explain',pic('star',16)+' Explication',")
    s = once(s, "(a==='bookmark'||a==='like')&&v", "a==='partager'&&v)ctx.partager(envoi(v),'Coran '+v.key);else if(a==='bookmark'&&v")
    s = once(s, "const list=a==='bookmark'?state.saved:state.likes;const on=", 'const list=state.saved;const on=')
    s = once(s, "b.setAttribute('aria-pressed',String(on));b.textContent=a==='bookmark'?(on?'▣':'▢'):(on?'♥':'♡')", "b.setAttribute('aria-pressed',String(on))")
    # Les cœurs d'avant deviennent des versets gardés.
    s = once(s, "likes:Array.isArray(raw.likes)?[...new Set(raw.likes.filter(valid))]:[],notes:{}", 'likes:[],notes:{}')
    s = once(s, 'saved:Array.isArray(raw.saved)?[...new Set(raw.saved.filter(valid))]:[]', 'saved:[...new Set([raw.saved,raw.likes].flatMap(x=>Array.isArray(x)?x.filter(valid):[]))]')
    s = once(s, "button('info','ⓘ',", "button('info',pic('info'),")
    s = once(s, "button('prefs','⚙',", "button('prefs',pic('reglages'),")
    s = once(s, "button('prefs','Aa · Réglages')", "button('prefs',pic('texte',17)+' Affichage')")
    s = once(s, "button('select-reciter','♫ Récitant')", "button('select-reciter',pic('audio',17)+' Récitant')")
    s = once(s, "button('prev','⏮',", "button('prev',pic('avant'),")
    s = once(s, "button('next','⏭',", "button('next',pic('apres'),")
    s = once(s, "button('toggle-play',audio&&!audio.paused?'❚❚':'▶',", "button('toggle-play',pic(audio&&!audio.paused?'pause':'play',24),")
    return once(s, "if(p)p.textContent=audio.paused?'▶':'❚❚'", "if(p&&p.dataset.pause!==String(audio.paused)){p.dataset.pause=String(audio.paused);p.innerHTML=pic(audio.paused?'play':'pause',24)}")


def messages(s):
    """Des phrases simples pour « Retrouver un verset » ; le comportement ne change pas."""
    for avant, apres in {
        "listening?'Arrêter l’écoute':'Toucher pour écouter'": "listening?'Arrêter':'Réciter'",
        'Reconnaissance locale non disponible sur ce navigateur. Recherche manuelle possible.': 'Ce navigateur n’a pas de service sur l’appareil. Écris plutôt les mots.',
        'Finalisation du dernier fragment…': 'J’écoute les derniers mots…',
        'Micro arrêté · délai de finalisation dépassé.': 'Micro éteint.',
        'Micro non compatible ici. Utilisez la recherche manuelle ou Chrome récent sur HTTPS.': 'Le micro ne marche pas ici. Écris plutôt les mots.',
        'Aucun moteur local arabe confirmé. Installez la langue ou autorisez explicitement le service distant.': 'Ouvre « Le micro dans ce navigateur » et choisis un service.',
        'Moteur local non vérifiable ; micro non démarré.': 'Le micro n’a pas pu démarrer. Écris plutôt les mots.',
        'Mode local non pris en charge.': 'Ce navigateur n’a pas de service sur l’appareil.',
        "'Écoute active · service vocal du navigateur':'Écoute active · moteur local'": "'Je t’écoute, par le service du navigateur.':'Je t’écoute…'",
        'Reconnaissance interrompue : ': 'Écoute interrompue : ',
        'Impossible d’activer le micro : ': 'Le micro n’a pas pu démarrer : ',
        'Modèle coranique Android embarqué · hors ligne.': 'Tout se passe sur ton appareil, sans Internet.',
        'Correspondance textuelle unique dans le corpus': 'Passage retrouvé',
        'correspondances possibles — choix nécessaire': 'passages possibles : choisis le bon',
        'Extrait trop court — confirmation nécessaire': 'Récite encore quelques mots',
        'Suggestions approximatives — non reconnues': 'Passages proches, à vérifier',
        'Aucune correspondance fiable': 'Aucun passage retrouvé',
        'Saisir ou réciter des mots arabes': 'Récite ou écris quelques mots arabes',
        ' · transcription provisoire': ' · j’écoute encore',
        '<small>Traduction existante : Hamidullah · non commercial</small>': '<small>Traduction du sens : Muhammad Hamidullah</small>',
        'Identification textuelle, pas une vérification de prononciation.': 'TURÂTH reconnaît les mots, pas la prononciation.',
        'Candidat à vérifier': 'À vérifier',
        'Candidat à confirmer': 'À confirmer',
        'Métadonnées, 100 fichiers et 60 Mio maximum requis.': 'Remplis les trois lignes et choisis de 1 à 100 fichiers, 60 Mo au plus en tout. Un fichier vide ne compte pas.',
        'Noms SSSAAA valides et uniques requis.': 'Renomme chaque fichier avec six chiffres, la sourate puis le verset : 001001.mp3 est le premier verset du Coran.',
        'Récitations locales conservées. Vérifier la correspondance avec le texte.': 'C’est gardé. Écoute un verset pour vérifier que c’est le bon.',
        'exportez les données du navigateur avant modification.': 'fais une sauvegarde dans les Paramètres avant de continuer.',
    }.items():
        s = once(s, avant, apres)
    return re.sub(r"voiceMsg\('Micro arrêté\.'\)", "voiceMsg('Micro éteint.')", s)


def direct(s):
    a = s.index('<section class="live-intro">')
    b = s.index('<div class="live-statusbar">', a)
    s = s[:a] + '''<section class="live-intro">
      <p class="live-eyebrow">${intelligent?'Sur cet appareil':'Recherche continue'}</p>
      <h1>${intelligent?'Direct intelligent':'Écoute continue'}</h1>
      <p>Une récitation s’élève : le verset et son sens s’affichent. Compare toujours le passage proposé au texte.</p>
    </section>''' + s[b:]
    s = once(s, 'LIVE · SUIVI INTELLIGENT', 'TURÂTH · DIRECT')
    s = once(s, 'LIVE · RECHERCHE CONTINUE', 'TURÂTH · ÉCOUTE')
    return once(s, '<div class="live-orbit">', '<div class="t-signal" aria-hidden="true">${Array.from({length:31},()=>"<i></i>").join("")}</div><div class="live-orbit">')


def travailleur(s):
    s = once(s, "'./projection.html',", '')
    s = once(s, "FILES=['./','./index.html',", "FILES=['./','./index.html','./garde.js','./donnees.js',")
    return once(s, "caches.match(known&&u.pathname.endsWith('/projection.html')?u.href:new URL('./index.html',self.registration.scope).href)", "caches.match(new URL('./index.html',self.registration.scope).href)")


def essais(s):
    """Les trois contrôles de l'ancien atelier d'étude partent avec lui ; ceux du Direct restent tous."""
    s = once(s, ",S=require('./study-core');", ';')
    direct, etude = s[:s.index('const pack={schema:')], s[s.index('const pack={schema:'):]
    assert etude.count('\ntest(') == etude.count("\ntest('Study:") == 3
    return direct


def main():
    root = Path(sys.argv[1]).resolve()
    for nom in RETIRES:
        (root / f'{nom}.js').unlink()
    for nom in ESSAIS_RETIRES:
        (root / f'{nom}.test.cjs').unlink()
    (root / 'projection-template.html').unlink()
    app = lire('art.js') + '\n' + lire('coquille.js')
    for nom in MODULES:
        app = module(app, lire(nom), *PERMIS.get(nom, ()))
    assert app.count(MARQUE) == 1
    (root / 'app.js').write_text(app, encoding='utf-8')
    for nom in ('template.html', 'build.cjs', 'infrastructure.test.cjs', 'garde.js'):
        shutil.copyfile(HERE / nom, root / nom)
    for nom, change in {
        'quran.js': quran,
        'live.js': lambda s: stage(controls(direct(s))),
        'sw.js': travailleur,
        'asr-text.js': lambda s: "/*! Normalisation du texte arabe : d'après quran_asr/text.py, Copyright (c) 2026 Abdou, licence MIT, voir ASR-NORMALIZATION-LICENSE.txt */\n" + s,
        'live.test.cjs': essais,
        'QURAN-SOURCES.md': lambda s: s + lire('../wird/SOURCES.md'),
    }.items():
        p = root / nom
        p.write_text(change(p.read_text(encoding='utf-8')), encoding='utf-8')
    # Les wirds livrés avec l'application (wird/embarque.py) : la page les lit sans réseau.
    livres = json.loads(lire('../wird/embarque.json'))
    assert re.search(r"const EMBARQUE='([^']*)'", lire('../wird/awrad.js'))[1] == livres['pris'], 'wird/embarque.json et awrad.js ne portent pas la même date'
    (root / 'dist/wird').mkdir(parents=True, exist_ok=True)
    (root / 'dist/wird/embarque.json').write_text(lire('../wird/embarque.json'), encoding='utf-8')
    base = root / 'style.css'
    code = '\n'.join((root / n).read_text(encoding='utf-8') for n in ('app.js', 'quran.js', 'live.js', 'template.html'))
    avant = base.read_text(encoding='utf-8')
    net = epurer(avant, code)
    base.write_text(net + '\n' + '\n'.join(lire(n) for n in STYLES), encoding='utf-8')
    print(f'Coque posée : {len(MODULES)} modules, {len(RETIRES)} anciens retirés, {(len(avant) - len(net)) // 1000} ko de styles inutiles en moins.')


if __name__ == '__main__':
    main()
