from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':800});err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    pg.goto(URL);pg.wait_for_timeout(2500)
    print('night?',pg.evaluate("[['22:59',22,59],['23:00',23,0],['03:00',3,0],['06:59',6,59],['07:00',7,0],['12:00',12,0]].map(([n,h,m])=>{__card.sim=new Date(2026,11,24,h,m);return n+' '+__card.isNight})"))
    print('forms',pg.evaluate("(()=>{const o=[];__card.sim=new Date(2026,11,24,1,30);for(const n of [{from:1380,to:420},{from:'00:00',to:'06:00'},{from:'02:00',to:'06:00'},false]){__card.cfg.night=n;o.push(__card.isNight)}delete __card.cfg.night;return o})()"))
    D="()=>getComputedStyle(__card.q('.dim')).opacity+' idle='+__card.q('.stage').classList.contains('idle')"
    go=lambda h:pg.evaluate(f"__card.sim=new Date(2026,11,24,{h},0);__card.clock();__card.cfg.idle_seconds=.4;__card.wake();__card.cfg.idle_seconds=180")
    go(14);pg.wait_for_timeout(5500);print('day idle',pg.evaluate(D))
    go(1);pg.wait_for_timeout(300);print('night active',pg.evaluate(D));pg.wait_for_timeout(5500);print('night idle',pg.evaluate(D));pg.screenshot(path=str(ROOT/'tests/out/night.png'))
    n=pg.evaluate("__calls.length");pg.touchscreen if 0 else pg.mouse.click(700,430);pg.wait_for_timeout(900);print('after touch',pg.evaluate(D),'calls',pg.evaluate("__calls.length")-n)
    go(1);pg.wait_for_timeout(5500);pg.evaluate("__card.sim=new Date(2026,11,24,7,0);__card.clock()");pg.wait_for_timeout(1000);print('07:00 while idle',pg.evaluate(D),err)
    t=b.new_context(viewport={'width':1280,'height':800},has_touch=True).new_page();t.goto(URL);t.wait_for_timeout(2500)
    t.evaluate("__card.sim=new Date(2026,11,24,1,0);__card.clock();__card.cfg.idle_seconds=.4;__card.wake();__card.cfg.idle_seconds=180");t.wait_for_timeout(5500)
    for k in(1,2):n=t.evaluate("__calls.length");a=t.evaluate(D);t.touchscreen.tap(700,430);t.wait_for_timeout(900);print('touch',k,a,'->',t.evaluate(D),'light calls',t.evaluate("__calls.length")-n)
    b.close()
