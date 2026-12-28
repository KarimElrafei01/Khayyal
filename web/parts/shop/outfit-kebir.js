// "Kebir El-Hetta", the big man of the neighbourhood: a sharp tailored suit in two colourways.
// All black (slim jacket and trousers, black turtleneck) or a light grey herringbone blazer over a white
// turtleneck with dark trousers. He keeps his own head. Every layer is cut from his own body surface, so
// it carries his bone weights and moves with him.
import * as THREE from 'three';
import { shell, skinSheet, cl, lerp } from './outfit-body.js';
import { skin } from './outfit-skins.js';

const { PI, sin, cos, min, max, abs, hypot } = Math;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// the arm: distance to it and how far along it (0 shoulder, .28 elbow, .54 wrist)
const arm = (x, y, z) => { const q = abs(x), seg = (a, b) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = cl(((q - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2)); return [hypot(q - a[0] - u[0] * t, y - a[1] - u[1] * t, z - a[2] - u[2] * t), t]; };
  const A = seg([.2, 1.492, .022], [.403, 1.296, .023]), F = seg([.403, 1.296, .023], [.546, 1.158, .228]); return F[0] < A[0] ? [F[0], .28 + F[1] * .262, F[1]] : [A[0], A[1] * .28, 0]; };

// the front of the jacket: a V down to the top button, and a cut-away below the bottom one that shows the belt
const BUTTON = 1.17, TOP = 1.535;
const vee = y => y > BUTTON ? (y - BUTTON) / (TOP - BUTTON) * .09 : y < 1.14 ? (y > 1.055 ? min(.034, (1.14 - y) * .45) : lerp(.001, .034, cl((y - 1.02) / .035))) : .0015;
const lapelW = y => .012 + .05 * cl((y - BUTTON) / .2) - .03 * max(0, 1 - abs(y - 1.452) / .02);
const jacketField = (x, y, z) => { const [d, along, tf] = arm(x, y, z);
  if (abs(x) > .185 && y > .9 && d < .14) return max(along - .522, tf > .99 ? .01 : -.01);
  return max(.885 - y, z > .02 ? vee(y) - abs(x) : -1, y > 1.5 ? .083 - hypot(x, z - .018) : -1, y - 1.62, abs(x) - .26); };
const lapelField = (x, y, z) => max(BUTTON - y, y - TOP, vee(y) - abs(x), abs(x) - vee(y) - lapelW(y), .02 - z);

// GLSL: woven cloth of each kind, leaving col/ro/H set
const WEAVE = {
  black: `col = srgb(30., 30., 37.) * (.8 + .4 * mott); float tw = sin((L.x + p.y) * 2400.); col *= mix(1., .82 + .36 * step(0., tw), fine); ro = .7 + .12 * n3(p * 240.); H += tw * .00012 * fine + n3(p * 600.) * .0001 * fine;`,
  grey: `float zig = abs(fract(L.x / .011) - .5) * .011, hb = sin((p.y + zig) * 1900.), fleck = n3(p * 900.), slub = n3(p * vec3(500., 90., 500.));
    col = srgb(174., 173., 169.) * (.88 + .2 * mott) * mix(1., .84 + .3 * step(0., hb), fine) * (1. - .3 * step(.72, fleck) * fine) + .05 * step(.8, slub) * fine; ro = .9; H += (hb * .00022 + fleck * .0002) * fine;`,
  dark: `col = srgb(31., 33., 39.) * (.85 + .3 * mott); float tw = sin((L.x + p.y * .7) * 2400.); col *= mix(1., .82 + .36 * step(0., tw), fine); ro = .76; H += tw * .00012 * fine;`,
};
// the pressed crease down the front and back of each trouser leg, and the soft break over the shoe
const CREASE = `float cx = p.y > .563 ? mix(.155, .108, clamp((p.y - .563) / .42, 0., 1.)) : mix(.205, .155, clamp((p.y - .078) / .485, 0., 1.)), cd = abs(q - cx), cr = sm(.007, .0, cd) * sm(.99, .9, p.y);
  H += cr * .0032; col *= 1. + .55 * cr - .25 * sm(.016, .008, cd) * (1. - cr);
  H += sm(.085, .02, abs(p.y - .15)) * sin(p.y * 190. + L.x * 30.) * .0022 + sm(.09, .02, abs(p.y - .565)) * step(p.z, .02) * sin(p.y * 210. + L.x * 45.) * .002;`;

