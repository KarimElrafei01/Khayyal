// Procedural canvas textures for the buildings module: sign atlas, ashlar stone, corrugated shutters, wood, awnings, stains.
import * as THREE from 'three';

const FONT = '"Geeza Pro","Baghdad","Al Nile","Damascus",Arial';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mk = (c, srgb = true, repeat = true) => {
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
};
export const rngOf = seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// periodic value noise on an N x N lattice
function noiseField(N, size, rnd) {
  const g = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = rnd();
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => { // x,y in [0,1) tile
    const fx = x * N, fy = y * N, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    const a = g[(iy % N) * N + ix % N], b = g[(iy % N) * N + (ix + 1) % N], c = g[((iy + 1) % N) * N + ix % N], d = g[((iy + 1) % N) * N + (ix + 1) % N];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}
// height field (Float32 w*h, 0..1) -> tangent-space normal map canvas
function normalFrom(h, w, ht, strength) {
  const c = canvas(w, ht), x = c.getContext('2d'), im = x.createImageData(w, ht), d = im.data;
  for (let j = 0; j < ht; j++) for (let i = 0; i < w; i++) {
    const L = h[j * w + (i + w - 1) % w], R = h[j * w + (i + 1) % w], U = h[((j + ht - 1) % ht) * w + i], D = h[((j + 1) % ht) * w + i];
    let nx = (L - R) * strength, ny = (D - U) * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const k = (j * w + i) * 4; d[k] = (nx * .5 + .5) * 255; d[k + 1] = (ny * .5 + .5) * 255; d[k + 2] = (nz * .5 + .5) * 255; d[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}

// ---- ashlar limestone: 8 courses of 0.4 m over 3.2 m. Returns {map, normal, rough}
export function ashlar() {
  const W = 1024, rnd = rngOf(77), n1 = noiseField(32, W, rnd), n2 = noiseField(8, W, rnd), n3 = noiseField(128, W, rnd);
  const col = new Uint8ClampedArray(W * W * 4), hh = new Float32Array(W * W), rr = new Float32Array(W * W);
  const rows = 8, rh = W / rows; const edges = [], offs = [];
  for (let r = 0; r < rows; r++) { const n = 3 + Math.floor(rnd() * 2), w = []; let sum = 0; for (let k = 0; k < n; k++) { w.push(.7 + rnd() * .7); sum += w[k]; } const e = [0]; let a = 0; for (let k = 0; k < n; k++) { a += w[k] / sum * W; e.push(a); } e[n] = W; edges.push(e); offs.push(rnd() * W); }
  const tone = edges.map(e => e.map(() => .82 + rnd() * .2));
  for (let y = 0; y < W; y++) {
    const r = Math.floor(y / rh), e = edges[r], yin = y - r * rh;
    for (let x = 0; x < W; x++) {
      const xx = ((x - offs[r]) % W + W) % W; let b = 0; for (let k = 0; k < e.length - 1; k++) if (xx >= e[k] && xx < e[k + 1]) { b = k; break; }
      const dx = Math.min(xx - e[b], e[b + 1] - xx), dy = Math.min(yin, rh - yin), d = Math.min(dx, dy);
      const mort = d < 3.5 ? 1 : d < 7 ? (7 - d) / 3.5 : 0; // mortar groove 0..1
      const u = x / W, v = y / W, nz = n1(u, v) * .5 + n2(u, v) * .35 + n3(u, v) * .15;
      const t = tone[r][b] * (.88 + nz * .26), grit = n3(u * 3 % 1, v * 3 % 1) - .5;
      let c = t + grit * .07; c = c * (1 - mort * .45) + mort * .0;
      const k = (y * W + x) * 4; col[k] = c * 255 * .98; col[k + 1] = c * 255 * .96; col[k + 2] = c * 255 * .9; col[k + 3] = 255;
      hh[y * W + x] = (1 - mort * .85) * (.9 + grit * .12) + nz * .1; rr[y * W + x] = .78 + mort * .2 + grit * .1;
    }
  }
  const mc = canvas(W, W), im = new ImageData(col, W, W); mc.getContext('2d').putImageData(im, 0, 0);
  const rc = canvas(W, W), ri = rc.getContext('2d').createImageData(W, W); for (let i = 0; i < W * W; i++) { ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = Math.min(255, rr[i] * 255); ri.data[i * 4 + 3] = 255; } rc.getContext('2d').putImageData(ri, 0, 0);
  return { map: mk(mc), normal: mk(normalFrom(hh, W, W, 3.2), false), rough: mk(rc, false) };
}

// ---- roll-down shutter: 0.56 m tile, 8 slats, horizontal ribs
export function shutterTex() {
  const W = 256, rnd = rngOf(5), n1 = noiseField(16, W, rnd), n2 = noiseField(64, W, rnd);
  const col = new Uint8ClampedArray(W * W * 4), hh = new Float32Array(W * W); const sl = W / 8;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const f = (y % sl) / sl, prof = Math.sin(f * Math.PI), joint = f < .1 || f > .93 ? 1 : 0; // slat profile + joint line
    const u = x / W, v = y / W, nz = n1(u, v) * .6 + n2(u, v) * .4, scratch = n2(u * 8 % 1, v * .3);
    const b = .78 * (.85 + nz * .3) * (1 - joint * .35) * (.8 + prof * .25) * (.95 + (scratch - .5) * .12);
    const k = (y * W + x) * 4; col[k] = col[k + 1] = col[k + 2] = b * 255; col[k + 3] = 255; hh[y * W + x] = prof * .8 - joint * .5 + nz * .06;
  }
  const c = canvas(W, W); c.getContext('2d').putImageData(new ImageData(col, W, W), 0, 0);
  return { map: mk(c), normal: mk(normalFrom(hh, W, W, 4.5), false) };
}

// ---- wood grain (vertical) with planks every 0.25 of tile
export function woodTex() {
  const W = 256, rnd = rngOf(9), n1 = noiseField(6, W, rnd), n2 = noiseField(64, W, rnd);
  const col = new Uint8ClampedArray(W * W * 4), hh = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / W, g = n2(u, (v * .1) % 1) * .6 + n1(u * 1, v * .5 % 1) * .4, plank = x % 64 < 2 ? 1 : 0;
    const b = (.55 + g * .5) * (1 - plank * .5) * (.9 + n2(u * 3 % 1, v * .04) * .2); const k = (y * W + x) * 4;
    col[k] = b * 255; col[k + 1] = b * 255; col[k + 2] = b * 255; col[k + 3] = 255; hh[y * W + x] = g * .5 - plank * .6;
  }
  const c = canvas(W, W); c.getContext('2d').putImageData(new ImageData(col, W, W), 0, 0);
  return { map: mk(c), normal: mk(normalFrom(hh, W, W, 2.2), false) };
}

// ---- louvred shutter leaf (low detail): horizontal slats, 1 tile = 1 leaf height unit of 12 slats
export function louvreTex() {
  const W = 128, H = 256, c = canvas(W, H), x = c.getContext('2d'); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, W, H);
  const n = 22, hs = H / n;
  for (let i = 0; i < n; i++) { const y = i * hs; const g = x.createLinearGradient(0, y, 0, y + hs); g.addColorStop(0, '#d8d8d8'); g.addColorStop(.35, '#b8b8b8'); g.addColorStop(.8, '#6c6c6c'); g.addColorStop(1, '#2e2e2e'); x.fillStyle = g; x.fillRect(0, y, W, hs); }
  const hh = new Float32Array(W * H); for (let j = 0; j < H; j++) { const f = (j % hs) / hs; for (let i = 0; i < W; i++) hh[j * W + i] = f < .85 ? f * .9 : (1 - f) * 6; }
  const t = mk(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; const nt = mk(normalFrom(hh, W, H, 4), false); nt.wrapS = nt.wrapT = THREE.ClampToEdgeWrapping; return { map: t, normal: nt };
}

// ---- awning stripes: rows of palettes; u repeats across the width
export const AWN_PAL = [['#c43a2a', '#efe6d2'], ['#2b6e46', '#efe6d2'], ['#1f4f86', '#e9e2cf'], ['#d68a1c', '#6a3a1c'], ['#a1253b', '#f2c94c'], ['#3b3b3b', '#e8d8b0']];
export function awningTex() {
  const W = 128, RH = 32, c = canvas(W, RH * AWN_PAL.length), x = c.getContext('2d');
  AWN_PAL.forEach((p, i) => { for (let s = 0; s < 8; s++) { x.fillStyle = p[s % 2]; x.fillRect(s * 16, i * RH, 16, RH); } });
  const im = x.getImageData(0, 0, W, c.height), rnd = rngOf(3); for (let i = 0; i < im.data.length; i += 4) { const n = .93 + rnd() * .1; im.data[i] *= n; im.data[i + 1] *= n; im.data[i + 2] *= n; } x.putImageData(im, 0, 0);
  const t = mk(c); t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}

// ---- drip / water stain streak (alpha)
export function streakTex() {
  const W = 64, H = 256, c = canvas(W, H), x = c.getContext('2d'), rnd = rngOf(21);
  const im = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i / W - .5) * 2, v = j / H; let a = Math.max(0, 1 - Math.abs(u) * (1.2 + v * 1.8)); a = Math.pow(a, 1.4) * Math.pow(1 - v, .9);
    const streak = .65 + .35 * Math.sin(i * 1.9 + Math.sin(j * .07) * 4) * Math.sin(i * .7); a *= Math.max(0, streak) * (.8 + rnd() * .2);
    const k = (j * W + i) * 4; im.data[k] = 25; im.data[k + 1] = 22; im.data[k + 2] = 18; im.data[k + 3] = a * 255;
  } x.putImageData(im, 0, 0); return mk(c, true, false);
}

