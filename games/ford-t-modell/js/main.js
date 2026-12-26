// Betöltés, minőségi fokozatok, kamera, címkék és kezelőfelület.
import * as THREE from 'three';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {HDRLoader} from '../vendor/loaders/HDRLoader.js';
import {FILES} from './files.js';
import {makeMats,TEX} from './mats.js';
import {Post} from './post.js';
import {Sound} from './sound.js';
import {World} from './world.js';
import {P1,P2,P3,P4,P5,P6,P7} from './phases_a.js';
import {P8,P9,P10} from './phases_b.js';
const $=i=>document.getElementById(i),app=$('app'),cv=$('cv'),cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lp=(a,b,k)=>a+(b-a)*k;
const small=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<820;

/* ===== Betöltés: a letöltött bájtok alapján ===== */
const total=Object.values(FILES).reduce((a,b)=>a+b,0);let got=0;const prog=(k,s)=>{$('pb').style.width=(k*100).toFixed(1)+'%';$('pt').textContent=s};
async function load(f){const r=await fetch(f);if(!r.ok)throw Error(f+' '+r.status);const c=[];let n=0;if(r.body){const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;c.push(value);n+=value.length;got+=value.length;prog(got/total*.9,`${Math.round(got/1e5)/10} / ${Math.round(total/1e5)/10} MB`.replaceAll('.',','))}}else{const b=await r.arrayBuffer();c.push(new Uint8Array(b));got+=b.byteLength}
  if(f.endsWith('.b64.js')){const s=await new Blob(c).text(),a=s.indexOf('"')+1,b=atob(s.slice(a,s.lastIndexOf('"'))),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);return new Blob([u])}      // kiadási csomag: bináris fájl szövegként
  return new Blob(c)}
async function decoder(){try{const m=(await import('../vendor/meshopt_decoder.mjs')).MeshoptDecoder;await m.ready;return m}catch(e){console.warn('WebAssembly nélkül',e);const m=(await import('../vendor/meshopt_decoder_reference.js')).MeshoptDecoder;await m.ready;return m}}

/* ===== Minőség ===== */
const Q={
 alacsony:{low:1,pr:1,msaa:2,half:.34,vol:9,ao:6,bloom:0,dof:0,clearcoat:0,shadow:1024,sk:3,fps:26},
 közepes:{pr:1.25,msaa:4,half:.5,vol:14,ao:9,bloom:1,dof:18,clearcoat:1,shadow:2048,sk:2,fps:small?26:46},
 magas:{pr:2,msaa:4,half:.5,vol:26,ao:16,bloom:1,dof:44,clearcoat:1,shadow:4096,sk:1,fps:0}};
const QN=['alacsony','közepes','magas'];

