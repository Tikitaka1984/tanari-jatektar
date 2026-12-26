// Közös világ: csarnok, udvar, az épülő autó, munkások, szerelősegédek, fények, por.
// Minden fázis a helyi idő (t) tiszta függvénye; begin() alaphelyzetbe állít, ezért az idővonal szabadon tekerhető.
import * as THREE from 'three';
import {Worker,Path,V,cl,lp,sm} from './worker.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import {OUT} from './mats.js';
export const PI=Math.PI,LH=.42,AXC=V(-1.27,.38,0),PHI=.17,R0=.381,UP=V(0,1,0);
export const HALLSUN=V(-.42,.52,-.80).normalize(),YARDSUN=V(.50,.50,.71).normalize();
export const ease=(a,b,t)=>{const u=cl((t-a)/(b-a));return u*u*u*(u*(6*u-15)+10)};
export const damp=(t,a=5,w=20)=>t<0?0:Math.exp(-a*t)*Math.sin(w*t);        // lecsengő rezdülés
export const H=(p,n,f,c=.25)=>({p,n:n.normalize(),f:f.normalize(),c});
const STAGE=[[],['chassis'],['front','rear','shaft','rodL','rodR','dollyF','dollyR'],['tank'],['engine','fan','belt'],['dash','column','drag','swheel','pedals','exhaust'],['wheels'],['radiator','crank','hood','fendFR','fendFL','fendRR','fendRL','boardR','boardL'],[],['body'],['toe','seatF','backF','seatR','backR','lampR','lampL','oilR','oilL','gener','horn','wind','top']];
export const upto=k=>STAGE.slice(0,k+1).flat();
export const CW=V(-.12,1.22,-.29),CB=V(.70,.675,-.285),CD=CB.clone().sub(CW).normalize();
const D=new THREE.Object3D(),_a=V();
const hallCast=n=>!['floor','lamp','rubber','enamel','dark'].includes(n);
export class World{
  constructor(A,mats,S,q){
    this.S=S;this.q=q;this.mats=mats;const N=this.N={};
    const fix=(o,cast=true)=>{o.traverse(m=>{if(m.isMesh){const n=m.material.name;m.material=mats(n);m.castShadow=cast&&n!=='glass';m.receiveShadow=true;if(n==='glass')m.renderOrder=2}});return o};this.fix=fix;
    for(const f of['parts','parts2','parts3','body']){const P=A[f].scene;P.updateMatrixWorld(true);P.traverse(o=>{if(o.isObject3D&&!o.isMesh&&o.name&&!o.name.startsWith('Scene'))N[o.name]??=o});if(f==='parts')N.tank.traverse(m=>{if(m.isMesh&&m.material.name==='struct')m.material={name:'enamel'}});fix(P)}
    // csarnok és udvar
    this.hall=new THREE.Group();const HL=A.hall.scene;HL.traverse(m=>{if(m.isMesh){const n=m.material.name,lm=n==='floor'||n==='brick';m.material=mats(n,{baked:1,...(lm?{lm:1}:{})});m.receiveShadow=true;m.castShadow=hallCast(n);m.frustumCulled=false}});this.hall.add(HL);
    this.yard=new THREE.Group();const Y=A.yard.scene;Y.traverse(m=>{if(m.isMesh){const n=m.material.name;m.material=mats(n);const far=m.name.startsWith('far');m.receiveShadow=!far;m.castShadow=!far&&n!=='dirt'&&n!=='pane'&&n!=='winlit';if(n==='pane')this.paneFix(m)}});this.yard.add(Y);S.add(this.hall,this.yard);
    // az épülő autó: car (rugózatlan) > sus (rugózott)
    const car=this.car=new THREE.Group(),sus=this.sus=new THREE.Group();car.add(sus);S.add(car);this.part={};
    const put=(n,o,par,pos)=>{const g=new THREE.Group();if(pos)o.position.copy(pos);g.position.copy(o.position);o.position.set(0,0,0);g.add(o);par.add(g);g.name=n;g.userData.home=g.position.clone();this.part[n]=g;return g};
    for(const n of['front','rear','shaft','rodL','rodR','dollyF','dollyR'])put(n,N[n],car,n.startsWith('dolly')?N[n].position.clone().add(V(0,-LH,0)):null);
    for(const n of['chassis','tank','dash','column','drag','swheel','pedals','exhaust','radiator','crank','hood','fendFR','fendFL','fendRR','fendRL','boardR','boardL','body','toe','seatF','backF','seatR','backR','wind','top'])put(n,N[n],sus);
    const cl2=(n,s,p)=>put(n+s,N[n==='oil'?'oillamp':n].clone(),sus,p);cl2('lamp','R',V(1.335,.835,.36));cl2('lamp','L',V(1.335,.835,-.36));cl2('oil','R',V(.47,.93,.43));cl2('oil','L',V(.47,.93,-.43));put('gener',N.gener,sus,V(.30,.511,-.72));put('horn',N.horn,sus,V(.52,.86,-.50));for(const n of['lamp','oillamp'])N[n].removeFromParent();
    this.eng=new THREE.Group();this.eng.add(N.engine,N.fan,N.belt);S.add(this.eng);this.fan0=N.fan.position.clone();
    this.wh={};for(const[k,x,s]of[['FR',1,1],['FL',1,-1],['RR',-1,1],['RL',-1,-1]]){const g=new THREE.Group(),sp=new THREE.Group(),w=N[x>0?'wheelF':'wheelR'].clone(),h=N.hubcap.clone();w.position.set(0,0,0);h.position.set(0,0,s*.055);if(s>0)w.rotation.y=h.rotation.y=PI;sp.add(w,h);g.add(sp);car.add(g);g.userData.home=V(x*1.27,.38,s*.71);this.wh[k]={g,sp,h,s,x}}for(const n of['wheelF','wheelR','hubcap'])N[n].removeFromParent();
    this.p0=['shaft','rodL','rodR'].map(n=>[n,this.part[n].userData.home]);
    // segédek
    this.prop={};for(const n of['bench','trolley','hook','cradle','chute','creeper','rack','rollers','beam','ramp']){this.prop[n]=N[n];S.add(N[n])}this.cradle2=N.cradle.clone();S.add(this.cradle2);this.rack2=N.rack.clone();S.add(this.rack2);
    this.bolts=Array.from({length:4},()=>{const b=N.armbolt.clone();S.add(b);return b});N.armbolt.removeFromParent();
    const ng=new THREE.CylinderGeometry(.0125,.0125,.012,6),nm=mats('steel',{noColor:1});this.nuts=[0,1].map(()=>{const n=new THREE.Mesh(ng,nm);n.castShadow=n.receiveShadow=true;S.add(n);return n});
    this.span=[0,1,2,3].map(()=>{const b=N.spanner.clone(),g=new THREE.Group();g.add(b);b.position.set(0,0,0);S.add(g);return g});N.spanner.removeFromParent();
    const inst=(node,n)=>{const g=[];node.updateMatrixWorld(true);node.traverse(m=>{if(m.isMesh){const i=new THREE.InstancedMesh(deq(m,node),m.material,n);i.castShadow=true;i.receiveShadow=true;i.frustumCulled=false;S.add(i);g.push(i)}});return g};
    this.link=inst(N.link,176);this.link.forEach(m=>m.castShadow=false);this.load=inst(N.ring,130);this.sling=inst(N.ring,190);this.hand=inst(N.ring,430);this.eye=inst(N.ring,3);N.link.removeFromParent();N.ring.removeFromParent();
    // állványon álló kerekek és sorban álló tartályok
    // háttérautók egyszerűsített modellből, szakaszonként összevonva
    this.lodG={};const Lo=A.lod.scene;Lo.updateMatrixWorld(true);for(const o of Lo.children)if(o.name){const L=[];o.traverse(m=>{if(m.isMesh){const g=deq(m,Lo);if(!/^(chassis|dolly)/.test(o.name)||1)L.push([o.name==='tank'&&m.material.name==='struct'?'enamel':m.material.name,g])}});this.lodG[o.name]=L}
    this.cfg={};this.next=Array.from({length:9},()=>{const g=new THREE.Group();S.add(g);return g});
    this.cr=[this.prop.cradle,this.cradle2,N.cradle.clone(),N.cradle.clone()];S.add(this.cr[2],this.cr[3]);this.tk=Array.from({length:6},()=>{const g=new THREE.Group(),n=N.tank.clone();n.position.set(0,0,0);g.add(n);S.add(g);return g});this.rw=Array.from({length:4},()=>{const g=new THREE.Group();for(const[mt,geo]of this.lodG.wheelR){const m=new THREE.Mesh(geo,mats(mt));m.castShadow=m.receiveShadow=true;g.add(m)}S.add(g);return g});
    // munkások
    const W=(i,look)=>{const w=new Worker(A['worker'+i],mats,look);S.add(w.root);return w};
    this.A=W(0,{denim:[1,1,1],cotton:[.92,.88,.80],hair:[.085,.055,.034]});this.B=W(2,{denim:[.75,.72,.70],wool:[1.15,1.0,.86],cotton:[1,1,1],hair:[.050,.040,.032]});this.C=W(3,{denim:[.86,.92,1.05],cotton:[.62,.70,.80],wool:[.8,.8,.85],skin:[.42,.36,.34],hair:[.012,.01,.009]});this.E=W(1,{denim:[.95,.85,.72],cotton:[.88,.80,.66],leather:[.9,.8,.7],wool:[.9,.82,.7],hair:[.09,.055,.028]});
    this.X=[W(0,{denim:[.9,.9,.9],cotton:[.7,.7,.72]}),W(2,{denim:[.8,.8,.85],wool:[.7,.75,.8],cotton:[.95,.92,.85]}),W(1,{denim:[1,1,1],cotton:[.75,.72,.66]})];this.D=this.X[0];this.F=this.X[1];this.G=this.X[2];this.men=[this.A,this.B,this.C,this.E,...this.X];
    const s=this.sl=new THREE.DirectionalLight(0xffffff,1);s.castShadow=true;S.add(s,s.target);
    this.panes();this.dust();this.puffs();this.sky();this.setQ(q);this.envSet(0);
  }
  paneFix(m){m.material=this.mats('pane')}
  setQ(q){this.q=q;const s=this.sl.shadow;if(s.mapSize.x!==q.shadow){s.mapSize.set(q.shadow,q.shadow);s.map?.dispose();s.map=null}this.hall.traverse(m=>{if(m.isMesh&&m.material.name)m.castShadow=q.low?['brick','struct'].includes(m.material.name):hallCast(m.material.name)});this.dst.geometry.setDrawRange(0,q.low?250:1400)}
  // környezet: 0 csarnok, 1 udvar; fx: az árnyéktérkép közepe
  envSet(y,fx=.4,fz=0){this.out=y;OUT.value=y;this.hall.visible=!y;this.yard.visible=this.skyM.visible=!!y;const s=this.sl,c=s.shadow.camera,sun=this.sun=y?YARDSUN:HALLSUN;this.sunC=y?this.yC:this.hC;s.color.copy(this.sunC).multiplyScalar(1/(y?this.yI:7));s.intensity=y?this.yI:7;const h=y?9:6.5,w=y?11:8.5;if(c.right!==w){c.left=-w;c.right=w;c.top=h;c.bottom=-h;c.near=2;c.far=y?50:34;c.updateProjectionMatrix()}
    s.shadow.bias=-.0004;s.shadow.normalBias=y?.02:.012;s.shadow.radius=1.6;const g=2*w/this.q.shadow*8;fx=Math.round(fx/g)*g;fz=Math.round(fz/g)*g;s.position.copy(sun).multiplyScalar(y?26:18).add(V(fx,1,y?fz:-.6));s.target.position.set(fx,1,y?fz:0)}
  hC=new THREE.Color(1,.90,.74).multiplyScalar(7);yI=9;yC=new THREE.Color(1,.80,.56).multiplyScalar(9);
  sky(){ // délutáni ég: színátmenet és eljárásos felhőzet; ebből készül az udvar környezeti fénye is
    const f=`varying vec3 d;uniform vec3 S;uniform float env;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
      void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=mix(vec3(.92,.80,.62),vec3(.30,.47,.76),pow(smoothstep(0.,.55,y),.62));c=mix(c,vec3(.13,.27,.60),smoothstep(.35,1.,y));float m=max(dot(r,S),0.);c+=vec3(1.,.72,.40)*(.42*pow(m,6.)+.9*pow(m,60.))*(1.-.5*env);
       if(r.y>.015){vec2 u=r.xz/(r.y+.16)*1.15+7.3;float q=fb(u),k=smoothstep(.47,.74,q)*smoothstep(.015,.14,r.y);float l=smoothstep(.0,.16,q-fb(u+S.xz*.10));vec3 cl=mix(vec3(.72,.70,.70),vec3(1.35,1.24,1.08),l*.75+.18);c=mix(c,cl,k*.88);}
       if(env>.5&&r.y<0.){c=vec3(.30,.245,.18)*1.15;c=mix(c,vec3(.8,.74,.62),smoothstep(-.06,0.,r.y)*.6);}
       else if(r.y<0.)c=vec3(.80,.71,.57);gl_FragColor=vec4(c*SK,1.);}`;
    const mk=e=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{S:{value:YARDSUN},env:{value:e}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*20.,1.);gl_Position=p.xyww;}',fragmentShader:f.replace('SK',e?'1.0':'1.05')});
    this.skyM=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),mk(0));this.skyM.frustumCulled=false;this.skyM.renderOrder=-5;this.S.add(this.skyM);this.skyE=new THREE.Scene();const e=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),mk(1));e.frustumCulled=false;this.skyE.add(e)}
  panes(){ // poros ablaküveg mögött elmosódott udvar és ég; táblánként eltérő tisztaság
    const m=new THREE.ShaderMaterial({vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`varying vec3 w;uniform float back;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float u=back<1.5?w.x:w.z;float y=w.y;vec3 r=normalize(w-cameraPosition);float hz=y+r.y*9.;float bl=2.6+1.5*floor(n(vec2(u*.10+r.x*2.+7.,3.))*3.);vec3 sky=mix(vec3(1.25,1.22,1.12),vec3(.62,.80,1.05),smoothstep(2.,12.,hz));vec3 bd=mix(vec3(.24,.15,.115),vec3(.34,.27,.22),n(vec2(u*1.3,hz*2.)));vec3 c=mix(bd,sky,smoothstep(bl-.35,bl+.35,hz));c=mix(vec3(.42,.38,.31),c,smoothstep(.2,1.4,hz));
        if(back<1.5){float x=mod(u+15.,5.)-.55;vec2 id=vec2(floor(x/.4333),floor((y-1.24)/.41));float d=h(id+floor((u+15.)/5.)*7.);float g=n(vec2(u*6.,y*1.4))*.6+n(vec2(u*21.,y*17.))*.4;float dirt=clamp(.30+.42*d+.35*(g-.5),.12,.9);vec3 glow=back<.5?vec3(1.65,1.42,1.08):vec3(.62,.68,.74);c=mix(c,glow,dirt);if(d>.955)c*=.25;}
        else c=mix(c,vec3(1.5,1.36,1.1),.45);
        gl_FragColor=vec4(c,1.);}`,uniforms:{back:{value:0}},side:THREE.DoubleSide});
    const add=(w,h,x,y,z,ry,b)=>{const k=m.clone();k.uniforms.back.value=b;const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),k);p.position.set(x,y,z);p.rotation.y=ry;this.hall.add(p)};add(30,4.7,0,3.5,-6.80,0,0);add(30,4.7,0,3.5,7.60,0,1);add(9,6,18.6,2.6,0,PI/2,2)}
  dust(){const n=1400,g=new THREE.BufferGeometry(),p=new Float32Array(n*3);let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<n;i++){p[i*3]=-6+r()*13;p[i*3+1]=.1+r()*4;p[i*3+2]=-6+r()*10}g.setAttribute('position',new THREE.BufferAttribute(p,3));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},S:{value:HALLSUN},k:{value:900},ox:{value:0}},vertexShader:`uniform float t,k,ox;uniform vec3 S;varying float a;void main(){vec3 p=position;float r=fract(sin(dot(p.xy,vec2(12.9,78.2)))*43758.5);p.x=-6.+ox+mod(p.x+6.+t*(.02+.03*r)+.2*sin(t*.3+r*20.),13.);p.y=.1+mod(p.y-.1-t*(.006+.012*r)+.12*sin(t*.21+r*40.),4.);p.z+=.2*sin(t*.17+r*60.);float q=(-6.6-p.z)/S.z;vec3 w=p+S*q;float x=abs(mod(w.x+15.,5.)-2.5);a=step(x,1.95)*step(1.24,w.y)*step(w.y,5.75)*(.35+.65*r);vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float sz=k*(.0022+.0028*r)/-v.z;a*=min(1.,sz*sz*.5)*smoothstep(.4,1.2,-v.z);gl_PointSize=max(sz,1.4);}`,fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.2,1.0,.76)*a*smoothstep(1.,.1,d),1.);}'});
    this.dst=new THREE.Points(g,m);this.dst.frustumCulled=false;this.hall.add(this.dst)}
  // porfelhő és kipufogófüst: lágy, megvilágított gomolyok; a fázis tölti fel [x,y,z,méret,alfa,mag] sorokkal
  puffs(){const n=this.pn=520,g=new THREE.BufferGeometry();this.pa=new Float32Array(n*3);this.pb=new Float32Array(n*4);g.setAttribute('position',new THREE.BufferAttribute(this.pa,3));g.setAttribute('b',new THREE.BufferAttribute(this.pb,4));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:900},c:{value:new THREE.Color()},s:{value:new THREE.Color()}},vertexShader:'attribute vec4 b;uniform float k;varying vec4 v;void main(){v=b;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(k*b.x/-p.z,900.);v.y*=smoothstep(.3,2.2,-p.z);}',fragmentShader:`varying vec4 v;uniform vec3 c,s;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 u=gl_PointCoord*2.-1.;float r=length(u);if(r>1.)discard;float q=n(u*2.2+v.z*37.)*.6+n(u*5.1+v.z*71.)*.4;float a=smoothstep(1.,.15,r+(q-.5)*.75)*v.y;float l=.55+.45*dot(normalize(vec3(u.x,-u.y,sqrt(max(0.,1.-r*r))*.8)),normalize(vec3(.35,.8,.45)))+(q-.5)*.35;gl_FragColor=vec4(mix(c*l,s*l,v.w),a);}`});
    m.uniforms.c.value.setRGB(1.12,.93,.70);m.uniforms.s.value.setRGB(.62,.64,.68);this.pf=new THREE.Points(g,m);this.pf.frustumCulled=false;this.pf.renderOrder=3;this.S.add(this.pf);this.pi=0}
  puff(x,y,z,size,alpha,seed,smoke=0){const i=this.pi;if(i>=this.pn||alpha<=.002)return;this.pa.set([x,y,z],i*3);this.pb.set([size,alpha,seed%1,smoke],i*4);this.pi++}
  // ---- alaphelyzet
  begin(t){const P=this.part;for(const n in P){const g=P[n];g.visible=false;g.position.copy(g.userData.home);g.quaternion.identity();g.scale.setScalar(1)}for(const k in this.wh){const w=this.wh[k];w.g.visible=false;w.g.position.copy(w.g.userData.home);w.g.quaternion.identity();w.sp.rotation.set(0,0,0);w.h.visible=true}
    this.car.position.set(0,LH,0);this.car.quaternion.identity();this.sus.position.set(0,0,0);this.sus.quaternion.identity();this.eng.visible=false;this.engFree=false;this.fanA=0;
    for(const n in this.prop)this.prop[n].visible=false;this.rack2.visible=false;for(const l of[this.cr,this.tk,this.rw,this.bolts,this.nuts,this.span,this.next])for(const o of l)o.visible=false;for(const s of this.span)s.scale.setScalar(1);for(const w of this.men)w.root.visible=false;for(const g of[this.link,this.load,this.sling,this.hand,this.eye])this.end(g,0);this.pi=0;this.t=t}
  show(l,v=true){for(const n of l){if(n==='wheels')for(const k in this.wh)this.wh[k].g.visible=v;else if(n==='engine')this.eng.visible=v;else if(this.part[n])this.part[n].visible=v}}
  finish(){this.car.updateMatrixWorld(true);if(!this.engFree){this.sus.matrixWorld.decompose(this.eng.position,this.eng.quaternion,this.eng.scale)}this.N.fan.rotation.x=this.fanA}
  flush(){const g=this.pf.geometry;g.setDrawRange(0,this.pi);if(this.pi){g.attributes.position.needsUpdate=g.attributes.b.needsUpdate=true}this.pf.visible=this.pi>0}
  L(x,y,z){return V(x,y,z).applyMatrix4(this.sus.matrixWorld)}                     // rugózott alvázpont világkoordinátában
  // háttérautó: k = elért szerelési szakasz
  lod(i,k,x,y,z,yaw=0,tilt=0){const g=this.next[i],key=k+(tilt?'t':'');g.visible=true;g.position.set(x,y,z);g.rotation.set(0,yaw,0);if(g.userData.k===key)return;g.userData.k=key;g.clear();for(const m of this.cfg[key]??=this.build(k,tilt)){const c=new THREE.Mesh(m.geometry,m.material);c.castShadow=m.material.name!=='glass';c.receiveShadow=true;g.add(c)}}
  build(k,tilt){const by={},add=(n,M)=>{for(const[mt,g]of this.lodG[n]||[])(by[mt]??=[]).push(M?g.clone().applyMatrix4(M):g)},T=(x,y,z,ry=0)=>new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z);const Tm=new THREE.Matrix4().makeTranslation(AXC.x,AXC.y,0).multiply(new THREE.Matrix4().makeRotationZ(-tilt)).multiply(new THREE.Matrix4().makeTranslation(-AXC.x,-AXC.y,0));
    for(const n of k==='body'?['body']:upto(k)){if(n==='wheels'){for(const s of[1,-1]){add('wheelF',T(1.27,.38,s*.71,s>0?PI:0));add('wheelR',T(-1.27,.38,s*.71,s>0?PI:0))}}else if(n==='lampR'||n==='lampL')add('lamp',T(1.335,.835,n==='lampR'?.36:-.36));else if(n.startsWith('dolly')){if(k<8)add(n,T(0,-LH,0))}else if(tilt&&/^(shaft|rod)/.test(n))add(n,Tm);else add(n)}
    return Object.entries(by).map(([mt,l])=>new THREE.Mesh(l.length>1?mergeGeometries(l):l[0],this.mats(mt)))}
  // lánc pontsor mentén: a szemek felváltva 90°-kal elfordítva
  run(inst,i0,pts,sc){let i=i0;const st=.0268*sc,seg=[];let L=0;for(let k=1;k<pts.length;k++){const l=pts[k].distanceTo(pts[k-1]);seg.push(l);L+=l}
    const n=Math.floor(L/st),cap=inst[0].instanceMatrix.count;let k=0,base=0;for(let j=0;j<=n&&i<cap;j++){const s=j*st;while(k<seg.length-1&&s>base+seg[k]){base+=seg[k];k++}const u=cl((s-base)/Math.max(seg[k],1e-6));D.position.lerpVectors(pts[k],pts[k+1],u);D.quaternion.setFromUnitVectors(UP,_a.subVectors(pts[k+1],pts[k]).normalize());D.rotateY(j%2?PI/2:0);D.scale.setScalar(sc);D.updateMatrix();for(const m of inst)m.setMatrixAt(i,D.matrix);i++}return i}
  eyes(l){const D=new THREE.Object3D();l.forEach(([p,q],i)=>{D.position.copy(p);D.quaternion.copy(q);D.rotateY(PI/2);D.scale.setScalar(1.55);D.updateMatrix();this.eye.forEach(m=>m.setMatrixAt(i,D.matrix))});this.end(this.eye,l.length)}
  end(inst,i){for(const m of inst){m.count=i;m.visible=i>0;m.instanceMatrix.needsUpdate=true}}
  chain(X){const o=((X%.16)+.16)%.16;for(let i=0;i<175;i++){D.position.set(-14+i*.16+o,.285,0);D.quaternion.identity();D.scale.setScalar(1);D.updateMatrix();for(const m of this.link)m.setMatrixAt(i,D.matrix)}this.end(this.link,175)}
  // a szalag állapota: X = az aktuális alváz helye; k = szakasz mögötte/előtte
  line(X,kb,kf,tilt=0){this.car.position.set(X,LH,0);this.chain(X);if(kb>0)this.lod(0,kb,X-5,LH,0,0,kb<4&&kb>1?tilt:0);if(kf>0)this.lod(1,kf,X+5,LH,0,0,kf<4&&kf>1?tilt:0);const tr=this.prop.trolley,h=this.prop.hook;tr.visible=h.visible=true;tr.position.set(.79,3.712,-2.9);h.position.set(.79,2.75,-2.9);h.quaternion.identity();this.end(this.load,this.run(this.load,0,[V(.79,3.28,-2.9),V(.79,3.065,-2.9)],1.25))}
  // a kardáncső, a feszítőrudak a hátsó tengely körül együtt billennek
  tilt(f){const c=Math.cos(f),k=Math.sin(f);for(const[n,p]of this.p0){const o=this.part[n],x=p.x-AXC.x,y=p.y-AXC.y;o.position.set(AXC.x+x*c+y*k,AXC.y-x*k+y*c,p.z);o.rotation.z=-f}}
  // ---- munkásmozgás
  idle(w,p,t,o={}){const f=p.feet(t),q=p.at(t),c=Math.cos(q.yaw),sn=Math.sin(q.yaw),br=Math.sin(t*1.5+(o.ph||0))*.004;const hd=(k,sw)=>({p:V(q.x+c*(-.05+sw)+sn*k*.245,(o.y||0)+w.idleY+br+sw*sw*1.1,q.z-sn*(-.05+sw)+c*k*.245),n:V(-sn*k,0,-c*k),f:V(c*.15,-1,-sn*.15),c:.35});const sw=.14*Math.sin(p.S(t)*PI/.52);if(o.y)for(const s in f.feet)f.feet[s].y+=o.y;return{x:q.x,z:q.z,yaw:q.yaw,drop:.004+f.bob*.008,feet:f.feet,lean:.03,hands:{L:hd(-1,sw),R:hd(1,-sw)},...o}}
  mixH(a,b,k){if(k<=0)return a;if(k>=1)return b;const r={};for(const s in a)r[s]={p:a[s].p.clone().lerp(b[s].p,k).add(V(0,.05*Math.sin(k*PI),0)),n:a[s].n.clone().lerp(b[s].n,k).normalize(),f:a[s].f.clone().lerp(b[s].f,k).normalize(),c:lp(a[s].c,b[s].c,k)};return r}
  // villáskulcs: a csavar tengelye ax, a nyél a dir irányból ang szöggel; visszaad: nyélpont
  wrench(i,b,ax,dir,ang,off=.0085,sc=1){const w=this.span[i];w.visible=true;const a=ax.clone().normalize(),u=dir.clone().addScaledVector(a,-dir.dot(a)).normalize().applyAxisAngle(a,ang),x=u.clone().negate(),z=V().crossVectors(x,a);w.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,a,z));w.position.copy(b).addScaledVector(a,off);w.scale.set(sc,1,sc>1?1.1:1);const p=w.position.clone();return r=>p.clone().addScaledVector(u,r)}
  // emelő kezelése kézi lánccal: wh = lánckerék közepe, act: húzás, k: fogás (0..1), tgt: tekintet
  handChain(w,p,t,wh,{act,k,rate=4.6,tgt,lat=V(0,0,1),low=.42}){const o=this.idle(w,p,t,{ph:2}),q=p.at(t),c=Math.cos(q.yaw),sn=Math.sin(q.yaw),amp=act?.17:.02,ph=t*rate;const fw=(f,k,y)=>V(q.x+c*f+sn*k,y,q.z-sn*f+c*k);
    const g={L:H(fw(.33,-.075,1.38+amp*Math.sin(ph)),V(sn*.9+c*.3,0,c*.9-sn*.3),V(c,.25,-sn),.95),R:H(fw(.33,.075,1.38-amp*Math.sin(ph)),V(-sn*.9+c*.3,0,-c*.9-sn*.3),V(c,.25,-sn),.95)};o.look=tgt;o.lean=.04+(act?.05*Math.abs(Math.sin(ph)):0);o.hands=this.mixH(o.hands,g,k);w.pose(o);
    const A=wh.clone().addScaledVector(lat,-.114),B=wh.clone().addScaledVector(lat,.114),hl=g.L.p.clone().lerp(V(A.x,1.2,A.z),1-k),hr=g.R.p.clone().lerp(V(B.x,1.2,B.z),1-k),cat=(a,b,sg,n=9)=>{const r=[];for(let i=0;i<=n;i++){const u=i/n;r.push(a.clone().lerp(b,u).add(V(0,-sg*4*u*(1-u),0)))}return r},lo=[],w8=[];
    for(let i=0;i<=12;i++){const a=PI*i/12,u=.5-.5*Math.cos(a);lo.push(V(lp(hl.x,hr.x,u),low+.06-.10*Math.sin(a),lp(hl.z,hr.z,u)))}for(let i=0;i<=8;i++){const a=PI*i/8;w8.push(wh.clone().addScaledVector(lat,-.118*Math.cos(a)).add(V(0,.118*Math.sin(a),0)))}
    this.end(this.hand,this.run(this.hand,0,[...cat(A,hl,.05).reverse().slice(0,-1),...w8,...cat(B,hr,.05).slice(1),...lo.reverse()],.92))}
  // ülő alak: hip = csípő világpontja, lábak világpontban
  sit(w,hip,yaw,feet,o){const hy=w.r.hips.p.y;w.pose({x:hip.x,y:hip.y-hy,z:hip.z,yaw,drop:0,feet:Object.fromEntries(Object.entries(feet).map(([k,p])=>[k,{x:p.x,y:p.y,z:p.z,yaw:yaw+(p.w||0)}])),...o})}
  // munkapadnál dolgozó háttéralak
  bench(w,x,zz,y,look,ph,ha,t){const f={L:{x:x-.13*Math.sin(y),z:zz-.13*Math.cos(y),yaw:y+.1},R:{x:x+.13*Math.sin(y)+.08*Math.cos(y),z:zz+.13*Math.cos(y)-.08*Math.sin(y),yaw:y-.15}},c=Math.cos(y),sn=Math.sin(y);const hd=(k,fo,hh,wd)=>H(V(x+c*fo+sn*k*wd,hh,zz-sn*fo+c*k*wd),V(0,-1,0),V(c,-.2,-sn),.4);w.pose({x,z:zz,yaw:y,drop:.03,lean:.16+.03*Math.sin(t*.9+ph),feet:f,look,hands:{L:hd(-1,.50+.05*Math.sin(t*1.9+ph),ha,.18),R:hd(1,.52+.07*Math.sin(t*2.3+ph+1),ha+.03*Math.sin(t*2.3+ph),.16)}})}
  crowd(t,n=3){if(n>1&&!this.q.low)this.bench(this.X[1],3.5,-4.62,PI/2,V(3.6,1,-5.4),2,1.10,t);if(n>2&&!this.q.low)this.bench(this.X[2],-4.9,-4.62,PI/2,V(-4.8,1,-5.4),4,1.10,t)}
}
export function deq(m,node){const g=m.geometry,o=new THREE.BufferGeometry();const M=node.matrixWorld.clone().invert().multiply(m.matrixWorld);for(const n of['position','normal','uv','color']){const a=g.attributes[n];if(!a)continue;const k=n==='color'?4:a.itemSize,f=new Float32Array(a.count*k).fill(1);for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)f[i*k+j]=a.getComponent(i,j);o.setAttribute(n,new THREE.BufferAttribute(f,k))}o.setIndex(g.index);o.applyMatrix4(M);return o}
export {Worker,Path,V,cl,lp,sm,THREE};
