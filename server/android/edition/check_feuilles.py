"""Les feuilles et le retour arrière : des enchaînements tirés au hasard, comparés à ce qu'une personne attend.
Le gardien des pas d'historique (pasDeFeuille, dans coquille.js) tourne seul dans une petite page, avec la numérotation des écrans de la coque.
Le modèle : une pile d'écrans et, sur le dernier, une pile de feuilles. Retour referme la feuille du dessus, sinon revient à l'écran d'avant :
jamais deux choses à la fois, jamais rien. Les gestes se suivent sans pause ou avec une pause courte, comme sur un téléphone lent.

    python3 server/android/edition/check_feuilles.py [suites] [graine]"""
import json
import random
import sys
import time
from pathlib import Path

COQUILLE = (Path(__file__).with_name('coquille.js')).read_text(encoding='utf-8')
GARDIEN = COQUILLE[COQUILLE.index('const pasDeFeuille='):COQUILLE.index('/*@@MODULES@@*/')]
# Trois feuilles gardées dans la page, et une qui naît et disparaît à chaque fois : les deux façons de faire de l'application.
PAGE = '<!doctype html><meta charset="utf-8"><title>Feuilles</title><main></main><script>"use strict";' + GARDIEN + """
const F={};
for(const cle of ['a','b','c']){
  const d=document.createElement('dialog');d.textContent=cle;document.body.append(d);
  const pas=pasDeFeuille(cle,d);d.addEventListener('close',()=>pas.rendre());
  F[cle]={ouvrir(){if(!d.open){d.showModal();pas.prendre()}},fermer(){d.close()},ouverte:()=>d.open};
}
{const la=()=>document.querySelector('#v'),pas=pasDeFeuille('v',{get open(){return !!la()},close(){la()?.remove()}}),fermer=()=>{if(la()){la().remove();pas.rendre()}};
 F.v={ouvrir(){fermer();const d=document.createElement('dialog');d.id='v';document.body.append(d);d.showModal();pas.prendre()},fermer,ouverte:()=>!!la()}}
window.neuf=true;  // ce que la coque retient : un écran neuf commence en haut, un écran où l'on revient reprend sa place
addEventListener('hashchange',()=>{window.neuf=!pasDeFeuille.numeroter();document.querySelector('main').textContent=location.hash});
pasDeFeuille.demarrer();
// L'écran « la » avance sans qu'on le quitte, comme le lecteur du Coran suit le verset ; tantôt il garde son numéro, tantôt il le perd.
let la=location.hash;
const tenu=()=>Object.keys(history.state||{}).some(k=>F[k]);
function suit(x){la='#'+x;x.charCodeAt(x.length-1)%2?pasDeFeuille.suivre(la,null):pasDeFeuille.suivre(la)}
// Un vrai écran met du temps à se dessiner : d'autres évènements arrivent en retard, parfois en double.
let lent=0;
addEventListener('hashchange',()=>{la=pasDeFeuille.reprise();const fin=performance.now()+lent;while(performance.now()<fin);});
// Ce que l'on voit : l'écran, et son adresse dès qu'aucune feuille ne la fait plus attendre ; les feuilles ouvertes ; un pas est-il tenu ?
window.etat=()=>[tenu()||la===location.hash?la:la+' à '+location.hash,Object.keys(F).filter(k=>F[k].ouverte()).sort().join(''),tenu()];
const lien=document.createElement('a');
window.geste=(l,ms)=>{lent=ms;for(const [quoi,x] of l)quoi==='ouvre'?F[x].ouvrir():quoi==='ferme'?F[x].fermer():quoi==='suit'?suit(x):quoi==='retour'?history.back():(lien.href='#'+x,lien.click())};
</script>"""


LENTEURS = [0, 0, 25, 70]  # le temps que met un écran à se dessiner, en millisecondes


