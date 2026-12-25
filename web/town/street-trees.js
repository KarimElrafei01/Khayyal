// Trees: ficus grown by space colonization (real branching) with sprays of leaf cards on the twigs, and date palms with arching fronds.
import * as THREE from 'three';
import { lcg } from './street-util.js';

const V3 = THREE.Vector3;

function geoFrom(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); const pm = new Uint8Array(o.sw.length * 4); o.sw.forEach((w, i) => { pm[i * 4] = o.rough * 255; pm[i * 4 + 1] = o.trans * 255; pm[i * 4 + 3] = Math.min(1, w) * 255; }); g.setAttribute('pm', new THREE.BufferAttribute(pm, 4, true));
  g.setIndex(o.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const buf = (rough, trans = 0) => ({ pos: [], nor: [], uv: [], col: [], sw: [], idx: [], rough, trans });

// tapered 5-sided branch segment
function seg(o, a, b, ra, rb, col, sides = 5) {
  const d = b.clone().sub(a).normalize(), s1 = new V3().crossVectors(d, Math.abs(d.y) > .9 ? new V3(1, 0, 0) : new V3(0, 1, 0)).normalize(), s2 = new V3().crossVectors(d, s1).normalize(), base = o.pos.length / 3;
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < sides; i++) {
    const t = i / sides * Math.PI * 2, n = s1.clone().multiplyScalar(Math.cos(t)).add(s2.clone().multiplyScalar(Math.sin(t))), p = (ring ? b : a).clone().add(n.clone().multiplyScalar(ring ? rb : ra));
    o.pos.push(p.x, p.y, p.z); o.nor.push(n.x, n.y, n.z); o.uv.push(i / sides, ring); o.col.push(col[0], col[1], col[2]); o.sw.push(0);
  }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; o.idx.push(base + i, base + j, base + sides + j, base + i, base + sides + j, base + sides + i); }
}

// one leaf spray: a card with its base at p, pointing along dir, rolled randomly; normals bent outwards from the crown centre so the crown shades like a volume
function spray(o, p, dir, size, ctr, uvr, col, r, wob = 1) {
  const up = dir.clone().normalize(), side = new V3().crossVectors(up, Math.abs(up.y) > .95 ? new V3(1, 0, 0) : new V3(0, 1, 0)).normalize();
  side.applyAxisAngle(up, r() * Math.PI * 2); const nrm = new V3().crossVectors(side, up).normalize();
  const out = p.clone().sub(ctr).normalize(), base = o.pos.length / 3;
  const hw = size * .5 * (.9 + r() * .3), hl = size * (.9 + r() * .3), lift = .12 * size;
  const corners = [[-hw, 0], [hw, 0], [hw, hl], [-hw, hl]], uvs = [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]], [uvr[0], uvr[3]]];
  for (let i = 0; i < 4; i++) {
    const [x, y] = corners[i], q = p.clone().add(side.clone().multiplyScalar(x)).add(up.clone().multiplyScalar(y)).add(nrm.clone().multiplyScalar(lift * (Math.abs(x) / hw) * -1 + (y / hl) * lift));
    const n = nrm.clone().multiplyScalar(.3).add(out.clone().multiplyScalar(.8)).normalize();
    o.pos.push(q.x, q.y, q.z); o.nor.push(n.x, n.y, n.z); o.uv.push(uvs[i][0], uvs[i][1]); o.col.push(col[0], col[1], col[2]); o.sw.push(wob);
  }
  o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

