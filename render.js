// WebGL2 renderer: static scenery is baked once, animated passes run per frame,
// then one composite pass adds glass, window frame, companion and curtains.
const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
const LOOP=480 // seconds before everything returns exactly to its first frame

const GLASS=`#version 300 es
precision highp float;precision highp int;
uniform vec2 R;uniform float T,mixv,video,petX,petS,drapeW,sheer;uniform int fx;uniform vec3 drape,tint;
uniform sampler2D A,P,F,N;out vec4 o;
#define TAU 6.2831853
#define W (T*TAU)
#define S(a,b,x) smoothstep(a,b,x)
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float h1(float n){return h3(vec2(n,n*.37+1.)).x;}
vec3 view(vec2 u,float l){vec3 c=textureLod(A,u,l).rgb;return mixv<1.?mix(textureLod(P,u,l).rgb,c,mixv):c;}
// wide, smooth blur from the mip chain
vec3 soft(vec2 u,float l){vec2 e=exp2(l)/R*.75;return(view(u,l)*2.+view(u+e,l)+view(u-e,l)+view(u+vec2(e.x,-e.y),l)+view(u+vec2(-e.x,e.y),l)
  +view(u+vec2(e.x*1.6,0),l)+view(u-vec2(e.x*1.6,0),l)+view(u+vec2(0,e.y*1.6),l)+view(u-vec2(0,e.y*1.6),l))/10.;}
// water on glass: xy = refraction, z = how much condensation has been wiped clear
vec3 rain(vec2 p){vec3 r=vec3(0);
  for(int i=0;i<3;i++){float s=17.+float(i)*15.;vec2 u=p*s+float(i)*7.7,id=floor(u);vec3 h=h3(id+float(i)*51.);
    float life=fract(T*floor(14.+h.z*16.)+h.x*7.),z=.2*h.z*S(0.,.12,life)*S(1.,.55,life)*step(.45,h.y);
    vec2 q=fract(u)-.5-(h.xy-.5)*.55;q.x*=1.12;float d=length(q),m=S(z,z*.55,d);
    r.xy-=q/max(z,.02)*m*.011;r.z=max(r.z,m);}
  for(int i=0;i<2;i++){float s=8.+float(i)*6.,x=p.x*s+float(i)*3.3,id=floor(x);vec3 h=h3(vec2(id,float(i)*9.+2.));
    float ph=T*floor(17.+h.y*15.)+h.x*5.;float f=fract(ph),n=mod(floor(ph),floor(17.+h.y*15.));
    // drops hesitate, then slip
    float g=f+.035*sin(f*TAU*5.)+.02*sin(f*TAU*8.),y=.62-1.3*g;
    float w=(h.z-.5)*.45+.11*sin(p.y*17.+h.z*20.)+.05*sin(p.y*41.+h.x*30.);
    float wd=(h.z-.5)*.45+.11*sin(y*17.+h.z*20.)+.05*sin(y*41.+h.x*30.);
    float fx=fract(x)-.5;vec2 q=vec2(fx-wd,(p.y-y)*s);q.y*=q.y>0.?.62:1.;
    float z=.1+.05*h.x,d=length(q),m=S(z,z*.6,d);r.xy-=q/z*m*.014;
    float tr=S(z*.8,z*.35,abs(fx-w))*S(y,y+.02,p.y)*S(y+.5,y+.05,p.y);
    float by=p.y*s*3.2,bz=.055*h1(floor(by)+id*17.);vec2 bq=vec2(fx-w,(fract(by)-.5)/3.2);
    float bm=S(bz,bz*.5,length(bq))*S(y,y+.03,p.y)*S(y+.62,y+.1,p.y);r.xy-=bq/max(bz,.01)*bm*.009;
    r.z=max(r.z,max(m,max(tr*.8,bm)));}
  return r;}
void main(){vec2 u=gl_FragCoord.xy/R,p=(u-.5)*vec2(R.x/R.y,1);vec2 px=1./R;vec3 c,add=vec3(0);float veil=0.;
  if(fx==1){vec3 r=rain(p);
    vec2 v=u+r.xy*vec2(R.y/R.x,1);
    vec3 fog=soft(u,3.6)*.94+.012,clear=view(v,.6);
    c=mix(fog,clear,S(.05,.6,r.z));float l=dot(normalize(vec3(r.xy*90.,.6)),normalize(vec3(-.4,-.7,.55)));
    c+=S(.02,.5,r.z)*(pow(max(l,0.),7.)*.24);veil=r.z*.12;
  }else if(fx==2){float n=texture(N,p*.08+vec2(1,0)*T).r*.6+texture(N,p*.21+vec2(0,-1)*T).r*.4;
    float e=length((u-vec2(.5,.56))*vec2(1.5,1.7));float f=S(.28,1.05,e+(n-.5)*.75);
    float gr=texture(N,p*7.).a-.5;vec2 v=u+gr*.004*f;
    c=mix(view(u,0.),soft(v,4.4)*.86+vec3(.07,.08,.09)+gr*.02,f);veil=f*.35;
  }else if(fx==3){float e=min(min(u.x*R.x/R.y,(1.-u.x)*R.x/R.y),min(u.y-.05,1.-u.y));
    // feathered ice growing in from the edges
    vec2 q=p*1.;float a=texture(N,q*.16).r,cr=0.,am=.55;mat2 m=mat2(1.6,1.2,-1.2,1.6);vec2 k=q*.8+a*.05;
    for(int i=0;i<5;i++){cr+=am*(1.-abs(2.*texture(N,k).r-1.));k=m*k+.31;am*=.6;}
    cr/=1.27;float br=.93+.07*sin(W*12.+a*9.);float f=S(.19*br,.0,e-.16*(a-.45)-.05*(cr-.7));
    float ice=f*S(.6,1.05,cr+f*.35);vec2 g=texture(N,q*1.7).gb;
    c=mix(view(u,0.),soft(u+g*.012*f,3.2),min(1.,f*1.5));c=mix(c,c*.55+vec3(.42,.53,.62)*(.5+.6*dot(soft(u,6.),vec3(.4))),ice*.62);
    vec3 sp=h3(floor(p*330.));c+=step(.988,sp.x)*f*f*(.5+.5*sin(W*floor(60.+sp.y*60.)+sp.z*TAU))*.35;veil=ice*.5;
  }else{c=view(u,0.);}
  // bloom, from the same mip chain
  float b=fx==4?1.:.36;vec3 g=soft(u,3.)*.4+soft(u,4.6)*.35+soft(u,6.)*.25;
  c+=g*g*b*(1.-c*.75);if(fx==4)c=mix(c,1.-(1.-c)*(1.-g*.6),.6);
  if(fx==5)for(int i=0;i<3;i++){float s=3.+float(i)*1.7;vec2 q=p*s+float(i)*5.,ci=floor(q);
    for(int a=-1;a<=1;a++)for(int e=-1;e<=1;e++){vec2 k=ci+vec2(a,e);vec3 r=h3(k+float(i)*47.);if(r.x>.5)continue;
      vec2 w=.5+.42*vec2(sin(W*floor(18.+r.y*14.)+r.z*TAU),sin(W*floor(15.+r.z*17.)+r.y*TAU)),v=fract(q)-vec2(a,e)-w;float l=dot(v,v);
      add+=pow(.5+.5*sin(W*floor(50.+r.z*44.)+r.x*40.),2.)*(vec3(1.,.93,.55)*exp(-l*2600.)+vec3(.9,.65,.18)*exp(-l*85.)*.24);}}
  if(fx==6)for(int i=0;i<4;i++){float s=2.6+float(i)*2.2;vec2 q=p*s+vec2(.4*sin(W*(9.+float(i)*2.)+p.y*2.),0);float cx=floor(q.x);
    q.y+=32.*(h1(cx+float(i)*9.)-T*(2.+float(i)));vec2 id=vec2(cx,mod(floor(q.y),32.));vec3 r=h3(id+float(i)*23.);
    vec2 v=fract(q)-.5-(r.xy-.5)*.3;float l=length(v),z=.02+.012*r.z*float(4-i)*2.;
    add+=step(.45,r.x)*vec3(1.,.85,.62)*S(z,z*.45,l)*.17*(.6+.4*sin(W*floor(40.+r.y*30.)+r.z*TAU));}
  c+=add;
  c*=1.-.3*S(.45,1.15,length((u-.5)*vec2(1.25,1.15)));
  float al=video>.5?max(veil,clamp(max(add.r,add.g),0.,1.)):1.;if(video>.5)c=c*0.+add+veil*vec3(.6,.68,.75);
  vec3 amb=video>.5?vec3(.2,.21,.25):view(vec2(.5),9.)*.7+soft(u,6.5)*.5;
  vec3 loc=video>.5?vec3(.24,.25,.3):soft(u,4.);
  // companion, breathing on the sill
  vec2 pu=vec2((p.x-petX)/petS,(u.y-.05)/petS);pu.y/=1.+.012*sin(W*105.);pu.x+=.004*sin(W*105.)*pu.y;
  if(petS>0.&&abs(pu.x)<.5&&pu.y>0.&&pu.y<1.){vec2 tu=vec2(pu.x+.5,pu.y);
    tu.x-=S(.12,.42,pu.x)*.03*sin(W*52.+pu.x*8.)*S(.0,.05,pu.y);
    float k=texture(F,vec2(tu.x*.25+.75,tu.y*.25+.75)*vec2(1,1)).b;
    float rim=k-texture(F,(tu*.25+.75)+vec2(-.0016,.0022)).b;
    vec3 fur=amb*.05+loc*(max(rim,0.)*.9);c=mix(c,fur,k);al=max(al,k);}
  // window frame: coverage in r, soft height in g → bevel and contact shadow
  vec2 fu=u*.75;vec2 m=texture(F,fu).rg;float hx=texture(F,fu+vec2(px.x*1.5,0)).g-texture(F,fu-vec2(px.x*1.5,0)).g,hy=texture(F,fu+vec2(0,px.y*1.5)).g-texture(F,fu-vec2(0,px.y*1.5)).g;
  float bev=clamp(length(vec2(hx,hy))*2.6,0.,1.),up=clamp(hy*-2.2,-.6,1.);
  float grain=.86+.14*texture(N,p*vec2(3.,1.1)).r+.1*texture(N,p*vec2(23.,1.4)).a;
  vec3 wood=tint*grain*(amb*.55+.012+loc*bev*(1.1+.6*up))+loc*pow(bev,3.)*.14;
  float sill=S(.0505,.0495,u.y);
  if(sill>0.){float dd=.05-u.y;vec3 rf=video>.5?loc:soft(vec2(u.x,.06+dd*3.4),4.6);
    wood=tint*grain*(amb*.4+rf*.55*exp(-dd*26.))+rf*(.2*exp(-dd*38.)+.4*S(.0035,.0,dd));}
  c*=1.-.55*m.g*(1.-m.r);c=mix(c,wood,m.r);al=max(al,m.r);if(video>.5)al=max(al,.4*m.g);
  // curtains
  if(drapeW>0.){float asp=R.x/R.y;for(int i=0;i<2;i++){float x=i==0?u.x:1.-u.x,y=1.-u.y,sd=float(i)*2.3;
    float tie=exp(-pow((y-.66)*5.2,2.)),wv=drapeW*(1.-.5*tie*(1.-sheer*.75)+.05*sin(y*3.+sd));
    wv+=(.006+.006*sheer)*(sin(W*38.+y*4.+sd)+.6*sin(W*61.-y*7.+sd))*y;
    float t=x/wv;if(t>1.02)continue;
    float ph=t*(6.6+sd*.3)*TAU+sin(y*2.2+sd)*.9+.45*sin(W*38.-y*3.5+t*4.)*y+1.2*texture(N,vec2(t*.12+sd,y*.035)).r;
    float fold=.5+.5*sin(ph),fine=.5+.5*sin(ph*2.3+1.7);float e=S(1.01,.985,t);
    float sh=.22+.62*fold*fold+.16*fine;float weave=.97+.06*(texture(N,p*vec2(21.,5.)).a-.5);
    vec3 back=video>.5?vec3(.3):soft(u,5.);
    vec3 cl=drape*weave*(sh*(amb*.85+.02)+back*mix(.1,.75,sheer)*(1.1-.55*fold))+drape*loc*pow(t,9.)*.35;
    cl*=1.-.25*tie*(1.-sheer);cl*=S(-.02,.05,y)*.4+.6;
    float op=mix(1.,.5+.34*fold,sheer)*e;c=mix(c*(1.-.25*S(1.02,.9,t)*(1.-e)),cl,op);al=max(al,op);}}
  c+=(h3(gl_FragCoord.xy).x-.5)/255.;al=clamp(al,0.,1.);o=vec4(video>.5?min(c,vec3(1))*al:c,al);}`