async function start(){
  const R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false,depth:false});R.info.autoReset=false;
  R.outputColorSpace=THREE.LinearSRGBColorSpace;R.toneMapping=THREE.NoToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.shadowMap.autoUpdate=false;
  const names=Object.keys(FILES),blobs={};await Promise.all(names.map(async f=>blobs[f.replace('.b64.js','')]=await load(f)));names.forEach((f,i)=>names[i]=f.replace('.b64.js',''));
  prog(.91,'Textúrák előkészítése…');
  const tex={},an=Math.min(8,R.capabilities.getMaxAnisotropy()),tl=small?512:0;
  await Promise.all(names.filter(f=>f.endsWith('.webp')).map(async f=>{const k=f.slice(4,-5),o={colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:'none'};let b=await createImageBitmap(blobs[f],o);if(tl&&b.width>tl&&!k.startsWith('lm_')&&!/^(floor|wood|brick)/.test(k))b=await createImageBitmap(blobs[f],{...o,resizeWidth:tl,resizeHeight:tl,resizeQuality:'high'});
    const t=new THREE.Texture(b);t.flipY=false;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.colorSpace=k.endsWith('_a')?THREE.SRGBColorSpace:THREE.NoColorSpace;if(!k.startsWith('lm_')){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=an}else{t.generateMipmaps=false;t.minFilter=THREE.LinearFilter}t.needsUpdate=true;tex[k]=t}));
  prog(.94,'Modellek kicsomagolása…');
  const G=new GLTFLoader();G.setMeshoptDecoder(await decoder());const A={};for(const f of names.filter(f=>f.endsWith('.glb')))A[f.slice(7,-4)]=await G.parseAsync(await blobs[f].arrayBuffer(),'');
  prog(.96,'Fények előkészítése…');await new Promise(r=>setTimeout(r));
  const h=new HDRLoader().parse(await blobs['assets/hall.hdr'].arrayBuffer()),ht=new THREE.DataTexture(h.data,h.width,h.height,THREE.RGBAFormat,h.type);ht.mapping=THREE.EquirectangularReflectionMapping;ht.minFilter=ht.magFilter=THREE.LinearFilter;ht.flipY=true;ht.needsUpdate=true;
  const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(37,1.6,.06,70);const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromEquirectangular(ht).texture;S.environmentIntensity=1.8;ht.dispose();S.background=new THREE.Color(.05,.05,.05);const envH=S.environment;
  // automatikus minőség: óvatos kezdés, majd mért képkockaidő alapján
  const cores=navigator.hardwareConcurrency||4;let sel='auto',lvl=small?(cores>=6?1:0):cores>=8?2:1;try{const s=localStorage.getItem('fordt-minoseg');if(QN.includes(s)){sel=s;lvl=QN.indexOf(s)}}catch(e){}
  if(self.__q){sel=self.__q;lvl=QN.indexOf(sel)}
  let q=Q[QN[lvl]];const mats=makeMats(tex,Q.magas),w=new World(A,mats,S,q),PS=[P1,P2,P3,P4,P5,P6,P7,P8,P9,P10].map(c=>new c(w)),post=new Post(R),snd=new Sound();const envY=pm.fromScene(w.skyE,0,.01,5).texture;pm.dispose();
  const ST=[];let T=0;for(const p of PS){ST.push(T);T+=p.dur}const at=t=>{let i=PS.length-1;while(i>0&&t<ST[i])i--;return i};let pi=0,ph=PS[0];
  const matQ=()=>{for(const m of Object.values(mats.cache)){if(m.isMeshPhysicalMaterial){m.clearcoat=m.name==='enamel'&&q.clearcoat?1:0;m.sheen=m.name!=='enamel'&&q.clearcoat?.35:0}}};
  let W=1,H=1;const setQ=l=>{lvl=l;q=Q[QN[l]];matQ();w.setQ(q);size();$('ql').title='Képminőség: '+(sel==='auto'?'automatikus, jelenleg ':'')+QN[l]};
  function size(){const pw=app.clientWidth,phh=app.clientHeight;app.classList.toggle('low',phh<480);W=pw;H=Math.max(80,phh-$('ui').offsetHeight);cv.style.height=H+'px';const pr=Math.min(self.__pr||devicePixelRatio||1,q.pr,Math.sqrt(3.9e6/(W*H)));R.setPixelRatio(1);const w=Math.round(W*pr),hh=Math.round(H*pr);R.setSize(w,hh,false);post.size(w,hh,q);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.style.height=H+'px';slots.forEach(s=>s.w=0);dirty=true}

  /* ===== Kamera ===== */
  const usr={a:0,e:0,z:1},V=(x,y,z)=>new THREE.Vector3(x,y,z),tgt=V(0,0,0);let dofA=0,focus=3;
  function cam(t){const SH=ph.shots;let i=0;while(i<SH.length-1&&t>=SH[i][1])i++;const s=SH[i],f3=a=>typeof a==='function'?V(...a(ph)):V(...a),u=cl((t-s[0])/(s[1]-s[0])),k=u*u*(3-2*u)*.75+u*.25;const p=f3(s[2]).lerp(f3(s[3]),k);tgt.copy(f3(s[4])).lerp(f3(s[5]),k);
    p.x+=.006*Math.sin(t*.83);p.y+=.004*Math.sin(t*1.13+1);                                   // állványon enyhén élő kamera
    const as=W/H,wide=cl(1.55/as,1,3),f=s[6]*Math.PI/180,f2=2*Math.atan(Math.tan(f/2)*Math.min(wide,1.55));const d=p.clone().sub(tgt),r=d.length()*usr.z*Math.max(1,wide/1.55);
    const a=Math.atan2(d.x,d.z)+usr.a,e=cl(Math.asin(d.y/d.length())+usr.e,-.45,1.35);C.position.set(tgt.x+r*Math.sin(a)*Math.cos(e),tgt.y+r*Math.sin(e),tgt.z+r*Math.cos(a)*Math.cos(e));if(w.out){C.position.x=cl(C.position.x,15.9,70);C.position.y=cl(C.position.y,.12,9);C.position.z=cl(C.position.z,-34,34)}else{C.position.x=cl(C.position.x,-14.4,14.4);C.position.y=cl(C.position.y,.12,5.4);C.position.z=cl(C.position.z,-6.1,6.9)}
    C.near=w.out?.12:.06;C.far=w.out?420:70;C.fov=f2*180/Math.PI;C.aspect=as;C.updateProjectionMatrix();C.lookAt(tgt);C.updateMatrixWorld();focus=C.position.distanceTo(tgt);dofA=usr.a||usr.e||usr.z!==1?0:s[7]}

  /* ===== Címkék ===== */
  const tags=$('tags'),svg=$('lead'),NS='http://www.w3.org/2000/svg';
  const slots=Array.from({length:4},()=>{const d=document.createElement('div');d.className='tag';d.hidden=true;tags.append(d);const e=n=>{const x=document.createElementNS(NS,n);svg.append(x);return x},hh=e('line');hh.setAttribute('class','h');return{d,h:hh,l:e('line'),c:e('circle')}});
  const _p=V(0,0,0);let capOn=true;
  function doLab(t){const on=capOn?ph.labels.filter(l=>t>=l[0]&&t<=l[1]).slice(-(W<520?2:4)):[],used=[],lowS=H<360;
   slots.forEach((s,i)=>{const l=on[i];let show=false;if(l){_p.copy(l[3](ph));_p.project(C);const x=(_p.x+1)/2*W,y=(1-_p.y)/2*H;show=_p.z<1&&x>4&&x<W-4&&y>4&&y<H-4;
     if(show){if(s.t!==l[2]){s.d.textContent=s.t=l[2];s.w=0}s.d.hidden=false;if(!s.w){s.w=s.d.offsetWidth;s.hh=s.d.offsetHeight}
      const w=s.w,h=s.hh,dx=lowS?60:Math.min(110,W*.12),dy=lowS?50:Math.min(110,H*.16);let best=null;
      for(const[sx,k]of[[1,1],[-1,1],[1,1.7],[-1,1.7],[1,.35],[-1,.35],[1,2.4],[-1,2.4]]){let lx=x+sx*dx-(sx<0?w:0),ly=y-dy*k-h/2;const c=Math.abs(cl(lx,6,W-w-6)-lx)*3+Math.abs(cl(ly,8,H-h-6)-ly)*2;lx=cl(lx,6,W-w-6);ly=cl(ly,8,H-h-6);
       let qq=c+k*12;if(lx+w>W-$('top').offsetWidth-16&&ly<62)qq+=300;for(const u of used)if(lx<u[0]+u[2]+8&&lx+w+8>u[0]&&ly<u[1]+u[3]+6&&ly+h+6>u[1])qq+=500;if(x>lx-8&&x<lx+w+8&&y>ly-8&&y<ly+h+8)qq+=400;if(sx!==(s.sx||1))qq+=25;if(!best||qq<best.q)best={q:qq,lx,ly,sx}}
      s.sx=best.sx;used.push([best.lx,best.ly,w,h]);s.d.style.transform=`translate(${best.lx.toFixed(1)}px,${best.ly.toFixed(1)}px)`;const ex=cl(x,best.lx,best.lx+w),ey=cl(y,best.ly,best.ly+h);
      for(const n of[s.h,s.l]){n.setAttribute('x1',x);n.setAttribute('y1',y);n.setAttribute('x2',ex);n.setAttribute('y2',ey);n.style.display=''}s.c.setAttribute('cx',x);s.c.setAttribute('cy',y);s.c.setAttribute('r',5);s.c.style.display=''}}
    if(!show){s.d.hidden=true;s.w=0;s.t='';for(const n of[s.h,s.l,s.c])n.style.display='none'}})}

  /* ===== Egy képkocka ===== */
  let tm=0,fc=0,ft=-9;const frame=t=>{const jump=Math.abs(t-ft)>.12||t===ft;ft=t;R.shadowMap.needsUpdate=jump||fc++%q.sk===0;pose(t);cam(lt);const kk=post.h/Math.tan(C.fov*Math.PI/360);w.dst.material.uniforms.k.value=kk;w.pf.material.uniforms.k.value=kk*.5;S.updateMatrixWorld();R.info.reset();post.render(S,C,{sun:w.sun,sunC:w.sunC,out:w.out,t,dof:dofA,focus,exposure:w.out?EXY:EXP});doLab(lt)};
  const EXP=self.__exp||1.0,EXY=self.__exy||.74;let lt=0;
  function pose(t){pi=at(t);ph=PS[pi];lt=Math.min(t-ST[pi],ph.dur-.001);w.begin(lt);ph.begin(lt);ph.update(lt);w.flush();const u=w.dst.material.uniforms;u.t.value=t+40;u.ox.value=ph instanceof P8?9.5:0;const e=w.out?envY:envH;if(S.environment!==e){S.environment=e}S.environmentIntensity=w.out?EIY:1.8}
  const EIY=self.__eiy||.82;

  /* ===== Kezelőfelület ===== */
  const PH=[['Alvázkeret a láncos szalagon','Alváz'],['Tengelyek és laprugók','Tengelyek'],['Üzemanyagtartály','Tartály'],['Motor, sebességváltó, kardántengely','Motor'],['Kormány és pedálok','Kormány'],['Négy fa küllős kerék','Kerekek'],['Oldalsó szerelés guruló székről','Oldalsó szerelés'],['Rámpa és próbaút karosszéria nélkül','Próbaút'],['A karosszéria ráhelyezése','Karosszéria'],['Befejező szerelés és kihajtás','Befejezés']];
  let play=!matchMedia('(prefers-reduced-motion:reduce)').matches,spd=1,dirty=true,cq=-1,last=0;
  const I={p:'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',s:'<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>'},fm=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  $('ph').innerHTML=PH.map((p,i)=>`<button class="b" data-i="${i}" title="${i+1}. ${p[0]}" aria-label="${i+1}. fázis: ${p[0]}"><strong>${i+1}</strong><em>${p[1]}</em></button>`).join('');const pb=[...$('ph').children];
  ST.slice(1).forEach(s=>{const u=document.createElement('u');u.style.left=s/T*100+'%';$('seek').insertBefore(u,$('seek').lastElementChild)});
  const bar=$('seek').querySelector('b'),knob=$('seek').querySelector('s');$('seek').setAttribute('aria-valuemax',T);
  const setPlay=v=>{play=v;$('play').innerHTML=v?I.s:I.p;$('play').setAttribute('aria-label',v?'Szünet':'Lejátszás')};
  function ui(t){const f=t/T*100+'%';bar.style.width=f;knob.style.left=f;const s=fm(t)+' / '+fm(T);if($('tm').textContent!==s){$('tm').textContent=s;$('seek').setAttribute('aria-valuenow',Math.round(t))}const i=at(t),Q=PS[i].cues,l=t-ST[i];let c=0;while(c<Q.length-1&&l>=Q[c+1][0])c++;const key=i*20+c;if(key!==cq){if(Math.floor(cq/20)!==i)pb.forEach((b,k)=>{if(k===i){b.setAttribute('aria-current','true');const o=$('ph');if(o.scrollWidth>o.clientWidth)o.scrollTo({left:b.offsetLeft-o.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})}else b.removeAttribute('aria-current')});cq=key;$('num').textContent=i+1;$('ttl').innerHTML=`${PH[i][0]} <span>· ${Q[c][1]}</span>`;$('txt').textContent=Q[c][2];$('seek').setAttribute('aria-valuetext',`${i+1}. fázis: ${PH[i][0]}`)}}
  const seek=t=>{tm=cl(t,0,T);dirty=true},rotd=()=>app.classList.contains('rot');
  $('play').onclick=()=>{if(!play&&tm>=T-.05)seek(0);setPlay(!play)};$('ph').onclick=e=>{const b=e.target.closest('button');if(b)seek(ST[+b.dataset.i]+.001)};$('spd').onchange=e=>spd=+e.target.value;
  $('cc').onclick=()=>{capOn=!capOn;$('cc').setAttribute('aria-pressed',capOn);$('cap').style.display=capOn?'':'none';dirty=true};
  $('snd').onclick=async()=>{try{const v=await snd.toggle();$('snd').setAttribute('aria-pressed',v);$('snd').setAttribute('aria-label',v?'Hang kikapcsolása':'Hang bekapcsolása')}catch(e){console.warn(e)}};
  $('ql').value=sel;$('ql').onchange=e=>{sel=e.target.value;try{localStorage.setItem('fordt-minoseg',sel)}catch(x){}setQ(sel==='auto'?(small?1:2):QN.indexOf(sel));meas=[];hold=30};
  let was=play;$('inf').onclick=()=>{$('info').hidden=false;$('x').focus();was=play;setPlay(false)};$('x').onclick=()=>{$('info').hidden=true;setPlay(was);$('inf').focus()};
  const camB=()=>{$('cam').hidden=!(usr.a||usr.e||usr.z!==1);dirty=true};$('cam').onclick=()=>{usr.a=usr.e=0;usr.z=1;camB()};
  const portrait=()=>innerHeight>innerWidth;
  $('fs').onclick=async()=>{if(document.fullscreenElement||rotd()){app.classList.remove('rot');if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});size();return}
   try{await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch(e){}if(small||portrait()){try{await screen.orientation.lock('landscape')}catch(e){}await new Promise(r=>setTimeout(r,350));app.classList.toggle('rot',portrait())}size()};
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){app.classList.remove('rot');size()}});addEventListener('resize',()=>{if(rotd()&&!portrait())app.classList.remove('rot');size()});
  const loc=e=>rotd()?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY],sk=$('seek');let drag=false;const sx=e=>{let x=0,o=sk;while(o&&o!==app){x+=o.offsetLeft;o=o.offsetParent}seek((loc(e)[0]-x)/sk.offsetWidth*T)};
  sk.onpointerdown=e=>{drag=true;sk.setPointerCapture(e.pointerId);sx(e)};sk.onpointermove=e=>drag&&sx(e);sk.onpointerup=sk.onpointercancel=()=>drag=false;
  const pt=new Map();let pd=0;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,loc(e));pd=0};
  cv.onpointermove=e=>{const o=pt.get(e.pointerId);if(!o)return;const n=loc(e);pt.set(e.pointerId,n);if(pt.size===1){usr.a-=(n[0]-o[0])*.006;usr.e=cl(usr.e+(n[1]-o[1])*.0045,-1.2,1.3)}else{const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)usr.z=cl(usr.z*pd/d,.35,2.2);pd=d}camB()};
  cv.onpointerup=cv.onpointercancel=e=>{pt.delete(e.pointerId);pd=0};cv.addEventListener('wheel',e=>{e.preventDefault();usr.z=cl(usr.z*Math.exp(e.deltaY*.0011),.35,2.2);camB()},{passive:false});
  addEventListener('keydown',e=>{if(!$('info').hidden){if(e.key==='Escape')$('x').click();return}if(e.target.tagName==='SELECT')return;const a={ArrowRight:1,ArrowLeft:-1}[e.key];if(a)seek(tm+a);else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click()}});
  new ResizeObserver(()=>size()).observe(app);new ResizeObserver(()=>size()).observe($('ui'));
  setPlay(play);setQ(lvl);ui(0);prog(.98,'Árnyalók fordítása…');await new Promise(r=>setTimeout(r,30));
  for(const t of[0,ST[9]+30]){pose(t);cam(lt);S.traverse(o=>{if(o.isMesh)o.frustumCulled&&0});S.updateMatrixWorld();await R.compileAsync(S,C).catch(()=>{})}frame(0);prog(1,'');$('msg').hidden=true;
  let meas=[],hold=20;
  function loop(n){const raw=n-last,dt=Math.min(.1,raw/1000);last=n;const p=tm;if(play&&!drag){tm=Math.min(T,tm+dt*spd);if(tm>=T)setPlay(false);dirty=true}{const i=at(tm),D=PS[i].D;snd.frame(i+1,p-ST[i],tm-ST[i],play&&!drag,D?D.sp(tm-ST[i]):0,w.out)}
    if(sel==='auto'&&play&&!document.hidden){if(hold>0)hold--;else if(raw<400)meas.push(raw);if(meas.length>=45){const a=meas.sort((x,y)=>x-y)[Math.floor(meas.length*.5)];if(q.fps?1000/a<q.fps&&lvl>0:1000/a<50&&lvl>0){setQ(lvl-1);hold=30}meas=[]}}
    if(dirty){dirty=false;ui(tm);frame(tm)}requestAnimationFrame(loop)}
  if(self.__test){self.PS=PS;self.ST=ST;self.TT=T;self.w=w;self.pose=pose;self.R=R;self.S=S;self.C=C;self.shot=(t,u)=>{Object.assign(usr,u||{a:0,e:0,z:1});tm=t;setPlay(false);ui(t);const s=performance.now();frame(t);return{calls:R.info.render.calls,tris:R.info.render.triangles,ms:Math.round(performance.now()-s),err:ph.er}};
    let lk=null;self.dirtyShot=()=>{if(dirty){dirty=false;frame(tm);if(lk)look(...lk)}lk=null};self.look=(p,l,f=40)=>{lk=[p,l,f];C.position.set(...p);C.fov=f;C.aspect=W/H;C.updateProjectionMatrix();C.lookAt(...l);C.updateMatrixWorld();post.render(S,C,{sun:w.sun,sunC:w.sunC,out:w.out,t:tm,dof:0,focus:3,exposure:w.out?EXY:EXP});slots.forEach(s=>{s.d.hidden=true;for(const n of[s.h,s.l,s.c])n.style.display='none'})};self.__ready=1}
  else requestAnimationFrame(n=>{last=n;loop(n)});
}
start().catch(e=>{console.error(e);self.__err=String(e.stack||e);const m=$('msg');m.hidden=false;$('pt').textContent='A 3D jelenet nem tölthető be. Ellenőrizze, hogy a böngésző támogatja-e a WebGL 2-t, majd töltse újra az oldalt.'});
