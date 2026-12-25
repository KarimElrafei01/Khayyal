// New Cairo, the compound's ground: a real lawn (world map of wear, wet and litter; instanced blades round the eye),
// interlocking pavers with their wear, single kerb stones, clear pool water, lawn sprinklers, hose and wheelbarrow.
// newcairo.js makes one garden, newcairo-compound.js tells it where things are, build() then makes the meshes.
import * as THREE from 'three';
import { KERB, NC, LIGHT } from './plan.js';
import { K, rng } from './newcairo-geo.js';

const Y = KERB, TAU = Math.PI * 2, { PI, sin, cos, min, max, hypot, atan2, abs, floor } = Math;
const C0 = NC.compound, X0 = C0.x0, Z0 = C0.z0, W = C0.x1 - C0.x0, D = C0.z1 - C0.z0;
const E = [245, -98], RX = 44, RZ = 33, LAG = [232, -98];
const SPRINKLERS = [[254.5, -90.5], [224, -80.5], [257.5, -114]], BARROW = [250.5, -86.5, .7];

// ---------------------------------------------------------------- textures, all drawn here
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const tex = (img, srgb = true) => { const t = new THREE.CanvasTexture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const data = (a, w, h, repeat = true) => { const t = new THREE.DataTexture(a, w, h); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };

// four channels of tileable fractal noise
function noiseTexture() {
  const S = 256, a = new Uint8Array(S * S * 4), r = rng(911);
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(S * S);
    for (const [n, amp] of [[4, .5], [8, .25], [16, .14], [32, .11]]) {
      const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
      for (let y = 0; y < S; y++) { const fy0 = y * n / S, j = fy0 | 0; let fy = fy0 - j; fy *= fy * (3 - 2 * fy); const r0 = j * n, r1 = ((j + 1) % n) * n;
        for (let x = 0; x < S; x++) { const fx0 = x * n / S, i = fx0 | 0; let fx = fx0 - i; fx *= fx * (3 - 2 * fx); const i1 = (i + 1) % n, p = g[r0 + i] + (g[r0 + i1] - g[r0 + i]) * fx, q = g[r1 + i] + (g[r1 + i1] - g[r1 + i]) * fx; v[y * S + x] += (p + (q - p) * fy) * amp; } }
    }
    for (let i = 0; i < v.length; i++) a[i * 4 + c] = min(255, max(0, (v[i] - .5) * 1.5 * 255 + 128));
  }
  return data(a, S, S);
}
// draws fn at (x, y) and again across the edges it crosses, so the picture tiles
const wrapped = (S, x, y, m, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -m && x + dx < S + m && y + dy > -m && y + dy < S + m) fn(x + dx, y + dy); };
const leafShape = (g, x, y, a, L, w, fill, rib) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -w, L / 2, 0); g.quadraticCurveTo(0, w, -L / 2, 0); g.fill(); if (rib) { g.strokeStyle = rib; g.lineWidth = 1; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); } g.restore(); };
function lawnTextures() {
  const r = rng(77), pick = a => a[(r() * a.length) | 0];
  const [gc, g] = canvas(512); g.fillStyle = '#46561f'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round';
  const greens = ['#5d7a2a', '#6f8c31', '#4d6a24', '#7d9a3a', '#3f5a1f', '#88a040', '#647f2c', '#9aa24c'];
  for (let i = 0; i < 9000; i++) { const x = r() * 512, y = r() * 512, a = r() * TAU, L = 5 + r() * 11, c = r() < .035 ? '#b8a867' : pick(greens), w = 1.2 + r() * 1.6;
    wrapped(512, x, y, 18, (px, py) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.lineTo(px + cos(a) * L, py + sin(a) * L); g.stroke(); }); }
  const d = g.getImageData(0, 0, 512, 512).data, lin = v => Math.pow(v / 255, 2.2), base = [0, 0, 0]; for (let i = 0; i < d.length; i += 64) for (let k = 0; k < 3; k++) base[k] += lin(d[i + k]); for (let k = 0; k < 3; k++) base[k] /= d.length / 64;
  const [cc, c] = canvas(256);
  for (let i = 0; i < 260; i++) { const x = r() * 256, y = r() * 256, a = r() * TAU, s = 3 + r() * 3.5, col = pick(['#4f7a2c', '#5f8a34', '#43702a', '#6d9540']);
    wrapped(256, x, y, 14, (px, py) => { for (let k = 0; k < 3; k++) { const b = a + k * TAU / 3; c.fillStyle = col; c.beginPath(); c.ellipse(px + cos(b) * s * .8, py + sin(b) * s * .8, s * .85, s * .7, b, 0, TAU); c.fill(); c.strokeStyle = 'rgba(210,230,170,.35)'; c.lineWidth = .8; c.beginPath(); c.arc(px + cos(b) * s * .7, py + sin(b) * s * .7, s * .4, b - 1, b + 1); c.stroke(); } if (i % 17 === 0) { c.fillStyle = '#e9e6da'; c.beginPath(); c.arc(px, py - 4, 2.4, 0, TAU); c.fill(); } }); }
  const [lc, l] = canvas(512);
  for (let i = 0; i < 300; i++) { const x = r() * 512, y = r() * 512, a = r() * TAU, L = 8 + r() * 13, col = pick(['#b98a2e', '#8d5a24', '#c9a544', '#6e4a22', '#a86a28', '#7c7a30', '#caa76a']);
    wrapped(512, x, y, 24, (px, py) => { leafShape(l, px + 1.5, py + 2, a, L, L * .34, 'rgba(20,14,6,.45)'); leafShape(l, px, py, a, L, L * .34, col, 'rgba(60,35,10,.6)'); }); }
  const [sc, s] = canvas(256); s.fillStyle = '#6b5238'; s.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, q = .6 + r() * r() * 4.5, col = pick(['#4f3a26', '#7d6143', '#8d7355', '#5c442c', '#a28a68', '#3e2d1d']);
    wrapped(256, x, y, 8, (px, py) => { s.fillStyle = 'rgba(25,16,8,.4)'; s.beginPath(); s.ellipse(px + 1, py + 1.2, q, q * .75, 0, 0, TAU); s.fill(); s.fillStyle = col; s.beginPath(); s.ellipse(px, py, q, q * .75, 0, 0, TAU); s.fill(); }); }
  const leaf = tex(lc); leaf.premultiplyAlpha = false;
  return { grass: tex(gc), clover: tex(cc), leaf, soil: tex(sc), base };
}
// interlocking pavers, 2 m square: r = stone tone, g = sand joint, b = grain; and its normal map
function paverTextures() {
  const S = 512, A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4), H = new Float32Array(S * S), r = rng(5150);
  const ROW = 32, LEN = 64, rows = S / ROW, cols = S / LEN, tone = Array.from({ length: rows * cols }, () => r());
  const zig = v => abs((v % 1 + 1) % 1 - .5) * 4 - 1; // triangle wave
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    // wavy joints both ways make the stones lock into each other
    const yy = y + zig(x / (LEN / 2) + .25) * 4.5, row = ((floor(yy / ROW) % rows) + rows) % rows, fy = ((yy % ROW) + ROW) % ROW;
    const xx = x + (row & 1) * LEN / 2 + zig(fy / ROW) * 6, col = ((floor(xx / LEN) % cols) + cols) % cols, fx = ((xx % LEN) + LEN) % LEN;
    const e = min(fx, LEN - fx, fy, ROW - fy), joint = e < 1.6 ? 1 : 0, g = r();
    H[i] = joint ? -.6 : min(1, (e - 1.2) / 4) * .5 + (g - .5) * .16 + tone[row * cols + col] * .12;
    A[i * 4] = tone[row * cols + col] * 255; A[i * 4 + 1] = joint * 255; A[i * 4 + 2] = g * 255; A[i * 4 + 3] = 255;
  }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]) * 1.3, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * 1.3;
    B[i * 4] = 127.5 - max(-1, min(1, dx)) * 127; B[i * 4 + 1] = 127.5 - max(-1, min(1, dy)) * 127; B[i * 4 + 2] = 255; B[i * 4 + 3] = 255;
  }
  return [data(A, S, S), data(B, S, S)];
}