export function kebir({ B, hero, fin }) {
  const piece = m => ({ obj: m, parent: hero.root }), tex = {};
  const mat = (key, make) => tex[key] ||= make();

  // the vertex of his body a small fitting sits on, so buttons and the buckle move exactly like the cloth under them
  const at = B.mesh.suit.geometry.attributes, P = at.position, N = at.normal, SI = at.skinIndex, SW = at.skinWeight;
  const nearest = (x, y, z) => { let best = 0, bd = 1e9; for (let i = 0; i < P.count; i++) { const d = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  const fit = (geo, material, near, off, shape) => {
    const i = nearest(...near), n = new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i)).normalize(), c = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)).addScaledVector(n, .006);
    c.set(...shape(c.x, c.y, c.z)).addScaledVector(n, off);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(c.x, c.y, c.z);
    const count = geo.attributes.position.count, si = [], sw = []; for (let v = 0; v < count; v++) for (let k = 0; k < 4; k++) { si.push(SI.getComponent(i, k)); sw.push(SW.getComponent(i, k)); }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const m = new THREE.SkinnedMesh(geo, material); m.bind(B.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; return piece(m);
  };
  const button = (near, r, material, off, shape) => fit(new THREE.CylinderGeometry(r, r * .86, .0045, 20).rotateX(PI / 2), material, near, off, shape);

  // a table of [x, value] pairs, read smoothly
  const curve = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return lerp(t[i - 1][1], t[i][1], sm(0, 1, (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]))); return t[t.length - 1][1]; };
  // the torso's own half width, front and back depth at each height (arms left out), then the jacket's fall over it
  const Y0 = .86, DY = .025, NB = 29, body = [0, 1, 2].map(() => new Array(NB).fill(.05));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i) - .018, k = Math.round((y - Y0) / DY); if (k < 0 || k >= NB || abs(x) > .24 || (y > .9 && arm(x, y, z + .018)[0] < .085)) continue; [abs(x), z, -z].forEach((v, c) => { if (v > body[c][k]) body[c][k] = v; }); }
  const cut = body.map(a => { let m = a.map((v, k) => max(v, a[k - 1] ?? v, a[k + 1] ?? v)); for (let n = 0; n < 3; n++) m = m.map((v, k) => (v * 2 + (m[k - 1] ?? v) + (m[k + 1] ?? v)) / 4); return m.map((v, k) => max(v, a[k])); });
  const at1 = (a, y) => { const f = cl((y - Y0) / DY, 0, NB - 1.001), k = Math.floor(f); return lerp(a[k], a[k + 1], f - k); };
  const torso = ease => (x, y, z) => {
    const dz = z - .018, r = hypot(x, dz) || 1e-6, sx = x / r, cz = dz / r, a = at1(cut[0], y) + ease, d = at1(cut[cz > 0 ? 1 : 2], y) + ease;
    const env = (abs(sx / a) ** 2.3 + abs(cz / d) ** 2.3) ** (-1 / 2.3), w = sm(1.5, 1.4, y) * (y > 1.0 ? sm(.075, .12, arm(x, y, z)[0]) : 1), k = (r + (max(env, r) - r) * w) / r;
    return [x * k, y, .018 + dz * k];
  };
  // round a limb: at least this radius about the bone line
  const tube = (p, a, b, R) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = cl(((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] + (p[2] - a[2]) * u[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2)), c = [a[0] + u[0] * t, a[1] + u[1] * t, a[2] + u[2] * t], v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return { c, v, r: hypot(...v) || 1e-6 }; };
  const SLEEVE = [[0, .0], [.07, .062], [.14, .074], [.28, .063], [.4, .056], [.488, .046], [.496, .044], [.53, .043]];
  const coatShape = ease => (x, y, z) => {
    const [d, along] = arm(x, y, z);
    if (!(abs(x) > .185 && y > .9 && d < .14)) return torso(ease)(x, y, z);
    const s = x < 0 ? -1 : 1, q = [abs(x), y, z], seg = along < .281 ? [[.2, 1.492, .022], [.403, 1.296, .023]] : [[.403, 1.296, .023], [.546, 1.158, .228]], { c, v, r } = tube(q, ...seg, 0);
    const R = max(r, curve(SLEEVE, along) + ease - .012 + (along > .49 ? .003 : 0)), k = R / r;
    const out = [s * (c[0] + v[0] * k), c[1] + v[1] * k, c[2] + v[2] * k], t = sm(.1, .02, along), tor = torso(ease)(x, y, z);
    return [lerp(out[0], tor[0], t), lerp(out[1], tor[1], t), lerp(out[2], tor[2], t)];
  };
  // straight loose legs: barely tapering from the thigh to a hem that sits on the shoe
  const LEG = [[.07, .072], [.16, .068], [.3, .07], [.45, .073], [.563, .077], [.7, .089], [.82, .1], [.9, .104]];
  const legShape = (x, y, z) => {
    const s = x < 0 ? -1 : 1, q = [abs(x), y, z], seg = y > .563 ? [[.105, 1.0, 0], [.155, .563, .032]] : [[.155, .563, .032], [.209, .078, .014]], { c, v, r } = tube(q, ...seg);
    const front = v[2] / r, R = max(r, curve(LEG, y) + .0045 * abs(front) ** 14 + .004 * sm(.13, .07, y) * sm(0, 1, front)), k = 1 + (R / r - 1) * sm(.99, .86, y);
    return [s * max(.004, c[0] + v[0] * k), c[1] + v[1] * k, c[2] + v[2] * k];
  };
  const tailor = (m, f) => { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...f(a.getX(i), a.getY(i), a.getZ(i))); m.geometry.computeVertexNormals(); return m; };

  const ring = () => {
    const g = new THREE.Group(), a = B.rest('finger4-1.L'), b = B.rest('finger4-2.L'), dir = b.clone().sub(a).normalize();
    g.position.copy(a).lerp(b, .5); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(.0112, .0028, 10, 28), fin.gold)); const top = new THREE.Mesh(new THREE.SphereGeometry(.0052, 16, 10), fin.lapis), up = new THREE.Vector3(1, .6, 0).applyQuaternion(g.quaternion.clone().invert()); up.z = 0; top.position.copy(up.setLength(.0128)); g.add(top);
    return { obj: g, bone: 'finger4-1.L' };
  };

  const suit = kind => () => {
    const grey = kind === 'grey', coat = grey ? 'grey' : 'black', legs = grey ? 'dark' : 'black';
    const knit = grey ? 'col = srgb(236., 233., 225.)' : 'col = srgb(13., 13., 15.)';
    const trousers = `${WEAVE[legs]} me = 0.; ${CREASE}`;
    // his body: fine-knit turtleneck, bare hands, and the trousers underneath
    const body = mat(kind + 'body', () => skin('kb-body-' + kind, `
      if (R > 1.5 && R < 2.5) { col = srgb(166., 112., 78.) * (.86 + .26 * mott); col = mix(col, col * vec3(1.04, .93, .9), sm(.5, .9, n3(p * 60.))); ro = .52 + .14 * n3(p * 300.); H += n3(p * 430.) * .00012 * fine; }
      else if (R > 2.5 || (R < .5 && p.y < 1.068)) { ${trousers} }
      else if (p.y > 1.598) { col = srgb(9., 10., 13.); ro = .34; me = .35; }
      else { float rib = sin(L.x * 1300.); ${knit} * (.86 + .22 * mott) * mix(1., .86 + .28 * step(0., rib), fine); ro = .88; H += rib * .00028 * fine; }`, { sheen: .2, sheenColor: grey ? 0x808080 : 0x20242c }));
    const shoes = mat('shoes', () => skin('kb-shoes', `
      col = srgb(9., 8., 8.) * (.8 + .4 * mott); ro = .13 + .1 * n3(p * 220.); me = .15; H += n3(p * 420.) * .00008 * fine;
      if (p.y > .098) { col = srgb(12., 12., 14.); ro = .9; me = 0.; H += sin(L.x * 1500.) * .0002 * fine; }
      else {
        float toe = sm(.0022, .0008, abs(p.z - .125 - 1.8 * (q - .215) * (q - .215))) * step(.035, p.y); H -= toe * .0016; col += .02 * toe * step(.5, fract(p.x * 220.));
        float welt = sm(.003, .0015, abs(p.y - .026)); H += welt * .0014; float so = sm(.024, .021, p.y); col = mix(col, vec3(.006), so); ro = mix(ro, .7, so); me *= 1. - so;
      }`));
    const jacket = mat(kind + 'jacket', () => skin('kb-jacket-' + kind, `
      ${WEAVE[coat]} me = 0.;
      float back = step(p.z, .02);
      if (R < .5) {
        // side seams, the back seam and darts
        float seam = min(abs(q - .128 - .03 * sm(1.2, 1.45, p.y)), back > .5 ? abs(p.x) : 9.); seam = min(seam, abs(q - .068 - .02 * sm(1.1, 1.3, p.y)) + step(1.3, p.y) + step(p.y, 1.0) + (1. - back));
        H -= sm(.004, .0005, seam) * .0015; col *= 1. - .22 * sm(.0016, .0006, seam);
        // flap pockets on the hips and the welt pocket on the breast
        vec2 k = vec2(q - .108, p.y - 1.032 + .1 * (q - .108)); float fl = max(abs(k.x) - .037, abs(k.y) - .012), flap = sm(.0012, -.0012, fl) * (1. - back);
        H += flap * .0028; col *= 1. - .5 * sm(.0026, .0008, abs(fl - .0014)) * (1. - back);
        vec2 w = vec2(p.x - .095, p.y - 1.375 - .12 * (p.x - .095)); float wl = max(abs(w.x) - .032, abs(w.y) - .006), welt = sm(.001, -.001, wl) * (1. - back);
        H += welt * .0018; col *= 1. - .5 * sm(.0022, .0006, abs(wl - .001)) * (1. - back);
        float edge = sm(.006, .001, abs(q - (p.y > ${BUTTON} ? (p.y - ${BUTTON}) / ${(TOP - BUTTON).toFixed(3)} * .09 : p.y < 1.14 ? (p.y > 1.055 ? min(.034, (1.14 - p.y) * .45) : mix(.001, .034, clamp((p.y - 1.02) / .035, 0., 1.))) : .0015))) * (1. - back); H += edge * .0012; col *= 1. - .25 * edge;
        H += sm(.07, .0, abs(p.y - 1.12)) * sm(.02, .07, q) * sin(p.y * 260. - q * 190.) * .0009;
      } else {
        H += sm(.075, .015, abs(along - .285)) * sin(along * 260. + L.x * 70.) * .0019 + sm(.05, .01, abs(along - .47)) * sin(along * 330. - L.x * 40.) * .0009;
        float cuff = sm(.0022, .0008, abs(along - .492)); H -= cuff * .0016; col *= 1. - .3 * cuff; H -= sm(.004, .0005, abs(L.x - .02)) * .0014;
      }
      H -= sm(.004, .001, abs(p.y - .895)) * .0012;`, { sheen: grey ? .25 : .6, sheenColor: grey ? 0x9a9a96 : 0x39415a, side: THREE.DoubleSide }));
    // lapels: black ones are satin, so they read against the matt cloth
    const lapel = mat(kind + 'lapel', () => skin('kb-lapel-' + kind, `
      ${grey ? WEAVE.grey + ' col *= 1.07;' : 'col = srgb(50., 50., 60.) * (.85 + .3 * mott); ro = .17 + .08 * n3(p * 200.); H += sin((L.x - p.y) * 3200.) * .00005 * fine;'} me = 0.;
      float a = q - (p.y - ${BUTTON}) / ${(TOP - BUTTON).toFixed(3)} * .09, wd = .012 + .05 * clamp((p.y - ${BUTTON}) / .2, 0., 1.) - .03 * max(0., 1. - abs(p.y - 1.452) / .02);
      float e = min(a, wd - a); H += sm(.0, .006, e) * .0016; col *= mix(.55, 1., sm(.0005, .0035, e)); float st = sm(.0012, .0005, abs(e - .006)) * step(.4, fract(p.y * 190.)); col = mix(col, col * ${grey ? '.6' : '2.6'}, st);`, { side: THREE.DoubleSide }));
    const cloth = mat(legs + 'trousers', () => skin('kb-trousers-' + legs, trousers, { sheen: .3, sheenColor: 0x262b3a, side: THREE.DoubleSide }));
    const roll = mat(kind + 'roll', () => skin('kb-roll-' + kind, `float rib = sin(atan(p.x, p.z - .03) * 150.); ${knit} * (.86 + .22 * mott) * mix(1., .84 + .32 * step(0., rib), fine); ro = .88; me = 0.; H += rib * .0007 * fine + sin(p.y * 260.) * .0016 * sm(1.56, 1.59, p.y);`, { side: THREE.DoubleSide }));
    const leather = mat('belt', () => skin('kb-belt', `col = srgb(12., 10., 10.) * (.8 + .4 * mott); ro = .32 + .2 * n3(p * 260.); me = 0.; H += n3(p * 300.) * .0003 * fine; float e = sm(.0016, .0006, abs(abs(p.y - 1.055) - .016)) * step(.45, fract(L.x * 190.)); col += e * .02;`, { side: THREE.DoubleSide }));
    const horn = mat(kind + 'button', () => new THREE.MeshPhysicalMaterial({ color: grey ? 0x3a2a1c : 0x0c0c0e, roughness: .18, clearcoat: 1 }));

    const trouserOff = .006;
    const leg = (x, y) => max(y - 1.045, .07 - y, abs(x) - .3, abs(x) > .24 && y > .7 ? 1 : -1);
    return [
      { skin: { body, boots: shoes } },
      piece(tailor(shell(B, 'suit', leg, trouserOff, cloth), legShape)), piece(tailor(shell(B, 'boots', leg, trouserOff, cloth), legShape)),
      piece(shell(B, 'suit', (x, y) => max(1.03 - y, y - 1.08, abs(x) - .2), .0105, leather)),
      piece(tailor(shell(B, 'suit', jacketField, .012, jacket), coatShape(.012))),
      piece(tailor(shell(B, 'mask', jacketField, .0125, jacket), coatShape(.012))),
      piece(tailor(shell(B, 'suit', lapelField, .0165, lapel), torso(.0185))),
      // the rolled neck of the turtleneck, then the jacket collar behind it
      piece(shell(B, 'mask', (x, y, z) => y - (1.622 - .036 * sm(.02, .08, z)), .0045, roll)), piece(shell(B, 'suit', (x, y) => max(1.5 - y, y - 1.598, abs(x) - .13), .0068, roll)),
      piece(skinSheet(B, 40, 4, (u, v) => { const a = lerp(1.15, 2 * PI - 1.15, u), r = .086 + .016 * v; return [r * 1.1 * sin(a), 1.552 + .04 * v - .018 * v * v - .014 * max(0, cos(a)), .022 + r * cos(a)]; }, () => [['spine01', .6], ['neck01', .4]], jacket)),
      button([.006, BUTTON - .006, .2], .0115, horn, .009, torso(.012)), button([.006, 1.145, .2], .0115, horn, .009, torso(.012)),
      ...[1, -1].flatMap(sd => [0, 1, 2].map(n => { const t = .66 + .11 * n; return button([sd * (lerp(.403, .546, t) + .05), lerp(1.296, 1.158, t), lerp(.023, .228, t) - .02], .0042, horn, .006, coatShape(.012)); })),
      // plain square buckle, proud of the belt
      ...[[.058, .008, 0, .021], [.058, .008, 0, -.021], [.008, .05, .025, 0], [.008, .05, -.025, 0], [.005, .046, -.007, 0]].map(([w, h, x, y]) => fit(new THREE.BoxGeometry(w, h, .007).translate(x, y, 0), fin.steel, [0, 1.055, .2], .0095, (a, b, c) => [a, b, c])),
      ring(),
    ];
  };
  return { black: suit('black'), grey: suit('grey') };
}
