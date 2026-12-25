"""Un enregistrement Opus rangé dans un fichier WebM dont les morceaux commencent exactement où l'on veut : au début de chaque vers.
Le son n'est encodé qu'une fois. Couper, c'est seulement choisir après quelle trame de 20 ms commence le morceau suivant :
chaque morceau est une suite d'octets du fichier, lisible seule après la tête, et tous se rejoignent sans trou.

  tete      EBML, Info et Tracks : ce qu'un lecteur doit recevoir en premier, une seule fois (environ 200 octets)
  morceau   une ou plusieurs grappes (« clusters ») ; les huit premiers octets, puis E7 84 et l'heure de la grappe sur quatre octets
  index     « Cues », à la fin : le fichier entier reste un WebM ordinaire, que tout lecteur sait parcourir

Aucune dépendance."""
import struct

TRAME = 20            # millisecondes par paquet Opus
GRAPPE = 30_000       # l'heure d'un bloc tient sur seize bits dans sa grappe : jamais plus de 32,7 secondes
EBML, SEGMENT, SEEKHEAD, INFO, TRACKS, CLUSTER, CUES = 0x1A45DFA3, 0x18538067, 0x114D9B74, 0x1549A966, 0x1654AE6B, 0x1F43B675, 0x1C53BB6B


