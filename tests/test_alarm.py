from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain';OUT=str(ROOT/'tests/out')+'/alarm_'
SET="""o=>{const h=__card.hass,s={...h.states};for(const k in o)s[k]={...s[k],state:o[k]};__card.hass={...h,states:s}}"""
ST="()=>['idle='+__card.q('.stage').classList.contains('idle'),'sun='+(__card.scrub?'preview':'now'),'alarm='+__card.q('.corner').classList.contains('alarm'),'muted='+__card.q('.corner').classList.contains('muted'),'beeps='+(window.__b||0)].join(' ')"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);err=[]
    g=b.new_context(viewport={'width':1280,'height':800},has_touch=True,timezone_id='Europe/Zurich').new_page();g.on('pageerror',lambda e:err.append(str(e)));g.clock.install();g.goto(URL);g.clock.run_for(3000);P=lambda n:print(f'{n:34}',g.evaluate(ST))
    g.evaluate("__card.setConfig({idle_minutes:3});__card.sim=null;const o=__card.beep.bind(__card);__card.beep=()=>{const r=o();if(r)window.__b=(window.__b||0)+1;return r}");g.clock.set_system_time if 0 else None
    g.evaluate("__card.sim=new Date(2026,11,26,14,0);__card.clock()")
    r=g.locator('.arc').bounding_box();g.mouse.move(r['x']+150,r['y']+30);g.mouse.down();g.mouse.move(r['x']+200,r['y']+30,steps=4);g.clock.run_for(25000);P('finger held 25 s');g.mouse.up();g.clock.run_for(9000);P('9 s after release');g.clock.run_for(2600);P('11.6 s after release')
    g.evaluate(SET,{'sensor.systemmonitor_disk_free_srv_storage':'40'});g.clock.run_for(5200);P('storage 43 GB');g.wait_for_timeout(200);g.locator('.corner').screenshot(path=OUT+'a.png')
    g.clock.run_for(290000);P('+4:50');g.clock.run_for(15000);P('+5:05');g.clock.run_for(300000);P('+10:05')
    g.touchscreen.tap(700,60);g.clock.run_for(600);bx=g.locator('[data-mute]').bounding_box();g.touchscreen.tap(bx['x']+20,bx['y']+18);g.clock.run_for(100);P('bell tapped');g.clock.run_for(900000);P('+15 min muted')
    g.evaluate(SET,{'sensor.systemmonitor_disk_free_srv_storage':'400'});g.clock.run_for(6000);P('storage fine again')
    g.evaluate(SET,{'sensor.systemmonitor_processor_use':'97'});g.clock.run_for(30000);P('CPU 97 % for 30 s');g.clock.run_for(36000);P('CPU 97 % for 66 s');g.evaluate(SET,{'sensor.systemmonitor_processor_use':'12'});g.clock.run_for(500);P('CPU normal')
    g.evaluate("__card.sim=new Date(2026,11,27,2,0)");g.evaluate(SET,{'sensor.systemmonitor_disk_free_srv_storage':'40'});g.clock.run_for(700000);P('02:00, storage low, 11 min');g.screenshot(path=OUT+'night.png')
    g.evaluate("__card.sim=new Date(2026,11,27,7,0)");g.clock.run_for(5200);P('07:00')
    print(err);b.close()
