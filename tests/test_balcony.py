from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain'
# name, area of module, device model, state
C=[('Balkon','balkon','Smart Outdoor Module','2.7'),('Balkon',None,'Smart Outdoor Module','2.7'),('Balcony',None,'Smart Outdoor Module','2.7'),('Aussenmodul',None,'Smart Outdoor Module','2.7'),
('Netatmo Modul 1',None,'Smart Outdoor Module','2.7'),('Terrasse','wohnzimmer','Smart Outdoor Module','2.7'),('Balcony','balcony','Smart Outdoor Module','2.7'),('Balkon','balkon','Smart Outdoor Module','unavailable'),('Bedroom 2',None,'Smart Indoor Module','20.5')]
JS="""([n,a,m,st])=>{const h=__card.hass,s={...h.states},E={...h.entities};for(const k in s)if(/netatmo_(balkon|wohnzimmer)/.test(k)){delete s[k];delete E[k]}
const e='sensor.modx_temperature';s[e]={entity_id:e,state:st,attributes:{device_class:'temperature',friendly_name:n+' Temperature'}};E[e]={platform:'netatmo',device_id:'d1'};
E['light.balkon_balkon']={area_id:'balkon'};E['light.wohnzimmer_wohnzimmer']={area_id:'wohnzimmer'};
__card.hass={...h,states:s,entities:E,devices:{d1:{name:n,area_id:a,model:m}},areas:{...h.areas,balcony:{area_id:'balcony',name:'Balcony'}}};
return [__card.labels.balkon.querySelector('.cl').innerText||'-',__card.labels.wohnzimmer.querySelector('.cl').innerText||'-']}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for c in C:
        pg=b.new_page();pg.goto(URL);pg.wait_for_timeout(1500);r=pg.evaluate(JS,list(c));print(f'{str(c):75} balkon={r[0]:8} wohnzimmer={r[1]}');pg.close()
    b.close()
