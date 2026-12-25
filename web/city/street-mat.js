// Materials and canvas-drawn atlases (signs with Arabic, posters, cloth, leaves) for the street module.
import * as THREE from 'three';
import { LIGHT } from './plan.js';
import { lcg } from './street-util.js';

export const U = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() } };
const FONT = '"Geeza Pro","Baghdad","Al Nile","Damascus","Arial"';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
function arabic(ctx, s, x, y, size, color, weight = 'bold') { ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.fillText(s, x, y); ctx.restore(); }
function latin(ctx, s, x, y, size, color, weight = 'bold') { ctx.save(); ctx.font = `${weight} ${size}px Arial, Helvetica`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); ctx.restore(); }
function weather(ctx, x, y, w, h, r, amt = 1) { // dirt, scratches and fading over a finished cell
  for (let i = 0; i < 90 * amt; i++) { ctx.fillStyle = `rgba(${40 + r() * 50 | 0},${30 + r() * 40 | 0},${20 + r() * 30 | 0},${r() * .11})`; const s = 2 + r() * 14; ctx.fillRect(x + r() * w, y + r() * h, s * (r() < .5 ? 3 : 1), s); }
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(60,45,30,${.18 * amt})`); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

// ---- sign atlas: every printed or painted thing that needs an image
export function makeSignAtlas() {
  const W = 2048, H = 2048, c = cv(W, H), ctx = c.getContext('2d'), r = lcg(77), uv = {};
  ctx.fillStyle = '#777'; ctx.fillRect(0, 0, W, H);
  const cell = (name, x, y, w, h, draw) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); draw(x, y, w, h); weather(ctx, x, y, w, h, r, name.startsWith('plate') ? .35 : 1); ctx.restore(); uv[name] = [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H]; };
  // blue street-name plates with white border
  const plates = [['شارع الورد', 'El Ward St.'], ['شارع النخيل', 'El Nakheel St.'], ['شارع الياسمين', 'El Yasmin St.'], ['حارة الفخارين', 'Haret El Fakharin']];
  plates.forEach((p, i) => cell('plate' + i, 0, i * 208, 640, 200, (x, y, w, h) => {
    ctx.fillStyle = '#1b4f9c'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#f2f0e8'; ctx.lineWidth = 9; ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
    arabic(ctx, p[0], x + w / 2, y + 85, 90, '#f6f4ec'); latin(ctx, p[1], x + w / 2, y + 160, 40, '#e9e8e0');
  }));
  // shop-style painted boards
  const boards = [['kiosk0', 'كشك الأمل', '#1d5d3a', '#f4d34a', 'صحف ومجلات'], ['kiosk1', 'كشك النور', '#7a1e22', '#f2e6c8', 'سجائر وحلويات'], ['cafe', 'قهوة الفرح', '#3a2417', '#f0c15a', 'شاي · قهوة · مشروبات'], ['koshary', 'كشري الهناء', '#f1c232', '#b3201c', 'أطباق ساخنة'], ['ful', 'فول وطعمية', '#1c4d8c', '#fff1c9', 'فطار كل يوم'], ['fruit', 'فاكهة طازجة', '#e9dcae', '#b1381b', 'موز · برتقال · تفاح'], ['spice', 'عطارة الحاج', '#4a2a17', '#f0d79a', 'بهارات وأعشاب'], ['lantern', 'فوانيس وتحف', '#14323f', '#e8c15a', 'نحاس · خيامية'], ['clothes', 'ملابس جاهزة', '#6a1f55', '#fbe7a2', 'أسعار مخفضة'], ['rugs', 'سجاد وكليم', '#38422a', '#f3deb0', 'صناعة يدوية']];
  boards.forEach((b, i) => cell(b[0], 660 + (i % 2) * 680, Math.floor(i / 2) * 208, 672, 200, (x, y, w, h) => {
    ctx.fillStyle = b[2]; ctx.fillRect(x, y, w, h); ctx.strokeStyle = b[3]; ctx.lineWidth = 5; ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
    arabic(ctx, b[1], x + w / 2, y + 86, 96, b[3]); arabic(ctx, b[4], x + w / 2, y + 156, 40, b[3], 'normal');
  }));
  // electricity box label
  cell('danger', 0, 850, 160, 200, (x, y, w, h) => { ctx.fillStyle = '#f2c500'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(x + 80, y + 20); ctx.lineTo(x + 140, y + 125); ctx.lineTo(x + 20, y + 125); ctx.closePath(); ctx.stroke(); ctx.lineWidth = 8; ctx.stroke(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(x + 88, y + 45); ctx.lineTo(x + 62, y + 95); ctx.lineTo(x + 82, y + 95); ctx.lineTo(x + 72, y + 120); ctx.lineTo(x + 102, y + 70); ctx.lineTo(x + 84, y + 70); ctx.closePath(); ctx.fill(); arabic(ctx, 'خطر', x + 80, y + 168, 44, '#111'); });
  // posters: abstract graphic design, no faces
  const pals = [['#d9381e', '#fbe8c0', '#1b1b1b', 'حفل غنائي', 'الليلة الكبرى'], ['#1f5fbf', '#ffd23f', '#ffffff', 'مباراة الموسم', 'الأحد القادم'], ['#f2c14e', '#7a1d1d', '#1a1a1a', 'تخفيضات', 'حتى ٥٠٪'], ['#2e8f5b', '#f6f2dc', '#173d2b', 'معرض الكتاب', 'ادخل مجاناً'], ['#6a2c91', '#ffd8f0', '#ffffff', 'عرض مسرحي', 'تذاكر متاحة'], ['#e9e3d0', '#c0392b', '#222222', 'دروس خصوصية', 'اتصل الآن'], ['#10283e', '#e8b04a', '#ffffff', 'فيلم جديد', 'في دور العرض'], ['#c9541a', '#fff0c8', '#201208', 'مطعم جديد', 'افتتاح الخميس']];
  pals.forEach((p, i) => cell('poster' + i, 1390 + (i % 4) * 160, 1060 + Math.floor(i / 4) * 230, 156, 224, (x, y, w, h) => {
    ctx.fillStyle = p[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = p[1]; ctx.beginPath(); ctx.arc(x + w / 2, y + 85, 52, 0, 7); ctx.fill(); ctx.fillStyle = p[2]; ctx.globalAlpha = .85;
    for (let k = 0; k < 5; k++) ctx.fillRect(x + 10 + k * 28, y + 100 + (k % 2) * 14, 18, 40 + r() * 40); ctx.globalAlpha = 1;
    arabic(ctx, p[3], x + w / 2, y + 28, 26, p[2]); arabic(ctx, p[4], x + w / 2, y + h - 22, 18, p[1] === '#ffffff' ? p[2] : p[1]);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }));
  // newspapers and magazines (invented mastheads)
  const mags = ['#c43a31', '#2a6db0', '#e0a21b', '#3b9a63', '#8c3fa8', '#1d1d1d', '#d96f1c', '#2fa0b3'], heads = ['حكايات الحارة', 'نجوم الغروب', 'بيتنا', 'نجوم', 'الرياضة', 'سيارات', 'الطبخ', 'العلوم'];
  for (let i = 0; i < 16; i++) cell('mag' + i, 1390 + (i % 4) * 160, 1530 + Math.floor(i / 4) * 128, 156, 124, (x, y, w, h) => {
    if (i < 8) { ctx.fillStyle = mags[i]; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(x, y, w, 34); arabic(ctx, heads[i], x + w / 2, y + 19, 28, mags[i]);
      ctx.fillStyle = `hsl(${r() * 360},60%,60%)`; ctx.fillRect(x + 14, y + 44, w - 60, 40); ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) ctx.fillRect(x + 14, y + 90 + k * 10, 50 + r() * 70, 5); }
    else { ctx.fillStyle = '#d8d2c0'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#222'; arabic(ctx, i % 2 ? 'صدى الرصيف' : 'جريدة الناصية', x + w / 2, y + 20, 26, '#222'); ctx.fillRect(x + 8, y + 36, w - 16, 3);
      for (let k = 0; k < 14; k++) { ctx.fillStyle = 'rgba(30,30,30,.55)'; ctx.fillRect(x + 8 + (k % 3) * 49, y + 48 + Math.floor(k / 3) * 14, 42, 4); } ctx.fillStyle = '#9a9a92'; ctx.fillRect(x + 90, y + 50, 56, 40); }
  });
  // snack bags and cigarette-style boxes (abstract, no brands)
  const bags = ['#d33b2a', '#f2b632', '#2b78c2', '#3aa060', '#8e4cc0', '#e8742b'];
  bags.forEach((b, i) => cell('bag' + i, 1390 + i * 100, 2000, 96, 44, (x, y, w, h) => { ctx.fillStyle = b; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x, y + 14, w, 12); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + w / 2, y + 20, 6, 0, 7); ctx.fill(); }));
  // chalkboard price boards
  cell('price0', 0, 1100, 320, 240, (x, y, w, h) => { ctx.fillStyle = '#26352e'; ctx.fillRect(x, y, w, h); arabic(ctx, 'موز', x + w / 2, y + 55, 56, '#f1efe6'); arabic(ctx, '٣٠ جنيه', x + w / 2, y + 125, 58, '#f2d36b'); arabic(ctx, 'برتقال ٢٠', x + w / 2, y + 195, 44, '#f1efe6'); });
  cell('price1', 340, 1100, 320, 240, (x, y, w, h) => { ctx.fillStyle = '#f0e6c8'; ctx.fillRect(x, y, w, h); arabic(ctx, 'كشري', x + w / 2, y + 55, 54, '#9c2b1e'); arabic(ctx, 'صغير ١٥', x + w / 2, y + 120, 44, '#222'); arabic(ctx, 'كبير ٢٥', x + w / 2, y + 185, 44, '#222'); });
  cell('price2', 680, 1100, 320, 240, (x, y, w, h) => { ctx.fillStyle = '#e8d9b0'; ctx.fillRect(x, y, w, h); arabic(ctx, 'ساندوتش فول', x + w / 2, y + 60, 40, '#2a2a2a'); arabic(ctx, '٥ جنيه', x + w / 2, y + 125, 50, '#a22b1c'); arabic(ctx, 'طعمية ٣', x + w / 2, y + 190, 42, '#2a2a2a'); });
  const t = tex(c); return { tex: t, uv, canvas: c };
}

// ---- cloth atlas: striped shades, kilim rugs, hanging garments (colour opaque + separate alpha)
export function makeClothAtlas() {
  const W = 2048, H = 1536, c = cv(W, H), ctx = c.getContext('2d'), a = cv(W, H), ax = a.getContext('2d'), r = lcg(913), uv = {};
  ctx.fillStyle = '#b8a584'; ctx.fillRect(0, 0, W, H); ax.fillStyle = '#fff'; ax.fillRect(0, 0, W, H);
  const reg = (name, x, y, w, h) => uv[name] = [(x + 3) / W, 1 - (y + h - 3) / H, (x + w - 3) / W, 1 - (y + 3) / H];
  const weave = (x, y, w, h, amt = .06) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); for (let i = 0; i < w; i += 3) { ctx.fillStyle = `rgba(0,0,0,${r() * amt})`; ctx.fillRect(x + i, y, 1, h); } for (let j = 0; j < h; j += 3) { ctx.fillStyle = `rgba(255,255,255,${r() * amt * .6})`; ctx.fillRect(x, y + j, w, 1); } ctx.restore(); };
  // striped shades (6)
  const sp = [['#b04a3c', '#e6dcc2'], ['#3f7088', '#e3d9be'], ['#4f7a52', '#e0d6a8'], ['#c89638', '#8a4b3a'], ['#7a4a72', '#dccfb0'], ['#c4783a', '#3e5a70']];
  sp.forEach((s, i) => { const x = (i % 3) * 400, y = Math.floor(i / 3) * 400; for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? s[1] : s[0]; ctx.fillRect(x + k * 67, y, 67, 396); } for (let k = 0; k < 90; k++) { ctx.fillStyle = `rgba(${r() < .5 ? '60,50,30' : '255,245,220'},${.04 + r() * .06})`; ctx.fillRect(x + r() * 400, y + r() * 380, 2 + r() * 30, 1 + r() * 3); } weave(x, y, 400, 396, .1); reg('stripe' + i, x, y, 400, 396); });
  // khayameya-like appliqué (2)
  for (let i = 0; i < 2; i++) { const x = 1200 + i * 400, y = 0, bg = i ? '#2b4a6e' : '#a83a2c', fg = i ? '#e8c15a' : '#f0e2b6'; ctx.fillStyle = bg; ctx.fillRect(x, y, 396, 396); ctx.strokeStyle = fg; ctx.lineWidth = 6; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 198, y + 24 + k * 36); ctx.lineTo(x + 372 - k * 36, y + 198); ctx.lineTo(x + 198, y + 372 - k * 36); ctx.lineTo(x + 24 + k * 36, y + 198); ctx.closePath(); ctx.stroke(); } ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x + 198, y + 198, 22, 0, 7); ctx.fill(); weave(x, y, 396, 396, .1); reg('appl' + i, x, y, 396, 396); }
  // rugs (4), kilim bands and fringe
  const rp = [['#8e2b21', '#e7c97c', '#1e2f4d'], ['#1e3f5a', '#d8774b', '#efe3c2'], ['#5b2a2a', '#c9a255', '#2c5a3f'], ['#a8602a', '#2a3a52', '#f1dfae']];
  rp.forEach((p, i) => { const x = i * 500, y = 820, w = 496, h = 300; ctx.fillStyle = p[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = p[1]; ctx.fillRect(x + 20, y + 20, w - 40, h - 40); ctx.fillStyle = p[0]; ctx.fillRect(x + 36, y + 36, w - 72, h - 72);
    for (let k = 0; k < 4; k++) { const cx = x + 100 + k * 100, cy = y + h / 2; ctx.fillStyle = k % 2 ? p[2] : p[1]; ctx.beginPath(); ctx.moveTo(cx, cy - 80); ctx.lineTo(cx + 46, cy); ctx.lineTo(cx, cy + 80); ctx.lineTo(cx - 46, cy); ctx.closePath(); ctx.fill(); ctx.fillStyle = p[2]; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill(); }
    for (let k = 0; k < 24; k++) { ctx.fillStyle = p[1]; ctx.fillRect(x + 20 + k * 19, y + 6, 8, 8); ctx.fillRect(x + 20 + k * 19, y + h - 14, 8, 8); } weave(x, y, w, h, .13); reg('rug' + i, x, y, w, h); });
  // garments (9) with separate silhouettes in the alpha canvas
  const cols = ['#a4463c', '#55809f', '#c2a05a', '#628c6e', '#7b5e88', '#c28b97', '#e4ddcc', '#34343a', '#b27a46'];
  const gw = 220, gh = 330;
  const shapes = [
    (p) => { p.moveTo(70, 20); p.lineTo(150, 20); p.lineTo(140, 80); p.lineTo(170, 310); p.lineTo(50, 310); p.lineTo(80, 80); p.closePath(); }, // dress
    (p) => { p.moveTo(30, 40); p.lineTo(80, 20); p.lineTo(140, 20); p.lineTo(190, 40); p.lineTo(200, 110); p.lineTo(165, 100); p.lineTo(160, 250); p.lineTo(60, 250); p.lineTo(55, 100); p.lineTo(20, 110); p.closePath(); }, // shirt
    (p) => { p.moveTo(75, 20); p.lineTo(145, 20); p.lineTo(185, 70); p.lineTo(165, 320); p.lineTo(55, 320); p.lineTo(35, 70); p.closePath(); }, // galabeya
    (p) => { p.moveTo(50, 20); p.lineTo(170, 20); p.lineTo(165, 300); p.lineTo(115, 300); p.lineTo(110, 100); p.lineTo(105, 300); p.lineTo(55, 300); p.closePath(); }, // trousers
    (p) => { p.moveTo(30, 20); p.lineTo(190, 20); p.lineTo(210, 320); p.lineTo(10, 320); p.closePath(); }, // abaya / robe
    (p) => { p.moveTo(10, 30); p.lineTo(210, 30); p.lineTo(210, 190); p.lineTo(10, 190); p.closePath(); }, // scarf
    (p) => { p.moveTo(70, 20); p.lineTo(150, 20); p.lineTo(150, 280); p.lineTo(70, 280); p.closePath(); }, // towel
    (p) => { p.moveTo(40, 30); p.lineTo(180, 30); p.lineTo(200, 220); p.lineTo(20, 220); p.closePath(); }, // skirt
    (p) => { p.moveTo(30, 40); p.lineTo(80, 20); p.lineTo(140, 20); p.lineTo(190, 40); p.lineTo(200, 120); p.lineTo(165, 110); p.lineTo(160, 280); p.lineTo(60, 280); p.lineTo(55, 110); p.lineTo(20, 120); p.closePath(); }];
  shapes.forEach((sh, i) => { const x = (i % 9) * 226, y = 1160 + 0, w = gw, h = gh; ctx.save(); ctx.translate(x, y); ax.save(); ax.translate(x, y); ax.fillStyle = '#000'; ax.fillRect(0, 0, w, h);
    const p = new Path2D(); sh(p); ax.fillStyle = '#fff'; ax.fill(p);
    // hanger hook as part of the silhouette
    ax.strokeStyle = '#fff'; ax.lineWidth = 5; ax.beginPath(); ax.moveTo(110, 20); ax.lineTo(110, 4); ax.stroke(); ax.restore();
    ctx.fillStyle = cols[i]; ctx.fillRect(0, 0, w, h); { const g = ctx.createLinearGradient(0, 0, w, 0); for (let k = 0; k <= 8; k++) g.addColorStop(k / 8, `rgba(0,0,0,${(k % 2 ? .02 : .22) * (.6 + r() * .6)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); const g2 = ctx.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,.25)'); g2.addColorStop(.25, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(60,40,20,.2)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h); }
    if (i % 3 == 0) { ctx.fillStyle = 'rgba(255,255,255,.3)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(40 + (k % 4) * 45, 80 + Math.floor(k / 4) * 90, 4, 0, 7); ctx.fill(); } }
    if (i === 4) { ctx.fillStyle = '#e0c060'; ctx.fillRect(0, 280, w, 8); }
    ctx.restore(); weave(x, y, w, h, .12); reg('garm' + i, x, y, w, h); });
  // fix dilation of colour behind silhouettes: nothing needed, backgrounds are the garment colour
  const alpha = tex(a, false); const map = tex(c); return { tex: map, alpha, uv };
}

