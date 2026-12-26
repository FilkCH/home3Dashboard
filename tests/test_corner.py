from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent;URL=(ROOT/'dist/vorschau.html').as_uri()+'#plain';OUT=str(ROOT/'tests/out')+'/corner_'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);err=[]
    c=b.new_context(viewport={'width':1280,'height':800},timezone_id='Europe/Zurich');g=c.new_page();g.on('pageerror',lambda e:err.append(str(e)));g.goto(URL);g.wait_for_timeout(2500)
    T=lambda:g.locator('.corner').inner_text().replace('\n',' | ')
    g.evaluate("__card.sim=new Date(2026,11,25,11,50);__card.clock()");g.wait_for_timeout(700);print(T());g.screenshot(path=OUT+'a.png')
    r=g.locator('.arc').bounding_box();n=g.evaluate("__calls.length");g.mouse.move(r['x']+120,r['y']+40);g.mouse.down();g.mouse.move(r['x']+r['width']*.655,r['y']+40,steps=8);g.wait_for_timeout(600);print('drag',g.locator('.arc p').inner_text(),g.evaluate("[__card.sun.el,__card.q('time').textContent]"));g.screenshot(path=OUT+'b.png');g.mouse.up();g.wait_for_timeout(6500);print('released',g.locator('.arc p').inner_text(),g.evaluate("__card.sun.el"),'calls',g.evaluate("__calls.length")-n)
    SET="""o=>{const h=__card.hass,s={...h.states};for(const k in o)o[k]===null?delete s[k]:s[k]={...s[k],state:o[k]};__card.hass={...h,states:s}}"""
    for t,o in(('busy',{'sensor.systemmonitor_processor_use':'96'}),('50.1 GB',{'sensor.systemmonitor_processor_use':'20','sensor.systemmonitor_disk_free_srv_storage':'46.66'}),('50 GB',{'sensor.systemmonitor_disk_free_srv_storage':'46.56'}),('8 GB',{'sensor.systemmonitor_disk_free_srv_storage':'7.5'}),('99 % full, 60 GB',{'sensor.systemmonitor_disk_free_srv_storage':'55.9','sensor.systemmonitor_disk_use_percent_srv_storage':'99'}),('gone',{'sensor.systemmonitor_processor_use':'unavailable','sensor.systemmonitor_memory_use_percent':'unavailable'}),('only adguard',{k:None for k in('sensor.systemmonitor_processor_use','sensor.systemmonitor_memory_use_percent','sensor.systemmonitor_disk_use_percent','sensor.systemmonitor_throughput_network_in','sensor.systemmonitor_throughput_network_out')})):
        g.evaluate(SET,o);g.wait_for_timeout(300);print(t,'->',T()[60:],g.evaluate("[__card.q('.sh').className,__card.shadowRoot.querySelectorAll('i.hot').length]"));t=='8 GB' and g.locator('.corner').screenshot(path=OUT+'low.png')
    q=c.new_page();q.goto(URL);q.wait_for_timeout(2500);q.evaluate(SET,{'sensor.systemmonitor_processor_use':None,'sensor.systemmonitor_processor_temperature':None});q.wait_for_timeout(300);print('like user ->',q.locator('.srv').inner_text().replace('\n',' | '));q.locator('.corner').screenshot(path=OUT+'missing.png')
    q.evaluate("__card.cfg.server={show:['temperature','network','blocked','memory']};__card.srvMap();__card.server()");print('own rows ->',q.locator('.srv').inner_text().replace('\n',' | '))
    g.evaluate("__card.sim=new Date(2026,5,21,22,0);__card.clock()");print('june',T()[:60])
    for n,w,h in(('p',800,1280),('n',1024,768),('m',390,844)):
        q=c.new_page();q.set_viewport_size({'width':w,'height':h});q.goto(URL);q.wait_for_timeout(2500);q.evaluate("__card.sim=new Date(2026,11,25,11,50);__card.clock()");q.wait_for_timeout(700);q.screenshot(path=OUT+n+'.png')
    print(err);b.close()
