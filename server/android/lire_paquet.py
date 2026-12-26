"""Lire un paquet Android fini avec Python seul : son manifeste (binaire dans un APK, protobuf dans un AAB), ses fichiers de code et ses bibliothèques natives.
check_package.py s'en sert pour ses contrôles : rien à installer, rien à télécharger."""
import struct


def nombre(d,p):
    """Un entier de longueur variable, codé de la même façon dans le protobuf et dans le code : sa valeur et la place d'après."""
    v=s=0
    while True:
        o=d[p];p+=1;v|=(o&127)<<s;s+=7
        if o<128: return v,p


def message(d):
    """Les champs d'un message protobuf : (numéro, valeur)."""
    p=0
    while p<len(d):
        cle,p=nombre(d,p)
        if cle&7==0: v,p=nombre(d,p)
        else:
            t,p=nombre(d,p) if cle&7==2 else ({1:8,5:4}[cle&7],p)
            v=d[p:p+t];p+=t
        yield cle>>3,v


def manifeste_aab(d):
    """Les balises du manifeste d'un bundle, dans l'ordre : (nom, {attribut: valeur en texte})."""
    balises=[]
    def noeud(x):
        for n,element in message(x):
            if n!=1: continue
            nom,attributs,enfants='',{},[]
            for k,v in message(element):
                if k==3: nom=v.decode()
                elif k==4: a=dict(message(v));attributs[a[2].decode()]=a.get(3,b'').decode()
                elif k==5: enfants.append(v)
            balises.append((nom,attributs))
            for enfant in enfants: noeud(enfant)
    noeud(d)
    return balises


def mots(d,p):
    """La réserve de textes d'un fichier de ressources compilé."""
    combien,_,droits,debut=struct.unpack_from('<4I',d,p+8)
    textes=[]
    for ecart in struct.unpack_from(f'<{combien}I',d,p+28):
        q=p+debut+ecart
        if droits&256:  # UTF-8 : la longueur en caractères, puis en octets, sur un ou deux octets chacune
            q+=2 if d[q]&128 else 1
            n=d[q];q+=1
            if n&128: n=(n&127)<<8|d[q];q+=1
            textes.append(d[q:q+n].decode('utf-8','replace'))
        else:
            n=struct.unpack_from('<H',d,q)[0];q+=2
            if n&0x8000: n=(n&0x7fff)<<16|struct.unpack_from('<H',d,q)[0];q+=2
            textes.append(d[q:q+2*n].decode('utf-16-le','replace'))
    return textes


def manifeste_apk(d):
    """Les balises du manifeste d'un APK, dans l'ordre : (nom, {attribut: valeur en texte})."""
    balises,textes=[],[]
    p=struct.unpack_from('<H',d,2)[0]
    while p<len(d):
        sorte,_,taille=struct.unpack_from('<HHI',d,p)
        if sorte==1: textes=mots(d,p)
        elif sorte==0x102:  # une balise s'ouvre
            nom,debut,pas,combien=struct.unpack_from('<I3H',d,p+20)
            attributs={}
            for q in range(p+16+debut,p+16+debut+pas*combien,pas):
                _,cle,_,_,_,type_,valeur=struct.unpack_from('<3IHBBI',d,q)
                attributs[textes[cle]]=textes[valeur] if type_==3 else str(bool(valeur)).lower() if type_==18 else str(valeur)
            balises.append((textes[nom],attributs))
        p+=taille
    return balises


def code(d):
    """Les classes d'un fichier de code (dex) et, pour chacune, ses méthodes natives."""
    assert d[:4]==b'dex\n'
    _,textes,_,types,_,_,_,_,_,methodes,combien,debut=struct.unpack_from('<12I',d,56)
    u=lambda p: struct.unpack_from('<I',d,p)[0]
    def mot(i):
        p=nombre(d,u(textes+4*i))[1]
        return d[p:d.index(0,p)].decode('utf-8','replace')
    classes={}
    for c in range(debut,debut+32*combien,32):
        natives=classes[mot(u(types+4*u(c)))[1:-1].replace('/','.')]=[]
        p=u(c+24)
        if not p: continue
        tailles=[]
        for _ in range(4): n,p=nombre(d,p);tailles.append(n)
        for _ in range(2*sum(tailles[:2])): _,p=nombre(d,p)  # les champs
        for taille in tailles[2:]:
            m=0
            for _ in range(taille):
                ecart,p=nombre(d,p);droits,p=nombre(d,p);_,p=nombre(d,p);m+=ecart
                if droits&0x100: natives.append(mot(u(methodes+8*m+4)))
    return classes


def jni(classe,methode):
    """Le nom sous lequel la bibliothèque native doit offrir une méthode."""
    return 'Java_'+'_'.join(x.replace('_','_1').replace('$','_00024') for x in (*classe.split('.'),methode))


def segments(d):
    """Les segments d'une bibliothèque native 64 bits : (sorte, place dans le fichier, adresse, taille dans le fichier, alignement)."""
    assert d.startswith(b'\x7fELF\x02\x01')
    debut=struct.unpack_from('<Q',d,32)[0]
    pas,combien=struct.unpack_from('<HH',d,54)
    for p in range(debut,debut+combien*pas,pas):
        sorte,_,place,adresse,_,taille,_,alignement=struct.unpack_from('<IIQQQQQQ',d,p)
        yield sorte,place,adresse,taille,alignement


def besoins(d):
    """Les autres bibliothèques dont celle-ci a besoin pour se charger."""
    tous=list(segments(d))
    place,taille=next((p,t) for sorte,p,_,t,_ in tous if sorte==2)
    entrees=[struct.unpack_from('<QQ',d,p) for p in range(place,place+taille,16)]
    adresse=next(v for k,v in entrees if k==5)
    textes=next(p+adresse-a for sorte,p,a,t,_ in tous if sorte==1 and a<=adresse<a+t)
    return {d[textes+v:d.index(0,textes+v)].decode() for k,v in entrees if k==1}
