"""« Supprimer mon compte », en une page à part, faite des fichiers de Tawfeex. Elle est construite ici, jamais envoyée.

    python3 server/android/prepare_account_page.py <dossier neuf>
"""
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'client'))
from assembler import assembler,poser

destination=Path(sys.argv[1])
assert not destination.exists(),f'{destination} existe déjà'
fichiers=assembler(courriel=True,compte=True,titre='TURÂTH · Suppression du compte')
assert 'https://fsktclgccjayztlmorwy.supabase.co' in fichiers['community-config.mjs']
poser(destination,fichiers)
print(f'PASS page de compte autonome : {len(fichiers)} fichiers, un seul serveur, clé publique seulement')
