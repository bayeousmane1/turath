"""Find words inside a commentary: python3 cherche.py razi 1:7 'المغضوب عليهم' [context] [maximum]"""
import sys
from lire import surah
from pack import MARKS
import re
key,ref,word,*rest=sys.argv[1:]
size=int(rest[0]) if rest else 300;limit=int(rest[1]) if len(rest)>1 else 2
s,a=map(int,ref.split(':'))
for x,y,t in surah(key,s):
    if x<=a<=y:
        t=MARKS.sub('',t).replace('\n',' / ')
        for m in list(re.finditer(re.escape(word),t))[:limit]: print(f'[{key} {ref}] …{t[max(0,m.start()-60):m.start()+size]}…')
