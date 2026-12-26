/* ---------- Wetter, Raumklima, Medien, AdGuard ---------- */
const XT={de:{temp:'Temperatur',co2:'CO₂',hum:'Feuchte',auto:'Automatisch',none:'Keiner',vent:'lüften',prev:'Zurück',next:'Weiter',play:'Wiedergabe',pause:'Pause',cycle:'Nächstes Gerät',ag:'AdGuard aktiv',agp:'AdGuard pausiert',agu:s=>`AdGuard pausiert bis ${s}`,agna:'AdGuard nicht erreichbar',agt:'Werbeblocker pausieren',m:[['5 Minuten','00:05:00'],['30 Minuten','00:30:00'],['1 Stunde','01:00:00']],inf:'Bis ich ihn einschalte',res:'Wieder einschalten',today:'Heute',nf:'Keine Vorhersage verfügbar',
  w:{'clear-night':'Klare Nacht',cloudy:'Bewölkt',exceptional:'Aussergewöhnlich',fog:'Nebel',hail:'Hagel',lightning:'Gewitter','lightning-rainy':'Gewitter mit Regen',partlycloudy:'Teilweise bewölkt',pouring:'Starkregen',rainy:'Regen',snowy:'Schnee','snowy-rainy':'Schneeregen',sunny:'Sonnig',windy:'Windig','windy-variant':'Windig'}},
 en:{temp:'Temperature',co2:'CO₂',hum:'Humidity',auto:'Automatic',none:'None',vent:'open a window',prev:'Previous',next:'Next',play:'Play',pause:'Pause',cycle:'Next player',ag:'AdGuard on',agp:'AdGuard paused',agu:s=>`AdGuard paused until ${s}`,agna:'AdGuard unavailable',agt:'Pause ad blocking',m:[['5 minutes','00:05:00'],['30 minutes','00:30:00'],['1 hour','01:00:00']],inf:'Until I turn it on',res:'Turn back on',today:'Today',nf:'No forecast available',
  w:{'clear-night':'Clear night',cloudy:'Cloudy',exceptional:'Exceptional',fog:'Fog',hail:'Hail',lightning:'Thunderstorm','lightning-rainy':'Thunderstorm with rain',partlycloudy:'Partly cloudy',pouring:'Heavy rain',rainy:'Rain',snowy:'Snow','snowy-rainy':'Sleet',sunny:'Sunny',windy:'Windy','windy-variant':'Windy'}}};
