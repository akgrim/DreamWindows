// Ten procedural scenes, written as GLSL.
//
// Seamless looping: T runs 0→1 once per loop, and every motion is either
//   sin(W * integer), fract(T * integer), or a scroll of the tiling noise by a whole number of tiles,
// so the frame at T=1 is identical to the frame at T=0.
//
// Each scene may have a `bake` (expensive, static scenery: drawn once per size) and always has a
// `live` pass (cheap, animated: drawn every frame). Bakes write premultiplied colour + coverage.

const PRELUDE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec2 R;uniform float T;uniform int Z;uniform sampler2D N,B;out vec4 o;
// Z is always 0: an unknowable loop bound stops drivers unrolling (and slowly compiling) big loops
#define TAU 6.2831853
#define W (T*TAU)
#define S(a,b,x) smoothstep(a,b,x)
float h1(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
// N holds smooth noise (r), its gradient (gb) and a second noise (a); 32 cells per tile.
float ns(vec2 p){return texture(N,p/32.).r;}
float fb(vec2 p,vec2 k,int n){vec2 v=p/32.+k*T;float a=.5,s=0.,m=0.;
  for(int i=0;i<n+Z;i++){s+=a*texture(N,v).r;m+=a;a*=.5;v=mat2(2,1,-1,2)*v+.37;}return s/m;}
float fbl(vec2 p,int n){vec2 v=p/32.;float a=.5,s=0.,m=0.;
  for(int i=0;i<n+Z;i++){s+=a*textureLod(N,v,0.).r;m+=a;a*=.5;v=mat2(2,1,-1,2)*v+.37;}return s/m;}
vec2 screen(vec2 f){return(f/R-.5)*vec2(R.x/R.y,1);}
vec4 baked(vec2 p){return texture(B,vec2(p.x*R.y/R.x,p.y)+.5);}
vec3 stars(vec2 p,float amt){vec3 c=vec3(0);
  for(int i=0;i<3+Z;i++){float s=16.+float(i)*17.;vec2 q=p*s,id=floor(q);vec3 h=h3(id+float(i)*41.);
    float r=s*max(.8/R.y,(.75+1.3*pow(h.z,14.))/1080.);vec2 d=fract(q)-.5-(h.xy-.5)*.7;
    float tw=.72+.28*sin(W*floor(60.+h.x*90.)+h.y*TAU);
    c+=exp(-dot(d,d)/(r*r))*(.12+1.1*pow(h.z,5.))*tw*mix(vec3(1,.82,.66),vec3(.68,.82,1),h.x);}
  return c*amt*min(1.,R.y/700.);}
// slope of a perspective water plane below horizon h
vec2 ripple(vec2 p,float h,float s){float z=1./(h-p.y+.012);vec2 q=vec2(p.x*z,z)*s;
  return texture(N,q*vec2(.03,.05)+vec2(1,6)*T).gb+.7*texture(N,q*vec2(.071,.12)+vec2(-4,10)*T).gb
    +.4*texture(N,q*vec2(.17,.26)+vec2(6,18)*T).gb;}
void put(vec3 c){o=vec4(c+(h2(gl_FragCoord.xy)-.5)/255.,1);}
`;

// supersampled wrapper for static scenery
const AA = `
void main(){vec4 s=vec4(0);for(int i=0;i<4+Z;i++)s+=shot(screen(gl_FragCoord.xy+vec2(i&1,i>>1)*.5-.25));s*=.25;
  s.rgb+=(h2(gl_FragCoord.xy)-.5)/255.;o=s;}`;

// ray-marched, eroded alpine terrain; LAND_* tune it per scene
const TERRAIN = `
vec3 nd(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  float a=h2(i),b=h2(i+vec2(1,0)),c=h2(i+vec2(0,1)),d=h2(i+1.),k=a-b-c+d;
  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*vec2(b-a+k*u.y,c-a+k*u.x));}
float land(vec2 x,int n){vec2 v=x*LSCALE+LSEED;float a=0.,b=1.;vec2 d=vec2(0);
  for(int i=0;i<n+Z;i++){vec3 t=i<4?nd(v):texture(N,v/32.).rgb;d+=t.yz;a+=b*t.x/(1.+dot(d,d));b*=.48;v=mat2(1.6,1.2,-1.2,1.6)*v;}
  return max(a-.12,0.)*LHEIGHT*S(LNEAR,LFAR,x.y+LCURVE*sqrt(x.x*x.x+9.))-.02;}
bool march(vec2 p,float hz,out vec3 q,out vec3 nn,out float t,out float sh){
  vec3 rd=normalize(vec3(p.x,p.y-hz,1.3)),ro=vec3(0,.02,0);t=LNEAR*.6;bool hit=false;
  for(int i=0;i<230+Z;i++){q=ro+rd*t;float d=q.y-land(q.xz,7);if(d<.0007*t){hit=true;break;}if(t>60.)break;t+=d*.38+.0004*t;}
  if(!hit)return false;
  vec2 e=vec2(max(.0018*t,.02),0);float c=land(q.xz,9);
  nn=normalize(vec3(c-land(q.xz+e.xy,9),e.x,c-land(q.xz+e.yx,9)));
  sh=1.;float u=.12;for(int i=0;i<28+Z;i++){vec3 s=q+LSUN*u;float d=s.y-land(s.xz,6);sh=min(sh,.5+7.*d/u);if(sh<0.)break;u+=clamp(d,.05,.6);}
  sh=clamp(sh,0.,1.);return true;}
`;

const PINE = `
// jagged conifer standing on q=(0,0), one unit tall. returns coverage, f = position within a bough
float pine(vec2 q,float s,float aa,out float f){f=0.;float v=1.-q.y;if(v<-.02||q.y<-.1)return 0.;
  float ax=abs(q.x+(ns(vec2(q.y*9.,s*31.))-.5)*.02),side=.43*S(-.012,.012,q.x);
  f=fract(v*(9.+3.*fract(s*7.))-ax*7.+side+s*5.);
  float w=.21*pow(max(v,0.),.9)*(.42+.58*f)*(.62+.76*ns(vec2(q.x*26.+s*90.,q.y*44.)));
  float c=S(aa,-aa,ax-w)*S(.02,.06,q.y);
  return max(c,S(aa,-aa,ax-.012-.008*v)*S(1.,.9,q.y));}
`;

const SCENES = [
{name:'Moonlit Tide',sound:2,live:`
const float H=-.07;
vec3 sky(vec2 p,vec2 m){float y=p.y-H;
  vec3 c=mix(vec3(.13,.22,.36),vec3(.012,.026,.075),S(-.02,.5,y));
  float d=length(p-m);c+=vec3(.2,.3,.45)*(.55*exp(-d*5.)+.5*exp(-d*17.));return c;}
