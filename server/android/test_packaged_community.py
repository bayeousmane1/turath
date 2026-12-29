"""Tout Tawfeex, avec les fichiers exacts du paquet Android et eux seuls. Le serveur est la base d'essai (TAWFEEX_PG) : aucun compte réel, rien ne sort de la machine.

    TAWFEEX_PG=postgres://… python3 server/android/test_packaged_community.py <…/assets/community> <captures>
"""
from pathlib import Path
import re, shutil, subprocess, sys, tempfile

paquet, captures, ici = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d:
    # Seulement ce que l'activité accepte de servir : un fichier absent de sa liste manque aussi ici.
    for nom in re.findall(r'"/assets/community/([a-z.-]+)"', (ici / 'CommunityActivity.java').read_text(encoding='utf-8')):
        shutil.copyfile(paquet / nom, Path(d) / nom)
    shutil.copytree(paquet / 'exemples', Path(d) / 'exemples')
    sys.exit(subprocess.run([sys.executable, ici.parent / 'client/essai/parcours.py', captures, '--paquet', d]).returncode)
