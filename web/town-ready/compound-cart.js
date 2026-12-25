// The compound's solid things, modelled in Sculta (web/parts/compound/*.glb) and finished here: one material and one drawn atlas
// (paint with seams, dust, scratches and lettering, vinyl, tread, lens relief) for the golf cart and for the props at the gate and in the gardens.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './newcairo-geo.js';
const { sin, cos, PI, abs, min, max } = Math, TAU = PI * 2;
const DIR = new URL('../parts/compound/', import.meta.url).href;

// material name in the file -> [colour, roughness, metalness, glow (negative = a beacon that turns), tile]
const F = {
  paint: [0xeceae3, .3, .05, 0, 'paint'], roof: [0xe9e7e0, .42, 0, 0, 'paint'], plastic: [0x2b2d31, .62, 0, 0], black: [0x17181b, .5, 0, 0], dark: [0x1b1b1c, .85, .1, 0], floor: [0x3a3c40, .55, .55, 0],
  rubber: [0x121213, .92, 0, 0], tyre: [0x1b1b1c, .9, 0, 0, 'tyre'], rim: [0xc4c7ca, .34, .85, 0], chrome: [0xe8eaec, .12, 1, 0], metal: [0x8b8e93, .4, .85, 0], post: [0x2a2c30, .38, .6, 0],
  vinyl: [0xa98d68, .42, 0, 0, 'vinyl'], piping: [0x4b3a28, .45, 0, 0], lens: [0xf4f0e2, .06, .25, .32, 'lens'], amber: [0xe8920c, .12, .1, .28, 'lens'], red: [0xb3120c, .12, .1, .26, 'lens'], beacon: [0xff9a10, .1, .1, -1.3, 'lens'],
  white: [0xe6e4dc, .5, 0, 0], plate: [0xffffff, .35, .1, 0, 'plate'], blue: [0x1f5c94, .4, 0, 0], cone: [0xe8520f, .55, 0, 0], label: [0x2f7fd0, .6, 0, 0], bottle: [0xbfe0ea, .08, .2, .08],
  // props
  red2: [0xb3231b, .34, .1, 0], yellow: [0xe8b414, .45, 0, 0], green: [0x3f8f5a, .42, 0, 0], sky: [0x3c86c8, .42, 0, 0], pink: [0xd8628a, .45, 0, 0], navy: [0x27375c, .7, 0, 0, 'vinyl'], fabric: [0x2f4468, .9, 0, 0, 'vinyl'],
  plaster: [0xd8d0bf, .9, 0, 0, 'wall'], stone: [0x9a9284, .92, 0, 0, 'wall'], slab: [0xcfc7b5, .9, 0, 0, 'wall'], wood: [0x7b5433, .6, 0, 0], enamel: [0x14151a, .26, .45, 0], steel: [0xa5a8ad, .3, .9, 0], rust: [0x6a4634, .75, .5, 0],
  meat: [0x7c3418, .5, 0, 0], coal: [0xff5a14, .9, 0, 1.6], screen: [0x3a6272, .2, 0, .7, 'screen'], lampw: [0xfff0d0, .4, 0, 1.1], sign: [0xffffff, .45, 0, 0, 'sign'], reflect: [0xf4f2ec, .2, .3, .12],
};

