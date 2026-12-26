// The building of Hagg Super & Sons: Sculta parts (web/parts/shop/place-*.glb) with textures drawn here, the plain walls, floor, glass and sign,
// what is solid, and the slots the goods are shown in. Local frame: x across the front, y up, z out of the front; the shop is x -6..6, z -8..0,
// and the horse yard lies beside it (x 6..10.5).
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const { PI, sin, cos, abs, max, min, round } = Math, TAU = PI * 2, DIR = '/web/parts/shop/';
const PARTS = ['front', 'crest', 'wood', 'counter', 'shelves', 'plinth', 'board', 'lamp', 'street'];
const rtl = s => '⁧' + s + '⁩', AR = '"Geeza Pro","Noto Naskh Arabic","Segoe UI",serif';

let seed = 91; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rx = 1, ry = 1, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const speck = (g, W, H, n, a, b, al, r = 2.2) => { for (let i = 0; i < n; i++) { const v = a + rnd() * (b - a) | 0; g.fillStyle = `rgba(${v},${v * .93 | 0},${v * .82 | 0},${al * rnd()})`; g.fillRect(rnd() * W, rnd() * H, r * (.4 + rnd()), r * (.4 + rnd())); } };

// ---------------------------------------------------------------- drawn textures (grey-ish where the colour comes from the material)
function stoneTex() { // ashlar, 2 m square: 6 courses with mortar, pits, and the grime that runs down old Cairo stone
  const [c, g] = canvas(1024, 1024); g.fillStyle = '#b9ab93'; g.fillRect(0, 0, 1024, 1024);
  for (let r = 0; r < 6; r++) { let x = -(r % 2) * 120; const y = r * 1024 / 6; while (x < 1024) { const w = 200 + rnd() * 140, v = 214 + rnd() * 34 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.fillRect(x + 4, y + 4, w - 8, 1024 / 6 - 8);
    g.fillStyle = 'rgba(255,250,235,.35)'; g.fillRect(x + 4, y + 4, w - 8, 3); g.fillStyle = 'rgba(80,60,40,.25)'; g.fillRect(x + 4, y + 1024 / 6 - 8, w - 8, 4); x += w; } }
  speck(g, 1024, 1024, 26000, 60, 230, .5, 3);
  for (let i = 0; i < 70; i++) { const x = rnd() * 1024, y = rnd() * 1024, l = 60 + rnd() * 260, gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(90,70,45,.17)'); gr.addColorStop(1, 'rgba(90,70,45,0)'); g.fillStyle = gr; g.fillRect(x, y, 3 + rnd() * 16, l); }
  return c;
}
function woodTex() { const [c, g] = canvas(512, 512); g.fillStyle = '#cfc2b4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) { const x = rnd() * 512, v = 70 + rnd() * 185 | 0; g.strokeStyle = `rgba(${v},${v * .85 | 0},${v * .7 | 0},${.1 + rnd() * .25})`; g.lineWidth = .6 + rnd() * 3; g.beginPath(); let px = x; g.moveTo(px, -10); for (let y = 0; y <= 522; y += 32) { px += (rnd() - .5) * 7; g.lineTo(px, y); } g.stroke(); }
  for (let i = 0; i < 9; i++) { const x = rnd() * 512, y = rnd() * 512; for (let k = 4; k > 0; k--) { g.strokeStyle = 'rgba(60,40,25,.28)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, k * 3, k * 9, 0, 0, TAU); g.stroke(); } }
  speck(g, 512, 512, 5000, 40, 255, .3); return c; }
function metalTex() { const [c, g] = canvas(512, 512); g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { const x = rnd() * 512, y = rnd() * 512, r = 8 + rnd() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(120,95,55,${.12 + rnd() * .2})`); gr.addColorStop(1, 'rgba(120,95,55,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 700; i++) { const x = rnd() * 512, y = rnd() * 512, l = 4 + rnd() * 26, a = rnd() * TAU; g.strokeStyle = rnd() < .5 ? 'rgba(255,255,255,.45)' : 'rgba(70,55,35,.2)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); }
  return c; }
function marbleTex() { const [c, g] = canvas(512, 512); g.fillStyle = '#efece6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { let x = rnd() * 512, y = rnd() * 512; g.strokeStyle = `rgba(120,112,104,${.12 + rnd() * .3})`; g.lineWidth = .5 + rnd() * 2.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += rnd() * 46 - 14; y += rnd() * 40 - 20; g.lineTo(x, y); } g.stroke(); }
  speck(g, 512, 512, 3000, 80, 220, .35); return c; }
function clothTex(base = '#e6ddca') { const [c, g] = canvas(256, 256); g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 3) { g.fillStyle = `rgba(90,70,45,${.1 + rnd() * .14})`; g.fillRect(i, 0, 1, 256); g.fillStyle = `rgba(255,250,235,${.1 + rnd() * .14})`; g.fillRect(0, i, 256, 1); } speck(g, 256, 256, 1600, 60, 240, .35); return c; }
function tileTex() { // Cairo cement tiles, 8 x 8 tiles of 20 cm
  const [c, g] = canvas(1024, 1024), S = 128;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = i * S, y = j * S, edge = i === 0 || j === 0 || i === 7 || j === 7; g.save(); g.translate(x + S / 2, y + S / 2);
    g.fillStyle = '#d8cdb4'; g.fillRect(-S / 2, -S / 2, S, S);
    for (let k = 0; k < 4; k++) { g.rotate(PI / 2); g.fillStyle = edge ? '#7a2e22' : '#1f5c5a'; g.beginPath(); g.moveTo(-64, -64); g.arc(-64, -64, 46, 0, PI / 2); g.fill(); g.fillStyle = '#d8cdb4'; g.beginPath(); g.arc(-64, -64, 24, 0, PI / 2); g.lineTo(-64, -64); g.fill(); g.fillStyle = edge ? '#1d2a44' : '#b9822f'; g.beginPath(); g.moveTo(0, -52); g.lineTo(11, -14); g.lineTo(0, -4); g.lineTo(-11, -14); g.fill(); }
    g.fillStyle = edge ? '#1d2a44' : '#8c3a26'; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * PI / 8, r = k % 2 ? 13 : 24; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); g.fillStyle = '#d8cdb4'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,30,20,.55)'; g.lineWidth = 2; g.strokeRect(-S / 2, -S / 2, S, S); g.restore(); }
  speck(g, 1024, 1024, 22000, 40, 235, .45, 3);
  for (let i = 0; i < 60; i++) { const x = rnd() * 1024, y = rnd() * 1024, r = 20 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,55,38,.13)'); gr.addColorStop(1, 'rgba(70,55,38,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  return c; }
function wallTex() { // inside: warm lime plaster over a panelled teal dado; 4 m wide x 4.6 m high
  const [c, g] = canvas(1024, 1178), H = 1178, dado = H - 1.15 / 4.6 * H; g.fillStyle = '#d9b77e'; g.fillRect(0, 0, 1024, H);
  for (let i = 0; i < 240; i++) { const x = rnd() * 1024, y = rnd() * H, r = 20 + rnd() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r), light = rnd() < .5; gr.addColorStop(0, light ? 'rgba(255,235,190,.22)' : 'rgba(150,105,55,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // a stencilled band of eight-point stars near the top
  g.fillStyle = '#8c3a26'; g.fillRect(0, 150, 1024, 8); g.fillRect(0, 250, 1024, 8); for (let x = 32; x < 1024; x += 64) { g.save(); g.translate(x, 204); g.fillStyle = '#1f5c5a'; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * PI / 8, r = k % 2 ? 15 : 29; g.lineTo(cos(a) * r, sin(a) * r); } g.fill(); g.fillStyle = '#c79a43'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.restore(); }
  g.fillStyle = '#1d504e'; g.fillRect(0, dado, 1024, H - dado); g.fillStyle = '#c79a43'; g.fillRect(0, dado - 9, 1024, 9);
  for (let x = 0; x < 1024; x += 128) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 12, dado + 24, 104, H - dado - 58); g.fillStyle = '#23605c'; g.fillRect(x + 18, dado + 30, 92, H - dado - 70); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 18, dado + 30, 92, 4); }
  speck(g, 1024, H, 16000, 50, 240, .3); return c; }
function khayamiyaTex(w = 1024, h = 512, scallop = false) { // tentmakers' appliqué: stars in squares, in the red, green and indigo of the Darb el-Ahmar stalls
  const [c, g] = canvas(w, h), S = 256;
  g.fillStyle = '#8f2318'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += S) for (let y = 0; y < h; y += S) { g.save(); g.translate(x + S / 2, y + S / 2);
    const star = (R, r, n, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = k * PI / n, q = k % 2 ? r : R; g.lineTo(cos(a) * q, sin(a) * q); } g.fill(); g.strokeStyle = '#efe3c4'; g.lineWidth = 3; g.closePath(); g.stroke(); };
    star(122, 92, 8, '#1d2a52'); star(92, 56, 8, '#efe3c4'); star(70, 46, 8, '#14614d'); star(44, 22, 8, '#d9962b'); star(20, 11, 4, '#8f2318');
    for (let k = 0; k < 4; k++) { g.rotate(PI / 2); g.fillStyle = '#d9962b'; g.beginPath(); g.moveTo(-128, -128); g.quadraticCurveTo(-72, -108, -128, -56); g.fill(); g.strokeStyle = '#efe3c4'; g.lineWidth = 3; g.stroke(); }
    g.restore(); }
  speck(g, w, h, 9000, 40, 255, .3); if (scallop) { g.globalCompositeOperation = 'destination-out'; for (let x = 0; x <= w; x += 64) { g.beginPath(); g.arc(x, h + 6, 34, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
  return c; }

// the painted board over the door
function signTex() {
  const [c, g] = canvas(2048, 232); const gr = g.createLinearGradient(0, 0, 0, 232); gr.addColorStop(0, '#0f4a47'); gr.addColorStop(1, '#0a2f2e'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 232);
  g.strokeStyle = '#d6a843'; g.lineWidth = 9; g.strokeRect(14, 14, 2020, 204); g.lineWidth = 3; g.strokeRect(30, 30, 1988, 172);
  const word = (t, x, y, size, font, col, dir, maxW) => { g.direction = dir; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px ${font}`; g.fillStyle = '#3a1607'; g.fillText(t, x + 5, y + 6, maxW); g.strokeStyle = '#5a2a0a'; g.lineWidth = 8; g.strokeText(t, x, y, maxW); g.fillStyle = col; g.fillText(t, x, y, maxW); };
  const star = (x, y, R) => { g.fillStyle = '#e8bd55'; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * PI / 8, q = k % 2 ? R * .5 : R; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.fill(); };
  word('الحاج سوبر وأولاده', 1400, 92, 112, AR, '#ffdf8a', 'rtl', 1150); word('كل اللي يلزم البطل · وعلى النوتة ممنوع', 1400, 178, 40, AR, '#f4ead0', 'rtl', 1100);
  word('HAGG SUPER & SONS', 440, 90, 78, 'Georgia,serif', '#ffdf8a', 'ltr', 700); word('HERO OUTFITTERS · SINCE LAST TUESDAY', 440, 168, 34, 'Georgia,serif', '#f4ead0', 'ltr', 700);
  g.fillStyle = '#d6a843'; g.fillRect(812, 40, 4, 152); star(814, 116, 30); star(70, 116, 26); star(1978, 116, 26);
  speck(g, 2048, 232, 3500, 60, 255, .22);
  return c;
}
function boardTex(lines, w = 512, h = 640, bg = '#1c2420') { // a chalk board
  const [c, g] = canvas(w, h); g.fillStyle = '#6b4423'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(22, 22, w - 44, h - 44); speck(g, w, h, 2500, 90, 200, .18);
  g.textAlign = 'center'; g.textBaseline = 'middle'; let y = 70; for (const [t, size, col, ar] of lines) { g.direction = ar ? 'rtl' : 'ltr'; g.font = `700 ${size}px ${ar ? AR : '"Segoe Print","Comic Sans MS",cursive'}`; g.fillStyle = col; y += size * .62; g.fillText(t, w / 2, y, w - 60); y += size * .78; }
  return c;
}
export function tagTex(item, owned, worn) {
  const [c, g] = canvas(384, 144); g.fillStyle = '#f3e7c8'; g.beginPath(); g.roundRect(2, 2, 380, 140, 14); g.fill(); g.strokeStyle = '#8a5a22'; g.lineWidth = 5; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1608'; g.direction = 'rtl'; g.font = `700 38px ${AR}`; g.fillText(item.ar, 192, 36, 360);
  g.direction = 'ltr'; g.font = '600 25px system-ui,sans-serif'; g.fillText(item.en, 192, 76, 360);
  g.font = '800 34px system-ui,sans-serif'; g.fillStyle = worn ? '#0d6b4a' : owned ? '#1d4f7a' : '#9a1f10'; g.fillText(worn ? 'WORN · لابسه' : owned ? 'YOURS · بتاعك' : item.price + ' EGP', 192, 115, 360);
  return c;
}

export async function makePlace(ctx, at) {
  const { city, S } = ctx, root = new THREE.Group(); root.name = 'hero-shop';
  const base = city.floor(at.x, at.z, 1), yaw = at.yaw, C = cos(yaw), N = sin(yaw); root.position.set(at.x, base, at.z); root.rotation.y = yaw; S.add(root);
  const world = (x, z) => [at.x + x * C + z * N, at.z - x * N + z * C]; // local -> world
  const loader = new GLTFLoader(), glb = {};
  await Promise.all(PARTS.map(async n => { const g = await loader.loadAsync(DIR + 'place-' + n + '.glb'); g.scene.updateMatrixWorld(true); const list = []; g.scene.traverse(o => { if (o.isMesh) list.push({ finish: o.material.name.replace(/_\d+$/, ''), geo: o.geometry.clone().applyMatrix4(o.matrixWorld) }); }); glb[n] = list; }));

  const T = { stone: tex(stoneTex()), wood: tex(woodTex()), metal: tex(metalTex()), marble: tex(marbleTex()), cloth: tex(clothTex()), khay: tex(khayamiyaTex()) };
  // finish -> [colour, roughness, metalness, texture, metres per repeat]
  const FIN = { stone: [0xe2cca0, .92, 0, 'stone', 2], stonedark: [0x9a8566, .94, 0, 'stone', 2], wood: [0x6b3c1f, .52, 0, 'wood', 1], wood2: [0x9a6233, .46, 0, 'wood', 1], brass: [0xe0b45a, .3, .92, 'metal', .7], iron: [0x2a2a2d, .5, .75, 'metal', .7],
    marble: [0xf0ebe0, .18, 0, 'marble', 1.2], red: [0x9c1a12, .62, 0, 'cloth', .3], teal: [0x14686a, .34, .1, 'metal', .5], steel: [0xc2c6cc, .28, .95, 'metal', .7], linen: [0xe0cfa8, .92, 0, 'cloth', .35], leather: [0x7a4222, .55, 0, 'cloth', .25], rope: [0xb99558, .9, 0, 'cloth', .12], glow: [0xffd08a, .4, 0, null, 1], paint: [0xefe6cc, .5, 0, 'cloth', .5] };
  const mats = {};
  // inside, the sun never reaches: a little of each surface's own colour glows back, the way a lit room bounces light
  const mat = (name, inside) => mats[name + (inside ? '+' : '')] ||= (() => { const [col, rough, metal, t] = FIN[name], map = t ? T[t] : null, m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, map });
    if (map && name !== 'glow') { m.bumpMap = map; m.bumpScale = metal > .5 ? .25 : .8; }
    if (name === 'glow') { m.emissive.set(0xffb060); m.emissiveIntensity = 2.4; } else if (inside) { m.emissive.set(col).multiply(new THREE.Color(0xffd9a8)); m.emissiveMap = map; m.emissiveIntensity = metal > .5 ? .16 : .3; m.envMapIntensity = metal > .5 ? 1.5 : 1; }
    else if (metal > .5) m.envMapIntensity = 1.6;
    return m; })();

  // ---- everything from the files is gathered by finish and merged: a handful of draw calls
  const bins = new Map();
  const uvBox = (g, s) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = abs(n.getX(i)), ay = abs(n.getY(i)), az = abs(n.getZ(i)); const u = ay > ax && ay > az ? p.getX(i) : ax > az ? p.getZ(i) : p.getX(i), v = ay > ax && ay > az ? p.getZ(i) : p.getY(i); uv[i * 2] = u / s; uv[i * 2 + 1] = v / s; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
  const put = (name, x, y, z, ry = 0, inside = false) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); for (const { finish, geo } of glb[name]) { let g = geo.clone(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); uvBox(g, FIN[finish]?.[4] || 1); g.applyMatrix4(M); const key = finish + (inside ? '+' : ''); (bins.get(key) || bins.set(key, []).get(key)).push(g); } };

  put('front', 0, 0, 0); put('wood', 0, 0, 0); put('crest', 0, 0, -.12);
  put('counter', 0, 0, -5.75, 0, true);
  for (const x of [-3.36, -1.12, 1.12, 3.36]) put('shelves', x, 0, -7.55, 0, true);
  const lampsAt = [[-3.6, -2.4], [3.6, -2.4], [-1.6, -5.3], [1.6, -5.3]]; for (const [x, z] of lampsAt) put('lamp', x, 4.62, z, 0, true);
  for (const x of [-2.5, 2.5]) put('lamp', x, 3.5, .5); // two lamps over the doorway outside
  put('street', 8.3, 0, -6.0);

  // ---- the slots the goods are shown in: { x, y, z (the middle of the thing), ry, w, h, d (the room there is), tag: [x, y, z] }
  const slots = { weapons: [], outfits: [], suits: [], horsegear: [] };
  const plinths = []; // [x, z] of those inside, for the solids
  const onPlinth = (list, x, z, ry, w, tag) => { put('plinth', x, 0, z, 0, true); plinths.push([x, z]); list.push({ x, y: .76 + w / 2, z, ry, w, h: w, d: w, floor: .76, tag }); };
  const onBoard = (list, s, y, z) => { put('board', s * 5.72, y, z, -s * PI / 2, true); list.push({ x: s * 5.45, y: y + .06, z, ry: -s * PI / 2, w: 1.1, h: .72, d: .45, tag: [s * 5.6, y - .4, z] }); };
  const Z = [-1.75, -3.3, -4.85, -6.4];
  // weapons (right side): plinths, then the wall (the window is a vitrine, below)
  for (const z of [-2.5, -4.1]) onPlinth(slots.weapons, 4.45, z, -PI / 2, .6, [4.18, .5, z]);
  for (const y of [1.55, 2.85]) for (const z of Z) onBoard(slots.weapons, 1, y, z);
  // outfits (left side): whole suits stand along the wall; the rest in the window, on plinths, on the wall above and on the counter
  for (const z of [-1.7, -2.85, -4.0, -5.15, -6.3, -7.0]) { const x = z < -6.9 ? -5.3 : -4.7; slots.suits.push({ x, y: .95, z, ry: PI / 2 - .25, w: 1.1, h: 1.82, d: 1.1, floor: .07, tag: [x + .52, .24, z] }); }
  for (const y of [2.42, 3.5]) for (const z of Z) onBoard(slots.outfits, -1, y, z);
  for (const z of [-2.25, -3.55, -4.85]) onPlinth(slots.outfits, -3.25, z, PI / 2, .5, [-2.97, .5, z]);
  onPlinth(slots.outfits, -3.25, -6.15, PI / 2, .5, [-2.97, .5, -6.15]); onPlinth(slots.outfits, -2.4, -6.6, 0, .5, [-2.4, .5, -6.32]);
  for (const x of [-.45, .5, 1.3, -1.25]) slots.outfits.push({ x, y: 1.26, z: -5.6, ry: 0, w: .36, h: .34, d: .36, floor: 1.09, tag: [x, .9, -5.28] });
  // two more whole suits on the right, past the weapons, and two spare accessory stands beside the counter
  for (const z of [-5.6, -6.85]) slots.suits.push({ x: 4.6, y: .95, z, ry: -PI / 2 + .25, w: 1.1, h: 1.82, d: 1.1, floor: .07, tag: [4.08, .24, z] });
  onPlinth(slots.outfits, 2.4, -6.6, 0, .5, [2.4, .5, -6.32]); onPlinth(slots.outfits, 2.4, -5.5, -PI / 2, .5, [2.12, .5, -5.5]);
  onPlinth(slots.outfits, -2.4, -5.5, PI / 2, .5, [-2.12, .5, -5.5]); onPlinth(slots.outfits, -3.25, -7.2, 0, .5, [-3.25, .5, -6.92]); // places for the ones the window stands used to hold
  // ---------- the vitrines: a lit velvet case behind each front window (its glass is the window), and glass cases round the
  // horse yard. All of it is merged by finish with the rest of the building; the glass is one mesh more, the velvet two.
  const panes = [], velvets = [], backs = [];
  const block = (finish, x, y, z, sx, sy, sz, inside = true) => { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); g.deleteAttribute('uv'); uvBox(g, FIN[finish]?.[4] || 1); g.translate(x, y, z); const key = finish + (inside ? '+' : ''); (bins.get(key) || bins.set(key, []).get(key)).push(g); };
  const velvet = (x, y, z, sx, sy, sz) => velvets.push(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
  const pane = (w, h, x, y, z, ry = 0, rx = 0) => panes.push(new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z));
  // a velvet topped stand on a brass stem, or a shelf on a bracket: what a thing is put down on
  const riser = (x, z, top, w = .46) => { block('wood', x, .9, z, w * .9, .06, w * .8); block('brass', x, (.9 + top) / 2, z, .05, top - .9, .05); velvet(x, top - .025, z, w, .05, w * .8); block('brass', x, top - .055, z, w + .02, .012, w * .8 + .02); };
  const shelfAt = (x, top) => { block('wood', x, top - .03, -.45, .8, .035, .5); velvet(x, top - .008, -.45, .76, .012, .46); block('brass', x, top - .03, -.19, .82, .045, .012); for (const dx of [-.34, .34]) block('brass', x + dx, top - .09, -.6, .02, .1, .2); };
  // id of the thing shown, where it stands (top of its stand), the room it has, and where its name card goes
  slots.show = [];
  const show = (id, x, floor, w, h, tagY) => slots.show.push({ id, x, y: floor, z: -.43, ry: 0, w, h, d: .44, floor, tag: [x, tagY, -.155] });
  for (const s of [-1, 1]) {
    const c = s * 4.04;
    backs.push(new THREE.PlaneGeometry(2.72, 2.24).translate(c, 1.95, -.72));
    velvet(c, .82, -.42, 2.72, .06, .62);
    for (const e of [-1.36, 1.36]) { block('wood', c + e, 1.95, -.43, .05, 2.3, .6); block('brass', c + e, 1.95, -.125, .035, 2.3, .02); }
    block('wood', c, 3.1, -.42, 2.78, .1, .66); block('brass', c, 3.04, -.12, 2.74, .03, .03); block('brass', c, .86, -.125, 2.74, .035, .025);
    block('glow', c, 3.035, -.22, 2.55, .018, .07);
  }
  // left: a suit on its form in the middle, helmets to one side, the chain and the cape to the other
  riser(-4.98, -.43, 1.22); shelfAt(-4.98, 2.14); riser(-3.1, -.43, 1.22); shelfAt(-3.1, 2.02);
  velvet(-4.04, .9, -.43, .8, .1, .46); block('brass', -4.04, .955, -.43, .84, .014, .5);
  show('suit_roman', -4.04, .96, 1.06, 1.95, .93);
  show('head_galea', -4.98, 1.22, .56, .66, 1.05); show('head_mamluk', -4.98, 2.14, .56, .72, 2.02);
  show('neck_chain', -3.1, 1.22, .5, .6, 1.05); show('back_hero', -3.1, 2.02, .6, .9, 1.9);
  // right: the weapons; the long staff stands the height of the case
  velvet(3.06, .9, -.43, .5, .1, .4); riser(4.04, -.43, 1.18, .7); shelfAt(4.04, 2.1); riser(5.0, -.43, 1.18); shelfAt(5.0, 2.1);
  show('nabbout', 3.06, .95, .7, 1.95, .93);
  show('koshari', 4.04, 1.18, .8, .72, 1.02); show('mizmar', 4.04, 2.1, .76, .76, 1.98);
  show('anbouba', 5.0, 1.18, .56, .76, 1.02); show('shibshib', 5.0, 2.1, .56, .66, 1.98);
  // the horse yard: the same case twelve times, down the far side and along the back, the front left open to walk in
  const cases = [[10.1, -.8], [10.1, -1.75], [10.1, -2.7], [10.1, -3.65], [10.1, -4.6], [10.1, -5.55], [10.1, -6.5], [9.0, -.8], [8.75, -7.25], [7.75, -7.25], [6.75, -7.25], [6.5, -5.75]];
  for (const [x, z] of cases) {
    block('wood', x, .21, z, .84, .42, .84, false); block('brass', x, .425, z, .86, .025, .86, false); block('wood2', x, .03, z, .88, .06, .88, false); velvet(x, .445, z, .76, .02, .76);
    for (const dx of [-.4, .4]) for (const dz of [-.4, .4]) block('brass', x + dx, .84, z + dz, .022, .82, .022, false);
    for (const d of [-.4, .4]) { block('brass', x, 1.26, z + d, .822, .028, .028, false); block('brass', x + d, 1.26, z, .028, .028, .822, false); }
    block('glow', x, 1.243, z - .34, .5, .012, .03, false);
    pane(.8, .82, x, .84, z + .4); pane(.8, .82, x, .84, z - .4, PI); pane(.8, .82, x + .4, .84, z, PI / 2); pane(.8, .82, x - .4, .84, z, -PI / 2); pane(.8, .8, x, 1.262, z, 0, -PI / 2);
    slots.horsegear.push({ x, y: .79, z, ry: z < -7 ? 0 : x > 10 ? -PI / 2 : 0, w: .72, h: .68, d: .72, floor: .46, tag: [x > 10 ? x - .44 : x, .25, x > 10 ? z : z + .44] });
  }

  for (const [key, list] of bins) { const inside = key.endsWith('+'), name = key.replace('+', ''), g = mergeGeometries(list, false); if (!g) continue; const m = new THREE.Mesh(g, mat(name, inside)); m.name = 'shop-' + key; m.castShadow = !inside; m.receiveShadow = !inside; root.add(m); }

  // ---- the plain surfaces
  const uvScale = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return g; };
  const add = (geo, m, x, y, z, ry = 0, o = {}) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = !!o.cast; mesh.receiveShadow = o.receive !== false; root.add(mesh); return mesh; };
  const lit = (map, k, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .9, emissive: 0xffdcae, emissiveMap: map, emissiveIntensity: k, ...o });
  const stoneOut = new THREE.MeshStandardMaterial({ color: 0xd9c294, map: T.stone, bumpMap: T.stone, bumpScale: 1.2, roughness: .93 });
  // the outer shell: sides and back in the same stone as the front
  for (const s of [-1, 1]) add(uvScale(new THREE.BoxGeometry(.24, 5.3, 7.9), 4, 2.6), stoneOut, s * 5.9, 2.65, -4.05, 0, { cast: true });
  add(uvScale(new THREE.BoxGeometry(12.04, 5.3, .24), 6, 2.6), stoneOut, 0, 2.65, -7.9, 0, { cast: true });
  add(uvScale(new THREE.BoxGeometry(12.1, .16, 8.1), 6, 4), stoneOut, 0, 4.72, -4.02, 0, { cast: true }); // the roof
  for (const s of [-1, 1]) add(uvScale(new THREE.BoxGeometry(.2, .36, 7.9), 4, .2), stoneOut, s * 5.92, 5.48, -4.05, 0, { cast: true });
  add(uvScale(new THREE.BoxGeometry(11.8, .36, .2), 6, .2), stoneOut, 0, 5.48, -7.92, 0, { cast: true });
  // inside: plaster walls, the tiled floor, a beamed ceiling
  const wallT = tex(wallTex()), wallM = lit(wallT, .34);
  for (const s of [-1, 1]) add(uvScale(new THREE.PlaneGeometry(7.8, 4.64), 7.8 / 4, 1), wallM, s * 5.77, 2.32, -3.9, -s * PI / 2, { receive: false });
  add(uvScale(new THREE.PlaneGeometry(11.54, 4.64), 11.54 / 4, 1), wallM, 0, 2.32, -7.77, 0, { receive: false });
  const tiles = tex(tileTex()); add(uvScale(new THREE.PlaneGeometry(11.6, 7.9).rotateX(-PI / 2), 11.6 / 1.6, 7.9 / 1.6), lit(tiles, .2, { roughness: .45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, .018, -3.88, 0, { receive: false });
  const beamM = lit(T.wood, .22, { color: 0x6b3c1f });
  add(uvScale(new THREE.PlaneGeometry(11.6, 7.8).rotateX(PI / 2), 5, 3), lit(T.wood, .16, { color: 0x4a2a16 }), 0, 4.63, -3.9, 0, { receive: false });
  for (let i = 0; i < 9; i++) add(uvScale(new THREE.BoxGeometry(.16, .2, 7.8), 1, 6), beamM, -5 + i * 1.25, 4.54, -3.9, 0, { receive: false });
  // a runner from the door to the counter, and the tentmakers' work: a hanging behind the counter, the awning over the door
  add(new THREE.PlaneGeometry(2.1, 4.2).rotateX(-PI / 2), lit(T.khay, .16, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, .028, -2.7, 0, { receive: false });
  add(uvScale(new THREE.PlaneGeometry(4.2, 1.15), 2.4, 1.3), lit(T.khay, .26), 0, 3.85, -7.72, 0, { receive: false });
  const awnC = khayamiyaTex(1024, 256), valC = khayamiyaTex(1024, 128, true), awnM = new THREE.MeshStandardMaterial({ map: tex(awnC, 1.4, 1), side: THREE.DoubleSide, roughness: .95 }), valM = new THREE.MeshStandardMaterial({ map: tex(valC, 1.4, 1), side: THREE.DoubleSide, roughness: .95, alphaTest: .5 });
  const AW = 4.9, awn = new THREE.PlaneGeometry(AW, 1.35, 24, 6); { const p = awn.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / AW, v = .5 - p.getY(i) / 1.35; p.setXYZ(i, p.getX(i), 3.62 - v * .42 - .05 * sin(PI * v) - .025 * abs(sin(u * PI * 6)) * v, .05 + v * 1.3); } awn.computeVertexNormals(); }
  add(awn, awnM, 0, 0, 0, 0, { cast: true });
  add(new THREE.PlaneGeometry(AW, .3), valM, 0, 3.05, 1.352);
  const poleM = mat('brass', false); for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.45, 8), poleM); rod.position.set(s * 2.42, 3.02, .68); rod.rotation.x = 1.18; root.add(rod); }
  // the sign, lit by itself a little so it reads at night
  const sign = tex(signTex()); add(new THREE.PlaneGeometry(10.94, 1.04), new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: .22, roughness: .55 }), 0, 4.435, .004);
  // boards with the house rules
  const chalk = (lines, x, y, z, ry, w, h, k = .28) => add(new THREE.PlaneGeometry(w, h), lit(tex(boardTex(lines, round(w * 640), round(h * 640))), k), x, y, z, ry, { receive: false });
  chalk([['قواعد المحل', 44, '#ffdf8a', 1], ['البطل اللي يكسر يدفع', 30, '#fff', 1], ['ممنوع الطيران جوه المحل', 30, '#fff', 1], ['الشبشب لا يُرد ولا يُستبدل', 30, '#ffb4a0', 1], ['', 10, '#fff'], ['You break it, you buy it.', 26, '#cfe8ff'], ['No flying indoors.', 26, '#cfe8ff'], ['Slippers: no returns.', 26, '#cfe8ff']], -2.9, 3.28, -7.76, 0, 1.15, 1.45);
  chalk([['عروض النهارده', 44, '#ffdf8a', 1], ['٢ كاب = كاب', 34, '#fff', 1], ['غسيل الدرع مجاناً', 30, '#fff', 1], ['(ببلاش يعني)', 26, '#9fe0c0', 1], ['', 10, '#fff'], ['Today: buy 2 capes,', 26, '#cfe8ff'], ['receive 2 capes.', 26, '#cfe8ff'], ['Armour polish: free*', 26, '#cfe8ff'], ['*bring your own polish', 20, '#cfe8ff']], 2.9, 3.28, -7.76, 0, 1.15, 1.45);
  // over each wall, what is there
  const head = (ar, en, x, y, z, ry) => { const [c, g] = canvas(1024, 160); g.fillStyle = '#0c3a38'; g.fillRect(0, 0, 1024, 160); g.strokeStyle = '#d6a843'; g.lineWidth = 7; g.strokeRect(8, 8, 1008, 144); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffdf8a'; g.direction = 'rtl'; g.font = `800 66px ${AR}`; g.fillText(ar, 512, 58, 980); g.direction = 'ltr'; g.font = '700 38px Georgia,serif'; g.fillStyle = '#f4ead0'; g.fillText(en, 512, 122, 980); const t = tex(c); return add(new THREE.PlaneGeometry(2.9, .45), lit(t, .5), x, y, z, ry, { receive: false }); };
  head('السلاح', 'WEAPONS (mostly legal)', 5.74, 3.86, -4.0, -PI / 2); head('اللبس والإكسسوارات', 'KITS & ACCESSORIES', -5.74, 4.27, -4.0, PI / 2);
  // the yard: swept sand, straw, and the board for the horse
  const [sc, sg] = canvas(512, 512); sg.fillStyle = '#b89a6a'; sg.fillRect(0, 0, 512, 512); speck(sg, 512, 512, 14000, 60, 235, .6, 3);
  for (let i = 0; i < 900; i++) { const x = rnd() * 512, y = rnd() * 512, a = rnd() * TAU, l = 8 + rnd() * 22; sg.strokeStyle = `rgba(${200 + rnd() * 45 | 0},${165 + rnd() * 40 | 0},${70 + rnd() * 30 | 0},.8)`; sg.lineWidth = 1.4; sg.beginPath(); sg.moveTo(x, y); sg.lineTo(x + cos(a) * l, y + sin(a) * l); sg.stroke(); }
  { const [fc, fg] = canvas(256, 256); fg.drawImage(sc, 0, 0, 256, 256); const g = new THREE.PlaneGeometry(4.6, 7.8, 8, 12).rotateX(-PI / 2); add(uvScale(g, 2.2, 3.7), new THREE.MeshStandardMaterial({ map: tex(sc), roughness: .97, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 8.35, .012, -3.95); }
  { const [c, g] = canvas(1024, 224); g.fillStyle = '#5a3418'; g.fillRect(0, 0, 1024, 224); speck(g, 1024, 224, 3000, 40, 220, .3); g.strokeStyle = '#d6a843'; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 204); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#ffdf8a'; g.font = `800 82px ${AR}`; g.fillText('قسم الحصان', 512, 80, 980); g.direction = 'ltr'; g.fillStyle = '#f4ead0'; g.font = '700 44px Georgia,serif'; g.fillText('HORSE FITTING · NO BITING THE STAFF', 512, 170, 980);
    add(new THREE.PlaneGeometry(3.2, .7), new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(c), emissive: 0xffffff, emissiveIntensity: .15, roughness: .7 }), 6.04, 3.3, -3.9, PI / 2); }
  // a low round dais under each suit
  { const g = new THREE.CylinderGeometry(.46, .5, .07, 28), m = lit(T.wood, .22, { color: 0x6b3c1f, roughness: .5 }), ringG = new THREE.TorusGeometry(.45, .012, 8, 40).rotateX(PI / 2); for (const sl of slots.suits) { add(g, m, sl.x, .035, sl.z); add(ringG, mat('brass', true), sl.x, .072, sl.z); } }
  // the velvet of the cases, lit from the top; then all the glass, in one piece, drawn after everything behind it
  { const [c, g] = canvas(256, 256); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#a8323f'); gr.addColorStop(.18, '#7a1a2a'); gr.addColorStop(1, '#2a060e'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); speck(g, 256, 256, 2600, 10, 90, .18);
    add(mergeGeometries(backs), lit(tex(c), .55, { roughness: 1 }), 0, 0, 0, 0, { receive: false });
    add(mergeGeometries(velvets), new THREE.MeshStandardMaterial({ color: 0x5c1220, roughness: .96, map: T.cloth, emissive: 0x5c1220, emissiveIntensity: .28 }), 0, 0, 0, 0, { receive: false }); }
  const [gc, gg] = canvas(256, 256); gg.fillStyle = 'rgba(255,255,255,.3)'; gg.fillRect(0, 0, 256, 256);
  for (const [x, w, a] of [[30, 34, .75], [80, 8, .6], [190, 16, .5]]) { gg.fillStyle = `rgba(255,255,255,${a})`; gg.beginPath(); gg.moveTo(x, 256); gg.lineTo(x + w, 256); gg.lineTo(x + w + 90, 0); gg.lineTo(x + 90, 0); gg.fill(); }
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6e4, map: tex(gc), roughness: .04, metalness: .25, transparent: true, opacity: .2, envMapIntensity: 2.4, depthWrite: false });
  for (const s of [-1, 1]) pane(2.72, 2.86, s * 4.04, 2.1, -.1);
  add(mergeGeometries(panes), glass, 0, 0, 0, 0, { receive: false }).renderOrder = 3;
  // pools of lamp light on the floor, instead of real lamps (which would cost every material in the city)
  const [pc, pg] = canvas(128, 128); { const gr = pg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,190,110,.9)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); pg.fillStyle = gr; pg.fillRect(0, 0, 128, 128); }
  const pool = new THREE.MeshBasicMaterial({ map: tex(pc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .16, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  for (const [x, z] of lampsAt) add(new THREE.PlaneGeometry(3, 3).rotateX(-PI / 2), pool, x, .035, z, 0, { receive: false });

  // ---- what is solid
  const solids = [], solid = city.solid ? city.solid.bind(city) : ownSolids(city);
  const box = (x, z, sx, sz, y0, y1) => { const [wx, wz] = world(x, z); solids.push(solid(wx, wz, sx, sz, base + y0, base + y1, yaw)); };
  for (const s of [-1, 1]) { box(s * 5.9, -4, .3, 8, 0, 5.3); box(s * 5.72, -.03, .56, .42, 0, 3.6); box(s * 2.42, -.03, .46, .42, 0, 3.6); box(s * 4.04, -.1, 2.8, .2, 0, 3.6);
    box(s * 4.04, -.45, 2.8, .66, 0, 3.0); }
  for (const [x, z] of plinths) if (z < -1) box(x, z, .46, .46, 0, .78);
  for (const sl of slots.suits) box(sl.x, sl.z, .6, .6, 0, 1.8); box(5.5, -4.1, .5, 6.4, 0, 1.1); 
  box(0, -7.9, 12, .26, 0, 5.3); box(0, -7.55, 8.9, .5, 0, 2.95); box(0, -5.75, 3.34, .86, 0, 1.08);
  box(0, -.08, 12.1, .4, 3.55, 5.3); box(0, -4.02, 12.1, 8.1, 4.64, 5.3); // lintel and sign, then the roof (he can stand on it)
  box(8.3, -6, 2.5, .16, 0, 1.0); box(8.3, -6.45, 1.3, .46, 0, .42);
  for (const sl of slots.horsegear) box(sl.x, sl.z, .86, .86, 0, 1.28);

  return { root, base, world, yaw, slots, mats, solids, tex: T,
    // a tag or two changes when he buys
    local(wx, wz) { const dx = wx - at.x, dz = wz - at.z; return [dx * C - dz * N, dx * N + dz * C]; },
  };
}

// The city players get (town-ready) has no city.solid yet and keeps its grid of boxes to itself, so the shop holds its own
// boxes and answers for them on top of the city's: walking into them, standing on them, and the camera's line of sight.
function ownSolids(city) {
  const list = [], { min, max, abs, cos, sin, sqrt } = Math, solve = city.solve, floor = city.floor, ray = city.ray;
  city.solve = function (x, z, r, y0, y1) {
    const o = solve.call(city, x, z, r, y0, y1);
    for (let it = 0; it < 2; it++) for (const b of list) {
      if (b.y0 > y1 || b.y1 < y0 + .42) continue;
      const nx = min(b.x1, max(b.x0, o.x)), nz = min(b.z1, max(b.z0, o.z)), dx = o.x - nx, dz = o.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = sqrt(d2); o.x = nx + dx / d * r; o.z = nz + dz / d * r; continue; }
      const w = o.x - b.x0, e = b.x1 - o.x, n = o.z - b.z0, s = b.z1 - o.z, m = min(w, e, n, s); // inside it: out by the nearest face
      if (m === w) o.x = b.x0 - r; else if (m === e) o.x = b.x1 + r; else if (m === n) o.z = b.z0 - r; else o.z = b.z1 + r;
    }
    return o;
  };
  city.floor = function (x, z, y, r = .16) {
    let f = floor.call(city, x, z, y, r);
    for (const b of list) if (b.y1 <= y + .42 && b.y1 > f && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) f = b.y1;
    return f;
  };
  city.ray = function (ax, ay, az, bx, by, bz, pad = .18) {
    let best = ray.call(city, ax, ay, az, bx, by, bz, pad);
    const o = [ax, ay, az], d = [bx - ax, by - ay, bz - az];
    for (const b of list) {
      if (b.x1 - b.x0 < .8 && b.z1 - b.z0 < .8) continue; // posts do not stop the camera, as in the city
      const lo = [b.x0 - pad, b.y0, b.z0 - pad], hi = [b.x1 + pad, b.y1 + pad, b.z1 + pad]; let t0 = 0, t1 = best, hit = true;
      for (let i = 0; i < 3 && hit; i++) {
        if (abs(d[i]) < 1e-9) { hit = o[i] >= lo[i] && o[i] <= hi[i]; continue; }
        let a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i]; if (a > c) [a, c] = [c, a];
        t0 = max(t0, a); t1 = min(t1, c); hit = t0 <= t1;
      }
      if (hit && t0 > 0) best = min(best, t0);
    }
    return best;
  };
  return (x, z, sx, sz, y0, y1, yaw = 0) => {
    const c = abs(cos(yaw)), s = abs(sin(yaw)), hx = (sx * c + sz * s) / 2, hz = (sx * s + sz * c) / 2, b = { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0, y1 };
    list.push(b); return b;
  };
}