def tirer(hasard, ecrans, feuilles):
    """Un geste possible : ce que la page fait d'un seul élan, et ce que la personne doit voir ensuite."""
    ailleurs = f'e{hasard.randrange(10 ** 6)}'
    libres = [k for k in 'abcv' if k not in feuilles]
    referme = [['ferme', k] for k in reversed(feuilles)]
    choix = [('un autre écran', [['va', ailleurs]], ecrans + [ailleurs], [])]
    if not feuilles:
        k, dessus = hasard.sample('abcv', 2)
        choix += [('le lien de l’écran où il est', [['va', ecrans[-1]]], ecrans, []),
                  ('l’adresse suit la lecture', [['suit', ailleurs]], ecrans[:-1] + [ailleurs], []),
                  ('l’adresse suit la lecture, et une feuille s’ouvre', [['suit', ailleurs], ['ouvre', k]], ecrans[:-1] + [ailleurs], [k]),
                  ('un autre écran, et deux feuilles l’une sur l’autre', [['va', ailleurs], ['ouvre', k], ['ouvre', dessus]], ecrans + [ailleurs], [k, dessus])]
    if len(feuilles) < 3:
        k = hasard.choice(libres)
        choix += 2 * [('une feuille s’ouvre', [['ouvre', k]], ecrans, feuilles + [k])]
    if feuilles:
        k, suivante, autre = feuilles[-1], hasard.choice(libres), hasard.choice('abcv')
        choix += 2 * [('elle se referme', [['ferme', k]], ecrans, feuilles[:-1]),
                      ('elle mène à un écran', referme + [['va', ailleurs]], ecrans + [ailleurs], []),
                      ('toutes se referment', referme, ecrans, [])]
        choix += 3 * [('elle en ouvre une autre', [['ferme', k], ['ouvre', suivante]], ecrans, feuilles[:-1] + [suivante]),
                      ('elle mène à un écran et à sa feuille', referme + [['va', ailleurs], ['ouvre', autre]], ecrans + [ailleurs], [autre])]
        choix += [('elle se rouvre', [['ferme', k], ['ouvre', k]], ecrans, feuilles)]
        avance, suivant = [['suit', ailleurs]], f'e{hasard.randrange(10 ** 6)}'
        choix += 2 * [('la lecture avance sous la feuille', avance, ecrans[:-1] + [ailleurs], feuilles),
                      ('elle avance, puis un autre écran s’ouvre', avance + [['va', suivant]], ecrans[:-1] + [ailleurs, suivant], [])]
    return hasard.choice(choix)


def suite(page, hasard, adresse):
    """Quelques gestes, puis Retour jusqu'au premier écran, un appui à la fois."""
    page.goto(adresse)
    ecrans, feuilles, dits = ['depart'], [], []

    def verifier():
        attendu, bon, fin = ['#' + ecrans[-1], ''.join(sorted(feuilles)), bool(feuilles)], 0, time.time() + 6
        while bon < 3:
            vu = page.evaluate('etat()')
            bon = bon + 1 if list(vu) == attendu else 0
            assert bon or time.time() < fin, ('attendu', attendu, 'vu', vu, 'après', dits)
            page.wait_for_timeout(12)

    def retour():
        nonlocal ecrans, feuilles
        verifier()
        dits.append('Retour')
        page.evaluate(f'void setTimeout(()=>geste([["retour"]],{hasard.choice(LENTEURS)}))')
        ecrans, feuilles = (ecrans, feuilles[:-1]) if feuilles else (ecrans[:-1], [])
        verifier()

    for _ in range(hasard.randint(3, 9)):
        if hasard.random() < .22 and (feuilles or len(ecrans) > 1):
            retour()
            continue
        dit, gestes, ecrans, feuilles = tirer(hasard, ecrans, feuilles)
        pause = hasard.choice([0, 0, 0, 1, 4, 9, 20, 45, 90])
        dits.append(f'{dit} {gestes}, puis {pause} ms')
        page.evaluate(f'void setTimeout(()=>geste({json.dumps(gestes)},{hasard.choice(LENTEURS)}))')
        if pause:
            page.wait_for_timeout(pause)
        if hasard.random() < .45:
            verifier()
    verifier()
    while feuilles or len(ecrans) > 1:
        retour()
    return len(dits)


