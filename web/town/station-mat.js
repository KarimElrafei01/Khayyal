// Petrol station: one material for everything. Eight tileable layers in two array textures (colour as a multiplier
// around 0.5 = x1 with roughness in alpha; bump in the second), a painted sign atlas, a ground map (markings, oil,
// tyre marks) and a light map (pools of warm light + contact darkening) over the plot. Glass is opaque with a traced room.
import * as THREE from 'three';
import { LIGHT, NC } from './plan.js';

const S = 256, LAYERS = 8;
const TILE = [1.6, 4, 1.6, 1.2, 2.4, 2.5, 1.4, 0.8];
export const PX = NC.fuel.x0, PZ = NC.fuel.z0, PW = NC.fuel.x1 - NC.fuel.x0, PD = NC.fuel.z1 - NC.fuel.z0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function noise() { const g = {}; return n => { let t = g[n]; if (!t) { t = g[n] = new Float32Array(n * n); for (let i = 0; i < t.length; i++) t[i] = rnd(); }
  return (x, y) => { x *= n / S; y *= n / S; const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const i0 = ((i % n) + n) % n, j0 = (((j % n) + n) % n) * n, i1 = (i0 + 1) % n, j1 = (j0 + n) % (n * n), a = t[j0 + i0], b = t[j0 + i1], c = t[j1 + i0], d = t[j1 + i1];
    return a + (b - a) * fx + (c - a + (a - b + d - c) * fx) * fy; }; }; }

