// ===== 3D SZÍNPAD (three.js) =====
// Színpad létrehozása: const S = makeSzinpad(canvas, {mozgasCsokkentve})
function makeSzinpad(canvas, opt) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const mobil = Math.min(innerWidth, innerHeight) < 600;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  let pr = Math.min(devicePixelRatio || 1, mobil ? 1.75 : 2);
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42, 1, 0.5, 700);
  scene.fog = new T.Fog(0xcfe3ee, 95, 300);

  // ---- véletlen, de állandó magú ----
  let mag = 7;
  const rnd = () => { mag = (mag * 16807) % 2147483647; return (mag - 1) / 2147483646; };
  const rr = (a, b) => a + rnd() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sima = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  // ---- fények és napszak ----
  const hemi = new T.HemisphereLight(0xdcecff, 0x9a8a68, 1.15);
  const nap = new T.DirectionalLight(0xfff1d6, 2.6);
  nap.castShadow = true;
  nap.shadow.mapSize.set(mobil ? 1024 : 2048, mobil ? 1024 : 2048);
  Object.assign(nap.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 220 });
  nap.shadow.bias = -0.0006; nap.shadow.normalBias = 0.06;
  scene.add(hemi, nap, nap.target);
  const FENY = {
    reggel: { fent: 0x5f9fd8, lent: 0xf6ddc0, nap: 0xffdcaa, ero: 2.5, hemi: 1.0, pos: [-70, 42, 30], ablak: 0x3a3f4a },
    del: { fent: 0x3f8fd6, lent: 0xd3e9f3, nap: 0xfff3dc, ero: 2.8, hemi: 1.15, pos: [45, 80, 38], ablak: 0x2f3a48 },
    delutan: { fent: 0x5590c8, lent: 0xf3d8a6, nap: 0xffd592, ero: 2.8, hemi: 0.95, pos: [72, 44, 34], ablak: 0x4a4238 },
    este: { fent: 0x34406f, lent: 0xf0986a, nap: 0xff9d5c, ero: 2.0, hemi: 0.85, pos: [80, 24, 30], ablak: 0xffc860 },
    borus: { fent: 0x6d7a86, lent: 0xaab4ba, nap: 0xdfe5ea, ero: 1.3, hemi: 1.05, pos: [30, 75, 40], ablak: 0xe0a850 },
    komor: { fent: 0x59636c, lent: 0x9a9c98, nap: 0xc9ccd0, ero: 1.0, hemi: 0.9, pos: [30, 70, 40], ablak: 0x2a2c30 },
    unnep: { fent: 0x232c5c, lent: 0xc9708a, nap: 0xffb27a, ero: 1.5, hemi: 0.85, pos: [70, 26, 44], ablak: 0xffd070 }
  };
  const egMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new T.Color(0x3f8fd6) }, b: { value: new T.Color(0xd3e9f3) } },
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a;uniform vec3 b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,.55,h)),1.);\n#include <colorspace_fragment>\n}'
  });
  scene.add(new T.Mesh(new T.SphereGeometry(420, 24, 16), egMat));
  const ablakMat = new T.MeshBasicMaterial({ color: 0x2f3a48 });
  const fenyCel = { a: new T.Color(), b: new T.Color(), n: new T.Color(), w: new T.Color(), p: V(0, 0, 0), e: 2, h: 1 };
  function feny(nev, azonnal) {
    const f = FENY[nev] || FENY.del;
    fenyCel.a.set(f.fent); fenyCel.b.set(f.lent); fenyCel.n.set(f.nap); fenyCel.w.set(f.ablak);
    fenyCel.p.set(...f.pos); fenyCel.e = f.ero; fenyCel.h = f.hemi;
    if (azonnal) fenyLep(1);
  }
  function fenyLep(k) {
    egMat.uniforms.a.value.lerp(fenyCel.a, k); egMat.uniforms.b.value.lerp(fenyCel.b, k);
    scene.fog.color.copy(egMat.uniforms.b.value);
    nap.color.lerp(fenyCel.n, k); nap.position.lerp(fenyCel.p, k);
    nap.intensity = lerp(nap.intensity, fenyCel.e, k); hemi.intensity = lerp(hemi.intensity, fenyCel.h, k);
    ablakMat.color.lerp(fenyCel.w, k);
  }

  // ---- geometria-összefűző: minden épület egyetlen háló, csúcsszínekkel ----
  // Felületminták képfájl nélkül: a „mat” csúcsadat választ (1 vakolat, 2 tégla, 3 cserép, 4 fa, 5 kő, 6 zsúp/zsindely). Távolról a minta elhalványul.
  const MINTA = `
  float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float zj(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
  vec3 felulet(vec3 c,vec3 p,vec3 n,float m){
    if(m<.5)return c;
    vec3 t=abs(n.y)>.96?vec3(1,0,0):normalize(cross(vec3(0,1,0),n));vec2 u=vec2(dot(p,t),dot(p,cross(n,t)));
    float px=max(length(dFdx(u)),length(dFdy(u)));
    float nagy=zj(u*.9+7.),kis=zj(u*6.);
    if(m<1.5){c*=.93+.1*nagy+.06*kis;float le=zj(vec2(u.x*5.,u.y*.5));c*=1.-.1*smoothstep(.55,.95,le);c=mix(c,vec3(.55,.33,.24),smoothstep(.84,.9,zj(u*1.3+3.))*.32);}
    else if(m<2.5){vec2 q=u/vec2(.34,.13);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),i=floor(q);float fug=max(step(f.x,.07),step(f.y,.14)),k=1.-smoothstep(.016,.06,px);c*=.9+.16*nagy;c*=mix(1.,.8+.38*hs(i),k);c=mix(c,vec3(.6,.5,.42),fug*k*.5);}
    else if(m<3.5){vec2 q=u/vec2(.2,.27);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),i=floor(q);float k=1.-smoothstep(.05,.2,px);c*=.88+.22*nagy;c*=mix(1.,.8+.4*hs(i),k);float iv=f.y-.32*pow(abs(f.x-.5)*2.,2.);c*=mix(1.,.62+.45*smoothstep(-.05,.35,iv),k);}
    else if(m<4.5){float e=zj(vec2(u.x*16.,u.y*1.6)),g=zj(vec2(u.x*1.6,u.y*16.));c*=.84+.18*e+.14*g;}
    else if(m<5.5){float s=.36;vec2 q=u/vec2(.62,s);float sr=floor(q.y);q.x+=hs(vec2(sr,3.));vec2 f=fract(q),i=floor(q);float fug=max(step(f.x,.05),step(f.y,.09)),k=1.-smoothstep(.06,.24,px);c*=.9+.16*nagy;c*=mix(1.,.8+.36*hs(i+9.),k);c*=1.-.3*fug*k;c=mix(c,vec3(.36,.42,.24),smoothstep(.62,.9,zj(u*1.7))*.22*smoothstep(1.6,.1,p.y));}
    else{vec2 q=u/vec2(.13,.36);q.x+=hs(vec2(floor(q.y),1.));vec2 f=fract(q),i=floor(q);float k=1.-smoothstep(.04,.16,px);c*=.85+.25*nagy;c*=mix(1.,.72+.46*hs(i),k);c*=mix(1.,.72+.36*smoothstep(0.,.3,f.y),k);}
    if(m<2.5||m>4.5)c*=.8+.2*smoothstep(0.,.9,p.y);
    return c;
  }`;
  const mintas = m => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float mat;varying float vMat;varying vec3 vPo;varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=mat;vPo=position;vNo=normal;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMat;varying vec3 vPo;varying vec3 vNo;' + MINTA).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=felulet(diffuseColor.rgb,vPo,normalize(vNo),vMat);'); }; return m; };
  const anyag = mintas(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }));
  const szellem = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.62, emissive: 0x2a62b0, emissiveIntensity: 0.35, depthWrite: true });
  function sikok(l, ketoldal) { const p = []; for (const q of l) for (let i = 1; i < q.length - 1; i++) { p.push(...q[0], ...q[i], ...q[i + 1]); if (ketoldal) p.push(...q[0], ...q[i + 1], ...q[i]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g; }
  const G = {
    box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 10), cyl6: new T.CylinderGeometry(1, 1, 1, 6),
    kup: new T.ConeGeometry(1, 1, 10), gula: new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), ico: new T.IcosahedronGeometry(1, 0),
    teto: (() => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })(),
    gyuru: new T.TorusGeometry(1, 0.09, 5, 16), gomb: new T.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
    csucsiv: (() => { const q = new T.Shape(); q.moveTo(-0.5, 0); q.lineTo(0.5, 0); q.absarc(-0.5, 0, 1, 0, Math.PI / 3, false); q.absarc(0.5, 0, 1, (Math.PI * 2) / 3, Math.PI, false); return new T.ExtrudeGeometry(q, { depth: 1, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.5); })(),
    // csonkakontyos tető: héj (kétoldalas) és a hozzá tartozó trapéz oromfal
    konty: sikok([[[0.5, 0, -0.5], [0.5, 0, 0.5], [0.19, 0.62, 0.5], [0, 1, 0.3], [0, 1, -0.3], [0.19, 0.62, -0.5]], [[-0.5, 0, 0.5], [-0.5, 0, -0.5], [-0.19, 0.62, -0.5], [0, 1, -0.3], [0, 1, 0.3], [-0.19, 0.62, 0.5]], [[-0.19, 0.62, 0.5], [0.19, 0.62, 0.5], [0, 1, 0.3]], [[0.19, 0.62, -0.5], [-0.19, 0.62, -0.5], [0, 1, -0.3]]], 1),
    kontyfal: sikok([[[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.19, 0.62, 0.5], [-0.19, 0.62, 0.5]], [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.19, 0.62, -0.5], [0.19, 0.62, -0.5]]])
  };
  for (const k in G) G[k] = G[k].index ? G[k].toNonIndexed() : G[k];
  const szin = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  class Epito {
    constructor() { this.p = []; this.c = []; this.m = []; this.T = null; this.fw = null; this.ap = []; this.fust = []; this.kerek = null; }
    ad(g, c, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
      M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(sx, sy, sz)); if (this.T) M.premultiply(this.T);
      const a = G[g].attributes.position, v = V(0, 0, 0), ablak = c === 'ablak', cel = ablak ? this.ap : this.p, mi = ablak ? 0 : matAz(c);
      if (!ablak) szin.set(c).offsetHSL(rr(-0.006, 0.006), 0, rr(-0.022, 0.022));
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(M); cel.push(v.x, v.y, v.z);
        if (!ablak) { this.c.push(szin.r, szin.g, szin.b); this.m.push(mi); }
      }
      return this;
    }
    // doboz: y az alja
    d(c, x, y, z, w, h, l, ry = 0) { return this.ad('box', c, x, y + h / 2, z, w, h, l, ry); }
    // nyeregtető: gerinc a z tengely mentén (ry=90° esetén x mentén)
    // tetőszínnel két ferde sík, gerinc és oromfal készül, falszínnel tömör oromzat
    t(c, x, y, z, w, h, l, ry = 0) {
      const m = matAz(c); if (m !== 3 && m !== 6) return this.ad('teto', c, x, y, z, w, h, l, ry);
      const s = Math.hypot(w / 2, h), a = Math.atan2(h, w / 2), cs = Math.cos(ry), sn = Math.sin(ry), v = 0.13;
      for (const j of [1, -1]) { const k = 0.09, dx = j * (w / 4 + Math.cos(a) * k), dy = h / 2 - Math.sin(a) * k; this.ad('box', c, x + dx * cs, y + dy, z - dx * sn, s + 0.18, v, l, ry, 0, -j * a); }
      this.ad('box', c, x, y + h + 0.05, z, 0.2, 0.13, l + 0.04, ry);
      if (this.fw) this.ad('teto', this.fw, x, y - 0.02, z, w * 0.93, h * 0.93, Math.max(0.2, l - 0.44), ry);
      return this;
    }
    // helyi koordináta-rendszer: (x,y,z) középpont, ry elforgatás
    hely(x, y, z, ry, f) { const o = this.T, U = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), V(1, 1, 1)); this.T = o ? o.clone().multiply(U) : U; f(this); this.T = o; return this; }
    halo(mat = anyag) {
      const g = new T.Group(), b = new T.BufferGeometry();
      b.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      b.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); b.setAttribute('mat', new T.Float32BufferAttribute(this.m, 1));
      b.computeVertexNormals();
      const m = new T.Mesh(b, mat); m.castShadow = mat === anyag; m.receiveShadow = true; g.add(m);
      if (this.ap.length) {
        const b2 = new T.BufferGeometry(); b2.setAttribute('position', new T.Float32BufferAttribute(this.ap, 3));
        g.add(new T.Mesh(b2, ablakMat));
      }
      g.userData.fust = this.fust;
      return g;
    }
  }

  // ---- színek ----
  const FAL = ['#efe3cc', '#e8d3ae', '#f1ead9', '#dfc7a0', '#e3b98f', '#d9d6c4', '#e9c9a8'];
  const FA = '#5b3d27', KO = '#b9b4a6', KO2 = '#a29c8d', CSEREP = ['#b4502f', '#a84428', '#c05e38', '#9c4a33'], ZSUP = ['#c2a25a', '#b3934e', '#cbae68'];
  // vidéki építészet és táj. fal: homlokzatok, teto: tetők, fa: favázas-e, lejt: tetőhajlás, lepcso: lépcsős oromzat, ko: városfal, hegy: háttérhegyek
  const STILEK = {
    '': { tipus: 'fav', lejt: 1, ko: '#c3bcab', hegy: 1, fu: 0xffffff, tpl: '#e6decb', vh: '#e9dcc0', keret: '#5b3d27', zsalu: ['#7a5230', '#3f6b4a', '#8a3b2e'] },
    erdely: { tipus: 'szasz', lejt: 1.15, ko: '#bdb6a5', hegy: 1.25, fu: 0xe6f2dc, tpl: '#ece4d0', vh: '#e6bd8c', keret: '#f4eedd', zsalu: ['#4a6b46', '#7a5230', '#5f7f8c'], fal: ['#e9d3a0', '#d3a878', '#b9c7a2', '#dcb88f', '#c9d4d0', '#e4c6b0'], cserep: ['#a8482c', '#b4502f', '#96402a', '#8a4a34'], fenyo: 1 },
    duna: { tipus: 'magyar', lejt: 0.95, ko: '#cbc2ac', hegy: 0, fu: 0xfff6d2, tpl: '#f3eee0', vh: '#f1ead9', keret: '#c9a56a', zsalu: ['#6f8f6a', '#8a5b38', '#4d6f8c'], fal: ['#f6f2e6', '#f1ead9', '#efe0bd', '#f4efe2', '#ead4a4'] },
    banya: { tipus: 'banya', lejt: 1.3, ko: '#a9a69c', hegy: 1.5, fu: 0xd6e6cf, tpl: '#cfc7b2', vh: '#dcc9a4', keret: '#4d3a2b', zsalu: ['#5b4632', '#7d4636'], fal: ['#d8c9a8', '#cbb58e', '#e2d7bd'], cserep: ['#6b5a4a', '#77634f', '#5c4f45', '#83694f'], zsindely: 1, fenyo: 1 },
    italia: { tipus: 'olasz', lejt: 0.5, ko: '#d0ab7e', hegy: 0.8, fu: 0xffefb4, tpl: '#eee2cc', vh: '#c98f62', keret: '#f0e4cc', zsalu: ['#3f6b4a', '#55734f', '#6b4a32'], fal: ['#e8b98a', '#dd9a6c', '#f0d2a0', '#e6c39a', '#d98c66', '#f3dfbd', '#c97f5a'], cserep: ['#c8693f', '#b9582f', '#d27a4c', '#c2683c'], ciprus: 1 },
    flandria: { tipus: 'flamand', lejt: 1.2, ko: '#b07a5c', tegla: 1, hegy: 0, fu: 0xe9f6dd, tpl: '#cfa384', vh: '#d8c3a0', keret: '#efe6d2', zsalu: ['#8a2f2a', '#2f5a48', '#35507a'], fal: ['#b5654a', '#c47a58', '#c99a72', '#a8573f', '#d2b088'], cserep: ['#a04a32', '#5d6470', '#6a707a', '#b0553a'] },
    hanza: { tipus: 'hanza', lejt: 1.4, ko: '#a5573d', tegla: 1, hegy: 0, fu: 0xdcecd8, tpl: '#a8573f', vh: '#a34f38', keret: '#f0e8d8', zsalu: ['#2f4f42', '#5b2f28'], fal: ['#a5503a', '#b5634a', '#96452f', '#c0785c', '#8c4030'], cserep: ['#8f3f2c', '#a04a32', '#7f3a2a', '#994630'], fenyo: 1 }
  };
  let ST = STILEK[''], stilNev = '', gotikus = false;
  // szín → felületminta
  const TETOK = new Set(['#b4502f', '#a84428', '#c05e38', '#9c4a33', '#8f3d2c', '#5d6f74', '#5d6470', '#6f6a66', '#7d3b30', '#8c4a38', '#c8693f', '#7f3a2a', '#4f6d6a', '#7c6d5a', ...Object.values(STILEK).flatMap(x => x.cserep || [])]);
  const FAK = new Set(['#5b3d27', '#4a2f1d', '#7a5230', '#7d5330', '#8a5f38', '#8b6239', '#96693c', '#6b4a2f', '#8a5a38', '#8a7452', '#3c2817', '#6b4527', '#4d3a2b', '#8a6a45', '#5b4632', '#a87f55']), KOVEK = new Set(['#b9b4a6', '#a29c8d', '#8d8172', '#cfc8b6', '#cfc7b2', '#cfc4ab', '#8f8a72', '#ddd3bd', '#6d665c']);
  function matAz(c) {
    if (TETOK.has(c)) return ST.zsindely && ST.cserep.includes(c) ? 6 : 3; if (ZSUP.includes(c)) return 6; if (c === ST.ko) return ST.tegla ? 2 : 5; if (KOVEK.has(c)) return 5; if (FAK.has(c)) return 4;
    if (c === ST.tpl || c === ST.vh || (ST.fal || FAL).includes(c) || FAL.includes(c)) return ST.tegla ? 2 : c === ST.vh && ST.tipus === 'olasz' ? 2 : 1; return 0;
  }
  let tetoCserep = false;
  const cserepSzin = () => (ST.cserep || CSEREP)[(rnd() * 4) | 0], falSzin = () => { const l = ST.fal || FAL; return l[(rnd() * l.length) | 0]; };
  const tetoSzin = () => tetoCserep || rnd() > (ST.tipus === 'olasz' ? 0.15 : 0.72) ? cserepSzin() : ZSUP[(rnd() * 3) | 0];

  // ablak a helyi z=0 síkon, +z felé; y az alja
  function ablak(b, x, y, w, h, o = {}) {
    const k = o.keret || ST.keret;
    b.d(k, x, y - 0.06, 0, w + 0.15, h + 0.12, 0.09); b.d('ablak', x, y, 0.035, w, h, 0.05);
    if (o.iv === 2) { b.ad('csucsiv', k, x, y + h, 0, w + 0.15, w * 1.1 + 0.14, 0.09); b.ad('csucsiv', 'ablak', x, y + h, 0.035, w, w * 1.1, 0.05); b.d(k, x, y + h - 0.02, 0.066, 0.045, w * 0.8, 0.03); }
    else if (o.iv) { b.ad('cyl', k, x, y + h, 0, w / 2 + 0.075, 0.09, w / 2 + 0.075, 0, Math.PI / 2); b.ad('cyl', 'ablak', x, y + h, 0.035, w / 2, 0.05, w / 2, 0, Math.PI / 2); }
    b.d(k, x, y, 0.065, 0.045, h + (o.iv ? w / 2 : 0), 0.03); b.d(k, x, y + h * 0.55, 0.065, w, 0.04, 0.03);
    b.d(o.parkany || k, x, y - 0.12, 0.05, w + 0.26, 0.08, 0.2);
    if (o.zsalu) for (const s of [1, -1]) b.ad('box', o.zsalu, x + s * (w * 0.76 + 0.05), y + h / 2, 0.07, w * 0.5, h * 1.04, 0.05, s * 0.22);
    if (o.virag) { b.d('#8a5f38', x, y - 0.2, 0.17, w + 0.1, 0.15, 0.16); for (let i = 0; i < 4; i++) b.ad('ico', i % 2 ? '#c8372f' : '#4c7f3a', x - w / 2 + (w * (i + 0.5)) / 4, y, 0.19, 0.1, 0.1, 0.1); }
  }
  function ajto(b, x, w, h, o = {}) {
    const k = o.keret || ST.keret, c = o.szin || ['#4a2f1d', '#5b3d27', '#3f5b46', '#6b2f28'][(rnd() * 4) | 0];
    b.d(KO2, x, -0.3, 0.2, w + 0.35, 0.36, 0.45); b.d(k, x, 0, 0, w + 0.24, h, 0.12); b.d(c, x, 0, 0.05, w, h, 0.08);
    if (o.iv === 2) { b.ad('csucsiv', k, x, h, 0, w + 0.24, w * 1.1 + 0.2, 0.12); b.ad('csucsiv', c, x, h, 0.05, w, w * 1.1, 0.08); }
    else if (o.iv) { b.ad('cyl', k, x, h, 0, w / 2 + 0.12, 0.12, w / 2 + 0.12, 0, Math.PI / 2); b.ad('cyl', c, x, h, 0.05, w / 2, 0.08, w / 2, 0, Math.PI / 2); }
    for (const s of [-0.25, 0.25]) b.d('#2c211a', x + s * w, 0.05, 0.095, 0.03, h - 0.1, 0.02); b.ad('ico', '#d9a92c', x + w * 0.32, h * 0.5, 0.12, 0.05, 0.05, 0.05);
  }
  const PONYVA = ['#b3202c', '#2563a8', '#e0a526', '#3f7f4f'];
  function boltnyilas(b, x, w, o = {}) {
    ablak(b, x, 0.55, w, 0.72, { keret: o.keret, iv: o.iv }); b.d('#7a5230', x, 0.4, 0.3, w + 0.25, 0.09, 0.55);
    for (let i = 0; i < 3; i++) b.ad('ico', ['#c8452f', '#e2ab35', '#d9cfa8', '#5e8f3b'][(rnd() * 4) | 0], x - w / 3 + (i * w) / 3, 0.55, 0.33, 0.12, 0.1, 0.12);
    const c = PONYVA[(rnd() * 4) | 0]; for (let i = 0; i < 4; i++) b.ad('box', i % 2 ? '#f1ead9' : c, x - (w + 0.3) / 2 + ((w + 0.3) * (i + 0.5)) / 4, 1.62, 0.45, (w + 0.3) / 4, 0.05, 0.9, 0, 0.4);
  }
  function cegtabla(b, x, y) { b.d('#2c2a28', x, y, 0.35, 0.05, 0.05, 0.75); b.d('#7a5230', x, y - 0.55, 0.55, 0.07, 0.5, 0.42); b.ad('ico', '#e0a526', x + 0.05, y - 0.3, 0.55, 0.06, 0.14, 0.14); }
  function kemeny(b, x, y, z, h) { b.d('#8d8172', x, y, z, 0.46, h, 0.46); b.d('#8d8172', x, y + h, z, 0.6, 0.12, 0.6); b.d('#2c2a28', x, y + h + 0.12, z, 0.26, 0.1, 0.26); const o = V(x, y + h + 0.4, z); if (b.T) o.applyMatrix4(b.T); b.fust.push([o.x, o.y, o.z]); }
  function padlasablak(b, x, y, z, s, tet, fal) { b.hely(x, y, z, (s * Math.PI) / 2, q => { q.d(fal, 0, 0, 0, 0.75, 0.7, 1); q.fw = null; q.t(tet, 0, 0.68, 0.05, 0.98, 0.45, 1.25); q.hely(0, 0, 0.51, 0, w => ablak(w, 0, 0.16, 0.36, 0.4)); }); }
  function gerendak(b, W, L, y, h, x, z) {
    const f = ST.keret === '#4d3a2b' ? '#4d3a2b' : FA, n = Math.max(2, Math.round(W / 1.05));
    for (const s of [1, -1]) b.hely(x, y, z + (s * L) / 2, s > 0 ? 0 : Math.PI, q => { for (let i = 0; i <= n; i++) q.d(f, -W / 2 + (W * i) / n, 0, 0.02, 0.13, h, 0.09); for (const v of [0, h * 0.42, h - 0.12]) q.d(f, 0, v, 0.02, W, 0.12, 0.09); for (const j of [-1, 1]) q.ad('box', f, j * (W / 2 - W / n / 2), h * 0.22, 0.03, 0.1, h * 0.55, 0.07, 0, 0, j * 0.75); });
    for (const s of [1, -1]) b.hely(x + (s * W) / 2, y, z, (s * Math.PI) / 2, q => { for (let i = 0; i <= 3; i++) q.d(f, -L / 2 + (L * i) / 3, 0, 0.02, 0.13, h, 0.09); for (const v of [0, h * 0.42, h - 0.12]) q.d(f, 0, v, 0.02, L, 0.12, 0.09); for (const j of [-1, 1]) q.ad('box', f, j * (L / 2 - L / 6), h * 0.22, 0.03, 0.1, h * 0.6, 0.07, 0, 0, j * 0.7); });
  }

  // Polgárház a vidék építészete szerint; a homlokzat +z felé néz. Visszaadja a tető csúcsának magasságát.
  function haz(b, x, z, w, l, o = {}) {
    const tp = ST.tipus, fal = o.fal && !ST.fal ? o.fal : falSzin(), tet = ST.cserep && o.teto ? cserepSzin() : o.teto || tetoSzin(), zs = rnd() < 0.7 ? ST.zsalu[(rnd() * ST.zsalu.length) | 0] : null, bolt = o.bolt === undefined ? rnd() < 0.5 : o.bolt, egy = o.h2 === 0;
    const h1 = o.h1 || rr(1.95, 2.25), magas = tp === 'olasz' || tp === 'hanza' || tp === 'flamand'; let h2 = egy ? 0 : o.h2 || rr(1.65, 2); if (magas && !egy) h2 *= rr(1.35, 1.75);
    const fav = tp === 'fav' || tp === 'banya' || (tp === 'szasz' && rnd() < 0.3), ki = fav && !egy ? 0.2 : 0; let W = w, L = l, y = h1;
    const regiFw = b.fw; b.fw = null;
    b.d(KO2, x, 0, z, w + 0.14, 0.36, l + 0.14);
    const alja = o.fold || (tp === 'banya' ? KO : tp === 'fav' && rnd() < 0.4 ? KO : fal); b.d(alja, x, 0.3, z, w, h1 - 0.3, l);
    if (!egy) {
      W = w + ki * 2; L = l + ki * 2; b.d(fal, x, y, z, W, h2, L);
      if (fav) { b.d(FA, x, y - 0.13, z, W + 0.04, 0.16, L + 0.04); gerendak(b, W, L, y, h2, x, z); for (const j of [-0.4, 0, 0.4]) b.d(FA, x + j * W, y - 0.28, z + l / 2 + 0.08, 0.12, 0.18, 0.3); }
      else { b.d(ST.keret, x, y - 0.06, z, W + 0.12, 0.13, L + 0.12); if (tp === 'szasz' || tp === 'magyar') for (const i of [-1, 1]) for (let j = 0; j < 6; j++) b.d(ST.keret, x + i * (W / 2 - 0.1), 0.36 + ((h1 + h2 - 0.4) * j) / 6, z + L / 2, j % 2 ? 0.24 : 0.34, (h1 + h2 - 0.4) / 6 - 0.05, 0.07); }
      y += h2;
    }
    // földszint
    b.hely(x, 0.3, z + l / 2, 0, q => {
      const iv = tp === 'fav' || tp === 'banya' ? 0 : tp === 'hanza' || tp === 'flamand' ? 2 : 1;
      if (tp === 'olasz' && !egy && rnd() < 0.45) { q.d('#33261d', 0, 0, 0.02, w - 0.3, 1.45, 0.05); for (let i = 0; i <= 2; i++) q.ad('cyl', '#f0e4cc', -w / 2 + 0.16 + ((w - 0.32) * i) / 2, 0.7, 0.12, 0.12, 1.4, 0.12); q.d('#f0e4cc', 0, 1.42, 0.1, w, 0.16, 0.24); ajto(q, 0, 0.6, 1.2); }
      else if ((tp === 'szasz' || tp === 'magyar') && !bolt && w > 2.5) { ajto(q, w * 0.16, 1.15, 1.05, { iv: 1, szin: '#5b3d27' }); ablak(q, -w * 0.29, 0.55, 0.5, 0.65, { zsalu: null }); }
      else { ajto(q, w * 0.24, 0.72, 1.32, { iv }); if (bolt) boltnyilas(q, -w * 0.21, w * 0.34, { iv: tp === 'szasz' ? 0 : iv }); else ablak(q, -w * 0.22, 0.52, 0.55, 0.65, { zsalu: zs }); }
    });
    // emeleti ablakok
    if (!egy) {
      const sorok = h2 > 2.35 ? 2 : 1, n = Math.max(2, Math.round(W / (tp === 'flamand' ? 0.78 : 1.15))), aw = tp === 'flamand' ? 0.4 : 0.46;
      b.hely(x, h1, z + L / 2, 0, q => { for (let s = 0; s < sorok; s++) for (let i = 0; i < n; i++) ablak(q, -W / 2 + (W * (i + 0.5)) / n, h2 * (sorok > 1 ? 0.13 + s * 0.47 : 0.36), aw, sorok > 1 ? h2 * 0.23 : 0.68, { iv: tp === 'hanza' ? 2 : tp === 'olasz' && s === 0 ? 1 : 0, zsalu: (tp === 'olasz' || tp === 'szasz' || tp === 'magyar') && W / n > 1 ? zs : null, virag: rnd() < 0.22 && tp !== 'hanza' }); });
      for (const s of [1, -1]) b.hely(x + (s * W) / 2, h1, z, (s * Math.PI) / 2, q => { for (const j of [-0.25, 0.25]) if (rnd() < 0.75) ablak(q, j * L, h2 * 0.34, 0.42, 0.62); });
      b.hely(x, h1, z - L / 2, Math.PI, q => ablak(q, 0, h2 * 0.34, 0.46, 0.62));
      if (rnd() < 0.35 || bolt) b.hely(x + W * 0.42, h1 + 0.35, z + L / 2, 0, q => cegtabla(q, 0, 0.2));
      if ((tp === 'olasz' && rnd() < 0.3) || (tp === 'banya' && rnd() < 0.5)) b.hely(x, h1, z + L / 2, 0, q => { const c = tp === 'banya' ? '#6b4a2f' : '#f0e4cc'; q.d(c, 0, 0.02, 0.4, W * 0.8, 0.1, 0.75); q.d(tp === 'banya' ? '#6b4a2f' : '#2c2a28', 0, 0.62, 0.74, W * 0.8, 0.06, 0.06); for (let i = 0; i < 9; i++) q.d(tp === 'banya' ? '#7a5230' : '#2c2a28', -W * 0.38 + (W * 0.76 * i) / 8, 0.1, 0.74, 0.045, 0.54, 0.045); });
    }
    // tető
    let th = W * rr(0.74, 0.86) * ST.lejt, csucs;
    if (tp === 'olasz') {
      if (!egy && rnd() < 0.16) { for (let i = 0; i < 12; i++) { const a = i % 3, s = (i / 3) | 0, u = (a - 1) * 0.36; b.d(fal, x + (s < 2 ? u * W : (s === 2 ? 1 : -1) * (W / 2 - 0.12)), y, z + (s < 2 ? (s ? 1 : -1) * (L / 2 - 0.12) : u * L), 0.42, 0.5, 0.42); } b.d(fal, x - W * 0.2, y, z - L * 0.18, W * 0.52, 3.4, W * 0.52); b.d(ST.keret, x - W * 0.2, y + 3.3, z - L * 0.18, W * 0.62, 0.16, W * 0.62); b.ad('gula', tet, x - W * 0.2, y + 3.8, z - L * 0.18, W * 0.66, 0.7, W * 0.66); csucs = y + 4; }
      else { b.d('#a87f55', x, y - 0.02, z, W + 0.62, 0.09, L + 0.62); for (let i = 0; i < 7; i++) b.d('#7a5230', x - W / 2 + (W * i) / 6, y - 0.13, z, 0.09, 0.12, L + 0.56); b.ad('gula', tet, x, y + 0.07 + th / 2, z, W + 0.7, th, L + 0.7); csucs = y + th; kemeny(b, x + W * 0.24, y + th * 0.2, z - L * 0.2, th * 0.75 + 0.25); }
    } else if (tp === 'szasz') {
      b.ad('kontyfal', fal, x, y - 0.01, z, W, th * 0.94, L + 0.02); b.ad('konty', tet, x, y - 0.04, z, W + 0.55, th + 0.12, L + 0.55); b.d(tet, x, y + th + 0.03, z, 0.18, 0.13, (L + 0.55) * 0.6); csucs = y + th;
      b.hely(x, y, z + L / 2 + 0.01, 0, q => ablak(q, 0, th * 0.16, 0.36, 0.42, { iv: 1 })); if (!egy) for (const s of [1, -1]) if (rnd() < 0.5) padlasablak(b, x + s * W * 0.27, y + th * 0.18, z, s, tet, fal); kemeny(b, x + W * 0.2, y + th * 0.3, z - L * 0.22, th * 0.7 + 0.3);
    } else if (tp === 'magyar' && !egy && (o.kereszt || rnd() < 0.55)) {
      th = L * 0.5 * rr(0.9, 1.05); b.t(fal, x, y - 0.01, z, L, th * 0.97, W, Math.PI / 2); b.t(tet, x, y, z, L + 0.45, th, W + 0.3, Math.PI / 2); b.d(ST.keret, x, y - 0.12, z, W + 0.16, 0.14, L + 0.2); csucs = y + th; kemeny(b, x + W * 0.3, y + th * 0.4, z - L * 0.12, th * 0.62 + 0.3);
      b.hely(x - W * 0.18, y + th * 0.16, z + L * 0.27, 0, q => { q.d(fal, 0, 0, 0, 0.7, 0.62, 0.9); q.t(tet, 0, 0.6, 0.04, 0.92, 0.4, 1.1); q.hely(0, 0, 0.46, 0, e => ablak(e, 0, 0.14, 0.32, 0.34)); });
    } else {
      const lep = tp === 'flamand' || tp === 'hanza';
      b.t(fal, x, y - 0.01, z, W - 0.04, th * 0.96, L - 0.02); b.t(tet, x, y, z, W + (lep ? 0.12 : 0.45), th, L + (lep ? -0.1 : 0.55)); csucs = y + th;
      if (lep) {
        const N = tp === 'hanza' ? 5 : 6; for (const s of [1, -1]) { for (let i = 0; i < N; i++) { const ww = W + 0.1 - (W * i) / (N + 0.15); b.d(fal, x, y + (th * i) / N, z + s * (L / 2 - 0.02), ww, th / N + 0.2, 0.3); b.d(ST.keret, x, y + (th * (i + 1)) / N + 0.18, z + s * (L / 2 - 0.02), ww + 0.06, 0.07, 0.36); } b.d(fal, x, y + th + 0.1, z + s * (L / 2 - 0.02), 0.34, 0.42, 0.3); }
        b.hely(x, y, z + L / 2 + 0.13, 0, q => { if (tp === 'hanza') { for (let r_ = 0; r_ < 2; r_++) for (let i = r_; i < 3 - r_ * 1; i++) { const u = (i - 1) * W * 0.24 * (1 - r_ * 0.4); if (r_ && i !== 1) continue; ablak(q, u, th * (0.1 + r_ * 0.38), 0.32, 0.5, { iv: 2 }); } q.d('#4a2f1d', 0, th * 0.76, 0.25, 0.12, 0.12, 0.9); q.ad('cyl6', '#cdbb90', 0, th * 0.76 - 0.6, 0.6, 0.025, 1.2, 0.025); } else { for (const u of [-0.2, 0.2]) ablak(q, u * W, th * 0.1, 0.38, 0.55); ablak(q, 0, th * 0.5, 0.34, 0.42, { iv: 2 }); } });
      } else {
        b.hely(x, y, z + L / 2, 0, q => { ablak(q, 0, th * 0.2, 0.38, 0.45); if (fav) { const a = Math.atan2(th, W / 2); for (const s of [1, -1]) q.ad('box', FA, s * W * 0.24, th * 0.47, 0.03, Math.hypot(W / 2, th) * 0.94, 0.12, 0.08, 0, 0, -s * a); q.d(FA, 0, 0, 0.03, W, 0.12, 0.08); q.d(FA, 0, th * 0.55, 0.03, W * 0.42, 0.1, 0.08); } });
        if (!egy) for (const s of [1, -1]) if (rnd() < 0.45) padlasablak(b, x + s * W * 0.27, y + th * 0.2, z - L * 0.08, s, tet, fal);
      }
      kemeny(b, x + W * 0.2, y + th * 0.4, z - L * 0.24, th * 0.62 + 0.3);
    }
    if (rnd() < 0.2 && !egy) for (let i = 0; i < 9; i++) b.ad('ico', i % 2 ? '#5b8a3c' : '#4c7a34', x - w / 2 - 0.02, 0.4 + i * 0.27, z + l * 0.2 + Math.sin(i * 2.1) * 0.35, 0.12, 0.26, 0.3);
    b.fw = regiFw; return csucs;
  }
  function zaszlo(b, x, y, z, c1, c2) {
    b.ad('cyl6', '#4a3a2c', x, y + 1.1, z, 0.05, 2.2, 0.05); b.d(c1, x + 0.55, y + 1.5, z, 1, 0.35, 0.04); b.d(c2, x + 0.5, y + 1.15, z, 0.9, 0.35, 0.04);
  }
  function hordo(b, x, z, y = 0) { b.ad('cyl', '#7d5330', x, y + 0.35, z, 0.27, 0.7, 0.27); b.ad('cyl', '#3a3532', x, y + 0.5, z, 0.285, 0.06, 0.285); b.ad('cyl', '#3a3532', x, y + 0.2, z, 0.285, 0.06, 0.285); }
  function lada(b, x, z, s = 0.6, y = 0) { b.d('#96693c', x, y, z, s, s * 0.8, s, rr(-0.3, 0.3)); }
  function sator(b, x, z, c1, c2, ry = 0) {
    for (const [a, c] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) b.ad('cyl6', '#6b4a2f', x + a * Math.cos(ry) + c * Math.sin(ry), 0.85, z - a * Math.sin(ry) + c * Math.cos(ry), 0.05, 1.7, 0.05);
    b.d('#8a5f38', x, 0.55, z, 1.7, 0.16, 0.95, ry);
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; b.t(i % 2 ? c1 : c2, x + 0 + (a * Math.sin(ry + Math.PI / 2)), 1.68, z + (a * Math.cos(ry + Math.PI / 2)), 1.6, 0.6, 0.4, ry + Math.PI / 2); }
    for (let i = 0; i < 5; i++) b.ad('ico', ['#c8452f', '#e2ab35', '#5e8f3b', '#a4673a', '#d9cfa8'][(rnd() * 5) | 0], x + rr(-0.6, 0.6), 0.82, z + rr(-0.25, 0.25), 0.14, 0.12, 0.14);
  }

  const EP = {
    haz(b) { haz(b, -1.55, 0, 2.7, 4.2, { bolt: true }); haz(b, 1.55, 0.1, 2.6, 4, {}); hordo(b, 0.1, 2.75); },
    kut(b) {
      b.ad('cyl', '#cfc8b6', 0, 0.06, 0, 2.4, 0.12, 2.4); b.ad('cyl', KO, 0, 0.55, 0, 1.05, 0.95, 1.05); b.ad('cyl', '#3b7f98', 0, 1.0, 0, 0.8, 0.1, 0.8);
      for (const s of [-1, 1]) b.d(FA, s * 1.05, 0.1, 0, 0.18, 2.5, 0.18);
      b.ad('cyl6', '#7a5230', 0, 2.05, 0, 0.12, 2.1, 0.12, 0, 0, Math.PI / 2); b.t('#a84428', 0, 2.55, 0, 1.7, 0.75, 2.9, Math.PI / 2);
      b.ad('cyl', '#7d5330', 0.2, 1.4, 0, 0.18, 0.35, 0.18); b.ad('cyl6', '#cdbb90', 0.2, 1.8, 0, 0.02, 0.6, 0.02); hordo(b, 1.9, 1); lada(b, -1.9, 1.1);
    },
    templom(b) { EP['TPL_' + (gotikus ? { erdely: 'erdely', flandria: 'flandria', hanza: 'hanza', italia: 'italgot' }[stilNev] || 'gotika' : stilNev === 'italia' ? 'italia' : 'roman')](b); },
    // Román: vastag fal, zömök tömeg, félkörív, kis ablakok, félköríves szentély, ikertorony, bélletes kapu, ívsoros párkány
    TPL_roman(b) {
      const k = ST.tpl, p = ST.tegla ? '#e8dcc6' : '#cfc4ab', t = ST.zsindely ? ST.cserep[2] : ST.cserep ? ST.cserep[0] : '#a84428'; b.d(KO2, 0, 0, 0, 5.8, 0.4, 6.4); b.fw = k;
      b.d(k, 0, 0.3, -0.3, 2.7, 3.7, 4.4); b.t(t, 0, 4, -0.3, 3.2, 1.25, 4.7); b.d(k, 0, 0.3, -0.3, 4.9, 2, 4.3); for (const u of [-1, 1]) b.ad('box', t, u * 1.88, 2.62, -0.3, 1.3, 0.13, 4.5, 0, 0, -u * 0.42);
      b.ad('cyl', k, 0, 1.55, -2.5, 1.15, 2.7, 0.95); b.ad('kup', t, 0, 3.35, -2.5, 1.35, 1, 1.12);
      for (const u of [-1, 1]) { for (const z of [-1.7, -0.5, 0.7]) { b.hely(u * 2.46, 1.05, z, (u * Math.PI) / 2, q => ablak(q, 0, 0, 0.24, 0.42, { iv: 1, keret: p })); b.hely(u * 1.36, 3, z, (u * Math.PI) / 2, q => ablak(q, 0, 0, 0.24, 0.36, { iv: 1, keret: p })); } b.hely(u * 2.46, 2.1, -0.3, (u * Math.PI) / 2, q => { for (let i = 0; i < 9; i++) q.ad('cyl', p, -1.95 + i * 0.49, 0, 0, 0.17, 0.09, 0.17, 0, Math.PI / 2); }); }
      for (const u of [-1, 1]) { b.d(k, u * 1.62, 0.2, 2.05, 1.65, 6.4, 1.65); for (const y of [2.6, 4.6, 6.55]) b.d(p, u * 1.62, y, 2.05, 1.8, 0.13, 1.8); for (const v of [0, u]) b.hely(u * 1.62 + v * 0.83, 0, v ? 2.05 : 2.88, (v * Math.PI) / 2, q => { ablak(q, 0, 1.3, 0.22, 0.5, { iv: 1, keret: p }); ablak(q, 0, 3.3, 0.26, 0.55, { iv: 1, keret: p }); for (const w of [-0.3, 0.3]) ablak(q, w, 5.15, 0.36, 0.75, { iv: 1, keret: p }); }); b.ad('gula', t, u * 1.62, 7.4, 2.05, 1.95, 1.5, 1.95); b.d('#d9a92c', u * 1.62, 8.1, 2.05, 0.06, 0.6, 0.06); b.d('#d9a92c', u * 1.62, 8.4, 2.05, 0.32, 0.06, 0.06); }
      b.d(k, 0, 0.2, 2, 1.7, 4.4, 1.35); b.ad('teto', k, 0, 4.6, 2, 1.75, 0.6, 1.35); b.hely(0, 0.3, 2.68, 0, q => { for (let i = 0; i < 4; i++) { const w = 1.5 - i * 0.2, z = 0.2 - i * 0.05; q.ad('cyl', i % 2 ? '#a29c8d' : p, 0, 1.15, z, w / 2, 0.08, w / 2, 0, Math.PI / 2); q.d(i % 2 ? '#a29c8d' : p, 0, 0, z, w, 1.15, 0.08); } q.hely(0, 0, 0.17, 0, e => ajto(e, 0, 0.62, 1.1, { iv: 1, keret: p })); ablak(q, 0, 2.75, 0.32, 0.55, { iv: 1, keret: p }); });
    },
    // Gótika: magas, karcsú tömeg, csúcsív, nagy ablakok, támpillér és támív, rózsaablak, fiatornyok
    TPL_gotika(b) {
      const k = ST.tpl, p = '#cfc4ab', t = ST.zsindely ? ST.cserep[2] : '#8f3d2c', s_ = '#5d6f74'; b.d(KO2, 0, 0, 0, 6.2, 0.4, 6.4); b.fw = k;
      b.d(k, 0.35, 0.3, -0.7, 2.7, 6.1, 4.5); b.t(t, 0.35, 6.4, -0.7, 3.2, 3.1, 4.8); b.d(k, 0.35, 0.3, -0.7, 4.3, 2.5, 4.1); for (const u of [-1, 1]) b.ad('box', t, 0.35 + u * 1.78, 3.1, -0.7, 1.05, 0.12, 4.3, 0, 0, -u * 0.5);
      b.ad('cyl6', k, 0.35, 3, -2.9, 1.25, 5.4, 0.85); b.ad('kup', t, 0.35, 6.8, -2.9, 1.45, 2.2, 1.05);
      for (const u of [-1, 1]) for (const z of [-2.5, -1.3, -0.1, 1.1]) {
        b.d(p, 0.35 + u * 2.5, 0, z, 0.55, 4.3, 0.32); b.ad('gula', s_, 0.35 + u * 2.5, 4.85, z, 0.55, 1.1, 0.4); b.ad('box', p, 0.35 + u * 1.93, 4.75, z, 1.35, 0.2, 0.2, 0, 0, -u * 0.62); b.d(p, 0.35 + u * 1.42, 3, z, 0.16, 3.2, 0.24);
        if (z < 1) { b.hely(0.35 + u * 2.16, 0.95, z + 0.6, (u * Math.PI) / 2, q => ablak(q, 0, 0, 0.5, 1, { iv: 2, keret: p })); b.hely(0.35 + u * 1.36, 3.5, z + 0.6, (u * Math.PI) / 2, q => ablak(q, 0, 0, 0.62, 1.75, { iv: 2, keret: p })); }
      }
      b.d(k, 0.35, 0.3, 1.65, 2.9, 6.3, 0.35); b.ad('teto', k, 0.35, 6.6, 1.65, 2.95, 2.9, 0.35); b.hely(0.35, 0, 1.84, 0, q => { q.ad('cyl', p, 0.3, 5, 0, 0.8, 0.08, 0.8, 0, Math.PI / 2); q.ad('cyl', 'ablak', 0.3, 5, 0.04, 0.66, 0.06, 0.66, 0, Math.PI / 2); for (let i = 0; i < 6; i++) q.ad('box', p, 0.3, 5, 0.085, 0.05, 1.3, 0.03, 0, 0, (i * Math.PI) / 6); q.ad('cyl', p, 0.3, 5, 0.09, 0.18, 0.05, 0.18, 0, Math.PI / 2); q.ad('teto', p, 0.35, 2.35, 0.06, 1.6, 1.3, 0.16); q.hely(0.35, 0.35, 0.14, 0, e => ajto(e, 0, 0.95, 1.25, { iv: 2, keret: p })); });
      b.d(k, -1.75, 0.2, 1.75, 1.75, 8.6, 1.75); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.d(p, -1.75 + i * 0.86, 0, 1.75 + j * 0.86, 0.34, 8.9, 0.34); b.ad('gula', s_, -1.75 + i * 0.86, 9.6, 1.75 + j * 0.86, 0.42, 1.5, 0.42); } for (const y of [3.2, 6, 8.75]) b.d(p, -1.75, y, 1.75, 1.95, 0.13, 1.95);
      for (const v of [0, 1, 2, 3]) b.hely(-1.75 + Math.sin((v * Math.PI) / 2) * 0.88, 0, 1.75 + Math.cos((v * Math.PI) / 2) * 0.88, (v * Math.PI) / 2, q => { for (const w of [-0.33, 0.33]) ablak(q, w, 6.4, 0.4, 1.45, { iv: 2, keret: p }); if (v !== 1) ablak(q, 0, 3.7, 0.5, 1.3, { iv: 2, keret: p }); });
      b.ad('gula', s_, -1.75, 12, 1.75, 1.55, 6.2, 1.55); b.d('#d9a92c', -1.75, 14.9, 1.75, 0.07, 0.9, 0.07); b.d('#d9a92c', -1.75, 15.4, 1.75, 0.45, 0.07, 0.07);
    },
    // Itáliai gótika: hármas oromzat, rózsaablak, márványcsíkok; a harangtorony megmarad
    TPL_italgot(b) {
      const k = ST.tpl, k2 = '#4f6b5e', f = '#f7f1e2', t = '#c8693f'; b.d(KO2, 0, 0, 0, 6.2, 0.3, 6.2); b.fw = k; b.d(k, -0.7, 0.3, -0.5, 2.4, 5.6, 4.6); b.d(k, -0.7, 0.3, -0.5, 4.4, 3.3, 4.4); b.t(t, -0.7, 5.9, -0.5, 2.8, 1.1, 4.8); for (const u of [-1, 1]) { b.ad('box', t, -0.7 + u * 1.7, 3.95, -0.5, 1.2, 0.12, 4.6, 0, 0, -u * 0.45); b.hely(-0.7 + u * 2.21, 1, -0.5, (u * Math.PI) / 2, q => { for (const z of [-1.4, 0, 1.4]) ablak(q, z, 0, 0.42, 1.2, { iv: 2, keret: f }); }); }
      b.d(k, -0.7, 0.3, 2, 4.5, 3.6, 0.3); b.d(k, -0.7, 0.3, 2, 1.9, 5.9, 0.3); for (let i = 0; i < 11; i++) b.d(k2, -0.7, 0.65 + i * 0.5, 2.16, i < 7 ? 4.5 : 1.9, 0.13, 0.03); for (const [x, y, w, h] of [[-0.7, 6.2, 2, 1.7], [-2.25, 3.9, 1.4, 1.35], [0.85, 3.9, 1.4, 1.35]]) { b.ad('teto', f, x, y, 2, w, h, 0.34); b.ad('teto', '#2f5f8a', x, y + 0.12, 2.06, w * 0.7, h * 0.68, 0.26); b.ad('ico', '#d9a92c', x, y + h + 0.1, 2, 0.1, 0.18, 0.1); }
      for (const x of [-2.95, -1.6, 0.2, 1.55]) { const h = Math.abs(x + 0.7) < 1 ? 7 : 4.6; b.d(f, x, 0.2, 2.1, 0.26, h, 0.34); b.ad('gula', f, x, h + 0.75, 2.1, 0.36, 1.2, 0.4); }
      b.ad('cyl', f, -0.7, 4.75, 2.15, 0.78, 0.1, 0.78, 0, Math.PI / 2); b.ad('cyl', 'ablak', -0.7, 4.75, 2.19, 0.64, 0.08, 0.64, 0, Math.PI / 2); for (let i = 0; i < 6; i++) b.ad('box', f, -0.7, 4.75, 2.245, 0.05, 1.26, 0.03, 0, 0, (i * Math.PI) / 6); for (const x of [-2.25, -0.7, 0.85]) b.hely(x, 0.3, 2.18, 0, q => ajto(q, 0, x === -0.7 ? 1 : 0.65, x === -0.7 ? 1.55 : 1.25, { iv: 2, keret: f }));
      b.d(k, 2.3, 0.2, 0.9, 1.45, 10.4, 1.45); for (let i = 0; i < 18; i++) b.d(k2, 2.3, 0.6 + i * 0.55, 0.9, 1.49, 0.16, 1.49); for (const y of [4, 6.2, 8.5]) for (const v of [0, 1, 2, 3]) b.hely(2.3 + Math.sin((v * Math.PI) / 2) * 0.75, y, 0.9 + Math.cos((v * Math.PI) / 2) * 0.75, (v * Math.PI) / 2, q => ablak(q, 0, 0, y > 8 ? 0.7 : 0.42, 0.85, { iv: 1, keret: f })); b.d(f, 2.3, 10.6, 0.9, 1.75, 0.2, 1.75); b.ad('gula', t, 2.3, 11.9, 0.9, 1.6, 2.4, 1.6); b.d('#d9a92c', 2.3, 13, 0.9, 0.07, 0.8, 0.07); b.d('#d9a92c', 2.3, 13.4, 0.9, 0.4, 0.07, 0.07);
    },
    TPL_erdely(b) { // erődtemplom: védőfolyosós, négy fiatornyos harangtorony
      const k = ST.tpl, t = '#a8482c'; b.d(KO2, 0, 0, 0, 6, 0.3, 6.2); for (const [x, z, w, l] of [[0, -3, 6, 0.4], [-2.9, 0, 0.4, 6], [2.9, 0, 0.4, 6], [-1.9, 3, 2.2, 0.4], [1.9, 3, 2.2, 0.4]]) { b.d(KO, x, 0, z, w, 1.35, l); b.d(t, x, 1.35, z, w + 0.2, 0.14, l + 0.3); }
      b.fw = k; b.d(k, 0.7, 0.3, -0.5, 3, 3.9, 4.2); b.t(t, 0.7, 4.2, -0.5, 3.7, 2.8, 4.7); b.ad('cyl', k, 0.7, 1.9, -2.4, 1.15, 3.3, 0.8);
      for (const s of [-1, 1]) for (const z of [-1.7, -0.2, 1.1]) { b.d(KO2, 0.7 + s * 1.6, 0, z + 0.65, 0.4, 2.8, 0.35); b.hely(0.7 + s * 1.5, 1.4, z, (s * Math.PI) / 2, q => ablak(q, 0, 0, 0.38, 1.3, { iv: 2 })); }
      b.d(k, -1.5, 0.2, 1.4, 2, 7.2, 2); b.d('#5b3d27', -1.5, 7.2, 1.4, 2.7, 0.16, 2.7); b.d('#7a5230', -1.5, 7.3, 1.4, 2.5, 0.95, 2.5); for (let i = 0; i < 6; i++) for (const s of [1, -1]) { b.d('#4a2f1d', -2.6 + i * 0.44, 7.3, 1.4 + s * 1.26, 0.09, 0.95, 0.05); b.d('#4a2f1d', -1.5 + s * 1.26, 7.3, 0.3 + i * 0.44, 0.05, 0.95, 0.09); }
      b.ad('gula', t, -1.5, 10.4, 1.4, 2.9, 4.4, 2.9); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.d('#7a5230', -1.5 + i * 1.15, 8.2, 1.4 + j * 1.15, 0.5, 0.7, 0.5); b.ad('gula', t, -1.5 + i * 1.15, 9.6, 1.4 + j * 1.15, 0.65, 1.5, 0.65); } b.d('#d9a92c', -1.5, 12.5, 1.4, 0.08, 1, 0.08); b.d('#d9a92c', -1.5, 13, 1.4, 0.5, 0.08, 0.08);
      for (const y of [3, 5.3]) b.hely(-1.5, y, 2.4, 0, q => ablak(q, 0, 0, 0.35, 0.8, { iv: 2 })); b.hely(-1.5, 0.3, 2.4, 0, q => ajto(q, 0, 0.9, 1.3, { iv: 2 }));
    },
    TPL_italia(b) { // csíkos márványhomlokzat, kupola, különálló harangtorony
      const k = ST.tpl, k2 = '#5f7f6d', t = '#c8693f'; b.d(KO2, 0, 0, 0, 6.2, 0.3, 6.2); b.fw = k; b.d(k, -0.7, 0.3, -0.4, 2.6, 4.4, 4.8); b.d(k, -0.7, 0.3, -0.4, 4.4, 2.6, 4.6); b.t(t, -0.7, 4.7, -0.4, 3, 0.95, 5); for (const s of [-1, 1]) b.ad('box', t, -0.7 + s * 1.75, 3.2, -0.4, 1.15, 0.12, 4.8, 0, 0, -s * 0.42);
      b.d(k, -0.7, 0.3, 2.05, 2.7, 5, 0.25); b.d(k, -0.7, 0.3, 2.05, 4.5, 2.9, 0.25); b.ad('teto', k, -0.7, 5.3, 2.05, 2.9, 0.9, 0.25); for (let i = 0; i < 8; i++) b.d(k2, -0.7, 0.7 + i * 0.58, 2.18, i < 4 ? 4.5 : 2.7, 0.14, 0.04);
      b.ad('cyl', '#f7f1e2', -0.7, 4.1, 2.2, 0.62, 0.1, 0.62, 0, Math.PI / 2); b.ad('cyl', 'ablak', -0.7, 4.1, 2.25, 0.48, 0.08, 0.48, 0, Math.PI / 2); for (const x of [-2.2, -0.7, 0.8]) b.hely(x, 0.3, 2.2, 0, q => ajto(q, 0, x === -0.7 ? 0.95 : 0.6, x === -0.7 ? 1.6 : 1.2, { iv: 1, keret: '#f7f1e2' }));
      b.ad('cyl', k, -0.7, 5.3, -1.5, 1.35, 1.3, 1.35); b.ad('gomb', t, -0.7, 5.95, -1.5, 1.45, 1.35, 1.45); b.ad('cyl', k, -0.7, 7.5, -1.5, 0.25, 0.6, 0.25); b.ad('kup', t, -0.7, 8, -1.5, 0.35, 0.5, 0.35); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.d('ablak', -0.7 + Math.cos(a) * 1.33, 5, -1.5 + Math.sin(a) * 1.33, 0.22, 0.6, 0.22, -a); }
      b.d(k, 2.3, 0.2, 1, 1.45, 10, 1.45); for (let i = 0; i < 9; i++) b.d(k2, 2.3, 1 + i * 0.95, 1, 1.5, 0.12, 1.5); for (const y of [4.2, 6.4, 8.5]) for (const s of [0, 1, 2, 3]) b.hely(2.3 + Math.sin((s * Math.PI) / 2) * 0.74, y, 1 + Math.cos((s * Math.PI) / 2) * 0.74, (s * Math.PI) / 2, q => ablak(q, 0, 0, y > 8 ? 0.62 : 0.4, 0.8, { iv: 1, keret: '#f7f1e2' })); b.d('#f7f1e2', 2.3, 10.2, 1, 1.8, 0.2, 1.8); b.ad('gula', t, 2.3, 11, 1, 1.8, 1.3, 1.8); b.d('#d9a92c', 2.3, 11.6, 1, 0.07, 0.8, 0.07); b.d('#d9a92c', 2.3, 12.05, 1, 0.42, 0.07, 0.07);
    },
    TPL_flandria(b) { // magas téglatorony lapos koronával, palatetős hajó
      const k = ST.tpl, t = '#5d6470', f = '#efe6d2'; b.d(KO2, 0, 0, 0, 5.4, 0.35, 6.4); b.fw = k; b.d(k, 0.5, 0.3, -0.6, 3.2, 4.4, 4.8); b.t(t, 0.5, 4.7, -0.6, 3.8, 3.4, 5.2); b.d(k, 0.5, 0.3, -1, 5, 2.4, 3.4); for (const s of [-1, 1]) { b.ad('box', t, 0.5 + s * 2.1, 3, -1, 1.25, 0.12, 3.6, 0, 0, -s * 0.5); for (const z of [-2, -0.9, 0.2]) b.hely(0.5 + s * 2.51, 1, z, (s * Math.PI) / 2, q => ablak(q, 0, 0, 0.42, 0.95, { iv: 2 })); for (const z of [-2, -0.6, 0.8]) b.hely(0.5 + s * 1.61, 3.2, z, (s * Math.PI) / 2, q => ablak(q, 0, 0, 0.35, 0.75, { iv: 2 })); }
      b.d(k, -1.2, 0.2, 2, 2, 9.6, 2); for (const i of [-1, 1]) for (const j of [-1, 1]) { b.d(k, -1.2 + i * 1.02, 0, 2 + j * 1.02, 0.42, 9.2, 0.42); b.d(k, -1.2 + i * 0.9, 9.8, 2 + j * 0.9, 0.4, 1.1, 0.4); b.ad('gula', t, -1.2 + i * 0.9, 11.4, 2 + j * 0.9, 0.5, 1.1, 0.5); } for (const y of [3.4, 6.8, 9.7]) b.d(f, -1.2, y, 2, 2.35, 0.14, 2.35); for (const s of [0, 1, 2, 3]) b.hely(-1.2 + Math.sin((s * Math.PI) / 2), 7.2, 2 + Math.cos((s * Math.PI) / 2), (s * Math.PI) / 2, q => { for (const u of [-0.38, 0.38]) ablak(q, u, 0, 0.42, 1.6, { iv: 2 }); }); b.hely(-1.2, 4, 3, 0, q => ablak(q, 0, 0, 0.8, 1.7, { iv: 2 })); b.hely(-1.2, 0.3, 3, 0, q => ajto(q, 0, 1, 1.5, { iv: 2 })); for (const s of [-1, 1]) for (const z of [-2.55, -1.45, -0.35]) { b.d(k, 0.5 + s * 2.65, 0, z, 0.4, 3.5, 0.28); b.ad('box', f, 0.5 + s * 2.15, 3.95, z, 1.25, 0.16, 0.18, 0, 0, -s * 0.6); }
    },
    TPL_hanza(b) { // téglagótika: ikertorony magas rézsisakkal
      const k = ST.tpl, t = '#7f3a2a', z_ = '#5f9a86', f = '#f0e8d8'; b.d(KO2, 0, 0, 0, 5.6, 0.35, 6.4); b.fw = k; b.d(k, 0, 0.3, -0.8, 3.1, 5.2, 4.6); b.t(t, 0, 5.5, -0.8, 3.6, 3, 5); b.d(k, 0, 0.3, -0.8, 4.9, 2.7, 4.4); for (const s of [-1, 1]) { b.ad('box', t, s * 1.95, 3.35, -0.8, 1.2, 0.12, 4.6, 0, 0, -s * 0.52); for (const z of [-2.2, -1, 0.2]) { b.hely(s * 2.46, 0.9, z, (s * Math.PI) / 2, q => ablak(q, 0, 0, 0.42, 1.15, { iv: 2 })); b.hely(s * 1.56, 3.8, z, (s * Math.PI) / 2, q => ablak(q, 0, 0, 0.36, 0.95, { iv: 2 })); b.d(k, s * 2.55, 0, z + 0.6, 0.35, 3.6, 0.3); b.ad('box', f, s * 2.05, 4.1, z + 0.6, 1.2, 0.16, 0.18, 0, 0, -s * 0.62); } }
      for (const s of [-1, 1]) { b.d(k, s * 1.35, 0.2, 2, 1.75, 8, 1.8); for (const y of [2.7, 5, 7.9]) b.d(f, s * 1.35, y, 2, 1.85, 0.1, 1.9); for (const y of [3.1, 5.5]) b.hely(s * 1.35, y, 2.9, 0, q => { for (const u of [-0.36, 0.36]) ablak(q, u, 0, 0.36, 1.25, { iv: 2 }); }); b.hely(s * 1.35 + s * 0.88, 5.5, 2, (s * Math.PI) / 2, q => { for (const u of [-0.36, 0.36]) ablak(q, u, 0, 0.36, 1.25, { iv: 2 }); }); b.ad('gula', z_, s * 1.35, 11.1, 2, 1.9, 6.2, 1.95); b.ad('ico', '#d9a92c', s * 1.35, 14.3, 2, 0.13, 0.2, 0.13); }
      b.d(k, 0, 0.2, 2.1, 1.2, 5.6, 1.4); b.hely(0, 2.6, 2.81, 0, q => ablak(q, 0, 0, 0.7, 1.8, { iv: 2 })); b.hely(0, 0.3, 2.81, 0, q => ajto(q, 0, 0.8, 1.35, { iv: 2 }));
    },
    VH_italia(b) { // pártázatos palazzo karcsú toronnyal
      const f = ST.vh, k = '#f0e4cc'; b.d(KO2, 0, 0, 0, 5.8, 0.3, 4.6); b.d(f, 0, 0.3, -0.1, 5.4, 6.2, 4); for (const y of [2.5, 4.5]) b.d(k, 0, y, -0.1, 5.55, 0.12, 4.15); b.d(f, 0, 6.4, -0.1, 6, 0.55, 4.6); const pa = (x, z) => { b.d(f, x - 0.13, 6.95, z, 0.15, 0.62, 0.35); b.d(f, x + 0.13, 6.95, z, 0.15, 0.62, 0.35); b.d(f, x, 6.95, z, 0.4, 0.38, 0.35); }; for (let i = 0; i < 7; i++) { pa(-2.7 + i * 0.9, 2.05); pa(-2.7 + i * 0.9, -2.25); } for (let i = 1; i < 5; i++) for (const s of [-1, 1]) b.d(f, s * 2.85, 6.95, -2.25 + i * 0.86, 0.35, 0.55, 0.4);
      b.hely(0, 0.3, 1.9, 0, q => { for (const x of [-1.9, 1.9]) ablak(q, x, 0.6, 0.5, 0.7, { iv: 1 }); ajto(q, 0, 1.15, 1.5, { iv: 1, keret: k }); for (const y of [2.5, 4.5]) for (let i = 0; i < 4; i++) ablak(q, -1.95 + i * 1.3, y, 0.62, 0.95, { iv: 1 }); }); for (const s of [-1, 1]) b.hely(s * 2.7, 0.3, -0.1, (s * Math.PI) / 2, q => { for (const y of [2.5, 4.5]) for (const u of [-1, 1]) ablak(q, u, y, 0.5, 0.9, { iv: 1 }); });
      b.d(f, 0.9, 6.5, 0.9, 1.35, 5.2, 1.35); b.d(f, 0.9, 11.5, 0.9, 1.9, 0.9, 1.9); for (const i of [-1, 0, 1]) for (const s of [-1, 1]) { b.d(f, 0.9 + i * 0.75, 12.4, 0.9 + s * 0.8, 0.36, 0.45, 0.28); if (i) b.d(f, 0.9 + i * 0.8, 12.4, 0.9, 0.28, 0.45, 0.36); } b.ad('gula', '#c8693f', 0.9, 13, 0.9, 1.1, 1, 1.1); b.ad('cyl', '#f6f0df', 0.9, 9.8, 1.6, 0.48, 0.08, 0.48, 0, Math.PI / 2); b.d('#2b2b2b', 0.9, 9.8, 1.66, 0.06, 0.36, 0.03); zaszlo(b, -2.4, 7, 2, '#b3202c', '#f1ead9');
    },
    VH_flandria(b) { // harangtornyos, csipkés városháza
      const f = ST.vh, t = '#5d6470', k = '#efe6d2'; b.d(KO2, 0, 0, 0, 6, 0.4, 4.4); b.fw = f; b.d(f, 0, 0.3, -0.2, 5.6, 5, 3.8); b.t(t, 0, 5.3, -0.2, 4.2, 3, 5.7, Math.PI / 2); b.d(k, 0, 2.6, -0.2, 5.75, 0.13, 3.95); b.d(k, 0, 5.2, -0.2, 5.8, 0.2, 4);
      b.hely(0, 0.3, 1.7, 0, q => { for (const y of [0.5, 2.6]) for (let i = 0; i < 6; i++) if (!(i === 2 || i === 3) || y > 1) ablak(q, -2.35 + i * 0.94, y, 0.5, 1.25, { iv: 2 }); for (let i = 0; i < 8; i++) { q.d(k, -2.7 + i * 0.77, 5, 0.05, 0.16, 0.55, 0.2); q.ad('gula', k, -2.7 + i * 0.77, 5.75, 0.05, 0.2, 0.45, 0.24); } }); for (const s of [-1, 1]) { b.ad('cyl', f, s * 2.8, 3.6, 1.7, 0.42, 6.2, 0.42); b.ad('kup', t, s * 2.8, 7.8, 1.7, 0.6, 2.2, 0.6); }
      b.d(f, 0, 0.3, 1.15, 1.9, 9, 1.9); for (const y of [5.2, 7.3, 9.2]) b.d(k, 0, y, 1.15, 2.05, 0.12, 2.05); for (const s of [0, 1, 3]) b.hely(Math.sin((s * Math.PI) / 2) * 0.95, 7.5, 1.15 + Math.cos((s * Math.PI) / 2) * 0.95, (s * Math.PI) / 2, q => { for (const u of [-0.4, 0.4]) ablak(q, u, 0, 0.42, 1.1, { iv: 2 }); }); for (const i of [-1, 1]) for (const j of [-1, 1]) b.ad('gula', t, i * 0.85, 10.1, 1.15 + j * 0.85, 0.42, 1.5, 0.42); b.d(f, 0, 9.3, 1.15, 1.2, 1.4, 1.2); b.ad('gula', t, 0, 12, 1.15, 1.4, 2.8, 1.4); b.ad('ico', '#d9a92c', 0, 13.5, 1.15, 0.16, 0.24, 0.16); b.ad('cyl', '#f6f0df', 0, 6.3, 2.14, 0.55, 0.08, 0.55, 0, Math.PI / 2); b.d('#2b2b2b', 0, 6.3, 2.2, 0.07, 0.4, 0.03); b.hely(0, 0.3, 2.1, 0, q => ajto(q, 0, 0.95, 1.5, { iv: 2 })); zaszlo(b, -1.9, 7.5, 0, '#e0a526', '#2b2b2b');
    },
    VH_hanza(b) { // áttört téglahomlokzat, árkádsor
      const f = ST.vh, t = '#7f3a2a', k = '#f0e8d8'; b.d(KO2, 0, 0, 0, 6, 0.4, 4.6); b.fw = f; b.d(f, 0, 0.3, -0.3, 5.7, 5, 3.6); b.t(t, 0, 5.3, -0.3, 4, 2.6, 5.7, Math.PI / 2); b.d(f, 0, 0.3, 1.75, 5.8, 7.4, 0.35); b.d('#2c211c', 0, 0.35, 1.95, 5.3, 1.6, 0.04); for (let i = 0; i < 6; i++) b.d(f, -2.65 + i * 1.06, 0.3, 2.1, 0.32, 1.8, 0.4); b.d(k, 0, 2.05, 2, 5.95, 0.14, 0.62); b.d(k, 0, 4.6, 1.95, 5.9, 0.1, 0.25);
      b.hely(0, 2.4, 1.94, 0, q => { for (let i = 0; i < 5; i++) ablak(q, -2.12 + i * 1.06, 0.15, 0.56, 1.35, { iv: 2 }); for (const x of [-1.9, 0, 1.9]) { q.ad('cyl', k, x, 3.55, 0, 0.72, 0.08, 0.72, 0, Math.PI / 2); q.ad('cyl', '#7fb0d8', x, 3.55, 0.03, 0.58, 0.07, 0.58, 0, Math.PI / 2); } }); for (const x of [-1.9, 0, 1.9]) { b.ad('teto', f, x, 7.7, 1.75, 1.75, 1.25, 0.35); } for (const x of [-2.85, -0.95, 0.95, 2.85]) { b.ad('cyl6', f, x, 5.4, 1.8, 0.24, 9, 0.24); b.ad('kup', '#5f9a86', x, 10.8, 1.8, 0.36, 1.9, 0.36); } zaszlo(b, -2.2, 6.8, -0.6, '#f1ead9', '#b3202c'); zaszlo(b, 1.6, 6.8, -0.6, '#f1ead9', '#b3202c');
    },
    VH_erdely(b) { // óratorony négy fiatoronnyal, színes cseréppel
      const f = ST.vh, t = '#a8482c', k = '#f4eedd'; b.d(KO2, 0, 0, 0, 5.8, 0.4, 4.6); b.d(f, 0.9, 0.3, -0.1, 3.9, 4.6, 3.9); b.hely(0.9, 4.9, -0.1, Math.PI / 2, q => { q.ad('kontyfal', f, 0, 0, 0, 3.9, 2.5, 3.92); q.ad('konty', t, 0, -0.04, 0, 4.5, 2.7, 4.4); }); b.d(k, 0.9, 2.55, -0.1, 4.05, 0.14, 4.05); b.hely(0.9, 0.3, 1.85, 0, q => { for (let i = 0; i < 3; i++) { ablak(q, -1.2 + i * 1.25, 0.55, 0.66, 0.85, { iv: 1 }); ablak(q, -1.2 + i * 1.25, 2.75, 0.55, 0.95, { zsalu: '#4a6b46' }); } });
      b.d(f, -1.7, 0.3, 0.8, 2.1, 7.4, 2.1); for (const y of [2.55, 5.2, 7.6]) b.d(k, -1.7, y, 0.8, 2.25, 0.14, 2.25); b.hely(-1.7, 0.3, 1.85, 0, q => { ajto(q, 0, 1.05, 1.35, { iv: 1 }); ablak(q, 0, 3, 0.5, 1, { iv: 1 }); }); b.ad('cyl', '#f6f0df', -1.7, 6.4, 1.88, 0.68, 0.08, 0.68, 0, Math.PI / 2); b.d('#2b2b2b', -1.7, 6.4, 1.94, 0.07, 0.5, 0.03); b.d('#2b2b2b', -1.52, 6.38, 1.94, 0.36, 0.07, 0.03);
      b.d('#7a5230', -1.7, 7.7, 0.8, 2.3, 0.75, 2.3); const sz = [t, '#4f6d6a', '#c8a13a', '#4f6d6a']; for (let i = 0; i < 4; i++) { const w = 2.5 - i * 0.62; b.ad('gula', sz[i], -1.7, 9.6 + i * 0.78, 0.8, w, 2.3 - i * 0.2, w); } for (const i of [-1, 1]) for (const j of [-1, 1]) { b.d('#7a5230', -1.7 + i * 1, 8.4, 0.8 + j * 1, 0.42, 0.5, 0.42); b.ad('gula', t, -1.7 + i * 1, 9.5, 0.8 + j * 1, 0.56, 1.4, 0.56); } b.ad('ico', '#d9a92c', -1.7, 13.1, 0.8, 0.15, 0.22, 0.15); zaszlo(b, 2, 6.4, 0, '#2563a8', '#b3202c');
    },
    malom(b) {
      haz(b, 0.2, -0.2, 3.6, 3.8, { fold: KO, h2: 1.7, bolt: false }); b.d(KO2, 0.2, -1.4, 2.2, 4.4, 1.6, 0.4); hordo(b, -2.3, -1.6); lada(b, 2.4, -1.5); b.d('#e6dcc0', 2.4, 0.5, -1.5, 0.45, 0.35, 0.35);
      b.kerek = [0.2, 0.2, 2.75];
    },
    piac(b) {
      const c = [['#b3202c', '#f1ead9'], ['#2563a8', '#f1ead9'], ['#e0a526', '#f1ead9'], ['#3f7f4f', '#f1ead9']];
      [[-3.3, -2.4, 0], [0, -3, 0], [3.3, -2.4, 0], [-3.6, 2.2, 0], [3.5, 2.2, 0], [0.2, 3.1, 0]].forEach(([x, z, r], i) => sator(b, x, z, ...c[i % 4], r));
      b.ad('cyl', KO, 0, 0.15, 0, 1.3, 0.3, 1.3); b.ad('cyl', KO2, 0, 0.4, 0, 0.9, 0.3, 0.9); b.ad('cyl6', '#d8d0bd', 0, 2, 0, 0.17, 3.2, 0.17); b.ad('ico', '#d9a92c', 0, 3.75, 0, 0.26, 0.26, 0.26);
      hordo(b, -1.7, -1.4); hordo(b, -2.2, -1.1); lada(b, 1.9, 1.2); lada(b, 2.3, 0.7, 0.5);
    },
    varoshaza(b) {
      const sp = EP['VH_' + stilNev]; if (sp) return sp(b);
      const f = ST.vh; b.fw = f;
      b.d(KO2, 0, 0, 0, 6, 0.4, 4.6); for (let i = 0; i < 5; i++) b.d(KO, -2.5 + i * 1.25, 0.3, 1.95, 0.4, 2.1, 0.4);
      b.d(f, 0, 0.3, -0.4, 5.6, 2.2, 3.4); b.d('#3b322c', 0, 0.35, 1.32, 5.2, 1.9, 0.06); b.d(KO, 0, 2.4, 0, 5.8, 0.25, 4.4); b.d(f, 0, 2.6, 0, 5.6, 2.2, 4.2);
      for (let i = 0; i < 5; i++) { b.hely(-2.2 + i * 1.1, 3, 2.1, 0, q => ablak(q, 0, 0, 0.55, 1.1, { iv: 1, keret: KO })); }
      b.t(ST.zsindely ? ST.cserep[2] : '#a84428', 0, 4.8, 0, 4.9, 2.7, 6.1, Math.PI / 2);
      b.d(f, 0, 4.6, 1.2, 1.7, 4.4, 1.7); b.d(KO, 0, 9, 1.2, 1.95, 0.25, 1.95); b.ad('gula', '#4f6d6a', 0, 10.7, 1.2, 2.1, 3.1, 2.1); b.ad('ico', '#d9a92c', 0, 12.4, 1.2, 0.2, 0.2, 0.2);
      b.ad('cyl', '#f6f0df', 0, 7.7, 2.08, 0.55, 0.08, 0.55, 0, Math.PI / 2); b.d('#2b2b2b', 0, 7.7, 2.14, 0.07, 0.4, 0.04); zaszlo(b, -2.7, 5, 2, '#b3202c', '#f1ead9'); zaszlo(b, 2.1, 5, 2, '#2563a8', '#e0a526');
    },
    fogado(b) { haz(b, -0.6, 0, 3.6, 4.3, { bolt: false, h2: 2.2 }); b.d(FA, 1.9, 0, -0.8, 1.6, 0.1, 2.6); for (const z of [-2, 0.4]) b.d(FA, 2.6, 0, z, 0.15, 1.8, 0.15); b.ad('box', '#b3934e', 1.95, 2, -0.8, 1.9, 0.14, 2.9, 0, 0, -0.22); b.d('#c9a95a', 1.8, 0.1, -1.4, 0.9, 0.5, 0.9); b.d(FA, 0.9, 2.6, 2.7, 0.08, 0.08, 1); b.d('#e0a526', 0.9, 1.85, 3, 0.06, 0.65, 0.65); hordo(b, -2.6, 2.3); hordo(b, -2.2, 2.7); },
    lerakat(b) { const lf = falSzin(); b.fw = lf; b.d(KO, 0, 0, 0, 5, 3, 4.6); b.d(FA, 0, 2.95, 0, 5.2, 0.2, 4.8); b.d(lf, 0, 3.1, 0, 5, 1.6, 4.6); b.t(cserepSzin(), 0, 4.7, 0, 5.6, 3.3, 5.1); b.t(lf, 0, 4.68, 0, 4.9, 2.9, 4.75); b.d('#4a2f1d', 0, 0.1, 2.32, 1.9, 2.3, 0.1); b.d('#4a2f1d', 0, 3.3, 2.34, 1.1, 1.2, 0.1); b.d(FA, 0, 6.3, 2.8, 0.18, 0.18, 1.3); b.ad('cyl6', '#cdbb90', 0, 5.3, 3.3, 0.03, 1.9, 0.03); lada(b, 0, 3.3, 0.6, 3.9); for (const s of [-1.7, 1.7]) b.d('ablak', s, 1.5, 2.33, 0.5, 0.7, 0.06); lada(b, 1.8, 2.8, 0.7); lada(b, 2.4, 2.7, 0.6); lada(b, 2, 2.8, 0.5, 0.56); hordo(b, -1.7, 2.8); hordo(b, -2.3, 2.7); },
    pek(b) { haz(b, -0.7, 0, 3.4, 4.1, { bolt: true, h2: 1.8 }); b.ad('ico', '#c99a72', 1.9, 0.7, 0.2, 1.15, 1.1, 1.2); b.d('#2c211c', 1.9, 0.4, 1.35, 0.6, 0.5, 0.1); b.d('#8d8172', 1.9, 1.3, -0.5, 0.5, 1.7, 0.5); b.fust.push([1.9, 3.2, -0.5]); b.d(FA, -2, 1.9, 2.8, 0.06, 0.06, 0.8); b.ad('gyuru', '#c08a3e', -2, 1.55, 3, 0.28, 0.28, 0.6); },
    kovacs(b) { haz(b, -1, -0.2, 3, 4, { fold: KO, h2: 0, h1: 2.4, bolt: false }); b.ad('box', '#7c6d5a', 1.7, 2.3, 0, 2.7, 0.15, 3.8, 0, 0, -0.16); for (const z of [-1.7, 1.7]) b.d(FA, 2.8, 0, z, 0.2, 2.1, 0.2); b.d('#6d665c', 1.4, 0, -1.2, 1.2, 0.9, 1); b.d('#ff8a2a', 1.4, 0.9, -1.2, 0.8, 0.12, 0.6); b.d('#6d665c', 1.4, 1.6, -1.4, 0.8, 2.4, 0.6); b.fust.push([1.4, 4.1, -1.4], [1.4, 4.1, -1.4]); b.d('#7a5230', 1.9, 0, 0.6, 0.5, 0.5, 0.5); b.d('#3d4248', 1.9, 0.5, 0.6, 0.85, 0.25, 0.3); hordo(b, 2.6, 2.4); },
    takacs(b) { haz(b, -0.8, 0, 3.4, 4.2, { h2: 2, bolt: false }); const c = ['#b3202c', '#2563a8', '#e0a526']; for (let i = 0; i < 3; i++) { const z = -1.4 + i * 1.4; for (const x of [1.4, 2.9]) b.d(FA, x, 0, z, 0.1, 1.9, 0.1); b.d(FA, 2.15, 1.82, z, 1.6, 0.08, 0.08); b.d(c[i], 2.15, 0.6, z, 1.3, 1.25, 0.05); } },
    timar(b) { haz(b, -0.9, 0, 3, 3.6, { h2: 1.5, bolt: false }); for (const [x, z] of [[1.4, -1.2], [2.5, -1.2], [1.4, 0.1], [2.5, 0.1]]) { b.ad('cyl', '#7a5230', x, 0.4, z, 0.5, 0.8, 0.5); b.ad('cyl', '#5e4322', x, 0.79, z, 0.43, 0.06, 0.43); } for (const x of [1.1, 2.9]) b.d(FA, x, 0, 1.7, 0.1, 1.7, 0.1); b.d(FA, 2, 1.62, 1.7, 2, 0.08, 0.08); for (const x of [1.5, 2.1, 2.6]) b.d('#a87445', x, 0.6, 1.7, 0.45, 1, 0.05); },
    cehhaz(b) { haz(b, 0, 0, 4.6, 4.4, { h1: 2.4, h2: 2.3, fal: '#e3b98f', teto: '#a84428', bolt: false }); [['#b3202c', -1.4], ['#2563a8', 0], ['#3f7f4f', 1.4]].forEach(([c, x]) => { b.d(c, x, 2.6, 2.62, 0.75, 1.5, 0.05); b.ad('gula', c, x, 2.45, 2.62, 0.75, 0.35, 0.05, 0, Math.PI); b.ad('ico', '#e8c24a', x, 3.5, 2.67, 0.18, 0.18, 0.05); }); zaszlo(b, 0, 7.6, 1, '#e0a526', '#b3202c'); },
    magtar(b) { for (const [x, z] of [[-1.8, -1.5], [1.8, -1.5], [-1.8, 1.5], [1.8, 1.5]]) b.ad('cyl', KO, x, 0.4, z, 0.35, 0.8, 0.35); b.d('#8b6239', 0, 0.8, 0, 4.6, 2.8, 4); for (let i = 0; i < 8; i++) b.d(FA, -2.2 + i * 0.63, 0.8, 2.02, 0.08, 2.8, 0.06); b.t('#b3934e', 0, 3.6, 0, 5.4, 2.8, 4.7); b.d('#3c2817', 0, 0.9, 2.06, 1.2, 1.7, 0.08); b.ad('box', FA, 0, 0.5, 2.8, 1.1, 0.1, 1.8, 0, 0.5); for (const x of [1.6, 2.2]) b.d('#e6dcc0', x, 0, 2.7, 0.5, 0.45, 0.4); },
    iskola(b) { haz(b, 0, 0, 4.2, 4.2, { h1: 2.3, h2: 2, fal: '#f1ead9', teto: '#9c4a33', bolt: false }); b.d('#efe3cc', 0, 7.3, 0.9, 0.8, 1.1, 0.8); b.ad('gula', '#5d6f74', 0, 8.9, 0.9, 1.1, 1.1, 1.1); b.ad('ico', '#d9a92c', 0, 7.95, 1.35, 0.17, 0.2, 0.05); for (const x of [-1.3, -0.4]) b.d('#7a5230', x, 0, 2.9, 0.7, 0.4, 0.35); },
    kolostor(b) { const k = '#ddd3bd'; b.d(k, -1.4, 0, 0, 2.4, 3.6, 5.6); b.t('#8c4a38', -1.4, 3.6, 0, 2.9, 2.1, 6); b.d(k, -1.4, 5, 1.6, 0.8, 1.6, 0.8); b.ad('gula', '#5d6f74', -1.4, 7.5, 1.6, 1.1, 1.9, 1.1); for (const z of [-1.8, 0, 1.8]) b.d('ablak', -0.18, 1.2, z, 0.06, 1.5, 0.4); b.d('ablak', -1.4, 1.4, 2.82, 0.5, 1.6, 0.06); for (const z of [-2.5, 2.5]) { b.d(k, 1.4, 0, z, 3.4, 1.9, 0.7); b.t('#a84428', 1.4, 1.9, z, 1.1, 0.6, 3.5, Math.PI / 2); } b.d(k, 2.8, 0, 0, 0.7, 1.9, 5); b.t('#a84428', 2.8, 1.9, 0, 1.1, 0.6, 5.2); b.d('#6f9a4a', 1.1, 0.02, 0, 2.6, 0.08, 4.2); b.ad('cyl', KO, 1.1, 0.35, 0, 0.45, 0.6, 0.45); for (const [x, z] of [[0.3, -1.3], [1.9, 1.3], [0.3, 1.3], [1.9, -1.3]]) b.ad('ico', '#4c7f3a', x, 0.45, z, 0.4, 0.45, 0.4); },
    soraktar(b) { b.d(KO, 0, 0, 0, 4.8, 2.2, 4); b.d('#8b6239', 0, 2.2, 0, 5, 1.7, 4.2); for (let i = 0; i < 9; i++) b.d(FA, -2.3 + i * 0.575, 2.2, 2.12, 0.08, 1.7, 0.06); b.t(cserepSzin(), 0, 3.9, 0, 5.6, 3, 4.8); b.t('#8b6239', 0, 3.88, 0, 4.9, 2.6, 4.3); b.d('#4a2f1d', 0, 0.1, 2.02, 1.8, 1.9, 0.1); for (const [x, z, y] of [[-1.9, 2.7, 0], [-1.3, 2.8, 0], [-1.6, 2.7, 0.55], [2, 2.7, 0], [2.6, 2.6, 0], [2.3, 2.7, 0.55], [2.2, 2.0, 0]]) b.d('#f4f6f8', x, y, z, 0.55, 0.52, 0.5, rr(-0.25, 0.25)); hordo(b, 1.1, 2.7); b.ad('cyl', '#e0b04a', -2.6, 0.25, 1.9, 0.3, 0.5, 0.3); },
    borhaz(b) { haz(b, -1.2, 0, 2.8, 3.8, { h2: 0, h1: 2.5, bolt: false }); b.ad('ico', '#6f9440', 1.7, 0.2, -0.5, 1.7, 2, 2.4); b.d(KO, 1.7, 0, 1.45, 2, 1.9, 0.5); b.d('#3c2817', 1.7, 0, 1.72, 1, 1.45, 0.06); b.ad('cyl', KO, 1.7, 1.45, 1.55, 0.5, 0.35, 0.5, 0, Math.PI / 2); for (const [x, z] of [[0.3, 2.5], [0.9, 2.7], [2.8, 2.2], [2.9, 2.8]]) hordo(b, x, z); hordo(b, 0.6, 2.6, 0.7); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { b.ad('cyl6', '#7a5230', -2.4 + i * 0.75, 0.6, 2.5 + k * 0.6, 0.04, 1.2, 0.04); b.ad('ico', '#5f8b34', -2.4 + i * 0.75, 0.85, 2.5 + k * 0.6, 0.32, 0.4, 0.25); } },
    penzvero(b) { b.d(KO2, 0, 0, 0, 5.2, 0.5, 4.4); b.d('#cfc7b2', 0, 0.4, 0, 5, 4.2, 4.2); for (const [x, z] of [[-2.4, -2], [2.4, -2], [-2.4, 2], [2.4, 2]]) b.ad('cyl', KO, x, 2.6, z, 0.65, 5.2, 0.65); for (const [x, z] of [[-2.4, -2], [2.4, -2], [-2.4, 2], [2.4, 2]]) b.ad('kup', '#6f6a66', x, 5.9, z, 0.85, 1.4, 0.85); b.t('#6f6a66', 0, 4.6, 0, 4.4, 2.6, 5.2, Math.PI / 2); for (const x of [-1.3, 1.3]) for (const y of [1.3, 3]) { b.d('ablak', x, y, 2.12, 0.5, 0.6, 0.06); b.d('#2b2b2b', x, y, 2.17, 0.07, 0.6, 0.03); } b.d('#3c2817', 0, 0.5, 2.12, 1.1, 1.8, 0.08); b.ad('cyl', '#e8b82e', 0, 3.5, 2.17, 0.62, 0.1, 0.62, 0, Math.PI / 2); b.ad('cyl', '#b98a18', 0, 3.5, 2.23, 0.42, 0.06, 0.42, 0, Math.PI / 2); b.d('#8d8172', 1.3, 5, -0.9, 0.7, 2.7, 0.7); b.fust.push([1.3, 8, -0.9], [1.3, 8, -0.9]); },
    bankhaz(b) { const f = '#e6b483'; b.d(KO2, 0, 0, 0, 5.2, 0.3, 4.4); b.d(f, 0, 0.3, -0.6, 5, 2.3, 3); b.d('#3b2c22', 0, 0.3, 0.93, 4.6, 2, 0.05); for (let i = 0; i < 5; i++) b.ad('cyl', '#f3ead8', -2.2 + i * 1.1, 1.35, 1.8, 0.17, 2.1, 0.17); b.d('#f3ead8', 0, 2.4, 0.3, 5.2, 0.35, 3.9); b.d(f, 0, 2.7, 0, 5, 3.4, 4.1); for (const y of [3.3, 4.8]) for (let i = 0; i < 4; i++) { b.d('#f3ead8', -1.8 + i * 1.2, y - 0.08, 2.05, 0.75, 1, 0.06); b.d('ablak', -1.8 + i * 1.2, y, 2.1, 0.5, 0.82, 0.06); } b.d('#f3ead8', 0, 6.05, 0, 5.4, 0.25, 4.5); b.ad('gula', '#c8693f', 0, 6.95, 0, 5.4, 1.4, 4.5); b.d('#2f6a40', 0.2, 0.75, 1.3, 1.6, 0.1, 0.7); b.d('#7a5230', 0.2, 0.3, 1.3, 1.4, 0.45, 0.55); for (const x of [-0.2, 0.2, 0.6]) b.ad('cyl', '#e8b82e', x, 0.9, 1.3, 0.12, 0.1, 0.12); b.d('#b3202c', -2.2, 3.4, 2.12, 0.05, 1.6, 0.05); },
    posztocsarnok(b) { const f = '#c9a17c'; b.d(KO2, 0, 0, 0, 6, 0.35, 4.2); b.d(f, 0, 0.3, 0, 5.8, 3.8, 3.8); b.t('#5d6470', 0, 4.1, 0, 4.4, 2.7, 6.1, Math.PI / 2); for (let i = 0; i < 6; i++) { b.d('#e8dfcc', -2.4 + i * 0.96, 2.35, 1.92, 0.62, 1.25, 0.06); b.d('ablak', -2.4 + i * 0.96, 2.45, 1.96, 0.42, 1.05, 0.06); if (i !== 2 && i !== 3) b.d('#3b2c22', -2.4 + i * 0.96, 0.4, 1.92, 0.6, 1.4, 0.05); } b.d(f, 0, 0.3, 0.9, 1.9, 8.2, 2.2); b.d('#e8dfcc', 0, 8.4, 0.9, 2.15, 0.25, 2.45); for (const x of [-0.95, 0.95]) for (const z of [-0.2, 2]) b.ad('gula', '#5d6470', x, 9.2, z, 0.4, 1.4, 0.4); b.ad('gula', '#5d6470', 0, 10.2, 0.9, 1.6, 3.2, 1.7); b.d('ablak', 0, 6.4, 2.02, 0.7, 1.4, 0.06); b.d('#3c2817', 0, 0.35, 2.02, 1, 1.7, 0.06); ['#2563a8', '#b3202c', '#3f7f4f', '#7a3f73'].forEach((c, i) => { const x = [-2.5, -1.5, 1.5, 2.5][i]; b.d(FA, x, 1.75, 2.7, 0.85, 0.07, 0.07); for (const s of [-0.4, 0.4]) b.d(FA, x + s, 0, 2.7, 0.07, 1.8, 0.07); b.d(c, x, 0.5, 2.72, 0.7, 1.28, 0.05); }); },
    heringraktar(b) { const f = '#a5503a'; b.d(KO2, 0, 0, 0, 4.6, 0.5, 4); b.d(f, 0, 0.4, 0, 4.4, 5, 3.8); b.t('#7f3a2a', 0, 5.4, 0, 4.8, 3.4, 3.8); for (const s of [1, -1]) for (let i = 0; i < 6; i++) b.d(f, 0, 5.4 + i * 0.56, s * 1.95, 4.6 - i * 0.72, 0.8, 0.28); for (const y of [1.6, 3.1, 4.6]) for (const x of [-1.4, 1.4]) { b.d('#e8dfcc', x, y, 1.93, 0.62, 0.8, 0.05); b.d('ablak', x, y + 0.08, 1.97, 0.45, 0.62, 0.05); } for (const y of [0.5, 2.7, 4.6, 6.4]) b.d('#4a2f1d', 0, y, y > 5 ? 2.12 : 1.95, 0.9, y < 1 ? 1.7 : 1.1, 0.08); b.d(FA, 0, 8, 2.5, 0.16, 0.16, 1.4); b.ad('cyl6', '#cdbb90', 0, 6.4, 3.1, 0.03, 3.2, 0.03); hordo(b, 0, 3.1, 4.1); for (const [x, z] of [[-1.9, 2.5], [-1.3, 2.6], [-1.6, 2.5], [1.5, 2.5], [2.1, 2.4]]) hordo(b, x, z); hordo(b, -1.6, 2.6, 0.7); b.d('#8a7452', 0, 0.1, -2.9, 5, 0.25, 2.2); for (const x of [-2.2, 0, 2.2]) b.d(FA, x, -1.6, -3.8, 0.2, 2.1, 0.2); hordo(b, 1.2, -2.9, 0.35); lada(b, -1.2, -2.8, 0.6, 0.35); },
    ispotaly(b) { const f = '#ece6d6'; b.d(KO2, 0, 0, 0, 5.4, 0.35, 4.2); b.d(f, 0, 0.3, 0, 5.2, 2.6, 4); b.t('#a84428', 0, 2.9, 0, 4.6, 2.5, 5.6, Math.PI / 2); for (let i = 0; i < 4; i++) b.d('ablak', -1.95 + i * 1.3, 1.2, 2.02, 0.5, 0.9, 0.06); b.d('#4a2f1d', 0, 0.3, 2.03, 0.8, 1.6, 0.08); b.d(f, 0, 4.6, 0, 0.8, 1.8, 0.8); b.ad('gula', '#5d6f74', 0, 7.2, 0, 1.1, 1.6, 1.1); b.d('#b3202c', 0, 3.3, 2.05, 0.18, 0.9, 0.06); b.d('#b3202c', 0, 3.7, 2.05, 0.65, 0.18, 0.06); b.d('#5f8f42', -2, 0, 2.8, 1.5, 0.25, 0.8); b.d('#7ea64f', 2, 0, 2.8, 1.5, 0.25, 0.8); }
  };

  // ---- terep: folyó, dombok, utak egy vászontextúrán ----
  const folyoZ = x => 34 + 3 * Math.sin(x * 0.03) + sima(38, 150, Math.abs(x)) * 26 * Math.sin(x * 0.021 + 0.6);
  const zaj = (x, z) => Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.05 - 0.6) * 0.55 + Math.sin(x * 0.11 + z * 0.07) * 0.28 + Math.cos(z * 0.13 - x * 0.05) * 0.2;
  let dombos = 0, domb = 1;
  function mag_(x, z) {
    const r = Math.hypot(x, z * 0.95), df = Math.abs(z - folyoZ(x));
    let h = domb * sima(50, 135, r) * (6 + zaj(x, z) * 10 + (z < 0 ? 5 : 1.5) + dombos * (z < -10 ? 10 : 0)) * sima(8, 40, df) * (0.45 + 0.55 * sima(3, 16, Math.abs(x) + (z > 0 ? 60 : 0)));
    return h - (1 - sima(3.6, 6.6, df)) * 2.4;
  }
  const terepG = new T.PlaneGeometry(320, 320, 150, 150).rotateX(-Math.PI / 2);
  function terepSzamol() { const p = terepG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, mag_(p.getX(i), p.getZ(i))); p.needsUpdate = true; terepG.computeVertexNormals(); }
  terepSzamol();
  const TX = mobil ? 1536 : 2048, vaszon = document.createElement('canvas'); vaszon.width = vaszon.height = TX;
  const tex = new T.CanvasTexture(vaszon); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const talajAnyag = new T.MeshStandardMaterial({ map: tex, roughness: 1 });
  talajAnyag.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXz=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vXz;' + MINTA).replace('#include <map_fragment>', `#include <map_fragment>
    {vec3 c=diffuseColor.rgb,tx=sampledDiffuseColor.rgb;float px=max(length(dFdx(vXz)),length(dFdy(vXz))),sz=(max(tx.r,max(tx.g,tx.b))-min(tx.r,min(tx.g,tx.b)))*1.15;
    float ko=(1.-smoothstep(.1,.2,sz))*step(length(vXz),75.)*(1.-smoothstep(.05,.2,px));vec2 q=vXz/vec2(.42,.3);q.x+=.5*mod(floor(q.y),2.)+.2*hs(vec2(floor(q.y),2.));vec2 f=fract(q)-.5,i=floor(q);float r=length(f*vec2(1.,1.05));
    float kv=(.78+.42*hs(i))*(1.-.5*smoothstep(.36,.52,r));float fu=1.+(.22*(zj(vXz*9.)-.5)+.2*(zj(vXz*2.3)-.5))*(1.-smoothstep(.1,.5,px));
    diffuseColor.rgb=c*mix(fu,kv,ko);}`);
  };
  const terep = new T.Mesh(terepG, talajAnyag); terep.receiveShadow = true; scene.add(terep);
  const UTAK = [
    [[0, -160], [3, -90], [-1, -50], [0, -34], [0, -10], [0, 0], [0, 10], [0, 28], [0, 40], [2, 60], [-6, 100], [4, 160]],
    [[-160, -14], [-90, 4], [-50, 0], [-36, 1], [0, 0.5], [36, 1], [50, 2], [95, -8], [160, 6]],
    [[-26, 21.8], [-10, 22], [10, 22], [26, 22.4]], [[-30, 1], [-26, 12], [-10, 12], [10, 12], [26, 12], [30, 1]], [[-9, -10], [-17, -17.7], [-27, -10], [-31, 1]], [[9, -10], [17, -17.7], [27, -10], [31, 1]]
  ];
  let burkolt = false;
  function rajzolTerep() {
    const c = vaszon.getContext('2d'), k = TX / 320, X = v => (v + 160) * k; let m0 = mag; mag = 99;
    c.fillStyle = '#7fa24e'; c.fillRect(0, 0, TX, TX);
    for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(98,140,58,.22)', 'rgba(150,176,88,.2)', 'rgba(116,152,70,.25)', 'rgba(178,176,96,.12)'][(rnd() * 4) | 0]; c.beginPath(); c.ellipse(rnd() * TX, rnd() * TX, rr(6, 46), rr(5, 24), rnd() * 3, 0, 7); c.fill(); }
    // szalagparcellák: nyomásos gazdálkodás
    for (const [fx, fz, w, h, a, n] of [[-72, -30, 34, 26, 0.12, 9], [-66, -62, 40, 24, -0.1, 10], [66, -36, 34, 28, -0.14, 9], [62, -70, 38, 24, 0.12, 10], [-60, 66, 44, 24, 0.05, 11], [58, 68, 44, 24, -0.08, 11], [104, -20, 26, 34, 0.1, 7], [-110, -46, 28, 30, 0.1, 7]]) {
      c.save(); c.translate(X(fx), X(fz)); c.rotate(a);
      for (let i = 0; i < n; i++) { c.fillStyle = ['#d8bd62', '#c9a94e', '#8fae52', '#a9854f', '#dcc878', '#96713f'][i % 3 === 2 ? 3 + ((rnd() * 3) | 0) : (rnd() * 3) | 0]; const s = (w / n) * k; c.fillRect((-w / 2) * k + i * s, (-h / 2) * k, s - 1.5, h * k); c.strokeStyle = 'rgba(80,60,25,.18)'; c.lineWidth = 1; for (let j = 1; j < 4; j++) { c.beginPath(); c.moveTo((-w / 2) * k + i * s + (j * s) / 4, (-h / 2) * k); c.lineTo((-w / 2) * k + i * s + (j * s) / 4, (h / 2) * k); c.stroke(); } }
      c.restore();
    }
    const vonal = (pts, w, st) => { c.strokeStyle = st; c.lineWidth = w * k; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(X(pts[0][0]), X(pts[0][1])); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(X(pts[i][0]), X(pts[i][1]), X(mx), X(mz)); } const u = pts[pts.length - 1]; c.lineTo(X(u[0]), X(u[1])); c.stroke(); };
    // városi talaj
    c.fillStyle = 'rgba(178,150,104,.55)'; c.beginPath(); c.ellipse(X(0), X(-6), 35 * k, 28 * k, 0, 0, 7); c.fill();
    for (let i = 0; i < 500; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(140,112,70,.16)' : 'rgba(124,150,76,.3)'; const a = rnd() * 7, r = Math.sqrt(rnd()) * 34; c.beginPath(); c.arc(X(Math.cos(a) * r), X(Math.sin(a) * r * 0.8 - 6), rr(2, 12), 0, 7); c.fill(); }
    // folyópart
    const part = []; for (let x = -160; x <= 160; x += 5) part.push([x, folyoZ(x)]);
    vonal(part, 15, 'rgba(190,176,120,.5)'); vonal(part, 13, '#c9b888'); vonal(part, 9.5, '#7c8a68');
    UTAK.forEach((u, i) => { vonal(u, i < 2 ? 4 : 2.7, '#94784a'); vonal(u, i < 2 ? 3.4 : 2.2, burkolt ? '#a89f8e' : '#b99a66'); });
    c.fillStyle = burkolt ? '#b1a896' : '#c4a571'; c.fillRect(X(-7.8), X(-7), 15.6 * k, 14 * k);
    if (burkolt) for (let i = 0; i < 5200; i++) { const sq = i < 2600, x = sq ? rr(-7.8, 7.8) : (i % 2 ? rr(-1.5, 1.5) : rr(-34, 34)), z = sq ? rr(-7, 7) : (i % 2 ? rr(-33, 28) : rr(-1, 2.2)); c.fillStyle = ['rgba(120,112,98,.5)', 'rgba(206,199,184,.55)', 'rgba(150,140,124,.5)'][(rnd() * 3) | 0]; c.fillRect(X(x), X(z), 0.36 * k, 0.26 * k); }
    tex.needsUpdate = true; mag = m0;
  }
  rajzolTerep();

  // ---- víz ----
  const VX = 100, VZ = 4, vizG = new T.PlaneGeometry(1, 1, VX, VZ).rotateX(-Math.PI / 2);
  const vizMat = new T.MeshStandardMaterial({ color: 0x3a8fa3, roughness: 0.18, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.9 });
  const viz = new T.Mesh(vizG, vizMat); viz.receiveShadow = true; viz.frustumCulled = false; scene.add(viz);
  function hullam(t) { const p = vizG.attributes.position; for (let j = 0; j <= VZ; j++) for (let i = 0; i <= VX; i++) { const x = -160 + (320 * i) / VX, z = folyoZ(x) - 7 + (14 * j) / VZ; p.setXYZ(j * (VX + 1) + i, x, -0.75 + Math.sin(x * 0.8 - t * 1.7 + j * 1.9) * 0.09 + Math.sin(x * 0.33 + j * 2.3 - t) * 0.07, z); } p.needsUpdate = true; }
  hullam(0);

  // ---- fák ----
  const fak = []; let lombI, fenyoI, fenyoG, ciprusG, lombG, hegyek;
  (() => {
    const m = V(0, 0, 0), mini = (gs) => { const b = new Epito(); gs(b); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.computeVertexNormals(); return g; };
    const lomb = mini(b => { b.ad('cyl6', '#6b4a2f', 0, 0.7, 0, 0.17, 1.4, 0.17); b.ad('ico', '#5a8a3a', 0, 2.2, 0, 1.25, 1.2, 1.25); b.ad('ico', '#6d9c45', 0.55, 2.9, 0.2, 0.85, 0.8, 0.85); b.ad('ico', '#4d7c34', -0.5, 2.6, -0.35, 0.8, 0.75, 0.8); });
    const feny_ = mini(b => { b.ad('cyl6', '#5a3f2a', 0, 0.5, 0, 0.15, 1, 0.15); b.ad('kup', '#33603f', 0, 1.7, 0, 1.15, 2, 1.15); b.ad('kup', '#3c6e48', 0, 2.7, 0, 0.88, 1.7, 0.88); b.ad('kup', '#467c50', 0, 3.6, 0, 0.55, 1.4, 0.55); });
    ciprusG = mini(b => { b.ad('cyl6', '#5a3f2a', 0, 0.3, 0, 0.12, 0.6, 0.12); b.ad('ico', '#3a5f38', 0, 2.1, 0, 0.5, 1.9, 0.5); b.ad('kup', '#44703f', 0, 3.6, 0, 0.36, 1.6, 0.36); }); fenyoG = feny_; lombG = lomb;
    const N = mobil ? 260 : 440, a = new T.InstancedMesh(lomb, anyag, N), f = new T.InstancedMesh(feny_, anyag, N);
    let na = 0, nf = 0, o = new T.Object3D(), c = new T.Color(), prob = 0;
    const mezo = (x, z) => [[-72, -30, 19, 15], [-66, -62, 22, 14], [66, -36, 19, 16], [62, -70, 21, 14], [-60, 66, 24, 14], [58, 68, 24, 14], [104, -20, 15, 19], [-110, -46, 16, 17]].some(([a, b, w, h]) => Math.abs(x - a) < w && Math.abs(z - b) < h);
    const ut = (x, z) => Math.abs(x) < 6 || (Math.abs(x) < 25 && z < -40 && z > -66) || (Math.abs(z) < 12 && Math.abs(x) > 40) || (Math.abs(x) > 60 && Math.abs(z + (x > 0 ? 4 : 6)) < 12);
    while ((na < N || nf < N) && prob++ < 9000) {
      const an = rnd() * 6.283, r = 47 + Math.pow(rnd(), 0.8) * 108, x = Math.cos(an) * r, z = Math.sin(an) * r;
      if (Math.abs(z - folyoZ(x)) < 9 || mezo(x, z) || ut(x, z) || zaj(x * 1.6, z * 1.6) < -0.05) continue;
      const magas = r > 92 && z < 20; o.position.set(x, mag_(x, z) - 0.1, z); const s = rr(0.9, 1.7); o.scale.set(s, s * rr(0.9, 1.25), s); o.rotation.y = rnd() * 6; o.updateMatrix(); c.setHSL(rr(0.08, 0.16), 0.3, rr(0.82, 1));
      const m_ = (magas ? rnd() < 0.75 : rnd() < 0.15) ? f : a; if (m_ === f ? nf < N : na < N) { const i = m_ === f ? nf++ : na++; m_.setMatrixAt(i, o.matrix); m_.setColorAt(i, c); fak.push([m_, i, x, z, s]); }
    }
    a.count = na; f.count = nf; lombI = a; fenyoI = f; for (const m_ of [a, f]) { m_.castShadow = true; m_.frustumCulled = false; scene.add(m_); }
  })();
  function fakIgazit() { const o = new T.Matrix4(), p = V(0, 0, 0), q = new T.Quaternion(), s = V(1, 1, 1); for (const [m, i, x, z] of fak) { m.getMatrixAt(i, o); o.decompose(p, q, s); p.y = mag_(x, z) - 0.1; o.compose(p, q, s); m.setMatrixAt(i, o); m.instanceMatrix.needsUpdate = true; } }

  // ---- hegyek és felhők ----
  (() => { const b = new Epito(); for (let i = 0; i < 34; i++) { const a = Math.PI * 1.02 + (i / 34) * Math.PI * 0.98, r = rr(190, 250), h = rr(26, 62); b.ad('kup', i % 3 ? '#7f98a0' : '#8da5a6', Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r, rr(30, 52), h, rr(30, 52), rnd() * 3); } const m = b.halo(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })); m.children[0].receiveShadow = false; hegyek = m; scene.add(m); })();
  const felhok = []; (() => { const mat = new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, emissive: 0x8899aa, emissiveIntensity: 0.35, fog: false }); for (let i = 0; i < 9; i++) { const g = new T.Group(); for (let j = 0; j < 5; j++) { const m = new T.Mesh(G.ico, mat); m.position.set(j * 4 - 8 + rr(-1, 1), rr(-1, 1), rr(-2, 2)); m.scale.set(rr(3, 5.5), rr(1.6, 2.8), rr(2.5, 4)); g.add(m); } g.position.set(rr(-190, 190), rr(52, 78), rr(-190, -40)); felhok.push(g); scene.add(g); } })();

  function stil(k) {
    ST = STILEK[k] || STILEK['']; stilNev = STILEK[k] ? k : ''; hegyek.visible = !!ST.hegy; hegyek.scale.y = ST.hegy || 1; terep.material.color.setHex(ST.fu);
    const d = { duna: 0.4, flandria: 0.22, hanza: 0.3, banya: 1.3, erdely: 1.15 }[k] || 1; if (d !== domb) { domb = d; terepSzamol(); fakIgazit(); }
    fenyoI.geometry = ST.ciprus ? ciprusG : fenyoG; lombI.geometry = ST.fenyo && k !== 'erdely' ? fenyoG : lombG;
  }

  // ---- épületek kezelése ----
  const varos = new T.Group(); scene.add(varos);
  const epuletek = {}; const animok = []; let fustok = [];
  const porok = [];
  function porol(x, z, r = 3) { if (opt.csendes) return; for (let i = 0; i < 12; i++) { const m = new T.Mesh(G.ico, porMat); const a = (i / 12) * 6.28; m.position.set(x + Math.cos(a) * r * 0.6, 0.3, z + Math.sin(a) * r * 0.6); m.userData = { v: V(Math.cos(a) * 2.2, rr(0.8, 1.8), Math.sin(a) * 2.2), t: 0 }; m.scale.setScalar(rr(0.35, 0.7)); porok.push(m); scene.add(m); } }
  const porMat = new T.MeshStandardMaterial({ color: 0xd9c9a4, flatShading: true, transparent: true, opacity: 0.7, roughness: 1 });
  const kerekek = [];
  function kerekEpit(p, ry, g) {
    const b = new Epito(); b.ad('gyuru', '#5b3d27', 0, 0, 0, 1.7, 1.7, 3); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.ad('box', '#6b4a2f', Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0, 1.7, 0.1, 0.1, 0, 0, a); b.ad('box', '#7d5330', Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0, 0.5, 0.1, 0.9, 0, 0, a + Math.PI / 2 * 0); }
    const m = b.halo(); m.position.set(...p); g.add(m); kerekek.push(m);
  }
  function telek(id) { return TELEK.find(t => t.id === id); }
  function keszit(tipus, t, mat) {
    const b = new Epito(); EP[tipus](b); const g = b.halo(mat); g.position.set(t.x, 0, t.z);
    // folyóparton a homlokzat a város, a kerék a víz felé néz
    let ry = t.ry; if (tipus === 'malom') ry = 0;  g.rotation.y = ry; if (b.kerek) kerekEpit(b.kerek, ry, g);
    const s = t.s / 6.6; if (tipus !== 'piac') g.scale.setScalar(Math.min(1, s * 1.02)); g.userData.alap = g.scale.x; g.userData.tipus = tipus; g.userData.telek = t.id;
    return g;
  }
  function epit(tipus, telekId, azonnal) {
    const t = telek(telekId), g = keszit(tipus, t); varos.add(g); epuletek[telekId] = g;
    if (!azonnal) { porol(t.x, t.z); animok.push({ g, t: 0 }); g.scale.y = 0.01; }
    fustFriss(); szellemTorol(); return g;
  }
  // elhagyott épület: kifakult, megdőlt, bedeszkázott, gazos
  const romAnyag = mintas(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, color: 0x77726a })), sotet = new T.MeshBasicMaterial({ color: 0x15130f });
  function romos(id, be) {
    const g = epuletek[id]; if (!g) return; const tip = g.userData.tipus;
    if (!be) { varos.remove(g); delete epuletek[id]; epit(tip, id); return; }
    if (g.userData.rom) return; g.userData.rom = true; g.userData.fust = null; g.rotation.z = 0.035; g.children[0].material = romAnyag; if (g.children[1] && g.children[1].material === ablakMat) g.children[1].material = sotet;
    const b = new Epito(); for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28, x = Math.cos(a) * rr(2.5, 3.1), z = Math.sin(a) * rr(2.4, 3); b.ad('kup', i % 2 ? '#6f7a3a' : '#59682f', x, 0.45, z, 0.35, rr(0.8, 1.5), 0.35); } for (const y of [0.8, 1.3]) b.ad('box', '#8a6a45', 0, y, 2.5, 1.9, 0.16, 0.1, 0, 0, rr(-0.25, 0.25)); b.ad('box', '#4a3826', 1.9, 0.2, 2.9, 1.8, 0.14, 0.14, 0.7);
    g.add(b.halo()); fustFriss();
  }
  function fustFriss() {
    fustok = []; const v = V(0, 0, 0);
    for (const g of varos.children) if (g.userData.fust) { g.updateMatrixWorld(); const sy = g.scale.y; g.scale.y = g.userData.alap || 1; g.updateMatrixWorld(); for (const p of g.userData.fust) fustok.push(v.set(...p).applyMatrix4(g.matrixWorld).clone()); g.scale.y = sy; }
  }
  // kitöltő házak a népességgel
  const TOLT = [[-14, -14.5, 0.8], [14, -14.5, -0.8], [-14.5, 15.4, 0], [14.5, 15.4, 0], [-20.5, -14, 0.5], [20.5, -14, -0.5], [-20.5, 15.6, 0], [20.5, 15.6, 0], [-14.5, -21.5, 1.4], [14.5, -21.5, -1.4], [-26, -14, 0.7], [26, -14, -0.7], [-26.5, 15, 0.1], [26.5, 15, -0.1], [-20.5, -21, 0.9], [20.5, -21, -0.9], [-7, -42, 1.57], [7, -44, -1.57], [-8, -50, 1.57], [8, -52, -1.57], [44, -5, 3.1], [-44, -4, 3.1]];
  const toltott = [];
  function nepesseg(n, azonnal) {
    const db = Math.max(0, Math.min(TOLT.length, Math.floor((n - 250) / 95)));
    while (toltott.length < db) { const [x, z, r] = TOLT[toltott.length], b = new Epito(); haz(b, 0, 0, rr(2.7, 3.2), rr(3.4, 4.2)); const g = b.halo(); g.position.set(x, 0, z); g.rotation.y = r + (z > 0 && z < 30 ? Math.PI : 0); g.userData.alap = 1; varos.add(g); toltott.push(g); if (!azonnal) { g.scale.y = 0.01; animok.push({ g, t: -toltott.length * 0.05 }); } }
    while (toltott.length > db && toltott.length) { varos.remove(toltott.pop()); }
    emberSzam = Math.round(Math.min(EMBER, 10 + n / 24)); fustFriss();
  }

  function ujra(id) { const g = epuletek[id]; if (!g) return; const tip = g.userData.tipus; varos.remove(g); delete epuletek[id]; epit(tip, id); }
  // Állókép egy templomról külön, eldobható rajzolóval
  function portre(got) {
    const regi = gotikus, m0 = mag; let R; gotikus = got; mag = 5;
    try {
      const b = new Epito(); if (got && stilNev === 'erdely') EP.TPL_gotika(b); else EP.templom(b); const g = b.halo(), sc = new T.Scene(); sc.background = new T.Color(0xcfe3f2); sc.add(g, new T.HemisphereLight(0xdcecff, 0x9a8a68, 1.5)); const l = new T.DirectionalLight(0xfff1d6, 2.7); l.position.set(-14, 22, 20); sc.add(l); const f = new T.Mesh(new T.CircleGeometry(30, 24).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x86a657, roughness: 1 })); sc.add(f);
      R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(420, 480, false); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; const c = new T.PerspectiveCamera(34, 420 / 480, 0.1, 100); c.position.set(14.5, 8.5, 25.5); c.lookAt(0, 7.1, 0); R.render(sc, c); const u = R.domElement.toDataURL('image/jpeg', 0.88); g.children.forEach(x => x.geometry.dispose()); return u;
    } catch (_) { return ''; } finally { gotikus = regi; mag = m0; if (R) { R.dispose(); R.forceContextLoss(); } }
  }

  // ---- városfal ----
  let fal = null;
  function falEpit(azonnal) {
    if (fal) return; const b = new Epito(), k = ST.ko;
    const P = [[-34, 20.4], [-37, 9], [-37, -7], [-32, -20], [-20.5, -31], [-6, -35], [6, -35], [20.5, -31], [32, -20], [37, -7], [37, 9], [34, 20.4], [12, 20.4], [-12, 20.4]];
    const szak = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(-(z2 - z1), x2 - x1), x = (x1 + x2) / 2, z = (z1 + z2) / 2; if (L < 0.5) return; b.d(k, x, 0, z, L, 3.5, 1, a); b.d(KO2, x, 0, z, L, 0.6, 1.25, a); b.d(KO2, x, 3.4, z, L, 0.16, 1.2, a); const n = Math.floor(L / 1.15); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; b.d(k, x1 + (x2 - x1) * f, 3.5, z1 + (z2 - z1) * f, 0.62, 0.65, 0.95, a); } };
    const torony = (x, z, r = 1.7, h = 5.6) => {
      if (stilNev === 'italia') { h += 1.4; b.d(k, x, 0, z, r * 1.8, h, r * 1.8); b.d(k, x, h, z, r * 2.15, 0.45, r * 2.15); for (const i of [-1, 0, 1]) for (const s of [-1, 1]) { b.d(k, x + i * r * 0.85, h + 0.45, z + s * r * 0.92, 0.5, 0.7, 0.35); if (!i) b.d(k, x + s * r * 0.92, h + 0.45, z, 0.35, 0.7, 0.5); } b.d('#3a332e', x, h * 0.6, z + r * 0.91, 0.18, 0.9, 0.04); return; }
      if (stilNev === 'erdely') { b.d(k, x, 0, z, r * 1.7, h, r * 1.7); b.d('#7a5230', x, h, z, r * 2.05, 1, r * 2.05); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.d('#4a2f1d', x - r + (i * r) / 2, h, z + s * r * 1.03, 0.09, 1, 0.05); b.ad('gula', '#a84428', x, h + 2.3, z, r * 2.4, 2.7, r * 2.4); b.d('#3a332e', x, h * 0.55, z + r * 0.86, 0.18, 0.9, 0.04); return; }
      if (stilNev === 'hanza') { h += 1; b.ad('cyl', k, x, h / 2, z, r, h, r); for (const y of [h * 0.35, h * 0.7]) b.ad('cyl', '#f0e8d8', x, y, z, r + 0.05, 0.14, r + 0.05); b.ad('cyl', k, x, h, z, r + 0.22, 0.5, r + 0.22); b.ad('kup', '#5d6470', x, h + 2.2, z, r + 0.4, 4.2, r + 0.4); b.ad('ico', '#d9a92c', x, h + 4.4, z, 0.12, 0.2, 0.12); return; } b.ad('cyl', k, x, h / 2, z, r, h, r); b.ad('cyl', KO2, x, h, z, r + 0.2, 0.4, r + 0.2); b.ad('kup', '#a84428', x, h + 1.45, z, r + 0.45, 2.6, r + 0.45); b.d('#3a332e', x, h * 0.62, z + r, 0.16, 0.8, 0.1); b.d('#3a332e', x + r, h * 0.62, z, 0.1, 0.8, 0.16); };
    const kapTeto = stilNev === 'hanza' ? '#5d6470' : ST.cserep ? ST.cserep[0] : '#a84428';
    const kapu = (x, z, keresztbe) => { const s = keresztbe ? [0, 1] : [1, 0]; for (const j of [-1, 1]) { b.d(k, x + s[0] * j * 2.45, 0, z + s[1] * j * 2.45, 1.7, 6, 1.9 + 0.2); } b.d(k, x, 3.3, z, keresztbe ? 1.7 : 3.4, 2.7, keresztbe ? 3.4 : 1.7); const w = keresztbe ? 2.7 : 7, l = keresztbe ? 7 : 2.7; if (keresztbe) b.t(kapTeto, x, 6, z, w + 0.3, 2.2, l); else b.t(kapTeto, x, 6, z, l + 0.3, 2.2, w, Math.PI / 2); b.d('#b3202c', x + (keresztbe ? Math.sign(x) * 0.92 : 0), 3.7, z + (keresztbe ? 0 : Math.sign(z) * 0.92), keresztbe ? 0.06 : 1, 1.4, keresztbe ? 1 : 0.06); };
    const kapuk = { '1': [-37, 1, 1], '5': [0, -35, 0], '9': [37, 1, 1], '12': [0, 20.4, 0] };
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], g = kapuk[i]; if (g) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L; szak(p[0], p[1], g[0] - ux * 3.2, g[1] - uz * 3.2); szak(g[0] + ux * 3.2, g[1] + uz * 3.2, q[0], q[1]); kapu(...g); } else szak(...p, ...q); if (i !== 5 && i !== 6) torony(...p); else torony(p[0] , p[1], 1.4, 5); });
    fal = b.halo(); fal.userData.alap = 1; fal.userData.tipus = 'fal'; varos.add(fal);
    if (!azonnal) { fal.scale.y = 0.01; animok.push({ g: fal, t: 0, lassu: 2.6 }); for (const p of P) porol(p[0], p[1], 2); }
  }

  // ---- rév / híd, hajók, vásár, helyszín, tábor ----
  let hid = null; const hajok = [];
  function hajoEpit(vitorla) { const b = new Epito(); b.d('#6b4527', 0, -0.1, 0, 3.6, 0.7, 1.4); b.ad('gula', '#6b4527', 2.2, 0.25, 0, 0.7, 1.4, 1.4, 0, 0, -Math.PI / 2); b.d('#8a5f38', 0, 0.55, 0, 3.7, 0.12, 1.55); if (vitorla) { b.ad('cyl6', FA, 0.2, 2.3, 0, 0.09, 3.6, 0.09); b.d('#f1ead9', 0.3, 1.7, 0, 0.1, 2, 2.4); b.d('#b3202c', 0.36, 2.4, 0, 0.1, 0.5, 2.42); } hordo(b, -1, 0.2, 0.6); lada(b, 1, -0.2, 0.6, 0.6); lada(b, -0.4, 0.3, 0.5, 0.6); const g = b.halo(); scene.add(g); return g; }
  const komp = hajoEpit(false); komp.rotation.y = Math.PI / 2;
  function hidEpit() { if (hid) return; komp.visible = false; const b = new Epito(), z0 = folyoZ(0); b.d('#8a7452', 0, 0.35, z0, 3.4, 0.28, 17); for (let i = 0; i < 4; i++) { const z = z0 - 5.4 + i * 3.6; b.d(KO2, 0, -2.6, z, 3.2, 3, 0.9); } for (const s of [-1, 1]) { b.d(FA, s * 1.6, 1.15, z0, 0.12, 0.12, 17); for (let i = 0; i < 9; i++) b.d(FA, s * 1.6, 0.6, z0 - 8 + i * 2, 0.14, 0.6, 0.14); } hid = b.halo(); hid.userData.alap = 1; varos.add(hid); }
  function hajozas() { if (hajok.length) return; for (let i = 0; i < 3; i++) { const g = hajoEpit(true); g.userData.x = -120 + i * 75; hajok.push(g); } }
  let vasarG = null;
  function vasar(be) {
    if (vasarG) { scene.remove(vasarG); vasarG = null; } if (!be) return;
    const b = new Epito(), c = [['#b3202c', '#f1ead9'], ['#2563a8', '#e0a526'], ['#3f7f4f', '#f1ead9']]; [[-6, -44], [-6, -48], [-10, -45], [6.5, -48.5], [10.5, -47], [6, -57], [-7, -56], [11, -53]].forEach(([x, z], i) => sator(b, x, z, ...c[i % 3], (i % 2) * 1.57));
    for (let i = 0; i < 6; i++) { b.ad('cyl6', FA, (i % 2 ? 4.2 : -4.2), 1.8, -40 - i * 3.6, 0.07, 3.6, 0.07); b.t(['#e0a526', '#b3202c', '#2563a8'][i % 3], (i % 2 ? 4.7 : -3.7), 2.9, -40 - i * 3.6, 0.6, 1, 0.04, 0); }
    vasarG = b.halo(); scene.add(vasarG);
  }
  let helyG = null;
  function helyszin(c) {
    if (helyG) return; const b = new Epito(); dombos = c === 'tajhatar' ? 1 : 0; if (dombos) { terepSzamol(); fakIgazit(); }
    if (c === 'rev') { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.d(FA, s * (3.4 + i * 1.1), -1.8, 29.6, 0.18, 2.5, 0.18); b.d('#8a7452', 5, 0.35, 28.6, 5, 0.18, 2.4); b.d('#8a7452', -5, 0.35, 28.6, 5, 0.18, 2.4); haz(b, 6.8, 26.4, 2.1, 1.9, { h2: 0, bolt: false, h1: 1.7 }); lada(b, 4, 28.5, 0.6, 0.5); hordo(b, -5, 28.4, 0.5); }
    if (c === 'tajhatar') for (let i = 0; i < 11; i++) for (let j = 0; j < 9; j++) { const x = 28 + j * 3 + i * 1, z = -58 - i * 2.6; const y = mag_(x, z); b.ad('ico', i % 2 ? '#5f8b34' : '#739d3f', x, y + 0.5, z, 0.75, 0.6, 0.45); b.ad('cyl6', '#7a5230', x, y + 0.7, z, 0.05, 1.4, 0.05); }
    if (c === 'puspok') { const X = -56, Z = -48, y0 = mag_(X, Z); b.ad('cyl', '#8f8a72', X, y0 - 1, Z, 13, 9, 11); const y = y0 + 3.5, k = '#ddd3bd'; b.d(k, X, y, Z, 6, 6, 11); b.t('#7d3b30', X, y + 6, Z, 6.8, 4, 11.6); for (const s of [-1, 1]) { b.d(k, X + s * 3.4, y, Z + 5.4, 2.6, 11, 2.6); b.ad('gula', '#5d6f74', X + s * 3.4, y + 13.6, Z + 5.4, 3.1, 5.2, 3.1); b.d('#d9a92c', X + s * 3.4, y + 16.1, Z + 5.4, 0.12, 1.3, 0.12); b.d('#d9a92c', X + s * 3.4, y + 16.7, Z + 5.4, 0.7, 0.12, 0.12); } b.ad('cyl', 'ablak', X, y + 4.6, Z + 5.56, 1.1, 0.1, 1.1, 0, Math.PI / 2); b.d('#4a2f1d', X, y, Z + 5.56, 1.6, 2.6, 0.1); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; b.d(KO, X + Math.cos(a) * 11.6, y - 0.5, Z + Math.sin(a) * 9.8, 7.6, 2.6, 0.8, -a + Math.PI / 2); } }
    helyG = b.halo(); scene.add(helyG);
  }
  let arCel = 0; function arviz(be) { arCel = be ? 1.02 : 0; vizMat.color.set(be ? 0x7d8a6a : 0x3a8fa3); }
  let taborG = null;
  function tabor(be) {
    if (taborG) { scene.remove(taborG); taborG = null; } if (!be) return; const b = new Epito();
    for (let i = 0; i < 13; i++) { const x = -20 + (i % 7) * 6.4 + rr(-1, 1), z = -52 - ((i / 7) | 0) * 7 + rr(-1, 1), y = mag_(x, z); b.ad('kup', i % 3 ? '#d8ccb0' : '#8c2230', x, y + 1.3, z, 1.8, 2.8, 1.8); b.ad('cyl6', FA, x, y + 3.2, z, 0.05, 1.4, 0.05); b.d(i % 2 ? '#8c2230' : '#2b2b2b', x + 0.4, y + 3.4, z, 0.8, 0.45, 0.04); }
    for (const x of [-9, 9]) { const y = 0; b.d(FA, x, y, -43, 1.8, 0.3, 3); b.ad('box', FA, x, 1.7, -43, 0.2, 3.6, 0.2, 0, 0.3); b.ad('box', '#7d5330', x, 2.9, -43.4, 0.2, 0.2, 5, 0, -0.5); b.d(KO2, x, 0.9, -41.4, 1, 0.9, 0.9); for (const s of [-1, 1]) for (const z of [-44.2, -41.8]) b.ad('cyl', '#5b3d27', x + s, 0.4, z, 0.45, 0.15, 0.45, 0, 0, Math.PI / 2); }
    taborG = b.halo(); scene.add(taborG);
  }

  // ---- tűz ----
  const langok = []; let tuzFeny = new T.PointLight(0xff7a2a, 0, 40, 1.6); scene.add(tuzFeny);
  function tuz(ero) {
    while (langok.length) scene.remove(langok.pop()); tuzFeny.intensity = 0; if (!ero) return;
    const hely = toltott.slice(0, 2 + ero * 3).map(g => g.position).concat(Object.values(epuletek).filter(g => g.userData.tipus === 'haz').slice(0, ero).map(g => g.position));
    if (!hely.length) hely.push(V(14, 0, -14)); const m1 = new T.MeshBasicMaterial({ color: 0xffa531 }), m2 = new T.MeshBasicMaterial({ color: 0xff5a1f });
    for (const p of hely) for (let i = 0; i < 7; i++) { const m = new T.Mesh(G.kup, i % 2 ? m1 : m2); m.position.set(p.x + rr(-1.5, 1.5), rr(3, 5), p.z + rr(-1.6, 1.6)); m.userData.f = rnd() * 9; m.userData.s = rr(0.5, 0.95); langok.push(m); scene.add(m); }
    tuzFeny.position.set(hely[0].x, 7, hely[0].z); tuzFeny.intensity = 260;
  }

  // ---- füst ----
  const FN = mobil ? 40 : 70, fustMat = new T.MeshStandardMaterial({ color: 0xe9e6df, transparent: true, opacity: 0.42, flatShading: true, roughness: 1, depthWrite: false }), fustI = new T.InstancedMesh(G.ico, fustMat, FN); fustI.frustumCulled = false; scene.add(fustI);
  const fustA = Array.from({ length: FN }, (_, i) => ({ t: i / FN, k: i, e: rnd() })), O = new T.Object3D();

  // ---- emberek és szekerek ----
  const EMBER = mobil ? 60 : 110; let emberSzam = 14, bekes = true, eletero = 1;
  const egyG = (f) => { const b = new Epito(); f(b); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.computeVertexNormals(); return g; };
  const testI = new T.InstancedMesh(egyG(b => { b.ad('kup', '#ffffff', 0, 0.62, 0, 0.27, 1.24, 0.23); b.ad('ico', '#ffffff', 0, 0.8, 0, 0.2, 0.2, 0.14); for (const s of [-1, 1]) b.ad('box', '#ffffff', s * 0.2, 0.67, 0.05, 0.09, 0.36, 0.1, 0, -0.3, s * 0.22); b.ad('cyl6', '#8a7a66', 0, 0.62, 0, 0.16, 0.05, 0.14); }), anyag, EMBER);
  const fejI = new T.InstancedMesh(egyG(b => { b.ad('ico', '#e7b78d', 0, 1.08, 0.01, 0.125, 0.15, 0.125); b.ad('gomb', '#8d6a48', 0, 1.1, -0.015, 0.145, 0.14, 0.15); b.ad('cyl', '#8d6a48', 0, 1.13, 0, 0.18, 0.025, 0.18); }), anyag, EMBER);
  for (const m of [testI, fejI]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  const SETA = [[[-3, -62], [-1.1, -34], [-1, -9], [-1.2, 10], [-1, 19], [1.2, 27], [1.2, 19], [1.4, 9], [1.2, -10], [1.3, -34], [3, -62]], [[-34, 1.7], [-12, 1.9], [-7, 4.8], [0, 5.6], [7, 4.8], [12, 1.9], [34, 1.7], [34, -0.6], [12, -0.8], [7, -4.6], [0, -5.2], [-7, -4.6], [-12, -0.8], [-34, -0.6]], [[-6.6, -4.4], [6.6, -4.6], [6.6, 4.8], [-6.6, 4.9]], [[-30, 1], [-26, 11.6], [-10, 11.8], [10, 11.8], [26, 11.6], [30, 1]], [[-10, -10], [-17, -17.5], [-27, -10.4], [-31, 0]], [[10, -10], [17, -17.5], [27, -10.4], [31, 0]], [[-25, 22], [-8, 22.2], [8, 22.2], [25, 22.4]], [[-1.7, -1.4], [1.7, -1.6], [2, 1.8], [-1.9, 1.9]]]
    .map((p, i) => { const g = new T.CatmullRomCurve3(p.map(q => V(q[0], 0, q[1])), i < 3 || i === 7, 'catmullrom', 0.2); g.L = g.getLength(); g.zart = g.closed; return g; });
  const emberek = Array.from({ length: EMBER }, (_, i) => { const u = [0, 1, 2, 1, 3, 0, 4, 5, 2, 6, 7][i % 11]; testI.setColorAt(i, new T.Color(['#b3423a', '#3f6ea5', '#c7952f', '#5d7f4a', '#7a5470', '#d8c9a8', '#8a5b38', '#4d5b66'][(rnd() * 8) | 0])); return { u, t: rnd(), v: rr(0.8, 1.5) * (rnd() < 0.5 ? 1 : -1), o: rr(-0.75, 0.75), f: rnd() * 6 }; });
  const szekerek = Array.from({ length: 3 }, (_, i) => { const b = new Epito(); b.d('#7d5330', 0, 0.55, -0.6, 1.1, 0.16, 2.1); for (const s of [-1, 1]) { b.d('#8a5f38', s * 0.55, 0.7, -0.6, 0.08, 0.4, 2.1); for (const z of [-1.3, 0.1]) b.ad('cyl', '#4a3322', s * 0.68, 0.45, z, 0.45, 0.1, 0.45, 0, 0, Math.PI / 2); } b.d(['#e6dcc0', '#2563a8', '#c9a95a'][i], 0, 0.8, -0.6, 0.9, 0.55, 1.7); b.d('#5b3d27', 0, 0.6, 0.9, 0.08, 0.08, 1.3); for (const s of [-0.36, 0.36]) { b.d(i % 2 ? '#d9cfc0' : '#8a5a38', s, 0.45, 1.5, 0.44, 0.6, 1.25); b.d('#8a5a38', s, 0.8, 2.25, 0.3, 0.34, 0.4); for (const [a, c] of [[-0.14, 1], [0.14, 1], [-0.14, 2], [0.14, 2]]) b.d('#4f3524', s + a, 0, c, 0.11, 0.5, 0.11); } const g = b.halo(); scene.add(g); g.visible = false; return { g, t: i * 0.33 }; });

  // ---- telekjelölők ----
  const jelolok = new T.Group(); scene.add(jelolok); const jelMat = new T.MeshBasicMaterial({ color: 0x1f5fd0, transparent: true, opacity: 0.5, depthWrite: false }), jelKi = new T.MeshBasicMaterial({ color: 0xffc62e, transparent: true, opacity: 0.8, depthWrite: false });
  function jelol(idk, valasztott) {
    jelolok.clear(); for (const id of idk || []) { const t = telek(id), v = id === valasztott, g = new T.Group(), m = v ? jelKi : jelMat, a = t.s * 0.92; for (const [x, z, w, l] of [[0, -a / 2, a, 0.3], [0, a / 2, a, 0.3], [-a / 2, 0, 0.3, a], [a / 2, 0, 0.3, a]]) { const q = new T.Mesh(G.box, m); q.position.set(x, 0.18, z); q.scale.set(w, 0.12, l); g.add(q); } const p = new T.Mesh(G.gula, m); p.rotation.x = Math.PI; p.position.y = 3; p.scale.set(1.2, 1.3, 1.2); p.userData.lebeg = 1; if (!v) g.add(p); const f = new T.Mesh(G.box, new T.MeshBasicMaterial({ visible: false })); f.scale.set(t.s, 4, t.s); f.position.y = 1.8; f.userData.telek = id; g.add(f); g.position.set(t.x, 0, t.z); jelolok.add(g); }
  }
  let szellemG = null; function szellemTorol() { if (szellemG) { varos.remove(szellemG); szellemG = null; } }
  function elonezet(tipus, id) { szellemTorol(); if (!tipus) return; szellemG = keszit(tipus, telek(id), szellem); szellemG.userData.fust = null; szellemG.traverse(o => { if (o.isMesh) o.castShadow = false; }); varos.add(szellemG); }

  // ---- kamera ----
  const cel = V(0, 1, 0), kam = { az: 0.55, pol: 0.95, tav: 78 }, start = {}, veg = {}; let tavSz = 1, rep = null, hasznal = 0, eltol = [0, 0], tura = null, alapPasztazas = true;
  function repul(p, ido = 2.6) {
    if (tura) turaVege(); start.x = cel.x; start.y = cel.y; start.z = cel.z; Object.assign(start, kam); Object.assign(veg, { x: cel.x, y: 1, z: cel.z, ...kam }, p);
    while (veg.az - start.az > Math.PI) veg.az -= 2 * Math.PI; while (veg.az - start.az < -Math.PI) veg.az += 2 * Math.PI;
    if (opt.csendes) ido = 0.01; rep = { t: 0, ido };
  }
  function kamFriss() {
    const s = Math.sin(kam.pol), tv = kam.tav * tavSz; camera.position.set(cel.x + tv * s * Math.sin(kam.az), Math.max(1.2, cel.y + tv * Math.cos(kam.pol)), cel.z + tv * s * Math.cos(kam.az));
    camera.position.y = Math.max(camera.position.y, mag_(camera.position.x, camera.position.z) + 1.5); camera.lookAt(cel);
  }
  const TURA = new T.CatmullRomCurve3([[2, 5, -66], [0.6, 2.6, -46], [0, 2, -33], [0, 1.9, -20], [0, 1.9, -9], [4.6, 2, -5.4], [7, 2, 0.6], [16, 1.9, 0.8], [27, 2, 1], [29, 2, 10], [16, 2, 11.8], [0, 2, 11.8], [0, 2.2, 21], [0, 4.4, 31], [-8, 8, 46], [-28, 17, 56]].map(p => V(...p)), false, 'catmullrom', 0.35);
  function turaIndit(vege) { rep = null; tura = { t: 0, vege }; camera.fov = 58; meretez(); }
  function turaVege() { if (!tura) return; const v = tura.vege; tura = null; camera.fov = 42; meretez(); v && v(); }

  // egér / érintés
  const ujjak = new Map(); let mozgott = 0, pinch = 0; let onKatt = () => {};
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { ujjak.set(e.pointerId, [e.clientX, e.clientY]); mozgott = 0; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} hasznal = 6; if (ujjak.size === 2) { const [a, b] = [...ujjak.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  canvas.addEventListener('pointermove', e => {
    const p = ujjak.get(e.pointerId); if (!p || tura) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ujjak.set(e.pointerId, [e.clientX, e.clientY]); mozgott += Math.abs(dx) + Math.abs(dy); if (mozgott < 6) return; rep = null; hasznal = 8;
    if (ujjak.size === 2) { const [a, b] = [...ujjak.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; tol(dx / 2, dy / 2); }
    else if (e.buttons === 2 || e.shiftKey) tol(dx, dy); else { kam.az -= dx * 0.006; kam.pol = Math.min(1.42, Math.max(0.25, kam.pol - dy * 0.005)); }
  });
  function tol(dx, dy) { const k = kam.tav * 0.0016, c = Math.cos(kam.az), s = Math.sin(kam.az); cel.x = Math.max(-45, Math.min(45, cel.x - (dx * c + dy * s) * k)); cel.z = Math.max(-50, Math.min(45, cel.z + (dx * s - dy * c) * k)); }
  function zoom(f) { rep = null; kam.tav = Math.min(135, Math.max(13, kam.tav * f)); hasznal = 8; }
  const fel = e => { const volt = ujjak.delete(e.pointerId); if (volt && mozgott < 6 && e.type === 'pointerup') katt(e.clientX, e.clientY); pinch = 0; };
  canvas.addEventListener('pointerup', fel); canvas.addEventListener('pointercancel', fel); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!tura) zoom(e.deltaY > 0 ? 1.1 : 0.91); }, { passive: false });
  const ray = new T.Raycaster();
  function katt(x, y) {
    if (tura) return; const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: ((x - r.left) / r.width) * 2 - 1, y: -((y - r.top) / r.height) * 2 + 1 }, camera);
    const j = ray.intersectObjects(jelolok.children, true).find(h => h.object.userData.telek); if (j) return onKatt({ telek: j.object.userData.telek });
    let h = ray.intersectObjects(varos.children, true)[0]; if (!h) return; let o = h.object; while (o && !o.userData.tipus) o = o.parent; if (o) onKatt({ epulet: o.userData.tipus, telek: o.userData.telek });
  }

  let W = 0, H = 0;
  function meretez() {
    const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); camera.aspect = W / H; tavSz = Math.min(1.75, Math.max(1, (H / Math.max(120, H - eltol[1] * 2)) * 0.82, 0.62 / (W / H) * (eltol[1] ? 0 : 1)));
    if (tura || (!eltol[0] && !eltol[1])) camera.clearViewOffset(); else camera.setViewOffset(W, H, eltol[0], eltol[1], W, H); camera.updateProjectionMatrix();
  }
  // a panel által takart terület (px): jobbra / alul
  function takaras(jobb, al) { eltol = [Math.round(jobb / 2), Math.round(al / 2)]; meretez(); }

  // ---- fő ciklus ----
  let ido = 0, utolso = 0, kepek = 0, lassu = 0, fut = true, fIdo = 0; const pv = V(0, 0, 0), pt = V(0, 0, 0), nez = V(0, 0, 0);
  function lepes(dt) {
    ido += dt; fenyLep(Math.min(1, dt * 1.3)); if (!opt.csendes) hullam(ido); viz.position.y = lerp(viz.position.y, arCel, Math.min(1, dt * 0.9));
    for (const f of felhok) { f.position.x += dt * 0.9; if (f.position.x > 210) f.position.x = -210; }
    for (let i = animok.length - 1; i >= 0; i--) { const a = animok[i]; a.t += dt / (a.lassu || 1); const k = Math.min(1, Math.max(0, a.t / 0.95)), e = opt.csendes ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); a.g.scale.y = Math.max(0.01, e) * (a.g.userData.alap || 1); if (k >= 1 || opt.csendes) { a.g.scale.y = a.g.userData.alap || 1; animok.splice(i, 1); } }
    for (let i = porok.length - 1; i >= 0; i--) { const m = porok[i], u = m.userData; u.t += dt; m.position.addScaledVector(u.v, dt); u.v.multiplyScalar(0.96); m.scale.multiplyScalar(1 - dt * 0.9); if (u.t > 1.6) { scene.remove(m); porok.splice(i, 1); } }
    for (const k of kerekek) k.rotation.z -= dt * 0.8;
    fustA.forEach((f, i) => { if (!fustok.length) { O.scale.setScalar(0); O.position.set(0, -50, 0); } else { f.t += dt * 0.16; if (f.t > 1) { f.t -= 1; f.k = (f.k + FN) | 0; } const p = fustok[(f.k * 7 + i) % fustok.length], s = Math.sin(f.t * Math.PI) * (0.28 + f.t * 0.55); O.position.set(p.x + f.t * 2.4 + Math.sin(f.e * 9 + f.t * 5) * 0.25, p.y + f.t * 4.6, p.z + (f.e - 0.5)); O.rotation.set(f.t * 2, f.e * 6, 0); O.scale.setScalar(s); } O.updateMatrix(); fustI.setMatrixAt(i, O.matrix); }); fustI.instanceMatrix.needsUpdate = true;
    for (const l of langok) { const s = l.userData.s * (0.75 + 0.35 * Math.sin(ido * 9 + l.userData.f)); l.scale.set(s, s * 2.6, s); } if (langok.length) tuzFeny.intensity = 220 + Math.sin(ido * 13) * 60;
    const latszik = Math.round(emberSzam * eletero * (bekes ? 1 : 0.3));
    emberek.forEach((m, i) => { if (i >= latszik) { O.position.set(0, -50, 0); O.scale.setScalar(0); } else { const g = SETA[m.u]; m.t += (dt * m.v) / g.L; if (g.zart) m.t = (m.t + 1) % 1; else if (m.t > 1 || m.t < 0) { m.t = Math.min(1, Math.max(0, m.t)); m.v *= -1; } g.getPoint(m.t, pv); g.getTangent(m.t, pt); O.position.set(pv.x - pt.z * m.o, mag_(pv.x, pv.z) + Math.abs(Math.sin(ido * 6 * Math.abs(m.v) + m.f)) * 0.07, pv.z + pt.x * m.o); O.rotation.set(0, Math.atan2(pt.x * m.v, pt.z * m.v), Math.sin(ido * 6 + m.f) * 0.05); O.scale.setScalar(1.12); } O.updateMatrix(); testI.setMatrixAt(i, O.matrix); fejI.setMatrixAt(i, O.matrix); }); testI.instanceMatrix.needsUpdate = fejI.instanceMatrix.needsUpdate = true;
    for (const s of szekerek) if (s.g.visible) { s.t = (s.t + dt * 0.011) % 1; const g = SETA[0]; g.getPointAt(s.t, pv); g.getTangentAt(s.t, pt); s.g.position.set(pv.x, mag_(pv.x, pv.z) + (pv.z > 27 ? 0.3 : 0), pv.z); s.g.rotation.y = Math.atan2(pt.x, pt.z); }
    komp.position.set(0, -0.55 + Math.sin(ido) * 0.05, folyoZ(0) + Math.sin(ido * 0.22) * 3.2);
    for (const h of hajok) { h.userData.x += dt * 2.2; if (h.userData.x > 140) h.userData.x = -140; const x = h.userData.x; h.position.set(x, -0.5 + Math.sin(ido * 1.3 + x) * 0.06, folyoZ(x) + 0.6); h.rotation.y = -Math.atan((folyoZ(x + 1) - folyoZ(x - 1)) / 2); }
    jelMat.opacity = 0.45 + Math.sin(ido * 3.2) * 0.2; jelolok.children.forEach((g, i) => g.children.forEach(c => { if (c.userData.lebeg) { c.position.y = 2.7 + Math.sin(ido * 2.4 + i) * 0.35; c.rotation.y = ido; } }));
    if (tura) { tura.t += dt / 34; if (tura.t >= 0.985) turaVege(); else { TURA.getPointAt(tura.t, camera.position); TURA.getPointAt(Math.min(1, tura.t + 0.035), nez); nez.y += 0.35; nez.lerp(pt.set(0, 4, 0), sima(0.78, 0.92, tura.t)); camera.lookAt(nez); return; } }
    if (rep) { rep.t += dt / rep.ido; const k = Math.min(1, rep.t), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cel.set(lerp(start.x, veg.x, e), lerp(start.y, veg.y, e), lerp(start.z, veg.z, e)); kam.az = lerp(start.az, veg.az, e); kam.pol = lerp(start.pol, veg.pol, e); kam.tav = lerp(start.tav, veg.tav, e) + Math.sin(k * Math.PI) * 5; if (k >= 1) rep = null; }
    else if (!opt.csendes && alapPasztazas) { hasznal = Math.max(0, hasznal - dt); if (!hasznal && !ujjak.size) kam.az += dt * 0.022; }
    kamFriss();
  }
  function kor(t) {
    if (!fut) return; requestAnimationFrame(kor); const dt = Math.min(0.06, (t - utolso) / 1000 || 0.016), nyers = t - utolso; utolso = t; lepes(dt); renderer.render(scene, camera);
    // gyenge gépen fokozatosan csökkenti a felbontást
    kepek++; if (nyers < 400) fIdo += nyers; if (kepek >= 50) { const atl = fIdo / kepek; kepek = 0; fIdo = 0; if (atl > 34 && pr > 0.8) { pr = Math.max(0.8, pr * 0.82); renderer.setPixelRatio(pr); meretez(); if (++lassu === 3) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; } } if (lassu >= 3) renderer.shadowMap.needsUpdate = true; }
  }
  feny('reggel', true); kamFriss(); meretez(); addEventListener('resize', meretez);
  if (window.ResizeObserver) { const meretFigyelo = new ResizeObserver(meretez); meretFigyelo.observe(canvas.parentElement); }

  function torol() {
    [...varos.children].forEach(c => { c.traverse(o => o.geometry && !Object.values(G).includes(o.geometry) && o.geometry.dispose()); varos.remove(c); }); for (const k in epuletek) delete epuletek[k]; toltott.length = animok.length = kerekek.length = 0; fustok = []; fal = null; hid = null; komp.visible = true; szellemG = null; hajok.forEach(h => scene.remove(h)); hajok.length = 0; vasar(false); tabor(false); tuz(0); arviz(false); jelol(); if (helyG) { scene.remove(helyG); helyG = null; } if (dombos) { dombos = 0; terepSzamol(); fakIgazit(); } tetoCserep = false; if (burkolt) { burkolt = false; rajzolTerep(); } szekerek.forEach(s => (s.g.visible = false)); bekes = true; eletero = 1; mag = 7; emberSzam = 14;
  }
  return {
    indit() { fut = true; utolso = performance.now(); requestAnimationFrame(kor); }, allj() { fut = false; }, lepes, rajzol: () => renderer.render(scene, camera), renderer,
    stil, gotika(x) { gotikus = !!x; }, ujra, portre, arviz, romos, rom: id => !!(epuletek[id] && epuletek[id].userData.rom), elet(x) { eletero = x; },
    feny, repul, epit, falEpit, hidEpit, hajozas, vasar, helyszin, tabor, tuz, nepesseg, jelol, elonezet, takaras, turaIndit, turaVege, zoom, torol, kamera: kam,
    forgat(d) { hasznal = 8; repul({ x: cel.x, y: cel.y, z: cel.z, az: kam.az + d }, 0.5); }, dol(d) { hasznal = 8; repul({ x: cel.x, y: cel.y, z: cel.z, pol: Math.min(1.42, Math.max(0.25, kam.pol + d)) }, 0.5); },
    telekhez(id, tav = 24) { const t = telek(id); repul({ x: t.x, y: 1.5, z: t.z, tav, pol: 1.05, az: t.ry + 0.55 }, 2); },
    burkol() { if (!burkolt) { burkolt = true; rajzolTerep(); } }, cserep(be) { tetoCserep = be; }, szekerek(be) { szekerek.forEach(s => (s.g.visible = be)); }, bekes(b) { bekes = b; },
    set katt(f) { onKatt = f; }, get turan() { return !!tura; }, get rajzok() { return renderer.info.render; }
  };
}
