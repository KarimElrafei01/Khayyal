// The places: the street tent (khayamiya cloth in folds, stage, two gilded chairs), the hall entrance, the light arches over the road,
// the flower stands, the entry barriers. Cloth is made here (large plain structure); solid things are the Sculta models.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const { sin, cos, PI, abs, max, min, hypot } = Math, TAU = PI * 2;
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
const texture = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const RED = '#a3141c', NAVY = '#16285c', GREEN = '#0d6a4c', OCHRE = '#d99a1e', CREAM = '#e9dfc4', BLUE = '#1f6fa8';

// one khayamiya panel: appliqué star medallion with lotus leaves, framed by coloured borders, every piece stitched round
function khayamiya() {
  return canvas(512, 1024, (g, W, H) => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const stitch = () => { g.strokeStyle = 'rgba(245,235,210,.85)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); };
    const poly = (cx, cy, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x, cy + y)); g.closePath(); g.fillStyle = fill; g.fill(); stitch(); };
    const star = (cx, cy, R, r2, n, fill, rot = 0) => poly(cx, cy, Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + rot, q = i % 2 ? r2 : R; return [cos(a) * q, sin(a) * q]; }), fill);
    const petal = (cx, cy, a, L, w, fill) => { g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .3, -w, L * .8, -w * .7, L, 0); g.bezierCurveTo(L * .8, w * .7, L * .3, w, 0, 0); g.fillStyle = fill; g.fill(); stitch(); g.restore(); };
    g.fillStyle = RED; g.fillRect(0, 0, W, H); g.fillStyle = NAVY; g.fillRect(22, 22, W - 44, H - 44); g.fillStyle = OCHRE; g.fillRect(40, 40, W - 80, H - 80); g.fillStyle = CREAM; g.fillRect(52, 52, W - 104, H - 104);
    for (let y = 70; y < H - 40; y += 56) for (const x of [31, W - 31]) star(x, y, 14, 6, 4, CREAM); for (let x = 80; x < W - 50; x += 56) for (const y of [31, H - 31]) star(x, y, 14, 6, 4, CREAM);
    const cx = W / 2, cy = H * .47;
    for (let i = 0; i < 16; i++) petal(cx, cy, i / 16 * TAU, 188, 34, i % 2 ? GREEN : RED);
    star(cx, cy, 150, 112, 16, NAVY); star(cx, cy, 120, 74, 12, OCHRE); star(cx, cy, 90, 62, 8, RED, PI / 8); star(cx, cy, 62, 30, 8, CREAM);
    for (let i = 0; i < 8; i++) petal(cx, cy, i / 8 * TAU, 44, 14, BLUE); star(cx, cy, 16, 9, 8, OCHRE);
    for (const [y, d] of [[168, 1], [H - 210, -1]]) { for (let i = -2; i <= 2; i++) petal(cx, y + d * 40, -d * PI / 2 + i * .42, 100 - abs(i) * 14, 24, [GREEN, BLUE, RED][abs(i)]); star(cx, y + d * 40, 30, 16, 8, OCHRE);
      for (const k of [-1, 1]) { petal(cx + k * 30, y + d * 40, k > 0 ? .2 * d : PI - .2 * d, 140, 26, GREEN); star(cx + k * 170, y + d * 8, 30, 13, 6, RED); } }
    for (const [x, y] of [[108, 108], [W - 108, 108], [108, H - 108], [W - 108, H - 108]]) { star(x, y, 46, 22, 8, BLUE); star(x, y, 20, 10, 8, OCHRE); }
    g.beginPath(); g.moveTo(70, H - 96); for (let x = 70; x <= W - 70; x += 31) { g.lineTo(x + 15, H - 70); g.lineTo(x + 31, H - 96); } g.strokeStyle = NAVY; g.lineWidth = 9; g.stroke();
    // weave, fading and dust near the ground
    const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const x = (i / 4) % W, y = (i / 4 / W) | 0, k = .9 + .12 * r() + ((x + y) % 4 < 2 ? .03 : -.03) - .16 * max(0, (y - H * .86) / (H * .14)); d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] *= k; } g.putImageData(d, 0, 0);
  });
}
function reliefOf(src, k = 2.2) {
  const W = src.width, H = src.height, a = src.getContext('2d').getImageData(0, 0, W, H).data;
  return canvas(W, H, g => { const o = g.createImageData(W, H), L = (x, y) => { const i = (((y + H) % H) * W + (x + W) % W) * 4; return (a[i] + a[i + 1] * 2 + a[i + 2]) / 1020; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (L(x + 1, y) - L(x - 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, l = hypot(dx, dy, 1), i = (y * W + x) * 4; o.data[i] = 128 - dx / l * 127; o.data[i + 1] = 128 + dy / l * 127; o.data[i + 2] = 128 + 127 / l; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); });
}

export function makeDecor(S, kit, routeFrameOf, KERB) {
  const night = { value: 0 }, mats = [], geos = [];
  const M = o => { const m = new THREE.MeshStandardMaterial(o); mats.push(m); return m; };
  const cloth = khayamiya(), clothT = texture(cloth), clothN = texture(reliefOf(cloth), { linear: true });
  const khM = M({ map: clothT, normalMap: clothN, roughness: .92, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: clothT, emissiveIntensity: .1, alphaTest: .5 });
  const roofT = texture(canvas(512, 512, (g, W, H) => { const C = [RED, CREAM, NAVY, OCHRE, GREEN, CREAM]; for (let i = 0; i < 16; i++) { g.fillStyle = C[i % 6]; g.fillRect(i * W / 16, 0, W / 16, H); } for (let y = 0; y < H; y += 6) { g.fillStyle = `rgba(0,0,0,${.03 + (y % 12 ? .03 : 0)})`; g.fillRect(0, y, W, 3); } }));
  const roofM = M({ map: roofT, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: roofT, emissiveIntensity: .08 });
  const valT = texture(canvas(1024, 128, (g, W, H) => { g.fillStyle = RED; g.fillRect(0, 0, W, 64); g.fillStyle = OCHRE; g.fillRect(0, 8, W, 8); g.fillRect(0, 52, W, 8); for (let x = 0; x < W; x += 64) { g.fillStyle = [NAVY, GREEN, RED, BLUE][(x / 64) % 4]; g.beginPath(); g.moveTo(x, 60); g.quadraticCurveTo(x + 32, 160, x + 64, 60); g.fill(); g.strokeStyle = CREAM; g.lineWidth = 4; g.stroke(); g.fillStyle = OCHRE; g.beginPath(); g.arc(x + 32, 34, 12, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 32, 112, 7, 0, TAU); g.fill(); } }));
  const valM = M({ map: valT, roughness: .9, side: THREE.DoubleSide, alphaTest: .5, emissive: 0xffffff, emissiveMap: valT, emissiveIntensity: .1 });
  const carpetT = texture(canvas(256, 512, (g, W, H) => { g.fillStyle = '#8e0f1c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d8ac4e'; g.lineWidth = 6; g.strokeRect(14, -10, W - 28, H + 20); g.lineWidth = 2; g.strokeRect(28, -10, W - 56, H + 20); for (let y = 32; y < H; y += 64) { g.beginPath(); g.moveTo(W / 2, y - 24); g.lineTo(W / 2 + 34, y); g.lineTo(W / 2, y + 24); g.lineTo(W / 2 - 34, y); g.closePath(); g.stroke(); } let s = 3; for (let i = 0; i < 9000; i++) { s = (s * 16807) % 2147483647; g.fillStyle = s % 2 ? 'rgba(0,0,0,.18)' : 'rgba(255,190,190,.1)'; g.fillRect(s % W, (s >> 9) % H, 2, 2); } }));
  const carpetM = M({ map: carpetT, roughness: .98, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const woodM = M({ color: 0x3a2014, roughness: .6 });
  // light patches on the ground (drawn, not lit)
  const glowT = texture(canvas(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.45, 'rgba(255,190,110,.45)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }));
  const glowM = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .1, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const wireM = new THREE.LineBasicMaterial({ color: 0x14100c });
  const bulbG = new THREE.SphereGeometry(.028, 8, 6).scale(1, 1.35, 1), capG = new THREE.CylinderGeometry(.012, .016, .03, 6).translate(0, .045, 0), bulbM = new THREE.MeshBasicMaterial({ toneMapped: false }), capM = M({ color: 0x2a261c, roughness: .5, metalness: .6 });
  const BULB = [0xffd27a, 0xff5a5a, 0x6ad8ff, 0x8dff8a, 0xfff2d0, 0xff8ad8];

  let group = null; const anim = { bulbs: null, colours: [] };
  // the solid things that never move are one batched mesh (one draw); each still changes to its plainer model with distance
  const still = []; let batch = null; const AT = new THREE.Vector3();
  const stand3 = (item, near, far, x, y, z, yaw = 0) => still.push({ item, near, far, p: new THREE.Vector3(x, y, z), yaw, level: 0 });
  function batchStill() {
    const geos3 = [...new Set(still.flatMap(o => kit.geo[o.item]))];
    batch = new THREE.BatchedMesh(still.length, geos3.reduce((s, g) => s + g.attributes.position.count, 0), geos3.reduce((s, g) => s + g.index.count, 0), kit.own('batched'));
    batch.name = 'zaffa-still'; batch.castShadow = false; batch.receiveShadow = true; batch.sortObjects = false;
    const ids = new Map(geos3.map(g => [g, batch.addGeometry(g)])), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (const o of still) { o.ids = kit.geo[o.item].map(g => ids.get(g)); o.id = batch.addInstance(o.ids[2]); o.level = 2; batch.setMatrixAt(o.id, m.compose(o.p, q.setFromAxisAngle(up, o.yaw), one)); }
    group.add(batch);
  }
  function levels(cam) { if (!batch || !cam) return; AT.setFromMatrixPosition(cam.matrixWorld); for (const o of still) { const d = AT.distanceTo(o.p), l = d >= o.far ? 2 : d >= o.near ? 1 : 0; if (l !== o.level) { o.level = l; batch.setGeometryIdAt(o.id, o.ids[l]); } } }
  const mesh = (g, m, shadow = false) => { const x = new THREE.Mesh(g, m); x.receiveShadow = true; x.castShadow = shadow; group.add(x); geos.push(g); return x; };
  const put = (obj, x, y, z, yaw = 0, s = 1) => { obj.position.set(x, y, z); obj.rotation.y = yaw; obj.scale.setScalar(s); group.add(obj); return obj; };
  const roses = []; // { x, y, z, s, c, rx, rz }
  const rose = (x, y, z, s = 1, c = null) => roses.push({ x, y, z, s, c, rx: (Math.random() - .5) * 1.1, rz: (Math.random() - .5) * 1.1, ry: Math.random() * TAU });
  const TINTS = [0xffffff, 0xffffff, 0xffd9d9, 0xffc0cb, 0xfff4e0];

  // a hanging cloth from a(x,z) to b(x,z): folds, a little sag, khayamiya panels about 1.25 m wide
  function hanging(ax, az, bx, bz, y0, y1, inward) {
    const L = hypot(bx - ax, bz - az), n = Math.round(L / 1.25) || 1, seg = n * 14, g = new THREE.PlaneGeometry(1, 1, seg, 8), p = g.attributes.position, uv = g.attributes.uv, nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), k = (.055 + .045 * (1 - v)) * (sin(u * n * TAU * 3) + .35 * sin(u * n * TAU * 7.3 + 1)); p.setXYZ(i, ax + (bx - ax) * u + nx * k * inward, y0 + (y1 - y0) * v - .05 * sin(u * n * PI) ** 2 * v, az + (bz - az) * u + nz * k * inward); uv.setXY(i, u * n, v); }
    g.computeVertexNormals(); return g;
  }
  function valance(ax, az, bx, bz, y, h = .32) {
    const L = hypot(bx - ax, bz - az), seg = Math.ceil(L * 8), g = new THREE.PlaneGeometry(1, 1, seg, 2), p = g.attributes.position, uv = g.attributes.uv, nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), k = .03 * sin(u * L * 11) * (1 - v); p.setXYZ(i, ax + (bx - ax) * u + nx * k, y - h * (1 - v), az + (bz - az) * u + nz * k); uv.setX(i, u * L / 2.6); }
    g.computeVertexNormals(); return g;
  }
  // a string of bulbs from a to b hanging in a curve (positions collected, drawn once)
  const bulbs = [], wires = [];
  function string(a, b, sag = .35, gap = .3) {
    const L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / gap)); let prev = a;
    for (let i = 1; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; wires.push(...prev, ...p); prev = p; if (i < n) bulbs.push([p[0], p[1] - .055, p[2]]); }
  }
  const floorGlow = (x, z, w, d, y = .02) => { const m = mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), glowM); m.position.set(x, y, z); m.renderOrder = 3; };
  function carpet(x0, z0, x1, z1, w, y = .012) { const L = hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(w, L).rotateX(-PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 3); const m = mesh(g, carpetM); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.rotation.y = Math.atan2(x1 - x0, z1 - z0); }

  // an arch of light over the road at a
  function arch(r, a, half = 3.85) {
    const pt = (l, y) => { const q = r.w(l, a); return [q.x, y, q.z]; };
    for (const l of [-half, half]) { const q = r.w(l, a); stand3('post', 14, 34, q.x, 0, q.z); W.circles.push({ x: q.x, z: q.z, r: .14 }); }
    W.marks.push({ ...r.w(0, a), y: 2, r: 4.6 });
    let prev = pt(-half, 2.66); const n = 30;
    for (let i = 1; i <= n; i++) { const t = i / n, p = pt(-half + 2 * half * t, 2.66 + 1.25 * sin(PI * t)); wires.push(...prev, ...p); string(prev, p, .02, .19); prev = p; }
    string(pt(-half, 2.6), pt(half, 2.6), .28);
    for (let i = 0; i < 26; i++) { const t = .5 + (i - 13) / 90, p = pt(-half + 2 * half * t, 2.62 + 1.25 * sin(PI * t) + (Math.random() - .5) * .14); rose(...p, 1.6, TINTS[i % 5]); }
  }

  const W = { circles: [], boxes: [], floors: [], chairs: [], barriers: [], marks: [] };   // marks: balls round the big things, to tell if any is in the picture
  function stand(x, y, z) { stand3('stand', 7, 22, x, y, z); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = .2 * Math.sqrt(i / 34); rose(x + cos(a) * q, y + 1.17 + .14 * (1 - i / 34) + Math.random() * .03, z + sin(a) * q, 1.15, TINTS[i % 5]); } W.circles.push({ x, z, r: .22 }); }

  function tent(r, T) {
    const half = 3.75, back = T + 4.6, front = T - 4.6, H = 3.35;
    const P = (l, a) => { const q = r.w(l, a); return [q.x, q.z]; };
    W.marks.push({ ...r.w(0, T), y: 2, r: 6.6 });
    const gs = [hanging(...P(-half, front + .4), ...P(-half, back), 0, H, 1), hanging(...P(-half, back), ...P(half, back), 0, H, 1), hanging(...P(half, back), ...P(half, front + .4), 0, H, 1)];
    mesh(mergeGeometries(gs, false), khM, true); gs.forEach(g => g.dispose());
    // the roof: striped cloth sagging between the poles
    { const g = new THREE.PlaneGeometry(1, 1, 24, 24), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), q = r.w((u - .5) * half * 2, front + (back - front) * v); p.setXYZ(i, q.x, H + .42 * sin(PI * u) - .16 * sin(TAU * v) ** 2 + .02 * sin(u * 90), q.z); } g.computeVertexNormals(); mesh(g, roofM); }
    const edges = [[[-half, front], [half, front]], [[-half, back], [-half, front]], [[half, front], [half, back]], [[half, back], [-half, back]]];
    mesh(mergeGeometries(edges.map(([a, b]) => valance(...P(...a), ...P(...b), H + .02)), false), valM);
    for (const l of [-half, half]) for (const a of [front, T, back]) { const q = r.w(l * .985, a); stand3('pole', 14, 34, q.x, 0, q.z); W.circles.push({ x: q.x, z: q.z, r: .1 }); }
    // walls are solid; the front is open
    for (const [l0, a0, l1, a1] of [[-half - .08, front + .4, -half + .08, back], [half - .08, front + .4, half + .08, back], [-half, back - .08, half, back + .08]]) { const p = r.w(l0, a0), q = r.w(l1, a1); W.boxes.push({ x0: min(p.x, q.x), x1: max(p.x, q.x), z0: min(p.z, q.z), z1: max(p.z, q.z), h: H }); }
    // stage at the back, the two chairs, a wall of flowers behind them
    { const st = new THREE.BoxGeometry(4.2, .26, 1.7); const c = r.w(0, back - 1.1), m = mesh(st, woodM, true); m.position.set(c.x, .13, c.z); m.rotation.y = r.yaw; const top = mesh(new THREE.PlaneGeometry(4.16, 1.66).rotateX(-PI / 2), carpetM); top.position.set(c.x, .262, c.z); top.rotation.y = r.yaw;
      const p = r.w(-2.1, back - 1.95), q = r.w(2.1, back - .25); W.floors.push({ x0: min(p.x, q.x), x1: max(p.x, q.x), z0: min(p.z, q.z), z1: max(p.z, q.z), y: .26 }); }
    for (const l of [-.55, .55]) { const q = r.w(l, back - 1.0); stand3('chair', 9, 26, q.x, .26, q.z, r.yaw + PI); W.chairs.push({ x: q.x, y: .26, z: q.z, yaw: r.yaw + PI, l, a: back - 1.0 }); }
    for (let i = 0; i < 190; i++) { const t = i / 190, a = PI * (.02 + .96 * t), R = 1.55 + (Math.random() - .5) * .3, q = r.w(cos(a) * R * 1.15, back - .22); rose(q.x, .9 + sin(a) * R + (Math.random() - .5) * .1, q.z, 1.5 + Math.random() * .6, TINTS[i % 5]); }
    for (const l of [-2.55, 2.55]) { const q = r.w(l, back - 1.0); stand(q.x, 0, q.z); }
    const c0 = r.w(0, front - 1.5), c1 = r.w(0, back - 2); carpet(c0.x, c0.z, c1.x, c1.z, 1.5, .015);
    for (const [a, b] of edges) { const p = P(...a), q = P(...b); string([p[0], H - .28, p[1]], [q[0], H - .28, q[1]], .22, .24); }
    for (const a of [T - 1.6, T + 1.4]) { const p = P(-half, a), q = P(half, a); string([p[0], H - .1, p[1]], [q[0], H - .1, q[1]], .45, .26); }
    const g0 = r.w(0, T); floorGlow(g0.x, g0.z, 8, 9, .025);
  }

  function hall(r, a) {
    // against the building, facing the road
    const x = r.w(HALF_PAVE, a), yaw = r.yaw - PI / 2, at = (dx, dz) => ({ x: x.x + cos(yaw) * dx + sin(yaw) * dz, z: x.z - sin(yaw) * dx + cos(yaw) * dz });
    put(kit.lod('hall', 16, 40), x.x, KERB, x.z, yaw); W.marks.push({ ...at(0, 2), y: 2.5, r: 5 });
    const sign = texture(canvas(1024, 192, (g, W, H) => { g.fillStyle = '#3c0810'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9b15a'; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20); g.fillStyle = '#f6dc98'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = 'bold 92px "Geeza Pro","Al Nile",serif'; g.fillText('قاعة ليالي النيل', W / 2, 118); g.font = '34px Georgia,serif'; g.direction = 'ltr'; g.fillText('LAYALI EL NIL  WEDDING HALL', W / 2, 166); }));
    const sm = M({ map: sign, roughness: .4, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: .35 }), s = mesh(new THREE.PlaneGeometry(2.9, .54), sm); const sp = at(0, .32); s.position.set(sp.x, KERB + 3.23, sp.z); s.rotation.y = yaw;
    for (const d of [-2.15, 2.15]) { const q = at(d, .55); stand(q.x, KERB, q.z); }
    for (const d of [-.62, .62]) { const q = at(d, .62); stand3('chair', 9, 26, q.x, KERB, q.z, yaw); W.chairs.push({ x: q.x, y: KERB, z: q.z, yaw, l: HALF_PAVE - .62, a: a + d }); }
    for (let i = 0; i < 130; i++) { const t = i / 130, an = PI * t, q = at(cos(an) * 1.6, .28); rose(q.x, KERB + 3.45 + sin(an) * .92, q.z, 1.4 + Math.random() * .5, TINTS[i % 5]); }
    const c0 = at(0, .9), c1 = at(0, 4.9); carpet(c1.x, c1.z, c0.x, c0.z, 1.7, KERB + .012);
    for (const d of [-1.9, 1.9]) { const p = at(d, .4), q = at(d * 2.1, 2.7); string([p.x, KERB + 3.3, p.z], [q.x, KERB + 2.6, q.z], .25, .22); }
    for (const d of [-1.55, 1.55]) { const p = at(d, .5), q = at(d, .5); string([p.x, KERB + 3.0, p.z], [q.x, KERB + .5, q.z + .001], 0, .18); }
    const g0 = at(0, 2.5); floorGlow(g0.x, g0.z, 7, 7, KERB + .02);
  }
  let HALF_PAVE = 6.82;

  function barrier(x, z, yaw) { const o = kit.lod('barrier', 12, 34); put(o, x, 0, z, yaw); const b = { obj: o, x, z, yaw }; W.barriers.push(b); W.marks.push({ x, z, y: .7, r: 1 }); return b; }

  function build(r, o = {}) {
    clear(); group = new THREE.Group(); group.name = 'zaffa-decor'; S.add(group);
    W.circles.length = W.boxes.length = W.floors.length = W.chairs.length = W.barriers.length = W.marks.length = 0; bulbs.length = wires.length = roses.length = still.length = 0;
    for (const [l, a] of [[-1.7, r.lo + .9], [1.7, r.hi - .9]]) { const q = r.w(l, a); barrier(q.x, q.z, r.yaw); W.circles.push({ x: q.x, z: q.z, r: .6 }); }
    arch(r, r.a1 - 11); 
    if (r.end === 'tent') { const T = r.a1 + 9.2; tent(r, T); } else { arch(r, r.a1 + 6); hall(r, r.a1); }
    batchStill();
    // draw the collected bulbs, wires and roses
    { const im = new THREE.InstancedMesh(bulbG, bulbM, bulbs.length), caps = new THREE.InstancedMesh(capG, capM, bulbs.length), m = new THREE.Matrix4(), c = new THREE.Color();
      bulbs.forEach((p, i) => { m.makeTranslation(...p); im.setMatrixAt(i, m); caps.setMatrixAt(i, m); im.setColorAt(i, c.set(BULB[i % BULB.length])); }); im.computeBoundingSphere(); caps.computeBoundingSphere(); im.name = 'zaffa-bulbs'; group.add(im, caps); anim.bulbs = im; }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); group.add(new THREE.LineSegments(g, wireM)); geos.push(g); }
    { const im = kit.inst('rose', roses.length, 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      roses.forEach((f, i) => { m.compose(v.set(f.x, f.y, f.z), q.setFromEuler(e.set(f.rx, f.ry, f.rz)), sc.setScalar(f.s)); im.setMatrixAt(i, m); im.setColorAt(i, c.set(f.c ?? 0xffffff)); }); im.computeBoundingSphere(); im.frustumCulled = true; group.add(im); }
    return W;
  }
  let t = 0, last = -1; const C = new THREE.Color();
  function draw(dt, nightNow, cam) {
    if (!group) return; t += dt; night.value = nightNow; levels(cam);
    glowM.opacity = .07 + .4 * nightNow; khM.emissiveIntensity = .1 + .5 * nightNow; roofM.emissiveIntensity = .08 + .4 * nightNow; valM.emissiveIntensity = .1 + .4 * nightNow;
    const step = t * 3 | 0; if (step !== last && anim.bulbs) { last = step; const im = anim.bulbs; for (let i = 0; i < im.count; i++) im.setColorAt(i, C.set(BULB[(i + step) % BULB.length]).multiplyScalar((.8 + 1.3 * nightNow) * ((i + step) % 3 ? 1 : .55))); im.instanceColor.needsUpdate = true; }
  }
  function clear() { if (!group) return; S.remove(group); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); geos.forEach(g => g.dispose()); geos.length = 0; batch?.dispose(); batch = null; group = null; anim.bulbs = null; }
  return { build, clear, draw, W, night, get group() { return group; } };
}
