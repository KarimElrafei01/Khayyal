// Trees: ficus grown by space colonization (real branching) with sprays of leaf cards on the twigs, and date palms with arching fronds.
import * as THREE from 'three';
import { lcg } from './street-util.js';

const V3 = THREE.Vector3;

function geoFrom(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); g.setAttribute('sw', new THREE.Float32BufferAttribute(o.sw, 1));
  g.setIndex(o.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const buf = () => ({ pos: [], nor: [], uv: [], col: [], sw: [], idx: [] });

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
  const r = lcg(seed), bark = buf(), leaf = buf();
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
  const bc = [.27, .22, .17];
  for (let i = 1; i < nodes.length; i++) { if (rad[i] < .02 && nodes[i].p.y > trunkH + .3) continue; const k = .8 + r() * .35; seg(bark, nodes[nodes[i].par].p, nodes[i].p, Math.max(rad[nodes[i].par], .008), Math.max(rad[i], .007), [bc[0] * k, bc[1] * k, bc[2] * k], rad[i] > .04 ? 6 : 4); }
  // leaf sprays on the twigs, several per twig node, in the whole crown volume
  const twigs = []; for (let i = 0; i < nodes.length; i++) if (rad[i] < .04 && nodes[i].p.y > trunkH * .8) twigs.push(i);
  const total = 520;
  for (let n = 0; n < total; n++) {
    const i = twigs[(r() * twigs.length) | 0], p = nodes[i].p.clone(); const out = p.clone().sub(ctr); const depth = Math.min(1, (out.x * out.x / Rx / Rx + (out.y * out.y) / Ry / Ry + out.z * out.z / Rx / Rx)); out.normalize();
    const dir = out.clone().multiplyScalar(.9).add(new V3((r() - .5) * 1.1, (r() - .3) * .9, (r() - .5) * 1.1)).normalize();
    const size = (.62 + r() * .36) * (1.15 - depth * .3), shade = .55 + .6 * depth + (p.y - trunkH) / (Ry * 2) * .22, gc = [(.78 + r() * .2) * Math.min(shade, 1), (.8 + r() * .16) * Math.min(shade, 1), (.6 + r() * .2) * Math.min(shade, 1)];
    spray(leaf, p, dir, size, ctr, r() < .5 ? atlasUV.ficusA : atlasUV.ficusB, gc, r);
  }
  return { bark: geoFrom(bark), leaf: geoFrom(leaf), height: cy + Ry, radius: Rx };
}

export function palmTemplate(seed, atlasUV) {
  const r = lcg(seed), bark = buf(), leaf = buf(), H = 7.5 + r() * 3.5, R0 = .25 + r() * .04, rings = 34, sides = 10;
  const lean = new V3((r() - .5) * .5, 0, (r() - .5) * .5);
  const P = t => new V3(lean.x * t * t * H * .12, t * H, lean.z * t * t * H * .12);
  let base = 0;
  for (let k = 0; k <= rings; k++) {
    const t = k / rings, c = P(t), rr = R0 * (1 - .22 * t) * (1 + .3 * Math.exp(-t * 14)) * (1 + .04 * Math.sin(k * 2.0)), scar = (k % 2) ? .78 : 1.05, col = [.42 * scar, .33 * scar, .22 * scar];
    for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2, n = new V3(Math.cos(a), 0, Math.sin(a)), wob = 1 + .05 * Math.sin(a * 5 + k); bark.pos.push(c.x + n.x * rr * wob, c.y, c.z + n.z * rr * wob); bark.nor.push(n.x, .15, n.z); bark.uv.push(i / sides, t); const j = .85 + .3 * ((i * 7 + k * 3) % 5) / 5; bark.col.push(col[0] * j, col[1] * j, col[2] * j); bark.sw.push(0); }
    if (k) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, a = base + (k - 1) * sides; bark.idx.push(a + i, a + j, a + sides + j, a + i, a + sides + j, a + sides + i); }
  }
  const top = P(1);
  // crown base bulge with frond stubs
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; seg(bark, top.clone().add(new V3(0, -.9, 0)), top.clone().add(new V3(Math.cos(a) * .55, -.55 - (k % 2) * .25, Math.sin(a) * .55)), .06, .035, [.24, .19, .12], 4); }
  seg(bark, top.clone().add(new V3(0, -1.1, 0)), top.clone().add(new V3(0, .35, 0)), .28, .2, [.3, .25, .16], 8);
  // fronds
  const nF = 30;
  for (let f = 0; f < nF; f++) {
    const az = f * 2.399 + r() * .4, layer = f / nF, pitch = (1 - layer) * 1.0 + .25 - layer * .95 + (r() - .5) * .2, L = 3.1 + r() * 1.2 + (1 - layer) * .3, dead = r() < .12;
    const dir = new V3(Math.cos(az), 0, Math.sin(az)), lat = new V3(-Math.sin(az), 0, Math.cos(az)), o0 = top.clone().add(new V3(0, -.2 + layer * .15, 0)).addScaledVector(dir, .25);
    const S = 6, Wq = L * .5, vcount = (S + 1) * 3, b0 = leaf.pos.length / 3;
    const frondUV = atlasUV.frond, tint = dead ? [.85, .62, .38] : [.7 + r() * .22, .86 + r() * .12, .62 + r() * .2];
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

// instance a template at placements [{x,y,z,s,rot,tint}], returns meshes
export function instanceTree(tpl, list, mats, group) {
  const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [geo, mat] of [[tpl.bark, mats.bark], [tpl.leaf, mats.leaf]]) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { q.setFromAxisAngle(new V3(0, 1, 0), p.rot); m.compose(new V3(p.x, p.y, p.z), q, new V3(p.s, p.s * (p.sy || 1), p.s)); im.setMatrixAt(i, m); c.setRGB(p.tint[0], p.tint[1], p.tint[2]); im.setColorAt(i, c); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); out.push(im);
  }
  return out;
}
