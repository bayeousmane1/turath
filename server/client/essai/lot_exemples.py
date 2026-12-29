"""Les comptes d'exemple, vus par tous : les vrais membres d'abord, une mention partout, rien à acheter ni à attendre, et de quoi les masquer."""
import base64, json

EX = lambda n: f'00000000-0000-4000-8000-0000000000{n:02x}'      # le compte n
PAGE = lambda n: f'00000000-0000-4000-8001-{n:012d}'             # sa publication n
# Dans une page qui défile : l'ordre des vraies publications et des exemples, et l'invitation entre les deux.
ORDRE = r"""ou => {
 const e=document.querySelector(ou),l=[...e.querySelectorAll('.modeles,.liste [data-post],.mosaique [data-post]')].filter(x=>!x.closest('.rayon'));
 return l.map(x=>x.matches('.modeles')?'|':/^00000000-0000-4000-8000-/.test(x.dataset.auteur)?'e':'v').join('');
}"""
BAS = "ou => {const e=document.querySelector(ou);e.scrollTop=e.scrollHeight;return e.querySelectorAll('[data-post]').length}"
MONTRER = '.e-moi label:has-text("Montrer les exemples") input'
DATE = r"/\d+ (min|h|j|sem|mois)\b|à l’instant|hier/"


def descendre(v, ou, jusqua):
    """Descendre dans une page jusqu'à ce qu'une condition soit vraie, comme avec le doigt."""
    v.vrai(f"() => {{const e=document.querySelector('{ou}');if({jusqua})return true;e.scrollTop=e.scrollHeight;return false}}", ms=25000)


