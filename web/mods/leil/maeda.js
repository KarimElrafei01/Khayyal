// The tables of mercy (Maedat el Rahman) on the square: a tentmakers' cloth marquee with lights and a banner, two long rows of
// covered trestle tables (one with benches, one with plastic chairs), an iftar laid at every seat, volunteers and guests.
// Modelled in Sculta (web/parts/ramadan/src/maeda-*.sculta). Ramadan only: make(ctx, clock) -> set(on), step, draw.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas, loadKit, instances } from './ramadan-kit.js';

// A volunteer's walk, both forearms out under a tray. It only takes if this file is imported before the city bakes its clips
// (from the top of leil.js); otherwise they walk with the ordinary walk.
if (globalThis.KH_TOWN) try {
  const { CLIPS, clipNames, clipIndex } = await import(`../../${globalThis.KH_TOWN}/people-clips.js`);
  if (!CLIPS.maedacarry) { CLIPS.maedacarry = { ...CLIPS.walkS, f: u => ({ ...CLIPS.walkS.f(u), Lux: .2, Luy: -.93, Luz: .24, Llx: -.14, Lly: .04, Llz: .99, Lc: .5, Rux: .2, Ruy: -.93, Ruz: .24, Rlx: -.14, Rly: .04, Rlz: .99, Rc: .5 }) }; clipIndex.maedacarry = clipNames.length; clipNames.push('maedacarry'); }
} catch (e) { console.warn('maeda: carry pose left out', e.message); }

const { sin, cos, PI, min, max, abs, floor, hypot, sign } = Math, TAU = PI * 2;
export const SITES = [{ x: -21.5, z: -98.75 }, { x: -46.5, z: -98.75 }];
// The square's cross path is 3 m wide (z -100.25..-97.25) between raised lawn beds with a clipped hedge .44 m inside each. So
// each table stands right over the hedge (hidden under the cloth), its inner seats on the path and its outer seats on the lawn.
const UNITS = 5, LEN = UNITS * 2.2, ROW = 1.94, BENCH = .62, CHAIR = .66, PER = 14, HX = 6.7, HZ = 3.4, EAVE = 3.05, RIDGE = 4.05, LAWN = .14;
const rand = k => () => (k = (k * 16807) % 2147483647) / 2147483647;
const tex = (w, h, draw, o) => canvas(w, h, draw, o);

