// Hero shop: suit kits, headgear, face pieces, back items, bracers and belts.
// Rigid parts are Sculta models (web/parts/shop/src/outfit-*.sculta) built in the hero's bind pose; cloth is made here.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { bodyData, onBone, shell, skinSheet, hang, cape, cl, lerp } from '../../parts/shop/outfit-body.js';
import { kebir } from '../../parts/shop/outfit-kebir.js';
import { kits, skin, cloth, plate, finishes, khPanel, khTile, nemesStripes, linen, strap } from '../../parts/shop/outfit-skins.js';

const DIR = new URL('../../parts/shop/', import.meta.url).href, { sin, cos, PI, min, max, abs, sqrt, hypot } = Math, TAU = PI * 2, CZ = .062;
const GLB = ['galea', 'mamluk', 'tarboush', 'uraeus', 'shanab', 'shades', 'horus', 'scutum', 'feather', 'bracer-gold', 'bracer-leather', 'scarab', 'cingulum', 'medallion', 'link', 'pendant', 'cap', 'domino'];
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export async function make(ctx) {
  const { hero } = ctx, B = await bodyData(hero), L = new GLTFLoader(), FIN = finishes(), G = {};
  await Promise.all(GLB.map(async n => { const g = (await L.loadAsync(DIR + 'outfit-' + n + '.glb')).scene; G[n] = g; }));
  for (const n of GLB) { // merge each model by finish: a handful of draws per piece
    const by = {}; G[n].updateMatrixWorld(true); G[n].traverse(o => { if (!o.isMesh) return; const k = o.material.name, q = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); (by[k] ||= []).push(q.index ? q.toNonIndexed() : q); });
    const out = new THREE.Group(); for (const k in by) { const m = new THREE.Mesh(mergeGeometries(by[k]), FIN[k] || FIN.steel); m.castShadow = m.receiveShadow = true; out.add(m); } G[n] = out;
  }
  const K = kits(hero.info), own = { suit: B.mesh.suit.material, mask: B.mesh.mask.material, boots: B.mesh.boots.material };

  // ---- measurements taken from the body itself
  const measure = (mesh, y, half, cz, xmax = .2) => { const P = mesh.geometry.attributes.position, r = new Array(64).fill(0); for (let i = 0; i < P.count; i++) { const py = P.getY(i); if (abs(py - y) > half || abs(P.getX(i)) > xmax) continue; const x = P.getX(i), z = P.getZ(i) - cz, k = (Math.round(Math.atan2(x, z) / TAU * 64) + 64) % 64; r[k] = max(r[k], hypot(x, z)); } for (let k = 0; k < 64; k++) if (!r[k]) r[k] = max(r[(k + 1) % 64], r[(k + 63) % 64], .08); return r.map((v, k) => max(v, (r[(k + 1) % 64] + r[(k + 63) % 64]) / 2)); };
  const ring = (r, a) => { const f = ((a / TAU * 64) % 64 + 64) % 64, i = Math.floor(f); return lerp(r[i], r[(i + 1) % 64], f - i); };
  const WAIST = measure(B.mesh.suit, 1.03, .03, .025), HIPS = measure(B.mesh.suit, .93, .04, .025, .24), HEADY = [1.70, 1.72, 1.74, 1.76, 1.78, 1.80, 1.82, 1.84, 1.858], HEAD = HEADY.map(y => measure(B.mesh.mask, y, .012, CZ));
  const headR = (y, a) => { let i = 0; while (i < HEADY.length - 2 && HEADY[i + 1] < y) i++; const t = cl((y - HEADY[i]) / (HEADY[i + 1] - HEADY[i])); return lerp(ring(HEAD[i], a), ring(HEAD[i + 1], a), t); };
  const chestW = (x, y) => y > 1.69 ? [['head', 1]] : y > 1.60 ? [['neck01', 1 - sm(1.60, 1.69, y)], ['head', sm(1.60, 1.69, y)]] : [['spine01', 1 - sm(1.50, 1.60, y)], ['neck01', sm(1.50, 1.60, y)]];

  // ---- pieces: every item is a list of { obj, bone?, update?, destroy? }
  const skinnedPiece = m => ({ obj: m, parent: hero.root });
  const rigid = (name, bone, fix) => { const o = G[name].clone(); fix?.(o); return { obj: o, bone }; };
  const hung = (mat, o) => { const m = hang(B, mat, o); m.removeFromParent(); return { obj: m, parent: B.bone.root, update: m.update, still: () => { const s = m.still(); s.position.copy(B.rest('root')); return s; }, hung: true }; };
  const full = (n, r = 0, k = 1) => [Array.from({ length: n }, (_, i) => i / n * TAU * k + r)];
  const strips = (centres, w, n = 3) => centres.map(a => Array.from({ length: n }, (_, i) => a + (i / (n - 1) - .5) * w));
  // cut over the hips, so it hangs clear of them when he only stands
  const skirtR = (pad, flare) => (a, v) => lerp(ring(WAIST, a), max(ring(WAIST, a), ring(HIPS, a) - .012), sm(0, .4, v)) + pad + flare * v;
  const armD = (x, y, z) => { const q = abs(x), d = (ax, ay, az, bx, by, bz) => { const ux = bx - ax, uy = by - ay, uz = bz - az, t = cl(((q - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)); return hypot(q - ax - ux * t, y - ay - uy * t, z - az - uz * t); }; return d(.215, 1.50, .022, .403, 1.296, .023); };
  const band = (lo, hi) => (x, y, z) => max(lo - y, y - hi, abs(x) - .24, .08 - armD(x, y, z));

  const tex = {}; const T = (k, f) => tex[k] ||= f();
  const beltPiece = (y, h, off, mat) => skinnedPiece(shell(B, 'suit', band(y - h / 2, y + h / 2), off, mat));
  const front = (y, off) => .025 + ring(WAIST, 0) + off; // z of a belt's front

  const PLATE = () => tex.lorica ||= plate('lorica', 0xaeb4bd, { rough: .34, extra: 'float bf = fract((p.y - 1.064) / .043); if (p.y < 1.322) { col *= .5 + .62 * sm(.02, .3, bf); float lip = sm(.14, .05, bf) * step(.02, bf); col += lip * .25; H += sm(0., .5, bf) * -.0025 + lip * .0015; } float rv = sm(.006, .0045, length(vec2((fract(L.x / .055) - .5) * .055, fract((p.y - 1.064) / .043) * .043 - .012))); col = mix(col, vec3(.75, .48, .14), rv); H += rv * .0025;' });
  // the cuirass is a smooth barrel over the chest, not a second skin: push each point out to the envelope of the torso
  const ENV = []; for (let y = 1.04; y <= 1.52; y += .04) { let r = measure(B.mesh.suit, y, .022, .02, .175); for (let n = 0; n < 6; n++) r = r.map((v, k) => max(v, (r[(k + 2) % 64] + r[(k + 62) % 64]) / 2)); ENV.push(r); }
  const barrel = pad => (x, y, z) => { const f = cl((y - 1.04) / .04, 0, ENV.length - 1.001), i = Math.floor(f), a = Math.atan2(x, z - .02), e = lerp(ring(ENV[i], a), ring(ENV[i + 1], a), f - i); return pad + cl(e - hypot(x, z - .02), 0, .05) * (1 - sm(1.42, 1.50, y)); };
  const BRASS = () => tex.brassTrim ||= plate('brass', 0xd6a04a, { rough: .3 });

  // nemes: a striped cloth over the crown that drops behind the ears to the shoulders, with two lappets on the chest
  const nemes = () => {
    const stripe = T('nemesT', nemesStripes), m = cloth(stripe, { roughness: .55, sheen: .4, sheenColor: new THREE.Color(0x806020) }), gold = FIN.gold, out = [];
    const uvScale = (mesh, su, sv) => { const u = mesh.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return mesh; };
    const low = a => { const t = abs(Math.atan2(sin(a), cos(a))); return lerp(1.806, 1.778, sm(.5, 1.4, t)); };
    const cap = skinSheet(B, 64, 12, (u, v) => { const a = u * TAU - PI, y0 = low(a); if (v < .6) { const y = lerp(y0, 1.848, v / .6), r = headR(y, a) + .012 + .008 * sm(.3, 1, v / .6) * abs(sin(a)); return [r * sin(a), y, CZ + r * cos(a)]; } const q = (v - .6) / .4 * PI / 2, r = (headR(1.848, a) + .012 + .008 * abs(sin(a))) * cos(q * .99); return [r * sin(a), 1.848 + .036 * sin(q), CZ + r * cos(a)]; }, () => [['head', 1]], m);
    out.push(skinnedPiece(uvScale(cap, 1, .7)));
    const side = skinSheet(B, 56, 18, (u, v) => { const a = lerp(1.22, TAU - 1.22, u), y0 = low(a) + .004, back = max(0, -cos(a)), y = lerp(y0, 1.575 - .0 * back, v), r = lerp(headR(max(y0 - .02, 1.74), a) + .014, lerp(.19, .125, back ** .6), sm(.05, 1, v) ** .8); return [r * sin(a), y, CZ - .02 * v + r * cos(a) * lerp(1, .9, v)]; }, (x, y) => chestW(x, y), m);
    out.push(skinnedPiece(uvScale(side, 1, 1.1)));
    const path = [[.088, 1.775, .105], [.098, 1.70, .112], [.096, 1.61, .128], [.094, 1.52, .178], [.09, 1.45, .198], [.085, 1.39, .196]];
    for (const s of [1, -1]) {
      const at = v => { const f = v * (path.length - 1), i = min(path.length - 2, Math.floor(f)), t = f - i; return path[i].map((c, k) => lerp(c, path[i + 1][k], t)); };
      const lap = skinSheet(B, 6, 20, (u, v) => { const [x, y, z] = at(v), w = lerp(.040, .056, sm(0, .5, v)); return [s * (x + (u - .5) * w), y, z + .008 * (1 - (2 * u - 1) ** 2) - .012 * sm(.2, 0, v) * u]; }, (x, y) => chestW(x, y), m);
      out.push(skinnedPiece(uvScale(lap, .12, .8)));
      out.push(skinnedPiece(skinSheet(B, 6, 1, (u, v) => { const [x, y, z] = at(1); return [s * (x + (u - .5) * .058), y - v * .022, z + .006 + .008 * (1 - (2 * u - 1) ** 2)]; }, (x, y) => chestW(x, y), gold)));
    }
    out.push(skinnedPiece(skinSheet(B, 64, 1, (u, v) => { const a = u * TAU - PI, y = low(a) + v * .016, r = headR(y, a) + .0155; return [r * sin(a), y, CZ + r * cos(a)]; }, () => [['head', 1]], gold)));
    out.push(rigid('uraeus', 'head')); return out;
  };

  // the mail curtain of the Mamluk helmet: rings cut out of a cloth that rests on the shoulders
  const aventail = () => {
    const mat = tex.aventail ||= skin('aventail', `vec2 m = mail(vec2(atan(p.x, p.z - .06) * .13, p.y), .0105); if (m.x < .35) discard; col = srgb(160., 164., 170.) * (.6 + .6 * m.y); me = .92; ro = .3; H += m.x * .0012; if (p.y < 1.592) { col = srgb(214., 164., 70.) * (.6 + .6 * m.y); }`, { side: THREE.DoubleSide });
    return skinnedPiece(skinSheet(B, 72, 16, (u, v) => { const a = lerp(1.02, TAU - 1.02, u), y0 = 1.778, y = lerp(y0, 1.57 + .012 * sin(u * 70) - .025 * max(0, -cos(a)), v), r = lerp(headR(1.77, a) + .014, lerp(.165, .125, max(0, -cos(a))), sm(.25, 1, v)); return [r * sin(a), y, CZ - .015 * v + r * cos(a)]; }, (x, y) => chestW(x, y), mat));
  };

  // horsehair crest: two thousand curved hairs standing on the helmet's rail
  const crest = () => {
    const hair = new THREE.BufferGeometry(), P = [], N = []; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3600; i++) { const a = lerp(-1.18, 1.18, r()), base = V3((r() - .5) * .016, 1.842 + .072 * cos(a), CZ + .103 * sin(a)), up = V3((r() - .5) * .28, cos(a), sin(a) * .9 - .12).normalize(), len = (.105 + .022 * r()) * (1 - .25 * abs(a) / 1.2), droop = V3((r() - .5) * .012, -.022 - .014 * r(), -.022), w = .0013; let prev = base;
      for (let k = 1; k <= 3; k++) { const t = k / 3, p = base.clone().addScaledVector(up, len * t).addScaledVector(droop, t * t), wa = w * (1 - (k - 1) / 3.4), wb = w * (1 - k / 3.4); for (const q of [[prev, -wa], [prev, wa], [p, wb], [prev, -wa], [p, wb], [p, -wb]]) { P.push(q[0].x + q[1] * .7, q[0].y, q[0].z + q[1]); N.push(up.x * .3 + .7, up.y, up.z * .3); } prev = p; } }
    hair.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hair.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    const m = new THREE.Mesh(hair, tex.crestM ||= new THREE.MeshPhysicalMaterial({ color: 0x9c0d0a, roughness: .6, sheen: .35, sheenColor: new THREE.Color(0xc0301c), sheenRoughness: .35, side: THREE.DoubleSide })); m.castShadow = true; return { obj: m, bone: 'head' };
  };

  // tarboush tassel: black silk that swings from the button and rests against the hat
  const tassel = () => {
    const g = new THREE.Group(), N = 6, len = .026, pts = Array.from({ length: N }, () => V3()), old = pts.map(() => V3()), pin = V3(), head = V3(), d = V3(), Y = V3(0, 1, 0), mat = FIN.black;
    const cord = Array.from({ length: N - 1 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0026, .0026, 1, 6).translate(0, .5, 0), mat); g.add(m); return m; });
    const strands = []; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const a = r() * TAU, k = r() ** .5 * .017; strands.push(new THREE.CylinderGeometry(.0009, .0007, .072 + .012 * r(), 4).rotateZ(sin(a) * k * 3).rotateX(-cos(a) * k * 3).translate(cos(a) * k * .6, -.038, sin(a) * k * .6)); }
    const bunch = new THREE.Mesh(mergeGeometries(strands), mat), knot = new THREE.Mesh(new THREE.SphereGeometry(.0085, 12, 8), mat); g.add(bunch, knot); g.traverse(o => o.castShadow = true);
    let fresh = true, acc = 0;
    const update = dt => {
      g.visible = ctx.actor.visible; pin.set(0, 1.936, CZ - .018).sub(B.rest('head')).applyMatrix4(B.bone.head.matrixWorld); head.set(0, 1.835, CZ).sub(B.rest('head')).applyMatrix4(B.bone.head.matrixWorld);
      if (fresh || pts[0].distanceTo(pin) > 1) { fresh = false; pts.forEach((p, i) => { p.copy(pin); p.y -= i * len; p.z -= .02 * i; old[i].copy(p); }); }
      acc = min(acc + dt, 6 / 120); while (acc >= 1 / 120) { acc -= 1 / 120;
        for (let i = 1; i < N; i++) { const p = pts[i], vx = (p.x - old[i].x) * .97, vy = (p.y - old[i].y) * .97, vz = (p.z - old[i].z) * .97; old[i].copy(p); p.x += vx; p.y += vy - 9.8 / 14400; p.z += vz; }
        for (let it = 0; it < 4; it++) { pts[0].copy(pin); for (let i = 1; i < N; i++) { d.copy(pts[i]).sub(pts[i - 1]).setLength(len); pts[i].copy(pts[i - 1]).add(d); d.copy(pts[i]).sub(head); if (i > 1 && d.length() < .108) pts[i].copy(head).add(d.setLength(.108)); } } }
      pts[0].copy(pin); cord.forEach((c, i) => { d.copy(pts[i + 1]).sub(pts[i]); c.position.copy(pts[i]); c.scale.set(1, d.length() || 1e-3, 1); c.quaternion.setFromUnitVectors(Y, d.normalize()); });
      d.copy(pts[N - 1]).sub(pts[N - 2]).normalize(); knot.position.copy(pts[N - 1]); bunch.position.copy(pts[N - 1]); bunch.quaternion.setFromUnitVectors(V3(0, -1, 0), d);
    };
    return { obj: g, parent: ctx.S, update, still: () => { const q = new THREE.Group(), c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 1.938, CZ - .018), V3(.075, 1.935, CZ - .02), V3(.108, 1.875, CZ - .02)]), 20, .0026, 6), mat), b = bunch.clone(); b.position.set(.108, 1.875, CZ - .02); b.quaternion.identity(); q.add(c, b); return q; } };
  };

  // falcon wings: rows of gilded feathers on a jointed frame, folded on the ground, open in the air
  const wings = () => {
    const src = G.feather.children, rows = [[13, 1, 0, 0], [11, .66, -.014, .03], [9, .4, -.026, .045]], n = rows.reduce((a, r) => a + r[0], 0) * 2, group = new THREE.Group();
    // each feather takes its row's colour; mirrored by rotation, never by a negative scale, so both wings light alike
    const vane = tex.vane ||= Object.assign(FIN.gold.clone(), { color: new THREE.Color(0xffffff), metalness: .85, roughness: .3 }), quill = FIN.gold;
    const inst = src.map((m, k) => { const q = new THREE.InstancedMesh(m.geometry, m.material === FIN.gold ? vane : quill, n); q.frustumCulled = false; q.castShadow = true; group.add(q); return q; });
    const C = new THREE.Color(), tint = [0xf2bc48, 0x2247b8, 0x1f9d90]; { let k = 0; for (const s of [1, -1]) rows.forEach(([c], j) => { for (let i = 0; i < c; i++, k++) for (const q of inst) if (q.material === vane) q.setColorAt(k, C.setHex(tint[j === 1 ? 1 : j === 2 && i % 2 ? 2 : 0])); }); }
    for (const s of [1, -1]) { const bone = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(s * .04, 1.40, -.115), V3(s * .10, 1.47, -.135), V3(s * .185, 1.49, -.145)]), 24, .017, 10), FIN.gold); group.add(bone); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), S = V3(); let open = 0, t = 0;
    const pose = () => { let k = 0; for (const s of [1, -1]) rows.forEach(([c, len, dz, dy]) => { for (let i = 0; i < c; i++, k++) { const u = i / (c - 1), flap = sin(t * 9) * .22 * open * u;
      P.set(s * lerp(lerp(.05, .19, u), lerp(.08, .66, u), open), lerp(1.43 + .06 * u, 1.45 + .24 * sin(u * 2.2), open) + dy + flap * .4, -.14 + dz - .03 * open * u);
      E.set(.06 + .03 * u + .1 * open, -s * .25 * open * u, s * lerp(-.02 + .2 * u, .18 + 1.55 * u ** 1.7, open) + s * flap, 'ZYX'); Q.setFromEuler(E); const l = len * lerp(1.15 + .65 * u, 1.3 + 1.15 * u, open); S.set(1.05 - .1 * u, l, 1); M.compose(P, Q, S); for (const q of inst) q.setMatrixAt(k, M); } }); for (const q of inst) q.instanceMatrix.needsUpdate = true; };
    pose();
    const update = dt => { const { st } = ctx, want = st.mode === 'air' || st.mode === 'special' || (st.riding && ctx.H.v > 8) ? 1 : 0; open += (want - open) * (1 - Math.exp(-dt * (want ? 9 : 4))); t += dt; pose(); };
    return { obj: group, bone: 'spine01', update };
  };

  const capePiece = (mat, o) => { const c = cape(B, ctx, mat, o); c.removeFromParent(); return { obj: c, parent: ctx.S, update: c.update, still: c.still, reset: c.reset, cape: true }; };
  const brooches = () => [1, -1].map(s => ({ obj: Object.assign(G.medallion.clone(), {}), bone: 'spine01', place: o => { o.scale.setScalar(.55); o.position.set(s * .15, 1.525, .085); o.rotation.set(-.5, s * .35, 0); } }));
  const bracer = name => ['L', 'R'].map(S => { const s = S === 'L' ? 1 : -1, el = V3(s * .403, 1.296, .023), Y = V3(s * .143, -.138, .205).normalize(), Z = V3(s * .8, .6, -.15); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); const X = V3().crossVectors(Y, Z); return { obj: G[name].clone(), bone: 'lowerarm01.' + S, place: o => { o.position.copy(el); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); o.scale.set(1.03, 1, 1.03); } }; });
  const at = (name, bone, pos, rot, scale) => { const o = G[name].clone(); return { obj: o, bone, place: o => { o.position.set(...pos); if (rot) o.rotation.set(...rot); if (scale) o.scale.setScalar(scale); } }; };

  // ---- the gold chain: a loop of chunky links. The back half rides on the neck; the front swings, and is kept
  // outside a height map of his own chest (with room for whatever armour he has on), so it never sinks in
  const FRONT = (() => { const P = B.mesh.suit.geometry.attributes.position, nx = 23, ny = 36, h = new Float32Array(nx * ny).fill(-.02); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.round((x + .22) / .02), b = Math.round((y - .94) / .02); if (a < 0 || b < 0 || a >= nx || b >= ny || z > .2) continue; h[b * nx + a] = max(h[b * nx + a], z); }
    const at = (a, b) => h[min(ny - 1, max(0, b)) * nx + min(nx - 1, max(0, a))]; return (x, y) => { const fx = (x + .22) / .02, fy = (y - .94) / .02, a = Math.floor(fx), b = Math.floor(fy), u = fx - a, v = fy - b; return lerp(lerp(at(a, b), at(a + 1, b), u), lerp(at(a, b + 1), at(a + 1, b + 1), u), v); }; })();
  const chainPad = () => ({ suit_roman: .036, suit_khayameya: .03, suit_mamluk: .018, suit_football: .012, suit_kebir: .024, suit_kebir_grey: .024 })[on.suit?.id] ?? .012;
  const chain = () => {
    const half = [[0, 1.592, -.045], [.062, 1.588, -.02], [.094, 1.572, .035], [.092, 1.52, .11], [.074, 1.45, .17], [.044, 1.385, .178], [0, 1.352, .176]], way = [...half, ...half.slice(1, -1).reverse().map(p => [-p[0], p[1], p[2]])].map(p => V3(...p));
    const N = 46, curve = new THREE.CatmullRomCurve3(way, true), rest = Array.from({ length: N }, (_, i) => curve.getPointAt(i / N)), pinned = rest.map(p => p.y > 1.545), low = rest.reduce((a, p, i) => p.y < rest[a].y ? i : a, 0), seg = rest.map((p, i) => p.distanceTo(rest[(i + 1) % N]));
    const DROP = .07, hang0 = rest[low].clone().add(V3(0, -DROP, .006)), pts = [...rest, hang0].map(p => p.clone()), home = [...rest, hang0].map(p => p.clone().sub(B.rest('spine01')));
    const g = new THREE.Group(), link = G.link.children[0], links = new THREE.InstancedMesh(link.geometry, link.material, N); links.frustumCulled = false; links.castShadow = true; const pend = G.pendant.clone(); g.add(links, pend);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), S1 = V3(1.12, 1.12, 1.12), Y = V3(0, 1, 0), d = V3(), m = V3(), X = V3(), Z = V3(), fwd = V3(), inv = new THREE.Matrix4(), q = V3(), head = V3();
    const draw = (P, forward) => { for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; d.copy(b).sub(a).normalize(); Z.copy(forward).addScaledVector(d, -forward.dot(d)).normalize(); X.crossVectors(d, Z); Q.setFromRotationMatrix(M.makeBasis(X, d, Z)).multiply(R.setFromAxisAngle(Y, i & 1 ? 1.15 : -.12)); M.compose(m.copy(a).add(b).multiplyScalar(.5), Q, S1); links.setMatrixAt(i, M); }
      links.instanceMatrix.needsUpdate = true; d.copy(P[low]).sub(P[N]).normalize(); Z.copy(forward).addScaledVector(d, -forward.dot(d)).normalize(); X.crossVectors(d, Z); pend.quaternion.setFromRotationMatrix(M.makeBasis(X, d, Z)); pend.position.copy(P[low]).addScaledVector(Z, .004); };
    // simulated in his chest's own space: turning over cannot fling it out, and each link keeps to its place on him
    const lp = home.map(p => p.clone()), lo = home.map(p => p.clone()), spine = B.rest('spine01'), down = V3(), gdir = V3(), kick = V3(), at0 = V3(), was = V3(), vel = V3(), vel0 = V3();
    const slack = home.map((p, i) => i === N ? .1 : .008 + .062 * cl((1.545 - (p.y + spine.y)) / .19));
    let fresh = true, acc = 0;
    const outside = (i, pad) => { const p = lp[i]; q.copy(p).add(spine); if (q.y < .96 || q.y > 1.56) return; const x = cl(q.x, -.19, .19), z = FRONT(x, q.y) + pad; if (q.z < z || x !== q.x) { q.x = x; q.z = max(q.z, z); p.copy(q).sub(spine); } };
    const update = dt => {
      g.visible = ctx.actor.visible; const W = B.bone.spine01.matrixWorld, pad = chainPad(); inv.copy(W).invert(); head.set(0, 1.76, .06).sub(B.rest('head')).applyMatrix4(B.bone.head.matrixWorld).applyMatrix4(inv);
      // gravity, turned into his chest's space; once he is well off upright it is taken as straight down his chest
      down.set(0, -1, 0).transformDirection(inv); gdir.set(0, -1, 0).lerp(down, cl((-down.y - .45) / .45)).normalize();
      at0.setFromMatrixPosition(W); kick.set(0, 0, 0);
      if (dt > 0 && !fresh) { vel.copy(at0).sub(was).divideScalar(dt); kick.copy(vel0).sub(vel).divideScalar(dt).clampLength(0, 18); vel0.copy(vel); d.copy(kick).transformDirection(inv); kick.copy(d).multiplyScalar(kick.length() * .3); } else vel0.set(0, 0, 0);
      was.copy(at0);
      if (fresh) { fresh = false; for (let i = 0; i <= N; i++) { lp[i].copy(home[i]); outside(i, pad); lo[i].copy(lp[i]); } }
      acc = min(acc + dt, 6 / 120);
      while (acc >= 1 / 120) { acc -= 1 / 120;
        for (let i = 0; i <= N; i++) { const p = lp[i]; if (pinned[i]) { p.copy(home[i]); lo[i].copy(p); continue; } const vx = (p.x - lo[i].x) * .93, vy = (p.y - lo[i].y) * .93, vz = (p.z - lo[i].z) * .93; lo[i].copy(p); p.x += vx + (gdir.x * 9.8 + kick.x) / 14400; p.y += vy + (gdir.y * 9.8 + kick.y) / 14400; p.z += vz + (gdir.z * 9.8 + kick.z) / 14400; p.lerp(home[i], i === N ? .004 : .012); }
        for (let it = 0; it < 7; it++) { for (let i = 0; i <= N; i++) { const a = i === N ? low : i, b = i === N ? N : (i + 1) % N, len = i === N ? DROP : seg[i], wa = pinned[a] ? 0 : i === N ? .25 : 1, wb = pinned[b] ? 0 : 1; if (!(wa + wb)) continue; d.copy(lp[b]).sub(lp[a]); const L = d.length() || 1e-6; d.multiplyScalar((L - len) / L / (wa + wb)); lp[a].addScaledVector(d, wa); lp[b].addScaledVector(d, -wb); }
          if (it % 3 === 0 || it === 6) for (let i = 0; i <= N; i++) { if (pinned[i]) continue; const p = lp[i]; d.copy(p).sub(home[i]); if (d.length() > slack[i]) p.copy(home[i]).add(d.setLength(slack[i])); d.copy(p).sub(head); if (d.length() < .118) p.copy(head).add(d.setLength(.118)); outside(i, i === N ? pad + .016 : pad); } }
      }
      for (let i = 0; i <= N; i++) pts[i].copy(lp[i]).applyMatrix4(W);
      fwd.setFromMatrixColumn(W, 2).normalize(); draw(pts, fwd);
    };
    const still = () => { draw([...rest, hang0], V3(0, 0, 1)); const o = new THREE.Group(), l = new THREE.InstancedMesh(links.geometry, links.material, N); l.instanceMatrix.copy(links.instanceMatrix); l.computeBoundingBox(); l.computeBoundingSphere(); o.add(l, pend.clone()); return o; };
    return { obj: g, parent: ctx.S, update, still, reset: () => { fresh = true; } };
  };
  // the superhero cape's face: deep blue with a gold edge and his own emblem, the letter kha in an eight-pointed star
  const heroCape = () => { const c = document.createElement('canvas'); c.width = 768; c.height = 1200; const x = c.getContext('2d'), star = (R, r, col) => { x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = i % 2 ? r : R; x[i ? 'lineTo' : 'moveTo'](384 + sin(a) * k, 430 - cos(a) * k); } x.closePath(); x.fillStyle = col; x.fill(); };
    const gr = x.createLinearGradient(0, 0, 0, 1200); gr.addColorStop(0, '#123a9c'); gr.addColorStop(1, '#0a1c58'); x.fillStyle = gr; x.fillRect(0, 0, 768, 1200);
    for (let i = 0; i < 1200; i += 3) { x.fillStyle = `rgba(0,0,0,${.05 + .06 * abs(sin(i * 12.9))})`; x.fillRect(0, i, 768, 1); } for (let i = 0; i < 768; i += 3) { x.fillStyle = `rgba(255,255,255,${.035 * abs(sin(i * 7.3))})`; x.fillRect(i, 0, 1, 1200); }
    x.strokeStyle = '#e2b04a'; x.lineWidth = 34; x.strokeRect(17, -40, 734, 1223); x.lineWidth = 6; x.strokeRect(52, -40, 664, 1188);
    star(250, 165, '#e2b04a'); star(222, 147, '#0d2468'); star(190, 130, '#f0c869'); x.fillStyle = '#10245e'; x.font = 'bold 250px "Amiri","Times New Roman",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('خ', 384, 405);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; return t; }; // flipped so it reads right from behind

  // ---- the catalogue
  const items = [];
  const item = (id, slot, en, ar, price, blurb, build) => items.push({ id, slot, en, ar, price, blurb, build });
  const suit = (id, key, en, ar, price, blurb, extra = () => []) => item(id, 'suit', en, ar, price, blurb, () => [{ skin: K[key] }, ...extra()]);
  suit('suit_pharaoh', 'pharaoh', 'Pharaoh of the Nile', 'فرعون النيل', 2400, 'Gilded feather corselet, broad collar and a pleated linen kilt that moves with every kick.', () => [
    hung(cloth(T('kilt', () => linen('#efe4c8', '#d3a23a', '#1d3f94')), { roughness: .8 }), { angles: full(96), closed: true, y0: 1.07, y1: .66, radius: skirtR(.016, .048), pleats: 34, pleat: .011, u: (c, a) => a / TAU * 3 }),
    hung(cloth(T('apron', () => strap('#14286e', '#e0ac3c')), { roughness: .5, metalness: .35 }), { angles: strips([0], .46, 7), y0: 1.075, y1: .56, radius: skirtR(.038, .055), u: (c) => c / 6 }),
    beltPiece(1.075, .045, .03, plate('phbelt', 0xe2ac40, { rough: .24, extra: 'float t = step(.5, fract(L.x / .024)) * sm(.014, .012, abs(p.y - 1.075)); col = mix(col, vec3(.01, .045, .25), t); me *= 1. - .7 * t;' }))]);
  suit('suit_mamluk', 'mamluk', 'Mamluk Faris', 'فارس مملوكي', 2800, 'Mail and gold-damascened plates over green silk, with the sultan\'s tiraz on the arms.', () => [
    hung(cloth(T('coat', () => linen('#125a3c', '#141010', '#d9a640')), { roughness: .55, sheen: .7, sheenColor: new THREE.Color(0x2e8a62) }), { angles: [Array.from({ length: 64 }, (_, i) => lerp(.3, TAU - .3, i / 63))], y0: 1.07, y1: .56, radius: skirtR(.018, .085), pleats: 16, pleat: .014, u: (c, a) => a / TAU * 2 }),
    beltPiece(1.072, .05, .03, plate('mkbelt', 0x5a2012, { metal: 0, rough: .5, extra: 'float d = sm(.012, .01, length(vec2((fract(L.x / .05) - .5) * .05, p.y - 1.072))); col = mix(col, vec3(.8, .52, .14), d); me = d * .95; H += d * .003;' }))]);
  suit('suit_roman', 'roman', 'Legionary', 'جندي روماني', 3000, 'Banded steel lorica with shoulder plates, red tunic, leather pteruges and laced caligae.', () => {
    const out = [hung(cloth(T('tunic', () => linen('#9c1a16', '#7a100e', '#d7a646'))), { angles: full(72), closed: true, y0: 1.07, y1: .70, radius: skirtR(.012, .045), pleats: 22, pleat: .012, u: (c, a) => a / TAU * 3 }),
      hung(cloth(T('pter', () => strap('#6a3318', '#c9963c')), { roughness: .6, sheen: .1 }), { angles: strips(Array.from({ length: 18 }, (_, i) => i / 18 * TAU + .17), .27, 3), y0: 1.065, y1: .74, radius: skirtR(.028, .06), u: c => (c % 3) / 2 })];
    for (let i = 0; i < 6; i++) { const lo = 1.064 + i * .043; out.push(skinnedPiece(shell(B, 'suit', band(lo, lo + .048), (x, y, z) => barrel(.022)(x, y, z) - .01 * cl((y - lo) / .048), PLATE()))); out.push(skinnedPiece(shell(B, 'suit', band(lo, lo + .004), barrel(.0235), BRASS()))); }
    out.push(skinnedPiece(shell(B, 'suit', (x, y, z) => max(1.318 - y, y - (1.50 - .05 * sm(.02, .09, .09 - abs(x)) * (z > .02 ? 1 : .4)), abs(x) - .17), barrel(.026), PLATE())));
    for (let i = 0; i < 4; i++) { const t0 = .11 + i * .048; out.push(skinnedPiece(shell(B, 'suit', (x, y, z) => { const t = (abs(x) - .2) * .643 - (y - 1.46) * .766 + .2; return max(t0 - t, t - (t0 + .058), 1.40 - y, .075 - abs(x), abs(x) - .36); }, .043 - i * .005, PLATE()))); }
    return out; });
  suit('suit_football', 'football', 'Captain of the Hara', 'كابتن الحتة', 900, 'The red shirt, white shorts, number ten and keeper\'s gloves. Crest of the Khayyal.', () => [
    skinnedPiece(shell(B, 'suit', (x, y, z) => max(.655 - y, y - 1.055), (x, y) => .009 + .01 * sm(.95, .66, y), plate('shorts', 0xe9e6dc, { metal: 0, rough: .82, extra: 'float st = sm(.012, .009, abs(L.x - .118)); col = mix(col, vec3(.55, .005, .008), st); float hm = step(p.y, .675); col = mix(col, vec3(.55, .005, .008), hm); H += weav(L, .002) * .0002;' })))]);
  suit('suit_khayameya', 'khayameya', 'Khayameya', 'الخيامية', 1800, 'Cairo tentmakers\' appliqué, cut and stitched by hand: stars, lotus and a shoulder mantle.', () => {
    const tile = T('khTile', khTile), mantle = tex.mantle ||= skin('mantle', `vec4 t = texture2D(tTile, vec2(L.x / .16 + .5, (p.y - 1.40) / .16)); col = t.rgb; ro = .85; H += dot(t.rgb, vec3(.3, .55, .15)) * .0018; float e = p.y - (1.375 + .03 * abs(sin(atan(p.x, p.z - .03) * 9.))); if (e < .016) { col = srgb(234., 217., 176.); H += .002; if (e < .007) col = srgb(168., 32., 28.); }`, { head: 'uniform sampler2D tTile;', uni: { tTile: { value: tile } }, side: THREE.DoubleSide });
    return [skinnedPiece(shell(B, 'suit', (x, y, z) => max(1.375 + .03 * abs(sin(Math.atan2(x, z - .03) * 9)) - y, abs(x) - .275, y - 1.60), .02, mantle)),
      hung(cloth(T('khTail', () => { const t = khTile(); t.repeat.set(1, 3); return t; })), { angles: strips([0, PI / 2, -PI / 2, PI], .62, 6), y0: 1.07, y1: .68, radius: skirtR(.022, .05), u: c => (c % 6) / 5 }),
      beltPiece(1.068, .055, .03, plate('khbelt', 0xb3261c, { metal: 0, rough: .8, extra: 'float d = step(.5, fract((L.x + p.y) / .022)); col = mix(col, vec3(.8, .55, .1), d * sm(.02, .017, abs(p.y - 1.068))); H += d * .001;' }))]; });

  item('head_galea', 'head', 'Galea with red crest', 'خوذة رومانية', 1400, 'Imperial helmet with brow guard, hinged cheek pieces, neck guard and a horsehair crest.', () => [rigid('galea', 'head'), crest()]);
  item('head_nemes', 'head', 'Royal nemes', 'نمس الملوك', 1200, 'Striped gold and lapis headcloth with the golden cobra.', nemes);
  item('head_mamluk', 'head', 'Mamluk war helmet', 'خوذة مملوكية', 1500, 'Fluted spired helmet with gilt knotwork, sliding nasal and a mail aventail.', () => [rigid('mamluk', 'head'), aventail()]);
  item('head_tarboush', 'head', 'Tarboush', 'طربوش', 250, 'Red felt, black silk tassel that swings when you do.', () => [rigid('tarboush', 'head'), tassel()]);
  item('face_shanab', 'face', 'The Omda\'s moustache', 'شنب العمدة', 150, 'A moustache so large it has its own reputation.', () => [rigid('shanab', 'head')]);
  item('face_shades', 'face', 'Downtown shades', 'نظارة وسط البلد', 200, 'Round gold frames and green glass.', () => [rigid('shades', 'head')]);
  item('face_horus', 'face', 'Eye of Horus mask', 'قناع حورس', 950, 'Gold falcon half-mask with the wedjat lines inlaid in lapis.', () => [rigid('horus', 'head')]);
  item('back_sagum', 'back', 'Legion cape', 'عباءة القائد', 700, 'Heavy red wool, gold border, pinned at both shoulders.', () => [capePiece(cloth(T('sagum', () => linen('#a0140f', '#86100c', '#e0ac48')), { roughness: .9, sheen: .6, sheenColor: new THREE.Color(0x9a2a1c) }), { top: .34, bottom: .68, len: 1.02 }), ...brooches()]);
  item('back_khayameya', 'back', 'Tentmaker\'s cape', 'كاب الخيامية', 1100, 'A whole appliqué panel from the Street of the Tentmakers, flying behind you.', () => [capePiece(cloth(T('khPanel', khPanel), { sheen: .15 }), { top: .36, bottom: .66, len: 1.0 }), ...brooches()]);
  item('back_wings', 'back', 'Wings of Horus', 'جناحي حورس', 2600, 'Gilded and lapis feathers that open every time you leave the ground.', () => [wings()]);
  item('back_scutum', 'back', 'Falcon shield', 'ترس الصقر', 850, 'A curved legion shield carried on the back, with falcon wings and lotus in gold.', () => [
    at('scutum', 'spine01', [0, 1.275, -.19], [0, PI, 0], .95),
    skinnedPiece(shell(B, 'suit', (x, y, z) => max(abs((y - 1.29) - x * 1.15) - .024, 1.08 - y, y - 1.56, abs(x) - .22), .031, plate('baldric', 0x55280f, { metal: 0, rough: .55 })))]);
  item('wrist_gold', 'wrist', 'Royal cuffs', 'أساور ملكية', 800, 'Gold bracers inlaid with lapis, carnelian and turquoise.', () => bracer('bracer-gold'));
  item('wrist_leather', 'wrist', 'Fighter\'s vambraces', 'واقي الساعد', 350, 'Riveted leather with steel splints.', () => bracer('bracer-leather'));
  item('waist_scarab', 'waist', 'Scarab belt', 'حزام الجعران', 650, 'Gold plates and a winged lapis scarab pushing the sun.', () => [
    beltPiece(1.06, .062, .036, plate('scbelt', 0xd9a23c, { rough: .26, extra: 'float c = fract(L.x / .042) - .5; float d = sm(.014, .012, length(vec2(c * .042, p.y - 1.06))); col = mix(col, vec3(.012, .05, .28), d); me *= 1. - .8 * d; float e = sm(.004, .0025, abs(abs(p.y - 1.06) - .023)); H += d * .002 + e * .0015;' })),
    at('scarab', 'root', [0, 1.063, front(1.06, .05)])]);
  item('waist_cingulum', 'waist', 'Cingulum', 'حزام الجيش', 500, 'Legionary belt with steel plates and a studded apron of straps.', () => {
    const out = [beltPiece(1.06, .058, .034, plate('cgbelt', 0x4a2210, { metal: 0, rough: .5 })), hung(cloth(T('cing', () => strap('#3a1a0a', '#d4a246'))), { angles: strips([-.36, -.18, 0, .18, .36], .12, 3), y0: 1.045, y1: .79, radius: skirtR(.05, .05), u: c => (c % 3) / 2 })];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = ring(WAIST, a) + .042; out.push(at('cingulum', 'root', [r * sin(a), 1.06, .025 + r * cos(a)], [0, a, 0])); }
    return out; });
  item('waist_hizam', 'waist', 'Silk hizam', 'حزام حرير', 300, 'A striped sash wound tight, brass medallion and two swinging ends.', () => {
    const silk = plate('hizam', 0x7a0f14, { metal: .15, rough: .5, extra: 'float w = fract((p.y + L.x * .12) / .045); vec3 c2 = w < .18 ? vec3(.75, .48, .08) : w < .28 ? vec3(.01) : w < .5 ? vec3(.02, .16, .1) : col; col = c2 * (.85 + .3 * mott); H += sin(p.y * 520. + L.x * 60.) * .0011;' });
    return [beltPiece(1.065, .095, (x, y) => .03 + .006 * sin(y * 210), silk), hung(cloth(T('sash', () => strap('#7a0f14', '#d9a640'))), { angles: strips([.62, .86], .2, 4), y0: 1.05, y1: .70, radius: skirtR(.05, .06), u: c => (c % 4) / 3 }), at('medallion', 'root', [0, 1.065, front(1.06, .048)])]; });

  // ---- single pieces, sold on their own and worn with any suit (or with his own)
  item('neck_chain', 'neck', 'The big chain', 'السلسلة التقيلة', 1600, 'A thick gold chain with a diamond-set star and horse. It swings when you do.', () => [chain()]);
  item('back_hero', 'back', 'Hero cape', 'كاب البطل', 950, 'A proper superhero cape, deep blue with a gold edge and the kha in a star.', () => [capePiece(cloth(T('heroCape', heroCape), { roughness: .55, sheen: .5, sheenColor: new THREE.Color(0x3a66d0) }), { top: .36, bottom: .74, len: 1.1 }), ...brooches()]);
  item('head_cap', 'head', 'Snapback', 'كاب', 180, 'Black crown, red flat brim, gold star on the front.', () => [rigid('cap', 'head')]);
  item('face_domino', 'face', 'Hero mask', 'قناع الأبطال', 220, 'The classic red mask round the eyes.', () => [rigid('domino', 'head')]);

  // ---- Kebir El-Hetta (outfit-kebir.js): a tailored suit in two colourways; he keeps his own head
  const KB = kebir({ B, hero, fin: FIN });
  item('suit_kebir', 'suit', 'Kebir El-Hetta, black', 'كبير الحتة - أسود', 2600, 'All black: slim jacket with satin lapels, turtleneck, pressed trousers, leather belt, polished shoes and a ring.', KB.black);
  item('suit_kebir_grey', 'suit', 'Kebir El-Hetta, grey', 'كبير الحتة - رمادي', 2600, 'A grey herringbone blazer over a white turtleneck, dark pressed trousers, belt, polished shoes and a ring.', KB.grey);

  // ---- wearing things
  const on = {}; // slot -> { id, pieces }
  const attach = p => { p.reset?.(); if (p.skin) { B.mesh.suit.material = p.skin.body; B.mesh.mask.material = p.skin.mask || own.mask; B.mesh.boots.material = p.skin.boots; return; } p.place?.(p.obj);
    if (p.bone) p.holder = onBone(B, p.bone, p.obj); else if (p.parent) p.parent.add(p.obj); };
  const detach = p => { if (p.skin) { B.mesh.suit.material = own.suit; B.mesh.mask.material = own.mask; B.mesh.boots.material = own.boots; return; } (p.holder || p.obj).removeFromParent(); };
  const cache = {}, pieces = id => cache[id] ||= items.find(i => i.id === id).build();
  function unequip(slot) { if (!on[slot]) return; on[slot].pieces.forEach(detach); delete on[slot]; }
  function equip(id) { const it = items.find(i => i.id === id); if (!it) return false; if (on[it.slot]?.id === id) return true; unequip(it.slot); const ps = pieces(id); ps.forEach(attach); ctx.actor.updateMatrixWorld(true); ps.forEach(p => p.update?.(0, true)); on[it.slot] = { id, pieces: ps }; return true; }

  // a standalone copy, standing still in bind pose and centred on the origin, for the shop's shelves
  // a suit on the shelf is seen from a few metres: the body's middle detail (about a sixth of the triangles) stands in for the full one
  const lite = {}, shelfGeo = part => lite[part] ||= (() => { const src = B.mesh[part].geometry, g = new THREE.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(new THREE.BufferAttribute(B.mid[part], 1)); return g; })();
  const still = it => {
    const g = new THREE.Group(), flat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
    for (const p of pieces(it.id)) {
      if (p.skin) { g.add(flat(shelfGeo('suit'), p.skin.body), flat(shelfGeo('mask'), p.skin.mask || own.mask), flat(shelfGeo('boots'), p.skin.boots)); continue; }
      if (p.still) { const s = p.still(); if (p.cape) s.position.set(0, 1.03, -.16); g.add(s); continue; }
      if (p.obj.isSkinnedMesh) { g.add(flat(p.obj.geometry, p.obj.material)); continue; }
      const c = p.obj.clone(); p.place?.(c); g.add(c);
    }
    // cuffs stand side by side on the shelf, not an arm span apart
    if (it.slot === 'wrist') [...g.children].forEach((o, i) => { o.position.set(0, 0, 0); o.quaternion.identity(); o.position.x = i ? .075 : -.075; });
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(V3()); g.children.forEach(o => o.position.sub(c)); const out = new THREE.Group(); out.add(g); out.userData.size = box.getSize(V3()).toArray(); return out;
  };
  for (const it of items) { const src = it; it.model = () => still(src); }

  return {
    items, equip, unequip,
    equipped: slot => on[slot]?.id || null,
    step() {},
    draw(dt) {
      let any = false; for (const s in on) for (const p of on[s].pieces) if (p.update) any = true; if (!any) return;
      ctx.actor.updateMatrixWorld(true); for (const s in on) for (const p of on[s].pieces) p.update?.(min(dt, .05));
    },
    key() { return false; },
    reset() {}
  };
}