function layers() {
  const A = new Uint8Array(S * S * 4 * LAYERS), B = new Uint8Array(S * S * 4 * LAYERS), H = new Float32Array(S * S), N = noise();
  const f4 = N(4), f16 = N(16), f64 = N(64), f128 = N(128);
  const M = new Float32Array(S * S), F = new Float32Array(S * S), G = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { M[i] = f4(x, y) - .5; F[i] = f16(x, y) * .6 + f64(x, y) * .4 - .5; G[i] = f128(x, y) - .5; }
  const layer = (l, bump, fn) => {
    for (let y = 0, i = 0, o = l * S * S * 4; y < S; y++) for (let x = 0; x < S; x++, i++, o += 4) { const [v, rough, h, g = v, b = v] = fn(x, y, i); A[o] = v * 127.5; A[o + 1] = g * 127.5; A[o + 2] = b * 127.5; A[o + 3] = rough * 255; H[i] = h; }
    for (let y = 0, o = l * S * S * 4; y < S; y++) for (let x = 0; x < S; x++, o += 4) { const row = y * S, dx = (H[row + ((x + 1) & (S - 1))] - H[row + ((x + S - 1) & (S - 1))]) * bump, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * bump;
      B[o] = 127.5 - Math.max(-1, Math.min(1, dx)) * 127; B[o + 1] = 127.5 - Math.max(-1, Math.min(1, dy)) * 127; B[o + 2] = 255; B[o + 3] = 255; }
  };
  layer(0, .4, (x, y, i) => [1 + M[i] * .06 + G[i] * .04, .55 + F[i] * .2, G[i] * .15]);
  // forecourt concrete: broom grain, saw-cut joints every 2 m
  layer(1, .45, (x, y, i) => { const e = Math.min(x % 128, 127 - x % 128, y % 128, 127 - y % 128); return e < 1 ? [.55, .9, -1] : [1 + M[i] * .2 + F[i] * .16 + G[i] * .16, .78 + F[i] * .3, G[i] * .5 + F[i] * .3]; });
  // interlocking pavers 0.2 x 0.1 m
  layer(2, .7, (x, y, i) => { const j = y >> 4, u = (x + (j & 1) * 16) & 255, e = Math.min(u & 31, 31 - (u & 31), y & 15, 15 - (y & 15)), h = Math.abs(Math.sin((u >> 5) * 12.9 + j * 78.2) * 43758.5) % 1;
    return e < 1 ? [.55, .92, -.8] : [.84 + h * .3 + G[i] * .22, .75, Math.min(.35, e * .12) + G[i] * .15]; });
  // canopy ceiling: close parallel slats, 0.15 m pitch, dark gaps
  layer(3, 1.8, (x, y, i) => { const u = x % 32; return u > 21 ? [.18, .9, -1] : [1.15 + G[i] * .08 + F[i] * .06, .38 + F[i] * .1, Math.min(1, Math.min(u, 21 - u) / 4) * .6]; });
  // bronze wood-grain cladding boards with joints
  layer(4, .9, (x, y, i) => { const k = y >> 5, grain = f64(x * .25 + k * 37, y * 3) - .5, board = Math.abs(Math.sin(k * 91.7) * 437.5) % 1; return (y & 31) < 1 || (x + k * 97) % 256 < 1 ? [.45, .8, -1] : [.92 + grain * .45 + board * .14 + G[i] * .08, .36 + grain * .2, grain * .12, .9 + grain * .45 + board * .12, .9 + grain * .4 + board * .1]; });
  // rendered wall
  layer(5, 1.1, (x, y, i) => [1 + M[i] * .14 + F[i] * .08 + G[i] * .12, .9, G[i] * .7 + F[i] * .4]);
  // clipped leaves
  { const lv = new Float32Array(S * S).fill(.3), lh = new Float32Array(S * S);
    for (let n = 0; n < 1100; n++) { const cx = rnd() * S, cy = rnd() * S, a = rnd() * 6.3, L = 5 + rnd() * 6, t = .65 + rnd() * .8, ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(L);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const p = (dx * ca + dy * sa) / L, q = (-dx * sa + dy * ca) / (L * .45); if (p * p + q * q > 1) continue; const k = ((Math.floor(cy + dy) + S) % S) * S + ((Math.floor(cx + dx) + S) % S); lv[k] = t * (Math.abs(q) < .15 ? 1.2 : 1 - q * .12); lh[k] = 1 - (p * p + q * q) * .6; } }
    layer(6, 1.4, (x, y, i) => [lv[i], .7, lh[i], lv[i] * 1.06, lv[i] * .9]); }
  // fluted column cladding
  layer(7, 1.6, (x, y, i) => { const u = (x % 32) / 32, h = Math.sin(u * Math.PI); return [.75 + h * .35 + G[i] * .06, .35 + F[i] * .15, h * 1.6]; });
  const mk = d => { const t = new THREE.DataArrayTexture(d, S, S, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return [mk(A), mk(B)];
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toTex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------------------------------------------------------------- signs
export const CELL = {}; // filled by makeSigns()
export function makeSigns() {
  const c = canvas(2048, 1024), g = c.getContext('2d'), cell = (n, x, y, w, h) => { CELL[n] = [x / 2048, 1 - (y + h) / 1024, (x + w) / 2048, 1 - y / 1024]; };
  const text = (t, x, y, px, col, max, w = 700, font = '"Geeza Pro","Baghdad","Avenir Next",Helvetica,Arial', style = '') => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${style} ${w} ${px}px ${font}`; g.fillStyle = col; g.fillText(t, x, y, max); };
  const box = (n, x, y, w, h, bg) => { g.fillStyle = bg; g.fillRect(x, y, w, h); cell(n, x, y, w, h); };
  // the logo: heavy slanted capitals, FUEL white and UP orange, cut by a thin diagonal as on the real letters
  const logo = (x, y, w, h) => { g.save(); g.translate(x + w / 2, y + h / 2); g.transform(1, 0, -.22, 1, 0, 0); g.font = `900 ${h * .9}px "Arial Black","Avenir Next",Helvetica`; g.textBaseline = 'middle'; g.textAlign = 'left';
    const a = g.measureText('FUEL').width, gap = h * .09, b = g.measureText('UP').width, k = Math.min(1, w * .9 / (a + gap + b)); g.scale(k, 1); const x0 = -(a + gap + b) / 2;
    g.fillStyle = '#f4f2ee'; g.fillText('FUEL', x0, h * .03); g.fillStyle = '#ee4b1b'; g.fillText('UP', x0 + a + gap, h * .03); g.restore(); };
  box('logo', 0, 0, 1024, 256, '#17181a'); logo(0, 0, 1024, 256);
  box('logoW', 0, 256, 512, 128, '#e9e8e4'); g.save(); g.translate(256, 320); g.transform(1, 0, -.22, 1, 0, 0); text('FUEL', -52, 4, 78, '#2a2c30', 260, 900, '"Arial Black",Helvetica'); text('UP', 112, 4, 78, '#e8461c', 150, 900, '"Arial Black",Helvetica'); g.restore();
  // round logo disc of the totem
  box('disc', 512, 256, 256, 256, '#25272a'); g.strokeStyle = '#e8e8e6'; g.lineWidth = 9; g.beginPath(); g.arc(640, 384, 112, 0, 7); g.stroke(); logo(540, 340, 200, 90); g.fillStyle = '#e8461c'; g.fillRect(575, 440, 130, 10);
  // price board (figures are invented for the game)
  box('price', 1024, 0, 512, 768, '#101113'); logo(1044, 14, 472, 110);
  [['بنزين ٨٠', 'GASOLINE 80', '٢٠.٧٥', '20.75', '#2fae5a'], ['بنزين ٩٢', 'GASOLINE 92', '٢٢.٢٥', '22.25', '#e8461c'], ['بنزين ٩٥', 'GASOLINE 95', '٢٤.٠٠', '24.00', '#e0b21c'], ['سولار', 'DIESEL', '٢٠.٥٠', '20.50', '#8d9298']].forEach((r, i) => {
    const y = 140 + i * 156; g.fillStyle = r[4]; g.fillRect(1038, y, 12, 140); text(r[0], 1160, y + 40, 40, '#f2f2ee', 210); text(r[1], 1160, y + 86, 24, '#aab0b6', 210);
    g.fillStyle = '#050505'; g.fillRect(1278, y + 6, 244, 128); text(r[3], 1400, y + 52, 68, '#ffb347', 232, 700, 'Menlo,Courier,monospace'); text(r[2] + ' ج.م', 1400, y + 108, 34, '#ffd9a0', 232); });
  // wayfinding post
  box('way', 1536, 0, 256, 512, '#141518'); logo(1548, 10, 232, 70); [['CHARGE', 'شحن'], ['PARKING', 'انتظار'], ['MART', 'ماركت'], ['CAR WASH', 'غسيل'], ['ATM', 'صراف']].forEach((w, i) => { const y = 120 + i * 80; text(w[0], 1640, y, 30, '#f4b32a', 170); text(w[1], 1640, y + 34, 24, '#e8e8e6', 170); text('›', 1762, y + 10, 44, '#f4b32a', 30); });
  const fascia = (n, x, y, w, h, bg, fg, en, ar) => { box(n, x, y, w, h, bg); text(en, x + w / 2, y + h * .4, h * .4, fg, w * .9, 800); text(ar, x + w / 2, y + h * .76, h * .28, fg, w * .9, 500); };
  fascia('mart', 0, 384, 512, 128, '#2a2c30', '#ffffff', 'UP MART', 'ماركت');
  fascia('cafeA', 0, 512, 512, 128, '#2e1d14', '#f0cf94', 'SAHRA ROASTERS', 'محمصة صحرا');
  fascia('cafeB', 0, 640, 512, 128, '#123a33', '#e9f0d6', 'NAANAA BAR', 'نعناع بار');
  fascia('cafeC', 0, 768, 512, 128, '#efe6d2', '#8a2f14', 'DOUBLE SHOT', 'دبل شوت · DRIVE THRU');
  fascia('wash', 0, 896, 512, 128, '#e8461c', '#ffffff', 'CAR WASH', 'غسيل سيارات');
  fascia('drive', 512, 896, 512, 128, '#17181a', '#ffb347', 'DRIVE THRU  ›', 'اطلب من العربية');
  const menu = (n, x, y, title, bg, items) => { box(n, x, y, 256, 384, bg); text(title, x + 128, y + 36, 34, '#ffd9a0', 236); items.forEach((it, i) => { g.textAlign = 'left'; g.font = '500 24px "Geeza Pro",Arial'; g.fillStyle = '#f1ead8'; g.fillText(it[0], x + 16, y + 92 + i * 46, 160); g.textAlign = 'right'; g.fillText(it[1], x + 240, y + 92 + i * 46); }); };
  menu('menuA', 512, 512, 'قهوة · COFFEE', '#23160f', [['Espresso', '45'], ['Flat white', '75'], ['Spanish latte', '95'], ['قهوة تركي', '40'], ['Cold brew', '85'], ['V60', '90']]);
  menu('menuB', 768, 512, 'عصاير · FRESH', '#0f2c26', [['ليمون نعناع', '55'], ['مانجو', '70'], ['Iced mocha', '90'], ['Matcha', '110'], ['Waffle', '95'], ['Croissant', '65']]);
  menu('washmenu', 1792, 384, 'غسيل · WASH', '#3a160c', [['Express', '80'], ['Foam', '120'], ['Full + wax', '200'], ['Interior', '150'], ['موتور', '100'], ['Vacuum', '40']]);
  fascia('n92', 1024, 768, 256, 128, '#e8461c', '#ffffff', '92', 'بنزين'); fascia('n95', 1280, 768, 256, 128, '#e8461c', '#ffffff', '95', 'بنزين');
  fascia('nosmoke', 1024, 896, 256, 128, '#f2f0ea', '#b3201c', 'NO SMOKING', 'ممنوع التدخين'); fascia('air', 1280, 896, 256, 128, '#25272a', '#ffffff', 'AIR · WATER', 'هوا وميه');
  fascia('vac', 1536, 896, 512, 128, '#25272a', '#ffb347', 'VACUUM BAY', 'شفط وتنضيف'); fascia('height', 1536, 768, 512, 128, '#f4c21c', '#161616', 'MAX 2.6 m', 'أقصى ارتفاع');
  box('atm', 1792, 0, 256, 384, '#1c5a8c'); text('ATM', 1920, 60, 70, '#fff', 220, 900); g.fillStyle = '#bfe3f2'; g.fillRect(1830, 120, 180, 110); g.fillStyle = '#222'; for (let i = 0; i < 12; i++) g.fillRect(1860 + (i % 3) * 42, 250 + ((i / 3) | 0) * 30, 32, 20);
  return toTex(c);
}

// ---------------------------------------------------------------- the plot painted from above (metres: x east, z "down" the canvas reversed)
function plotCanvas(W, H) { const c = canvas(W, H), g = c.getContext('2d'); g.setTransform(W / PW, 0, 0, -H / PD, -PX * W / PW, H + PZ * H / PD); return [c, g]; }
export function groundMap(paint) { const [c, g] = plotCanvas(1024, 1792); paint(g, rnd); return toTex(c); }
export function lightMap(lights, shades) {
  const [c, g] = plotCanvas(512, 896); g.fillStyle = '#000'; g.fillRect(PX, PZ, PW, PD); g.globalCompositeOperation = 'lighter';
  for (const [x, z, r, col, a = 1] of lights) { const gr = g.createRadialGradient(x, z, 0, x, z, r); const [cr, cg, cb] = col; gr.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`); gr.addColorStop(.5, `rgba(${cr},${cg},${cb},${a * .45})`); gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`); g.fillStyle = gr; g.fillRect(x - r, z - r, r * 2, r * 2); }
  const [c2, s] = plotCanvas(512, 896); s.fillStyle = '#fff'; s.fillRect(PX, PZ, PW, PD);
  for (const [x, z, w, d, a = .55] of shades) { s.save(); s.filter = 'blur(4px)'; s.fillStyle = `rgba(0,0,0,${a})`; s.fillRect(x - w / 2, z - d / 2, w, d); s.restore(); }
  return [toTex(c), toTex(c2, false)];
}

const GLSL = /* glsl */`
uniform mediump sampler2DArray tA; uniform mediump sampler2DArray tB; uniform sampler2D tSign, tGround, tLight, tShade; uniform float uTime, uTile[8]; uniform vec3 uSun, uHaze;
flat varying float vK; flat varying float vG; varying vec3 vW; varying vec3 vN; varying vec2 vU;
float stRough, stMetal, stEnv; vec3 stGlow, stBump;
float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
vec3 stSky(vec3 r){
  float y = max(r.y, 0.), s = max(dot(r, uSun), 0.);
  vec3 c = mix(uHaze, vec3(.55,.32,.24), smoothstep(0.,.2,y)); c = mix(c, vec3(.18,.22,.38), smoothstep(.12,.55,y)); c += vec3(1.,.52,.18) * (pow(s,5.)*.25 + pow(s,40.)*.7);
  float a = floor(atan(r.z, r.x) * 13.); if (r.y < .015 + .12 * h1(vec2(a, 3.)) * h1(vec2(a, 9.))) c = mix(vec3(.09,.07,.055), uHaze, .25);
  if (r.y < -.015) c = vec3(.08,.07,.06);
  return c;
}
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1.)), f.x), f.y); }
// the car wash floor: water running off the tunnel (x 341..355, about 2 m past its exit), puddles, drips, foam, and what the water mirrors
void stWash(inout vec3 alb){
  vec2 q = vW.xz; float dx = max(339.6 - q.x, q.x - 356.7), dz = abs(q.y - 45.8) - 2.2, dist = length(max(vec2(dx, dz), 0.)) + min(max(dx, dz), 0.);
  if (dist > 3.2) return;
  float edge = vn(q * .9) + .5 * vn(q * 2.7) - .75, wet = 1. - smoothstep(-.12, .22, dist + edge * 1.5);
  float pud = wet * smoothstep(.0, .09, vn(q * .8 + 3.1) + .45 * vn(q * 2.2) - .7);
  float drip = (1. - wet) * smoothstep(.76, .8, vn(q * 6.5)) * (1. - smoothstep(.4, 2.6, dist));
  float w = max(wet, drip);
  alb *= mix(1., .34, w) * mix(1., .35, pud);
  stRough = mix(mix(stRough, .14, w), .015, pud);
  stEnv = mix(1., mix(.16, .55, pud), w);
  if (q.x > 341. && q.x < 355. && abs(q.y - 45.8) < 2.3) stEnv *= .5;
  vec2 rip = vec2(vn(q * 5. + uTime * .7) - .5, vn(q * 5. + 17. - uTime * .6) - .5);
  stBump = stBump * (1. - w) + vec3(rip.x, 0., rip.y) * w * mix(.05, .012, pud);
  vec3 V = normalize(vW - cameraPosition), R = reflect(V, normalize(vec3(rip.x * .03, 1., rip.y * .03)));
  float F = .12 + .88 * pow(1. - clamp(-V.y, 0., 1.), 3.), amp = F * (wet * .45 + pud);
  if (R.y > .03) {
    vec2 h = q + R.xz * (3.05 / R.y);                       // the lamp tubes along both walls
    float lx = abs(fract((h.x - 342.4) / 2.8 + .5) - .5) * 2.8, lz = min(abs(h.y - 43.67), abs(h.y - 47.98));
    stGlow += vec3(.62, .85, 1.) * 1.7 * amp * smoothstep(.75, .35, lx) * smoothstep(.26, .03, lz) * step(341.4, h.x) * step(h.x, 354.4);
    h = q + R.xz * (2.75 / R.y);                            // the three coloured foam pipes
    float inz = step(43.9, h.y) * step(h.y, 47.75);
    stGlow += amp * inz * (vec3(1., .08, .35) * smoothstep(.17, .03, abs(h.x - 342.1)) + vec3(.05, .5, 1.) * smoothstep(.17, .03, abs(h.x - 342.5)) + vec3(1., .75, .08) * smoothstep(.17, .03, abs(h.x - 342.9))) * 1.6;
  }
  for (int e = 0; e < 2; e++) {                           // the two portals stand in the water: red legs, orange head, white tube
    float ax = e == 0 ? 341. : 355., t = (ax - q.x) / (abs(R.x) < 1e-4 ? 1e-4 : R.x);
    if (t > 0. && t < 14.) {
      float y = R.y * t, a = abs(q.y + R.z * t - 45.8);
      float leg = smoothstep(.34, .24, abs(a - 2.45)) * step(y, 3.1), head = step(a, 2.75) * smoothstep(.08, 0., abs(y - 3.5) - .42);
      float tube = step(a, 2.6) * smoothstep(.12, .02, abs(y - 3.0));
      stGlow += (vec3(.55, .05, .03) * leg + vec3(1., .2, .05) * head + vec3(.9, .95, 1.) * 1.6 * tube) * amp * .9;
    }
  }
  float froth = vn(q * 2.4 + 9.) * .65 + vn(q * 8.) * .35;
  float zone = max(1. - smoothstep(.7, 2.3, abs(q.x - 342.8)), .8 * (1. - smoothstep(.5, 1.8, abs(q.x - 355.6))));
  float fm = smoothstep(.66, .73, froth) * zone * wet;
  alb = mix(alb, vec3(.72, .75, .8) * (.75 + .4 * vn(q * 34.)), fm);
  stRough = mix(stRough, .65, fm); stEnv = mix(stEnv, .7, fm);
}
// an opaque pane with a room traced behind it: 31 = shop (shelves and fridges), 30 = cafe (counter and lamps), 32 = dark glass
vec3 stGlass(float kind, vec3 tint){
  vec3 V = normalize(vW - cameraPosition), N = normalize(vN), T = normalize(vec3(N.z, 0., -N.x));
  float F = .07 + .93 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.);
  vec3 refl = stSky(reflect(V, N));
  if (kind > 31.5) return mix(tint * .06, refl, F + .12);
  float shop = step(30.5, kind);
  vec3 S = vec3(4.2, 3.6, shop > .5 ? 4.5 : 3.5);
  float idx = floor(vU.x / S.x), id = h1(vec2(idx, floor(vW.z / 9.)));
  vec3 p = vec3(fract(vU.x / S.x) * S.x, clamp(vW.y - .15, 0., S.y - .01), 0.), d = vec3(dot(V, T), V.y, max(-dot(V, N), .02));
  d.x = abs(d.x) < 1e-3 ? 1e-3 : d.x; d.y = abs(d.y) < 1e-3 ? 1e-3 : d.y;
  float tx = ((d.x > 0. ? S.x : 0.) - p.x) / d.x, ty = ((d.y > 0. ? S.y : 0.) - p.y) / d.y, tz = S.z / d.z, t = min(min(tx, ty), tz);
  vec3 q = p + d * t, c;
  vec3 wall = shop > .5 ? vec3(.58,.54,.47) : vec3(.34,.19,.11);
  if (t == tz) {
    c = wall * (.7 + .3 * q.y / S.y);
    if (shop > .5) {
      if (id > .45) { // glass-door fridges: lit shelves of bottles
        float door = fract(q.x / .84), row = floor((q.y - .25) / .42), fy = fract((q.y - .25) / .42), it = floor(q.x * 9.);
        if (q.y > .2 && q.y < 2.35) { c = vec3(.72,.82,.92); if (fy < .08) c = vec3(.45); else if (fy < .72 && abs(fract(q.x * 9.) - .5) < .34 && h1(vec2(it, row) + idx) > .12) c = mix(vec3(.16,.14,.12), vec3(h1(vec2(it, row)), h1(vec2(row, it + 3.)), h1(vec2(it + 7., row))), .55);
          if (door < .05 || door > .95) c = vec3(.05); else if (door > .86 && door < .9 && q.y > 1. && q.y < 1.5) c = vec3(.7); }
      } else { float row = floor(q.y / .42), it = floor(q.x * 5. + row * .37), fy = fract(q.y / .42);
        if (q.y > .15 && q.y < 2.15) { c = vec3(.16,.15,.14); if (fy < .1) c = vec3(.7,.68,.62); else if (fy < .5 + .35 * h1(vec2(it, row)) && abs(fract(q.x * 5. + row * .37) - .5) < .44) c = mix(vec3(.34,.22,.14), vec3(h1(vec2(it, row) + 2.), h1(vec2(it, row) + 4.) * .8, h1(vec2(it, row) + 6.) * .7), .6); } }
      if (q.y > 2.55 && q.y < 3.05) c = vec3(.9,.28,.08);
    } else {
      if (q.y < 1.1) c = vec3(.20,.11,.06) * (.75 + .25 * step(.12, fract(q.x * 7.)));
      if (q.y > 1.1 && q.y < 1.18) c = vec3(.75,.68,.55);
      if (q.y > 1.65 && q.y < 2.65 && abs(q.x - S.x * .5) < 1.5) { vec2 m = fract(vec2((q.x - S.x * .5 + 1.5), (q.y - 1.65) * 2.)); c = vec3(.05,.04,.035); if (m.x > .1 && m.x < .9 && fract(m.y * 4.) < .25 && m.x < .4 + .5 * h1(floor(vec2(q.x, q.y * 8.)))) c = vec3(1.1,.95,.7); }
      if (q.y > 1.18 && q.y < 1.55 && abs(fract(q.x / .55) - .5) < .2 && h1(vec2(floor(q.x / .55), idx)) > .35) c = vec3(.55,.56,.58);
    }
  } else if (t == ty) {
    if (d.y > 0.) { c = vec3(.45,.42,.38); vec2 g = fract(vec2(q.x / 1.4, q.z / 1.3)) - .5; if (shop > .5 ? abs(g.x) < .09 : dot(g, g) < .012) c = vec3(3.4,3.1,2.6); }
    else c = (shop > .5 ? vec3(.42,.40,.37) : vec3(.22,.13,.07)) * (.85 + .15 * step(.5, fract(q.x * 1.6)) );
  } else { c = wall * .6; if (shop > .5) { float row = floor(q.y / .42), it = floor(q.z * 5.); if (q.y > .15 && q.y < 2.15 && q.z > .5) c = fract(q.y / .42) < .1 ? vec3(.55) : fract(q.y / .42) < .6 ? mix(vec3(.3,.2,.13), vec3(h1(vec2(it, row)), h1(vec2(row, it)), h1(vec2(it + 3., row))), .5) * .8 : vec3(.12); } }
  // a gondola (shop) or hanging lamps (cafe) part of the way back
  float tm = S.z * .48 / d.z; if (tm < t) { vec3 m = p + d * tm;
    if (shop > .5) { if (m.y < 1.35 && abs(m.x - S.x * .5) < 1.25) { float row = floor(m.y / .34), it = floor(m.x * 6.); c = fract(m.y / .34) < .12 ? vec3(.5) : mix(vec3(.3,.2,.13), vec3(h1(vec2(it, row) + 1.), h1(vec2(it, row) + 3.), h1(vec2(it, row) + 5.) * .7), .55); } }
    else { vec2 l = vec2(fract(m.x / 1.05) - .5, m.y - 2.2); l.x *= 1.05; if (abs(l.y) < .11 && abs(l.x) < .13 - (l.y) * .5) c = vec3(3.2,1.9,.8); else if (abs(l.x) < .008 && m.y > 2.3) c = vec3(.02); } }
  c *= .6 + .4 * clamp(1.15 - q.z / S.z * .55, 0., 1.);
  c *= shop > .5 ? vec3(.92,.86,.76) : vec3(1.2,.95,.68);
  float fx = fract(vU.x / 1.4); if (fx < .03 || fx > .97 || abs(vW.y - 2.75) < .03) return vec3(.015);
  return mix(c * .95, refl, F);
}
`;
const MAIN = /* glsl */`
  float k = vK; int L = k < 7.5 ? int(k + .5) : 0;
  vec3 N = normalize(vN);
  vec2 suv = vU / uTile[L];
  vec4 alb = texture(tA, vec3(suv, float(L))); vec3 nm = texture(tB, vec3(suv, float(L))).xyz * 2. - 1.;
  float big = texture(tA, vec3(vec2(vW.x + vW.z * .7, vW.y * .6 + vW.z) / 11., 0.)).g * 2. - 1.;
  stRough = alb.a; stMetal = 0.; stEnv = 1.; stGlow = vec3(0.); stBump = vec3(0.);
  vec3 base = diffuseColor.rgb;
  vec2 puv = vec2((vW.x - ${PX.toFixed(1)}) / ${PW.toFixed(1)}, (vW.z - ${PZ.toFixed(1)}) / ${PD.toFixed(1)});
  bool floorK = k > .5 && k < 2.5;
  if (k < 29.5) {
    if (k > 19.5) { stRough = k < 20.5 ? .34 : .75; stMetal = k < 20.5 ? .75 : 0.; }
    diffuseColor.rgb = base * alb.rgb * 2.;
    diffuseColor.rgb *= 1. + big * .55;
    if (k > 8.5 && k < 9.5) { stRough = .2 + max(big, 0.) * .25; diffuseColor.rgb = base * (1. + big * .2); }
    if (abs(N.y) < .5 && vW.y < 1.) { float foot = 1. - smoothstep(.2, .85, vW.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.12,.09) * (.5 + alb.g), foot * .3); }
    if (floorK && N.y > .5) {
      vec4 gm = texture2D(tGround, puv);
      float grime = smoothstep(.0, .35, texture(tA, vec3(vW.xz / 23., 5.)).r - .96);
      diffuseColor.rgb *= 1. - grime * .18;
      diffuseColor.rgb = mix(diffuseColor.rgb, gm.rgb * (.8 + .4 * alb.g), gm.a);
      stRough = mix(stRough, .35, gm.a * step(dot(gm.rgb, vec3(.33)), .08));
    }
    vec3 T = normalize(abs(N.y) > .95 ? vec3(1., 0., 0.) : vec3(N.z, 0., -N.x)), B = cross(N, T);
    stBump = (T * nm.x + B * nm.y) * (k > 8.5 && k < 9.5 ? .1 : .7);
    
  } else if (k < 39.5) {
    stGlow = stGlass(k, base); diffuseColor.rgb = vec3(0.); stRough = .1;
  } else if (k < 49.5) {
    vec3 s = texture2D(tSign, vU).rgb; stGlow = s * vG; diffuseColor.rgb = s * .7; stRough = .35;
  } else {
    float pulse = k > 60.5 ? .85 + .15 * sin(uTime * 3. + vW.x * 2. + vW.z) : 1.;
    stGlow = base * vG * pulse; diffuseColor.rgb = base * .2; stRough = .4;
  }
  // pools of light and contact darkening painted over the plot
  if (k < 29.5 && puv.x > 0. && puv.x < 1. && puv.y > 0. && puv.y < 1.) {
    float low = 1. - smoothstep(1.4, 4.6, vW.y);
    vec3 lit = texture2D(tLight, puv).rgb;
    stGlow += diffuseColor.rgb * lit * (floorK ? 1.5 : 1.1) * low + diffuseColor.rgb * vG;
    if (vW.y < .9) diffuseColor.rgb *= mix(texture2D(tShade, puv).r, 1., smoothstep(.2, .9, vW.y));
  } else if (k < 29.5) stGlow += diffuseColor.rgb * vG;
`;

export function makeMaterial(maps, signTex) {
  const [tA, tB] = layers();
  const U = { tA: { value: tA }, tB: { value: tB }, tSign: { value: signTex }, tGround: { value: maps.ground }, tLight: { value: maps.light }, tShade: { value: maps.shade }, uTime: { value: 0 }, uTile: { value: TILE },
    uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() }, uHaze: { value: new THREE.Color(LIGHT.fog) } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aK; flat varying float vK; flat varying float vG; varying vec3 vW; varying vec3 vN; varying vec2 vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK.x; vG = aK.y / 64.; vU = uv; vec4 stp = vec4(transformed, 1.); vec3 stn = objectNormal;\n#ifdef USE_INSTANCING\n stp = instanceMatrix * stp; stn = mat3(instanceMatrix) * stn;\n#endif\n vW = (modelMatrix * stp).xyz; vN = normalize(mat3(modelMatrix) * stn);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = stRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = stMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * stBump);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= stEnv;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += stGlow;');
  };
  m.customProgramCacheKey = () => 'station';
  m.userData.U = U;
  return m;
}
