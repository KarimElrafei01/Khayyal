// Training bibs: a real mesh vest over the shirt. Cut and fitted to each body in its rest pose (neckline, armholes, shoulder
// straps, a hem, loose folds), skinned with the weights of the chest under it, printed with a number and a hem tape, the mesh
// a little see-through. Drawn by the same instanced skinning as the people, as a second "person" that copies the wearer.
import * as THREE from 'three';

const { sin, cos, PI, abs, max, min, hypot, atan2, floor, round } = Math;
const cl = (x, a, b) => min(b, max(a, x));
// top edge against the angle from the front: neckline, strap, armhole, strap, back neck  [angle, height as a part of body height]
const TOP = [[0, .752], [.26, .768], [.46, .815], [.78, .808], [1.05, .735], [1.35, .692], [PI / 2, .685], [1.8, .692], [2.1, .735], [2.36, .808], [2.68, .818], [2.9, .796], [PI, .79]];
const topAt = a => { let i = 0; while (i < TOP.length - 2 && a > TOP[i + 1][0]) i++; const [a0, y0] = TOP[i], [a1, y1] = TOP[i + 1]; let t = cl((a - a0) / (a1 - a0), 0, 1); t = t * t * (3 - 2 * t); return y0 + (y1 - y0) * t; };
const HEM = .535;

