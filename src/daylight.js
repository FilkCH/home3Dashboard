/* ---------- Tageslicht: Sonnenstand am Standort von Home Assistant, Himmel, Licht durch die Fenster ----------
   Oben im Plan ist Norden, der Balkon liegt im Süden: Osten = +x, Süden = +z. */
const RAD=Math.PI/180;
function sunAt(ms,lat,lon){const n=ms/864e5+2440587.5-2451545,g=(357.528+.9856003*n)*RAD,l=(280.46+.9856474*n+1.915*Math.sin(g)+.02*Math.sin(2*g))*RAD,e=23.439*RAD,
    dec=Math.asin(Math.sin(e)*Math.sin(l)),ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),ha=((18.697374558+24.06570982441908*n)*15+lon)*RAD-ra,p=lat*RAD;
  return{el:Math.asin(Math.sin(p)*Math.sin(dec)+Math.cos(p)*Math.cos(dec)*Math.cos(ha))/RAD,
    az:(Math.atan2(-Math.sin(ha)*Math.cos(dec),Math.sin(dec)*Math.cos(p)-Math.cos(dec)*Math.sin(p)*Math.cos(ha))/RAD+360)%360};}
const step=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Anteil direkter Sonne je Wetterlage
const CLEAR={sunny:1,'clear-night':1,windy:.85,partlycloudy:.7,'windy-variant':.45,cloudy:.18,exceptional:.5,fog:.05,hail:.05,lightning:.08,'lightning-rainy':.03,pouring:0,rainy:.05,snowy:.08,'snowy-rainy':.05};
// Himmel nach Sonnenhöhe: Grad, oben, Mitte, unten
const SKY=[[-9,[17,30,52],[24,40,66],[34,52,80]],[-3,[34,48,88],[78,78,118],[168,112,112]],[1,[48,76,124],[126,120,146],[222,148,106]],[7,[46,98,150],[104,146,178],[214,184,150]],[18,[36,102,160],[84,148,192],[160,198,216]],[90,[30,100,164],[78,150,202],[156,204,230]]];
const skyAt=el=>{if(el<=SKY[0][0])return SKY[0].slice(1);for(let i=1;i<SKY.length;i++)if(el<=SKY[i][0]){const a=SKY[i-1],b=SKY[i],t=(el-a[0])/(b[0]-a[0]);return[1,2,3].map(k=>mix3(a[k],b[k],t));}return SKY.at(-1).slice(1);};
// Öffnungen: Punkte, Richtung nach aussen (x,z), Breite
const OPEN=(()=>{const o=[];for(const[a,b,c,d]of WINDOWS){const v=d-b>c-a,n=v?[1,0]:[0,-1],L=v?d-b:c-a,x=v?10.8:0,z=v?0:-8.37;o.push({n,L,p:[.15,.5,.85].map(t=>v?[x,b+(d-b)*t]:[a+(c-a)*t,z])});}
  for(const[a,b,c,d]of GLAZING){const L=Math.hypot(c-a,d-b),n=[-(d-b)/L,(c-a)/L],k=Math.max(3,Math.round(L*2));o.push({n,L,roof:1,p:Array.from({length:k},(_,i)=>{const t=(i+.5)/k;return[a+(c-a)*t-n[0]*.08,b+(d-b)*t-n[1]*.08];})});}return o;})();
const OUTSIDE=()=>{const m=new Float32Array(GRID.w*GRID.h),bal=FLOORS.find(f=>f.id==='balkon').p,inn=FLOORS.filter(f=>f.k!==3).map(f=>f.p);for(let j=0;j<GRID.h;j++)for(let i=0;i<GRID.w;i++){const x=GRID.x+(i+.5)*GRID.s,z=GRID.z+(j+.5)*GRID.s;if(!SOLID[j*GRID.w+i]&&!inn.some(p=>inPoly(x,z,p)))m[j*GRID.w+i]=inPoly(x,z,bal)?.42+.45*Math.exp(-Math.max(0,Math.min(7.26-z,11.23-x))/.8):1;}return m;};