// ---------------------------------------------------------------- shader pieces
const LAWN_GLSL = /* glsl */`
uniform sampler2D tMask, tNoise;
vec2 lawnUv(vec2 p){ return (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${W.toFixed(1)}, ${D.toFixed(1)}); }
// the colour of the grass at a place: broad patches, mowing stripes, dry spots, the wet rings of the sprinklers
vec3 lawnTone(vec2 p, float wet){
  float a = texture2D(tNoise, p / 41.).r, b = texture2D(tNoise, p / 11.3 + .37).g, c = texture2D(tNoise, p / 3.1 + .11).b;
  vec3 t = mix(vec3(.72,.86,.8), vec3(1.22,1.12,.82), smoothstep(.32,.68, a));
  t *= .84 + .34 * b;
  float st = smoothstep(.45,.55, abs(fract((p.x + p.y * .12 + b * .5) / 3.6) - .5) * 2.);
  t *= mix(.87, 1.14, st);
  float dry = smoothstep(.6,.74, b * .6 + c * .4) * (1. - wet);
  t = mix(t, vec3(2.0,1.42,.95) * (.8 + .3 * c), dry * .75);
  return mix(t, t * vec3(.62,.72,.7), wet);
}
`;
function groundMaterial(T, U) {
  const m = new THREE.MeshLambertMaterial({ name: 'nc-lawn' });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { tGrass: { value: T.grass }, tClover: { value: T.clover }, tLeaf: { value: T.leaf }, tSoil: { value: T.soil } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform sampler2D tGrass, tClover, tLeaf, tSoil;\n' + LAWN_GLSL)
      .replace('#include <color_fragment>', /* glsl */`
      vec2 p = vP; vec4 nz = texture2D(tNoise, p / 1.9), nb = texture2D(tNoise, p / 23.);
      vec4 mk = texture2D(tMask, lawnUv(p + (nz.rg - .5) * .5));
      float wet = mk.b;
      // two copies of the grass picture, turned and at another size, traded by noise: no repeat to be seen from a roof
      vec2 q = mat2(.8,.6,-.6,.8) * p;
      vec3 g = mix(texture2D(tGrass, p / 2.3).rgb, texture2D(tGrass, q / 3.7 + .5).rgb, smoothstep(.4,.6, nb.b));
      g *= lawnTone(p, wet);
      vec4 cl = texture2D(tClover, q / 1.7); g = mix(g, cl.rgb * (.8 + .4 * nz.b), cl.a * smoothstep(.58,.72, nb.a * .65 + nz.a * .35));
      // bare earth: where people tread, by the kerbs, in thin places; its own colour under anything not lawn
      float bare = smoothstep(.25,.75, mk.g * 1.3 + (nz.g - .5) * .9) ;
      bare = max(bare, 1. - smoothstep(.2,.7, mk.r));
      vec3 soil = texture2D(tSoil, p / 1.1).rgb * (.75 + .5 * nb.r);
      g = mix(g, soil * mix(1., .55, wet), bare * (.93 - .4 * step(.5, mk.r) * nz.r));
      vec4 lf = texture2D(tLeaf, q / 3.1); float ld = texture2D(tMask, lawnUv(p)).a;
      g = mix(g, lf.rgb, step(.5, lf.a) * step(1.02 - ld, nz.b * .55 + nb.g * .45));
      diffuseColor.rgb = g;`);
  };
  m.customProgramCacheKey = () => 'nc-lawn'; return m;
}

