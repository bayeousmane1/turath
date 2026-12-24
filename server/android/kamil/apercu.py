"""Dessine docs/k/apercu.jpg, l'image que WhatsApp montre avec le lien d'un Kamil.
Le sujet tient dans le carré central : certaines conversations n'affichent que lui."""
from pathlib import Path
import base64
import subprocess

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / 'docs' / 'k'
DESSIN = """
const KV=require('./vues.js'),c=600,y=196,t=(h,s,o,x)=>`<text x="${c}" y="${h}" text-anchor="middle" font-size="${s}" ${o}>${x}</text>`;
const livre='font-family="Georgia,\\'Liberation Serif\\',serif" font-weight="700"',sans='font-family="Inter,Roboto,\\'Liberation Sans\\',sans-serif"';
const coin=(x,y,a,b)=>`<g transform="translate(${x} ${y}) scale(${a*1.9} ${b*1.9})" fill="none" stroke="#dcb05a" stroke-width="1.2"><path d="M3 57V22C3 10 10 3 22 3H57M9 48V24C9 14 14 9 24 9H48M9 24C20 24 24 20 24 9"/></g>`;
let fond='';for(let i=0;i<13;i++)for(let j=0;j<7;j++)fond+=`<path d="${KV.khatam(50,0)}" transform="translate(${i*100} ${j*100+15})"/>`;
console.log(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><radialGradient id="f" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#17805f"/><stop offset=".55" stop-color="#0b4a3b"/><stop offset="1" stop-color="#052a21"/></radialGradient>
<linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdeec2"/><stop offset="1" stop-color="#dcae55"/></linearGradient></defs><rect width="1200" height="630" fill="url(#f)"/>
<g fill="none" stroke="#dcb05a" stroke-opacity=".12">${fond}</g><rect x="18" y="18" width="1164" height="594" rx="30" fill="none" stroke="#dcb05a" stroke-width="3"/>
${coin(34,34,1,1)}${coin(1166,34,-1,1)}${coin(34,596,1,-1)}${coin(1166,596,-1,-1)}
<g transform="translate(0 ${y-c})" fill="none" stroke="#e9c777"><path d="${KV.etoile(16,7,148,c)}" stroke-width="1.2" opacity=".6"/><path d="${KV.etoile(16,5,148,c)}" stroke-width="1.8"/><path d="${KV.khatam(92,c)}" fill="#052a21" stroke-width="4"/><path d="${KV.khatam(78,c)}" stroke-width="1.6"/></g>
${t(y+13,66,'font-family="C" fill="url(#o)"','ختم')}
${t(432,92,livre+' fill="#fdf4dc"','Khatm Kamil')}${t(492,37,sans+' fill="#f3d694" font-weight="600"','Prenez une part du Coran')}
<rect x="${c-215}" y="522" width="430" height="50" rx="25" fill="#ffffff14" stroke="#dcb05a"/>${t(556,25,sans+' fill="#fdf4dc"','Sans application, sans compte')}</svg>`)
"""


def main():
    svg = subprocess.run(['node', '-e', DESSIN], cwd=HERE, capture_output=True, text=True, check=True).stdout
    police = base64.b64encode((SITE / 'coran.woff2').read_bytes()).decode()
    with sync_playwright() as pw:
        page = pw.chromium.launch().new_page(viewport={'width': 1200, 'height': 630})
        page.set_content(f'<style>@font-face{{font-family:C;src:url(data:font/woff2;base64,{police})}}body{{margin:0}}svg{{display:block}}</style>{svg}')
        page.evaluate("document.fonts.load('66px C','ختم')")
        page.screenshot(path=SITE / 'apercu.jpg', type='jpeg', quality=82)
    taille = (SITE / 'apercu.jpg').stat().st_size
    assert taille < 150000, taille
    print('Aperçu WhatsApp :', taille // 1000, 'ko')


if __name__ == '__main__':
    main()
