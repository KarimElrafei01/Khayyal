// Canvas textures of the flyover: the worn road, the stained concrete, and one atlas for the billboard ads, road signs, posters and stencils.
const FONT = '"Geeza Pro","Baghdad","Damascus","Arial"';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lcg = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// 64 m of road (x) by the 15 m width (y: top of the canvas = +z side). Transparent where the plain asphalt shows.
export function makeRoadCanvas() {
  const W = 4096, Hh = 1024, c = cv(W, Hh), g = c.getContext('2d'), r = lcg(4711), PX = W / 64, PY = Hh / 15;
  const Y = u => (7.5 - u) * PY, X = m => m * PX;
  const wrap = fn => { for (const d of [-W, 0, W]) { g.save(); g.translate(d, 0); fn(); g.restore(); } };
  // wheel tracks: polished and a little darker
  for (const u of [-2.55, -1.05, 1.05, 2.55, -5, -3.9, 3.9, 5]) { const gr = g.createLinearGradient(0, Y(u + .45), 0, Y(u - .45)), a = Math.abs(u) > 3 ? .1 : .26; gr.addColorStop(0, 'rgba(24,22,21,0)'); gr.addColorStop(.5, `rgba(24,22,21,${a})`); gr.addColorStop(1, 'rgba(24,22,21,0)'); g.fillStyle = gr; g.fillRect(0, Y(u + .45), W, .9 * PY); }
  // dust gathered along the edges
  for (let i = 0; i < 2600; i++) { const s = r() < .5 ? -1 : 1, u = s * (5.95 - r() * r() * 1.1); g.fillStyle = `rgba(${150 + r() * 30 | 0},${128 + r() * 24 | 0},${96 + r() * 20 | 0},${.05 + r() * .16})`; g.beginPath(); g.ellipse(r() * W, Y(u), 6 + r() * 30, 2 + r() * 6, 0, 0, 7); g.fill(); }
  // repaired patches, newer and older tar
  for (let i = 0; i < 17; i++) { const w = X(.8 + r() * 4), h = PY * (.6 + r() * 2.2), x = r() * W, y = Y(5.6 - r() * 11.2) , dark = r() < .65; wrap(() => { g.fillStyle = dark ? `rgba(20,19,19,${.45 + r() * .3})` : `rgba(122,113,101,${.3 + r() * .2})`; g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 6; k++) g.lineTo(x + w * k / 6, y + (r() - .5) * 7); g.lineTo(x + w + (r() - .5) * 9, y + h); for (let k = 5; k >= 0; k--) g.lineTo(x + w * k / 6, y + h + (r() - .5) * 7); g.closePath(); g.fill(); g.strokeStyle = 'rgba(10,9,9,.6)'; g.lineWidth = 3; g.stroke(); }); }
  // sealed cracks
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { let x = r() * W, y = Y(5.8 - r() * 11.6); const along = r() < .6; g.strokeStyle = `rgba(12,11,11,${.45 + r() * .4})`; g.lineWidth = 1.2 + r() * 2.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += along ? 8 + r() * 30 : (r() - .5) * 18; y += along ? (r() - .5) * 13 : 5 + r() * 14; g.lineTo(x, y); } g.stroke(); }
  // oil dripped along the middle of each lane
  for (let i = 0; i < 520; i++) { const u = (r() < .5 ? -1 : 1) * (1.8 + (r() - .5) * .7), x = r() * W, rr = 2 + r() * r() * 22; const gr = g.createRadialGradient(x, Y(u), 0, x, Y(u), rr); gr.addColorStop(0, `rgba(8,7,7,${.25 + r() * .45})`); gr.addColorStop(1, 'rgba(8,7,7,0)'); g.fillStyle = gr; g.fillRect(x - rr, Y(u) - rr, rr * 2, rr * 2); }
  // tyre marks: pairs of black arcs where someone braked
  for (let i = 0; i < 11; i++) { const x = r() * W, u = (r() < .5 ? -1 : 1) * (1 + r() * 3.6), len = X(5 + r() * 13), bend = (r() - .5) * PY * 2.4, a = .25 + r() * .35; wrap(() => { for (const d of [0, 1.45 * PY]) { const gr = g.createLinearGradient(x, 0, x + len, 0); gr.addColorStop(0, 'rgba(6,6,6,0)'); gr.addColorStop(.6, `rgba(6,6,6,${a})`); gr.addColorStop(1, 'rgba(6,6,6,0)'); g.strokeStyle = gr; g.lineWidth = .2 * PX; g.beginPath(); g.moveTo(x, Y(u) + d); g.quadraticCurveTo(x + len * .5, Y(u) + d, x + len, Y(u) + d + bend); g.stroke(); } }); }
  // lane paint, then worn away
  const paint = cv(W, Hh), p = paint.getContext('2d');
  const line = (u, w, col, dash, gap) => { p.fillStyle = col; if (!dash) p.fillRect(0, Y(u + w / 2), W, w * PY); else for (let m = 0; m < 64; m += dash + gap) p.fillRect(X(m), Y(u + w / 2), X(dash), w * PY); };
  line(.22, .13, 'rgb(196,150,44)'); line(-.22, .13, 'rgb(196,150,44)'); line(3.5, .14, 'rgb(208,203,190)', 3, 5); line(-3.5, .14, 'rgb(208,203,190)', 3, 5); line(5.72, .16, 'rgb(202,197,184)'); line(-5.72, .16, 'rgb(202,197,184)');
  p.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26000; i++) { const u = [.22, -.22, 3.5, -3.5, 5.72, -5.72][i % 6]; p.fillStyle = `rgba(0,0,0,${.25 + r() * .75})`; p.fillRect(r() * W, Y(u) + (r() - .5) * 18, 1 + r() * r() * 26, 1 + r() * 3); }
  for (let i = 0; i < 40; i++) { p.fillStyle = `rgba(0,0,0,${.3 + r() * .5})`; p.fillRect(r() * W, r() * Hh, 40 + r() * 200, 20 + r() * 40); }
  g.globalAlpha = .92; g.drawImage(paint, 0, 0); g.globalAlpha = 1;
  // drain gratings against the kerb
  for (let m = 5; m < 64; m += 16) for (const s of [-1, 1]) { const x = X(m), y = Y(s * 5.93 + .18); g.fillStyle = 'rgba(70,62,50,.55)'; g.beginPath(); g.ellipse(x + 20, y + 12, 62, 24, 0, 0, 7); g.fill(); g.fillStyle = '#3a3835'; g.fillRect(x, y, X(.62), PY * .34); g.fillStyle = '#0b0a09'; for (let k = 0; k < 6; k++) g.fillRect(x + 4 + k * 6.3, y + 3, 3, PY * .34 - 6); }
  // the flush side walks: painted kerb stripe, then concrete tiles
  for (const s of [-1, 1]) {
    const y0 = Math.min(Y(s * 6.02), Y(s * 7.2)), y1 = Math.max(Y(s * 6.02), Y(s * 7.2));
    for (let x = 0; x < W; x += PX * .5) for (let y = y0; y < y1 - 1; y += (y1 - y0) / 3) { const v = 112 + r() * 34 | 0; g.fillStyle = `rgb(${v + 8},${v},${v - 14})`; g.fillRect(x, y, PX * .5, (y1 - y0) / 3 + 1); g.strokeStyle = 'rgba(40,32,24,.55)'; g.lineWidth = 2; g.strokeRect(x, y, PX * .5, (y1 - y0) / 3); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${40 + r() * 60 | 0},${34 + r() * 46 | 0},${24 + r() * 30 | 0},${r() * .35})`; g.beginPath(); g.ellipse(r() * W, y0 + r() * (y1 - y0), 2 + r() * 16, 2 + r() * 9, 0, 0, 7); g.fill(); }
    const k = Y(s * 6.09) - .09 * PY; for (let m = 0; m < 64; m += 1) { g.fillStyle = m % 2 ? '#1d1c1a' : '#b98f22'; g.fillRect(X(m), k, X(1), .18 * PY); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(95,85,70,${r() * .8})`; g.fillRect(r() * W, k + r() * .18 * PY, 2 + r() * 12, 1 + r() * 4); }
  }
  return c;
}

