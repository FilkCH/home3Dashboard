import re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain'
JS="""()=>{const o=[],r=__card.shadowRoot,w=n=>{for(const c of n.childNodes){if(c.nodeName==='STYLE')continue;if(c.nodeType===3&&c.data.trim())o.push(c.data.trim());if(c.getAttribute?.('aria-label'))o.push(c.getAttribute('aria-label'));w(c)}};w(r);return o}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':800});err=[];pg.on('pageerror',lambda e:err.append(str(e)))
    pg.goto(URL);pg.wait_for_timeout(3500);seen=set(pg.evaluate(JS))
    pg.locator('[data-a=ag]').click();seen|=set(pg.evaluate(JS));pg.locator('[data-d="00:30:00"]').click();pg.wait_for_timeout(300);seen|=set(pg.evaluate(JS))
    pg.locator('[data-a=ag]').click();seen|=set(pg.evaluate(JS))
    pg.evaluate("__card.open('buero')");pg.wait_for_timeout(2000);seen|=set(pg.evaluate(JS));pg.evaluate("__card.close()")
    pg.locator('[data-a=edit]').click();pg.wait_for_timeout(2000);seen|=set(pg.evaluate(JS));pg.screenshot(path=str(ROOT/'tests/out/lang_edit.png'))
    print(sorted(seen));print('errors',err)
    for l in('de','auto'):
        q=b.new_page();q.add_init_script(f"window.__cfg={{language:'{l}'}}");q.goto(URL);q.wait_for_timeout(2500);print(l,q.locator('.date').inner_text(),q.locator('.lit').inner_text(),q.locator('.lab.only b').all_inner_texts())
    b.close()
