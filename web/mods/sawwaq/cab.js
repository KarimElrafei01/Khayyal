// The driver's place: dashboard with its velvet cover, wheel, clocks, pillars, visors, mirrors and the beads that swing. Van coordinates (+z nose, +x driver).
import * as THREE from 'three';
import { RoundedBoxGeometry } from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
const { PI, sin, cos, min, max } = Math;
export const EYE = [.4, 1.64, .66], WHEEL = [.4, 1.12, 1.19];

const noise = (size, base, spread, n = 2600, streak = 0) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, size, size); for (let i = 0; i < n; i++) { const v = base + (r() - .5) * spread | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * size, r() * size, 1 + r() * 2 + streak * r() * 14, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; };

function gauges() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#15120f'; g.fillRect(0, 0, 512, 256);
  const dial = (x, y, R, max0, step, label) => { g.fillStyle = '#e9e1cb'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = '#8d8777'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#1b1915'; g.strokeStyle = '#1b1915'; g.font = `bold ${R * .15 | 0}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= max0 / step; i++) { const a = PI * .75 + PI * 1.5 * i * step / max0; g.lineWidth = 3; g.beginPath(); g.moveTo(x + cos(a) * R * .82, y + sin(a) * R * .82); g.lineTo(x + cos(a) * R * .93, y + sin(a) * R * .93); g.stroke(); g.fillText(String(i * step), x + cos(a) * R * .64, y + sin(a) * R * .64); }
    g.fillText(label, x, y + R * .45); };
  dial(170, 134, 112, 120, 20, 'km/h'); dial(385, 140, 74, 8, 2, 'x1000');
  g.fillStyle = '#3ddc84'; g.fillRect(304, 30, 16, 10); g.fillStyle = '#ff8a2a'; g.fillRect(330, 30, 16, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeCab(parent) {
  const g = new THREE.Group(); g.name = 'shift-cab'; g.visible = false; parent.add(g);
  const grain = noise(256, 160, 90), M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .72, bumpMap: grain, bumpScale: .6, roughnessMap: null, ...o });
  const vinyl = M(0x2b2724), darker = M(0x17151400 >>> 8, { roughness: .6 }), paint = M(0xd9d8d0, { roughness: .35, bumpScale: .15 }), blue = M(0x2a5d8c, { roughness: .32, bumpScale: .15 }),
    velvet = M(0x6d0f1b, { roughness: .96, bumpMap: noise(128, 140, 200, 3000), bumpScale: 2.2 }), gold = M(0xc79a3a, { roughness: .45, metalness: .6 }), chrome = M(0xb9b9b4, { roughness: .28, metalness: .9 }), cloth = M(0x8d8577, { roughness: .95 }), seat = M(0x4a2f27, { roughness: .8 });
  const parts = new Map(), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const G = geo.index ? geo.toNonIndexed() : geo; G.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); (parts.get(mat) || parts.set(mat, []).get(mat)).push(G); };
  const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, min(r, w / 2.1, h / 2.1, d / 2.1));
  const tube = (pts, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 10);
  // dashboard: one moulded section across the cab, drawn in side view and pushed out sideways
  const sh = new THREE.Shape(); sh.moveTo(1.36, .72); sh.bezierCurveTo(1.3, .86, 1.3, 1.0, 1.38, 1.055); sh.bezierCurveTo(1.44, 1.095, 1.6, 1.1, 1.82, 1.085); sh.lineTo(1.82, .72); sh.closePath();
  add(new THREE.ExtrudeGeometry(sh, { depth: 1.66, bevelEnabled: true, bevelThickness: .02, bevelSize: .015, bevelSegments: 3, curveSegments: 20 }), vinyl, .83, 0, 0, 0, -PI / 2);
  add(box(1.62, .012, .34, .005), velvet, 0, 1.108, 1.62);                                                       // the velvet runner on the dash
  add(tube([[-.82, 1.108, 1.45], [0, 1.108, 1.45], [.82, 1.108, 1.45]], .008), gold);
  for (let i = 0; i < 60; i++) { const x = -.8 + i * 1.6 / 59; if (x > .12 && x < .7) continue; add(new THREE.CylinderGeometry(.004, .009, .05, 6), gold, x, 1.08, 1.362, -.18); add(new THREE.SphereGeometry(.0075, 6, 5), gold, x, 1.108, 1.425); }
  // clocks, radio, vents, glovebox
  add(box(.44, .16, .08, .05), darker, .4, 1.13, 1.43, -.28);
  const dialM = new THREE.MeshStandardMaterial({ map: gauges(), roughness: .25, emissive: 0xffffff, emissiveIntensity: .16 }); dialM.emissiveMap = dialM.map;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.34, .17), dialM); face.position.set(.4, 1.14, 1.384); face.rotation.set(-.28, PI, 0, 'YXZ'); g.add(face);
  const needle = new THREE.Group(), stick = new THREE.Mesh(new THREE.BoxGeometry(.004, .062, .002).translate(0, .024, 0), new THREE.MeshBasicMaterial({ color: 0xd8321e })); needle.add(stick); needle.position.set(-.0565, -.0026, .004); face.add(needle);
  add(box(.26, .1, .04), darker, -.04, .93, 1.325); add(box(.16, .022, .01, .003), chrome, -.04, .955, 1.302); for (const x of [-.13, .05]) add(new THREE.CylinderGeometry(.016, .016, .03, 14), chrome, x, .915, 1.3, PI / 2);
  for (const x of [-.7, -.26, .2, .72]) for (let i = 0; i < 4; i++) add(box(.13, .006, .014, .002), darker, x, .985 + i * .016, 1.315);
  add(box(.44, .16, .02, .01), darker, -.55, .86, 1.305); add(box(.07, .018, .02, .004), chrome, -.55, .915, 1.29);
  const paper = (w, h, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .6, ...o }); };
  const write = (x, text, px, color, cx, cy) => { x.fillStyle = color; x.font = `bold ${px}px "Geeza Pro", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cx, cy); };
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.receiveShadow = true; g.add(m); return m; };
  // tissues: a printed card box with flowers, a slot and one tissue standing out of it
  const card = paper(256, 128, (x, w, h) => { x.fillStyle = '#e8e1cf'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f6f8b'; x.fillRect(0, h * .62, w, h * .38); for (let i = 0; i < 16; i++) { const cx = (i * 71) % w, cy = 14 + (i * 37) % 60; x.fillStyle = ['#c4475b', '#e0a13c', '#5c8a4a'][i % 3]; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx + cos(k * 1.26) * 7, cy + sin(k * 1.26) * 7, 5, 0, 7); x.fill(); } } write(x, 'مناديل الورد', 30, '#fff', w / 2, h * .8); });
  put(box(.22, .08, .12, .008), card, -.46, 1.155, 1.6, 0, .2); put(new THREE.PlaneGeometry(.09, .02).rotateX(-PI / 2), M(0x222222), -.46, 1.1956, 1.6, 0, .2);
  { const t = new THREE.PlaneGeometry(.085, .075, 6, 5), a = t.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / .085, v = a.getY(i) / .075 + .5; a.setXYZ(i, a.getX(i) * (1 - v * .35) + sin(v * 4) * .006, a.getY(i) + .0375, sin(u * 9) * .014 * v + v * .01); } t.computeVertexNormals(); put(t, M(0xf6f4ee, { roughness: .95, side: THREE.DoubleSide, bumpMap: null }), -.46, 1.19, 1.6, 0, .2); }
  // stickers on the dash and in the screen's corner
  const sticker = (w, h, bg, fg, text, px) => paper(w, h, x => { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, h * .3); x.fill(); x.strokeStyle = fg; x.lineWidth = 4; x.stroke(); write(x, text, px, fg, w / 2, h / 2 + 3); }, { transparent: true, roughness: .35 });
  const flat = (w, h, mat, x, y, z) => put(new THREE.PlaneGeometry(w, h), mat, x, y, z, 0, PI);
  flat(.2, .065, sticker(256, 84, '#14532d', '#f3e3a0', 'ما شاء الله', 42), -.2, 1.025, 1.296);
  flat(.13, .045, sticker(192, 66, '#f2efe4', '#1d3f7a', 'بسم الله', 34), .02, .865, 1.294);
  flat(.16, .05, sticker(256, 80, '#8a1c24', '#ffe9b0', 'الحلم يا رب', 36), -.58, 1.83, 1.325);
  flat(.11, .045, sticker(192, 70, '#e7b93a', '#27210f', 'ممنوع التدخين', 26), -.72, 1.0, 1.296);
  // the money tray: folded notes and a few coins
  put(box(.24, .028, .13, .012), darker, -.05, 1.12, 1.49);
  for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(.13, .0035, .055), paper(128, 56, (x, w, h) => { x.fillStyle = ['#c9b79a', '#9fb6a0', '#c9a0a0', '#a8b4c8', '#c9b79a'][i]; x.fillRect(0, 0, w, h); x.strokeStyle = '#4d4433'; x.strokeRect(5, 5, w - 10, h - 10); write(x, ['١٠', '٢٠', '٥٠', '٥', '١٠'][i], 30, '#3a3326', 30, h / 2); write(x, 'جنيه', 18, '#3a3326', 92, h / 2); }), -.07, 1.136 + i * .0037, 1.49 + (i % 2) * .006, 0, (i - 2) * .11);
  for (let i = 0; i < 14; i++) add(new THREE.CylinderGeometry(.012, .012, .0035, 14), i % 3 ? chrome : gold, .03 + ((i * 7) % 5) * .011, 1.136 + (i % 4) * .0036, 1.455 + ((i * 3) % 6) * .013, ((i % 3) - 1) * .08);
  // a glass of tea in its holder
  add(new THREE.TorusGeometry(.034, .005, 8, 24), chrome, -.16, 1.04, 1.28, PI / 2); add(tube([[-.16, 1.04, 1.314], [-.16, 1.0, 1.33]], .006), chrome); add(new THREE.CylinderGeometry(.031, .027, .006, 18), chrome, -.16, .965, 1.28);
  put(new THREE.CylinderGeometry(.027, .023, .062, 18), M(0x8a3206, { roughness: .12, bumpMap: null }), -.16, 1.0, 1.28);
  put(new THREE.CylinderGeometry(.031, .025, .1, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .2, roughness: .03, metalness: .4, depthWrite: false, side: THREE.DoubleSide }), -.16, 1.018, 1.28);
  // windscreen frame, pillars, roof lining, visors
  for (const s of [-1, 1]) { add(tube([[s * .84, 1.06, 1.8], [s * .82, 1.5, 1.6], [s * .79, 1.9, 1.34]], .04), darker); add(tube([[s * .86, 1.0, .12], [s * .83, 1.92, .12]], .045), darker);
    add(box(.07, .1, 1.7, .03), vinyl, s * .855, 1.075, .96); add(box(.05, .62, 1.6, .02), M(0x35302c), s * .875, .72, .95); add(box(.06, .05, .28, .02), darker, s * .84, .94, .82); add(tube([[s * .83, .86, 1.16], [s * .8, .86, 1.06]], .012), chrome);
    add(tube([[s * .79, 1.9, 1.34], [s * .82, 1.93, .7], [s * .83, 1.92, .1]], .035), darker);
    add(box(.46, .02, .1, .01), cloth, s * .42, 1.892, 1.27, .18); }
  add(tube([[-.79, 1.9, 1.34], [0, 1.925, 1.37], [.79, 1.9, 1.34]], .045), darker); add(box(1.6, .03, 1.3, .012), cloth, 0, 1.95, .68);
  add(tube([[-.84, 1.07, 1.81], [0, 1.075, 1.86], [.84, 1.07, 1.81]], .026), darker);
  for (const s of [-1, 1]) { add(tube([[s * .5, 1.085, 1.83], [s * .12, 1.1, 1.855]], .006), darker); add(tube([[s * .48, 1.09, 1.82], [s * .12, 1.16, 1.82]], .004), chrome); }
  add(tube([[-.83, 1.895, 1.33], [0, 1.9, 1.345], [.83, 1.895, 1.33]], .014), gold);                                // the braid along the top of the screen
  for (let i = 0; i < 34; i++) { const x = -.77 + i * 1.54 / 33; add(new THREE.SphereGeometry(.014, 7, 6), i % 2 ? velvet : gold, x, 1.868 - (i % 2) * .008, 1.335); }
  // the nose in front of the screen
  const nose = new THREE.Shape(); nose.moveTo(1.82, .78); nose.lineTo(1.82, 1.035); nose.bezierCurveTo(2.05, 1.0, 2.25, .94, 2.33, .84); nose.lineTo(2.33, .78); nose.closePath();
  add(new THREE.ExtrudeGeometry(nose, { depth: 1.6, bevelEnabled: true, bevelThickness: .05, bevelSize: .03, bevelSegments: 4, curveSegments: 16 }), paint, .8, 0, 0, 0, -PI / 2);
  add(box(.1, .006, .42, .002), blue, -.45, 1.002, 2.05, .2); add(box(.1, .006, .42, .002), blue, .45, 1.002, 2.05, .2);
  // wing mirrors
  const wings = [];
  for (const s of [-1, 1]) { add(tube([[s * .88, 1.08, 1.66], [s * 1.0, 1.16, 1.66], [s * 1.02, 1.3, 1.64]], .014), darker); add(box(.15, .27, .06, .04), darker, s * 1.04, 1.34, 1.63, 0, s * .2); { const m = new THREE.Mesh(new THREE.PlaneGeometry(.115, .225), chrome); m.position.set(s * 1.034, 1.34, 1.593); m.rotation.y = PI + s * .2; g.add(m); wings.push([s, m]); } }
  // floor, gear stick, the seat beside him and behind
  add(box(1.72, .04, 1.8, .01), darker, 0, .46, .95); add(tube([[0, .48, 1.05], [0, .78, .95]], .016), chrome); add(new THREE.SphereGeometry(.038, 14, 10), gold, 0, .8, .945); add(new THREE.ConeGeometry(.07, .14, 14), seat, 0, .54, 1.03);
  add(box(.62, .16, .5, .07), seat, -.45, .8, .48); add(box(.6, .66, .16, .07), seat, -.45, 1.17, .2, -.12); add(box(.3, .14, .1, .05), seat, -.45, 1.57, .14, -.1);
  for (const x of [-.6, -.45, -.3]) add(box(.012, .55, .02, .006), gold, x, 1.18, .29, -.12);
  for (const [mat, list] of parts) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; g.add(m); }
  // the wheel: rim, three spokes, a cover stitched in two colours
  const wheel = new THREE.Group(), tilt = new THREE.Group(); tilt.position.set(...WHEEL); tilt.rotation.x = .62; tilt.add(wheel); g.add(tilt);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.205, .02, 14, 56), darker), cover = new THREE.Mesh(new THREE.TorusGeometry(.205, .0235, 14, 20, 1.5), velvet); cover.rotation.z = PI / 2 - .75; wheel.add(rim, cover);
  for (const a of [PI, 0, -PI / 2]) { const s = new THREE.Mesh(box(.2, .032, .02, .01), darker); s.position.set(cos(a) * .1, sin(a) * .1, .01); s.rotation.z = a; wheel.add(s); }
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(.058, .065, .045, 24).rotateX(PI / 2), vinyl)); const cap = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .05, 20).rotateX(PI / 2), chrome); wheel.add(cap);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.028, .036, .3, 12).rotateX(PI / 2), darker); col.position.z = .17; tilt.add(col);
  // mirror and the beads under it
  const mirror = new THREE.Group(); mirror.position.set(.02, 1.82, 1.37); mirror.rotation.y = .22; mirror.add(new THREE.Mesh(box(.27, .08, .035, .025), darker)); const shine = new THREE.Mesh(new THREE.PlaneGeometry(.24, .058), M(0x6f7f88, { roughness: .06, metalness: .95, bumpMap: null })); shine.position.z = -.019; shine.rotation.y = PI; mirror.add(shine); g.add(mirror);
  const beads = new THREE.Group(), links = []; beads.position.set(.02, 1.775, 1.36); g.add(beads);
  { const amber = M(0x2b8a5e, { roughness: .22, metalness: .15, bumpMap: null }), thread = M(0x1a1a18), ball = (x, y, r = .0044) => new THREE.SphereGeometry(r, 8, 6).translate(x, y, 0).toNonIndexed();
    let at = beads; for (let k = 0; k < 3; k++) { const link = new THREE.Group(); link.position.y = k ? -.032 : 0; at.add(link); at = link; links.push(link);
      link.add(new THREE.Mesh(new THREE.CylinderGeometry(.0007, .0007, .033, 4).translate(0, -.016, 0), thread)); if (k < 2) link.add(new THREE.Mesh(mergeGeometries([ball(0, -.01), ball(0, -.022)]), amber)); }
    const loop = []; for (let i = 0; i < 22; i++) { const t = i / 22 * PI * 2; loop.push(ball(sin(t) * .016 * (1 - .25 * cos(t)), -.062 + cos(t) * .032)); }
    loop.push(ball(0, -.098, .0062), new THREE.CylinderGeometry(.0018, .007, .028, 8).translate(0, -.117, 0).toNonIndexed()); at.add(new THREE.Mesh(mergeGeometries(loop), amber)); }
  const swing = links.map(() => ({ x: 0, vx: 0, z: 0, vz: 0 }));
  // where the hands hold the rim, ten to two, and turning with it (as far as arms go)
  const grip = steer => [PI / 6, PI * 5 / 6].map(a0 => { const t = a0 - max(-1.1, min(1.1, steer * 2.3)), x = cos(t) * .205, y = sin(t) * .205; return [WHEEL[0] + x, WHEEL[1] + y * cos(.62), WHEEL[2] + y * sin(.62)]; });
  // ---- mirrors: a small picture of what is behind, one mirror at a time, a few times a second
  const glasses = [], see = (mesh, at, yaw, fov) => { const P = mesh.geometry.parameters, rt = new THREE.WebGLRenderTarget(P.width > P.height ? 192 : 96, P.width > P.height ? 56 : 180); rt.texture.colorSpace = THREE.SRGBColorSpace; rt.isXRRenderTarget = true; rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
    mesh.material = new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false, color: 0xd2dbe0 }); const c = new THREE.PerspectiveCamera(fov, P.width / P.height, .6, 70); glasses.push({ rt, c, at, yaw }); };
  see(shine, [0, 1.8, -2.45], PI, 16); for (const [s, m] of wings) see(m, [s * 1.12, 1.36, 1.5], PI - s * .2, 38);
  let tick = 0, turn = 0;
  const mirrors = (R, scene, van) => { if (!g.visible || ++tick % 10) return; const m = glasses[[0, 1, 0, 2][turn++ % 4]]; m.c.position.set(...m.at).applyMatrix4(van.matrixWorld); m.c.quaternion.setFromRotationMatrix(van.matrixWorld); m.c.rotateY(m.yaw + PI); m.c.updateMatrixWorld();
    const was = R.getRenderTarget(), auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; g.visible = false; R.setRenderTarget(m.rt); R.render(scene, m.c); R.setRenderTarget(was); g.visible = true; R.shadowMap.autoUpdate = auto; };
  return { group: g, wheel, grip, mirrors,
    update(p, dt) { wheel.rotation.z = -p.steer * 2.3; needle.rotation.z = PI * .75 - min(1, Math.abs(p.vf) * 3.6 / 120) * PI * 1.5;
      const h = min(dt, .03); swing.forEach((s, i) => { const up = i ? swing[i - 1] : null, gain = .5 + i * .25, w = 90 - i * 18; s.vz += (-w * (s.z - (up ? up.z * .2 : 0)) - 1.1 * s.vz + p.ax * gain * 2.2) * h; s.z += s.vz * h; s.vx += (-w * (s.x - (up ? up.x * .2 : 0)) - 1.1 * s.vx - p.al * gain * 2.2 + sin(performance.now() * .021 + i) * Math.abs(p.vf) * .012) * h; s.x += s.vx * h; links[i].rotation.set(max(-.5, min(.5, s.z)), 0, max(-.5, min(.5, s.x))); }); } };
}
