// Tools that make clothing follow Khayyal: shells cut from his own skin (same bones, so they cannot clip),
// hanging garments that are pushed out by his legs, and a cape simulated against capsules on his body.
import * as THREE from 'three';
const { sin, cos, PI, min, max, sqrt, abs, hypot, round } = Math, TAU = PI * 2;
export const cl = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

export async function bodyData(hero) {
  const [lj, lb] = await Promise.all([fetch('/web/body/hero-lite.json').then(r => r.json()), fetch('/web/body/hero-lite.bin').then(r => r.arrayBuffer())]);
  const mesh = {}, mid = {};
  hero.root.traverse(o => { if (o.isSkinnedMesh && ['suit', 'mask', 'boots'].includes(o.name)) mesh[o.name] = o; });
  for (const n in mesh) mid[n] = new Uint32Array(lb, ...lj[n].mid);
  const skeleton = mesh.suit.skeleton, bi = Object.fromEntries(skeleton.bones.map((b, i) => [b.name, i]));
  return { mesh, mid, skeleton, bi, root: hero.root, bone: hero.bone, rest: n => hero.bone[n].userData.rest };
}

// put a rigid object, modelled in bind-pose coordinates, onto a bone
export function onBone(B, bone, obj) { const g = new THREE.Group(); g.position.copy(B.rest(bone)).negate(); g.add(obj); B.bone[bone].add(g); return g; }

const skinned = (B, pos, nor, si, sw, idx, mat) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); if (!nor) g.computeVertexNormals();
  const m = new THREE.SkinnedMesh(g, mat); m.bind(B.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m;
};

// cut the part of a body mesh where field(x,y,z) < 0 (edges are split exactly on the boundary) and lift it off the skin by off
export function shell(B, part, field, off, mat) {
  const src = B.mesh[part].geometry, P = src.attributes.position, N = src.attributes.normal, SI = src.attributes.skinIndex, SW = src.attributes.skinWeight, idx = B.mid[part];
  const pos = [], nor = [], si = [], sw = [], out = [], seen = new Map(), F = new Map();
  const f = i => { let v = F.get(i); if (v === undefined) F.set(i, v = field(P.getX(i), P.getY(i), P.getZ(i))); return v; };
  const vert = (a, b, t) => { // vertex on edge a-b at t (t = 0 -> a)
    const key = a === b ? a : (a < b ? a + '_' + b : b + '_' + a); let r = seen.get(key); if (r !== undefined) return r;
    const g = (A, i, c) => [A.getX(i), A.getY(i), A.getZ(i)][c], p = [0, 1, 2].map(c => lerp(g(P, a, c), g(P, b, c), t)), n = [0, 1, 2].map(c => lerp(g(N, a, c), g(N, b, c), t)), l = hypot(...n) || 1, o = typeof off === 'function' ? off(...p) : off;
    const w = new Map(); for (const [i, k] of [[a, 1 - t], [b, t]]) for (let c = 0; c < 4; c++) { const x = SW.getComponent(i, c) * k; if (x > 0) w.set(SI.getComponent(i, c), (w.get(SI.getComponent(i, c)) || 0) + x); }
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1; while (top.length < 4) top.push([0, 0]);
    r = pos.length / 3; for (let c = 0; c < 3; c++) { pos.push(p[c] + n[c] / l * o); nor.push(n[c] / l); } for (const [bi, x] of top) { si.push(bi); sw.push(x / sum); }
    seen.set(key, r); return r;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], d = [f(v[0]), f(v[1]), f(v[2])], inside = (d[0] < 0) + (d[1] < 0) + (d[2] < 0); if (!inside) continue;
    const poly = [];
    for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3], da = d[i], db = d[(i + 1) % 3]; if (da < 0) poly.push(vert(a, a, 0)); if ((da < 0) !== (db < 0)) poly.push(vert(a, b, da / (da - db))); }
    for (let i = 2; i < poly.length; i++) out.push(poly[0], poly[i - 1], poly[i]);
  }
  return skinned(B, pos, nor, si, sw, out, mat);
}

