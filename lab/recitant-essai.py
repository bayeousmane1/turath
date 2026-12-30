"""Ce que Google Drive montre d'un dossier partagé, vu d'une machine de GitHub : la page que lit server/android/recitations/machine.py. Un dossier public de démonstration, et rien n'est gardé.
    python lab/recitant-essai.py <numéro du dossier>"""
import sys
import urllib.request

u = 'https://drive.google.com/embeddedfolderview?id=' + sys.argv[1]
with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    page = r.read().decode(errors='replace')
print(len(page))
i = page.find('<body')
for k in range(i, min(len(page), i + 9000), 900):
    print('@@', page[k:k + 900].replace('\n', '⏎'))