void main(){vec2 p=screen(gl_FragCoord.xy),m=vec2(min(.24,R.x/R.y*.25),.23);vec3 c;
  if(p.y>H){c=sky(p,m);
    float d=length(p-m),r=.058;vec2 u=(p-m)/r;
    float disc=S(r+.0012,r-.0012,d);
    float mare=fb(u*1.7+vec2(7.3,2.1),vec2(0),5),cr=fb(u*6.+3.,vec2(0),4);
    vec3 moon=vec3(1.,.97,.89)*(2.1-1.05*S(.42,.62,mare)-.7*(cr-.5))*(.72+.28*sqrt(max(0.,1.-dot(u,u))));
    c+=stars(p,.9)*S(.0,.3,p.y-H)*(1.-disc)*S(.05,.3,d);c=mix(c,moon,disc);
    vec2 q=vec2(p.x*2.4,p.y*4.6);vec2 to=(m-p)/(length(m-p)+.03)*vec2(2.4,4.6)*.035;
    float warp=fb(q*.7+9.,vec2(1,0),3)-.5;
    float a=fb(q+warp*.55,vec2(1,0),6),b=fb(q+to+warp*.55,vec2(1,0),5);
    float bank=S(.42,.02,p.y-H)*.13+.015*S(.25,.45,p.y);
    float dens=S(.54,.72,a+bank-.09*S(.34,.05,d)),lit=clamp((a-b)*5.+.42,0.,1.);
    vec3 cl=mix(vec3(.035,.06,.13),vec3(.5,.6,.76),lit*lit*(.35+.9*exp(-d*2.3)));
    cl+=vec3(.7,.75,.8)*(1.-dens)*exp(-d*7.)*.8;
    c=mix(c,cl,dens*.88);
  }else{
    vec3 rd=normalize(vec3(p.x,p.y-H,1.));float t=1./max(-rd.y,.0015);vec2 q=rd.xz*t;
    vec2 g=vec2(0);float a=1.,s=.32,hh=0.;
    for(int i=0;i<6+Z;i++){float an=float(i)*2.1+.5;vec2 dir=vec2(sin(an)*.45,1.);
      mat2 rt=mat2(cos(an*.13),sin(an*.13),-sin(an*.13),cos(an*.13));
      vec4 n=texture(N,rt*q*vec2(.55,1.)*s/32.*2.4+floor(dir*(4.+float(i)*2.5)+.5)*T);
      g+=(n.gb*rt)*a;hh+=(n.r-.5)*a;a*=.68;s*=1.83;}
    float far=1./(1.+t*.035);vec3 n=normalize(vec3(-g.x*.13*far,1.,-g.y*.17*far));
    vec3 r=reflect(rd,n);r.y=abs(r.y);
    float fr=.03+.97*pow(1.-max(dot(n,-rd),0.),5.);
    vec3 md=normalize(vec3(m.x,m.y-H,1.));
    c=mix(vec3(.006,.028,.05)+vec3(.0,.05,.06)*S(-.3,.9,hh),sky(vec2(r.x/r.z,H+r.y/max(r.z,.2)),vec2(9))*1.05,fr);
    float k=max(dot(r,md),0.);c+=vec3(1.,.93,.78)*(pow(k,260.)*1.5+pow(k,38.)*.16);
    c=mix(c,vec3(.13,.21,.34),exp(-(H-p.y)*42.)*.75);}
  put(1.-exp(-c*1.55));}`},

{name:'Aurora Lake',sound:5,bake:`
#define LSCALE .19
#define LSEED vec2(3.1,11.7)
#define LHEIGHT 3.7
#define LNEAR 7.
#define LFAR 21.
#define LCURVE .35
#define LSUN normalize(vec3(-.7,.42,-.35))
${TERRAIN}
vec4 shot(vec2 p){if(p.y<-.14)return vec4(0);vec3 q,n;float t,sh;if(!march(p,-.135,q,n,t,sh))return vec4(0);
  float di=max(dot(n,LSUN),0.)*sh,snow=S(.42,.68,n.y+.25*(fb(q.xz*3.,vec2(0),4)-.5)+.03*q.y);
  vec3 a=mix(vec3(.045,.055,.08),vec3(.62,.74,.9),snow);
  vec3 c=a*(di*vec3(.55,.74,.9)+vec3(.035,.085,.13)*(.4+.6*n.y));
  c=mix(c,vec3(.05,.13,.19),1.-exp(-max(t-9.,0.)*.022));
  c=mix(c,vec3(.07,.17,.22),exp(-q.y*2.6)*.55);return vec4(c,1);}${AA}`,live:`
const float H=-.135;
vec3 aur(vec2 p){vec3 rd=normalize(vec3(p.x,p.y-H+.02,1.));vec4 av=vec4(0),col=vec4(0);
  float j=h2(gl_FragCoord.xy);
  for(int i=0;i<30+Z;i++){float f=float(i)+j*.9;float pt=(.75+pow(f,1.35)*.0032)/(rd.y*1.7+.36);
    vec2 q=vec2(rd.x,rd.z)*pt;
    vec2 wp=texture(N,q*.034+vec2(1,0)*T).ra-.5;
    q+=wp*1.25;
    float v=1.-abs(2.*texture(N,q*vec2(.05,.105)+vec2(-1,1)*T+vec2(.31,.12)).r-1.);v=pow(v,9.);
    v*=.35+1.1*texture(N,q*vec2(.9,.12)+vec2(9,2)*T).r;
    v*=.25+.75*S(.3,.6,texture(N,q*.03+vec2(1,-1)*T+.4).a+.1);
    vec4 k=vec4((sin(1.-vec3(2.15,-.5,1.25)+f*.052)*.5+.5)*v,v);av=mix(av,k,.45);
    col+=av*exp2(-f*.075-2.1)*S(0.,4.,f);}
  return col.rgb*S(.0,.2,rd.y)*2.9;}
vec3 sky(vec2 p){float y=p.y-H;vec3 c=mix(vec3(.035,.105,.15),vec3(.007,.013,.045),S(0.,.42,y));
  return c+stars(p,.95)*S(.02,.3,y)+aur(p);}
void main(){vec2 p=screen(gl_FragCoord.xy),s=p;bool w=p.y<H;float dp=H-p.y;
  if(w){vec2 g=ripple(p,H,.55);s.y=H+dp*.96;s+=g*vec2(.008,.03)*S(0.,.12,dp);s.y=max(s.y,H+.002);}
  vec4 b=baked(s);vec3 c=b.a>.995?vec3(0):sky(s);
  float pulse=.5+.5*sin(W*31.+s.x*2.);
  c=c*(1.-b.a)+b.rgb*(1.+vec3(.0,.5,.32)*pulse*S(.0,.3,s.y-H));
  if(w)c=c*mix(vec3(.88),vec3(.42,.52,.58),S(0.,.36,dp))+vec3(.0,.012,.02);
  float mist=exp(-abs(p.y-H)*34.)*(.25+.6*fb(p*vec2(3.,9.),vec2(1,0),4));
  c=mix(c,vec3(.13,.27,.31),mist*.6);
  put(1.-exp(-c*1.5));}`},

{name:'Misty Pines',sound:3,bake:`${PINE}
// rgb = silhouette colour, a = nearness (used live to pour mist between the rows)
vec4 shot(vec2 p){vec4 c=vec4(0);float ig;
  for(int i=0;i<7+Z;i++){float k=float(i)/6.,sz=mix(.05,.62,k*k),cw=sz*mix(.26,.42,k);
    float gy=mix(.03,-.47,pow(k,.8))+(fb(vec2(p.x*mix(2.6,1.1,k)+float(i)*9.7,2.),vec2(0),3)-.5)*mix(.22,.16,k);
    float open=k>.7?S(.12,.62,abs(p.x+.05)):1.;
    float cov=S(.002,-.002,p.y-gy-sz*.03);float n=floor(p.x/cw);
    for(int j=-2;j<=2+Z;j++){float id=n+float(j);vec3 h=h3(vec2(id,float(i)*13.+3.));
      float x=(id+.5+(h.x-.5)*.8)*cw,op=k>.7?S(.2,.6,abs(x+.05)):1.;float s=sz*(.55+.7*h.y)*mix(.25,1.,op);
      float yy=mix(.03,-.47,pow(k,.8))+(fb(vec2(x*mix(2.6,1.1,k)+float(i)*9.7,2.),vec2(0),3)-.5)*mix(.22,.16,k);
      cov=max(cov,pine((p-vec2(x,yy))/s,h.z,.0012/s,ig));}
    float tex=ns(p*vec2(60.,90.))*.5+ns(p*vec2(23.,31.))*.5;
    vec3 a=mix(vec3(.13,.22,.25),vec3(.012,.03,.035),pow(k,.6))*(.7+.6*tex);
    c=mix(c,vec4(a,.12+.88*k),cov);}
  return c;}${AA}`,live:`