// ---- the cloth print: fine mesh holes, tape on every edge, the number (small in front, big behind)
function print(number) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = 'rgba(235,235,235,.9)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 3; y < H; y += 7) for (let x = (y % 14 < 7 ? 3 : 7); x < W; x += 8) g.fillRect(x, y, 3, 3);
  g.globalCompositeOperation = 'source-over';
  for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(0,0,0,${.02 + .05 * abs(sin(x * .051) * sin(x * .017))})`; g.fillRect(x, 0, 2, H); }   // creases
  g.fillStyle = '#20262c'; g.font = '900 170px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(number), W * .75, H * .56); g.font = '900 72px "Arial Black", Arial, sans-serif'; g.fillText(String(number), W * .25 + 46, H * .46);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

function fit(a, g, detailLevel) {
  const e = a.e, H = e.height, P = g.attributes.position.array, si = g.attributes.aSI.array, sw = g.attributes.aSW.array, uvA = g.attributes.aUV.array, names = e.bones.map(b => b[0]), nv = g.attributes.position.count;
  const limb = names.map(n => /upperarm|lowerarm|wrist|finger|metacarpal|upperleg|lowerleg|foot|toe|neck|head/.test(n));
  // the trunk: what is weighted to spine, hips, collar bones and shoulders
  const body = []; for (let v = 0; v < nv; v++) { const y = P[v * 3 + 1]; if (y < H * .46 || y > H * .85) continue; let w = 0; for (let k = 0; k < 4; k++) if (limb[si[v * 4 + k]]) w += sw[v * 4 + k] / 255; const kind = uvA[v * 4 + 2] % 256; if (w < .35 && kind !== 2 && kind !== 6) body.push(v); }
  let cz = 0, n = 0; for (const v of body) if (abs(P[v * 3 + 1] - H * .66) < .05) { cz += P[v * 3 + 2]; n++; } cz /= n || 1;
  const NA = detailLevel ? 24 : 56, NY = detailLevel ? 9 : 22, R = new Float32Array((NA + 1) * (NY + 1));
  const th = i => -PI / 2 + i / NA * PI * 2, yAt = (i, j) => { const a = abs(atan2(sin(th(i)), cos(th(i)))), hem = HEM + .006 * sin(th(i) * 5 + 1) + .004 * sin(th(i) * 11); return H * (hem + (topAt(a) - hem) * j / NY); };
  // how far the body reaches in each cell (angle, height): each body point is dropped into the few cells it can reach
  for (const v of body) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2] - cz, d = hypot(x, z), a = atan2(x, z), mid = (a + PI / 2) / (PI * 2) * NA, reach = .3 / (PI * 2) * NA;
    for (let c = Math.ceil(mid - reach); c <= mid + reach; c++) { const i = ((c % NA) + NA) % NA; let da = a - th(i); da = abs(atan2(sin(da), cos(da))); const q = d * cos(da), lo = yAt(i, 0), step = (yAt(i, NY) - lo) / NY;
      for (let j = max(0, Math.ceil((y - .045 - lo) / step)); j <= min(NY, floor((y + .045 - lo) / step)); j++) if (q > R[j * (NA + 1) + i]) R[j * (NA + 1) + i] = q; } }
  for (let j = 0; j <= NY; j++) for (let i = 0; i < NA; i++) R[j * (NA + 1) + i] ||= .12;
  // smooth it (a bib hangs, it does not follow every hollow) and never let it sink in
  for (let pass = 0; pass < 3; pass++) for (let j = 0; j <= NY; j++) { const row = Array.from({ length: NA }, (_, i) => R[j * (NA + 1) + i]); for (let i = 0; i < NA; i++) { const m = (row[(i + NA - 1) % NA] + row[i] * 2 + row[(i + 1) % NA]) / 4; R[j * (NA + 1) + i] = max(row[i] * .985, m); } }
  for (let j = NY - 1; j >= 0; j--) for (let i = 0; i < NA; i++) { const k = j * (NA + 1) + i; R[k] = max(R[k], R[k + NA + 1] - .02); }          // hangs from what is above
  for (let j = 0; j <= NY; j++) R[j * (NA + 1) + NA] = R[j * (NA + 1)];
  const pos = [], uv = [], tri = [];
  const put = (x, y, z, u, v) => { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const t = th(i), v = j / NY, y = yAt(i % NA, j), loose = (1 - v) * (1 - v), r = R[j * (NA + 1) + i] + .022 + .016 * loose + .0075 * sin(t * 9 + y * 23) * (.3 + loose) + .004 * sin(t * 17 - y * 41); put(sin(t) * r, y, cos(t) * r + cz, i / NA, (H * .83 - y) / (H * (.83 - HEM + .012))); }
  const quad = (a0, b0, c0, d0) => tri.push(a0, b0, d0, a0, d0, c0);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const a0 = j * (NA + 1) + i; quad(a0, a0 + 1, a0 + NA + 1, a0 + NA + 2); }
  // the two straps over the shoulders, front top to back top
  for (const side of [-1, 1]) { const col = t => { let best = 0, bd = 9; for (let i = 0; i < NA; i++) { const d = abs(atan2(sin(th(i) - t), cos(th(i) - t))); if (d < bd) { bd = d; best = i; } } return best; };
    const span = detailLevel ? 2 : 4, f0 = col(side * .5), b0 = col(side * (PI - .5)), steps = 6, rows = [];
    for (let s = 0; s <= steps; s++) { const row = []; for (let k = 0; k <= span; k++) { const fi = (f0 + side * k + NA) % NA, bi = (b0 - side * k + NA) % NA, A = NY * (NA + 1) + fi, B = NY * (NA + 1) + bi, u = s / steps;
          const x = pos[A * 3] + (pos[B * 3] - pos[A * 3]) * u, z = pos[A * 3 + 2] + (pos[B * 3 + 2] - pos[A * 3 + 2]) * u; let y = pos[A * 3 + 1] + (pos[B * 3 + 1] - pos[A * 3 + 1]) * u;
          if (s && s < steps) for (const v of body) if (abs(P[v * 3] - x) < .03 && abs(P[v * 3 + 2] - z) < .03) y = max(y, P[v * 3 + 1] + .019);
          row.push(s === 0 ? A : s === steps ? B : put(x, y, z, uv[A * 2], .02)); } rows.push(row); }
    for (let s = 0; s < steps; s++) for (let k = 0; k < span; k++) side > 0 ? quad(rows[s][k], rows[s][k + 1], rows[s + 1][k], rows[s + 1][k + 1]) : quad(rows[s][k + 1], rows[s][k], rows[s + 1][k + 1], rows[s + 1][k]); }
  // weights of the chest under each point
  const count = pos.length / 3, I = new Uint8Array(count * 4), Wt = new Uint8Array(count * 4), U = new Uint16Array(count * 4), UVu = new Uint16Array(count * 4);
  const CELL = .06, cell = (x, y, z) => (floor(x / CELL) + 64) + (floor(y / CELL) + 64) * 128 + (floor(z / CELL) + 64) * 16384, grid = new Map();
  for (const v of body) { const k = cell(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); (grid.get(k) || grid.set(k, []).get(k)).push(v); }
  for (let i = 0; i < count; i++) { let best = body[0], bd = 1e9; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    for (let r = 1; bd === 1e9 && r < 6; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (const v of grid.get(cell(x + dx * CELL, y + dy * CELL, z + dz * CELL)) || []) { const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 + (P[v * 3 + 2] - z) ** 2; if (d < bd) { bd = d; best = v; } }
    I.set(si.subarray(best * 4, best * 4 + 4), i * 4); Wt.set(sw.subarray(best * 4, best * 4 + 4), i * 4);
    U.set([round(cl(uv[i * 2], 0, 1) * 65535), round(cl(uv[i * 2 + 1], 0, 1) * 65535), 7, 3 + 5 * 256], i * 4); }   // kind 7 (plain cloth) from atlas 0, tinted by the headwear colour, alpha as printed
  // edge tape: darker by drawing thin bands along the outline, in the same cloth
  const tape = []; const band = (ring, dy) => { let prev = null; for (const k of ring) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], l = hypot(x, z - cz) || 1, ox = x / l * .0025, oz = (z - cz) / l * .0025; const a0 = put(x + ox, y + dy, z + oz, .5, .01), a1 = put(x + ox, y - dy, z + oz, .5, .012); tape.push(a0, a1, k); if (prev) quad(prev[0], a0, prev[1], a1); prev = [a0, a1]; } };
  band(Array.from({ length: NA + 1 }, (_, i) => i), .009); band(Array.from({ length: NA + 1 }, (_, i) => NY * (NA + 1) + i), .008);
  const total = pos.length / 3, I2 = new Uint8Array(total * 4), W2 = new Uint8Array(total * 4), U2 = new Uint16Array(total * 4); I2.set(I); W2.set(Wt); U2.set(U);
  for (let t = 0; t < tape.length; t += 3) for (let k = 0; k < 2; k++) { const v = tape[t + k], from = tape[t + 2]; I2.set(I.subarray(from * 4, from * 4 + 4), v * 4); W2.set(Wt.subarray(from * 4, from * 4 + 4), v * 4); U2.set([32768, round(uv[v * 2 + 1] * 65535), 7, 5 + 4 * 256], v * 4); }   // tape: the accessory colour
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); G.setIndex(tri); G.computeVertexNormals();
  const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', G.attributes.position); o.setAttribute('normal', G.attributes.normal); o.setAttribute('aUV', new THREE.BufferAttribute(U2, 4, true)); o.setAttribute('aSI', new THREE.BufferAttribute(I2, 4)); o.setAttribute('aSW', new THREE.BufferAttribute(W2, 4, true)); o.setIndex(G.index); o.instanceCount = 0; return o;
}

/** wearers: [{ arch (the body's), number }]. Returns { archs } for a second crowd, in the same order. */
export async function makeBibArchs(assets, wearers, T) {
  const { makeMaterials, detailTexture } = await import(`../../${T}/people-shader.js`), { applyTunnelShade } = await import(`../../${T}/tunnel-shared.js`);
  const detail = assets.detail || detailTexture(), shapes = new Map();
  return { archs: wearers.map(({ arch: a, number }) => {
    let geos = shapes.get(a.name); if (!geos) shapes.set(a.name, geos = [fit(a, a.geos[0], 0), fit(a, a.geos[0], 1)]);
    const { mat, depth, u } = makeMaterials({ bones: a.bones, detail, atlases: { a: [print(number), ...assets.atlases.a.slice(1)], n1: assets.atlases.n1 }, e: a.e }); applyTunnelShade(mat);
    const bi = n => a.e.bones.findIndex(b => b[0] === n); u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...a.e.bones[bi('head')][2]);
    return { ...a, name: a.name + '-bib', geos, mat, depth, u };
  }) };
}
