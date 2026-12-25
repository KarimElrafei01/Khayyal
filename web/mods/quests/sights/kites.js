// Twenty Cairo paper kites (cane frame, coloured paper, fringe, tail, string) as one mesh in one draw call; all the movement is in the vertex shader.
import * as THREE from 'three';
const PAPER = [[0xe0261e, 0xffeec2, 0x14884a], [0xffac12, 0x1d49c4, 0xffeec2], [0xd1207c, 0xffcf2a, 0x12a3ba], [0x1496d8, 0xff5a10, 0xffeec2], [0x7438d8, 0x8ed82e, 0xff3424]];
const HEX = [[0, .52], [.41, .27], [.41, -.21], [0, -.52], [-.41, -.21], [-.41, .27]], CANE = 0x5a3a1c;

export function makeKites(scene, list, sun) {
  const pos = [], nor = [], col = [], info = [], c0 = [], t0 = [], c1 = [], t1 = [], C = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), N = new THREE.Vector3();
  let K = null, idx = 0;
  // one vertex: p in the kite's own frame (facing +z), kind 0 paper, 1 cane, 2 tail, 3 string; w = how far along the tail or string
  const vert = (p, hex, kind, w, raw) => { V.set(p[0], p[1], p[2] || 0); if (!raw) V.applyMatrix4(M); pos.push(V.x, V.y, V.z); N.set(0, 0, 1).applyMatrix4(M); nor.push(N.x, N.y, N.z); C.setHex(hex); col.push(C.r, C.g, C.b); info.push(idx, kind, w); c0.push(...K.k); t0.push(...K.tie); c1.push(...K.k2); t1.push(...K.tie2); };
  const tri = (a, b, c, hex, kind = 0, w = 0) => { vert(a, hex, kind, w); vert(b, hex, kind, w); vert(c, hex, kind, w); };
  const quad = (a, b, c, d, hex, kind = 0, w = 0) => { tri(a, b, c, hex, kind, w); tri(a, c, d, hex, kind, w); };
  const stick = (a, b, r = .011) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * r, ny = dx / l * r, z0 = -.03, z1 = -.008;
    const P = (p, s, z) => [p[0] + nx * s, p[1] + ny * s, z]; quad(P(a, -1, z0), P(b, -1, z0), P(b, 1, z0), P(a, 1, z0), CANE, 1); quad(P(a, 1, z0), P(b, 1, z0), P(b, 1, z1), P(a, 1, z1), CANE, 1); quad(P(b, -1, z0), P(a, -1, z0), P(a, -1, z1), P(b, -1, z1), CANE, 1); };
  list.forEach((k, i) => {
    K = k; idx = i; const [p, q, r] = PAPER[(i * 3 + Math.floor(i / 5)) % PAPER.length];
    E.set(-.28, k.yaw, .12 * ((i % 3) - 1)); M.makeRotationFromEuler(E);
    const mid = [0, .03, 0];
    HEX.forEach((a, j) => { const b = HEX[(j + 1) % 6], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], at = (v, s, z) => [mid[0] + (v[0] - mid[0]) * s, mid[1] + (v[1] - mid[1]) * s, z];
      tri(mid, a, b, j % 2 ? q : p);
      for (const z of [.004, -.004]) { // a pasted star in the middle and a band near the edge, on both faces of the paper
        tri(at(mid, 1, z), at(a, .42, z), at(m, .2, z), r); tri(at(mid, 1, z), at(m, .2, z), at(b, .42, z), r);
        quad(at(a, .84, z), at(b, .84, z), at(b, .93, z), at(a, .93, z), j % 2 ? p : q); }
      stick(a, b, .007);
      if (j !== 0 && j !== 5) for (let n = 0; n < 7; n++) { // paper fringe under the lower edges
        const u = (n + .5) / 7, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, ox = x * .16, oy = (y - .03) * .16; tri([x - (b[0] - a[0]) * .06, y - (b[1] - a[1]) * .06, 0], [x + (b[0] - a[0]) * .06, y + (b[1] - a[1]) * .06, 0], [x + ox, y + oy - .02, 0], n % 2 ? q : r); }
    });
    stick(HEX[0], HEX[3], .013); stick(HEX[1], HEX[4]); stick(HEX[2], HEX[5]);
    const L = 1.25, S = 20; // tail: a thread of paper with little bows
    for (let s = 0; s < S; s++) { const a = s / S, b = (s + 1) / S, ya = -.52 - a * L, yb = -.52 - b * L; vert([-.012, ya, 0], r, 2, a); vert([.012, ya, 0], r, 2, a); vert([.012, yb, 0], r, 2, b); vert([-.012, ya, 0], r, 2, a); vert([.012, yb, 0], r, 2, b); vert([-.012, yb, 0], r, 2, b);
      if (s % 3 === 2) { const h = [p, q, r][(s / 3 | 0) % 3]; tri([0, yb, 0], [-.11, yb + .05, .01], [-.09, yb - .06, -.01], h, 2, b); tri([0, yb, 0], [.11, yb - .05, -.01], [.09, yb + .06, .01], h, 2, b); } }
    // string: two crossed ribbons from the tie point to the bridle
    for (let s = 0; s < 14; s++) for (const [ox, oz] of [[.007, 0], [0, .007]]) { const a = s / 14, b = (s + 1) / 14; vert([-ox, 0, -oz], 0xe8dcc0, 3, a, true); vert([ox, 0, oz], 0xe8dcc0, 3, a, true); vert([ox, 0, oz], 0xe8dcc0, 3, b, true); vert([-ox, 0, -oz], 0xe8dcc0, 3, a, true); vert([ox, 0, oz], 0xe8dcc0, 3, b, true); vert([-ox, 0, -oz], 0xe8dcc0, 3, b, true); }
    // the knot it is tied with
    for (let n = 0; n < 4; n++) { const a = n * Math.PI / 2, b = a + Math.PI / 2, s = .045; for (const up of [1, -1]) { vert([Math.cos(a) * s, 0, Math.sin(a) * s], 0x8a2a20, 3, 0, true); vert([Math.cos(b) * s, 0, Math.sin(b) * s], 0x8a2a20, 3, 0, true); vert([0, up * s * 1.3, 0], 0x8a2a20, 3, 0, true); } }
  });
  const g = new THREE.BufferGeometry(), attr = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  attr('position', pos); attr('normal', nor); attr('color', col); attr('info', info); attr('aC', c0); attr('aT', t0); attr('aC2', c1); attr('aT2', t1);
  const U = { uTime: { value: 0 }, uFlock: { value: 0 }, uGone: { value: new Float32Array(list.length) }, uSunV: { value: new THREE.Vector3() } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, metalness: 0 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 info, aC, aT, aC2, aT2; uniform float uTime, uFlock, uGone[${list.length}]; varying float vKind;`).replace('#include <begin_vertex>', `
int id = int(info.x + .5); float kind = info.y, w = info.z, gone = uGone[id], t = uTime + info.x * 1.7; vKind = kind;
vec3 ctr = mix(aC, aC2, uFlock), tie = mix(aT, aT2, uFlock);
vec3 bob = vec3(sin(t * 1.1) * .08 + sin(t * 2.9) * .02, sin(t * 1.7) * .07, cos(t * .9) * .08);
vec3 o = position, transformed;
if (kind > 2.5) transformed = gone > 0. ? tie : mix(tie, ctr + bob, w) + o - vec3(0., sin(w * 3.14159) * .07, 0.);
else {
  if (kind > 1.5) o += vec3(sin(t * 4. - w * 7.) * .17, sin(t * 2.3 - w * 4.) * .04, cos(t * 3.1 - w * 5.) * .13) * w;
  float a = sin(t * .8) * .22 + gone * 11., r = sin(t * 1.3) * .10, k = 1. - gone * gone;
  o = vec3(o.x * cos(r) - o.y * sin(r), o.x * sin(r) + o.y * cos(r), o.z);
  o = vec3(o.x * cos(a) + o.z * sin(a), o.y, o.z * cos(a) - o.x * sin(a));
  transformed = ctr + bob + vec3(0., gone * 2.4, 0.) + o * k;
}
if (gone >= 1.) transformed = vec3(0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunV; varying float vKind;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float thin = vKind < .5 ? 1. : vKind > 1.5 && vKind < 2.5 ? .8 : .08; float against = pow(max(dot(-normalize(vViewPosition), uSunV), 0.), 3.);
totalEmissiveRadiance += diffuseColor.rgb * thin * (.34 + 1.5 * against);`);
  };
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'kites'; mesh.frustumCulled = false; scene.add(mesh);
  const S3 = new THREE.Vector3(...sun).normalize();
  return { mesh, U, tris: pos.length / 9, draw(time, cam) { U.uTime.value = time; U.uSunV.value.copy(S3).transformDirection(cam.matrixWorldInverse); } };
}