void main(){vec2 p=screen(gl_FragCoord.xy);vec2 sun=vec2(.12,.13);float d=length(p-sun);
  vec3 c=mix(vec3(1.,.66,.4),vec3(.22,.39,.5),S(-.02,.5,p.y+.12*abs(p.x-sun.x)));
  c=mix(c,vec3(.95,.52,.42),.45*exp(-pow((p.y-.2)*6.,2.)));
  float cl=S(.47,.72,fb(vec2(p.x*1.6,p.y*7.),vec2(1,0),6));
  c=mix(c,vec3(1.,.73,.56)+.25*exp(-d*5.),cl*.6*S(.05,.25,p.y));
  c+=vec3(1.,.62,.3)*(.45*exp(-d*6.)+.8*exp(-d*d*1100.));
  vec4 b=baked(p);float k=b.a;
  vec3 far=mix(vec3(.8,.55,.45),vec3(.47,.55,.6),min(1.,S(.1,-.22,p.y)+.2*S(0.,.6,d)));
  float m1=fb(p*vec2(2.1,5.5)+k*.9,vec2(1,0),5),m2=fb(p*vec2(3.4,8.)-k*1.1,vec2(-1,0),5);
  float low=S(.2,-.3,p.y);
  float fog=clamp((1.-k)*(.62+.5*low)+ (m1*m2*3.2-.66)*(1.05-k*.85)*(.5+low),0.,1.);
  vec3 tree=mix(b.rgb,far*(.82+.4*m1),fog);
  c=mix(c,tree,S(.0,.1,k));
  vec2 an=(p-sun)/max(d,.001);
  float ray=texture(N,an*.2+.3+vec2(0,1)*T).r*texture(N,an*.45+.7+vec2(0,-2)*T).r;
  c+=vec3(1.,.72,.42)*S(.12,.55,ray)*exp(-d*3.)*.26*S(.0,.2,d);
  c=min(c,vec3(1));put(c*c*(3.-2.*c)*.35+c*.65);}`},

{name:'Above the Clouds',sound:5,bake:`
#define LSCALE .15
#define LSEED vec2(21.3,5.2)
#define LHEIGHT 5.
#define LNEAR 9.
#define LFAR 21.
#define LCURVE -.12
#define LSUN normalize(vec3(.75,.22,.42))
${TERRAIN}
vec4 shot(vec2 p){if(p.y<-.32)return vec4(0);vec3 q,n;float t,sh;if(!march(p,-.2,q,n,t,sh))return vec4(0);
  float di=max(dot(n,LSUN),0.)*sh,snow=S(.4,.66,n.y+.3*(fb(q.xz*3.,vec2(0),4)-.5));
  vec3 a=mix(vec3(.17,.11,.13),vec3(.85,.8,.86),snow);
  vec3 c=a*(di*vec3(1.75,.86,.42)+vec3(.27,.2,.36)*(.5+.5*n.y)+vec3(.22,.09,.05)*max(n.x,0.));
  c=mix(c,vec3(.84,.5,.44),1.-exp(-max(t-9.,0.)*.03));return vec4(c,1);}${AA}`,live:`