// ---- soot / occlusion band: dark at the top, fading downward, soft sides
export function sootTex() {
  const W = 64, H = 128, c = canvas(W, H), x = c.getContext('2d'), rnd = rngOf(33), im = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = Math.abs(i / W - .5) * 2, v = j / H; let a = Math.pow(1 - v, 1.5) * (1 - Math.pow(u, 2.2)); a *= .75 + .25 * Math.sin(i * 1.3 + j * .05) * Math.sin(i * .37) + (rnd() - .5) * .12;
    const k = (j * W + i) * 4; im.data[k] = 22; im.data[k + 1] = 19; im.data[k + 2] = 16; im.data[k + 3] = Math.max(0, a) * 255;
  } x.putImageData(im, 0, 0); return mk(c, true, false);
}

// ---- glow wall for lit shop interiors (radial warm falloff + faint shelf lines)
export function glowTex() {
  const W = 128, c = canvas(W, W), x = c.getContext('2d'); const g = x.createRadialGradient(W / 2, W * .45, 4, W / 2, W / 2, W * .75);
  g.addColorStop(0, '#fff'); g.addColorStop(.6, '#d8d0c4'); g.addColorStop(1, '#8a8174'); x.fillStyle = g; x.fillRect(0, 0, W, W);
  x.fillStyle = 'rgba(0,0,0,.18)'; for (const y of [.28, .5, .72]) x.fillRect(0, y * W, W, 2);
  return mk(c);
}