def _id(n):
    return n.to_bytes((n.bit_length() + 7) // 8, 'big')


def _taille(n, octets=0):
    """Longueur EBML, au plus court ou sur un nombre d'octets fixé."""
    k = octets or next(k for k in range(1, 9) if n < (1 << 7 * k) - 1)
    assert n < (1 << 7 * k) - 1
    return (n | 1 << 7 * k).to_bytes(k, 'big')


def element(n, corps, octets=0):
    return _id(n) + _taille(len(corps), octets) + corps


def _entier(n, valeur, octets=0):
    return element(n, valeur.to_bytes(octets or max(1, (valeur.bit_length() + 7) // 8), 'big'))


# ---- Lire le flux Opus que rend ffmpeg (dans Ogg) ----

def paquets_ogg(b):
    """Les paquets d'un flux Ogg : (tête OpusHead, [paquets Opus])."""
    flux, reste, p = [], b'', 0
    while p < len(b):
        assert b[p:p + 4] == b'OggS', 'flux Ogg abîmé'
        n = b[p + 26]
        tailles = b[p + 27:p + 27 + n]
        q = p + 27 + n
        for t in tailles:
            reste += b[q:q + t]
            q += t
            if t < 255:
                flux.append(reste)
                reste = b''
        p = q
    assert not reste and len(flux) > 2 and flux[0][:8] == b'OpusHead' and flux[1][:8] == b'OpusTags', 'ce n’est pas un flux Opus'
    assert flux[0][9] == 1, 'le son doit être en mono'
    return flux[0], flux[2:]


def duree_paquet(p):
    """La durée d'un paquet Opus en millisecondes, lue dans son premier octet (RFC 6716, 3.1)."""
    c, code = p[0] >> 3, p[0] & 3
    trame = (10, 20, 40, 60)[c & 3] if c < 12 else (10, 20)[c & 1] if c < 16 else (2.5, 5, 10, 20)[c & 3]
    return trame * (1 if code == 0 else 2 if code < 3 else p[1] & 63)


# ---- Écrire ----

def _tete(opus, duree, index=0, total=0):
    """L'en-tête du fichier. index : place des Cues, comptée depuis le début du segment ; total : longueur du segment."""
    retard = struct.unpack('<H', opus[10:12])[0]
    info = element(INFO, _entier(0x2AD7B1, 1_000_000) + element(0x4489, struct.pack('>d', duree)) + element(0x4D80, b'TURATH') + element(0x5741, b'TURATH'))
    son = element(0xE1, element(0xB5, struct.pack('>f', 48000)) + _entier(0x9F, 1))
    piste = element(TRACKS, element(0xAE, _entier(0xD7, 1) + _entier(0x73C5, 1) + _entier(0x9C, 0) + _entier(0x83, 2) + element(0x86, b'A_OPUS')
                                    + element(0x63A2, opus) + _entier(0x56AA, retard * 1_000_000_000 // 48000) + _entier(0x56BB, 80_000_000) + son))
    ou = lambda n, place: element(0x4DBB, element(0x53AB, _id(n)) + _entier(0x53AC, place, 4))
    long = len(element(SEEKHEAD, ou(INFO, 0) + ou(TRACKS, 0) + ou(CUES, 0)))
    tete = element(SEEKHEAD, ou(INFO, long) + ou(TRACKS, long + len(info)) + ou(CUES, index)) + info + piste
    ebml = element(EBML, _entier(0x4286, 1) + _entier(0x42F7, 1) + _entier(0x42F2, 4) + _entier(0x42F3, 8) + element(0x4282, b'webm') + _entier(0x4287, 4) + _entier(0x4285, 2))
    return ebml + _id(SEGMENT) + _taille(total, 8) + tete, len(tete)


def _grappe(heure, blocs):
    corps = b'\xe7\x84' + heure.to_bytes(4, 'big')
    for i, p in enumerate(blocs):
        corps += element(0xA3, b'\x81' + (i * TRAME).to_bytes(2, 'big') + b'\x80' + p)
    return element(CLUSTER, corps, 4)


def assembler(opus, paquets, debuts):
    """debuts : l'heure de chaque morceau en millisecondes, le premier à 0, tous multiples de 20.
    Rend (tête, [octets de chaque morceau], index) ; le fichier est leur suite exacte."""
    assert debuts and debuts[0] == 0 and all(a < b for a, b in zip(debuts, debuts[1:])) and not any(d % TRAME for d in debuts), 'coupes'
    assert debuts[-1] < len(paquets) * TRAME and all(duree_paquet(p) == TRAME for p in paquets), 'trames'
    morceaux, reperes, place = [], [], 0
    for a, b in zip(debuts, [*debuts[1:], len(paquets) * TRAME]):
        m = b''
        for g in range(a, b, GRAPPE):
            reperes.append((g, place + len(m)))
            m += _grappe(g, paquets[g // TRAME:min(b, g + GRAPPE) // TRAME])
        morceaux.append(m)
        place += len(m)
    duree = float(len(paquets) * TRAME)
    avant = _tete(opus, duree)[1]
    index = element(CUES, b''.join(element(0xBB, _entier(0xB3, h, 4) + element(0xB7, _entier(0xF7, 1) + _entier(0xF1, avant + p, 5))) for h, p in reperes))
    return _tete(opus, duree, avant + place, avant + place + len(index))[0], morceaux, index


# ---- Relire un fichier fait ici : recouper sans réencoder ----

def _lire_taille(b, p):
    k = next(i for i in range(8) if b[p] & 0x80 >> i) + 1
    return int.from_bytes(b[p:p + k], 'big') & (1 << 7 * k) - 1, p + k


def relire(b):
    """(OpusHead, paquets) d'un fichier fait par assembler : de quoi déplacer un repère sans toucher au son."""
    opus, paquets = b[b.index(b'OpusHead'):][:19], []
    p = b.index(_id(CLUSTER))
    while b[p:p + 4] == _id(CLUSTER):
        n, q = _lire_taille(b, p + 4)
        fin = q + n
        assert b[q:q + 2] == b'\xe7\x84' and int.from_bytes(b[q + 2:q + 6], 'big') == len(paquets) * TRAME, 'grappe déplacée'
        q += 6
        while q < fin:
            assert b[q] == 0xA3
            n, q = _lire_taille(b, q + 1)
            paquets.append(b[q + 4:q + n])
            q += n
        p = fin
    return opus, paquets
