// Munkás: csontváz + kétcsontos IK. A kéz mindig a megadott érintkezési pontra kerül (determinisztikus, tekerhető).
import * as THREE from 'three';
import {clone} from './../vendor/utils/SkeletonUtils.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lp=(a,b,k)=>a+(b-a)*k,sm=(a,b,v)=>{const k=cl((v-a)/(b-a));return k*k*(3-2*k)};
const basis=(f,n)=>{const x=f.clone().normalize(),z=n.clone().addScaledVector(x,-n.dot(x)).normalize(),y=V().crossVectors(z,x);return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))};
const Z=V(0,0,1),Y=V(0,1,0),X=V(1,0,0);
export class Worker{
  constructor(gltf,mats,look){
    this.o=clone(gltf.scene);this.o.position.set(0,0,0);this.o.updateMatrixWorld(true);this.b={};this.look=look;
    this.o.traverse(m=>{if(m.isBone){this.b[m.name]=m}});
    this.o.traverse(m=>{if(m.isMesh){const n=m.material.name;m.material=mats(n,{worker:1,...(look[n]?{tint:look[n]}:{}),...(n==='skin'&&look.hair?{hair:look.hair}:{})});m.castShadow=m.receiveShadow=true;m.frustumCulled=false}});
    this.r={};this.ord=[];const walk=b=>{this.ord.push(b.name);const p=V(),q=Q();b.matrixWorld.decompose(p,q,V());this.r[b.name]={p,q,par:b.parent?.isBone?b.parent.name:null};b.children.forEach(c=>c.isBone&&walk(c))};walk(this.b.hips);
    for(const n of this.ord){const r=this.r[n],p=r.par&&this.r[r.par];if(p){const i=p.q.clone().invert();r.lp=r.p.clone().sub(p.p).applyQuaternion(i);r.lq=i.multiply(r.q.clone())}}
    this.h={};for(const s of['L','R']){const w=this.r['hand'+s].p,f=this.r['f31'+s].p.clone().sub(w),a=this.r['f21'+s].p.clone().sub(w),b=this.r['f51'+s].p.clone().sub(w),n=V().crossVectors(a,b).normalize().multiplyScalar(s==='L'?-1:1);this.h[s]={bi:basis(f,n).invert(),f:f.clone().normalize(),n}}
    this.lenA=this.r.farmL.p.distanceTo(this.r.uarmL.p);this.lenB=this.r.handL.p.distanceTo(this.r.farmL.p);this.legA=this.r.shinL.p.distanceTo(this.r.thighL.p);this.legB=this.r.footL.p.distanceTo(this.r.shinL.p);
    this.idleY=this.r.uarmL.p.y-(this.lenA+this.lenB)*.93-.088;
    this.root=new THREE.Group();this.root.add(this.o);this.err=0;
    // a csontváz-csomópont saját eltolása
    this.arm=this.b.hips.parent;this.ai=this.arm.matrixWorld.clone().invert()
  }
  // o: {x,z,yaw,drop,lean,twist,look,hands:{L,R},feet:{L,R},fwd}
  pose(o){
    const r=this.r,mp={},mq={},root=this.root;root.visible=true;root.position.set(o.x,o.y||0,o.z);root.rotation.set(0,o.yaw,0);root.updateMatrixWorld();const inv=root.matrixWorld.clone().invert(),iq=root.quaternion.clone().invert();
    const loc=v=>v.clone().applyMatrix4(inv),dir=v=>v.clone().applyQuaternion(iq);
    const H={};for(const s of['L','R'])if(o.hands?.[s]){const h=o.hands[s],f=dir(h.f).normalize(),n=dir(h.n);n.addScaledVector(f,-n.dot(f)).normalize();H[s]={w:loc(h.p).addScaledVector(f,-.088).addScaledVector(n,-.024),f,n,c:h.c??.35}}
    const base=(b,dq)=>{const R=r[b],p=R.par;if(p){mp[b]=R.lp.clone().applyQuaternion(mq[p]).add(mp[p]);mq[b]=mq[p].clone().multiply(R.lq)}else{mp[b]=R.p.clone();mq[b]=R.q.clone()}if(dq)mq[b].premultiply(dq)};
    const ax=(a,w)=>new THREE.Quaternion().setFromAxisAngle(a,w);let lean=o.lean||0,sh=0,dn=0,sd=0;
    const tw=o.twist||0;
    const trunk=()=>{const l=-lean;mp.hips=r.hips.p.clone().add(V(-.20*Math.sin(lean)+sh,-(o.drop||0)-dn,(o.side||0)+sd));mq.hips=ax(Z,l*.30).multiply(ax(Y,tw*.2)).multiply(r.hips.q);
      base('spine',ax(Z,l*.36).multiply(ax(Y,tw*.3)));base('chest',ax(Z,l*.34).multiply(ax(Y,tw*.5)));for(const s of['L','R']){base('clav'+s);base('uarm'+s)}};
    // a csípő csak annyit süllyed, hogy a talajon álló láb elérjen
    const FT={};for(const[s,k]of[['L',-1],['R',1]]){const f=o.feet?.[s],w=f?loc(V(f.x,f.y||0,f.z)):V(r['foot'+s].p.x,0,k*.115),yaw=f?f.yaw-o.yaw:0;FT[s]={yaw,li:f?.lift||0,T:V(w.x-.10*Math.cos(yaw),r['foot'+s].p.y+w.y,w.z+.10*Math.sin(yaw))}}
    const legs=()=>{const LL=(this.legA+this.legB)*.992;let m=0;for(const s in FT){const h=r['thigh'+s].lp.clone().applyQuaternion(mq.hips).add(mp.hips),T=FT[s].T;m=Math.max(m,h.y-T.y-Math.sqrt(Math.max(.04,LL*LL-(h.x-T.x)**2-(h.z-T.z)**2)))}if(m>0){dn+=m;trunk()}};
    // ha a kéz nem éri el a célt: súlypont előre, törzsdőlés, oldalra hajlás – folytonosan, a legkisebb szükséges mértékben
    trunk();legs();if(H.L||H.R){const l0=lean,lim=(this.lenA+this.lenB)*.985,hs=Object.values(H),mz=hs.reduce((a,h)=>a+h.w.z,0)/hs.length,my=hs.reduce((a,h)=>a+h.w.y,0)/hs.length,lx=Math.max(l0,lp(.20,.80,cl((1.75-my)/.6)));
      const at=u=>{dn=0;sh=.10*cl(u/.15)+.34*cl((u-.5)/.5);lean=lp(l0,lx,cl((u-.1)/.5));sd=cl(mz,-.24,.24)*cl((u-.05)/.6);trunk();legs();let m=0;for(const s in H)m=Math.max(m,mp['uarm'+s].distanceTo(H[s].w));return m-lim};
      if(at(0)>0){let a=0,b=1;const e=at(1);if(e<0){for(let i=0;i<11;i++){const m=(a+b)/2;at(m)>0?a=m:b=m}at(b)}else{let bu=1,be=e;for(let i=1;i<10;i++){const v=at(i/10);if(v<be-1e-4){be=v;bu=i/10}}at(bu)}}}
    // fej: a tekintet célra fordul, törzsdőlés ellensúlyozva
    base('neck',ax(Z,lean*.35));base('head');
    {const L=o.look?loc(o.look):V(3,1.2,0),d=L.sub(mp.head).normalize();let y=cl(Math.atan2(-d.z,d.x),-1.05,1.05),p=cl(Math.asin(cl(d.y,-1,1)),-.75,.45);const t=ax(Y,y).multiply(ax(Z,p*.85));mq.neck=mq.neck.clone().slerp(t.clone().multiply(r.neck.q),.45);base('head');mq.head=mq.head.clone().slerp(t.multiply(r.head.q),.92)}
    this.err=0;const ik=(a,b,c,T,la,lb,pole)=>{const A=mp[a],d=T.clone().sub(A);let D=d.length();const M=(la+lb)*.998;if(D>M){this.err=Math.max(this.err,D-M);D=M}d.normalize();const k=(la*la-lb*lb+D*D)/(2*D),h=Math.sqrt(Math.max(0,la*la-k*k)),pp=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),E=A.clone().addScaledVector(d,k).addScaledVector(pp,h);
      const aim=(x,c0,to)=>{const cur=r[c0].p.clone().sub(r[x].p).normalize().applyQuaternion(mq[x].clone().multiply(r[x].q.clone().invert())),q=new THREE.Quaternion().setFromUnitVectors(cur,to.clone().sub(mp[x]).normalize());mq[x].premultiply(q)};
      aim(a,b,E);base(b);aim(b,c,A.clone().addScaledVector(d,D))};
    for(const[s,k]of[['L',-1],['R',1]]){const h=H[s];
      if(h){const up=h.w.y-mp['uarm'+s].y;ik('uarm'+s,'farm'+s,'hand'+s,h.w,this.lenA,this.lenB,V(-.55,-1+.4*cl(up*2),k*(.55+.3*cl(up*2))));}
      base('twist'+s);base('hand'+s);
      if(h){const want=basis(h.f,h.n).multiply(this.h[s].bi).multiply(r['hand'+s].q),dl=want.clone().multiply(mq['hand'+s].clone().invert()),fa=mp['hand'+s].clone().sub(mp['farm'+s]).normalize(),pr=dl.x*fa.x+dl.y*fa.y+dl.z*fa.z;let a=2*Math.atan2(pr,dl.w);if(a>Math.PI)a-=2*Math.PI;if(a<-Math.PI)a+=2*Math.PI;mq['twist'+s].premultiply(ax(fa,a*.55));base('hand'+s);mq['hand'+s]=want}
      const hq=mq['hand'+s].clone().multiply(r['hand'+s].q.clone().invert()),F=this.h[s].f.clone().applyQuaternion(hq),N=this.h[s].n.clone().applyQuaternion(hq),A=V().crossVectors(F,N).normalize(),c=h?h.c:.30;
      for(let i=1;i<6;i++)for(let j=1;j<4;j++){const n=`f${i}${j}${s}`;if(!r[n])continue;const w=i===1?[.15,.35,.5][j-1]*c*1.2:[.95,1.25,.8][j-1]*c*(1+(i-3)*.05);const sp=i>1&&j===1?ax(N,(i-3.2)*-.10*(s==='L'?1:-1)):null;const dq=ax(i===1?A.clone().multiplyScalar(.55).addScaledVector(F,s==='L'?-.75:.75).normalize():A,w);base(n,sp?dq.multiply(sp):dq)}}
    for(const[s,k]of[['L',-1],['R',1]]){base('thigh'+s);const{T,yaw,li}=FT[s];
      ik('thigh'+s,'shin'+s,'foot'+s,T,this.legA,this.legB,V(1,.1,k*.10));base('foot'+s);mq['foot'+s]=ax(Y,yaw-k*.12).multiply(ax(Z,-li*.5)).multiply(r['foot'+s].q);base('toe'+s)}
    const im=this.arm.matrixWorld;for(const n of this.ord){const b=this.b[n],p=r[n].par;if(p)b.quaternion.copy(mq[p].clone().invert().multiply(mq[n]));else{b.quaternion.copy(this.aq0().multiply(mq[n]));b.position.copy(mp[n]).applyMatrix4(this.ai)}}
    this.mp=mp;this.lean=lean;this.need=[sh,dn]
  }
  aq0(){if(!this._a){this._a=new THREE.Quaternion();this.ai.decompose(V(),this._a,V())}return this._a.clone()}
}
// Útvonal lépésekkel: kulcsok [t,x,z,yaw]; a lábak a talajon maradnak, csak lépéskor mozdulnak
export class Path{
  constructor(keys,off=()=>0,T0=0,T1=40,stride=.52){this.k=keys;this.off=off;this.T0=T0;this.st=stride;const n=this.n=Math.ceil((T1-T0)*20);this.dt=(T1-T0)/n;this.s=new Float32Array(n+1);let p=this.at(T0);for(let i=1;i<=n;i++){const q=this.at(T0+i*this.dt);this.s[i]=this.s[i-1]+Math.hypot(q.x-p.x,q.z-p.z)+Math.abs(q.yaw-p.yaw)*.16;p=q}}
  at(t){const k=this.k;let i=0;while(i<k.length-2&&t>k[i+1][0])i++;const a=k[i],b=k[i+1]||a,u=sm(a[0],b[0]||a[0]+1,t);const o=this.off(t),d=o.length?o:[o,0];return{x:lp(a[1],b[1],u)+d[0],z:lp(a[2],b[2],u)+d[1],yaw:lp(a[3],b[3],u)}}
  S(t){const f=cl((t-this.T0)/this.dt,0,this.n-1e-3),i=Math.floor(f);return lp(this.s[i],this.s[i+1],f-i)}
  inv(s){const a=this.s;if(s<=0)return this.T0;if(s>=a[this.n])return this.T0+this.n*this.dt;let l=0,h=this.n;while(h-l>1){const m=(l+h)>>1;a[m]<=s?l=m:h=m}return this.T0+(l+(s-a[l])/Math.max(1e-6,a[h]-a[l]))*this.dt}
  feet(t,w=.12){const s=this.S(t),st=this.st,out={};let bob=0;for(const[f,k,ph]of[['L',-1,0],['R',1,.5]]){const c=s/(2*st)+ph,i=Math.floor(c),u=c-i,at=j=>{const q=this.at(this.inv((j-ph+.31)*2*st));return{x:q.x+k*w*Math.sin(q.yaw),z:q.z+k*w*Math.cos(q.yaw),yaw:q.yaw}};const a=at(i),b=at(i+1),v=sm(.62,1,u),l=Math.sin(Math.PI*cl((u-.62)/.38));out[f]={x:lp(a.x,b.x,v),z:lp(a.z,b.z,v),yaw:lp(a.yaw,b.yaw,v),y:.085*l,lift:l*.6};bob+=l}return{feet:out,bob}}
}
export {V,cl,lp,sm};