/* Bereiche ohne Hue-Licht: erscheinen auf der Karte nur, wenn ein Klimasensor zugeordnet ist */
const SPOTS=[{id:'kueche',de:'Küche',en:'Kitchen',zone:'wohnen',at:[9.5,2.3],re:/k(ü|ue|u)che|kitchen/i},{id:'bad',de:'Bad',en:'Bathroom',zone:'du',at:[6.3,-7.7],re:/\bbad(ezimmer)?\b|bathroom/i},{id:'du',de:'Bad 2',en:'Bathroom 2',zone:'bad',at:[4.0,-6.6],re:/dusche|shower|g(ä|ae|a)ste-?_?wc/i}];
const OUT=/outdoor|outside|au(ss|ß)en|balkon|balcon|terrass|ext(é|e)rie/i;
const CLOUD='M7 19h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 12.1 3.5 3.5 0 0 0 7 19z',CLOUDUP='M7 15.5h10a3.8 3.8 0 0 0 .6-7.55A5.8 5.8 0 0 0 6.2 9 3.3 3.3 0 0 0 7 15.5z';
const wi=c=>{const P=(d,k)=>`<path class="${k}" d="${d}"/>`,sun='<circle class="s" cx="12" cy="12" r="4.4"/>'+P('M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M5.4 18.6l1.5-1.5M17.1 6.9l1.5-1.5','sl'),up=P(CLOUDUP,'c');
  const g={sunny:sun,'clear-night':P('M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z','m'),cloudy:P(CLOUD,'c'),partlycloudy:'<circle class="s" cx="16.2" cy="7.8" r="3.6"/>'+P('M16.2 1.6v1.2M22.4 7.8h-1.2M20.6 3.4l-.9.9M11.8 3.4l.9.9','sl')+P(CLOUD,'c'),
    rainy:up+P('M9 18.2l-.9 2.6M13 18.2l-.9 2.6M17 18.2l-.9 2.6','r'),pouring:up+P('M7.6 17.6l-1.3 4M11 17.6l-1.3 4M14.4 17.6l-1.3 4M17.8 17.6l-1.3 4','r'),snowy:up+P('M8 18.6v.01M12 18.6v.01M16 18.6v.01M10 21.6v.01M14 21.6v.01','n'),'snowy-rainy':up+P('M9 18.2l-.9 2.6M16.6 18.2l-.9 2.6','r')+P('M12.4 18.6v.01M12.4 21.6v.01','n'),
    hail:up+P('M8 18.8v.01M12 20.8v.01M16 18.8v.01','n'),lightning:up+P('M12.8 13.2l-2.8 4.6h3.6l-2.4 4.4','l'),'lightning-rainy':up+P('M12.8 13.2l-2.8 4.6h3.6l-2.4 4.4','l')+P('M7.4 18.2l-.9 2.6M18 18.2l-.9 2.6','r'),fog:up+P('M5 18.6h14M7.5 21.6h9','f'),windy:P('M3 9h11a2.6 2.6 0 1 0-2.6-2.6M3 13h16a2.6 2.6 0 1 1-2.6 2.6M3 17h7a2.2 2.2 0 1 1-2.2 2.2','f')};
  g['windy-variant']=g.windy;return`<svg class="wi" viewBox="0 0 24 24" aria-hidden="true">${g[c]||P('M12 4v10M12 19v.01','sl')}</svg>`;};
const MI={prev:'M18 6l-8 6 8 6zM7 6v12',next:'M6 6l8 6-8 6zM17 6v12',play:'M8 5l11 7-11 7z',pause:'M8.5 5v14M15.5 5v14',shield:'M12 3l7 2.6v5.6c0 4.4-2.9 7.8-7 9.6-4.1-1.8-7-5.2-7-9.6V5.6z'};
Object.assign(ICON,MI);

