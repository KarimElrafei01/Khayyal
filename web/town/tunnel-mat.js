// Tunnel module: the small geometry builder, the generated textures (rock grain, sign atlas) and the three materials.
//   rock   hill, fallen rocks, scrub      (MeshStandardMaterial, world-space strata and grain)
//   struct portals, wing walls, signs     (MeshStandardMaterial, sign atlas, rain streaks and road grime)
//   bore   everything inside              (own small shader: the lamps are faked, no light is added to the scene)
import * as THREE from 'three';
import { HILL, LIGHT } from './plan.js';

export const lcg = seed => { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y = 0, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k), e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), h = hash(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v;
  return m + (r + (s - r) * v - m) * w;
}

// ---------- triangles with flat normals, written straight into typed arrays. hint = the side that must face out (the winding is fixed to suit)
const byte = v => v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + .5) | 0;
let boxN = 0;
export class Geo {
  constructor() { this.nv = 0; this.cap = 0; this.grow(1536); }
  grow(cap) { const up = (a, T, size) => { const n = new T(cap * size); if (a) n.set(a.subarray(0, this.nv * size)); return n; }; this.p = up(this.p, Float32Array, 3); this.n = up(this.n, Int8Array, 3); this.c = up(this.c, Uint8Array, 3); this.u = up(this.u, Float32Array, 2); this.k = up(this.k, Uint8Array, 1); this.cap = cap; }
  vert(x, y, z, nx, ny, nz, r, g, b, u, v, k) { if (this.nv === this.cap) this.grow(this.cap * 2); const i = this.nv++, q = i * 3; this.p[q] = x; this.p[q + 1] = y; this.p[q + 2] = z; this.n[q] = nx * 127; this.n[q + 1] = ny * 127; this.n[q + 2] = nz * 127; this.c[q] = r; this.c[q + 1] = g; this.c[q + 2] = b; this.u[i * 2] = u; this.u[i * 2 + 1] = v; this.k[i] = k; }
  tri(a, b, c, col, hint, uv, k = 0, nrm) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.sqrt(nx * nx + ny * ny + nz * nz); if (L < 1e-6) return;
    nx /= L; ny /= L; nz /= L; let B = b, Cc = c, ub = uv && uv[1], uc = uv && uv[2];
    if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { B = c; Cc = b; if (uv) { ub = uv[2]; uc = uv[1]; } nx = -nx; ny = -ny; nz = -nz; }
    if (nrm) { nx = nrm[0]; ny = nrm[1]; nz = nrm[2]; }
    const r = byte(col[0]), g = byte(col[1]), bl = byte(col[2]);
    this.vert(a[0], a[1], a[2], nx, ny, nz, r, g, bl, uv ? uv[0][0] : 0, uv ? uv[0][1] : 0, k);
    this.vert(B[0], B[1], B[2], nx, ny, nz, r, g, bl, uv ? ub[0] : 0, uv ? ub[1] : 0, k);
    this.vert(Cc[0], Cc[1], Cc[2], nx, ny, nz, r, g, bl, uv ? uc[0] : 0, uv ? uc[1] : 0, k);
  }
  quad(a, b, c, d, col, hint, uv, k = 0) { this.tri(a, b, c, col, hint, uv && [uv[0], uv[1], uv[2]], k); this.tri(a, c, d, col, hint, uv && [uv[0], uv[2], uv[3]], k); }
  // axis box; skip: letters of faces left out ('xXyYzZ', small = the low side)
  box(x0, x1, y0, y1, z0, z1, col, k = 0, skip = '') {
    { const j = (boxN = (boxN + 1) % 11) * .0003; x0 -= j; x1 += j; y0 -= j; y1 += j; z0 -= j; z1 += j; }   // every box a hair different, so faces that meet in one plane do not flicker
    const q = (f, a, b, c, d, h) => { if (!skip.includes(f)) this.quad(a, b, c, d, col, h, null, k); };
    q('x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); q('X', [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
    q('y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); q('Y', [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    q('z', [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); q('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  }
  // box with chamfered edges on one face (dressed stone): face normal = 'x' axis, s = -1 / +1
  stone(x, s, y0, y1, z0, z1, depth, col, k = 0, b = .045) {
    const f = x + s * depth, A = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], B = [[f - s * b, y0, z0], [f - s * b, y0, z1], [f - s * b, y1, z1], [f - s * b, y1, z0]], C = [[f, y0 + b, z0 + b], [f, y0 + b, z1 - b], [f, y1 - b, z1 - b], [f, y1 - b, z0 + b]];
    const h = [[0, -1, 0], [0, 0, 1], [0, 1, 0], [0, 0, -1]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], B[j], B[i], col, h[i], null, k); this.quad(B[i], B[j], C[j], C[i], col, [s, h[i][1], h[i][2]], null, k); }
    this.quad(C[0], C[1], C[2], C[3], col, [s, 0, 0], null, k);
  }
  get tris() { return this.nv / 3; }
  build() {
    const g = new THREE.BufferGeometry(), n = this.nv, a = (name, arr, size, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(arr.slice(0, n * size), size, norm));
    a('position', this.p, 3); a('normal', this.n, 3, true); a('color', this.c, 3, true); a('uv', this.u, 2); a('aK', this.k, 1); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
// colour helper: sRGB hex to the linear values the vertex colours hold
export const C = (hex, m = 1) => { const c = new THREE.Color(hex); return [c.r * m, c.g * m, c.b * m]; };

// ---------- rock grain: r = height (bumpy, pitted), g = cracks, b = blotches; plus its normal map
function rockTextures() {
  const n = 256, data = new Uint8Array(n * n * 4), nrm = new Uint8Array(n * n * 4), H = new Float32Array(n * n);
  const lattice = (p, seed) => { const r = lcg(seed), a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const layer = (p, seed) => { const a = lattice(p, seed), out = new Float32Array(n * n), s = p / n;
    for (let y = 0; y < n; y++) { const fy = y * s, j = fy | 0; let v = fy - j; v *= v * (3 - 2 * v); const r0 = j * p, r1 = ((j + 1) % p) * p;
      for (let x = 0; x < n; x++) { const fx = x * s, i = fx | 0; let u = fx - i; u *= u * (3 - 2 * u); const i1 = (i + 1) % p, q = a[r0 + i] + (a[r0 + i1] - a[r0 + i]) * u, w = a[r1 + i] + (a[r1 + i1] - a[r1 + i]) * u; out[y * n + x] = q + (w - q) * v; } } return out; };
  const L = [4, 8, 16, 32, 64, 128].map((p, i) => layer(p, 91 + i * 17)), B = layer(3, 5), B2 = layer(12, 6), K1 = layer(5, 77), K2 = layer(11, 78);
  for (let i = 0; i < n * n; i++) {
    const h = L[0][i] * .3 + L[1][i] * .25 + L[2][i] * .19 + L[3][i] * .13 + L[4][i] * .08 + L[5][i] * .05, pit = L[4][i] > .78 ? (L[4][i] - .78) * 1.6 : 0;
    const crack = Math.max(1 - smooth(0, .028, Math.abs(K1[i] + (L[3][i] - .5) * .14 - .5)), (1 - smooth(0, .02, Math.abs(K2[i] + (L[4][i] - .5) * .12 - .5))) * .6) * smooth(.35, .6, B2[i]);
    H[i] = h - pit - crack * .12;
    data[i * 4] = clamp(H[i] * 1.5 - .25, 0, 1) * 255; data[i * 4 + 1] = crack * 255; data[i * 4 + 2] = clamp((B[i] * .65 + B2[i] * .35 - .5) * 1.8 + .5, 0, 1) * 255; data[i * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (H[y * n + ((x + 1) % n)] - H[y * n + ((x + n - 1) % n)]) * 9, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * 9, l = Math.hypot(dx, dy, 1);
    nrm[i * 4] = (-dx / l * .5 + .5) * 255; nrm[i * 4 + 1] = (-dy / l * .5 + .5) * 255; nrm[i * 4 + 2] = (1 / l * .5 + .5) * 255; nrm[i * 4 + 3] = 255; }
  const tex = d => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { grain: tex(data), normal: tex(nrm) };
}

// ---------- sign atlas 1024 x 1024; UV[name] = [u0, v0, u1, v1]
export const UV = {};
function atlas() {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const reg = (name, x, y, w, h, draw) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(w, h); g.restore(); UV[name] = [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S]; };
  const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const text = (t, x, y, px, c = '#fff', weight = 700) => { g.fillStyle = c; g.font = `${weight} ${px}px "Geeza Pro","Noto Naskh Arabic",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[؀-ۿ]/.test(t) ? 'rtl' : 'ltr'; g.fillText(t, x, y); };
  const dirt = (w, h, a) => { const r = lcg(w * 31 + h); for (let i = 0; i < w * h / 260; i++) { g.fillStyle = `rgba(70,52,30,${r() * a})`; const s = 1 + r() * 5; g.fillRect(r() * w, r() * h, s, s * (1 + r() * 4)); } const gr = g.createLinearGradient(0, h * .55, 0, h); gr.addColorStop(0, 'rgba(90,70,45,0)'); gr.addColorStop(1, `rgba(90,70,45,${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
  fill('#fff', 0, 0, S, S);
  reg('white', 992, 992, 32, 32, (w, h) => fill('#fff', 0, 0, w, h));
  reg('name', 0, 0, 1024, 190, (w, h) => { fill('#0f4a86', 0, 0, w, h); g.strokeStyle = '#eef0ea'; g.lineWidth = 7; g.strokeRect(12, 12, w - 24, h - 24); text('نفق المقطم', w / 2, 78, 104); text('EL MOKATTAM TUNNEL', w / 2, 155, 34, '#dfe6ee', 600); dirt(w, h, .22); });
  reg('height', 0, 192, 256, 256, (w) => { fill('#e8e6de', 0, 0, w, w); g.fillStyle = '#c2251c'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(128, 128, 99, 0, 7); g.fill(); g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, 128 + s * 62); g.lineTo(108, 128 + s * 90); g.lineTo(148, 128 + s * 90); g.fill(); } text('٤٫٥ م', 128, 110, 58, '#111'); text('4.5 m', 128, 162, 44, '#111'); dirt(w, w, .2); });
  reg('speed', 256, 192, 256, 256, (w) => { g.fillStyle = '#c2251c'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.fill(); text('٦٠', 128, 134, 130, '#111'); dirt(w, w, .2); });
  reg('hazard', 512, 192, 128, 512, (w, h) => { fill('#d9a514', 0, 0, w, h); g.fillStyle = '#161513'; for (let y = -w; y < h + w; y += 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w * .9); g.lineTo(w, y + w * .9 + 48); g.lineTo(0, y + 48); g.fill(); } dirt(w, h, .45); });
  reg('exit', 640, 192, 384, 160, (w, h) => { fill('#0b7a44', 0, 0, w, h); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.arc(78, 36, 15, 0, 7); g.fill(); g.beginPath(); g.moveTo(72, 62); g.lineTo(58, 100); g.lineTo(34, 130); g.moveTo(58, 100); g.lineTo(88, 112); g.lineTo(92, 140); g.moveTo(72, 62); g.lineTo(104, 82); g.lineTo(122, 76); g.moveTo(70, 66); g.lineTo(42, 76); g.lineTo(34, 96); g.stroke(); text('مخرج طوارئ', 254, 56, 46); text('EXIT', 214, 116, 40); g.beginPath(); g.moveTo(266, 116); g.lineTo(340, 116); g.moveTo(318, 96); g.lineTo(342, 116); g.lineTo(318, 136); g.stroke(); });
  reg('sos', 640, 360, 384, 128, (w, h) => { fill('#d9661a', 0, 0, w, h); text('هاتف طوارئ', 250, 62, 50); text('SOS', 66, 66, 56); dirt(w, h, .25); });
  reg('arrow', 0, 450, 128, 128, () => { fill('#040605', 0, 0, 128, 128); g.fillStyle = '#35ff8a'; g.beginPath(); g.moveTo(64, 112); g.lineTo(22, 66); g.lineTo(48, 66); g.lineTo(48, 18); g.lineTo(80, 18); g.lineTo(80, 66); g.lineTo(106, 66); g.fill(); });
  reg('cross', 130, 450, 128, 128, () => { fill('#060404', 0, 0, 128, 128); g.strokeStyle = '#ff3a2a'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(28, 28); g.lineTo(100, 100); g.moveTo(100, 28); g.lineTo(28, 100); g.stroke(); });
  reg('fire', 260, 450, 250, 128, (w, h) => { fill('#b3201a', 0, 0, w, h); text('طفاية حريق', w / 2, 66, 46); dirt(w, h, .3); });
  reg('plaque', 0, 580, 510, 120, (w, h) => { fill('#cdbb97', 0, 0, w, h); text('محافظة القاهرة', w / 2, 62, 66, '#4a3b22'); dirt(w, h, .35); });
  reg('lights', 0, 710, 510, 110, (w, h) => { fill('#141414', 0, 0, w, h); text('أضئ أنوار السيارة', w / 2, 56, 62, '#ffc02e'); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const WORLD_V = ['#include <common>', '#include <common>\nattribute float aK; varying vec3 vWP; varying vec3 vWN; varying float vK;', '#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normal; vK = aK;'];
const patchV = sh => { sh.vertexShader = sh.vertexShader.replace(WORLD_V[0], WORLD_V[1]).replace(WORLD_V[2], WORLD_V[3]); };

export function makeMaterials() {
  const tex = rockTextures(), at = atlas();
  const U = { tGrain: { value: tex.grain }, tGrainN: { value: tex.normal }, uTime: { value: 0 } };
  const rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, envMapIntensity: .8 });
  rock.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); patchV(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tGrain, tGrainN; varying vec3 vWP; varying vec3 vWN; varying float vK;
const vec3 SUNDIR = vec3(${new THREE.Vector3(...LIGHT.sun).normalize().toArray().map(v => v.toFixed(3))});
vec3 rkN; float rkR;`).replace('#include <map_fragment>', `
{ vec3 p = vWP, n = normalize(vWN); rkN = n; rkR = .96;
  if (vK < .5) {
    vec3 an = abs(n); bool top = an.y > .62, ex = !top && an.x > an.z;
    vec2 q = top ? p.xz : ex ? vec2(p.z, p.y) : vec2(p.x, p.y);
    vec4 a = texture2D(tGrain, q*.46), b = texture2D(tGrain, q*.094 + .37);
    vec3 m = texture2D(tGrainN, q*.46).xyz*2.-1., m2 = texture2D(tGrainN, q*1.82).xyz*2.-1.;
    vec2 d = m.xy*.8 + m2.xy*.45;
    vec3 T = top ? vec3(1,0,0) : ex ? vec3(0,0,1) : vec3(1,0,0), Bt = top ? vec3(0,0,1) : vec3(0,1,0);
    rkN = normalize(n + T*d.x + Bt*d.y);
    vec3 col = diffuseColor.rgb * (.62 + .66*a.r) * (.78 + .5*b.b);
    col *= 1. - .5*a.g*(top ? .4 : 1.);
    if (!top) {
      // bedding planes: thin dark partings and paler hard beds, wavering a little along the face
      float u = ex ? p.z : p.x, yy = p.y + (b.r - .5)*.9 + (a.b - .5)*.12;
      float band = texture2D(tGrain, vec2(yy*.21, .13)).r, thin = texture2D(tGrain, vec2(yy*.83, .61)).r;
      col *= .86 + .3*band; col *= 1. - .2*smoothstep(.50, .40, thin);
      float st = texture2D(tGrain, vec2(u*.19, p.y*.011)).b, st2 = texture2D(tGrain, vec2(u*.71, p.y*.03)).r;
      col = mix(col, col*vec3(.72,.65,.55), smoothstep(.55,.85,st)*.6); col *= 1. - .2*smoothstep(.55,.8,st2);
      col = mix(col, col*1.25 + .02, smoothstep(.62,.9,texture2D(tGrain, q*.019+.8).b)*.55); // fresh breaks
      col *= mix(.72, 1., smoothstep(0., 1.6, p.y)); // splash and dirt at the foot
    }
    // blown sand lies on everything flat
    float flatness = smoothstep(.45, .85, n.y);
    if (top) col *= .72 + .6*texture2D(tGrain, p.xz*.031 + .2).b; // gravel flats and paler crust
    col = mix(col, vec3(.39,.33,.23)*(.72+.6*a.r)*(.85+.3*b.b), flatness*smoothstep(.15,.6,b.b + a.r*.5)*.85);
    // the scree fans: loose gravel of many sizes, fading into the bare rock with a ragged edge (uv.x says how much)
    float w = smoothstep(.3, .7, vUv.x + (b.r - .5)*.7);
    if (vUv.x > .01) {
      vec2 g = an.x > an.z ? vec2(p.z, p.y*1.5) : vec2(p.x, p.y*1.5);
      vec4 s = texture2D(tGrain, g*.55), t = texture2D(tGrain, g.yx*.13 + .4), c = texture2D(tGrain, g*2.1 + .7);
      vec2 e = (texture2D(tGrainN, g*.55).xy*2.-1.)*1.1 + (texture2D(tGrainN, g*2.1 + .7).xy*2.-1.)*.6;
      vec3 gn = normalize(n + (an.x > an.z ? vec3(0., e.y, e.x) : vec3(e.x, e.y, 0.)));
      rkN = normalize(mix(rkN, gn, w));
      col = mix(col, diffuseColor.rgb*vec3(1., .96, .9)*(.55 + .75*s.r)*(.75 + .5*t.b)*(.75 + .5*c.r)*(1. - .35*s.g), w);
    }
    diffuseColor.rgb = col;
  }
  // the low sun is deep orange: take some of that back where it falls, so the stone reads pale cream, not brick
  if (vK < .5) diffuseColor.rgb *= mix(vec3(1.16, 1.06, .9), vec3(.94, 1.06, 1.2), smoothstep(0., .5, dot(rkN, SUNDIR)));
}`).replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(rkN,0.)).xyz);');
  };
  rock.defines = { USE_UV: '' };
  rock.customProgramCacheKey = () => 'tn-rock';

  const struct = new THREE.MeshStandardMaterial({ vertexColors: true, map: at, roughness: .88, metalness: 0, envMapIntensity: .8 });
  struct.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); patchV(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tGrain, tGrainN; uniform float uTime; varying vec3 vWP; varying vec3 vWN; varying float vK; vec3 stN;`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vWP, n = normalize(vWN); bool top = abs(n.y) > .62, ex = !top && abs(n.x) > abs(n.z);
  vec2 q = top ? p.xz : ex ? vec2(p.z, p.y) : vec2(p.x, p.y);
  vec4 a = texture2D(tGrain, q*.41), b = texture2D(tGrain, q*.09 + .2);
  vec2 d = (texture2D(tGrainN, q*.41).xy*2.-1.)*.35;
  stN = normalize(n + (top ? vec3(d.x,0,d.y) : ex ? vec3(0,d.y,d.x) : vec3(d.x,d.y,0)));
  if (vK < .5) { // concrete and stone: grain, blotches, rain streaks, road grime
    diffuseColor.rgb *= (.74 + .46*a.r) * (.8 + .42*b.b); diffuseColor.rgb *= 1. - .3*a.g;
    if (!top) { float u = ex ? p.z : p.x; float s = texture2D(tGrain, vec2(u*.33, p.y*.019)).b; diffuseColor.rgb *= 1. - .42*smoothstep(.52,.86,s)*(.4+.6*smoothstep(2.,10.,p.y));
      float gr = 1. - smoothstep(.2, 2.6, p.y + (b.r-.5)*2.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.45,.40,.34), gr*.85); }
    else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33,.24,.14)*(.7+.6*a.r), .45*smoothstep(.3,.7,b.b));
  } else if (vK > 1.5) stN = n;
}`).replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(stN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vK > 1.5) { totalEmissiveRadiance = diffuseColor.rgb * (vK > 2.5 ? 1.2 + 5.*step(.5, fract(uTime*.9 + step(43., vWP.z)*.5)) : 3.2); diffuseColor.rgb *= .15; }');
  };
  struct.customProgramCacheKey = () => 'tn-struct';

  // inside the bore. uv: atlas for signs, else (metres along, metres up/across). aK: 0 concrete, 1 enamel panel, 2 metal / paint, 3 lamp, 4 sign, 5 lit sign, 6 black gap
  const B = HILL.bore, fz = v => v.toFixed(2);
  const bore = new THREE.ShaderMaterial({
    vertexColors: true, fog: true, side: THREE.FrontSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader: `attribute float aK; varying vec3 vWP, vWN, vC; varying vec2 vU; varying float vK;
