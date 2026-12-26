// Anyagok: PBR-textúrák + csúcsszín-maszkok (AO, élkopás, folt), illetve a sütött csarnokfény.
import * as THREE from 'three';
export const EM=3,BK=1.4;                                  // a sütött irradiancia kódolási felső határa (hall.py: EM)
export const HALL={min:new THREE.Vector3(-15,0,-6.6),max:new THREE.Vector3(15,6.8,7.4),probe:new THREE.Vector3(.4,1.45,.1)};
export const TEX=['iron','steel','enamel','brass','alu','wood','floor','brick','struct','leather','rubber','denim','cotton','wool','skin','dirt','redbrick'];
// közös kapcsoló: 1 = udvari jelenet (nincs dobozvetített tükröződés és csarnoki fényesés)
export const OUT={value:0};
const ALIAS={rubber:{a:'rubber',n:'rubber',tint:[.70,.68,.63]},canvas:{a:'cotton',n:'cotton',tint:[.17,.158,.148]},concrete:{a:'floor',n:'floor',tint:[1.75,1.68,1.52]},redbrick:{a:'redbrick',n:'brick'}};
const N={iron:.55,steel:.22,enamel:.25,brass:.5,alu:.5,wood:.9,floor:.9,brick:1,struct:.6,leather:.7,rubber:.6,denim:.7,cotton:.5,wool:.8,skin:.22,canvas:.9,concrete:.8,redbrick:1,dirt:1};
const PLAIN={porcelain:{color:0xe9e4d8,roughness:.16},dark:{color:0x0b0b0b,roughness:.55},eye:{color:0xffffff,roughness:.08},pane:{color:0x4d5a60,roughness:.10,metalness:.72,envMapIntensity:1.0},leaf:{color:0x2c3a1c,roughness:.95},winlit:{color:0,emissive:0xcfd8dc,emissiveIntensity:.28},glass:{color:0x9fb0ad,roughness:.03,transparent:true,opacity:.17,depthWrite:false},lamp:{color:0xffffff,emissive:0xffa85c,emissiveIntensity:26,roughness:.4}};
// élkopás és por anyagonként: [csupasz fém aránya, por]
const WEAR={enamel:[.75,.5],struct:[.6,.7],iron:[.35,.5],steel:[.15,.15],brass:[.3,.15],alu:[.3,.4],wood:[.25,.5],leather:[.3,.15],canvas:[0,.35],concrete:[0,.3],redbrick:[0,.3],dirt:[0,0]};
export function makeMats(tex,q){
  const cache={};
  const get=(name,o={})=>{
    const key=name+JSON.stringify(o); if(cache[key])return cache[key];
    const cc=name==='enamel'&&!o.baked&&q.clearcoat, P=PLAIN[name], al=ALIAS[name]||{a:name,n:name}, cloth=['denim','cotton','wool'].includes(name);
    const p=P?{...P,metalness:0}:{map:tex[al.a+'_a'],normalMap:tex[al.n+'_n'],roughnessMap:tex[al.n+'_r'],metalnessMap:tex[al.n+'_r'],roughness:1,metalness:1,normalScale:new THREE.Vector2(N[name],-N[name])};
    if(cc)Object.assign(p,{clearcoat:1,clearcoatRoughness:.10}); if(cloth&&q.clearcoat)Object.assign(p,{sheen:.35,sheenRoughness:.7,sheenColor:new THREE.Color(.5,.5,.5)});
    if(name==='brass')p.color=new THREE.Color(.62,.56,.52);if(al.tint)p.color=new THREE.Color(...al.tint);if(o.tint)p.color=new THREE.Color(...o.tint);
    const m=new (cc||(cloth&&q.clearcoat)?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)(p); m.name=name; m.vertexColors=!o.noColor;
    if(o.lm){m.lightMap=tex['lm_'+name];m.lightMap.channel=1;m.vertexColors=false}
    if(cloth||name==='leather'&&o.worker||name==='rubber'||name==='canvas'||name==='glass')m.side=THREE.DoubleSide;
    patch(m,name,o); return cache[key]=m;
  };
  get.cache=cache; return get;
}
function patch(m,name,o){
  const w=WEAR[name]||[0,.2];
  m.customProgramCacheKey=()=>name+JSON.stringify(o);
  m.onBeforeCompile=s=>{s.uniforms.uOut=OUT;
    const cen=c=>c.replace(/varying vec([34]) vColor/g,'centroid varying vec$1 vColor');s.vertexShader=s.vertexShader.replace('#include <color_pars_vertex>',cen(THREE.ShaderChunk.color_pars_vertex)).replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>',`#include <project_vertex>
      vec4 wp_=vec4(transformed,1.); 
      #ifdef USE_INSTANCING
      wp_=instanceMatrix*wp_;
      #endif
      vWP=(modelMatrix*wp_).xyz;`);
    let f=s.fragmentShader.replace('#include <color_pars_fragment>',cen(THREE.ShaderChunk.color_pars_fragment)).replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform float uOut;\n'+BOX);
    // dobozvetített tükröződés: az ablakok a helyükön csillannak
    f=f.replace('#include <envmap_physical_pars_fragment>',THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/envMapRotation \* reflectVec/g,'envMapRotation * boxProject(reflectVec)'));
    const sk=name==='skin',eye=name==='eye';
    if(o.baked){
      f=f.replace('#include <color_fragment>','').replace('#include <lights_fragment_maps>',(o.lm?THREE.ShaderChunk.lights_fragment_maps.replace('lightMapTexel.rgb * lightMapIntensity',`lightMapTexel.rgb*lightMapTexel.rgb*${(EM*BK).toFixed(2)}`):'#include <lights_fragment_maps>\nirradiance+=clamp(vColor.rgb*vColor.rgb,0.,1.)*'+(EM*BK).toFixed(2)+';')+`
        iblIrradiance=vec3(0.); radiance*=clamp(dot(irradiance,vec3(.333))*2.6,.12,1.);`);
      // a fal síkjában az árnyéktérkép már nem elég pontos
      f=f.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{float k_=smoothstep(-6.45,-6.15,vWP.z);reflectedLight.directDiffuse*=k_;reflectedLight.directSpecular*=k_;}');
      f=f.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        ${name==='floor'?'float bg=sin(vWP.x*.9+sin(vWP.z*.7)*1.6)*sin(vWP.z*.8+sin(vWP.x*.5)*1.3); diffuseColor.rgb*=.92+.16*bg; roughnessFactor=clamp(roughnessFactor-.10*smoothstep(.1,.9,bg),.24,1.); float lane=1.-smoothstep(.7,1.5,abs(vWP.z)); diffuseColor.rgb*=1.-.35*lane;':''}`);
    }else{
      f=f.replace('#include <color_fragment>',eye||sk?'':'').replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        ${m.vertexColors?(o.worker?'float vAO=.5+.5*vColor.r':'float vAO=vColor.r')+',vW=vColor.g,vV=vColor.b;':'float vAO=1.,vW=0.,vV=.5;'}
        ${sk?`diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.62,.60),vV*.55); float hr=.55+.45*sin(vMapUv.x*260.+sin(vMapUv.y*40.)*3.)*sin(vMapUv.y*90.); float hm=smoothstep(.12,.75,vW+(hr-.55)*.35*step(.02,vW)); diffuseColor.rgb=mix(diffuseColor.rgb,uHair*(.55+.6*hr),hm); roughnessFactor=mix(roughnessFactor,.62,hm);`:''}
        ${eye?`diffuseColor.rgb=mix(vec3(.62,.57,.52),vec3(.10,.075,.045),vW); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),vV);`:''}
        ${!sk&&!eye&&!P0(name)?`float gN=${m.map?'fract(dot(texture2D(map,vMapUv*2.3).rgb,vec3(3.1,2.7,1.9)))':'.5'}; float ed=smoothstep(.45,1.,vW+(texture2D(roughnessMap,vRoughnessMapUv*1.7).g-.5)*1.1)*${w[0].toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,${name==='wood'?'diffuseColor.rgb*1.7':name==='leather'?'vec3(.17,.10,.06)':name==='brass'?'vec3(.86,.64,.32)':'vec3(.40,.385,.36)'},ed); ${['enamel','struct','iron'].includes(name)?'metalnessFactor=mix(metalnessFactor,.9,ed); roughnessFactor=mix(roughnessFactor,.42,ed);':''}
        ${name==='dirt'?`{float b1=sin(vWP.x*.31+sin(vWP.z*.23)*2.1)*sin(vWP.z*.27+sin(vWP.x*.19)*1.7);diffuseColor.rgb*=.90+.17*b1;float d=min(abs(abs(vWP.z)-.71),abs(abs(vWP.z+10.)-.71));float d4=abs(abs(vWP.z-4.)-.71);float rc=abs(abs(length(vWP.xz-vec2(33.,-5.))-5.)-.71);d=vWP.x>33.?rc:d;d=min(d,d4);float tr=smoothstep(.13,.03,d)*(.55+.45*sin(vWP.x*3.1+vWP.z*2.3));diffuseColor.rgb*=1.-.26*tr;float rd=smoothstep(43.8,44.6,vWP.x)*smoothstep(55.,54.,vWP.x);diffuseColor.rgb*=1.-.16*rd;}`:''} float grime=(1.-vAO)*(1.-vAO); diffuseColor.rgb*=1.-.55*grime; roughnessFactor=mix(roughnessFactor,.55,grime*.5);`:''}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        ${sk||eye?'':`{float up=transformNormalByInverseViewMatrix(normal,viewMatrix).y; float d=smoothstep(.55,1.,up)*${w[1].toFixed(2)}*(.35+.65*vV)*.34; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.175,.14),d); metalnessFactor*=1.-d; roughnessFactor=mix(roughnessFactor,.9,d);}`}`)
      .replace('#include <aomap_fragment>',`float oa=vAO; ${m.roughnessMap?'oa*=mix(1.,texelRoughness.r,.7);':''}
        // a csarnok alja felé kevesebb az égfény
        oa*=mix(mix(.62,1.,smoothstep(0.,1.1,vWP.y)),1.,uOut);
        reflectedLight.indirectDiffuse*=oa; {float nv=saturate(dot(geometryNormal,geometryViewDir)); float so=computeSpecularOcclusion(nv,oa,material.roughness); reflectedLight.indirectSpecular*=so;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=so;
        #endif
        #ifdef USE_SHEEN
        sheenSpecularIndirect*=oa;
        #endif
        }`);
      if(sk){f=f.replace('#include <common>','uniform vec3 uHair;\n#include <common>');s.uniforms.uHair={value:new THREE.Color(...(o.hair||[.035,.022,.014]))};
        // bőr alatti fényszóródás közelítése: vöröses árnyékhatár
        f=f.replace('vec3 totalDiffuse =','reflectedLight.indirectDiffuse*=vec3(1.10,1.,.96); vec3 totalDiffuse =')}
    }
    s.fragmentShader=f;
  };
}
const P0=n=>n in PLAIN;
const v3=v=>`vec3(${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)})`;
const BOX=`vec3 boxProject(vec3 d){vec3 r=normalize(d); if(uOut>.5)return r; vec3 a=(${v3(HALL.max)}-vWP)/r,b=(${v3(HALL.min)}-vWP)/r; vec3 m=max(a,b); float t=max(min(min(m.x,m.y),m.z),0.); return vWP+r*t-${v3(HALL.probe)};}`;