// ---------------------------------------------------------------- textures
function textures() {
  const r = rand(4211), speck = (g, w, h, n, cols, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[floor(r() * cols.length)]; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * TAU); g.fillRect(0, 0, a + r() * a, b); g.restore(); } };
  const blot = (g, w, h, n, col, s0, s1) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = s0 + r() * s1, gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); } };
  // These multiply the model's own colour, so they stay near white where nothing happens
  const rice = tex(256, 256, (g, w, h) => { g.fillStyle = '#d9d5ca'; g.fillRect(0, 0, w, h); speck(g, w, h, 2400, ['#ffffff', '#fffaf0', '#f4ecd8', '#bdb49c'], 5, 2.2); speck(g, w, h, 60, ['#b8741c', '#8a5a14'], 5, 1.6); });
  const chicken = tex(256, 256, (g, w, h) => { g.fillStyle = '#f2e6d4'; g.fillRect(0, 0, w, h); blot(g, w, h, 70, 'rgba(120,45,8,.55)', 6, 24); blot(g, w, h, 30, 'rgba(45,14,4,.6)', 3, 10); blot(g, w, h, 26, 'rgba(255,205,110,.6)', 4, 14); speck(g, w, h, 500, ['#5c3a12', '#3f5a14', '#8a2a0a'], 2, 1.4); });
  const bread = tex(256, 256, (g, w, h) => { g.fillStyle = '#efe4d2'; g.fillRect(0, 0, w, h); blot(g, w, h, 45, 'rgba(120,70,25,.5)', 6, 22); blot(g, w, h, 16, 'rgba(60,30,10,.65)', 3, 10); blot(g, w, h, 30, 'rgba(255,246,225,.8)', 4, 16); speck(g, w, h, 900, ['#c9a46c', '#fff4dc'], 2, 2); });
  const wood = tex(512, 256, (g, w, h) => { g.fillStyle = '#d6cab8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { const y = r() * h, ph = r() * 9, a = 1 + r() * 4; g.strokeStyle = `rgba(60,34,14,${.06 + r() * .24})`; g.lineWidth = .6 + r() * 2; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + sin(x / w * TAU + ph) * a); g.stroke(); } blot(g, w, h, 26, 'rgba(50,30,16,.3)', 4, 26); blot(g, w, h, 20, 'rgba(255,244,222,.4)', 6, 22); });
  return { rice, chicken, bread, wood };
}
// Khayameya: the tentmakers' printed cloth. Big eight-point medallions between narrow bands, on red.
const RED = '#8f1f1c', NAVY = '#17305c', CREAM = '#e8dbba', GREEN = '#1d6247', GOLD = '#d39a2c';
function star(g, x, y, n, r0, r1, col, rot = 0) { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = rot + k * PI / n, rr = k % 2 ? r1 : r0; g.lineTo(x + cos(a) * rr, y + sin(a) * rr); } g.closePath(); g.fill(); }
function medallion(g, x, y, s) {
  star(g, x, y, 16, s, s * .86, CREAM); star(g, x, y, 16, s * .84, s * .74, NAVY); star(g, x, y, 8, s * .72, s * .5, GOLD); star(g, x, y, 8, s * .56, s * .4, RED, PI / 8);
  for (let k = 0; k < 8; k++) { const a = k * PI / 4; g.fillStyle = GREEN; g.beginPath(); g.ellipse(x + cos(a) * s * .3, y + sin(a) * s * .3, s * .17, s * .075, a, 0, TAU); g.fill(); }
  star(g, x, y, 8, s * .2, s * .1, CREAM); g.fillStyle = NAVY; g.beginPath(); g.arc(x, y, s * .06, 0, TAU); g.fill();
}
function khayameya(g, w, h) {
  g.fillStyle = RED; g.fillRect(0, 0, w, h);
  const c = w / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) medallion(g, c * i + c / 2, c * j + c / 2, c * .41);
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) { const x = c * i, y = c * j; star(g, x, y, 4, c * .26, c * .09, NAVY); star(g, x, y, 4, c * .19, c * .065, CREAM); star(g, x, y, 4, c * .11, c * .045, GREEN, PI / 4);
    for (const [dx, dy] of [[c / 2, 0], [0, c / 2]]) { star(g, x + dx, y + dy, 4, c * .1, c * .035, GOLD); } }
  g.strokeStyle = 'rgba(232,219,186,.75)'; g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.strokeRect(c * i - 1, -4, 2, h + 8); g.strokeRect(-4, c * i - 1, w + 8, 2); }
  const r = rand(77); g.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 2200; i++) g.fillRect(r() * w, r() * h, 1, 3 + r() * 9);
}
// one wall panel: columns at the sides, a pointed arch with a medallion in it, bands above and below, a dusty hem
function panel(g, w, h) {
  g.fillStyle = RED; g.fillRect(0, 0, w, h);
  const band = (y, t, a, b) => { g.fillStyle = a; g.fillRect(0, y, w, t); g.fillStyle = b; for (let x = t / 2; x < w; x += t) star(g, x, y + t / 2, 4, t * .46, t * .17, b); };
  band(8, 34, NAVY, CREAM); band(48, 20, CREAM, GREEN); band(h - 110, 20, CREAM, RED); band(h - 84, 40, NAVY, GOLD);
  for (const x of [0, w - 34]) { g.fillStyle = CREAM; g.fillRect(x, 74, 34, h - 190); g.fillStyle = NAVY; g.fillRect(x + 4, 74, 26, h - 190); for (let y = 96; y < h - 130; y += 34) star(g, x + 17, y, 8, 12, 6, (y / 34 | 0) % 2 ? GOLD : CREAM); }
  const arch = (in_, col) => { const l = 46 + in_, r = w - 46 - in_, base = h - 120 - in_, sp = h * .34; g.fillStyle = col; g.beginPath(); g.moveTo(l, base); g.lineTo(l, sp); g.bezierCurveTo(l, sp - h * .14 + in_, w * .42, h * .17 + in_, w / 2, 84 + in_ * 1.6); g.bezierCurveTo(w * .58, h * .17 + in_, r, sp - h * .14 + in_, r, sp); g.lineTo(r, base); g.closePath(); g.fill(); };
  arch(0, CREAM); arch(9, GREEN); arch(22, GOLD); arch(27, NAVY);
  medallion(g, w / 2, h * .43, w * .27); medallion(g, w / 2, h * .7, w * .14);
  for (const [dx, dy] of [[-.2, .28], [.2, .28], [-.24, .61], [.24, .61], [-.24, .74], [.24, .74]]) { star(g, w / 2 + dx * w, h * dy, 8, 17, 8, CREAM); star(g, w / 2 + dx * w, h * dy, 8, 9, 4, RED); }
  const r = rand(91); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 4200; i++) g.fillRect(r() * w, r() * h, 1, 3 + r() * 9);
  const dust = g.createLinearGradient(0, h - 120, 0, h); dust.addColorStop(0, 'rgba(120,96,70,0)'); dust.addColorStop(1, 'rgba(96,76,54,.55)'); g.fillStyle = dust; g.fillRect(0, h - 120, w, 120);
  g.fillStyle = 'rgba(20,8,6,.35)'; g.fillRect(0, 0, 2, h); g.fillStyle = 'rgba(255,240,220,.18)'; g.fillRect(3, 0, 2, h);
}
function ceiling(g, w, h) {
  g.fillStyle = '#9a2b22'; g.fillRect(0, 0, w, h); medallion(g, w / 2, h / 2, w * .3);
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) medallion(g, x, y, w * .17);
  g.strokeStyle = CREAM; g.lineWidth = 7; g.strokeRect(0, 0, w, h); g.strokeStyle = NAVY; g.lineWidth = 3; g.strokeRect(12, 12, w - 24, h - 24);
  const r = rand(17); g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 2600; i++) g.fillRect(r() * w, r() * h, 1, 3 + r() * 9);
}
// a reed mat for the aisle
function reed(g, w, h) { const r = rand(5); g.fillStyle = '#b4975c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(${60 + r() * 60},${45 + r() * 40},20,${.25 + r() * .3})`; g.fillRect(0, y, w, 1.5); } for (let x = 0; x < w; x += 22) { g.fillStyle = 'rgba(80,55,28,.55)'; g.fillRect(x, 0, 2, h); }
  for (const y of [10, 26, h - 30, h - 14]) { g.fillStyle = y % 4 ? '#7a2a20' : '#2a4a38'; g.fillRect(0, y, w, 6); } }