void main(){vec2 p=screen(gl_FragCoord.xy),sun=vec2(min(.38,R.x/R.y*.3),.045);float d=length(p-sun);
  vec3 c=mix(vec3(1.,.63,.36),vec3(.72,.4,.47),S(-.02,.22,p.y));c=mix(c,vec3(.2,.24,.45),S(.1,.55,p.y));
  float ci=fb(vec2(p.x*1.3+p.y*1.2,p.y*8.),vec2(1,0),6);
  c=mix(c,vec3(1.,.66,.5),S(.48,.75,ci)*.7*S(0.,.2,p.y));
  c+=vec3(1.,.6,.25)*(.5*exp(-d*4.5)+.55*exp(-d*13.))+vec3(1.,.9,.7)*S(.031,.026,d);
  vec4 b=baked(p);
  for(int i=0;i<9+Z;i++){float k=float(i)/8.;
    if(i==2)c=c*(1.-b.a)+b.rgb;
    float f=mix(8.5,1.35,pow(k,.55)),y0=mix(-.035,-.46,pow(k,1.25)),am=mix(.04,.27,k);
    vec2 v=vec2(i%2==0?1:1,0)*(1.+floor(k*1.99));
    vec2 q=vec2(p.x*f+float(i)*7.3,(p.y-y0)*f*1.55+float(i)*3.1);
    float big=fb(vec2(p.x*f*.55+float(i)*5.7,float(i)*2.3),v,2);
    float n=fb(q,v,6),l=fb(q+normalize(sun-p+vec2(0,.12))*.2,v,4);
    float e=y0+am*(big-.42)*1.25+am*(n-.5)*1.15-p.y;
    float a=S(0.,.012+.03*k,e);
    float li=clamp((n-l)*3.4+.42,0.,1.)*exp(-max(e,0.)/(am*.62+.012));
    float near=exp(-abs(p.x-sun.x)*1.5);
    vec3 sh=mix(vec3(.66,.4,.5),vec3(.17,.16,.33),k),hi=mix(vec3(1.,.7,.5),vec3(1.,.66,.5),k);
    vec3 cc=mix(sh,hi*(.8+.45*near),li)+vec3(1.,.55,.25)*near*(1.-a)*.35;
    c=mix(c,cc,a*.95);}
  c+=vec3(1.,.5,.2)*exp(-d*3.)*.13;c=min(c,vec3(1));put(c*c*(3.-2.*c)*.3+c*.7);}`},

{name:'Winter Cabin',sound:5,bake:`${PINE}
float bx(vec2 p,vec2 b){p=abs(p)-b;return max(p.x,p.y);}
vec4 shot(vec2 p){vec4 c=vec4(0);float px=1./R.y;
  for(int i=0;i<6+Z;i++){float k=float(i)/5.,sz=mix(.15,.8,k*k),cw=sz*mix(.3,.46,k);
    float n=floor(p.x/cw),base=mix(-.09,-.3,k);
    float hill=base+(fb(vec2(p.x*1.6+float(i)*4.,1.),vec2(0),2)-.5)*.12;
    for(int j=-2;j<=2+Z;j++){float id=n+float(j);vec3 h=h3(vec2(id,float(i)*17.+8.));float x=(id+.5+(h.x-.5)*.75)*cw;
      if(k>.5&&abs(x-.06)<mix(.3,.62,k))continue;
      float s=sz*(.6+.6*h.y),f;vec2 q=(p-vec2(x,hill-.01))/s;float a=pine(q,h.z,.0012/s,f);
      float sn=S(.62,.12,f+.6*(ns(q*vec2(38.,50.)+h.z*50.)-.5))*(.6+.4*S(.12,-.1,q.x))*S(.0,.035,abs(q.x)+.02*ns(q*90.));
      vec3 dk=mix(vec3(.2,.27,.44),vec3(.035,.06,.12),k),wh=mix(vec3(.38,.46,.66),vec3(.5,.62,.85),k);
      c=mix(c,vec4(mix(dk,wh,sn*.85),1),a);}
    float g=S(px,-px,p.y-hill);float un=fb(p*vec2(5.,14.)+float(i),vec2(0),5);
    c=mix(c,vec4(mix(vec3(.3,.38,.58),vec3(.42,.52,.76),un+.25*S(-.1,.0,p.y-hill)),1),g);}
  // cabin
  vec2 q=p-vec2(.06,-.235);float wall=S(px,-px,bx(q-vec2(0,.0),vec2(.15,.062)));
  float logs=abs(fract(q.y*62.)-.5)*2.;
  vec3 wd=vec3(.17,.105,.085)*(.55+.55*logs)*(.8+.4*ns(q*vec2(30.,260.)));
  c=mix(c,vec4(wd,1),wall);
  float ch=S(px,-px,bx(q-vec2(.085,.155),vec2(.014,.05)));c=mix(c,vec4(vec3(.17,.14,.16)*(.7+.6*ns(q*200.)),1),ch);
  c=mix(c,vec4(.68,.78,.97,1),S(px,-px,length((q-vec2(.085,.207))*vec2(1.,2.2))-.018));
  // roof seen from the front: a deep snowy slab
  float ry=(q.y-.055)/.105,hw=mix(.178,.115,ry)+.003*sin(q.y*90.);
  float un=(ns(vec2(q.x*26.,3.))-.5)*.016;
  float roof=S(px,-px,max(abs(q.x)-hw,max(.05+un-q.y,q.y-.158-un*.5)));
  float nn=fb(q*vec2(14.,26.),vec2(0),5);
  c=mix(c,vec4(mix(vec3(.4,.5,.74),vec3(.74,.83,1.),clamp(ry*.7+nn*.5,0.,1.)),1),roof);
  c.rgb*=1.-.55*S(.02,.0,.052-q.y)*step(q.y,.05+un)*wall;
  // windows & door
  float gl=0.;for(int i=0;i<3+Z;i++){float x=i==0?-.098:i==1?-.042:.1;vec2 w=q-vec2(x,.0);
    float a=S(px,-px,bx(w,vec2(.02,.024))),in_=S(px,-px,bx(w,vec2(.0165,.0205)));
    float bar=S(.0016,.0008,abs(w.x))+S(.0016,.0008,abs(w.y));
    c=mix(c,vec4(.09,.05,.04,1),a);c.rgb=mix(c.rgb,mix(vec3(1.,.8,.42),vec3(1.,.5,.16),length(w)*38.)*(1.-.75*min(bar,1.)),in_);
    c=mix(c,vec4(.72,.82,1,1),S(px,-px,length((w-vec2(0,-.0265))*vec2(1.,5.5))-.023));
    gl+=exp(-dot(w,w)*700.);
    vec2 r=p-vec2(.06+x*1.25,-.335);gl+=1.25*exp(-dot(r*vec2(1.1,2.2),r*vec2(1.1,2.2))*190.)*S(-.29,-.31,p.y);}
  vec2 w=q-vec2(.032,-.013);c.rgb=mix(c.rgb,vec3(.23,.1,.06)*(.8+.4*ns(w*vec2(300.,20.))),S(px,-px,bx(w,vec2(.017,.043))));
  c.rgb=mix(c.rgb,vec3(1.,.74,.36),S(px,-px,bx(w-vec2(0,.02),vec2(.009,.011))));
  // front snow
  float fy=-.292+(fb(vec2(p.x*3.,8.),vec2(0),4)-.5)*.045;float sf=fb(p*vec2(4.,16.),vec2(0),6);
  vec3 sn=mix(vec3(.24,.32,.53),vec3(.56,.67,.93),S(.3,.7,sf+.25*S(-.05,.0,p.y-fy)))*mix(.72,1.,S(-.5,-.28,p.y));
  c=mix(c,vec4(sn,1),S(px*1.5,-px*1.5,p.y-fy));
  c.rgb+=vec3(1.,.5,.17)*gl*.42*c.a;return c;}${AA}`,live:`
void main(){vec2 p=screen(gl_FragCoord.xy);
  vec3 c=mix(vec3(.75,.5,.6),vec3(.13,.18,.39),S(-.12,.3,p.y));c=mix(c,vec3(.05,.075,.2),S(.15,.55,p.y));
  c+=stars(p,.7)*S(.1,.4,p.y);
  c=mix(c,vec3(.5,.43,.6),S(.5,.74,fb(p*vec2(1.7,5.),vec2(1,0),5))*.45);
  vec4 b=baked(p);c=c*(1.-b.a)+b.rgb;
  // chimney smoke, leaning with height
  vec2 q=p-vec2(.145,-.025);float y=max(q.y,0.);
  float wx=q.x-y*.35-.03*sin(y*9.-W*40.)*S(0.,.2,y),wd=.007+y*.13;
  float sm=fb(vec2(wx*9.,q.y*7.),vec2(0,-9),4);
  c=mix(c,vec3(.62,.6,.75),S(0.,.012,q.y)*exp(-wx*wx/(wd*wd))*S(.2,.62,sm)*exp(-y*3.6)*.95);
  float fl=.5+.25*sin(W*97.)+.25*sin(W*151.+1.);vec2 g=p-vec2(.06,-.26);
  c+=vec3(1.,.5,.18)*exp(-dot(g*vec2(1.,1.7),g*vec2(1.,1.7))*20.)*(.1+.035*fl);
  c=mix(c,vec3(.5,.53,.74),exp(-pow((p.y+.13)*8.,2.))*.42*fb(p*vec2(2.2,6.),vec2(1,0),5));
  for(int i=0;i<8+Z;i++){float k=float(i)/7.,s=mix(26.,3.6,pow(k,.6));
    vec2 u=p*s+vec2(float(i)*3.7+.3*sin(W*(20.+float(i)*3.)+p.y*2.5),0);float cx=floor(u.x);
    u.y+=64.*(h1(cx+float(i)*57.)+T*floor(mix(9.,5.,k)+h1(cx*3.+float(i))*2.));
    vec2 id=vec2(cx,mod(floor(u.y),64.));vec3 h=h3(id+float(i)*91.);
    vec2 d=fract(u)-.5-vec2((h.x-.5)*.55+.1*sin(W*floor(50.+h.z*40.)+h.y*TAU),(h.y-.5)*.55);
    float r=mix(.05,.085,h.z)*mix(1.,.75,k);
    c+=vec3(.82,.88,1.)*S(r,r*mix(.35,-.4,k),length(d))*step(.35,h.x)*mix(.5,.42,k);}
  put(c);}`},

{name:'Midnight City',sound:4,bake:`
vec4 shot(vec2 p){vec4 c=vec4(0);const float H=-.17;if(p.y<H)return c;
  for(int i=0;i<5+Z;i++){float k=float(i)/4.;float cw=mix(.052,.105,k),x=p.x/cw+float(i)*17.3,id=floor(x),f=fract(x);
    vec3 h=h3(vec2(id,float(i)*7.+2.)),g=h3(vec2(id+50.,float(i)*3.+9.));
    float cen=exp(-pow(((id+.5-float(i)*17.3)*cw+.12)*1.7,2.)),top=mix(.17,.085,k)+ (mix(.3,.17,k)*h.x*h.x+.05*h.y)*(.45+.9*cen);
    float wd=mix(.36,.485,h.y),dx=abs(f-.5),y=p.y-H;
    float set=y>top*.82?wd*(g.x>.5?.66:1.):y>top*.62?wd*(g.y>.45?.84:1.):wd;
    float cap=g.z>.7?top+max(0.,(set-dx))*cw*1.3:top;
    float cov=S(.0008,-.0008,max((dx-set)*cw,y-cap));
    if(g.x>.62)cov=max(cov,S(.0011,.0004,dx*cw)*step(y,top*1.17+.02));
    vec3 a=mix(vec3(.075,.085,.15),vec3(.016,.02,.042),k);
    a*=.75+.5*S(0.,.3,y)+ .35*S(.0,.5,f);
    float ws=mix(.0042,.0066,k);vec2 q=vec2((f-.5)*cw,y)/vec2(ws,ws*1.42),wi=floor(q),wf=fract(q);
    vec3 r=h3(wi+vec2(id*13.+float(i)*71.,h.z*300.));float rowlit=h1(wi.y+id*31.+float(i)*7.);
    float on=step(mix(.66,.55,k)-.28*step(.86,rowlit)+.12*h.z,r.x);
    float win=S(.14,.24,wf.x)*S(.86,.76,wf.x)*S(.2,.3,wf.y)*S(.84,.74,wf.y);
    win*=step(y,top*.965)*step(dx*cw,set*cw-.0022);
    vec3 wc=mix(vec3(1.,.66,.31),mix(vec3(1.,.87,.66),vec3(.6,.8,1.),step(.6,h.z)),r.y);
    a+=wc*win*on*(.3+1.1*r.z*r.z)*mix(.7,1.1,k);
    a+=win*(1.-on)*vec3(.012,.018,.035);
    if(g.y>.72)a+=mix(vec3(.2,.5,1.),vec3(1.,.55,.2),step(.5,h.x))*exp(-abs(y-top*.985)*420.)*.7;
    a=mix(a,vec3(.2,.15,.24),(1.-k)*.32+.3*exp(-y*16.)*(1.-k*.6));
    c=mix(c,vec4(a,1),cov);}
  float y=p.y-H;c.rgb+=vec3(1.,.58,.25)*exp(-y*75.)*.38;
  float lx=fract(p.x*24.)-.5;c.rgb+=vec3(1.,.72,.4)*exp(-(lx*lx/576.+pow(y-.011,2.))*190000.)*1.1;
  return c;}${AA}`,live:`