// ---- generic soft round blob for fake contact shadow / stain
export function blobTex() {
  const W = 64, c = canvas(W, W), x = c.getContext('2d'); const g = x.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
  g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, W); return mk(c, true, false);
}

// ---- the sign atlas: 32 invented shops, 2 columns x 16 rows, each cell 1024 x 256 (4:1)
export const SHOPS = [
  { ar: 'صيدلية النور', sub: 'للأدوية والمستلزمات الطبية', type: 'pharmacy', bg: '#f4f1ea', fg: '#16794a', ac: '#16794a' },
  { ar: 'عصائر الفرحة', sub: 'فريش طازج كل يوم', type: 'juice', bg: '#e8731a', fg: '#fff6dc', ac: '#fff6dc' },
  { ar: 'مخبز السلام', sub: 'عيش وحلويات', type: 'bakery', bg: '#f1e4c4', fg: '#7a2f12', ac: '#b25a22' },
  { ar: 'كشري الهناء', sub: 'الأصلي منذ ١٩٧٥', type: 'koshary', bg: '#b3202c', fg: '#fdf3d0', ac: '#f2c94c' },
  { ar: 'أحذية الأمل', sub: 'جلد طبيعي', type: 'shoes', bg: '#1d3b6e', fg: '#ffe9a8', ac: '#ffe9a8' },
  { ar: 'أقمشة النيل', sub: 'ستائر - مفروشات - قماش', type: 'fabric', bg: '#6b2a62', fg: '#ffe4f6', ac: '#f0c75e' },
  { ar: 'موبايلات النجمة', sub: 'صيانة - اكسسوارات', type: 'phone', bg: '#101820', fg: '#47e0ff', ac: '#47e0ff' },
  { ar: 'صالون الأناقة', sub: 'حلاقة رجالي', type: 'barber', bg: '#23201f', fg: '#f4dca0', ac: '#c8302c' },
  { ar: 'مكتبة المعرفة', sub: 'كتب - أدوات مدرسية', type: 'books', bg: '#f0e3c0', fg: '#1d3f2c', ac: '#8a2a1e' },
  { ar: 'عطارة الواحة', sub: 'بهارات - أعشاب - عسل', type: 'spices', bg: '#6b3a14', fg: '#ffe2a0', ac: '#f2a229' },
  { ar: 'ملابس الربيع', sub: 'رجالي - حريمي - أطفال', type: 'clothes', bg: '#2a8f87', fg: '#ffffff', ac: '#ffe066' },
  { ar: 'مغسلة الصفاء', sub: 'غسيل وكي', type: 'laundry', bg: '#e8f0f4', fg: '#14507a', ac: '#14507a' },
  { ar: 'فول وطعمية الصباح', sub: 'سندوتشات ساخنة', type: 'ful', bg: '#c9d93a', fg: '#2a2a0c', ac: '#a82a20' },
  { ar: 'مجوهرات اللؤلؤة', sub: 'ذهب - فضة', type: 'jewel', bg: '#14100c', fg: '#f3cb55', ac: '#f3cb55' },
  { ar: 'أدوات منزلية البركة', sub: 'كل ما يحتاجه بيتك', type: 'house', bg: '#cf4a22', fg: '#fff0d6', ac: '#fff0d6' },
  { ar: 'قهوة الأصدقاء', sub: 'شاي - قهوة - شيشة', type: 'cafe', bg: '#3b2a1c', fg: '#f6d9a0', ac: '#d9953a' },
  { ar: 'جزارة الأمانة', sub: 'لحوم بلدي', type: 'butcher', bg: '#8c1a22', fg: '#ffffff', ac: '#ffffff' },
  { ar: 'خضار وفاكهة الخير', sub: 'طازج يوميا', type: 'grocer', bg: '#2f7a2c', fg: '#fff9d0', ac: '#ffd23a' },
  { ar: 'سوبر ماركت السعادة', sub: 'أسعار مناسبة', type: 'market', bg: '#d8262b', fg: '#ffffff', ac: '#ffe34a' },
  { ar: 'مركز الفن للتصوير', sub: 'تصوير - طباعة - تجليد', type: 'print', bg: '#2a5a8a', fg: '#ffffff', ac: '#ffcf44' },
  { ar: 'أدوات كهربائية الضياء', sub: 'إضاءة - مراوح - أجهزة', type: 'elec', bg: '#f2c21a', fg: '#1c1c1c', ac: '#1c1c1c' },
  { ar: 'معرض الراحة للأثاث', sub: 'غرف نوم - صالونات', type: 'furniture', bg: '#4a2f22', fg: '#f4e0bc', ac: '#c99a4a' },
  { ar: 'سفريات الأفق', sub: 'حج وعمرة - طيران', type: 'travel', bg: '#0f6f9a', fg: '#fff', ac: '#ffd23a' },
  { ar: 'عيادة الابتسامة', sub: 'لطب الأسنان', type: 'dental', bg: '#e7f3f1', fg: '#0d6f78', ac: '#0d6f78' },
  { ar: 'حلويات الريف', sub: 'شرقي وغربي', type: 'sweets', bg: '#e8a6b4', fg: '#5a1230', ac: '#fff' },
  { ar: 'ورود وهدايا الياسمين', sub: 'تنسيق حفلات', type: 'flowers', bg: '#f4efe0', fg: '#a3236b', ac: '#3a8a3a' },
  { ar: 'ألعاب البهجة', sub: 'للأطفال', type: 'toys', bg: '#f2d41a', fg: '#c4191c', ac: '#1e5ab0' },
  { ar: 'ساعات الزمن', sub: 'بيع وصيانة', type: 'watch', bg: '#1b2a3a', fg: '#e6d8a6', ac: '#c9a24a' },
  { ar: 'نظارات الرؤية', sub: 'كشف نظر مجاني', type: 'optic', bg: '#ffffff', fg: '#1d4a84', ac: '#1d4a84' },
  { ar: 'تحف وهدايا النخيل', sub: 'خان وحرف يدوية', type: 'gifts', bg: '#2d6a52', fg: '#f6e4a8', ac: '#e8b84a' },
  { ar: 'فطير المعلم', sub: 'فطير مشلتت وحواوشي', type: 'fiteer', bg: '#f5ead0', fg: '#8a2a14', ac: '#c9561e' },
  { ar: 'كوافير الجمال', sub: 'للسيدات', type: 'ladies', bg: '#a8326a', fg: '#fff2fa', ac: '#ffd8ec' },
];
export const SIGN_COLS = 2, SIGN_ROWS = 16, CELL_W = 1024, CELL_H = 256;
export function signAtlas() {
  const c = canvas(CELL_W * SIGN_COLS, CELL_H * SIGN_ROWS), x = c.getContext('2d'); x.textBaseline = 'middle'; x.direction = 'rtl'; x.textAlign = 'center';
  const rnd = rngOf(1234);
  SHOPS.forEach((s, i) => {
    const cx = (i % SIGN_COLS) * CELL_W, cy = Math.floor(i / SIGN_COLS) * CELL_H;
    x.save(); x.translate(cx, cy); x.beginPath(); x.rect(0, 0, CELL_W, CELL_H); x.clip();
    const g = x.createLinearGradient(0, 0, 0, CELL_H); g.addColorStop(0, s.bg); g.addColorStop(1, shade(s.bg, -.18)); x.fillStyle = g; x.fillRect(0, 0, CELL_W, CELL_H);
    // frame lines
    x.strokeStyle = s.ac; x.globalAlpha = .9; x.lineWidth = 7; x.strokeRect(14, 14, CELL_W - 28, CELL_H - 28); x.lineWidth = 2.5; x.strokeRect(26, 26, CELL_W - 52, CELL_H - 52); x.globalAlpha = 1;
    const two = !!s.sub, sz = two ? 128 : 150; let size = sz; x.font = `bold ${size}px ${FONT}`;
    const maxW = CELL_W * .78; let m = x.measureText(s.ar).width; if (m > maxW) { size = size * maxW / m; x.font = `bold ${size}px ${FONT}`; }
    // pictograms at the left end
    if (s.type === 'pharmacy') { x.fillStyle = s.ac; const px = 108, py = CELL_H / 2; x.fillRect(px - 16, py - 56, 32, 112); x.fillRect(px - 56, py - 16, 112, 32); }
    else if (s.type === 'barber') { x.fillStyle = s.ac; for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? '#2a5ab0' : '#c8302c'; x.save(); x.translate(80 + k * 14, CELL_H / 2); x.rotate(.5); x.fillRect(-8, -50, 14, 100); x.restore(); } }
    else if (s.type === 'optic') { x.strokeStyle = s.ac; x.lineWidth = 8; x.beginPath(); x.arc(70, CELL_H / 2, 28, 0, 7); x.stroke(); x.beginPath(); x.arc(140, CELL_H / 2, 28, 0, 7); x.stroke(); x.beginPath(); x.moveTo(98, CELL_H / 2 - 4); x.lineTo(112, CELL_H / 2 - 4); x.stroke(); }
    else if (s.type === 'juice') { for (const [px, py, r] of [[90, 100, 30], [140, 150, 26], [82, 168, 24]]) { x.fillStyle = '#ffb02a'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.fillStyle = '#3a8a2a'; x.fillRect(px - 3, py - r - 6, 6, 10); } }
    else if (s.type === 'jewel') { x.strokeStyle = s.ac; x.lineWidth = 6; x.beginPath(); x.moveTo(60, 100); x.lineTo(100, 70); x.lineTo(140, 100); x.lineTo(100, 190); x.closePath(); x.stroke(); }
    const ty = two ? CELL_H * .42 : CELL_H * .5; x.lineJoin = 'round';
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillText(s.ar, CELL_W / 2 + 4, ty + 5); x.fillStyle = s.fg; x.fillText(s.ar, CELL_W / 2, ty);
    if (two) { x.font = `bold 52px ${FONT}`; let m2 = x.measureText(s.sub).width; if (m2 > CELL_W * .76) x.font = `bold ${52 * CELL_W * .76 / m2}px ${FONT}`; x.fillStyle = s.ac === s.fg ? s.fg : s.ac; x.globalAlpha = .95; x.fillText(s.sub, CELL_W / 2, CELL_H * .8); x.globalAlpha = 1; }
    // grime speckle
    x.globalAlpha = .08; x.fillStyle = '#000'; for (let k = 0; k < 90; k++) x.fillRect(rnd() * CELL_W, rnd() * CELL_H, 2 + rnd() * 5, 1 + rnd() * 3); x.globalAlpha = 1;
    x.restore();
  });
  const t = mk(c, true, false); t.anisotropy = 8; return t;
}
function shade(hex, a) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, a); return '#' + c.getHexString(); }
// uv rect of shop i in the atlas (v up from bottom)
export const signUV = i => { const col = i % SIGN_COLS, row = Math.floor(i / SIGN_COLS); return [col / SIGN_COLS, 1 - (row + 1) / SIGN_ROWS, (col + 1) / SIGN_COLS, 1 - row / SIGN_ROWS]; };

