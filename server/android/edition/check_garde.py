"""Quand l'application ne peut pas s'ouvrir, elle le dit et montre quoi faire (garde.js) : moteur web trop ancien dans l'application Android,
navigateur trop ancien, erreur au démarrage, attente trop longue. Ouverte normalement, la garde ne laisse aucune trace."""
import time
from types import SimpleNamespace

from controles import THEMES, attendre, lisible

# Le moteur d'origine d'un Android 12 jamais mis à jour, et ce qui lui manque : le programme s'arrête dès sa première ligne qui s'en sert.
VIEUX = 'Mozilla/5.0 (Linux; Android 12; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/97.0.4692.98 Mobile Safari/537.36'
PANNE = 'window.structuredClone=undefined'
LU = "document.querySelector('#main').innerText"
APPLI, AILLEURS = 'appassets.androidplatform.net', 'ailleurs.turath.invalid'
DEBORDE = "(()=>{const l=innerWidth;return [...document.querySelectorAll('#main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>l+1||r.left<-1)}).map(e=>e.tagName+' '+e.textContent.slice(0,30))})()"


class Ailleurs:
    """Une demande faite à un autre nom de site, servie avec les fichiers de l'application."""
    def __init__(self, r):
        self.r, self.request = r, SimpleNamespace(url=r.request.url.replace(AILLEURS, APPLI))

    def fulfill(self, **k):
        return self.r.fulfill(**k)

    def abort(self, *a):
        return self.r.abort(*a)



def check_garde(browser, route, entry, width, height, capture):
    def ouvrir(adresse=entry, script=None, agent=None, chemin=route):
        cx = browser.new_context(viewport=dict(width=width, height=height), locale='fr-FR', service_workers='block', has_touch=True, **({'user_agent': agent} if agent else {}))
        p = cx.new_page()
        p.set_default_timeout(6000)
        if script:
            p.add_init_script(script)
        p.route('**/*', chemin)
        p.goto(adresse)
        return cx, p

    # ── Ouverture normale : l'écran d'attente a disparu, aucun message, et la garde reste disponible pour la coque ──
    cx, p = ouvrir()
    attendre(p, "!!document.querySelector('.daily-hero')")
    assert p.evaluate("!document.querySelector('#ouverture')&&!document.querySelector('.arret')&&typeof TurathGarde==='function'")
    cx.close()

    # ── Dans l'application Android, moteur trop ancien : le composant est nommé, avec les quatre gestes de la mise à jour, en français ──
    cx, p = ouvrir(script=PANNE, agent=VIEUX)
    attendre(p, "!!document.querySelector('#main .arret')")
    lu = p.evaluate(LU)
    assert 'Une mise à jour gratuite est nécessaire' in lu and 'Android System WebView' in lu and 'Play Store' in lu and 'Wi-Fi' in lu, lu
    assert p.locator('#main .arret ol li').count() == 4 and not p.locator('#main .arret button').count(), lu
    # Rien d'anglais, rien de technique : la raison ne sert à rien quand la solution est connue.
    assert 'structuredClone' not in lu and 'Erreur' not in lu and 'Ouverture' not in lu, lu
    assert p.evaluate("document.querySelector('#main .arret').getAttribute('role')") == 'alert'
    assert not p.evaluate(DEBORDE), p.evaluate(DEBORDE)
    for theme in THEMES:
        p.evaluate(f"document.documentElement.dataset.theme='{theme}'")
        lisible(p, '#main .arret', f'garde, thème {theme}')
    capture(p, f'Garde-moteur-{width}')
    cx.close()

    # ── Le même moteur, hors de l'application (la même page, servie sous un autre nom de site) : c'est le navigateur qu'il faut mettre à jour ──
    cx, p = ouvrir(adresse=entry.replace(APPLI, AILLEURS), script=PANNE, agent=VIEUX, chemin=lambda r: route(Ailleurs(r)))
    attendre(p, "!!document.querySelector('#main .arret')")
    lu = p.evaluate(LU)
    assert 'Ce navigateur est trop ancien' in lu and 'Chrome' in lu and 'WebView' not in lu and 'structuredClone' not in lu, lu
    cx.close()

    # ── Moteur récent, mais le programme ne démarre pas : un message simple, « Réessayer », et la raison en petit pour l'aide ──
    cx, p = ouvrir(script=PANNE)
    attendre(p, "!!document.querySelector('#main .arret')")
    lu = p.evaluate(LU)
    assert 'TURÂTH n’a pas pu s’ouvrir' in lu and 'Rien de ce que tu as enregistré n’est perdu' in lu and 'Détail pour l’aide' in lu, lu
    assert 'mise à jour' not in lu and 'Erreur de démarrage' not in lu, lu
    assert not p.evaluate(DEBORDE), p.evaluate(DEBORDE)
    capture(p, f'Garde-panne-{width}')
    # « Réessayer » recharge la page : la panne passée, l'application s'ouvre.
    bouton = p.locator('#main .arret button')
    assert bouton.inner_text() == 'Réessayer' and bouton.bounding_box()['height'] >= 44
    cx.close()

    # ── Ouverture très lente : au bout de vingt secondes, une phrase dit quoi faire ; dès que l'application arrive, elle prend la place ──
    def lent(r):
        if r.request.url.endswith('/donnees.js'):
            time.sleep(1.2)
        return route(r)
    # Les vingt secondes de la garde sont ramenées à un instant, pour l'essai seulement ; la page note elle-même ce que l'écran d'attente a montré.
    temoin = ("{const t=window.setTimeout;window.setTimeout=(f,d,...a)=>t(f,d===20000?150:d,...a);window.vuLong=false;"
              "new MutationObserver(()=>{const o=document.getElementById('ouverture');"
              "if(o&&o.textContent.includes('plus long que prévu'))window.vuLong=true}).observe(document,{subtree:true,childList:true,characterData:true})}")
    cx, p = ouvrir(script=temoin, chemin=lent)
    attendre(p, "!!document.querySelector('.daily-hero')", 12000)
    assert p.evaluate('window.vuLong===true'), 'la phrase d’attente n’est pas apparue pendant l’ouverture lente'
    assert p.evaluate("!document.querySelector('#ouverture')&&!document.querySelector('.arret')") and 'plus long que prévu' not in p.evaluate(LU)
    cx.close()
    # Ouverture ordinaire : la phrase ne se montre jamais.
    cx, p = ouvrir(script=temoin.replace('20000?150', '20000?20000'))
    attendre(p, "!!document.querySelector('.daily-hero')", 12000)
    assert p.evaluate('window.vuLong===false')
    cx.close()
    print(f'PASS garde : moteur trop ancien, panne, ouverture lente {width}')