const float H=-.17;
vec3 sky(vec2 p){float y=p.y-H;vec3 c=mix(vec3(.26,.16,.25),vec3(.022,.032,.085),S(0.,.55,y));
  float n=fb(p*vec2(1.7,4.2),vec2(1,0),6),m=fb(p*vec2(1.7,4.2)+vec2(.1,.35),vec2(1,0),4);
  c=mix(c,mix(vec3(.055,.06,.13),vec3(.36,.23,.31),clamp(.5+(n-m)*3.-y*.6,0.,1.)),S(.44,.7,n)*.75);
  return c+stars(p,.5)*S(.25,.5,y)*S(.6,.42,n);}
vec3 traffic(vec2 p){vec3 c=vec3(0);float y=p.y-H;if(y>.03)return c;
  for(int i=0;i<2+Z;i++){float d=i==0?1.:-1.,s=7.,x=p.x*s+64.*T*d*(i==0?4.:3.)+float(i)*.4;float id=mod(floor(x),64.),r=h1(id+float(i)*80.);
    vec2 q=vec2((fract(x)-.5-(r-.5)*.6)/s,y-.0045-float(i)*.003);
    c+=(i==0?vec3(1.,.13,.06):vec3(1.,.9,.7))*exp(-dot(q*vec2(.55,1.),q*vec2(.55,1.))*260000.)*step(.35,r);}
  return c;}
void main(){vec2 p=screen(gl_FragCoord.xy),s=p;bool w=p.y<H;float dp=H-p.y;vec3 c;
  if(w){vec2 g=ripple(p,H,.5);
    s.y=H+dp;c=vec3(0);float wt=0.;
    // long vertical smears, as city light really falls on water
    for(int i=0;i<9+Z;i++){float k=(float(i)+h2(gl_FragCoord.xy+float(i)*7.))/9.-.5;
      vec2 u=vec2(s.x+g.x*.011*S(0.,.1,dp),max(H+.001,H+dp*(1.+k*1.15)+g.y*.04*S(0.,.1,dp)));
      vec4 b=textureLod(B,vec2(u.x*R.y/R.x,u.y)+.5,1.6+1.6*S(0.,.2,dp));float e=1.-abs(k);c+=(vec3(.09,.065,.12)*(1.-b.a)+b.rgb*1.9+traffic(u))*e;wt+=e;}
    c/=wt;c*=(.92+.35*g.y)*mix(1.,.5,S(0.,.34,dp));c+=vec3(.004,.01,.025);
    c*=.35+.65*S(0.,.006,dp);
  }else{vec4 b=baked(s);c=sky(s)*(1.-b.a)+b.rgb+traffic(s);
    for(int i=0;i<5+Z;i++){vec3 h=h3(vec2(float(i),4.));float bl=pow(.5+.5*sin(W*floor(110.+h.z*60.)+h.x*TAU),6.);
      vec2 q=s-vec2(-.55+float(i)*.27+h.x*.1,H+.2+.17*h.y);c+=vec3(1.,.08,.05)*bl*b.a*exp(-dot(q,q)*90000.);}}
  float m=fb(p*vec2(2.,7.),vec2(1,0),5);c=mix(c,vec3(.3,.2,.27),exp(-abs(p.y-H-.02)*13.)*m*.42);
  put(c);}`},

{name:'Blue Reef',sound:7,live:`
float caus(vec2 q){vec2 w=texture(N,q*.021+vec2(3,2)*T).ra-.5;
  float a=1.-abs(2.*texture(N,q*.045+w*.05+vec2(6,-5)*T).r-1.),b=1.-abs(2.*texture(N,q*.057-w*.05+vec2(-5,7)*T).a-1.);
  return pow(a,9.)*.6+pow(b,9.)*.6+pow(a*b,5.)*1.6;}
float fish(vec2 q,float w){q.y+=.05*sin(q.x*2.6+w)*S(.6,-1.4,q.x);
  float b=length(vec2(q.x*.95,q.y*(2.5+.55*q.x)))-1.;vec2 t=q+vec2(1.32,0);
  float tl=max(abs(t.y)-.44*S(.42,-.4,t.x)-.02,abs(t.x)-.36);return min(b,tl*1.4);}
