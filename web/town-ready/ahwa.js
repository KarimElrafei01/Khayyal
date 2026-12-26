// The ahwa on the square: "قهوة المعلّم حسّان". An open room backed on the buildings at z = -88, tables spilling out on the pavement.
// The room, its painted surfaces, awning, sign and strings of bulbs are made here; chairs, tables, glasses, counter and TVs come from
// ahwa-furniture.js, the shishas from ahwa-shisha.js. People, TV and the things to do are in ahwa-people.js, ahwa-tv.js, mods/ahwa.js.
//   const A = await makeAhwa(parent, { F, S });   // F, S may be null
//   A.colliders (solid boxes), A.tables, A.spots, A.screens, A.update(night)
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { KERB } from './plan.js';

export const ROOM = { x0: 20, x1: 27, z0: -92.6, z1: -88.08, h: 3.35 };
// the ground the ahwa lives on (street.js clears the flower bed here) and the reach of the match crowd
export const AREA = { x0: 12, x1: 36.5, z0: -100.3, z1: -88 };
export const SCREEN = { x: 34.4, z: -97.6, yaw: -Math.PI / 2, scale: 1.9 };
const { sin, cos, PI, atan2, abs, max, min, floor, hypot } = Math;

// table centres; chairs as offsets from the centre. use: who sits there (people), free: the chair he can take
const T = (id, x, z, kind, chairs, use, o = {}) => ({ id, x, z, kind, chairs, use, variant: 0, ...o });
const E = [.56, 0], W = [-.56, 0], N = [0, .58], S = [0, -.58];
export const TABLES = [
  T('domino', 18.6, -96.6, 'table-square', [N, S, W], ['domino0', 'domino1', 'spare']),
  T('tawla', 25.4, -96.7, 'table-square', [N, S, E], ['tawla0', 'tawla1', 'spare']),
  T('smoke1', 15.1, -96.5, 'table-round', [E, W], ['smoker', 'talker']),
  T('front1', 22.0, -96.9, 'table-round', [E, W], ['smoker', 'free'], { variant: 1, spot: 'order' }),
  T('youth', 28.9, -96.8, 'table-square', [E, W, N], ['girl', 'lad', 'girl2']),
  T('paper', 31.9, -96.4, 'table-round', [W, N], ['paper', 'sipper'], { variant: 2, match: true }),
  T('stir', 17.3, -93.5, 'table-round', [E, W], ['stirrer', 'talker'], { match: true }),
  T('door', 20.0, -93.9, 'table-square', [W, S], ['smoker', 'free'], { variant: 1, spot: 'order' }),
  T('pair', 27.9, -93.8, 'table-round', [W, E], ['lad', 'girl']),
  T('corner', 30.9, -93.4, 'table-square', [W, E], ['smoker', 'talker'], { variant: 2 }),
  T('inL', 21.6, -90.4, 'table-round', [E, S], ['sipper', 'free'], { spot: 'order' }),
  T('inR', 25.3, -91.3, 'table-round', [W, E], ['talker', 'watcher'], { variant: 2, match: true }),
];
export const DOOR = { x: 23.4, z: -93 };                 // where the waiter comes out
export const NASBA = { x: 24.9, z: -88.62 };             // the counter at the back

