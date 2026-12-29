"""Tawfeex de bout en bout : un vrai navigateur, les vraies fonctions du serveur, une base PostgreSQL locale. Rien ne sort de la machine.

    TAWFEEX_PG=postgres://essai:essai@127.0.0.1:5432/postgres python3 parcours.py <captures> [--paquet <dossier>] [lire marche …]

Sans nom de lot, ils se jouent tous, quatre à la fois, chacun dans son processus et sur sa propre base.
--paquet : les fichiers tels qu'ils sont emballés dans l'application, au lieu d'un assemblage neuf.
"""
import importlib, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from ecrans import PATIENCE

# Les plus longs d'abord.
LOTS = ['solide', 'visites', 'compte', 'exemples', 'melange', 'vente', 'messages', 'lire', 'reprise', 'marche', 'repondre', 'publier', 'tailles', 'equipe', 'autour']
# Ce que chaque écran doit respecter, quel que soit le parcours.
CONTROLE = r"""() => {
 const L=innerWidth,H=innerHeight,dit=[],boites=new Map(),boite=x=>boites.get(x)||(boites.set(x,x.getBoundingClientRect()),boites.get(x));
 const vu=x=>{const r=boite(x);return !!r.width&&!!r.height&&x.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true})&&!x.closest('[inert]')};
 // L'étiquette d'un champ se cherche à la main : demander « x.labels » arrête parfois le moteur de Safari (2.52) quand la page se ferme. L'application n'en demande jamais.
 const etiquette=x=>x.closest('label')||(x.id?document.querySelector('label[for="'+CSS.escape(x.id)+'"]'):null);
 const nom=x=>(x.getAttribute('aria-label')||x.textContent||x.placeholder||x.title||etiquette(x)?.textContent||'').trim();
 const court=x=>(nom(x)||x.outerHTML).slice(0,70);
 if(document.documentElement.scrollWidth>L)dit.push('la page déborde de '+(document.documentElement.scrollWidth-L)+' px');
 for(const x of document.querySelectorAll('#tawfeex .ecran:not([hidden]),main,dialog[open]'))if(vu(x)&&x.scrollWidth>x.clientWidth+1)dit.push('« '+(x.className||x.id)+' » déborde de '+(x.scrollWidth-x.clientWidth)+' px');
 const glisse=x=>{for(let y=x.parentElement;y;y=y.parentElement)if(y.scrollWidth>y.clientWidth+1&&/auto|scroll/.test(getComputedStyle(y).overflowX))return true;return false};
 const feuille=[...document.querySelectorAll('dialog[open]')].pop();
 for(const x of (feuille||document).querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary')){
  if(!vu(x))continue;const r=boite(x);
  if(!nom(x))dit.push('sans nom : '+x.outerHTML.slice(0,140));
  if(r.top<H&&r.bottom>0&&(r.left<-1||r.right>L+1)&&!glisse(x))dit.push('coupé à droite ou à gauche : '+court(x));
  if(x.matches('button')&&!x.childElementCount&&x.textContent.trim()&&!x.closest('[role=radiogroup],[role=tablist],[role=group]')){const c=getComputedStyle(x),d=getComputedStyle(x.parentElement);if(/, 0\)$|transparent/.test(c.backgroundColor)&&c.backgroundImage==='none'&&!parseFloat(c.borderTopWidth)&&c.color===d.color&&c.textDecorationLine==='none')dit.push('bouton qui ressemble à du texte : '+court(x))}
  if(x.matches('button,a')&&Math.min(r.width,r.height)<24)dit.push('trop petit pour un doigt : '+court(x)+' '+Math.round(r.width)+'×'+Math.round(r.height));
 }
 const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n;n=t.nextNode();)if(/\[object|\bundefined\b|\bNaN\b|\bnull\b|\bInvalid Date\b/.test(n.data)&&!n.parentElement.closest('script,style')&&vu(n.parentElement))dit.push('texte cassé : '+n.data.slice(0,90));
 for(const i of document.images)if(vu(i)&&i.getAttribute('src')&&i.complete&&!i.naturalWidth)dit.push('image perdue : '+i.src.slice(0,90));
 // Un compte d'exemple se reconnaît à sa pastille : la mention gardée dans son nom ne se lit jamais telle quelle, ni à l'œil ni à l'oreille.
 for(const x of document.querySelectorAll('#tawfeex .ecran:not([hidden]) *,main *,dialog[open],dialog[open] *,.visite,.visite *,#notice *'))if(vu(x)){
  const lu=[...x.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join('')+'|'+['aria-label','title','alt','placeholder'].map(k=>x.getAttribute(k)||'').join('|');if(/·\s*Exemple/.test(lu))dit.push('mention brute : '+lu.slice(0,110));
 }
 return [...new Set(dit)];
}"""
# Les images de l'écran sont là, et rien ne glisse plus.
PRETES = "() => !document.querySelector('.vient,.part,.revient')&&document.getAnimations().every(a=>a.playState!=='running'||a.effect.getTiming().iterations===Infinity)&&[...document.images].every(i=>{const r=i.getBoundingClientRect();return !r.width||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth||i.complete})"


