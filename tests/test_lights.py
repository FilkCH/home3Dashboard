from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain'
OUT=str(ROOT/'tests/out')+'/lights_'
(ROOT/'tests/out').mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':800});err=[]
    pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:err.append(m.text) if m.type=='error' else 0)
    pg.goto(URL);pg.wait_for_timeout(3500)
    last=lambda:pg.evaluate("__calls.at(-1)"); n=lambda:pg.evaluate("__calls.length")
    W=lambda t=1500:pg.wait_for_timeout(t)
    # floor point -> screen
    def at(x,z):return pg.evaluate(f"__card.e.project({x},0,{z})")
    for nm,x,z in [('buero',10.2,-5.6),('schlaf',7.7,-1.2),('eingang',3.6,-2.8),('flur',6.2,-0.6),('wohn',1.6,4.6),('balkon',9.5,6.5)]:
        q=at(x,z);pg.mouse.click(*q);W(500);print('tap',nm,last())
    k=n();q=at(4.2,-6.0);pg.mouse.click(*q);W(300);print('bath tap calls',n()-k)
    k=n();q=at(1.6,4.6);pg.mouse.move(*q);pg.mouse.down();pg.mouse.move(q[0]+120,q[1]+20,steps=6);pg.mouse.up();W();print('rotate calls',n()-k,pg.evaluate("__card.e.yaw"))
    pg.evaluate("__card.home()");W(2500)
    q=at(10.2,-5.6);pg.mouse.move(*q);pg.mouse.down();W(700);pg.mouse.up();W(1500);print('hold ->',pg.evaluate("__card.sel"),n()-k)
    pg.locator('.lab .rk').nth(2).click();W(300);print('rocker',last())
    r=pg.locator('.bri input').bounding_box();pg.mouse.move(r['x']+100,r['y']+30);pg.mouse.down();pg.mouse.move(r['x']+240,r['y']+30,steps=15);pg.mouse.up();W(400);print('bri',last(),n())
    pg.locator('li .pk').nth(3).click();r=pg.locator('.hue input').bounding_box();pg.mouse.click(r['x']+200,r['y']+20);W(400);print('lamp hue',last())
    pg.locator('.sc button').nth(3).click();W(500);print('scene',last());W(1500);pg.screenshot(path=OUT+'c.png')
    pg.locator('.x').click();pg.locator('[data-a=off]').click();W(2500);print('off',last(),pg.locator('.lit').inner_text());pg.screenshot(path=OUT+'d.png')
    pg.locator('[data-a=edit]').click();W(2500);pg.locator('[data-r=buero]').click();W(2500);pg.screenshot(path=OUT+'e.png')
    h=pg.locator('.h',has_text='Halo Mini').bounding_box();pg.mouse.move(h['x']+22,h['y']+22);pg.mouse.down();pg.mouse.move(h['x']+90,h['y']+60,steps=5);pg.mouse.up();W(900)
    print('drag',pg.evaluate("JSON.stringify(__card.lay)"),pg.locator('.sv').inner_text())
    pg.locator('.h.f',has_text='Desk').first.click();pg.locator('.rot input').fill('30');W(300);print('rot',pg.evaluate("__card.lay.pos.desk1"));pg.locator('[data-c=ok]').click()
    pg.locator('[data-x=swap]').click();W(2500);pg.screenshot(path=OUT+'f.png');pg.locator('[data-x=done]').click();W(1500)
    print('js frame ms',pg.evaluate("(()=>{__card.rooms.forEach(r=>0);const t=performance.now();for(let i=0;i<20;i++){__card.lampMesh();__card.e.light(__card.lamps.map(l=>({map:__card.maps[l.id],c:[1,.5,.2]})))}return (performance.now()-t)/20})()"),'bake',pg.evaluate("(()=>{const t=performance.now();__card.lamps.forEach(l=>__card.bakeLamp(l));return performance.now()-t})()"))
    # missing group, unavailable, idle, no webgl handled separately
    pg.evaluate("(()=>{const h=__card.hass,s={...h.states};delete s['light.flur_flur'];s['light.balkon_balkon']={...s['light.balkon_balkon'],state:'unavailable'};__card.hass={...h,states:s}})()");W(300);print(pg.locator('.lab small').all_inner_texts())
    pg.evaluate("__card.cfg.idle_seconds=.4;__card.wake()");W(1800);print('idle',pg.locator('.stage.idle').count());k=n();pg.mouse.click(600,400);W(300);print('wake calls',n()-k,pg.locator('.stage.idle').count())
    pg2=b.new_page(viewport={'width':390,'height':800});pg2.goto(URL);pg2.wait_for_timeout(3500);pg2.screenshot(path=OUT+'m.png');pg2.evaluate("__card.open('buero')");pg2.wait_for_timeout(2500);pg2.screenshot(path=OUT+'m2.png')
    pg3=b.new_page(viewport={'width':800,'height':1280});pg3.goto(URL);pg3.wait_for_timeout(4000);pg3.screenshot(path=OUT+'p.png')
    pg4=b.new_page(viewport={'width':1024,'height':700});pg4.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null");pg4.goto(URL);pg4.wait_for_timeout(1500);pg4.screenshot(path=OUT+'n.png');pg4.locator('.lab .rk').first.click();print('nogl',pg4.evaluate("__calls.at(-1)"))
    print('errors',err);b.close()