function atlas() {
  const S = 2048, make = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); return [c, g]; };
  const [col, C] = make(), [hgt, H] = make(), [rgh, Rg] = make(), R = rng(4471);
  C.fillStyle = '#fff'; C.fillRect(0, 0, S, S); H.fillStyle = '#808080'; H.fillRect(0, 0, S, S); Rg.fillStyle = 'rgb(200,200,200)'; Rg.fillRect(0, 0, S, S);
  const speck = (g, x, y, w, h, n, style, r = 1.6) => { for (let i = 0; i < n; i++) { g.fillStyle = typeof style === 'function' ? style() : style; g.fillRect(x + R() * w, y + R() * h, r * (.5 + R()), r * (.5 + R())); } };
  const line = (g, pts, w, style) => { g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); };
  const seam = pts => { line(C, pts, 4, 'rgba(30,28,26,.6)'); line(C, pts.map(p => [p[0], p[1] + 3]), 1.5, 'rgba(255,255,255,.7)'); line(H, pts, 6, '#2a2a2a'); };
  const scratches = (x, y, w, h, n) => { for (let i = 0; i < n; i++) { const px = x + R() * w, py = y + R() * h, l = 6 + R() * 46, a = (R() - .5) * .7; line(C, [[px, py], [px + cos(a) * l, py + sin(a) * l]], .7, R() < .5 ? 'rgba(90,84,76,.24)' : 'rgba(255,255,255,.75)'); line(Rg, [[px, py], [px + cos(a) * l, py + sin(a) * l]], 1.2, 'rgba(255,255,255,.5)'); } };
  const dust = (x, y, w, h, top, k = 1) => { const g = C.createLinearGradient(0, y + h * top, 0, y + h); g.addColorStop(0, 'rgba(170,140,100,0)'); g.addColorStop(1, `rgba(158,126,88,${.62 * k})`); C.fillStyle = g; C.fillRect(x, y + h * top, w, h * (1 - top));
    speck(C, x, y + h * (top + .12), w, h * (.86 - top), 1500 * k, () => `rgba(${140 + R() * 40},${114 + R() * 30},${84},${.07 + R() * .16})`, 1.8);
    const r = Rg.createLinearGradient(0, y + h * top, 0, y + h); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,.85)'); Rg.fillStyle = r; Rg.fillRect(x, y + h * top, w, h * (1 - top)); };
  const text = (s, x, y, size, color, font = 'Arial', weight = 800) => { C.font = `${weight} ${size}px ${font}`; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillStyle = color; C.fillText(s, x, y); };
  const NAVY = '#17264a', AMBER = '#e59a12';
  // ---- the two sides of the cart: 2.5 m x 1.25 m each
  for (const [ox, dir] of [[0, -1], [1024, 1]]) {
    const X = f => ox + (dir < 0 ? 1.25 - f : f + 1.25) * 409.6, Yp = y => (1.25 - y) * 409.6;
    C.save(); C.beginPath(); C.rect(ox, 0, 1024, 512); C.clip();
    dust(ox, 0, 1024, Yp(.22), .55);
    C.fillStyle = NAVY; C.fillRect(ox, Yp(.548), 1024, .045 * 409.6); C.fillStyle = AMBER; C.fillRect(ox, Yp(.498), 1024, .014 * 409.6);
    text('SECURITY', X(.8), Yp(.635), 36, NAVY); text('أمن', X(.76), Yp(.73), 46, NAVY, '"Geeza Pro", "Noto Naskh Arabic", serif');
    text('07', X(-.16), Yp(.455), 58, NAVY); text('SECURITY  أمن', X(-.66), Yp(.608), 34, NAVY, 'Arial, "Geeza Pro"');
    for (const f of [.56, 1.085]) seam([[X(f), Yp(.92)], [X(f), Yp(.34)]]); seam([[X(-.34), Yp(.66)], [X(-.34), Yp(.33)]]); seam([[X(-1.06), Yp(.66)], [X(-1.06), Yp(.36)]]); seam([[X(1.19), Yp(.42)], [X(.56), Yp(.42)]]); seam([[X(-.02), Yp(.41)], [X(-1.16), Yp(.41)]]);
    for (const f of [.62, 1.05, -.1, -.98]) { C.fillStyle = '#55524e'; C.beginPath(); C.arc(X(f), Yp(.44), 3.4, 0, TAU); C.fill(); }
    scratches(ox, Yp(.95), 1024, Yp(.3) - Yp(.95), 150);
    C.restore();
  }
  // ---- from above (hood, deck lid, canopy): f across, x down
  C.save(); C.beginPath(); C.rect(0, 512, 1024, 512); C.clip();
  speck(C, 0, 512, 1024, 512, 9000, () => `rgba(150,124,90,${.04 + R() * .16})`, 2);
  for (let i = 0; i < 26; i++) { const x = R() * 1024, y = 512 + R() * 512, r = 30 + R() * 90, g = C.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(170,140,102,.13)'); g.addColorStop(1, 'rgba(170,140,102,0)'); C.fillStyle = g; C.fillRect(x - r, y - r, r * 2, r * 2); }
  const tx = f => (f + 1.25) * 409.6, tz = x => 512 + (x + .625) * 409.6;
  seam([[tx(.6), tz(-.36)], [tx(1.1), tz(-.3)]]); seam([[tx(.6), tz(.36)], [tx(1.1), tz(.3)]]); seam([[tx(.6), tz(-.36)], [tx(.6), tz(.36)]]);
  scratches(0, 512, 1024, 512, 120); C.restore();
  // ---- front (left half) and back (right half): x across, y up, 1.3 m
  for (const [ox, k] of [[1024, 0], [1536, 1]]) {
    const X = x => ox + (.65 + (k ? -x : x)) * 393.85, Yp = y => 512 + (1.3 - y) * 393.85;
    C.save(); C.beginPath(); C.rect(ox, 512, 512, 512); C.clip();
    dust(ox, 512, 512, Yp(.22) - 512, .58);
    C.fillStyle = NAVY; C.fillRect(ox, Yp(.548), 512, .045 * 393.85); C.fillStyle = AMBER; C.fillRect(ox, Yp(.498), 512, .014 * 393.85);
    if (k) { text('SECURITY', X(0), Yp(.605), 30, NAVY); text('07', X(0), Yp(.45), 46, NAVY); seam([[X(-.34), Yp(.66)], [X(-.34), Yp(.38)], [X(.34), Yp(.38)], [X(.34), Yp(.66)]]); }
    else { text('07', X(0), Yp(.62), 40, NAVY); seam([[X(-.24), Yp(.9)], [X(-.22), Yp(.66)], [X(.22), Yp(.66)], [X(.24), Yp(.9)]]); }
    speck(C, ox, Yp(.75), 512, Yp(.3) - Yp(.75), 140, 'rgba(90,76,58,.3)', 2); scratches(ox, Yp(.95), 512, Yp(.3) - Yp(.95), 50);
    C.restore();
  }
  // ---- vinyl: fine grain, creases where one sits, stitching
  speck(H, 0, 1024, 512, 512, 14000, () => R() < .5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.16)', 1.6);
  speck(C, 0, 1024, 512, 512, 5000, () => `rgba(80,60,40,${.05 + R() * .1})`, 3);
  for (let i = 0; i < 70; i++) { const x = R() * 512, y = 1024 + R() * 512, l = 14 + R() * 60, a = (R() - .5) * 1.1, pts = [[x, y], [x + cos(a) * l * .5, y + sin(a) * l * .5 + (R() - .5) * 8], [x + cos(a) * l, y + sin(a) * l]];
    line(H, pts, 6 + R() * 6, 'rgba(60,60,60,.16)'); line(H, pts.map(p => [p[0], p[1] + 7]), 6, 'rgba(200,200,200,.14)'); line(C, pts, 1, 'rgba(70,50,30,.1)'); }
  for (let i = 0; i < 12; i++) { const x = R() * 512, y = 1024 + R() * 512, r = 30 + R() * 70, g = C.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(90,66,42,.22)'); g.addColorStop(1, 'rgba(90,66,42,0)'); C.fillStyle = g; C.fillRect(x - r, y - r, r * 2, r * 2); }
  // ---- grain for plastics and metals (512..1024)
  speck(C, 512, 1024, 512, 512, 7000, () => `rgba(${R() < .7 ? '70,60,48' : '255,255,255'},${.08 + R() * .16})`, 2);
  speck(H, 512, 1024, 512, 512, 8000, () => R() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.14)', 2);
  dust(512, 1024, 512, 512, .68, .7);
  // ---- tyre: u round, v across; grooves and dusty shoulders
  for (let i = 0; i < 38; i++) { const x = 1024 + i * 1024 / 38; for (const [a, b] of [[1024, 1076], [1152, 1100]]) { line(H, [[x, a], [x + 14, b + 16]], 8, '#141414'); line(C, [[x, a], [x + 14, b + 16]], 7, 'rgba(0,0,0,.55)'); } }
  for (const y of [1100, 1116]) { line(H, [[1024, y], [2048, y]], 5, '#181818'); }
  speck(C, 1024, 1024, 1024, 192, 4200, () => `rgba(150,122,88,${.2 + R() * .45})`, 3);
  C.fillStyle = 'rgba(170,140,104,.22)'; C.fillRect(1024, 1086, 1024, 60);
  for (const y of [1036, 1190]) { line(H, [[1024, y], [2048, y]], 4, '#c8c8c8'); }
  // ---- lens: rings and flutes; screen; plate; sign
  for (let r = 8; r < 128; r += 14) { H.strokeStyle = '#e8e8e8'; H.lineWidth = 5; H.beginPath(); H.arc(1152, 1408, r, 0, TAU); H.stroke(); C.strokeStyle = 'rgba(70,64,50,.3)'; C.lineWidth = 2; C.beginPath(); C.arc(1152, 1408, r + 6, 0, TAU); C.stroke(); }
  for (let i = -120; i < 128; i += 12) line(H, [[1152 + i, 1284], [1152 + i, 1532]], 3, 'rgba(20,20,20,.35)');
  C.fillStyle = '#f4f2ea'; C.fillRect(1280, 1280, 256, 128); C.fillStyle = '#1f5c94'; C.fillRect(1280, 1280, 256, 34); text('SECURITY', 1408, 1298, 24, '#fff'); text('أمن ٠٧', 1408, 1362, 54, '#15161a', '"Geeza Pro", serif'); speck(C, 1280, 1280, 256, 128, 500, 'rgba(120,96,66,.4)', 2);
  C.fillStyle = '#16262e'; C.fillRect(1536, 1280, 256, 192); for (let i = 0; i < 4; i++) { const x = 1540 + (i % 2) * 126, y = 1284 + (i >> 1) * 94; C.fillStyle = ['#56707a', '#667e80', '#4a6670', '#70868c'][i]; C.fillRect(x, y, 122, 90); C.fillStyle = 'rgba(20,30,34,.7)'; C.fillRect(x, y + 50, 122, 8); C.fillRect(x + 20 + i * 14, y + 26, 34, 22); C.fillRect(x + 6, y + 6, 40, 7); }
  C.fillStyle = '#17264a'; C.fillRect(0, 1536, 512, 160); C.strokeStyle = '#e8e4da'; C.lineWidth = 6; C.strokeRect(10, 1546, 492, 140); text('الأمن', 256, 1588, 66, '#f4f2ea', '"Geeza Pro", serif'); text('SECURITY', 256, 1655, 46, '#f4f2ea'); speck(C, 0, 1536, 512, 160, 900, 'rgba(150,124,90,.35)', 2.4);
  // ---- painted render and stone: blotches, streaks, splashed earth along the foot (512..1536 x 1536..2048, 2.6 m wide, 2.6 m tall)
  speck(C, 512, 1536, 1024, 512, 16000, () => `rgba(${R() < .65 ? '96,82,62' : '255,255,255'},${.07 + R() * .15})`, 3); speck(H, 512, 1536, 1024, 512, 14000, () => R() < .5 ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.25)', 3);
  for (let i = 0; i < 60; i++) { const x = 512 + R() * 1024, y = 1536 + R() * 512, l = 20 + R() * 130, g = C.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(92,76,56,${.1 + R() * .16})`); g.addColorStop(1, 'rgba(92,76,56,0)'); C.fillStyle = g; C.fillRect(x, y, 2 + R() * 7, l); }
  dust(512, 1536, 1024, 512, .7, 1.15);
  // height -> normals, at half size (the relief needs no more, and it is four times less work at load)
  const N = S / 2, small = document.createElement('canvas'); small.width = small.height = N; const sg = small.getContext('2d', { willReadFrequently: true }); sg.drawImage(hgt, 0, 0, N, N);
  const src = sg.getImageData(0, 0, N, N).data, h8 = new Uint8Array(N * N), out = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) h8[i] = src[i * 4];
  for (let y = 0; y < N; y++) { const r = y * N, up = ((y + 1) % N) * N, dn = ((y + N - 1) % N) * N, o0 = (N - 1 - y) * N * 4;
    for (let x = 0; x < N; x++) { const nx = -(h8[r + (x + 1) % N] - h8[r + (x + N - 1) % N]) / 255 * 1.5, ny = (h8[up + x] - h8[dn + x]) / 255 * 1.5, l = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), o = o0 + x * 4;
      out[o] = nx * l + 127.5; out[o + 1] = ny * l + 127.5; out[o + 2] = l + 127.5; out[o + 3] = 255; } }
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const rm = new THREE.CanvasTexture(rgh), nm = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); nm.minFilter = THREE.LinearMipmapLinearFilter; nm.magFilter = THREE.LinearFilter; nm.generateMipmaps = true; nm.anisotropy = 4; nm.needsUpdate = true;
  return { map, rm, nm };
}

const clock = { value: 0 };
function makeMaterial(env) {
  const A = atlas(), m = new THREE.MeshStandardMaterial({ vertexColors: true, map: A.map, roughnessMap: A.rm, normalMap: A.nm, roughness: 1.25, metalness: 0, envMap: env || null, envMapIntensity: .8 });
  m.name = 'compound-finish';
  m.onBeforeCompile = s => { s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr; varying vec3 vPbr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr; uniform float uT;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * vPbr.x, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vPbr.z < 0. ? -vPbr.z * (.18 + 1.9 * pow(max(0., sin(uT * 7.)), 6.)) : vPbr.z);'); };
  m.customProgramCacheKey = () => 'compound-finish';
  return m;
}

// where a face looks up its picture in the atlas (pixels of the 2048 canvas)
function uvFor(tile, P, N, i, cx) {
  const x = P[i], y = P[i + 1], z = P[i + 2], nx = abs(N[0]), ny = abs(N[1]), nz = abs(N[2]);
  const flat = () => nx >= ny && nx >= nz ? [z, y] : ny >= nz ? [x, z] : [x, y];
  if (tile === 'paint') { if (ny >= nx && ny >= nz) return [(z + 1.25) * 409.6, 512 + (x + .625) * 409.6]; if (nx >= nz) return [N[0] > 0 ? (1.25 - z) * 409.6 : 1024 + (z + 1.25) * 409.6, (1.25 - y) * 409.6]; return [(N[2] > 0 ? 1024 + (.65 + x) * 393.85 : 1536 + (.65 - x) * 393.85), 512 + (1.3 - y) * 393.85]; }
  if (tile === 'vinyl') { const [a, b] = flat(); return [256 + ((a % 1.2 + 1.2 + .6) % 1.2 - .6) * 394 * .96, 1280 - (((b % 1.2 + 1.2 + .6) % 1.2) - .6) * 394 * .96]; }
  if (tile === 'tyre') { const a = Math.atan2(y - cx[1], z - cx[2]); return [1024 + ((a / TAU + 1) % 1) * 1024, 1024 + min(1, max(0, (x - cx[0]) / .22 + .5)) * 191]; }
  if (tile === 'wall') { const [a, b] = nx >= ny && nx >= nz ? [z, y] : ny >= nz ? [x, z + 1.3] : [x, y]; return [512 + (((a + 40) % 2.6) / 2.6) * 1023, 2047 - min(2.59, max(0, b - .1)) / 2.6 * 511]; }
  const [a, b] = flat(); return [768 + max(-.99, min(.99, a / 1.35)) * 250, 1535 - max(0, min(1, b / 2.4)) * 505];
}

// the parts of a file, ready to merge: by group (the name's prefix). Flat pictures (lens, plate, sign, screen) are fitted to each part's box.
function prepare(gltf, ground = 0) {
  gltf.scene.updateMatrixWorld(true); const out = {};
  gltf.scene.traverse(o => { if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    const name = o.name || o.parent.name, fin = F[(o.material.name || '').split(/[._ ]/)[0]] || F.white, [hex, rough, metal, glow, tile] = fin;
    g.computeBoundingBox(); const bb = g.boundingBox, n = g.attributes.position.count, P = g.attributes.position.array, Nn = g.attributes.normal.array;
    const col = new Float32Array(n * 3), uv = new Float32Array(n * 2), pbr = new Float32Array(n * 3), c = new THREE.Color(hex), cx = [(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2];
    const sx = bb.max.x - bb.min.x || 1, sy = bb.max.y - bb.min.y || 1, sz = bb.max.z - bb.min.z || 1;
    for (let t = 0; t < n; t += 3) { const N = [0, 1, 2].map(k => (Nn[t * 3 + k] + Nn[t * 3 + 3 + k] + Nn[t * 3 + 6 + k]) / 3);
      for (let v = t; v < t + 3; v++) { let p;
        if (tile === 'lens' || tile === 'plate' || tile === 'screen' || tile === 'sign') {
          const side = sx <= sz && sx <= sy, u = side ? (N[0] > 0 ? (bb.max.z - P[v * 3 + 2]) : (P[v * 3 + 2] - bb.min.z)) / sz : (N[2] < 0 ? (bb.max.x - P[v * 3]) : (P[v * 3] - bb.min.x)) / sx, w = (bb.max.y - P[v * 3 + 1]) / sy;
          const [ox, oy, ow, oh] = tile === 'lens' ? [1028, 1284, 248, 248] : tile === 'plate' ? [1280, 1280, 256, 128] : tile === 'screen' ? [1536, 1280, 256, 192] : [0, 1536, 512, 160]; p = [ox + u * ow, oy + w * oh];
        } else p = uvFor(tile, P, N, v * 3, cx);
        uv[v * 2] = p[0] / 2048; uv[v * 2 + 1] = 1 - p[1] / 2048;
        // a little darkening near the ground: contact shade and road dirt
        const h = P[v * 3 + 1] - ground, k = .72 + .28 * min(1, max(0, h / .42));
        col[v * 3] = c.r * k; col[v * 3 + 1] = c.g * k; col[v * 3 + 2] = c.b * k; pbr[v * 3] = rough; pbr[v * 3 + 1] = metal; pbr[v * 3 + 2] = glow; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv', 'pbr'].includes(k)) g.deleteAttribute(k);
    (out[name.split('_')[0]] ||= []).push(g); });
  for (const k in out) out[k] = mergeGeometries(out[k]);
  return out;
}

export async function loadCompound(scene) {
  const t0 = performance.now(), L = new GLTFLoader(), [cart, props] = await Promise.all(['cart', 'props'].map(n => L.loadAsync(DIR + n + '.glb')));
  const t1 = performance.now(), mat = makeMaterial(scene.environment), t2 = performance.now(), C = prepare(cart), P = prepare(props), t3 = performance.now();
  return { mat, cart: C, props: P, ms: { files: Math.round(t1 - t0), atlas: Math.round(t2 - t1), geometry: Math.round(t3 - t2) }, tick: t => { clock.value = t; } };
}

// a soft dark patch under a thing that stands on the ground
export function contact(w, d, k = .62) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.beginPath(); g.roundRect(13, 15, 38, 98, 12); g.fill();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.name = 'contact'; m.renderOrder = 1; return m;
}

// ---- the golf cart. Forward is +z, its left +x. STEER is where the wheel is: the driver's hands are posed on it (compound-clips.js).
export const STEER = { x: .27, y: .98, z: .27, tilt: 35 * PI / 180, r: .168 };
export const DRIVER = { x: .27, y: .376, z: -.15 };
export function makeCart(A) {
  const g = new THREE.Group(); g.name = 'golfcart';
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); return b; };
  const root = new THREE.Bone(), body = bone(root, 0, .36, 0);
  const wheels = [[.50, .82], [-.50, .82], [.50, -.74], [-.50, -.74]].map(([x, z]) => { const yaw = bone(root, x, .235, z), spin = bone(yaw, 0, 0, 0); return { x, z, yaw, spin, front: z > 0 }; });
  const column = bone(body, STEER.x, STEER.y - .36, STEER.z), bones = [root, body, ...wheels.flatMap(w => [w.yaw, w.spin]), column];
  const skin = (geo, b) => { const n = geo.attributes.position.count, i = new Uint16Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = bones.indexOf(b); w[k * 4] = 1; } geo.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return geo; };
  const list = [skin(A.cart.b.clone(), body)];
  for (const w of wheels) { const q = A.cart.w.clone(); if (w.x < 0) q.rotateY(PI); list.push(skin(q.translate(w.x, .235, w.z), w.spin)); }
  list.push(skin(A.cart.s.clone().rotateX(STEER.tilt).translate(STEER.x, STEER.y, STEER.z), column));
  const geo = mergeGeometries(list), mesh = new THREE.SkinnedMesh(geo, A.mat); mesh.name = 'cart-body'; mesh.castShadow = mesh.receiveShadow = true;
  const near = new THREE.Group(); near.add(root, mesh); g.updateMatrixWorld(true); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7); geo.boundingSphere = mesh.boundingSphere;
  // the windscreen: two faintly dusty panes that mirror the sky
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'), R = rng(77);
  x.fillStyle = 'rgb(46,46,46)'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(255,255,255,${R() * .3})`; x.fillRect(R() * 256, 160 - R() * R() * 160, 1.4, 1.4); }
  const gr = x.createLinearGradient(0, 80, 0, 160); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.3)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 160);
  x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 16; for (const o of [40, 72]) { x.beginPath(); x.moveTo(o, 160); x.lineTo(o + 80, 0); x.stroke(); }
  const gg = new THREE.PlaneGeometry(.96, .63, 1, 1).rotateX(-Math.atan(.192)).translate(0, 1.35 - .36, .545 - (1.35 - 1.08) * .192);
  const glass = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0xc4d8dc, alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: .9, roughness: .04, metalness: .55, envMap: A.mat.envMap, envMapIntensity: 1.1, depthWrite: false, side: THREE.DoubleSide }));
  glass.name = 'cart-glass'; body.add(glass);
  const far = new THREE.Mesh(A.cart.l, A.mat); far.name = 'cart-far'; far.castShadow = far.receiveShadow = true;
  const lod = new THREE.LOD(); lod.addLevel(near, 0); lod.addLevel(far, 25); g.add(lod);
  const sh = contact(1.75, 3.0); sh.position.y = .012; g.add(sh);
  const n = new THREE.Vector3(0, sin(STEER.tilt), -cos(STEER.tilt)); let roll = 0, spin = 0, lean = 0, pitch = 0, last = 0;
  return { group: g, body, lod, tris: { near: geo.attributes.position.count / 3, far: A.cart.l.attributes.position.count / 3 },
    // v: speed, curve: 1/radius (positive = to the left), wheel: the steering wheel's angle
    drive(dt, v, curve, wheel) {
      const acc = dt > 0 ? (v - last) / dt : 0; last = v; spin += v * dt / .235; roll += dt * (2 + v);
      lean += (max(-.05, min(.05, -v * v * curve * .22)) - lean) * min(1, dt * 5); pitch += (max(-.035, min(.035, -acc * .012)) - pitch) * min(1, dt * 7);
      body.rotation.set(pitch + sin(roll * 2.3) * .0016 * v, 0, -lean); body.position.y = .36 + sin(roll * 3.7) * .0022 * v;
      for (const w of wheels) { w.spin.rotation.x = spin; w.yaw.rotation.y = w.front ? wheel / 7 : 0; }
      column.quaternion.setFromAxisAngle(n, wheel);
    } };
}
