from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain';OUT=str(ROOT/'tests/out')+'/day_'
T=[('dec_noon',11,23,12,30,'sunny'),('dec_sunset',11,23,16,5,'sunny'),('jun_morning',5,21,8,30,'sunny'),('jun_noon',5,21,13,30,'partlycloudy'),('dec_rain',11,23,13,0,'rainy'),('night',11,23,23,30,'clear-night')]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Zurich');pg=c.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:err.append(m.text) if m.type in('error','warning') else 0)
    pg.goto(URL);pg.wait_for_timeout(3000)
    for n,m,d,h,mi,w in T:
        print(n,pg.evaluate(f"(()=>{{const h=__card.hass;__card.hass={{...h,states:{{...h.states,'weather.home':{{...h.states['weather.home'],state:'{w}'}}}}}};__card.sim=new Date(2026,{m},{d},{h},{mi});__card.clock();return JSON.stringify(__card.sun)}})()"));pg.wait_for_timeout(900);pg.screenshot(path=OUT+n+'.png')
    pg.evaluate("(()=>{__card.sim=new Date(2026,11,23,12,30);__card.clock();const h=__card.hass;__card.hass={...h,states:{...h.states,'weather.home':{...h.states['weather.home'],state:'sunny'}}};__card.allOff()})()");pg.wait_for_timeout(300);pg.evaluate("__card.clock()");pg.wait_for_timeout(2500);pg.screenshot(path=OUT+'off.png')
    m=c.new_page();m.set_viewport_size({'width':390,'height':844});m.goto(URL);m.wait_for_timeout(2500);m.evaluate("__card.sim=new Date(2026,11,23,12,30);__card.clock()");m.wait_for_timeout(900);m.screenshot(path=OUT+'phone.png')
    q=c.new_page();q.goto(URL.replace('#plain',''));q.wait_for_timeout(2500);q.locator('body > div input').fill('930');q.locator('body > div select').nth(1).select_option('sunny');q.wait_for_timeout(1200);q.screenshot(path=OUT+'demo.png');print('demo',q.locator('time').inner_text())
    print(err);b.close()