class Vue:
    """Une page ouverte et les gestes que les essais répètent."""
    def __init__(self, lot, p): self.lot, self.p = lot, p

    # Les pages ouvertes dessous restent dans le document : on ne vise que ce qui se voit.
    def attendre(self, ou, **k): return self.p.wait_for_selector(ou + ' >> visible=true', **k)
    def toucher(self, ou, **k): self.p.click(ou + ' >> visible=true', **k)
    def ecrire(self, ou, texte): self.p.fill(ou + ' >> visible=true', texte)
    def valeur(self, ou): return self.p.input_value(ou + ' >> visible=true')
    def nb(self, ou): return self.p.locator(ou).count()
    def onglet(self, nom): self.p.click(f'#nav [data-tab={nom}]'); self.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')")
    def retour(self):
        r = self.p.evaluate('window.turathBack()')
        self.vrai("() => !document.querySelector('.part')")
        return r
    def accueil(self):
        """Revenir au fil, geste après geste, comme avec la touche du téléphone."""
        for _ in range(9):
            if self.p.locator('.e-fil').is_visible(): return
            assert self.retour() == '1', 'le retour quitte Tawfeex avant le fil'
        raise AssertionError('jamais revenu au fil')

    def ouvre(self, code):
        """Un lien partagé, ouvert dans Tawfeex ; on attend que la page soit posée : pendant le glissement, l'ancienne se voit encore."""
        self.p.evaluate('x => window.turathOuvre(x)', code)
        self.vrai("() => !document.querySelector('#tawfeex.passe,#tawfeex .part')")

    def lu(self, ou='body'): return re.sub(r'\s+', ' ', self.p.locator(ou).locator('visible=true').first.inner_text()).strip()

    def vrai(self, js, arg=None, ms=6000 * PATIENCE):
        """Attend qu'une condition devienne vraie. (La page refuse les programmes donnés en texte : on interroge, on n'injecte pas.)"""
        fin = time.time() + ms / 1000
        while True:
            r = self.p.evaluate(js, arg)
            if r: return r
            if time.time() > fin: raise AssertionError('jamais vrai : ' + js[:200] + (f' ({arg!r})' if arg is not None else ''))
            self.p.wait_for_timeout(40)

    def dit(self, mots):
        """Le petit mot en bas de l'écran. Un mot déjà lu ne compte plus : deux gestes de suite annoncent souvent la même chose."""
        try: self.vrai("m => {const n=document.getElementById('notice').firstChild;return !!n&&!n.dejaLu&&n.textContent.replace(/\\s+/g,' ').includes(m)&&(n.dejaLu=true)}", mots)
        except AssertionError: raise AssertionError(f'message attendu « {mots} », lu « {self.lu("#notice")} »') from None

    def feuille(self, titre): return self.attendre(f'dialog[open][aria-label^="{titre}"]')
    def fermer(self):
        self.p.locator('dialog[open]').last.locator('[aria-label="Fermer"]').click()

    def controler(self, nom):
        self.vrai(PRETES)
        r = self.p.evaluate(CONTROLE)
        if r: self.p.screenshot(path=str(self.lot.captures / f'defaut-{self.lot.nom}-{nom}.png'))
        self.lot.defauts += [f'{nom} : {x}' for x in r]

    def photo(self, nom):
        self.controler(nom)
        self.lot.n += 1
        self.p.screenshot(path=str(self.lot.captures / f'Tawfeex-{self.lot.nom}-{self.lot.n:02d}-{nom}.jpg'), type='jpeg', quality=78)

    def quitter(self): self.p.context.close()


