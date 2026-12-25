"""Fabrique le jeu d'essai : deux textes sans rapport avec la religion, écrits pour l'occasion, et des sons de synthèse, sans voix humaine.
Tout y est marqué « exemple ». Il sert aux contrôles, et à essayer un appareil avant la première vraie qaṣîda.

    python3 exemple.py exemple            (dans ce dossier ; il faut ffmpeg et numpy)"""
import io
import sys
import wave
from pathlib import Path

import essai
import preparer

JARDIN = [
    ('الشَّمْسُ تُشْرِقُ فِي الصَّبَاحِ', 'وَالنُّورُ يَمْلَأُ الْبُسْتَانَ', 'Ach-chamsu tuchriqu fi ṣ-ṣabâḥ, wa n-nûru yamla’u l-bustân', 'Le soleil se lève au matin, et la lumière remplit le jardin.'),
    ('وَالطَّيْرُ يَشْدُو فَوْقَ الْغُصُونِ', 'وَالْمَاءُ يَجْرِي فِي الْجَدْوَلِ', 'Wa ṭ-ṭayru yachdû fawqa l-ghuṣûn, wa l-mâ’u yajrî fi l-jadwal', 'L’oiseau chante sur les branches, et l’eau court dans le ruisseau.'),
    ('وَالرِّيحُ تَمْشِي بَيْنَ الزُّهُورِ', 'وَالنَّحْلُ يَجْمَعُ الرَّحِيقَ', 'Wa r-rîḥu tamchî bayna z-zuhûr, wa n-naḥlu yajma‘u r-raḥîq', 'Le vent marche entre les fleurs, et les abeilles récoltent le nectar.'),
    ('وَالْقِطُّ يَنَامُ عَلَى الْحَصِيرِ', 'وَالْبَابُ مَفْتُوحٌ لِلنَّسِيمِ', 'Wa l-qiṭṭu yanâmu ‘ala l-ḥaṣîr, wa l-bâbu maftûḥun li n-nasîm', 'Le chat dort sur la natte, et la porte est ouverte à la brise.'),
    ('وَالطِّفْلُ يَرْسُمُ بَيْتًا صَغِيرًا', 'وَشَجَرَةً خَضْرَاءَ كَبِيرَةً', 'Wa ṭ-ṭiflu yarsumu baytan ṣaghîrâ, wa chajaratan khaḍrâ’a kabîrah', 'L’enfant dessine une petite maison, et un grand arbre vert.'),
    ('وَالسَّحَابُ يَعْبُرُ السَّمَاءَ', 'وَالْجَبَلُ يَلْبَسُ الظِّلَّ', 'Wa s-saḥâbu ya‘buru s-samâ’, wa l-jabalu yalbasu ẓ-ẓill', 'Les nuages traversent le ciel, et la montagne se couvre d’ombre.'),
    ('وَالْمَطَرُ يَنْزِلُ فِي الْمَسَاءِ', 'وَالْأَرْضُ تَشْرَبُ فِي هُدُوءٍ', 'Wa l-maṭaru yanzilu fi l-masâ’, wa l-arḍu tachrabu fî hudû’', 'La pluie tombe le soir, et la terre boit en silence.'),
    ('وَالْقَمَرُ يَطْلُعُ فَوْقَ التَّلِّ', 'وَالنَّاسُ يَعُودُونَ إِلَى الْبُيُوتِ', 'Wa l-qamaru yaṭlu‘u fawqa t-tall, wa n-nâsu ya‘ûdûna ila l-buyût', 'La lune se lève sur la colline, et les gens rentrent chez eux.'),
]
BARQUE = [
    ('الْقَارِبُ الصَّغِيرُ يَخْرُجُ لِلصَّيْدِ', 'وَالْمَوْجُ هَادِئٌ كَالْمِرْآةِ', 'Al-qâribu ṣ-ṣaghîru yakhruju li ṣ-ṣayd, wa l-mawju hâdi’un ka l-mir’âh', 'La petite barque sort pour la pêche, et la vague est calme comme un miroir.'),
    ('وَالنَّوْرَسُ يَتْبَعُ الشِّرَاعَ', 'وَالصَّيَّادُ يَرْمِي الشَّبَكَةَ', 'Wa n-nawrasu yatba‘u ch-chirâ‘, wa ṣ-ṣayyâdu yarmi ch-chabakah', 'La mouette suit la voile, et le pêcheur jette le filet.'),
    ('وَالسَّمَكُ يَلْمَعُ كَالْفِضَّةِ', 'وَالْيَدُ تَفْرَحُ بِالثِّقَلِ', 'Wa s-samaku yalma‘u ka l-fiḍḍah, wa l-yadu tafraḥu bi th-thiqal', 'Le poisson brille comme l’argent, et la main se réjouit du poids.'),
    ('وَالْقَارِبُ يَعُودُ عِنْدَ الْغُرُوبِ', 'وَالْأَوْلَادُ يَرْكُضُونَ عَلَى الرَّمْلِ', 'Wa l-qâribu ya‘ûdu ‘inda l-ghurûb, wa l-awlâdu yarkuḍûna ‘ala r-raml', 'La barque revient au couchant, et les enfants courent sur le sable.'),
]
TEXTES = [
    ('exemple-jardin', 'Jeu d’essai', 'Le jardin au matin', 'الْبُسْتَانُ فِي الصَّبَاحِ', JARDIN, [[0, 'Le jour'], [5, 'Le soir']], [
        ('groupe-1', 'Groupe d’essai 1', 'kurel', dict(graine=41, tonique=165, refrain=4, intro=1.6)),
        ('groupe-2', 'Groupe d’essai 2', 'kurel', dict(graine=42, tonique=185, reprises=1)),
        ('groupe-3', 'Groupe d’essai 3', 'kurel', dict(graine=43, tonique=150, pauses=(.02, .1))),
        ('voix-a', 'Voix d’essai A', 'rajass', dict(graine=44, tonique=196)),
        ('voix-b', 'Voix d’essai B', 'rajass', dict(graine=45, tonique=175, liberte=.1))]),
    ('exemple-barque', 'Second jeu d’essai', 'La barque du pêcheur', 'قَارِبُ الصَّيَّادِ', BARQUE, [], [
        ('voix-c', 'Voix d’essai C', 'rajass', dict(graine=46, tonique=190))]),
]