export function ficusTemplate(seed, atlasUV) {
  const r = lcg(seed), bark = buf(.95), leaf = buf(.8, 1);
  const trunkH = 2.2 + r() * .7, Rx = 1.9 + r() * .7, Ry = 1.5 + r() * .6, cy = trunkH + Ry * .75;
  const ctr = new V3(0, cy, 0), nodes = [{ p: new V3(0, 0, 0), par: -1 }];
  for (let y = .3; y <= trunkH; y += .3) nodes.push({ p: new V3((r() - .5) * .06, y, (r() - .5) * .06), par: nodes.length - 1 });
  const att = []; while (att.length < 380) { const p = new V3((r() * 2 - 1) * Rx, (r() * 2 - 1) * Ry, (r() * 2 - 1) * Rx); if (p.x * p.x / Rx / Rx + p.y * p.y / Ry / Ry + p.z * p.z / Rx / Rx < 1) att.push(p.add(ctr)); }
  const step = .3, kill = .42, infl = 1.6;
  for (let it = 0; it < 90 && att.length; it++) {
    const acc = new Map();
    for (const a of att) { let bi = -1, bd = infl * infl; for (let i = 0; i < nodes.length; i++) { const d = nodes[i].p.distanceToSquared(a); if (d < bd) { bd = d; bi = i; } } if (bi >= 0) { const v = a.clone().sub(nodes[bi].p).normalize(); const e = acc.get(bi); e ? e.add(v) : acc.set(bi, v); } }
    if (!acc.size) break;
    for (const [i, v] of acc) { v.normalize().add(new V3((r() - .5) * .35, (r() - .5) * .2 + .05, (r() - .5) * .35)).normalize(); nodes.push({ p: nodes[i].p.clone().addScaledVector(v, step), par: i }); }
    for (let k = att.length - 1; k >= 0; k--) for (let i = nodes.length - 1; i >= Math.max(0, nodes.length - acc.size - 1); i--) if (nodes[i].p.distanceToSquared(att[k]) < kill * kill) { att.splice(k, 1); break; }
  }
  // pipe model radii
  const rad = new Float32Array(nodes.length).fill(0), kids = new Int16Array(nodes.length);
  for (let i = nodes.length - 1; i > 0; i--) { if (!kids[i]) rad[i] = Math.max(rad[i], .011); const pI = nodes[i].par; rad[pI] = Math.sqrt(rad[pI] * rad[pI] + rad[i] * rad[i]); kids[pI]++; }
  const trunkR = .15 + r() * .04; for (let i = 0; i <= Math.round(trunkH / .3); i++) rad[i] = Math.max(rad[i] * 1.0, trunkR * (1 - i / (trunkH / .3) * .22));
  const bc = [.24, .19, .14];
  for (let i = 1; i < nodes.length; i++) { if (rad[i] < .02 && nodes[i].p.y > trunkH + .3) continue; const k = .8 + r() * .35; seg(bark, nodes[nodes[i].par].p, nodes[i].p, Math.max(rad[nodes[i].par], .008), Math.max(rad[i], .007), [bc[0] * k, bc[1] * k, bc[2] * k], rad[i] > .04 ? 6 : 4); }
  // leaf sprays on the twigs, several per twig node, in the whole crown volume
  const twigs = []; for (let i = 0; i < nodes.length; i++) if (rad[i] < .04 && nodes[i].p.y > trunkH * .8) twigs.push(i);
  const total = 430;
  for (let n = 0; n < total; n++) {
    const i = twigs[(r() * twigs.length) | 0], p = nodes[i].p.clone(); const out = p.clone().sub(ctr); const depth = Math.min(1, (out.x * out.x / Rx / Rx + (out.y * out.y) / Ry / Ry + out.z * out.z / Rx / Rx)); out.normalize();
    const dir = out.clone().multiplyScalar(.9).add(new V3((r() - .5) * 1.1, (r() - .3) * .9, (r() - .5) * 1.1)).normalize();
    const size = (.66 + r() * .36) * (1.15 - depth * .3), shade = .55 + .6 * depth + (p.y - trunkH) / (Ry * 2) * .22, gc = [(.78 + r() * .2) * Math.min(shade, 1), (.8 + r() * .16) * Math.min(shade, 1), (.6 + r() * .2) * Math.min(shade, 1)];
    spray(leaf, p, dir, size, ctr, r() < .5 ? atlasUV.ficusA : atlasUV.ficusB, gc, r);
  }
  return { bark: geoFrom(bark), leaf: geoFrom(leaf), height: cy + Ry, radius: Rx, plainBark: true };
}