const Daylight=Base=>class extends Base{
  now(){return this.sim||new Date();}
  dayInit(){const s=[];let r=7;const q=()=>(r=r*16807%2147483647)/2147483647;for(let i=0;i<110;i++)s.push(`${(q()*100).toFixed(2)}vw ${(q()*100).toFixed(2)}vh 0 ${q()>.86?'.6px':'0'} rgba(222,234,255,${(.25+q()*.6).toFixed(2)})`);this.q('.stars').style.boxShadow=s.join();
    if(this.e){this.out=OUTSIDE();this.opm=OPEN.map(o=>{const m=bake(o.p,8.5,o.L*.8);for(let i=0;i<m.length;i++)if(this.out[i])m[i]=0;return m;});}this.day();}
  geo(){const c=this._h.config||{};return c.latitude!=null&&c.longitude!=null?[+c.latitude,+c.longitude]:null;}
  day(){const st=this.q('.stage'),h=this._h,g0=this.geo();let s=null;if(this.cfg.daylight!==false){if(g0)s=sunAt(+(this.scrub||this.now()),...g0);else{const a=h.states['sun.sun']?.attributes;if(a?.elevation!=null)s={el:a.elevation,az:a.azimuth};}}
    const cond=h.states[this.wx]?.state,k=s?`${s.el.toFixed(1)} ${s.az.toFixed(1)} ${cond}`:'-';if(k===this._sk)return;this._sk=k;
    const el=s?s.el:-90,az=(s?s.az:0)*RAD,cl=CLEAR[cond]??.8,d=step(-8,9,el),f=step(-.3,4,el)*cl,hi=step(1,24,el),E=Math.max(2.5,el)*RAD;
    const dir=[Math.sin(az)*Math.cos(E),Math.sin(E),-Math.cos(az)*Math.cos(E)],sc=mix3([1.25,.52,.17],[1,.83,.57],hi);this.sun={el,d,f,dir,h:[Math.sin(az),-Math.cos(az)]};
    // Himmel: Wolken nehmen Farbe und etwas Helligkeit weg
    const g=(1-cl)*.72,sk=skyAt(el).map(v=>{const l=(v[0]*.3+v[1]*.55+v[2]*.15)*.94;return css(mix3(v,[l*.95,l,l*1.06],g));});
    const sky=this.q('.sky');sky.style.opacity=step(-10,-2,el);sky.style.setProperty('--s',sk.join());
    this.q('.sun').style.opacity=step(-7,0,el)*(.12+.88*cl)*(1-.35*hi);this.q('.sun').style.setProperty('--sc',css(mix3([255,150,84],[255,240,206],hi)));
    this.q('.stars').style.opacity=(1-step(-12,-4,el))*(cl>.6?1:cl>.3?.4:0)*(s?1:0);st.classList.toggle('day',el>-3);
    if(!this.e)return;const amb=mix3([1,.8,.72],mix3([.8,.9,1],[.9,.95,1],g),step(-2,14,el));
    this.dl=[{map:this.out,c:amb.map(v=>v*d*.36)},...OPEN.map((o,i)=>{const w=Math.max(0,o.n[0]*this.sun.h[0]+o.n[1]*this.sun.h[1])*f*(o.roof?1-step(24,54,el):1);return{map:this.opm[i],c:amb.map((v,j)=>v*d*(o.roof?.2:.27)+sc[j]*w*.34)};})].filter(q=>q.c[0]>.002);
    this.e.sunlight(dir,sc.map(v=>v*f*1.15),mix3([.055,.085,.13],[.12,.145,.175],d));this.dirty=true;this.need();}
  // Sonnenschein im Hintergrund steht dort, wo die Sonne von der Kamera aus ist
  glow(){const c=this.e?.cam,s=this.sun;if(!c||!s||s.d<=0)return;const x=s.h[0]*c.r[0]+s.h[1]*c.r[2],y=s.h[0]*c.u[0]+s.h[1]*c.u[2],l=Math.hypot(x,y)||1;this.q('.sun').style.transform=`translate(${(x/l*46).toFixed(1)}%,${(-y/l*46).toFixed(1)}%)`;}
};