// a 3 m square of tufts; near: every blade with three triangles; far: the quarter that stays, one triangle each
function bladePatch(near) {
  const r = rng(2024), N = 18, step = 3 / N, pos = [], root = [], v = [], idx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const keep = !(i & 1) && !(j & 1), rx = -1.5 + (i + .5 + (r() - .5) * .9) * step, rz = -1.5 + (j + .5 + (r() - .5) * .9) * step, tuft = .7 + r() * .6;
    for (let b = 0; b < 4; b++) {
      const a = r() * TAU, h = (.05 + r() * .05) * tuft, w = .0045 + r() * .0035, lean = .012 + r() * .04, x = rx + (r() - .5) * .07, z = rz + (r() - .5) * .07, q = r(), stays = keep && b < 4;
      if (!near && !stays) continue;
      const fx = cos(a), fz = sin(a), sx = -fz * w, sz = fx * w, n = pos.length / 3, at = (t, side) => { pos.push(x + sx * side * (1 - t * .7) + fx * lean * t * t, h * t * (1 - .15 * t), z + sz * side * (1 - t * .7) + fz * lean * t * t); root.push(x, z); v.push(t, q, stays ? 1 : 0); };
      if (near) { at(0, -1); at(0, 1); at(.55, -1); at(.55, 1); at(1, 0); idx.push(n, n + 1, n + 3, n, n + 3, n + 2, n + 2, n + 3, n + 4); }
      else { at(0, -1); at(0, 1); at(1, 0); idx.push(n, n + 1, n + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aRoot', new THREE.Float32BufferAttribute(root, 2)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); return g;
}
function bladeMaterial(T, U) {
  const m = new THREE.MeshLambertMaterial({ name: 'nc-blades', side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uBase: { value: new THREE.Vector3(...T.base) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRoot; attribute vec3 aV; uniform float uTime; uniform vec3 uHero, uBase; varying vec3 vC; varying float vT;\n' + LAWN_GLSL)
      .replace('#include <begin_vertex>', /* glsl */`
      vec3 root = (instanceMatrix * vec4(aRoot.x, 0., aRoot.y, 1.)).xyz;
      vec3 off = mat3(instanceMatrix) * vec3(position.x - aRoot.x, position.y, position.z - aRoot.y);
      vec4 mk = textureLod(tMask, lawnUv(root.xz + (textureLod(tNoise, root.xz / 1.9, 0.).rg - .5) * .5), 0.);
      float dist = length(root.xz - cameraPosition.xz), far = smoothstep(6.5, 11., dist);
      float nz = textureLod(tNoise, root.xz / 1.3, 0.).a;
      float k = smoothstep(.55,.95, mk.r) * (1. - smoothstep(.3,.75, mk.g * 1.3 + (nz - .5) * .9)) * (1. - smoothstep(16. + aV.y * 3., 21. + aV.y * 3., dist)) * mix(1. - far, 1., aV.z);
      k *= .62 + .8 * nz;
      // wider far off, where one blade stands for four
      off.xz *= 1. + far * aV.z * 1.3;
      off *= step(.02, k) * vec3(1., k, 1.);
      float t2 = aV.x * aV.x, ph = uTime * 1.9 + root.x * .9 + root.z * .7 + aV.y * 2.;
      vec2 wind = vec2(sin(ph) + .5 * sin(ph * 2.3 + root.z * 3.), cos(ph * .8)) * .012 * (.4 + textureLod(tNoise, root.xz / 17. - uTime * .03, 0.).r);
      off.xz += wind * t2 * k;
      vec2 away = root.xz - uHero.xz; float hd = length(away);
      float push = (1. - smoothstep(.12, .6, hd)) * step(abs(uHero.y - root.y), .5);
      off.xz += away / max(hd, .05) * push * .09 * aV.x; off.y *= 1. - .7 * push;
      vec3 transformed = root + off;
      vec3 base = uBase * lawnTone(root.xz, mk.b);
      vT = aV.x;
      vC = base * mix(.55, 1.55 + .5 * aV.y, aV.x) * mix(vec3(1.), vec3(1.25,1.12,.7), aV.x * step(.86, aV.y));
      // far off the blade takes the ground's own colour, so there is no edge
      vC = mix(vC, base * 1.05, smoothstep(10., 20., dist));`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', '#if defined( USE_SHADOWMAP ) || defined( USE_ENVMAP ) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = vec4(transformed, 1.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vT;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vC;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      // the low sun shining through from behind
      reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(.55,.75,.22) * vT * vT * (.12 + .9 * pow(saturate(dot(geometryViewDir, -directLight.direction)), 3.));
      #endif`);
  };
  m.customProgramCacheKey = () => 'nc-blades'; return m;
}

function paverMaterial(T, P, U) {
  const m = new THREE.MeshLambertMaterial({ name: 'nc-pavers', vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { tPave: { value: P[0] }, tBump: { value: P[1] }, tLeaf: { value: T.leaf }, uSpr: { value: SPRINKLERS.map(p => new THREE.Vector2(...p)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying vec2 vU, vP; flat varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vP = position.xz; vT = aT;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vU, vP; flat varying float vT; uniform sampler2D tPave, tBump, tLeaf, tNoise; uniform vec2 uSpr[${SPRINKLERS.length}];
      vec3 pvBump;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5453); }`)
      .replace('#include <color_fragment>', /* glsl */`
      vec2 p = vP, u = vU; vec4 n1 = texture2D(tNoise, p / 13.), n2 = texture2D(tNoise, p / 2.7), n3 = texture2D(tNoise, p / .7);
      vec3 col; float joint = 0.; vec2 nm = vec2(0.);
      if (vT < 1.5) {
        vec4 t = texture2D(tPave, u / 2.); nm = texture2D(tBump, u / 2.).xy * 2. - 1.; joint = t.g;
        // every stone its own tone: greys with runs of terracotta, sun bleached here and there
        vec3 stone = mix(vec3(.17,.155,.14), vec3(.33,.30,.26), t.r);
        stone = mix(stone, vec3(.30,.15,.10) * (.7 + .7 * t.r), step(.74, fract(t.r * 7.3)) * .85);
        if (vT < .5) { float border = step(2.55, abs(u.y)); stone = mix(stone, vec3(.27,.13,.09) * (.7 + .6 * t.r), border); }
        col = stone * (.82 + .36 * t.b);
        col = mix(col, vec3(.36,.27,.15) * (.8 + .4 * n3.r), joint * .9);
      } else {
        // large cast slabs with open joints
        vec2 g = u / .6; g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g), e = min(f, 1. - f) * .6; float ee = min(e.x, e.y);
        joint = 1. - smoothstep(.004, .012, ee);
        col = vec3(.50,.43,.33) * (.82 + .3 * h1(floor(g))) * (.9 + .2 * n3.g);
        col = mix(col, vec3(.20,.15,.09), joint);
        nm = vec2(f.x < .5 ? -1. : 1., f.y < .5 ? -1. : 1.) * (1. - smoothstep(.006, .03, e)) * .5;
      }
      col *= vColor.rgb;
      col *= .78 + .45 * n1.r + (n2.g - .5) * .2;
      // blown sand and dirt
      col = mix(col, vec3(.34,.25,.14), smoothstep(.55,.8, n1.g * .6 + n2.b * .4) * .55 + joint * .1);
      float wet = 0., leaves = .0;
      if (vT < .5) {
        float d = u.y, lane = abs(abs(d) - 1.5);
        // tyre marks: two tracks a lane, coming and going
        float tr = 1. - smoothstep(.06,.2, abs(lane - .72 + (n1.b - .5) * .25));
        col *= 1. - tr * .34 * smoothstep(.25,.65, texture2D(tNoise, vec2(u.x / 31., d / 5.)).a);
        // oil and coolant drips where cars stand or pass
        vec2 cl = vec2(floor(u.x / 3.3), step(0., d)); vec2 o = vec2(u.x - (cl.x + .2 + .6 * h1(cl)) * 3.3, abs(d) - 1.5 - (h1(cl + 3.) - .5) * .6);
        float oil = step(.62, h1(cl + 7.)) * (1. - smoothstep(.05, .28, length(o) + (n3.b - .5) * .3));
        col *= 1. - oil * .65;
        // the sides where the sprinklers and the hose water run off
        wet = smoothstep(2.0, 2.9, d * (h1(vec2(floor(u.x / 40.), 2.)) > .5 ? 1. : -1.)) * smoothstep(.5,.7, texture2D(tNoise, vec2(u.x / 29., .3)).g);
        leaves = smoothstep(2.35, 2.95, abs(d)) * smoothstep(.35,.65, n1.a);
        // gully grates at the kerb
        vec2 gr = vec2(mod(u.x + 4., 19.) - 9.5, abs(d) - 2.72);
        if (abs(gr.x) < .34 && abs(gr.y) < .19) { float bar = step(.5, fract(gr.x * 11.)); col = abs(gr.x) > .29 || abs(gr.y) > .15 ? vec3(.07,.065,.06) : mix(vec3(.004), vec3(.085,.07,.055), bar); nm = vec2(0.); leaves *= .4; }
        // manholes
        vec2 mh = vec2(mod(u.x, 31.) - 15.5, d - (mod(floor(u.x / 31.), 2.) * 3. - 1.5)); float r = length(mh);
        if (r < .42) { float ring = step(.33, r), stud = step(.55, fract(mh.x * 12.)) * step(.55, fract(mh.y * 12.)); col = mix(vec3(.075,.062,.05) * (1. + stud * .9), vec3(.19,.17,.14), ring) * (.8 + .4 * n3.r); col *= 1. - step(.30, r) * step(r, .335) * .8; nm = vec2(0.); }
      }
      for (int i = 0; i < ${SPRINKLERS.length}; i++) wet = max(wet, 1. - smoothstep(3.6, 6.2, length(p - uSpr[i]) + (n2.r - .5) * 2.5));
      col *= mix(vec3(1.), vec3(.52,.54,.56), wet);
      vec4 lf = texture2D(tLeaf, p / 2.6); float l = step(.5, lf.a) * step(.55, leaves * (.5 + n2.a));
      col = mix(col, lf.rgb * .85, l);
      pvBump = vec3(nm.x, 0., nm.y) * (1. - l) * .8;
      diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(pvBump, 0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'nc-pavers'; return m;
}

// kerb and garden things: vertex colours with grain; painted stones are chipped down to the concrete
function stoneMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ name: 'nc-kerb', vertexColors: true, roughness: .85, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying vec3 vP; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vT = aT;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNoise; varying vec3 vP; varying float vT;').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec2 q = vP.xz + vP.y * vec2(3.1, 1.7); float a = texture2D(tNoise, q / .9).r, b = texture2D(tNoise, q / .23).g, c = texture2D(tNoise, q / 3.4).b;
      vec3 concrete = vec3(.36,.31,.24);
      if (vT > .5) diffuseColor.rgb = mix(diffuseColor.rgb, concrete, smoothstep(.56,.62, a * .65 + b * .35));
      diffuseColor.rgb *= (.55 + .9 * b) * (.75 + .5 * c);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.12,.07), (1. - smoothstep(.155, .2, vP.y)) * .55 * step(vP.y, .3));`);
  };
  m.customProgramCacheKey = () => 'nc-kerb'; return m;
}

function waterMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ name: 'nc-pool', roughness: .08, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uHaze: { value: new THREE.Color(LIGHT.fog) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP; flat varying vec4 vB; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aP; vW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      flat varying vec4 vB; varying vec3 vW; uniform sampler2D tNoise; uniform float uTime; uniform vec3 uSun, uHaze; vec3 wGlow, wBump;
      // how far out of the pool a point is: the lagoon's wavy outline, or a rectangle
      float outside(vec2 p){ vec2 q = p - vB.xy;
        if (vB.w > 0.) return max(abs(q.x) - vB.z, abs(q.y) - vB.w);
        vec2 e = q / vec2(15.,10.); float a = atan(e.y, e.x); return (length(e) - (1. + .17*sin(3.*a+1.2) + .09*sin(2.*a) + .009)) * 11.; }
      float web(vec2 p){ float t = uTime * .045; vec2 w = p + (texture2D(tNoise, p / 5. + t * .3).rg - .5) * .7;
        float a = texture2D(tNoise, w / 2.3 + vec2(t, t * .6)).b, b = texture2D(tNoise, w / 2.9 - vec2(t * .7, -t)).a; return pow(max(1. - abs(a - b) * 4.2, 0.), 5.); }
      vec2 slope(vec2 p){ float e = .06, t = uTime * .035;
        #define HGT(o) (texture2D(tNoise, (p + o) / 3.3 + vec2(t, t * .7)).r + .55 * texture2D(tNoise, (p + o) / 1.4 - vec2(t * 1.3, -t * .4)).g)
        float h = HGT(vec2(0.)); return vec2(HGT(vec2(e, 0.)) - h, HGT(vec2(0., e)) - h) / e; }`)
      .replace('#include <color_fragment>', /* glsl */`
      vec3 V = normalize(vW - cameraPosition);
      vec2 g = slope(vW.xz) * .062; vec3 N = normalize(vec3(-g.x, 1., -g.y));
      vec3 T = refract(V, N, 1. / 1.33); T.y = min(T.y, -.12);
      float depth = vB.w > 0. ? .55 : 1.25;
      // steps down from one end
      if (vB.w < 0.) { float sx = vW.x - (vB.x - 13.); if (sx < 2.4) depth = .25 + floor(max(sx, 0.) / .6) * .27; }
      float t = depth / -T.y; vec3 h = vW + T * t; bool wall = outside(h.xz) > 0.;
      if (wall) { float a = 0., b = t; for (int i = 0; i < 6; i++) { float c = (a + b) * .5; if (outside((vW + T * c).xz) > 0.) b = c; else a = c; } t = a; h = vW + T * t; }
      float down = vW.y - h.y;
      vec2 tc = wall ? vec2((h.x + h.z) * 1.1, h.y) : h.xz;
      vec2 tl = tc / .15, f = fract(tl), id = floor(tl);
      float grout = step(.07, f.x) * step(.07, f.y), rnd = fract(sin(dot(id, vec2(12.9,78.2))) * 43758.5);
      grout = mix(grout, .87, smoothstep(9., 22., length(vW - cameraPosition)));
      vec3 tile = mix(vec3(.09,.50,.60), vec3(.20,.68,.74), rnd * rnd); tile = mix(vec3(.55,.60,.55), tile, grout);
      if (wall && down < .2) tile = mix(vec3(.015,.09,.17), vec3(.05,.22,.36), rnd) * (.5 + .5 * grout);      // waterline mosaic
      if (!wall && vB.w < 0. && abs(abs(h.z - vB.y) - 2.6) < .12) tile = vec3(.02,.1,.2);
      if (!wall && vB.w < 0. && h.x - (vB.x - 13.) < 2.4 && fract((h.x - (vB.x - 13.)) / .6) < .12) tile = vec3(.02,.12,.22);   // step edges
      float ca = web(wall ? vec2(h.x + h.z, h.y * 2.) : h.xz + g * 2.);
      float path = length(h - vW);
      vec3 floorC = tile * (.55 + 1.7 * ca * (.4 + .6 * smoothstep(1.4, .2, down)));
      floorC *= exp(-path * vec3(.62, .075, .05));
      floorC += vec3(.0,.13,.16) * (1. - exp(-path * .6));
      if (wall) floorC *= .8;
      // foam-free but darker right under the lip
      floorC *= .6 + .4 * smoothstep(0., .5, -outside(vW.xz));
      // the sky above, the far bank low down, and the sun broken on the ripples
      vec3 R = reflect(V, N); R.y = abs(R.y);
      vec3 sky = mix(uHaze, vec3(.55,.34,.30), smoothstep(0.,.25,R.y)); sky = mix(sky, vec3(.16,.23,.42), smoothstep(.15,.7,R.y));
      sky = mix(vec3(.11,.085,.055), sky, smoothstep(.03, .1, R.y + (texture2D(tNoise, vec2(atan(R.z, R.x) * .7, .5)).r - .5) * .16));
      float s = max(dot(R, uSun), 0.), F = .03 + .97 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
      wGlow = sky * F + vec3(1.,.62,.28) * (pow(s, 600.) * 9. + pow(s, 60.) * .25);
      wBump = vec3(-g.x, 0., -g.y);
      diffuseColor.rgb = floorC * (1. - F) * .8;
      wGlow += floorC * (1. - F) * .24;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(wBump, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += wGlow;');
  };
  m.customProgramCacheKey = () => 'nc-pool'; return m;
}

// spray: every drop flies its own ballistic path from a head that sweeps to and fro
function sprayMaterial(U) {
  return new THREE.ShaderMaterial({ name: 'nc-spray', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uPx: { value: 1000 } },
    vertexShader: /* glsl */`attribute vec4 aD; uniform float uTime, uPx; uniform vec3 uSun; varying float vA;
      void main(){ float T = .95, age = fract(uTime / T + aD.x), t = age * T, born = uTime - t;
        float a = aD.y * 6.283 + sin(born * .9 + aD.y * 6.283) * 1.1 + (aD.z - .5) * .16;
        float sp = 2.6 + aD.z * 1.7, el = .68 + (aD.w - .5) * .22 - step(.8, aD.w) * .25;
        vec3 p = position + vec3(cos(a) * cos(el) * sp * t, sin(el) * sp * t - 4.9 * t * t, sin(a) * cos(el) * sp * t);
        p.y = max(p.y, position.y - .3);
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vec3 v = normalize(p - cameraPosition);
        vA = (.10 + .55 * pow(max(dot(v, uSun), 0.), 4.)) * smoothstep(0., .08, age) * (1. - smoothstep(.75, 1., age)) * smoothstep(1., 4., -mv.z);
        gl_PointSize = clamp(uPx * (.014 + .035 * age) / -mv.z, 1., 14.); }`,
    fragmentShader: /* glsl */`varying float vA; void main(){ vec2 d = gl_PointCoord - .5; float a = vA * (1. - smoothstep(.15, .5, length(d))); if (a < .004) discard; gl_FragColor = vec4(vec3(1.,.86,.66) * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}

// ---------------------------------------------------------------- small builders
const flat = () => ({ p: [], n: [], c: [], t: [], uv: [], i: [] });
const col3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
function tri(B, a, b, c, color, t = 0) { // flat shaded
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = hypot(...n) || 1, k = B.p.length / 3;
  for (const q of [a, b, c]) { B.p.push(...q); B.n.push(n[0] / L, n[1] / L, n[2] / L); B.c.push(...color); B.t.push(t); }
  B.i.push(k, k + 1, k + 2);
}
const quad = (B, a, b, c, d, color, t) => { tri(B, a, b, c, color, t); tri(B, a, c, d, color, t); };
function mesh(B, mat, name, o = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(B.t, 1)); if (B.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setIndex(B.i); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = !!o.cast; return m;
}
// a tube along a line of points
function tube(B, pts, radius, color, sides = 6) {
  const V = pts.map(p => new THREE.Vector3(...p)), ring = i => { const d = V[min(i + 1, V.length - 1)].clone().sub(V[max(i - 1, 0)]).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const u = d.clone().cross(s); return Array.from({ length: sides }, (_, k) => { const a = k / sides * TAU, p = V[i].clone().addScaledVector(s, cos(a) * radius).addScaledVector(u, sin(a) * radius); return [p.x, p.y, p.z]; }); };
  let a = ring(0); for (let i = 1; i < V.length; i++) { const b = ring(i); for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; quad(B, a[k], a[j], b[j], b[k], color); } a = b; }
}

export function makeGarden() {
  const group = new THREE.Group(); group.name = 'nc-garden';
  const holes = [], beds = [], worn = [], trees = [], slabs = [], waters = []; let ring = false;
  const G = {
    group,
    // flat stones: type 1 interlocking, 2 cast slabs; color tints them
    slab(x0, x1, z0, z1, y, color, type = 2) { slabs.push({ x0, x1, z0, z1, y, color, type }); },
    ring() { ring = true; },
    hole(x0, x1, z0, z1) { holes.push([x0, x1, z0, z1]); },
    bed(x, z, r) { beds.push([x, z, r]); }, tree(x, z) { trees.push([x, z]); }, worn(x, z, r, k = 1) { worn.push([x, z, r, k]); },
    water(pts, y, cx, cz) { waters.push({ pts, y, P: [cx, cz, 0, -1] }); },
    waterRect(x0, x1, z0, z1, y) { waters.push({ pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, P: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2] }); },
    build, update() {}, ms: 0,
  };

  // the lawn's map: r = grass, g = wear, b = wet, a = fallen leaves
  function paintMask(colliders) {
    const S = 1024, sx = S / W, sz = S / D, r = rng(33);
    const layer = (bg, fn) => { const [c, g] = canvas(S); g.fillStyle = bg; g.fillRect(0, 0, S, S); g.setTransform(sx, 0, 0, sz, -X0 * sx, -Z0 * sz); fn(g); return g.getImageData(0, 0, S, S).data; };
    const oval = (g, cx, cz, rx, rz) => { g.moveTo(cx + rx, cz); g.ellipse(cx, cz, rx, rz, 0, 0, TAU); };
    const blob = (g, x, z, rad, a) => { const gr = g.createRadialGradient(x, z, rad * .2, x, z, rad); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rad, z - rad, rad * 2, rad * 2); };
    const lawn = layer('#fff', g => {
      g.fillStyle = '#000';
      g.beginPath(); oval(g, ...E, RX + 3.3, RZ + 3.3); oval(g, ...E, RX - 3.3, RZ - 3.3); g.fill('evenodd');
      for (const s of slabs) g.fillRect(s.x0 - .03, s.z0 - .03, s.x1 - s.x0 + .06, s.z1 - s.z0 + .06);
      for (const h of holes) g.fillRect(h[0], h[2], h[1] - h[0], h[3] - h[2]);
      for (const c of colliders) if (c.y0 < Y + .3 && !c.hip && (c.x1 - c.x0 > .7 || c.z1 - c.z0 > .7)) g.fillRect(c.x0, c.z0, c.x1 - c.x0, c.z1 - c.z0);
      for (const [x, z, rad] of beds) { g.beginPath(); g.arc(x, z, rad, 0, TAU); g.fill(); }
      // the lagoon and its deck, the pavilion
      g.beginPath(); for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, k = 1 + .17 * sin(3 * a + 1.2) + .09 * sin(2 * a), x = LAG[0] + cos(a) * (15 * k + 3.6), z = LAG[1] + sin(a) * (10 * k + 3.6); i ? g.lineTo(x, z) : g.moveTo(x, z); } g.fill();
      g.fillRect(262, -104, 8, 12);
    });
    const wear = layer('#000', g => {
      // a thin strip of soil along every kerb and path, ragged
      g.strokeStyle = 'rgba(255,255,255,.55)';
      for (const d of [-3.38, 3.38]) for (let i = 0; i < 260; i++) { const a = i / 260 * TAU, b = (i + 1.3) / 260 * TAU; g.lineWidth = .12 + r() * .34; g.beginPath(); g.moveTo(E[0] + cos(a) * (RX + d), E[1] + sin(a) * (RZ + d)); g.lineTo(E[0] + cos(b) * (RX + d), E[1] + sin(b) * (RZ + d)); g.stroke(); }
      for (const s of slabs) for (let i = 0, k = ((s.x1 - s.x0) + (s.z1 - s.z0)) * 2; i < k; i++) { const side = r() < .5; blob(g, side ? s.x0 + r() * (s.x1 - s.x0) : r() < .5 ? s.x0 : s.x1, side ? (r() < .5 ? s.z0 : s.z1) : s.z0 + r() * (s.z1 - s.z0), .15 + r() * .35, .7); }
      for (const [x, z, rad, k] of worn) for (let i = 0; i < 16; i++) blob(g, x + (r() - .5) * rad * 1.6, z + (r() - .5) * rad * 1.6, rad * (.3 + r() * .6), k * .5);
      // short cuts people take, and the children's patch
      for (const [a, b] of [[[246, -128], [248.5, -130.5]], [[259, -98], [262, -98]], [[247, -68], [248, -64.5]], [[214, -76], [210, -73]]]) for (let i = 0; i <= 14; i++) blob(g, a[0] + (b[0] - a[0]) * i / 14 + (r() - .5) * .5, a[1] + (b[1] - a[1]) * i / 14 + (r() - .5) * .5, .6, .7);
      for (let i = 0; i < 26; i++) blob(g, 241 + (r() - .5) * 8, -119.2 + (r() - .5) * 4, .3 + r() * 1.1, .42);
      for (let i = 0; i < 60; i++) blob(g, 206 + r() * 80, -130 + r() * 64, .2 + r() * .9, .25 + r() * .4);
    });
    const wet = layer('#000', g => { for (const [x, z] of SPRINKLERS) { blob(g, x, z, 6.2, 1); blob(g, x, z, 5, .9); for (let i = 0; i < 14; i++) blob(g, x + (r() - .5) * 8, z + (r() - .5) * 8, 1 + r() * 1.4, .6); } blob(g, 253, -70.5, 2.4, 1); });
    const lit = layer('#000', g => { for (const [x, z] of trees) { blob(g, x, z, 3.4, .75); blob(g, x + (r() - .5) * 2, z + (r() - .5) * 2, 2, .6); }
      for (const [x, z] of beds) blob(g, x, z, 1.8, .2);
      g.lineWidth = .9; g.strokeStyle = 'rgba(255,255,255,.33)'; for (const d of [-3.8, 3.8]) { g.beginPath(); oval(g, ...E, RX + d, RZ + d); g.stroke(); }
      for (let i = 0; i < 160; i++) blob(g, 206 + r() * 80, -132 + r() * 68, .4 + r() * 1.6, .15 + r() * .2); });
    const a = new Uint8Array(S * S * 4); for (let i = 0; i < a.length; i += 4) { a[i] = lawn[i]; a[i + 1] = wear[i]; a[i + 2] = wet[i]; a[i + 3] = lit[i]; }
    return { a, S };
  }

  function build(colliders) {
    const t0 = performance.now(), T = lawnTextures(), P = paverTextures(), noise = noiseTexture(), mk = paintMask(colliders);
    const mask = data(mk.a, mk.S, mk.S, false), U = { uTime: { value: 0 }, uHero: { value: new THREE.Vector3(0, -99, 0) }, tMask: { value: mask }, tNoise: { value: noise } };
    // ---- the lawn itself
    { const g = new THREE.PlaneGeometry(W, D).rotateX(-PI / 2).translate(X0 + W / 2, Y + .004, Z0 + D / 2); const m = new THREE.Mesh(g, groundMaterial(T, U)); m.name = 'nc-lawn'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 1; group.add(m); }
    // ---- blades: squares of 3 m that have any grass, picked round the eye
    const bladeMat = bladeMaterial(T, U), LOD = [true, false].map((near, i) => { const m = new THREE.InstancedMesh(bladePatch(near), bladeMat, i ? 150 : 56); m.name = near ? 'nc-blades-near' : 'nc-blades-far'; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.renderOrder = 0; group.add(m); return m; });
    const cells = [];
    for (let z = Z0; z < Z0 + D - 2; z += 3) for (let x = X0; x < X0 + W - 2; x += 3) {
      let n = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const px = ((x + (i + .5) * .5 - X0) / W * mk.S) | 0, pz = ((z + (j + .5) * .5 - Z0) / D * mk.S) | 0, o = (pz * mk.S + px) * 4; if (mk.a[o] > 140 && mk.a[o + 1] < 180) n++; }
      if (n > 1) cells.push({ x: x + 1.5, z: z + 1.5, rot: (abs(x * 7 + z * 13) | 0) % 4 });
    }
    const eye = { p: new THREE.Vector3(), f: new THREE.Frustum(), m: new THREE.Matrix4(), seen: false }, last = new THREE.Matrix4();
    group.children[0].onBeforeRender = (R, S, cam) => { if (!cam.isPerspectiveCamera) return; eye.p.setFromMatrixPosition(cam.matrixWorld); eye.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); eye.seen = true; };
    const M = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 3.1);
    function pick() {
      if (!eye.seen || last.equals(eye.m)) return; last.copy(eye.m); eye.f.setFromProjectionMatrix(eye.m);
      const e = eye.p, n = [0, 0];
      for (const c of cells) {
        const d = hypot(max(abs(c.x - e.x) - 1.5, 0), max(abs(c.z - e.z) - 1.5, 0)); if (d > 24 || e.y > 26) continue;
        sphere.center.set(c.x, Y, c.z); if (!eye.f.intersectsSphere(sphere)) continue;
        const l = d < 11 && n[0] < 56 ? 0 : 1; if (l && n[1] >= 150) continue;
        M.makeRotationY(c.rot * PI / 2).setPosition(c.x, Y, c.z); LOD[l].setMatrixAt(n[l]++, M);
      }
      for (const l of [0, 1]) { LOD[l].count = n[l]; LOD[l].instanceMatrix.clearUpdateRanges(); LOD[l].instanceMatrix.addUpdateRange(0, n[l] * 16); LOD[l].instanceMatrix.needsUpdate = true; }
    }
    // ---- pavers
    { const B = flat(), pave = paverMaterial(T, P, U);
      const add = (pts, uv, type, color) => { const k = B.p.length / 3; pts.forEach((p, i) => { B.p.push(...p); B.n.push(0, 1, 0); B.c.push(...color); B.t.push(type); B.uv.push(...uv[i]); }); B.i.push(k, k + 2, k + 1, k, k + 3, k + 2); };
      for (const s of slabs) { const c = col3(s.color), base = s.type === 1 ? .29 : .56; const t = c.map(v => min(1.7, v / base * (s.type === 1 ? 1 : .98)));
        add([[s.x0, s.y, s.z0], [s.x1, s.y, s.z0], [s.x1, s.y, s.z1], [s.x0, s.y, s.z1]], [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]], s.type, t); }
      if (ring) { let u = 0; const N = 180, at = (i, d) => { const a = i / N * TAU; return [E[0] + cos(a) * (RX + d), Y + .02, E[1] + sin(a) * (RZ + d)]; };
        for (let i = 0; i < N; i++) { const a = at(i, 0), b = at(i + 1, 0), v = u + hypot(b[0] - a[0], b[2] - a[2]); add([at(i, -3), at(i + 1, -3), at(i + 1, 3), at(i, 3)], [[u, -3], [v, -3], [v, 3], [u, 3]], 0, [1, 1, 1]); u = v; } }
      // faces all look up
      for (let k = 0; k < B.i.length; k += 3) { const [a, b, c] = [B.i[k], B.i[k + 1], B.i[k + 2]], ny = (B.p[b * 3 + 2] - B.p[a * 3 + 2]) * (B.p[c * 3] - B.p[a * 3]) - (B.p[b * 3] - B.p[a * 3]) * (B.p[c * 3 + 2] - B.p[a * 3 + 2]); if (ny < 0) { B.i[k + 1] = c; B.i[k + 2] = b; } }
      const m = mesh(B, pave, 'nc-pavers'); group.add(m); }
    const stone = stoneMaterial(U);
    // ---- kerb: single stones round the drive, chipped, painted in stretches
    if (ring) { const r = rng(808), quarters = [flat(), flat(), flat(), flat()];
      const walkIn = (x, z) => slabs.some(s => s.type === 2 && s.x1 - s.x0 < 8 && x > s.x0 - .15 && x < s.x1 + .15 && z > s.z0 - .15 && z < s.z1 + .15) || (x > 286 && z > -99.2 && z < -84.8);
      for (const d of [-3.15, 3.15]) {
        let a = 0, k = 0;
        while (a < TAU - .002) {
          const len = .72 + r() * .3, dx = -sin(a) * (RX + d), dz = cos(a) * (RZ + d), da = min(len / hypot(dx, dz), TAU - a), a1 = a + da - .012 / hypot(dx, dz), mid = a + da / 2;
          const a0 = a, P = (t, off, h) => { const q = a0 + (a1 - a0) * t; return [E[0] + cos(q) * (RX + d + off), Y + .02 + h, E[1] + sin(q) * (RZ + d + off)]; };
          a += da; k++;
          if (walkIn(E[0] + cos(mid) * (RX + d), E[1] + sin(mid) * (RZ + d))) continue;
          const stretch = floor(mid / TAU * 26 + (d > 0 ? 3 : 0)) % 7;
          const painted = stretch === 1 || stretch === 4, color = col3(painted ? (k & 1 ? (stretch === 1 ? 0xd9a521 : 0xe8e4da) : 0x23232a) : [0xb9ad98, 0xa89c88, 0xc4b9a4, 0x9d9484][(r() * 4) | 0]);
          const Bq = quarters[min(3, floor(mid / (TAU / 4)))], lift = r() * .012, sh = (r() - .5) * .014;
          const prof = [[-.15, -.02], [-.148, .045], [-.12, .066], [.12, .066], [.148, .045], [.15, -.02]];
          const end = t => prof.map(([o, h], i) => { const chip = (i === 2 || i === 3) && r() < .3 ? .02 + r() * .03 : 0; return P(t + (t ? -1 : 1) * chip / len, o * (1 - chip) + sh, h > 0 ? h + lift - chip * .5 : h); });
          const A = end(0), C2 = end(1);
          for (let i = 0; i < 5; i++) quad(Bq, A[i], A[i + 1], C2[i + 1], C2[i], color, painted ? 1 : 0);
          for (const [f, rev] of [[A, true], [C2, false]]) for (let i = 1; i < 5; i++) rev ? tri(Bq, f[0], f[i + 1], f[i], color, painted ? 1 : 0) : tri(Bq, f[0], f[i], f[i + 1], color, painted ? 1 : 0);
        }
      }
      for (const Bq of quarters) group.add(mesh(Bq, stone, 'nc-kerb')); }
    // ---- water
    { const p = [], n = [], aP = [], idx = [];
      for (const w of waters) { const k = p.length / 3, c = w.pts.reduce((a, q) => [a[0] + q[0] / w.pts.length, a[1] + q[1] / w.pts.length], [0, 0]);
        p.push(c[0], w.y, c[1]); n.push(0, 1, 0); aP.push(...w.P);
        for (const q of w.pts) { p.push(q[0], w.y, q[1]); n.push(0, 1, 0); aP.push(...w.P); }
        for (let i = 0; i < w.pts.length; i++) { const a = k + 1 + i, b = k + 1 + (i + 1) % w.pts.length; idx.push(k, b, a); } }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 4)); g.setIndex(idx);
        const m = new THREE.Mesh(g, waterMaterial(U)); m.name = 'nc-pool'; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); } }
    // ---- ladders, sprinkler heads, tap and hose, wheelbarrow
    { const B = flat(), chrome = col3(0xcfd4d8), black = col3(0x17181a), hose = col3(0x2e7d3a), brass = col3(0xb59445);
      for (const a of [.62, 3.55]) { const k = 1 + .17 * sin(3 * a + 1.2) + .09 * sin(2 * a), o = [cos(a) * 15 * k, sin(a) * 10 * k], L = hypot(...o), u = [o[0] / L, o[1] / L], t = [-u[1], u[0]];
        for (const s of [-.3, .3]) { const at = (d, y) => [LAG[0] + o[0] + u[0] * d + t[0] * s, Y + y, LAG[1] + o[1] + u[1] * d + t[1] * s];
          tube(B, [at(.6, .5), at(.55, 1.0), at(.4, 1.25), at(.12, 1.32), at(-.12, 1.2), at(-.22, .95), at(-.22, .3)], .022, chrome, 8); }
        for (const y of [.46, .39]) tube(B, [[LAG[0] + o[0] - u[0] * .22 + t[0] * -.3, Y + y, LAG[1] + o[1] - u[1] * .22 + t[1] * -.3], [LAG[0] + o[0] - u[0] * .22 + t[0] * .3, Y + y, LAG[1] + o[1] - u[1] * .22 + t[1] * .3]], .02, chrome); }
      for (const [x, z] of SPRINKLERS) { tube(B, [[x, Y, z], [x, Y + .34, z]], .014, black); tube(B, [[x, Y + .32, z], [x, Y + .4, z]], .032, brass, 8); tube(B, [[x, Y + .39, z], [x + .09, Y + .43, z]], .012, brass);
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; tube(B, [[x, Y + .14, z], [x + cos(a) * .17, Y + .01, z + sin(a) * .17]], .011, black); } }
      // the hose from a tap by the drive to the first sprinkler, lying in loose bends
      { const [x, z] = SPRINKLERS[0], tap = [261.5, -90.8]; tube(B, [[tap[0], Y, tap[1]], [tap[0], Y + .55, tap[1]]], .024, col3(0x777b7e)); tube(B, [[tap[0], Y + .55, tap[1]], [tap[0] - .12, Y + .5, tap[1]]], .02, brass);
        const curve = new THREE.CatmullRomCurve3([[tap[0] - .12, .48, tap[1]], [tap[0] - .2, .03, tap[1] + .15], [260, .025, -92.6], [258.6, .025, -91.2], [257.6, .025, -93.1], [256.4, .025, -91.6], [255.4, .025, -89.4], [x + .25, .025, z + .2], [x, .08, z]].map(q => new THREE.Vector3(q[0], Y + q[1], q[2])));
        tube(B, curve.getPoints(90).map(v => [v.x, v.y, v.z]), .02, hose);
        for (let i = 0; i < 4; i++) tube(B, Array.from({ length: 19 }, (_, k) => { const a = k / 18 * TAU; return [tap[0] + .5 + cos(a) * (.26 - i * .012), Y + .03 + i * .032, tap[1] - .35 + sin(a) * (.26 - i * .012)]; }), .019, hose); }
      // the wheelbarrow, half full of cuttings
      { const [bx, bz, yaw] = BARROW, c = cos(yaw), s = sin(yaw), P = (u, y, w) => [bx + c * u + s * w, Y + y, bz - s * u + c * w];
        const green = col3(0x2f6b4a), rust = col3(0x6a3a1c), inner = col3(0x3d4a3c);
        const lo = [P(-.22, .3, -.3), P(.22, .3, -.3), P(.2, .3, .32), P(-.2, .3, .32)], hi = [P(-.38, .6, -.46), P(.38, .6, -.46), P(.34, .58, .5), P(-.34, .58, .5)];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(B, lo[i], hi[i], hi[j], lo[j], i === 0 ? rust : green); quad(B, lo[i], lo[j], hi[j], hi[i], inner); tube(B, [hi[i], hi[j]], .018, green); }
        quad(B, lo[0], lo[1], lo[2], lo[3], green); quad(B, lo[3], lo[2], lo[1], lo[0], inner);
        for (const u of [-.19, .19]) { tube(B, [P(u * .35, .19, -.62), P(u, .29, -.28), P(u, .31, .3), P(u * 1.5, .56, .86)], .018, black); tube(B, [P(u * 1.42, .53, .8), P(u * 1.58, .6, .98)], .026, col3(0x1a1a1c)); tube(B, [P(u, .29, .22), P(u * 1.25, .01, .36)], .016, black); }
        tube(B, Array.from({ length: 21 }, (_, k) => { const a = k / 20 * TAU; return P(0, .19 + sin(a) * .15, -.62 + cos(a) * .15); }), .045, col3(0x131314), 8);
        tube(B, [P(-.08, .19, -.62), P(.08, .19, -.62)], .04, rust);
        const r = rng(61); for (let i = 0; i < 520; i++) { const u = (r() - .5) * .6, w = (r() - .5) * .78, h = .47 + .2 * (1 - (u / .34) ** 2) * (1 - (w / .45) ** 2) + (r() - .5) * .05, a = r() * TAU, l = .04 + r() * .06, q = P(u, h, w); tri(B, q, [q[0] + cos(a) * l, q[1] + (r() - .4) * .05, q[2] + sin(a) * l], [q[0] - sin(a) * l * .3, q[1] + (r() - .5) * .03, q[2] + cos(a) * l * .3], col3([0x55702a, 0x6e8a35, 0x8a8a40, 0x9a7d45, 0x3f5a20][(r() * 5) | 0])); }
        // a rake against it
        tube(B, [P(.62, .03, -.5), P(.36, .7, .05)], .014, col3(0x9a6a3e)); tube(B, [P(.5, .03, -.56), P(.74, .03, -.46)], .012, black); for (let i = 0; i <= 6; i++) tube(B, [P(.5 + i * .04, .03, -.56 + i * .0167), P(.48 + i * .04, .005, -.63 + i * .0167)], .005, black, 4);
      }
      // double sided: the thin tray is seen from both sides
      const m = mesh(B, stone, 'nc-gardenkit', { cast: true }); group.add(m); }
    // ---- spray
    const spray = sprayMaterial(U), sprays = SPRINKLERS.map(([x, z], s) => { const r = rng(17 + s), N = 900, p = new Float32Array(N * 3), a = new Float32Array(N * 4), face = r();
      for (let i = 0; i < N; i++) { p.set([x, Y + .42, z], i * 3); a.set([r(), face + (i % 6 === 0 ? .5 : 0), r(), r()], i * 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aD', new THREE.BufferAttribute(a, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, Y + 1, z), 6);
      const pts = new THREE.Points(g, spray); pts.name = 'nc-spray'; pts.matrixAutoUpdate = false; group.add(pts); return pts; });
    spray.uniforms.uPx.value = (globalThis.innerHeight || 900) * 1.25 * .9;
    G.update = (dt, time, hero) => {
      U.uTime.value = time;
      if (!hero) return;
      group.visible = hero.x > X0 - 225 && hero.x < X0 + W + 225 && hero.z > Z0 - 225 && hero.z < Z0 + D + 225;
      if (!group.visible) return;
      U.uHero.value.set(hero.x, (hero.base || 0) + (hero.y || 0), hero.z);
      for (let i = 0; i < 3; i++) sprays[i].visible = hypot(SPRINKLERS[i][0] - eye.p.x, SPRINKLERS[i][1] - eye.p.z) < 70;
      pick();
    };
    G.ms = Math.round(performance.now() - t0);
  }
  return G;
}

