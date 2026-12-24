"""Un bruit bref ne consomme plus de numéro de fenêtre : la numérotation reste sans trou."""
from pathlib import Path

p = Path('AudioWindow.java')
s = p.read_text()
avant = 'clearWindow();id++;return c;'
assert s.count(avant) == 2
p.write_text(s.replace(avant, 'clearWindow();if(c!=null)id++;return c;'))