// trunk bark from the leaf atlas: strips of one ring each
const BARK = { royal: [1 - 575 / 1024, 1 - 513 / 1024], date: [0, 63 / 1024] };
export function palmTemplate(seed, atlasUV, royal = false) {
  const r = lcg(seed), bark = buf(.97), leaf = buf(.95, 1), H = royal ? 9.5 + r() * 1.5 : 7.5 + r() * 3.5, R0 = royal ? .25 : .23 + r() * .03, rings = royal ? 26 : 32, sides = 10;
  const lean = new V3((r() - .5) * .5, 0, (r() - .5) * .5);
  const P = t => new V3(lean.x * t * t * H * .12, t * H, lean.z * t * t * H * .12);
  const [v0, v1] = royal ? BARK.royal : BARK.date, base = royal ? [.40, .37, .31] : [.40, .31, .20];
  // one ring of the trunk with its own vertices, so scars stay sharp: radius a at the bottom, b at the top
  const ring = (p, q, a, b, col, turn = 0) => { const o = bark.pos.length / 3, wob = []; for (let i = 0; i <= sides; i++) wob.push(royal ? 1 : .93 + r() * .14); wob[sides] = wob[0];
    for (const [c, rr, v, k] of [[p, a, v0, royal ? .96 : .7], [q, b, v1, royal ? 1.02 : 1.12]]) for (let i = 0; i <= sides; i++) { const an = i / sides * Math.PI * 2 + turn, nx = Math.cos(an), nz = Math.sin(an), R = rr * wob[i]; bark.pos.push(c.x + nx * R, c.y, c.z + nz * R); bark.nor.push(nx, royal ? .05 : .12, nz); bark.uv.push(i / sides * .937, v); bark.col.push(col[0] * k, col[1] * k, col[2] * k); bark.sw.push(0); }
    for (let i = 0; i < sides; i++) { const m = o + i, n = o + sides + 1 + i; bark.idx.push(m, n + 1, m + 1, m, n, n + 1); } };
  const radius = t => R0 * (royal ? 1 - .3 * t + .12 * Math.sin(Math.PI * Math.min(1, t * 1.7)) : 1 - .16 * t);
  for (let k = 0; k < rings; k++) {
    const t = k / rings, t2 = (k + 1) / rings, j = .8 + r() * .4, age = 1 - .25 * Math.exp(-t * 7), col = [base[0] * j * age, base[1] * j * age, base[2] * j * age * (royal ? 1 : .95 + r() * .1)];
    ring(P(t), P(t2 + (royal ? 0 : .25 / rings)), radius(t) * (royal ? 1 : .86), radius(t2) * (royal ? 1 : 1.17), col, royal ? 0 : (k % 2) * Math.PI / sides);
  }
  // a swollen, rooty foot
  const dk = [base[0] * .55, base[1] * .52, base[2] * .5];
  ring(new V3(0, 0, 0), P(.22 / H), R0 * 2.0, R0 * 1.45, dk, .3); ring(P(.22 / H), P(.6 / H), R0 * 1.45, R0 * 1.04, [base[0] * .75, base[1] * .72, base[2] * .7], .3);
  const top = P(1);
  if (royal) ring(top, P(1 + 1.3 / H), R0 * .82, R0 * .55, [.13, .24, .08]); // the smooth green crown shaft
  if (royal) top.y += 1.2;
  // crown base bulge with frond stubs
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; seg(bark, top.clone().add(new V3(0, -.9, 0)), top.clone().add(new V3(Math.cos(a) * .55, -.55 - (k % 2) * .25, Math.sin(a) * .55)), .06, .035, [.24, .19, .12], 4); }
  seg(bark, top.clone().add(new V3(0, -1.1, 0)), top.clone().add(new V3(0, .35, 0)), .28, .2, [.3, .25, .16], 8);
  // fronds
  const nF = 30;
  for (let f = 0; f < nF; f++) {
    const az = f * 2.399 + r() * .4, layer = f / nF, pitch = (1 - layer) * 1.0 + .25 - layer * .95 + (r() - .5) * .2, L = 3.1 + r() * 1.2 + (1 - layer) * .3, dead = r() < .12;
    const dir = new V3(Math.cos(az), 0, Math.sin(az)), lat = new V3(-Math.sin(az), 0, Math.cos(az)), o0 = top.clone().add(new V3(0, -.2 + layer * .15, 0)).addScaledVector(dir, .25);
    const S = 6, Wq = L * .5 * .742, vcount = (S + 1) * 3, b0 = leaf.pos.length / 3;
    const frondUV = [0, .0645, .98, .4355], tint = dead ? [.85, .62, .38] : [.7 + r() * .22, .86 + r() * .12, .62 + r() * .2];
    for (let s = 0; s <= S; s++) {
      const t = s / S, ang = pitch - t * t * 1.5 - t * .15, hx = t * L, c = o0.clone(); // build the arc by integrating the angle
      let px = 0, py = 0; for (let q = 1; q <= s; q++) { const tt = q / S, a2 = pitch - tt * tt * 1.5 - tt * .15; px += Math.cos(a2) * L / S; py += Math.sin(a2) * L / S; }
      c.addScaledVector(dir, px).add(new V3(0, py, 0));
      for (let rw = 0; rw < 3; rw++) {
        const lv = (rw - 1), vtx = c.clone().addScaledVector(lat, lv * Wq * .5 * (1 - t * .15)).add(new V3(0, Math.abs(lv) * Wq * .1 * (1 - t * .5), 0)).add(new V3(0, -Math.abs(lv) * Wq * .04 * t * t * 4, 0));
        const nn = new V3(-Math.sin(ang) * dir.x * 0, 1, 0).add(lat.clone().multiplyScalar(lv * -.45)).add(dir.clone().multiplyScalar(-Math.sin(ang) * .0)).normalize();
        leaf.pos.push(vtx.x, vtx.y, vtx.z); leaf.nor.push(nn.x, nn.y, nn.z); leaf.uv.push(frondUV[0] + t * (frondUV[2] - frondUV[0]), frondUV[1] + (rw / 2) * (frondUV[3] - frondUV[1]));
        const sh = .75 + .35 * (1 - layer) + .15 * t; leaf.col.push(tint[0] * sh, tint[1] * sh, tint[2] * sh); leaf.sw.push(.4 + t * .8);
      }
    }
    for (let s = 0; s < S; s++) for (let rw = 0; rw < 2; rw++) { const a = b0 + s * 3 + rw, b = a + 1, c2 = a + 4, d = a + 3; leaf.idx.push(a, b, c2, a, c2, d); }
  }
  return { bark: geoFrom(bark), leaf: geoFrom(leaf), height: H + 3, radius: 3.6 };
}