const Extras=Base=>class extends Base{
  get x(){return XT[this.lang];}
  num(v,d=0){return Number(v).toLocaleString(this.loc,{minimumFractionDigits:d,maximumFractionDigits:d});}
  ok(e){const s=this._h.states[e];return s&&s.state!==''&&!isNaN(s.state)?s:null;}

  /* Raumklima: Einrichten > YAML > Bereich in Home Assistant > Name. Netatmo hat Vorrang. */
  area(e){const h=this._h,n=h.entities?.[e];return n?.area_id||h.devices?.[n?.device_id]?.area_id||null;}
  cand(dc){const h=this._h;return Object.keys(h.states).filter(e=>e.startsWith('sensor.')&&h.states[e].attributes.device_class===dc&&!h.entities?.[e]?.entity_category&&!h.entities?.[e]?.hidden);}
  mapClimate(){const h=this._h;this.clim={};const key={temperature:'t',carbon_dioxide:'c',humidity:'h'},yml={t:'temperature',c:'co2',h:'humidity'};
    const net=e=>h.entities?.[e]?.platform==='netatmo',txt=e=>[e,h.states[e].attributes.friendly_name,h.devices?.[h.entities?.[e]?.device_id]?.name_by_user,h.devices?.[h.entities?.[e]?.device_id]?.name].join(' ');
    // Netatmo-Aussenmodul am Gerätetyp erkennen, unabhängig von Name und Bereich
    const outM=e=>net(e)&&/outdoor module|NAModule1/i.test(h.devices?.[h.entities[e].device_id]?.model||'');
    for(const[dc,k]of Object.entries(key)){const list=this.cand(dc).filter(e=>!/feels|gef(ü|ue|u)hlt|dew|taupunkt|apparent/i.test(txt(e)));for(const r of this.spots){const o=this.clim[r.id]=this.clim[r.id]||{},set=this.lay.clim?.[r.id]?.[k],y=this.cfg.rooms?.[r.id]?.[yml[k]];
        if(set==='-')continue;if(set||y){o[k]=set||y;continue;}
        const ar=(r.group&&this.area(r.group))||Object.values(h.areas||{}).find(a=>a.name===r.name||r.re?.test(a.name))?.area_id,re=r.re||new RegExp(`${r.name}|${r.slug}`,'i');
        const best=list.filter(e=>r.id==='balkon'||!outM(e)).map(e=>{const a=this.area(e),hit=ar&&a===ar?4:a&&r.id!=='balkon'?0:re.test(txt(e))?2:r.id==='balkon'&&net(e)&&(outM(e)||OUT.test(txt(e)))?1:0;return[hit?hit+(net(e)?10:0):0,e];}).filter(q=>q[0]).sort((a,b)=>b[0]-a[0])[0];if(best)o[k]=best[1];}}}
  reading(id){const o=this.clim?.[id]||{},t=this.ok(o.t),c=this.ok(o.c),u=this.ok(o.h),v=c?+c.state:null;
    return{t:t&&`${this.num(t.state,1)}°`,c:v!=null?`${this.num(v)} ppm`:null,h:u&&`${this.num(u.state)} %`,lv:v==null?'':v>2000?'bad':v>1000?'mid':'good'};}
  climate(){for(const r of this.spots){const d=this.labels[r.id],q=this.reading(r.id),el=d.querySelector('.cl'),html=(q.t?`<span>${q.t}</span>`:'')+(q.c?`<span class="co ${q.lv}">${q.c}</span>`:'');if(el.innerHTML!==html){el.innerHTML=html;d._w=0;}
      if(!r.group)d.hidden=!html;}
    this.need();}
  climRow(id){const q=this.reading(id),x=this.x;return[q.t&&`<div><dt>${x.temp}</dt><dd>${q.t}C</dd></div>`,q.c&&`<div class="co ${q.lv}"><dt>${x.co2}</dt><dd>${q.c}${q.lv!=='good'?`, ${x.vent}`:''}</dd></div>`,q.h&&`<div><dt>${x.hum}</dt><dd>${q.h}</dd></div>`].filter(Boolean).join('');}
  climEdit(){const el=this.q('.csel'),x=this.x,S=this._h.states;if(!el)return;const set=this.lay.clim?.[this.er]||{};
    el.innerHTML=[['t','temperature',x.temp],['c','carbon_dioxide',x.co2]].map(([k,dc,n])=>`<label>${n}<select data-k="${k}"><option value="">${x.auto}</option><option value="-">${x.none}</option>${this.cand(dc).map(e=>`<option value="${esc(e)}">${esc(S[e].attributes.friendly_name||e)}</option>`).join('')}</select></label>`).join('');
    el.querySelectorAll('select').forEach(s=>{s.value=set[s.dataset.k]||'';s.onchange=()=>{const c=this.lay.clim=this.lay.clim||{};c[this.er]={...c[this.er],[s.dataset.k]:s.value||undefined};this.mapClimate();this.climate();this.save();};});}

  /* Wetter */
  async subWx(){this.unWx();const s=this._h.states[this.wx],cn=this._h.connection;if(!s||!cn?.subscribeMessage)return;const f=s.attributes.supported_features||0,type=f&1?'daily':f&4?'twice_daily':f&2?'hourly':null;if(!type)return;
    const tk=this._wt={};try{const u=await cn.subscribeMessage(m=>{this.fc=m.forecast||[];this.weather();},{type:'weather/subscribe_forecast',forecast_type:type,entity_id:this.wx});if(this._wt!==tk)u();else this._wu=u;}catch(e){console.warn('wohnung-3d: forecast',e);}}
  unWx(){this._wt=null;try{Promise.resolve(this._wu?.()).catch(()=>{});}catch(e){}this._wu=null;}
  days(){const m=new Map(),k=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;for(const f of this.fc||[]){const d=new Date(f.datetime),q=m.get(k(d))||{d,i:[]};q.i.push(f);m.set(k(d),q);}
    const now=new Date(),t0=new Date(now.getFullYear(),now.getMonth(),now.getDate()),all=[...m.values()].map(q=>{const day=q.i.filter(f=>f.is_daytime!==false),mid=(day.length?day:q.i)[Math.floor((day.length||q.i.length)/2)];return{d:q.d,c:mid.condition,hi:Math.max(...q.i.map(f=>f.temperature)),lo:Math.min(...q.i.map(f=>f.templow??f.temperature))};});
    return{today:all.find(q=>k(q.d)===k(now)),next:all.filter(q=>q.d>=new Date(t0.getTime()+79200000)&&k(q.d)!==k(now)).slice(0,5)};}
  weather(){const el=this.q('.wx'),s=this._h.states[this.wx],x=this.x;if(!s||s.state==='unavailable'){el.innerHTML='';return;}const{today,next}=this.days(),r=v=>`${this.num(Math.round(v))}°`,a=s.attributes,l=this.loc;
    const html=`<div class="now">${wi(s.state)}<div><b>${a.temperature!=null?r(a.temperature):''}</b><span>${x.w[s.state]||esc(s.state)}</span>${today?`<span class="hl">${r(today.hi)} <i>${r(today.lo)}</i></span>`:''}</div></div>${next.length?`<ol>${next.map(q=>`<li><span>${q.d.toLocaleDateString(l,{weekday:'short'}).replace('.','')}</span>${wi(q.c)}<span class="hl"><span class="vh">${x.w[q.c]||''}</span>${r(q.hi)} <i>${r(q.lo)}</i></span></li>`).join('')}</ol>`:''}`;
    if(this._wh!==html){this._wh=html;el.innerHTML=html;this.size();}}

  /* Medien */
  players(){const S=this._h.states,l=this.cfg.media_players||Object.keys(S).filter(e=>e.startsWith('media_player.')),k={playing:0,buffering:1,paused:2};
    return l.filter(e=>S[e]&&S[e].state in k&&!this._h.entities?.[e]?.hidden).sort((a,b)=>k[S[a].state]-k[S[b].state]||new Date(S[b].last_changed||0)-new Date(S[a].last_changed||0));}
  media(){const el=this.q('.media'),l=this.players(),x=this.x,was=el.hidden;if(!l.includes(this.mp))this.mp=null;const e=this.mp||l[0];el.hidden=!e||this.edit;if(e){const s=this._h.states[e],a=s.attributes,f=a.supported_features||0,play=s.state!=='paused',name=a.friendly_name||e,ti=a.media_title||a.app_name||a.source||name,su=a.media_artist||a.media_series_title||a.media_channel||a.media_album_name||'',pic=a.entity_picture;
      const b=(k,ic,n,on)=>`<button data-m="${k}" aria-label="${n}"${on?'':' disabled'}>${svg(ic)}</button>`;
      const html=`<div class="tr">${pic?`<img alt="" src="${esc(this._h.hassUrl?this._h.hassUrl(pic):pic)}">`:''}<div><b>${esc(ti)}</b>${su?`<span>${esc(su)}</span>`:''}${l.length>1?`<button class="who" data-m="cycle" aria-label="${x.cycle}: ${esc(name)}"><em>${esc(name)}</em><i>${l.indexOf(e)+1}/${l.length}</i></button>`:ti!==name?`<span class="dv">${esc(name)}</span>`:''}</div></div><div class="mb">${b('prev','prev',x.prev,f&16)}${b('pp',play?'pause':'play',play?x.pause:x.play,play?f&(1|4096):f&16384)}${b('next','next',x.next,f&32)}</div>`;
      if(this._mh!==html){this._mh=html;const fo=this.shadowRoot.activeElement?.dataset?.m;el.innerHTML=html;if(fo)el.querySelector(`[data-m=${fo}]`)?.focus();const im=el.querySelector('img');if(im)im.onerror=()=>im.remove();}
      el.onclick=v=>{const m=v.target.closest('button')?.dataset.m;if(!m)return;if(m==='cycle'){this.mp=l[(l.indexOf(e)+1)%l.length];return this.media();}
        this.mp=e;this.svc('media_player',m==='prev'?'media_previous_track':m==='next'?'media_next_track':play?(f&1?'media_pause':'media_stop'):'media_play',{entity_id:e});};}
    if(was!==el.hidden)this.size();}

  /* AdGuard */
  findAg(){const h=this._h,E=h.entities||{},c=this.cfg.adguard;if(c===false)return null;return c||Object.keys(h.states).find(e=>e.startsWith('switch.')&&E[e]?.platform==='adguard'&&E[e].translation_key==='protection')||Object.keys(h.states).find(e=>/^switch\.adguard.*(protection|schutz)/.test(e))||null;}
  adguard(){const b=this.q('[data-a=ag]'),x=this.x,s=this.ag&&this._h.states[this.ag];b.hidden=!s;if(!s)return;const on=s.state==='on',na=!['on','off'].includes(s.state);if(on&&this._ago==='off')this.until=0;if(this.until&&Date.now()>this.until+60000)this.until=0;
    const tx=na?x.agna:on?x.ag:this.until?x.agu(new Date(this.until).toLocaleTimeString(this.loc,{hour:'2-digit',minute:'2-digit',hour12:this.h12})):x.agp;b.disabled=na;b.classList.toggle('warn',!on&&!na);b.querySelector('span').textContent=tx;b.setAttribute('aria-label',tx);if(this._ago!==s.state){this._ago=s.state;this.agMenu(false);}}
  agMenu(show){const el=this.q('.agm'),x=this.x,b=this.q('[data-a=ag]');el.hidden=!show;b.setAttribute('aria-expanded',!!show);if(!show)return;const on=this._h.states[this.ag].state==='on',timed=!!this._h.services?.adguard?.pause_protection;
    el.innerHTML=on?`<b>${x.agt}</b>${timed?x.m.map(([n,d])=>`<button data-d="${d}">${n}</button>`).join(''):''}<button data-d="inf">${x.inf}</button>`:`<button data-d="on">${x.res}</button>`;
    el.onclick=async e=>{const d=e.target.closest('button')?.dataset.d;if(!d)return;this.agMenu(false);b.focus();if(d==='on')this.svc('switch','turn_on',{entity_id:this.ag});else if(d==='inf')this.svc('switch','turn_off',{entity_id:this.ag});
      else{const[h,m]=d.split(':');try{await this.svc('adguard','pause_protection',{duration:d});this.until=Date.now()+(h*60+ +m)*60000;this.adguard();}catch(err){console.warn('wohnung-3d: adguard',err);}}};}

  initX(){this.ag=this.findAg();this.mapClimate();this.climate();this.weather();this.media();this.adguard();}
  updX(o,h){const n=Object.keys(h.states).length;if(o.entities!==h.entities||o.devices!==h.devices||o.areas!==h.areas||n!==this._n){this._n=n;this._mp=Object.keys(h.states).filter(e=>e.startsWith('media_player.'));if(!this.ag)this.ag=this.findAg();this.mapClimate();this.climate();this.media();this.adguard();this.weather();}
    const ch=e=>e&&o.states[e]!==h.states[e];if(Object.values(this.clim).some(c=>ch(c.t)||ch(c.c)||ch(c.h))){this.climate();if(this.sel&&!this.drag)this.panel();}
    if(this._mp?.some(ch))this.media();if(ch(this.ag))this.adguard();if(ch(this.wx))this.weather();}
};
