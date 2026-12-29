"""Des membres et des publications imaginaires pour voir Tawfeex vivre. Tout passe par les vraies fonctions du serveur, avec les droits de chacun.
Les noms et les textes sont inventés et ne parlent pas de religion : ce sont des essais."""
import random, subprocess, tempfile, uuid
from pathlib import Path

MEMBRES = {'awa': 'Awa Ndiaye', 'moussa': 'Moussa Sarr', 'khady': 'Khady Fall', 'ibrahima': 'Ibrahima Diop', 'mariama': 'Mariama Sow', 'cheikh': 'Cheikh Ba',
           'fatou': 'Fatou Cissé', 'lamine': 'Lamine Faye', 'sokhna': 'Sokhna Gueye', 'abdou': 'Abdou Kane', 'equipe': 'Équipe Essai', 'neuf': None}
BIOS = {'awa': 'Relieuse à Dakar. J’aime les vieux papiers et les carnets cousus main.', 'cheikh': 'Vingt ans d’archives et de restauration de documents. Je réponds quand je peux.',
        'khady': 'Tissus, broderies et coupes simples.', 'moussa': 'Pêcheur le matin, lecteur le soir. Saint-Louis.'}
onde = lambda g, n=48: ''.join('0123456789abcdefghijklmnopqrstuvwxyz'[min(35, max(2, int(g.random() * 22 + 13 * abs(((i * 7) % 13) / 13 - .4))))] for i in range(n))


def image(couleur=(150, 110, 60), taille=(1200, 1000)):
    """Une image unie avec une bande claire : assez pour vérifier les cadres."""
    from PIL import Image, ImageDraw
    im = Image.new('RGB', taille, couleur); d = ImageDraw.Draw(im)
    d.ellipse([taille[0] * .25, taille[1] * .25, taille[0] * .75, taille[1] * .75], fill=tuple(min(255, c + 60) for c in couleur))
    f = Path(tempfile.mkdtemp()) / 'i.jpg'; im.save(f, quality=80); return f


def voix(secondes):
    f = Path(tempfile.mkdtemp()) / 'v.webm'
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', f'sine=frequency=230:duration={secondes}', '-af', 'tremolo=f=3:d=0.8', '-c:a', 'libopus', '-b:a', '24k', str(f)], check=True)
    return f