const quadVS=`#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`
let parallel
let vs,noiseTex,frameTex,glass,programs,lost=false
function program(fs){
 let sh=gl.createShader(gl.FRAGMENT_SHADER),p=gl.createProgram()
 gl.shaderSource(sh,fs);gl.compileShader(sh);gl.attachShader(p,vs);gl.attachShader(p,sh);gl.linkProgram(p)
 return {p,sh,u:null}
}
const ready=q=>!!q.u||!parallel||gl.getProgramParameter(q.p,parallel.COMPLETION_STATUS_KHR)
function use(q){
 if(!q.u){
  if(!gl.getProgramParameter(q.p,gl.LINK_STATUS)&&!gl.isContextLost())console.error(gl.getShaderInfoLog(q.sh)||gl.getProgramInfoLog(q.p))
  q.u={};for(let i=gl.getProgramParameter(q.p,gl.ACTIVE_UNIFORMS);i--;){let n=gl.getActiveUniform(q.p,i).name;q.u[n]=gl.getUniformLocation(q.p,n)}
 }
 gl.useProgram(q.p);return q.u
}
function bakeSource(s){
 return (PRELUDE+s).replaceAll('texture(','tex0(').replace('#define TAU','vec4 tex0(sampler2D s,vec2 v){return textureLod(s,v,0.);}\n#define TAU')
}
function compile(i){return programs[i]||={live:program(PRELUDE+SCENES[i].live),bake:SCENES[i].bake&&program(bakeSource(SCENES[i].bake))}}
const compiled=i=>{let p=compile(i);return ready(p.live)&&(!p.bake||ready(p.bake))}
function sampling(wrap,min){
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
}
function target(W,H,mips){
 let t=gl.createTexture(),f=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t)
 gl.texStorage2D(gl.TEXTURE_2D,mips?1+Math.floor(Math.log2(Math.max(W,H))):1,gl.RGBA8,W,H)
 sampling(gl.CLAMP_TO_EDGE,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
 return {t,f,w:W,h:H}
}
function free(...all){for(let a of all)if(a){gl.deleteTexture(a.t);gl.deleteFramebuffer(a.f)}}
function bind(unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex)}
// tiling gradient noise with exact derivatives, uploaded as half floats with its own mips
function makeNoise(){
 let n=256,C=32,seed=7,data=new Float32Array(n*n*4)
 let rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
 for(let ch=0;ch<2;ch++){
  let L=Float32Array.from({length:C*C},rnd)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let X=(x+.5)*C/n,Y=(y+.5)*C/n,i=X|0,j=Y|0,f=X-i,g=Y-j,I=(i+1)%C,J=(j+1)%C
   let a=L[j*C+i],b=L[j*C+I],c=L[J*C+i],d=L[J*C+I],k=a-b-c+d,o=(y*n+x)*4
   let u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10),v0=a+(b-a)*u+(c-a)*v+k*u*v
   if(ch)data[o+3]=v0
   else{data[o]=v0;data[o+1]=30*f*f*(f*(f-2)+1)*(b-a+k*v);data[o+2]=30*g*g*(g*(g-2)+1)*(c-a+k*u)}
  }
 }
 noiseTex=gl.createTexture();bind(7,noiseTex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
 for(let l=0;;l++){
  gl.texImage2D(gl.TEXTURE_2D,l,gl.RGBA16F,n,n,0,gl.RGBA,gl.FLOAT,data);if(n===1)break
  let m=n/2,next=new Float32Array(m*m*4)
  for(let y=0;y<m;y++)for(let x=0;x<m;x++)for(let c=0;c<4;c++)next[(y*m+x)*4+c]=(data[(2*y*n+2*x)*4+c]+data[(2*y*n+2*x+1)*4+c]+data[((2*y+1)*n+2*x)*4+c]+data[((2*y+1)*n+2*x+1)*4+c])/4
  data=next;n=m
 }
 sampling(gl.REPEAT,gl.LINEAR_MIPMAP_LINEAR)
}