// 6 m x 6 m of cast concrete: photo grain, pour lines, tie holes, rain streaks and dirt
export function makeConcreteCanvas(img) {
  const N = 1024, c = cv(N, N), g = c.getContext('2d'), r = lcg(90210), M = N / 6;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.drawImage(img, i * N / 3, j * N / 3, N / 3 + 1, N / 3 + 1);
  g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.6)'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(190,178,160,.42)'; g.fillRect(0, 0, N, N);
  const wrap = fn => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  for (let i = 0; i < 60; i++) { const x = r() * N, y = r() * N, rr = 30 + r() * 150, light = r() < .35; wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, light ? 'rgba(235,225,205,.2)' : 'rgba(64,52,40,.2)'); gr.addColorStop(1, 'rgba(64,52,40,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }); }
  for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, h = 60 + r() * 460, w = 2 + r() * r() * 30, a = .1 + r() * .28, rust = r() < .12; wrap(() => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, rust ? `rgba(120,64,28,${a + .15})` : `rgba(34,28,22,${a})`); gr.addColorStop(1, 'rgba(40,32,24,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * .6, y + h); g.lineTo(x + w * .3, y + h); g.fill(); }); }
  g.fillStyle = 'rgba(40,32,24,.4)'; for (let m = 0; m < 6; m += 3) { g.fillRect(m * M, 0, 3, N); }
  g.fillStyle = 'rgba(40,32,24,.28)'; for (let m = .6; m < 6; m += 1.5) g.fillRect(0, m * M, N, 2);
  for (let x = .75; x < 6; x += 1.5) for (let y = 1.35; y < 6; y += 1.5) { g.fillStyle = 'rgba(30,24,18,.55)'; g.beginPath(); g.arc(x * M, y * M, 4, 0, 7); g.fill(); g.fillStyle = 'rgba(230,220,200,.3)'; g.fillRect(x * M - 3, y * M + 4, 6, 2); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < .5 ? '30,24,18' : '225,215,195'},${r() * .35})`; g.fillRect(r() * N, r() * N, 1 + r() * 3, 1 + r() * 3); }
  return c;
}

function text(g, s, x, y, size, color, max, weight = 'bold') { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[؀-ۿ]/.test(s) ? 'rtl' : 'ltr'; g.fillText(s, x, y, max); }
function grime(g, x, y, w, h, r, amt) { for (let i = 0; i < 260 * amt; i++) { g.fillStyle = `rgba(${90 + r() * 60 | 0},${70 + r() * 50 | 0},${40 + r() * 30 | 0},${r() * .1})`; g.fillRect(x + r() * w, y + r() * r() * h, 1 + r() * 18, 1 + r() * 4); } const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(120,96,60,.12)'); gr.addColorStop(.25, 'rgba(120,96,60,0)'); gr.addColorStop(1, 'rgba(120,96,60,.16)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
function arrow(g, x, y, s, dir) { g.save(); g.translate(x, y); g.rotate(dir); g.fillStyle = '#f2f1e8'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .62, -s * .2); g.lineTo(s * .2, -s * .2); g.lineTo(s * .2, s); g.lineTo(-s * .2, s); g.lineTo(-s * .2, -s * .2); g.lineTo(-s * .62, -s * .2); g.closePath(); g.fill(); g.restore(); }
// green overhead sign: rows of [arabic, latin, arrow angle]
function roadSign(g, x, y, w, h, rows, r) {
  g.fillStyle = '#0e5c38'; g.fillRect(x, y, w, h); g.strokeStyle = '#eceade'; g.lineWidth = 9; g.beginPath(); g.roundRect(x + 14, y + 14, w - 28, h - 28, 26); g.stroke();
  const cw = (w - 40) / rows.length;
  rows.forEach(([ar, en, dir], i) => { const cx = x + 20 + cw * (i + .5); text(g, ar, cx, y + h * .29, ar.length > 7 ? 88 : 104, '#f2f1e8', cw - 34); text(g, en, cx, y + h * .54, 40, '#f2f1e8', cw - 40); arrow(g, cx, y + h * .77, 34, dir); if (i) { g.fillStyle = '#eceade'; g.fillRect(x + 20 + cw * i - 3, y + 34, 6, h - 68); } });
  grime(g, x, y, w, h, r, 1);
}

// packs every printed thing; ads are only ever scaled down evenly (never cropped, stretched or mirrored)
export function makeAtlas(ads) {
  const UP = Math.PI / 4, items = [];
  const SIGNS = [
    [['وسط البلد', 'Downtown', 0], ['رمسيس', 'Ramses', UP]], [['الدقي', 'Dokki', 0], ['المهندسين', 'Mohandiseen', UP]],
    [['العتبة', 'Ataba', -UP], ['وسط البلد', 'Downtown', 0]], [['الزمالك', 'Zamalek', 0], ['الدقي', 'Dokki', UP]],
    [['الزمالك', 'Zamalek', -UP], ['وسط البلد', 'Downtown', 0]], [['المهندسين', 'Mohandiseen', 0], ['الجيزة', 'Giza', -UP]]];
  SIGNS.forEach((rows, i) => items.push({ kind: 'signs', w: 1024, h: 352, draw: (g, x, y, w, h) => roadSign(g, x, y, w, h, rows, lcg(100 + i)) }));
  const POSTERS = [['دروس خصوصية', 'رياضيات - ثانوية عامة', '#d8d2bc', '#1c2a5a'], ['للإيجار', 'شقة ٩٠ متر', '#e8e0c4', '#8a1f16'], ['ممنوع الانتظار', 'أمام الكوبري', '#c9c2ab', '#1a1a1a'], ['نقل عفش', 'داخل وخارج القاهرة', '#d9b640', '#20180c'], ['مطلوب عامل', 'للتواصل بالمحل', '#cfd6cf', '#123a22']];
  POSTERS.forEach(([a, b, bg, fg], i) => items.push({ kind: 'posters', w: 256, h: 340, draw: (g, x, y, w, h) => { const r = lcg(200 + i); g.fillStyle = bg; g.fillRect(x, y, w, h); text(g, a, x + w / 2, y + 92, 58, fg, w - 22); text(g, b, x + w / 2, y + 168, 28, fg, w - 24, 'normal'); g.fillStyle = fg; for (let k = 0; k < 6; k++) g.fillRect(x + 20 + k * 38, y + 262, 24, 52); g.fillStyle = bg; for (let k = 0; k < 6; k++) g.fillRect(x + 27 + k * 38, y + 268, 3, 40); for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(150,130,100,${.3 + r() * .4})`; const px = r() < .5 ? x : x + w, py = y + r() * h; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (px === x ? 1 : -1) * (8 + r() * 40), py + 6 + r() * 20); g.lineTo(px, py + 20 + r() * 30); g.fill(); } grime(g, x, y, w, h, r, 1.4); } }));
  ['٦ أكتوبر - ١٤', '٦ أكتوبر - ١٥', '٦ أكتوبر - ١٦'].forEach((s, i) => items.push({ kind: 'stencil', w: 256, h: 128, draw: (g, x, y, w, h) => { const r = lcg(300 + i); g.fillStyle = '#d9d2bf'; g.fillRect(x, y, w, h); g.strokeStyle = '#242220'; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, w - 16, h - 16); text(g, s, x + w / 2, y + h / 2 + 4, 40, '#242220', w - 36); grime(g, x, y, w, h, r, 2); } }));
  // the narrow banners on the lamp posts: city greetings, no brand
  [['القاهرة', 'ترحب بكم', '#1d5c6e', '#f3e6c4'], ['كل سنة', 'وأنتم طيبين', '#7c2430', '#f6ecd0'], ['حافظ على', 'نظافة مدينتك', '#2c5a34', '#eef0dc']].forEach(([a, b, bg, fg], i) => items.push({ kind: 'banners', w: 280, h: 560, draw: (g, x, y, w, h) => { const r = lcg(400 + i); g.fillStyle = bg; g.fillRect(x, y, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(x + 16, y + 16, w - 32, h - 32); text(g, a, x + w / 2, y + h * .34, 64, fg, w - 50); text(g, b, x + w / 2, y + h * .47, 52, fg, w - 50); g.beginPath(); for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, rr = k % 2 ? 26 : 56; g[k ? 'lineTo' : 'moveTo'](x + w / 2 + Math.cos(t) * rr, y + h * .71 + Math.sin(t) * rr); } g.closePath(); g.fillStyle = fg; g.fill(); grime(g, x, y, w, h, r, 1.6); } }));
  if (ads.length) for (const a of ads) { let w = Math.min(1360, a.img.naturalWidth), h = Math.round(w / a.a); if (h > 768) { h = 768; w = Math.round(h * a.a); } items.push({ kind: 'ads', w, h, draw: (g, x, y, W, H) => { g.drawImage(a.img, x - 3, y - 3, W + 6, H + 6); g.drawImage(a.img, x, y, W, H); } }); }
  else for (const [w, h] of [[1024, 341], [1024, 320], [1024, 366], [1024, 512]]) items.push({ kind: 'ads', w, h, draw: (g, x, y, W, H) => { g.fillStyle = '#8c8c8a'; g.fillRect(x, y, W, H); g.strokeStyle = '#767674'; g.lineWidth = 10; g.strokeRect(x + 24, y + 24, W - 48, H - 48); g.beginPath(); g.moveTo(x + 24, y + 24); g.lineTo(x + W - 24, y + H - 24); g.stroke(); } });
  // shelves, tallest first
  const PAD = 8, order = [...items].sort((p, q) => q.h - p.h);
  const pack = (W, H) => { const shelves = []; let y = 0; for (const it of order) { let s = shelves.find(s => s.h >= it.h && s.x + it.w + PAD <= W); if (!s) { if (y + it.h + PAD > H) return false; shelves.push(s = { x: 0, y, h: it.h }); y += it.h + PAD; } it.x = s.x; it.y = s.y; s.x += it.w + PAD; } return true; };
  let W = 4096, H = 2048, scale = 1;
  while (H < 4096 && !pack(W, H)) H += 1024;
  if (!pack(W, H)) { while (!pack(W, H)) { scale *= .9; for (const it of items) { it.w = Math.floor(it.w * .9); it.h = Math.round(it.h * .9); } } }
  const c = cv(W, H), g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  const out = { canvas: c, size: W + 'x' + H + (scale < 1 ? ' scaled ' + scale.toFixed(2) : ''), signs: [], posters: [], stencil: [], banners: [], ads: [] };
  for (const it of items) {
    g.save(); g.beginPath(); g.rect(it.x - 3, it.y - 3, it.w + 6, it.h + 6); g.clip();
    if (scale < 1 && it.kind !== 'ads') { const bw = it.kind === 'signs' ? 1024 : it.kind === 'banners' ? 280 : 256, bh = it.kind === 'signs' ? 352 : it.kind === 'banners' ? 560 : it.kind === 'posters' ? 340 : 128; g.translate(it.x, it.y); g.scale(it.w / bw, it.h / bh); it.draw(g, 0, 0, bw, bh); }
    else it.draw(g, it.x, it.y, it.w, it.h);
    g.restore();
    out[it.kind].push({ u0: it.x / W, u1: (it.x + it.w) / W, v0: 1 - (it.y + it.h) / H, v1: 1 - it.y / H, w: it.w, h: it.h });
  }
  return out;
}