// bark and leaves share one geometry and the leaf material: bark samples a solid white corner of the leaf atlas
function joined(tpl) {
  const a = tpl.bark, b = tpl.leaf, g = new THREE.BufferGeometry(), na = a.attributes.position.count;
  for (const k of ['position', 'normal', 'uv', 'color', 'pm']) { const x = a.attributes[k], y = b.attributes[k], arr = new x.array.constructor(x.array.length + y.array.length); arr.set(x.array); arr.set(y.array, x.array.length); g.setAttribute(k, new THREE.BufferAttribute(arr, x.itemSize, x.normalized)); }
  const uv = g.attributes.uv.array; if (tpl.plainBark) for (let i = 0; i < na; i++) { uv[i * 2] *= .937; uv[i * 2 + 1] = BARK.royal[0] + (i % 2 ? .8 : .2) * (BARK.royal[1] - BARK.royal[0]); }
  const col = g.attributes.color.array; for (let i = 0; i < col.length; i++) col[i] = Math.sqrt(col[i]);
  const idx = [...a.index.array]; for (const i of b.index.array) idx.push(i + na); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// instance a template at placements [{x,y,z,s,rot,tint}], returns meshes
export function instanceTree(tpl, list, mats, group, shadow = true) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  const im = new THREE.InstancedMesh(tpl.joined ||= joined(tpl), mats.leaf, list.length);
  list.forEach((p, i) => { q.setFromAxisAngle(new V3(0, 1, 0), p.rot); m.compose(new V3(p.x, p.y, p.z), q, new V3(p.s, p.s * (p.sy || 1), p.s)); im.setMatrixAt(i, m); c.setRGB(p.tint[0], p.tint[1], p.tint[2]); im.setColorAt(i, c); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); return [im];
}

// ---------- the royal palm of the new districts, with its own leaf picture. Near and far are the same crown (same fronds, same droop, same colour),
// only cut into fewer pieces far off, so nothing changes to the eye at the switch.
function royalTextures() { // top half: one plumose frond (stalk along the middle); bottom half: smooth pale trunk with faint ring scars
  const W = 1024, H = 512, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const c = make(), x = c.getContext('2d'), a = make(), m = a.getContext('2d'), r = lcg(9113);
  x.fillStyle = '#2c4a22'; x.fillRect(0, 0, W, 256); m.fillStyle = '#000'; m.fillRect(0, 0, W, 256); m.fillStyle = '#fff'; m.fillRect(0, 256, W, 256);
  const greens = ['#1f4420', '#2a5226', '#345c28', '#25502c', '#3d6a2c', '#1b3a1d', '#47702f'];
  for (let i = 0; i < 330; i++) { // leaflets: at many angles off the stalk, long in the middle of the frond, sweeping to the tip
    const t = i / 330, sd = i % 2 ? 1 : -1, bx = 40 + t * 920 + r() * 10, len = (70 + 90 * Math.sin(Math.PI * Math.min(1, t * .85 + .12))) * (.6 + r() * .55), ang = sd * (1.25 - t * .75 - r() * .5), w = 4.5 + r() * 3.5;
    const ex = bx + Math.cos(ang) * len, ey = 128 + Math.sin(ang) * len * .95, mx = bx + Math.cos(ang) * len * .55 - 8, my = 128 + Math.sin(ang) * len * .6;
    for (const [g, fill] of [[x, greens[(r() * greens.length) | 0]], [m, '#fff']]) { g.fillStyle = fill; g.beginPath(); g.moveTo(bx - w, 128); g.quadraticCurveTo(mx - w, my, ex, Math.max(2, Math.min(253, ey))); g.quadraticCurveTo(mx + w, my, bx + w, 128); g.fill(); }
  }
  for (const [g, col] of [[x, '#6c7a3a'], [m, '#fff']]) { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 128); g.lineTo(975, 128); g.stroke(); }
  x.fillStyle = '#d6d5cf'; x.fillRect(0, 256, W, 256);
  for (let i = 0; i < 1600; i++) { x.fillStyle = r() < .5 ? `rgba(90,88,80,${.04 + r() * .12})` : `rgba(250,248,240,${.08 + r() * .2})`; x.fillRect(r() * W, 256 + r() * 256, 6 + r() * 46, 2 + r() * 6); }
  for (let y = 270; y < 512; y += 30) { x.fillStyle = `rgba(80,76,66,${.18 + r() * .14})`; x.fillRect(0, y + r() * 6, W, 3); }
  const tex = (img, srgb) => { const t = new THREE.CanvasTexture(img); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  // the cut-out keeps its fullness far off: in every smaller size the alpha is raised until as much of it passes the test as at full size
  const cover = (d, k) => { let n = 0, all = 0; for (let y = 0; y < d.height >> 1; y++) for (let i = 0; i < d.width; i++) { all++; if (d.data[(y * d.width + i) * 4 + 1] * k > 127) n++; } return n / all; };
  const full = cover(m.getImageData(0, 0, W, H), 1), levels = [a]; let prev = a;
  for (let w = W >> 1, h = H >> 1; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) {
    const l = document.createElement('canvas'); l.width = w; l.height = h; const g = l.getContext('2d', { willReadFrequently: true }); g.drawImage(prev, 0, 0, w, h); prev = l;
    const d = g.getImageData(0, 0, w, h), out = document.createElement('canvas'); out.width = w; out.height = h; let lo = 1, hi = 4;
    if (h > 1) for (let it = 0; it < 9; it++) { const k = (lo + hi) / 2; if (cover(d, k) < full * 1.08) lo = k; else hi = k; }
    for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.min(255, d.data[i + 1] * lo);
    out.getContext('2d').putImageData(d, 0, 0); levels.push(out); if (w === 1 && h === 1) break;
  }
  const alpha = tex(a, false); alpha.mipmaps = levels; alpha.generateMipmaps = false;
  return { map: tex(c, true), alpha };
}
function royalGeometry(far) {
  const r = lcg(2310), o = buf(.9, .35), H = 10.2, sides = far ? 6 : 12, rings = far ? 4 : 14;
  const V = (p, n, u, v, col, sw = 0) => { o.pos.push(p.x, p.y, p.z); o.nor.push(n.x, n.y, n.z); o.uv.push(u, v); o.col.push(Math.sqrt(col[0]), Math.sqrt(col[1]), Math.sqrt(col[2])); o.sw.push(sw); };
  const grid = (nu, nv, base) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = base + j * (nu + 1) + i, q = p + nu + 1; o.idx.push(p, q + 1, p + 1, p, q, q + 1); } };
  const tube = (y0, y1, n, radius, col) => { const base = o.pos.length / 3; for (let j = 0; j <= n; j++) { const t = j / n, R = radius(t); for (let i = 0; i <= sides; i++) { const an = i / sides * Math.PI * 2; V(new V3(Math.cos(an) * R, y0 + (y1 - y0) * t, Math.sin(an) * R), new V3(Math.cos(an), .05, Math.sin(an)), i / sides, .02 + .46 * t, col); } } grid(sides, n, base); };
  // a smooth pale column, swollen at the foot and a little at the waist, then the green crown shaft
  tube(0, H, rings, t => .25 * (1 - .28 * t) + .15 * Math.max(0, 1 - t * 14) + .035 * Math.sin(Math.PI * Math.min(1, t * 1.6)), [.50, .52, .54]);
  tube(H, H + 1.45, far ? 2 : 6, t => .2 * (1 - .45 * t) + .045 * Math.sin(Math.PI * Math.min(1, t * 1.8)), [.10, .24, .06]);
  const top = new V3(0, H + 1.4, 0), heart = new V3(0, H + 1.1, 0), nF = 24, S = far ? 4 : 8;
  for (let f = 0; f < nF; f++) {
    const az = f * 2.399 + r() * .35, layer = f / (nF - 1), pitch = 1.3 - layer * 1.65 + (r() - .5) * .25, L = 3.5 + r() * .8 - (1 - layer) * .5, age = r();
    const dir = new V3(Math.cos(az), 0, Math.sin(az)), lat = new V3(-dir.z, 0, dir.x), W = L * .42;
    // deep green: young upright fronds fresher, the hanging ones darker
    const sh = .62 + .45 * (1 - layer) + age * .2, col = [(.62 + age * .3) * sh, (.86 + (1 - layer) * .14) * sh, (.74 + (1 - age) * .2) * sh];
    const spine = [new V3().copy(top).addScaledVector(dir, .12)];
    { let px = 0, py = 0; const fine = 16; for (let q = 1; q <= fine; q++) { const t = q / fine, ang = pitch - t * t * 1.55 - t * .2; px += Math.cos(ang) * L / fine; py += Math.sin(ang) * L / fine; if (q % (fine / S) === 0) spine.push(new V3().copy(top).addScaledVector(dir, .12 + px).add(new V3(0, py, 0))); } }
    for (const keel of [false, true]) { // two cards a frond: leaflets spread to the sides, and leaflets standing and hanging off the stalk
      const base = o.pos.length / 3;
      for (let rw = 0; rw < 3; rw++) for (let s = 0; s <= S; s++) {
        const t = s / S, lv = rw - 1, w = W * .5 * (1 - t * t * .25), p = spine[s].clone();
        if (keel) p.add(new V3(0, lv > 0 ? w * .55 : lv < 0 ? -w * .85 : 0, 0)).addScaledVector(lat, lv * w * .35);
        else p.addScaledVector(lat, lv * w).add(new V3(0, -Math.abs(lv) * w * (.22 + .25 * t), 0));
        V(p, p.clone().sub(heart).normalize().add(new V3(0, .75, 0)).normalize(), t, .5 + (rw / 2) * .5, col, .2 + t * .8);
      }
      grid(S, 2, base);
    }
  }
  return geoFrom(o);
}
let ROYAL = null; // made once: { near, far, material }
export function makeRoyal(leafMat) {
  if (ROYAL) return ROYAL;
  const t = royalTextures(), m = leafMat.clone(); m.name = 'st-royal'; m.map = t.map; m.alphaMap = t.alpha; m.envMapIntensity = .3;
  m.onBeforeCompile = leafMat.onBeforeCompile; m.customProgramCacheKey = leafMat.customProgramCacheKey; // the same shader as the other leaves
  return ROYAL = { near: royalGeometry(false), far: royalGeometry(true), material: m };
}
export function instanceRoyal(royal, list, group, far) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new V3(0, 1, 0), im = new THREE.InstancedMesh(far ? royal.far : royal.near, royal.material, list.length);
  list.forEach((p, i) => { q.setFromAxisAngle(up, p.rot); m.compose(new V3(p.x, p.y, p.z), q, new V3(p.s, p.s, p.s)); im.setMatrixAt(i, m); im.setColorAt(i, c.setRGB(...p.tint)); });
  im.castShadow = !far; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'street-tree'; im.matrixAutoUpdate = false; group.add(im); return im;
}