class Lot:
    def __init__(self, nom, captures, paquet=None):
        from serveur import Serveur
        from peupler import peupler
        from ecrans import Ecrans
        self.nom, self.captures, self.n, self.defauts, self.prevus, self._site = nom, Path(captures), 0, [], [], None
        self.captures.mkdir(parents=True, exist_ok=True)
        self.s = Serveur(os.environ['TAWFEEX_PG'], 'tawfeex_lot_' + nom).installer()
        self.ids, self.P = self.monde = peupler(self.s)
        self.e = Ecrans(self.s, self.monde, paquet)

    def site(self):
        """Tawfeex tel qu'il est servi sur le site, pour l'iPhone et les liens partagés."""
        from ecrans import Ecrans, SITE
        if not self._site: self._site = Ecrans(self.s, self.monde, base=SITE, avec=self.e)
        return self._site

    def ouvrir(self, qui=None, sur=None, **k): return Vue(self, (sur or self.e).ouvrir(qui, **k))
    def rpc(self, qui, action, **d): return self.s.rpc('tawfeex', {'p_action': action, 'p_data': d}, self.ids.get(qui))
    def refuser(self, *motifs):
        """Les refus du serveur que ce lot provoque exprès : ils doivent arriver, et eux seuls."""
        self.prevus += motifs

    def bilan(self):
        ecrans = [self.e] + ([self._site] if self._site else [])
        erreurs = [x for e in ecrans for x in e.erreurs if 'Failed to load resource' not in x]
        refus = [x for e in ecrans for x in e.refus]
        surprises = [x for x in refus if not any(re.search(m, x) for m in self.prevus)]
        absents = [m for m in self.prevus if not any(re.search(m, x) for x in refus)]
        self.e.fermer()
        tout = self.defauts + erreurs + ['refus du serveur : ' + x for x in surprises] + ['refus attendu, jamais venu : ' + x for x in absents]
        return list(dict.fromkeys(tout))


def un(nom, captures, paquet):
    debut = time.time()
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    lot = Lot(nom, captures, paquet)
    pret = time.time()
    try: importlib.import_module('lot_' + nom).jouer(lot)
    except Exception:
        for i, p in enumerate([p for c in lot.e.nav.contexts for p in c.pages][-3:]):
            try: p.screenshot(path=str(lot.captures / f'defaut-{nom}-arret-{i}.png'))
            except Exception: pass
        print(*['FAIL ' + x for x in lot.defauts + lot.e.erreurs + lot.e.refus][-12:], sep='\n', flush=True)
        raise
    reste = lot.bilan()
    if reste: print(*['FAIL ' + x for x in reste], sep='\n'); sys.exit(1)
    print(f'PASS Tawfeex, {nom} : {lot.n} écrans gardés, {len(lot.s.appels)} appels au serveur, {time.time() - pret:.0f} s (et {pret - debut:.0f} s de mise en place)')


def main():
    a = sys.argv[1:]
    paquet = a.pop(a.index('--paquet') + 1) if '--paquet' in a else None
    a = [x for x in a if x != '--paquet']
    captures, lots = str(Path(a[0]).resolve()), a[1:] or LOTS
    if len(lots) == 1: return un(lots[0], captures, paquet)
    def lancer(n): return subprocess.run([sys.executable, __file__, captures, *(['--paquet', paquet] if paquet else []), n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    mauvais = 0
    with ThreadPoolExecutor(min(4, os.cpu_count() or 2)) as file:
        for r in file.map(lancer, lots):
            print(r.stdout.rstrip(), flush=True); mauvais += r.returncode != 0
    sys.exit(bool(mauvais))


if __name__ == '__main__': main()
