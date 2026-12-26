/* ---------- Kleiner WebGL2-Renderer ---------- */
const VS=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in float k;
uniform mat4 M;out vec3 P,N,C;flat out float K;void main(){P=p;N=n;C=c;K=k;gl_Position=M*vec4(p,1.);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N,C;flat in float K;uniform sampler2D L;uniform sampler2DShadow Z;uniform mat4 SM;uniform vec3 SD,SC,A;uniform vec4 G;uniform vec3 E;out vec4 o;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
vec4 lm(vec2 q){return texture(L,(q-G.xy)/G.zw);}
float sh(vec3 n){vec3 q=(SM*vec4(P+n*.035,1.)).xyz*.5+.5;if(min(q.x,q.y)<0.||max(q.x,q.y)>1.)return 1.;q.z=clamp(q.z-.0006,0.,1.);float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture(Z,vec3(q.xy+vec2(i,j)*.0008,q.z));return s/9.;}
void main(){vec3 n=normalize(N);vec3 a=C;float al=1.;
 if(K>8.5){float f=.75+.25*max(dot(n,normalize(E-P)),0.);vec3 c=1.-exp(-C*f);o=vec4(pow(c,vec3(.4545)),1.);return;}
 vec4 l=lm(P.xz+n.xz*.14);float up=step(.5,n.y);
 if(K>.5&&K<1.5){float r=floor(P.x/.18);float s=floor((P.z+h(vec2(r,3.))*2.)/1.6);a*=.82+.36*h(vec2(r,s));
  float e=min(fract(P.x/.18),1.-fract(P.x/.18))*.18;float w=fwidth(P.x);a*=mix(.72,1.,smoothstep(0.,.008+w,e));}
 else if(K>1.5&&K<2.5){vec2 g=abs(fract(P.xz/.6)-.5)*.6;float w=fwidth(P.x)+fwidth(P.z);a*=mix(.78,1.,smoothstep(0.,.006+w,.3-max(g.x,g.y)));}
 else if(K>2.5&&K<3.5){float w=fwidth(P.z);float e=abs(fract(P.z/.14)-.5)*.14;a*=mix(.6,1.,smoothstep(0.,.008+w,.07-e));}
 float ao=up>.5&&P.y<.06?1.-.75*l.a:1.;
 vec3 moon=A*(.45+.55*max(dot(n,normalize(vec3(-.35,.8,.45))),0.)*1.4);
 float hf=up>.5?1.:mix(1.15,.5,clamp(P.y/1.25,0.,1.));
 vec3 sun=vec3(0.);if(SC.r>.002&&!(K>4.5&&K<6.5)){float nl=dot(n,SD);if(nl>0.)sun=SC*pow(nl,.6)*sh(n);}
 vec3 c=a*(moon*ao*1.5+l.rgb*hf*mix(1.,ao,.5)+sun);
 if(K>5.5&&K<6.5)c+=a*SC*.07;
 if(K>3.5&&K<4.5){float d=length((P.xz-vec2(5.5,-.7))/vec2(9.5,11.5));al=smoothstep(1.,.35,d);c=a*(moon*.55+l.rgb*.5+sun*.16);}
 if(K>4.5&&K<5.5){al=.16;c=vec3(.10,.17,.24)+l.rgb*.25;}
 c=1.-exp(-c*2.1);c=pow(c,vec3(.4545));c+=(h(gl_FragCoord.xy)-.5)/200.;o=vec4(c*al,al);}`;
const ZV=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 M;void main(){gl_Position=M*vec4(p,1.);}`;
const ZF=`#version 300 es
precision lowp float;void main(){}`;
const SMS=2048;
const GV=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 q;layout(location=2) in vec4 c;
uniform mat4 M;uniform vec3 R,U,E;out vec2 Q;out vec3 C;void main(){Q=q;C=c.rgb;vec3 w=p+(R*q.x+U*q.y)*c.a;w+=normalize(E-p)*.35;gl_Position=M*vec4(w,1.);}`;
const GF=`#version 300 es
precision highp float;in vec2 Q;in vec3 C;out vec4 o;void main(){float d=length(Q);float g=exp(-d*d*5.)*(1.-smoothstep(.7,1.,d));o=vec4(C*g,0.);}`;

const GRID={x:-1.8,z:-10.4,s:.08,w:184,h:242};
const srgb=v=>Math.pow(v/255,2.2);

class Mesh{constructor(){this.a=[];}
  v(x,y,z,nx,ny,nz,c,k){this.a.push(x,y,z,nx,ny,nz,c[0],c[1],c[2],k);}
  quad(a,b,c,d,n,col,k){for(const p of [a,b,c,a,c,d])this.v(p[0],p[1],p[2],n[0],n[1],n[2],col,k);}
  box(x0,z0,x1,z1,y0,y1,c,k=0,top,tk=k){
    this.quad([x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[0,1,0],top||c,tk);
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],c,k);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],c,k);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],c,k);
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],c,k);}
  // schräges Band (Verglasung, Geländer)
  slab(x0,z0,x1,z1,t,y0,y1,c,k=0){const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l,a=nx*t/2,b=nz*t/2;
    this.quad([x0+a,y0,z0+b],[x1+a,y0,z1+b],[x1+a,y1,z1+b],[x0+a,y1,z0+b],[nx,0,nz],c,k);
    if(k===5)return;
    this.quad([x1-a,y0,z1-b],[x0-a,y0,z0-b],[x0-a,y1,z0-b],[x1-a,y1,z1-b],[-nx,0,-nz],c,k);
    this.quad([x0-a,y1,z0-b],[x0+a,y1,z0+b],[x1+a,y1,z1+b],[x1-a,y1,z1-b],[0,1,0],c,k);}
  // Drehkörper aus Profil [[r,y],...]
  lathe(x,z,y,pr,c,k=0,seg=16){for(let i=0;i<pr.length-1;i++){const[r0,h0]=pr[i],[r1,h1]=pr[i+1],dr=r1-r0,dh=h1-h0,l=Math.hypot(dr,dh)||1;
    for(let s=0;s<seg;s++){const A=s/seg*6.28319,B=(s+1)/seg*6.28319,m=(A+B)/2,n=[Math.cos(m)*dh/l,-dr/l,Math.sin(m)*dh/l];
      const q=(r,a,h)=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r];this.quad(q(r0,A,h0),q(r0,B,h0),q(r1,B,h1),q(r1,A,h1),n,c,k);}}}
  poly(p,y,c,k){for(const t of earclip(p))for(const i of t)this.v(p[i][0],y,p[i][1],0,1,0,c,k);}
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function inPoly(x,z,p){let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)r=!r;}return r;}
function earclip(p){let ar=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];ar+=a[0]*b[1]-b[0]*a[1];});const s=Math.sign(ar);
  const ix=p.map((_,i)=>i),out=[];let g=0;while(ix.length>3&&g++<500){for(let i=0;i<ix.length;i++){const a=ix[(i+ix.length-1)%ix.length],b=ix[i],c=ix[(i+1)%ix.length];
    if(cross(p[a],p[b],p[c])*s<=1e-9)continue;if(ix.some(j=>j!==a&&j!==b&&j!==c&&[[a,b],[b,c],[c,a]].every(([m,n])=>cross(p[m],p[n],p[j])*s>=0)))continue;
    out.push([a,b,c]);ix.splice(i,1);break;}}out.push(ix);return out;}
const bbox=p=>{const x=p.map(q=>q[0]),z=p.map(q=>q[1]);return[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)];};

/* Lichtausbreitung: pro Leuchte wird einmal berechnet, welche Bodenzellen sie sieht. */
const SOLID=(()=>{const g=new Uint8Array(GRID.w*GRID.h);for(const[a,b,c,d]of WALLS)for(let j=0;j<GRID.h;j++)for(let i=0;i<GRID.w;i++){
  const x=GRID.x+(i+.5)*GRID.s,z=GRID.z+(j+.5)*GRID.s;if(x>=a&&x<=c&&z>=b&&z<=d)g[j*GRID.w+i]=1;}return g;})();
const AO=(()=>{const f=new Float32Array(SOLID.length),R=4;for(let j=0;j<GRID.h;j++)for(let i=0;i<GRID.w;i++){let s=0,w=0;for(let v=-R;v<=R;v++)for(let u=-R;u<=R;u++){
  const a=i+u,b=j+v;if(a<0||b<0||a>=GRID.w||b>=GRID.h)continue;const q=1/(1+u*u+v*v);w+=q;s+=q*SOLID[b*GRID.w+a];}f[j*GRID.w+i]=s/w;}return f;})();
function bake(points,R,power){const{w,h,s}=GRID,m=new Float32Array(w*h),pts=[],ring=points.length>1?1:5;
  for(const[x,z]of points)for(let i=0;i<ring;i++){const r=i?.12:0,a=i*1.571+.4,gx=(x+Math.cos(a)*r-GRID.x)/s,gz=(z+Math.sin(a)*r-GRID.z)/s;
    if(!SOLID[(gz|0)*w+(gx|0)])pts.push([gx,gz]);}
  if(!pts.length)return m;const Rg=R/s,k=power/pts.length;
  for(const[gx,gz]of pts){const i0=Math.max(0,gx-Rg|0),i1=Math.min(w-1,gx+Rg|0),j0=Math.max(0,gz-Rg|0),j1=Math.min(h-1,gz+Rg|0);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=j*w+i;if(SOLID[c])continue;const dx=i+.5-gx,dz=j+.5-gz,d=Math.hypot(dx,dz);if(d>Rg)continue;
      const n=Math.ceil(d);let ok=1;for(let t=1;t<n;t++){const q=t/n;if(SOLID[(gz+dz*q|0)*w+(gx+dx*q|0)]){ok=0;break;}}
      if(ok){const D=d*s,e=1-d/Rg;m[c]+=k*e*e/(.35+D*D*.9);}}}
  return m;}

class Engine{
  constructor(canvas,dpr){this.cv=canvas;this.maxDpr=dpr;this.yaw=0;this.pitch=.9;this.zoom=1;this.pan=[0,0];this.focus=0;this.fpts=null;this.rect=[0,0,1,1];
    this.gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'high-performance'});if(!this.gl)throw new Error('webgl2');
    this.data=new Float32Array(GRID.w*GRID.h*4);this.init();this.all=[];for(const[a,b,c,d]of SLAB)for(const p of[[a,b],[c,b],[c,d],[a,d]])this.all.push([p[0],0,p[1]],[p[0],H,p[1]]);}
  init(){const g=this.gl,pr=(v,f)=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);
      if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));g.attachShader(p,o);}g.linkProgram(p);return p;};
    this.P=pr(VS,FS);this.S=pr(GV,GF);this.D=pr(ZV,ZF);this.sun=this.sun||{d:[0,1,0],c:[0,0,0],a:[.055,.085,.13]};this.sm=null;
    this.ztex=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.ztex);g.texStorage2D(g.TEXTURE_2D,1,g.DEPTH_COMPONENT24,SMS,SMS);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL]])g.texParameteri(g.TEXTURE_2D,k,v);
    this.fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.ztex,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);g.bindFramebuffer(g.FRAMEBUFFER,null);this.u=n=>g.getUniformLocation(this.P,n);this.us=n=>g.getUniformLocation(this.S,n);this.bufs={};
    this.tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.tex);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);
    this.set('house',house());this.set('glass',glass());this.set('cast',caster());if(this.src)for(const[k,v]of Object.entries(this.src))this.set(k,v.a,v.sprite);this.light();}
  set(name,arr,sprite){const g=this.gl;(this.src=this.src||{});if(name==='furn'||name==='cast')this.sm=null;if(!['house','glass','cast'].includes(name))this.src[name]={a:arr,sprite};
    let b=this.bufs[name];if(!b){b=this.bufs[name]={vao:g.createVertexArray(),vbo:g.createBuffer()};g.bindVertexArray(b.vao);g.bindBuffer(g.ARRAY_BUFFER,b.vbo);
      const L=sprite?[[3,0],[2,12],[4,20]]:[[3,0],[3,12],[3,24],[1,36]],st=sprite?36:40;L.forEach(([n,o],i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,st,o);});b.st=sprite?9:10;}
    g.bindVertexArray(null);g.bindBuffer(g.ARRAY_BUFFER,b.vbo);g.bufferData(g.ARRAY_BUFFER,new Float32Array(arr),g.DYNAMIC_DRAW);b.n=arr.length/b.st;}
  // lights: [{map,c:[r,g,b]}]
  light(lights){const g=this.gl,d=this.data,n=GRID.w*GRID.h;if(lights){d.fill(0);for(const{map,c}of lights){const[r,q,b]=c;if(!map||r+q+b<.002)continue;for(let i=0,j=0;i<n;i++,j+=4){const m=map[i];if(m){d[j]+=m*r;d[j+1]+=m*q;d[j+2]+=m*b;}}}}
    for(let i=0,j=3;i<n;i++,j+=4)d[j]=AO[i];
    g.bindTexture(g.TEXTURE_2D,this.tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,GRID.w,GRID.h,0,g.RGBA,g.FLOAT,d);}
  sunlight(d,c,a){this.sun={d,c,a};this.sm=null;}
  // Schattenkarte: Blick von der Sonne auf das Haus in voller Höhe mit Dach
  shadow(){const g=this.gl,d=this.sun.d,l=Math.hypot(d[0],d[2]),r=[d[2]/l,0,-d[0]/l],u=[d[1]*r[2],d[2]*r[0]-d[0]*r[2],-d[1]*r[0]],R=[r,u,d.map(v=>-v)].map(a=>{let m=1e9,M=-1e9;for(const x of[-.4,11.4])for(const y of[-.3,2.7])for(const z of[-8.95,7.4]){const v=a[0]*x+a[1]*y+a[2]*z;m=Math.min(m,v);M=Math.max(M,v);}const s=2/(M-m);return[a[0]*s,a[1]*s,a[2]*s,-1-m*s];});
    this.sm=new Float32Array([0,1,2,3].flatMap(i=>[R[0][i],R[1][i],R[2][i],i===3?1:0]));
    g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.viewport(0,0,SMS,SMS);g.enable(g.DEPTH_TEST);g.depthMask(true);g.disable(g.BLEND);g.clear(g.DEPTH_BUFFER_BIT);g.useProgram(this.D);g.uniformMatrix4fv(g.getUniformLocation(this.D,'M'),false,this.sm);
    for(const n of['cast','furn']){const b=this.bufs[n];if(b&&b.n){g.bindVertexArray(b.vao);g.drawArrays(g.TRIANGLES,0,b.n);}}g.bindFramebuffer(g.FRAMEBUFFER,null);}
  camera(){const cv=this.cv,A=cv.clientWidth/Math.max(1,cv.clientHeight),T=Math.tan(.24),cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
    const f=[-sy*cp,-sp,-cy*cp],r=[cy,0,-sy],u=[-sy*sp,cp,-cy*sp];
    const pts=(fp)=>{const c=[0,0,0];fp.forEach(p=>p.forEach((v,i)=>c[i]+=v/fp.length));let D=30,bb;for(let k=0;k<6;k++){bb=[9,9,-9,-9];for(const p of fp){const q=[p[0]-c[0],p[1]-c[1],p[2]-c[2]],z=q[0]*f[0]+q[1]*f[1]+q[2]*f[2]+D,
          x=(q[0]*r[0]+q[2]*r[2])/(z*T*A),y=(q[0]*u[0]+q[1]*u[1]+q[2]*u[2])/(z*T);bb=[Math.min(bb[0],x),Math.min(bb[1],y),Math.max(bb[2],x),Math.max(bb[3],y)];}
        D=Math.max(4,D*Math.max((bb[2]-bb[0])/(2*this.rect[2]),(bb[3]-bb[1])/(2*this.rect[3])));}return{c,D,m:[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2]};};
    let s=pts(this.all);if(this.fpts&&this.focus>0){const q=pts(this.fpts),k=this.focus,mx=(a,b)=>a+(b-a)*k;s={c:s.c.map((v,i)=>mx(v,q.c[i])),D:mx(s.D,q.D*1.15),m:s.m.map((v,i)=>mx(v,q.m[i]))};}
    const D=s.D/this.zoom,e=s.c.map((v,i)=>v-f[i]*D),cx=this.rect[0]*2+this.rect[2]-1,cyy=1-(this.rect[1]*2+this.rect[3]);
    const t=[cx-s.m[0]*this.zoom+this.pan[0],cyy-s.m[1]*this.zoom+this.pan[1]];
    const n=.5,F=120,a=1/(T*A),b=1/T,dot=(v)=>-(v[0]*e[0]+v[1]*e[1]+v[2]*e[2]),zz=(F+n)/(F-n),zw=-2*F*n/(F-n);
    const X=[r[0]*a+f[0]*t[0],r[1]*a+f[1]*t[0],r[2]*a+f[2]*t[0],dot(r)*a+dot(f)*t[0]],Y=[u[0]*b+f[0]*t[1],u[1]*b+f[1]*t[1],u[2]*b+f[2]*t[1],dot(u)*b+dot(f)*t[1]],
      Z=[f[0]*zz,f[1]*zz,f[2]*zz,dot(f)*zz+zw],W=[f[0],f[1],f[2],dot(f)];
    this.cam={X,Y,Z,W,e,f,r,u,t,T,A};this.M=new Float32Array([0,1,2,3].flatMap(i=>[X[i],Y[i],Z[i],W[i]]));}
  project(x,y,z){const c=this.cam,q=R=>R[0]*x+R[1]*y+R[2]*z+R[3],w=q(c.W);return[(q(c.X)/w+1)/2*this.cv.clientWidth,(1-q(c.Y)/w)/2*this.cv.clientHeight];}
  floorAt(px,py,h=0){const c=this.cam,x=(px/this.cv.clientWidth*2-1-c.t[0])*c.T*c.A,y=(1-py/this.cv.clientHeight*2-c.t[1])*c.T,d=[0,1,2].map(i=>c.f[i]+c.r[i]*x+c.u[i]*y);
    if(d[1]>-.01)return null;const t=(h-c.e[1])/d[1];return[c.e[0]+d[0]*t,c.e[2]+d[2]*t];}
  draw(){const g=this.gl,cv=this.cv;if(g.isContextLost())return;const dpr=Math.min(this.maxDpr,window.devicePixelRatio||1),w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);if(!w||!h)return;
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}this.camera();const S=this.sun,lit=S.c[0]>.002;if(lit&&!this.sm)this.shadow();g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.enable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.useProgram(this.P);g.uniformMatrix4fv(this.u('M'),false,this.M);g.uniform3fv(this.u('E'),this.cam.e);
    g.uniform4f(this.u('G'),GRID.x,GRID.z,GRID.w*GRID.s,GRID.h*GRID.s);g.uniform3fv(this.u('SD'),S.d);g.uniform3fv(this.u('SC'),S.c);g.uniform3fv(this.u('A'),S.a);if(lit)g.uniformMatrix4fv(this.u('SM'),false,this.sm);g.uniform1i(this.u('L'),0);g.uniform1i(this.u('Z'),1);
    g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.ztex);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.tex);
    const D=n=>{const b=this.bufs[n];if(b&&b.n){g.bindVertexArray(b.vao);g.drawArrays(g.TRIANGLES,0,b.n);}};
    D('house');D('furn');D('lamps');g.depthMask(false);D('glass');
    g.useProgram(this.S);g.blendFuncSeparate(g.ONE,g.ONE,g.ZERO,g.ONE);g.uniformMatrix4fv(this.us('M'),false,this.M);g.uniform3fv(this.us('R'),this.cam.r);g.uniform3fv(this.us('U'),this.cam.u);g.uniform3fv(this.us('E'),this.cam.e);D('glow');
    g.depthMask(true);g.bindVertexArray(null);}
}
const WALL=[.52,.56,.62],CAP=[.86,.92,1],FC={1:[.42,.33,.26],2:[.225,.247,.277],3:[.40,.29,.21]};
function house(){const m=new Mesh();m.quad([-20,-.32,-25],[-20,-.32,25],[30,-.32,25],[30,-.32,-25],[0,1,0],[.16,.2,.27],4);
  for(const[a,b,c,d]of SLAB)m.box(a-.04,b-.04,c+.04,d+.04,-.3,-.015,[.3,.34,.4]);
  for(const f of FLOORS)m.poly(f.p,0,f.c||FC[f.k],f.k);
  for(const[a,b,c,d]of WALLS)m.box(a,b,c,d,0,H,WALL,0,CAP,6);
  for(const[a,b,c,d]of WINDOWS){m.box(a,b,c,d,0,.3,WALL,0,CAP);m.box(a,b,c,d,H-.05,H,[.2,.23,.27]);}
  for(const[a,b,c,d]of GLAZING){m.slab(a,b,c,d,.08,0,.05,[.2,.23,.27]);m.slab(a,b,c,d,.08,H-.05,H,[.2,.23,.27]);
    const n=Math.round(Math.hypot(c-a,d-b)/1.5);for(let i=0;i<=n;i++){const x=a+(c-a)*i/n,z=b+(d-b)*i/n;m.box(x-.03,z-.03,x+.03,z+.03,0,H,[.2,.23,.27]);}}
  for(const[x,z]of COLUMNS)m.lathe(x,z,0,[[.1,0],[.1,H],[0,H]],WALL,0,18);
  for(const[a,b,c,d]of RAIL)m.slab(a,b,c,d,.05,.72,.76,[.3,.34,.38]);
  for(const x of[6.73,11.18])m.box(x-.05,7.17,x+.05,7.27,0,H,[.3,.34,.38]);
  for(const[a,b,c,d,e,f,g]of FIXED)m.box(a,b,c,d,e,f,g);return m.a;}
// Schattenwerfer: Wände in Raumhöhe, Decke, Brüstung, Sturz, Pfosten. Die Wohnungstür ist zu.
function caster(){const m=new Mesh(),c=[0,0,0],T=2.4;for(const[a,b,x,d]of WALLS)m.box(a,b,x,d,-.02,T,c);m.box(2.97,-3.505,3.23,-2.525,0,T,c);
  // Decke über der Wohnung und Balkon der Etage darüber (gleiche Form): nur für die Sonne vorhanden, nie sichtbar
  for(const f of FLOORS)m.poly(f.p,T,c,0);m.slab(2.39,7.26,11.23,7.26,.02,T,T+.2,c);m.slab(11.23,4.32,11.23,7.26,.02,T,T+.2,c);
  for(const[a,b,x,d]of GLAZING)m.slab(a,b,x,d,.4,T-.02,T,c);for(const x of[6.73,11.18])m.box(x-.05,7.17,x+.05,7.27,0,T,c);
  for(const[a,b,x,d]of WINDOWS){const v=d-b>x-a,q=v?[10.855,b,11.23,d]:[a,-8.8,x,-8.425];m.box(...q,0,.3,c);m.box(...q,2.2,T,c);const X=(a+x)/2,Z=(b+d)/2;m.box(v?a:X-.035,v?Z-.035:b,v?x:X+.035,v?Z+.035:d,.3,2.2,c);}
  for(const[a,b,x,d]of GLAZING){m.slab(a,b,x,d,.12,2.25,T,c);const n=Math.round(Math.hypot(x-a,d-b)/1.5);for(let i=0;i<=n;i++){const X=a+(x-a)*i/n,Z=b+(d-b)*i/n;m.box(X-.04,Z-.04,X+.04,Z+.04,0,T,c);}}
  for(const[a,b,x,d]of RAIL)m.slab(a,b,x,d,.05,.72,.76,c);for(const[x,z]of COLUMNS)m.box(x-.09,z-.09,x+.09,z+.09,0,T,c);
  for(const[a,b,x,d,y,Y]of FIXED)m.box(a,b,x,d,y,Y,c);return m.a;}
function glass(){const m=new Mesh(),c=[1,1,1];for(const[a,b,x,d]of WINDOWS){const v=d-b>x-a;v?m.slab((a+x)/2,b,(a+x)/2,d,0.001,.3,H,c,5):m.slab(a,(b+d)/2,x,(b+d)/2,.001,.3,H,c,5);}
  for(const[a,b,x,d]of GLAZING)m.slab(a,b,x,d,.001,.05,H,c,5);for(const[a,b,x,d]of RAIL)m.slab(a,b,x,d,.001,.04,.72,c,5);m.slab(5.4,-7.46,7.05,-7.46,.001,.05,H,c,5);return m.a;}