def wav(y):
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setparams((1, 2, essai.F, 0, 'NONE', ''))
        w.writeframes((y * 32000).astype('<i2').tobytes())
    return b.getvalue()


def main(dossier, debit=12):
    for i, (cle, maitre, titre, arabe, vers, parties, voix) in enumerate(TEXTES):
        pistes, sons = [], {}
        for v, nom, style, r in voix:
            y, reperes = essai.chant(vers=len(vers), style=style, pas=.105, bruit=.0005, echo=.12, **r)
            sons[v] = wav(y)
            pistes.append(dict(id=v, nom=nom, duree=len(y) // 16, type='audio/wav', octets=len(sons[v]), sha256=preparer.empreinte(sons[v]), reperes=reperes))
        f = dict(schema='turath-oeuvre-1', id=cle, maitre=maitre, titre=titre, arabe=arabe, genre='poeme', statut='a-relire', parties=parties, vers=[[*v, ''] for v in vers],
                 source=dict(texte='Texte d’essai écrit pour TURÂTH, sans valeur religieuse ni littéraire.', traduction='Traduction et phonétique écrites avec le texte d’essai.'), pistes=pistes)
        p = dict(id=cle, maitre=maitre, une=not i, voix=[dict(de=v, id=v, nom=nom, style=style, source='Son de synthèse, sans voix humaine.', accord='Fabriqué pour les essais de l’application.') for v, nom, style, _ in voix])
        print(titre)
        preparer.ajouter(Path(dossier), f, sons, p, debit, exemple=True, du='2026-01-01')


if __name__ == '__main__':
    main(sys.argv[1])