const shade = (g, w, h) => { g.clearRect(0, 0, w, h); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(16, 16, w - 32, h - 32); g.filter = 'none'; };
// the scalloped edge that hangs all round (cut out with alphaTest)
function valance(g, w, h) {
  g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * .62);
  for (let i = 4; i > 0; i--) { const x = i * w / 4; g.quadraticCurveTo(x - w / 16, h * 1.02, x - w / 8, h * .99); g.quadraticCurveTo(x - w * 3 / 16, h * 1.02, x - w / 4, h * .62); }
  g.closePath(); g.clip(); g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = CREAM; g.fillRect(0, 6, w, 7); g.fillStyle = RED; g.fillRect(0, 18, w, h * .38); g.fillStyle = CREAM; g.fillRect(0, 22 + h * .38, w, 6);
  for (let i = 0; i < 8; i++) { const x = (i + .5) * w / 8; star(g, x, 18 + h * .19, 8, h * .16, h * .09, i % 2 ? GOLD : CREAM); star(g, x, 18 + h * .19, 8, h * .08, h * .04, GREEN); }
  for (let i = 0; i < 4; i++) { const x = (i + .5) * w / 4; star(g, x, h * .78, 8, h * .15, h * .09, GOLD); star(g, x, h * .78, 8, h * .07, h * .035, RED); }
  g.restore();
}
function bannerArt(g, w, h) {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.fillStyle = GREEN; g.fillRect(10, 10, w - 20, h - 20); g.fillStyle = CREAM; g.fillRect(18, 18, w - 36, h - 36);
  for (const x of [105, w - 105]) medallion(g, x, h / 2, h * .32);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillStyle = RED; g.font = `bold ${h * .47}px "Aref Ruqaa", "Amiri", "Traditional Arabic", serif`; g.fillText('مائدة الرحمن', w / 2, h * .39);
  g.fillStyle = NAVY; g.font = `bold ${h * .17}px "Amiri", "Traditional Arabic", Tahoma, serif`; g.fillText('أهلاً بضيوف الرحمن  •  رمضان كريم', w / 2, h * .76);
}
function mushamma(base, ink, ink2) { return (g, w, h) => { // the flowered plastic table cover
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + .5) * w / 4 + (j % 2) * w / 8, y = (j + .5) * h / 4; for (const dx of [0, -w]) { for (let k = 0; k < 6; k++) { const a = k * PI / 3 + i; g.fillStyle = ink; g.beginPath(); g.ellipse(x + dx + cos(a) * 13, y + sin(a) * 13, 11, 6.5, a, 0, TAU); g.fill(); } g.fillStyle = ink2; g.beginPath(); g.arc(x + dx, y, 6, 0, TAU); g.fill(); } }
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; for (let k = 0; k < w; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
  for (const x of [w * .31, w * .74]) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 2, 0, 2, h); }
}; }