// ---- goods atlas: 12 strips of densely packed shelf goods drawn on a transparent ground, used on cards inside the shops.
// Each strip is 2048 px wide (= 3.2 m, tiles horizontally) and 150 px tall (= .234 m of shelf height... scaled by the card).
export const GOODS_ROWS = ['packs', 'bottles', 'jars', 'tins', 'books', 'shoes', 'fabric', 'produce', 'bread', 'phones', 'sweets', 'sacks'];
export const goodsUV = row => [1 - (row * 168 + 150) / 2048, 1 - (row * 168 + 4) / 2048]; // [vBottom, vTop]
export function goodsAtlas() {
  const W = 2048, H = 2048, RH = 150, c = canvas(W, H), x = c.getContext('2d'), r = rngOf(4242);
  const HSL = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  const pastel = () => HSL(Math.floor(r() * 360), 22 + r() * 36, 40 + r() * 28);
  const strip = (row, fn) => { x.save(); x.translate(0, row * 168 + 4); x.beginPath(); x.rect(0, 0, W, RH); x.clip(); x.fillStyle = 'rgba(40,28,18,1)'; fn(); x.restore(); };
  const shade = (px, py, w, h) => { const g = x.createLinearGradient(px, 0, px + w, 0); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = g; x.fillRect(px, py, w, h); };
  const label = (px, py, w, h, col) => { x.fillStyle = col; x.fillRect(px + 2, py + h * .3, w - 4, h * .32); x.fillStyle = 'rgba(30,30,30,.55)'; for (let k = 0; k < 2; k++) x.fillRect(px + 5, py + h * (.36 + k * .12), (w - 10) * (.5 + r() * .4), 2); };
  // 0 packs: cartons, tall and short, labels and printed bands
  strip(0, () => { let px = 4; while (px < W - 60) { const w = 36 + r() * 60, h = 50 + r() * 70, py = RH - h - 4, base = pastel(); x.fillStyle = base; x.fillRect(px, py, w, h); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(px, py, w, 6 + r() * 10); label(px, py, w, h, HSL(Math.floor(r() * 360), 60, 80)); if (r() < .5) { x.fillStyle = HSL(Math.floor(r() * 360), 70, 45); x.fillRect(px, py + h * .75, w, h * .12); } shade(px, py, w, h); px += w + 2 + r() * 5; } });
  // 1 bottles: rounded shoulders, necks, caps, labels, some tall, some squat
  strip(1, () => { let px = 6; while (px < W - 50) { const w = 22 + r() * 22, h = 70 + r() * 70, py = RH - h - 3, col = r() < .3 ? HSL(120 + r() * 60, 40, 28) : r() < .5 ? HSL(30 + r() * 20, 70, 40) : HSL(190 + r() * 40, 45, 62); const nk = w * .36;
    x.fillStyle = col; x.beginPath(); x.moveTo(px, RH - 3); x.lineTo(px, py + h * .42); x.quadraticCurveTo(px, py + h * .3, px + (w - nk) / 2, py + h * .25); x.lineTo(px + (w - nk) / 2, py + 5); x.lineTo(px + (w + nk) / 2, py + 5); x.lineTo(px + (w + nk) / 2, py + h * .25); x.quadraticCurveTo(px + w, py + h * .3, px + w, py + h * .42); x.lineTo(px + w, RH - 3); x.closePath(); x.fill();
    x.fillStyle = HSL(Math.floor(r() * 360), 55, 45); x.fillRect(px + (w - nk) / 2 - 1, py, nk + 2, 7); label(px, py + h * .35, w, h * .6, 'rgba(240,235,220,.92)'); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(px + 3, py + h * .45, 3, h * .4); shade(px, py, w, h); px += w + 3 + r() * 6; } });
  // 2 jars: wide jars with lids, honey, pickles, olives, jam
  strip(2, () => { let px = 6; while (px < W - 80) { const w = 40 + r() * 36, h = 44 + r() * 46, py = RH - h - 4, col = pick3(r, ['#b9801c', '#6b7a2a', '#8a2a24', '#c9a24a', '#5a3a1c', '#8c9a3a']);
    x.fillStyle = col; x.beginPath(); x.roundRect(px, py + 8, w, h - 8, 8); x.fill(); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(px + 4, py + 14, 5, h - 24); x.fillStyle = pick3(r, ['#d9d2c0', '#b8b0a0', '#c43a2a', '#e0c060']); x.fillRect(px + 3, py, w - 6, 10); label(px, py + 12, w, h - 12, 'rgba(238,230,205,.9)'); shade(px, py, w, h); px += w + 3 + r() * 6; } });
  // 3 tins: cylindrical cans with bands
  strip(3, () => { let px = 6; while (px < W - 60) { const w = 34 + r() * 24, h = 40 + r() * 50, py = RH - h - 4, col = HSL(Math.floor(r() * 360), 50, 45); x.fillStyle = col; x.fillRect(px, py, w, h); x.fillStyle = '#bdbdb6'; x.fillRect(px, py, w, 5); x.fillRect(px, py + h - 5, w, 5); x.fillStyle = HSL(Math.floor(r() * 360), 20, 88); x.fillRect(px, py + h * .3, w, h * .32); x.fillStyle = 'rgba(40,40,40,.5)'; x.fillRect(px + 4, py + h * .4, w - 8, 3); shade(px, py, w, h); px += w + 2 + r() * 4; } });
  // 4 books: spines of varied height and thickness, gold bands, a few leaning
  strip(4, () => { let px = 6; while (px < W - 40) { const w = 12 + r() * 20, h = 80 + r() * 60, lean = r() < .08 ? .15 : 0, col = pick3(r, ['#6a1e1a', '#1d3f2c', '#caa86a', '#2a4a7a', '#8a6a2a', '#3a2a40', '#a8402a', '#d8d0b8']); x.save(); x.translate(px, RH - 3); x.rotate(lean); x.fillStyle = col; x.fillRect(0, -h, w, h); x.fillStyle = 'rgba(220,190,110,.85)'; x.fillRect(0, -h + 8, w, 3); x.fillRect(0, -h * .35, w, 2); x.fillStyle = 'rgba(235,225,200,.8)'; x.fillRect(2, -h * .75, w - 4, h * .16); shade(0, -h, w, h); x.restore(); px += w + 1; } });
  // 5 shoes: side views of pairs, sole, upper, laces
  strip(5, () => { let px = 8; while (px < W - 130) { const w = 90 + r() * 30, h = 38 + r() * 14, py = RH - h - 6, col = pick3(r, ['#1c1a18', '#5a3a1e', '#e0dccf', '#8a2a20', '#2a3a5a', '#a07a3a']);
    x.fillStyle = col; x.beginPath(); x.moveTo(px, py + h); x.lineTo(px, py + h * .5); x.quadraticCurveTo(px + w * .2, py + h * .3, px + w * .38, py + h * .1); x.lineTo(px + w * .62, py + h * .35); x.quadraticCurveTo(px + w * .95, py + h * .5, px + w, py + h * .75); x.lineTo(px + w, py + h); x.closePath(); x.fill();
    x.fillStyle = r() < .5 ? '#e8e6de' : '#2a2724'; x.fillRect(px - 1, py + h - 7, w + 2, 8); x.strokeStyle = 'rgba(230,230,220,.7)'; x.lineWidth = 2; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(px + w * (.4 + k * .06), py + h * (.18 + k * .07)); x.lineTo(px + w * (.34 + k * .06), py + h * (.3 + k * .07)); x.stroke(); } shade(px, py, w, h); px += w + 14 + r() * 20; } });
  // 6 fabric: folded cloth stacks with prints
  strip(6, () => { let px = 4; while (px < W - 100) { const w = 110 + r() * 80, n = 3 + Math.floor(r() * 4), base = Math.floor(r() * 360); let py = RH - 4; for (let k = 0; k < n; k++) { const h = 16 + r() * 10; py -= h; x.fillStyle = HSL((base + k * 20) % 360, 40 + r() * 30, 35 + r() * 25); x.fillRect(px, py, w, h); x.fillStyle = 'rgba(255,255,255,.22)'; for (let q = px + 6; q < px + w; q += 12 + r() * 8) x.fillRect(q, py + 3, 3, h - 6); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(px, py + h - 2, w, 2); } px += w + 8 + r() * 12; } });
  // 7 produce: piles of round and oval fruit, a few leaves
  strip(7, () => { let px = 4; while (px < W - 40) { const w = 130 + r() * 70, col = pick3(r, ['#c8401c', '#e09a1c', '#6a8c24', '#c8a028', '#8a1c28', '#d86a22']), R = 13 + r() * 6; for (let rowI = 0; rowI < 4; rowI++) for (let q = px + (rowI % 2) * R; q < px + w; q += R * 1.9) { x.fillStyle = HSL(Math.floor(r() * 12) - 6 + hueOf(col), 60, 38 + r() * 14); x.beginPath(); x.ellipse(q + R, RH - 6 - R - rowI * R * 1.45, R, R * .93, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(q + R - R * .3, RH - 6 - R - rowI * R * 1.45 - R * .3, R * .25, 0, 7); x.fill(); } px += w + 20; } });
  // 8 bread: loaves, rounds with scoring
  strip(8, () => { let px = 6; while (px < W - 90) { const w = 70 + r() * 50, h = 28 + r() * 22, py = RH - h - 10, col = HSL(28 + r() * 8, 55 + r() * 15, 38 + r() * 20); x.fillStyle = col; x.beginPath(); x.ellipse(px + w / 2, py + h / 2, w / 2, h / 2, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,225,170,.5)'; x.lineWidth = 3; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(px + w * (.25 + k * .22), py + 5); x.lineTo(px + w * (.2 + k * .22), py + h - 6); x.stroke(); } x.fillStyle = 'rgba(255,240,200,.18)'; x.fillRect(px + 10, py + 4, w - 20, 4); if (r() < .6) { x.fillStyle = col; x.beginPath(); x.ellipse(px + w * .5, py - h * .3, w * .4, h * .42, 0, 0, 7); x.fill(); } px += w + 6 + r() * 10; } });
  // 9 phones and electronics: thin dark slabs with lit screens, white boxes with a colour band
  strip(9, () => { let px = 6; while (px < W - 60) { if (r() < .55) { const w = 22 + r() * 8, h = 52 + r() * 14, py = RH - h - 4; x.fillStyle = '#16181c'; x.fillRect(px, py, w, h); x.fillStyle = pick3(r, ['#2a7ad0', '#d0702a', '#38b0a0', '#a04ac0', '#e0e0e0']); x.fillRect(px + 2, py + 4, w - 4, h - 12); px += w + 4 + r() * 8; } else { const w = 40 + r() * 30, h = 46 + r() * 30, py = RH - h - 4; x.fillStyle = '#e8e6e0'; x.fillRect(px, py, w, h); x.fillStyle = HSL(Math.floor(r() * 360), 70, 45); x.fillRect(px, py + h * .55, w, h * .16); x.fillStyle = 'rgba(30,30,30,.5)'; x.fillRect(px + 5, py + 8, w * .5, 3); shade(px, py, w, h); px += w + 3 + r() * 6; } } });
  // 10 sweets: trays of coloured pieces
  strip(10, () => { let px = 4; while (px < W - 100) { const w = 130 + r() * 60, col = Math.floor(r() * 360); x.fillStyle = '#c0b49c'; x.fillRect(px, RH - 14, w, 10); for (let q = px + 4; q < px + w - 10; q += 17) for (let k = 0; k < 3; k++) { x.fillStyle = HSL((col + k * 25 + (r() * 30)) % 360, 55 + r() * 25, 55 + r() * 18); x.beginPath(); x.roundRect(q + (k % 2) * 6, RH - 28 - k * 17, 15, 14, 4); x.fill(); } px += w + 14; } });
  // 11 sacks and spice baskets: cones of powder in round baskets
  strip(11, () => { let px = 4; while (px < W - 120) { const w = 100 + r() * 40, col = pick3(r, ['#c8641c', '#a8281c', '#d8a824', '#5a7a20', '#7a4a1c', '#d8c8a0']); x.fillStyle = '#6a4a26'; x.beginPath(); x.moveTo(px + 8, RH - 4); x.lineTo(px, RH - 46); x.lineTo(px + w, RH - 46); x.lineTo(px + w - 8, RH - 4); x.closePath(); x.fill(); x.fillStyle = col; x.beginPath(); x.moveTo(px + 6, RH - 46); x.quadraticCurveTo(px + w / 2, RH - 130 - r() * 10, px + w - 6, RH - 46); x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(px + w * .3, RH - 100, 4, 40); x.strokeStyle = 'rgba(30,20,10,.4)'; x.lineWidth = 2; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(px + 4 + k * 2, RH - 10 * k - 4); x.lineTo(px + w - 4 - k * 2, RH - 10 * k - 4); x.stroke(); } px += w + 12; } });
  return mk(c, true, true);
}
function pick3(r, a) { return a[Math.floor(r() * a.length)]; }
function hueOf(hex) { const n = parseInt(hex.slice(1), 16), R = (n >> 16 & 255) / 255, G = (n >> 8 & 255) / 255, B = (n & 255) / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn; if (!d) return 0; const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; return (h * 60 + 360) % 360; }
