// Szintetizált gyári hangok (Web Audio, hangfájl nélkül). Alapból néma.
export class Sound{
  constructor(){this.on=false;this.ev=[]}
  async toggle(){if(!this.c)this.build();this.on=!this.on;await this.c.resume();this.m.gain.setTargetAtTime(this.on?.55:0,this.c.currentTime,.15);return this.on}
  noise(s,brown){const c=this.c,b=c.createBuffer(1,c.sampleRate*s,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=(l+.02*w)/1.02;d[i]=brown?l*3.5:w}const n=2000;for(let i=0;i<n;i++)d[i]=d[i]*i/n+d[d.length-n+i]*(1-i/n);return b}
  loop(buf,type,f,q,g,dst){const c=this.c,s=c.createBufferSource(),b=c.createBiquadFilter(),k=c.createGain();s.buffer=buf;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;k.gain.value=g;s.connect(b).connect(k).connect(dst);s.start(0,Math.random()*2);return k}
  build(){const c=this.c=new(window.AudioContext||window.webkitAudioContext)(),m=this.m=c.createGain();m.gain.value=0;const cp=c.createDynamicsCompressor();m.connect(cp).connect(c.destination);
    // csarnokvisszhang
    const ir=c.createBuffer(2,c.sampleRate*2.2,c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.2)}const rv=c.createConvolver();rv.buffer=ir;const rg=c.createGain();rg.gain.value=.5;rv.connect(rg).connect(m);this.rv=rv;
    this.w=this.noise(3);this.br=this.noise(5,true);
    const hb=this.hb=c.createGain();hb.connect(m);this.wd=this.loop(this.br,'bandpass',300,.5,0,m);
    this.loop(this.br,'lowpass',210,.4,.9,hb);this.loop(this.w,'bandpass',820,.5,.018,hb);                   // gépcsarnok moraja
    const belt=this.loop(this.w,'bandpass',420,3,.05,hb),lf=c.createOscillator(),lg=c.createGain();lf.frequency.value=2.1;lg.gain.value=.03;lf.connect(lg).connect(belt.gain);lf.start();   // laposszíjak suhogása
    for(const f of[49,98.6,147])  {const o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.value=f;g.gain.value=.012;const l=c.createBiquadFilter();l.frequency.value=260;o.connect(l).connect(g).connect(hb);o.start()}
    this.engine()}
  clank(f=900,v=.2,d=.35,dst){const c=this.c,t=c.currentTime;for(const[k,a]of[[1,1],[2.71,.6],[5.18,.35],[8.2,.15]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*k*(1+(Math.random()-.5)*.02);g.gain.setValueAtTime(v*a,t);g.gain.exponentialRampToValueAtTime(1e-4,t+d/Math.sqrt(k));o.connect(g);g.connect(this.m);g.connect(dst||this.rv);o.start(t);o.stop(t+d+.05)}}
  tick(f,v){const c=this.c,t=c.currentTime,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=this.w;b.type='bandpass';b.frequency.value=f;b.Q.value=9;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.05);s.connect(b).connect(g);g.connect(this.m);g.connect(this.rv);s.start(t,Math.random()*2);s.stop(t+.07)}
  // motorhang: négyhengeres, alacsony fordulatú – a gyújtások ütemére modulált zaj és fűrészfog
  engine(){const c=this.c,o=c.createOscillator(),o2=c.createOscillator(),am=c.createGain(),sh=c.createWaveShaper(),lp=c.createBiquadFilter(),g=this.eg=c.createGain(),n=c.createBufferSource(),nf=c.createBiquadFilter(),ng=c.createGain();
    g.gain.value=0;o.type='sawtooth';o2.type='square';this.eo=o;this.eo2=o2;o.frequency.value=22;o2.frequency.value=11;am.gain.value=.5;const cv=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;cv[i]=Math.tanh(x*2.6)}sh.curve=cv;lp.type='lowpass';lp.frequency.value=430;lp.Q.value=1.2;this.elp=lp;
    const g2=c.createGain();g2.gain.value=.28;o.connect(am);o2.connect(g2).connect(am);am.connect(sh).connect(lp).connect(g).connect(this.m);
    n.buffer=this.w;n.loop=true;nf.type='bandpass';nf.frequency.value=950;nf.Q.value=.8;ng.gain.value=0;const mod=c.createGain();mod.gain.value=.16;o.connect(mod).connect(ng.gain);n.connect(nf).connect(ng).connect(g);n.start();o.start();o2.start()}
  // i: fázis (1–10), p,t: a fázis helyi ideje az előző és a mostani képkockában; v: haladási sebesség (m/s); out: udvari jelenet
  frame(i,p,t,playing,v=0,out=false){if(!this.on)return;const T=this.c.currentTime,run=playing&&(i===8&&t>2.2||i===10&&t>37.8);
    this.hb.gain.setTargetAtTime(out?.16:1,T,.4);this.wd.gain.setTargetAtTime(out?.12:0,T,.6);
    this.eg.gain.setTargetAtTime(run?(i===10&&t>47?Math.max(.05,.26-.045*(t-47)):.24):0,T,.12);if(run){const f=21+v*5.5+Math.sin(t*2.3)*.8;this.eo.frequency.setTargetAtTime(f,T,.1);this.eo2.frequency.setTargetAtTime(f/2,T,.1);this.elp.frequency.setTargetAtTime(380+v*110,T,.15)}
    if(!playing||t<=p||t-p>.5)return;const hit=a=>p<a&&t>=a,ph=(a,b,r)=>t>a&&t<b&&Math.floor(p*r)!==Math.floor(t*r);
    const e=EV[i];for(const[a,f,g,d]of e.hit)if(hit(a)){this.clank(f,g,d);this.tick(f*1.6,g)}
    for(const[a,b,r,f,g]of e.run)if(ph(a,b,r))this.tick(f*(1+Math.random()*.5),g);
    if(!out&&ph(0,99,1.9))this.tick(700+Math.random()*250,.10);                                          // szalaglánc
    if(Math.random()<(out?.003:.012))this.clank(500+Math.random()*1400,.02+Math.random()*.03,.6)}
}
// eseménylista fázisonként: hit [idő, hangmagasság, erő, lecsengés]; run [tól, ig, ütem, szín, erő] – kulcskerregés, lánc, görgő
const W=3000,EV={
 1:{hit:[[11.0,240,.4,.5],[11.15,420,.2,.4]],run:[[13.9,16.9,2.4,W,.14]]},
 2:{hit:[[2.4,260,.3,.4],[3.3,280,.3,.4],[8.0,340,.25,.4],[9.0,350,.25,.4]],run:[[3,8.8,5,420,.10],[11,15.2,2.4,W,.15],[17.2,21.3,2.4,W,.15]]},
 3:{hit:[[3.7,190,.3,.7],[10.2,170,.35,.7],[24.4,190,.2,.6]],run:[[1.0,3.7,7,520,.12],[20.6,23.9,7,520,.08],[12.2,16.2,2.4,W,.14]]},
 4:{hit:[[14.65,210,.5,.5],[18.7,1250,.16,.5],[26.0,330,.3,.4],[29.6,620,.16,.3]],run:[[.9,3.9,11,3200,.2],[9.3,14.9,8.5,3200,.2],[18.8,20.8,11,3200,.2],[3.6,9,3,380,.1],[16,19.2,2.6,3200,.16],[26.9,29.2,2.2,2900,.14]]},
 5:{hit:[[9.4,230,.3,.4],[13.6,520,.18,.4],[19.0,480,.18,.4],[24.2,700,.2,.4],[31,260,.25,.5]],run:[[10.6,15,2.4,W,.14],[24.6,26.6,2.2,2700,.12],[31,32.6,2.4,W,.12]]},
 6:{hit:[[5.8,180,.25,.3],[7.8,200,.3,.35],[15.1,640,.2,.3]],run:[[10.2,12.7,2.2,W,.16],[15.1,17,2.2,2600,.12]]},
 7:{hit:[[8.0,310,.3,.5],[12.8,560,.14,.4],[18,380,.2,.6],[20.2,390,.2,.6],[27,300,.22,.5],[37.6,430,.3,.6]],run:[[9,11,2.4,W,.12],[20.4,23,2.4,W,.13],[27.4,30,2.4,W,.13]]},
 8:{hit:[[2.2,160,.25,.3]],run:[[1.0,2.2,6,600,.14],[14,20,5,260,.10]]},
 9:{hit:[[6.9,200,.3,.6],[20.2,210,.35,.6],[28.6,900,.14,.4]],run:[[2,6.8,9,430,.10],[7,8.6,10,3200,.16],[8.6,13.6,4,520,.08],[13.6,20.2,10,3200,.16],[28.6,35,8,3200,.10]]},
 10:{hit:[[6.2,150,.2,.25],[7.0,150,.2,.25],[13.9,900,.12,.3],[14.3,880,.12,.3],[22.8,1100,.12,.4],[36.0,260,.2,.3]],run:[[14,15.6,2.4,W,.10],[22.8,25,2.4,W,.10],[37.8,38.2,9,500,.12]]}};
