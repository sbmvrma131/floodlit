// The 3D side of Seven Shots: stadium, ball, striker, keeper, cameras, post effects.
// Units are metres. The penalty spot is the origin, the goal line is z = -11.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createPeople } from './people.js?v=12';
import { DEFAULT_LOOK } from './look.js?v=12';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = {
  io: t => t * t * (3 - 2 * t),
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  lin: t => t,
};
const GOAL_Z = -11, POST = 3.66, BAR = 2.44, R = 0.15;
const SPOT = V(0, R, 0);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createStage(canvas, { calm = false, on = () => {}, look = {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 900);
  const U = { gust: { value: new THREE.Vector4(0, 0, 1, 0) }, t: { value: 0 }, night: { value: 0 }, hype: { value: 0.12 } };

  /* ---------- sky ---------- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,night;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){return n(p)*.5+n(p*2.1)*.28+n(p*4.3)*.15+n(p*9.)*.07;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 dusk=mix(vec3(1.,.36,.16),vec3(.93,.30,.33),smoothstep(0.,.16,y));
        dusk=mix(dusk,vec3(.24,.22,.42),smoothstep(.12,.42,y));dusk=mix(dusk,vec3(.03,.13,.24),smoothstep(.35,.95,y));
        vec3 dark=mix(vec3(.07,.10,.17),vec3(.008,.02,.045),smoothstep(0.,.5,y));
        vec2 q=v.xz/(v.y+.18);vec2 dr=vec2(t*.022,t*.009);float w=fbm(q*1.3+dr*1.6);float c=smoothstep(.40,.86,fbm(q*vec2(1.0,2.1)+dr+w*.55));float c2=smoothstep(.40,.86,fbm(q*vec2(1.0,2.1)+dr+w*.55+vec2(-.09,.13)));
        float sun=pow(max(dot(v,normalize(vec3(-.35,.1,-1.))),0.),18.);
        dusk+=vec3(1.,.5,.2)*sun*.8;dusk=mix(dusk,mix(vec3(1.,.55,.40),vec3(.34,.22,.38),smoothstep(.05,.5,y)),c*.7);dusk+=vec3(1.,.62,.40)*max(0.,c-c2)*.55;
        dark+=vec3(.16,.12,.10)*exp(-y*9.);                                         // glow of the city
        dark=mix(dark,vec3(.085,.10,.145)+vec3(.10,.09,.08)*exp(-y*5.),c*.75);dark+=vec3(.10,.12,.17)*max(0.,c-c2);
        vec3 md=normalize(vec3(.62,.52,-1.));float mo=dot(v,md);dark+=(vec3(.95,.96,1.)*smoothstep(.99965,.99978,mo)*(.75+.25*n(v.xy*160.))+vec3(.30,.36,.50)*pow(max(mo,0.),420.)+vec3(.07,.09,.14)*pow(max(mo,0.),40.))*(1.-c*.7);
        vec2 g=floor(v.xz/(v.y+.4)*190.);float s=step(.9955,h(g))*(.45+.55*sin(t*(1.5+h(g)*4.)+h(g+3.)*30.));
        float ap=fract(t*.011);vec3 pd=normalize(vec3(mix(-1.6,1.6,ap),.62,-1.));float pl=smoothstep(.999985,.999998,dot(v,pd))*step(.5,fract(t*1.3));dark+=vec3(4.,.7,.5)*pl; // a plane going over
        vec3 col=mix(dusk,dark,night)+s*smoothstep(.45,1.,night)*(1.-c)*.8*smoothstep(.1,.4,y);
        gl_FragColor=vec4(col,1.);}`,
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0x9a4a48, 45, 210);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0xffb59a, 0x23402c, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xff8a4c, 2.4); sun.position.set(-14, 7, -34); scene.add(sun);
  const caster = (l, x, y, z, size) => { l.position.set(x, y, z); l.target.position.set(0, 0, -4); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -.0004; l.shadow.normalBias = .02; l.shadow.radius = 2.5; Object.assign(l.shadow.camera, { left: -10, right: 10, top: 11, bottom: -11, near: 5, far: 48 }); scene.add(l, l.target); return l; };
  const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const flood = caster(new THREE.DirectionalLight(0xfff6ea, 1), -12, 20, 14, small ? 1024 : 2048), rim = caster(new THREE.DirectionalLight(0xe6f0ff, 1.5), 13, 19, -21, small ? 512 : 1024);
  const fill = new THREE.DirectionalLight(0xcfe4ff, 0); fill.position.set(18, 14, 16); scene.add(fill);
  { // what the shiny things reflect: a dark bowl, four banks of floodlights, the grass
    const e = new THREE.Scene(); e.background = C('#141c2c'); const lamp = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .97, k * .9), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    lamp(-30, 26, -22, 11, 9, 26); lamp(30, 26, -22, 11, 9, 26); lamp(-30, 26, 26, 11, 9, 20); lamp(30, 26, 26, 11, 9, 20); lamp(0, 9, -34, 46, 5, .9); lamp(-36, 9, 0, 46, 5, .7); lamp(36, 9, 0, 46, 5, .7);
    const g = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({ color: 0x24401f })); g.rotation.x = -Math.PI / 2; g.position.y = -2; e.add(g); const pg = new THREE.PMREMGenerator(renderer); scene.environment = pg.fromScene(e, .02).texture; pg.dispose();
  }
  const blast = new THREE.PointLight(0xff6a30, 0, 14, 1.6); scene.add(blast);

  /* ---------- pitch ---------- */
  const turf = canvasTex(1024, 1024, (g, w, h) => { // two mown stripes, clumps and single blades
    g.fillStyle = '#48713a'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#3a6130'; g.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h, q = 12 + Math.random() * 46; for (const dx of [-w, 0, w]) { const c = g.createRadialGradient(x + dx, y, 0, x + dx, y, q); const a = Math.random() < .5 ? '30,48,18' : '118,128,62'; c.addColorStop(0, `rgba(${a},.10)`); c.addColorStop(1, `rgba(${a},0)`); g.fillStyle = c; g.fillRect(x + dx - q, y - q, q * 2, q * 2); } }
    for (let i = 0; i < 90000; i++) { const v = Math.random(); g.fillStyle = v < .5 ? 'rgba(16,30,10,.30)' : v < .93 ? 'rgba(128,156,84,.20)' : 'rgba(178,168,104,.28)'; g.fillRect(Math.random() * w, Math.random() * h, 1.3, 3 + Math.random() * 4); }
  }, true);
  turf.repeat.set(16, 12); turf.offset.set(0, .22);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 132), new THREE.MeshStandardMaterial({ map: turf, bumpMap: turf, bumpScale: 2.2, roughness: .96, envMapIntensity: .25 }));
  ground.rotation.x = -Math.PI / 2; ground.position.z = 41; ground.receiveShadow = true; scene.add(ground);
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f8f2, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 });
  const line = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), white); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); m.receiveShadow = true; scene.add(m); };
  line(0, GOAL_Z, 68, .12); line(-34, 41.5, .12, 105); line(34, 41.5, .12, 105); line(0, 41.5, 68, .12);
  line(-20.15, -2.75, .12, 16.5); line(20.15, -2.75, .12, 16.5); line(0, 5.5, 40.3, .12);
  line(-9.16, -8.25, .12, 5.5); line(9.16, -8.25, .12, 5.5); line(0, -5.5, 18.3, .12);
  const arc = new THREE.Mesh(new THREE.RingGeometry(9.09, 9.21, 48, 1, Math.PI * 1.205, Math.PI * .59), white);
  arc.rotation.x = -Math.PI / 2; arc.position.y = .012; scene.add(arc);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(.13, 20), white); dot.rotation.x = -Math.PI / 2; dot.position.y = .013; scene.add(dot);

  // Real depth in the grass: thin slices stacked from root to tip, each showing only the blades that reach that high. They bend with the wind.
  const LAYERS = small ? 6 : 11, lawnG = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(34, 30, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -2.5); lawnG.index = p.index; lawnG.attributes = { ...p.attributes }; lawnG.setAttribute('sl', new THREE.InstancedBufferAttribute(Float32Array.from({ length: LAYERS }, (_, i) => (i + 1) / LAYERS), 1)); lawnG.instanceCount = LAYERS; }
  const lawnM = new THREE.MeshLambertMaterial({ map: turf, envMap: null }); lawnM.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tt: U.t, gust: U.gust });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sl;varying float vS;varying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=sl*.034;vS=sl;vG=transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS;varying vec3 vG;uniform float tt;uniform vec4 gust;
      float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `
        float dc=distance(cameraPosition,vG);float fade=smoothstep(13.,4.,dc);if(fade<=0.)discard;
        vec2 wd=vec2(.8,.6)*(.004+.012*gn(vG.xz*.35-vec2(tt*1.1,tt*.7)))+vec2(sin(tt*7.+vG.x*9.),cos(tt*6.+vG.z*8.))*.0011;
        vec2 aw=vG.xz-gust.xy;float gd=length(aw);float gf=gust.w*exp(-gd*gd/(gust.z*gust.z));wd+=aw/max(gd,.05)*gf*.03;
        vec2 gp=vG.xz-wd*vS*vS;vec2 cell=floor(gp*150.);float r1=gh(cell),r2=gh(cell+71.);vec2 lc=fract(gp*150.)-.5-(vec2(r2,gh(cell+13.))-.5)*.45;
        float tall=(.45+.55*r1)*(1.-min(.7,gf*.6));float keep=(1.-vS/tall)*.62;if(vS>tall||length(lc)>keep+.02||gh(cell+floor(vS*40.))>fade*1.3+.05)discard;
        vec2 tuv=vec2((vG.x+65.)/130.,1.-(vG.z+25.)/132.)*vec2(16.,12.)+vec2(0.,.22);vec4 tc=texture2D(map,tuv);
        diffuseColor.rgb*=tc.rgb*mix(.34,1.62,vS)*mix(vec3(.86,.94,.80),vec3(1.22,1.14,.86),r2*r2);`);
  };
  const lawn = new THREE.Mesh(lawnG, lawnM); lawn.receiveShadow = true; lawn.frustumCulled = false; scene.add(lawn);

  /* ---------- goal and net ---------- */
  const post = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, metalness: .1, emissive: 0xffffff, emissiveIntensity: .12 });
  const tube = (a, b, r = .06) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 14), post); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; scene.add(m); return m; };
  tube(V(-POST, 0, GOAL_Z), V(-POST, BAR, GOAL_Z)); tube(V(POST, 0, GOAL_Z), V(POST, BAR, GOAL_Z)); const bar = tube(V(-POST - .06, BAR, GOAL_Z), V(POST + .06, BAR, GOAL_Z));
  const NZ = GOAL_Z - 2.1;
  for (const s of [-1, 1]) { tube(V(s * POST, BAR, GOAL_Z), V(s * POST, BAR, GOAL_Z - 1), .025); tube(V(s * POST, BAR, GOAL_Z - 1), V(s * POST, 0, NZ), .025); }
  const netTex = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.moveTo(0, 0); g.lineTo(0, 64); g.moveTo(0, 64); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(64, 64); g.stroke(); }, true);
  const netU = { map: { value: netTex }, hit: { value: V(0, 1, NZ) }, ht: { value: 9 }, hs: { value: 0 }, night: U.night, t: U.t };
  const netM = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: netU,
    vertexShader: `uniform vec3 hit;uniform float ht,hs,t;varying vec2 u;varying float b;void main(){u=uv;vec3 p=position;float d=distance(p,hit);
      float e=smoothstep(0.,.35,p.y)*smoothstep(0.,.5,abs(p.z-(${GOAL_Z.toFixed(1)})));
      float w=hs*exp(-d*d*.32)*(exp(-ht*1.6)*cos(ht*7.)*.55+.45*exp(-ht*.7))*smoothstep(0.,.07,ht);
      float rip=hs*.12*sin(d*5.-ht*16.)*exp(-ht*2.)*exp(-d*.4);
      p.z-=(w+rip)*e;p.y+=w*.12*e;p.x+=sin(t*1.3+p.y*2.)*.008*e;b=abs(w);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D map;uniform float night;varying vec2 u;varying float b;void main(){float a=texture2D(map,u).a;gl_FragColor=vec4(mix(vec3(.95,.84,.78),vec3(.85,.95,1.),night)*(1.+b*.7),a*.72);}`,
  });
  const quad = (a, b, c, d, nx, ny, ru, rv) => { // a-b top edge, c-d bottom edge
    const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = .5 - p.getY(i); const T = a.clone().lerp(b, u), B = c.clone().lerp(d, u); T.lerp(B, v); p.setXYZ(i, T.x, T.y, T.z); uv.setXY(i, u * ru, v * rv); }
    const m = new THREE.Mesh(g, netM); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  };
  const a1 = V(-POST, BAR, GOAL_Z), a2 = V(POST, BAR, GOAL_Z), b1 = V(-POST, BAR, GOAL_Z - 1), b2 = V(POST, BAR, GOAL_Z - 1), c1 = V(-POST, 0, NZ), c2 = V(POST, 0, NZ);
  quad(b1, b2, c1, c2, 48, 20, 46, 17); quad(a1, a2, b1, b2, 40, 6, 46, 6);
  quad(a1, b1, V(-POST, 0, GOAL_Z), c1, 12, 16, 9, 16); quad(a2, b2, V(POST, 0, GOAL_Z), c2, 12, 16, 9, 16);

  /* ---------- stands, crowd ---------- */
  const concrete = new THREE.MeshStandardMaterial({ color: 0x25303a, roughness: 1 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x2a3a45, roughness: .8 });
  const strip = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ROWS = 16, seats = [];
  const stand = (cx, cz, len, rot, roof = true, base = 0, set = 0, rows = ROWS) => {
    const g = new THREE.Group(); g.rotation.y = rot; g.position.set(cx, base, cz).addScaledVector(V(Math.sin(rot), 0, Math.cos(rot)), -set); scene.add(g); g.updateMatrixWorld();
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
    add(new THREE.BoxGeometry(len, 1.3, .4), concrete, 0, .65, 0);
    const D = rows * .95, H = rows * .6, L = Math.hypot(D, H);
    add(new THREE.BoxGeometry(len, .3, L), concrete, 0, 1 + H / 2 - .15, -D / 2, Math.atan2(H, D));
    const up = roof ? 11 : 2; add(new THREE.BoxGeometry(len, H + up, .6), roofM, 0, (H + up) / 2, -D - .6);
    if (roof) add(new THREE.BoxGeometry(len, .55, D * .95), roofM, 0, H + 8.6, -D * .55, -.1);
    if (roof) add(new THREE.BoxGeometry(len, .16, .16), strip, 0, H + 7.55, -D * .09);
    for (let r = 0; r < rows; r++) for (let x = -len / 2 + .5; x < len / 2; x += .74) {
      if (Math.abs(((x + 200) % 14) - 7) < .55 || Math.random() < .05) continue;
      seats.push(g.localToWorld(V(x + (Math.random() - .5) * .2, 1.25 + r * .6, -r * .95 - .35)).toArray().concat(rot));
    }
  };
  stand(0, -20.5, 78, 0, false); stand(-43, 38, 108, Math.PI / 2, false); stand(43, 38, 108, -Math.PI / 2, false); stand(0, 103, 78, Math.PI, false);
  for (const [x, z, l, a] of [[-43, 38, 108, Math.PI / 2], [43, 38, 108, -Math.PI / 2], [0, 103, 78, Math.PI]]) stand(x, z, l, a, true, 11.2, 13.5, 12);
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[seats[i], seats[j]] = [seats[j], seats[i]]; }
  // Twelve real-looking fans, each filmed for eight frames of motion capture: four clapping, four cheering.
  const fans = new THREE.TextureLoader().load(new URL('./models/crowd.webp', import.meta.url).href); fans.colorSpace = THREE.NoColorSpace; fans.anisotropy = 4;
  const manG = new THREE.InstancedBufferGeometry(); manG.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); manG.setIndex([0, 1, 2, 0, 2, 3]);
  { const o = new Float32Array(seats.length * 4), k = new Float32Array(seats.length); seats.forEach((s, i) => { o.set([s[0], s[1] - .1, s[2], Math.random()], i * 4); k[i] = Math.random(); });
    manG.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); manG.setAttribute('k', new THREE.InstancedBufferAttribute(k, 1)); manG.instanceCount = seats.length; }
  const club = { value: C('#e8392b') }, club2 = { value: C('#14161c') };
  const crowd = new THREE.Mesh(manG, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, map: { value: fans }, club, club2, fogC: { value: C('#000') } },
    vertexShader: `attribute vec4 o;attribute float k;uniform float t,hype,night;varying vec2 u;varying vec2 cell;varying float fd,fl,tint,li;varying vec3 lc;
      void main(){float r=o.w;float go=smoothstep(r*.8,r*.8+.22,hype);
      float wave=smoothstep(.93,1.,sin(o.x*.09+o.z*.05-t*.55));go=max(go,wave*step(.25,fract(r*3.7))); // a slow wave keeps going round the ground
      float beat=sin(t*(4.4+r*2.)+r*40.),up=max(0.,beat);vec3 w=o.xyz;vec2 side=normalize(vec2(cameraPosition.z-w.z,-(cameraPosition.x-w.x)));float sz=.94+.12*fract(k*31.);
      float x=position.x*1.446*sz*(fract(k*57.)<.5?-1.:1.);w.xz+=side*x;w.y+=position.y*2.35*sz-.25+up*go*.30+sin(t*1.6+r*30.)*.012;w.x+=sin(t*(1.+r)+r*50.)*.035;
      float who=floor(k*12.);float sp=mix(3.+r*3.,6.+r*4.,go);float f=floor(mod(t*sp+r*20.,6.));f=f>3.5?6.-f:f;float clap=step(.42,fract(r*13.+floor(t*.12+r*5.)*.37));
      float row=go>.5?4.+f:clap>.5?f:0.;u=vec2((who+position.x+.5)/12.,1.-(row+1.-position.y)/8.);cell=vec2(position.x,position.y);tint=step(.40,fract(k*91.));
      li=.46+.26*fract(k*17.);li*=1.-.30*smoothstep(3.,24.,o.y);lc=mix(vec3(1.05,.70,.58),vec3(.92,.97,1.06),night);
      float tw=floor(t*7.+r*90.);fl=step(1.-.006*hype-.0008,fract(sin(tw*12.9+r*781.)*4375.));
      vec4 mv=viewMatrix*vec4(w,1.);fd=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 fogC,club,club2;varying vec2 u;varying vec2 cell;varying float fd,fl,tint,li;varying vec3 lc;
      void main(){vec4 c=texture2D(map,u);if(c.a<.42)discard;vec3 a=c.rgb/max(c.a,.6);a*=a;
      float mx=max(a.r,max(a.g,a.b)),mn=min(a.r,min(a.g,a.b));float skin=step(.10,a.r-a.b)*step(a.g,a.r)*step(.12,a.r);
      float shirt=tint*smoothstep(.42,.45,cell.y)*(1.-smoothstep(.735,.75,cell.y))*(1.-skin*.9);float l=dot(a,vec3(.3,.6,.1));vec3 cc=li>.86?club2:club;a=mix(a,cc*(.16+l*1.35),shirt*.9);
      a*=li*lc*mix(.5,1.,smoothstep(.2,.62,cell.y));float f=fl*(1.-smoothstep(.0,.05,length(vec2(cell.x,(cell.y-.66)*2.))));
      gl_FragColor=vec4(mix(a,fogC,smoothstep(45.,210.,fd)*.8)+f*vec3(7.),1.);}`,
  }));
  crowd.frustumCulled = false; scene.add(crowd);

  /* ---------- big screen and flags ---------- */
  const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 432; const sg = scr.getContext('2d'), scrT = new THREE.CanvasTexture(scr); scrT.colorSpace = THREE.SRGBColorSpace; scrT.anisotropy = 4;
  const info = { score: 0, shot: 0, of: 7, r: [], name: 'YOU', num: '7', c1: '#e8392b', c2: '#14161c', msg: '', at: 0 }; let shown = 0, scrClock = 0;
  const drawScreen = t => { const g = sg, w = 1024, h = 432, k = Math.min(1, (t - info.at) / .5); shown += (info.score - shown) * .25; if (Math.abs(info.score - shown) < .6) shown = info.score;
    g.fillStyle = '#080c16'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : info.c1 + '26'; const x = ((i * 190 + t * 70) % 1710) - 340; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 190, 0); g.lineTo(x + 300, 0); g.lineTo(x + 110, h); g.fill(); }
    g.textBaseline = 'middle';
    if (info.msg && t - info.at < 4.5) { const p = .5 + .5 * Math.sin(t * 9); g.fillStyle = info.c1; g.fillRect(0, h * .2, w * (1 - (1 - k) ** 3), h * .6); g.font = '400 210px Shirt, Impact'; g.textAlign = 'center'; g.fillStyle = `rgba(255,255,255,${.75 + .25 * p})`; const m = g.measureText(info.msg).width; g.save(); g.translate(w / 2 + (1 - k) * 500, h / 2 + 12); g.scale(Math.min(1, 940 / m), 1); g.fillText(info.msg, 0, 0); g.restore(); }
    else { g.textAlign = 'left'; g.font = '400 66px Shirt, Impact'; g.fillStyle = '#fff'; g.fillText(`${info.num}  ${info.name}`.toUpperCase(), 48, 72); g.fillStyle = info.c1; g.fillRect(48, 114, 928, 6); g.fillStyle = '#fff'; g.font = '400 220px Shirt, Impact'; g.fillText(String(Math.round(shown)), 44, 240); g.textAlign = 'right'; g.font = '400 60px Shirt, Impact'; g.fillStyle = '#9fb0cc'; g.fillText(info.of ? `SHOT ${Math.min(info.shot + 1, info.of)}/${info.of}` : 'SEVEN SHOTS', 976, 190);
      const n = info.of || 7; for (let i = 0; i < n; i++) { const v = info.r[i], bh = v == null ? 0 : 14 + v * 14, x = 560 + i * 60; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, 262, 46, 90); g.fillStyle = v ? '#ffd257' : '#ff5436'; g.fillRect(x, 352 - bh, 46, bh); if (i === info.shot) { g.strokeStyle = `rgba(255,255,255,${.5 + .5 * Math.sin(t * 5)})`; g.lineWidth = 5; g.strokeRect(x - 3, 259, 52, 96); } }
      g.fillStyle = '#e8edf7'; g.font = '400 34px Shirt, Impact'; g.textAlign = 'left'; const s = 'A NEW QUIZ EVERY NIGHT   ·   SAY WHAT NOBODY ELSE SAYS   ·   SEVEN SHOTS   ·   ', m = g.measureText(s).width; for (let x = -((t * 90) % m); x < w; x += m) g.fillText(s, x, 402); }
    scrT.needsUpdate = true; };
  { const m = new THREE.MeshBasicMaterial({ map: scrT, toneMapped: true, color: new THREE.Color(1.02, 1.02, 1.05) }); const p = new THREE.Mesh(new THREE.PlaneGeometry(24, 10.1), m); p.position.set(0, 17.6, -37.2); p.rotation.x = .1; scene.add(p);
    const f = new THREE.Mesh(new THREE.BoxGeometry(25.4, 11.4, 1.2), roofM); f.position.set(0, 17.6, -38); f.rotation.x = .1; scene.add(f); for (const x of [-9, 9]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 14, 8), roofM); l.position.set(x, 7, -38); scene.add(l); } }
  const flagU = { t: U.t, club, club2, hype: U.hype, night: U.night }, flagN = 20, flagG = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1, 12, 5).translate(.5, 0, 0); flagG.index = p.index; flagG.attributes = { ...p.attributes }; const o = new Float32Array(flagN * 4); for (let i = 0; i < flagN; i++) { const s = seats[(i * 97) % seats.length], b = i < 12; const row = b ? (Math.random() * 14 | 0) : 0; o.set(b ? [-36 + Math.random() * 72, 3.6 + row * .6, -21 - row * .95, Math.random()] : [s[0], s[1] + 2.4, s[2], Math.random()], i * 4); } o.set([-34, 1.35, GOAL_Z, .001], 0); o.set([34, 1.35, GOAL_Z, .002], 4); flagG.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); flagG.instanceCount = flagN; }
  const flags = new THREE.Mesh(flagG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: flagU, vertexShader: `attribute vec4 o;uniform float t,hype;varying vec2 u;varying float s;varying float k;
      void main(){float corner=step(o.w,.003);k=o.w;u=vec2(position.x,position.y+.5);float sz=mix(1.1+o.w*1.1,.55,corner);vec3 p=vec3(position.x*sz*1.45,position.y*sz,0.);float a=t*(5.+o.w*2.)-position.x*5.+o.w*40.;p.z+=sin(a)*.22*position.x*sz;p.y+=sin(a*.7+1.)*.10*position.x*sz-position.x*position.x*.12*sz;s=cos(a);
      float sw=(1.-corner)*sin(t*(1.6+o.w*1.4+hype*1.5)+o.w*30.)*(.45+hype*.5);float c=cos(sw),d=sin(sw);p.xy=mat2(c,d,-d,c)*(p.xy+vec2(0.,(1.-corner)*.9));gl_Position=projectionMatrix*viewMatrix*vec4(p+o.xyz,1.);}`,
    fragmentShader: `uniform vec3 club,club2;uniform float night;varying vec2 u;varying float s;varying float k;void main(){float m=k<.35?step(.5,fract(u.y*2.5)):k<.7?step(.5,u.x):step(abs(u.y-u.x),.22);vec3 c=mix(club,club2,m);if(k<.003)c=vec3(1.,.82,.1);gl_FragColor=vec4(c*(.62+.30*s)*mix(vec3(1.,.75,.62),vec3(1.),night),1.);}` }));
  flags.frustumCulled = false; scene.add(flags);
  for (const x of [-34, 34]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); m.position.set(x, .8, GOAL_Z); scene.add(m); }

  /* ---------- boards ---------- */
  const boardT = canvasTex(4096, 64, (g, w, h) => {
    const items = [['SEVEN SHOTS', '#ff5436', '#fff'], ['A NEW QUIZ EVERY NIGHT', '#fff', '#0e2027'], ['FREE TO PLAY', '#0f4a52', '#fff'], ['SAY WHAT NOBODY ELSE SAYS', '#ffd257', '#0e2027']];
    items.forEach(([s, bg, fg], i) => { g.fillStyle = bg; g.fillRect(i * w / 4, 0, w / 4, h); g.fillStyle = fg; g.font = '800 50px "Saira Extra Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, (i + .5) * w / 4, h / 2 + 3); });
  }, true);
  const boardM = new THREE.MeshBasicMaterial({ map: boardT }); boardM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 led=fract(vMapUv*vec2(1600.,24.))-.5;float px=1.-clamp(length(fwidth(vMapUv*vec2(1600.,24.)))*1.2,0.,1.);diffuseColor.rgb*=mix(1.,1.45*smoothstep(.55,.2,length(led)),px);'); };
  const board = (x, z, w, ry) => { const g = new THREE.PlaneGeometry(w, .95); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 60.8); const m = new THREE.Mesh(g, boardM); m.position.set(x, .5, z); m.rotation.y = ry; scene.add(m); };
  board(0, -17, 70, 0); board(-38, 38, 108, Math.PI / 2); board(38, 38, 108, -Math.PI / 2); board(0, 98, 70, Math.PI);

  /* ---------- floodlight towers ---------- */
  const lampT = canvasTex(128, 160, (g, w, h) => { g.fillStyle = '#0a0f12'; g.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const cx = 16 + x * 32, cy = 16 + y * 32, r = g.createRadialGradient(cx, cy, 1, cx, cy, 14); r.addColorStop(0, '#fff'); r.addColorStop(.7, '#fff6dc'); r.addColorStop(1, '#55503f'); g.fillStyle = r; g.beginPath(); g.arc(cx, cy, 13, 0, 7); g.fill(); } });
  const glowT = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.08, 'rgba(255,250,235,.6)'); r.addColorStop(.2, 'rgba(255,245,215,.2)'); r.addColorStop(.45, 'rgba(255,240,205,.06)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const towers = [];
  [[-41, -27], [41, -27], [-41, 108], [41, 108]].forEach(([x, z], i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .7, 36, 8), roofM); pole.position.set(x, 18, z); scene.add(pole);
    const lm = new THREE.MeshBasicMaterial({ map: lampT, color: 0x222222 }), head = new THREE.Mesh(new THREE.PlaneGeometry(9, 11), lm); head.position.set(x, 38, z); head.lookAt(0, 0, z < 0 ? 0 : 60); scene.add(head);
    const back = new THREE.Mesh(new THREE.BoxGeometry(9.4, 11.4, .5), roofM); back.position.copy(head.position); back.quaternion.copy(head.quaternion); back.translateZ(-.35); scene.add(back);
    const gm = new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }), glow = new THREE.Sprite(gm); glow.scale.set(46, 46, 1); glow.position.copy(head.position).add(V(0, 0, z < 0 ? 1 : -1)); scene.add(glow);
    const cg = new THREE.CylinderGeometry(3.2, 17, 62, 24, 1, true); cg.translate(0, -31, 0);
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float y;varying float e;void main(){y=-position.y/62.;vec3 n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float a;varying float y;varying float e;void main(){gl_FragColor=vec4(vec3(1.,.96,.85),a*pow(1.-y,2.)*e*e*.16);}' });
    const beam = new THREE.Mesh(cg, bm); beam.position.copy(head.position); beam.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, 0, z < 0 ? -2 : 60).sub(head.position).normalize()); scene.add(beam);
    towers.push({ lm, gm, bm, at: .12 + i * .13 + (i > 1 ? .05 : 0) });
  });

  /* ---------- ball ---------- */
  const ballT = canvasTex(512, 256, (g, w, h) => {
    const im = g.createImageData(w, h), p = (1 + Math.sqrt(5)) / 2, vs = [];
    for (const a of [-1, 1]) for (const b of [-p, p]) vs.push([0, a, b], [a, b, 0], [b, 0, a]);
    const L = Math.hypot(1, p);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const th = y / h * Math.PI, ph = x / w * 6.2832, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      let m1 = -1, m2 = -1; for (const v of vs) { const q = (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / L; if (q > m1) { m2 = m1; m1 = q; } else if (q > m2) m2 = q; }
      const black = m1 > .925, seam = !black && m1 - m2 < .012, o = (y * w + x) * 4, c = black ? [18, 26, 32] : seam ? [120, 126, 130] : [250, 250, 246];
      im.data.set([c[0], c[1], c[2], 255], o);
    }
    g.putImageData(im, 0, 0);
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshStandardMaterial({ map: ballT, bumpMap: ballT, bumpScale: .6, roughness: .34, envMapIntensity: 1, emissive: 0xff5a20, emissiveIntensity: 0 }));
  ball.castShadow = true; scene.add(ball);
  const fireball = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xff7a30, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); fireball.scale.set(1.5, 1.5, 1); scene.add(fireball);

  /* ---------- figures ---------- */
  function figure({ shirt, trim, shorts, sock, skin, hair, num, gloves }) {
    const mat = (c, r = .72) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const M = { shirt: mat(shirt), trim: mat(trim), shorts: mat(shorts), sock: mat(sock), skin: mat(skin, .6), hair: mat(hair, .9), boot: mat(0x14181c, .4), glove: mat(gloves || skin, .6) };
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = .92;
    const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
    const chest = new THREE.Group(); body.add(chest);
    const torso = mesh(cap(.2, .3), M.shirt, chest, 0, .3, 0); torso.scale.set(1.18, 1, .78);
    const sh = mesh(cap(.115, .3), M.shirt, chest, 0, .5, 0); sh.rotation.z = Math.PI / 2;
    const pel = mesh(cap(.17, .08), M.shorts, body, 0, .02, 0); pel.scale.set(1.12, 1, .84);
    const head = new THREE.Group(); head.position.set(0, .68, 0); chest.add(head);
    mesh(new THREE.CylinderGeometry(.065, .075, .14, 10), M.skin, head, 0, 0, 0);
    const skull = mesh(new THREE.SphereGeometry(.15, 24, 18), M.skin, head, 0, .17, 0); skull.scale.set(.92, 1.08, 1);
    const cut = mesh(new THREE.SphereGeometry(.163, 24, 14, 0, 6.3, 0, 1.75), M.hair, head, 0, .19, .012); cut.rotation.x = .5; cut.scale.set(.95, 1.03, 1.02);
    mesh(new THREE.SphereGeometry(.024, 8, 8), M.skin, head, 0, .155, -.15);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.016, 8, 8), M.boot, head, s * .052, .185, -.135); mesh(new THREE.SphereGeometry(.032, 8, 8), M.skin, head, s * .137, .165, .0); }
    const limb = s => {
      const arm = new THREE.Group(); arm.position.set(s * .27, .5, 0); chest.add(arm);
      mesh(cap(.082, .12), M.shirt, arm, 0, -.09, 0); mesh(cap(.085, .015), M.trim, arm, 0, -.175, 0); mesh(cap(.058, .2), M.skin, arm, 0, -.2, 0);
      const el = new THREE.Group(); el.position.y = -.31; arm.add(el); mesh(cap(.052, .2), gloves ? M.shirt : M.skin, el, 0, -.12, 0); const hand = mesh(new THREE.SphereGeometry(gloves ? .095 : .062, 12, 10), M.glove, el, 0, -.28, 0); if (gloves) hand.scale.set(.8, 1.15, .55);
      const leg = new THREE.Group(); leg.position.set(s * .115, 0, 0); body.add(leg);
      mesh(cap(.115, .16), M.shorts, leg, 0, -.13, 0); mesh(cap(.085, .28), M.skin, leg, 0, -.23, 0);
      const kn = new THREE.Group(); kn.position.y = -.43; leg.add(kn); mesh(cap(.072, .28), M.sock, kn, 0, -.2, 0); mesh(cap(.074, .02), M.trim, kn, 0, -.07, 0);
      const foot = mesh(cap(.058, .15), M.boot, kn, 0, -.425, -.07); foot.rotation.x = Math.PI / 2;
      return { arm, el, leg, kn };
    };
    const L = limb(-1), Rr = limb(1);
    if (num) {
      const t = canvasTex(128, 160, (g, w, h) => { g.fillStyle = '#fff'; g.font = '800 150px "Saira Extra Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, w / 2, h / 2 + 8); });
      const g = new THREE.CylinderGeometry(.243, .243, .32, 12, 1, true, -.55, 1.1); g.scale(1, 1, .74);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .4, roughness: .7 })); m.position.y = .33; chest.add(m);
    }
    scene.add(root);
    return { root, body, chest, head, L, R: Rr };
  }
  const hero = figure({ shirt: 0xff5436, trim: 0xffffff, shorts: 0x10252c, sock: 0xff5436, skin: 0x9c5f3c, hair: 0x15100e, num: '7' });
  const keep = figure({ shirt: 0x19b3a6, trim: 0x0c3f45, shorts: 0x0c3f45, sock: 0x19b3a6, skin: 0xd9a07a, hair: 0x4a2b18, gloves: 0xfff27a });
  // The people on screen are real rigged models; the simple figures above are invisible puppets that drive them (see people.js).
  let L = null; const cast = createPeople(scene, U.t); let H = null, K = null, party = look.party || DEFAULT_LOOK.party;
  const keeperLook = (mine = {}) => { const m = { ...DEFAULT_LOOK, ...mine }, col = ['#12b5a2', '#f2b705', '#8a4dff', '#f5f7fa'], far = h => Math.min(...[m.c1, m.c2].map(c => { const a = C(c), b = C(h); return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b); })), c = col.sort((a, b) => far(b) - far(a))[0]; return { ...DEFAULT_LOOK, face: m.face === 'crop' ? 'blond' : 'crop', pattern: 'fade', c1: c, c2: '#10131a', shorts: '#10131a', socks: c, trim: '#10131a', boots: '#f5f7fa', name: 'KEEPER', num: '1' }; };
  const wear = l => { const m = { ...DEFAULT_LOOK, ...l }; party = m.party; club.value.set(m.c1); club2.value.set(m.c2); if (L) L.club.value.set(m.c1).convertLinearToSRGB(); Object.assign(info, { name: m.name, num: m.num, c1: m.c1, c2: m.c2 }); };
  wear(look);
  const ready = Promise.all([cast.person(hero, { ...DEFAULT_LOOK, ...look }), cast.person(keep, keeperLook(look), { gloves: '#f4ff52' })]).then(([a, b]) => { H = a; K = b; }).catch(e => { console.warn('Player models did not load, using the simple ones:', e); });
  const dress = async l => { wear(l); await Promise.all([H?.dress(l), K?.dress(keeperLook(l))]); };
  // pose: [left thigh, left knee, right thigh, right knee, left arm, left elbow, right arm, right elbow, arm spread, chest lean]
  const pose = (f, [lt, lk, rt, rk, la, le, ra, re, sp, ch, py = 0, cy = 0, cz = 0]) => {
    f.L.leg.rotation.x = lt; f.L.kn.rotation.x = -lk; f.R.leg.rotation.x = rt; f.R.kn.rotation.x = -rk;
    f.L.arm.rotation.set(la, 0, -sp); f.L.el.rotation.x = le; f.R.arm.rotation.set(ra, 0, sp); f.R.el.rotation.x = re; f.chest.rotation.set(-ch, cy, cz); f.body.rotation.y = py;
  };
  const mix = (a, b, t) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => lerp(a[i] || 0, b[i] || 0, t));
  const P = {
    stand: [.05, .1, -.05, .1, .1, .3, -.1, .3, .22, .04],
    back: [.35, .35, -1.05, 1.5, .9, .5, -.9, .5, .5, .2],
    strike: [-.1, .3, .75, .15, -.7, .5, .8, .5, .75, .1],
    through: [-.35, .25, 1.65, .1, .9, .4, -.9, .4, .9, .35],
    ready: [.55, .95, .55, .95, .35, .7, .35, .7, .75, .45],
    dive: [.1, .15, .65, 1.1, 2.75, .15, 2.75, .15, .16, -.1],
    joy: [.4, .6, -.3, .5, 2.7, .3, 2.7, .3, .5, -.1],
    over1: [.6, 1.2, .5, 1.2, -.8, .3, -.8, .3, .9, 0],
    over2: [1.9, .8, .3, 1.4, -.6, .3, -.6, .3, 1.2, -.1],
    over3: [.3, 1.1, 2.15, .05, -.6, .3, -.6, .3, 1.2, .1],
  };

  /* ---------- particles, ribbon, confetti ---------- */
  const PN = 1400, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN), pv = [], pl = new Float32Array(PN), pm = new Float32Array(PN), pg = new Float32Array(PN), pz = new Float32Array(PN), pcol = [];
  for (let i = 0; i < PN; i++) { pv.push(V(0, 0, 0)); pcol.push(C('#fff')); pp[i * 3 + 1] = -50; }
  const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pG.setAttribute('c', new THREE.BufferAttribute(pc, 3)); pG.setAttribute('s', new THREE.BufferAttribute(ps, 1));
  const pU = { map: { value: glowT }, k: { value: 600 } };
  const points = new THREE.Points(pG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pU, vertexShader: 'attribute vec3 c;attribute float s;uniform float k;varying vec3 v;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(180.,s*k/max(.3,-m.z));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform sampler2D map;varying vec3 v;void main(){gl_FragColor=vec4(v*texture2D(map,gl_PointCoord).r,1.)*texture2D(map,gl_PointCoord).a;}' }));
  points.frustumCulled = false; scene.add(points);
  let pi = 0;
  const emit = (n, at, { sp = 3, up = 0, dir = null, life = .8, size = .12, col = ['#ffd257'], g = -6, spread = .05 } = {}) => {
    for (let j = 0; j < n; j++) {
      const i = pi = (pi + 1) % PN; const a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = sp * (.35 + Math.random() * .75);
      pv[i].set(Math.cos(a) * r * s, z * s + up, Math.sin(a) * r * s); if (dir) pv[i].addScaledVector(dir, .6 + Math.random() * .6);
      pp[i * 3] = at.x + (Math.random() - .5) * spread; pp[i * 3 + 1] = at.y + (Math.random() - .5) * spread; pp[i * 3 + 2] = at.z + (Math.random() - .5) * spread;
      pl[i] = pm[i] = life * (.5 + Math.random() * .7); pg[i] = g; pz[i] = size * (.5 + Math.random()); pcol[i].set(col[Math.random() * col.length | 0]);
    }
  };
  const TN = 42, trailP = Array.from({ length: TN }, () => V(0, -9, 0)), tp = new Float32Array(TN * 6), ta = new Float32Array(TN * 2), tidx = [];
  for (let i = 0; i < TN; i++) { ta[i * 2] = ta[i * 2 + 1] = 1 - i / (TN - 1); if (i) tidx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  const tG = new THREE.BufferGeometry(); tG.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tG.setAttribute('a', new THREE.BufferAttribute(ta, 1)); tG.setIndex(tidx);
  const tU = { col: { value: C('#fff') }, a: { value: 0 } }; tU.o = tU.a;
  const ribbon = new THREE.Mesh(tG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { col: tU.col, o: tU.a }, vertexShader: 'attribute float a;varying float v;varying float n;void main(){v=a;vec4 m=modelViewMatrix*vec4(position,1.);n=smoothstep(.9,2.6,-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 col;uniform float o;varying float v;varying float n;void main(){gl_FragColor=vec4(col*(.6+v),v*v*o*n);}' }));
  ribbon.frustumCulled = false; scene.add(ribbon);
  const CN = 340, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .15), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, emissive: 0xffffff, emissiveIntensity: .06 }), CN), cs = [];
  for (let i = 0; i < CN; i++) { cs.push({ p: V(0, -20, 0), v: V(0, 0, 0), r: Math.random() * 6, w: 2 + Math.random() * 7, on: false }); conf.setColorAt(i, C(['#ff5436', '#ffffff', '#ffd257', '#19b3a6'][i % 4])); }
  conf.frustumCulled = false; scene.add(conf);
  const pop = n => { let k = 0; for (const c of cs) { if (k >= n) break; if (c.on) continue; k++; const s = k % 2 ? -1 : 1; c.on = true; c.p.set(s * (5 + Math.random()), .3, GOAL_Z - .5); c.v.set(-s * (1 + Math.random() * 6), 7 + Math.random() * 7, 1 + Math.random() * 8); } };

  /* ---------- kung-fu effects: comet, sonic rings, flying turf ---------- */
  const CU = { t: U.t, pow: { value: 0 }, len: { value: 1 }, a: { value: C('#ff3a10') }, b: { value: C('#ffd070') } };
  const cometG = new THREE.SphereGeometry(1, 40, 28);
  const comet = new THREE.Mesh(cometG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: CU,
    vertexShader: `uniform float t,len;varying vec3 v;varying float e;float h(vec3 p){return fract(sin(dot(p,vec3(17.1,61.7,93.3)))*4375.5);}
      float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 p=position;float b=max(0.,p.z);v=p;float w=n(vec3(p.xy*2.2,p.z*3.-t*9.))-.5;p.xy*=1.+w*(.25+b*.9);p.xy*=1.-b*b*.55;p.z=p.z<0.?p.z:p.z*len;p.xy+=vec2(sin(t*21.+b*6.),cos(t*17.+b*5.))*b*.16;
      vec4 m=modelViewMatrix*vec4(p,1.);vec3 nn=normalize(normalMatrix*normal);e=abs(dot(nn,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float t,pow;uniform vec3 a,b;varying vec3 v;varying float e;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float g=atan(v.y,v.x);float z=v.z;vec2 q=vec2(g*1.6+sin(z*4.),z*2.4-t*7.);float f=n(q)*.55+n(q*2.3+3.)*.3+n(q*5.1)*.15;
      float body=smoothstep(.95,-.15,z);float k=smoothstep(1.02-body*.85,1.08-body*.3,f+body*.32)*(.25+.75*e);vec3 c=mix(a*.7,b,smoothstep(.62,1.12,k*body+f*.35));gl_FragColor=vec4(c*(.45+k*.4),k*pow*(.25+.55*body));}`,
  }));
  comet.frustumCulled = false; comet.visible = false; scene.add(comet);
  const lastBall = V(0, 0, 0), vel = V(0, 0, -1), back = V(0, 0, 1); let power = 0; // power 0 to 1 drives everything in this section
  const rings = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C('#fff') }, o: { value: 0 } }, vertexShader: 'varying float r;void main(){r=(length(position.xy)-.8)/.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float o;varying float r;void main(){gl_FragColor=vec4(c,o*r*r*(1.-smoothstep(.9,1.,r)));}' })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, k: 9, d: 1, r: 1, a: 1 }; });
  let ringN = 0; const ring = (at, dir, { r = 1, d = .4, c = '#ffffff', a = .8 } = {}) => { const o = rings[ringN++ % rings.length]; o.m.position.copy(at); o.m.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); Object.assign(o, { k: 0, d, r, a }); o.m.material.uniforms.c.value.set(c); o.m.visible = true; };
  const TNUM = 260, clodM = new THREE.MeshStandardMaterial({ roughness: 1 }), clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.03, 1).scale(1.5, .6, 1), clodM, TNUM), cl = []; clods.castShadow = true; clods.frustumCulled = false; scene.add(clods);
  { const p = clods.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 311 + p.getY(i) * 517 + p.getZ(i) * 733) * .28 + 1; p.setXYZ(i, p.getX(i) * h, p.getY(i) * h, p.getZ(i) * h); } clods.geometry.computeVertexNormals(); }
  for (let i = 0; i < TNUM; i++) { cl.push({ p: V(0, -9, 0), v: V(0, 0, 0), r: Math.random() * 6, w: 0, s: 1, on: 0 }); clods.setColorAt(i, C(['#3b2a18', '#4a351f', '#3f6a2c', '#2f5223', '#5a4228'][i % 5])); }
  let clodN = 0; const dig = (at, n, dir, sp = 3) => { for (let i = 0; i < n; i++) { const c = cl[clodN++ % TNUM]; c.p.set(at.x + (Math.random() - .5) * .25, .03, at.z + (Math.random() - .5) * .25); c.v.set((Math.random() - .5) * sp, sp * (.5 + Math.random() * .9), (Math.random() - .5) * sp).addScaledVector(dir, sp * .45 * Math.random()); c.w = 6 + Math.random() * 14; c.s = .35 + Math.random() ** 2 * 1.5; c.on = 3; } };
  const furrowT = canvasTex(64, 256, (g, w, h) => { for (let i = 0; i < 1500; i++) { const y = Math.random() * h, x = w / 2 + (Math.random() + Math.random() + Math.random() - 1.5) * w * .36; g.fillStyle = ['rgba(38,25,14,.5)', 'rgba(58,40,22,.45)', 'rgba(20,14,8,.45)'][i % 3]; g.fillRect(x, y, 2 + Math.random() * 6, 3 + Math.random() * 11); } });
  const furrow = new THREE.Mesh(new THREE.PlaneGeometry(.42, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ map: furrowT, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })); furrow.position.y = .014; furrow.visible = false; scene.add(furrow);
  const plough = (a, b, k) => { furrow.visible = true; furrow.position.set(a.x, .014, a.z); furrow.rotation.set(-Math.PI / 2, 0, Math.atan2(-(b.x - a.x), -(b.z - a.z))); furrow.scale.y = Math.max(.01, Math.hypot(b.x - a.x, b.z - a.z) * k); };
  const blaze = (p, [a, b] = ['#ff3a10', '#ffd070'], len = 7) => { power = p; CU.pow.value = p; CU.a.value.set(a); CU.b.value.set(b); CU.len.value = len; };
  const quench = () => { power = 0; CU.pow.value = 0; comet.visible = false; };
  const moveEffects = dt => {
    tmpV.subVectors(ball.position, lastBall); const L2 = tmpV.length(); if (L2 > .001 && L2 < 3) vel.lerp(tmpV.divideScalar(L2), .5).normalize(); lastBall.copy(ball.position);
    comet.visible = CU.pow.value > .01; if (comet.visible) { comet.position.copy(ball.position); comet.quaternion.setFromUnitVectors(back, tmpV.copy(vel).negate()); comet.scale.setScalar(R * (1.35 + power * .75)); }
    for (const o of rings) { if (o.k > 1) { o.m.visible = false; continue; } o.k += dt / o.d; const e = 1 - (1 - clamp(o.k)) ** 3; o.m.scale.setScalar(.15 + o.r * e); o.m.material.uniforms.o.value = o.a * (1 - clamp(o.k)); }
    cl.forEach((c, i) => { if (c.on > 0) { c.on -= dt; c.v.y -= 11 * dt; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; if (c.p.y < .025) { c.p.y = .025; c.v.multiplyScalar(.35); c.v.y = Math.abs(c.v.y) * .5; c.w *= .4; } } M4.compose(c.p, Q.setFromEuler(E.set(c.r, c.r * .6, c.r * 1.3)), S1.setScalar(c.s * (c.on > 0 || c.p.y > -1 ? 1 : 0))); clods.setMatrixAt(i, M4); }); S1.setScalar(1); clods.instanceMatrix.needsUpdate = true;
    const G = U.gust.value; G.w *= Math.exp(-dt * 3); if (power > .2 && mode === 'shot') { G.x = ball.position.x; G.y = ball.position.z; G.z = 1.1 + power; G.w = power * 1.5 * clamp(1.6 - ball.position.y * .3); }
  };
  const tmpV = V(0, 0, 0), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = V(1, 1, 1);

  /* ---------- post ---------- */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }));
  // The picture first, then a lens: things away from the point of focus go soft, bright lights bloom into discs.
  const shotRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }); shotRT.depthTexture = new THREE.DepthTexture(2, 2); shotRT.depthTexture.type = THREE.UnsignedIntType;
  const FU = { a: { value: shotRT.texture }, z: { value: shotRT.depthTexture }, near: { value: .1 }, far: { value: 900 }, focus: { value: 5 }, amt: { value: 0 }, px: { value: new THREE.Vector2() } };
  const focusQ = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: FU, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D a,z;uniform float near,far,focus,amt;uniform vec2 px;varying vec2 u;
      float dep(vec2 p){float d=texture2D(z,p).x;return near*far/(far-d*(far-near));}float coc(float d){return clamp(abs(1./d-1./focus)*focus*amt,0.,1.)*step(d,300.)*step(.001,amt);}
      void main(){vec3 c=texture2D(a,u).rgb;if(amt<.01){gl_FragColor=vec4(c,1.);return;}float d0=dep(u),c0=coc(d0);vec3 s=c;float w=1.;float an=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.283;
      for(int i=1;i<${small ? 11 : 23};i++){float r=sqrt(float(i)/${small ? '11.' : '23.'});float g=float(i)*2.39996+an*.15;vec2 q=u+vec2(cos(g),sin(g))*r*px*13.;float d=dep(q),k=coc(d);float t=d<d0-.2?smoothstep(r-.12,r+.12,k):smoothstep(r-.12,r+.12,min(k,c0+.02));vec3 v=texture2D(a,q).rgb;float b=t*(1.+max(0.,dot(v,vec3(.33))-1.)*.8);s+=v*b;w+=b;}
      gl_FragColor=vec4(s/w,1.);}` }));
  const shotPass = { enabled: true, needsSwap: true, clear: false, renderToScreen: false, setSize(w, h) { shotRT.setSize(w, h); FU.px.value.set(1 / h * h / w, 1 / h); }, render(rd, write) { rd.setRenderTarget(shotRT); rd.clear(); rd.render(scene, camera); rd.setRenderTarget(this.renderToScreen ? null : write); focusQ.render(rd); }, dispose() { } };
  composer.addPass(shotPass); let soft = 0;
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), .22, .55, 1.0); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, club: { value: C('#e8392b').convertLinearToSRGB() }, t: U.t, warp: { value: 0 }, wipe: { value: 0 }, flash: { value: 0 }, asp: { value: 1 }, dim: { value: 0 }, mono: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 club;uniform float t,warp,wipe,flash,asp,dim,mono;varying vec2 u;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec4 hex(vec2 p){vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,.8660254))/s.xyxy)+.5;vec4 g=vec4(p-c.xy*s,p-(c.zw+.5)*s);return dot(g.xy,g.xy)<dot(g.zw,g.zw)?vec4(g.xy,c.xy):vec4(g.zw,c.zw+.5);}
      void main(){vec2 d=u-.5;float r=length(d*vec2(asp,1.));vec3 c;
        if(warp>.003){vec3 a=vec3(0.);for(int i=0;i<10;i++){float k=1.-warp*.24*r*(float(i)+h(u+t))/10.;a+=vec3(texture2D(tDiffuse,.5+d*k*(1.+warp*.02)).r,texture2D(tDiffuse,.5+d*k).g,texture2D(tDiffuse,.5+d*k*(1.-warp*.02)).b);}c=a/10.;}
        else c=texture2D(tDiffuse,u).rgb;
        c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.82,.93,1.),mono);float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu),c,1.08);c+=mix(vec3(-.006,.002,.016),vec3(.014,.005,-.010),smoothstep(.15,.75,lu));c=mix(c,c*c*(3.-2.*c),.22);
        c*=1.-.34*smoothstep(.45,1.15,r);c*=1.-dim*(.3+.55*smoothstep(.25,1.,u.y));
        c+=(h(u*917.+t)-.5)*.016;c+=flash*vec3(1.,.95,.86);
        if(wipe>.001&&wipe<1.999){vec2 q=vec2(u.x*asp,u.y)*5.2;vec4 g=hex(q);vec2 id=g.zw;vec2 cc=id*vec2(1.,1.7320508)/5.2;float e=(cc.x/asp*.7+cc.y*.3);
          float w=wipe<1.?wipe:2.-wipe;float at=wipe<1.?e:1.-e;float p=clamp((w*1.75-at*.75)/1.,0.,1.);p=p*p*(3.-2.*p);
          vec2 a=abs(g.xy);float dh=max(dot(a,vec2(.5,.8660254)),a.x);float lim=p*.52;
          if(dh<lim){float k=h(id+3.);vec3 pc=k<.24?vec3(.055,.125,.15):k<.42?club:vec3(.97,.97,.95);float sh=1.-.16*smoothstep(-.4,.5,g.x+g.y*-1.);c=pc*sh;if(dh>lim-.018)c=vec3(.05,.1,.12);}}
        gl_FragColor=vec4(c,1.);}`,
  });
  composer.addPass(lens);
  L = lens.uniforms; L.club.value.copy(club.value).convertLinearToSRGB();

  /* ---------- clock and tweens ---------- */
  let hx = 0, hz = 0, T = 0, ts = 1, tsGoal = 1, tweens = [], rush = false, ticks = null;
  const tw = (dur, fn = () => {}, e = ease.lin) => new Promise(res => { tweens.push({ t: 0, dur: Math.max(dur, .001), fn, e, res }); fn(0, 0); });
  const hyp = { v: .12, base: .12 };
  let celebrating = false, shake = 0, nightGoal = 0, night = 0;

  /* ---------- camera ---------- */
  const cam = { p: V(4, 2, 6), l: V(0, 1, -4), f: 40, roll: 0, fn: null };
  const aspectK = () => clamp(1.2 / camera.aspect, 1, 1.72);
  const cut = (p, l, f, roll = 0) => { cam.fn = null; cam.p.copy(p); cam.l.copy(l); cam.f = f; cam.roll = roll; };
  const fly = (p, l, f, dur, e = ease.io) => { const a = cam.p.clone(), b = cam.l.clone(), c = cam.f, r = cam.roll; cam.fn = null; return tw(dur, k => { cam.p.lerpVectors(a, p, k); cam.l.lerpVectors(b, l, k); cam.f = lerp(c, f, k); cam.roll = lerp(r, 0, k); }, e); };
  const portrait = () => camera.aspect < .8;
  const qCam = () => portrait() ? { p: V(.55, 1.25, 6.6), l: V(.05, 2.7, -11), f: 40 } : { p: V(1.25, .95, 6.2), l: V(.35, 3.0, -11), f: 39 };

  /* ---------- poses that loop ---------- */
  let mode = 'home', keeperIdle = true, spin = .25, spinTo = .25;
  const place = () => { hero.root.position.set(-1.15, 0, 1.35); hero.root.rotation.set(0, -.35, 0); hero.body.rotation.set(0, 0, 0); hero.body.position.y = .92; pose(hero, P.stand); ball.position.copy(SPOT); ball.rotation.set(.4, .3, 0); keep.root.position.set(0, 0, GOAL_Z + .35); keep.root.rotation.set(0, Math.PI, 0); keep.body.rotation.set(0, 0, 0); keep.body.position.y = .92; keeperIdle = true; quench(); furrow.visible = false; cl.forEach(c => { c.on = 0; c.p.y = -9; }); keepTurn++; keep.root.position.y = 0; ball.material.emissiveIntensity = 0; fireball.material.opacity = 0; tU.a.value = 0; trailP.forEach(p => p.copy(ball.position)); };
  const idle = () => {
    if (keeperIdle) { const b = Math.sin(T * 3.1); pose(keep, P.ready); keep.body.position.y = .8 + b * .035; keep.root.position.x = Math.sin(T * .9) * .32; keep.L.arm.rotation.z = -.75 - b * .12; keep.R.arm.rotation.z = .75 + b * .12; }
    if (mode === 'home') {
      const per = .66, k = (T % per) / per, side = Math.floor(T / per) % 2, near = Math.max(0, 1 - Math.min(k, 1 - k) * 3.6), h = .93 + k * (1 - k) * .85;
      const q = P.stand.slice(); if (side) { q[2] = -.05 + 1.5 * near; q[3] = .1 + 1.45 * near; } else { q[0] = -.05 + 1.5 * near; q[1] = .1 + 1.45 * near; } const sw = Math.sin(T / per * Math.PI); q[8] = .34 + .07 * Math.sin(T * 3); q[4] = .25 + sw * .35; q[6] = .25 - sw * .35; q[5] = q[7] = .75; q[9] = .10 + .05 * near; q[10] = sw * .12; q[11] = -sw * .16; q[12] = sw * .05;
      pose(hero, q); hero.body.position.y = .9 + near * .02; hero.root.rotation.y = -2.75; hero.head.rotation.x = -.45;
      const f = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), hero.root.rotation.y), sx = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), hero.root.rotation.y);
      ball.position.copy(hero.root.position).addScaledVector(f, .47).addScaledVector(sx, lerp(side ? .1 : -.1, side ? -.1 : .1, k)); ball.position.y = h + .16; ball.rotation.x += .05; trailP.forEach(p => p.copy(ball.position));
    } else if (mode === 'locker') { spin += (spinTo - spin) * .12; hero.root.position.set(0, 0, 1.2); hero.root.rotation.set(0, Math.PI + spin, 0); ball.position.set(.62, R, 1.5); trailP.forEach(p => p.copy(ball.position)); hero.head.rotation.x = 0; }
    else hero.head.rotation.x = 0;
    lockerZoom += (lockerGoal - lockerZoom) * .09;
    if (mode === 'ask') { const b = Math.sin(T * 2.2); hero.body.position.y = .915 + b * .008; hero.L.arm.rotation.x = .1 + b * .05; hero.R.arm.rotation.x = -.1 - b * .05; hero.chest.rotation.x = -.04 - b * .015; }
  };
  const homeCam = () => { const a = .28 + Math.sin(T * .11) * .5, c = hero.root.position; const wide = !portrait(); cam.p.set(c.x + Math.sin(a) * 4.9, 1.05 + Math.sin(T * .17) * .25, c.z + Math.cos(a) * 4.9); const rt = V(Math.cos(a), 0, -Math.sin(a)); cam.l.copy(c).add(V(0, wide ? 1.35 : -.42, 0)).addScaledVector(rt, wide ? -1.25 : 0); cam.f = wide ? 40 : 42; cam.roll = 0; };

  const lockerCam = () => { const wide = !portrait(), z = lockerZoom; cam.p.set(Math.sin(T * .2) * .12, lerp(1.0, 1.55, z), 1.2 + lerp(wide ? 4.4 : 5.4, wide ? 1.7 : 2.0, z)); cam.l.set(wide ? lerp(-.95, -.34, z) : 0, lerp(wide ? .98 : .30, wide ? 1.60 : 1.42, z), 1.2); cam.f = 32; cam.roll = 0; }; let lockerZoom = 0, lockerGoal = 0;

  /* ---------- the finishes ---------- */
  const bez = (a, b, c, d) => t => { const u = 1 - t; return V(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };
  const curve = keys => t => { // smooth path through [time, values]
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = clamp((t - t0) / h), z = keys[i - 1], w = keys[i + 2], u2 = u * u, u3 = u2 * u;
    return a.map((x, n) => { const m0 = z ? (b[n] - z[1][n]) / (t1 - z[0]) : 0, m1 = w ? (w[1][n] - x) / (w[0] - t0) : 0; return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[n] + (u3 - u2) * h * m1; }); };
  // The kick: last stride, planted foot, hips open, contact at .30, wrap across the body, back to balance.
  const KICK = curve([
    [0, [-.55, .5, .75, 1.0, .8, .9, -.8, .9, .35, .14, .05, -.10, 0]],
    [.17, [.50, .42, -.85, 1.35, 1.05, .35, -1.0, .55, .95, -.10, -.50, .42, .10]],
    [.24, [.22, .38, -.45, 1.65, .60, .30, -.75, .50, 1.0, .06, -.28, .28, .12]],
    [.30, [.02, .30, .48, .42, .05, .35, -.15, .50, .95, .26, .12, -.05, .12]],
    [.40, [-.22, .22, 1.28, .10, -.55, .50, .55, .55, .85, .38, .42, -.38, .06]],
    [.54, [-.20, .28, 1.32, .55, -.70, .70, .75, .70, .60, .28, .40, -.35, 0]],
    [.80, [.12, .30, .25, .55, -.10, .55, .15, .55, .30, .12, .12, -.08, 0]],
    [1.05, [.05, .1, -.05, .1, .1, .3, -.1, .3, .22, .04, 0, 0, 0]],
  ]);
  const kickPose = t => { const p = KICK(t), leg = (th, kn) => .43 * Math.cos(th) + .425 * Math.cos(th - kn) + .06; pose(hero, p); hero.body.position.y = Math.max(leg(p[0], p[1]), leg(p[2], p[3])) - .005; };
  let kickAt = null; const PLANT = V(-.29, 0, .22);
  { // stand him where the instep of the striking boot lands exactly on the back of the ball
    hero.root.position.copy(PLANT); hero.root.rotation.set(0, -.42, 0); hero.body.rotation.set(0, 0, 0); kickPose(.30); hero.root.updateMatrixWorld(true);
    const f = hero.R.kn.localToWorld(V(0, -.42, -.16)); PLANT.x += .0 - f.x; PLANT.z += .15 - f.z; }
  const runUp = async (dur, stop = .30) => {
    const from = V(-2.75, 0, 3.55), yaw = -.655, path = from.distanceTo(PLANT); celebrating = false; hero.body.rotation.set(0, 0, 0); hero.root.rotation.y = yaw; H?.play('run', { fade: .001, rate: path / (dur + .30) / 6.0, at: .15 }); dur += .12;
    const near = dur / (dur + .24); let let_go = false; await tw(dur, k => { hero.root.position.lerpVectors(from, PLANT, k * near); if (k > .82 && !let_go) { let_go = true; kickPose(0); H?.puppet(.14); } });
    await tw(stop, (k, raw) => { const t = raw * stop; kickPose(t); hero.root.position.lerpVectors(from, PLANT, Math.min(1, near + (1 - near) * ease.out(clamp(t / .19)))); hero.root.rotation.y = lerp(yaw, -.42, ease.io(clamp(t / .3))); }); kickAt = stop;
  };
  const follow = () => { const a = kickAt ?? .3, p0 = hero.root.position.clone(); tw(1.05 - a, (k, raw) => { const t = a + raw * (1.05 - a); if (mode !== 'shot' || celebrating) return; kickPose(t); hero.root.position.set(p0.x + .30 * ease.out(raw), 0, p0.z - .42 * ease.out(raw)); }).then(() => { if (mode === 'shot' && !celebrating) H?.play('breathe', { fade: .35 }); }); };
  let keepTurn = 0;
  const dive = (dir, y, dur, reach = 1) => { // dir +1 = towards +x
    keeperIdle = false; const x0 = keep.root.position.x, turn = ++keepTurn;
    const flying = tw(dur, k => { const e = ease.out(k); pose(keep, mix(P.ready, P.dive, clamp(k * 2.4))); keep.root.position.x = x0 + dir * 1.75 * reach * e; keep.root.position.y = Math.sin(k * Math.PI * .72) * y; keep.body.rotation.z = dir * 1.42 * ease.out(clamp(k * 1.5)); keep.body.position.y = lerp(.8, .5, e); });
    flying.then(() => { if (turn !== keepTurn) return; const y0 = keep.root.position.y; tw(.26, k => { if (turn !== keepTurn) return; keep.root.position.y = lerp(y0, 0, k); keep.body.position.y = lerp(.5, .2, k); }, ease.in); }); // and lands
    return flying;
  };
  const hitNet = (p, s) => { netU.hit.value.copy(p); netU.ht.value = 0; netU.hs.value = s; };
  const strike = (tier) => { on('kick', tier); emit(26, V(0, .05, 0), { sp: 2.2, up: 1.6, life: .6, size: .06, col: ['#7ed06a', '#3f8a3f', '#cbe89a'], g: -9 }); shake = Math.max(shake, .12 + tier * .05); };
  const drop = async (p) => { let y = p.y, v = 0, z = p.z; await tw(.9, () => {}, ease.lin).then(() => {}); return [y, v, z]; };
  let sink = null; // ball falling inside the net
  const flight = async (path, dur, { spin = 14, wob = 0, chase = null, e = ease.lin, fx = null } = {}) => {
    let last = path(0);
    await tw(dur, k => { const p = path(k); if (wob) { p.x += Math.sin(k * 23) * wob * k * (1 - k) * 2; p.y += Math.sin(k * 31 + 1) * wob * k * (1 - k); } ball.position.copy(p); ball.rotation.x -= spin * .016; ball.rotation.y += spin * .006; if (chase) chase(p, k, last); if (fx) fx(p, k); last = p; }, e);
  };
  const goalMoment = (p, tier) => {
    hitNet(V(p.x, p.y, NZ + .5), .55 + tier * .12); sink = { v: V((Math.random() - .5) * .6, .4, .5) };
    hyp.v = .45 + tier * .13; shake = .15 + tier * .09; if (!calm) L.flash.value = .06 + tier * .035; on('goal', tier); pop(40 + tier * 60);
    emit(20 + tier * 16, p, { sp: 2 + tier, life: .7, size: .09, col: tier > 3 ? ['#ffd257', '#ff5436', '#fff'] : ['#fff', '#ffe9b0'], g: -4 });
  };
  const celebrate = () => { celebrating = true; hero.root.position.set(-.75, 0, 1.15); hero.root.rotation.set(0, -2.72, 0); hero.body.rotation.set(0, 0, 0); hero.body.position.y = .92; pose(hero, P.stand); if (H) { H.play(party, { fade: .001, at: 0 }); H.shout = 0; tw(2.6, (k, raw) => { H.shout = clamp(Math.sin(raw * 9) * 1.4) * (1 - raw * .4); }).then(() => { H.shout = 0; }); } };
  const celebCam = () => { const side = portrait() ? 0 : .62; let k = 0; const at = V(-.75, 0, 1.15); cut(V(.9, .6, 4.3), V(at.x + side, 1.15, at.z), 40); cam.fn = dt => { k += dt; const a = .42 + Math.sin(k * .32) * .55, d = 3.5 + Math.min(1, k * .3) * .5; cam.p.set(at.x + Math.sin(a) * d + Math.sin(k * 1.7) * .012, .55 + k * .06 + Math.sin(k * 2.3) * .010, at.z + Math.cos(a) * d); cam.l.set(at.x + side * Math.cos(a), portrait() ? .78 : 1.12, at.z - side * Math.sin(a)); }; };
  const chaseCam = (off, look = .35) => (p, k) => { cam.fn = null; cam.p.set(p.x * .82 + off.x, Math.max(.35, p.y + off.y), p.z + off.z); cam.l.set(p.x * look, 1.1 * (1 - look) + p.y * look, GOAL_Z - 2); };

  // Overhead kick keyframes: [time, lean back, hip height, pose]. A smooth curve runs through all of them, so nothing stops between poses.
  const OVER = [
    [0, 0, .91, P.stand],
    [.1, -.03, .91, [0, .12, .55, .12, .2, .3, -.3, .3, .35, .1]],
    [.34, .06, .74, [.72, 1.35, .72, 1.35, -.9, .3, -.9, .3, .55, .28]],
    [.5, .5, 1.1, [1.45, 1.3, -.1, .55, .9, .4, .9, .4, .9, -.05]],
    [.7, 1.25, 1.4, [1.5, .5, .2, 1.35, .3, .3, .3, .3, 1.25, 0]],
    [.88, 1.6, 1.42, [.55, .95, 1.22, .06, -.2, .3, -.2, .3, 1.35, .1]],
    [1.02, 1.72, 1.18, [.25, 1.1, 1.7, .2, -.4, .35, -.4, .35, 1.3, .15]],
    [1.3, 1.5, .27, [.6, 1.25, 1.0, 1.0, -.8, .4, -.8, .4, 1.1, .2]],
  ].map(([t, r, y, p]) => [t, [r, y, ...p]]);
  const overPose = t => {
    let i = 0; while (i < OVER.length - 2 && t > OVER[i + 1][0]) i++;
    const [t0, a] = OVER[i], [t1, b] = OVER[i + 1], h = t1 - t0, u = clamp((t - t0) / h), z = OVER[i - 1], w = OVER[i + 2], u2 = u * u, u3 = u2 * u;
    const v = a.map((x, n) => { const m0 = z ? (b[n] - z[1][n]) / (t1 - z[0]) : 0, m1 = w ? (w[1][n] - x) / (w[0] - t0) : (b[n] - x) / h; return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[n] + (u3 - u2) * h * m1; });
    const [r, y, ...p] = v, leg = (th, kn) => .43 * Math.cos(th + r) + .425 * Math.cos(th - kn + r) + .06;
    pose(hero, p); hero.body.rotation.x = r; const ground = Math.max(leg(p[0], p[1]), leg(p[2], p[3])); hero.body.position.y = t < .36 ? ground : t < .5 ? Math.max(y, ground) : y; // boots stay on the grass until he jumps
  };

  const spray = (every, c, dirt) => { // dressing for a powered shot: rings in the air, turf torn from the ground under it
    let next = every, start = null; return (p, k) => { start ||= p.clone(); if (k > next) { next += every; ring(p, vel, { r: .55 + power * .8, d: .38, c, a: .55 }); } if (dirt && p.z > GOAL_Z + .4) { const g = V(p.x, 0, p.z); dig(g, dirt, V(-vel.x, 0, -vel.z), 2.2 + power * 1.8); plough(start, g, 1); } };
  };
  const stamp = (at, c, r = 2.4) => { ring(V(at.x, .05, at.z), V(0, 1, 0), { r, d: .55, c, a: .9 }); ring(V(at.x, .08, at.z), V(0, 1, 0), { r: r * .6, d: .4, c, a: .7 }); U.gust.value.set(at.x, at.z, r * .8, 2); };
  const blastKeeper = () => { // the shot carries him off his feet and into the net
    keepTurn++; keeperIdle = false; const x = keep.root.position.x, y = keep.root.position.y, z = keep.root.position.z, rz = keep.body.rotation.z;
    return tw(.7, k => { const e = ease.out(k); pose(keep, mix(P.dive, [.9, .5, 1.2, .4, 1.6, .2, 1.6, .2, .9, .5], clamp(k * 3))); keep.root.position.set(lerp(x, x - .5, e), Math.max(0, lerp(y, .25, k) + Math.sin(k * 3.14) * .55), lerp(z, NZ + .75, e)); keep.body.rotation.z = lerp(rz, rz * .35, e); keep.body.rotation.x = 1.1 * e; }).then(() => { const y1 = keep.root.position.y, b0 = keep.body.position.y, r1 = keep.body.rotation.z, a = [.9, .5, 1.2, .4, 1.6, .2, 1.6, .2, .9, .5]; return tw(.4, k => { pose(keep, mix(a, [1.15, .35, 1.3, .7, .35, .5, .3, .5, .45, .3], k)); keep.root.position.y = lerp(y1, 0, k); keep.body.position.y = lerp(b0, .2, k); keep.body.rotation.set(lerp(1.1, .3, k), 0, lerp(r1, .1, k)); }, ease.in); });
  };

  const sulk = () => { H?.puppet(.001); hero.body.rotation.set(0, 0, 0); hero.body.position.y = .9; tw(.8).then(() => { if (mode === 'shot') H?.play(['angry', 'headscratch', 'shrug'][Math.random() * 3 | 0], { fade: .5 }); }); };

  const F = {
    async 1() { // rolled in while the keeper goes the wrong way
      cut(V(-5.7, .42, -7.6), V(-.4, .75, 0), 36); await runUp(.62); strike(1); follow(); dive(1, .35, .8);
      await flight(bez(SPOT, V(-.9, R, -4), V(-1.9, R, -8), V(-2.6, R, NZ + .45)), 1.05, { spin: 9, chase: p => { cam.l.lerp(V(p.x, .5, p.z), .1);  }, e: k => 1 - (1 - k) ** 1.5 });
      goalMoment(ball.position, 1);
    },
    async 2() { // side-foot, keeper gets close
      cut(V(-1.1, .55, 3.6), V(.6, 1, -9), 40); await runUp(.6); strike(2); follow(); dive(1, .3, .55, 1.0);
      tU.col.value.set('#cfeee8'); tU.a.value = .5;
      await flight(bez(SPOT, V(1.4, .5, -4), V(2.5, .8, -8), V(3.15, .42, NZ + .5)), .62, { chase: chaseCam(V(-.2, .42, 2.1), .5) });
      goalMoment(ball.position, 2);
    },
    async 3() { // curler round the keeper
      cut(V(1.6, .5, 2.4), V(-.5, 1, -8), 44); await runUp(.6); ts = tsGoal = .5; strike(3); follow(); tsGoal = 1; blaze(.55, ['#e08a10', '#fff0a0'], 6); stamp(SPOT, '#ffe08a', 1.7); dig(SPOT, 26, V(0, 0, 1), 3);
      dive(-1, .75, .8, .92); tU.col.value.set('#ffd257'); tU.a.value = 1; const dress = spray(.16, '#ffe9a8', 0);
      const path = bez(SPOT, V(-4.4, 1.6, -3.4), V(-6.1, 3.7, -8), V(-3.0, 1.75, NZ + .75));
      await flight(path, .98, { spin: 26, fx: dress, chase: (p, k) => { chaseCam(V(.9, .3, 2.5), .62)(p, k); cam.roll = Math.sin(k * 3.1) * -.2; warp(.5 * Math.sin(k * 3.1)); if (k > .72) tsGoal = .32; } });
      warp(0); cut(V(-1.4, 1.1, -14.6), V(-2.2, 1.6, -9), 52); goalMoment(ball.position, 3); quench(); await tw(.42); tsGoal = 1;
    },
    async 4() { // knuckleball in off the bar
      cut(V(-2.6, .28, .9), V(.1, .5, -.1), 40); await runUp(.55, .2); ts = tsGoal = .16; strike(4); warp(.7); tw(.12, k => { cam.p.set(lerp(-2.6, -2.1, k), .28, lerp(.9, 1.0, k)); cam.l.set(lerp(.1, .15, k), lerp(.5, .42, k), lerp(-.1, -.3, k)); }); await tw(.1, k => kickPose(.2 + .1 * k)); kickAt = .3;
      follow(); tsGoal = 1; blaze(.9, ['#1668ff', '#c8fbff'], 8); blast.color.set(0x3aa0ff); blast.intensity = 10; stamp(SPOT, '#aef4ff', 3); dig(SPOT, 60, V(0, 0, 1), 4.2); dive(1, 1.05, .72, 1); tU.col.value.set('#5fc8ff'); tU.a.value = .5; const dress = spray(.12, '#c8fbff', 4);
      const hit = V(2.5, BAR - .19, GOAL_Z + .06);
      await flight(bez(SPOT, V(.7, 2.0, -3.5), V(1.6, 3.4, -8), hit), .72, { spin: 1.5, wob: .55, fx: (p, k) => { dress(p, k); blast.position.copy(p); }, chase: (p, k) => { chaseCam(V(-.5, .12, 1.7), .7)(p, k); warp(.55 + k * .4); shake = .05; if (k > .8) tsGoal = .14; } });
      warp(0); cut(V(1.0, .7, -8.4), V(2.7, 2.3, -11.2), 46); on('bar'); shake = .5; tw(.35, k => { bar.position.y = BAR + Math.sin(k * 40) * .035 * (1 - k); });
      emit(110, hit.clone().add(V(0, .16, 0)), { sp: 5, life: .7, size: .07, col: ['#fff', '#8ff3ff', '#ffd257'], g: -9 }); if (!calm) L.flash.value = .22;
      await flight(bez(hit, V(2.55, 1.5, -11.5), V(2.6, .5, -11.9), V(2.6, .3, NZ + .3)), .2, { spin: 20 }); goalMoment(ball.position, 4); quench(); blast.intensity = 0; blast.color.set(0xff6a30); await tw(.12); tsGoal = 1;
    },
    async 5() { // overhead kick: one continuous move, with the ball timed to arrive exactly where the boot does
      H?.puppet(.001); celebrating = false; hero.root.rotation.set(0, Math.PI, 0); hero.root.position.set(-.1, 0, -.35); keeperIdle = true;
      const hit = .88, end = 1.3, up = .08;
      overPose(hit); hero.root.updateMatrixWorld(true); const meet = hero.R.kn.localToWorld(V(0, -.4, -.24)); overPose(0);
      const vy = (meet.y - R) / (hit - up) + 4.9 * (hit - up), eye = V(0, 0, 0), look = V(0, 0, 0);
      const side = t => { const k = ease.io(clamp(t / end)), a = lerp(1.2, 1.75, k), far = portrait() ? 4.3 : 3.7; eye.set(Math.sin(a) * far, lerp(.7, 1.0, k), Math.cos(a) * far + .1); look.set(-.1, lerp(1.15, 1.6, k), -.05); cut(eye, look, 42); };
      let left = false;
      await tw(hit, k => {
        const t = k * hit, b = Math.max(0, t - up); overPose(t); side(t);
        ball.position.set(lerp(0, meet.x, clamp(b / (hit - up))), R + vy * b - 4.9 * b * b, lerp(.12, meet.z, clamp(b / (hit - up)))); ball.rotation.x = .4 + b * 9;
        if (!left && t > .42) { left = true; on('leap'); stamp(hero.root.position, '#ffd9a0', 2.6); dig(hero.root.position, 70, V(0, 0, .4), 3.6); }
        const slow = ease.io(clamp((t - .5) / .3)); tsGoal = lerp(1, .22, slow); warp(.2 * slow); L.mono.value = calm ? 0 : .6 * slow;
      });
      L.mono.value = 0; if (!calm) L.flash.value = .4; on('kick', 5); on('fire'); shake = .22; ball.material.emissiveIntensity = .35; fireball.material.opacity = .13; blast.intensity = 14; blaze(1, ['#ff2a06', '#ffd878'], 10); for (const [r, d] of [[3.2, .5], [2, .35], [1.1, .25]]) ring(meet, V(.35, .1, 1), { r, d, c: '#ffb070', a: .9 }); trailP.forEach(p => p.copy(ball.position)); tU.col.value.set('#ff5a1a'); tU.a.value = .4;
      emit(130, meet, { sp: 6, life: .8, size: .13, col: ['#ff5436', '#ffd257', '#ffffff'], g: -3 }); tsGoal = .5;
      tw(end - hit, k => overPose(hit + k * (end - hit)));
      let gone = false, hitHim = false; const dress = spray(.1, '#ffb27a', 6), chase = chaseCam(V(0, 0, 0), .66);
      await flight(bez(meet, V(-.9, 2.6, -3.5), V(-2.2, 2.7, -8), V(-2.95, 1.95, NZ + .85)), .74, { spin: 30, chase: (p, k) => {
        if (k < .13) { side(hit + k * .74); return; } // stay to see the ball leave the boot, then go with it
        if (!gone) { gone = true; tsGoal = .85; dive(-1, 1.0, .62, 1); }
        const near = 1 - ease.io(clamp((k - .13) / .5)); chase(p); cam.p.x += .3 + near * .45; cam.p.y = Math.max(.35, p.y + .22 + near * .5); cam.p.z = p.z + 2.3; warp(.32); shake = Math.max(shake, .03); if (k > .84) tsGoal = .3; if (!hitHim && k > .8) { hitHim = true; blastKeeper(); }
      }, fx: (p, k) => { dress(p, k); emit(5, p, { sp: .8, life: .5, size: .07, col: ['#ff3a10', '#ff6a20', '#ff9a30'], g: 1.5, spread: .16 }); blast.position.copy(p); } });
      warp(0); cut(V(-1.2, .8, -15.2), V(-2.4, 1.6, -10), 50); goalMoment(ball.position, 5); quench(); for (const r of [3.4, 2]) ring(ball.position, V(0, 0, 1), { r, d: .6, c: '#ffb070', a: 1 }); emit(160, ball.position, { sp: 5, up: 1.5, life: 1.1, size: .22, col: ['#ff3a10', '#ff8a3c', '#ffd070'], g: 1.5, spread: .4 }); on('fireworks'); await tw(.16); tsGoal = 1; fireworks(7); fireball.material.opacity = 0; ball.material.emissiveIntensity = .3; tw(.5, k => { blast.intensity = 14 * (1 - k); });
    },
    async save() { // straight at him
      cut(V(-1.2, .6, 3.4), V(.3, 1, -9), 40); await runUp(.6); strike(1); follow();
      const at = V(1.35, 1.0, GOAL_Z + .55); dive(1, .55, .5, .55);
      await flight(bez(SPOT, V(.5, .7, -4), V(1, 1.1, -8), at), .56, { chase: chaseCam(V(-.2, .4, 2.3), .5) });
      on('save'); shake = .2; emit(16, at, { sp: 2, life: .4, size: .07, col: ['#fff27a', '#fff'] }); hyp.v = .0; cut(V(-1.2, 1.1, -6.6), V(1.2, .8, -10.6), 42);
      await tw(.5, k => { const w = keep.root.position; ball.position.set(w.x + 1.25 * .75, .75 - .4 * k + w.y * .3, GOAL_Z + .8); });
      cut(V(1.0, 1.0, 3.2), V(-.35, 1.2, .2), 40); celebrating = true; hero.root.position.set(-.35, 0, .2); hero.root.rotation.set(0, -2.5, 0); pose(hero, [.1, .2, -.1, .2, 2.75, 2.05, 2.75, 2.05, .62, .22]); hero.head.rotation.x = -.4; sulk(); await tw(.95, k => { hero.body.position.y = .92 - .05 * k; }); hero.head.rotation.x = 0;
    },
    async over() { // out of time, over the bar
      cut(V(-1.4, .5, 3.2), V(0, 1.2, -9), 42); await runUp(.45); strike(2); follow(); keeperIdle = true;
      await flight(bez(SPOT, V(.4, 3, -4), V(1.2, 6.5, -9), V(2.2, 10, -26)), .95, { chase: (p, k) => { cam.l.lerp(p, .22); cam.p.z = lerp(3.2, 1.6, k); } });
      on('save'); hyp.v = 0; ball.position.y = -5; cut(V(1.0, 1.0, 3.2), V(-.35, 1.2, .2), 40); celebrating = true; hero.root.position.set(-.35, 0, .2); hero.root.rotation.set(0, -2.5, 0); pose(hero, [.1, .2, -.1, .2, 2.75, 2.05, 2.75, 2.05, .62, .22]); sulk(); await tw(.95);
    },
  };
  const warp = v => { L.warp.value = calm ? 0 : v; };
  const fireworks = async n => { for (let i = 0; i < n; i++) { const p = V(-26 + Math.random() * 52, 24 + Math.random() * 14, -44); emit(80, p, { sp: 13, life: 1.6, size: 1.3, col: [['#ff5436', '#ffb199'], ['#ffd257', '#fff'], ['#5ff0e0', '#fff']][i % 3], g: -5 }); on('pop'); await tw(.24); } };

  /* ---------- per-frame ---------- */
  const tmp = V(0, 0, 0);
  const fogA = C('#b5524a'), fogB = C('#0d1822'), hA = C('#ffb09a'), hB = C('#7fa6c4');
  function step(real) {
    real = Math.min(real, .05); ts += (tsGoal - ts) * (1 - Math.exp(-real * 26)); const dt = real * (rush ? 9 : ts); T += dt; U.t.value = T;
    const run = tweens; tweens = []; const done = [];
    for (const w of run) { w.t += dt; const k = clamp(w.t / w.dur); w.fn(w.e(k), k); if (k < 1) tweens.push(w); else done.push(w); } done.forEach(w => w.res());
    idle(); { const h = hero.root.position, d = Math.hypot(h.x - hx, h.z - hz) / Math.max(dt, 1e-4); hx = h.x; hz = h.z; if (H) { H.flap.value += (clamp(.1 + d * .12 + (hero.root.position.y + Math.max(0, hero.body.position.y - 1)) * .6, 0, 1) - H.flap.value) * .15; H.frame(dt); } if (K) { K.flap.value = keeperIdle ? .12 : .7; K.frame(dt); } } if (mode === 'home') homeCam(); if (mode === 'locker') lockerCam(); if (cam.fn) cam.fn(dt);
    // light
    night += (nightGoal - night) * (1 - Math.exp(-real * .9)); U.night.value = night;
    towers.forEach(o => { let a = clamp((night - o.at) * 7); if (a > 0 && a < 1) a *= Math.random() < .4 ? .25 : 1; o.lm.color.setScalar(.12 + a * 3.2); o.gm.opacity = a * .62; o.bm.uniforms.a.value = a * night; });
    sun.intensity = 3.0 * (1 - night); fill.intensity = .25 + night * .75; hemi.intensity = lerp(1.3, .38, night); rim.intensity = lerp(1.3, 2.5, night); hemi.color.lerpColors(hA, hB, night); flood.intensity = lerp(1.7, 2.7, night); strip.color.setScalar(lerp(.7, 2.0, night)); scene.fog.color.lerpColors(fogA, fogB, night); crowd.material.uniforms.fogC.value.copy(scene.fog.color); boardM.color.setScalar(lerp(.7, .72, night)); { const q = T / 4.2, f = q % 1; boardT.offset.x = (Math.floor(q) + ease.io(clamp((f - .78) / .22))) * .25; } if ((scrClock += real) > .08) { scrClock = 0; drawScreen(T); } renderer.toneMappingExposure = lerp(.98, 1.02, night);
    hyp.v += (hyp.base - hyp.v) * (1 - Math.exp(-dt * .42)); U.hype.value = hyp.v; netU.ht.value += dt;
    // ball in the net
    if (sink) { sink.v.y -= 9.8 * dt; ball.position.addScaledVector(sink.v, dt); if (ball.position.y < R) { ball.position.y = R; sink.v.y *= -.4; sink.v.multiplyScalar(.7); } ball.position.z = clamp(ball.position.z, NZ + .3, GOAL_Z + 1); ball.rotation.x += sink.v.z * dt * 4; }
    // particles
    for (let i = 0; i < PN; i++) { if (pl[i] <= 0) { ps[i] = 0; continue; } pl[i] -= dt; const v = pv[i]; v.y += pg[i] * dt; const d = Math.exp(-dt * 1.3); v.multiplyScalar(d); pp[i * 3] += v.x * dt; pp[i * 3 + 1] += v.y * dt; pp[i * 3 + 2] += v.z * dt; const a = clamp(pl[i] / pm[i]); ps[i] = pz[i] * (.4 + .6 * a); const c = pcol[i]; pc[i * 3] = c.r * a * 1.6; pc[i * 3 + 1] = c.g * a * 1.6; pc[i * 3 + 2] = c.b * a * 1.6; }
    pG.attributes.position.needsUpdate = pG.attributes.c.needsUpdate = pG.attributes.s.needsUpdate = true;
    cs.forEach((c, i) => { if (c.on) { c.v.y -= 6 * dt; c.v.multiplyScalar(Math.exp(-dt * 1.1)); c.v.x += Math.sin(T * 3 + i) * dt * 1.4; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; if (c.p.y < .02) { c.p.y = .02; c.v.set(0, 0, 0); c.w = 0; c.dead = (c.dead || 0) + dt; if (c.dead > 4) { c.on = false; c.dead = 0; c.w = 2 + Math.random() * 7; c.p.y = -20; } } } M4.compose(c.p, Q.setFromEuler(E.set(c.w ? c.r : 1.57, c.r * .7, c.r * .3)), S1); conf.setMatrixAt(i, M4); }); conf.instanceMatrix.needsUpdate = true;
    // ribbon
    if (tU.a.value > .01) { if (!sink) { for (let i = TN - 1; i > 0; i--) trailP[i].copy(trailP[i - 1]); trailP[0].copy(ball.position); } else tU.a.value *= Math.exp(-dt * 5); }
    for (let i = 0; i < TN; i++) { const p = trailP[i], q = trailP[Math.min(i + 1, TN - 1)]; tmp.subVectors(q, p).cross(V(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z)); if (tmp.lengthSq() > 1e-9) tmp.normalize(); tmp.multiplyScalar(R * .85 * (1 - i / TN)); tp.set([p.x + tmp.x, p.y + tmp.y, p.z + tmp.z, p.x - tmp.x, p.y - tmp.y, p.z - tmp.z], i * 6); } tG.attributes.position.needsUpdate = true;
    fireball.position.copy(ball.position); moveEffects(dt);
    { const him = mode === 'locker' || mode === 'home' || celebrating, f = him ? hero.root.position : ball.position; tmp.set(f.x, him ? 1.1 : f.y, f.z); const d = Math.max(.6, tmp.distanceTo(cam.p)); FU.focus.value += (d - FU.focus.value) * (1 - Math.exp(-real * 14)); const want = calm ? 0 : mode === 'locker' ? .85 : mode === 'home' ? .5 : party && celebrating ? .55 : mode === 'ask' ? .12 : .3; soft += (want - soft) * (1 - Math.exp(-real * 5)); FU.amt.value = soft; }
    // lens
    shake *= Math.exp(-real * 5); L.flash.value *= Math.exp(-real * 7);
    const s = calm ? 0 : shake * .16; camera.position.copy(cam.p).add(tmp.set((Math.random() - .5) * s, (Math.random() - .5) * s, (Math.random() - .5) * s)); camera.position.y = Math.max(.18, camera.position.y); camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0); camera.lookAt(cam.l);
    const f = 2 * Math.atan(Math.tan(cam.f * Math.PI / 360) * aspectK()) * 180 / Math.PI; if (Math.abs(f - camera.fov) > .01) { camera.fov = f; camera.updateProjectionMatrix(); }
    if (ticks) ticks(real);
  }

  /* ---------- quality ---------- */
  let ratio = Math.min(devicePixelRatio || 1, 1.75), slow = 0, seen = 0, level = 0;
  const resize = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); camera.aspect = w / h; camera.updateProjectionMatrix(); L.asp.value = w / h; pU.k.value = h * ratio / (2 * Math.tan(camera.fov * Math.PI / 360)); };
  const lower = () => { level++; if (level === 1) ratio = Math.min(ratio, 1.1); if (level === 2) { bloom.enabled = false; manG.instanceCount = seats.length * .6 | 0; lawnG.instanceCount = 5; FU.amt.value = 0; rim.castShadow = false; } if (level === 3) { ratio = .75; flood.castShadow = false; } resize(); };
  const watch = ms => { if (level > 2 || document.hidden || ms > 400) return; seen++; if (ms > 30) slow++; if (seen >= 80) { if (slow > 44) lower(); seen = slow = 0; } };

  let lastR = -1;
  const api = {
    ready, dress, step,
    // the big screen: score, shot number, results so far, and a word to flash
    board: o => { if (o.msg) info.at = T; Object.assign(info, { msg: '' }, o); },
    locker: () => { tweens = []; rush = false; L.wipe.value = 0; cam.fn = null; place(); mode = 'locker'; celebrating = false; spin = spinTo = .25; lockerGoal = 0; night = nightGoal = .85; H?.play('idle', { fade: .001 }); }, turn: d => { spinTo += d; }, zoom: v => { lockerGoal = v; if (v) spinTo = Math.round(spinTo / (Math.PI * 2)) * Math.PI * 2 + .2; }, showBack: () => { lockerGoal = 0; spinTo = Math.PI; },
    preview: n => { party = n; if (H) { spinTo = .1; H.play(n, { fade: .3, loop: false }); clearTimeout(api.pv); api.pv = setTimeout(() => { if (mode === 'locker') H.play('idle', { fade: .5 }); }, 4300); } },
     render: () => composer.render(), resize, watch, lower,
    setNight: v => { nightGoal = v; }, jumpNight: v => { night = nightGoal = v; }, hype: v => { hyp.v = Math.max(hyp.v, v); }, set onTick(f) { ticks = f; },
    skip: () => { rush = true; },
    home() { tweens = []; rush = false; L.wipe.value = 0; L.mono.value = L.dim.value = 0; blast.intensity = 0; keep.root.position.y = 0; cam.fn = null; mode = 'home'; celebrating = false; sink = null; place(); H?.puppet(.001); warp(0); tsGoal = 1; hyp.base = .14; },
    // cover the screen with ball panels, run fn underneath, uncover
    async wipe(fn) { on('wipe'); await tw(calm ? .2 : .42, k => { L.wipe.value = k; }); fn && fn(); rush = false; tw(calm ? .2 : .5, k => { L.wipe.value = 1 + k; }).then(() => { L.wipe.value = 0; }); },
    ask(r) { // fly in from somewhere new each round and settle behind the ball
      mode = 'ask'; celebrating = false; sink = null; rush = false; tsGoal = 1; place(); H?.play(['warm', 'idle', 'look', 'breathe'][r % 4], { fade: .001, at: Math.random() * .5 }); hyp.base = .1; const q = qCam();
      const starts = [[V(-26, 15, 12), V(0, 2, -11)], [V(18, 2.2, -16), V(0, 1, -4)], [V(0, 24, -34), V(0, 0, 0)], [V(-9, .5, -12), V(1, 1, 2)], [V(24, 11, 26), V(0, 1, -8)], [V(-2, .4, -14.4), V(0, 1, 3)], [V(0, 34, 40), V(0, 0, -11)]];
      const s = starts[r % 7]; if (calm) return cut(q.p, q.l, q.f), Promise.resolve();
      cut(s[0], s[1], 52); warp(.6); const a = s[0].clone(), b = s[1].clone(), m = a.clone().lerp(q.p, .55).add(V(a.x > 0 ? 3 : -3, 1.2, 3));
      return tw(1.25, (k, raw) => { const u = 1 - k; cam.p.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(m, 2 * u * k).addScaledVector(q.p, k * k); cam.l.lerpVectors(b, q.l, ease.io(k)); cam.f = lerp(52, q.f, k); cam.roll = Math.sin(raw * 3.14) * .1 * (a.x > 0 ? 1 : -1); warp(.6 * (1 - raw)); }, ease.out).then(() => { cam.fn = () => { const z = qCam(); cam.p.copy(z.p).add(V(Math.sin(T * .3) * .12, Math.sin(T * .43) * .04, 0)); cam.l.copy(z.l); cam.f = z.f; }; });
    },
    focus(k) { tw(.35, a => { L.dim.value = lerp(L.dim.value, k, a); }); },
    async shoot(kind, { quick = false } = {}) {
      mode = 'shot'; cam.fn = null; rush = false; tsGoal = 1; L.dim.value = 0; let r = kind; if (kind === lastR && kind < 3) r = kind; lastR = kind;
      await F[r](); tsGoal = 1; warp(0); L.mono.value = 0;
      if (typeof kind === 'number') { await tw(quick ? .25 : .55); if (!quick) { celebrate(); celebCam(); await tw(1.1); } }
      rush = false;
    },
    debug: { hero, keep, ball, THREE, scene, camera, get H() { return H; }, cam, cut, get level() { return level; }, renderer, get T() { return T; } },
  };
  place(); resize();
  // Draw every effect once behind the scenes, so the first big shot does not stutter while the graphics card catches up.
  const warmUp = () => { const list = [comet, furrow, ...rings.map(o => o.m)], was = list.map(o => o.visible); list.forEach(o => { o.visible = true; o.frustumCulled = false; }); CU.pow.value = .5; L.warp.value = .3; blast.intensity = 1; composer.render(); list.forEach((o, i) => { o.visible = was[i]; }); CU.pow.value = 0; L.warp.value = 0; blast.intensity = 0; };
  api.ready = ready.then(warmUp);
  return api;
}
