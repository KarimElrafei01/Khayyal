// What a lot gathers: weeds and rubbish along the walls, tyres, broken chairs, satellite dishes and their cables, puddles,
// old posters in layers, balconies over the pitch, and the dust that feet and the ball kick up.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { Y, YARD, PASS, PITCH as P } from './layout.js';

const { sin, cos, PI, floor, max, min, hypot, sqrt, abs } = Math, V3 = THREE.Vector3;
let seed = 4421; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rg = (a, b) => a + rnd() * (b - a), one = a => a[floor(rnd() * a.length)];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function makeDress(group) {
  const solids = [], M = o => new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o });
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.receiveShadow = true; m.castShadow = false; group.add(m); return m; };
  const inst = (geo, mat, list, name) => { const m = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    list.forEach((o, i) => { m.setMatrixAt(i, M4.compose(new V3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1))); if (o.c !== undefined) m.setColorAt(i, c.setHex(o.c)); }); m.receiveShadow = true; m.computeBoundingSphere(); m.name = name; group.add(m); return m; };
  // Everything solid is gathered into one vertex-coloured mesh (one draw call): paint(geometry, colour), both = seen from two sides
  const painted = [], paint = (geo, hex, both) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); painted.push(g);
    if (both) { const b = g.clone(), p = b.attributes.position, m = b.attributes.normal; for (const a of [p, m, b.attributes.color]) for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) { const x = a.array[(i + 1) * 3 + k]; a.array[(i + 1) * 3 + k] = a.array[(i + 2) * 3 + k]; a.array[(i + 2) * 3 + k] = x; } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; painted.push(b); } };
  const scatter = (geo, list) => { const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (const o of list) paint(geo.clone().applyMatrix4(M4.compose(new V3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1))), o.c); };
  // places along the foot of walls, where things collect
  const EDGES = [[YARD.x0, 61.2, YARD.x1, 61.2, 0, 1], [YARD.x1 - .15, 61.4, YARD.x1 - .15, 84.6, -1, 0], [YARD.x0 + .15, 81.2, YARD.x0 + .15, 84.6, 1, 0], [YARD.x0, 84.8, YARD.x1, 84.8, 0, -1], [PASS.x0 + .4, PASS.z0 + .2, PASS.x1, PASS.z0 + .2, 0, 1], [PASS.x0 + .4, PASS.z1 - .2, PASS.x1, PASS.z1 - .2, 0, -1], [P.x0, P.z1 + .22, 89.2, P.z1 + .22, 0, 1], [91.6, P.z1 + .22, P.x1, P.z1 + .22, 0, 1], [108.1, 61.6, 108.1, 72.4, 1, 0]];
  const along = (spread = .35) => { const [x0, z0, x1, z1, nx, nz] = one(EDGES), t = rnd(), d = rnd() * rnd() * spread; return { x: x0 + (x1 - x0) * t + nx * d, z: z0 + (z1 - z0) * t + nz * d }; };

  // ---- dry weeds
  { const [c, g] = canvas(128, 128); for (let i = 0; i < 70; i++) { const x = 64 + rg(-22, 22), tx = x + rg(-42, 42), ty = rg(6, 90); g.strokeStyle = one(['#8a8a4a', '#a89a55', '#6f7a3c', '#bda766', '#77833f']); g.lineWidth = rg(1.4, 3.4); g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + rg(-10, 10), (128 + ty) / 2, tx, ty); g.stroke(); }
    const q = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), geo = mergeGeometries([q, q.clone().rotateY(PI / 3), q.clone().rotateY(-PI / 3)]), n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const list = []; for (let k = 0; k < 120; k++) { const p = along(.3), cluster = 1 + floor(rnd() * 4); for (let j = 0; j < cluster; j++) list.push({ x: p.x + rg(-.18, .18), y: Y - .01, z: p.z + rg(-.08, .08), ry: rg(0, 7), sx: rg(.12, .34), sy: rg(.08, .28), sz: rg(.12, .34) }); }
    inst(geo, M({ map: tex(c), alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }), list, 'weeds'); }

  // ---- rubbish: cans, bottles, crumpled paper, knotted bags
  { const can = new THREE.CylinderGeometry(.033, .033, .12, 12), list = (n, f) => Array.from({ length: n }, () => f(along(.7)));
    scatter(can, list(46, p => ({ ...p, y: Y + .034, rz: PI / 2, ry: rg(0, 7), c: one([0xb8392a, 0x2a5f9a, 0xc9c9c9, 0xd19a22, 0x2f7a4a]) })));
    const bottle = new THREE.LatheGeometry([[0, 0], [.04, .005], [.042, .15], [.036, .17], [.042, .19], [.016, .24], [.014, .27], [.018, .275], [0, .28]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
    scatter(bottle, list(30, p => ({ ...p, y: Y + .042, rz: PI / 2, ry: rg(0, 7), c: one([0xaac6d2, 0x6fa880, 0xaac6d2]) })));
    const paper = new THREE.IcosahedronGeometry(.055, 1), pp = paper.attributes.position; for (let i = 0; i < pp.count; i++) { const v = new V3().fromBufferAttribute(pp, i), k = 1 + .45 * sin(v.x * 190) * sin(v.y * 170 + 1) * sin(v.z * 210 + 2); pp.setXYZ(i, v.x * k, v.y * k * .55, v.z * k); } paper.computeVertexNormals();
    scatter(paper, list(80, p => ({ ...p, y: Y + .024, ry: rg(0, 7), s: rg(.5, 1.3), c: one([0xe8e0cc, 0xcfc4a8, 0xb89c70, 0xdad6d0]) })));
    const bag = new THREE.SphereGeometry(.2, 18, 14), bp = bag.attributes.position; for (let i = 0; i < bp.count; i++) { const v = new V3().fromBufferAttribute(bp, i), k = 1 + .18 * sin(v.x * 31) * sin(v.z * 27 + v.y * 20) + (v.y > .15 ? (v.y - .15) * 3 : 0); bp.setXYZ(i, v.x * (v.y > .15 ? .4 : k), max(-.11, v.y * k * .8), v.z * (v.y > .15 ? .4 : k)); } bag.computeVertexNormals();
    scatter(bag, [[84.2, 82.6], [84.7, 83.3], [83.8, 83.6], [107.9, 80.4], [108.4, 79.6], [85.9, 61.7], [104.6, 61.7], [105.2, 61.9], [73.2, 71.6]].map(([x, z]) => ({ x, y: Y + .11, z, ry: rg(0, 7), s: rg(.75, 1.2), c: one([0x151517, 0x151517, 0x1d2c4a, 0xd8d8d0]) }))); }

  // ---- tyres
  { const parts = [], tyre = () => { const l = [new THREE.TorusGeometry(.27, .095, 12, 36)]; for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2; for (const s of [-1, 1]) l.push(new THREE.BoxGeometry(.022, .05, .07).translate(0, .362, s * .036).rotateZ(a + s * .03)); } l.push(new THREE.TorusGeometry(.19, .012, 6, 36).translate(0, 0, .06), new THREE.TorusGeometry(.19, .012, 6, 36).translate(0, 0, -.06)); return mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g)); };
    const t = tyre(); parts.push(t.clone().rotateX(-.28).translate(101.6, Y + .35, 61.55), t.clone().rotateX(PI / 2).translate(104.4, Y + .095, 75.3), t.clone().rotateX(PI / 2).rotateY(1).translate(104.52, Y + .28, 75.26), t.clone().rotateY(PI / 2 - .2).rotateZ(.25).translate(84.0, Y + .34, 69.3));
    paint(mergeGeometries(parts), 0x1b1a19); solids.push({ x0: 104, x1: 104.85, z0: 74.9, z1: 75.7, h: .4 }, { x0: 101.2, x1: 102, z0: 61.3, z1: 61.9, h: .7 }); }

  // ---- broken plastic chairs
  { const chair = (broken) => { const l = [], box = (w, h, d, x, y, z, rx = 0, rz = 0) => l.push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z));
      box(.42, .03, .4, 0, .44, 0); for (const [x, z] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) if (!(broken && x > 0 && z > 0)) box(.035, .44, .035, x, .22, z, z > 0 ? -.07 : .07, x > 0 ? .07 : -.07);
      for (const x of [-.19, .19]) box(.035, .46, .035, x, .68, -.21, -.14); box(.42, .09, .025, 0, .88, -.245, -.14); for (let i = -2; i <= 2; i++) if (!(broken && i > 0)) box(.035, .3, .015, i * .07, .66, -.215, -.14);
      for (const x of [-.215, .215]) { box(.04, .025, .36, x, .64, -.01); box(.03, .2, .03, x, .54, .15); } return mergeGeometries(l); };
    paint(chair(true).rotateX(-PI / 2 - .05).rotateY(.7).translate(96.8, Y + .24, 78.4), 0xd8d4ca);
    paint(chair(true).rotateZ(.2).rotateY(PI + .5).translate(94.9, Y - .03, 75.4), 0x9a2f28); paint(chair(false).rotateY(-.6).translate(85, Y, 75), 0x9a2f28); solids.push({ x0: 94.6, x1: 95.2, z0: 75.1, z1: 75.7, h: .9 }, { x0: 84.7, x1: 85.3, z0: 74.7, z1: 75.3, h: .9 }); }

  // ---- posters pasted over posters
  { const [c, g] = canvas(1024, 512), ads = [['#d8c39a', '#7a1f1a', 'دروس خصوصية', 'رياضة وعربي'], ['#2f5f7a', '#f2ead8', 'كشري أبو طارق الصغير', 'توصيل للحارة'], ['#c9b23c', '#20262c', 'ونش للإيجار', 'اسأل عن عم فتحي'], ['#8a3b33', '#f4e4c0', 'فرح آل السيد', 'ليلة الخميس']];
    ads.forEach(([bg, fg, a, b], i) => { g.save(); g.translate(i * 256, 0); g.beginPath(); for (let k = 0; k <= 40; k++) { const t = k / 40 * PI * 2, x = cos(t), y = sin(t), s = max(abs(x), abs(y)); g[k ? 'lineTo' : 'moveTo'](128 + x / s * 118 + rg(-14, 6), 256 + y / s * 240 + rg(-18, 8)); } g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 256, 512); g.fillStyle = fg; g.textAlign = 'center'; g.direction = 'rtl'; g.font = 'bold 40px "Geeza Pro", serif'; g.fillText(a, 128, 120, 220); g.font = 'bold 30px "Geeza Pro", serif'; g.fillText(b, 128, 420, 220); g.globalAlpha = .7; g.beginPath(); g.arc(128, 260, 66, 0, 7); g.fill();
      g.globalAlpha = 1; for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${rnd() < .5 ? '235,225,200' : '60,45,30'},${rg(.1, .5)})`; g.fillRect(rg(0, 256), rg(0, 512), rg(1, 9), rg(1, 14)); }
      if (i % 2) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(256, 300); g.lineTo(150, 420); g.lineTo(200, 440); g.lineTo(120, 512); g.lineTo(256, 512); g.fill(); g.globalCompositeOperation = 'source-over'; } g.restore(); });
    const geos = [], poster = (x, y, z, yaw, w = .62) => { const i = floor(rnd() * 4), p = new THREE.PlaneGeometry(w, w * 1.6), uv = p.attributes.uv; for (let v = 0; v < 4; v++) uv.setX(v, (i + uv.getX(v)) / 4); geos.push(p.rotateZ(rg(-.08, .08)).rotateY(yaw).translate(x, y, z)); };
    for (let k = 0; k < 13; k++) poster((k % 3 === 0 ? rg(95.6, 97) : k % 3 === 1 ? rg(100.5, 102.6) : rg(104.6, 107)), Y + rg(.55, 1.35), 61.03 + k * .0012, 0, rg(.38, .66));
    for (let k = 0; k < 6; k++) poster(rg(84, 87), Y + rg(.6, 1.5), 61.03 + k * .0012, 0);
    for (let k = 0; k < 7; k++) poster(107.79 - k * .001, Y + rg(.4, .6), rg(62, 72), -PI / 2, .45);
    add(mergeGeometries(geos), M({ map: tex(c), color: 0xb9aa96, alphaTest: .5, roughness: .95, polygonOffset: true, polygonOffsetFactor: -4 }), 'posters'); }

  // ---- balconies over the pitch (people stand on them), satellite dishes and sagging cables
  const balconies = [[99.3, 61, 0, 2.8], [104.2, 61, 0, 2.4], [87.2, 61, 0, 2.2], [109, 65.2, -PI / 2, 2.6], [109, 70.6, -PI / 2, 2.2], [83, 64.6, PI / 2, 2.6]].map(([x, z, yaw, w]) => ({ x, z, yaw, w, y: Y + 2.55 }));
  { const slab = [], iron = [], cloth = [], dark = [], wood = [], at = (b, g, u, h, d) => g.translate(u, h, d).rotateY(b.yaw).translate(b.x, b.y, b.z);
    for (const b of balconies) { slab.push(at(b, new THREE.BoxGeometry(b.w, .14, .8), 0, 0, .4), at(b, new THREE.BoxGeometry(b.w - .2, .1, .14), 0, -.11, .12));
      dark.push(at(b, new THREE.BoxGeometry(.9, 1.95, .02), 0, 1.05, .012)); wood.push(at(b, new THREE.BoxGeometry(1.06, .1, .06), 0, 2.07, .035));
      for (const s of [-1, 1]) { wood.push(at(b, new THREE.BoxGeometry(.07, 2.0, .06), s * .49, 1.06, .035)); const leaf = new THREE.BoxGeometry(.44, 1.9, .035).translate(s * .22, 0, 0).rotateY(s * -2.6); wood.push(at(b, leaf, s * .52, 1.04, .08)); for (let k = 0; k < 14; k++) wood.push(at(b, new THREE.BoxGeometry(.38, .035, .02).rotateX(.5).translate(s * .22, -.82 + k * .125, .03).rotateY(s * -2.6), s * .52, 1.04, .08)); } }
    for (const b of balconies) {
      iron.push(at(b, new THREE.BoxGeometry(b.w, .045, .045), 0, 1.02, .77), at(b, new THREE.BoxGeometry(b.w, .025, .025), 0, .16, .77));
      for (let u = -b.w / 2 + .02; u <= b.w / 2; u += .13) iron.push(at(b, new THREE.BoxGeometry(.016, .95, .016), u, .55, .77)); for (const s of [-1, 1]) { iron.push(at(b, new THREE.BoxGeometry(.045, .045, .75), s * (b.w / 2 - .02), 1.02, .4)); for (let d = .12; d < .72; d += .15) iron.push(at(b, new THREE.BoxGeometry(.016, .95, .016), s * (b.w / 2 - .02), .55, d)); }
      const w = rg(.45, .8), rug = new THREE.PlaneGeometry(w, .7, 6, 4), rp = rug.attributes.position; for (let i = 0; i < rp.count; i++) rp.setZ(i, .02 * sin(rp.getX(i) * 22) * (.5 - rp.getY(i))); rug.computeVertexNormals(); cloth.push({ g: at(b, rug, rg(-.4, .4), .7, .81), c: one([0x9a3b30, 0x2f5f8a, 0xc9a24a, 0x3f6f4f]) }); }
    paint(mergeGeometries(slab), 0x9d8a6e); paint(mergeGeometries(dark), 0x17120f); paint(mergeGeometries(wood), 0x3f6a5c); paint(mergeGeometries(iron), 0x2a2a28);
    for (const k of cloth) paint(k.g, k.c, true); }
  { const dish = [], wire = [];
    const sat = (x, y, z, yaw) => { const bowl = new THREE.SphereGeometry(.55, 24, 8, 0, PI * 2, 0, .62).rotateX(-PI / 2).translate(0, 0, .5), arm = new THREE.CylinderGeometry(.015, .015, .55, 6).rotateX(PI / 2 - .5).translate(0, -.16, .25), pole = new THREE.CylinderGeometry(.025, .025, .5, 8).translate(0, -.3, -.02), lnb = new THREE.BoxGeometry(.05, .07, .09).translate(0, -.02, .48); for (const g of [bowl, arm, pole, lnb]) dish.push(g.rotateX(-.45).rotateY(yaw).translate(x, y, z)); };
    sat(96.6, Y + 3.1, 61.25, .5); sat(102, Y + 2.3, 61.2, -.4); sat(108.75, Y + 2.0, 67.9, -1.2); sat(83.25, Y + 2.4, 67.2, 1.3);
    const cable = (a, b, sag, r = .007) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new V3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); } wire.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 4)); };
    cable([96.6, 2.9, 61.2], [108.9, 4.6, 63], .5); cable([83.1, 3.8, 62], [99, 5.6, 61.1], .7); cable([102, 2.1, 61.15], [108.9, 3.2, 66], .35); cable([83.1, 4.4, 70], [95, 6, 61.1], .9); cable([83.1, 2.5, 67], [87, 3.6, 61.1], .3); cable([99.3, 4.9, 61.1], [99.6, .3, 61.06], .03); cable([108.93, 4.4, 70], [108.93, 1.1, 75], .2);
    for (const g of dish) paint(g, 0xb9b4a8, g.type === 'SphereGeometry'); for (const g of wire) paint(g, 0x141414); }
  add(mergeGeometries(painted), M({ vertexColors: true, roughness: .7 }), 'dressing');

  // ---- dust: soft tan puffs that rise and thin out
  const dust = (() => { const N = 260, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), a = new Float32Array(N * 2); let k = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(a, 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { H: { value: 700 } }, vertexShader: 'attribute vec2 a; varying float k; uniform float H; void main(){ k = a.x; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = H * a.y * (1.7 - a.x) / -p.z; }',
      fragmentShader: 'varying float k; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2., n = .8 + .2 * sin(q.x * 23. + k * 9.) * sin(q.y * 19. - k * 7.); gl_FragColor = vec4(.62, .50, .36, smoothstep(1., .1, d) * k * k * .34 * n); }' });
    const points = new THREE.Points(g, m); points.frustumCulled = false; points.name = 'dust'; points.renderOrder = 5; group.add(points);
    return { puff(x, y, z, n = 4, sp = .5, size = .28) { for (let i = 0; i < n; i++) { const j = k = (k + 1) % N, t = rg(0, 7), s = sp * rg(.3, 1); pos.set([x + cos(t) * .1, y + .05, z + sin(t) * .1], j * 3); vel.set([cos(t) * s, rg(.1, .5) * sp, sin(t) * s], j * 3); a.set([rg(.7, 1), size * rg(.6, 1.4)], j * 2); } },
      update(dt, height, fov) { m.uniforms.H.value = height / (2 * Math.tan(fov * PI / 360)); let live = false; for (let i = 0; i < N; i++) { if (a[i * 2] <= 0) continue; live = true; a[i * 2] = max(0, a[i * 2] - dt * 1.3); const d = Math.exp(-dt * 3); for (let c = 0; c < 3; c++) { pos[i * 3 + c] += vel[i * 3 + c] * dt; vel[i * 3 + c] *= d; } } points.visible = live; if (live) g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
  })();

  return { solids, balconies, dust };
}