// ---- window frame and companion, painted once into a mask texture ----
const sheet=document.createElement('canvas'),c=sheet.getContext('2d'),mask=document.createElement('canvas'),mc=mask.getContext('2d')
function casing(H){
 let f=styleFrame.selectedIndex,u=Math.max(5,Math.min(w,h)*.017)
 let box=(x,y,a,b)=>mc.fillRect(x,y,a,b)
 let v=(x,a=0,b=1)=>box(x*w-u/2,a*H,u,(b-a)*H),hz=(y,a=0,b=1)=>box(a*w,H*y-u/2,(b-a)*w,u)
 let line=(x,y,X,Y)=>{mc.beginPath();mc.moveTo(x,y);mc.lineTo(X,Y);mc.lineWidth=u*.7;mc.stroke()}
 let [cols,rows]=[[1,1],[3,2],[1,2],[4,3],[2,1],[6,5],[3,1],[1,1],[2,1],[1,1],[1,1],[1,1],[1,1],[5,2],[1,1]][f]
 for(let i=1;i<cols;i++)v(i/cols)
 for(let i=1;i<rows;i++)hz(i/rows)
 if(f===6)hz(.22)
 if(f===7||f===12){v(.18);v(.82);if(f===7){hz(.16);hz(.84)}}
 if(f===11){mc.save();mc.beginPath();mc.rect(0,0,w,H);mc.clip();for(let i=-H*2;i<w+H;i+=H*.4){line(i,0,i+H,H);line(i+H,0,i,H)}mc.restore()}
 if([8,9,10,14].includes(f)){
  mc.beginPath();mc.rect(0,0,w,H)
  if(f===10){let r=Math.min(w*.48,H*.48);mc.moveTo(w/2+r,H/2);mc.arc(w/2,H/2,r,0,2*Math.PI)}
  else{mc.moveTo(w*.025,H)
   if(f===8){mc.lineTo(w*.025,H*.55);mc.quadraticCurveTo(.04*w,.19*H,w/2,.022*H);mc.quadraticCurveTo(.96*w,.19*H,.975*w,.55*H);mc.lineTo(.975*w,H)}
   else{mc.lineTo(w*.025,.42*H);mc.ellipse(w/2,.42*H,w*.475,.4*H,0,Math.PI,2*Math.PI);mc.lineTo(w*.975,H)}}
  mc.closePath();mc.fill('evenodd')
  if(f===9){hz(.42,.02,.98);for(let i=1;i<8;i++)line(w/2,H*.42,w/2+w*.48*Math.cos(i*Math.PI/8),H*(.42-.41*sin(i*Math.PI/8)))}
 }
 box(0,0,w,u*1.5);box(0,0,u*1.6,H);box(w-1.6*u,0,u*1.6,H);box(0,H,w,h-H)
 return u
}
const petPath=['','M-32 0 Q-48 -26 -21 -66 Q-19 -76 -20 -83 Q-31 -94 -25 -124 Q-15 -120 -9 -111 Q0 -114 10 -111 Q17 -120 26 -125 Q32 -94 19 -83 Q18 -74 21 -65 Q47 -23 31 0Z','M-35 0 Q-44 -39 -14 -60 Q-33 -87 -7 -96 Q-31 -152 -13 -144 Q-4 -140 1 -98 Q9 -159 19 -142 Q24 -124 12 -94 Q42 -77 18 -60 Q39 -11 27 0Z','M-5 0 L-8 -13 Q-36 -24 -26 -55 Q-27 -88 3 -82 Q12 -80 14 -74 L27 -69 L13 -65 Q26 -45 36 -28 L70 -6 L30 -15 Q14 -7 4 -10 L4 0Z']
function paintFrame(){
 mask.width=w;mask.height=h;mc.fillStyle=mc.strokeStyle='#fff';let u=casing(Math.round(h*.95))
 // window occupies 3/4 of the sheet each way; the spare corner holds the companion
 let W=sheet.width=Math.round(w/.75),H=sheet.height=Math.round(h/.75),y0=H-h
 c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalCompositeOperation='lighter'
 let layer=document.createElement('canvas');layer.width=w;layer.height=h;let l=layer.getContext('2d')
 for(let [col,blur] of [['#f00',0],['#0f0',u*.3]]){
  l.globalCompositeOperation='source-over';l.filter=blur?`blur(${blur}px)`:'none';l.clearRect(0,0,w,h);l.drawImage(mask,0,0)
  l.filter='none';l.globalCompositeOperation='source-in';l.fillStyle=col;l.fillRect(0,0,w,h);c.drawImage(layer,0,y0)
 }
 let k=pet.selectedIndex
 if(k){
  c.save();c.beginPath();c.rect(W*.75,0,W*.25,H*.25);c.clip();c.translate(W*.875-W*.02,H*.25);c.scale(W*.25/230,H*.25/160);c.translate(0,1)
  c.fillStyle=c.strokeStyle='#00f';c.fill(new Path2D(petPath[k]))
  if(k===1){c.lineWidth=10;c.lineCap='round';c.stroke(new Path2D('M20 -9 Q48 2 72 -8 T98 -26'))}
  if(k===2){c.beginPath();c.arc(-35,-14,12,0,7);c.fill()}
  c.restore()
 }
 c.globalCompositeOperation='source-over'
 bind(2,frameTex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);sampling(gl.CLAMP_TO_EDGE,gl.LINEAR)
}