// ---------------------------------------------------------------- the models: every colour baked into the vertices, so a whole
// place setting is a handful of draws
async function loadModels(names, T) {
  const L = new GLTFLoader(), std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const mats = { matte: std({ roughness: .68 }), gloss: std({ roughness: .2, metalness: .04 }), metal: std({ roughness: .34, metalness: .85 }),
    wood: std({ roughness: .72, map: T.wood, bumpMap: T.wood, bumpScale: 1 }), rice: std({ roughness: .7, map: T.rice, bumpMap: T.rice, bumpScale: 2.5 }),
    chicken: std({ roughness: .36, map: T.chicken, bumpMap: T.chicken, bumpScale: 1.5 }), bread: std({ roughness: .82, map: T.bread, bumpMap: T.bread, bumpScale: 1.5 }) };
  const SCALE = { wood: 1.2, rice: 9, chicken: 8, bread: 4.5 };
  const kind = m => /^wood/.test(m.name) ? 'wood' : /^(rice|chicken|bread)$/.test(m.name) ? m.name : m.metalness > .5 ? 'metal' : m.roughness < .45 ? 'gloss' : 'matte';
  const out = {};
  await Promise.all(names.map(async name => {
    const gltf = await L.loadAsync(`/web/parts/ramadan/maeda-${name}.glb`); gltf.scene.updateMatrixWorld(true);
    const by = {};
    gltf.scene.traverse(o => { if (!o.isMesh) return; let g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      const n = g.attributes.position.count, col = new Float32Array(n * 3), c = o.material.color; for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      (by[kind(o.material)] ||= []).push(g); });
    out[name] = Object.entries(by).map(([k, list]) => { const geo = mergeGeometries(list, false); if (SCALE[k]) { // box projection
        const p = geo.attributes.position, nr = geo.attributes.normal, uv = new Float32Array(p.count * 2), s = SCALE[k];
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = abs(nr.getX(i)), ay = abs(nr.getY(i)), az = abs(nr.getZ(i)), [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y]; uv[i * 2] = u * s; uv[i * 2 + 1] = v * s; }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      return { geo, mat: mats[k] }; });
  }));
  return out;
}

