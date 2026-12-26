/* ---------- Karte ---------- */
const TXT={de:{off:'Aus',on:'An',alloff:'Alles aus',view:'Ansicht zurücksetzen',edit:'Einrichten',whole:'Ganzer Raum',bright:'Helligkeit',white:'Weisston',color:'Farbe',scenes:'Szenen',lamps:'Leuchten',close:'Schliessen',done:'Fertig',
  swap:'Büro und Schlafzimmer tauschen',reset:'Zurücksetzen',edith:'Leuchten und Möbel an ihren Platz ziehen. Möbel oder Lichtstreifen antippen, um sie zu ändern oder zu drehen.',add:'Hinzufügen',w:'Breite',d:'Tiefe',rotate:'Drehen',del:'Entfernen',less:'kleiner',more:'grösser',nf:'Nicht gefunden',na:'Nicht erreichbar',lit:n=>n===0?'Alles ist aus':n===1?'In 1 Raum brennt Licht':`In ${n} Räumen brennt Licht`,saved:{sys:'Für alle Geräte gespeichert',user:'Für diesen Benutzer gespeichert',local:'Nur in diesem Browser gespeichert'},gl:'Dieser Browser unterstützt kein WebGL 2. Die Schalter funktionieren trotzdem.',details:n=>`${n}: Details`},
 en:{off:'Off',on:'On',alloff:'All off',view:'Reset view',edit:'Arrange',whole:'Whole room',bright:'Brightness',white:'White tone',color:'Color',scenes:'Scenes',lamps:'Lights',close:'Close',done:'Done',
  swap:'Swap Büro and Schlafzimmer',reset:'Reset',edith:'Drag lights and furniture into place. Tap furniture or a light strip to change or rotate it.',add:'Add',w:'Width',d:'Depth',rotate:'Rotate',del:'Remove',less:'smaller',more:'larger',nf:'Not found',na:'Unavailable',lit:n=>n===0?'All lights are off':n===1?'Lights on in 1 room':`Lights on in ${n} rooms`,saved:{sys:'Saved for all devices',user:'Saved for this user',local:'Saved in this browser only'},gl:'This browser has no WebGL 2. The switches still work.',details:n=>`${n}: details`}};
const KEY='wohnung3d_layout';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kelvin=k=>{const t=k/100,c=v=>Math.max(0,Math.min(255,v));return[t<=66?255:c(329.7*Math.pow(t-60,-.1332)),t<=66?c(99.47*Math.log(t)-161.12):c(288.12*Math.pow(t-60,-.0755)),t>=66?255:t<=19?0:c(138.52*Math.log(t-10)-305.04)];};
const css=c=>`rgb(${c.map(v=>Math.round(v)).join(',')})`;
const ICON={off:'M12 3v8M7 6.2a8 8 0 1 0 10 0',view:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',edit:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',close:'M6 6l12 12M18 6L6 18'};
const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
if(!document.getElementById('w3d-font')){const s=document.createElement('style');s.id='w3d-font';s.textContent=`@font-face{font-family:"Wohnung Grotesk";font-weight:400;font-display:swap;src:url(data:font/woff;base64,__REG__) format("woff")}@font-face{font-family:"Wohnung Grotesk";font-weight:700;font-display:swap;src:url(data:font/woff;base64,__BOLD__) format("woff")}`;document.head.appendChild(s);}
const CSS=`__CSS__`;

class Wohnung3dCard extends Night(Kiosk(Corner(Daylight(Extras(HTMLElement))))){
  constructor(){super();this.attachShadow({mode:'open'});this.lay={swap:false,pos:{}};this.cur={};this.goal={};this.maps={};this.sel=null;this.tgt=null;this.edit=false;this.pend={};}
  static getStubConfig(){return{};}
  setConfig(c){this.cfg={idle_seconds:c.idle_minutes===0?0:10,...c};if(this.ready){this.slots();this.kiosk();}}
  getCardSize(){return 12;}
  getGridOptions(){return{columns:'full',rows:10,min_rows:6};}
  // Sprache: Option language = en (Standard), de oder auto (wie Home Assistant)
  get t(){const o=this.cfg?.language||'en',l=o==='auto'?this._h?.locale?.language||this._h?.language||'en':o;return TXT[l.startsWith('de')?'de':'en'];}
  get loc(){const l=this._h?.locale?.language||'';return l.startsWith(this.lang)?l:this.lang==='de'?'de':'en-GB';}
  get h12(){return this._h?.locale?.time_format==='12';}
  set hass(h){const o=this._h;this._h=h;if(!this.ready){if(this.isConnected)this.start();return;}
    this.widgets?.forEach(w=>w.hass=h);if(o)this.updX(o,h);
    if(!o||this.watch.some(e=>o.states[e]!==h.states[e])||Object.keys(o.states).length!==Object.keys(h.states).length)this.sync();}
  get hass(){return this._h;}
  connectedCallback(){if(this._h&&!this.ready)this.start();if(this.ready){this.attach();this.kiosk();}}
  disconnectedCallback(){this.bars(true);this.unWx();this.ro?.disconnect();removeEventListener('resize',this._rs);clearInterval(this._ck);clearTimeout(this._id);cancelAnimationFrame(this._raf);this._raf=0;clearTimeout(this._sr);cancelAnimationFrame(this._sg);this.scrub=null;}
  attach(){this._rs=this._rs||(()=>this.size());this.ro?.disconnect();this.ro=new ResizeObserver(()=>this.size());this.ro.observe(this);this.ro.observe(this.q('.hud'));addEventListener('resize',this._rs);this.subWx();
    clearInterval(this._ck);this._ck=setInterval(()=>this.clock(),5000);this.size();this.wake();this.need();document.fonts?.load('700 16px "Wohnung Grotesk"').then(()=>{for(const d of Object.values(this.labels))d._w=0;this.need();});}
  q(s){return this.shadowRoot.querySelector(s);}