// a parametric sheet skinned by rule: at(u,v) -> [x,y,z], weights(x,y,z,u,v) -> [[bone, w], ...]
export function skinSheet(B, nu, nv, at, weights, mat) {
  const pos = [], uv = [], si = [], sw = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = at(u, v), w = weights(...p, u, v).slice(0, 4); pos.push(...p); uv.push(u, v); const s = w.reduce((a, x) => a + x[1], 0) || 1; while (w.length < 4) w.push([null, 0]); for (const [n, x] of w) { si.push(n ? B.bi[n] : 0); sw.push(x / s); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const m = skinned(B, pos, null, si, sw, idx, mat); m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return m;
}

// ---- hanging garments (kilt, coat skirt, pteruges, apron, sash tails): columns hung from the waist in the pelvis bone's space.
// Every frame each point is pushed out far enough to clear the legs, so nothing passes through them in any move.
const LEGS = [['upperleg01', 'lowerleg01', .106, .078], ['lowerleg01', 'foot', .082, .06]];
export function hang(B, mat, o) {
  const { angles, y0 = 1.06, y1 = .66, rows = 10, radius, pleat = 0, pleats = 0, thick = 0 } = o; // angles: list of strips, each a list of azimuths (0 = front)
  const cols = angles.flat(), nc = cols.length, root = B.rest('root'), pos = new Float32Array(nc * (rows + 1) * 3), uv = [], idx = [], closed = !!o.closed;
  const R0 = [], lift = new Float32Array(nc), need = new Float32Array(nc), end = cols.map(a => o.hem ? o.hem(a) : y1), cz = o.cz ?? .025;
  for (let j = 0; j <= rows; j++) for (let c = 0; c < nc; c++) { const v = j / rows, a = cols[c]; R0.push(radius(a, v) + (pleats ? pleat * abs((((a / TAU * pleats) % 1) + 1) % 1 - .5) * 2 * v : 0)); uv.push(o.u ? o.u(c, a) : (a / TAU + .5), v); }
  let base = 0; for (const s of angles) { const n = s.length; for (let j = 0; j < rows; j++) for (let i = 0; i < n - 1 + (closed ? 1 : 0); i++) { const a = j * nc + base + i, b = j * nc + base + (i + 1) % n, c = a + nc, d = b + nc; idx.push(a, c, b, b, c, d); } base += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  // each column is a flap hinged at the waist: it keeps its length and swings out (and up) just enough to lie on the leg
  const write = () => { for (let c = 0; c < nc; c++) { const a = cols[c], sx = sin(a), sz = cos(a), C = cos(lift[c]), S = sin(lift[c]), top = R0[c]; for (let j = 0; j <= rows; j++) { const k = j * nc + c, dr = R0[k] - top, dep = (y0 - end[c]) * j / rows, r = top + dr * C + dep * S, y = y0 - dep * C + dr * S; pos[3 * k] = sx * r - root.x; pos[3 * k + 1] = y - root.y; pos[3 * k + 2] = cz + sz * r - root.z; } } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };
  write();
  // the garment hanging at rest, for the shop display, whatever he is doing at the moment
  mesh.still = () => { const keep = lift.slice(); lift.fill(0); write(); const s = g.clone(); lift.set(keep); write(); s.computeBoundingBox(); s.computeBoundingSphere(); return new THREE.Mesh(s, mat); };
  const inv = new THREE.Matrix4(), A = new THREE.Vector3(), C = new THREE.Vector3(), pts = [];
  mesh.update = (dt, snap) => {
    inv.copy(B.bone.root.matrixWorld).invert(); pts.length = 0;
    for (const s of ['L', 'R']) for (const [a, b, ra, rb] of LEGS) { A.setFromMatrixPosition(B.bone[a + '.' + s].matrixWorld).applyMatrix4(inv); C.setFromMatrixPosition(B.bone[b + '.' + s].matrixWorld).applyMatrix4(inv); for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(lerp(A.x, C.x, t) + root.x, lerp(A.y, C.y, t) + root.y, lerp(A.z, C.z, t) + root.z - cz, lerp(ra, rb, t) + thick); } }
    for (let c = 0; c < nc; c++) {
      const a = cols[c], dx = sin(a), dz = cos(a), len = y0 - end[c], top = R0[c], rest = Math.atan2(R0[rows * nc + c] - top, len); let want = 0;
      for (let i = 0; i < pts.length; i += 4) {
        const r = pts[i + 3] + .012, along = pts[i] * dx + pts[i + 2] * dz, side = abs(pts[i] * dz - pts[i + 2] * dx); if (along <= -.02 || side > r) continue;
        const out = along + sqrt(r * r - side * side) - top, down = y0 - pts[i + 1]; if (out <= 0 || (down < .14 && out < .075) || hypot(out, max(0, down - r * .6)) > len + .04) continue;
        const q = Math.atan2(out, max(down, .02)) - rest; if (q > want) want = q;
      }
      need[c] = min(want, 1.5);
    }
    if (closed) for (let pass = 0; pass < 2; pass++) for (let c = 0; c < nc; c++) { const m = max(need[(c + 1) % nc], need[(c + nc - 1) % nc]) * .8; if (m > need[c]) need[c] = m; }
    const back = snap ? 0 : Math.exp(-dt * 8);
    for (let c = 0; c < nc; c++) lift[c] = need[c] >= lift[c] ? need[c] : need[c] + (lift[c] - need[c]) * back;
    write();
  };
  B.bone.root.add(mesh); return mesh;
}

// ---- cape: a verlet cloth pinned across the shoulders, colliding with capsules on the body, the ground and the horse
export function cape(B, ctx, mat, o) {
  const { nx = 14, ny = 20, top = .36, bottom = .62, len = .98, pinY = 1.535, pinZ = -.105 } = o, n = (nx + 1) * (ny + 1);
  const p = new Float32Array(n * 3), prev = new Float32Array(n * 3), uv = [], idx = [], links = [], rest = [];
  const local = []; for (let i = 0; i <= nx; i++) { const u = i / nx - .5; local.push(new THREE.Vector3(u * top, pinY - 1.6 * u * u * .12 - .0, pinZ + 1.1 * u * u * .16).sub(B.rest('spine01'))); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = j / ny, u = i / nx - .5, w = lerp(top, bottom, v ** .7); rest.push(u * w, -v * len, -.035 * sin(u * 26) * v); uv.push(i / nx, 1 - v); }
  const id = (i, j) => j * (nx + 1) + i, D = (a, b) => hypot(rest[3 * a] - rest[3 * b], rest[3 * a + 1] - rest[3 * b + 1], rest[3 * a + 2] - rest[3 * b + 2]);
  const link = (a, b, k) => links.push([a, b, D(a, b), k]);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { if (i < nx) link(id(i, j), id(i + 1, j), 1); if (j < ny) link(id(i, j), id(i, j + 1), 1); if (i < nx && j < ny) { link(id(i, j), id(i + 1, j + 1), .5); link(id(i + 1, j), id(i, j + 1), .5); idx.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)); } if (j < ny - 1) link(id(i, j), id(i, j + 2), .25); if (i < nx - 1) link(id(i, j), id(i + 2, j), .25); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; ctx.S.add(mesh);
  const CAP = [['root', 'spine01', .135, .07], ['spine01', 'neck01', .105, .06], ['upperleg01.L', 'lowerleg01.L', .12, 0], ['upperleg01.R', 'lowerleg01.R', .12, 0], ['lowerleg01.L', 'foot.L', .09, 0], ['lowerleg01.R', 'foot.R', .09, 0], ['upperarm01.L', 'lowerarm01.L', .085, 0], ['upperarm01.R', 'lowerarm01.R', .085, 0], ['lowerarm01.L', 'wrist.L', .065, 0], ['lowerarm01.R', 'wrist.R', .065, 0], ['neck01', 'head', .1, 0]];
  const caps = [], V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), side = new THREE.Vector3(), pin = new Float32Array((nx + 1) * 3);
  let fresh = true, acc = 0, flipW = 0, swingW = 0;
  // how far each point may ever be from the shoulder above it, so speed can stretch nothing and nothing comes away
  const reach = new Float32Array(n); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) reach[id(i, j)] = D(id(i, j), i) * 1.015;
  const centre = new THREE.Vector3(), last = new THREE.Vector3(), vel = new THREE.Vector3(), inv = new THREE.Matrix4(), spine = B.rest('spine01');
  // the delivery box behind him on the Talabat bike (mods/talabat): the cloth lies over it instead of through it
  const boxM = new THREE.Matrix4(), boxI = new THREE.Matrix4(); let boxed = false;
  // box space: bag .48 x .49 x .43, its rider side is +z; push a point out by the nearest of top, rider side and flanks
  const unbox = k => { V.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(boxI); if (!(abs(V.x) < .27 && V.y > -.05 && V.y < .515 && abs(V.z) < .25)) return;
    const up = .515 - V.y, front = .25 - V.z, side = .27 - abs(V.x), m = min(up, front, side); if (m === up) V.y = .515; else if (m === front) V.z = .25; else V.x = V.x < 0 ? -.27 : .27;
    V.applyMatrix4(boxM); [V.x, V.y, V.z].forEach((v, c) => { prev[k + c] += (v - prev[k + c]) * .5; p[k + c] = v; }); };
  const gather = () => {
    caps.length = 0;
    for (const [a, b, r, wide] of CAP) { V.setFromMatrixPosition(B.bone[a].matrixWorld); W.setFromMatrixPosition(B.bone[b].matrixWorld); if (wide) { side.setFromMatrixColumn(B.bone[a].matrixWorld, 0).normalize(); for (const s of [-wide, wide]) caps.push([V.x + side.x * s, V.y + side.y * s, V.z + side.z * s, W.x + side.x * s, W.y + side.y * s, W.z + side.z * s, r]); } else caps.push([V.x, V.y, V.z, W.x, W.y, W.z, r]); }
    const { st, H } = ctx; if (st.riding) { const s = sin(H.yaw), c = cos(H.yaw), y = H.base + H.y + 1.07; caps.push([H.x - s * .75, y, H.z - c * .75, H.x + s * .45, y, H.z + c * .45, .36]); }
    for (let i = 0; i <= nx; i++) { V.copy(local[i]).applyMatrix4(B.bone.spine01.matrixWorld); pin.set([V.x, V.y, V.z], i * 3); }
  };
  const drop = () => { B.bone.spine01.getWorldQuaternion(Q); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = id(i, j) * 3; V.set(rest[k] - rest[i * 3], rest[k + 1], rest[k + 2] - .25 * j / ny).applyQuaternion(Q); for (let c = 0; c < 3; c++) p[k + c] = prev[k + c] = pin[i * 3 + c] + [V.x, V.y, V.z][c]; } };
  const step = h => {
    const { st } = ctx, floor = st.base + .025;
    for (let k = (nx + 1) * 3; k < n * 3; k += 3) for (let c = 0; c < 3; c++) { const x = p[k + c], v = (x - prev[k + c]) * .965; prev[k + c] = x; p[k + c] = x + v - (c === 1 ? 9.8 * h * h : 0) - [vel.x, vel.y, vel.z][c] * 2.2 * h * h; }
    for (let i = 0; i < (nx + 1) * 3; i++) p[i] = prev[i] = pin[i];
    for (let it = 0; it < 5; it++) {
      for (const [a, b, d, k] of links) { const A = a * 3, C = b * 3, dx = p[C] - p[A], dy = p[C + 1] - p[A + 1], dz = p[C + 2] - p[A + 2], L = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wa = a <= nx ? 0 : 1, wb = b <= nx ? 0 : 1; if (!(wa + wb)) continue; const s = (L - d) / L * k / (wa + wb); p[A] += dx * s * wa; p[A + 1] += dy * s * wa; p[A + 2] += dz * s * wa; p[C] -= dx * s * wb; p[C + 1] -= dy * s * wb; p[C + 2] -= dz * s * wb; }
      if (it & 1 || it === 4) for (let k = (nx + 1) * 3; k < n * 3; k += 3) {
        for (const [ax, ay, az, bx, by, bz, r] of caps) { const ux = bx - ax, uy = by - ay, uz = bz - az, t = cl(((p[k] - ax) * ux + (p[k + 1] - ay) * uy + (p[k + 2] - az) * uz) / (ux * ux + uy * uy + uz * uz || 1)), dx = p[k] - ax - ux * t, dy = p[k + 1] - ay - uy * t, dz = p[k + 2] - az - uz * t, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r) { const d = sqrt(d2) || 1e-6, s = (r - d) / d; p[k] += dx * s; p[k + 1] += dy * s; p[k + 2] += dz * s; } }
        if (p[k + 1] < floor) p[k + 1] = floor;
      }
    }
    // turning over (a flip, or hanging from a cable) it keeps its shape behind his back instead of wrapping round him
    const M = B.bone.spine01.matrixWorld, hold = max(flipW * .2, swingW * .03);
    for (let j = 1; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = id(i, j) * 3, v = j / ny;
      if (hold > 0) { V.set(local[i].x + rest[k] - rest[i * 3], local[i].y - v * len * .86, local[i].z - v * len * .5 + rest[k + 2]).applyMatrix4(M); for (let c = 0; c < 3; c++) { const d = ([V.x, V.y, V.z][c] - p[k + c]) * hold; p[k + c] += d; prev[k + c] += d * .8; } }
      // never through to his front, and never further from the shoulders than the cloth is long
      V.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(inv); const bx = V.x + spine.x, by = V.y + spine.y, zmax = -.11 + 1.36 * bx * bx - spine.z;
      if (by > 1.0 && by < 1.58 && abs(bx) < .26 && V.z > zmax && V.z < zmax + .3) { V.z = zmax; V.applyMatrix4(M); p[k] = V.x; p[k + 1] = V.y; p[k + 2] = V.z; }
      const dx = p[k] - pin[i * 3], dy = p[k + 1] - pin[i * 3 + 1], dz = p[k + 2] - pin[i * 3 + 2], L = sqrt(dx * dx + dy * dy + dz * dz), R = reach[id(i, j)];
      if (L > R) { const s = R / L; p[k] = pin[i * 3] + dx * s; p[k + 1] = pin[i * 3 + 1] + dy * s; p[k + 2] = pin[i * 3 + 2] + dz * s; }
      if (boxed) unbox(k);
    }
  };
  mesh.update = dt => {
    mesh.visible = ctx.actor.visible; gather(); inv.copy(B.bone.spine01.matrixWorld).invert();
    const tb = globalThis.KH_TALABAT; boxed = !!tb?.riding && !!tb.bike?.box; if (boxed) { tb.bike.set(tb.p, 0); /* talabat poses the bike in its own draw, after this one */ tb.bike.box.updateWorldMatrix(true, false); boxM.copy(tb.bike.box.matrixWorld); boxI.copy(boxM).invert(); }
    const { st } = ctx; flipW = st.flip > 0 && st.flip < .98 ? 1 : max(0, flipW - dt * 3.5); swingW = st.mode === 'swing' ? 1 : max(0, swingW - dt * 2);
    // carry the cloth along with him: only a little of his speed is left to stream it out behind
    centre.set(pin[(nx >> 1) * 3], pin[(nx >> 1) * 3 + 1], pin[(nx >> 1) * 3 + 2]);
    if (!fresh && dt > 0 && centre.distanceTo(last) < 1.5) { const dx = (centre.x - last.x) * .9, dy = (centre.y - last.y) * .9, dz = (centre.z - last.z) * .9; vel.lerp(V.copy(centre).sub(last).divideScalar(dt).clampLength(0, 16), min(1, dt * 14)); for (let k = 0; k < n * 3; k += 3) { p[k] += dx; prev[k] += dx; p[k + 1] += dy; prev[k + 1] += dy; p[k + 2] += dz; prev[k + 2] += dz; } } else vel.set(0, 0, 0);
    last.copy(centre);
    if (fresh || hypot(p[0] - pin[0], p[1] - pin[1], p[2] - pin[2]) > 1.5) { drop(); fresh = false; for (let i = 0; i < 60; i++) step(1 / 90); }
    acc = min(acc + dt, 5 / 90); while (acc >= 1 / 90) { step(1 / 90); acc -= 1 / 90; }
    if (boxed) for (let k = (nx + 1) * 3; k < n * 3; k += 3) unbox(k); // the bike moves every frame, the cloth steps less often
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  };
  mesh.reset = () => { fresh = true; };
  mesh.destroy = () => { ctx.S.remove(mesh); g.dispose(); };
  // the same cloth hanging still, for the shop display
  mesh.still = () => { const s = g.clone(), a = s.attributes.position.array; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = id(i, j) * 3, u = i / nx - .5; a[k] = rest[k]; a[k + 1] = rest[k + 1] + len / 2; a[k + 2] = rest[k + 2] + u * u * .2; } s.computeVertexNormals(); s.computeBoundingBox(); s.computeBoundingSphere(); return new THREE.Mesh(s, mat); };
  return mesh;
}
