/* ---------- Ecke unten rechts: Sonnenbogen und Server-Puls ---------- */
const CT={de:{sun:'Sonnenverlauf: ziehen, um das Licht zu sehen',day:(h,m)=>`${h} h ${m} min Tageslicht`,pre:'Vorschau',srv:'Server',ok:'Alles läuft',off:'Nicht erreichbar',down:n=>`${n} gestoppt`,hi:n=>`${n} hoch`,cpu:'CPU-Last',mem:'RAM',disk:'Disk',temp:'CPU-Temp.',net:'Netzwerk',ads:'Blockiert',run:'Container',mute:'Alarmton stumm',no:'nicht aktiv',stp:'Speicher',free:s=>`${s} frei`,low:'Speicher knapp'},
 en:{sun:'Path of the sun: drag to preview the light',day:(h,m)=>`${h} h ${m} min of daylight`,pre:'Preview',srv:'Server',ok:'All good',off:'Unavailable',down:n=>`${n} stopped`,hi:n=>`${n} high`,cpu:'CPU load',mem:'Memory',disk:'Disk',temp:'CPU temp',net:'Network',ads:'Blocked',run:'Containers',mute:'Mute alarm sound',no:'not enabled',stp:'Storage',free:s=>`${s} free`,low:'Storage low'}};
// Sensoren je Integration: Plattform und feste Kennung (translation_key)
const SRV={cpu:['systemmonitor:processor_use','glances:cpu_usage'],mem:['systemmonitor:memory_use_percent','glances:memory_usage'],disk:['systemmonitor:disk_use_percent','glances:disk_usage'],temp:['systemmonitor:processor_temperature'],
  nin:['systemmonitor:throughput_network_in','glances:network_rx'],nout:['systemmonitor:throughput_network_out','glances:network_tx'],ads:['adguard:dns_queries_blocked'],adp:['adguard:dns_queries_blocked_ratio'],run:['portainer:containers_running','glances:container_active'],stop:['portainer:containers_stopped']};
// Freier Platz des Speicherlaufwerks (Option server.storage, Standard /srv/storage) und dessen Belegung
SRV.stf=['systemmonitor:disk_free','glances:disk_free'];SRV.stp=SRV.disk;
const GB={b:1e-9,kb:1e-6,mb:1e-3,gb:1,tb:1e3,pb:1e6,kib:1024/1e9,mib:1048576/1e9,gib:1.073741824,tib:1099.511627776};
const YML={stf:'storage_free',stp:'storage_percent',cpu:'cpu',mem:'memory',disk:'disk',temp:'temperature',nin:'network_in',nout:'network_out',ads:'blocked',adp:'blocked_percent',run:'containers_running',stop:'containers_stopped'};
const LIM={cpu:90,mem:92,disk:90,temp:85};
const BPS={'bit/s':.125,'kbit/s':125,'mbit/s':125e3,'gbit/s':125e6,'b/s':1,'kb/s':1e3,'mb/s':1e6,'gb/s':1e9,'kib/s':1024,'mib/s':1048576,'gib/s':1073741824};
const AW=276,AZ=46;