def peupler(s, vues=None, graine=7):
    g = random.Random(graine); ids = {}
    vues = [Path(v) for v in vues] if vues else [image((90 + 12 * i % 120, 60 + 9 * i % 90, 50 + 17 * i % 110), (1200, 1000 if i % 3 else 1500)) for i in range(13)]
    # Les publications sont antidatées : la lecture sans compte doit donc être ouverte depuis plus longtemps qu'elles.
    s.psql("update turath_private.open_settings set public_since=now()-interval '30 days'; update turath_private.tawfeex_reglages set reponses_depuis=now()-interval '30 days'")
    from PIL import Image
    for k, n in MEMBRES.items():
        qui = str(uuid.UUID(int=0xA000000000004000800000000000 + len(ids) + 1)); ids[k] = s.compte(f'{k}@example.test', qui=qui)
        if n:
            # L'administrateur a son rôle et son profil, sans être entré par la porte des membres : c'est ainsi sur la base en ligne.
            s.psql(f"insert into turath_private.staff_roles(user_id,role) values('{qui}','super_admin')" if k == 'equipe' else f"insert into turath_private.community_members(user_id) values('{qui}') on conflict do nothing")
            s.table('POST', 'community_profiles', [], {'user_id': qui, 'display_name': n, 'bio': BIOS.get(k, ''), 'languages': ['Français', 'Wolof'], 'directory_visible': True}, qui, 'aal2' if k == 'equipe' else 'aal1', False)
    # Cheikh est un « savant vérifié » : sa demande, puis la décision de l'équipe.
    s.psql(f"insert into public.scholar_applications(user_id,specialties,evidence) values('{ids['cheikh']}','Restauration de documents','Vingt ans d’archives, essai'); insert into public.scholar_reviews(user_id,status,reason) values('{ids['cheikh']}','approved','Essai')")

    def deposer(k, f, sorte):
        n = f'{ids[k]}/{uuid.UUID(int=g.getrandbits(128), version=4)}.{f.suffix[1:]}'
        r = s.repondre('POST', '/storage/v1/object/tawfeex/' + n, [], {'authorization': f'Bearer essai-{ids[k]}-aal1', 'content-type': sorte}, f.read_bytes())
        assert r[0] == 200, r
        return n

    def photo(k, i):
        w, h = Image.open(vues[i]).size
        c = Image.open(vues[i]).convert('RGB').resize((1, 1)).getpixel((0, 0))
        petite = Path(tempfile.mkdtemp()) / 'p.jpg'; im = Image.open(vues[i]).convert('RGB'); im.thumbnail((640, 640)); im.save(petite, quality=78)
        return {'t': 'i', 'p': deposer(k, petite, 'image/jpeg'), 'g': deposer(k, vues[i], 'image/jpeg'), 'w': w, 'h': h, 'c': '#%02x%02x%02x' % c}

    def parole(k, sec):
        return {'t': 'v', 'p': deposer(k, voix(sec), 'audio/webm'), 's': sec, 'o': onde(g)}
    appel = lambda k, action, d: s.rpc('tawfeex', {'p_action': action, 'p_data': d}, ids[k])
    # On n'est pas pressé : les vingt publications par jour d'un membre ne gênent pas ici.
    P, AUTEURS = {}, {}

    def publier(cle, qui, minutes, **d):
        AUTEURS[cle] = qui
        if 'photos' in d: d['m'] = [photo(qui, i) for i in d.pop('photos')]
        if 'sec' in d: d['m'] = [*d.get('m', []), parole(qui, d.pop('sec'))]
        if d['k'] == 'a': d['total'] = d['px']
        r = appel(qui, 'publier', {**d, 'droits': True}); P[cle] = r['id']
        s.psql(f"update turath_private.market_posts set created=now()-interval '{minutes} minutes' where id='{r['id']}'")

    def repondre(cle, k, minutes, x, choisie=False, utiles=(), repliques=(), sec=0, c=''):
        d = {'id': P[cle], 'x': x, **({'c': c} if c else {}), **({'m': [parole(k, sec)]} if sec else {})}
        r = appel(k, 'repondre', d)
        s.psql(f"update turath_private.forum_answers set created=now()-interval '{minutes} minutes' where id='{r['id']}'")
        for u in utiles: appel(u, 'utile', {'id': r['id'], 'oui': True})
        for u, t in repliques: appel(u, 'repliquer', {'id': r['id'], 'x': t})
        if choisie: appel(AUTEURS[cle], 'choisir', {'id': r['id'], 'oui': True})
    publier('humide', 'awa', 190, k='q', t='Comment garder de vieux livres quand il fait très humide ?', x='J’ai une vingtaine de volumes hérités de mon grand-père. Les bords commencent à onduler et une odeur s’installe. Que faire avant la saison des pluies ?', s='Histoire')
    publier('soir', 'moussa', 45, k='p', x='Retour de pêche, hier soir. Le fleuve était calme.', s='Entraide', photos=[0])
    publier('carnet', 'khady', 75, k='p', t='Coudre un cahier soi-même', x='Trois feuilles pliées, une aiguille, du fil ciré. En une heure, tu as un carnet qui s’ouvre bien à plat.', s='Sciences', photos=[12, 11])
    publier('calli', 'ibrahima', 320, k='q', t='Quel papier choisir pour débuter la calligraphie ?', x='Le mien boit l’encre et les bords bavent.', s='Arts et poésie')
    publier('voixq', 'mariama', 28, k='p', t='Une minute sur la patience, quand un projet n’avance pas', s='Développement personnel', sec=21)
    publier('reglure', 'lamine', 500, k='q', t='Où apprendre la reliure à Dakar ?', s='Entraide')
    publier('theme', 'sokhna', 110, k='p', x='Écris une ligne chaque soir. Dans un an, tu auras *un livre*.', s='Développement personnel', f=2)
    publier('court1', 'abdou', 610, k='p', x='Le thé se partage mieux qu’il ne se boit.', s='Entraide', f=11)
    publier('court2', 'fatou', 640, k='p', x='La mer ce matin.', s='Entraide', photos=[5])
    publier('lent', 'cheikh', 900, k='p', x='On croit qu’un vieux registre est muet. Il suffit pourtant de regarder les marges : une date griffonnée, un prix, le nom d’un enfant. Un registre raconte autant par ce qu’on y a ajouté que par ce qu’on y a écrit d’abord. Prenez le temps de les lire.', s='Histoire', f=16)
    publier('pages', 'mariama', 1500, k='q', t='Des pages collées par l’eau : peut-on les séparer sans les déchirer ?', s='Histoire', photos=[11])
    for i, (cle, k, t, x, r, e, px, st, v, im) in enumerate([
        ('chapelet', 'awa', 'Collier de perles en bois, monté main', 'Perles de bois clair, 33 grains, pompon en fil vert. Fait à la commande en trois jours.', 'artisanat', 'neuf', 7500, 6, 'Dakar', [1, 8]),
        ('livre', 'cheikh', 'Registre relié cuir, 300 pages', 'Papier ivoire 90 g, tranches dorées, signet. Jamais servi.', 'livres', 'neuf', 18000, 2, 'Dakar', [2]),
        ('encensoir', 'fatou', 'Brûle-parfum en laiton', 'Hauteur 22 cm. Une petite marque au couvercle, visible sur la photo.', 'artisanat', 'bon', 22500, 1, 'Thiès', [3]),
        ('tunique', 'khady', 'Tunique brodée, taille L', 'Coton épais, broderie or au col. Portée deux fois.', 'tenues', 'comme-neuf', 15000, 1, 'Dakar', [4, 7]),
        ('parfum', 'moussa', 'Eau parfumée au bois, 50 ml', 'Flacon neuf, encore dans sa boîte.', 'parfums', 'neuf', 9000, 12, 'Saint-Louis', [6]),
        ('babouches', 'abdou', 'Babouches brodées, pointure 42', 'Cuir souple, semelle cousue.', 'tenues', 'neuf', 12500, 3, 'Touba', [9]),
        ('tableau', 'ibrahima', 'Grande lettre calligraphiée, encadrée', 'Encre sur papier, cadre doré 40 × 40 cm.', 'calligraphie', 'neuf', 35000, 1, 'Dakar', [10]),
        ('tissus', 'khady', 'Lot de cinq coupons de tissu', 'Trois mètres chacun. Bleu, or, violet, blanc et vert.', 'tenues', 'neuf', 25000, 4, 'Dakar', [11]),
        ('cours', 'mariama', 'Cours de couture pour débuter, à domicile', 'Deux heures par semaine. Je viens avec le matériel.', 'cours', '', 5000, 10, 'Dakar', None),
        ('don', 'sokhna', 'Je donne une étagère et des classeurs', 'À venir chercher ce week-end.', 'divers', 'bon', 0, 1, 'Rufisque', None)]):
        publier(cle, k, 60 + i * 140, k='a', t=t, x=x, r=r, **({'e': e} if e else {}), px=px, st=st, v=v, **({'photos': im} if im else {}), **({'dn': True} if not px else {}))
    repondre('humide', 'cheikh', 150, 'Commence par les sortir des étagères contre les murs. Pose-les debout, un peu écartés, dans la pièce la plus aérée. Glisse un buvard toutes les vingt pages et change-le chaque jour pendant une semaine. Ne les mets jamais au soleil : le papier casse.',
             choisie=True, utiles=['moussa', 'khady', 'ibrahima', 'fatou', 'awa'], repliques=[('awa', 'Merci, j’ai commencé hier soir. L’odeur part déjà.'), ('fatou', 'Même méthode ici, cela marche.')], c='Guide de conservation, fiche 12')
    repondre('humide', 'fatou', 120, 'Un petit sachet de riz sec au fond de l’armoire aide aussi, à changer tous les mois.', utiles=['awa', 'lamine'])
    repondre('humide', 'moussa', 60, '', sec=14)
    repondre('calli', 'awa', 200, 'Essaie un papier couché mat, 120 g ou plus. L’encre reste en surface et la plume glisse.', utiles=['ibrahima', 'khady'])
    repondre('voixq', 'lamine', 12, 'Ça tombe bien aujourd’hui. Merci.')
    repondre('soir', 'awa', 20, 'Quelle lumière !')
    repondre('carnet', 'sokhna', 40, 'Quelle longueur de fil pour trois feuilles ?', repliques=[('khady', 'Quatre fois la hauteur du dos, à peu près.')])
    for cle, qui in dict(soir=['awa', 'khady', 'ibrahima', 'mariama', 'fatou', 'cheikh'], carnet=['awa', 'moussa', 'sokhna'], humide=['moussa', 'khady', 'lamine'], theme=['awa', 'moussa', 'khady', 'cheikh', 'lamine'], voixq=['awa', 'lamine', 'fatou'],
                         tunique=['awa', 'mariama'], livre=['awa', 'ibrahima', 'moussa'], court1=['moussa'], lent=['awa', 'moussa', 'khady']).items():
        for u in qui: appel(u, 'aimer', {'id': P[cle], 'oui': True})
    for a, b in [('awa', 'cheikh'), ('awa', 'khady'), ('moussa', 'awa'), ('khady', 'awa'), ('fatou', 'cheikh'), ('lamine', 'awa'), ('ibrahima', 'awa')]: appel(a, 'suivre', {'id': ids[b], 'oui': True})
    for cle in ('carnet', 'livre'): appel('awa', 'garder', {'id': P[cle], 'oui': True})
    return ids, P