void main(){vec2 p=screen(gl_FragCoord.xy);float A=R.x/R.y;
  vec2 sun=vec2(-.12,.72);float d=length((p-sun)*vec2(.8,1.));
  vec3 c=mix(vec3(.16,.72,.78),vec3(.006,.075,.17),S(.15,1.15,d));
  if(p.y>.1){float z=1./(p.y+.03);c+=vec3(.6,1.,.95)*caus(vec2(p.x*z,z)*2.6)*S(.18,.5,p.y)*.42*exp(-abs(p.x-sun.x)*1.3);}
  vec2 v=p-vec2(-.12,.95);float an=v.x/-v.y;
  float ray=texture(N,vec2(an*.5,.2)+vec2(1,2)*T).r*.6+texture(N,vec2(an*1.25,.6)+vec2(-1,3)*T).r*.4;
  float r2=texture(N,vec2(an*3.1,.1)+vec2(2,5)*T).r;
  c+=vec3(.42,.92,.88)*S(.45,.85,ray+.18*(r2-.5))*S(-.55,.5,p.y)*.55*exp(-abs(an)*1.1);
  // sandy floor
  float fl=-.255+(fb(vec2(p.x*1.4,3.),vec2(0),3)-.5)*.07;
  if(p.y<fl){float z=.34/(fl+.1-p.y);vec2 q=vec2(p.x*z*2.,z*3.)*2.4;
    vec3 s=mix(vec3(.05,.27,.33),vec3(.22,.5,.5),fb(q*vec2(1.,2.),vec2(0),4));
    s+=vec3(.5,.9,.8)*caus(q*2.1)*.5;c=mix(c,s,S(0.,.13,fl-p.y)*.85);}
  // drifting schools
  for(int i=0;i<3+Z;i++){float k=float(i),dir=i==1?-1.:1.,sc=mix(24.,10.5,k/2.);
    vec2 u=p*sc;u.y+=.5*sin(W*(9.+k*2.)+p.x*2.)+k*.37;u.x-=dir*64.*T*(i==2?5.:9.-k*2.);
    vec2 id=floor(u);id.x=mod(id.x,64.);vec3 h=h3(id+k*33.);
    float grp=S(.5,.62,texture(N,vec2(id.x/64.,id.y*.043+k*.31)).r)*S(-.24,-.1,p.y)*S(.42,.3,p.y);
    if(h.x<grp*.75){vec2 q=(fract(u)-.5-(h.yz-.5)*vec2(.3,.34))*vec2(dir,1)/(.12+.07*h.z);
      float f=fish(q,W*floor(300.+h.y*120.)+h.z*TAU),a=S(.12,-.12,f);
      vec3 base=i==2?mix(vec3(1.,.5,.14),vec3(1.,.75,.25),h.y):mix(vec3(.08,.32,.42),vec3(.12,.42,.5),h.y);
      base*=.65+.5*S(-.5,.45,q.y);if(i==2)base=mix(base,vec3(1.,.95,.85),S(.13,.07,abs(q.x-.3)));
      c=mix(c,mix(base,c,i==2?.25:.42),a);}}
  // reef banks and soft corals, back to front
  for(int i=0;i<4+Z;i++){float k=float(i)/3.;float e=abs(p.x+(k-.5)*.25)/A*2.;
    float x=p.x*mix(3.,2.,k)+float(i)*8.1;
    float top=mix(-.27,-.5,k)+S(.28,1.05,e)*mix(.13,.37,k)+(fb(vec2(x,5.),vec2(0),3)-.5)*.26;
    float bump=fb(p*mix(15.,8.,k)+float(i)*5.,vec2(0),5);
    float y=top+(bump-.5)*.11-p.y;
    vec3 rk=mix(vec3(.02,.2,.28),vec3(.01,.07,.115),k)*(.55+1.3*bump);
    vec3 cr=h3(floor(p.xx*mix(9.,5.,k)+bump*1.5)+float(i));
    vec3 cl=cr.x<.33?vec3(.75,.2,.35):cr.x<.66?vec3(.5,.22,.62):vec3(.86,.45,.2);
    rk=mix(rk,cl*(.25+bump*.75),S(.5,.62,bump)*S(.13,.0,y)*mix(.35,.8,k));
    rk+=vec3(.25,.7,.65)*caus(p*vec2(14.,18.)+k*9.)*S(.16,.0,y)*.35*mix(1.,.5,k);
    rk=mix(rk,vec3(.03,.27,.36),(1.-k)*.45);
    c=mix(c,rk,S(-.002,.004+.004*k,y));
    // swaying fronds rooted on the bank
    float cw=mix(.022,.036,k),n=floor(p.x/cw);
    for(int j=-2;j<=2+Z;j++){float id=n+float(j);vec3 h=h3(vec2(id,float(i)*9.+1.));if(h.x<.42)continue;
      float x0=(id+.5)*cw,ee=abs(x0+(k-.5)*.25)/A*2.;
      float by=mix(-.27,-.5,k)+S(.28,1.05,ee)*mix(.13,.37,k)+(fbl(vec2(x0*mix(3.,2.,k)+float(i)*8.1,5.),3)-.5)*.26-.015;
      float L=mix(.05,.16,k)*(.4+h.y)*(.45+.8*S(.25,.8,ee)),t=(p.y-by)/L;if(t<0.||t>1.)continue;
      float sw=(sin(W*56.+x0*7.+t*1.7)*.28+sin(W*83.+h.z*6.+t*3.)*.1)*t*t*L;
      float wd=cw*.17*(1.-t*t)*(1.+.25*sin(t*40.+h.z*9.));
      vec3 fc=mix(vec3(.05,.36,.33),h.z>.6?vec3(.55,.2,.42):vec3(.24,.5,.24),k*.8)*(.3+.95*t);
      c=mix(c,fc,S(.0012,-.0012,abs(p.x-x0-sw)-wd)*.92*S(0.,.22,t));}}
  // suspended motes and slow bubbles
  for(int i=0;i<4+Z;i++){float k=float(i),s=7.+k*5.;vec2 u=p*s;float cx=floor(u.x);u.y-=64.*(T*(3.+floor(h1(cx+k*9.)*3.)+(i==0?4.:0.))+h1(cx*1.7+k));
    vec2 id=vec2(cx,mod(floor(u.y),64.));vec3 h=h3(id+k*77.);
    vec2 q=fract(u)-.5-vec2((h.x-.5)*.5+.12*sin(W*floor(40.+h.y*30.)+h.z*TAU),(h.y-.5)*.5);float r=length(q);
    if(i==0){float rr=.03+.055*h.y,on=step(.8,h.z);c+=on*vec3(.6,1.,1.)*(S(.013,.0,abs(r-rr))*.35+S(rr*.35,.0,length(q-vec2(-.4,.4)*rr))*.6);}
    else c+=vec3(.5,.9,.9)*S(.035,.0,r)*.28*h.z;}
  put(c);}`},

{name:'Lantern Lake',sound:3,bake:`
#define LSCALE .16
#define LSEED vec2(12.7,38.4)
#define LHEIGHT 4.
#define LNEAR 8.
#define LFAR 24.
#define LCURVE .5
#define LSUN normalize(vec3(.5,.4,-.5))
${TERRAIN}${PINE}
vec4 shot(vec2 p){const float H=-.2;if(p.y<H-.002)return vec4(0);vec3 q,n;float t,sh;vec4 c=vec4(0);
  if(march(p,H,q,n,t,sh)){float di=max(dot(n,LSUN),0.)*sh;
    vec3 a=vec3(.07,.075,.15)*(.3+.9*di)+vec3(.03,.02,.04);
    c=vec4(mix(a,vec3(.2,.14,.24),1.-exp(-max(t-8.,0.)*.035)),1);c.rgb=mix(c.rgb,vec3(.32,.2,.24),exp(-(p.y-H)*24.)*.5);}
  float A=R.x/R.y*.5,ig;for(int i=0;i<2+Z;i++){float cw=.034+.014*float(i),m=floor(p.x/cw);
    for(int j=-2;j<=2+Z;j++){float id=m+float(j);vec3 h=h3(vec2(id,float(i)+70.));float x=(id+h.x)*cw,e=S(.35,1.,abs(x+.06)/A);
      float s=(.05+.17*e)*(.5+.7*h.y)*(.7+.3*float(i));
      c=mix(c,vec4(mix(vec3(.05,.045,.08),vec3(.02,.02,.04),float(i)),1),pine((p-vec2(x,H-.006))/s,h.z,.0012/s,ig)*step(.12,e));}}
  return c;}${AA}`,live:`