// ---------------------------------------------------------------- cloth
// a sheet from a function of (u, v), uv given in metres so the print keeps its size
function sheet(nu, nv, fn) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = fn(i / nu, j / nv, p); pos.push(p.x, p.y, p.z); uv.push(t[0], t[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// the table cover: flat on top with creases from being folded, hanging in folds down the two sides and both ends
function tableCover(seed) {
  const parts = [], r = rand(seed), ph = r() * 9, TY = .748, W = .415;
  const crease = (x, z) => .0016 * sin(x * 11 + ph) * sin(z * 17) + .0028 * max(0, 1 - abs(((x + 20) % .9) - .45) * 30);
  parts.push(sheet(260, 10, (u, v, p) => { const x = (u - .5) * (LEN + .06), z = (v - .5) * W * 2; p.set(x, TY + crease(x, z), z); return [x / .7, z / .7]; }));
  for (const s of [-1, 1]) parts.push(sheet(260, 6, (u, v, p) => { const x = (u - .5) * (LEN + .06), fold = sin(x * 21 + ph + s) * .6 + sin(x * 8.3 + ph * 2) * .4, drop = .25 + .025 * sin(x * 3.1 + ph + s * 2);
    const k = s > 0 ? v : 1 - v; p.set(x, TY - drop * k + crease(x, s * W) * (1 - k), s * (W + .018 * k ** .5 + fold * .03 * k)); return [x / .7, s * (W + drop * k) / .7]; }));
  for (const s of [-1, 1]) parts.push(sheet(6, 24, (u, v, p) => { const k = s > 0 ? u : 1 - u, z = (v - .5) * W * 2, x = s * (LEN / 2 + .03 + .018 * k ** .5 + sin(z * 24 + ph) * .025 * k); p.set(x, TY - .25 * k, z); return [(s * (LEN / 2 + .25 * k)) / .7, z / .7]; }));
  return mergeGeometries(parts, false);
}

export async function make(ctx, clock) {
  const { S, R, st, city, cam } = ctx, P = city.parts.people, TOWN = globalThis.KH_TOWN;
  const [{ makeCrowdMeshes, newPerson, playClip }, { makeLook }, time] = await Promise.all([import(`../../${TOWN}/people-render.js`), import(`../../${TOWN}/people-looks.js`), import(`../../${TOWN}/time.js`)]);
  const SUNSET = time.SUNSET, lampsExtra = globalThis.KH_LAMPS_EXTRA ||= [];
  let on = false, built = null, building = null;
  const sites = SITES.map(s => ({ ...s, y: city.floor(s.x, s.z, 1) }));

  // ---- collisions: listed only while the tables are out
  const boxes = [], circles = [], ALL = { boxes: [], circles: [] };
  for (const s of sites) {
    const box = (x0, x1, z0, z1, h) => ALL.boxes.push({ x0: s.x + x0, x1: s.x + x1, y0: s.y, y1: s.y + h, z0: s.z + z0, z1: s.z + z1 });
    for (const [rz, gap, d, h] of [[-ROW, BENCH, .16, .55], [ROW, CHAIR + .04, .26, .9]]) { box(-LEN / 2, LEN / 2, rz - .43, rz + .43, .78); for (const q of [-1, 1]) box(-LEN / 2, LEN / 2, rz + q * gap - d, rz + q * gap + d, h); }
    box(-6.55, -5.75, -1.12, 1.12, 1.1); box(5.8, 6.4, -3.05, -2.45, 1.3); // the serving table, the stack of spare chairs
    for (const x of [-HX, 0, HX]) for (const z of [-HZ, HZ]) ALL.circles.push({ x: s.x + x, z: s.z + z, r: .09, y0: s.y, y1: s.y + EAVE });
  }
  const solid = v => { boxes.length = circles.length = 0; if (v) { boxes.push(...ALL.boxes); circles.push(...ALL.circles); } };

  async function build() {
    const T = textures();
    const [m, kit] = await Promise.all([loadModels(['table', 'bench', 'chair', 'setting', 'setting-lo', 'jug', 'pots', 'tray'], T), loadKit(['fanous-mid'])]);
    const group = new THREE.Group(); group.name = 'maeda'; group.visible = false; S.add(group);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ');
    const at = (x, y, z, yaw = 0, sc = 1) => M.compose(v.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0)), s3.setScalar(sc));
    const Rn = rand(31);

    const fabricTex = tex(512, 512, ceiling), panelTex = tex(512, 1024, panel), matTex = tex(256, 256, reed), shadeTex = tex(128, 128, shade, { repeat: false }), valTex = tex(512, 128, valance, { repeat: true }), banTex = tex(1024, 256, bannerArt, { repeat: false });
    const coverTex = [tex(256, 256, mushamma('#a3261f', '#e9ddc4', '#e0a82e')), tex(256, 256, mushamma('#dfe6dc', '#3d7a5a', '#c8463a'))];
    const roofMat = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: .93, side: THREE.DoubleSide, emissive: 0xffc88a, emissiveMap: fabricTex, emissiveIntensity: 0 });
    const wallMat = new THREE.MeshStandardMaterial({ map: panelTex, roughness: .93, side: THREE.DoubleSide, emissive: 0xffc88a, emissiveMap: panelTex, emissiveIntensity: 0 });
    const reedMat = new THREE.MeshStandardMaterial({ map: matTex, roughness: .95, bumpMap: matTex, bumpScale: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const shadeMat = new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, opacity: .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const valMat = new THREE.MeshStandardMaterial({ map: valTex, alphaTest: .5, roughness: .9, side: THREE.DoubleSide, emissive: 0xffc88a, emissiveMap: valTex, emissiveIntensity: 0 });
    const banMat = new THREE.MeshStandardMaterial({ map: banTex, roughness: .85, emissive: 0xffe2b8, emissiveMap: banTex, emissiveIntensity: 0 });
    const coverMat = coverTex.map(map => new THREE.MeshStandardMaterial({ map, roughness: .34, side: THREE.DoubleSide }));
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8b8f92, metalness: .7, roughness: .45 }), ropeMat = new THREE.LineBasicMaterial({ color: 0x3a3226 });
    const bulbMat = new THREE.MeshBasicMaterial();

    const roofY = (x, z) => { const span = abs(x) / (HX / 1) % 1, sag = sin(PI * span) ** 2; return RIDGE - (RIDGE - EAVE) * (abs(z) / HZ) ** 1.15 - sag * (.16 - .08 * abs(z) / HZ) - .02 * sin(x * 9 + z * 2) * (abs(z) / HZ); };
    const bulbs = [], food = [], seats = [], dyn = [];
    sites.forEach((site, si) => {
      const g = new THREE.Group(); g.position.set(site.x, site.y, site.z); group.add(g);
      const mesh = (geo, mat, cast = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
      // roof, walls, valance
      for (const s of [-1, 1]) mesh(sheet(96, 14, (u, w, p) => { const x = (u - .5) * HX * 2, z = s * (s > 0 ? w : 1 - w) * HZ; p.set(x, roofY(x, z), z); return [x / 1.9, z / 1.9]; }), roofMat);
      // gables, the back wall behind the pots, and a long wall on the side away from the street, all in loose folds
      for (const end of [-1, 1]) mesh(sheet(48, 6, (u, w, p) => { const z = (u - .5) * HZ * 2; p.set(end * HX, EAVE + (roofY(end * HX, z) - EAVE) * w, z); return [z / 1.9, p.y / 1.9]; }), roofMat);
      const hang = (len, place, hi, lo) => mesh(sheet(floor(len * 16), 10, (u, w, p) => { const a = (u - .5) * len, deep = (sin(a * 9) * .6 + sin(a * 3.7 + 1) * .4) * (.025 + .05 * (1 - w)); const y = lo + (hi - lo) * w; place(p, a, y, deep); return [a / 1.55, (y - lo) / (hi - lo)]; }), wallMat);
      hang(HZ * 2 - .1, (p, a, y, d) => p.set(-HX + .03 + d, y, a), EAVE, .12);
      hang(HX * 2 - .1, (p, a, y, d) => p.set(a, y, -HZ + .03 + d), EAVE, .12);
      for (const [len, place] of [[HX * 2, (p, a, y, d) => p.set(a, y, HZ + .02 + d)], [HX * 2, (p, a, y, d) => p.set(a, y, -HZ - .02 + d)], [HZ * 2, (p, a, y, d) => p.set(HX + .02 + d, y, a)], [HZ * 2, (p, a, y, d) => p.set(-HX - .02 + d, y, a)]])
        mesh(sheet(floor(len * 14), 3, (u, w, p) => { const a = (u - .5) * len; place(p, a, EAVE - .42 * (1 - w) + .03, sin(a * 11) * .022 * (1 - w)); return [a / 1.7, w]; }), valMat, false);
      // reed mats down the aisle, and the soft shade under the tables and seats
      mesh(sheet(8, 2, (u, w, p) => { p.set((u - .5) * (LEN + .8), .012, (.5 - w) * 2.1); return [u * 7, w]; }), reedMat, false);
      for (const q of [-1, 1]) for (const [lift, z0, z1] of [[.016, q * .9, q * 1.72], [LAWN + .012, q * 1.72, q * 3.0]]) { const a = min(z0, z1), b = max(z0, z1); mesh(sheet(2, 2, (u, w, p) => { p.set((u - .5) * (LEN + .5), lift, b + (a - b) * w); return [u, (b + (a - b) * w - min(q * .9, q * 3)) / 2.1]; }), shadeMat, false).receiveShadow = false; }
      // poles and guy ropes
      const ropes = [];
      for (const x of [-HX, 0, HX]) for (const z of [-HZ, HZ]) { const pole = mesh(new THREE.CylinderGeometry(.045, .055, EAVE, 10), poleMat); pole.position.set(x, EAVE / 2, z); const foot = mesh(new THREE.CylinderGeometry(.14, .17, .08, 12), poleMat); foot.position.set(x, .04, z); if (x) ropes.push(x, EAVE, z, x + sign(x) * .75, 0, z + sign(z) * .25); }
      for (let x = -HX; x <= HX + .01; x += HX) for (const s of [-1, 1]) { const beam = mesh(new THREE.CylinderGeometry(.025, .025, hypot(HZ, RIDGE - EAVE), 6), poleMat, false); beam.position.set(x * .997, (RIDGE + EAVE) / 2 - .09, s * HZ / 2); beam.rotation.x = PI / 2 + s * Math.atan2(RIDGE - EAVE, HZ); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3)); g.add(new THREE.LineSegments(rg, ropeMat));
      // banners: over the open end, and along the street side
      const ban = (w, x, y, z, yaw) => { const b = mesh(sheet(40, 6, (u, k, p) => { p.set((u - .5) * w, (k - .5) * w / 4 - sin(u * PI) * .035, sin(u * 17) * .012 * (1 - k)); return [u, k]; }), banMat, false); b.position.set(x, y, z); b.rotation.y = yaw; };
      ban(3.9, HX + .09, EAVE - .1, 0, PI / 2); ban(4.4, -3.35, EAVE - .1, HZ + .09, 0); ban(4.4, 3.35, EAVE - .1, HZ + .09, 0);
      // bulbs strung along the eaves, the ridge and across
      const string = (a, b, sag, n) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); if (i % 2) bulbs.push([site.x + p.x, site.y + p.y - .045, site.z + p.z]); }
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ropeMat)); };
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      for (const x of [-HX, 0]) { for (const z of [-HZ + .08, HZ - .08]) string(V(x, EAVE - .12, z), V(x + HX, EAVE - .12, z), .14, 44); string(V(x, RIDGE - .3, 0), V(x + HX, RIDGE - .3, 0), .35, 44); string(V(x + .2, EAVE - .06, -HZ + .2), V(x + HX - .2, EAVE - .06, HZ - .2), .3, 40); string(V(x + .2, EAVE - .06, HZ - .2), V(x + HX - .2, EAVE - .06, -HZ + .2), .3, 40); }
      // tables, seats, covers
      const inst = (model, list, cast = false) => // (the soft shade under them does for a shadow)
         { for (const { geo, mat } of model) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => im.setMatrixAt(i, at(o[0], o[1], o[2], o[3] || 0))); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); } };
      const units = [...Array(UNITS)].map((_, u) => (u - (UNITS - 1) / 2) * 2.2);
      inst(m.table, [...units.flatMap(x => [[x, 0, -ROW], [x, 0, ROW]]), [-6.15, 0, 0, PI / 2]]);
      inst(m.bench, units.flatMap(x => [[x, LAWN, -ROW - BENCH], [x, 0, -ROW + BENCH]]));
      const chairs = [];
      [-ROW, ROW].forEach((rz, row) => { for (let i = 0; i < PER; i++) { const x = (i - (PER - 1) / 2) * (LEN - .5) / (PER - 1); for (const side of [-1, 1]) {
        const jx = (Rn() - .5) * .07, gap = row ? CHAIR : BENCH, yaw = side > 0 ? PI : 0, lift = side * sign(rz) > 0 ? LAWN : 0;
        if (row) chairs.push([x + jx, lift, rz + side * gap, yaw + PI + (Rn() - .5) * .22]);
        seats.push({ si, x: site.x + x + jx, y: site.y + lift, z: site.z + rz + side * (row ? CHAIR - .04 : BENCH), yaw });
        food.push({ si, x: site.x + x + (Rn() - .5) * .05, y: site.y + .752, z: site.z + rz + side * .215, yaw: (side > 0 ? 0 : PI) + (Rn() - .5) * .12 });
      } } });
      inst(m.chair, chairs);
      [-ROW, ROW].forEach((rz, row) => { const c = mesh(tableCover(100 + si * 7 + row), coverMat[(row + si) % 2], false); c.position.z = rz; });
      // jugs down the middle of each table, spare chairs stacked by the wall, the pots at the end
      dyn.push({ si, x: site.x, y: site.y, z: site.z });
      inst(m.jug, [-ROW, ROW].flatMap(rz => [-4.1, -1.55, 1.2, 3.75].map((x, i) => [x + (Rn() - .5) * .2, .752, rz + (Rn() - .5) * .05, Rn() * TAU])), false);
      inst(m.pots, [[-6.12, .745, -.05, PI / 2]]);
      inst(m.jug, [[-6.2, .745, .92, 1.2]], false);
      inst(m.chair, [0, 1, 2, 3, 4].map(i => [6.1, i * .085, -2.75, -PI / 2]));
    });
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.032, 8, 6), bulbMat, bulbs.length); bulbs.forEach((b, i) => bm.setMatrixAt(i, at(b[0], b[1], b[2]))); bm.computeBoundingSphere(); group.add(bm);
    const dot = tex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,225,165,1)'); gr.addColorStop(.25, 'rgba(255,175,80,.4)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, { repeat: false });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flat(), 3));
    const glow = new THREE.Points(hg, new THREE.PointsMaterial({ map: dot, size: .42, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); group.add(glow);
    // a few fanous under the ridge
    const lanterns = instances(group, kit.models['fanous-mid'], sites.length * 4, { shadow: false }); let ln = 0;
    const cords = [];
    for (const s of sites) for (const x of [-4.6, -1.5, 1.5, 4.6]) { const y = s.y + 2.72; lanterns.set(ln++, at(s.x + x, y, s.z, x, 1.05)); cords.push(s.x + x, y + .53, s.z, s.x + x, s.y + roofY(x, 0), s.z); }
    lanterns.count(ln);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cords, 3)); group.add(new THREE.LineSegments(cg, ropeMat));

    // ---- the food: full model close up, a light one further off
    const near = instances(group, m.setting, 40, { shadow: false }), far = instances(group, m['setting-lo'], food.length, { shadow: false });

    // ---- people
    const assets = P.assets, names = assets.names, list = [];
    const person = (name, x, y, z, yaw, clip, o = {}) => { const look = makeLook(name, Rn, Rn() < .6), p = newPerson(assets, names.indexOf(name), look, { x, y, z, yaw, vis: false, ...o }); playClip(assets, p, clip, Rn(), 0); p.rate = .75 + Rn() * .5; list.push(p); return p; };
    const WHO = ['man_shirt', 'man_tee', 'man_gala', 'woman_abaya', 'man_polo', 'girl_long', 'man_gala2', 'woman_dress', 'youth_tee', 'man_jacket', 'girl_curly', 'woman_older', 'man_sweater', 'woman_tunic', 'youth_hoodie', 'girl_pony'].filter(n => names.includes(n));
    let w = 0; const guests = [];
    for (const site of [0, 1]) { const mine = seats.filter(s => s.si === site).map(s => [Rn(), s]).sort((a, b) => a[0] - b[0]).slice(0, 24).map(a => a[1]);
      for (const s of mine) guests.push(person(WHO[w++ % WHO.length], s.x, s.y, s.z, s.yaw, 'sit', { after: Rn() })); }
    const carry = assets.archs[0].info.maedacarry ? 'maedacarry' : 'walkS', volunteers = [], cooks = [];
    sites.forEach((s, si) => {
      for (let i = 0; i < 2; i++) { const p = person(['youth_tee', 'man_tee', 'girl_bob', 'youth_hoodie'].filter(n => names.includes(n))[(si * 2 + i) % 4] || WHO[i], s.x - 4 + i * 7, s.y, s.z - .1, i ? -PI / 2 : PI / 2, carry, { dir: i ? -1 : 1, lane: s.z - .08 + (i ? -.14 : .14), cx: s.x, wait: 0 }); p.rate = 1; volunteers.push(p); }
      cooks.push(person(si ? 'man_gala2' : 'man_shirt', s.x - 5.45, s.y, s.z + .55, -PI / 2, 'idle'));
    });
    const trays = instances(group, m.tray, volunteers.length, { shadow: false });
    const crowd = makeCrowdMeshes(group, assets, list, { lodDist: 6, farDist: 60, own: true });
    for (const r of crowd.recs) r.mesh.castShadow = false;
    group.visible = true; for (const t of [T.wood, T.rice, T.chicken, T.bread, panelTex, matTex, shadeTex, fabricTex, valTex, banTex, ...coverTex, dot]) R.initTexture(t);
    near.set(0, at(sites[0].x, -50, sites[0].z)); near.count(1); far.set(0, M); far.count(1); trays.set(0, M); trays.count(1);
    if (R.compileAsync) await R.compileAsync(group, cam, S); else R.compile(group, cam, S);
    group.visible = false;
    return { group, food, near, far, list, guests, volunteers, cooks, trays, crowd, glow, bulbMat, lit: [roofMat, wallMat, valMat, banMat], fanous: kit.glass, at, t: 0 };
  }

  const lamps = []; for (const s of sites) for (const x of [-4.4, 0, 4.4]) lamps.push([s.x + x, s.z, 5.2, .40, .27, .13, max(0, s.y)]);
  const lampsOff = () => { for (const l of lamps) { const i = lampsExtra.indexOf(l); if (i >= 0) lampsExtra.splice(i, 1); } };

  async function set(v) {
    on = !!v; solid(on);
    if (!on) { if (built) built.group.visible = false; lampsOff(); return; }
    if (!built) { building ||= build(); try { built = await building; } catch (e) { console.warn('maeda: could not build', e.message); on = false; solid(false); building = null; return; } }
    if (on) built.group.visible = true;
  }

  const advance = (p, dt) => { const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); };
  function step(dt) {
    if (!on || !built) return; const B = built, h = clock.hour, eating = h >= SUNSET && h < 21.5;
    // guests drift in during the afternoon, sit waiting for the call, eat, and leave
    B.guests.forEach(p => { p.vis = (h > 16.2 + p.after * 1.4 || h >= SUNSET) && h < 19.6 + p.after * 1.6 && h > 12; const clip = eating && p.info && P.assets.archs[0].info.eatsit && p.after > .06 ? 'eatsit' : 'sit'; if (p.clip !== clip) playClip(P.assets, p, clip, p.after, .6); });
    const serving = h >= 15 && h < 20.3;
    B.volunteers.forEach((p, i) => {
      p.vis = serving; if (!p.vis) return;
      if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) { p.dir = -p.dir; playClip(P.assets, p, P.assets.archs[0].info.maedacarry ? 'maedacarry' : 'walkS', 0, .25); } return; }
      p.yaw = p.dir > 0 ? PI / 2 : -PI / 2; p.x += p.dir * p.info.v * p.sw * .7 * dt; p.z = p.lane;
      if (p.dir * (p.x - p.cx) > 4.9) { p.x = p.cx + p.dir * 4.9; p.wait = 2 + i % 3; playClip(P.assets, p, 'idle', 0, .3); }
    });
    for (const p of B.cooks) p.vis = h >= 14.5 && h < 20.5;
    for (const p of B.list) if (p.vis) advance(p, dt);
  }

  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(new THREE.Vector3(), .35);
  function draw(dt) {
    if (!on || !built) return; const B = built, h = clock.hour, night = clock.night || 0; B.group.visible = true; B.t += dt || 0;
    for (const l of lamps) if (!lampsExtra.includes(l)) lampsExtra.push(l); // (ramadan.js empties the list when it switches on)
    const c = cam.position, laid = h >= 14 && h < 21.5;
    let nn = 0, nf = 0;
    if (laid) { frustum.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const f of B.food) { const d = hypot(f.x - c.x, f.y - c.y, f.z - c.z); if (d > 35) continue; sph.center.set(f.x, f.y, f.z); if (!frustum.intersectsSphere(sph)) continue;
        if (d < 5 && nn < 40) B.near.set(nn++, B.at(f.x, f.y, f.z, f.yaw)); else B.far.set(nf++, B.at(f.x, f.y, f.z, f.yaw)); } }
    B.near.count(nn); B.far.count(nf);
    let nt = 0; for (const p of B.volunteers) if (p.vis && p.wait <= 0) B.trays.set(nt++, B.at(p.x + sin(p.yaw) * .34, p.y + .98 * p.sh, p.z + cos(p.yaw) * .34, p.yaw)); B.trays.count(nt);
    const lit = max(min(1, night * 1.6), h >= 17 && h < 19 ? min(1, (h - 17) / 1.2) * .6 : 0);
    B.lit.forEach((mat, i) => mat.emissiveIntensity = lit * (i === 3 ? .34 : .17 + .09 * min(1, night * 1.6)));
    B.bulbMat.color.setRGB(1, .72, .36).multiplyScalar(.55 + lit * 1.5);
    B.glow.material.opacity = .65 * lit; B.glow.visible = lit > .02;
    for (const g of B.fanous) g.emissiveIntensity = .12 + lit * .75;
    B.crowd.group.visible = true;
  }

  return {
    set, step, draw,
    key() { return false; },
    reset() {},
    places: sites.map((s, i) => ({ id: 'maeda' + (i + 1), en: 'Table of mercy', ar: 'مائدة الرحمن', x: s.x + HX + 1, z: s.z, y: s.y, note: 'Ramadan only. Iftar is served at sunset' })),
    solids: { boxes, circles },
    ready: () => building || Promise.resolve(),
    get state() { return { on, built: !!built, B: built }; },
  };
}
