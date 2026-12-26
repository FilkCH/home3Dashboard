from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain';OUT=str(ROOT/'tests/out')+'/idle_'
M="""()=>[...__card.shadowRoot.querySelectorAll('.lab')].filter(d=>!d.hidden).map(d=>{const r=d.getBoundingClientRect(),s=d.querySelector('.rk');return [d.querySelector('b').textContent,Math.round(r.width)+'x'+Math.round(r.height),s?getComputedStyle(s).visibility:'-',d.classList.contains('under')?'UNDER':'',Math.round(r.x+r.width/2)+','+Math.round(r.y+r.height/2)].join(' ')})"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);err=[]
    for n,w,h in(('a',1280,800),('p',800,1280),('m',390,844)):
        g=b.new_context(viewport={'width':w,'height':h},has_touch=True).new_page();g.on('pageerror',lambda e:err.append(str(e)));g.goto(URL);g.wait_for_timeout(2500);g.evaluate("__card.sim=new Date(2026,11,26,10,30);__card.clock()");g.wait_for_timeout(600)
        print(n,'active',g.evaluate(M));g.evaluate("__card.cfg.idle_seconds=.4;__card.wake();__card.cfg.idle_seconds=180");g.wait_for_timeout(1800);print(n,'idle  ',g.evaluate(M));g.screenshot(path=OUT+n+'.png')
        bx=g.evaluate("(()=>{const r=__card.labels.buero.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");k=g.evaluate("__calls.length");g.touchscreen.tap(*bx);g.wait_for_timeout(1200)
        print(n,'touched',g.evaluate(M)[1],'panel',g.evaluate("__card.sel"),'calls',g.evaluate("__calls.length")-k)
        r=g.evaluate("(()=>{const r=__card.labels.buero.children[0].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");g.touchscreen.tap(*r);g.wait_for_timeout(300);print(n,'2nd tap calls',g.evaluate("__calls.length")-k)
    print(err);b.close()
