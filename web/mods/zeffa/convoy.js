// The wedding car and the cars that follow: the city's own models, with ribbons, bows and flowers on the first.
import * as THREE from 'three';
const { sin, cos, PI, max, min } = Math;
const ATTRS = [['aTint', 3], ['aVar', 3], ['aState', 3], ['aOpen', 1]];
export function makeConvoy(scene, cars, kit) {
  const group = new THREE.Group(); group.name = 'zaffa-convoy'; scene.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const ribbon = new THREE.MeshStandardMaterial({ color: 0xfbf6ea, roughness: .24, metalness: .25, side: THREE.DoubleSide }), rose = new THREE.MeshStandardMaterial({ color: 0xc2102c, roughness: .4, side: THREE.DoubleSide }), red = rose, green = new THREE.MeshStandardMaterial({ color: 0x2c6a30, roughness: .7, side: THREE.DoubleSide });
  const geos = [];
  const usable = () => (cars.models || []).filter(m => m.levels[0]?.tex && m.hz > 1.7 && m.hz < 2.7 && m.hx < 1.05 && /exec|saloon|sedan|coupe|hatch|crossover/.test(m.id) && !/open|taxi/.test(m.id));
  function body(m, color, level = 0) {
    const lv = m.levels[level]?.tex ? m.levels[level] : m.levels[0], car = new THREE.Group();
    const mk = (src, mat, attrs, shadow) => { const g = new THREE.BufferGeometry(); for (const k in src.attributes) if (!attrs.some(a => a[0] === k)) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
      for (const [k, n] of attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n), n)); const im = new THREE.InstancedMesh(g, mat, 1); im.setMatrixAt(0, M.identity()); im.castShadow = shadow && level === 0 && color === 0xf4f2ee; im.receiveShadow = true; car.add(im); geos.push(g); return im; };
    const b = mk(lv.body, m.tex.body, ATTRS, true), a = b.geometry.attributes, c = new THREE.Color(color);
    a.aTint.array.set([c.r, c.g, c.b]); a.aVar.array.set([.05, 0, Math.random()]);
    let lamps = null; if (lv.lamps && color === 0xf4f2ee) { lamps = mk(lv.lamps, m.tex.lamps, [['aState', 3]], false); lamps.renderOrder = 3; }
    if (lv.glass) { const gl = mk(lv.glass, m.tex.glass, [['aOpen', 1]], false); gl.renderOrder = 2; }
    const wheels = new THREE.InstancedMesh(m.wheelGeo, m.wheelMat, m.wheels.length); wheels.frustumCulled = false; wheels.receiveShadow = true; car.add(wheels);
    return { car, m, body: b, lamps, wheels, spin: 0 };
  }
  function ribbonStrip(pts, w, mat = ribbon) {
    const curve = new THREE.CatmullRomCurve3(pts), n = 24, g = new THREE.PlaneGeometry(1, 1, n, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), q = curve.getPoint(u), t = curve.getTangent(u), side = new THREE.Vector3(0, 1, .001).cross(t).normalize().multiplyScalar((uv.getY(i) - .5) * w); p.setXYZ(i, q.x + side.x, q.y + side.y + .004 * sin(u * 60), q.z + side.z); }
    g.computeVertexNormals(); geos.push(g); return new THREE.Mesh(g, mat);
  }
  // find the top of the body under (x, z) by a ray, so ribbons lie on the paint
  function decorate(c) {
    const ray = new THREE.Raycaster(), probe = new THREE.Mesh(c.body.geometry, new THREE.MeshBasicMaterial()), D = new THREE.Vector3(0, -1, 0);
    const top = (x, z) => { ray.set(V.set(x, 4, z), D); const h = ray.intersectObject(probe, false)[0]; return h ? h.point.y : .9; };
    const hz = c.m.hz, pts = (x0, z0, x1, z1) => Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return new THREE.Vector3(x, top(x, z) + .02, z); });
    // two broad satin bands to the windscreen, one across the bonnet, and a bow where they meet
    c.car.add(ribbonStrip(pts(-.6, hz * .95, -.06, hz * .5), .15), ribbonStrip(pts(.6, hz * .95, .06, hz * .5), .15), ribbonStrip(pts(-.72, hz * .7, .72, hz * .7), .13, red));
    bow(c.car, 0, top(0, hz * .46) + .04, hz * .46, 1.5, red, -.35); for (const x of [-.55, .55]) bow(c.car, x, top(x, hz * .93) + .03, hz * .93, .8, ribbon, -.3);
    bow(c.car, 0, top(0, -hz * .72) + .05, -hz * .72, 1.3, ribbon, .1);
    // a great bouquet on the bonnet: a dome of roses in leaves; smaller bunches at the corners and on the roof
    const spots = [[0, hz * .7, 90, .3, .16], [-.56, hz * .9, 14, .11, .06], [.56, hz * .9, 14, .11, .06], [0, -hz * .74, 36, .22, .08], [0, -.12, 26, .2, .06]];
    const n = spots.reduce((a, q) => a + q[2], 0), im = kit.inst('rose', n, 2), leaf = new THREE.CircleGeometry(.07, 8).scale(1, .42, 1), col = new THREE.Color(); let i = 0;
    for (const [x, z, k, R, H] of spots) { const y0 = top(x, z); for (let j = 0; j < k; j++, i++) { const a = j * 2.4, f = Math.sqrt(j / k), q = R * f, px = x + cos(a) * q * 1.35, pz = z + sin(a) * q, py = y0 + H * (1 - f * f) - .01;
        E.set(sin(a) * f * .9, a, -cos(a) * f * .9); im.setMatrixAt(i, M.compose(V.set(px, py, pz), Q.setFromEuler(E), ONE.clone().setScalar(1.05))); im.setColorAt(i, col.set([0xfff6ee, 0xffffff, 0xff8fa6, 0xfff6ee, 0xe01f40][j % 5]));
        E.set(-PI / 2 + sin(a) * .5, a * 1.7, a, 'YXZ'); const l = new THREE.Mesh(leaf, green); l.position.set(x + (px - x) * 1.22, py - .012, z + (pz - z) * 1.22); l.rotation.copy(E); c.car.add(l); } }
    im.frustumCulled = true; im.computeBoundingSphere(); c.car.add(im); geos.push(leaf);
    // bows on the door handles and streamers off the back
    for (const s of [-1, 1]) { const x = s * (c.m.hx + .014); for (const z of [.35, -.55]) bow(c.car, x, .92, z, .75, ribbon, 0, s * PI / 2);
      for (const [dx, y, len] of [[.3, .82, .9], [.62, .72, .7]]) c.car.add(ribbonStrip([new THREE.Vector3(s * dx, y, -hz - .02), new THREE.Vector3(s * (dx + .05), y * .55, -hz - .25), new THREE.Vector3(s * (dx + .12), .1, -hz - len)], .08, dx > .5 ? red : ribbon)); }
  }
  // a bow: two loops and two notched tails of flat ribbon, round a knot
  function bow(parent, x, y, z, s, mat, tilt = 0, yaw = 0) {
    const g = new THREE.Group(), P = (a, b, c) => new THREE.Vector3(a, b, c);
    for (const k of [-1, 1]) { g.add(ribbonStrip([P(0, 0, 0), P(k * .09, .085, -.01), P(k * .19, .055, 0), P(k * .15, -.012, .012), P(0, .004, .006)], .075, mat)); g.add(ribbonStrip([P(k * .008, -.005, .012), P(k * .06, -.07, .05), P(k * .12, -.1, .11), P(k * .15, -.115, .17)], .065, mat)); }
    const knot = new THREE.SphereGeometry(.03, 10, 8).scale(1.1, .9, .9); geos.push(knot); g.add(new THREE.Mesh(knot, mat));
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.set(tilt, yaw, 0, 'YXZ'); parent.add(g);
  }
  let list = [];
  function build() {
    clear(); const u = usable(); if (!u.length) return list;
    const pick = k => u[k % u.length], colors = [0xf4f2ee, 0x8c1a1a, 0x20242c, 0x9aa0a8];
    const first = u.findIndex(m => m.repaint && /exec|saloon|sedan/.test(m.id));
    list = [0, 1].map(i => { const c = body(i === 0 ? u[max(0, first)] : pick(i + 1), colors[i], i ? 1 : 0); group.add(c.car); c.x = c.z = c.yaw = 0; c.v = 0; c.dyn = { x: 0, z: 0, y: 0, yaw: 0, hx: c.m.hx, hz: c.m.hz, h: c.m.h, vx: 0, vz: 0, type: 'car', zaffa: true }; return c; });
    decorate(list[0]); geos.push(...kit.fuse(list[0].car));
    const bm = (cars.models || []).find(m => m.id === 'motorbike' && m.levels[0]?.tex);
    if (bm) { const c = body(bm, 0x7a1418, 1); group.add(c.car); c.x = c.z = c.yaw = 0; c.v = 0; c.bike = true; c.dyn = { x: 0, z: 0, y: 0, yaw: 0, hx: bm.hx, hz: bm.hz, h: 1.5, vx: 0, vz: 0, type: 'motorbike', zaffa: true }; list.push(c); }
    return list;
  }
  let t = 0, honk = 0;
  function place(c, x, z, yaw, speed, dt) {
    c.x = x; c.z = z; c.yaw = yaw; c.v = speed; c.spin += speed * dt; c.car.position.set(x, 0, z); c.car.rotation.y = yaw;
    c.m.wheels.forEach((w, i) => { E.set((w.x < 0 ? -1 : 1) * c.spin / w.r, (w.x < 0 ? PI : 0), 0, 'YXZ'); c.wheels.setMatrixAt(i, M.compose(V.set(w.x, w.y, w.z), Q.setFromEuler(E), new THREE.Vector3(w.sx, w.sy, w.sz))); }); c.wheels.instanceMatrix.needsUpdate = true;
    Object.assign(c.dyn, { x, z, yaw, vx: sin(yaw) * speed, vz: cos(yaw) * speed });
  }
  function lights(night) { t += 1; for (const c of list) { const st = [0, max(night, 0), (t / 22 | 0) % 2]; c.body.geometry.attributes.aState.array.set(st); c.body.geometry.attributes.aState.needsUpdate = true; if (c.lamps) { c.lamps.geometry.attributes.aState.array.set(st); c.lamps.geometry.attributes.aState.needsUpdate = true; } } }
  function clear() { for (const c of list) group.remove(c.car); geos.forEach(g => g.dispose()); geos.length = 0; list = []; }
  // one car of its own (for the games): not part of the procession
  function extra(color) { const u = usable(); if (!u.length) return null; const c = body(u[(u.length - 1)], color, 1); group.add(c.car); c.x = c.z = c.yaw = 0; c.v = 0; c.dyn = { x: 0, z: 0, y: 0, yaw: 0, hx: c.m.hx, hz: c.m.hz, h: c.m.h, vx: 0, vz: 0, type: 'car', zaffa: true }; return c; }
  const drop = c => group.remove(c.car);
  return { build, place, lights, clear, extra, drop, get list() { return list; } };
}