const Corner=Base=>class extends Base{
  get c(){return CT[this.lang];}
  initX(){super.initX();this.srvMap();this.cornerInit();this.server();}
  updX(o,h){super.updX(o,h);if(o.entities!==h.entities||Object.keys(o.states).length!==Object.keys(h.states).length){this.srvMap();this.server();}else if(Object.values(this.srv).flat().some(e=>o.states[e]!==h.states[e]))this.server();}

  /* Sonnenbogen */
  cornerInit(){const el=this.q('.corner'),x=this.c;el.innerHTML=`<div class="arc" role="slider" tabindex="0" aria-label="${x.sun}" aria-valuemin="0" aria-valuemax="1439"></div><div class="srv" hidden></div>`;
    const a=el.firstChild;let on=false;const at=e=>{const b=a.getBoundingClientRect();this.scrubTo(Math.max(0,Math.min(1439,(e.clientX-b.left)/b.width*1440)));};
    a.onpointerdown=e=>{if(this.q('.stage').classList.contains('idle'))return;a.setPointerCapture(e.pointerId);on=true;at(e);};a.onpointermove=e=>{if(on)at(e);};a.onpointerup=a.onpointercancel=()=>{if(on){on=false;this.release();}};
    a.onkeydown=e=>{const d={ArrowLeft:-15,ArrowDown:-15,ArrowRight:15,ArrowUp:15}[e.key];if(!d)return;e.preventDefault();const n=this.scrub||this.now();this.scrubTo(((n.getHours()*60+n.getMinutes()+d)%1440+1440)%1440);this.release();};
    el.querySelector('.srv').onclick=e=>{if(e.target.closest('[data-mute]')){this.muted=this.muted===this._iss?.k?'':this._iss?.k||'';this.alarmTick();return;}const id=e.target.closest('[data-e]')?.dataset.e;if(id)this.dispatchEvent(new CustomEvent('hass-more-info',{bubbles:true,composed:true,detail:{entityId:id}}));};this.arc();}
  scrubTo(m){clearTimeout(this._sr);cancelAnimationFrame(this._sg);const d=new Date(this.now());d.setHours(0,Math.round(m),0,0);this.scrub=d;if(!this._sa)this._sa=requestAnimationFrame(()=>{this._sa=0;this.day();this.arc();});}
  // bleibt stehen, bis das Dashboard zur Ruhe geht, dann sanft zurück zur echten Zeit
  release(){clearTimeout(this._sr);if(!(+this.cfg.idle_seconds>0))this._sr=setTimeout(()=>this.sunBack(),10000);}
  sunBack(){if(!this.scrub)return;clearTimeout(this._sr);const a=+this.scrub,t0=performance.now(),go=()=>{const b=+this.now(),k=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(performance.now()-t0)/900),q=k*k*(3-2*k);
      this.scrub=k<1?new Date(a+(b-a)*q):null;this.day();this.arc();if(k<1)this._sg=requestAnimationFrame(go);};go();}
  arc(){const el=this.q('.arc'),g=this.geo();if(!el)return;el.hidden=!g||this.cfg.sun_arc===false||this.cfg.daylight===false;if(el.hidden)return this.cornerShow();
    const n=this.scrub||this.now(),d0=new Date(n);d0.setHours(0,0,0,0);const k=`${+d0} ${g} ${this.lang} ${this.loc} ${this.h12}`;
    if(this._ak!==k){this._ak=k;const T=m=>{const d=new Date(d0);d.setHours(0,m,0,0);return+d;},E=m=>sunAt(T(m),...g).el,P=[];let up=null,dn=null,mx=-90;
      for(let m=0;m<=1440;m+=10){const e=E(m);mx=Math.max(mx,e);if(m){const p=P.at(-1).e,z=m-10+10*(-.833-p)/(e-p);if(p<-.833&&e>=-.833)up=z;if(p>=-.833&&e<-.833)dn=z;}P.push({m,e});}
      const s=38/Math.max(38,mx),Y=e=>AZ-(e+.833)*(e>-.833?s:Math.min(s,.27));this._ay=m=>Y(E(m));const L=P.map(({m,e},i)=>`${i?'L':'M'}${(m/1440*AW).toFixed(1)} ${Y(e).toFixed(1)}`).join('');
      const f=m=>new Date(T(m)).toLocaleTimeString(this.loc,{hour:'2-digit',minute:'2-digit',hour12:this.h12});this._at=f;const D=up!=null&&dn!=null?Math.round(dn-up):null;this._ad=D==null?'':this.c.day(Math.floor(D/60),D%60);
      el.innerHTML=`<svg viewBox="0 0 ${AW} 66" aria-hidden="true"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".42"/><stop offset="1" stop-color="#ff9d5c" stop-opacity=".04"/></linearGradient><clipPath id="au"><rect width="${AW}" height="${AZ}"/></clipPath><clipPath id="ap"><rect class="pa" height="${AZ}"/></clipPath><radialGradient id="ah"><stop offset="0" stop-color="var(--ac)" stop-opacity=".75"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></radialGradient></defs>
        <path class="nt" d="${L}"/><g clip-path="url(#au)"><path d="${L}V${AZ}H0Z" fill="url(#ag)" clip-path="url(#ap)"/><path class="dy" d="${L}"/></g><path class="hz" d="M0 ${AZ}H${AW}"/>
        <g class="so"><circle r="17" fill="url(#ah)"/><circle r="6" fill="var(--ac)"/></g></svg><div class="tm"><span>${up!=null?'↑ '+f(up):''}</span><p></p><span>${dn!=null?f(dn)+' ↓':''}</span></div>`;}
    const m=n.getHours()*60+n.getMinutes(),x=m/1440*AW,y=this._ay(m),day=y<AZ;el.style.setProperty('--ac',day?css(mix3([255,146,78],[255,222,140],step(0,16,AZ-y))):'#b9c8de');
    el.querySelector('.so').setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)})`);el.querySelector('.pa').setAttribute('width',x.toFixed(1));el.classList.toggle('pv',!!this.scrub);const tx=this.scrub?`${this.c.pre} ${this._at(m)}`:this._ad,p=el.querySelector('p');if(p.textContent!==tx)p.textContent=tx;
    el.setAttribute('aria-valuenow',m);el.setAttribute('aria-valuetext',this._at(m));this.cornerShow();}

  /* Server: feste Angaben aus der Karte, sonst Erkennung über die Integration */
  srvMap(){const h=this._h,y=this.cfg.server,ent=h.entities||{};this.srv={box:[]};if(y===false)return;const by={};for(const[e,n]of Object.entries(ent))if(n.translation_key&&h.states[e])(by[`${n.platform}:${n.translation_key}`]??=[]).push(e);
    // Hauptlaufwerk = kürzeste Kennung; eingehängte Abbilder stehen oft auf 100 %
    const noise=/_(lo|ifb\d*|veth\w*|br_?\w*|docker\d*|virbr\w*)(_|$)|loopback/i;
    // CPU, RAM, Disk und Netz vom selben Gerät nehmen, damit sich Server nicht mischen
    const cpu=y?.cpu||SRV.cpu.flatMap(k=>by[k]||[])[0],dev=e=>ent[e]?.device_id;
    const path=String(y?.storage||'/srv/storage').replace(/\/+$/,''),slug='_'+path.replace(/^\//,'').toLowerCase().replace(/[^a-z0-9]+/g,'_'),isSt=e=>e.endsWith(slug)||(h.states[e].attributes.friendly_name||'').split(' ').includes(path);
    for(const k in SRV){const set=y?.[YML[k]];if(set){this.srv[k]=[].concat(set);continue;}let l=SRV[k].map(q=>by[q]).find(Boolean)||[];if(['mem','disk','temp','nin','nout'].includes(k)&&cpu){const same=l.filter(e=>dev(e)===dev(cpu));l=same;}
      if(k==='stf'||k==='stp'){l=SRV[k].flatMap(q=>by[q]||[]).filter(isSt).slice(0,1);if(l.length)this.srv[k]=l;continue;}
      if(k==='disk')l=l.filter(e=>!isSt(e)).sort((a,b)=>a.length-b.length).slice(0,1);else if(k==='nin'||k==='nout'){const q=l.filter(e=>!noise.test(e));l=q.length?q:l;}else if(!['run','stop'].includes(k))l=l.slice(0,1);if(l.length)this.srv[k]=l;}
    this.srv.box=[].concat(y?.containers||[]);}
  val(k){const l=(this.srv[k]||[]).map(e=>this.ok(e)).filter(Boolean);if(!l.length)return null;return l.reduce((a,s)=>a+ +s.state*(k==='nin'||k==='nout'?BPS[(s.attributes.unit_of_measurement||'B/s').toLowerCase()]??1:k==='stf'?GB[(s.attributes.unit_of_measurement||'GB').toLowerCase()]??1:1),0);}
  rate(v){const u=v>=1e6?[v/1e6,'MB/s']:[v/1e3,'kB/s'];return`${this.num(u[0],u[0]<10?1:0)} ${u[1]}`;}
  server(){const el=this.q('.srv'),x=this.c,S=this._h.states;if(!el)return;const v={};for(const k in SRV)v[k]=this.val(k);
    const show=[].concat(this.cfg.server?.show||['temperature','cpu','storage']),K={cpu:'cpu',memory:'mem',disk:'disk',temperature:'temp',storage:'stf',network:'nin',blocked:'ads',containers:'run'},has=show.some(n=>this.srv[K[n]]?.length)||this.srv.box.length>0,off=['cpu','mem'].some(k=>this.srv[k]?.length)&&v.cpu==null&&v.mem==null;el.hidden=!has;if(!has){this.issue('');return this.cornerShow();}
    const dead=this.srv.box.filter(e=>!S[e]||['off','exited','dead','stopped','unavailable','unhealthy','not_running'].includes(S[e].state)),down=Math.max(dead.length,v.stop||0),hot=Object.keys(LIM).filter(k=>v[k]!=null&&v[k]>=LIM[k]),low=v.stf!=null&&v.stf<=(this.cfg.server?.storage_warn??50),lv=off||down?'bad':hot.length||low?'mid':'good';
    const tx=off?x.off:down?(dead.length===1&&down===1?`${esc((S[dead[0]]?.attributes.friendly_name||dead[0]))}: off`:x.down(down)):low?x.low:hot.length?x.hi(x[hot[0]]):x.ok;
    const net=v.nin!=null||v.nout!=null?(v.nin||0)+(v.nout||0):null,row=(k,n,t,p,w=p>=(LIM[k]||101))=>`<button data-e="${esc(this.srv[k][0])}"><span>${n}</span><b>${t}</b>${p!=null?`<i style="--v:${Math.min(100,p).toFixed(0)}%"${w?' class="hot"':''}></i>`:''}</button>`,pc=k=>row(k,x[k],`${this.num(v[k])} %`,v[k]);
    // Zeilen nach Wunsch (Option server.show); fehlt der Sensor, steht das da, statt die Zeile wegzulassen
    const R0={cpu:['cpu',()=>pc('cpu')],memory:['mem',()=>pc('mem')],disk:['disk',()=>pc('disk')],temperature:['temp',()=>row('temp',x.temp,`${this.num(v.temp)} °C`,v.temp)],storage:['stf',()=>row('stf',x.stp,x.free(`${this.num(v.stf,v.stf<10?1:0)} GB`),v.stp??undefined,low),x.stp],
      network:[v.nin!=null?'nin':'nout',()=>row(v.nin!=null?'nin':'nout',x.net,this.rate(net)),x.net],blocked:['ads',()=>row('ads',x.ads,this.num(v.ads)+(v.adp!=null?` <small>${this.num(v.adp)} %</small>`:''))],containers:['run',()=>row('run',x.run,this.num(v.run))]};
    const rows=show.map(n=>R0[n]).filter(Boolean).map(([k,f,l])=>v[k]!=null?f():`<div class="no"><span>${l||x[k]}</span><b>${this.srv[k]?.length?'–':x.no}</b></div>`);
    if(!el.firstChild)el.innerHTML=rack()+'<div><p class="sh"><span></span></p><div class="rw"></div></div>';
    const h=el.querySelector('.sh');h.className=`sh co ${lv}`;const iss=off?'off':down?'down':low?'low':hot[0]||'',lab=`${x.srv}<span>${tx}</span>`;if(this._sl!==lab){this._sl=lab;h.innerHTML=lab+`<button data-mute aria-label="${x.mute}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/><path class="mx" d="M4 4l16 16"/></svg></button>`;}const rw=el.querySelector('.rw'),html=rows.join('');if(this._rw!==html){this._rw=html;const f=this.shadowRoot.activeElement?.dataset?.e;rw.innerHTML=html;if(f)rw.querySelector(`[data-e="${f}"]`)?.focus();}
    // LEDs: CPU und Netz blinken im Takt der Last, RAM als Füllstand, AdGuard blitzt bei neuen Sperren
    const R=el.querySelector('.rack');R.setAttribute('class',`rack ${lv}${off?' off':''}`);R.style.setProperty('--t1',`${(2.6-2.25*Math.min(1,(v.cpu||0)/100)).toFixed(1)}s`);R.style.setProperty('--t3',`${(2.4-2*Math.min(1,Math.log10(1+(net||0)/1e3)/5)).toFixed(1)}s`);
    R.querySelectorAll('.u2 .led').forEach((l,i)=>l.classList.toggle('full',(v.mem||0)>i*20));if(this._ads!=null&&v.ads>this._ads){const u=R.querySelector('.u4');u.classList.remove('hit');u.getBoundingClientRect();u.classList.add('hit');}this._ads=v.ads;this.issue(iss);this.cornerShow();}

  /* Alarm: rot blinken, alle 5 Minuten kurz piepsen. Nachts stumm, Glocke schaltet den Ton bis zur Behebung ab. */
  issue(k){if((this._iss?.k||'')!==k){this._iss=k?{k,t:Date.now()}:null;this._bp=0;if(!k)this.muted='';}this.alarmTick();}
  get muted(){try{return localStorage.getItem('wohnung3d_mute')||'';}catch(e){return this._mu||'';}}
  set muted(v){this._mu=v;try{v?localStorage.setItem('wohnung3d_mute',v):localStorage.removeItem('wohnung3d_mute');}catch(e){}}
  // Lastspitzen und kurze Ausfälle (z. B. Neustart) zählen erst nach einer Minute
  alarmTick(){const c=this.q('.corner');if(!c)return;const i=this._iss,on=!!i&&(i.k==='low'||Date.now()-i.t>=60000),mu=on&&this.muted===i.k;c.classList.toggle('alarm',on);c.classList.toggle('muted',mu);c.querySelector('[data-mute]')?.setAttribute('aria-pressed',mu);
    const o=this.cfg.server||{},every=+(o.beep_minutes??5);if(!on||mu||!(every>0)||(this.quiet&&!o.beep_night))return;if(Date.now()-(this._bp||0)>=every*60000&&this.beep())this._bp=Date.now();}
  // Browser erlauben Ton erst nach einer Berührung der Seite
  audio(){try{this._ac=this._ac||new(window.AudioContext||window.webkitAudioContext)();if(this._ac.state!=='running')this._ac.resume().then(()=>this.alarmTick()).catch(()=>{});}catch(e){}}
  beep(){const a=this._ac;if(!a||a.state!=='running'){this.audio();return false;}const t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.01);g.gain.setValueAtTime(.3,t+.16);g.gain.linearRampToValueAtTime(0,t+.2);o.connect(g).connect(a.destination);o.start(t);o.stop(t+.22);return true;}
  cornerShow(){const c=this.q('.corner'),h=[...c.children].every(n=>n.hidden);const s=`${h} ${c.offsetHeight}`;c.hidden=h;if(this._cs!==s){this._cs=s;if(this.sized)this.size();}}
};
// Rack im Stil des 3D-Modells: Front, Seite, Deckel
function rack(){const u=i=>`<g class="u${i}" transform="translate(4 ${i*17-12})"><rect width="42" height="13" rx="1.5" fill="#22354b"/><path d="M24 4h14M24 6.5h14M24 9h14" stroke="#38506b" stroke-width="1"/>${[0,1,2,3,4].map(l=>`<circle class="led" cx="${3.6+l*3.9}" cy="6.5" r="1.65" style="--d:${(l*.37+i*.21)%1}"/>`).join('')}</g>`;
  return`<svg class="rack" viewBox="0 0 80 98" aria-hidden="true"><path d="M4 15 26 4 76 14 54 26z" fill="#7d93ad"/><g transform="translate(4 15) skewY(12.4)"><rect width="50" height="72" fill="#4b627c"/>${[1,2,3,4].map(u).join('')}</g><path d="M54 26 76 14V86L54 98z" fill="#33475f"/><path d="M59 36 71 29.5M59 43 71 36.5M59 50 71 43.5" stroke="#46607c" stroke-width="1.6"/></svg>`;}
