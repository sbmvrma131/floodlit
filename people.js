// The human players: rigged models, motion capture, and kits painted from the player's own choices.
// Models and motion come from the Microsoft Rocketbox library (MIT licence, see models/LICENSE.txt).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TONE = {"dreads": [1.0, 1.0, 1.0], "crop": [1.1, 1.128, 1.341], "afro": [0.68, 0.689, 0.727], "fade": [0.418, 0.371, 0.375], "goatee": [0.57, 0.553, 0.5], "ponytail": [0.994, 1.113, 1.318], "blond": [1.068, 1.197, 1.4], "curtains": [0.964, 0.977, 0.898], "bob": [1.021, 1.106, 1.295], "fringe": [1.0, 1.113, 1.364], "bun": [0.984, 1.046, 1.091]};
const FEMALE = new Set(['bob', 'fringe', 'bun']), HAIR = new Set(['dreads', 'afro', 'ponytail', 'curtains', 'bob', 'fringe', 'bun']);
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const here = f => new URL('./models/' + f, import.meta.url).href;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = h => { const [r, g, b] = rgb(h); return .299 * r + .587 * g + .114 * b; };

export function createPeople(scene, time) {
  const texL = new THREE.TextureLoader(), gl = new GLTFLoader(), cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const tex = (f, colour) => once('t' + f, async () => { const t = await texL.loadAsync(here(f)); t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const pixels = f => once('p' + f, async () => { const im = new Image(); im.src = here(f); await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 1024, 1024); return g.getImageData(0, 0, 1024, 1024).data; });

  /* ---------- kits ---------- */
  async function paintKit(canvas, look, face, gloves) {
    const [K, S] = await Promise.all([pixels('kit.webp'), pixels('skin.webp')]); canvas.width = canvas.height = 1024;
    const g = canvas.getContext('2d'), im = g.createImageData(1024, 1024), D = im.data, tone = TONE[face] || [1, 1, 1];
    const c1 = rgb(look.c1), c2 = rgb(look.c2), sh = rgb(look.shorts), so = rgb(look.socks), tr = rgb(look.trim), bo = rgb(look.boots), gv = gloves && rgb(gloves), k = 1932 / 1024, p = look.pattern;
    const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], sleeve = p === 'solid' || p === 'sash' || p === 'chevron' || p === 'fade' ? c1 : c2;
    for (let y = 0, i = 0; y < 1024; y++) { const Y = y * k; for (let x = 0; x < 1024; x++, i += 4) {
      const X = x * k, zone = Math.round(K[i + 1] / 32), shade = K[i] / 127; let c;
      if (zone === 0) { if (gv && Y > 1690 && (X < 455 || X > 1478)) { const l = .72 + .28 * (S[i] / 200); D[i] = gv[0] * l; D[i + 1] = gv[1] * l; D[i + 2] = gv[2] * l; } else { D[i] = Math.min(255, S[i] * tone[0]); D[i + 1] = Math.min(255, S[i + 1] * tone[1]); D[i + 2] = Math.min(255, S[i + 2] * tone[2]); } D[i + 3] = 255; continue; }
      if (zone === 1) { const dx = Math.abs(X - 966), dy = Math.abs(Y - 905), front = Y > 905;
        c = p === 'stripes' ? (Math.floor((dx + 33) / 66) % 2 ? c2 : c1) : p === 'hoops' ? (Math.floor(dy / 118) % 2 ? c2 : c1) : p === 'halves' ? (X < 966 ? c1 : c2) : p === 'sash' ? (Math.abs((X - 966) * (front ? 1 : -1) * 1.15 + dy - 420) < 105 ? c2 : c1) : p === 'chevron' ? (front && dy - 330 + dx * .55 > 0 && dy - 330 + dx * .55 < 120 ? c2 : c1) : p === 'fade' ? mixc(c1, c2, clamp((dy - 180) / 620)) : c1; }
      else if (zone === 2) c = sh; else if (zone === 3) c = Y > 655 && Y < 700 || Y > 722 && Y < 740 ? tr : so; else if (zone === 4) c = sleeve; else if (zone === 6) c = tr;
      else { const l = K[i + 2] / 255; const q = l > .55 ? 1 : clamp(.58 + l * 1.5, 0, 1.05); c = l > .55 ? mixc(bo, tr, .35) : bo; D[i] = Math.min(255, c[0] * q); D[i + 1] = Math.min(255, c[1] * q); D[i + 2] = Math.min(255, c[2] * q); D[i + 3] = 255; continue; }
      const s = .28 + shade * .72; D[i] = Math.min(255, c[0] * s); D[i + 1] = Math.min(255, c[1] * s); D[i + 2] = Math.min(255, c[2] * s); D[i + 3] = 255;
    } }
    g.putImageData(im, 0, 0);
    const busy = !['solid', 'sash', 'chevron'].includes(p), base = busy ? (light(look.c1) + light(look.c2)) / 2 : light(look.c1), fill = base > 140 ? '#101218' : '#ffffff', edge = base > 140 ? '#ffffff' : '#101218';
    const text = (t, X, Y, size, turn, w = 999, ring = 0) => { g.save(); g.translate(X / k, Y / k); if (turn) g.rotate(Math.PI); g.font = `400 ${size / k}px "Shirt", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (ring) { g.lineWidth = ring / k; g.strokeStyle = edge; g.lineJoin = 'round'; g.strokeText(t, 0, 0, w / k); } g.fillStyle = fill; g.fillText(t, 0, 0, w / k); g.restore(); };
    text(look.num, 966, 445, 330, 1, 340, busy ? 24 : 0); text((look.name || '').toUpperCase(), 966, 660, 84, 1, 380, busy ? 14 : 0); text(look.num, 1040, 1120, 74, 0, 90, busy ? 12 : 0); text('SEVEN SHOTS', 966, 1250, 66, 0, 340, busy ? 14 : 0);
    g.fillStyle = light(look.shorts) > 140 ? '#101218' : '#fff'; g.font = `400 ${100 / k}px "Shirt", Impact, sans-serif`; g.textAlign = 'center'; g.fillText(look.num, 332 / k, 340 / k);
  }

  /* ---------- materials: skin that lets light through, cloth that moves ---------- */
  const human = (m, o) => { // o: { zones: texture or null, flap: uniform }
    m.onBeforeCompile = sh => {
      sh.uniforms.zoneMap = { value: o.zones }; sh.uniforms.tt = time; sh.uniforms.flap = o.flap; sh.uniforms.unit = o.unit || { value: 1 };
      if (o.zones) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D zoneMap;uniform float tt,flap,unit;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float zz=floor(texture2D(zoneMap,uv).g*255./32.+.5);float cloth=(zz==1.||zz==4.)?1.:zz==2.?1.3:0.;
        if(cloth>0.){vec3 pm=position/unit;float w=sin(pm.y*23.+pm.x*19.+pm.z*21.+tt*9.)+sin(pm.x*31.-pm.z*27.+pm.y*13.+tt*13.);transformed+=normal*unit*w*cloth*(.0007+flap*.0034);}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nfloat gSkin=${o.zones ? '0.' : '1.'};float gCloth=0.;uniform sampler2D zoneMap;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          ${o.zones ? 'float zf=floor(texture2D(zoneMap,vMapUv).g*255./32.+.5);if(zf<.5){gSkin=1.;roughnessFactor=.50;}else if(zf>4.5&&zf<5.5)roughnessFactor=.30;else{gCloth=1.;roughnessFactor=.84;}' : 'float hl=dot(diffuseColor.rgb,vec3(.3,.6,.1));roughnessFactor=mix(.92,.48,smoothstep(.012,.075,hl));gSkin=smoothstep(.012,.06,hl);'}`)
        .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'float rawNL=dot(geometryNormal,directLight.direction);vec3 wr=vec3(.38,.13,.07);vec3 irradiance=directLight.color*mix(vec3(dotNL),clamp((vec3(rawNL)+wr)/(1.+wr),0.,1.),gSkin);').replace('reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += dotNL * directLight.color *'))
        .replace('#include <opaque_fragment>', 'float fz=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*fz*(gCloth*.55+gSkin*.18)*(.25+reflectedLight.indirectDiffuse*2.);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'human' + !!o.zones; return m;
  };

  /* ---------- motion capture ---------- */
  let motion = null; const loadMotion = once('motion', async () => { const [j, b] = await Promise.all([fetch(here('motion.json')).then(r => r.json()), fetch(here('motion.bin')).then(r => r.arrayBuffer())]); motion = { ...j, data: new Int16Array(b) }; const N = 3 + j.bones.length * 4; for (const c of Object.values(j.clips)) { c.at = c.o / 2; c.N = N; } });
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const readQ = (c, f, b, out) => { const D = motion.data, i = c.at + f * c.N + 3 + b * 4; return out.set(D[i] / 32767, D[i + 1] / 32767, D[i + 2] / 32767, D[i + 3] / 32767); };
  const nlerp = (a, b, t) => { const d = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w, s = d < 0 ? -1 : 1; return a.set(lerp(a.x, b.x * s, t), lerp(a.y, b.y * s, t), lerp(a.z, b.z * s, t), lerp(a.w, b.w * s, t)).normalize(); };
  const sampleQ = (c, t, b, out) => { const f = clamp(t / c.d) * (c.n - 1), i = Math.min(c.n - 1, f | 0), j = Math.min(c.n - 1, i + 1); return nlerp(readQ(c, i, b, out), readQ(c, j, b, qb), f - i); };
  const sampleP = (c, t, out) => { const f = clamp(t / c.d) * (c.n - 1), i = Math.min(c.n - 1, f | 0), j = Math.min(c.n - 1, i + 1), D = motion.data, a = c.at + i * c.N, b = c.at + j * c.N, k = f - i; return out.set(lerp(D[a], D[b], k) / 8000, lerp(D[a + 1], D[b + 1], k) / 8000, lerp(D[a + 2], D[b + 2], k) / 8000); };
  // A loop that does not start where it ended fades its last half second into its beginning.
  const TAIL = .5, len = c => c.v ? c.d : c.d - TAIL;
  const layerQ = (l, b, out) => { const c = l.c; sampleQ(c, l.t, b, out); if (l.loop && !c.v && l.t < TAIL && l.round) { sampleQ(c, len(c) + l.t, b, qa); const k = l.t / TAIL, tmp = out.clone(); out.copy(qa); nlerp(out, tmp, k); } return out; };
  const pa = V(0, 0, 0); const layerP = (l, out) => { const c = l.c; sampleP(c, l.t, out); if (l.loop && !c.v && l.t < TAIL && l.round) { sampleP(c, len(c) + l.t, pa); out.lerpVectors(pa, out.clone(), l.t / TAIL); } return out; };

  /* ---------- one person ---------- */
  async function person(fig, look, { gloves = null } = {}) {
    const self = { fig, look, flap: { value: .2 }, shout: 0, gaze: 0, nod: 0, layers: [], mocap: 0, want: 0, rate: 6 }; let root = null, list = [], byBone, pel, hold, holdQ, lids = [], jaw = null, jawQ, jawAxis, S = 1.07, blinkT = 2;
    const canvas = document.createElement('canvas'), skinTex = new THREE.CanvasTexture(canvas); skinTex.flipY = false; skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.anisotropy = 8;
    const zones = await tex('kit.webp').then(t => { const z = t.clone(); z.minFilter = z.magFilter = THREE.NearestFilter; z.generateMipmaps = false; z.needsUpdate = true; return z; });
    let faceNow = null, turn = 0;
    self.dress = async next => {
      const my = ++turn; look = self.look = { ...look, ...next }; await document.fonts?.load?.('40px Shirt').catch(() => { });
      const face = look.face, change = face !== faceNow, got = change && await Promise.all([gl.loadAsync(here(face + '.glb')), tex(face + '.webp', 1), tex(face + '-n.webp'), HAIR.has(face) ? tex(face + '-h.webp', 1) : null, tex('body-n.webp'), loadMotion]);
      await paintKit(canvas, look, face, gloves); if (my !== turn) return; skinTex.needsUpdate = true; if (!change) return; faceNow = face;
      const [g, head, headN, hair, bodyN] = got, unit = { value: 1 }, M = {
        body: human(new THREE.MeshStandardMaterial({ map: skinTex, normalMap: bodyN, normalScale: new THREE.Vector2(1.25, 1.25), roughness: .8, envMapIntensity: .8 }), { zones, flap: self.flap, unit }),
        head: human(new THREE.MeshStandardMaterial({ map: head, normalMap: headN, normalScale: new THREE.Vector2(1.1, 1.1), roughness: .48, envMapIntensity: .75 }), { zones: null, flap: self.flap }),
        opacity: hair && new THREE.MeshStandardMaterial({ map: hair, alphaTest: .3, side: THREE.DoubleSide, roughness: .86, envMapIntensity: .45 }) };
      if (root) { scene.remove(root); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
      root = g.scene; S = FEMALE.has(face) ? 1.02 : 1.07; root.rotation.y = Math.PI; root.scale.setScalar(S); root.updateMatrixWorld(true);
      root.traverse(o => { if (o.isMesh) { o.material = M[/head/.test(o.material.name) ? 'head' : /opacity/.test(o.material.name) ? 'opacity' : 'body']; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material === M.body) { o.geometry.computeBoundingBox(); const z = o.geometry.boundingBox.getSize(V(0, 0, 0)); unit.value = Math.max(z.x, z.y, z.z) / 1.75; } } });
      const B = {}; root.traverse(o => { if (o.isBone) B[o.name.replace(/^Bip01_?/, '').replace(/_/g, '')] = o; });
      const wp = o => o.getWorldPosition(V(0, 0, 0)), wq = o => o.getWorldQuaternion(new THREE.Quaternion()), down = V(0, -1, 0); list = [];
      const add = (n, src, src2, k, al) => { const b = B[n]; if (!b) return; const raw = wq(b); list.push({ n, b, src, src2, k, raw, id: motion.bones.indexOf(n), rest: al ? al.clone().multiply(raw) : raw, q: new THREE.Quaternion() }); };
      const toDown = (a, b) => new THREE.Quaternion().setFromUnitVectors(wp(B[b]).sub(wp(B[a])).normalize(), down);
      add('Pelvis', fig.body); add('Spine', fig.body, fig.chest, .3); add('Spine1', fig.body, fig.chest, .65); add('Spine2', fig.chest); add('Neck', fig.chest, fig.head, .4); add('Head', fig.head);
      for (const [s, J] of [['L', fig.L], ['R', fig.R]]) {
        const ua = toDown(s + 'UpperArm', s + 'Forearm'), fa = toDown(s + 'Forearm', s + 'Hand'), th = toDown(s + 'Thigh', s + 'Calf'), ca = toDown(s + 'Calf', s + 'Foot');
        add(s + 'Clavicle', fig.chest, J.arm, .16); add(s + 'UpperArm', J.arm, null, 0, ua); add(s + 'Forearm', J.el, null, 0, fa); add(s + 'Hand', J.el, null, 0, fa); add(s + 'Thigh', J.leg, null, 0, th); add(s + 'Calf', J.kn, null, 0, ca); add(s + 'Foot', J.kn); list[list.length - 1].toe = J; add(s + 'Toe0', J.kn); list[list.length - 1].toe = J;
      }
      byBone = new Map(list.map(o => [o.b, o])); pel = B.Pelvis; hold = pel.parent; holdQ = wq(hold);
      root.traverse(o => { if (o.isBone && /Finger[1-4]/.test(o.name)) o.rotateZ(gloves ? -.12 : -.35); });
      lids = ['L', 'R'].map(s => ({ b: B[s + 'EyeBlinkTop'], a: B[s + 'EyeBlinkTop']?.position.clone(), z: B[s + 'EyeBlinkBottom']?.position.clone() })).filter(l => l.b && l.z); jaw = B.MJaw; if (jaw) { jawQ = jaw.quaternion.clone(); jawAxis = V(1, 0, 0).applyQuaternion(wq(jaw.parent).invert()).normalize(); }
      fig.root.traverse(o => { if (o.isMesh) o.visible = false; }); root.visible = false; scene.add(root); self.model = root;
    };
    self.play = (name, { fade = .3, loop = true, rate = 1, at = 0 } = {}) => { const c = motion?.clips[name]; if (!c) return; self.layers.push({ c, t: at * c.d, loop, rate, w: self.layers.length && self.mocap > .02 ? 0 : 1, fade: Math.max(.001, fade), round: false }); self.want = 1; self.rate = 1 / Math.max(.001, fade); if (self.layers.length > 3) self.layers.shift(); };
    self.pace = r => { const l = self.layers[self.layers.length - 1]; if (l) l.rate = r; };
    self.puppet = (fade = .2) => { self.want = 0; self.rate = 1 / Math.max(.001, fade); if (fade <= .001) { self.mocap = 0; self.layers.length = 0; } };
    const q = new THREE.Quaternion(), qm = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler(), v = V(0, 0, 0), pm = V(0, 0, 0), p2 = V(0, 0, 0), X = V(1, 0, 0), Y = V(0, 1, 0);
    self.frame = dt => {
      if (!root) return; self.mocap = clamp(self.mocap + Math.sign(self.want - self.mocap) * Math.min(Math.abs(self.want - self.mocap), dt * self.rate)); if (!self.mocap && !self.want) self.layers.length = 0;
      for (const l of self.layers) { l.t += dt * l.rate; l.w = Math.min(1, l.w + dt / l.fade); const L = len(l.c); if (l.loop) while (l.t >= L) { l.t -= L; l.round = true; } else l.t = Math.min(l.t, l.c.d); }
      while (self.layers.length > 1 && self.layers[1].w >= 1) self.layers.shift();
      fig.root.updateMatrixWorld(true); root.visible = fig.root.visible; fig.root.getWorldQuaternion(qr); const m = self.layers.length ? self.mocap * self.mocap * (3 - 2 * self.mocap) : 0;
      for (const o of list) {
        if (m < 1) { o.src.getWorldQuaternion(o.q); if (o.src2) o.q.slerp(o.src2.getWorldQuaternion(q), o.k); if (o.toe) { o.toe.kn.localToWorld(v.set(0, -.42, 0)); o.q.multiply(q.setFromEuler(e.set(-.75 * clamp((v.y - .14) / .4), 0, 0))); } o.q.multiply(o.rest); }
        if (m > 0) { layerQ(self.layers[0], o.id, qm); for (let i = 1; i < self.layers.length; i++) { const l = self.layers[i], w = l.w * l.w * (3 - 2 * l.w), t = layerQ(l, o.id, q); nlerp(qm, t.clone(), w); } qm.premultiply(qr).multiply(o.raw); if (m >= 1) o.q.copy(qm); else o.q.slerp(qm, m); }
        if (o.n === 'Head' && (self.gaze || self.nod)) { q.setFromAxisAngle(Y, self.gaze); o.q.premultiply(q); q.setFromAxisAngle(v.copy(X).applyQuaternion(qr), self.nod); o.q.premultiply(q); }
        const up = byBone.get(o.b.parent); o.b.quaternion.copy((up ? q.copy(up.q) : q.copy(holdQ)).invert().multiply(o.q));
      }
      fig.body.getWorldPosition(v); if (m > 0) { layerP(self.layers[0], pm); for (let i = 1; i < self.layers.length; i++) { const l = self.layers[i]; pm.lerp(layerP(l, p2), l.w * l.w * (3 - 2 * l.w)); } pm.multiplyScalar(S).applyQuaternion(qr).add(fig.root.position); v.lerp(pm, m); }
      pel.position.copy(hold.worldToLocal(v));
      blinkT -= dt; const bk = blinkT < .16 ? Math.sin(clamp(1 - blinkT / .16) * Math.PI) : 0; if (blinkT <= 0) blinkT = 1.6 + Math.random() * 3.4; for (const l of lids) l.b.position.lerpVectors(l.a, l.z, bk * .95);
      if (jaw) jaw.quaternion.copy(q.setFromAxisAngle(jawAxis, self.shout * .32)).multiply(jawQ);
    };
    await self.dress({}); return self;
  }
  return { person, ready: loadMotion };
}