def jouer(lot):
    s, ids, P, e = lot.s, lot.ids, lot.P, lot.e
    s.exemples()
    nombre = lambda q: int(s.psql(q))
    vues = lambda qui=None, **d: lot.rpc(qui, 'fil', mode='recents', n=30, ex=1, **d)['posts']

    # ---- Un visiteur ouvre Tawfeex : les vraies pages, puis l'invitation, puis les exemples, sans date et avec leur mention ----
    v = lot.ouvrir(); p = v.p
    descendre(v, '.e-fil', "e.querySelectorAll('.modeles').length&&e.querySelectorAll('.liste>[data-auteur^=\"00000000-0000-4000-8000-\"]').length>6")
    o = p.evaluate(ORDRE, '.e-fil'); assert o.count('|') == 1 and 'e' not in o.split('|')[0] and 'v' not in o.split('|')[1] and len(o.split('|')[0]) >= 5, o
    p.evaluate("() => document.querySelector('.e-fil .modeles').scrollIntoView({block:'center'})"); v.attendre('.modeles >> text=La prochaine vraie page peut être la tienne'); v.photo('invitation')
    sans = p.evaluate("() => [...document.querySelectorAll('.e-fil .liste>.page[data-auteur^=\"00000000-0000-4000-8000-\"]')].filter(x=>!x.querySelector('.qui .mention')||" + DATE + ".test(x.querySelector('.qui small').textContent)).map(x=>x.querySelector('.qui').textContent)"); assert not sans, sans
    v.toucher('.modeles >> text=Écrire la mienne'); v.attendre('.e-publier .saisie'); v.accueil()

    # Une question d'exemple : tout se lit, personne n'attend de réponse ; on propose de poser la sienne.
    v.ouvre(PAGE(301)); v.attendre('.e-discussion .rep'); v.attendre('.e-discussion .quai >> text=Poser ma question'); assert not v.nb('.e-discussion .repondre >> visible=true') and not v.nb('.e-discussion .suivre-haut'); v.photo('question')
    assert not p.evaluate("() => [...document.querySelectorAll('.e-discussion .rep')].some(x=>!x.querySelector('.mention'))")
    v.toucher('.e-discussion .qui .nom >> nth=0'); v.attendre('.e-profil h1 .mention'); v.attendre('.e-profil .tuile'); assert v.nb('.e-profil >> text=/^(Suivre|Écrire)$/') == 0; v.attendre('.e-profil >> text=Compléter ma page'); v.attendre('.e-profil >> text=Un compte inventé, pour montrer'); v.photo('profil')
    v.accueil()

    # Le Marché : rien à réserver chez un compte inventé, et la phrase le dit.
    v.onglet('marche'); v.attendre('.e-marche .tuile'); descendre(v, '.e-marche', "e.querySelector('.modeles')&&e.querySelectorAll('.badge.exemple').length>4")
    o = p.evaluate(ORDRE, '.e-marche'); assert o.count('|') == 1 and 'e' not in o.split('|')[0] and 'v' not in o.split('|')[1], o
    p.evaluate("() => {document.querySelector('.e-marche .modeles').scrollIntoView({block:'start'});document.querySelector('.e-marche').scrollTop-=90}"); v.photo('marche')
    assert not p.evaluate("() => [...document.querySelectorAll('.e-marche .tuile[data-auteur^=\"00000000-0000-4000-8000-\"]')].some(x=>!x.querySelector('.badge.exemple')||!/, exemple$/.test(x.querySelector('.lien').getAttribute('aria-label')))")
    v.ouvre(PAGE(101)); v.attendre('.e-annonce .quai >> text=Publier mon annonce'); v.attendre('.e-annonce >> text=/rien à réserver/'); assert v.nb('.e-annonce .quai button >> visible=true') == 1 and not v.nb('.e-annonce .mot-rapide'); v.photo('annonce')
    haut = "() => {const e=document.querySelector('.e-annonce'),m=e.querySelector('.grande .mention')?.getBoundingClientRect(),q=e.querySelector('.quai').getBoundingClientRect(),t=e.querySelector('.grande h1').getBoundingClientRect();return !!m&&m.top>0&&m.bottom<=t.top+1&&m.bottom<q.top}"
    for taille in ((360, 740), (393, 852), (390, 844)): p.set_viewport_size(dict(zip(('width', 'height'), taille))); v.vrai(haut)      # sans défiler, même sur un petit téléphone
    v.accueil(); v.ouvre(P['livre']); v.attendre('.e-annonce .grande h1'); assert not v.nb('.e-annonce .mention'); v.accueil()          # l'annonce d'un vrai membre n'en porte pas

    # Chercher : les exemples se trouvent aussi, après les vrais.
    v.toucher('.e-fil [aria-label="Rechercher"]'); v.ecrire('.e-recherche input', 'livre'); v.attendre('.e-recherche .ligne-post .mention'); l = p.evaluate("() => [...document.querySelectorAll('.e-recherche .ligne-post')].map(x=>/^00000000-0000-4000-8000-/.test(x.dataset.auteur)?'e':'v').join('')"); assert 'ev' not in l and 'v' in l, l; v.accueil()

    # ---- Les masquer, d'un appui, sur cet appareil ; puis les remettre ----
    descendre(v, '.e-fil', "e.querySelector('.modeles')"); v.toucher('.e-fil .modeles >> text=Masquer les exemples'); v.dit('Exemples masqués')
    descendre(v, '.e-fil', "e.querySelector('.pied-fil').textContent.includes('Tu as tout lu')"); assert set(p.evaluate(ORDRE, '.e-fil')) == {'v'}
    v.onglet('marche'); v.attendre('.e-marche .tuile'); v.vrai("() => {const e=document.querySelector('.e-marche');e.scrollTop=e.scrollHeight;return !e.querySelector('.tourne')}"); assert set(p.evaluate(ORDRE, '.e-marche')) == {'v'}
    v.onglet('moi'); assert not p.is_checked(MONTRER); v.toucher('.e-moi label >> text=Montrer les exemples'); v.dit('Les exemples sont de retour'); v.controler('moi-visiteur')
    v.onglet('fil'); descendre(v, '.e-fil', "e.querySelector('.modeles')"); v.quitter()

    # ---- Un membre : ses gestes simples marchent, les autres ne sont pas proposés, et le serveur les refuse ----
    v = lot.ouvrir('awa'); p = v.p; coeurs = nombre(f"select count(*) from turath_private.market_reactions where kind='like' and post='{PAGE(301)}'")
    v.ouvre(PAGE(301)); v.toucher('.e-discussion .sujet .gestes [aria-label^="Aimer"]'); v.attendre('.e-discussion .sujet .gestes [aria-label^="Ne plus aimer"]'); assert nombre(f"select count(*) from turath_private.market_reactions where kind='like' and post='{PAGE(301)}'") == coeurs + 1
    v.toucher('.e-discussion [aria-label="Garder"]'); v.attendre('.e-discussion [aria-label="Ne plus garder"]')
    for action, d in (('repondre', dict(id=PAGE(301), x='Une réponse')), ('suivre', dict(id=EX(1), oui=True)), ('reserver', dict(id=PAGE(101), total=12000))):
        try: lot.rpc('awa', action, **d); raise AssertionError('accepté : ' + action)
        except Exception as x: assert 'exemple' in str(x), (action, x)
    v.toucher('.e-discussion .quai >> text=Poser ma question'); v.attendre('.e-publier .saisie'); assert v.nb('.e-publier [aria-checked=true] >> text=Soufisme') or 'Soufisme' in v.lu('.e-publier'); v.photo('poser-la-mienne'); v.accueil()
    # L'annuaire et les membres à suivre : les vrais d'abord, les exemples sous leur titre, sans bouton « Suivre ».
    v.onglet('moi'); v.toucher('.e-moi >> text=Annuaire des membres'); v.attendre('.e-annuaire .inter'); suite = p.evaluate("() => [...document.querySelectorAll('.e-annuaire .lignes>*')].map(x=>x.matches('.inter')?'|':/^00000000-0000-4000-8000-/.test(x.dataset.auteur)?'e':'v').join('')")
    assert suite.count('|') == 1 and 'e' not in suite.split('|')[0] and 'v' not in suite.split('|')[1], suite; assert not p.evaluate("() => [...document.querySelectorAll('.e-annuaire .ligne-membre[data-auteur^=\"00000000-0000-4000-8000-\"]')].some(x=>x.querySelector('.puce')||!x.querySelector('.mention'))"); v.photo('annuaire'); v.accueil()
    # Les réservations d'un exemple ne comptent dans aucun total montré aux membres, et rien ne lui arrive.
    assert not lot.rpc('awa', 'activite')['avis'] or all(not (x.get('a') or '').startswith('00000000-0000-4000-8000-') for x in lot.rpc('awa', 'activite')['avis']); v.quitter()

    # ---- L'équipe : la page des comptes, et les cacher à tout le monde ----
    v = lot.ouvrir('equipe', aal='aal2', viewport={'width': 834, 'height': 1112}, theme='dark'); p = v.p; v.onglet('moi'); v.toucher('.e-moi >> text=Comptes d’exemple'); v.attendre('.compte-exemple >> nth=29'); v.attendre('text=30 personnes inventées'); v.photo('equipe-tablette')
    def basculer(oui):
        v.toucher('.corps-moi label >> text=Visibles par tous'); v.vrai('oui => {const i=[...document.querySelectorAll(".corps-moi label")].find(x=>x.textContent.startsWith("Visibles par tous")).querySelector("input");return i.checked===oui&&!i.disabled}', oui)
    assert '· Exemple' not in v.lu('.e-liste') and '@' not in v.lu('.e-liste'); v.toucher('.compte-exemple [aria-label="Autres choix pour Awa Ndoye"]'); v.toucher('dialog[open] >> text=Copier son adresse'); v.dit('Adresse copiée'); mail = p.evaluate('navigator.clipboard.readText()'); assert s.comptes[mail][0] == EX(8)
    v.toucher('.compte-exemple [aria-label="Autres choix pour Awa Ndoye"]'); v.toucher('dialog[open] >> text=Copier le mot de passe'); v.dit('Mot de passe copié'); assert p.evaluate('navigator.clipboard.readText()') == s.comptes[mail][1]
    basculer(False); assert all(not x['a'].startswith('00000000-0000-4000-8000-') for x in lot.rpc(None, 'accueil', n=30, ex=1)['posts']) and lot.rpc(None, 'un', id=PAGE(301)).get('absent')
    w = lot.ouvrir(); descendre(w, '.e-fil', "e.querySelector('.pied-fil').textContent.includes('Tu as tout lu')"); assert set(w.p.evaluate(ORDRE, '.e-fil')) == {'v'}; w.quitter()
    basculer(True); assert any(x['a'].startswith('00000000-0000-4000-8000-') for x in vues(apres=lot.rpc(None, 'fil', mode='recents', n=30, ex=1)['apres']) + vues()); v.quitter()
    # Un administrateur sans son code à six chiffres, un modérateur ou un membre n'obtiennent ni la page ni le mot de passe.
    for qui, aal in (('awa', 'aal1'), ('equipe', 'aal1')):
        try: s.rpc('tawfeex', {'p_action': 'exemples', 'p_data': {}}, ids[qui], aal); raise AssertionError('ouvert à ' + qui)
        except Exception as x: assert getattr(x, 'code', '') == '42501', (qui, x)

    # ---- Chaque photo, son et film annoncé par la base est livré avec l'application, à la bonne taille ----
    livres = json.loads(s.psql(r"""select coalesce(jsonb_agg(distinct m),'[]') from (select jsonb_array_elements(medias) m from turath_private.market_posts where turath_private.tawfeex_exemple(author)) x where m->>'p' like 'exemples/%'"""))
    assert len(livres) >= 45, len(livres); noms = {x[k] for x in livres for k in 'pa' if x.get(k)}; assert noms == {n for n in e.f if n.startswith('exemples/')}, noms ^ {n for n in e.f if n.startswith('exemples/')}
    v = lot.ouvrir(); p = v.p
    faux = p.evaluate(r"""async l => {
     const r=[];
     for(const x of l){const image=x.t==='i'?x.p:x.a;
      if(image){const i=new Image();i.src=image;try{await i.decode()}catch{r.push('illisible '+image);continue}if(Math.abs(i.naturalWidth/i.naturalHeight-x.w/x.h)>.02)r.push(image+' '+i.naturalWidth+'×'+i.naturalHeight+' au lieu de '+x.w+'×'+x.h)}
      if(x.t!=='i'){const v=document.createElement(x.t==='v'?'audio':'video');if(!v.canPlayType(x.t==='v'?'audio/mp4; codecs="mp4a.40.2"':'video/mp4; codecs="avc1.42E01E"'))continue;v.preload='metadata';v.src=x.p;await new Promise(k=>{v.onloadedmetadata=v.onerror=k});if(!(Math.abs(v.duration-x.s)<1.1))r.push(x.p+' dure '+v.duration+' s au lieu de '+x.s)}
     }
     return r;
    }""", livres); assert not faux, faux
    # La voix se lit : la lecture avance pour de vrai.
    lit = p.evaluate("() => !!document.createElement('audio').canPlayType('audio/mp4; codecs=\"mp4a.40.2\"')"); v.ouvre(PAGE(219)); v.toucher('.e-discussion .onde .jouer, .e-discussion .voix .jouer, .e-discussion [aria-label^="Écouter"]')
    v.dit('ne se lit pas') if not lit else v.vrai("() => !!document.querySelector('.e-discussion [aria-label^=\"Pause\"],.e-discussion .joue,.e-discussion [data-joue]')"); v.photo('voix'); v.quitter()