// ---- scene lifecycle ----
let cur,prev,bakeT,nextT,pending=-1,strip=0,shown=-1,fade=1,fadeAt=0,scales=[],needSize=true,needFrame=true,dirty=true
const STRIPS=24
function uniforms(u,W,H,t){gl.uniform2f(u.R,W,H);gl.uniform1f(u.T,t);gl.uniform1i(u.N,3);gl.uniform1i(u.B,4);gl.uniform1i(u.Z,0)}
function tri(){gl.drawArrays(gl.TRIANGLES,0,3)}
function bakeInto(i,t,from=0,to=1){
 let q=compile(i).bake;if(!q)return
 gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);bind(4,null)
 gl.enable(gl.SCISSOR_TEST);let a=Math.floor(from*t.h),b=Math.floor(to*t.h);gl.scissor(0,a,t.w,b-a)
 uniforms(use(q),t.w,t.h,0);tri();gl.disable(gl.SCISSOR_TEST)
}
function mips(t){bind(7,t.t);gl.generateMipmap(gl.TEXTURE_2D)}
function live(i,t,bk,time){
 let u=use(compile(i).live);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h)
 bind(4,bk.t);bind(0,null);bind(1,null);uniforms(u,t.w,t.h,time);tri()
}
function renderSize(i){let k=(scales[i]||1)*Math.min(1,Math.sqrt(2.1e6/(w*h)));return [Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k))]}
function allocate(){
 needSize=false;let [W,H]=renderSize(-1);free(cur,prev,bakeT,nextT)
 cur=target(...renderSize(shown),true);prev=target(2,2,true);bakeT=target(W,H,true);nextT=target(W,H,true)
 if(shown>=0){bakeInto(shown,bakeT);mips(bakeT)}
 if(pending>=0)strip=0
 fade=1;dirty=true
}
// each scene keeps its own render scale; baked scenery always stays at full size
function fitScene(){let [W,H]=renderSize(shown);if(cur.w!==W||cur.h!==H){free(cur);cur=target(W,H,true)}}
function setScene(i){pending=i===shown?-1:i;strip=0;if(gl&&!lost)compile(i);dirty=true}
function advancePending(now){
 if(pending<0||!compiled(pending))return
 if(SCENES[pending].bake&&strip<STRIPS){let n=shown<0?6:1;bakeInto(pending,nextT,strip/STRIPS,Math.min(1,(strip+n)/STRIPS));strip+=n;if(strip<STRIPS)return}
 mips(nextT)
 ;[bakeT,nextT]=[nextT,bakeT];[cur,prev]=[prev,cur]
 fade=shown<0?1:0;fadeAt=now;shown=pending;pending=-1;fitScene();dirty=true
 body.classList.add('ready')
}
const fabrics=[null,[[.98,.95,.88],.15,1],[[.16,.17,.36],.17,0],[[.62,.24,.34],.17,0],[[.6,.86,.85],.17,1],[[.8,.62,.38],.16,.35]]
const finishes=[[.09,.085,.09],[.42,.23,.13],[.95,.93,.9]]
let started=performance.now(),clock=0,last=0,due=0,spent=0,frames=0
function draw(now){
 if(needSize)allocate()
 if(needFrame){needFrame=false;paintFrame();dirty=true}
 advancePending(now)
 if(shown<0)return
 if(fade<1){fade=Math.min(1,(now-fadeAt)/1800);dirty=true}
 let time=clock/LOOP%1
 if(!motion.checked&&!dirty)return
 dirty=false
 if(!video){live(shown,cur,bakeT,time);mips(cur)}
 let u=use(glass);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);bind(4,null);bind(0,cur.t);bind(1,prev.t);bind(2,frameTex)
 let d=fabrics[drape.selectedIndex],s=size.value/100*.3
 gl.uniform2f(u.R,w,h);gl.uniform1f(u.T,time);gl.uniform1i(u.A,0);gl.uniform1i(u.P,1);gl.uniform1i(u.F,2);gl.uniform1i(u.N,3)
 gl.uniform1f(u.mixv,fade*fade*(3-2*fade));gl.uniform1f(u.video,+video);gl.uniform1i(u.fx,fx.selectedIndex)
 gl.uniform1f(u.petS,pet.selectedIndex?s:0);gl.uniform1f(u.petX,(pos.value/100-.5)*w/h)
 gl.uniform1f(u.drapeW,d?d[1]:0);gl.uniform1f(u.sheer,d?d[2]:0);gl.uniform3fv(u.drape,d?d[0]:[0,0,0]);gl.uniform3fv(u.tint,finishes[finish.selectedIndex])
 tri()
}
// Pace: 60 fps at most, 30 with power saver. Sharpness comes first: resolution only eases down below 40 fps, to 720p-class at least.
function loop(now){
 requestAnimationFrame(loop)
 if(lost||body.classList.contains('sleep')){last=now;return}
 let gap=now-last,want=eco.checked?1000/30:1000/60
 if(now<due-1)return
 due=Math.max(due+want,now-want) // keeps an even average pace on any refresh rate
 last=now;if(motion.checked)clock+=Math.min(gap,100)/1000
 draw(now)
 if(pending<0&&fade===1&&gap<250&&thumbs>=SCENES.length&&motion.checked){
  frames++;spent+=gap
  if(frames===90){let k=scales[shown]||1;if(spent/90>Math.max(25,want*1.2)&&k>.67){scales[shown]=Math.max(.67,k*.88);fitScene()}frames=spent=0}
 }else frames=spent=0
}
// thumbnails are real frames of each scene, made one at a time once the first view is up
let thumbs=0,tA,tB
function thumbnail(){
 if(lost)return
 if(shown<0||pending>=0||!compiled(thumbs))return setTimeout(thumbnail,60)
 let W=360,H=203;tA||=target(W,H);tB||=target(W,H,true)
 bakeInto(thumbs,tB);mips(tB);live(thumbs,tA,tB,.31)
 let px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px)
 let im=new ImageData(W,H);for(let y=0;y<H;y++)im.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4)
 let cv=tiles.children[thumbs].querySelector('canvas');cv.width=W;cv.height=H;cv.getContext('2d').putImageData(im,0,0);cv.classList.add('in')
 dirty=true
 if(++thumbs<SCENES.length)setTimeout(thumbnail,60);else{free(tA,tB);tA=tB=null}
}
function boot(){
 parallel=gl.getExtension('KHR_parallel_shader_compile') // must be fetched again after a lost context
 vs=gl.createShader(gl.VERTEX_SHADER);gl.shaderSource(vs,quadVS);gl.compileShader(vs)
 gl.bindVertexArray(gl.createVertexArray());programs=[];makeNoise();bind(3,noiseTex);frameTex=gl.createTexture();glass=program(GLASS)
 cur=prev=bakeT=nextT=tA=tB=null;shown=-1;needSize=needFrame=true;setScene(scene);if(thumbs<SCENES.length)setTimeout(thumbnail,300)
}
function resized(){needSize=needFrame=true}
if(gl){
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true})
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;boot()})
 boot();requestAnimationFrame(loop)
}else{body.classList.add('ready');msg.textContent='This browser needs WebGL 2 (hardware acceleration) to draw the scenes.'}
for(let el of [styleFrame,pet])el.addEventListener('change',()=>needFrame=true)
document.querySelector('aside').addEventListener('input',()=>dirty=true)
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(console.error)