const loader = () => { const c = (w, h) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return [e, e.getContext('2d')]; }; return c; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rg = (a, b) => a + (b - a) * rnd();
function tex(cv, srgb = true, repeat = true) { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// a normal map from a height canvas (white = high)
function normalFrom(cv, k = 2) {
  const w = cv.width, h = cv.height, s = cv.getContext('2d').getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'), d = g.createImageData(w, h), H = (x, y) => s[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = hypot(dx, dy, 1), i = (y * w + x) * 4; d.data[i] = (dx / l * .5 + .5) * 255; d.data[i + 1] = (dy / l * .5 + .5) * 255; d.data[i + 2] = (1 / l * .5 + .5) * 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return tex(o, false);
}
const speck = (g, w, h, n, a = .08) => { for (let i = 0; i < n; i++) { const v = rnd() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v * .9},${v * .75},${rnd() * a})`; const r = rg(.6, 2.4); g.fillRect(rnd() * w, rnd() * h, r, r); } };
const blotch = (g, x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

// ---------- painted surfaces
function paintPlaster() {                                 // 2 m x 2 m of old ochre wall paint over plaster
  const c = loader(), [a, g] = c(1024, 1024), [hc, h] = c(1024, 1024);
  g.fillStyle = '#c39a58'; g.fillRect(0, 0, 1024, 1024); h.fillStyle = '#808080'; h.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) blotch(g, rnd() * 1024, rnd() * 1024, rg(20, 130), rnd() < .5 ? 'rgba(96,62,26,A)' : 'rgba(232,203,140,A)', rg(.05, .16));
  for (let i = 0; i < 900; i++) { const x = rnd() * 1024, y = rnd() * 1024; blotch(h, x, y, rg(3, 16), rnd() < .5 ? 'rgba(60,60,60,A)' : 'rgba(190,190,190,A)', .22); }
  // drips, smoke staining near the top, peeled patches showing the older green paint and bare plaster
  for (let i = 0; i < 40; i++) { const x = rnd() * 1024, y = rnd() * 500, l = rg(60, 320); const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(80,50,22,.22)'); gr.addColorStop(1, 'rgba(80,50,22,0)'); g.fillStyle = gr; g.fillRect(x, y, rg(1.5, 7), l); }
  for (let i = 0; i < 15; i++) { const x = rnd() * 1024, y = rnd() * 1024, R = rg(12, 55), n = 15, pts = []; for (let k = 0; k < n; k++) { const q = k / n * PI * 2, r = R * rg(.45, 1.3); pts.push([x + cos(q) * r * 1.4, y + sin(q) * r * .8]); }
    for (const [ctx, col] of [[g, rnd() < .5 ? '#7f8f72' : '#b7ab95'], [h, '#3c3c3c']]) { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(70,45,20,.55)'; ctx.lineWidth = 2; ctx.stroke(); } }
  for (let i = 0; i < 16; i++) { let x = rnd() * 1024, y = rnd() * 1024; for (const ctx of [g, h]) { ctx.strokeStyle = 'rgba(40,26,12,.5)'; ctx.lineWidth = 1.2; } g.beginPath(); h.beginPath(); g.moveTo(x, y); h.moveTo(x, y); for (let k = 0; k < 14; k++) { x += rg(-14, 14); y += rg(2, 22); g.lineTo(x, y); h.lineTo(x, y); } g.stroke(); h.stroke(); }
  speck(g, 1024, 1024, 9000, .12);
  return { map: tex(a), normalMap: normalFrom(hc, 2.4) };
}
function paintTiles() {                                   // half-height wall tiles, 1.2 m square = 6 x 6 tiles of 20 cm
  const c = loader(), [a, g] = c(768, 768), [hc, h] = c(768, 768), [rc, r] = c(768, 768), s = 128;
  g.fillStyle = '#8d8272'; g.fillRect(0, 0, 768, 768); h.fillStyle = '#222'; h.fillRect(0, 0, 768, 768); r.fillStyle = '#eee'; r.fillRect(0, 0, 768, 768);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = i * s + 3, y = j * s + 3, w = s - 6, k = rg(-10, 10);
    g.fillStyle = `rgb(${226 + k},${216 + k},${188 + k})`; g.fillRect(x, y, w, w); h.fillStyle = '#c8c8c8'; h.fillRect(x, y, w, w); r.fillStyle = `rgb(${50 + k},${50 + k},${50 + k})`; r.fillRect(x, y, w, w);
    // a hand-painted blue and green star, quarter circles in the corners so four tiles make a rosette
    g.save(); g.translate(x + w / 2, y + w / 2); g.fillStyle = '#1f5a78'; g.beginPath(); for (let q = 0; q < 16; q++) { const R = q % 2 ? w * .14 : w * .34, an = q / 16 * PI * 2; q ? g.lineTo(cos(an) * R, sin(an) * R) : g.moveTo(R, 0); } g.fill();
    g.fillStyle = '#2f7a5a'; g.beginPath(); g.arc(0, 0, w * .13, 0, 7); g.fill(); g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(0, 0, w * .055, 0, 7); g.fill();
    g.strokeStyle = '#1f5a78'; g.lineWidth = 5; for (const [qx, qy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.arc(qx * w / 2, qy * w / 2, w * .23, 0, 7); g.save(); g.clip(); g.fillStyle = '#2f7a5a'; g.beginPath(); g.arc(qx * w / 2, qy * w / 2, w * .1, 0, 7); g.fill(); g.restore(); g.save(); g.beginPath(); g.rect(-w / 2, -w / 2, w, w); g.clip(); g.beginPath(); g.arc(qx * w / 2, qy * w / 2, w * .23, 0, 7); g.stroke(); g.restore(); }
    g.restore();
    if (rnd() < .16) { let px = x + rnd() * w, py = y; g.strokeStyle = 'rgba(60,45,30,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, py); for (let q = 0; q < 6; q++) { px += rg(-18, 18); py += w / 6; g.lineTo(px, py); } g.stroke(); }
    if (rnd() < .14) { const cx = x + (rnd() < .5 ? 0 : w), cy = y + (rnd() < .5 ? 0 : w); g.fillStyle = '#9a8a72'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (cx === x ? 1 : -1) * rg(10, 30), cy); g.lineTo(cx, cy + (cy === y ? 1 : -1) * rg(10, 30)); g.fill(); } }
  for (let i = 0; i < 90; i++) blotch(g, rnd() * 768, rnd() * 768, rg(20, 90), 'rgba(90,62,30,A)', rg(.03, .14));
  speck(g, 768, 768, 4000, .1);
  return { map: tex(a), normalMap: normalFrom(hc, 3), roughnessMap: tex(rc, false) };
}
function paintFloor() {                                   // old cement floor tiles, 1.6 m = 8 x 8, worn in the middle
  const c = loader(), [a, g] = c(1024, 1024), [hc, h] = c(1024, 1024), s = 128;
  h.fillStyle = '#333'; h.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * s, y = j * s, k = rg(-9, 9);
    g.fillStyle = `rgb(${186 + k},${171 + k},${146 + k})`; g.fillRect(x, y, s, s); h.fillStyle = '#b0b0b0'; h.fillRect(x + 2, y + 2, s - 4, s - 4);
    g.save(); g.translate(x + s / 2, y + s / 2); g.fillStyle = (i + j) % 2 ? '#7c4a38' : '#4c5a52'; g.beginPath(); g.moveTo(0, -s * .42); g.lineTo(s * .42, 0); g.lineTo(0, s * .42); g.lineTo(-s * .42, 0); g.fill();
    g.fillStyle = `rgb(${182 + k},${166 + k},${138 + k})`; g.beginPath(); g.arc(0, 0, s * .2, 0, 7); g.fill(); g.fillStyle = '#6b5a40'; g.fillRect(-7, -7, 14, 14); g.restore(); g.strokeStyle = 'rgba(70,55,40,.7)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, s - 2, s - 2); }
  speck(g, 1024, 1024, 26000, .22); for (let i = 0; i < 120; i++) blotch(g, rnd() * 1024, rnd() * 1024, rg(15, 100), rnd() < .6 ? 'rgba(60,42,24,A)' : 'rgba(215,200,170,A)', rg(.06, .2));
  return { map: tex(a), normalMap: normalFrom(hc, 1.5) };
}
function paintWood() {                                    // dark stained wood, grain along x
  const c = loader(), [a, g] = c(512, 256), [hc, h] = c(512, 256);
  g.fillStyle = '#5a3018'; g.fillRect(0, 0, 512, 256); h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 520; i++) { const y = rnd() * 256, x = rnd() * 512, l = rg(40, 300), light = rnd() < .45; g.strokeStyle = light ? `rgba(160,100,52,${rg(.1, .4)})` : `rgba(30,12,4,${rg(.15, .5)})`; g.lineWidth = rg(.6, 2.6); h.strokeStyle = light ? 'rgba(190,190,190,.35)' : 'rgba(40,40,40,.4)'; h.lineWidth = g.lineWidth; for (const ctx of [g, h]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + l * .3, y + rg(-4, 4), x + l * .6, y + rg(-4, 4), x + l, y); ctx.stroke(); } }
  for (let i = 0; i < 60; i++) blotch(g, rnd() * 512, rnd() * 256, rg(8, 40), 'rgba(190,150,100,A)', rg(.04, .18));
  speck(g, 512, 256, 2500, .14);
  return { map: tex(a), normalMap: normalFrom(hc, 1.6) };
}
function paintSign() {                                    // the hand-painted board, 5.4 x .9 m
  const c = loader(), [a, g] = c(1536, 256);
  g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, 1536, 256); g.strokeStyle = '#7a1c16'; g.lineWidth = 16; g.strokeRect(14, 14, 1508, 228); g.strokeStyle = '#1f5a48'; g.lineWidth = 6; g.strokeRect(34, 34, 1468, 188);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.font = '700 116px "Geeza Pro", "Noto Naskh Arabic", serif'; g.fillStyle = 'rgba(60,30,10,.45)'; g.fillText('قهوة المعلّم حسّان', 773, 112); g.fillStyle = '#8e1d14'; g.fillText('قهوة المعلّم حسّان', 768, 106);
  g.font = '700 46px "Geeza Pro", serif'; g.fillStyle = '#1f5a48'; g.fillText('شاي على ميه بيضا  •  شيشة  •  دومينو وطاولة', 768, 192);
  g.direction = 'ltr'; g.font = '600 34px Georgia, serif'; g.fillStyle = '#7a1c16'; g.save(); g.translate(150, 110); g.rotate(-.06); g.fillText('EST. 1962', 0, 0); g.restore();
  // a painted glass of tea at the right end
  g.save(); g.translate(1392, 118); g.fillStyle = '#9b3a10'; g.beginPath(); g.moveTo(-38, -34); g.lineTo(38, -34); g.lineTo(28, 62); g.lineTo(-28, 62); g.fill(); g.strokeStyle = '#3b2414'; g.lineWidth = 5; g.beginPath(); g.moveTo(-42, -62); g.lineTo(-28, 62); g.lineTo(28, 62); g.lineTo(42, -62); g.stroke(); g.strokeStyle = '#2f7a3a'; g.lineWidth = 8; g.beginPath(); g.moveTo(4, -30); g.lineTo(26, -84); g.stroke(); g.restore();
  for (let i = 0; i < 260; i++) blotch(g, rnd() * 1536, rnd() * 256, rg(3, 26), rnd() < .5 ? 'rgba(90,60,30,A)' : 'rgba(240,232,205,A)', rg(.1, .4)); speck(g, 1536, 256, 7000, .2);
  return tex(a, true, false);
}
function paintBoard() {                                   // the chalk price board
  const c = loader(), [a, g] = c(384, 512);
  g.fillStyle = '#1d2a24'; g.fillRect(0, 0, 384, 512); for (let i = 0; i < 70; i++) blotch(g, rnd() * 384, rnd() * 512, rg(20, 80), 'rgba(200,215,205,A)', rg(.02, .07));
  g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = '#f1ead8'; g.font = '700 56px "Geeza Pro", serif'; g.fillText('المشاريب', 192, 74); g.fillRect(70, 96, 244, 3);
  g.font = '600 42px "Geeza Pro", serif'; [['شاي', '١٠'], ['قهوة', '٢٠'], ['سحلب', '٢٥'], ['شيشة', '٣٥']].forEach(([n, p], i) => { g.textAlign = 'right'; g.fillText(n, 344, 178 + i * 82); g.textAlign = 'left'; g.fillText(p + ' ج', 40, 178 + i * 82); });
  return tex(a, true, false);
}
function paintCloth() {                                   // striped awning canvas, faded and streaked
  const c = loader(), [a, g] = c(512, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d9cbab' : '#7d2b22'; g.fillRect(i * 64, 0, 64, 256); g.fillStyle = 'rgba(40,70,50,.55)'; if (!(i % 2)) g.fillRect(i * 64 + 26, 0, 12, 256); }
  for (let y = 0; y < 256; y += 3) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y, 512, 1); } for (let x = 0; x < 512; x += 3) { g.fillStyle = 'rgba(255,240,210,.06)'; g.fillRect(x, 0, 1, 256); }
  for (let i = 0; i < 60; i++) { const x = rnd() * 512, l = rg(40, 200); const gr = g.createLinearGradient(0, 256 - l, 0, 256); gr.addColorStop(0, 'rgba(70,50,30,0)'); gr.addColorStop(1, 'rgba(70,50,30,.3)'); g.fillStyle = gr; g.fillRect(x, 256 - l, rg(2, 18), l); }
  for (let i = 0; i < 80; i++) blotch(g, rnd() * 512, rnd() * 256, rg(8, 50), rnd() < .5 ? 'rgba(235,220,190,A)' : 'rgba(60,40,20,A)', rg(.06, .2)); speck(g, 512, 256, 2500, .15);
  return tex(a);
}

function paintPane() {                                    // what shows through a window: the lit room, shelves of glasses, a hanging lamp
  const c = loader(), [a, g] = c(256, 384), gr = g.createLinearGradient(0, 0, 0, 384);
  gr.addColorStop(0, '#241a12'); gr.addColorStop(.45, '#5a3a1e'); gr.addColorStop(1, '#1c130c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
  blotch(g, 150, 118, 140, 'rgba(255,196,110,A)', .75); g.fillStyle = '#ffe3ae'; g.beginPath(); g.arc(150, 118, 9, 0, 7); g.fill(); g.fillStyle = '#1a100a'; g.fillRect(149, 0, 2, 108);
  for (const y of [210, 262]) { g.fillStyle = 'rgba(30,16,8,.85)'; g.fillRect(12, y, 232, 8); for (let x = 20; x < 232; x += rg(14, 24)) { const h = rg(14, 34); g.fillStyle = `rgba(${rg(20, 70)},${rg(14, 40)},${rg(8, 24)},.9)`; g.fillRect(x, y - h, rg(7, 13), h); g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(x + 1, y - h, 2, h); } }
  const sh = g.createLinearGradient(0, 0, 256, 384); sh.addColorStop(.25, 'rgba(190,215,225,0)'); sh.addColorStop(.38, 'rgba(190,215,225,.16)'); sh.addColorStop(.52, 'rgba(190,215,225,0)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 384);
  speck(g, 256, 384, 900, .12);
  return tex(a, true, false);
}

// ---------- geometry helpers: everything static is merged into one mesh per material
function bins() {
  const B = new Map();
  const add = (mat, geo) => { let a = B.get(mat); if (!a) B.set(mat, a = []); a.push(geo.index ? geo.toNonIndexed() : geo); return geo; };
  // a box whose uv is in metres / scale on every face
  const box = (mat, x, y, z, w, h, d, scale = 1, yaw = 0) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / scale + (x + z) / scale % 1, uv.getY(i) * dims[f][1] / scale + (y - h / 2) / scale); }
    if (yaw) g.rotateY(yaw); g.translate(x, y, z); return add(mat, g); };
  const build = (group, o = {}) => { for (const [mat, list] of B) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; m.castShadow = !mat.userData.noCast; m.matrixAutoUpdate = false; group.add(m); } };
  return { add, box, build };
}

export async function makeAhwa(parent, { F = null, S = null, pause = null } = {}) {
  const t0 = performance.now(), group = new THREE.Group(); group.name = 'ahwa'; parent.add(group);
  const colliders = [], col = (x0, x1, z0, z1, y1, y0 = KERB) => { const b = { x0, x1, z0, z1, y0, y1 }; colliders.push(b); return b; };
  const { x0, x1, z0, z1 } = ROOM, Y = KERB, B = bins();
  const std = o => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, ...o });
  const step = async f => { if (pause) await pause(); return f(); };   // one painting per frame: nothing may stall the game
  const P = await step(paintPlaster), TL = await step(paintTiles), FL = await step(paintFloor), WD = await step(paintWood);
  // inside, a little light of its own (no real lamps): the same picture, faintly, as if the bulbs lit it
  const lit = m => { m.emissive.set(0xffbc74); m.emissiveMap = m.map; return m; };
  const wall = lit(std({ map: P.map, normalMap: P.normalMap, roughness: .92 })), tiles = lit(std({ map: TL.map, normalMap: TL.normalMap, roughnessMap: TL.roughnessMap, roughness: 1 })),
    floorM = lit(std({ map: FL.map, normalMap: FL.normalMap, roughness: .72, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })), wood = lit(std({ map: WD.map, normalMap: WD.normalMap, roughness: .55 })),
    iron = std({ color: 0x2a2724, roughness: .5, metalness: .8 }), ceil = lit(std({ map: WD.map, color: 0x9a8a78, roughness: .9 }));
  floorM.userData.noCast = true; iron.userData.noCast = tiles.userData.noCast = true;   // thin or against the wall: no shadow worth a second drawing

  // ---- floor, with a stone step along the front
  { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 1.6, uv.getY(i) * (z1 - z0) / 1.6); g.translate((x0 + x1) / 2, Y + .012, (z0 + z1) / 2); B.add(floorM, g); }
  const stone = std({ color: 0xa4957c, roughness: .85, normalMap: P.normalMap }); B.box(stone, (x0 + x1) / 2, Y + .009, z0 - .08, x1 - x0, .018, .18, 1);
  // ---- walls: tiles to 1.25 m, a wooden ledge, worn paint above
  const TH = 1.25;
  const wallRun = (cx, cz, w, d) => { B.box(tiles, cx, Y + TH / 2, cz, w, TH, d, 1.2); B.box(wall, cx, Y + TH + (ROOM.h - TH) / 2, cz, w, ROOM.h - TH, d, 2); B.box(wood, cx, Y + TH + .02, cz, w + .03, .055, d + .03, 1); };
  wallRun((x0 + x1) / 2, z1 - .03, x1 - x0, .06);
  for (const x of [x0 + .09, x1 - .09]) { wallRun(x, (z0 + z1) / 2, .18, z1 - z0); col(x - .09, x + .09, z0, z1, ROOM.h); }
  // ---- roof with its beams
  B.box(ceil, (x0 + x1) / 2, Y + ROOM.h + .06, (z0 + z1) / 2 - .05, x1 - x0 + .12, .12, z1 - z0 + .1, 1.4);
  for (let x = x0 + .7; x < x1; x += 1.12) B.box(wood, x, Y + ROOM.h - .06, (z0 + z1) / 2, .1, .12, z1 - z0 - .06, 1);
  // ---- the wooden front: four posts, carved arches between them, a fascia, turned details
  const posts = [x0 + .1, x0 + 1.75, x1 - 1.75, x1 - .1], fz = z0 + .02;
  for (const x of posts) { B.box(wood, x, Y + 1.55, fz, .13, 3.1, .13, .8); B.box(wood, x, Y + .14, fz, .19, .28, .19, .8); for (const y of [1.02, 2.3, 2.38]) B.box(wood, x, Y + y, fz, .17, .045, .17, .8); }
  col(posts[0] - .08, posts[0] + .08, fz - .08, fz + .08, 3.2); for (const x of posts.slice(1, 3)) col(x - .08, x + .08, fz - .08, fz + .08, 3.2); col(posts[3] - .08, posts[3] + .08, fz - .08, fz + .08, 3.2);
  for (let i = 0; i < 3; i++) { const a = posts[i] + .065, b = posts[i + 1] - .065, w = b - a, rise = min(.55, w * .2), spring = 2.42, top = 3.08;
    const s = new THREE.Shape(); s.moveTo(a, top); s.lineTo(a, spring); // a pointed, scalloped arch
    const n = 24; for (let k = 1; k < n; k++) { const u = k / n, x = a + w * u, y = spring + rise * Math.pow(sin(PI * u), .7) + (u > .42 && u < .58 ? .07 * (1 - abs(u - .5) / .08) : 0) - .03 * abs(sin(u * PI * 9)); s.lineTo(x, y); }
    s.lineTo(b, spring); s.lineTo(b, top); s.closePath();
    for (const [dx, r] of [[.22, .075], [w - .22, .075], [.45, .045], [w - .45, .045]]) { const h = new THREE.Path(); h.absarc(a + dx, 2.91, r, 0, PI * 2, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 8 }); g.translate(0, Y, fz - .025); B.add(wood, g); }
  B.box(wood, (x0 + x1) / 2, Y + 3.2, fz, x1 - x0, .24, .14, 1); B.box(wood, (x0 + x1) / 2, Y + 3.36, fz - .05, x1 - x0 + .2, .07, .24, 1);
  // ---- the sign on top
  const signM = lit(std({ map: await step(paintSign), roughness: .7 })), signC = (x0 + x1) / 2;
  B.box(wood, signC, Y + 3.88, fz - .02, 5.56, 1.0, .07, 1);
  { const g = new THREE.PlaneGeometry(5.4, .9); g.rotateY(PI).translate(signC, Y + 3.88, fz - .062); B.add(signM, g); }
  for (const dx of [-2.4, 0, 2.4]) { B.box(iron, signC + dx, Y + 4.5, fz - .2, .025, .025, .34); B.box(iron, signC + dx, Y + 4.45, fz - .36, .16, .07, .1); }
  // ---- the awning: striped canvas on iron arms, scalloped valance
  const clothM = std({ map: await step(paintCloth), side: THREE.DoubleSide, roughness: .95 }); clothM.emissive.set(0x503020); clothM.emissiveMap = clothM.map;
  { const ax0 = x0 - .25, ax1 = x1 + .25, yA = Y + 3.12, yB = Y + 2.62, zA = fz - .1, zB = fz - 1.75, nx = 48, nz = 6;
    const pt = (i, k) => { const u = i / nx, v = k / nz, x = ax0 + (ax1 - ax0) * u; return [x, yA + (yB - yA) * v - .05 * sin(PI * v) * (1 + .5 * sin(u * PI * 8)) - .012 * sin(u * PI * 26) * v, zA + (zB - zA) * v]; };
    const pos = [], uv = []; const quad = (p, q, r, s, u0, u1, v0, v1) => { for (const [a, U, V] of [[p, u0, v0], [q, u1, v0], [r, u1, v1], [p, u0, v0], [r, u1, v1], [s, u0, v1]]) { pos.push(...a); uv.push(U, V); } };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) quad(pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), pt(i, k + 1), i / nx * 5, (i + 1) / nx * 5, 1 - k / nz * .8, 1 - (k + 1) / nz * .8);
    for (let i = 0; i < nx; i++) { const a = pt(i, nz), b = pt(i + 1, nz), d = i => .17 + .075 * abs(sin(i / nx * PI * 24)); quad(a, b, [b[0], b[1] - d(i + 1), b[2]], [a[0], a[1] - d(i), a[2]], i / nx * 5, (i + 1) / nx * 5, .2, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); B.add(clothM, g);
    for (const x of [ax0 + .06, x0 + 1.75, x1 - 1.75, ax1 - .06]) { const bar = new THREE.CylinderGeometry(.018, .018, 1.73, 6); bar.rotateX(atan2(zB - zA, yB - yA)); bar.translate(x, (yA + yB) / 2 - .07, (zA + zB) / 2); B.add(iron, bar); }
    const roll = new THREE.CylinderGeometry(.025, .025, ax1 - ax0, 8).rotateZ(PI / 2).translate((ax0 + ax1) / 2, yB - .01, zB); B.add(iron, roll); }
  // ---- the price board and a few things on the walls
  const boardM = lit(std({ map: await step(paintBoard), roughness: .85 }));
  { const g = new THREE.PlaneGeometry(.66, .88).rotateY(PI / 2).translate(x0 + .2, Y + 1.95, -91.4); B.add(boardM, g); B.box(wood, x0 + .185, Y + 1.95, -91.4, .02, .96, .74, .5); }

  // ---- strings of bulbs: along the awning and out to two poles by the walkway, with pools of warm light under them
  const bulbGlass = new THREE.MeshStandardMaterial({ color: 0xffe8c0, emissive: 0xffb24a, emissiveIntensity: 1.4, roughness: .3 }); bulbGlass.userData.noCast = true;
  const bulb = new THREE.SphereGeometry(.035, 7, 5).scale(1, 1.3, 1), cap = new THREE.CylinderGeometry(.018, .018, .04, 6), pools = [];
  const string = (a, b, sag, n) => { const pts = []; for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2); pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u)); }
    B.add(iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 4, .006, 4));
    for (let i = 1; i < n; i++) { const p = pts[i * 2]; B.add(iron, cap.clone().translate(p.x, p.y - .04, p.z)); B.add(bulbGlass, bulb.clone().translate(p.x, p.y - .095, p.z)); pools.push([p.x, p.z]); } };
  for (const [x, pz] of [[14.2, -97.9], [34.9, -99.25]]) { const ph = pz < -99 ? 4.5 : 3.3, g = new THREE.CylinderGeometry(.04, .055, ph, 8).translate(x, Y + ph / 2, pz); B.add(iron, g); col(x - .07, x + .07, pz - .07, pz + .07, ph + .1); B.box(iron, x, Y + .03, pz, .34, .06, .34); }
  string([x0 - .2, Y + 2.6, z0 - 1.75], [x1 + .2, Y + 2.6, z0 - 1.75], .1, 16);
  string([x0 - .2, Y + 3.05, z0 - .1], [14.2, Y + 3.25, -97.9], .42, 14); string([x1 + .2, Y + 3.05, z0 - .1], [34.9, Y + 4.45, -99.25], .2, 14);
  string([14.2, Y + 3.25, -97.9], [34.9, Y + 4.45, -99.25], .15, 30);
  string([x0 - .2, Y + 3.0, z0 - .2], [34.9, Y + 4.4, -99.25], .2, 22);
  // ---- the outsides of the two side walls, in the manner of the front: a second skin of masonry gives the arched windows a real reveal
  // (the room's own wall stays as it was behind it), with louvred shutters, stone sills and plinth, the fascia carried round, corner posts
  const paneM = std({ map: await step(paintPane), roughness: .25, metalness: .1 }); paneM.emissive.set(0xffffff); paneM.emissiveMap = paneM.map; paneM.userData.noCast = true;
  const shut = std({ color: 0x2f6a58, roughness: .62, normalMap: WD.normalMap }), sill = std({ color: 0xb6a58a, roughness: .8, normalMap: P.normalMap }), pipe = std({ color: 0x6d6a62, roughness: .55, metalness: .6 });
  // the shade that collects where the wall meets the pavement and under the cornice (there is no screen-space occlusion in the game)
  const aoTex = (() => { const c = loader(), [a, g] = c(8, 64), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(22,12,5,.62)'); gr.addColorStop(.45, 'rgba(22,12,5,.2)'); gr.addColorStop(1, 'rgba(22,12,5,0)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 64); return tex(a, true, false); })();
  const aoM = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), aoG = [];
  for (const sx of [-1, 1]) {
    const inner = sx < 0 ? x0 : x1, D = .12, face = inner + sx * D, zc = (z0 + z1) / 2, len = z1 - z0;
    // a box on this wall: u = along it (world z), v = height over the pavement, o = how far its middle stands out from the face
    const at = (mat, u, v, o, du, dv, dt, scale = 1) => B.box(mat, face + sx * o, Y + v, u, dt, dv, du, scale);
    const turned = (mat, u, v, o, du, dv, dt, rx = 0, rz = 0) => B.add(mat, new THREE.BoxGeometry(dt, dv, du).rotateX(rx).rotateZ(rz).translate(face + sx * o, Y + v, u));
    const arch = (p, c, hw, s0, sp, top) => { p.moveTo(c - hw, s0); p.lineTo(c + hw, s0); p.lineTo(c + hw, sp); p.quadraticCurveTo(c + hw, top - .08, c, top); p.quadraticCurveTo(c - hw, top - .08, c - hw, sp); p.lineTo(c - hw, s0); return p; };
    // a flat shape drawn in (z, y), given thickness and laid on the wall from `from` outwards
    const slab = (mat, shape, from, depth, scale, bevel = 0) => { const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 10 });
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / scale, uv.getY(i) / scale); g.rotateY(-PI / 2); g.translate(sx < 0 ? inner - from : inner + from + depth - bevel, 0, 0); return B.add(mat, g); };
    const WIN = [z0 + 1.15, z1 - 1.25], HW = .44, S0 = 1.46, SP = 2.36, TOP = 2.86;
    // dado, ledge and plaster of the new skin
    B.box(tiles, inner + sx * D / 2, Y + TH / 2, zc, D, TH, len, 1.2); B.box(wood, inner + sx * (D / 2 + .012), Y + TH + .02, zc, D + .03, .055, len + .02, 1);
    const up = new THREE.Shape(); up.moveTo(z0, Y + TH); up.lineTo(z1, Y + TH); up.lineTo(z1, Y + ROOM.h); up.lineTo(z0, Y + ROOM.h); up.lineTo(z0, Y + TH);
    for (const c of WIN) up.holes.push(arch(new THREE.Path(), c, HW, Y + S0, Y + SP, Y + TOP));
    slab(wall, up, 0, D, 2);
    for (let u = z0; u < z1 - .05; u += .565) at(sill, u + .28, .14, .02, .552, .28, .05); // plinth stones
    for (const c of WIN) {
      { const g = new THREE.PlaneGeometry(HW * 2 + .02, TOP - S0).rotateY(sx * PI / 2).translate(inner + sx * .006, Y + (S0 + TOP) / 2, c); B.add(paneM, g); }
      at(wood, c, (S0 + TOP) / 2, -.075, .045, TOP - S0, .03); at(wood, c, SP, -.075, HW * 2, .05, .034); at(wood, c, (S0 + SP) / 2, -.08, HW * 2, .03, .024);
      for (const q of [-.22, .22]) at(wood, c + q, (S0 + SP) / 2, -.085, .022, SP - S0, .018);
      for (const a of [-.75, .75]) turned(wood, c + Math.sin(a) * .2, SP + Math.cos(a) * .2, -.08, .022, .42, .02, a);
      const ring = arch(new THREE.Shape(), c, HW + .085, Y + S0 - .06, Y + SP, Y + TOP + .11); ring.holes.push(arch(new THREE.Path(), c, HW, Y + S0, Y + SP, Y + TOP)); slab(wood, ring, D, .045, 1, .008); // (the hole must stay inside the outline, or it is not cut)
      at(sill, c, S0 - .045, .05, HW * 2 + .24, .08, .14); at(sill, c, S0 - .12, .025, HW * 2 + .08, .07, .06);
      at(wood, c, TOP + .13, .035, .1, .13, .05); // keystone
      for (const d of [-1, 1]) { // shutters, swung back nearly flat, each a little ajar
        const h = c + d * (HW + .095), W = .36, mid = h + d * W / 2, lean = .035;
        for (const q of [0, W - .05]) at(shut, h + d * (q + .025), (S0 + SP) / 2, lean + q * .12, .05, SP - S0, .035);
        for (const v of [S0 + .035, (S0 + SP) / 2, SP - .035]) at(shut, mid, v, lean + .022, W - .08, .07, .032);
        for (let v = S0 + .11; v < SP - .08; v += .062) if (abs(v - (S0 + SP) / 2) > .05) turned(shut, mid, v, lean + .022, W - .09, .058, .011, 0, sx * .62);
        for (const v of [S0 + .16, SP - .16]) at(iron, h + d * .06, v, lean + .045, .14, .026, .006);
      }
    }
    // the fascia and cornice come round from the front, on small brackets
    at(wood, zc, 3.2, .02, len + .08, .24, .09); at(wood, zc, 3.36, .05, len + .2, .07, .17); at(wood, zc, 3.06, .012, len, .03, .03);
    for (let u = z0 + .2; u < z1 - .1; u += .34) { at(wood, u, 3.05, .045, .07, .06, .08); at(wood, u, 2.995, .028, .05, .05, .045); }
    // corner posts, matching those of the front
    for (const u of [z0 + .055, z1 - .08]) { at(wood, u, 1.55, .01, .13, 3.1, .13, .8); at(wood, u, .14, .01, .19, .28, .19, .8); for (const v of [1.02, 2.3, 2.38]) at(wood, u, v, .01, .17, .045, .17, .8); }
    // a lantern on an iron arm between the windows, and the rain pipe by the back corner
    const lu = (WIN[0] + WIN[1]) / 2;
    at(iron, lu, 2.86, .09, .022, .022, .18); turned(iron, lu, 2.78, .06, .016, .016, .17, 0, sx * .75); at(iron, lu, 2.82, .17, .012, .08, .012);
    at(bulbGlass, lu, 2.66, .17, .1, .17, .1); at(iron, lu, 2.765, .17, .15, .035, .15); at(iron, lu, 2.8, .17, .08, .035, .08); at(iron, lu, 2.56, .17, .11, .025, .11);
    for (const du of [-.052, .052]) for (const dx of [-.052, .052]) at(iron, lu + du, 2.66, .17 + dx, .01, .19, .01);
    pools.push([face + sx * .5, lu]);
    { const u = z1 - .25, g = new THREE.CylinderGeometry(.034, .034, 2.98, 10).translate(face + sx * .06, Y + 1.61, u); B.add(pipe, g);
      for (const v of [.55, 1.6, 2.7]) at(pipe, u, v, .045, .1, .035, .06); turned(pipe, u, .1, .1, .07, .15, .07, 0, sx * -.7); }
    // dark edge of each strip against the wall or the cornice (the canvas top is v = 1, which these rotations put there)
    aoG.push(new THREE.PlaneGeometry(len, .55).rotateX(-PI / 2).rotateY(sx * PI / 2).translate(face + sx * (.04 + .275), Y + .018, zc));
    aoG.push(new THREE.PlaneGeometry(len, .34).rotateY(sx * PI / 2).translate(face + sx * .004, Y + 3.08 - .17, zc));
    col(sx < 0 ? face - .06 : inner, sx < 0 ? inner : face + .06, z0, z1, ROOM.h);
  }
  B.build(group);
  { const m = new THREE.Mesh(mergeGeometries(aoG), aoM); m.renderOrder = 1; group.add(m); }
  // ---- the light of the bulbs, without a single lamp: one top-down picture of where it falls. The ground is brightened by it (times
  // what is already there, so the tiles keep their pattern) and lamp() lets furniture and people take it on their own colour.
  const LX = 11, LZ = -101, LW = 27, LD = 13;
  const lampTex = (() => { const c = loader(), [a, g] = c(LW * 12, LD * 12); g.fillStyle = '#000'; g.fillRect(0, 0, a.width, a.height); g.globalCompositeOperation = 'lighter';
    const at = (x, z, r, v) => blotch(g, (x - LX) * 12, (z - LZ) * 12, r * 12, 'rgba(255,255,255,A)', v);
    for (const [x, z] of pools) at(x, z, 1.7, .2); for (const [x, z] of [[21.6, -90.4], [23.4, -90], [25.2, -90.4]]) at(x, z, 2.4, .42); at(23.4, -92.8, 2.8, .34);
    for (const t of TABLES) at(t.x, t.z, 1.5, .28);
    return tex(a, false, false); })(); lampTex.flipY = false; lampTex.needsUpdate = true;
  const groundM = new THREE.MeshBasicMaterial({ map: lampTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  { const g = new THREE.PlaneGeometry(LW, LD).rotateX(-PI / 2), uv = g.attributes.uv, q = g.attributes.position; g.translate(LX + LW / 2, Y + .016, LZ + LD / 2); for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) - LX) / LW, (q.getZ(i) - LZ) / LD);
    for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(g, groundM); m.renderOrder = 0; group.add(m); } }
  const lampU = { uLamp: { value: lampTex }, uWarm: { value: new THREE.Vector3() }, uTv: { value: new THREE.Vector3() }, uScreen: { value: new THREE.Vector3(SCREEN.x - .1, Y + 2.9, SCREEN.z) } };
  function lamp(m) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
    m.onBeforeCompile = (sh, r) => { before?.call(m, sh, r); Object.assign(sh.uniforms, lampU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampW;').replace('#include <project_vertex>', '#include <project_vertex>\nvLampW = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampW; uniform sampler2D uLamp; uniform vec3 uWarm, uTv, uScreen;')
        .replace('#include <lights_physical_fragment>', `{ vec3 lw = vLampW, ln = inverseTransformDirection(normal, viewMatrix);
          float fall = texture2D(uLamp, (lw.xz - vec2(${LX}., ${LZ}.)) / vec2(${LW}., ${LD}.)).r * smoothstep(3.6, 1.4, lw.y);
          float face = .55 + .3 * max(ln.y, 0.) + .6 * max(0., dot(ln, normalize(vec3(23.4, 2.3, -91.) - lw)));
          vec3 sd = uScreen - lw; float tv = max(0., dot(ln, normalize(sd))) * smoothstep(17., 2., length(sd));
          totalEmissiveRadiance += diffuseColor.rgb * (uWarm * fall * face + uTv * tv); }
          #include <lights_physical_fragment>`); };
    m.customProgramCacheKey = () => key + '|ahwa-lamp'; m.needsUpdate = true;
  }
  // contact darkening under tables and chairs
  const shadeTex = (() => { const c = loader(), [a, g] = c(64, 64); blotch(g, 32, 32, 32, 'rgba(20,10,4,A)', .8); return tex(a, true, false); })();
  const shadeQ = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), shades = [];

  // ---------- the furniture
  const tables = [], free = [], stuff = {}, chairList = [];
  let out = null; // while set, what is placed belongs to a table that only stands out on match night
  const put = (kind, o) => { const h = F?.place(kind, o); if (h && out) out.things.push(h.hide(true)); return h; };
  const late = [];
  let n = 0;
  for (const t of TABLES) {
    const inside = t.z > ROOM.z0, y = inside ? Y + .012 : Y, top = y + (F?.kinds[t.kind].top ?? .71), o = { ...t, y, top, seats: [] }, from = colliders.length;
    out = t.match ? { t: o, things: [], cols: [] } : null; if (out) late.push(out);
    put(t.kind, { x: t.x, y, z: t.z, variant: t.variant, yaw: t.kind === 'table-round' ? n * 1.3 : (n % 3 - 1) * .04 });
    col(t.x - .28, t.x + .28, t.z - .28, t.z + .28, top, y);
    shades.push(shadeQ.clone().scale(1.15, 1, 1.15).translate(t.x, y + .006, t.z));
    t.chairs.forEach(([dx, dz], i) => {
      const wob = ((n * 7 + i * 13) % 9 - 4) * .025, x = t.x + dx + (dz ? wob * .4 : 0), z = t.z + dz + (dx ? wob * .4 : 0), yaw = atan2(t.x - x, t.z - z) + wob * .5, use = t.use[i];
      const h = put('chair', { x, y, z, yaw, variant: (n * 5 + i * 3) % 6 }), seat = { x, y, z, yaw, baseYaw: yaw, use, table: o, h, col: null };
      if (use !== 'free' && use !== 'spare') seat.col = col(x - .17, x + .17, z - .17, z + .17, y + .46, y);
      o.seats.push(seat); chairList.push(seat); shades.push(shadeQ.clone().scale(.7, 1, .7).translate(x, y + .007, z));
    });
    if (out) { out.cols = colliders.splice(from); out = null; }
    tables.push(o); n++;
  }
  { const m = new THREE.Mesh(mergeGeometries(shades), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; group.add(m); }
  // glasses, water, ashtrays: in front of whoever sits there
  for (const t of tables) for (const [i, s] of t.seats.entries()) {
    if (s.use === 'free' || s.use === 'spare' || t.id === 'domino' || t.id === 'tawla') continue;
    const dx = s.x - t.x, dz = s.z - t.z, l = hypot(dx, dz), ux = dx / l, uz = dz / l, at = (f, side) => ({ x: t.x + ux * f - uz * side, y: t.top, z: t.z + uz * f + ux * side });
    s.glass = at(.17, -.07); out = late.find(l => l.t === t) || null;
    s.glassH = put(s.use === 'girl' ? 'sahlab' : s.use === 'paper' ? 'coffee' : 'tea', { ...s.glass, yaw: i * 2.1, variant: i % 2 });
    if (i % 2 === 0) put('water', at(.14, .14));
    out = null;
  }
  for (const t of tables) if (t.id !== 'domino' && t.id !== 'tawla') { out = late.find(l => l.t === t) || null; put(t.id.length % 2 ? 'ashtray' : 'sugar', { x: t.x + .02, y: t.top, z: t.z + .03, yaw: 1 }); out = null; }
  for (const id of ['domino', 'tawla']) { const t = tables.find(t => t.id === id); put('tea', { x: t.x + .26, y: t.top, z: t.z + .27 }); put('water', { x: t.x - .27, y: t.top, z: t.z - .26 }); }
  // inside the room
  const iy = Y + .012;
  put('counter', { x: NASBA.x, y: iy, z: NASBA.z, yaw: PI }); col(NASBA.x - 1.3, NASBA.x + 1.3, NASBA.z - .36, NASBA.z + .36, iy + 1.05);
  put('shelves', { x: NASBA.x, y: iy + 1.45, z: z1 - .2, yaw: PI });
  put('mirror', { x: 20.95, y: iy + 1.5, z: z1 - .065, yaw: PI }); put('radio', { x: NASBA.x + .72, y: iy + 1.45 + (F?.kinds.shelves.h ?? 1.5), z: z1 - .2, yaw: PI + .1 });
  put('wallfan', { x: x0 + .18, y: iy + 2.45, z: -89.5, yaw: PI / 2 });
  for (const [i, [x, z, yaw, y]] of [[x0 + .19, -90.3, PI / 2, 1.75], [x0 + .19, -89.6, PI / 2, 1.55], [x1 - .19, -90, -PI / 2, 1.85], [x1 - .19, -90.7, -PI / 2, 1.6], [x1 - .19, -91.6, -PI / 2, 1.8], [23.1, z1 - .07, PI, 1.5]].entries()) put('frame', { x, y: iy + y, z, yaw, variant: i });
  for (const x of [21.6, 24.9]) put('bulb', { x, y: Y + ROOM.h - .1, z: -90.6, variant: x > 23 ? 1 : 0 });
  // the stacked spare chairs and the brazier by the front
  if (S) { S.addBrazier({ x: x1 - .55, y: Y, z: z0 - .55, yaw: -PI / 2 }); S.addRack({ x: x0 + .75, y: iy, z: -89.2, yaw: PI / 2, n: 4 }); }
  col(x1 - .82, x1 - .28, z0 - .82, z0 - .28, Y + .7); col(x0 + .45, x0 + 1.05, -89.85, -88.55, Y + .8);
  // the extra chairs of match night, in rows facing the big screen; hidden until then
  const extra = [];
  for (const [r, z] of [-98.55, -99.65].entries()) for (let i = 0; i < 11; i++) { const x = 16.6 + i * 1.32 + r * .6 + rg(-.28, .28), zz = z + rg(-.14, .14), yaw = atan2(SCREEN.x - x, SCREEN.z - zz) + rg(-.3, .3), h = put('chair', { x, y: Y, z: zz, yaw, variant: (i + r * 3) % 6 }); h?.hide(true); extra.push({ x, y: Y, z: zz, yaw, h, table: null }); }
  if (F) group.add(F.build());
  // ---------- the screens
  const screens = [];
  if (F?.tv) { const g = F.tv.group; g.position.set(22.55, iy + 2.3, z1 - .09); g.rotation.y = PI; group.add(g); screens.push(F.tv); }
  let big = null;
  if (F?.tvBig) { big = F.tvBig.group; big.position.set(SCREEN.x, Y, SCREEN.z); big.rotation.y = SCREEN.yaw; big.scale.setScalar(SCREEN.scale); group.add(big); screens.push(F.tvBig); }
  const bigCol = { x0: SCREEN.x - .3, x1: SCREEN.x + .3, z0: SCREEN.z - .8, z1: SCREEN.z + .8, y0: Y, y1: Y + 2.9 };

  // ---------- light that is only painted on: the tube over the nasba, and the sets throwing their picture on what is in front of them
  const tubeM = new THREE.MeshStandardMaterial({ color: 0xdfe8e4, emissive: 0xdcfff0, emissiveIntensity: .8, roughness: .3 });
  { const fix = new THREE.Mesh(new THREE.BoxGeometry(1.32, .045, .09), iron); fix.position.set(24.1, Y + ROOM.h - .42, z1 - .1); const tube = new THREE.Mesh(new THREE.CylinderGeometry(.019, .019, 1.2, 10).rotateZ(PI / 2), tubeM); tube.position.set(24.1, Y + ROOM.h - .46, z1 - .12); group.add(fix, tube); }
  const soft = (() => { const c = loader(), [a, g] = c(128, 128); blotch(g, 64, 64, 64, 'rgba(255,255,255,A)', 1); return tex(a, true, false); })();
  const glow = (color, w, h, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.set(rx, ry, 0, 'YXZ'); m.position.set(x, y, z); m.renderOrder = 3; group.add(m); return m.material; };
  const tubeWall = glow(0xcfeee0, 2.6, 1.5, 24.1, Y + ROOM.h - .55, z1 - .068, 0, PI), tubeFloor = glow(0xbfe0d4, 4.2, 2.8, 24, Y + .03, -89.8, -PI / 2, 0);

  let lastNight = -1;
  const api = {
    group, colliders, tables, chairs: chairList, extra, screens, big, lamp, buildMs: Math.round(performance.now() - t0),
    // the big screen and the extra chairs: out only on match night
    matchSet(on) { if (big) big.visible = on;
      for (const l of late) { for (const h of l.things) h.hide(!on); for (const c of l.cols) { const i = colliders.indexOf(c); if (on && i < 0) colliders.push(c); else if (!on && i >= 0) colliders.splice(i, 1); } } for (const c of extra) { c.h?.hide(!on); if (on && !c.col) c.col = col(c.x - .17, c.x + .17, c.z - .17, c.z + .17, Y + .46); else if (!on && c.col) { colliders.splice(colliders.indexOf(c.col), 1); c.col = null; } }
      const i = colliders.indexOf(bigCol); if (on && i < 0) colliders.push(bigCol); else if (!on && i >= 0) colliders.splice(i, 1); },
    update(night = .2, time = 0, live = false) { const f = .78 + .12 * sin(time * 7.3) + .1 * sin(time * 17.9) * sin(time * 2.7); lampU.uTv.value.set(.35, .55, 1).multiplyScalar(big?.visible && live ? (.2 + .8 * night) * f : 0); if (abs(night - lastNight) < .01) return;
      lampU.uWarm.value.set(1, .66, .36).multiplyScalar(.1 + 1.3 * night); groundM.color.setRGB(1, .7, .42).multiplyScalar(.06 + .56 * night);
      tubeWall.opacity = .05 + .2 * night; tubeFloor.opacity = .02 + .09 * night; tubeM.emissiveIntensity = .5 + 1.1 * night; lastNight = night; const e = .09 + .3 * night; for (const m of [wall, tiles, floorM, wood, ceil, boardM]) m.emissiveIntensity = e; signM.emissiveIntensity = .05 + .5 * night; clothM.emissiveIntensity = .12 + .5 * night; bulbGlass.emissiveIntensity = 1.1 + 2.6 * night; paneM.emissiveIntensity = .2 + .85 * night; },
  };
  api.matchSet(false); api.update();
  return api;
}