const float H=-.2;
vec3 lamps(vec2 p){vec3 c=vec3(0);
  for(int i=0;i<6+Z;i++){float k=float(i)/5.,s=mix(15.,2.7,pow(k,.75));vec2 u=p*s+vec2(float(i)*3.33,0);
    float cx=floor(u.x),r0=h1(cx+float(i)*37.);u.y-=32.*(T*(i>3?3.:4.+floor(k*2.))+r0);
    vec2 id=vec2(cx,mod(floor(u.y),32.));vec3 h=h3(id+float(i)*61.+5.);if(h.x>mix(.24,.36,k)*(.35+1.3*S(.35,.65,texture(N,id/32.+float(i)*.17).r)))continue;
    vec2 q=fract(u)-.5-vec2((h.y-.5)*.34+.07*sin(W*floor(22.+h.z*16.)+h.y*TAU),(h.z-.5)*.3);
    float a=.07*sin(W*floor(26.+h.y*14.)+h.z*9.);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
    float z=.085+.02*h.z;vec2 e=q/z;float aa=1.6*s/(R.y*z);
    // paper balloon: domed top, tapering to an open flame below
    float wd=.62*sqrt(max(0.,1.-pow(max(e.y-.25,0.)/.75,2.)))*mix(.7,1.,S(-1.,.25,e.y));
    float body=S(aa,-aa,abs(e.x)-wd)*S(-1.-aa,-1.+aa,e.y)*S(1.+aa,1.-aa,e.y);
    float fl=.9+.1*sin(W*floor(170.+h.x*200.)+h.z*20.);
    vec3 pc=mix(vec3(1.,.83,.42),vec3(.93,.3,.07),S(-1.,.95,e.y+.35*e.x*e.x));
    pc*=(1.05-.38*S(.2,1.,abs(e.x)/max(wd,.01)))*(1.-.1*S(.06,.0,abs(abs(e.x)-wd*.42)));
    pc+=vec3(1.,.8,.5)*exp(-dot(e-vec2(0,-.85),e-vec2(0,-.85))*6.)*.7;
    float g=length(q);c=mix(c,pc*fl,body*mix(.75,1.,k));
    c+=(1.-body)*vec3(1.,.42,.12)*fl*exp(-g*g*62.)*.3*S(.5,.3,max(abs(q.x),abs(q.y)))*mix(.7,1.,k);}
  return c;}
vec3 sky(vec2 p){float y=p.y-H;vec3 c=mix(vec3(.36,.19,.27),vec3(.085,.075,.2),S(0.,.3,y));c=mix(c,vec3(.02,.028,.09),S(.18,.68,y));
  float n=fb(p*vec2(1.5,4.5),vec2(1,0),5);c=mix(c,vec3(.24,.14,.25),S(.48,.75,n)*.5);
  return c+stars(p,.8)*S(.12,.4,y);}
void main(){vec2 p=screen(gl_FragCoord.xy),s=p;bool w=p.y<H;float dp=H-p.y;
  if(w){vec2 g=ripple(p,H,.42);s.y=H+dp;s+=g*vec2(.007,.026)*S(0.,.1,dp);s.y=max(s.y,H+.001);}
  vec4 b=baked(s);vec3 c=sky(s)*(1.-b.a)+b.rgb;vec3 l=lamps(s);
  c=c*(1.-clamp(max(l.r,l.g)*.8,0.,1.)*.8)+l;
  if(w)c=c*mix(vec3(.8,.76,.8),vec3(.45,.42,.55),S(0.,.3,dp))+vec3(.006,.006,.02);
  c=mix(c,vec3(.42,.25,.28),exp(-abs(p.y-H)*26.)*fb(p*vec2(2.4,9.),vec2(1,0),5)*.55);
  put(c);}`},

{name:'Firefly Meadow',sound:3,bake:`${PINE}
vec4 shot(vec2 p){vec4 c=vec4(0);float ig;
  for(int i=0;i<3+Z;i++){float k=float(i)/2.;float y=mix(.02,-.13,k)+(fb(vec2(p.x*1.1+float(i)*6.,9.),vec2(0),6)-.5)*mix(.22,.12,k);
    c=mix(c,vec4(mix(vec3(.13,.24,.34),vec3(.045,.12,.17),k),1),S(.0015,-.0015,p.y-y));}
  for(int i=0;i<3+Z;i++){float k=float(i)/2.,cw=mix(.028,.06,k),m=floor(p.x/cw);
    for(int j=-2;j<=2+Z;j++){float id=m+float(j);vec3 h=h3(vec2(id,float(i)+20.));float x=(id+h.x)*cw;
      float e=S(mix(.05,.35,k),mix(.6,.85,k),abs(x-.1)),s=mix(.06,.2,k)*(.6+.6*h.y)*(.4+1.3*e);
      c=mix(c,vec4(mix(vec3(.05,.13,.18),vec3(.012,.045,.065),k)*(.8+.5*ns(p*60.)),1),pine((p-vec2(x,-.15-.03*k))/s,h.z,.0012/s,ig)*step(k*.15,e));}}
  float g=S(.003,-.003,p.y+.145+.02*(fb(vec2(p.x*3.,1.),vec2(0),4)-.5));
  c=mix(c,vec4(mix(vec3(.075,.17,.18),vec3(.02,.06,.065),S(-.14,-.4,p.y))*(.7+.6*fb(p*vec2(30.,70.),vec2(0),3)),1),g);
  return c;}${AA}`,live:`