#include <fog_pars_vertex>
void main(){ vec4 w = vec4(position,1.); vec3 n = normal; vC = color;
#ifdef USE_INSTANCING
  w = instanceMatrix*w; n = mat3(instanceMatrix)*n;
#endif
  w = modelMatrix*w; vWP = w.xyz; vWN = mat3(modelMatrix)*n; vU = uv; vK = aK; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform sampler2D tGrain, tAt; varying vec3 vWP, vWN, vC; varying vec2 vU; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec3 p = vWP, n = normalize(vWN); if (!gl_FrontFacing) n = -n;
  float dz = p.z - ${fz(B.z)}, x = p.x - ${fz(HILL.x0)}, depth = min(x, ${fz(HILL.x1)} - p.x);
  float k = floor(vK + .5); vec3 alb = vC; float gloss = 0.;
  vec2 q = abs(n.y) > .7 ? p.xz : abs(n.x) > .7 ? p.zy : vec2(p.x, p.y + abs(dz)*.9);
  vec4 a = texture2D(tGrain, q*.33), b = texture2D(tGrain, q*.071 + .53);
  if (k == 3.) { // lamp tube: a bright lens with a dim frame line
    float e = 1. - .35*smoothstep(.35,.5,abs(vU.y - .5)); gl_FragColor = vec4(vC*(5.5*e), 1.); }
  else if (k == 5.) { gl_FragColor = vec4(texture2D(tAt, vU).rgb*vC*2.2, 1.); }
  else if (k == 6.) { gl_FragColor = vec4(.004,.003,.002,1.); }
  else {
    if (k == 0.) { alb *= (.66 + .68*a.r)*(.75 + .5*b.b); alb *= 1. - .35*a.g;
      float leak = smoothstep(.62,.9, texture2D(tGrain, vec2(p.x*.13, (p.y + abs(dz))*.017)).b); alb = mix(alb, alb*vec3(.5,.42,.32), leak*.8);
      float soot = smoothstep(3.6, 6.4, p.y)*(.45 + .55*b.b); alb *= 1. - .55*soot; }
    else if (k == 1.) { // enamelled panels, 1.2 x .9 m, dirtier towards the foot
      vec2 g = vec2(vU.x/1.2, (vU.y - .15)/.9); vec2 f = fract(g), id = floor(g); float r = fract(sin(dot(id, vec2(12.99,78.23)) + step(0.,dz)*4.)*43758.5);
      float e = min(min(f.x,1.-f.x)*1.2, min(f.y,1.-f.y)*.9); float jt = 1. - smoothstep(.006,.02,e);
      alb *= .86 + .22*r; if (r > .94) alb *= vec3(.72,.66,.55); alb *= .9 + .2*a.r;
      float splash = 1. - smoothstep(.1, 1.5, p.y + (b.r - .5)*1.3 + (a.r-.5)*.5); float film = smoothstep(.35,.8,b.b);
      float run = smoothstep(.62,.85, texture2D(tGrain, vec2(p.x*.41, p.y*.035)).b);
      alb = mix(alb, vec3(.055,.042,.028)*(.6+.9*a.r), clamp(splash*.85 + film*.22 + run*.4, 0., .92));
      alb = mix(alb, vec3(.02), jt*.85); gloss = (1. - jt)*(1. - splash)*(.9 - .5*film); n.z += (r - .5)*.04; n.y += (fract(r*7.) - .5)*.04; n = normalize(n); }
    else { alb *= .8 + .4*a.r; alb = mix(alb, vec3(.09,.068,.045), .45*smoothstep(.45,.8,b.b)); gloss = .25; if (k == 4.) alb = texture2D(tAt, vU).rgb*(.75 + .25*a.r); }
    // the two rows of lamps, faked: fittings every 3.2 m at 4.6 m either side of the middle
    float fx = mod(x, 3.2) - 1.6, cell = floor(x/3.2);
    vec3 V = normalize(cameraPosition - p), lit = vec3(0.), spec = vec3(0.);
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1. : 1.; vec3 lc = mod(cell + float(i), 5.) == 2. ? vec3(.98,.88,.72) : vec3(1.08,.70,.36);
      if (mod(cell*1. + float(i)*3., 17.) == 5.) lc *= .12; // a dead tube here and there
      vec3 L = vec3(-clamp(fx, -.85, .85) + fx*0., ${fz(5.55)} - p.y, s*4.6 - dz); L.x = -(fx - clamp(fx, -.8, .8));
      float r2 = dot(L,L); vec3 l = L*inversesqrt(r2 + 1e-4);
      float ndl = clamp(dot(n,l)*.8 + .2, 0., 1.);
      lit += lc*ndl*(6.5/(2.2 + r2*.75));
      lit += lc*.9*exp(-r2*2.6); // hot spot on the vault round the fitting
      if (gloss > 0.) spec += lc*pow(max(dot(reflect(-V,n), l), 0.), 28.)*gloss*(3./(3. + r2*.3));
    }
    vec3 amb = vec3(.085,.062,.044)*(.7 + .3*clamp(n.y + .6, 0., 1.));
    float low = 1. - smoothstep(.15, 1.8, p.y); lit += vec3(.5,.34,.2)*low*.22;
    // daylight reaching in from both mouths
    float dA = exp(-max(x,0.)/6.5), dB = exp(-max(${fz(HILL.x1 - HILL.x0)} - x,0.)/6.5);
    vec3 day = vec3(1.05,.74,.47)*(dA*(.55 + .75*max(-n.x,0.)) + dB*(.55 + .75*max(n.x,0.)));
    // corners hold the dark
    float ao = mix(.55, 1., smoothstep(.1,.7,p.y)); if (k == 0. && p.y > 2.8 && p.y < 3.6) ao *= .9;
    gl_FragColor = vec4(alb*(amb + lit + day)*ao + spec*.55 + day*gloss*.04, 1.);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    // the haze belongs outside: inside the hill it is much thinner, so the far mouth stands out bright
    float ff = smoothstep(fogNear, fogFar, vFogDepth)*(1. - .72*smoothstep(0., 9., depth));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ff);
  #endif
}` });
  Object.assign(bore.uniforms, { tGrain: U.tGrain, tAt: { value: at } });
  bore.shadowSide = THREE.DoubleSide;
  return { rock, struct, bore, U, atlas: at };
}