  start(){this.ready=true;const t=this.t;
    this.rooms=ROOMS.map(r=>({...r,group:`light.${r.slug}_${r.slug}`,...(this.cfg.rooms?.[r.id]||{})}));
    this.spots=[...this.rooms,...SPOTS.map(r=>({...r,name:r[this.lang]}))];
    this.lamps=LAMPS.map(l=>({...l}));this.setFurn();
    // später ergänzte Leuchten erscheinen automatisch in der Raummitte
    const known=new Set([...this.lamps.map(l=>l.entity),...this.rooms.map(r=>r.group)]);
    for(const e of Object.keys(this._h.states)){if(!e.startsWith('light.')||known.has(e)||/_segment_\d+$/.test(e))continue;const r=this.rooms.find(r=>e.startsWith(`light.${r.slug}_`));
      if(r)this.lamps.push({id:e.slice(6),entity:e,room:r.id,type:'bulb',u:.5,v:.5,len:0,rot:0});}
    for(const l of this.lamps)l.segs=['tower','strip','chain'].includes(l.type)?[1,2,3,4,5].map(i=>`${l.entity}_segment_${i}`).filter(e=>this._h.states[e]):[];
    this.watch=[...this.rooms.map(r=>r.group),...this.lamps.flatMap(l=>[l.entity,...l.segs])];
    this.wx=this.cfg.weather||Object.keys(this._h.states).find(e=>e.startsWith('weather.'));
    this.shadowRoot.innerHTML=`<style>${CSS}</style><div class="stage"><div class="sky"></div><div class="sun"></div><i class="stars"></i><canvas></canvas><div class="labels"></div><div class="handles"></div>
      <div class="hud"><div class="top"><div class="head"><time></time><p class="date"></p><p class="lit" aria-live="polite"></p></div><div class="wx"></div></div><div class="slot"></div></div>
      <div class="media" hidden></div>
      <div class="tools"><button data-a="ag" hidden aria-haspopup="true">${svg('shield')}<span></span></button><button data-a="off" aria-label="${t.alloff}">${svg('off')}<span>${t.alloff}</span></button><button data-a="view" aria-label="${t.view}">${svg('view')}</button><button data-a="edit" aria-label="${t.edit}">${svg('edit')}</button></div>
      <div class="corner" hidden></div><div class="dim"></div><div class="agm" hidden></div><aside class="panel" hidden></aside><div class="bar" hidden></div><div class="insp" hidden></div><p class="err" hidden></p></div>`;
    this.labels={};for(const r of this.rooms){const d=document.createElement('div');d.className='lab';d.innerHTML=`<button class="rk" role="switch"><i></i></button><button class="nm" aria-label="${esc(t.details(r.name))}"><b>${esc(r.name)}</b><small></small><em class="cl"></em></button>`;
      d.children[0].onclick=()=>this.toggle(r);d.children[1].onclick=()=>this.open(r.id);d.children[0].setAttribute('aria-label',r.name);this.q('.labels').append(d);this.labels[r.id]=d;}
    for(const r of this.spots.filter(r=>!r.group)){const d=document.createElement('div');d.className='lab only';d.hidden=true;d.innerHTML=`<div class="nm"><b>${r.name}</b><em class="cl"></em></div>`;this.q('.labels').append(d);this.labels[r.id]=d;}
    this.q('.tools').onclick=e=>{const a=e.target.closest('button')?.dataset.a;if(a==='ag')this.agMenu(this.q('.agm').hidden);else this.agMenu(false);if(a==='off')this.allOff();if(a==='view'){this.close();this.home();}if(a==='edit')this.setEdit(true);};
    try{this.e=new Engine(this.q('canvas'),this.cfg.max_dpr||2);}catch(x){console.error('wohnung-3d',x);this.q('.err').textContent=t.gl;this.q('.err').hidden=false;this.q('.stage').classList.add('flat');}
    const cv=this.q('canvas');cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{this.e.bufs={};this.e.init();this.need();});
    this.pointer(cv);this.home(true);this.slots();this.sync(true);this.clock();this.initX();this.dayInit();this.kioskInit();this.load();
    const st=this.q('.stage');st.addEventListener('pointerdown',e=>{const was=st.classList.contains('idle');this.wake();if(!e.composedPath().some(n=>n.classList?.contains('agm')||n.dataset?.a==='ag'))this.agMenu(false);if(was){e.stopPropagation();e.preventDefault();this.eat=Date.now();}},true);
    st.addEventListener('click',e=>{if(this.eat&&Date.now()-this.eat<700){e.stopPropagation();e.preventDefault();}this.eat=0;},true);
    st.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&st.classList.contains('idle')&&Math.abs(e.movementX)+Math.abs(e.movementY)>2)this.wake();});
    this.pd=new Set();st.addEventListener('pointerdown',e=>{this.pd.add(e.pointerId);this._pt=Date.now();},true);st.addEventListener('pointermove',e=>{if(this.pd.has(e.pointerId))this._pt=Date.now();},{capture:true,passive:true});
    const up=e=>{if(this.pd.delete(e.pointerId)){this.wake();this.audio();}};for(const n of['pointerup','pointercancel'])st.addEventListener(n,up,true);
    st.addEventListener('keydown',e=>{this.wake();if(e.key==='Escape')!this.q('.agm').hidden?this.agMenu(false):this.edit?this.setEdit(false):this.close();});
    if(this.isConnected)this.attach();}
  async slots(){const el=this.q('.slot');el.replaceChildren();this.widgets=[];const cs=this.cfg.cards||[];this.q('.stage').classList.toggle('wide',cs.length>0);if(!cs.length||!window.loadCardHelpers)return;
    const H=await window.loadCardHelpers();for(const c of cs){const w=await H.createCardElement(c);w.hass=this._h;this.widgets.push(w);el.append(w);}this.size();}

  /* Möbel: ohne eigene Liste gelten die Vorschläge */
  get lang(){return this.t===TXT.de?'de':'en';}
  setFurn(){this.furn=(this.lay.furn||FURN).filter(f=>CATALOG[f.type]).map(f=>({rot:0,u:.5,v:.5,...f,parts:CATALOG[f.type].parts,name:CATALOG[f.type][this.lang]}));}
  keepFurn(){this.lay.furn=this.furn.map(({id,type,room,u,v,w,d,rot})=>({id,type,room,u,v,w,d,rot}));}
  addFurn(type){const c=CATALOG[type],r=this.spots.find(r=>r.id===this.er),f={id:`${type}_${Date.now().toString(36)}`,type,room:this.er,u:.5,v:.5,w:c.w,d:c.d,rot:0,parts:c.parts,name:c[this.lang]};this.furn.push(f);
    const p=r.at;if(p)this.put(f,p[0],p[1]);this.keepFurn();this.after();this.fsel=f.id;this.handles();this.insp();}
  picked(){return[...this.furn,...this.lamps.filter(l=>l.len)].find(o=>o.id===this.fsel);}
  turn(deg,done){const o=this.picked();if(!o)return;const p=this.tp=this.tp||this.at(o);this.put(o,p[0],p[1],(((deg%360)+360)%360)/90);if(done){this.tp=null;if(o.parts)this.keepFurn();this.after();}}
  deg(o){return Math.round(this.at(o)[2]*90)%360;}
  changeFurn(a){const f=this.picked();if(!f)return;const p=this.at(f),g=this.deg(f);
    if(a==='ok')this.fsel=null;
    else if(a==='del'){this.furn=this.furn.filter(x=>x!==f);delete this.lay.pos[f.id];this.fsel=null;this.keepFurn();this.after();}
    else if(a[0]==='r')this.turn(g+({'r-':-1,'r+':1}[a]||90),true);
    else{const k=a[0];f[k]=+Math.max(.2,Math.min(4,f[k]+(a[1]==='+'?.1:-.1))).toFixed(2);this.put(f,p[0],p[1]);this.keepFurn();this.after();}
    this.handles();this.insp();}
  insp(){const el=this.q('.insp'),t=this.t,f=this.picked();el.hidden=!this.edit;if(!this.edit)return;this.tp=null;
    if(!f)el.innerHTML=`<b>${t.add}</b><div class="cat">${Object.entries(CATALOG).map(([k,c])=>`<button data-n="${k}">${c[this.lang]}</button>`).join('')}</div>`;
    else{const st=(k,n,v)=>`<div class="st"><span>${n}</span><button data-c="${k}-" aria-label="${n} ${t.less}">−</button><output>${Math.round(v*100)} cm</output><button data-c="${k}+" aria-label="${n} ${t.more}">+</button></div>`,g=this.deg(f);
      el.innerHTML=`<b>${esc(f.name||this.label(f,this.spots.find(r=>r.id===f.room)))}</b><div class="st rot"><span>${t.rotate}</span><button data-c="r-" aria-label="−1°">−</button><input type="range" min="0" max="359" value="${g}" aria-label="${t.rotate}"><button data-c="r+" aria-label="+1°">+</button><output>${g}°</output><button data-c="r90">+90°</button></div>${f.parts?st('w',t.w,f.w)+st('d',t.d,f.d)+`<button data-c="del">${t.del}</button>`:''}<button data-c="ok" class="pri">${t.done}</button>`;
      const n=el.querySelector('input'),go=end=>{let v=+n.value;const q=Math.round(v/45)*45;if(n._pt&&Math.abs(v-q)<=2)v=q%360;el.querySelector('.rot output').textContent=`${v}°`;this.turn(v,end);};n.onpointerdown=()=>n._pt=true;n.onkeydown=()=>n._pt=false;n.oninput=()=>go(false);n.onchange=()=>go(true);}
    el.onclick=e=>{const d=e.target.closest('button')?.dataset;if(d?.n)this.addFurn(d.n);if(d?.c)this.changeFurn(d.c);};}

  /* Geometrie */
  zone(id){const r=this.spots.find(r=>r.id===id);let z=r.zone;if(this.lay.swap)z=z==='z1'?'z2':z==='z2'?'z1':z;return FLOORS.find(f=>f.id===z).p;}
  at(o){const s=this.lay.pos[o.id],b=bbox(this.zone(o.room)),u=s?s[0]:o.u,v=s?s[1]:o.v;return[b[0]+u*(b[2]-b[0]),b[1]+v*(b[3]-b[1]),s?s[2]:o.rot];}
  // rot zählt Vierteldrehungen (1 = 90°), Zwischenwerte sind erlaubt
  buildFurn(){if(!this.e)return;const m=new Mesh();for(const f of this.furn){const[x,z,r]=this.at(f),c=Math.cos(r*Math.PI/2),s=Math.sin(r*Math.PI/2),n0=m.a.length;
      for(const[x0,z0,x1,z1,y0,y1,col]of f.parts)m.box((x0-.5)*f.w,(z0-.5)*f.d,(x1-.5)*f.w,(z1-.5)*f.d,y0,y1,col);
      const A=m.a;for(let i=n0;i<A.length;i+=10){const px=A[i],pz=A[i+2],nx=A[i+3],nz=A[i+5];A[i]=x+px*c-pz*s;A[i+2]=z+px*s+pz*c;A[i+3]=nx*c-nz*s;A[i+5]=nx*s+nz*c;}}this.e.set('furn',m.a);}
  baseY(l,x,z){for(const f of this.furn){if(f.room!==l.room)continue;const[fx,fz,r]=this.at(f),c=Math.cos(r*Math.PI/2),s=Math.sin(r*Math.PI/2),dx=x-fx,dz=z-fz;if(Math.abs(dx*c+dz*s)<f.w/2&&Math.abs(dz*c-dx*s)<f.d/2)return f.parts[0][5];}
    for(const[a,b,c,d,,y]of FIXED)if(x>a&&x<c&&z>b&&z<d)return y;return 0;}
  pts(l){const[x,z,r]=this.at(l);if(!l.len)return[[x,z]];const n=l.type==='chain'?16:Math.max(4,Math.round(l.len*3));return Array.from({length:n},(_,i)=>{const q=(i/(n-1)-.5)*l.len;return[x+q*Math.cos(r*Math.PI/2),z+q*Math.sin(r*Math.PI/2)];});}
  bakeLamp(l){const P={spot:1.5,tower:1.5,strip:1.5,chain:1.5,floor:1.5,ring:1.6,drop:1.5}[l.type]||1.05;this.maps[l.id]=bake(this.pts(l),l.type==='spot'?3.6:5.2,P);}
  bakeAll(){if(!this.e)return;const q=this.lamps.slice(),run=this.run=(this.run||0)+1;const step=()=>{if(run!==this.run)return;const t=performance.now();while(q.length&&performance.now()-t<14)this.bakeLamp(q.shift());this.dirty=true;this.need();if(q.length)setTimeout(step,0);};step();}
  rebuild(){this.buildFurn();this.bakeAll();}

  /* Zustand */
  lin(e){const s=this._h.states[e];if(!s||s.state!=='on')return[0,0,0];const b=(s.attributes.brightness??200)/255,c=s.attributes.rgb_color||(s.attributes.color_temp_kelvin?kelvin(s.attributes.color_temp_kelvin):[255,190,120]);const k=.12+.88*Math.pow(b,1.4);return c.map(v=>srgb(v)*k);}
  members(r){return this.lamps.filter(l=>l.room===r.id);}
  info(r){const S=this._h.states,g=S[r.group],ms=this.members(r).filter(l=>S[l.entity]),on=g&&!['unavailable','unknown'].includes(g.state)?g.state==='on':ms.some(l=>S[l.entity].state==='on');
    let c=[0,0,0],w=0;for(const l of ms){const s=S[l.entity];if(s.state!=='on')continue;const b=s.attributes.brightness||128;(s.attributes.rgb_color||[255,200,140]).forEach((v,i)=>c[i]+=v*b);w+=b;}
    if(!w&&on){c=g?.attributes.rgb_color||[255,200,140];w=1;}
    const pct=on?Math.max(1,Math.round((g?.attributes.brightness??(w/Math.max(1,ms.filter(l=>S[l.entity].state==='on').length)))/2.55)):0;
    return{on,color:w?c.map(v=>v/w):null,pct,found:!!g||ms.length>0,na:g?.state==='unavailable',ids:g?[r.group]:ms.map(l=>l.entity)};}
  sync(first){const t=this.t;let n=0;for(const l of this.lamps){const segs=l.segs.length?l.segs.map(e=>this.lin(e)):null,main=this.lin(l.entity),mo=main[0]+main[1]+main[2]>0;this.goal[l.id]=segs&&mo&&segs.some(s=>s[0]+s[1]+s[2]>0)?segs:Array.from({length:5},()=>main);
      if(first||!this.cur[l.id])this.cur[l.id]=this.goal[l.id].map(c=>[...c]);}
    for(const r of this.rooms){const i=this.info(r),d=this.labels[r.id];if(i.on)n++;d.classList.toggle('on',i.on);d.style.setProperty('--c',i.color?css(i.color.map(v=>v+(255-v)*.12)):'');d.children[0].setAttribute('aria-checked',i.on);d.children[0].disabled=!i.found||i.na;
      d.querySelector('small').textContent=!i.found?t.nf:i.na?t.na:i.on?`${i.pct} %`:t.off;}
    this.q('.lit').textContent=t.lit(n);this.q('[data-a=off]').disabled=!n;this.dirty=true;this.t0=performance.now();if(this.sel&&!this.drag)this.panel();this.need();}
  svc(d,s,data){return this._h.callService(d,s,data);}
  toggle(r){const i=this.info(r);if(i.found)this.svc('light',i.on?'turn_off':'turn_on',{entity_id:i.ids});}
  allOff(){this.svc('light','turn_off',{entity_id:this.rooms.flatMap(r=>{const i=this.info(r);return i.on?i.ids:[];})});}

  /* Zeichnen nur bei Bedarf */
  need(){if(!this._raf&&this.isConnected&&this.e)this._raf=requestAnimationFrame(()=>{this._raf=0;this.frame();});}
  frame(){const now=performance.now(),dt=Math.min(60,now-(this.pt||now-16));this.pt=now;let more=false;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const k=calm?1:1-Math.exp(-dt/110);let ch=this.dirty;
    for(const l of this.lamps){const c=this.cur[l.id],g=this.goal[l.id];for(let s=0;s<5;s++)for(let i=0;i<3;i++){const d=g[s][i]-c[s][i];if(d){ch=true;if(Math.abs(d)<.004)c[s][i]=g[s][i];else{c[s][i]+=d*k;more=true;}}}}
    if(ch){this.lampMesh();this.e.light([...this.lamps.map(l=>({map:this.maps[l.id],c:[0,1,2].map(i=>this.cur[l.id].reduce((a,s)=>a+s[i],0)/5)})),...(this.dl||[])]);this.dirty=false;}
    if(this.cam){const e=this.e,c=this.cam,q=calm?1:1-Math.exp(-dt/170);let far=0;for(const f of['yaw','pitch','zoom','focus']){const d=c[f]-e[f];if(Math.abs(d)<.0015)e[f]=c[f];else{e[f]+=d*q;far=1;}}
      for(const i of[0,1]){e.pan[i]+=(c.pan[i]-e.pan[i])*q;if(Math.abs(c.pan[i]-e.pan[i])>.002)far=1;for(const j of[0,2]){const d=c.rect[i+j]-e.rect[i+j];e.rect[i+j]+=Math.abs(d)<.001?d:d*q;if(Math.abs(d)>=.001)far=1;}}if(!far)this.cam=null;else more=true;}
    this.e.draw();this.glow();this.place();if(more)this.need();else this.pt=0;}
  lampMesh(){const m=new Mesh(),G=[],glow=(x,y,z,c,s)=>{if(c[0]+c[1]+c[2]<.01)return;for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])G.push(x,y,z,u,v,c[0]*.5,c[1]*.5,c[2]*.5,s);};
    const BODY=[.2,.22,.25];for(const l of this.lamps){if(!this._h.states[l.entity])continue;const C=this.cur[l.id],p=this.pts(l),[x,z]=[this.at(l)[0],this.at(l)[1]],y=l.len||l.type==='spot'||l.type==='drop'?0:this.baseY(l,x,z);
      const lit=c=>c[0]+c[1]+c[2]>.01,mt=c=>lit(c)?[c.map(v=>v*2.6+.25*Math.max(...c)),9]:[[.5,.54,.6],0],a=C.reduce((q,s)=>q.map((v,i)=>v+s[i]/5),[0,0,0]),[mc,mk]=mt(a);
      switch(l.type){
        case'tower':m.lathe(x,z,0,[[.13,0],[.13,.03],[0,.03]],BODY);for(let i=0;i<5;i++){const[c,k]=mt(C[i]);m.box(x-.035,z-.035,x+.035,z+.035,.03+i*.27,.03+(i+1)*.27,c,k);glow(x,.17+i*.27,z,C[i].map(v=>v*.45),.55);}break;
        case'strip':{const Y=/tv_/.test(l.id)?.78:/sofa/.test(l.id)?.05:.06;p.forEach(([a1,b1],i)=>{const s=C[Math.min(4,i/p.length*5|0)],[c,k]=mt(s);const q=this.at(l)[2]*Math.PI/2,h=l.len/(p.length-1)/2+.005,hx=Math.cos(q)*h,hz=Math.sin(q)*h;m.slab(a1-hx,b1-hz,a1+hx,b1+hz,.04,Y,Y+.03,c,k);glow(a1,Y,b1,s.map(q=>q*.28),.42);});break;}
        case'chain':p.forEach(([a1,b1],i)=>{const s=C[Math.min(4,i/p.length*5|0)],[c,k]=mt(s),Y=.62-.16*Math.sin((i%4)/4*3.14159);m.lathe(a1,b1,Y,[[0,0],[.045,.045],[0,.09]],c,k,8);glow(a1,Y+.05,b1,s.map(q=>q*.6),.3);if(i){const o=p[i-1],Yo=.62-.16*Math.sin(((i-1)%4)/4*3.14159);m.slab(o[0],o[1],a1,b1,.012,(Y+Yo)/2+.085,(Y+Yo)/2+.095,BODY);}});break;
        case'spot':m.lathe(x,z,.004,[[.16,0],[.16,.012],[0,.012]],lit(a)?a.map(v=>v*.9+.1):[.4,.44,.5],lit(a)?9:0,20);glow(x,.12,z,a.map(v=>v*.45),.6);break;
        case'mushroom':m.lathe(x,z,y,[[.09,0],[.05,.05],[.04,.2]],mc.map(v=>v*.7),mk);m.lathe(x,z,y+.18,[[.17,0],[.16,.07],[.1,.14],[0,.17]],mc,mk);glow(x,y+.26,z,a,.7);break;
        case'go':m.lathe(x,z,y,[[.13,0],[.14,.05],[.1,.13],[0,.16]],mc,mk);glow(x,y+.1,z,a,.6);break;
        case'table':m.lathe(x,z,y,[[.07,0],[.07,.02],[.012,.03],[.012,.26]],BODY);m.lathe(x,z,y+.24,[[.11,0],[.1,.07],[0,.09]],mc,mk);glow(x,y+.28,z,a,.6);break;
        case'halo':m.lathe(x,z,y,[[.09,0],[.09,.03],[.02,.05],[.02,.12]],BODY);m.lathe(x,z,y+.1,[[0,0],[.1,.05],[.13,.13],[.1,.21],[0,.26]],mc,mk);glow(x,y+.23,z,a,.75);break;
        case'play':m.box(x-.035,z-.05,x+.035,z+.05,y,y+.28,BODY);m.box(x-.03,z-.056,x+.03,z+.056,y+.02,y+.26,mc,mk);glow(x,y+.15,z,a,.5);break;
        case'ring':m.lathe(x,z,1.02,[[.36,0],[.4,.03],[.36,.06],[.32,.03],[.36,0]],mc,mk,32);glow(x,1.05,z,a.map(v=>v*.8),1.0);break;
        case'drop':m.box(x-.006,z-.006,x+.006,z+.006,1.12,1.45,BODY);m.lathe(x,z,.86,[[0,0],[.1,.06],[.11,.13],[.03,.26],[0,.27]],mc,mk);glow(x,.98,z,a,.75);break;
        case'floor':m.lathe(x,z,0,[[.14,0],[.14,.03],[.014,.04],[.014,1.0]],BODY);m.lathe(x,z,.96,[[.18,0],[.13,.24],[0,.24]],mc,mk);glow(x,1.08,z,a,.85);break;
        default:m.lathe(x,z,y,[[.05,0],[.05,.06],[.03,.08]],BODY);m.lathe(x,z,y+.07,[[0,0],[.08,.04],[.1,.1],[.07,.18],[0,.2]],mc,mk);glow(x,y+.17,z,a,.65);}}
    this.e.set('lamps',m.a);this.e.set('glow',G,true);}

  /* Kamera und Layout */
  move(o){const e=this.e;if(!e)return;const c=this.cam||{yaw:e.yaw,pitch:e.pitch,zoom:e.zoom,focus:e.focus,pan:[...e.pan],rect:[...e.rect]};this.cam={...c,...o};this.need();}
  home(now){const w=this.clientWidth||1200,h=this.clientHeight||700,o={yaw:w>h*1.15?.98:.36,pitch:w>h*1.15?.86:.98,zoom:1,pan:[0,0]};if(!this.e)return;if(now){Object.assign(this.e,{...o,pan:[0,0]});}else this.move(o);}
  size(){if(!this.ready)return;const st=this.q('.stage');
    const top=this.getBoundingClientRect().top,fill=this.cfg.height||`${Math.max(460,innerHeight-Math.max(0,top))}px`;if(this._fh!==fill){this._fh=fill;st.style.height=fill;}
    const w=st.clientWidth,h=st.clientHeight;if(!w||!h)return;const nar=w<760;st.classList.toggle('narrow',nar);const hud=this.q('.hud'),pn=this.sel&&!this.edit;
    let x0=24,y0=92,x1=w-24,y1=h-26;st.classList.toggle('open',!!pn);const mid=!nar&&w<1000,md=!this.q('.media').hidden;st.classList.toggle('mid',mid);st.classList.toggle('tight',!nar&&w<1240);
    if(nar){y0=hud.offsetTop+hud.offsetHeight+30;y1=h-(pn?h*.5:md?170:84);}else{if(mid)y0=hud.offsetTop+hud.offsetHeight+30;if(mid&&md)y1=h-140;const cn=this.q('.corner');if(mid&&!cn.hidden)y1=Math.min(y1,h-cn.offsetHeight-34);if(this.cfg.cards?.length)x0=348;if(pn)x1=w-384;}
    if(this.edit){y0=nar?230:140;x0=24;y1=h-(nar?150:110);}
    this._bx=['.media','.top','.panel','.corner'].map(q=>this.q(q)).filter(n=>n.offsetWidth).map(n=>{const a=n.getBoundingClientRect(),b=st.getBoundingClientRect();return[a.left-b.left,a.top-b.top,a.right-b.left,a.bottom-b.top];});
    const rect=[x0/w,y0/h,Math.max(.1,(x1-x0)/w),Math.max(.1,(y1-y0)/h)];if(!this.sized){this.sized=true;this.home(true);if(this.e)this.e.rect=rect;this.rebuild();this.need();}else this.move({rect});}
  focus(id){if(!this.e)return;if(id){const p=this.zone(id);this.e.fpts=p.flatMap(([x,z])=>[[x,0,z],[x,H,z]]);this.move({focus:this.edit?.95:.6,zoom:1,pan:[0,0]});}else this.move({focus:0,zoom:1,pan:[0,0]});}
  place(){const e=this.e;if(!e?.cam)return;const L=[];for(const r of this.spots){if(this.labels[r.id].hidden)continue;const p=this.zone(r.id),b=bbox(p),c=r.at||[(b[0]+b[2])/2,(b[1]+b[3])/2],[x,y]=e.project(c[0],.5,c[1]),d=this.labels[r.id];d._w=d._w||d.offsetWidth;d._h=d.offsetHeight||48;L.push({d,x,y,w:d._w,h:d._h});}
    for(let k=0;k<6;k++)for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],ox=(a.w+b.w)/2+6-Math.abs(a.x-b.x),oy=(a.h+b.h)/2+6-Math.abs(a.y-b.y);if(ox>0&&oy>0){const s=a.y<=b.y?-1:1;a.y+=s*oy/2;b.y-=s*oy/2;}}
    const W=this.q('.stage').clientWidth;for(const l of L){l.x=Math.max(l.w/2+8,Math.min(W-l.w/2-8,l.x));l.d.style.transform=`translate(${l.x-l.w/2}px,${l.y-l.h/2}px)`;}
    const bx=this._bx||[];for(const l of L){const hit=!this.edit&&bx.some(b=>l.x-l.w/2<b[2]&&l.x+l.w/2>b[0]&&l.y-l.h/2<b[3]&&l.y+l.h/2>b[1]);l.d.classList.toggle('under',hit);}
    if(this.edit)for(const h of this.hs||[]){const[x,z]=this.at(h.o),y=h.o.parts?.3:.35,p=e.project(x,y,z);h.el.style.transform=`translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;}}
  roomAt(x,y){const f=this.e?.floorAt(x,y);return f&&this.rooms.find(r=>inPoly(f[0],f[1],this.zone(r.id)));}
  pointer(cv){const P=new Map();let mv=0,hold,pinch,last;const xy=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top];};
    cv.addEventListener('pointerdown',e=>{if(!this.e)return;cv.setPointerCapture(e.pointerId);P.set(e.pointerId,xy(e));mv=0;last=null;clearTimeout(hold);if(P.size===1){const p=xy(e);hold=setTimeout(()=>{if(mv<8&&P.size===1){const r=this.roomAt(...p);if(r){mv=99;this.edit?this.editRoom(r.id):this.open(r.id);}}},450);}else mv=99;pinch=null;});
    cv.addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;const o=P.get(e.pointerId),n=xy(e),dx=n[0]-o[0],dy=n[1]-o[1];P.set(e.pointerId,n);mv+=Math.abs(dx)+Math.abs(dy);const c=this.cam||this.e;
      if(P.size===1&&mv>=8)this.move({yaw:c.yaw-dx*.006,pitch:Math.max(.35,Math.min(1.5,c.pitch+dy*.005))});
      else if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)this.move({zoom:Math.max(.7,Math.min(5,c.zoom*d/pinch)),pan:[c.pan[0]+dx/cv.clientWidth,c.pan[1]-dy/cv.clientHeight]});pinch=d;}});
    const up=e=>{if(!P.has(e.pointerId))return;P.delete(e.pointerId);clearTimeout(hold);pinch=null;if(e.type==='pointerup'&&mv<8&&!P.size){const r=this.roomAt(...xy(e));if(this.edit){if(r)this.editRoom(r.id);}else if(r)this.toggle(r);else this.close();}};
    cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
    cv.addEventListener('wheel',e=>{if(!this.e)return;e.preventDefault();const c=this.cam||this.e;this.move({zoom:Math.max(.7,Math.min(5,c.zoom*Math.exp(-e.deltaY*.0012)))});},{passive:false});}

  /* Raumdetails */
  open(id){this.sel=id;this.tgt=null;this.sig='';this.panel();this.focus(id);this.size();}
  close(){if(!this.sel)return;this.sel=null;this.q('.panel').hidden=true;for(const d of Object.values(this.labels))d.classList.remove('sel');this.focus(null);this.size();}
  label(l,r){const n=this._h.states[l.entity]?.attributes.friendly_name||l.entity;return n.startsWith(r.name+' ')?n.slice(r.name.length+1):n;}
  panel(){const r=this.rooms.find(r=>r.id===this.sel),t=this.t,S=this._h.states,el=this.q('.panel'),i=this.info(r);for(const x of this.rooms)this.labels[x.id].classList.toggle('sel',x.id===r.id);
    const ls=this.members(r).filter(l=>S[l.entity]),tg=ls.find(l=>l.id===this.tgt),ids=tg?[tg.entity]:i.ids,st=S[ids[0]],on=tg?st.state==='on':i.on,at=st?.attributes||{};
    const modes=[...new Set((tg||S[r.group]?[st]:ls.map(l=>S[l.entity])).flatMap(s=>s?.attributes.supported_color_modes||[]))],hasC=modes.some(m=>['hs','xy','rgb','rgbw','rgbww'].includes(m)),hasT=modes.includes('color_temp'),dim=modes.some(m=>m!=='onoff');
    const sc=Object.keys(S).filter(e=>e.startsWith(`scene.${r.slug}_`)).map(e=>{const n=S[e].attributes.name||S[e].attributes.friendly_name||e;return[e,n.startsWith(r.name+' ')?n.slice(r.name.length+1):n];});
    const mn=at.min_color_temp_kelvin||2000,mx=at.max_color_temp_kelvin||6500,sig=[r.id,this.tgt,hasC,hasT,dim,ls.length,sc.length].join();
    if(sig!==this.sig){this.sig=sig;const top=el.querySelector('.scroll')?.scrollTop||0;
      const sl=(k,n,a,b)=>`<label class="sl ${k}"><span>${n}<output></output></span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${k==='temp'?50:1}"></label>`;
      el.innerHTML=`<header><h2>${esc(r.name)}</h2><button class="x" aria-label="${t.close}">${svg('close')}</button></header><div class="scroll"><dl></dl>
        <div class="ctl">${dim?sl('bri',t.bright,1,100):''}${hasT?sl('temp',t.white,mn,mx):''}${hasC?sl('hue',t.color,0,360):''}</div>
        ${sc.length?`<h3>${t.scenes}</h3><div class="sc">${sc.map(([e,n])=>`<button data-s="${esc(e)}">${esc(n)}</button>`).join('')}</div>`:''}
        <h3>${t.lamps}</h3><ul><li data-l=""><button class="rk" role="switch" aria-label="${t.whole}"><i></i></button><button class="pk">${t.whole}<small></small></button></li>
        ${ls.map(l=>`<li data-l="${l.id}"><button class="rk" role="switch" aria-label="${esc(this.label(l,r))}"><i></i></button><button class="pk">${esc(this.label(l,r))}<small></small></button></li>`).join('')}</ul></div>`;
      const ti=el.querySelector('.temp input');if(ti)ti.style.setProperty('--g',`linear-gradient(90deg,${[0,.25,.5,.75,1].map(q=>css(kelvin(mn+(mx-mn)*q))).join(',')})`);
      el.querySelector('.scroll').scrollTop=top;el.querySelector('.x').onclick=()=>this.close();
      el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>this.svc('scene','turn_on',{entity_id:b.dataset.s}));
      el.querySelectorAll('li').forEach(li=>{const l=ls.find(l=>l.id===li.dataset.l);li.children[0].onclick=()=>l?this.svc('light',this._h.states[l.entity].state==='on'?'turn_off':'turn_on',{entity_id:l.entity}):this.toggle(r);li.children[1].onclick=()=>{this.tgt=l?l.id:null;this.panel();};});
      el.querySelectorAll('input').forEach(n=>{n.oninput=()=>{this.drag=true;this.lblS(n);this.push(n);};n.onchange=()=>{this.push(n,true);clearTimeout(this._dr);this._dr=setTimeout(()=>{this.drag=false;if(this.sel)this.panel();},900);};});}
    const dl=el.querySelector('dl'),cr=this.climRow(r.id);if(dl.innerHTML!==cr)dl.innerHTML=cr;
    this.ids=ids;const c=on?(tg?at.rgb_color||[255,200,140]:i.color):null;el.style.setProperty('--c',c?css(c):'#6d7f93');
    const set=(k,v)=>{const n=el.querySelector(`[data-k=${k}]`);if(n){n.value=v;this.lblS(n);}};set('bri',on?Math.max(1,Math.round((at.brightness??i.pct*2.55)/2.55)):1);if(!on){const o=el.querySelector('.bri output');if(o)o.textContent=t.off;}
    const T=at.color_temp_kelvin;set('temp',T||(mn+mx)/2);if(!T){const o=el.querySelector('.temp output');if(o)o.textContent='';}set('hue',at.hs_color?.[0]||0);
    el.querySelectorAll('li').forEach(li=>{const l=ls.find(l=>l.id===li.dataset.l),s=l?S[l.entity]:null,o=l?s.state==='on':i.on,cc=l?s.attributes.rgb_color||[255,200,140]:i.color;li.classList.toggle('on',o);li.classList.toggle('cur',(l?.id||null)===(this.tgt||null));li.style.setProperty('--c',o&&cc?css(cc):'');li.children[0].setAttribute('aria-checked',o);li.children[0].disabled=l?s.state==='unavailable':!i.found||i.na;li.children[1].setAttribute('aria-pressed',(l?.id||null)===(this.tgt||null));
      li.querySelector('small').textContent=l&&s.state==='unavailable'?t.na:!o?t.off:l?(s.attributes.brightness!=null?`${Math.max(1,Math.round(s.attributes.brightness/2.55))} %`:t.on):`${i.pct} %`;});
    el.hidden=false;}
  lblS(n){const k=n.dataset.k,p=(n.value-n.min)/(n.max-n.min)*100;n.style.setProperty('--p',p+'%');const o=n.parentElement.querySelector('output');if(o)o.textContent=k==='bri'?`${n.value} %`:k==='temp'?`${n.value} K`:'';}
  push(n,end){const k=n.dataset.k,ids=this.ids,go=()=>{this.pend[k]=0;this.lastP=Date.now();const v=+n.value;this.svc('light','turn_on',{entity_id:ids,...(k==='bri'?{brightness_pct:v}:k==='temp'?{color_temp_kelvin:v}:{hs_color:[v,90]})});};
    clearTimeout(this.pend[k]);if(end||Date.now()-(this.lastP||0)>250)go();else this.pend[k]=setTimeout(go,250);}

  /* Einrichten */
  setEdit(on){this.close();this.edit=on;const b=this.q('.bar'),t=this.t;this.q('.stage').classList.toggle('edit',on);b.hidden=!on;this.media();this.fsel=null;this.insp();if(!on){this.q('.handles').replaceChildren();this.hs=[];this.focus(null);this.home();this.size();return;}
    b.innerHTML=`<div class="tabs">${this.spots.map(r=>`<button data-r="${r.id}">${esc(r.name)}</button>`).join('')}</div><p>${t.edith}</p><div class="csel"></div><div class="act"><button data-x="swap">${t.swap}</button><button data-x="reset">${t.reset}</button><button data-x="done" class="pri">${t.done}</button></div><p class="sv" aria-live="polite"></p>`;
    b.onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.r)this.editRoom(d.r);if(d.x==='done')this.setEdit(false);if(d.x==='swap'){this.lay.swap=!this.lay.swap;this.after();this.editRoom(this.er);}
      if(d.x==='reset'){for(const o of[...this.lamps,...this.furn])if(o.room===this.er)delete this.lay.pos[o.id];this.furn=this.furn.filter(f=>f.room!==this.er).concat(FURN.filter(f=>f.room===this.er));this.keepFurn();this.setFurn();this.after();this.editRoom(this.er);}};
    this.move({pitch:1.32,yaw:0});this.size();this.editRoom('wohnzimmer');}
  after(){this.rebuild();this.save();}
  editRoom(id){this.er=id;this.fsel=null;this.focus(id);this.q('.bar').querySelectorAll('[data-r]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.r===id));this.handles();this.insp();this.climEdit();}
  handles(){const id=this.er,w=this.q('.handles');w.replaceChildren();const r=this.spots.find(r=>r.id===id);
    this.hs=[...this.furn.filter(f=>f.room===id),...this.lamps.filter(l=>l.room===id)].map(o=>{const el=document.createElement('button');el.className='h '+(o.parts?'f':'l')+(o.id===this.fsel?' cur':'');el.innerHTML=`<i></i><span>${esc(o.name||this.label(o,r))}</span>`;let g=null,m=0;
      el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);const b=this.q('canvas').getBoundingClientRect(),f=this.e.floorAt(e.clientX-b.left,e.clientY-b.top,.3),p=this.at(o);if(!f)return;g=[f[0]-p[0],f[1]-p[1],e.clientX,e.clientY];m=0;el.classList.add('d');};
      el.onpointermove=e=>{if(!g)return;m=Math.max(m,Math.hypot(e.clientX-g[2],e.clientY-g[3]));if(m<6)return;const b=this.q('canvas').getBoundingClientRect(),f=this.e.floorAt(e.clientX-b.left,e.clientY-b.top,.3);if(f)this.put(o,f[0]-g[0],f[1]-g[1]);};
      el.onpointerup=el.onpointercancel=e=>{if(!g)return;g=null;el.classList.remove('d');if(m<6&&(o.parts||o.len)){if(e.type==='pointerup'){this.fsel=this.fsel===o.id?null:o.id;this.handles();this.insp();}return;}this.after();};
      el.onkeydown=e=>{const d={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.key],p=this.at(o);if(d){e.preventDefault();this.put(o,p[0]+d[0],p[1]+d[1]);this.after();}else if(e.key==='r'){this.put(o,p[0],p[1],p[2]+5/90);this.after();}};
      w.append(el);return{o,el};});this.need();}
  put(o,x,z,rot){const b=bbox(this.zone(o.room)),p=this.at(o),r=rot??p[2];const cs=Math.abs(Math.cos(r*Math.PI/2)),sn=Math.abs(Math.sin(r*Math.PI/2)),ow=o.parts?o.w:o.len||.12,od=o.parts?o.d:o.len?0:.12;const w=(cs*ow+sn*od)/2,d=(sn*ow+cs*od)/2;
    const cl=(v,a,c,q)=>a+q>c-q?(a+c)/2:Math.max(a+q,Math.min(c-q,v));x=cl(x,b[0],b[2],w);z=cl(z,b[1],b[3],d);this.lay.pos[o.id]=[+((x-b[0])/(b[2]-b[0])).toFixed(4),+((z-b[1])/(b[3]-b[1])).toFixed(4),+(((r%4)+4)%4).toFixed(4)];
    if(o.parts)this.buildFurn();else this.bakeLamp(o);this.dirty=true;this.need();}
  async load(){let v;const ws=m=>this._h.callWS(m);for(const s of['system','user'])if(!v)try{v=(await ws({type:`frontend/get_${s}_data`,key:KEY}))?.value;}catch(e){}
    if(!v)try{v=JSON.parse(localStorage.getItem(KEY));}catch(e){}
    if(v?.pos){this.lay={swap:!!v.swap,pos:{...v.pos},...(Array.isArray(v.furn)?{furn:v.furn}:{}),...(v.clim?{clim:v.clim}:{})};this.setFurn();this.mapClimate();this.climate();if(this.sized)this.rebuild();this.dirty=true;this.need();}}
  save(){clearTimeout(this._sv);this._sv=setTimeout(async()=>{const value=JSON.parse(JSON.stringify(this.lay));let w='local';try{localStorage.setItem(KEY,JSON.stringify(value));}catch(e){}
    for(const[s,n]of[['system','sys'],['user','user']])try{await this._h.callWS({type:`frontend/set_${s}_data`,key:KEY,value});w=n;break;}catch(e){}
    const p=this.q('.sv');if(p)p.textContent=this.t.saved[w];},500);}

  clock(){if(this._sk){this.day();if(this.isConnected)this.kiosk();}this.nightTick();this.alarmTick();if(!this.scrub&&this._ay)this.arc();const l=this.loc,d=this.now(),h12=this.h12;this.q('time').textContent=d.toLocaleTimeString(l,{hour:'2-digit',minute:'2-digit',hour12:h12});this.q('.date').textContent=d.toLocaleDateString(l,{weekday:'long',day:'numeric',month:'long'});
    const dk=d.toDateString();if(this._dk!==dk){this._dk=dk;if(this.clim)this.weather();}if(this.until)this.adguard();}
  // Schilder wachsen und schrumpfen: während der Animation laufend neu messen, damit sie am Raum bleiben
  relabel(){const end=performance.now()+480,go=()=>{for(const d of Object.values(this.labels))d._w=0;this.place();if(performance.now()<end&&this.isConnected)this._rl=requestAnimationFrame(go);};cancelAnimationFrame(this._rl);go();}
  wake(){const st=this.q('.stage');if(st.classList.contains('idle')){st.classList.remove('idle');this.relabel();}clearTimeout(this._id);const m=+this.cfg.idle_seconds;if(m>0)this._id=setTimeout(()=>{if(this.edit||this.touching)return this.wake();this.close();this.agMenu(false);this.sunBack();this.home();st.classList.add('idle');this.relabel();},m*1000);}
  // Ruhezeit zählt ab dem Loslassen: solange ein Finger liegt, bleibt alles wach
  get touching(){return this.pd?.size>0&&Date.now()-this._pt<60000;}
}
if(!customElements.get('wohnung-3d-card')){customElements.define('wohnung-3d-card',Wohnung3dCard);(window.customCards=window.customCards||[]).push({type:'wohnung-3d-card',name:'Wohnung 3D',description:'3D map of the apartment with Hue light switches'});}