// ---------------------------------------------------------------- planting drawn into the compound's own chunks
// soil and bark mulch under a bed, with a ragged edge
export function mulch(G, x, z, r) {
  const R = rng(19 + (abs(x * 29 + z * 43) | 0) % 9973), n = 18, P = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = r * (.78 + R() * .34); return [x + cos(a) * k, Y + .011, z + sin(a) * k]; });
  const y = Y + .011 + R() * .002; for (const p of P) p[1] = y;
  for (let i = 0; i < n; i++) G.tri([x, y, z], P[(i + 1) % n], P[i], K.soil, 0x4f3724);
  for (let i = 0, k = min(90, (r * r * 60) | 0); i < k; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * .95, b = R() * TAU, l = .025 + R() * .045, px = x + cos(a) * d, pz = z + sin(a) * d, py = y + .008 + R() * .02;
    G.tri([px, py, pz], [px + cos(b + 2) * l * .5, py + .006, pz + sin(b + 2) * l * .5], [px + cos(b) * l, py + (R() - .5) * .02, pz + sin(b) * l], K.slats, [0x6a4428, 0x8a6038, 0x3c2618, 0xa07c4e][(R() * 4) | 0], true); }
}
// bougainvillea on a boundary wall: woody stems climbing, a mass of leaves over the coping, and bracts in threes, in bunches
export function bougainvillea(G, p, t, n, len, seed) {
  const R = rng(seed), P = (u, y, d) => [p[0] + t[0] * u + n[0] * d, y, p[1] + t[1] * u + n[1] * d];
  const mid = len * (.35 + R() * .3), pink = R() < .72 ? [0xc92a77, 0xe0478f, 0xa81e62, 0xd63c80] : [0xd85a1e, 0xe87a2a, 0xb8431a, 0xe06a20];
  const strip = (a, b, w, color) => { const A = P(a[0] - w, a[1], a[2]), B = P(a[0] + w, a[1], a[2]), C = P(b[0] + w * .7, b[1], b[2]), E = P(b[0] - w * .7, b[1], b[2]); G.tri(A, B, C, K.soil, color, true); G.tri(A, C, E, K.soil, color, true); };
  for (let s = 0; s < 4; s++) { let a = [mid + (R() - .5) * .35, Y, .19 + R() * .03]; for (let i = 1; i <= 6; i++) { const b = [mid + (a[0] - mid) + (R() - .5) * .34 + (s - 1.5) * .09, Y + i * .47, .17 + R() * .04]; strip(a, b, .024 - i * .0025, 0x5c4630); a = b; } }
  for (let k = 0; k < 24; k++) {
    // bunches: thick along the coping, a few streams hanging down
    const hang = k < 7, u = mid + (R() - .5) * (hang ? 1.3 : len * .72), drop = hang ? .35 + R() * R() * 1.7 : R() * .42 - .18, y = Y + 2.93 - drop, d = .24 + R() * .12, c = P(u, y, d), rad = .15 + R() * .17;
    if (G.leaf) for (let i = 0; i < 7; i++) G.leaf.card([c[0] + (R() - .5) * rad * 2.4, c[1] + (R() - .5) * rad * 2 - .08, c[2] + (R() - .5) * rad * .6], [t[0] * (R() - .5), R() - .3, t[1] * (R() - .5)], .2 + R() * .1, [n[0], .35, n[1]], [.62, .82, .42], R, .4);
    for (let i = 0; i < 26; i++) {
      const q = [c[0] + (R() - .5) * rad * 2 * (.4 + R()) + n[0] * R() * .07, c[1] + (R() - .5) * rad * 1.6 * (.4 + R()), c[2] + (R() - .5) * rad * 2 * (.4 + R()) * abs(t[1]) + n[1] * R() * .07], color = pink[(R() * 4) | 0], s = .028 + R() * .018, turn = R() * TAU;
      for (let j = 0; j < 3; j++) { const a = turn + j * TAU / 3, v = (w, h, o) => [q[0] + t[0] * w + n[0] * o, q[1] + h, q[2] + t[1] * w + n[1] * o];
        G.tri(q, v(cos(a - .55) * s, sin(a - .55) * s, .012), v(cos(a) * s * 1.55, sin(a) * s * 1.55, .02 + R() * .012), K.paint, color, true);
        G.tri(q, v(cos(a) * s * 1.55, sin(a) * s * 1.55, .02), v(cos(a + .55) * s, sin(a + .55) * s, .012), K.paint, color, true); }
    }
  }
}