void main(){vec2 p=screen(gl_FragCoord.xy),m=vec2(.1,.24);float d=length(p-m);
  vec3 c=mix(vec3(.24,.42,.47),vec3(.025,.06,.15),S(-.1,.5,p.y));
  c+=stars(p,.85)*S(.0,.3,p.y)*S(.06,.4,d);
  vec2 u=(p-m)/.043;float mo=S(.0442,.0418,d);
  c+=vec3(.42,.62,.62)*(.42*exp(-d*5.)+.4*exp(-d*20.));
  c=mix(c,vec3(1.,.98,.88)*(1.05-.4*S(.36,.7,fb(u*1.5+vec2(3.,8.),vec2(0),6))),mo);
  float n=fb(p*vec2(1.6,5.5),vec2(1,0),6);c=mix(c,vec3(.27,.42,.49)+.5*exp(-d*6.),S(.5,.76,n)*.6);
  vec4 b=baked(p);c=c*(1.-b.a)+b.rgb;
  float f1=fb(p*vec2(1.7,8.),vec2(1,0),5),f2=fb(p*vec2(2.6,11.)+4.,vec2(-1,0),5);
  c=mix(c,vec3(.3,.49,.52),clamp(exp(-pow((p.y+.13)*8.,2.))*(f1+f2-.45),0.,1.)*.75);
  // grass and lavender, five depths, moved by travelling gusts
  for(int i=0;i<6+Z;i++){float k=float(i)/5.,cw=mix(.0065,.021,k),gy=mix(-.21,-.56,k),n0=floor(p.x/cw);
    float hi=gy+mix(.075,.36,k)*1.12;
    if(p.y<=hi)
    for(int j=-4;j<=4+Z;j++){float id=n0+float(j);vec3 h=h3(vec2(id,float(i)*19.+6.));
      float x0=(id+h.x)*cw,L=mix(.05,.29,k)*(.45+.65*h.y),t=(p.y-gy)/L;if(t<-.3||t>1.)continue;t=max(t,0.);
      float gust=sin(W*44.-x0*4.+k*2.)*.6+sin(W*71.-x0*9.+h.z*2.)*.3;
      float bend=((h.z-.5)*.36+gust*.12)*L*t*t;float dx=abs(p.x-x0-bend);
      bool fl=h.z>.62;float wd=fl?cw*.055:cw*.17*(1.-t);
      vec3 gc=mix(vec3(.055,.16,.15),vec3(.006,.03,.034),k)*(.55+1.25*t)+vec3(.1,.2,.17)*t*t*(1.-k)*.6;
      c=mix(c,gc,S(.0008,-.0008,dx-wd));
      if(fl&&t>.62){float s=(t-.62)/.38,bud=.55+.45*abs(sin(s*17.+h.x*5.));
        float w2=cw*.27*bud*sqrt(max(0.,sin(3.14*clamp(s*.92+.06,0.,1.))));
        vec3 vc=mix(vec3(.42,.36,.7),vec3(.2,.13,.38),k)*(.45+.75*bud*s+.2*step(0.,p.x-x0-bend));
        c=mix(c,vc,S(.0012,-.0012,dx-w2));}}
    c=mix(c,vec3(.2,.37,.4),.1*(1.-k)*f1);
    // fireflies float between the depths
    float s=mix(9.,3.2,k);vec2 q=p*s+float(i)*5.3,ci=floor(q);
    for(int a=-1;a<=1+Z;a++)for(int e=-1;e<=1+Z;e++){vec2 g=ci+vec2(a,e);vec3 r=h3(g+float(i)*47.);if(r.x>.42)continue;
      vec2 o2=.5+.42*vec2(sin(W*floor(18.+r.y*14.)+r.z*TAU),sin(W*floor(15.+r.z*17.)+r.y*TAU));
      vec2 v=fract(q)-vec2(a,e)-o2;float l=dot(v,v),bl=pow(.5+.5*sin(W*floor(52.+r.z*46.)+r.x*40.),2.);
      float yy=(g.y+o2.y-float(i)*5.3)/s;bl*=S(.07,-.08,yy);
      c+=bl*(vec3(1.,.92,.4)*exp(-l*mix(1500.,2600.,k))*1.3+vec3(.62,.75,.14)*exp(-l*70.)*.26);}}
  put(c);}`},

{name:'Stardust Dunes',sound:5,bake:`
#define DOFF vec2(74.,47.6)
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float dune(vec2 x){float zz=x.y;x+=DOFF;vec2 w=vec2(vn(x*.3+40.),vn(x*.23+79.))-.5;
  float a=x.y*.36+x.x*.3+w.x*2.1+.1,f=fract(a),r=f<.76?S(-.12,.76,f):S(1.03,.76,f);
  return (r*.85*(.3+.8*vn(x*.2+9.))+vn(x*.21+60.)*.3+(w.y+.5)*.12)*S(.5,4.,zz+.6)*.85;}
vec4 shot(vec2 p){const float H=-.17;vec3 rd=normalize(vec3(p.x,p.y-H,1.2)),ro=vec3(0,.9,0),q;float t=.5;bool hit=true;
  if(rd.y>.12)return vec4(0);
  for(int i=0;i<220+Z;i++){q=ro+rd*t;float d=q.y-dune(q.xz);if(d<.0008*t)break;if(t>45.){hit=false;break;}t+=d*.32+.0005*t;}
  if(!hit)return rd.y<0.?vec4(.25,.17,.34,1):vec4(0);vec2 e=vec2(.006+.0022*t,0);float c0=dune(q.xz);
  vec3 n=normalize(vec3(dune(q.xz-e.xy)-dune(q.xz+e.xy),2.*e.x,dune(q.xz-e.yx)-dune(q.xz+e.yx)));
  float wv=vn(q.xz*1.4),rp=sin((q.z*1.2+q.x*.5+wv*.8)*58.);n=normalize(n+vec3(.25,0,1)*rp*.13*exp(-t*.3));
  vec3 L=normalize(vec3(-.8,.34,.3));float sh=1.,u=.06;for(int i=0;i<30+Z;i++){vec3 s=q+L*u;float d=s.y-dune(s.xz);sh=min(sh,.4+9.*d/u);if(sh<0.)break;u+=clamp(d,.03,.4);}
  float di=max(dot(n,L),0.)*clamp(sh,0.,1.);
  vec3 c=vec3(.78,.5,.44)*di*1.35+vec3(.05,.045,.13)*(.5+.5*n.y)+vec3(.12,.05,.13)*max(-n.z,0.)*.5;
  c*=.93+.14*h2(floor(q.xz*900.))*exp(-t*.5);
  c=mix(c,vec3(.25,.17,.34),1.-exp(-t*t*.0035));return vec4(c,1);}${AA}`,live:`
void main(){vec2 p=screen(gl_FragCoord.xy);vec4 b=baked(p);const float H=-.17;vec3 c=vec3(0);
  if(b.a<.995){float y=p.y-H;c=mix(vec3(.3,.16,.32),vec3(.05,.045,.15),S(0.,.28,y));c=mix(c,vec3(.01,.014,.05),S(.15,.6,y));
    mat2 rt=mat2(.8,.6,-.6,.8);vec2 q=rt*(p-vec2(.05,.12));          // along / across the galaxy
    vec2 w=vec2(fb(q*2.6+3.,vec2(1,0),6),fb(q*2.6+17.,vec2(1,0),6))-.5;
    float ac=q.y+w.x*.1,band=exp(-ac*ac*24.),core=exp(-ac*ac*120.)*exp(-pow(q.x-.05,2.)*4.);
    float g=fb(q*4.5+w*1.3,vec2(1,0),7),du=fb(q*vec2(6.,15.)+w*2.2+21.,vec2(1,0),7);
    float dust=S(.43,.64,du)*exp(-pow((ac+.02)*11.,2.));
    vec3 neb=mix(vec3(.16,.22,.62),vec3(.72,.3,.6),S(.35,.68,fb(q*2.+w+30.,vec2(-1,0),4)));
    c+=neb*band*S(.22,.78,g)*1.05+vec3(1.,.72,.5)*core*(.35+.9*g)*.75;
    c*=1.-dust*vec3(.55,.6,.5);c+=stars(p,1.25)*(1.-.6*dust)*S(.0,.2,y);
    vec2 f=q*vec2(1.)*95.,fi=floor(f);vec3 h=h3(fi);vec2 z=fract(f)-.5-(h.xy-.5)*.6;
    c+=band*(1.-dust)*exp(-dot(z,z)*42.)*pow(h.z,4.)*vec3(.75,.72,.9)*.75*(.75+.25*sin(W*floor(70.+h.x*80.)+h.y*TAU));
    // a rare, unhurried meteor
    for(int i=0;i<2+Z;i++){float n=i==0?17.:11.,a=T*n+float(i)*.4,id=mod(floor(a),n),l=fract(a)*22.;if(l<1.){vec3 r=h3(vec2(id,float(i)+3.));
      vec2 di=normalize(vec2(r.x>.5?1.:-1.,-.42)),s=vec2((r.y-.5)*1.1,.2+.25*r.z)+di*l*.42,v=p-s;float al=dot(v,-di),ac2=length(v+di*al);
      c+=vec3(.85,.92,1.)*exp(-ac2*ac2*900000.)*S(.17,0.,al)*S(-.002,.002,al)*sin(l*3.1416)*.9;}}}
  c=1.-exp(-c*1.5);
  c=c*(1.-b.a)+b.rgb;
  float dr=fb(p*vec2(2.,13.),vec2(2,0),5);c=mix(c,vec3(.38,.25,.42),exp(-pow((p.y-H+.015)*17.,2.))*S(.3,.75,dr)*.55);
  put(c);}`}
];
