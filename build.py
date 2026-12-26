"""Builds dist/wohnung-3d.js, dist/vorschau.html and dist/wohnung-3d-paket.zip from src/ and paket/. Python 3 standard library only."""
import base64,json,os,zipfile
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('dist',exist_ok=True)
r=lambda f:open('src/'+f,encoding='utf8').read()
b=lambda f:base64.b64encode(open('src/'+f,'rb').read()).decode()
card=r('card.js').replace('__REG__',b('regular.woff')).replace('__BOLD__',b('bold.woff')).replace('__CSS__',r('card.css').replace('\\','\\\\').replace('`','\\`'))
js='/* Wohnung 3D – Lovelace-Karte. Schrift: TeX Gyre Adventor (GUST Font License). */\n(()=>{\n"use strict";\n'+r('plan.js')+r('engine.js')+card.replace('class Wohnung3dCard',r('extras.js')+r('daylight.js')+r('corner.js')+r('kiosk.js')+r('night.js')+'\nclass Wohnung3dCard',1)
with open('dist/wohnung-3d.js','w',encoding='utf8',newline='\n') as f: f.write(js+'\n})();\n')
raw=[]
for l in r('entities.txt').splitlines():
    if not l.strip(): continue
    area,entity,name=l.split(' | ',2)
    raw.append([entity,name if name==area else area+' '+name])
print(len(raw),'entities')
with open('dist/vorschau.html','w',encoding='utf8',newline='\n') as f:
    f.write('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wohnung 3D preview</title><style>body{margin:0;background:#0b1727}</style><body><script>'+js+r('mock.js').replace('__RAW__',json.dumps(raw,ensure_ascii=False))+'\n})();</script></body></html>')
with zipfile.ZipFile('dist/wohnung-3d-paket.zip','w',zipfile.ZIP_DEFLATED) as z:
    z.write('dist/wohnung-3d.js','config/www/wohnung-3d/wohnung-3d.js')
    z.write('paket/config/themes/wohnung-nacht.yaml','config/themes/wohnung-nacht.yaml')
    z.write('paket/dashboard.yaml','dashboard.yaml')
    z.write('paket/README.md','README.md')
    z.write('paket/tablet-night.yaml','tablet-night.yaml')
    z.write('paket/check-connections.txt','check-connections.txt')
