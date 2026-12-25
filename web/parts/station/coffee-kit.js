// Shared by station-atm.js, station-coffee.js and mods/quests/cafe: merged solid geometry with per-part surface values,
// one patched standard material (roughness, metal, self light, grain and wear per vertex), a decal atlas and paper cups.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
// surface patterns
export const PAT = { paint: 0, brushed: 1, wood: 2, stone: 3, clean: 4 };

export function material({ map = null, lit = 0, side = THREE.FrontSide, alphaTest = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, side, alphaTest });
  m.userData.uLit = { value: lit }; m.userData.selfLit = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uLit = m.userData.uLit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRM; varying vec4 vRM; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM; vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uLit; varying vec4 vRM; varying vec3 vObj;
float kh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float kn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(kh(i), kh(i+vec3(1,0,0)), f.x), mix(kh(i+vec3(0,1,0)), kh(i+vec3(1,1,0)), f.x), f.y), mix(mix(kh(i+vec3(0,0,1)), kh(i+vec3(1,0,1)), f.x), mix(kh(i+vec3(0,1,1)), kh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float kRough = vRM.x;
{ float p = floor(vRM.w + .5);
  float big = kn(vObj * 7.), fine = kn(vObj * 160.);
  if (p < 3.5) { diffuseColor.rgb *= .92 + .14 * big; kRough += (kn(vObj * 23.) - .5) * .18; }
  if (p == 1.) { float s = kn(vObj * vec3(5., 900., 5.)); diffuseColor.rgb *= .9 + .2 * s; kRough += (s - .5) * .22; }
  if (p == 2.) { float g = kn(vObj * vec3(90., 4., 90.) + kn(vObj * 9.) * 2.); diffuseColor.rgb *= .68 + .66 * g; kRough += (g - .5) * .2; }
  if (p == 3.) { diffuseColor.rgb *= .8 + .42 * fine; kRough += (fine - .5) * .25; }
  if (p == 0.) diffuseColor.rgb *= .97 + .06 * fine;
  if (p < 3.5) diffuseColor.rgb *= mix(.72, 1., smoothstep(0., .28, vObj.y + .03 * big));
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vRM.z + uLit);');
  };
  m.customProgramCacheKey = () => 'cafe-unit-' + (map ? 'm' : 'p') + side;
  return m;
}

const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const rb = new Map();

export class Solid {
  constructor() { this.p = []; this.n = []; this.c = []; this.rm = []; this.uv = []; this.i = []; this.v = 0; this.base = null; }
  // o: { c: colour, r: roughness, m: metal, g: self light, p: pattern }; at: [x,y,z]; rot: [rx,ry,rz]; s: scale [sx,sy,sz]
  add(geo, o = {}, at = [0, 0, 0], rot = null, s = null, uv = null) {
    M.compose(V.set(at[0], at[1], at[2]), rot ? Q.setFromEuler(E.set(rot[0], rot[1], rot[2])) : Q.identity(), s ? S.set(s[0], s[1], s[2]) : S.set(1, 1, 1));
    if (this.base) M.premultiply(this.base);
    N.getNormalMatrix(M); C.set(o.c ?? 0xffffff);
    const P = geo.attributes.position, No = geo.attributes.normal, U = geo.attributes.uv, start = this.v;
    for (let k = 0; k < P.count; k++) {
      V.fromBufferAttribute(P, k).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(No, k).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z);
      this.c.push(C.r, C.g, C.b); this.rm.push(o.r ?? .5, o.m ?? 0, o.g ?? 0, o.p ?? 0);
      if (uv) this.uv.push(uv[0] + (uv[2] - uv[0]) * U.getX(k), uv[1] + (uv[3] - uv[1]) * U.getY(k)); else this.uv.push(0, 0);
    }
    const I = geo.index, flip = M.determinant() < 0;
    const n = I ? I.count : P.count;
    for (let k = 0; k < n; k += 3) { const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, c = I ? I.getX(k + 2) : k + 2; this.i.push(start + a, start + (flip ? c : b), start + (flip ? b : c)); }
    this.v += P.count;
    return [start, this.v];
  }
  // rounded box of size w, h, d centred at `at`, edge radius r
  box(w, h, d, o, at, r = .006, rot = null, seg = 1) {
    r = Math.min(r, w / 2 - .0005, h / 2 - .0005, d / 2 - .0005); if (Math.min(w, h, d) < .019 || r < .0025) r = 0;   // small things stay plain boxes: rounding costs 9 to 25 times the triangles
    const key = [w, h, d, r, seg].join(); let g = rb.get(key);
    if (!g) { g = r > .0012 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d); rb.set(key, g); }
    return this.add(g, o, at, rot);
  }
  cyl(r0, r1, h, o, at, seg = 16, rot = null, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), o, at, rot); }
  sphere(r, o, at, seg = 12, s = null, rot = null) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), o, at, rot, s); }
  // profile [[radius, y]...] turned about the y axis
  lathe(profile, o, at, seg = 24, rot = null, s = null) { const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg); g.computeVertexNormals(); return this.add(g, o, at, rot, s); }
  tube(pts, r, o, seg = 16, sides = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, sides, false), o); }
  torus(R, r, o, at, rot = null, seg = 24, sides = 8, arc = PI * 2) { return this.add(new THREE.TorusGeometry(R, r, sides, seg, arc), o, at, rot); }
  // a flat label from the atlas: centre, size, facing +z before rot
  decal(cell, w, h, at, rot = null, o = {}) { return this.add(new THREE.PlaneGeometry(w, h), { c: 0xffffff, r: .45, p: PAT.clean, ...o }, at, rot, null, cell); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aRM', new THREE.Float32BufferAttribute(this.rm, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  mesh(mat, name, shadow = true) { const m = new THREE.Mesh(this.geometry(), mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; return m; }
}

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const AR = '"Geeza Pro","Baghdad","Noto Naskh Arabic",sans-serif', EN = '"Avenir Next","Helvetica Neue",Arial,sans-serif';
export function text(g, t, x, y, px, col, o = {}) {
  g.save(); g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.direction = /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr';
  g.font = `${o.w || 700} ${px}px ${/[\u0600-\u06ff]/.test(t) ? AR : EN}`; g.fillStyle = col; g.fillText(t, x, y, o.max); g.restore();
}
export function round(g, x, y, w, h, r, fill, stroke, lw = 3) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }

// a label atlas: cell(w, h, paint) draws a picture and returns its uv rectangle
export function atlas(size = 1024) {
  const c = canvas(size, size), g = c.getContext('2d'); let x = 4, y = 4, row = 0;
  const tex = texture(c);
  return { tex, canvas: c, cell(w, h, paint) {
    if (x + w + 4 > size) { x = 4; y += row + 8; row = 0; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); paint(g, w, h); g.restore();
    const uv = [(x + .5) / size, 1 - (y + h - .5) / size, (x + w - .5) / size, 1 - (y + .5) / size];
    x += w + 8; row = Math.max(row, h); tex.needsUpdate = true; return uv;
  } };
}

// ---------------------------------------------------------------- cups
export const SIZES = { s: { r0: .024, r1: .032, h: .062 }, m: { r0: .028, r1: .039, h: .098 }, l: { r0: .03, r1: .043, h: .128 } };
let cupMat = null, wrap = null, clearMat = null;
function wrapTexture() {
  const c = canvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#b98a58'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#a3764622' : '#d4ab7a33'; g.fillRect((i * 97.3) % 512, (i * 41.7) % 256, 1.5, 5); }
  for (const x of [128, 384]) { g.fillStyle = '#3a2316'; g.beginPath(); g.arc(x, 112, 70, 0, 7); g.fill(); text(g, 'بُن البلد', x, 100, 36, '#f2e3c6'); text(g, 'BON EL BALAD', x, 146, 15, '#f2e3c6'); }
  g.fillStyle = '#7a5432'; g.fillRect(0, 6, 512, 5); g.fillRect(0, 245, 512, 5);
  return texture(c);
}
const LIQUID = { turkish: 0x2a1408, espresso: 0x32180a, cappuccino: 0xc79a6b, latte: 0xc9a37a, spanish: 0xbd8a58, iced: 0xa77b52, tea: 0x8a3a0c };
// a cup with its base at the origin: group.setFill(0..1), group.lid.visible, group.top = height
export function makeCup(sizeKey, drink) {
  const s = SIZES[sizeKey], { r0, r1, h } = s, iced = drink === 'iced', g = new THREE.Group();
  wrap ||= wrapTexture(); cupMat ||= material({ lit: .05, side: THREE.DoubleSide }); 
  const at = y => r0 + (r1 - r0) * y / h;
  const body = new Solid(), lid = new Solid();
  if (iced) {
    clearMat ||= new THREE.MeshStandardMaterial({ color: 0xdfeef2, transparent: true, opacity: .22, roughness: .06, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
    const shell = new THREE.Mesh(new THREE.LatheGeometry([[.001, 0], [r0, 0], [r1, h], [r1 + .003, h + .002], [r1 + .0035, h + .005]].map(p => new THREE.Vector2(...p)), 28), clearMat); shell.renderOrder = 3; g.add(shell);
    for (const y of [h - .008, .006]) body.torus(at(y) + .0006, .0008, { c: 0xe8f4f6, r: .1, p: PAT.clean }, [0, y, 0], [PI / 2, 0, 0], 32, 5);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, rr = at(h * .7) * .55; body.box(.017, .016, .017, { c: 0xd9eef2, r: .08, g: .12, p: PAT.clean }, [Math.cos(a) * rr, h * .45 + (i % 4) * .016, Math.sin(a) * rr], .004, [a, a * 1.7, .3]); }
    lid.lathe([[r1 + .004, h], [r1 + .004, h + .006], [r1 * .8, h + .02], [r1 * .35, h + .032], [.006, h + .033]], { c: 0xcfe2e6, r: .08, p: PAT.clean }, [0, 0, 0], 28);
    lid.tube([[.004, h - .08, 0], [.006, h + .02, 0], [.012, h + .09, .004]], .0035, { c: 0x1f7a5a, r: .3, p: PAT.clean }, 10, 8);
  } else {
    body.lathe([[.001, .004], [r0, .001], [r0 + .0012, .004], [r1, h - .002], [r1 + .0028, h], [r1 + .0008, h + .0028], [r1 - .0016, h], [r0 - .002, .008], [.001, .008]], { c: 0xf1ece0, r: .72, p: PAT.clean }, [0, 0, 0], 28);
    const sy = h * .24, sh = h * .5, sleeve = new THREE.CylinderGeometry(at(sy + sh) + .0022, at(sy) + .0022, sh, 36, 1, true);
    const wm = new THREE.Mesh(sleeve.translate(0, sy + sh / 2, 0), new THREE.MeshStandardMaterial({ map: wrap, roughness: .92, emissive: 0xffffff, emissiveMap: wrap, emissiveIntensity: .05 })); wm.rotation.y = -PI / 2; g.add(wm);
    lid.lathe([[r1 + .004, h - .006], [r1 + .0042, h + .003], [r1 + .001, h + .006], [r1 - .003, h + .0055], [r1 - .007, h + .0125], [r1 * .45, h + .0138], [.001, h + .0132]], { c: 0x17130f, r: .32, p: PAT.clean }, [0, 0, 0], 28);
    lid.box(.012, .0035, .007, { c: 0x050403, r: .6, p: PAT.clean }, [0, h + .0145, r1 * .68], .0012);
    lid.torus(r1 - .011, .0016, { c: 0x241d17, r: .3, p: PAT.clean }, [0, h + .0132, 0], [PI / 2, 0, 0], 28, 5);
  }
  const bm = body.mesh(cupMat, 'cup'); g.add(bm);
  const lm = lid.mesh(cupMat, 'lid'); g.add(lm);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(1, iced ? .76 : .82, 1, 28), new THREE.MeshStandardMaterial({ color: LIQUID[drink] ?? 0x3a2010, roughness: .18, emissive: LIQUID[drink] ?? 0x3a2010, emissiveIntensity: .08 }));
  g.add(liq);
  if (drink === 'tea') for (const [x, z, a] of [[.008, .004, .4], [-.007, -.008, 2.1], [-.006, .01, 4]]) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(.009, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3f7d2a, roughness: .7 })); leaf.scale.set(1, .18, .55); leaf.position.set(x, 0, z); leaf.rotation.y = a; liq.userData.leaves ||= []; liq.userData.leaves.push(leaf); g.add(leaf); }
  g.lid = lm; g.top = h; g.size = s;
  g.setFill = f => {
    liq.visible = f > .02; const y = .008 + (h - .02) * f, r = at(y) - .0022; liq.scale.set(r, y - .008, r); liq.position.y = .008 + (y - .008) / 2;
    for (const l of liq.userData.leaves || []) { l.visible = f > .5; l.position.y = y + .001; }
  };
  g.setFill(0);
  g.traverse(o => { if (o.isMesh) o.castShadow = o !== liq; });
  g.dispose = () => g.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  return g;
}

// soft steam: a few camera-facing puffs that rise and fade. steam.set(point, strength), steam.update(dt, camera)
let puffTex = null;
export function makeSteam(n = 7) {
  if (!puffTex) { const c = canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 31); gr.addColorStop(0, '#ffffff90'); gr.addColorStop(.5, '#ffffff38'); gr.addColorStop(1, '#ffffff00'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); puffTex = texture(c); }
  const group = new THREE.Group(), list = [], at = new THREE.Vector3(); let k = 0, t = 0;
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 4; group.add(s); list.push(s); }
  group.visible = false;
  return { group, set(p, strength) { at.copy(p); k = strength; },
    update(dt) { group.visible = k > .01; if (!group.visible) return; t += dt;
      for (let i = 0; i < n; i++) { const u = (t * .55 + i / n) % 1, s = list[i]; s.position.set(at.x + Math.sin(i * 2.1 + t * 1.7) * .012 * u, at.y + u * .13, at.z + Math.cos(i * 1.3 + t * 1.2) * .012 * u); s.scale.setScalar(.018 + .05 * u); s.material.opacity = k * .5 * Math.sin(PI * u) * (1 - u * .4); } } };
}
