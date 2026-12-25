// New Cairo: one material for everything (a chunk is one draw call). Surfaces are tileable layers in two array
// textures (colour as a multiplier around 0.5 = x1, roughness in alpha; bump in the second); glass is opaque with a
// room traced behind it and the dusk sky mirrored on it; water, signs and lamps are branches of the same shader.
import * as THREE from 'three';
import { LIGHT } from './plan.js';

const S = 512, LAYERS = 13;
export const TILE = [4, 3, 3, 2.4, 1.6, 6, 1.6, 4.8, 1.6, 1, 2.5, 2, 1.6]; // metres per repeat, by layer

function noise(seed) { // tileable value noise, n cells across
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = {};
  return n => { let t = g[n]; if (!t) { t = g[n] = new Float32Array(n * n); for (let i = 0; i < t.length; i++) t[i] = r(); }
    return (x, y) => { x *= n / S; y *= n / S; const i = x | 0, j = y | 0; let fx = x - i, fy = y - j; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const i1 = (i + 1) % n, j0 = (j % n) * n, j1 = ((j + 1) % n) * n, a = t[j0 + i % n], b = t[j0 + i1], c = t[j1 + i % n], d = t[j1 + i1]; return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy; }; };
}

// returns the two array textures and the list of steps that fill them (one layer each), so no single frame pays for all
function textures(steps) {
  const A = new Uint8Array(S * S * 4 * LAYERS), B = new Uint8Array(S * S * 4 * LAYERS), H = new Float32Array(S * S), N = noise(977);
  const f8 = N(8), f32 = N(32), f128 = N(128), f256 = N(256);
  const M = new Float32Array(S * S), F = new Float32Array(S * S), G = new Float32Array(S * S); // mottling, mid, grain (shared by the layers)
  steps.push(() => { for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { M[i] = f8(x, y) - .5; F[i] = f32(x, y) - .5; G[i] = f256(x, y) - .5; } });
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [1, 1, 1, .8, 0]; // r g b multipliers, roughness, height
  function layer(l, bump, fn) { steps.push(() => fill(l, bump, fn)); }
  function fill(l, bump, fn) {
    for (let y = 0, i = 0, o = l * S * S * 4; y < S; y++) for (let x = 0; x < S; x++, i++, o += 4) { fn(x, y, i); A[o] = out[0] * 127.5; A[o + 1] = out[1] * 127.5; A[o + 2] = out[2] * 127.5; A[o + 3] = out[3] * 255; H[i] = out[4]; }
    for (let y = 0, i = 0, o = l * S * S * 4; y < S; y++) { const yu = ((y + 1) % S) * S, yd = ((y + S - 1) % S) * S, row = y * S;
      for (let x = 0; x < S; x++, i++, o += 4) { const dx = (H[row + ((x + 1) & (S - 1))] - H[row + ((x + S - 1) & (S - 1))]) * bump, dy = (H[yu + x] - H[yd + x]) * bump; B[o] = 127.5 - Math.max(-1, Math.min(1, dx)) * 127; B[o + 1] = 127.5 - Math.max(-1, Math.min(1, dy)) * 127; B[o + 2] = l === 1 ? 255 - crack[i] * 255 : 255; B[o + 3] = 255; } }
  }
  const set = (v, rough, h, g = v, b = v) => { out[0] = v; out[1] = g; out[2] = b; out[3] = rough; out[4] = h; };
  layer(0, .5, (x, y, i) => set(1 + M[i] * .07 + G[i] * .03, .55, G[i] * .1));
  const crack = new Float32Array(S * S);
  { const th = new Float32Array(S * S);
    for (let part = 0; part < 3; part++) steps.push(() => { for (let n = 0; n < 420; n++) { const cx = r() * S, cy = r() * S, a = r() * 6.3, R = 12 + r() * 34, span = .5 + r() * 1.1, w = 2 + r() * 4, lift = (r() - .5);
        for (let t = 0; t < span; t += 1 / R) for (let q = -w; q <= w; q++) { const rr = R + q, k = (((cy + Math.sin(a + t) * rr + S * 2) | 0) % S) * S + (((cx + Math.cos(a + t) * rr + S * 2) | 0) % S); th[k] = th[k] * .5 + lift * (1 - Math.abs(q) / w) * .5 + Math.max(0, q / w) * .12; } }
      if (part) return; for (let n = 0; n < 5; n++) { let x = r() * S, y = r() * S, a = r() * 6.3; const L = 90 + r() * 170; for (let t = 0; t < L; t++) { a += (r() - .5) * .7; x += Math.cos(a); y += Math.sin(a); crack[(((y + S * 4) | 0) % S) * S + (((x + S * 4) | 0) % S)] = Math.min(1, (L - t) / 60); } } });
    layer(1, 1.3, (x, y, i) => set(1 + M[i] * .13 + F[i] * .07 + G[i] * .09 + th[i] * .09, .9 - th[i] * .1, G[i] * .35 + F[i] * .4 + th[i] * .9 - crack[i])); }
  // ashlar cladding: courses of 0.3 m, blocks of different length
  const course = 512 / 10, blocks = []; for (let j = 0; j < 10; j++) { const row = []; let x = 0; const off = r() * 512; while (x < 512) { let w = 70 + r() * 110; if (512 - x - w < 60) w = 512 - x; row.push({ x, w, t: .84 + r() * .3, warm: r() }); x += w; } blocks.push({ row, off }); }
  const HASH = [[1.04, 1, .93], [1.1, .98, .84], [.93, .9, .86], [1.08, .93, .85], [1, .99, .97]];
  layer(2, 1.7, (x, y, i) => { const j = (y / course) | 0, c = blocks[j], u = (x + c.off) % 512; let k = 0; while (k < c.row.length - 1 && u >= c.row[k + 1].x) k++; const b = c.row[k], e = Math.min(u - b.x, b.x + b.w - u, y - j * course, (j + 1) * course - y) + F[i] * 3.5;
    if (e < 2.4) set(.66 + G[i] * .35, .97, -1.2 + G[i] * .5); else { const tn = HASH[(b.warm * 5) | 0], v = (b.t * .7 + .3) + F[i] * .26 + G[i] * .2 + M[i] * .12, pit = G[(i * 7 + 911) % G.length] > .43 && F[i] < 0 ? .7 : 1; set(v * pit * tn[0], .86, Math.min(1, (e - 2.4) / 9) * .8 + F[i] * 1.3 + G[i] * .45 + (pit < 1 ? -.6 : 0), v * pit * tn[1], v * pit * tn[2]); } });
  // stone pavers 0.6 x 0.6, staggered
  const tone = []; for (let i = 0; i < 16; i++) tone.push(.9 + r() * .18);
  layer(3, .9, (x, y, i) => { const j = y >> 7, u = (x + (j & 1) * 64) & 511, k = u >> 7, e = Math.min(u & 127, 127 - (u & 127), y & 127, 127 - (y & 127)); if (e < 1.5) set(.62, .9, -.7); else set(tone[j * 4 + k] + M[i] * .12 + G[i] * .16, .62 + F[i] * .2, G[i] * .15 + Math.min(.2, (e - 1) * .06)); });
  // vertical timber slats: one to 0.1 m with dark gaps
  layer(4, 1.6, (x, y, i) => { const k = x >> 5, u = x - k * 32; if (u > 23) set(.16, .9, -1.2); else { const grain = f128(x * 4, y * .25 + k * 71) - .5, v = .9 + grain * .42 + tone[k] * .25 - .24 + G[i] * .08; set(v, .48 + grain * .2, Math.min(1, Math.min(u, 23 - u) / 4) * .5, v * .96, v * .9); } });
  // lawn: fine blades, faint mowing stripes
  layer(5, 1.0, (x, y, i) => { const blade = f256(x * 1.7 + y * .2, y * .55) - .5, v = 1 + blade * .75 + F[i] * .3 + M[i] * .22 + ((x >> 6) & 1 ? .05 : -.05); set(v * (1 + M[i] * .25), .95, blade, v, v * .9); });
  // clipped leaves
  { const lv = new Float32Array(S * S).fill(.35), lh = new Float32Array(S * S);
    steps.push(() => { for (let n = 0; n < 2600; n++) { const cx = r() * S, cy = r() * S, a = r() * 6.3, L = 7 + r() * 8, W = L * .45, t = .7 + r() * .75, ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(L);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const p = (dx * ca + dy * sa) / L, q = (-dx * sa + dy * ca) / W; if (p * p + q * q > 1) continue; const k = (((cy + dy + S) | 0) % S) * S + (((cx + dx + S) | 0) % S); lv[k] = t * (Math.abs(q) < .12 ? 1.18 : 1 - q * .12); lh[k] = (n / 2600) * .8 + (1 - p * p - q * q) * .25; } } });
    layer(6, 1.6, (x, y, i) => set(lv[i] * 1.02, .72, lh[i], lv[i] * 1.06, lv[i] * .9)); }
  // large cladding panels with open joints
  const pt = []; for (let i = 0; i < 24; i++) pt.push(.95 + r() * .09);
  const ph = 512 / 6;
  layer(7, .7, (x, y, i) => { const j = (y / ph) | 0, u = (x + (j % 2) * 64) % 512, k = u >> 7, e = Math.min(u & 127, 127 - (u & 127), y - j * ph, (j + 1) * ph - y); if (e < 1.3) set(.6, .9, -.8); else { const run = f128(x, y * .08) - .5; set(pt[(j * 4 + k) % 24] + M[i] * .07 + G[i] * .05 + run * .05, .6, G[i] * .08); } });
  // small granite setts, 0.2 m
  layer(8, 1.3, (x, y, i) => { const j = y >> 6, u = (x + (j & 1) * 32) & 511, e = Math.min(u & 63, 63 - (u & 63), y & 63, 63 - (y & 63)); if (e < 2) set(.6, .92, -.9); else { const h = Math.abs(Math.sin((u >> 6) * 12.9 + j * 78.2) * 43758.5) % 1, v = .78 + h * .42 + G[i] * .34; set(v, .7, Math.min(1, (e - 1) / 7) * .6 + G[i] * .3); } });
  // palm trunk: rings of old leaf bases
  layer(9, 1.5, (x, y, i) => { const t = (y + F[i] * 40 + Math.abs((x & 63) - 32) * .7) / 51.2, k = t - Math.floor(t), v = .65 + k * .7 + G[i] * .3; set(v, .95, k + F[i] * .6, v * .98, v * .93); });
  // soil with pebbles and mulch
  layer(10, 1.5, (x, y, i) => set(.85 + F[i] * .5 + G[i] * .7 + M[i] * .2, .97, G[i] + F[i]));
  // decking boards 0.14 m
  layer(11, 1.2, (x, y, i) => { const k = (y / 36.57) | 0, u = y - k * 36.57; if (u < 2.5 || (x + k * 197) % 512 < 3) set(.3, .9, -1); else if (((x + 40) % 128 - 3) ** 2 + ((u - 10) % 18) ** 2 < 7 && u > 7 && u < 32) set(.45, .4, -.4); else { const grain = f128(x * .2 + k * 53, y * 4) - .5, v = .86 + grain * .4 + (tone[k % 16] - 1) + G[i] * .1; set(v, .55 + grain * .2, grain * .2, v * .96, v * .9); } });
  { const knot = []; for (let n = 0; n < 9; n++) knot.push([r() * S, r() * S]);
    layer(12, .9, (x, y, i) => { let w = 0, kd = 0; for (const [kx, ky] of knot) { let dy = y - ky; if (dy > 256) dy -= S; else if (dy < -256) dy += S; if (dy > 30 || dy < -30) continue; let dx = x - kx; if (dx > 256) dx -= S; else if (dx < -256) dx += S; const d = Math.sqrt(dx * dx * .1225 + dy * dy); if (d < 30) { w += (30 - d) * .22 * Math.sign(dy || 1); if (d < 7) kd = 1 - d / 7; } }
      const g1 = F[(((y + w) * .55 + S) & 511) * S + (x >> 6)] + G[(((y + w) * 1.3 + S) & 511) * S + (x >> 4)] * .4, g2 = G[(((y + w) * 2.7 + S) & 511) * S + (x >> 3)], v = 1 + g1 * .42 + g2 * .22 + M[i] * .18 + G[i] * .07 - kd * .45; set(v, .52 + g1 * .25 + M[i] * .2, g1 * .5 + g2 * .2, v * (.97 - kd * .08), v * (.92 - kd * .1)); }); }
  const mk = data => { const t = new THREE.DataArrayTexture(data, S, S, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
  const tA = mk(A), tB = mk(B); steps.push(() => { tA.needsUpdate = tB.needsUpdate = true; });
  return [tA, tB];
}

// ---------------------------------------------------------------- signs: invented names only
export const SHOPS = [['بُنّ كاراوان', 'KARAWAN COFFEE', '#2b2119', '#e8c98f'], ['سِدرة هوم', 'SEDRA HOME', '#e9e2d3', '#4a3b2a'], ['ڤيلا أوبتكس', 'VELA OPTICS', '#14304a', '#f1f4f6'], ['زهرة بيوتي', 'ZAHRA BEAUTY', '#3b1f2b', '#f3c9cf'],
  ['مكتبة دِيوانة', 'DIWANA BOOKS', '#1f3d33', '#efe6c8'], ['تمرة', 'TAMRA BAKERY', '#7a2e1d', '#ffe3b0'], ['مارڤو', 'MARVO ELECTRONICS', '#101418', '#7fd4ff'], ['دوم سبورت', 'DOUM SPORT', '#d8d5cc', '#c8441d'],
  ['قُطن ولوتس', 'LINEN & LOTUS', '#f2ece0', '#2f5d57'], ['نَوار', 'NAWAR FLOWERS', '#22301f', '#d7e8b0'], ['ليمونادة', 'LAYMOONA', '#f0c93a', '#1e4d2b'], ['مِيزان', 'MIZAN WATCHES', '#17171a', '#d9b36a']];
export const CELL = {}; // atlas cells [u0, v0, u1, v1]
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1280; const g = c.getContext('2d');
  const cell = (name, x, y, w, h) => { CELL[name] = [x / 2048, 1 - (y + h) / 1280, (x + w) / 2048, 1 - y / 1280]; };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (t, x, y, px, col, max, w = 700, sp = 0) => { g.font = `${w} ${px}px "Geeza Pro", "Baghdad", "Avenir Next", Helvetica, Arial`; g.letterSpacing = sp + 'px'; g.fillStyle = col; g.fillText(t, x, y, max); g.letterSpacing = '0px'; };
  const fascia = (i, ar, en, bg, fg) => { const x = (i % 4) * 512, y = ((i / 4) | 0) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128); text(ar, x + 256, y + 46, 58, fg, 470); text(en, x + 256, y + 100, 30, fg, 470, 500, 6); return [x, y]; };
  SHOPS.forEach((s, i) => { const [x, y] = fascia(i, ...s); cell('shop' + i, x, y, 512, 128); });
  const more = [['ريڤان هايتس', 'RIVAN HEIGHTS', '#d9d0bd', '#3a3127', 'compound'], ['لوڤارا مول', 'LOVARA MALL', '#cfc4ae', '#2e261d', 'mall'], ['قِمّة بيزنس بارك', 'QIMMA BUSINESS PARK', '#20262c', '#e6dcc4', 'qimma'], ['برج أفُق', 'OFOQ TOWER', '#e7e2d6', '#27424f', 'ofoq'],
    ['مِداد', 'MIDAD OFFICES', '#2a2320', '#d8b47a', 'midad'], ['كافيه سُكّر نبات', 'SOKKAR NABAT', '#efe4cf', '#8a3b22', 'cafe0'], ['ركن الياسمين', 'YASMINE CORNER', '#20342c', '#f0e7cf', 'cafe1'], ['جيلاتي تَلْج', 'TALG GELATO', '#1d3554', '#ffd9c2', 'cafe2'],
    ['دخول السكان', 'RESIDENTS  ▲', '#27323a', '#f4f1e8', 'inway'], ['الزوار', 'VISITORS  ▲', '#27323a', '#f4f1e8', 'visit'], ['قف للتفتيش', 'STOP · SECURITY', '#8e1f18', '#ffffff', 'stop'], ['إيلاف بلازا', 'ELAF PLAZA', '#3a2d22', '#f2dfb4', 'elaf']];
  more.forEach((m, i) => { const [x, y] = fascia(12 + i, m[0], m[1], m[2], m[3]); cell(m[4], x, y, 512, 128); });
  // screen frames
  const grad = (x, y, a, b) => { const l = g.createLinearGradient(x, y, x + 512, y + 256); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(x, y, 512, 256); };
  grad(0, 1024, '#0b2a5b', '#1a8fb0'); g.lineWidth = 6; g.strokeStyle = 'rgba(160,230,255,.28)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(400 + i * 9, 1156, 30 + i * 26, 0, 7); g.stroke(); } text('تخفيضات الشتا', 200, 1106, 62, '#fff', 380); text('حتى ٥٠٪', 190, 1191, 84, '#ffd84d', 360); text('LOVARA MALL', 180, 1251, 26, '#cfeaff', 300, 600, 5);
  grad(512, 1024, '#5a1630', '#e8742a'); text('كاراوان', 768, 1106, 100, '#fff3e0', 440); text('قهوتك الصبح', 768, 1191, 46, '#ffe0b8', 440); text('KARAWAN COFFEE', 768, 1251, 28, '#fff', 400, 600, 5);
  grad(1024, 1024, '#0f3d2e', '#9bc45a'); text('ريڤان هايتس', 1280, 1108, 76, '#fff', 470); text('اسكن وسط الخضرة', 1280, 1191, 46, '#eaffd0', 450); text('RIVAN HEIGHTS', 1280, 1251, 28, '#fff', 400, 600, 5);
  CELL.screen = [0, 0, .25, .2];
  for (let i = 0; i < 10; i++) { const x = 1536 + (i % 5) * 102, y = 1024 + ((i / 5) | 0) * 128; g.fillStyle = '#23272b'; g.fillRect(x, y, 102, 128); g.strokeStyle = '#c9a96a'; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, 90, 116); text(String([12, 14, 7, 9, 21, 23, 18, 16, 5, 30][i]), x + 51, y + 66, 56, '#f0dcae', 76); cell('num' + i, x, y, 102, 128); }
  // big lettering on its own wall colour
  g.fillStyle = '#c7b494'; g.fillRect(0, 768, 1024, 256); text('لوڤارا مول', 512, 850, 118, '#3b2a18', 960); text('LOVARA', 512, 968, 92, '#3b2a18', 900, 600, 30); cell('mallbig', 0, 768, 1024, 256);
  g.fillStyle = '#2d3033'; g.fillRect(1024, 768, 1024, 256); for (let d = 12; d >= -3; d -= 3) { const col = d > 3 ? '#14100b' : d > 0 ? '#7d6434' : d === 0 ? '#fff0c4' : '#e8c47c'; text('ريڤان هايتس', 1536 + d * .8, 854 + d, 120, col, 940); text('RIVAN HEIGHTS', 1536 + d * .6, 974 + d * .7, 66, col, 940, 500, 18); } cell('compbig', 1024, 768, 1024, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const GLSL = /* glsl */`
uniform mediump sampler2DArray tA; uniform mediump sampler2DArray tB; uniform sampler2D tSign; uniform float uTime, uTile[13]; uniform vec3 uSun, uHaze;
flat varying float vK; flat varying float vG; varying float vS; varying vec3 vW; varying vec3 vN; varying vec2 vU;
float ncRough, ncMetal; vec3 ncGlow, ncBump;
float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float ncRun(float x){ float i = floor(x), f = fract(x); return mix(h1(vec2(i, 7.)), h1(vec2(i + 1., 7.)), f * f * (3. - 2. * f)); }
vec3 ncSky(vec3 r){
  float y = max(r.y, 0.), s = max(dot(r, uSun), 0.);
  vec3 c = mix(uHaze, vec3(.60,.30,.22), smoothstep(0.,.22,y)); c = mix(c, vec3(.20,.22,.38), smoothstep(.12,.55,y)); c = mix(c, vec3(.08,.12,.27), smoothstep(.45,1.,y));
  c += vec3(1.,.52,.18) * (pow(s,5.)*.28 + pow(s,40.)*.8);
  c = mix(c, vec3(.9,.52,.32), smoothstep(.55,.85, h1(floor(vec2(r.x*3.+r.z*2., r.y*26.)))*.4 + .35 + .25*sin(r.x*9.+r.z*5.+r.y*31.)) * smoothstep(.06,.2,y) * (1.-y) * .5);
  float az = atan(r.z, r.x) * 13., a = floor(az), hh = .015 + .15 * h1(vec2(a, 3.)) * h1(vec2(a, 9.));
  if (r.y < hh) { vec3 b = mix(vec3(.10,.075,.07), vec3(.36,.24,.16), h1(vec2(a, 1.))); b *= .8 + .35 * step(.45, fract(r.y*95.)) * step(.3, fract(az*5.)); c = mix(b, uHaze, .3); }
  if (r.y < -.015) c = mix(uHaze * .5, vec3(.10,.085,.065), smoothstep(.015, .12, -r.y));
  return c;
}
// an opaque pane: a room traced behind it, the sky and street mirrored on it
// the nearest box or ellipsoid inside a shop window: lit from the front and above
void ncBox(vec3 p, vec3 d, vec3 c, vec3 h, vec3 colr, inout float t, inout vec3 out_){
  vec3 m = 1. / d, n = m * (p - c), k = abs(m) * h, a = -n - k, b = -n + k; float t0 = max(max(a.x, a.y), a.z), t1 = min(min(b.x, b.y), b.z);
  if (t0 > t1 || t0 < 0. || t0 >= t) return;
  vec3 nor = -sign(d) * step(a.yzx, a) * step(a.zxy, a); t = t0; out_ = colr * (.55 + .45 * max(dot(nor, vec3(.35, .75, -.56)), 0.));
}
void ncBlob(vec3 p, vec3 d, vec3 c, vec3 h, vec3 colr, inout float t, inout vec3 out_){
  vec3 o = (p - c) / h, v = d / h; float A = dot(v, v), B = dot(o, v), C = dot(o, o) - 1., D = B*B - A*C;
  if (D < 0.) return; float t0 = (-B - sqrt(D)) / A; if (t0 < 0. || t0 >= t) return;
  vec3 nor = normalize((o + v * t0) / h); t = t0; out_ = colr * (.35 + .65 * max(dot(nor, vec3(.35, .65, -.67)), 0.));
}
vec3 ncCloth(float s){ return .08 + .55 * vec3(h1(vec2(s, 1.)), h1(vec2(s, 2.)), h1(vec2(s, 3.))) * vec3(1., .85, .8); }
// what stands in a shop: dress forms, a clothes rail, or display tables with bags and boxes
void ncShop(vec3 p, vec3 d, vec3 S, vec2 cell, float id, float id2, inout float t, inout vec3 c){
  float sd = cell.x * 7. + cell.y * 13. + 3.;
  if (id < .5) {
    float x = S.x * (.22 + .12 * id2), z = .75 + .5 * id2;
    for (int i = 0; i < 2; i++) { float fi = float(i); vec3 o = vec3(x + fi * S.x * .34, 0., z + fi * .45), col = ncCloth(sd + fi);
      ncBox(p, d, o + vec3(0., .09, 0.), vec3(.26, .09, .26), vec3(.45,.40,.33), t, c);
      ncBox(p, d, o + vec3(0., .42, 0.), vec3(.018, .30, .018), vec3(.25), t, c);
      ncBlob(p, d, o + vec3(0., .93, 0.), vec3(.17, .34, .12), col * .8, t, c);
      ncBlob(p, d, o + vec3(0., 1.30, 0.), vec3(.155, .25, .10), col, t, c);
      ncBlob(p, d, o + vec3(0., 1.45, 0.), vec3(.205, .075, .085), col, t, c);
      ncBox(p, d, o + vec3(0., 1.57, 0.), vec3(.028, .06, .028), vec3(.62,.55,.46), t, c);
      ncBlob(p, d, o + vec3(0., 1.66, 0.), vec3(.045, .035, .045), vec3(.35,.22,.12), t, c); }
    ncBox(p, d, vec3(S.x * .78, 1.68, S.z * .55), vec3(.02, .015, .85), vec3(.55), t, c);
    for (int i = 0; i < 6; i++) { float fi = float(i), hl = .34 + .12 * h1(vec2(fi, sd)); vec3 o = vec3(S.x * .78, 1.55, S.z * .55 - .72 + fi * .29), col = ncCloth(sd + fi * 3.);
      ncBox(p, d, o + vec3(0., .07, 0.), vec3(.008, .06, .008), vec3(.6), t, c);
      ncBox(p, d, o - vec3(0., .05, 0.), vec3(.23, .035, .045), col, t, c);
      ncBox(p, d, o - vec3(0., .08 + hl, 0.), vec3(.17, hl, .04), col * .92, t, c); }
  } else {
    for (int i = 0; i < 2; i++) { float fi = float(i); vec3 o = vec3(S.x * (.27 + .46 * fi), 0., .8 + .7 * h1(vec2(fi, sd)));
      ncBox(p, d, o + vec3(0., .72, 0.), vec3(.55, .035, .32), vec3(.55,.40,.26), t, c);
      ncBox(p, d, o + vec3(0., .35, 0.), vec3(.42, .35, .22), vec3(.16,.12,.09), t, c);
      for (int j = 0; j < 3; j++) { float fj = float(j), hh = .09 + .1 * h1(vec2(fj + fi * 3., sd)); vec3 q = o + vec3(-.34 + .34 * fj, .755 + hh, .05 * fj - .05), col = ncCloth(sd + fj + fi * 5.);
        ncBox(p, d, q, vec3(.12, hh, .07), col, t, c); ncBox(p, d, q + vec3(0., hh + .045, 0.), vec3(.055, .012, .012), col * .5, t, c); } }
  }
}
vec3 ncGlass(float kind, vec3 tint){
  vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vec3(N.z, 0., -N.x));
  float shop = step(30.5, kind) * step(kind, 31.5), home = step(31.5, kind), office = 1. - shop - home;
  vec3 S = vec3(3. + 1.2*shop + .6*home, 3.3 + .9*shop - .1*home, 4. + .8*shop);
  vec2 cell = floor(vec2(vU.x / S.x, vU.y / S.y)); float id = h1(cell + floor(vW.xz * .07)), id2 = h1(cell * 1.7 + 5.);
  vec3 p = vec3(fract(vU.x / S.x) * S.x, mod(vU.y, S.y), 0.), d = vec3(dot(V, T), V.y, max(-dot(V, N), .02));
  d.x = abs(d.x) < 1e-3 ? 1e-3 : d.x; d.y = abs(d.y) < 1e-3 ? 1e-3 : d.y;
  float tx = ((d.x > 0. ? S.x : 0.) - p.x) / d.x, ty = ((d.y > 0. ? S.y : 0.) - p.y) / d.y, tz = S.z / d.z, t = min(min(tx, ty), tz);
  vec3 q = p + d * t;
  vec3 wall = mix(vec3(.55,.42,.29), vec3(.62,.58,.52), office); if (home > .5 && id2 > .6) wall = vec3(.30,.34,.33); if (shop > .5) wall = id2 < .34 ? vec3(.70,.58,.42) : id2 < .67 ? vec3(.27,.17,.11) : vec3(.20,.30,.30);
  vec3 c;
  if (t == tz) {
    c = wall * (.55 + .5 * q.y / S.y);
    if (shop > .5) c *= .8 + .5 * smoothstep(.35, .0, abs(fract(q.x / 1.4) - .5)) * smoothstep(1.2, 3.2, q.y);
    if (shop > .5) { c *= .72; }
    else if (home > .5) { vec2 m = vec2(q.x - S.x*.5 - (id2 - .5), q.y); if (abs(m.x) < .55 && abs(m.y - 1.75) < .36) c = abs(m.x) < .48 && abs(m.y - 1.75) < .29 ? vec3(.20,.28,.30) + .2*sin(m.x*7.+m.y*9.) : vec3(.09);
      if (q.y < .09) c *= .45; if (q.x < S.x * .2 && q.y < 2.2) c = vec3(.20,.12,.07) * (.7 + .5 * step(.08, fract(q.y / .44)) * (.4 + h1(floor(vec2(q.x * 11., q.y / .44)))));
      float ld = length(vec2(q.x - S.x * (id > .75 ? .84 : .3), (q.y - 1.55) * .8)); c += vec3(.75,.45,.18) * exp(-ld * ld * 2.2) * step(.3, id2); }
    else { if (q.y < 1.15 && fract(q.x / 1.5) > .12) c = vec3(.09,.085,.08); if (q.y > 1.15 && q.y < 1.55 && abs(fract(q.x / 1.5) - .5) < .2) c = vec3(.03,.035,.045); if (fract(q.x / 3.) > .93) c *= .6; }
  } else if (t == ty) {
    if (d.y > 0.) { c = vec3(.55,.51,.45); vec2 g = fract(vec2(q.x / 1.4, q.z / 1.3)) - .5; if (dot(g, g) < .012 + .015*shop) c = vec3(3.2,2.8,2.2); }
    else c = mix(vec3(.20,.13,.08), vec3(.36,.33,.29), shop) * (.8 + .2 * step(.5, fract(q.x * 1.6)));
  } else c = wall * .62;
  c *= .55 + .45 * clamp(1.15 - q.z / S.z * .6, 0., 1.);
  if (shop > .5) {
    // shelving stands .45 m off the back wall: boards, uprights and goods, with the wall seen between them
    float ts = (S.z - .45) / d.z; if (ts < t) { vec3 m = p + d * ts; float row = floor(m.y / .52), fy = fract(m.y / .52), it = floor(m.x * 3.1 + row * .37), fx_ = fract(m.x * 3.1 + row * .37);
      if (m.y > .2 && m.y < 2.75) { if (fy < .065 || fract(m.x / 1.4) < .025) c = vec3(.17,.12,.08) * (fy < .02 ? .6 : 1.);
        else if (h1(vec2(it, row) + cell) > .3 && fy < .25 + .55 * h1(vec2(row, it)) && abs(fx_ - .5) < .2 + .2 * h1(vec2(it, row) + 7.)) c = ncCloth(it * 3. + row * 11.) * (.65 + .6 * fy + .25 * (1. - abs(fx_ - .5) * 2.)); } }
    ncShop(p, d, S, cell, id, id2, t, c); q = p + d * t;
  } else {
    float tm = S.z * (.28 + .3 * id2) / d.z; if (tm < t) { vec3 m = p + d * tm; float x = m.x - S.x * (.25 + .5 * id);
      if (office > .5 && id2 > .45) { if (abs(x) < .26 && abs(m.y - 1.08) < .17) c = vec3(.03,.035,.05) + vec3(.10,.16,.22) * step(abs(x), .23) * step(abs(m.y - 1.08), .14); if (abs(x) < .7 && abs(m.y - .74) < .025) c = vec3(.16,.12,.09); }
      else if (home > .5) { vec3 sofa = id2 < .33 ? vec3(.36,.30,.24) : id2 < .66 ? vec3(.13,.19,.22) : vec3(.34,.13,.09);
        if (abs(x) < 1.0 && m.y > .12 && m.y < .5) c = sofa * (.7 + .6 * m.y) * (abs(x) > .86 ? 1.25 : 1.); if (abs(x) > .86 && abs(x) < 1.0 && m.y >= .5 && m.y < .66) c = sofa;
        vec2 cu = vec2(abs(fract((x + .86) / .57) - .5) * .57, m.y - .7); if (abs(x) < .855 && length(max(abs(cu) - vec2(.19,.13), 0.)) < .075) c = sofa * (.85 + .7 * cu.y + .25 * step(.6, h1(vec2(floor((x + .86) / .57), id))));
        float lx = m.x - S.x * (id > .75 ? .84 : .3); if (abs(lx) < .018 && m.y < 1.5) c = vec3(.04); if (abs(m.y - 1.6) < .17 && abs(lx) < .19 - (m.y - 1.6) * .45) c = vec3(2.3,1.6,.85) * (.85 + .2 * (1.6 - m.y)); } }
  }
  float lit = shop > .5 ? .66 + .42 * id : home > .5 ? (id > .5 ? .55 + .7 * (id - .5) : .09) : (id > .66 ? .62 : .10);
  c *= mix(vec3(1.18,.92,.64), vec3(.95,.98,1.0), office * step(.82, id2)) * lit;
  // blinds and curtains right behind the glass
  float fx = fract(vU.x / S.x), fy = mod(vU.y, S.y) / S.y;
  if (home > .5 && (fx < .06 + .16 * id2 || fx > .94 - .1 * id)) c = (id2 > .5 ? vec3(.56,.46,.34) : vec3(.62,.60,.55)) * (.68 + .22 * sin(vU.x * 44. + 2.5 * sin(vU.x * 9.)) + .1 * sin(vU.x * 97.)) * (lit * .7 + .12) * (.8 + .3 * fy);
  if (office > .5 && fy > 1. - .55 * h1(cell + 3.) * step(.35, id2)) c = vec3(.42,.40,.36) * (.85 + .15 * step(.3, fract(vU.y * 16.))) * (lit * .6 + .2);
  vec3 Nw = normalize(N + T * (h1(cell + 11.) - .5) * .045 + vec3(0., (h1(cell + 12.) - .5) * .045, 0.));
  Nw = normalize(Nw + T * sin(vU.x * 1.9 + vU.y * 1.1) * .006 + vec3(0., sin(vU.y * 2.3 - vU.x * .8) * .006, 0.));
  vec3 r = reflect(V, Nw); float base = office * .34 + shop * .06 + home * .13, F = base + (1. - base) * pow(1. - clamp(dot(-V, Nw), 0., 1.), 4.);
  vec3 refl = ncSky(r) * mix(vec3(1.), tint * 3.2 + .12, office * .75 + home * .35);
  return mix(c, refl * 1.08, F) + tint * .025;
}
vec3 ncWater(){
  vec3 V = normalize(vW - cameraPosition); vec2 p = vW.xz;
  vec2 g = vec2(cos(p.x*3.1 + p.y*1.3 + uTime*1.1) + .6*cos(p.x*7.3 - p.y*5.1 - uTime*1.7), cos(p.y*3.7 - p.x*.9 + uTime*.9) + .6*cos(p.y*6.1 + p.x*4.7 + uTime*1.5));
  vec3 N = normalize(vec3(g.x * .035, 1., g.y * .035)), r = reflect(V, N); r.y = abs(r.y);
  vec2 f = p + V.xz / max(-V.y, .12) * 1.1 + g * .045;
  float line = step(.04, fract(f.x / .3)) * step(.04, fract(f.y / .3)), ca = pow(abs(sin(f.x*2.3 + sin(f.y*2.9 + uTime)) * sin(f.y*2.1 + sin(f.x*3.3 - uTime*.8))), 6.);
  vec3 floorC = vec3(.015,.21,.27) * (.75 + .25 * line) + vec3(.10,.28,.27) * ca;
  float F = .025 + .6 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
  return mix(floorC, ncSky(r) * vec3(.55, .72, .85), F);
}
`;
const MAIN = /* glsl */`
  float k = vK, lamp = 0.; bool litW = k > 99.5; if (litW) { k -= 100.; lamp = vS / 255.; }
  int L = k < 12.5 ? int(k + .5) : 0;
  vec2 suv = vU / uTile[L];
  vec4 alb = texture(tA, vec3(suv, float(L))); vec3 nm = texture(tB, vec3(suv, float(L))).xyz * 2. - 1.;
  float big = texture(tA, vec3(vec2(vW.x + vW.z, vW.y * .6 + vW.z * .13) / 19., 0.)).g * 2. - 1.;
  vec3 N = normalize(vN);
  ncRough = alb.a; ncMetal = 0.; ncGlow = vec3(0.); ncBump = vec3(0.);
  vec3 base = diffuseColor.rgb;
  if (k < 29.5) {
    if (k > 19.5) { ncRough = k < 20.5 ? .36 : .46; ncMetal = k < 20.5 ? .7 : .55; }
    diffuseColor.rgb = base * alb.rgb * 2.;
    // dust, rain streaks and the darker foot of a wall
    diffuseColor.rgb *= 1. + big * .9;
    if (L == 1) diffuseColor.rgb *= 1. - .5 * clamp((1. - nm.z) * .5, 0., 1.) * smoothstep(.01, .09, big); // hairline cracks, in patches
    if (!litW && vS > .5) { float st = vS / 127., a = (vW.x + vW.z), run = ncRun(a * 13.) * .65 + ncRun(a * 41.) * .35, low = smoothstep(1. - st, 1., run * .7 + st * .5);
      diffuseColor.rgb *= 1. - vec3(.8, .95, 1.15) * st * (.07 + .26 * smoothstep(.45, .8, run)) * (.55 + .45 * low); }
    if (lamp > 0.) ncGlow = diffuseColor.rgb * vec3(1.7, 1.0, .46) * lamp * (.35 + lamp) * 1.5;
    if (abs(N.y) < .5) { float foot = 1. - smoothstep(.15, .9, vW.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.22,.165,.11) * (.6 + alb.g), foot * .28);
      if (L == 1 || L == 7) diffuseColor.rgb *= 1. - .10 * smoothstep(.62, .9, h1(vec2(floor((vW.x + vW.z) * 7.), 1.))) * fract(vW.y / 3.3); }
    else if (L == 3 || L == 8 || L == 7) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.27,.16), clamp(big * 2.2, 0., 1.) * .3);
    vec3 T = normalize(abs(N.y) > .95 ? vec3(1., 0., 0.) : vec3(N.z, 0., -N.x)), B = cross(N, T);
    ncBump = (T * nm.x + B * nm.y) * .75;
  } else if (k < 39.5) {
    ncGlow = ncGlass(k, base); diffuseColor.rgb = vec3(0.); ncRough = .09;
  } else if (k < 41.5) {
    vec2 uv = vU; if (k > 40.5) uv.x += .25 * mod(floor(uTime / 6. + floor(vW.z / 11.)), 3.);
    vec3 s = texture2D(tSign, uv).rgb;
    float px = 1.; if (k > 40.5) { vec2 m = fract(vW.zy * 22.); px = .82 + .3 * step(.18, m.x) * step(.18, m.y); }
    ncGlow = s * vG * px; diffuseColor.rgb = s * (k > 40.5 ? .08 : .8); ncRough = .45;
  } else if (k < 55.) {
    ncGlow = ncWater(); diffuseColor.rgb = vec3(0.); ncRough = .05;
  } else if (k < 60.5) {
    ncGlow = base * vG; diffuseColor.rgb = base * .25; ncRough = .4;
  } else { // the fountains' jets: broken white water
    float b = h1(floor(vec2(vW.x * 23. + vW.z * 17., (vW.y - uTime * 1.6) * 14.)));
    diffuseColor.rgb = base * (.6 + .5 * b); ncGlow = base * (.10 + .22 * b); ncRough = .2;
  }
`;

export function makeMaterial() {
  const steps = [], [tA, tB] = textures(steps), U = { tA: { value: tA }, tB: { value: tB }, tSign: { value: signAtlas() }, uTime: { value: 0 }, uTile: { value: TILE }, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uHaze: { value: new THREE.Color(LIGHT.fog) } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; flat varying float vK; flat varying float vG; varying float vS; varying vec3 vW; varying vec3 vN; varying vec2 vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK.x; vG = aK.y / 64.; vS = aK.y; vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; vN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ncRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ncMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(ncBump, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += ncGlow;');
  };
  m.customProgramCacheKey = () => 'newcairo';
  m.userData.U = U; m.userData.steps = steps; return m;
}
