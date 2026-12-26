// The wedding party. Bodies are the city's own (same geometry and textures, drawn by the same instanced renderer), with the wedding's
// clips baked once per body. Clothes of their own (vests, the bride's dress and veil ...) are cut from the body's own mesh or built
// round it with its bone weights, so they move with it: one more instanced draw per garment, no mesh per person.
import * as THREE from 'three';
import { costumeAtlas, STRIPS } from './atlas.js';
import { surfaceAt } from './kit.js';
import { bake, bakeSteps, CLIPS, BEAT } from './clips.js';
const { sin, cos, atan2, hypot, min, max, abs, floor, PI } = Math, TAU = PI * 2;
const sm = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export async function makeFolk(scene, assets, pause) {
  const town = globalThis.KH_TOWN, R = await import(`../../${town}/people-render.js`), S = await import(`../../${town}/people-shader.js`);
  const group = new THREE.Group(); group.name = 'zaffa-folk'; scene.add(group);
  const flat = {}, facesAt = {}, atlas = await costumeAtlas(pause), list = [], crowds = {}, baked = {}, bodies = {};
  const baseArch = n => assets.archs.find(a => a.name === n.split('~')[0]);
  const bakeFor = n => baked[n] ||= bake(baseArch(n.split('~')[0]).e, n.endsWith('~kid'));

  // ---------- cutting and building clothes, in the body's rest space
  const boneNames = e => e.bones.map(b => b[0]);
  const Out = () => ({ p: [], n: [], uv: [], si: [], sw: [] });
  const emit = (o, p, n, u, v, si, sw, flags = 4 | 2 | 1, slot = 0) => { o.p.push(...p); o.n.push(...n); o.uv.push(u, v, 3 / 65535, (slot + 256 * flags) / 65535); o.si.push(...si); o.sw.push(...sw); };
  const geometry = o => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(o.uv, 4)); g.setAttribute('aSI', new THREE.Uint8BufferAttribute(o.si, 4)); g.setAttribute('aSW', new THREE.Float32BufferAttribute(o.sw, 4)); g.instanceCount = 0; return g; };
  const stripV = (strip, t) => (strip + .015 + .97 * min(1, max(0, t))) / STRIPS;     // t: 0 top .. 1 bottom of the garment

  // a shell just outside the body's own triangles: part(boneName) says which, between heights y0 and y1
  function shell(out, e, geo, { part, y0, y1, grow, strip, front = false, rep = 1, skin = false, vy = null, slot = 0 }) {
    const names = boneNames(e), P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.aUV, SI = geo.attributes.aSI, SW = geo.attributes.aSW, ix = geo.index.array;
    const dom = i => { let b = 0, w = -1; for (let c = 0; c < 4; c++) { const x = SW.getComponent(i, c); if (x > w) { w = x; b = SI.getComponent(i, c); } } return names[b]; };
    for (let f = 0; f < ix.length; f += 3) {
      const t = [ix[f], ix[f + 1], ix[f + 2]]; let ok = true, ym = 0, zm = 0;
      for (const i of t) { const kind = Math.round(UV.getZ(i) * 65535) % 256, y = P.getY(i); if (!(kind === 3 || kind === 4 && y > .7 || kind === 5 || kind === 7 || kind === 8 || skin && kind === 0) || !part(dom(i))) ok = false; ym += y / 3; zm += P.getZ(i) / 3; }
      if (!ok || ym < y0 || ym > y1 || front && zm < .0) continue;
      const us = t.map(i => atan2(P.getX(i), P.getZ(i)) / TAU + .5); if (max(...us) - min(...us) > .5) for (let k = 0; k < 3; k++) if (us[k] < .5) us[k] += 1;
      t.forEach((i, k) => { const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), l = hypot(nx, ny, nz) || 1, y = P.getY(i);
        emit(out, [P.getX(i) + nx / l * grow, y + ny / l * grow, P.getZ(i) + nz / l * grow], [nx / l, ny / l, nz / l], us[k] * rep, stripV(strip, vy ? (vy[1] - y) / (vy[1] - vy[0]) : (y1 - y) / (y1 - y0)), [0, 1, 2, 3].map(c => SI.getComponent(i, c)), [0, 1, 2, 3].map(c => SW.getComponent(i, c)), undefined, slot); });
    }
  }
  // a surface given by f(u, t) -> [x, y, z] with weights w(x, y, z, u, t) -> [[bone, weight] ...]
  function sheet(out, e, nu, nt, f, w, strip, rep = 1, vt = t => t, flags, slot = 0) {
    const names = boneNames(e), pts = [];
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, t = j / nt, p = f(u, t), ws = w(p[0], p[1], p[2], u, t).filter(a => a[1] > .001).slice(0, 4), sum = ws.reduce((s, a) => s + a[1], 0), si = [0, 0, 0, 0], sw = [0, 0, 0, 0]; ws.forEach((a, k) => { si[k] = names.indexOf(a[0]); sw[k] = a[1] / sum; }); pts.push({ p, u: u * rep, v: stripV(strip, vt(t)), si, sw, n: [0, 0, 0] }); }
    const id = (i, j) => j * (nu + 1) + i, tris = [];
    for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) tris.push([id(i, j), id(i, j + 1), id(i + 1, j)], [id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)]);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (const t of tris) { A.fromArray(pts[t[0]].p); B.fromArray(pts[t[1]].p).sub(A); C.fromArray(pts[t[2]].p).sub(A); B.cross(C); for (const k of t) { pts[k].n[0] += B.x; pts[k].n[1] += B.y; pts[k].n[2] += B.z; } }
    for (const q of pts) { const l = hypot(...q.n) || 1; q.n = q.n.map(v => v / l); }
    for (const t of tris) for (const k of t) { const q = pts[k]; emit(out, q.p, q.n, q.u, q.v, q.si, q.sw, flags, slot); }
  }
  const TORSO = n => /^(root|spine|pelvis|clavicle|shoulder|breast)/.test(n), ARMS = n => /^(upperarm|lowerarm)/.test(n), head = e => e.bones.find(b => b[0] === 'head')[2];
  const girth = (e, geo, y) => { const P = geo.attributes.position; let x = 0, f = 0, b = 0; for (let i = 0; i < P.count; i++) { if (abs(P.getY(i) - y) > .035 || abs(P.getX(i)) > .24) continue; x = max(x, abs(P.getX(i))); f = max(f, P.getZ(i)); b = min(b, P.getZ(i)); } return { x, f, b }; };
  const skirt = (out, e, geo, { top, bot, flare, train, strip, seg = 64, rings = 14, folds = .05, waves = 9, slot = 0, rep = 3, vt, grow = 0 }) => {
    const w0 = girth(e, geo, top), rx = min(.2, w0.x) + .012 + grow, rf = w0.f + .018 + grow, rb = w0.b - .02 - grow;
    sheet(out, e, seg, rings, (u, t) => { const a = u * TAU, s = sin(a), c = cos(a), k = Math.pow(t, .8), fold = 1 + (folds * sin(a * waves + .6) + folds * .25 * sin(a * (waves * 2 + 3) + 2)) * sm(0, .6, t), x = s * (rx + (flare + grow - rx) * k) * fold, z0 = c > 0 ? rf + (flare + grow - rf) * k : -rb + (flare + train - (-rb)) * k; return [x, top - (top - bot) * t, c * z0 * fold]; },
      (x, y, z, u, t) => { const k = sm(.1, .7, t) * .82, l = sm(-.14, .14, x), leg = t > .55 ? 'lowerleg01' : 'upperleg01'; return [['root', 1 - k], [leg + '.L', k * l], [leg + '.R', k * (1 - l)]]; }, strip, rep, vt, undefined, slot);
  };

  // the city's faces do not move: mouths (and moustaches) are thin painted pieces lying on the face
  function face(o, e, geo, cell, halfW, up, down, dy = 0) {
    const names = boneNames(e), P = geo.attributes.position, UV = geo.attributes.aUV, ix = geo.index.array, hd = head(e), pos = [];
    for (let f = 0; f < ix.length; f += 3) { const t = [ix[f], ix[f + 1], ix[f + 2]]; if (t.every(i => Math.round(UV.getZ(i) * 65535) % 256 === 0 && P.getY(i) > e.eyeY - .13 && P.getY(i) < e.eyeY && P.getZ(i) > hd[2])) for (const i of t) pos.push(P.getX(i), P.getY(i), P.getZ(i)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    let tip = e.eyeY - .045, far = -9; for (let i = 0; i < pos.length; i += 3) if (abs(pos[i]) < .012 && pos[i + 1] > e.eyeY - .068 && pos[i + 1] < e.eyeY - .022 && pos[i + 2] > far) { far = pos[i + 2]; tip = pos[i + 1]; }
    const my = tip - .034 + dy; (facesAt[e.name || names.length] ||= {})[cell] = +(e.eyeY - my).toFixed(3);
    const zAt = (x, y) => surfaceAt(g, x, y, 2), mid = zAt(0, my) ?? hd[2] + .09;
    sheet(o, e, 10, 8, (u, t) => { const x = (u - .5) * 2 * halfW, y = my + up - t * (up + down); return [x, y, (zAt(x, y) ?? mid - abs(x) * .5) + .0022]; }, () => [['head', 1]], 6, 1, t => t, 1);
    const v = o.uv, n = 10 * 8 * 6; for (let i = v.length - n * 4; i < v.length; i += 4) v[i] = (cell + v[i]) / 4;
  }
  const GARMENTS = {
    grin: (o, e, g) => face(o, e, g, 0, .029, .013, .016),
    sing: (o, e, g) => face(o, e, g, 1, .024, .017, .022, -.004),
    mous: (o, e, g) => face(o, e, g, 2, .032, .009, .01, .01),
    vest: (o, e, g) => { shell(o, e, g, { part: TORSO, y0: .94, y1: 1.52, grow: .025, strip: 0 }); sash(o, e, g); },
    // a galabeya over whatever that body was wearing
    gala: (o, e, g) => { shell(o, e, g, { part: n => TORSO(n) || ARMS(n), y0: .9, y1: 1.56, grow: .012, strip: 7, skin: false, slot: 1, rep: 4 }); skirt(o, e, g, { top: 1.04, bot: .09, flare: .29, train: 0, strip: 7, slot: 1, folds: .07, waves: 8, rep: 4, rings: 12, grow: .01 }); },
    gown: (o, e, g) => { shell(o, e, g, { part: n => TORSO(n) || ARMS(n), y0: .94, y1: 1.46, grow: .012, strip: 7, slot: 1, rep: 4 }); skirt(o, e, g, { top: 1.04, bot: .06, flare: .33, train: .06, strip: 7, slot: 1, folds: .065, waves: 10, rep: 4, grow: .012 }); sash(o, e, g, true); },
    sash: (o, e, g) => sash(o, e, g),
    suit: (o, e, g) => { shell(o, e, g, { part: TORSO, y0: 1.38, y1: 1.56, grow: .011, strip: 3, vy: [.9, 1.56] });
      // the body of the jacket is cut clean (no zip, no padding): its front is the middle of the painted strip
      const from = o.uv.length; loft(o, e, g, .9, 1.42, .012, 3, 1, t => (1.56 - (1.42 - .52 * t)) / .66); for (let i = from; i < o.uv.length; i += 4) o.uv[i] += .5; shell(o, e, g, { part: ARMS, y0: .6, y1: 1.6, grow: .012, strip: 7, slot: 1 }); },
    tvest: (o, e, g) => { shell(o, e, g, { part: TORSO, y0: .98, y1: 1.5, grow: .016, strip: 4 }); sash(o, e, g); },
    bride: (o, e, g) => { bodice(o, e, g); skirt(o, e, g, { top: 1.04, bot: .012, flare: .54, train: .42, strip: 1, seg: 96, waves: 9, folds: .05 });
      skirt(o, e, g, { top: 1.045, bot: .4, flare: .47, train: .2, strip: 1, seg: 96, waves: 11, folds: .055, grow: .014 }); skirt(o, e, g, { top: 1.05, bot: .76, flare: .31, train: .1, strip: 1, seg: 72, waves: 13, folds: .06, grow: .024, rings: 7 }); waist(o, e, g); tiara(o, e, g); },
    bridesit: (o, e, g) => { bodice(o, e, g); sitSkirt(o, e, g); waist(o, e, g); tiara(o, e, g); },
    veil: (o, e, g) => veil(o, e, g),
    girl: (o, e, g) => { shell(o, e, g, { part: n => TORSO(n) || /^upperarm01/.test(n), y0: .94, y1: 1.45, grow: .012, strip: 8, rep: 3, skin: true, slot: 1 }); skirt(o, e, g, { top: 1.02, bot: .46, flare: .38, train: 0, strip: 1, seg: 56, rings: 7, folds: .075, waves: 10, slot: 1 }); sash(o, e, g, true); },
  };
  const bodice = (o, e, g) => { shell(o, e, g, { part: ARMS, y0: .6, y1: 1.6, grow: .007, strip: 8, rep: 3, skin: true, vy: [.9, 1.55] }); shell(o, e, g, { part: TORSO, y0: 1.37, y1: 1.5, grow: .008, strip: 8, rep: 3, skin: true, vy: [.9, 1.55] }); loft(o, e, g, .98, 1.405, .014, 8, 3, t => .12 + t * .6); };
  // a clean fitted surface round the torso: the widest the body is in each direction at each height, then smoothed (the city's clothes have their own folds)
  function loft(o, e, geo, y0, y1, grow, strip, rep, vt) {
    const names = boneNames(e), P = geo.attributes.position, SI = geo.attributes.aSI, SW = geo.attributes.aSW, NA = 32, NY = 12, R = Array.from({ length: NY + 1 }, () => new Float32Array(NA));
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0 - .04 || y > y1 + .04) continue; let b = 0, w = -1; for (let c = 0; c < 4; c++) if (SW.getComponent(i, c) > w) { w = SW.getComponent(i, c); b = SI.getComponent(i, c); } if (!TORSO(names[b])) continue;
      const j = Math.round((y - y0) / (y1 - y0) * NY), a = (Math.round(atan2(P.getX(i), P.getZ(i)) / TAU * NA) + NA) % NA; for (let dj = -1; dj <= 1; dj++) { const q = R[j + dj]; if (q) q[a] = max(q[a], hypot(P.getX(i), P.getZ(i))); } }
    for (const q of R) for (let k = 0; k < NA; k++) if (!q[k]) q[k] = q[(k + 1) % NA] || q[(k + NA - 1) % NA] || .12;
    for (let pass = 0; pass < 3; pass++) { const C = R.map(q => q.slice()); for (let j = 0; j <= NY; j++) for (let k = 0; k < NA; k++) R[j][k] = max(C[j][k] * .92, (C[j][(k + 1) % NA] + C[j][(k + NA - 1) % NA] + C[j][k] * 2 + C[max(0, j - 1)][k] + C[min(NY, j + 1)][k]) / 6); }
    sheet(o, e, NA * 2, NY, (u, t) => { const y = y1 - (y1 - y0) * t, j = Math.round((1 - t) * NY), k = u * NA, a = floor(k) % NA, f = k - floor(k), r = R[j][a] * (1 - f) + R[j][(a + 1) % NA] * f + grow; return [sin(u * TAU) * r, y, cos(u * TAU) * r]; },
      (x, y) => { const at = [[.98, 'root'], [1.06, 'spine05'], [1.13, 'spine04'], [1.2, 'spine03'], [1.29, 'spine02'], [1.4, 'spine01']]; let i = 0; while (i < at.length - 2 && y > at[i + 1][0]) i++; const f = sm(at[i][0], at[i + 1][0], y); return [[at[i][1], 1 - f], [at[i + 1][1], f]]; }, strip, rep, vt);
  }
  function waist(o, e, g) { const w = girth(e, g, 1.03); sheet(o, e, 48, 1, (u, t) => { const a = u * TAU, c = cos(a); return [sin(a) * (min(.2, w.x) + .042), 1.07 - .045 * t, c * (c > 0 ? w.f + .046 : -w.b + .046)]; }, () => [['root', .6], ['spine05', .4]], 5, 6, t => .76 + t * .2); }
  function sash(o, e, g, gold) { const w = girth(e, g, 1.0); sheet(o, e, 36, 3, (u, t) => { const a = u * TAU, c = cos(a); return [sin(a) * (min(.2, w.x) + .036), 1.055 - .11 * t, c * (c > 0 ? w.f + .041 : -w.b + .041)]; }, () => [['root', .6], ['spine05', .4]], 5, 2, gold ? t => .74 + t * .24 : t => t * .66); }
  // tulle from behind the crown down to the calves: the head carries the top, the back the rest
  function veil(o, e) {
    const h = head(e), top = e.headTop + .02, hz = h[2] + .004;
    sheet(o, e, 40, 22, (u, t) => { const a = (.27 + .46 * u) * TAU, k = sm(0, .24, t), fold = 1 + .05 * sin(u * 31) * sm(.3, 1, t);
      const r = (t < .24 ? .02 + .118 * Math.sin(min(1, t / .24) * PI / 2) : .138 + .24 * sm(.24, 1, t)) * fold, y = t < .24 ? top - .13 * (1 - cos(t / .24 * PI / 2)) : top - .13 - (top - .13 - .55) * ((t - .24) / .76);
      return [sin(a) * r, y, hz + min(.04, cos(a) * r) - .02 * k - .16 * sm(.3, 1, t)]; },
      (x, y) => { const a = sm(e.headTop - .34, e.headTop - .14, y), b = sm(1.05, 1.3, y); return [['head', a], ['spine01', (1 - a) * b], ['spine04', (1 - a) * (1 - b)]]; }, 2, 3, t => t, 4 | 1 | 8);
  }
  function tiara(o, e) {
    const h = head(e), y = e.headTop - .012;
    sheet(o, e, 48, 2, (u, t) => { const a = (u - .5) * 3.4, spike = t === 0 ? (.01 + .028 * cos(a * .9) ** 3) * (Math.round(u * 48) % 2 ? .35 : 1) : 0; return [sin(a) * .098, y - .014 - t * .01 + spike - .014 * a * a * .4, h[2] + .032 + cos(a) * .097]; }, () => [['head', 1]], 5, 6, t => .76 + t * .2);
  }
  // the dress spread over her lap and feet as she sits on the gilded chair (built in the sitting position, then lifted back by the drop of the hips)
  function sitSkirt(o, e, g) {
    const root0 = e.bones.find(b => b[0] === 'root')[2], drop = root0[1] - .60, w = girth(e, g, 1.02);
    sheet(o, e, 96, 16, (u, t) => { const a = u * TAU, s = sin(a), c = cos(a), fold = 1 + (.055 * sin(a * 9) + .02 * sin(a * 21 + 1)) * sm(.2, .8, t);
      const front = max(0, c), side = abs(s), lap = sm(0, .45, t), fall = sm(.4, 1, t);
      const x = s * (w.x + .03 + .2 * lap + .2 * fall) * fold, z = (c > 0 ? c * (w.f + .02 + .46 * lap + .14 * fall) : c * (-w.b + .03 + .05 * lap)) * fold - .02;
      const y = .66 - .03 * lap - (front * .02 + (1 - front) * .2) * lap - .62 * fall * (.9 + .1 * side);
      return [x, max(.015, y) + drop, z + .04]; }, () => [['root', 1]], 1, 3);
  }

  // ---------- one instanced crowd per body and outfit: body and clothes are one mesh, so one draw each (the see-through veil apart)
  function underlying(body, e, base) {
    if (!body.endsWith('~kid')) return base.geos;
    return flat[body] ||= base.geos.map(g => { const c = g.clone(), P = c.attributes.position, lim = girth(e, g, 1.04).f, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); let z = P.getZ(i); if (y > 1.02 && y < 1.44 && abs(x) < .19 && z > lim) z = lim + (z - lim) * (1 - .93 * sm(1.02, 1.1, y) * sm(1.44, 1.36, y)); a.set([x, y, z], i * 3); } c.setAttribute('position', new THREE.BufferAttribute(a, 3)); c.instanceCount = 0; return c; });
  }
  const made = {};
  const garmentOut = (body, name, l, e, under) => made[body + '|' + name + '|' + l] ||= (() => { const o = Out(); GARMENTS[name](o, e, under[l]); for (let i = 2; i < o.uv.length; i += 4) { o.uv[i] = (3 + 256 * 4) / 65535; if (SWINGS.includes(name) && o.p[(i - 2) / 4 * 3 + 1] < 1.02) o.uv[i + 1] += 4096 / 65535; if (FACE[name]) o.uv[i + 1] += FACE[name] * 256 / 65535; } return o; })();
  const SWINGS = ['bride', 'gala', 'gown', 'girl', 'veil'], FACE = { sing: 32, grin: 64, mous: 128 };
  function merged(bodyGeo, parts) {
    const n0 = bodyGeo ? bodyGeo.attributes.position.count : 0, extra = parts.reduce((s, o) => s + o.p.length / 3, 0), n = n0 + extra;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 4), SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4), ix = bodyGeo ? Array.from(bodyGeo.index.array) : [];
    if (bodyGeo) { const A = bodyGeo.attributes, get = [(i, c) => A.position.getComponent(i, c), (i, c) => A.normal.getComponent(i, c), (i, c) => A.aUV.getComponent(i, c), (i, c) => A.aSI.getComponent(i, c), (i, c) => A.aSW.getComponent(i, c)];
      [[P, 3], [N, 3], [UV, 4], [SI, 4], [SW, 4]].forEach(([to, k], q) => { for (let i = 0; i < n0; i++) for (let c = 0; c < k; c++) to[i * k + c] = get[q](i, c); }); }
    let at = n0; for (const o of parts) { const m = o.p.length / 3; P.set(o.p, at * 3); N.set(o.n, at * 3); UV.set(o.uv, at * 4); SI.set(o.si, at * 4); SW.set(o.sw, at * 4); for (let i = 0; i < m; i++) ix.push(at + i); at += m; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aUV', new THREE.BufferAttribute(UV, 4)); g.setAttribute('aSI', new THREE.BufferAttribute(SI, 4)); g.setAttribute('aSW', new THREE.BufferAttribute(SW, 4)); g.setIndex(ix); g.instanceCount = 0; return g;
  }
  // All the wedding's bodies keep their bones in one texture and are drawn with one material (the veil with a second), so that the
  // renderer sets a material up once for the whole party, not once for each body. Only the head's pivot differs: a small table, indexed per person
  // (there is no vertex attribute to spare: the crowd shader already uses all sixteen).
  const SLOTS = 14, slots = {}, pivots = Array.from({ length: SLOTS }, () => new THREE.Vector3()); let boneTex = null, used = 0;
  function boneSlot(body, base) {
    if (slots[body]) return slots[body];
    const bk = bakeFor(body), { data, width, height } = bk.tex.image;
    if (!boneTex) { boneTex = new THREE.DataTexture(new Float32Array(width * height * SLOTS * 4), width, height * SLOTS, THREE.RGBAFormat, THREE.FloatType); boneTex.minFilter = boneTex.magFilter = THREE.NearestFilter; boneTex.generateMipmaps = false; }
    if (used >= SLOTS || width !== boneTex.image.width || (used + 1) * height > boneTex.image.height) throw new Error('zaffa: no room for the bones of ' + body);
    boneTex.image.data.set(data, used * height * width * 4); boneTex.needsUpdate = true;
    pivots[used].set(...base.e.bones[base.e.bones.findIndex(b => b[0] === 'head')][2]);
    return slots[body] = { i: used, row: used++ * height, info: bk.info };
  }
  // the city's material, taught the wedding atlas (atlas 4) and the swinging hem
  function material(e, base, veil) {
    // (the city's young bodies come with texture sheets of their own, so there is one such material for each set of sheets)
    const k = (veil ? 'veil' : 'body') + base.u.tA1.value.uuid; if (mats[k]) return mats[k];
    const u0 = base.u, swingBy = veil ? .03 : .045, { mat, depth, u } = S.makeMaterials({ bones: boneTex, detail: assets.detail, atlases: { a: [u0.tA0.value, u0.tA1.value, u0.tA2.value, u0.tA3.value], n1: u0.tN1.value }, e });
    const bi = n => e.bones.findIndex(b => b[0] === n); u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head'));
    for (const [m, isDepth] of [[mat, false], [depth, true]]) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, { zP: { value: pivots }, zB: beat, zA: { value: atlas.map }, zNm: { value: atlas.normal } });
        s.vertexShader = s.vertexShader.replace('uniform vec3 uPivot;', '').replace(/uPivot/g, 'zP[int(iSkin.w / 8. + .01)]').replace('uniform sampler2D tBones;', 'uniform vec3 zP[' + SLOTS + ']; uniform sampler2D tBones;').replace('#include <common>', '#include <common>\nuniform float zB;').replace('vec3 transformed = sPos;', `vec3 transformed = sPos;
{ float fw = floor(aUV.w * 65535. / 256. + .01), fc = floor(iSkin.w + .5), sg = mod(fc, 2.), ms = mod(floor(fc / 2.), 2.), no = mod(floor(fc / 4.), 2.);
  float own = step(3.5, floor(aUV.z * 65535. / 256. + .01));
  if (own > .5 && ((mod(floor(fw / 32.), 2.) > .5 && (sg < .5 || no > .5)) || (mod(floor(fw / 64.), 2.) > .5 && (sg > .5 || no > .5)) || (mod(floor(fw / 128.), 2.) > .5 && ms < .5))) transformed = vec3(0.); }
if (floor(aUV.z * 65535. / 256. + .01) > 3.5 && mod(floor(aUV.w * 65535. / 4096. + .01), 2.) > .5) { float low = smoothstep(1.02, .1, position.y), a = atan(position.x, position.z), ph = zB * 6.2832 + iPos.x * 2.3 + iPos.z * 1.7, k = ${swingBy.toFixed(3)} * low; transformed.x += k * (sin(ph + position.y * 3.) + .5 * sin(a * 3. - ph * 2.)); transformed.z += k * cos(ph * .5 + a * 2.) * .8; transformed.y += k * .5 * low * sin(a * 7. + ph * 2.); }`);
        if (isDepth) s.fragmentShader = s.fragmentShader.replace('float a = ai == 1', 'float a = ai == 4 ? 1. : ai == 1');
        else s.fragmentShader = s.fragmentShader.replace('uniform sampler2D tDetail,', 'uniform sampler2D zA, zNm, tDetail,').replace('{ return id == 0 ?', '{ return id == 4 ? textureGrad(zA, uv, gx, gy) : id == 0 ?').replace('textureGrad(tN1, vUv, gx, gy).xyz', '(aid == 4 ? textureGrad(zNm, vUv, gx, gy) : textureGrad(tN1, vUv, gx, gy)).xyz'); };
      m.customProgramCacheKey = () => 'zaffa-' + (isDepth ? 'd' : 'm') + swingBy; }
    return mats[k] = { mat, depth, u };
  }
  const mats = {};
  // near and far mesh of one crowd, sharing one interleaved instance buffer (only one of the two is ever shown). No sun-shadow
  // draws for the party (each would be another pass over every mesh): one instanced patch under all their feet instead.
  const MAXI = 16, STRIDE = 40, ATTR = S.ATTR;
  function crowdMeshes(key, a, mine) {
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(MAXI * STRIDE), STRIDE); ib.setUsage(THREE.DynamicDrawUsage);
    const recs = a.geos.map((src, lod) => { const geo = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) if (!ATTR.includes(k)) geo.setAttribute(k, src.attributes[k]); geo.setIndex(src.index);
      ATTR.forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, a.mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.name = 'zaffa-' + key + '-' + lod; group.add(mesh);
      return { lod, geo, mesh, people: [] }; });
    return { recs, ib, list: mine };
  }
  function pack(c, list, k, p) {
    const d = c.ib.array, o = k * STRIDE, st = p.st;
    d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.yaw; d[o + 4] = p.sh; d[o + 5] = p.sw; d[o + 6] = p.row; d[o + 7] = p.n; d[o + 8] = p.fr; d[o + 9] = p.flags; d[o + 10] = p.hy; d[o + 11] = p.hp;
    for (let i = 0; i < 24; i++) d[o + 12 + i] = st[i];
    d[o + 36] = p.bRow || 0; d[o + 37] = p.bN || 1; d[o + 38] = p.bFr || 0; d[o + 39] = p.bW || 0;
  }
  function crowd(body, outfit = [], veil = false) {
    const key = body + (veil ? '+veil' : outfit.length ? '+' + outfit.join('+') : ''); if (crowds[key]) return crowds[key];
    const base = baseArch(body), e = base.e, under = underlying(body, e, base), slot = boneSlot(body, base), M = material(e, base, veil);
    if (veil) { M.mat.transparent = true; M.mat.depthWrite = false; M.mat.alphaToCoverage = false; M.mat.alphaTest = .01; }
    const geos = [0, 1].map(l => veil ? merged(null, [garmentOut(body, 'veil', l, e, under)]) : merged(under[l], outfit.map(n => garmentOut(body, n, l, e, under))));
    const a = { name: key, e, info: slot.info, rowBase: slot.row, bones: boneTex, mat: M.mat, depth: M.depth, u: M.u, geos }, mine = [], one = { archs: [a] };
    const m = crowdMeshes(key, a, mine);
    if (veil) for (const r of m.recs) r.mesh.renderOrder = 6;
    return crowds[key] = { a, one, list: mine, meshes: m };
  }
  const join = (c, p) => c.list.push(p), leave = (c, p) => c.list.splice(c.list.indexOf(p), 1);
  // put each person whose clothes changed into the crowd that matches
  function dressOne(p) {
    p.dirty = false; const outfit = [...p.worn].filter(g => g !== 'veil').sort(), c = crowd(p.body, outfit);
    if (c !== p.at) { if (p.at) leave(p.at, p); join(c, p); p.at = c; }
    const wants = p.worn.has('veil'); if (wants && !p.veil) join(p.veil = crowd(p.body, [], true), p); if (!wants && p.veil) { leave(p.veil, p); p.veil = null; }
  }
  function dress() { for (const p of list) if (p.dirty) dressOne(p); }
  // made ahead, one at a time, so that nothing big is left for the frame where the wedding first shows
  // (pause() hands a frame back; it is called whenever more than a few milliseconds have gone by)
  const slice = pause => { let t = performance.now(); return async () => { if (performance.now() - t > 6) { await pause(); t = performance.now(); } }; };
  async function prebake(body, kid, pause) {
    const name = body + (kid ? '~kid' : ''), give = slice(pause);
    if (!baked[name]) { const it = bakeSteps(baseArch(body).e, !!kid); let q; while (!(q = it.next()).done) await give(); baked[name] ||= q.value; }
    boneSlot(name, baseArch(body));
  }
  // the clothes of one outfit cut and sewn piece by piece, then its crowd made
  async function make(body, outfit, veil, pause) {
    const base = baseArch(body), under = underlying(body, base.e, base), give = slice(pause);
    for (const g of veil ? ['veil'] : outfit) for (const l of [0, 1]) { garmentOut(body, g, l, base.e, under); await give(); }
    crowd(body, outfit, veil); await pause();
  }
  async function dressNext(pause) {
    const p = list.find(q => q.dirty); if (!p) return false;
    await make(p.body, [...p.worn].filter(g => g !== 'veil').sort(), false, pause); if (p.worn.has('veil')) await make(p.body, [], true, pause);
    dressOne(p); return true;
  }
  const textures = () => [atlas.map, atlas.normal, boneTex].filter(Boolean);
  const beat = { value: 0 };
  const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  function spawn(body, o = {}) {
    const key = body + (o.kid ? '~kid' : ''), st = new Float32Array(24), k = o.skin ?? 1;
    st.set([...col(o.top ?? 0x888888), .25], 0); st.set([...col(o.bot ?? 0x333338), .2], 4); st.set([...col(o.head ?? 0xdddddd), .3], 8); st.set([k, k * .99, k * .97, 0], 12); st.set([...col(o.hair ?? 0x17110c), o.grey ?? 0], 16); st.set([...col(o.shoe ?? 0x777777), .2], 20);
    const c = crowd(key), p = R.newPerson(c.one, 0, { st, sh: o.sh ?? 1, sw: o.sw ?? 1, kin: 'man', speed: 1, wide: true }, { vis: true });
    p.slot = slots[key].i; st[15] = 8 * p.slot; p.body = key; p.near = o.near ?? 8; p.rate = 1; p.bW = 0; p.worn = new Set(); p.at = null; p.veil = null; p.dirty = true; list.push(p);
    p.wear = g => { if (!p.worn.has(g)) { p.worn.add(g); p.dirty = true; } return p; };
    p.shed = g => { if (p.worn.delete(g)) p.dirty = true; return p; };
    p.play = (name, phase = null, rate = 1, fade = .3) => { if (!CLIPS[name]) throw new Error('zaffa: no clip ' + name); p.rate = rate; if (p.clip === name) return p;
      const was = p.clip; R.playClip(c.one, p, name, phase ?? Math.random(), was ? fade : 0); return p; };
    p.play('idle');
    return p;
  }
  // every clip runs on the same clock, so that the band keeps time
  const feet = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(12,8,6,.7)'); gr.addColorStop(.5, 'rgba(12,8,6,.32)'); gr.addColorStop(1, 'rgba(12,8,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 64); m.frustumCulled = false; m.renderOrder = 1; group.add(m); return m; })();
  // an empty crowd mesh still costs its whole set-up each frame: show only those that will draw someone
  const F = new THREE.Frustum(), BALL = new THREE.Sphere();
  function tidy(cam) {
    const cx = cam.matrixWorld.elements[12], cz = cam.matrixWorld.elements[14]; F.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const k in crowds) { const c = crowds[k]; let near = false, n = 0;
      for (const p of c.list) { if (!p.vis || n >= MAXI) continue; BALL.center.set(p.x, p.y + .9 * p.sh, p.z); BALL.radius = 1.5; if (!F.intersectsSphere(BALL)) continue; if (hypot(p.x - cx, p.z - cz) < p.near) near = true; pack(c.meshes, c.list, n++, p); }
      if (n) { c.meshes.ib.clearUpdateRanges(); c.meshes.ib.addUpdateRange(0, n * STRIDE); c.meshes.ib.needsUpdate = true; }
      for (const r of c.meshes.recs) { r.geo.instanceCount = n; r.mesh.visible = n > 0 && (r.lod === 0) === near; } }
    let n = 0; for (const p of list) if (p.vis && n < 64) feet.setMatrixAt(n++, PM.makeScale(.85 * p.sw, 1, .95 * p.sw).setPosition(p.x, p.y + .016, p.z)); feet.count = n; feet.instanceMatrix.needsUpdate = true;
  }
  function update(dt, clock, cam) {
    dress();
    beat.value = clock / (BEAT * 2);
    for (const p of list) { const c = p.info; p.fr = (p.fr + dt * p.rate * c.n / c.dur + c.n * 100) % c.n; if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); }
  }
  const sync = (p, t) => { const c = p.info; p.fr = ((t * p.rate / c.dur) % 1) * c.n; };
  const M = new THREE.Matrix4(), PM = new THREE.Matrix4(), V = new THREE.Vector3(), W2 = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SC = new THREE.Vector3();
  // the matrix of a bone as the picture shows it now (world)
  function boneWorld(p, name, out) {
    const b = baked[p.body], e = baseArch(p.body).e, i = e.bones.findIndex(q => q[0] === name), d = b.tex.image.data, width = b.tex.image.width, n = p.n, r = p.row - slots[p.body].row + (floor(p.fr + .5) % n), o = (r * width + i * 3) * 4;
    out.set(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11], 0, 0, 0, 1);
    return out.premultiply(PM.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw), SC.set(p.sw, p.sh, p.sw)));
  }
  // where a joint of p is now; with lerpTo, part of the way to a second joint (a palm: wrist towards the middle finger)
  function joint(p, name, out, lerpTo, t = 0) {
    const e = baseArch(p.body).e, at = n => e.bones[e.bones.findIndex(q => q[0] === n)][2];
    out.set(...at(name)); if (lerpTo) out.lerp(W2.set(...at(lerpTo)), t); return out.applyMatrix4(boneWorld(p, name, M));
  }
  const headInfo = p => { const e = baseArch(p.body).e; return { rest: head(e), top: e.headTop, eye: e.eyeY }; };
  return { tidy, dress, prebake, dressNext, make, textures, facesAt, group, spawn, update, sync, joint, boneWorld, headInfo, list, crowds, clips: CLIPS };
}
