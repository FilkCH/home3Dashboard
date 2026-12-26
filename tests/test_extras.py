from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain'
OUT=str(ROOT/'tests/out')+'/extras_'
(ROOT/'tests/out').mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':800});err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    u=URL
    pg.goto(u);pg.wait_for_timeout(4000);pg.screenshot(path=OUT+'a.png')
    L=lambda:pg.evaluate("__calls.at(-1)")
    print(pg.evaluate("[JSON.stringify(__card.clim),__sub]"))
    for m in ('next','prev','pp','pp','cycle','pp'):
        pg.locator(f'[data-m={m}]').click();pg.wait_for_timeout(200);print(m,L(),pg.locator('.tr b').inner_text())
    pg.locator('[data-a=ag]').click();pg.wait_for_timeout(200);pg.screenshot(path=OUT+'c.png');pg.locator('[data-d="00:30:00"]').click();pg.wait_for_timeout(300);print(L(),pg.locator('[data-a=ag]').inner_text())
    pg.screenshot(path=OUT+'d.png')
    pg.locator('[data-a=ag]').click();pg.locator('[data-d=on]').click();pg.wait_for_timeout(200);print(L(),pg.locator('[data-a=ag]').inner_text())
    pg.evaluate("__card.open('buero')");pg.wait_for_timeout(2500);pg.screenshot(path=OUT+'e.png');pg.locator('.x').click()
    pg.locator('[data-a=edit]').click();pg.wait_for_timeout(2000);pg.locator('.tabs [data-r=flur]').click();pg.locator('.csel select').first.select_option(index=2);pg.wait_for_timeout(1800);pg.screenshot(path=OUT+'f.png');print(pg.evaluate("JSON.stringify(__card.lay.clim)+__card.labels.flur.innerText"))
    pg.locator('.tabs [data-r=bad]').click();pg.wait_for_timeout(300);pg.locator('[data-x=done]').click()
    pg.evaluate("(()=>{const h=__card.hass,s={...h.states};for(const k in s)if(/adguard|media_|netatmo|weather/.test(k))delete s[k];__card.hass={...h,states:s}})()");pg.wait_for_timeout(300);print('leer',pg.locator('.media').is_visible(),pg.locator('[data-a=ag]').is_visible())
    for n,w,h in (('m',390,844),('p',800,1280),('n',1024,768)):
        q=b.new_page(viewport={'width':w,'height':h});q.on('pageerror',lambda e:err.append(str(e)));q.goto(u);q.wait_for_timeout(3500);q.screenshot(path=OUT+n+'.png');q.close()
    print(err)