// ---- leaves: ficus twig clusters and a date-palm frond, colour opaque + alpha canvas
export function makeLeafAtlas() {
  const S = 1024, c = cv(S, S), ctx = c.getContext('2d'), a = cv(S, S), ax = a.getContext('2d'), r = lcg(4242), uv = { ficusA: [0, .5, .5, 1], ficusB: [.5, .5, 1, 1], frond: [0, 0, 1, .5] };
  ctx.fillStyle = '#3b5226'; ctx.fillRect(0, 0, S, S); ax.fillStyle = '#000'; ax.fillRect(0, 0, S, S);
  const leaf = (x, y, ang, len, wid, col) => { for (const [cx, fill] of [[ctx, col], [ax, '#fff']]) { cx.save(); cx.translate(x, y); cx.rotate(ang); cx.fillStyle = fill; cx.beginPath(); cx.moveTo(0, 0); cx.bezierCurveTo(len * .1, -wid * 1.15, len * .62, -wid * 1.25, len * .93, -wid * .12); cx.lineTo(len, 0); cx.lineTo(len * .93, wid * .12); cx.bezierCurveTo(len * .62, wid * 1.25, len * .1, wid * 1.15, 0, 0); cx.fill(); if (cx === ctx) { const g = cx.createLinearGradient(0, -wid, 0, wid); g.addColorStop(0, 'rgba(235,240,190,.22)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); cx.fillStyle = g; cx.fill(); cx.strokeStyle = 'rgba(200,210,140,.35)'; cx.lineWidth = Math.max(1, wid * .07); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(len * .92, 0); cx.stroke(); } cx.restore(); } };
  const greens = ['#27391b', '#2f421c', '#364a22', '#223317', '#3f5226', '#47562d'];
  // two ficus cluster cards 512x512: a twig with leaves all along and in a rosette, painted into the top half of the atlas (v from 0.5 to 1 means canvas top)
  for (const [ox, n, ls] of [[0, 70, 1], [512, 95, .8]]) {
    const oy = 0;
    ctx.fillStyle = '#3b5226'; ctx.fillRect(ox, oy, 512, 512);
    const tw = (x0, y0, ang, len, depth) => { // branching twig with leaves
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len; for (const [cx, col] of [[ctx, '#4a3a22'], [ax, '#fff']]) { cx.strokeStyle = col; cx.lineWidth = depth > 1 ? 4 : 2; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }
      const k = depth > 1 ? 4 : 3; for (let i = 0; i < k; i++) { const t = (i + 1) / k, lx = x0 + (x1 - x0) * t, ly = y0 + (y1 - y0) * t; for (const sd of [-1, 1]) leaf(lx, ly, ang + sd * (.55 + r() * .45), (66 + r() * 18) * ls, (27 + r() * 6) * ls, greens[(r() * greens.length) | 0]); }
      leaf(x1, y1, ang + (r() - .5) * .4, (74 + r() * 12) * ls, 31 * ls, greens[(r() * greens.length) | 0]);
      if (depth > 1) for (let i = 0; i < 3; i++) tw(x0 + (x1 - x0) * (.35 + i * .25), y0 + (y1 - y0) * (.35 + i * .25), ang + (i % 2 ? 1 : -1) * (.6 + r() * .4), len * .55, depth - 1);
    };
    ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, 512, 512); ctx.clip(); ax.save(); ax.beginPath(); ax.rect(ox, oy, 512, 512); ax.clip();
    ctx.translate(ox, oy); ax.translate(ox, oy); tw(256, 500, -Math.PI / 2 - .08, 190, 2); tw(256, 500, -Math.PI / 2 + .75, 130, 2); tw(256, 500, -Math.PI / 2 - .85, 130, 2);
    ctx.restore(); ax.restore();
  }
  // palm frond (bottom half): rachis along the bottom-middle, paired narrow leaflets sweeping to the tip
  { const x0 = 20, y0 = 768, L = 960; ctx.fillStyle = '#4a6a2b'; ctx.fillRect(0, 512, S, 512);
    const draw = (cx, solid) => { cx.strokeStyle = solid ? '#fff' : '#6a6a38'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x0 + L, y0 - 4); cx.stroke();
      for (let i = 0; i < 56; i++) { const t = i / 56, x = x0 + 120 + t * (L - 150), len = 190 * (1 - t * .75) * (.85 + r() * .15), sw = .55 + t * .25; for (const sd of [-1, 1]) { cx.save(); cx.translate(x, y0 - 2); cx.rotate(sd * (Math.PI / 2 - sw)); cx.fillStyle = solid ? '#fff' : ['#3f5f22', '#4d7329', '#35561d', '#587f30'][(r() * 4) | 0]; cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(len * .5, -9, len, -.5); cx.quadraticCurveTo(len * .5, 9, 0, 0); cx.fill(); if (!solid) { cx.strokeStyle = 'rgba(190,210,120,.5)'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(len, -.5); cx.stroke(); } cx.restore(); } } };
    draw(ctx, false); draw(ax, true); }
  // dusty tone over everything
  
  return { tex: tex(c), alpha: tex(a, false), uv };
}

export function makeHaloTexture() { const c = cv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,150,.9)'); g.addColorStop(.25, 'rgba(255,190,110,.35)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

// ---- shader helpers
const NOISE3 = `
float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
`;
function patch(m, { grime = false, trans = 0, sway = 0, swayLeaf = false, key }) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uSun = U.uSun;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPs; varying vec3 vWNs; attribute float sw; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wpI = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        #else
          vec3 wpI = (modelMatrix*vec4(position,1.)).xyz;
        #endif
        ${sway ? `float ph = uTime*${swayLeaf ? '1.7' : '1.3'} + wpI.x*.7 + wpI.z*.9; float amp = sw*${sway.toFixed(3)};
        transformed.x += sin(ph)*amp; transformed.z += cos(ph*.83+1.)*amp*.8; transformed.y += sin(ph*1.7)*amp*.15;` : ''}
        vWPs = wpI; vWNs = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPs; varying vec3 vWNs; uniform float uTime; uniform vec3 uSun;\n${NOISE3}`);
    if (grime) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gp = vWPs; vec3 gn = abs(vWNs);
      { vec3 p = gp; float n = n3(p*1.7)*.5 + n3(p*6.1)*.3 + n3(p*23.)*.2; diffuseColor.rgb *= .76 + .5*n;
        // wood: grain stretched along the plank direction, only where the vertex colour is brown
        float wd = smoothstep(.04,.12, vColor.r - vColor.b) * (1.-smoothstep(.3,.6, vColor.r));
        float grain = gn.x > .6 ? n3(vec3(p.x*4., p.y*5., p.z*90.)) : n3(vec3(p.x*5., p.y*80., p.z*6.));
        grain = grain*.6 + n3(p*vec3(9.,160.,9.))*.4;
        diffuseColor.rgb *= 1. - wd*(.38 - .62*grain)*.9;
        // chipped paint on painted metal: the bare steel and rust show at random chips, more on the lower half
        float chip = smoothstep(.74,.8, n3(p*13.)*.6 + n3(p*3.1)*.5) * (1.-wd) * (1. - smoothstep(.0,2.2,p.y-.15)*.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26,.13,.07)*(.7+.6*n3(p*40.)), chip*.8*smoothstep(.05,.6,max(max(vColor.r,vColor.g),vColor.b)));
        // dust on top faces and low down, rust and grime at the feet
        float up = max(vWNs.y,0.); float dust = clamp((1.-smoothstep(.0,1.1,p.y-.15))*.5 + up*.3*n3(p*3.), 0., .75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34,.27,.19), dust*.6);
        float rub = (1.-smoothstep(.0,.25,p.y-.15))*.3; diffuseColor.rgb *= 1.-rub;
        float rust = (1.-smoothstep(.0,.22,p.y-.15)) * smoothstep(.45,.7,n3(p*17.)) * (1.-wd); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3,.15,.07), rust*.55); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 p = gp; roughnessFactor = clamp(roughnessFactor*(.8+.45*n3(p*11.)) + (1.-smoothstep(.0,.3,p.y-.15))*.15, .08, 1.); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p = gp; vec3 pn = vec3(n3(p*52.), n3(p*52.+7.3), n3(p*52.+13.7)) - .5; normal = normalize(normal + (viewMatrix*vec4(pn,0.)).xyz*.16); }`);
    if (trans > 0) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;
        reflectedLight.directDiffuse += ${trans.toFixed(2)} * directLight.color * material.diffuseColor * ( pow( saturate( dot( geometryViewDir, -directLight.direction ) ), 2. ) * .9 + saturate( -dot( geometryNormal, directLight.direction ) ) * .35 );`));
    }
  };
  m.customProgramCacheKey = () => key;
}

export function makeMaterials(atlases) {
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, name: 'st-vc' }); patch(vc, { grime: true, key: 'st-vc' });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .85, name: 'st-metal' }); patch(metal, { grime: true, key: 'st-metal' });
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .1, name: 'st-paint' }); patch(paint, { grime: true, key: 'st-paint' });
  const emis = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'st-emis' });
  const sign = new THREE.MeshStandardMaterial({ map: atlases.sign.tex, roughness: .6, metalness: 0, vertexColors: true, name: 'st-sign' }); patch(sign, { grime: false, key: 'st-sign' });
  const cloth = new THREE.MeshStandardMaterial({ map: atlases.cloth.tex, alphaMap: atlases.cloth.alpha, alphaTest: .5, side: THREE.DoubleSide, roughness: .92, vertexColors: true, name: 'st-cloth' }); patch(cloth, { trans: .55, sway: .06, key: 'st-cloth' });
  const leaf = new THREE.MeshStandardMaterial({ map: atlases.leaf.tex, alphaMap: atlases.leaf.alpha, alphaTest: .5, side: THREE.DoubleSide, roughness: .8, vertexColors: true, name: 'st-leaf' }); patch(leaf, { trans: .5, sway: .09, swayLeaf: true, key: 'st-leaf' });
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, name: 'st-bark' }); patch(bark, { grime: true, key: 'st-bark' });
  return { vc, metal, paint, emis, sign, cloth, leaf, bark };
}
