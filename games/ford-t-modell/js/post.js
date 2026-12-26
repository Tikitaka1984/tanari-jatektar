// Utófeldolgozás: kontaktárnyék (AO), látható por a napsugárban, mélységélesség, bloom, ACES, filmszemcse.
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH=`uniform sampler2D tDepth;uniform mat4 iP;uniform vec2 px;
vec3 vp(vec2 u){float d=texture2D(tDepth,u).x;vec4 c=iP*vec4(u*2.-1.,d*2.-1.,1.);return c.xyz/c.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
export class Post{
  constructor(R){this.R=R;this.s=new THREE.Scene();this.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.s.add(this.q);
    const M=(f,u,o)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 vUv;\n'+f,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o});const U=v=>({value:v});
    this.d={tDepth:U(null),iP:U(new THREE.Matrix4()),px:U(new THREE.Vector2())};
    this.mA=M(DEPTH+`uniform mat4 iV;uniform vec3 cam,S,sunC;uniform float time,vol,out_;uniform int ns,na;
      float win(vec3 p){ // analitikus ablakmaszk: a pontból a nap felé húzott egyenes átmegy-e üvegen
        float t=(-6.6-p.z)/S.z; if(t<0.)return 0.; vec3 q=p+S*t; float x=mod(q.x+15.,5.)-2.5; float s=.05+.012*t;
        float m=smoothstep(1.95+s,1.95-s,abs(x))*smoothstep(1.24-s,1.24+s,q.y)*smoothstep(5.75+s,5.75-s,q.y); if(m<=0.)return 0.;
        float gx=abs(fract((x+1.95)/1.3+.5)-.5)*1.3, gy=abs(fract((q.y-1.24)/2.05+.5)-.5)*2.05; m*=.45+.55*smoothstep(0.,.05+s*1.4,gx)*smoothstep(0.,.05+s*1.4,gy); return m*step(-15.,q.x)*step(q.x,15.);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=vec4(0.,1.,57.,58.)+i.x+i.y*57.+0.;
        #define H(a) fract(sin(a)*43758.5453)
        float a=i.x+i.y*57.+i.z*113.;return mix(mix(mix(H(a),H(a+1.),f.x),mix(H(a+57.),H(a+58.),f.x),f.y),mix(mix(H(a+113.),H(a+114.),f.x),mix(H(a+170.),H(a+171.),f.x),f.y),f.z);}
      void main(){vec3 P=vp(vUv);float g=ign(gl_FragCoord.xy);float ao=1.;
        if(na>0&&P.z>-60.){vec3 a=vp(vUv+vec2(px.x,0.))-P,b=P-vp(vUv-vec2(px.x,0.)),c=vp(vUv+vec2(0.,px.y))-P,d=P-vp(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
          float R=.34,occ=0.,rp=clamp(R/(-P.z)*.9,.004,.22);for(int i=0;i<20;i++){if(i>=na)break;float k=(float(i)+g)/float(na);float th=float(i)*2.39996+g*6.283;vec2 o=vec2(cos(th),sin(th))*rp*k*vec2(px.x/px.y,1.);vec3 v=vp(vUv+o)-P;float l2=dot(v,v);occ+=max(dot(v,n)-.004*-P.z,0.)/(l2+.006)*smoothstep(R*R*1.6,0.,l2);}
          ao=clamp(1.-occ*.30/float(na)*2.2*R*1.9,0.,1.);ao=pow(ao,1.5);}
        vec3 W=(iV*vec4(P,1.)).xyz,rd=W-cam;float L=min(length(rd),26.);rd=normalize(rd);float sum=0.,amb=0.;
        if(out_>.5){float D=min(length(W-cam),220.);float hz=(1.-exp(-D*.0034))*exp(-max(0.,cam.y+rd.y*D*.4)*.03);gl_FragColor=vec4(vec3(.66,.58,.47)*hz*vol+sunC*.035*hz*pow(max(dot(rd,S),0.),4.),ao);return;}
        for(int i=0;i<40;i++){if(i>=ns)break;float t=(float(i)+g)/float(ns);t=t*t*L;float dt=2.*sqrt(t/L)*L/float(ns);vec3 p=cam+rd*t;if(abs(p.x)>15.||p.z<-6.6||p.y>6.4)continue;
          float dn=.55+.9*n3(p*vec3(.8,1.1,.8)+vec3(time*.05,-time*.02,time*.03))*n3(p*2.3-vec3(time*.04,time*.05,0.));sum+=win(p)*dn*dt;amb+=dn*dt;}
        float mu=dot(rd,S);float ph=.35+1.15*pow(max(mu*.5+.5,0.),5.);gl_FragColor=vec4(vol*(sunC*sum*ph*.0060+vec3(.80,.88,1.)*amb*.0009),ao);}`,{...this.d,iV:U(new THREE.Matrix4()),cam:U(new THREE.Vector3()),S:U(new THREE.Vector3()),sunC:U(new THREE.Color()),time:U(0),vol:U(1),out_:U(0),ns:U(20),na:U(10)});
    this.mB=M(DEPTH+`uniform sampler2D tA;uniform vec2 ha;void main(){float z=vp(vUv).z;vec4 s=vec4(0.);float w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)*ha;float k=exp(-abs(vp(u).z-z)/(.03*-z+.01))+.0001;s+=texture2D(tA,u)*k;w+=k;}gl_FragColor=s/w;}`,{...this.d,tA:U(null),ha:U(new THREE.Vector2())});
    this.mC=M(DEPTH+`uniform sampler2D tC,tA;uniform vec2 ha;bool bad(vec4 c){return any(isnan(c))||any(isinf(c))||max(c.r,max(c.g,c.b))>1e3||min(c.r,min(c.g,c.b))<0.;}
      void main(){vec4 c=texture2D(tC,vUv);
      if(bad(c)){vec4 s=vec4(0.);float n=0.;for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec4 k=texture2D(tC,vUv+vec2(i,j)*ha*.5);if(!bad(k)){s+=k;n+=1.;}}c=n>0.?s/n:vec4(0.,0.,0.,1.);}      // hibás (NaN) képpont pótlása a szomszédokból
      c.rgb*=12./max(12.,max(c.r,max(c.g,c.b)));
      // mélységtudatos felskálázás: a félfelbontású réteg nem folyik át az éleken
      float z=vp(vUv).z;vec2 g=vUv/ha-.5,fl=floor(g),fr=g-fl;vec4 a=vec4(0.);float w=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 o=vec2(i,j),u=(fl+o+.5)*ha;vec2 b=mix(1.-fr,fr,o);float k=(b.x*b.y+.02)/(.004*-z+.002+abs(vp(u).z-z));a+=texture2D(tA,u)*k;w+=k;}a/=w;float l=dot(c.rgb,vec3(.3,.6,.1));float k=mix(a.a,1.,smoothstep(.8,3.,l)*.7);gl_FragColor=vec4(c.rgb*k+a.rgb,1.);}`,{...this.d,tC:U(null),tA:U(null),ha:U(new THREE.Vector2())});
    this.mD=M(DEPTH+`uniform sampler2D tC;uniform float foc,ap;uniform int nb;float coc(vec2 u){float z=-vp(u).z;return clamp(abs(z-foc)/z*ap,0.,.016)*smoothstep(0.,.12,abs(z-foc));}
      void main(){float c0=coc(vUv),z0=-vp(vUv).z;vec3 s=min(texture2D(tC,vUv).rgb,vec3(mix(12.,3.2,step(.0015,c0))));float w=1.;float g=ign(gl_FragCoord.xy)*6.283;for(int i=1;i<48;i++){if(i>=nb)break;float r=sqrt(float(i)/float(nb));float th=float(i)*2.39996+g;vec2 o=vec2(cos(th)*px.x/px.y,sin(th))*r;float R=.016;vec2 u=vUv+o*R;float c=coc(u),z=-vp(u).z;if(z>z0+.05)c=min(c,c0*1.5);float k=smoothstep(r*R*.92-.0012,r*R+.0012,c);s+=min(texture2D(tC,u).rgb,vec3(3.2))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{...this.d,tC:U(null),foc:U(2),ap:U(.03),nb:U(32)});
    this.mDn=M(`uniform sampler2D t;uniform vec2 h;uniform float first;void main(){vec4 s=vec4(0.);s+=texture2D(t,vUv)*4.;s+=texture2D(t,vUv+h*vec2(1,1));s+=texture2D(t,vUv+h*vec2(-1,1));s+=texture2D(t,vUv+h*vec2(1,-1));s+=texture2D(t,vUv+h*vec2(-1,-1));s/=8.;gl_FragColor=vec4(min(s.rgb,vec3(first>.5?14.:1e3)),1.);}`,{t:U(null),h:U(new THREE.Vector2()),first:U(0)});
    this.mUp=M(`uniform sampler2D t;uniform vec2 h;void main(){vec4 s=texture2D(t,vUv+h*vec2(-2,0))+texture2D(t,vUv+h*vec2(2,0))+texture2D(t,vUv+h*vec2(0,2))+texture2D(t,vUv+h*vec2(0,-2));s+=2.*(texture2D(t,vUv+h)+texture2D(t,vUv-h)+texture2D(t,vUv+h*vec2(1,-1))+texture2D(t,vUv+h*vec2(-1,1)));gl_FragColor=vec4(s.rgb/12.*.62,1.);}`,{t:U(null),h:U(new THREE.Vector2())},{blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,transparent:true});
    this.mF=M(`uniform sampler2D tC,tB;uniform float exp_,bl,time,sat,asp;
      vec3 RRT(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
      vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c*=exp_/.6;return clamp(B*RRT(A*c),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 d=(vUv-.5)*vec2(min(asp,1.8),1.);vec3 c=texture2D(tC,vUv).rgb;if(bl>0.)c=mix(c,texture2D(tB,vUv).rgb,bl);c*=1.-.42*smoothstep(.25,1.05,length(d));c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c*=mix(vec3(.985,1.,1.02),vec3(1.025,1.005,.965),smoothstep(.0,.8,l));
        c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.030*(1.-.6*l);gl_FragColor=vec4(c,1.);}`,{tC:U(null),tB:U(null),exp_:U(1),bl:U(.05),time:U(0),sat:U(1.04),asp:U(1.6)});
  }
  // élsimítás a kész képen (FXAA-elv)
  fx(){return this._fx??=new THREE.ShaderMaterial({vertexShader:VS,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{t:{value:null},p:{value:new THREE.Vector2()}},fragmentShader:`varying vec2 vUv;uniform sampler2D t;uniform vec2 p;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){vec3 M=texture2D(t,vUv).rgb;float m=L(M),a=L(texture2D(t,vUv+vec2(-1,-1)*p).rgb),b=L(texture2D(t,vUv+vec2(1,-1)*p).rgb),c=L(texture2D(t,vUv+vec2(-1,1)*p).rgb),d=L(texture2D(t,vUv+vec2(1,1)*p).rgb);float lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d)));if(hi-lo<max(.045,hi*.11)){gl_FragColor=vec4(M,1.);return;}
      vec2 D=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);D=clamp(D/(min(abs(D.x),abs(D.y))+r),-8.,8.)*p;vec3 A=.5*(texture2D(t,vUv-D/6.).rgb+texture2D(t,vUv+D/6.).rgb),B=A*.5+.25*(texture2D(t,vUv-D*.5).rgb+texture2D(t,vUv+D*.5).rgb);float l=L(B);gl_FragColor=vec4(l<lo||l>hi?A:B,1.);}`})}
  size(w,h,q){this.dispose();const o={type:THREE.HalfFloatType,depthBuffer:false};this.w=w;this.h=h;this.Q=q;const dt=new THREE.DepthTexture(w,h);dt.type=THREE.UnsignedIntType;
    this.m=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:q.msaa,depthTexture:dt});const f=q.half;this.a=new THREE.WebGLRenderTarget(Math.ceil(w*f),Math.ceil(h*f),o);this.b=this.a.clone();this.x=new THREE.WebGLRenderTarget(w,h,o);this.y=this.x.clone();this.z=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false});
    this.bm=[];let a=w,b=h;for(let i=0;i<(q.bloom?6:0);i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.bm.push(new THREE.WebGLRenderTarget(a,b,o))}}
  dispose(){for(const t of[this.m,this.a,this.b,this.x,this.y,this.z,...(this.bm||[])])t?.dispose();this.m?.depthTexture?.dispose()}
  p(m,t,clr=true){this.q.material=m;this.R.setRenderTarget(t);const ac=this.R.autoClear;this.R.autoClear=clr;this.R.render(this.s,this.c);this.R.autoClear=ac}
  render(S,C,o){const R=this.R,q=this.Q;R.setRenderTarget(this.m);R.render(S,C);
    this.d.tDepth.value=this.m.depthTexture;this.d.iP.value.copy(C.projectionMatrixInverse);this.d.px.value.set(1/this.w,1/this.h);
    let u=this.mA.uniforms;u.iV.value.copy(C.matrixWorld);u.cam.value.setFromMatrixPosition(C.matrixWorld);u.S.value.copy(o.sun);u.sunC.value.copy(o.sunC);u.time.value=o.t;u.out_.value=o.out?1:0;u.vol.value=1;u.ns.value=q.vol;u.na.value=q.ao;this.p(this.mA,this.a);
    this.mB.uniforms.tA.value=this.a.texture;this.mB.uniforms.ha.value.set(1/this.a.width,1/this.a.height);this.p(this.mB,this.b);
    this.mC.uniforms.tC.value=this.m.texture;this.mC.uniforms.tA.value=this.b.texture;this.mC.uniforms.ha.value.set(1/this.b.width,1/this.b.height);this.p(this.mC,this.x);let cur=this.x;
    if(o.dof&&q.dof){u=this.mD.uniforms;u.tC.value=cur.texture;u.foc.value=o.focus;u.ap.value=o.dof;u.nb.value=q.dof;this.p(this.mD,this.y);cur=this.y}
    let src=cur;if(q.bloom){for(let i=0;i<this.bm.length;i++){u=this.mDn.uniforms;u.t.value=src.texture;u.h.value.set(1/src.width,1/src.height);u.first.value=i?0:1;this.p(this.mDn,this.bm[i]);src=this.bm[i]}
      for(let i=this.bm.length-1;i>0;i--){u=this.mUp.uniforms;u.t.value=this.bm[i].texture;u.h.value.set(1/this.bm[i].width,1/this.bm[i].height);this.p(this.mUp,this.bm[i-1],false)}}
    u=this.mF.uniforms;u.tC.value=cur.texture;u.tB.value=q.bloom?this.bm[0].texture:null;u.bl.value=q.bloom?.045:0;u.exp_.value=o.exposure;u.time.value=o.t;u.asp.value=this.w/this.h;this.p(this.mF,this.z);const f=this.fx();f.uniforms.t.value=this.z.texture;f.uniforms.p.value.set(1/this.w,1/this.h);this.p(f,null)}
}