def rouvert(page, adresse):
    """Un écran quitté feuille ouverte, alors que sa lecture avait avancé, garde en attente l'adresse où il en était.
    Rouvert par un lien à son ancienne adresse, c'est cette adresse que l'on voit : l'attente est oubliée, l'écran et son adresse restent d'accord.
    Et la coque sait toujours si l'écran est neuf, ou si l'on y revient."""
    page.goto(adresse)

    def voir(attendu, quoi, neuf=None):
        bon, fin = 0, time.time() + 6
        while bon < 3:
            try:
                vu = page.evaluate('[etat(),neuf]')
            except Exception:  # la page se recharge
                vu = [None, None]
            juste = vu[0] is not None and list(vu[0]) == attendu and neuf in (None, vu[1])
            bon = bon + 1 if juste else 0
            assert bon or time.time() < fin, (quoi, 'attendu', attendu, neuf, 'vu', vu)
            page.wait_for_timeout(25)

    def faire(quoi, attendu, *gestes, neuf=None):
        page.evaluate(f'void setTimeout(()=>geste({json.dumps([list(g) for g in gestes])},0))')
        voir(attendu, quoi, neuf)

    def recharger(quoi, attendu):
        page.evaluate('void setTimeout(()=>location.reload())')
        page.wait_for_timeout(500)
        voir(attendu, quoi)

    faire('un écran', ['#lu', '', False], ('va', 'lu'), neuf=True)
    faire('sa feuille', ['#lu', 'a', True], ('ouvre', 'a'))
    faire('la lecture avance sous la feuille', ['#plus-loin', 'a', True], ('suit', 'plus-loin'))
    faire('un autre écran, feuille ouverte', ['#ailleurs', '', False], ('va', 'ailleurs'))
    faire('le lien de l’ancienne adresse', ['#lu', '', False], ('va', 'lu'), neuf=True)
    faire('Retour', ['#ailleurs', '', False], ('retour',), neuf=False)
    faire('Retour, par-dessus le pas resté derrière', ['#lu', '', False], ('retour',), neuf=False)
    faire('Retour', ['#depart', '', False], ('retour',), neuf=False)
    # La même sortie, sans lien entre-temps : Retour ramène là où la lecture en était.
    faire('un écran', ['#lu', '', False], ('va', 'lu'))
    faire('sa feuille, et la lecture avance', ['#plus-loin', 'a', True], ('ouvre', 'a'), ('suit', 'plus-loin'))
    faire('un autre écran, feuille ouverte', ['#ailleurs', '', False], ('va', 'ailleurs'))
    faire('Retour, là où la lecture en était', ['#plus-loin', '', False], ('retour',), neuf=False)
    faire('Retour', ['#depart', '', False], ('retour',), neuf=False)
    # Revenu par un lien plus loin, l'écran repasse par l'ancienne adresse : ce qui y attendait ne le fait plus bouger.
    faire('un écran', ['#lu', '', False], ('va', 'lu'))
    faire('sa feuille, et la lecture avance', ['#plus-loin', 'a', True], ('ouvre', 'a'), ('suit', 'plus-loin'))
    faire('un autre écran, feuille ouverte', ['#ailleurs', '', False], ('va', 'ailleurs'))
    faire('un lien, plus loin', ['#plus-loin', '', False], ('va', 'plus-loin'))
    faire('la lecture revient à l’ancienne adresse', ['#lu', '', False], ('suit', 'lu'))
    faire('une feuille s’y ouvre', ['#lu', 'b', True], ('ouvre', 'b'))
    faire('elle se referme', ['#lu', '', False], ('ferme', 'b'))
    # La page se recharge feuille ouverte (Android l'avait fermée, une nouvelle version arrive) : Retour quitte l'écran du premier coup.
    for feuilles in ('a', 'ab'):
        faire('un écran et ses feuilles', ['#lu-' + feuilles, feuilles, True], ('va', 'lu-' + feuilles), *[('ouvre', k) for k in feuilles])
        recharger('la page rechargée', ['#lu-' + feuilles, '', False])
        faire('Retour', ['#lu', '', False], ('retour',))


def check_feuilles(page, adresse, suites=40, graine=1):
    """page : goto, evaluate et wait_for_timeout, comme dans Playwright. adresse(n) : la petite page, neuve à chaque suite."""
    hasard = random.Random(graine)
    gestes = sum(suite(page, hasard, adresse(n) + '#depart') for n in range(suites))
    rouvert(page, adresse(suites) + '#depart')
    print(f'PASS feuilles et retour arrière : {suites} enchaînements au hasard, {gestes} gestes', flush=True)


def dans_chromium(navigateur, suites=40, graine=1):
    page = navigateur.new_page()
    page.route('**/*', lambda r: r.fulfill(body=PAGE, content_type='text/html'))
    check_feuilles(page, lambda n: f'https://feuilles.test/{n}', suites, graine)
    page.close()


if __name__ == '__main__':
    import os
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        dans_chromium(pw.chromium.launch(executable_path=os.environ.get('CHROMIUM')), *map(int, sys.argv[1:3]))
